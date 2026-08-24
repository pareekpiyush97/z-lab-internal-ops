import { NextRequest, NextResponse } from 'next/server';
import { invoiceCreateSchema } from '@/lib/validation';
import { listInvoices, createInvoice, DuplicateInvoiceNumberError } from '@/lib/repo';

export async function GET() {
  const invoices = await listInvoices();
  return NextResponse.json({ invoices });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const parsed = invoiceCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid input.' }, { status: 400 });
  }
  try {
  const invoice = await createInvoice({
    invoiceNumber: parsed.data.invoiceNumber ?? null,
    jobId: parsed.data.jobId ?? null,
    customerName: parsed.data.customerName,
    customerPhone: parsed.data.customerPhone ?? null,
    customerAddress: parsed.data.customerAddress ?? null,
    gstRate: parsed.data.gstRate,
    gstInclusive: parsed.data.gstInclusive,
    items: parsed.data.items,
  });
  return NextResponse.json({ invoice }, { status: 201 });
  } catch (err) {
    if (err instanceof DuplicateInvoiceNumberError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    throw err;
  }
}
