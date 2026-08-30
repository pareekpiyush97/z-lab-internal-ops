import { NextRequest, NextResponse } from 'next/server';
import { restoreRecord } from '@/lib/backup';

// Restore a trashed record.
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ok = await restoreRecord(id);
  if (!ok) return NextResponse.json({ error: 'Could not restore — item not found or expired.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
