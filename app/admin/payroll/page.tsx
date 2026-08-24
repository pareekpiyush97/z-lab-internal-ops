export const dynamic = 'force-dynamic';

import { getPayrollForMonth } from '@/lib/repo';
import PayrollCalculator from '@/components/admin/PayrollCalculator';

export default async function AdminPayrollPage() {
  const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const y = nowIst.getUTCFullYear();
  const m = nowIst.getUTCMonth() + 1;
  const pad = (n: number) => String(n).padStart(2, '0');
  const month = `${y}-${pad(m)}`;
  const start = `${y}-${pad(m)}-01`;
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const end = `${ny}-${pad(nm)}-01`;
  const rows = await getPayrollForMonth(start, end);

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-1">Payroll</h1>
      <p className="text-sm text-paperdim mb-6">Har employee ke month ke present din, aur uske hisaab se salary / monthly payout.</p>
      <PayrollCalculator initialRows={rows} initialMonth={month} />
    </div>
  );
}
