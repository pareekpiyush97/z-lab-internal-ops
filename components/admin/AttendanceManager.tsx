'use client';

import { useState } from 'react';
import { adminFetch } from '@/lib/adminFetch';
import type { Employee, AttendanceRecord, AttendanceStatus } from '@/lib/types';

const STATUS_STYLES: Record<AttendanceStatus, string> = {
  present: 'bg-emerald-100 text-emerald-800',
  half_day: 'bg-amber-100 text-amber-800',
  leave: 'bg-slate-200 text-slate-700',
  absent: 'bg-slate-100 text-slate-400',
};
const STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'Present',
  half_day: 'Half-day',
  leave: 'Leave',
  absent: 'Absent',
};

export default function AttendanceManager({
  initialEmployees,
  initialDate,
  initialRecords,
  isOwner,
}: {
  initialEmployees: Employee[];
  initialDate: string;
  initialRecords: AttendanceRecord[];
  isOwner: boolean;
}) {
  const [employees, setEmployees] = useState(initialEmployees);
  const [date, setDate] = useState(initialDate);
  const [records, setRecords] = useState<AttendanceRecord[]>(initialRecords);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ status: AttendanceStatus; checkIn: string; checkOut: string }>({
    status: 'present',
    checkIn: '',
    checkOut: '',
  });
  const [addName, setAddName] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  const recordFor = (empId: string) => records.find((r) => r.employeeId === empId) || null;

  const loadDate = async (d: string) => {
    setDate(d);
    setEditingId(null);
    const res = await adminFetch(`/api/admin/attendance?date=${d}`);
    if (res.ok) {
      const body = await res.json();
      setRecords(body.records);
    }
  };

  const upsertRecord = (rec: AttendanceRecord | null, empId: string) => {
    setRecords((prev) => {
      const others = prev.filter((r) => r.employeeId !== empId);
      return rec ? [...others, rec] : others;
    });
  };

  const mark = async (empId: string, action: 'checkin' | 'checkout' | 'half_day' | 'leave' | 'present' | 'absent') => {
    setBusyId(empId);
    try {
      const res = await adminFetch('/api/admin/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId: empId, date, action }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) upsertRecord(body.record, empId);
      else alert(body.error || 'Could not mark attendance.');
    } finally {
      setBusyId(null);
    }
  };

  const openEdit = (empId: string) => {
    const r = recordFor(empId);
    setEditingId(empId);
    setEditForm({ status: r?.status || 'present', checkIn: r?.checkIn || '', checkOut: r?.checkOut || '' });
  };
  const saveEdit = async (empId: string) => {
    setBusyId(empId);
    try {
      const res = await adminFetch('/api/admin/attendance', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeId: empId,
          date,
          status: editForm.status,
          checkIn: editForm.checkIn || null,
          checkOut: editForm.checkOut || null,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        upsertRecord(body.record ?? null, empId);
        setEditingId(null);
      } else alert(body.error || 'Could not save.');
    } finally {
      setBusyId(null);
    }
  };

  const addEmployee = async () => {
    const name = addName.trim();
    if (!name) return;
    const res = await adminFetch('/api/admin/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      setEmployees((p) => [...p, body.employee as Employee].sort((a, b) => a.name.localeCompare(b.name)));
      setAddName('');
      setAddOpen(false);
    } else alert(body.error || 'Could not add employee.');
  };
  const removeEmployee = async (emp: Employee) => {
    if (!confirm(`Remove ${emp.name}? Their past attendance stays saved.`)) return;
    const res = await adminFetch(`/api/admin/employees/${emp.id}`, { method: 'DELETE' });
    if (res.ok) setEmployees((p) => p.filter((e) => e.id !== emp.id));
    else {
      const b = await res.json().catch(() => ({}));
      alert(b.error || 'Could not remove employee.');
    }
  };

  const present = employees.filter((e) => {
    const r = recordFor(e.id);
    return r && (r.status === 'present' || r.status === 'half_day');
  }).length;
  const onLeave = employees.filter((e) => recordFor(e.id)?.status === 'leave').length;
  const absent = employees.length - employees.filter((e) => recordFor(e.id)).length;

  const inputDark = 'bg-panel2 border border-line rounded-lg px-3 py-2 text-sm text-paper placeholder-paperdim focus:outline-none focus:border-accent';

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="text-sm text-paperdim">Date</label>
        <input type="date" value={date} onChange={(e) => loadDate(e.target.value)} className={inputDark} />
        <div className="text-xs text-paperdim">
          Present <span className="text-paper font-medium">{present}</span> · Leave{' '}
          <span className="text-paper font-medium">{onLeave}</span> · Absent <span className="text-paper font-medium">{absent}</span>
        </div>
        {isOwner && (
          <button
            onClick={() => setAddOpen((v) => !v)}
            className="ml-auto text-sm font-semibold bg-accent hover:brightness-110 text-ink px-4 py-2 rounded-lg transition"
          >
            {addOpen ? 'Close' : '+ Add employee'}
          </button>
        )}
      </div>

      {isOwner && addOpen && (
        <div className="mb-4 flex items-center gap-2">
          <input
            value={addName}
            onChange={(e) => setAddName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addEmployee()}
            placeholder="Employee name"
            className={inputDark}
          />
          <button onClick={addEmployee} className="text-sm font-semibold bg-accent hover:brightness-110 text-ink px-4 py-2 rounded-lg">
            Save
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-600 border-b border-slate-200">
              <th className="px-4 py-2.5 font-medium">Employee</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">In</th>
              <th className="px-4 py-2.5 font-medium">Out</th>
              <th className="px-4 py-2.5 font-medium">Mark</th>
            </tr>
          </thead>
          <tbody>
            {employees.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  No employees yet.{isOwner ? ' Add one above.' : ''}
                </td>
              </tr>
            )}
            {employees.map((emp) => {
              const r = recordFor(emp.id);
              const status = r?.status || 'absent';
              const editing = editingId === emp.id;
              return (
                <tr key={emp.id} className="border-b border-slate-100 last:border-0 align-top">
                  <td className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap">
                    {emp.name}
                    {isOwner && (
                      <button onClick={() => removeEmployee(emp)} className="ml-2 text-[11px] text-red-500 hover:text-red-600">
                        remove
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_STYLES[status]}`}>
                      {STATUS_LABELS[status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{r?.checkIn || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{r?.checkOut || '—'}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {!editing ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          disabled={busyId === emp.id || !!r?.checkIn}
                          onClick={() => mark(emp.id, 'checkin')}
                          className="text-xs bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white px-2.5 py-1 rounded-md transition-colors"
                        >
                          In
                        </button>
                        <button
                          disabled={busyId === emp.id || !r?.checkIn || !!r?.checkOut}
                          onClick={() => mark(emp.id, 'checkout')}
                          className="text-xs bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white px-2.5 py-1 rounded-md transition-colors"
                        >
                          Out
                        </button>
                        <button
                          disabled={busyId === emp.id}
                          onClick={() => mark(emp.id, 'present')}
                          className="text-xs border border-emerald-300 text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 px-2.5 py-1 rounded-md transition-colors"
                        >
                          Present
                        </button>
                        <button
                          disabled={busyId === emp.id}
                          onClick={() => mark(emp.id, 'absent')}
                          className="text-xs border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-40 px-2.5 py-1 rounded-md transition-colors"
                        >
                          Absent
                        </button>
                        <button
                          disabled={busyId === emp.id}
                          onClick={() => mark(emp.id, 'half_day')}
                          className="text-xs border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 px-2.5 py-1 rounded-md transition-colors"
                        >
                          ½ day
                        </button>
                        <button
                          disabled={busyId === emp.id}
                          onClick={() => mark(emp.id, 'leave')}
                          className="text-xs border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 px-2.5 py-1 rounded-md transition-colors"
                        >
                          Leave
                        </button>
                        {isOwner && (
                          <button onClick={() => openEdit(emp.id)} className="text-xs text-slate-500 hover:text-blue-600 underline ml-1">
                            edit
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <select
                          value={editForm.status}
                          onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value as AttendanceStatus }))}
                          className="text-xs border border-slate-300 bg-white text-slate-900 rounded px-2 py-1"
                        >
                          <option value="present">Present</option>
                          <option value="half_day">Half-day</option>
                          <option value="leave">Leave</option>
                          <option value="absent">Absent (clear)</option>
                        </select>
                        <input
                          type="time"
                          value={editForm.checkIn}
                          onChange={(e) => setEditForm((f) => ({ ...f, checkIn: e.target.value }))}
                          className="text-xs border border-slate-300 bg-white text-slate-900 rounded px-2 py-1"
                        />
                        <input
                          type="time"
                          value={editForm.checkOut}
                          onChange={(e) => setEditForm((f) => ({ ...f, checkOut: e.target.value }))}
                          className="text-xs border border-slate-300 bg-white text-slate-900 rounded px-2 py-1"
                        />
                        <button onClick={() => saveEdit(emp.id)} className="text-xs bg-slate-800 hover:bg-slate-900 text-white px-2.5 py-1 rounded-md">
                          Save
                        </button>
                        <button onClick={() => setEditingId(null)} className="text-xs text-slate-500 hover:text-slate-800">
                          Cancel
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!isOwner && (
        <p className="mt-3 text-xs text-paperdim">
          Aap attendance laga sakte ho (In / Out / Half-day / Leave). Galti sudhaarne ke liye owner se kaho.
        </p>
      )}
    </div>
  );
}
