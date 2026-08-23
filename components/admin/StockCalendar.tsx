'use client';

import { useMemo, useState } from 'react';
import type { StockPurchase, StockItem } from '@/lib/types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function dayKey(y: number, m: number, d: number) {
  return `${y}-${m}-${d}`;
}
const money = (n: number) => `₹${(n || 0).toLocaleString('en-IN')}`;

export default function StockCalendar({ purchases, items }: { purchases: StockPurchase[]; items: StockItem[] }) {
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [selected, setSelected] = useState<string | null>(dayKey(now.getFullYear(), now.getMonth(), now.getDate()));
  const [showAllItems, setShowAllItems] = useState(false);

  const byDay = useMemo(() => {
    const map = new Map<string, StockPurchase[]>();
    for (const p of purchases) {
      const d = new Date(p.purchasedAt);
      const key = dayKey(d.getFullYear(), d.getMonth(), d.getDate());
      const list = map.get(key) || [];
      list.push(p);
      map.set(key, list);
    }
    return map;
  }, [purchases]);

  const firstWeekday = new Date(cursor.y, cursor.m, 1).getDay();
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const monthTotal = useMemo(() => {
    let n = 0;
    for (let d = 1; d <= daysInMonth; d++) n += byDay.get(dayKey(cursor.y, cursor.m, d))?.length || 0;
    return n;
  }, [byDay, cursor, daysInMonth]);

  const monthDays = useMemo(() => {
    const arr: { day: number; items: StockPurchase[] }[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const list = byDay.get(dayKey(cursor.y, cursor.m, d));
      if (list && list.length) arr.push({ day: d, items: list });
    }
    return arr;
  }, [byDay, cursor, daysInMonth]);

  const prevMonth = () => setCursor((c) => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }));
  const nextMonth = () => setCursor((c) => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }));

  const todayKey = dayKey(now.getFullYear(), now.getMonth(), now.getDate());
  const selectedItems = selected ? byDay.get(selected) || [] : [];
  const selectedLabel = selected
    ? (() => {
        const [y, m, d] = selected.split('-').map(Number);
        return `${d} ${MONTHS[m]} ${y}`;
      })()
    : '';

  return (
    <div>
      <div className="mb-5 inline-flex items-center gap-3 rounded-xl border border-line bg-panel2 px-4 py-2.5">
        <span className="text-[11px] uppercase tracking-wide text-paperdim">Total purchases · all-time</span>
        <span className="text-xl font-semibold text-paper">{purchases.length}</span>
      </div>

      <div className="grid lg:grid-cols-[300px_1fr] gap-6 items-start">
        {/* Compact calendar (left) */}
        <div className="w-full max-w-[300px]">
          <div className="flex items-center justify-between mb-2">
            <button onClick={prevMonth} className="w-7 h-7 rounded-md bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shadow-sm">‹</button>
            <div className="text-center">
              <div className="text-sm font-semibold text-paper">{MONTHS[cursor.m]} {cursor.y}</div>
              <div className="text-[11px] text-paperdim">{monthTotal} purchase{monthTotal === 1 ? '' : 's'}</div>
            </div>
            <button onClick={nextMonth} className="w-7 h-7 rounded-md bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shadow-sm">›</button>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
            <div className="grid grid-cols-7 gap-0.5 mb-0.5">
              {WEEKDAYS.map((w, i) => (
                <div key={i} className="text-center text-[10px] font-medium text-slate-400 py-0.5">{w}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {cells.map((d, i) => {
                if (d === null) return <div key={i} className="aspect-square" />;
                const key = dayKey(cursor.y, cursor.m, d);
                const count = byDay.get(key)?.length || 0;
                const isToday = key === todayKey;
                const isSelected = key === selected;
                return (
                  <button
                    key={i}
                    onClick={() => setSelected(key)}
                    className={`aspect-square rounded-md flex flex-col items-center justify-center leading-none transition-colors border ${
                      isSelected ? 'border-indigo-500 bg-indigo-50' : 'border-transparent hover:bg-slate-50'
                    }`}
                  >
                    <span className={`text-xs ${isToday ? 'font-bold text-indigo-600' : 'text-slate-700'}`}>{d}</span>
                    {count > 0 && (
                      <span className="mt-0.5 text-[9px] font-medium text-white bg-indigo-600 rounded-full px-1 leading-3 min-w-[14px]">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Details (right — fills the rest of the screen) */}
        <div className="min-w-0">
          {/* Selected day */}
          <h3 className="text-base font-semibold text-paper mb-3">
            {selectedLabel} <span className="text-paperdim font-normal">· {selectedItems.length} purchase{selectedItems.length === 1 ? '' : 's'}</span>
          </h3>
          {selectedItems.length === 0 ? (
            <p className="text-sm text-paperdim">No stock came in on this day.</p>
          ) : (
            <div className="rounded-xl bg-white divide-y divide-slate-100 overflow-hidden">
              {selectedItems.map((p) => (
                <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{p.itemName}</p>
                    <p className="text-xs text-slate-600 truncate">Qty {p.qty} · {money(p.unitCost)}/unit</p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-slate-800">{money(p.totalCost)}</span>
                </div>
              ))}
            </div>
          )}

          {/* Whole-month breakdown with item names */}
          <h3 className="text-base font-semibold text-paper mt-8 mb-3">
            {MONTHS[cursor.m]} {cursor.y} <span className="text-paperdim font-normal">· {monthTotal} purchase{monthTotal === 1 ? '' : 's'} this month</span>
          </h3>
          {monthDays.length === 0 ? (
            <p className="text-sm text-paperdim">No stock came in this month.</p>
          ) : (
            <div className="rounded-xl bg-white divide-y divide-slate-100 overflow-hidden">
              {monthDays.map(({ day, items }) => (
                <div key={day} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                  <div className="text-sm font-semibold text-slate-800 sm:w-28 shrink-0">
                    {day} {MONTHS[cursor.m]}
                    <span className="text-slate-400 font-normal"> · {items.length}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((p) => (
                      <span key={p.id} className="text-[11px] bg-slate-100 text-slate-800 font-medium rounded px-2 py-0.5 border border-slate-200">
                        {p.itemName} <span className="text-slate-500">×{p.qty}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Current available stock — snapshot for the current month */}
          <h3 className="text-base font-semibold text-paper mt-8 mb-3">
            Available stock <span className="text-paperdim font-normal">· {items.length} item{items.length === 1 ? '' : 's'} · {MONTHS[now.getMonth()]} {now.getFullYear()}</span>
          </h3>
          {items.length === 0 ? (
            <p className="text-sm text-paperdim">No stock items yet.</p>
          ) : (
            <div className="rounded-xl bg-white divide-y divide-slate-100 overflow-hidden">
              {(showAllItems ? items : items.slice(0, 8)).map((it) => (
                <div key={it.id} className="px-4 py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{it.name}</p>
                    <p className="text-xs text-slate-600 truncate">{it.category} · updated {new Date(it.updatedAt).toLocaleDateString('en-IN')}</p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-slate-800">
                    {it.qty} {it.unit}
                  </span>
                </div>
              ))}
              {items.length > 8 && (
                <button
                  onClick={() => setShowAllItems((v) => !v)}
                  className="w-full px-4 py-2.5 text-sm font-medium text-blue-600 hover:bg-slate-50 transition-colors"
                >
                  {showAllItems ? 'Show less' : `Show more (${items.length - 8} more)`}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
