'use client';

import { useState } from 'react';
import type { StockItem } from '@/lib/types';

export default function AvailableStockList({ items }: { items: StockItem[] }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? items : items.slice(0, 8);

  if (items.length === 0) {
    return <p className="text-sm text-paperdim">No stock items yet.</p>;
  }

  return (
    <div className="rounded-xl bg-white divide-y divide-slate-100 overflow-hidden">
      {visible.map((it) => (
        <div key={it.id} className="px-4 py-2 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold text-slate-900 truncate">{it.name}</p>
            <p className="text-xs text-slate-600 truncate">
              {it.category} · updated {new Date(it.updatedAt).toLocaleDateString('en-IN')}
            </p>
          </div>
          <span className="shrink-0 text-sm font-semibold text-slate-800">
            {it.qty} {it.unit}
          </span>
        </div>
      ))}
      {items.length > 8 && (
        <button
          onClick={() => setShowAll((v) => !v)}
          className="w-full px-4 py-2.5 text-sm font-medium text-blue-600 hover:bg-slate-50 transition-colors"
        >
          {showAll ? 'Show less' : `Show more (${items.length - 8} more)`}
        </button>
      )}
    </div>
  );
}
