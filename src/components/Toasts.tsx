'use client';

import React, { useEffect, useState } from 'react';
import type { ToastEvent } from '@/lib/notify';

export const Toasts: React.FC = () => {
  const [items, setItems] = useState<(ToastEvent & { saliendo?: boolean })[]>([]);

  useEffect(() => {
    const onToast = (e: Event) => {
      const t = (e as CustomEvent<ToastEvent>).detail;
      setItems((prev) => [...prev.slice(-3), t]);
      const dur = Math.min(9000, 3500 + t.text.length * 25);
      setTimeout(() => setItems((prev) => prev.map((x) => (x.id === t.id ? { ...x, saliendo: true } : x))), dur);
      setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== t.id)), dur + 320);
    };
    window.addEventListener('agp:toast', onToast);
    return () => window.removeEventListener('agp:toast', onToast);
  }, []);

  if (items.length === 0) return null;
  return (
    <div className="toast-pila" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind}${t.saliendo ? ' sale' : ''}`} onClick={() => setItems((p) => p.filter((x) => x.id !== t.id))}>
          <i aria-hidden="true" />
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
};
