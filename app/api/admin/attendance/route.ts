import { NextRequest, NextResponse } from 'next/server';
import { attendanceMarkSchema, attendanceEditSchema } from '@/lib/validation';
import { getSession } from '@/lib/auth';
import { getAttendanceForDate, markAttendance, editAttendance } from '@/lib/repo';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// View attendance for a given day (owner + staff).
export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get('date')?.trim() || '';
  if (!DATE_RE.test(date)) {
    return NextResponse.json({ error: 'Provide a valid ?date=YYYY-MM-DD.' }, { status: 400 });
  }
  const records = await getAttendanceForDate(date);
  return NextResponse.json({ records });
}

// Mark attendance — staff (and owner) can do this: check-in/out, half-day, leave.
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const parsed = attendanceMarkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid input.' }, { status: 400 });
  }
  const record = await markAttendance(parsed.data.employeeId, parsed.data.date, parsed.data.action);
  return NextResponse.json({ record });
}

// Edit / correct attendance — owner only.
export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  if (session.role !== 'owner') {
    return NextResponse.json({ error: 'Only the owner can edit attendance.' }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const parsed = attendanceEditSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid input.' }, { status: 400 });
  }
  const record = await editAttendance(parsed.data.employeeId, parsed.data.date, {
    status: parsed.data.status,
    checkIn: parsed.data.checkIn ?? null,
    checkOut: parsed.data.checkOut ?? null,
  });
  return NextResponse.json({ record });
}
