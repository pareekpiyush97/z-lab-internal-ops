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

      <div className="invoice-sheet bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm max-w-3xl mx-auto p-8">
        {/* Seller (Z Lab) — top */}
        <div className="flex justify-between items-start gap-4 pb-4 border-b-2 border-slate-400">
          <div className="flex items-start gap-3 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/zlab-logo-dark.png" alt="Z Lab Design" className="h-11 w-auto shrink-0" />
            <div className="text-xs text-slate-700 leading-relaxed min-w-0">
              <div className="text-base font-bold text-slate-900">{profile.name || 'Z Lab Design'}</div>
              {profile.address && <div className="whitespace-pre-line">{profile.address}</div>}
              <div className="font-semibold text-slate-800">GSTIN {profile.gstin || '—'}</div>
              {profile.phone && <div>Phone: {profile.phone}</div>}
              {profile.email && <div>{profile.email}</div>}
            </div>
          </div>
          <div className="text-xl font-bold tracking-wide shrink-0">TAX INVOICE</div>
        </div>

        {/* Invoice No / Date */}
        <div className="border-b border-slate-300 text-sm">
          <div className="flex py-2 border-b border-slate-100">
            <span className="w-40 text-slate-600">Invoice No.</span>
            <span className="font-semibold font-mono text-slate-900">: {invoice.invoiceNumber}</span>
          </div>
          <div className="flex py-2">
            <span className="w-40 text-slate-600">Invoice Date</span>
            <span className="font-semibold text-slate-900">: {dateStr}</span>
          </div>
        </div>

        {/* Bill To bar */}
        <div className="bg-slate-100 border-b border-slate-300 px-3 py-2 font-bold text-slate-800">Bill To</div>

        {/* Buyer */}
        <div className="py-3 border-b border-slate-200">
          <div className="text-base font-bold text-slate-900">{invoice.customerName}</div>
          {invoice.customerAddress && <div className="text-xs text-slate-600 whitespace-pre-line">{invoice.customerAddress}</div>}
          {invoice.customerPhone && <div className="text-xs text-slate-600">{invoice.customerPhone}</div>}
          {invoice.customerGstin && <div className="text-xs text-slate-800 font-semibold mt-0.5">GSTIN {invoice.customerGstin}</div>}
        </div>

        {/* Items */}
        <table className="w-full text-sm border border-slate-200 mt-5 mb-4">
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

        <div className="flex justify-end mt-10">
          <div className="text-center">
            <div className="text-xs text-slate-600 mb-8">For {profile.name || 'Z Lab Design'}</div>
            <div className="border-t border-slate-400 pt-1 text-[11px] text-slate-600 w-44">Authorized Signatory</div>
          </div>
        </div>

        <div className="text-[11px] text-slate-400 mt-4 pt-3 border-t border-slate-200">
          {invoice.gstInclusive ? 'Prices are inclusive of GST.' : 'GST added on the taxable value.'} This is a computer-generated invoice.
        </div>
      </div>
    </div>
  );
}
