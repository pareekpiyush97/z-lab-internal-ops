import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { deactivateEmployee } from '@/lib/repo';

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
