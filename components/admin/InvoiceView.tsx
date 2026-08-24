'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Invoice, InvoiceBusinessProfile } from '@/lib/types';

const money = (n: number) => `₹${(n || 0).toLocaleString('en-IN')}`;
const rs = (n: number) => `Rs. ${(n || 0).toLocaleString('en-IN')}`;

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

async function dataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = () => resolve(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export default function InvoiceView({ invoice, profile }: { invoice: Invoice; profile: InvoiceBusinessProfile }) {
  const cgstPct = invoice.gstRate / 2;
  const [downloading, setDownloading] = useState(false);

  const downloadPdf = async () => {
    setDownloading(true);
    try {
      const { default: jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const W = doc.internal.pageSize.getWidth();
      const H = doc.internal.pageSize.getHeight();
      const M = 40;
      let y = 54;

      // Header: TAX INVOICE + number/date
      doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(20).text('TAX INVOICE', M, y);
      doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(90);
      doc.text('No: ' + invoice.invoiceNumber, W - M, y - 8, { align: 'right' });
      doc.text('Date: ' + new Date(invoice.createdAt).toLocaleDateString('en-IN'), W - M, y + 4, { align: 'right' });
      y += 18;
      doc.setDrawColor(210).line(M, y, W - M, y);
      y += 20;

      // Bill To (client) — top
      doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(130).text('BILL TO', M, y);
      y += 14;
      doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(20).text(invoice.customerName, M, y);
      y += 14;
      doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(80);
      if (invoice.customerPhone) { doc.text(invoice.customerPhone, M, y); y += 12; }
      if (invoice.customerAddress) { doc.text(invoice.customerAddress, M, y); y += 12; }
      if (invoice.customerGstin) { doc.setFont('helvetica', 'bold').setTextColor(30).text('GSTIN: ' + invoice.customerGstin, M, y); y += 12; }
      y += 12;

      // items
      doc.setFillColor(245, 246, 248).rect(M, y - 12, W - 2 * M, 20, 'F');
      doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(90);
      doc.text('#', M + 6, y);
      doc.text('Description', M + 28, y);
      doc.text('Amount', W - M - 6, y, { align: 'right' });
      y += 10;
      doc.setDrawColor(220).line(M, y, W - M, y);
      y += 14;
      doc.setFont('helvetica', 'normal').setTextColor(30);
      invoice.items.forEach((it, i) => {
        doc.text(String(i + 1), M + 6, y);
        doc.text(String(it.description).slice(0, 70), M + 28, y);
        doc.text(rs(it.amount), W - M - 6, y, { align: 'right' });
        y += 13;
        doc.setDrawColor(238).line(M, y - 4, W - M, y - 4);
      });
      y += 12;

      const tl = W - M - 190;
      const tr = W - M;
      const row = (label: string, val: string, bold = false) => {
        doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(bold ? 11 : 9).setTextColor(bold ? 20 : 80);
        doc.text(label, tl, y);
        doc.setTextColor(20).text(val, tr, y, { align: 'right' });
        y += bold ? 17 : 14;
      };
      row('Taxable value', rs(invoice.taxable));
      row(`CGST (${cgstPct}%)`, rs(invoice.cgst));
      row(`SGST (${cgstPct}%)`, rs(invoice.sgst));
      doc.setDrawColor(160).line(tl, y - 5, tr, y - 5);
      y += 3;
      row('Total', rs(invoice.total), true);
      y += 8;
      doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(90);
      doc.text('Amount in words: ' + inWords(invoice.total) + ' Rupees Only', M, y);

      // Footer: Z Lab official details (bottom) with logo
      const fy = H - 96;
      doc.setDrawColor(210).line(M, fy, W - M, fy);
      const logo = await dataUrl('/zlab-logo-dark.png');
      let tx = M;
      if (logo) {
        try { doc.addImage(logo, 'PNG', M, fy + 12, 84, 31); tx = M + 96; } catch { /* ignore */ }
      }
      doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(20).text(profile.name || 'Z Lab Design', tx, fy + 22);
      doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(90);
      if (profile.address) doc.text(profile.address, tx, fy + 34, { maxWidth: W - tx - M });
      doc.setFont('helvetica', 'bold').setTextColor(30).text('GSTIN: ' + (profile.gstin || '-') + (profile.phone ? '   Phone: ' + profile.phone : ''), tx, fy + 48);
      doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(150).text(
        (invoice.gstInclusive ? 'Prices are inclusive of GST.' : 'GST added on the taxable value.') + ' Computer-generated invoice.',
        M,
        fy + 66
      );

      doc.save(`${invoice.invoiceNumber}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div>
      <div className="no-print mb-4 flex items-center gap-3">
        <Link href="/admin/invoices" className="text-sm text-accent hover:underline">← Back to invoices</Link>
        <button onClick={() => window.print()} className="ml-auto text-sm font-medium border border-line hover:border-paperdim text-paper px-4 py-2 rounded-lg">Print</button>
        <button onClick={downloadPdf} disabled={downloading} className="text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow-sm disabled:opacity-60">
          {downloading ? 'Preparing…' : '⬇ Download PDF'}
        </button>
      </div>

      <div className="invoice-sheet bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm max-w-3xl mx-auto p-8">
        {/* Header */}
        <div className="flex justify-between items-start border-b border-slate-200 pb-4 mb-5">
          <div className="text-2xl font-bold tracking-wide">TAX INVOICE</div>
          <div className="text-right">
            <div className="text-xs text-slate-600">No: <span className="font-mono font-medium text-slate-800">{invoice.invoiceNumber}</span></div>
            <div className="text-xs text-slate-600">Date: {new Date(invoice.createdAt).toLocaleDateString('en-IN')}</div>
          </div>
        </div>

        {/* Bill To (client) — top */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 mb-6">
          <div className="text-[11px] uppercase tracking-wide text-slate-500 mb-1">Bill To</div>
          <div className="font-bold text-lg text-slate-900">{invoice.customerName}</div>
          {invoice.customerPhone && <div className="text-xs text-slate-600">{invoice.customerPhone}</div>}
          {invoice.customerAddress && <div className="text-xs text-slate-600">{invoice.customerAddress}</div>}
          {invoice.customerGstin && <div className="text-xs text-slate-800 font-semibold mt-0.5">GSTIN: {invoice.customerGstin}</div>}
        </div>

        {/* Items */}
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

        {/* Z Lab official details — footer */}
        <div className="mt-8 pt-4 border-t border-slate-200 flex items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/zlab-logo-dark.png" alt="Z Lab Design" className="h-10 w-auto shrink-0" />
          <div className="text-xs text-slate-600 leading-relaxed">
            <div className="font-bold text-slate-900">{profile.name || 'Z Lab Design'}</div>
            {profile.address && <div className="whitespace-pre-line">{profile.address}</div>}
            <div className="font-semibold text-slate-800 mt-0.5">GSTIN: {profile.gstin || '—'}{profile.phone ? ` · ${profile.phone}` : ''}</div>
          </div>
        </div>
        <div className="text-[11px] text-slate-400 mt-3">
          {invoice.gstInclusive ? 'Prices are inclusive of GST.' : 'GST added on the taxable value.'} This is a computer-generated invoice.
        </div>
      </div>
    </div>
  );
}
