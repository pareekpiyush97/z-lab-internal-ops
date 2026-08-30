import { NextResponse } from 'next/server';
import { listTrash } from '@/lib/backup';

export async function GET() {
  const items = await listTrash();
  return NextResponse.json({ items });
}
