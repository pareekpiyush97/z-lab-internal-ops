import { NextRequest, NextResponse } from 'next/server';
import { employeeCreateSchema } from '@/lib/validation';
import { getSession } from '@/lib/auth';
import { listEmployees, createEmployee } from '@/lib/repo';

export async function GET() {
  const employees = await listEmployees();
  return NextResponse.json({ employees });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  if (session.role !== 'owner') {
    return NextResponse.json({ error: 'Only the owner can add employees.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const parsed = employeeCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid input.' }, { status: 400 });
  }
  const employee = await createEmployee(parsed.data.name);
  return NextResponse.json({ employee }, { status: 201 });
}
