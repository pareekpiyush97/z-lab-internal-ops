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
  const dateStr = new Date(invoice.createdAt).toLocaleDateString('en-IN');
  const [downloading, setDownloading] = useState(false);

  const downloadPdf = async () => {
    setDownloading(true);
    try {
      const { default: jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const W = doc.internal.pageSize.getWidth();
      const M = 40;
      let y = 50;

      // Seller (Z Lab) — top, with logo
      const logo = await dataUrl('/zlab-logo-dark.png');
      let tx = M;
      if (logo) {
        try { doc.addImage(logo, 'PNG', M, y - 6, 78, 29); tx = M + 90; } catch { /* ignore */ }
      }
      doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(20).text(profile.name || 'Z Lab Design', tx, y + 4);
      doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(80);
      let sy = y + 16;
      if (profile.address) { doc.text(profile.address, tx, sy, { maxWidth: 320 }); sy += 11; }
      doc.setFont('helvetica', 'bold').setTextColor(30).text('GSTIN ' + (profile.gstin || '-'), tx, sy); sy += 11;
      if (profile.phone) { doc.setFont('helvetica', 'normal').setTextColor(80).text('Phone: ' + profile.phone, tx, sy); sy += 11; }
      if (profile.email) { doc.setFont('helvetica', 'normal').setTextColor(80).text(profile.email, tx, sy); sy += 11; }
      doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(20).text('TAX INVOICE', W - M, y + 4, { align: 'right' });
      y = Math.max(sy, y + 40) + 6;
      doc.setDrawColor(160).setLineWidth(1).line(M, y, W - M, y);
      doc.setLineWidth(0.5);
      y += 16;

      // Invoice No / Date
      doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(60);
      doc.text('Invoice No.', M, y);
      doc.setFont('helvetica', 'bold').setTextColor(20).text(': ' + invoice.invoiceNumber, M + 90, y);
      y += 15;
      doc.setFont('helvetica', 'normal').setTextColor(60).text('Invoice Date', M, y);
      doc.setFont('helvetica', 'bold').setTextColor(20).text(': ' + dateStr, M + 90, y);
      y += 12;
      doc.setDrawColor(200).line(M, y, W - M, y);
      y += 4;

      // Bill To bar
      doc.setFillColor(238, 240, 243).rect(M, y, W - 2 * M, 20, 'F');
      doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(30).text('Bill To', M + 6, y + 14);
      y += 34;

      // Buyer
      doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(20).text(invoice.customerName, M, y); y += 13;
      doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(80);
      if (invoice.customerAddress) { doc.text(invoice.customerAddress, M, y, { maxWidth: 360 }); y += 12; }
      if (invoice.customerPhone) { doc.text(invoice.customerPhone, M, y); y += 12; }
      if (invoice.customerGstin) { doc.setFont('helvetica', 'bold').setTextColor(30).text('GSTIN ' + invoice.customerGstin, M, y); y += 12; }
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
      doc.text('Amount in words: ' + inWords(invoice.total) + ' Rupees Only', M, y); y += 24;
      doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(60);
      doc.text('For ' + (profile.name || 'Z Lab Design'), W - M, y, { align: 'right' });
      doc.setDrawColor(150).line(W - M - 130, y + 34, W - M, y + 34);
      doc.setFontSize(8).setTextColor(90).text('Authorized Signatory', W - M, y + 44, { align: 'right' });
      y += 60;
      doc.setTextColor(150).setFontSize(7.5).text(
        (invoice.gstInclusive ? 'Prices are inclusive of GST.' : 'GST added on the taxable value.') + ' This is a computer-generated invoice.',
        M, y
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

      <div className="invoice-sheet bg-white text-slate-900 border border-slate-800 max-w-3xl mx-auto text-sm">
        {/* Seller (Z Lab) header */}
        <div className="flex justify-between items-start gap-4 p-4 border-b-2 border-slate-800">
          <div className="flex items-start gap-3 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/zlab-logo-dark.png" alt="Z Lab Design" className="h-12 w-auto shrink-0" />
            <div className="text-xs text-slate-700 leading-relaxed min-w-0">
              <div className="text-base font-bold text-slate-900">{profile.name || 'Z Lab Design'}</div>
              {profile.address && <div className="whitespace-pre-line">{profile.address}</div>}
              <div className="font-semibold text-slate-900">GSTIN {profile.gstin || '\u2014'}</div>
              {profile.phone && <div>Phone: {profile.phone}</div>}
              {profile.email && <div>{profile.email}</div>}
            </div>
          </div>
          <div className="text-xl font-bold tracking-wide shrink-0">TAX INVOICE</div>
        </div>

        {/* Invoice No / Date */}
        <div className="grid grid-cols-2 border-b-2 border-slate-800">
          <div className="p-2.5 border-r border-slate-800">
            <div className="text-[11px] text-slate-500 uppercase tracking-wide">Invoice No.</div>
            <div className="font-semibold font-mono text-slate-900">{invoice.invoiceNumber}</div>
          </div>
          <div className="p-2.5">
            <div className="text-[11px] text-slate-500 uppercase tracking-wide">Invoice Date</div>
            <div className="font-semibold text-slate-900">{dateStr}</div>
          </div>
        </div>

        {/* Bill To */}
        <div className="border-b-2 border-slate-800">
          <div className="bg-slate-100 px-3 py-1.5 font-bold text-slate-800 text-xs uppercase tracking-wider border-b border-slate-300">Bill To</div>
          <div className="p-3">
            <div className="text-base font-bold text-slate-900">{invoice.customerName}</div>
            {invoice.customerAddress && <div className="text-xs text-slate-600 whitespace-pre-line">{invoice.customerAddress}</div>}
            {invoice.customerPhone && <div className="text-xs text-slate-600">Phone: {invoice.customerPhone}</div>}
            {invoice.customerGstin && <div className="text-xs text-slate-900 font-semibold mt-0.5">GSTIN {invoice.customerGstin}</div>}
          </div>
        </div>

        {/* Items */}
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-100 text-xs text-slate-700">
              <th className="border-b-2 border-slate-800 px-2 py-2 w-8 text-center">#</th>
              <th className="border-b-2 border-slate-800 px-3 py-2 text-left">Description</th>
              <th className="border-b-2 border-slate-800 border-l border-slate-300 px-3 py-2 text-right w-36">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((it, i) => (
              <tr key={i}>
                <td className="border-b border-slate-200 px-2 py-2 text-center text-slate-600">{i + 1}</td>
                <td className="border-b border-slate-200 px-3 py-2">{it.description}</td>
                <td className="border-b border-slate-200 border-l border-slate-300 px-3 py-2 text-right">{money(it.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="flex justify-end border-t-2 border-slate-800">
          <table className="text-sm">
            <tbody>
              <tr><td className="px-3 py-1.5 text-slate-600 border-b border-slate-200">Taxable value</td><td className="px-3 py-1.5 text-right border-b border-slate-200 border-l border-slate-300 w-32">{money(invoice.taxable)}</td></tr>
              <tr><td className="px-3 py-1.5 text-slate-600 border-b border-slate-200">CGST ({cgstPct}%)</td><td className="px-3 py-1.5 text-right border-b border-slate-200 border-l border-slate-300">{money(invoice.cgst)}</td></tr>
              <tr><td className="px-3 py-1.5 text-slate-600 border-b border-slate-200">SGST ({cgstPct}%)</td><td className="px-3 py-1.5 text-right border-b border-slate-200 border-l border-slate-300">{money(invoice.sgst)}</td></tr>
              <tr className="font-bold text-base bg-slate-50"><td className="px-3 py-2">Total</td><td className="px-3 py-2 text-right border-l border-slate-300">{money(invoice.total)}</td></tr>
            </tbody>
          </table>
        </div>

        {/* Amount in words */}
        <div className="px-3 py-2 border-t-2 border-slate-800 text-xs text-slate-700">
          Amount in words: <span className="font-semibold text-slate-900">{inWords(invoice.total)} Rupees Only</span>
        </div>

        {/* Footer: note + signatory */}
        <div className="flex justify-between items-end gap-4 p-3 border-t border-slate-300">
          <div className="text-[11px] text-slate-400 max-w-[55%]">
            {invoice.gstInclusive ? 'Prices are inclusive of GST.' : 'GST added on the taxable value.'} This is a computer-generated invoice.
          </div>
          <div className="text-center shrink-0">
            <div className="text-xs text-slate-700 mb-8">For {profile.name || 'Z Lab Design'}</div>
            <div className="border-t border-slate-500 pt-1 text-[11px] text-slate-600 w-40">Authorized Signatory</div>
          </div>
        </div>
      </div>
    </div>
  );
}