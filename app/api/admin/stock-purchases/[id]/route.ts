import { NextRequest, NextResponse } from 'next/server';
import { stockPurchaseSchema } from '@/lib/validation';
import { updateStockPurchase, deleteStockPurchase } from '@/lib/repo';

// Owner-only: middleware already gates the /api/admin/stock-purchases prefix.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const parsed = stockPurchaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid input.' }, { status: 400 });
  }

  const purchase = await updateStockPurchase(id, parsed.data);
  if (!purchase) return NextResponse.json({ error: 'Purchase not found.' }, { status: 404 });

  return NextResponse.json({ purchase });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ok = await deleteStockPurchase(id);
  if (!ok) return NextResponse.json({ error: 'Purchase not found.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
