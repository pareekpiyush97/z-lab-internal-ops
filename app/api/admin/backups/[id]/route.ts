import { NextRequest, NextResponse } from 'next/server';
import { getBackup } from '@/lib/backup';

// Download a backup snapshot as a JSON file.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await getBackup(id);
  if (!b) return NextResponse.json({ error: 'Backup not found.' }, { status: 404 });
  const filename = `zlab-backup-${b.createdAt.slice(0, 10)}.json`;
  return new NextResponse(JSON.stringify(b.data, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
