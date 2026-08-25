'use client';

import { adminFetch } from '@/lib/adminFetch';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { StockItem, StockPurchase } from '@/lib/types';
import { STOCK_CATEGORIES } from '@/lib/job-catalog';

type ItemForm = { name: string; category: string; qty: string; unit: string; lowAt: string };
const EMPTY_ITEM: ItemForm = { name: '', category: STOCK_CATEGORIES[0], qty: '', unit: 'pcs', lowAt: '3' };

type PurchaseForm = { itemName: string; qty: string; unitCost: string };
const EMPTY_PURCHASE: PurchaseForm = { itemName: '', qty: '', unitCost: '' };

export default function StockManager({
  initialItems,
  initialPurchases,
  isOwner,
}: {
  initialItems: StockItem[];
  initialPurchases: StockPurchase[] | null;
  isOwner: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [purchases, setPurchases] = useState(initialPurchases ?? []);
  const [addOpen, setAddOpen] = useState(false);
  const [itemForm, setItemForm] = useState<ItemForm>(EMPTY_ITEM);
  const [itemError, setItemError] = useState('');
  const [itemSaving, setItemSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showAllStock, setShowAllStock] = useState(false);
  const router = useRouter();

  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState<PurchaseForm>(EMPTY_PURCHASE);
  const [purchaseError, setPurchaseError] = useState('');
  const [purchaseSaving, setPurchaseSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<PurchaseForm>(EMPTY_PURCHASE);
  const [editError, setEditError] = useState('');

  const lowStockCount = useMemo(() => items.filter((i) => i.qty <= i.lowAt).length, [items]);

  const refreshItems = async () => {
    const res = await adminFetch('/api/admin/stock');
    const body = await res.json();
    setItems(body.items);
  };

  const refreshPurchases = async () => {
    if (!isOwner) return;
    const res = await adminFetch('/api/admin/stock-purchases');
    const body = await res.json();
    setPurchases(body.purchases);
  };

  const submitItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(itemForm.qty);
    const lowAt = Number(itemForm.lowAt);
    if (!itemForm.name.trim()) {
      setItemError('Item name is required.');
      return;
    }
    if (!Number.isFinite(qty) || qty < 0) {
      setItemError('Enter a valid starting quantity.');
      return;
    }
    setItemError('');
    setItemSaving(true);
    try {
      const res = await adminFetch('/api/admin/stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: itemForm.name.trim(),
          category: itemForm.category,
          qty,
          unit: itemForm.unit.trim() || 'pcs',
          lowAt: Number.isFinite(lowAt) ? lowAt : undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setItemError(body.error || 'Could not add item.');
        return;
      }
      setItemForm(EMPTY_ITEM);
      setAddOpen(false);
      await refreshItems();
      router.refresh();
    } finally {
      setItemSaving(false);
    }
  };

  const adjust = async (id: string, delta: number) => {
    setBusyId(id);
    try {
      const res = await adminFetch(`/api/admin/stock/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta }),
      });
      if (res.ok) {
        await refreshItems();
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const removeItem = async (item: StockItem) => {
    if (!confirm(`Remove "${item.name}" from stock? This can't be undone.`)) return;
    setBusyId(item.id);
    try {
      const res = await adminFetch(`/api/admin/stock/${item.id}`, { method: 'DELETE' });
      if (res.ok) {
        await refreshItems();
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const submitPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(purchaseForm.qty);
    const unitCost = Number(purchaseForm.unitCost);
    if (!purchaseForm.itemName.trim()) {
      setPurchaseError('Item name is required.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setPurchaseError('Enter a valid quantity purchased.');
      return;
    }
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      setPurchaseError('Enter a valid unit cost.');
      return;
    }
    setPurchaseError('');
    setPurchaseSaving(true);
    try {
      const res = await adminFetch('/api/admin/stock-purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemName: purchaseForm.itemName.trim(), qty, unitCost }),
      });
      const body = await res.json();
      if (!res.ok) {
        setPurchaseError(body.error || 'Could not log purchase.');
        return;
      }
      setPurchaseForm(EMPTY_PURCHASE);
      setPurchaseOpen(false);
      await Promise.all([refreshItems(), refreshPurchases()]);
      router.refresh();
    } finally {
      setPurchaseSaving(false);
    }
  };

  const startEditPurchase = (p: StockPurchase) => {
    setEditingId(p.id);
    setEditForm({ itemName: p.itemName, qty: String(p.qty), unitCost: String(p.unitCost) });
    setEditError('');
  };

  const cancelEditPurchase = () => {
    setEditingId(null);
    setEditError('');
  };

  const deletePurchase = async (p: StockPurchase) => {
    if (!confirm(`Delete this purchase of "${p.itemName}" (qty ${p.qty})? This also removes ${p.qty} from stock. This can't be undone.`)) return;
    setBusyId(p.id);
    try {
      const res = await adminFetch(`/api/admin/stock-purchases/${p.id}`, { method: 'DELETE' });
      if (res.ok) {
        if (editingId === p.id) setEditingId(null);
        await Promise.all([refreshItems(), refreshPurchases()]);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const saveEditPurchase = async (id: string) => {
    const qty = Number(editForm.qty);
    const unitCost = Number(editForm.unitCost);
    if (!editForm.itemName.trim()) {
      setEditError('Item name is required.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setEditError('Enter a valid quantity.');
      return;
    }
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      setEditError('Enter a valid unit cost.');
      return;
    }
    setEditError('');
    setBusyId(id);
    try {
      const res = await adminFetch(`/api/admin/stock-purchases/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemName: editForm.itemName.trim(), qty, unitCost }),
      });
      const body = await res.json();
      if (!res.ok) {
        setEditError(body.error || 'Could not update purchase.');
        return;
      }
      setEditingId(null);
      await Promise.all([refreshItems(), refreshPurchases()]);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-2xl font-semibold text-slate-800">{items.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Items tracked</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className={`text-2xl font-semibold ${lowStockCount > 0 ? 'text-red-600' : 'text-slate-800'}`}>{lowStockCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">Low stock</p>
        </div>
        {isOwner && (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <p className="text-2xl font-semibold text-slate-800">{purchases.length}</p>
            <p className="text-xs text-slate-500 mt-0.5">Purchases logged</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => setAddOpen((v) => !v)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-lg shadow-sm hover:shadow transition-all"
        >
          {addOpen ? 'Close' : '+ Add stock item'}
        </button>
        {isOwner && (
          <button
            onClick={() => setPurchaseOpen((v) => !v)}
            className="bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium px-4 py-2 rounded-lg shadow-sm hover:shadow transition-all"
          >
            {purchaseOpen ? 'Close' : '+ Log purchase'}
          </button>
        )}
      </div>

      {addOpen && (
        <form onSubmit={submitItem} className="rounded-xl border border-slate-200 bg-white p-4 mb-6 shadow-sm grid sm:grid-cols-5 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-500 mb-1">Item name</label>
            <input
              type="text"
              value={itemForm.name}
              onChange={(e) => setItemForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full rounded-md border border-slate-300 bg-white text-slate-900 placeholder-slate-400 px-2 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
            <select
              value={itemForm.category}
              onChange={(e) => setItemForm((p) => ({ ...p, category: e.target.value }))}
              className="w-full rounded-md border border-slate-300 bg-white text-slate-900 placeholder-slate-400 px-2 py-1.5 text-sm"
            >
              {STOCK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Qty</label>
            <input
              type="number"
              min={0}
              value={itemForm.qty}
              onChange={(e) => setItemForm((p) => ({ ...p, qty: e.target.value }))}
              className="w-full rounded-md border border-slate-300 bg-white text-slate-900 placeholder-slate-400 px-2 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Unit</label>
            <input
              type="text"
              placeholder="ltr, pcs…"
              value={itemForm.unit}
              onChange={(e) => setItemForm((p) => ({ ...p, unit: e.target.value }))}
              className="w-full rounded-md border border-slate-300 bg-white text-slate-900 placeholder-slate-400 px-2 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Low-stock at</label>
            <input
              type="number"
              min={0}
              value={itemForm.lowAt}
              onChange={(e) => setItemForm((p) => ({ ...p, lowAt: e.target.value }))}
              className="w-full rounded-md border border-slate-300 bg-white text-slate-900 placeholder-slate-400 px-2 py-1.5 text-sm"
            />
          </div>
          {itemError && <p className="text-xs text-red-600 sm:col-span-5">{itemError}</p>}
          <button
            type="submit"
            disabled={itemSaving}
            className="sm:col-span-5 justify-self-start bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-lg shadow-sm hover:shadow transition-all disabled:opacity-60"
          >
            {itemSaving ? 'Adding…' : 'Add item'}
          </button>
        </form>
      )}

      {isOwner && purchaseOpen && (
        <form onSubmit={submitPurchase} className="rounded-xl border border-slate-200 bg-white p-4 mb-6 shadow-sm grid sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Item name</label>
            <input
              type="text"
              placeholder="Matches an existing item, or creates one"
              value={purchaseForm.itemName}
              onChange={(e) => setPurchaseForm((p) => ({ ...p, itemName: e.target.value }))}
              className="w-full rounded-md border border-slate-300 bg-white text-slate-900 placeholder-slate-400 px-2 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Qty purchased</label>
            <input
              type="number"
              min={1}
              value={purchaseForm.qty}
              onChange={(e) => setPurchaseForm((p) => ({ ...p, qty: e.target.value }))}
              className="w-full rounded-md border border-slate-300 bg-white text-slate-900 placeholder-slate-400 px-2 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Unit cost (₹)</label>
            <input
              type="number"
              min={0}
              value={purchaseForm.unitCost}
              onChange={(e) => setPurchaseForm((p) => ({ ...p, unitCost: e.target.value }))}
              className="w-full rounded-md border border-slate-300 bg-white text-slate-900 placeholder-slate-400 px-2 py-1.5 text-sm"
            />
          </div>
          <div className="text-xs text-slate-500">
            Total: <span className="font-medium text-slate-700">₹{((Number(purchaseForm.qty) || 0) * (Number(purchaseForm.unitCost) || 0)).toLocaleString('en-IN')}</span>
          </div>
          {purchaseError && <p className="text-xs text-red-600 sm:col-span-4">{purchaseError}</p>}
          <button
            type="submit"
            disabled={purchaseSaving}
            className="sm:col-span-4 justify-self-start bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium px-4 py-2 rounded-lg shadow-sm hover:shadow transition-all disabled:opacity-60"
          >
            {purchaseSaving ? 'Logging…' : 'Log purchase'}
          </button>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm mb-8">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
              <th className="px-4 py-2.5 font-medium">Item</th>
              <th className="px-4 py-2.5 font-medium">Category</th>
              <th className="px-4 py-2.5 font-medium">Available</th>
              <th className="px-4 py-2.5 font-medium">Adjust</th>
              <th className="px-4 py-2.5 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400 text-sm">
                  No stock items yet.
                </td>
              </tr>
            )}
            {(showAllStock ? items : items.slice(0, 8)).map((item) => {
              return (
                <tr key={item.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-1.5 font-medium text-slate-800">{item.name}</td>
                  <td className="px-4 py-1.5 text-slate-600">{item.category}</td>
                  <td className="px-4 py-1.5">
                    <span style={{ fontFamily: 'Arial, Helvetica, sans-serif' }} className="text-black font-normal">
                      {item.qty} {item.unit}
                    </span>
                  </td>
                  <td className="px-4 py-1.5">
                    <StockQtyControl
                      item={item}
                      busy={busyId === item.id}
                      onAdjust={(delta) => adjust(item.id, delta)}
                    />
                  </td>
                  <td className="px-4 py-1.5 text-right">
                    <button
                      onClick={() => removeItem(item)}
                      disabled={busyId === item.id}
                      className="text-xs text-red-600 hover:text-red-700 disabled:opacity-60"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {items.length > 8 && (
          <button
            onClick={() => setShowAllStock((v) => !v)}
            className="w-full border-t border-slate-100 px-4 py-2.5 text-sm font-medium text-blue-600 hover:bg-slate-50 transition-colors"
          >
            {showAllStock ? 'Show less' : `Show more (${items.length - 8} more)`}
          </button>
        )}
      </div>

      {isOwner && (
        <>
          <h2 className="text-lg font-semibold mb-3 text-slate-800">Purchase log</h2>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="px-4 py-2.5 font-medium">Item</th>
                  <th className="px-4 py-2.5 font-medium">Qty</th>
                  <th className="px-4 py-2.5 font-medium">Unit cost</th>
                  <th className="px-4 py-2.5 font-medium">Total</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium text-right"></th>
                </tr>
              </thead>
              <tbody>
                {purchases.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400 text-sm">
                      No purchases logged yet.
                    </td>
                  </tr>
                )}
                {purchases.map((p) =>
                  editingId === p.id ? (
                    <tr key={p.id} className="border-b border-slate-100 last:border-0 bg-slate-50">
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={editForm.itemName}
                          onChange={(e) => setEditForm((f) => ({ ...f, itemName: e.target.value }))}
                          className="w-full min-w-[8rem] rounded-md border border-slate-300 bg-white text-slate-900 px-2 py-1 text-sm"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="number"
                          min={1}
                          value={editForm.qty}
                          onChange={(e) => setEditForm((f) => ({ ...f, qty: e.target.value }))}
                          className="w-20 rounded-md border border-slate-300 bg-white text-slate-900 px-2 py-1 text-sm"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="number"
                          min={0}
                          value={editForm.unitCost}
                          onChange={(e) => setEditForm((f) => ({ ...f, unitCost: e.target.value }))}
                          className="w-24 rounded-md border border-slate-300 bg-white text-slate-900 px-2 py-1 text-sm"
                        />
                      </td>
                      <td className="px-4 py-2 text-slate-700 font-medium">
                        ₹{((Number(editForm.qty) || 0) * (Number(editForm.unitCost) || 0)).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-2 text-slate-500 text-xs">{new Date(p.purchasedAt).toLocaleDateString('en-IN')}</td>
                      <td className="px-4 py-2">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => saveEditPurchase(p.id)}
                            disabled={busyId === p.id}
                            className="text-xs font-medium text-white bg-slate-800 hover:bg-slate-900 px-2.5 py-1 rounded-md disabled:opacity-60"
                          >
                            {busyId === p.id ? 'Saving…' : 'Save'}
                          </button>
                          <button
                            onClick={cancelEditPurchase}
                            disabled={busyId === p.id}
                            className="text-xs font-medium text-slate-500 hover:text-slate-700 disabled:opacity-60"
                          >
                            Cancel
                          </button>
                        </div>
                        {editError && <p className="text-xs text-red-600 mt-1 text-right">{editError}</p>}
                      </td>
                    </tr>
                  ) : (
                    <tr key={p.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-3 font-medium text-slate-800">{p.itemName}</td>
                      <td className="px-4 py-3 text-slate-600">{p.qty}</td>
                      <td className="px-4 py-3 text-slate-600">₹{p.unitCost.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3 text-slate-700 font-medium">₹{p.totalCost.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{new Date(p.purchasedAt).toLocaleDateString('en-IN')}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <button
                            onClick={() => startEditPurchase(p)}
                            className="text-xs font-medium text-blue-600 hover:text-blue-700"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => deletePurchase(p)}
                            disabled={busyId === p.id}
                            className="text-xs font-medium text-red-600 hover:text-red-700 disabled:opacity-60"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}


// Quantity control: (−) [ type exact available ] (+). Typing a number and
// pressing Enter (or leaving the box) sets the stock to that exact amount.
function StockQtyControl({
  item,
  busy,
  onAdjust,
}: {
  item: StockItem;
  busy: boolean;
  onAdjust: (delta: number) => void;
}) {
  const [val, setVal] = useState(String(item.qty));
  useEffect(() => {
    setVal(String(item.qty));
  }, [item.qty]);

  const commit = () => {
    const target = Number(val);
    if (!Number.isFinite(target) || target < 0) {
      setVal(String(item.qty));
      return;
    }
    const delta = target - item.qty;
    if (delta !== 0) onAdjust(delta);
  };

  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => onAdjust(-1)}
        disabled={busy}
        className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm transition-colors disabled:opacity-60"
      >
        −
      </button>
      <input
        type="number"
        min={0}
        value={val}
        disabled={busy}
        title="Type an exact amount"
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
        }}
        onBlur={commit}
        className="w-14 text-center rounded-md border border-slate-300 bg-white text-slate-900 py-0.5 text-sm"
      />
      <button
        onClick={() => onAdjust(1)}
        disabled={busy}
        className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm transition-colors disabled:opacity-60"
      >
        +
      </button>
    </div>
  );
}
