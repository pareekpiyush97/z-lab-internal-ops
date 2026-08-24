export const dynamic = 'force-dynamic';

import { getSession } from '@/lib/auth';
import { listInvoices, getInvoiceProfile, listJobs } from '@/lib/repo';
import InvoicesManager from '@/components/admin/InvoicesManager';

export default async function AdminInvoicesPage() {
  const session = await getSession();
  const isOwner = session?.role === 'owner';
  const [invoices, profile, jobs] = await Promise.all([listInvoices(), getInvoiceProfile(), listJobs()]);
  return (
    <div>
      <h1 className="text-2xl font-semibold mb-1">GST Invoices</h1>
      <p className="text-sm text-paperdim mb-6">Create a GST tax invoice from a car/job or manually, then print or save as PDF.</p>
      <InvoicesManager initialInvoices={invoices} profile={profile} jobs={jobs} isOwner={isOwner} />
    </div>
  );
}
