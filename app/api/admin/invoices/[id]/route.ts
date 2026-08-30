import { NextRequest, NextResponse } from 'next/server';
import { invoiceNumberSchema, invoiceCreateSchema } from '@/lib/validation';
import { updateInvoiceNumber, updateInvoice, DuplicateInvoiceNumberError } from '@/lib/repo';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  // Full edit (customer details, items, GST, number) sends `items`;
  // the quick "number only" change does not.
  const isFullEdit = !!body && typeof body === 'object' && 'items' in (body as Record<string, unknown>);

  try {
    if (isFullEdit) {
      const parsed = invoiceCreateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid input.' }, { status: 400 });
      }
      const invoice = await updateInvoice(id, parsed.data);
      if (!invoice) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
      return NextResponse.json({ invoice });
    }

    const parsed = invoiceNumberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid input.' }, { status: 400 });
    }
    const invoice = await updateInvoiceNumber(id, parsed.data.invoiceNumber);
    if (!invoice) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    return NextResponse.json({ invoice });
  } catch (err) {
    if (err instanceof DuplicateInvoiceNumberError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    throw err;
  }
}
