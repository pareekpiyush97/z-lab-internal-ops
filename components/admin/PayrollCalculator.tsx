'use client';

import { useState } from 'react';
import { adminFetch } from '@/lib/adminFetch';
import type { PayrollRow, PayType } from '@/lib/types';

const money = (n: number) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`;

function payout(r: PayrollRow): number {
  const worked = r.present + 0.5 * r.half;
  if (r.payType === 'daily') return Math.round(r.payRate * worked);
  const perDay = r.payRate / 30;
  return Math.max(0, Math.round(r.payRate - perDay * (r.leave + 0.5 * r.half)));
}

export default function PayrollCalculator({ initialRows, initialMonth }: { initialRows: PayrollRow[]; initialMonth: string }) {
  const [month, setMonth] = useState(initialMonth);
  const [rows, setRows] = useState<PayrollRow[]>(initialRows);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadMonth = async (m: string) => {
    if (!m) return;
    setMonth(m);
    setLoading(true);
    try {
      const res = await adminFetch(`/api/admin/payroll?month=${m}`);
      if (res.ok) {
        const b = await res.json();
        setRows(b.rows);
      }
    } finally {
      setLoading(false);
    }
  };

  const updateRow = (id: string, field: 'payType' | 'payRate', value: PayType | number) =>
    setRows((rs) => rs.map((r) => (r.employeeId === id ? { ...r, [field]: value } : r)));

  const saveRow = async (id: string) => {
    const r = rows.find((x) => x.employeeId === id);
    if (!r) return;
    setSavingId(id);
    try {
      const res = await adminFetch(`/api/admin/employees/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payType: r.payType, payRate: Math.round(Number(r.payRate) || 0) }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        alert(b.error || 'Could not save.');
      }
    } finally {
      setSavingId(null);
    }
  };

  const total = rows.reduce((s, r) => s + payout(r), 0);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="text-sm text-paperdim">Month</label>
        <input type="month" value={month} onChange={(e) => loadMonth(e.target.value)} className="bg-panel2 border border-line rounded-lg px-3 py-2 text-sm text-paper" />
        {loading && <span className="text-xs text-paperdim">Loading…</span>}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-600 border-b border-slate-200">
              <th className="px-4 py-2.5 font-medium">Employee</th>
              <th className="px-4 py-2.5 font-medium">Pay type</th>
              <th className="px-4 py-2.5 font-medium">Rate (₹)</th>
              <th className="px-4 py-2.5 font-medium text-center">Present</th>
              <th className="px-4 py-2.5 font-medium text-center">½ day</th>
              <th className="px-4 py-2.5 font-medium text-center">Leave</th>
              <th className="px-4 py-2.5 font-medium text-right">Payout</th>
              <th className="px-4 py-2.5 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-6 text-center text-slate-400">No employees yet — add them on the Attendance page.</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.employeeId} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-2.5 font-medium text-slate-800">{r.name}</td>
                <td className="px-4 py-2.5">
                  <select value={r.payType} onChange={(e) => updateRow(r.employeeId, 'payType', e.target.value as PayType)} className="border border-slate-300 bg-white text-slate-900 rounded px-2 py-1 text-xs">
                    <option value="daily">Per day</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </td>
                <td className="px-4 py-2.5">
                  <input value={r.payRate} onChange={(e) => updateRow(r.employeeId, 'payRate', Number(e.target.value) || 0)} inputMode="numeric" className="w-24 border border-slate-300 bg-white text-slate-900 rounded px-2 py-1 text-xs" />
                </td>
                <td className="px-4 py-2.5 text-center text-slate-700">{r.present}</td>
                <td className="px-4 py-2.5 text-center text-slate-700">{r.half}</td>
                <td className="px-4 py-2.5 text-center text-slate-700">{r.leave}</td>
                <td className="px-4 py-2.5 text-right font-semibold text-slate-900">{money(payout(r))}</td>
                <td className="px-4 py-2.5">
                  <button onClick={() => saveRow(r.employeeId)} disabled={savingId === r.employeeId} className="text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50">
                    {savingId === r.employeeId ? '…' : 'Save'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50">
                <td colSpan={6} className="px-4 py-3 font-semibold text-slate-700">Total monthly payout</td>
                <td className="px-4 py-3 text-right font-bold text-slate-900">{money(total)}</td>
                <td></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="text-xs text-paperdim mt-3">
        <b>Per day:</b> rate × (present + ½·half-days). <b>Monthly:</b> salary − (salary ÷ 30) × (leave + ½·half-days). Rate daal ke <b>Save</b> dabao — payout apne aap update hota hai.
      </p>
    </div>
  );
}
