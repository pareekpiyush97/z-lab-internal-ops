import { NextResponse } from 'next/server';
import { listBackups, createBackup } from '@/lib/backup';

export async function GET() {
  return NextResponse.json({ backups: await listBackups() });
}

// Manual "Backup now".
export async function POST() {
  const backup = await createBackup('manual');
  return NextResponse.json({ backup }, { status: 201 });
}
