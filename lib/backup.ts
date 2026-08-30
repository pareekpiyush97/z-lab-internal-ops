import { query, queryOne, transaction } from '@/lib/db';

// How long deleted rows and daily backups are kept before auto-purge.
const RETENTION_DAYS = 10;

// Tables whose deletes go through soft-delete (Trash) and are restorable.
// The table name is interpolated into SQL, so it MUST come from this fixed
// allowlist (never user input) to stay injection-safe.
const TRASH_TABLES = [
  'jobs', 'leads', 'stock_items', 'stock_purchases', 'reminders', 'services', 'gallery_items', 'invoices',
] as const;
export type TrashTable = (typeof TRASH_TABLES)[number];

// Every table captured in a full daily backup snapshot.
const BACKUP_TABLES = [
  'jobs', 'leads', 'stock_items', 'stock_purchases', 'reminders', 'services',
  'gallery_items', 'invoices', 'employees', 'attendance', 'business_settings',
] as const;

function isTrashTable(t: string): t is TrashTable {
  return (TRASH_TABLES as readonly string[]).includes(t);
}

let __backupReady: Promise<void> | null = null;
export function ensureBackupSchema(): Promise<void> {
  if (!__backupReady) {
    __backupReady = (async () => {
      await query(`create table if not exists deleted_records (
        id uuid primary key default gen_random_uuid(),
        table_name text not null,
        record_id text not null,
        label text,
        data jsonb not null,
        deleted_at timestamptz not null default now()
      )`);
      await query(`create index if not exists deleted_records_deleted_at_idx on deleted_records (deleted_at desc)`);
      await query(`create table if not exists backups (
        id uuid primary key default gen_random_uuid(),
        created_at timestamptz not null default now(),
        kind text not null default 'auto',
        table_counts jsonb not null default '{}'::jsonb,
        data jsonb not null,
        size_bytes integer not null default 0
      )`);
    })().catch((err) => { __backupReady = null; throw err; });
  }
  return __backupReady;
}

// Best-effort human label for a trashed row, from common columns.
function labelFor(table: string, data: Record<string, unknown>): string {
  const d = (data || {}) as Record<string, any>;
  const j = (...xs: unknown[]) => xs.map((x) => (x == null ? '' : String(x))).filter(Boolean).join(' ').trim();
  switch (table) {
    case 'jobs': return j(d.car_number || d.plate, d.customer_name) || 'Job';
    case 'invoices': return j(d.invoice_number, '·', d.customer_name) || 'Invoice';
    case 'leads': return j(d.name, d.phone) || 'Lead';
    case 'stock_items': return j(d.name) || 'Stock item';
    case 'stock_purchases': return j(d.item_name, d.qty ? `×${d.qty}` : '') || 'Purchase';
    case 'reminders': return j(d.title || d.message) || 'Reminder';
    case 'services': return j(d.name || d.title) || 'Service';
    case 'gallery_items': return j(d.title || d.caption) || 'Gallery item';
    default: return table;
  }
}

// Human label for a table (shown as the "type" in the Trash list).
export const TABLE_LABELS: Record<string, string> = {
  jobs: 'Job', leads: 'Lead', stock_items: 'Stock item', stock_purchases: 'Purchase',
  reminders: 'Reminder', services: 'Service', gallery_items: 'Gallery', invoices: 'Invoice',
};

/** Archive a row into deleted_records, then delete it. Atomic. */
export async function softDeleteById(table: TrashTable, id: string): Promise<boolean> {
  await ensureBackupSchema();
  return transaction(async (run) => {
    const rows = await run(`select to_jsonb(t) as data from ${table} t where id = $1`, [id]);
    if (rows.length === 0) return false;
    const data = (rows[0] as { data: Record<string, unknown> }).data;
    await run(
      `insert into deleted_records (table_name, record_id, label, data) values ($1, $2, $3, $4::jsonb)`,
      [table, id, labelFor(table, data), JSON.stringify(data)]
    );
    await run(`delete from ${table} where id = $1`, [id]);
    return true;
  });
}

export interface TrashRow {
  id: string;
  tableName: string;
  typeLabel: string;
  label: string;
  deletedAt: string;
  expiresAt: string;
}

export async function listTrash(): Promise<TrashRow[]> {
  await ensureBackupSchema();
  await purgeTrash();
  const rows = await query(
    `select id, table_name, coalesce(label,'') as label, deleted_at,
            deleted_at + interval '${RETENTION_DAYS} days' as expires_at
     from deleted_records order by deleted_at desc`
  );
  return rows.map((r: any) => ({
    id: r.id,
    tableName: r.table_name,
    typeLabel: TABLE_LABELS[r.table_name] || r.table_name,
    label: r.label,
    deletedAt: new Date(r.deleted_at).toISOString(),
    expiresAt: new Date(r.expires_at).toISOString(),
  }));
}

export async function restoreRecord(recordId: string): Promise<boolean> {
  await ensureBackupSchema();
  const rec = await queryOne<{ table_name: string; data: Record<string, any> }>(
    `select table_name, data from deleted_records where id = $1`, [recordId]
  );
  if (!rec || !isTrashTable(rec.table_name)) return false;
  const table = rec.table_name;
  return transaction(async (run) => {
    await run(
      `insert into ${table} select * from jsonb_populate_record(null::${table}, $1::jsonb) on conflict (id) do nothing`,
      [JSON.stringify(rec.data)]
    );
    // A trashed purchase had its qty rolled back out of stock on delete; put it back.
    if (table === 'stock_purchases') {
      const d = rec.data || {};
      if (d.stock_item_id && d.qty) {
        await run(`update stock_items set qty = qty + $1 where id = $2`, [Number(d.qty), d.stock_item_id]);
      }
    }
    await run(`delete from deleted_records where id = $1`, [recordId]);
    return true;
  });
}

export async function purgeTrash(): Promise<void> {
  await ensureBackupSchema();
  await query(`delete from deleted_records where deleted_at < now() - interval '${RETENTION_DAYS} days'`);
}

// ---- Full daily backups ----

export interface BackupMeta {
  id: string;
  createdAt: string;
  kind: string;
  tableCounts: Record<string, number>;
  sizeBytes: number;
}

export async function createBackup(kind: 'auto' | 'manual' = 'manual'): Promise<BackupMeta> {
  await ensureBackupSchema();
  const snapshot: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  for (const t of BACKUP_TABLES) {
    try {
      const rows = await query(`select * from ${t}`);
      snapshot[t] = rows;
      counts[t] = rows.length;
    } catch {
      // table might not exist yet — skip it.
    }
  }
  const json = JSON.stringify(snapshot);
  const size = Buffer.byteLength(json);
  const row = await queryOne<{ id: string; created_at: string }>(
    `insert into backups (kind, table_counts, data, size_bytes)
     values ($1, $2::jsonb, $3::jsonb, $4) returning id, created_at`,
    [kind, JSON.stringify(counts), json, size]
  );
  await purgeBackups();
  return { id: row!.id, createdAt: new Date(row!.created_at).toISOString(), kind, tableCounts: counts, sizeBytes: size };
}

/** Create today's backup if one doesn't exist yet (lazy daily). Safe to call on every page load. */
export async function maybeDailyBackup(): Promise<void> {
  try {
    await ensureBackupSchema();
    const today = await queryOne(`select id from backups where created_at::date = now()::date limit 1`);
    if (!today) await createBackup('auto');
    else await purgeBackups();
  } catch {
    // never let a backup hiccup break a page render.
  }
}

export async function listBackups(): Promise<BackupMeta[]> {
  await ensureBackupSchema();
  const rows = await query(`select id, created_at, kind, table_counts, size_bytes from backups order by created_at desc`);
  return rows.map((r: any) => ({
    id: r.id,
    createdAt: new Date(r.created_at).toISOString(),
    kind: r.kind,
    tableCounts: r.table_counts || {},
    sizeBytes: r.size_bytes || 0,
  }));
}

export async function getBackup(id: string): Promise<{ createdAt: string; data: unknown } | null> {
  await ensureBackupSchema();
  const row = await queryOne<{ created_at: string; data: unknown }>(`select created_at, data from backups where id = $1`, [id]);
  return row ? { createdAt: new Date(row.created_at).toISOString(), data: row.data } : null;
}

export async function purgeBackups(): Promise<void> {
  await query(`delete from backups where created_at < now() - interval '${RETENTION_DAYS} days'`);
}
