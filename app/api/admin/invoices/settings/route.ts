import { NextRequest, NextResponse } from 'next/server';
import { invoiceProfileSchema } from '@/lib/validation';
import { getSession } from '@/lib/auth';
import { setInvoiceProfile, getInvoiceProfile } from '@/lib/repo';

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  if (session.role !== 'owner') {
    return NextResponse.json({ error: 'Only the owner can edit business/GST details.' }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const parsed = invoiceProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid input.' }, { status: 400 });
  }
  await setInvoiceProfile(parsed.data);
  const profile = await getInvoiceProfile();
  return NextResponse.json({ profile });
}
