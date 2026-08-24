import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { employeePaySchema } from '@/lib/validation';
import { deactivateEmployee, updateEmployeePay } from '@/lib/repo';

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  if (session.role !== 'owner') {
    return NextResponse.json({ error: 'Only the owner can remove employees.' }, { status: 403 });
  }
  const { id } = await params;
  const ok = await deactivateEmployee(id);
  if (!ok) return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  if (session.role !== 'owner') {
    return NextResponse.json({ error: 'Only the owner can set salary/pay.' }, { status: 403 });
  }
  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const parsed = employeePaySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid input.' }, { status: 400 });
  }
  const employee = await updateEmployeePay(id, parsed.data.payType, parsed.data.payRate);
  if (!employee) return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
  return NextResponse.json({ employee });
}
