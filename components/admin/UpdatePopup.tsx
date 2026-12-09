'use client';

import { useEffect, useState } from 'react';

// Bump the version suffix to re-show the popup after a future update.
const UPDATE_KEY = 'techplus_update_seen_v1';

export default function UpdatePopup() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(UPDATE_KEY)) setShow(true);
    } catch {
      /* localStorage unavailable — just don't show */
    }
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(UPDATE_KEY, '1');
    } catch {
      /* ignore */
    }
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={dismiss} />
      <div className="relative w-full max-w-md rounded-2xl border border-line bg-panel p-6 shadow-xl">
        <div className="text-3xl mb-1">🎉</div>
        <h2 className="text-lg font-semibold text-paper mb-1">TechPlus OS update!</h2>
        <p className="text-sm text-paperdim mb-4">Naye features add ho gaye hain:</p>
        <ul className="text-sm text-paper space-y-3 mb-5">
          <li className="flex gap-2">
            <span>📊</span>
            <span><strong>Export to Excel</strong> — saara data ek click me .xlsx file me download (Work page + Backup page pe button).</span>
          </li>
          <li className="flex gap-2">
            <span>♻️</span>
            <span><strong>Backup &amp; Recovery</strong> — delete hua data ab Trash me 10 din tak rehta hai (Restore se wapas), aur roz apne-aap backup banta hai.</span>
          </li>
        </ul>
        <button
          onClick={dismiss}
          className="w-full text-sm font-semibold bg-accent hover:brightness-110 text-ink px-4 py-2.5 rounded-lg"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
