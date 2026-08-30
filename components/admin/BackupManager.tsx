'use client';

import { useState } from 'react';
import { adminFetch } from '@/lib/adminFetch';

interface TrashRow { id: string; tableName: string; typeLabel: string; label: string; deletedAt: string; expiresAt: string; }
interface BackupMeta { id: string; createdAt: string; kind: string; tableCounts: Record<string, number>; sizeBytes: number; }

const fmtDate = (s: string) => new Date(s).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const daysLeft = (expiresAt: string) => Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86400000));

export default function BackupManager({ initialTrash, initialBackups }: { initialTrash: TrashRow[]; initialBackups: BackupMeta[] }) {
  const [trash, setTrash] = useState(initialTrash);
  const [backups, setBackups] = useState(initialBackups);
  const [busy, setBusy] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);

  const restore = async (id: string) => {
    setBusy(id);
    try {
      const res = await adminFetch(`/api/admin/trash/${id}`, { method: 'POST' });
      if (res.ok) setTrash((p) => p.filter((x) => x.id !== id));
      else { const b = await res.json().catch(() => ({})); alert(b.error || 'Could not restore.'); }
    } finally { setBusy(null); }
  };

  const backupNow = async () => {
    setBackingUp(true);
    try {
      const res = await adminFetch('/api/admin/backups', { method: 'POST' });
      const b = await res.json().catch(() => ({}));
      if (res.ok && b.backup) setBackups((p) => [b.backup as BackupMeta, ...p]);
    } finally { setBackingUp(false); }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Trash */}
      <section>
        <h2 className="text-lg font-semibold mb-1">Trash — recently deleted</h2>
        <p className="text-sm text-paperdim mb-3">Jo bhi delete hua wo yahan 10 din tak rehta hai. &quot;Restore&quot; dabao aur wapas aa jayega.</p>
        <div className="overflow-x-auto rounded-xl border border-line bg-panel">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-paperdim border-b border-line">
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Item</th>
                <th className="px-4 py-2.5 font-medium">Deleted</th>
                <th className="px-4 py-2.5 font-medium">Auto-remove in</th>
                <th className="px-4 py-2.5 font-medium text-right"></th>
              </tr>
            </thead>
            <tbody>
              {trash.length === 0 && (<tr><td colSpan={5} className="px-4 py-8 text-center text-paperdim">Trash khaali hai.</td></tr>)}
              {trash.map((t) => (
                <tr key={t.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-2.5"><span className="text-xs rounded-md bg-panel2 border border-line px-2 py-0.5 text-paperdim">{t.typeLabel}</span></td>
                  <td className="px-4 py-2.5 text-paper">{t.label || '—'}</td>
                  <td className="px-4 py-2.5 text-paperdim text-xs">{fmtDate(t.deletedAt)}</td>
                  <td className="px-4 py-2.5 text-paperdim text-xs">{daysLeft(t.expiresAt)} din</td>
                  <td className="px-4 py-2.5 text-right">
                    <button onClick={() => restore(t.id)} disabled={busy === t.id} className="text-xs font-semibold bg-accent hover:brightness-110 text-ink px-3 py-1.5 rounded-md disabled:opacity-60">
                      {busy === t.id ? 'Restoring…' : 'Restore'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Backups */}
      <section>
        <div className="flex items-center justify-between gap-3 mb-1">
          <h2 className="text-lg font-semibold">Daily backups</h2>
          <button onClick={backupNow} disabled={backingUp} className="text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg disabled:opacity-60">
            {backingUp ? 'Backing up…' : 'Backup now'}
          </button>
        </div>
        <p className="text-sm text-paperdim mb-3">Har din poore data ka backup apne-aap ban jaata hai (10 din tak). Download karke apne paas bhi safe rakh sakte ho.</p>
        <div className="overflow-x-auto rounded-xl border border-line bg-panel">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-paperdim border-b border-line">
                <th className="px-4 py-2.5 font-medium">When</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Records</th>
                <th className="px-4 py-2.5 font-medium">Size</th>
                <th className="px-4 py-2.5 font-medium text-right"></th>
              </tr>
            </thead>
            <tbody>
              {backups.length === 0 && (<tr><td colSpan={5} className="px-4 py-8 text-center text-paperdim">Abhi koi backup nahi.</td></tr>)}
              {backups.map((b) => {
                const total = Object.values(b.tableCounts || {}).reduce((s, n) => s + (n || 0), 0);
                return (
                  <tr key={b.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-2.5 text-paper">{fmtDate(b.createdAt)}</td>
                    <td className="px-4 py-2.5 text-paperdim text-xs">{b.kind === 'manual' ? 'Manual' : 'Auto'}</td>
                    <td className="px-4 py-2.5 text-paperdim">{total}</td>
                    <td className="px-4 py-2.5 text-paperdim text-xs">{fmtSize(b.sizeBytes)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <a href={`/api/admin/backups/${b.id}`} className="text-xs font-medium text-indigo-400 hover:text-indigo-300">Download</a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
