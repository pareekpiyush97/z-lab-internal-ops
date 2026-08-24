export const dynamic = 'force-dynamic';

import { getSession } from '@/lib/auth';
import { listStockItems, listStockPurchases } from '@/lib/repo';
import StockManager from '@/components/admin/StockManager';
import StockCalendar from '@/components/admin/StockCalendar';
import AvailableStockList from '@/components/admin/AvailableStockList';

export default async function AdminStockPage() {
  const session = await getSession();
  const isOwner = session?.role === 'owner';
  const [items, purchases] = await Promise.all([listStockItems(), isOwner ? listStockPurchases() : Promise.resolve(null)]);

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-1">Stock & Logistics</h1>
      <p className="text-sm text-paperdim mb-6">
        Chemicals, films, and consumables on hand{isOwner ? ' — plus what they cost to restock' : ''}.
      </p>
      <StockManager initialItems={items} initialPurchases={purchases} isOwner={isOwner} />

      {/* Available stock — visible to staff and owner (no cost shown) */}
      <div className="mt-10 pt-8 border-t border-line">
        <h2 className="text-lg font-semibold mb-1">Available stock</h2>
        <p className="text-sm text-paperdim mb-4">Every item&apos;s current quantity and when it last changed.</p>
        <AvailableStockList items={items} />
      </div>

      {/* Stock calendar (restock / purchases) — owner only, since it shows cost */}
      {isOwner && purchases && (
        <div className="mt-10 pt-8 border-t border-line">
          <h2 className="text-lg font-semibold mb-1">Stock calendar</h2>
          <p className="text-sm text-paperdim mb-4">Tap a date to see what stock came in that day, or browse the whole month.</p>
          <StockCalendar purchases={purchases} />
        </div>
      )}
    </div>
  );
}
