'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { adminFetch } from '@/lib/adminFetch';
import type { Invoice, InvoiceBusinessProfile, Job } from '@/lib/types';

const GST_RATES = [0, 5, 12, 18, 28];
const money = (n: number) => `₹${(n || 0).toLocaleString('en-IN')}`;

function computeGst(items: { amount: number }[], gstRate: number, gstInclusive: boolean) {
  const gross = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  let taxable: number, tax: number;
  if (gstRate === 0) { taxable = gross; tax = 0; }
  else if (gstInclusive) { taxable = Math.round((gross * 100) / (100 + gstRate)); tax = gross - taxable; }
  else { taxable = gross; tax = Math.round((gross * gstRate) / 100); }
  const cgst = Math.round(tax / 2); const sgst = tax - cgst;
  return { gross, taxable, cgst, sgst, total: taxable + cgst + sgst };
}

type JobLite = Pick<Job, 'id' | 'jobNumber' | 'customerName' | 'phone' | 'services' | 'price'>;

export default function InvoicesManager({
  initialInvoices,
  profile,
  jobs,
  isOwner,
}: {
  initialInvoices: Invoice[];
  profile: InvoiceBusinessProfile;
  jobs: JobLite[];
  isOwner: boolean;
}) {
  const [invoices, setInvoices] = useState(initialInvoices);
  const [prof, setProf] = useState(profile);
  const [profForm, setProfForm] = useState(profile);
  const [profOpen, setProfOpen] = useState(false);
  const [profSaving, setProfSaving] = useState(false);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ invoiceNumber: '', customerName: '', customerPhone: '', customerAddress: '', customerGstin: '', gstRate: 18, gstInclusive: true, jobId: '' });
  const [items, setItems] = useState<{ description: string; amount: string }[]>([{ description: '', amount: '' }]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const numericItems = items.map((i) => ({ amount: Number(i.amount) || 0 }));
  const calc = useMemo(() => computeGst(numericItems, form.gstRate, form.gstInclusive), [items, form.gstRate, form.gstInclusive]);

  const dark = 'bg-panel2 border border-line rounded-lg px-3 py-2 text-sm text-paper placeholder-paperdim focus:outline-none focus:border-accent';

  const loadFromJob = (jobId: string) => {
    const job = jobs.find((j) => j.id === jobId);
    if (!job) { setForm((f) => ({ ...f, jobId: '' })); return; }
    setForm((f) => ({ ...f, jobId, customerName: job.customerName, customerPhone: job.phone || '' }));
    setItems([{ description: job.services.join(', ') || 'Detailing services', amount: job.price != null ? String(job.price) : '' }]);
  };

  const addItem = () => setItems((p) => [...p, { description: '', amount: '' }]);
  const removeItem = (i: number) => setItems((p) => p.filter((_, idx) => idx !== i));
  const updateItem = (i: number, field: 'description' | 'amount', val: string) =>
    setItems((p) => p.map((it, idx) => (idx === i ? { ...it, [field]: val } : it)));

  const resetForm = () => {
    setForm({ invoiceNumber: '', customerName: '', customerPhone: '', customerAddress: '', customerGstin: '', gstRate: 18, gstInclusive: true, jobId: '' });
    setItems([{ description: '', amount: '' }]);
    setEditingId(null);
    setErr('');
    setOpen(false);
  };

  const startEdit = (inv: Invoice) => {
    setEditingId(inv.id);
    setForm({
      invoiceNumber: inv.invoiceNumber,
      customerName: inv.customerName,
      customerPhone: inv.customerPhone || '',
      customerAddress: inv.customerAddress || '',
      customerGstin: inv.customerGstin || '',
      gstRate: inv.gstRate,
      gstInclusive: inv.gstInclusive,
      jobId: '',
    });
    setItems(inv.items.length ? inv.items.map((it) => ({ description: it.description, amount: String(it.amount) })) : [{ description: '', amount: '' }]);
    setErr('');
    setOpen(true);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submitInvoice = async () => {
    setErr('');
    if (!form.customerName.trim()) { setErr('Customer name chahiye.'); return; }
    const cleanItems = items
      .map((i) => ({ description: i.description.trim(), amount: Math.round(Number(i.amount) || 0) }))
      .filter((i) => i.description && i.amount > 0);
    if (cleanItems.length === 0) { setErr('Kam se kam ek item + amount daalo.'); return; }
    const payload = {
      invoiceNumber: form.invoiceNumber.trim() || null,
      jobId: form.jobId || null,
      customerName: form.customerName.trim(),
      customerPhone: form.customerPhone.trim() || null,
      customerAddress: form.customerAddress.trim() || null,
      customerGstin: form.customerGstin.trim() || null,
      gstRate: form.gstRate,
      gstInclusive: form.gstInclusive,
      items: cleanItems,
    };
    setSaving(true);
    try {
      if (editingId) {
        const res = await adminFetch(`/api/admin/invoices/${editingId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { setErr(body.error || 'Could not save changes.'); return; }
        setInvoices((p) => p.map((x) => (x.id === editingId ? (body.invoice as Invoice) : x)));
        resetForm();
      } else {
        const res = await adminFetch('/api/admin/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { setErr(body.error || 'Could not create invoice.'); return; }
        setInvoices((p) => [body.invoice as Invoice, ...p]);
        resetForm();
      }
    } finally { setSaving(false); }
  };

  const changeNumber = async (inv: Invoice) => {
    const next = window.prompt('Edit invoice number:', inv.invoiceNumber);
    if (next === null) return;
    const num = next.trim();
    if (!num || num === inv.invoiceNumber) return;
    const res = await adminFetch(`/api/admin/invoices/${inv.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoiceNumber: num }),
    });
    const b = await res.json().catch(() => ({}));
    if (res.ok) setInvoices((p) => p.map((x) => (x.id === inv.id ? (b.invoice as Invoice) : x)));
    else alert(b.error || 'Could not change number.');
  };

  const saveProfile = async () => {
    setProfSaving(true);
    try {
      const res = await adminFetch('/api/admin/invoices/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profForm),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) { setProf(body.profile); setProfOpen(false); }
      else alert(body.error || 'Could not save.');
    } finally { setProfSaving(false); }
  };

  return (
    <div>
      {/* Business / GST details */}
      <div className="mb-6 rounded-xl border border-line bg-panel p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-paper">{prof.name || 'Your business name'}</div>
            <div className="text-xs text-paperdim mt-0.5">{prof.address || 'Address not set'}</div>
            <div className="text-xs text-paperdim mt-0.5">
              GSTIN: <span className={prof.gstin ? 'text-paper font-medium' : 'text-red-400'}>{prof.gstin || 'not set'}</span>
              {prof.phone ? ` · ${prof.phone}` : ''}
            </div>
          </div>
          {isOwner && (
            <button onClick={() => { setProfForm(prof); setProfOpen((v) => !v); }} className="text-xs border border-line hover:border-paperdim text-paper rounded-md px-3 py-1.5 shrink-0">
              {profOpen ? 'Close' : 'Edit business details'}
            </button>
          )}
        </div>
        {!prof.gstin && (
          <p className="text-xs text-amber-400 mt-2">⚠ GSTIN abhi set nahi hai — {isOwner ? 'Edit business details se daal do.' : 'owner se GSTIN set karwaao.'} Invoice header pe yahi aayega.</p>
        )}
        {isOwner && profOpen && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input value={profForm.name} onChange={(e) => setProfForm((f) => ({ ...f, name: e.target.value }))} placeholder="Business name" className={dark} />
            <input value={profForm.gstin} onChange={(e) => setProfForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))} placeholder="GSTIN (e.g. 09ABCDE1234F1Z5)" className={dark} />
            <textarea value={profForm.address} onChange={(e) => setProfForm((f) => ({ ...f, address: e.target.value }))} placeholder="Business address (line breaks allowed)" rows={3} className={`${dark} sm:col-span-2 resize-y`} />
            <input value={profForm.phone} onChange={(e) => setProfForm((f) => ({ ...f, phone: e.target.value }))} placeholder="Phone" className={dark} />
            <input value={profForm.email} onChange={(e) => setProfForm((f) => ({ ...f, email: e.target.value }))} placeholder="Email" className={dark} />
            <div className="flex items-center gap-2">
              <button onClick={saveProfile} disabled={profSaving} className="text-sm font-semibold bg-accent hover:brightness-110 text-ink px-4 py-2 rounded-lg disabled:opacity-60">
                {profSaving ? 'Saving…' : 'Save'}
              </button>
              <button onClick={() => setProfOpen(false)} className="text-sm text-paperdim hover:text-paper">Cancel</button>
            </div>
          </div>
        )}
      </div>

      {/* New invoice */}
      <div className="mb-4">
        <button onClick={() => (open ? resetForm() : setOpen(true))} className="text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow-sm">
          {open ? 'Close' : '+ New GST invoice'}
        </button>
      </div>

      {open && (
        <div className="mb-6 rounded-xl border border-line bg-panel p-4 flex flex-col gap-3">
          <div className="text-sm font-semibold text-paper">{editingId ? 'Edit invoice' : 'New GST invoice'}</div>
          {jobs.length > 0 && !editingId && (
            <div>
              <label className="block text-xs font-medium text-paperdim mb-1">Load from a car/job (optional)</label>
              <select value={form.jobId} onChange={(e) => loadFromJob(e.target.value)} className={dark}>
                <option value="">— Manual entry —</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>{j.jobNumber} · {j.customerName}{j.price != null ? ` · ₹${j.price}` : ''}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-paperdim mb-1">Invoice number (optional — blank = auto INV-000X)</label>
            <input value={form.invoiceNumber} onChange={(e) => setForm((f) => ({ ...f, invoiceNumber: e.target.value }))} placeholder="e.g. A/2026-27/001" className={dark} />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <input value={form.customerName} onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))} placeholder="Customer name" className={dark} />
            <input value={form.customerPhone} onChange={(e) => setForm((f) => ({ ...f, customerPhone: e.target.value }))} placeholder="Phone (optional)" className={dark} />
            <input value={form.customerAddress} onChange={(e) => setForm((f) => ({ ...f, customerAddress: e.target.value }))} placeholder="Address (optional)" className={dark} />
            <input value={form.customerGstin} onChange={(e) => setForm((f) => ({ ...f, customerGstin: e.target.value.toUpperCase() }))} placeholder="Customer GSTIN (optional, for B2B)" className={dark} />
          </div>

          {/* Line items */}
          <div>
            <label className="block text-xs font-medium text-paperdim mb-1.5">Items / services</label>
            <div className="flex flex-col gap-2">
              {items.map((it, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input value={it.description} onChange={(e) => updateItem(idx, 'description', e.target.value)} placeholder="Description (e.g. Ceramic Coating)" className={`${dark} flex-1`} />
                  <input value={it.amount} onChange={(e) => updateItem(idx, 'amount', e.target.value)} inputMode="numeric" placeholder="Amount ₹" className={`${dark} w-32`} />
                  {items.length > 1 && (
                    <button onClick={() => removeItem(idx)} className="text-xs text-red-400 hover:text-red-300 shrink-0">✕</button>
                  )}
                </div>
              ))}
            </div>
            <button onClick={addItem} className="mt-2 text-xs text-accent hover:underline">+ Add item</button>
          </div>

          {/* GST controls */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label className="text-xs text-paperdim">GST rate</label>
              <select value={form.gstRate} onChange={(e) => setForm((f) => ({ ...f, gstRate: Number(e.target.value) }))} className={dark}>
                {GST_RATES.map((r) => (<option key={r} value={r}>{r}%</option>))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-paperdim">
              <input type="checkbox" checked={form.gstInclusive} onChange={(e) => setForm((f) => ({ ...f, gstInclusive: e.target.checked }))} />
              Amount already includes GST
            </label>
          </div>

          {/* Live preview */}
          <div className="rounded-lg bg-panel2 border border-line p-3 text-sm text-paper grid grid-cols-2 gap-y-1 max-w-sm">
            <span className="text-paperdim">Taxable value</span><span className="text-right">{money(calc.taxable)}</span>
            <span className="text-paperdim">CGST ({form.gstRate / 2}%)</span><span className="text-right">{money(calc.cgst)}</span>
            <span className="text-paperdim">SGST ({form.gstRate / 2}%)</span><span className="text-right">{money(calc.sgst)}</span>
            <span className="font-semibold pt-1 border-t border-line mt-1">Total</span><span className="text-right font-semibold pt-1 border-t border-line mt-1">{money(calc.total)}</span>
          </div>

          {err && <p className="text-xs text-red-400">{err}</p>}
          <div className="flex items-center gap-3">
            <button onClick={submitInvoice} disabled={saving} className="text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg disabled:opacity-60">
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create invoice'}
            </button>
            <button onClick={resetForm} className="text-sm text-paperdim hover:text-paper">Cancel</button>
          </div>
        </div>
      )}

      {/* Invoice list */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-600 border-b border-slate-200">
              <th className="px-4 py-2.5 font-medium">Invoice</th>
              <th className="px-4 py-2.5 font-medium">Customer</th>
              <th className="px-4 py-2.5 font-medium">GST</th>
              <th className="px-4 py-2.5 font-medium">Total</th>
              <th className="px-4 py-2.5 font-medium">Date</th>
              <th className="px-4 py-2.5 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {invoices.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No invoices yet.</td></tr>
            )}
            {invoices.map((inv) => (
              <tr key={inv.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{inv.invoiceNumber}</td>
                <td className="px-4 py-2.5 font-medium text-slate-800">{inv.customerName}</td>
                <td className="px-4 py-2.5 text-slate-600">{inv.gstRate}%</td>
                <td className="px-4 py-2.5 font-semibold text-slate-800">{money(inv.total)}</td>
                <td className="px-4 py-2.5 text-slate-500 text-xs">{new Date(inv.createdAt).toLocaleDateString('en-IN')}</td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                  <button onClick={() => startEdit(inv)} className="text-xs font-medium text-indigo-600 hover:text-indigo-700 mr-3">Edit</button>
                  <button onClick={() => changeNumber(inv)} className="text-xs text-slate-500 hover:text-slate-800 mr-3">Edit №</button>
                  <Link href={`/admin/invoices/${inv.id}`} className="text-xs font-medium text-indigo-600 hover:text-indigo-700">View / Print</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
