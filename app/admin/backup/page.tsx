export const dynamic = 'force-dynamic';

import { listTrash, listBackups, maybeDailyBackup } from '@/lib/backup';
import BackupManager from '@/components/admin/BackupManager';

export default async function AdminBackupPage() {
  // Visiting this page also guarantees today's auto-backup exists.
  await maybeDailyBackup();
  const [trash, backups] = await Promise.all([listTrash(), listBackups()]);

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-1">Backup &amp; Recovery</h1>
      <p className="text-sm text-paperdim mb-6">
        Delete kiya hua data 10 din tak Trash me rehta hai — Restore se wapas. Roz poore data ka auto-backup file bhi banta hai (10 din retention).
      </p>
      <BackupManager initialTrash={trash} initialBackups={backups} />
    </div>
  );
}
