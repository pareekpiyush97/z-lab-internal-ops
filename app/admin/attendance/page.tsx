export const dynamic = 'force-dynamic';

import { getSession } from '@/lib/auth';
import { listEmployees, getAttendanceForDate } from '@/lib/repo';
import AttendanceManager from '@/components/admin/AttendanceManager';

function todayIst(): string {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export default async function AdminAttendancePage() {
  const session = await getSession();
  const isOwner = session?.role === 'owner';
  const date = todayIst();
  const [employees, records] = await Promise.all([listEmployees(), getAttendanceForDate(date)]);

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-1">Attendance</h1>
      <p className="text-sm text-paperdim mb-6">
        Mark daily check-in / check-out, half-day or leave.
        {isOwner ? ' You can also correct entries and manage employees.' : ' Corrections are done by the owner.'}
      </p>
      <AttendanceManager initialEmployees={employees} initialDate={date} initialRecords={records} isOwner={isOwner} />
    </div>
  );
}
