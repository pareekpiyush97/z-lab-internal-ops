export const dynamic = 'force-dynamic';

import { notFound } from 'next/navigation';
import { getInvoice, getInvoiceProfile } from '@/lib/repo';
import InvoiceView from '@/components/admin/InvoiceView';

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [invoice, profile] = await Promise.all([getInvoice(id), getInvoiceProfile()]);
  if (!invoice) notFound();
  return <InvoiceView invoice={invoice} profile={profile} />;
}
