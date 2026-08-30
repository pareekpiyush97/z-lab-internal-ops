import { query, queryOne } from './db';
import type {
  Service,
  GalleryItem,
  Lead,
  LeadStatus,
  AdminUser,
  AdminRole,
  VehicleSighting,
  Job,
  JobStatus,
  StockItem,
  StockPurchase,
  Reminder,
  PnlSummary,
  Employee,
  AttendanceRecord,
  AttendanceStatus,
  PayType,
  PayrollRow,
  Invoice,
  InvoiceItem,
  InvoiceBusinessProfile,
} from './types';

// Thin, explicit data-access layer over Postgres. Every query below is
// parameterized ($1, $2, ...) -- user input is never concatenated into SQL
// text, which is the main defense against SQL injection here. Row-mapper
// functions translate snake_case columns to the camelCase shapes the rest
// of the app (API routes, seed script, components) already expects.

const now = () => new Date().toISOString();
const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : (v as string));

// ---------------- Row mappers ----------------

function mapService(row: any): Service {
  return {
    id: row.id,
    key: row.key,
    title: row.title,
    tagline: row.tagline,
    description: row.description,
    imageUrl: row.image_url,
    duration: row.duration,
    warranty: row.warranty,
    process: row.process ?? [],
    benefits: row.benefits ?? [],
    sortOrder: row.sort_order,
    isActive: row.is_active,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapGalleryItem(row: any): GalleryItem {
  return {
    id: row.id,
    imageUrl: row.image_url,
    caption: row.caption,
    wide: row.wide,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    createdAt: iso(row.created_at),
  };
}

function mapLead(row: any): Lead {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    serviceKey: row.service_key,
    message: row.message,
    source: row.source,
    status: row.status,
    notes: row.notes,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapAdmin(row: any): AdminUser {
  return {
    id: row.id,
    username: row.username,
    passwordHash: row.password_hash,
    authProvider: (row.auth_provider as AdminUser['authProvider']) || 'password',
    role: (row.role as AdminRole) || 'owner',
    createdAt: iso(row.created_at),
    lastLoginAt: row.last_login_at ? iso(row.last_login_at) : null,
  };
}

function mapJob(row: any): Job {
  return {
    id: row.id,
    jobNumber: row.job_number,
    customerName: row.customer_name,
    phone: row.phone,
    carModel: row.car_model,
    customerPlate: row.customer_plate,
    confirmedPlate: row.confirmed_plate,
    suggestedPlate: row.suggested_plate,
    services: row.services ?? [],
    price: row.price,
    status: row.status,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapStockItem(row: any): StockItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    qty: row.qty,
    unit: row.unit,
    lowAt: row.low_at,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapStockPurchase(row: any): StockPurchase {
  return {
    id: row.id,
    stockItemId: row.stock_item_id,
    itemName: row.item_name,
    qty: row.qty,
    unitCost: row.unit_cost,
    totalCost: row.total_cost,
    purchasedAt: iso(row.purchased_at),
    createdAt: iso(row.created_at),
  };
}

function mapReminder(row: any): Reminder {
  return {
    id: row.id,
    text: row.text,
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : null,
    done: row.done,
    createdAt: iso(row.created_at),
  };
}

function mapVehicleSighting(row: any): VehicleSighting {
  return {
    id: row.id,
    cameraId: row.camera_id,
    plateNumber: row.plate_number,
    confidence: row.confidence,
    imageUrl: row.image_url,
    capturedAt: iso(row.captured_at),
    matchedLeadId: row.matched_lead_id,
    createdAt: iso(row.created_at),
  };
}

// ---------------- Services ----------------

export async function listServices(opts: { activeOnly?: boolean } = {}): Promise<Service[]> {
  const rows = opts.activeOnly
    ? await query('select * from services where is_active = true order by sort_order asc')
    : await query('select * from services order by sort_order asc');
  return rows.map(mapService);
}

export async function getServiceByKey(key: string): Promise<Service | null> {
  const row = await queryOne('select * from services where key = $1', [key]);
  return row ? mapService(row) : null;
}

export async function createService(
  input: Omit<Service, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Service> {
  const row = await queryOne(
    `insert into services (key, title, tagline, description, image_url, duration, warranty, process, benefits, sort_order, is_active)
     values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11)
     returning *`,
    [
      input.key,
      input.title,
      input.tagline,
      input.description,
      input.imageUrl,
      input.duration,
      input.warranty,
      JSON.stringify(input.process),
      JSON.stringify(input.benefits),
      input.sortOrder,
      input.isActive,
    ]
  );
  return mapService(row);
}

export async function updateService(
  serviceId: string,
  patch: Partial<Omit<Service, 'id' | 'createdAt'>>
): Promise<Service | null> {
  const existing = await queryOne('select * from services where id = $1', [serviceId]);
  if (!existing) return null;
  const merged = { ...mapService(existing), ...patch };
  const row = await queryOne(
    `update services set
       key = $1, title = $2, tagline = $3, description = $4, image_url = $5,
       duration = $6, warranty = $7, process = $8::jsonb, benefits = $9::jsonb,
       sort_order = $10, is_active = $11
     where id = $12
     returning *`,
    [
      merged.key,
      merged.title,
      merged.tagline,
      merged.description,
      merged.imageUrl,
      merged.duration,
      merged.warranty,
      JSON.stringify(merged.process),
      JSON.stringify(merged.benefits),
      merged.sortOrder,
      merged.isActive,
      serviceId,
    ]
  );
  return row ? mapService(row) : null;
}

export async function deleteService(serviceId: string): Promise<boolean> {
  const rows = await query('delete from services where id = $1 returning id', [serviceId]);
  return rows.length > 0;
}

// ---------------- Gallery ----------------

export async function listGallery(opts: { activeOnly?: boolean } = {}): Promise<GalleryItem[]> {
  const rows = opts.activeOnly
    ? await query('select * from gallery_items where is_active = true order by sort_order asc')
    : await query('select * from gallery_items order by sort_order asc');
  return rows.map(mapGalleryItem);
}

export async function createGalleryItem(
  input: Omit<GalleryItem, 'id' | 'createdAt'>
): Promise<GalleryItem> {
  const row = await queryOne(
    `insert into gallery_items (image_url, caption, wide, sort_order, is_active)
     values ($1,$2,$3,$4,$5)
     returning *`,
    [input.imageUrl, input.caption, input.wide, input.sortOrder, input.isActive]
  );
  return mapGalleryItem(row);
}

export async function updateGalleryItem(
  itemId: string,
  patch: Partial<Omit<GalleryItem, 'id' | 'createdAt'>>
): Promise<GalleryItem | null> {
  const existing = await queryOne('select * from gallery_items where id = $1', [itemId]);
  if (!existing) return null;
  const merged = { ...mapGalleryItem(existing), ...patch };
  const row = await queryOne(
    `update gallery_items set image_url = $1, caption = $2, wide = $3, sort_order = $4, is_active = $5
     where id = $6
     returning *`,
    [merged.imageUrl, merged.caption, merged.wide, merged.sortOrder, merged.isActive, itemId]
  );
  return row ? mapGalleryItem(row) : null;
}

export async function deleteGalleryItem(itemId: string): Promise<boolean> {
  const rows = await query('delete from gallery_items where id = $1 returning id', [itemId]);
  return rows.length > 0;
}

// ---------------- Leads ----------------

export async function listLeads(): Promise<Lead[]> {
  const rows = await query('select * from leads order by created_at desc');
  return rows.map(mapLead);
}

export async function createLead(input: {
  name: string;
  phone: string;
  serviceKey?: string | null;
  message?: string | null;
  source?: string;
}): Promise<Lead> {
  const row = await queryOne(
    `insert into leads (name, phone, service_key, message, source, status)
     values ($1,$2,$3,$4,$5,'new')
     returning *`,
    [input.name, input.phone, input.serviceKey ?? null, input.message ?? null, input.source ?? 'website']
  );
  return mapLead(row);
}

export async function updateLead(
  leadId: string,
  patch: Partial<{ name: string; phone: string; serviceKey: string | null; message: string | null; status: LeadStatus; notes: string | null }>
): Promise<Lead | null> {
  const existing = await queryOne('select * from leads where id = $1', [leadId]);
  if (!existing) return null;
  const merged = { ...mapLead(existing), ...patch };
  const row = await queryOne(
    `update leads set name = $1, phone = $2, service_key = $3, message = $4, status = $5, notes = $6 where id = $7 returning *`,
    [merged.name, merged.phone, merged.serviceKey ?? null, merged.message ?? null, merged.status, merged.notes ?? null, leadId]
  );
  return row ? mapLead(row) : null;
}

export async function deleteLead(leadId: string): Promise<boolean> {
  const rows = await query('delete from leads where id = $1 returning id', [leadId]);
  return rows.length > 0;
}

// ---------------- Admin users ----------------

export async function getAdminByUsername(username: string): Promise<AdminUser | null> {
  const row = await queryOne('select * from admin_users where lower(username) = lower($1)', [username]);
  return row ? mapAdmin(row) : null;
}

export async function getAdminById(adminId: string): Promise<AdminUser | null> {
  const row = await queryOne('select * from admin_users where id = $1', [adminId]);
  return row ? mapAdmin(row) : null;
}

export async function touchAdminLogin(adminId: string): Promise<void> {
  await query('update admin_users set last_login_at = $1 where id = $2', [now(), adminId]);
}

export async function updateAdminPassword(adminId: string, passwordHash: string): Promise<void> {
  await query('update admin_users set password_hash = $1 where id = $2', [passwordHash, adminId]);
}

export async function updateAdminRole(adminId: string, role: AdminRole): Promise<void> {
  await query('update admin_users set role = $1 where id = $2', [role, adminId]);
}

export async function createAdmin(
  username: string,
  passwordHash: string,
  role: AdminRole = 'owner'
): Promise<AdminUser> {
  const row = await queryOne(
    `insert into admin_users (username, password_hash, auth_provider, role) values ($1,$2,'password',$3) returning *`,
    [username, passwordHash, role]
  );
  return mapAdmin(row);
}

/** Auto-provisions a Google-authenticated admin on first successful sign-in. Never has a local password. */
export async function createGoogleAdmin(email: string, role: AdminRole): Promise<AdminUser> {
  const row = await queryOne(
    `insert into admin_users (username, password_hash, auth_provider, role) values ($1, null, 'google', $2) returning *`,
    [email, role]
  );
  return mapAdmin(row);
}

export async function countAdmins(): Promise<number> {
  const row = await queryOne<{ count: string }>('select count(*)::text as count from admin_users');
  return row ? Number(row.count) : 0;
}

// ---------------- Business settings ----------------

export async function getSetting(key: string, fallback = ''): Promise<string> {
  const row = await queryOne<{ value: string }>('select value from business_settings where key = $1', [key]);
  return row?.value ?? fallback;
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const rows = await query<{ key: string; value: string }>('select key, value from business_settings');
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function setSetting(key: string, value: string): Promise<void> {
  await query(
    `insert into business_settings (key, value) values ($1, $2)
     on conflict (key) do update set value = excluded.value`,
    [key, value]
  );
}

// ---------------- Vehicle sightings (future plate-recognition integration) ----------------

export async function createVehicleSighting(
  input: Omit<VehicleSighting, 'id' | 'createdAt'>
): Promise<VehicleSighting> {
  const row = await queryOne(
    `insert into vehicle_sightings (camera_id, plate_number, confidence, image_url, captured_at, matched_lead_id)
     values ($1,$2,$3,$4,$5,$6)
     returning *`,
    [
      input.cameraId,
      input.plateNumber,
      input.confidence ?? null,
      input.imageUrl ?? null,
      input.capturedAt,
      input.matchedLeadId ?? null,
    ]
  );
  return mapVehicleSighting(row);
}

export async function listVehicleSightings(limit = 50): Promise<VehicleSighting[]> {
  const rows = await query('select * from vehicle_sightings order by created_at desc limit $1', [limit]);
  return rows.map(mapVehicleSighting);
}

// ---------------- Jobs (shop-floor operations) ----------------

export async function listJobs(): Promise<Job[]> {
  const rows = await query('select * from jobs order by created_at desc');
  return rows.map(mapJob);
}

export async function createJob(input: {
  customerName: string;
  phone: string;
  carModel?: string | null;
  customerPlate?: string | null;
  suggestedPlate?: string | null;
  services: string[];
  price: number | null;
}): Promise<Job> {
  const row = await queryOne(
    `insert into jobs (customer_name, phone, car_model, customer_plate, suggested_plate, services, price, status)
     values ($1,$2,$3,$4,$5,$6::jsonb,$7,'draft')
     returning *`,
    [
      input.customerName,
      input.phone,
      input.carModel ?? null,
      input.customerPlate ?? null,
      input.suggestedPlate ?? null,
      JSON.stringify(input.services),
      input.price,
    ]
  );
  return mapJob(row);
}

export async function updateJob(
  jobId: string,
  patch: Partial<{
    customerName: string;
    carModel: string | null;
    customerPlate: string | null;
    confirmedPlate: string | null;
    services: string[];
    price: number | null;
    status: JobStatus;
    phone: string;
  }>
): Promise<Job | null> {
  const existing = await queryOne('select * from jobs where id = $1', [jobId]);
  if (!existing) return null;
  const current = mapJob(existing);
  const merged = { ...current, ...patch };
  const row = await queryOne(
    `update jobs set customer_name = $1, car_model = $2, customer_plate = $3, confirmed_plate = $4,
       services = $5::jsonb, price = $6, status = $7, phone = $8
     where id = $9
     returning *`,
    [
      merged.customerName,
      merged.carModel,
      merged.customerPlate,
      merged.confirmedPlate,
      JSON.stringify(merged.services),
      merged.price,
      merged.status,
      merged.phone,
      jobId,
    ]
  );
  return row ? mapJob(row) : null;
}

export async function searchJobsByPlate(plateQuery: string): Promise<Job[]> {
  const normalized = plateQuery.toUpperCase().replace(/[\s-]/g, '');
  if (!normalized) return [];
  const rows = await query(
    `select * from jobs
     where replace(replace(upper(coalesce(confirmed_plate,'')), ' ', ''), '-', '') like '%' || $1 || '%'
        or replace(replace(upper(coalesce(customer_plate,'')), ' ', ''), '-', '') like '%' || $1 || '%'
     order by created_at desc`,
    [normalized]
  );
  return rows.map(mapJob);
}

export async function deleteJob(jobId: string): Promise<boolean> {
  const rows = await query('delete from jobs where id = $1 returning id', [jobId]);
  return rows.length > 0;
}

// ---------------- Stock & Logistics ----------------

export async function listStockItems(): Promise<StockItem[]> {
  const rows = await query('select * from stock_items order by name asc');
  return rows.map(mapStockItem);
}

export class DuplicateStockNameError extends Error {}

export async function createStockItem(input: {
  name: string;
  category: string;
  qty: number;
  unit: string;
  lowAt?: number;
}): Promise<StockItem> {
  const dup = await queryOne('select id from stock_items where lower(name) = lower($1)', [input.name.trim()]);
  if (dup) throw new DuplicateStockNameError(`An item named "${input.name.trim()}" already exists.`);
  const row = await queryOne(
    `insert into stock_items (name, category, qty, unit, low_at) values ($1,$2,$3,$4,$5) returning *`,
    [input.name, input.category, input.qty, input.unit, input.lowAt ?? 3]
  );
  return mapStockItem(row);
}

export async function adjustStockQty(itemId: string, delta: number): Promise<StockItem | null> {
  const row = await queryOne(
    `update stock_items set qty = greatest(0, qty + $1) where id = $2 returning *`,
    [delta, itemId]
  );
  return row ? mapStockItem(row) : null;
}

export async function deleteStockItem(itemId: string): Promise<boolean> {
  const rows = await query('delete from stock_items where id = $1 returning id', [itemId]);
  return rows.length > 0;
}

// ---------------- Stock purchases (owner-only; feeds P&L cost) ----------------

export async function listStockPurchases(): Promise<StockPurchase[]> {
  const rows = await query('select * from stock_purchases order by purchased_at desc');
  return rows.map(mapStockPurchase);
}

/**
 * Logs a purchase and bumps stock on hand -- matching an existing item by
 * exact (case-insensitive) name if one exists, otherwise auto-creating a new
 * stock item so staff are never blocked from logging a purchase just
 * because the item wasn't pre-registered.
 */
export async function createStockPurchase(input: {
  itemName: string;
  qty: number;
  unitCost: number;
}): Promise<StockPurchase> {
  const totalCost = input.qty * input.unitCost;
  const existing = await queryOne<{ id: string }>('select id from stock_items where lower(name) = lower($1)', [
    input.itemName,
  ]);

  let stockItemId: string;
  if (existing) {
    stockItemId = existing.id;
    await query('update stock_items set qty = qty + $1 where id = $2', [input.qty, stockItemId]);
  } else {
    const created = await createStockItem({ name: input.itemName, category: 'Other', qty: input.qty, unit: 'pcs' });
    stockItemId = created.id;
  }

  const row = await queryOne(
    `insert into stock_purchases (stock_item_id, item_name, qty, unit_cost, total_cost)
     values ($1,$2,$3,$4,$5)
     returning *`,
    [stockItemId, input.itemName, input.qty, input.unitCost, totalCost]
  );
  return mapStockPurchase(row);
}

export async function updateStockPurchase(
  id: string,
  input: { itemName: string; qty: number; unitCost: number }
): Promise<StockPurchase | null> {
  const existing = await queryOne<any>('select * from stock_purchases where id = $1', [id]);
  if (!existing) return null;

  const oldQty = Number(existing.qty);
  const oldStockItemId = existing.stock_item_id as string | null;
  const oldName = String(existing.item_name);
  const totalCost = input.qty * input.unitCost;
  const sameName = oldName.trim().toLowerCase() === input.itemName.trim().toLowerCase();

  let stockItemId = oldStockItemId;

  if (sameName) {
    // Same item -- nudge the linked stock count by only the qty *delta*.
    if (oldStockItemId) {
      const delta = input.qty - oldQty;
      if (delta !== 0) {
        await query('update stock_items set qty = GREATEST(qty + $1, 0) where id = $2', [delta, oldStockItemId]);
      }
    }
  } else {
    // Item name changed: undo this purchase's contribution to the old item,
    // then find-or-create the new item and add the new qty (mirrors createStockPurchase).
    if (oldStockItemId) {
      await query('update stock_items set qty = GREATEST(qty - $1, 0) where id = $2', [oldQty, oldStockItemId]);
    }
    const existingItem = await queryOne<{ id: string }>('select id from stock_items where lower(name) = lower($1)', [
      input.itemName,
    ]);
    if (existingItem) {
      stockItemId = existingItem.id;
      await query('update stock_items set qty = qty + $1 where id = $2', [input.qty, stockItemId]);
    } else {
      const created = await createStockItem({ name: input.itemName, category: 'Other', qty: input.qty, unit: 'pcs' });
      stockItemId = created.id;
    }
  }

  const row = await queryOne(
    `update stock_purchases
     set item_name = $1, qty = $2, unit_cost = $3, total_cost = $4, stock_item_id = $5
     where id = $6
     returning *`,
    [input.itemName, input.qty, input.unitCost, totalCost, stockItemId, id]
  );
  return row ? mapStockPurchase(row) : null;
}

export async function deleteStockPurchase(id: string): Promise<boolean> {
  const existing = await queryOne<any>('select * from stock_purchases where id = $1', [id]);
  if (!existing) return false;
  // Roll back this purchase's contribution to the linked stock item.
  if (existing.stock_item_id) {
    await query('update stock_items set qty = GREATEST(qty - $1, 0) where id = $2', [
      Number(existing.qty),
      existing.stock_item_id,
    ]);
  }
  await query('delete from stock_purchases where id = $1', [id]);
  return true;
}

// ---------------- Reminders (owner-only) ----------------

export async function listReminders(): Promise<Reminder[]> {
  const rows = await query('select * from reminders order by done asc, due_date asc nulls last, created_at desc');
  return rows.map(mapReminder);
}

export async function createReminder(text: string, dueDate: string | null): Promise<Reminder> {
  const row = await queryOne('insert into reminders (text, due_date) values ($1,$2) returning *', [text, dueDate]);
  return mapReminder(row);
}

export async function toggleReminder(reminderId: string, done: boolean): Promise<Reminder | null> {
  const row = await queryOne('update reminders set done = $1 where id = $2 returning *', [done, reminderId]);
  return row ? mapReminder(row) : null;
}

export async function deleteReminder(reminderId: string): Promise<boolean> {
  const rows = await query('delete from reminders where id = $1 returning id', [reminderId]);
  return rows.length > 0;
}

// ---------------- P&L (owner-only) ----------------

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Calendar-day/week/month boundaries computed in IST (Asia/Kolkata), not server-local time. */
function periodBounds(period: 'today' | 'week' | 'month' | 'all'): { start: Date | null; end: Date | null } {
  if (period === 'all') return { start: null, end: null };

  const nowIst = new Date(Date.now() + IST_OFFSET_MS);
  const y = nowIst.getUTCFullYear();
  const m = nowIst.getUTCMonth();
  const d = nowIst.getUTCDate();

  const toUtc = (ms: number) => new Date(ms - IST_OFFSET_MS);

  if (period === 'today') {
    return { start: toUtc(Date.UTC(y, m, d)), end: toUtc(Date.UTC(y, m, d + 1)) };
  }
  if (period === 'week') {
    const dow = nowIst.getUTCDay(); // 0 = Sunday, matching the prototype's week start
    return { start: toUtc(Date.UTC(y, m, d - dow)), end: toUtc(Date.UTC(y, m, d - dow + 7)) };
  }
  // month
  return { start: toUtc(Date.UTC(y, m, 1)), end: toUtc(Date.UTC(y, m + 1, 1)) };
}

export async function getPnlSummary(period: 'today' | 'week' | 'month' | 'all'): Promise<PnlSummary> {
  const { start, end } = periodBounds(period);

  const jobRows = start
    ? await query(
        `select * from jobs where status != 'draft' and created_at >= $1 and created_at < $2 order by created_at desc`,
        [start.toISOString(), end!.toISOString()]
      )
    : await query(`select * from jobs where status != 'draft' order by created_at desc`);

  const purchaseRows = start
    ? await query(
        `select * from stock_purchases where purchased_at >= $1 and purchased_at < $2 order by purchased_at desc`,
        [start.toISOString(), end!.toISOString()]
      )
    : await query(`select * from stock_purchases order by purchased_at desc`);

  const revenueJobs = jobRows.map(mapJob);
  const costPurchases = purchaseRows.map(mapStockPurchase);
  const revenue = revenueJobs.reduce((sum, j) => sum + (j.price || 0), 0);
  const cost = costPurchases.reduce((sum, p) => sum + (p.totalCost || 0), 0);

  return { period, revenue, cost, profit: revenue - cost, revenueJobs, costPurchases };
}

// ---------------- Attendance ----------------
// Tables are auto-provisioned on first use (idempotent CREATE ... IF NOT
// EXISTS) so no separate migration step is needed. A handful of demo
// employees are seeded once if the employees table is empty.

function mapEmployee(row: any): Employee {
  return {
    id: row.id,
    name: row.name,
    active: row.active,
    payType: (row.pay_type as PayType) || 'daily',
    payRate: row.pay_rate ?? 0,
    createdAt: iso(row.created_at),
  };
}
function mapAttendance(row: any): AttendanceRecord {
  return {
    id: row.id,
    employeeId: row.employee_id,
    date: String(row.date).slice(0, 10),
    status: row.status,
    checkIn: row.check_in,
    checkOut: row.check_out,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

let __attendanceReady: Promise<void> | null = null;
function ensureAttendanceSchema(): Promise<void> {
  if (!__attendanceReady) {
    __attendanceReady = (async () => {
      await query(`create table if not exists employees (
        id uuid primary key default gen_random_uuid(),
        name text not null,
        active boolean not null default true,
        created_at timestamptz not null default now()
      )`);
      await query(`alter table employees add column if not exists pay_type text not null default 'daily'`);
      await query(`alter table employees add column if not exists pay_rate integer not null default 0`);
      await query(`create table if not exists attendance (
        id uuid primary key default gen_random_uuid(),
        employee_id uuid not null references employees(id) on delete cascade,
        date date not null,
        status text not null default 'absent' check (status in ('present','half_day','leave','absent')),
        check_in text,
        check_out text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        unique (employee_id, date)
      )`);
      const existing = await query('select id from employees limit 1');
      if (existing.length === 0) {
        for (const name of ['Ramesh Kumar', 'Suresh Yadav', 'Amit Sharma', 'Vijay Singh', 'Deepak Verma']) {
          await query('insert into employees (name) values ($1)', [name]);
        }
      }
    })().catch((err) => {
      __attendanceReady = null; // let a later call retry if this one failed
      throw err;
    });
  }
  return __attendanceReady;
}

// Current time as HH:MM in IST (the shop's local time), regardless of server TZ.
function nowIstHHMM(): string {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(11, 16);
}

export async function listEmployees(): Promise<Employee[]> {
  await ensureAttendanceSchema();
  const rows = await query('select * from employees where active = true order by name asc');
  return rows.map(mapEmployee);
}

export async function createEmployee(name: string): Promise<Employee> {
  await ensureAttendanceSchema();
  const row = await queryOne('insert into employees (name) values ($1) returning *', [name]);
  return mapEmployee(row);
}

// Soft-delete so past attendance history stays intact.
export async function deactivateEmployee(id: string): Promise<boolean> {
  await ensureAttendanceSchema();
  const rows = await query('update employees set active = false where id = $1 returning id', [id]);
  return rows.length > 0;
}

export async function getAttendanceForDate(date: string): Promise<AttendanceRecord[]> {
  await ensureAttendanceSchema();
  const rows = await query('select * from attendance where date = $1', [date]);
  return rows.map(mapAttendance);
}

export async function markAttendance(
  employeeId: string,
  date: string,
  action: 'checkin' | 'checkout' | 'half_day' | 'leave' | 'present' | 'absent'
): Promise<AttendanceRecord | null> {
  await ensureAttendanceSchema();
  // Marking absent removes the day's record (absent = no record); keeps the
  // summary's absent count correct.
  if (action === 'absent') {
    await query('delete from attendance where employee_id=$1 and date=$2', [employeeId, date]);
    return null;
  }
  await query(
    `insert into attendance (employee_id, date) values ($1,$2) on conflict (employee_id, date) do nothing`,
    [employeeId, date]
  );
  const t = nowIstHHMM();
  if (action === 'present') {
    await query(`update attendance set status='present', updated_at = now() where employee_id=$1 and date=$2`, [employeeId, date]);
  } else if (action === 'checkin') {
    await query(
      `update attendance set status='present', check_in = coalesce(check_in, $3), updated_at = now() where employee_id=$1 and date=$2`,
      [employeeId, date, t]
    );
  } else if (action === 'checkout') {
    await query(
      `update attendance set check_out = $3, status = case when status='absent' then 'present' else status end, updated_at = now() where employee_id=$1 and date=$2`,
      [employeeId, date, t]
    );
  } else if (action === 'half_day') {
    await query(`update attendance set status='half_day', updated_at = now() where employee_id=$1 and date=$2`, [employeeId, date]);
  } else if (action === 'leave') {
    await query(`update attendance set status='leave', check_in=null, check_out=null, updated_at = now() where employee_id=$1 and date=$2`, [employeeId, date]);
  }
  const row = await queryOne('select * from attendance where employee_id=$1 and date=$2', [employeeId, date]);
  return row ? mapAttendance(row) : null;
}

// Owner-only full override / correction. Clearing a day (absent + no times)
// deletes the record.
export async function editAttendance(
  employeeId: string,
  date: string,
  patch: { status: AttendanceStatus; checkIn?: string | null; checkOut?: string | null }
): Promise<AttendanceRecord | null> {
  await ensureAttendanceSchema();
  const checkIn = patch.checkIn ?? null;
  const checkOut = patch.checkOut ?? null;
  if (patch.status === 'absent' && !checkIn && !checkOut) {
    await query('delete from attendance where employee_id=$1 and date=$2', [employeeId, date]);
    return null;
  }
  await query(
    `insert into attendance (employee_id, date, status, check_in, check_out) values ($1,$2,$3,$4,$5)
     on conflict (employee_id, date) do update set status=excluded.status, check_in=excluded.check_in, check_out=excluded.check_out, updated_at=now()`,
    [employeeId, date, patch.status, checkIn, checkOut]
  );
  const row = await queryOne('select * from attendance where employee_id=$1 and date=$2', [employeeId, date]);
  return row ? mapAttendance(row) : null;
}

// ---------------- GST Invoices ----------------
function mapInvoice(row: any): Invoice {
  return {
    id: row.id,
    invoiceNumber: row.invoice_number,
    jobId: row.job_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerAddress: row.customer_address,
    customerGstin: row.customer_gstin,
    gstRate: row.gst_rate,
    gstInclusive: row.gst_inclusive,
    items: row.items ?? [],
    taxable: row.taxable,
    cgst: row.cgst,
    sgst: row.sgst,
    total: row.total,
    createdAt: iso(row.created_at),
  };
}

let __invoiceReady: Promise<void> | null = null;
function ensureInvoiceSchema(): Promise<void> {
  if (!__invoiceReady) {
    __invoiceReady = (async () => {
      await query(`create sequence if not exists invoices_number_seq start 1`);
      await query(`create table if not exists invoices (
        id uuid primary key default gen_random_uuid(),
        invoice_number text unique not null default ('INV-' || lpad(nextval('invoices_number_seq')::text, 4, '0')),
        job_id uuid,
        customer_name text not null,
        customer_phone text,
        customer_address text,
        gst_rate integer not null default 18,
        gst_inclusive boolean not null default true,
        items jsonb not null default '[]'::jsonb,
        taxable integer not null default 0,
        cgst integer not null default 0,
        sgst integer not null default 0,
        total integer not null default 0,
        created_at timestamptz not null default now()
      )`);
      await query(`alter table invoices add column if not exists customer_gstin text`);
      // Z Lab's official business/GST details (multi-line address for a proper
      // invoice header). Applied once via a version flag; owner edits later are
      // preserved because the flag stays set.
      const verRow = await queryOne<{ value: string }>(`select value from business_settings where key = 'invoiceProfileVer'`);
      if (!verRow || verRow.value !== '3') {
        await setSetting('invoiceBusinessName', 'Z Lab Design');
        await setSetting('invoiceAddress', '335, Shakti Khand-3\nIndirapuram, Ghaziabad\nUttar Pradesh 201014, India');
        await setSetting('invoiceGstin', '09AWZPT8563C1ZK');
        await setSetting('invoiceProfileVer', '3');
      }
    })().catch((err) => {
      __invoiceReady = null;
      throw err;
    });
  }
  return __invoiceReady;
}

// GST split (intra-state CGST + SGST). Amounts in whole rupees.
function computeGst(items: InvoiceItem[], gstRate: number, gstInclusive: boolean) {
  const gross = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  let taxable: number;
  let tax: number;
  if (gstRate === 0) {
    taxable = gross;
    tax = 0;
  } else if (gstInclusive) {
    taxable = Math.round((gross * 100) / (100 + gstRate));
    tax = gross - taxable;
  } else {
    taxable = gross;
    tax = Math.round((gross * gstRate) / 100);
  }
  const cgst = Math.round(tax / 2);
  const sgst = tax - cgst;
  return { taxable, cgst, sgst, total: taxable + cgst + sgst };
}

export async function listInvoices(): Promise<Invoice[]> {
  await ensureInvoiceSchema();
  const rows = await query('select * from invoices order by created_at desc');
  return rows.map(mapInvoice);
}

export async function getInvoice(id: string): Promise<Invoice | null> {
  await ensureInvoiceSchema();
  const row = await queryOne('select * from invoices where id = $1', [id]);
  return row ? mapInvoice(row) : null;
}

export class DuplicateInvoiceNumberError extends Error {}

export async function updateInvoiceNumber(id: string, invoiceNumber: string): Promise<Invoice | null> {
  await ensureInvoiceSchema();
  const trimmed = invoiceNumber.trim();
  const dup = await queryOne('select id from invoices where lower(invoice_number) = lower($1) and id != $2', [trimmed, id]);
  if (dup) throw new DuplicateInvoiceNumberError(`Invoice number "${trimmed}" already exists.`);
  const row = await queryOne('update invoices set invoice_number = $1 where id = $2 returning *', [trimmed, id]);
  return row ? mapInvoice(row) : null;
}

export async function updateInvoice(
  id: string,
  input: {
    invoiceNumber?: string | null;
    customerName: string;
    customerPhone?: string | null;
    customerAddress?: string | null;
    customerGstin?: string | null;
    gstRate: number;
    gstInclusive: boolean;
    items: InvoiceItem[];
  }
): Promise<Invoice | null> {
  await ensureInvoiceSchema();
  const existing = await queryOne('select id from invoices where id = $1', [id]);
  if (!existing) return null;

  const items = input.items.map((i) => ({ description: i.description.trim(), amount: Math.round(Number(i.amount) || 0) }));
  const { taxable, cgst, sgst, total } = computeGst(items, input.gstRate, input.gstInclusive);

  const custom = input.invoiceNumber?.trim();
  if (custom) {
    const dup = await queryOne('select id from invoices where lower(invoice_number) = lower($1) and id != $2', [custom, id]);
    if (dup) throw new DuplicateInvoiceNumberError(`Invoice number "${custom}" already exists.`);
  }

  const sets = [
    'customer_name = $1',
    'customer_phone = $2',
    'customer_address = $3',
    'customer_gstin = $4',
    'gst_rate = $5',
    'gst_inclusive = $6',
    'items = $7::jsonb',
    'taxable = $8',
    'cgst = $9',
    'sgst = $10',
    'total = $11',
  ];
  const vals: unknown[] = [
    input.customerName.trim(),
    input.customerPhone?.trim() || null,
    input.customerAddress?.trim() || null,
    input.customerGstin?.trim()?.toUpperCase() || null,
    input.gstRate,
    input.gstInclusive,
    JSON.stringify(items),
    taxable,
    cgst,
    sgst,
    total,
  ];
  if (custom) {
    vals.push(custom);
    sets.push(`invoice_number = $${vals.length}`);
  }
  vals.push(id);
  const row = await queryOne(`update invoices set ${sets.join(', ')} where id = $${vals.length} returning *`, vals);
  return row ? mapInvoice(row) : null;
}

export async function createInvoice(input: {
  invoiceNumber?: string | null;
  jobId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  customerAddress?: string | null;
  customerGstin?: string | null;
  gstRate: number;
  gstInclusive: boolean;
  items: InvoiceItem[];
}): Promise<Invoice> {
  await ensureInvoiceSchema();
  const items = input.items.map((i) => ({ description: i.description.trim(), amount: Math.round(Number(i.amount) || 0) }));
  const { taxable, cgst, sgst, total } = computeGst(items, input.gstRate, input.gstInclusive);
  const custom = input.invoiceNumber?.trim();
  if (custom) {
    const dup = await queryOne('select id from invoices where lower(invoice_number) = lower($1)', [custom]);
    if (dup) throw new DuplicateInvoiceNumberError(`Invoice number "${custom}" already exists.`);
  }
  const cols = ['job_id', 'customer_name', 'customer_phone', 'customer_address', 'customer_gstin', 'gst_rate', 'gst_inclusive', 'items', 'taxable', 'cgst', 'sgst', 'total'];
  const vals: unknown[] = [
    input.jobId ?? null,
    input.customerName.trim(),
    input.customerPhone?.trim() || null,
    input.customerAddress?.trim() || null,
    input.customerGstin?.trim()?.toUpperCase() || null,
    input.gstRate,
    input.gstInclusive,
    JSON.stringify(items),
    taxable,
    cgst,
    sgst,
    total,
  ];
  if (custom) {
    cols.unshift('invoice_number');
    vals.unshift(custom);
  }
  const ph = vals.map((_, i) => (cols[i] === 'items' ? `$${i + 1}::jsonb` : `$${i + 1}`)).join(',');
  const row = await queryOne(`insert into invoices (${cols.join(',')}) values (${ph}) returning *`, vals);
  return mapInvoice(row);
}

export async function getInvoiceProfile(): Promise<InvoiceBusinessProfile> {
  await ensureInvoiceSchema();
  const s = await getAllSettings();
  return {
    name: s.invoiceBusinessName || 'Z Lab Design',
    address: s.invoiceAddress || '',
    gstin: s.invoiceGstin || '',
    phone: s.invoicePhone || '',
    email: s.invoiceEmail || '',
  };
}

export async function setInvoiceProfile(profile: InvoiceBusinessProfile): Promise<void> {
  await ensureInvoiceSchema();
  await setSetting('invoiceBusinessName', profile.name);
  await setSetting('invoiceAddress', profile.address);
  await setSetting('invoiceGstin', profile.gstin);
  await setSetting('invoicePhone', profile.phone);
  await setSetting('invoiceEmail', profile.email);
}

export async function updateEmployeePay(id: string, payType: PayType, payRate: number): Promise<Employee | null> {
  await ensureAttendanceSchema();
  const row = await queryOne('update employees set pay_type = $1, pay_rate = $2 where id = $3 returning *', [payType, payRate, id]);
  return row ? mapEmployee(row) : null;
}

/** Per-employee attendance counts for [start, end) plus their pay setup. */
export async function getPayrollForMonth(startDate: string, endDate: string): Promise<PayrollRow[]> {
  await ensureAttendanceSchema();
  const rows = await query(
    `select e.id, e.name, e.pay_type, e.pay_rate,
       count(*) filter (where a.status = 'present') as present,
       count(*) filter (where a.status = 'half_day') as half,
       count(*) filter (where a.status = 'leave') as leave
     from employees e
     left join attendance a on a.employee_id = e.id and a.date >= $1 and a.date < $2
     where e.active = true
     group by e.id, e.name, e.pay_type, e.pay_rate
     order by e.name asc`,
    [startDate, endDate]
  );
  return rows.map((r: any) => ({
    employeeId: r.id,
    name: r.name,
    payType: (r.pay_type as PayType) || 'daily',
    payRate: r.pay_rate ?? 0,
    present: Number(r.present) || 0,
    half: Number(r.half) || 0,
    leave: Number(r.leave) || 0,
  }));
}
