import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getPayrollForMonth } from '@/lib/repo';

// Owner-only. ?month=YYYY-MM -> per-employee attendance counts + pay setup.
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  if (session.role !== 'owner') {
    return NextResponse.json({ error: 'Owner access required.' }, { status: 403 });
  }
  const month = request.nextUrl.searchParams.get('month') || '';
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json({ error: 'Provide ?month=YYYY-MM.' }, { status: 400 });
  }
  const [y, m] = month.split('-').map(Number);
  const pad = (n: number) => String(n).padStart(2, '0');
  const start = `${y}-${pad(m)}-01`;
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const end = `${ny}-${pad(nm)}-01`;
  const rows = await getPayrollForMonth(start, end);
  return NextResponse.json({ month, rows });
}
