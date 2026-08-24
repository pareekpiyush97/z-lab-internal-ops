'use client';

import Link from 'next/link';
import type { Invoice, InvoiceBusinessProfile } from '@/lib/types';

const money = (n: number) => `₹${(n || 0).toLocaleString('en-IN')}`;

function inWords(n: number): string {
  let num = Math.round(n);
  if (num === 0) return 'Zero';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (x: number): string => (x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : ''));
  const three = (x: number): string => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  let res = '';
  const crore = Math.floor(num / 10000000); num %= 10000000;
  const lakh = Math.floor(num / 100000); num %= 100000;
  const thousand = Math.floor(num / 1000); num %= 1000;
  if (crore) res += three(crore) + ' Crore ';
  if (lakh) res += three(lakh) + ' Lakh ';
  if (thousand) res += three(thousand) + ' Thousand ';
  if (num) res += three(num);
  return res.trim();
}

export default function InvoiceView({ invoice, profile }: { invoice: Invoice; profile: InvoiceBusinessProfile }) {
  const cgstPct = invoice.gstRate / 2;
  return (
    <div>
      <div className="no-print mb-4 flex items-center gap-3">
        <Link href="/admin/invoices" className="text-sm text-accent hover:underline">← Back to invoices</Link>
        <button onClick={() => window.print()} className="ml-auto text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow-sm">
          Print / Download PDF
        </button>
      </div>

      <div className="invoice-sheet bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm max-w-3xl mx-auto p-8">
        <div className="flex justify-between items-start border-b border-slate-200 pb-4 mb-4">
          <div>
            <div className="text-xl font-bold">{profile.name || 'Z Lab Design'}</div>
            <div className="text-xs text-slate-600 mt-1 whitespace-pre-line">{profile.address}</div>
            {profile.phone && <div className="text-xs text-slate-600">Phone: {profile.phone}</div>}
            <div className="text-xs text-slate-800 mt-1 font-medium">GSTIN: {profile.gstin || '—'}</div>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold tracking-wide">TAX INVOICE</div>
            <div className="text-xs text-slate-600 mt-1">No: <span className="font-mono">{invoice.invoiceNumber}</span></div>
            <div className="text-xs text-slate-600">Date: {new Date(invoice.createdAt).toLocaleDateString('en-IN')}</div>
          </div>
        </div>

        <div className="mb-4">
          <div className="text-[11px] uppercase tracking-wide text-slate-500">Bill To</div>
          <div className="font-semibold">{invoice.customerName}</div>
          {invoice.customerPhone && <div className="text-xs text-slate-600">{invoice.customerPhone}</div>}
          {invoice.customerAddress && <div className="text-xs text-slate-600">{invoice.customerAddress}</div>}
        </div>

        <table className="w-full text-sm border border-slate-200 mb-4">
          <thead>
            <tr className="bg-slate-50 text-left text-xs text-slate-600">
              <th className="px-3 py-2 border-b border-slate-200 w-8">#</th>
              <th className="px-3 py-2 border-b border-slate-200">Description</th>
              <th className="px-3 py-2 border-b border-slate-200 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((it, i) => (
              <tr key={i}>
                <td className="px-3 py-2 border-b border-slate-100">{i + 1}</td>
                <td className="px-3 py-2 border-b border-slate-100">{it.description}</td>
                <td className="px-3 py-2 border-b border-slate-100 text-right">{money(it.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end">
          <div className="w-64 text-sm">
            <div className="flex justify-between py-1"><span className="text-slate-600">Taxable value</span><span>{money(invoice.taxable)}</span></div>
            <div className="flex justify-between py-1"><span className="text-slate-600">CGST ({cgstPct}%)</span><span>{money(invoice.cgst)}</span></div>
            <div className="flex justify-between py-1"><span className="text-slate-600">SGST ({cgstPct}%)</span><span>{money(invoice.sgst)}</span></div>
            <div className="flex justify-between py-2 border-t border-slate-300 font-bold text-base"><span>Total</span><span>{money(invoice.total)}</span></div>
          </div>
        </div>

        <div className="text-xs text-slate-600 mt-2">Amount in words: <span className="font-medium">{inWords(invoice.total)} Rupees Only</span></div>
        <div className="text-[11px] text-slate-500 mt-6 pt-4 border-t border-slate-200">
          {invoice.gstInclusive ? 'Prices are inclusive of GST.' : 'GST added on the taxable value.'} This is a computer-generated invoice.
        </div>
      </div>
    </div>
  );
}
