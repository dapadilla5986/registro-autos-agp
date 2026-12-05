'use client';

import { useEffect, useRef } from 'react';

/**
 * Accesibilidad de los modales (estándar LoroAPI): se coloca como primer hijo del velo
 * `fixed inset-0` de un modal. Marca el velo como diálogo modal, lleva el foco adentro,
 * lo atrapa con Tab / Shift+Tab, cierra con Esc y devuelve el foco al cerrar.
 * Solo el modal de más arriba responde a Esc. No cambia la lógica del modal.
 */
const pila: HTMLElement[] = [];
const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function FocoModal({ onClose, label }: { onClose: () => void; label: string }) {
  const marca = useRef<HTMLSpanElement>(null);
  const cerrar = useRef(onClose);
  cerrar.current = onClose;

  useEffect(() => {
    const velo = marca.current?.parentElement;
    if (!velo) return;
    const previo = document.activeElement as HTMLElement | null;
    velo.setAttribute('role', 'dialog');
    velo.setAttribute('aria-modal', 'true');
    velo.setAttribute('aria-label', label);
    pila.push(velo);

    const enfocables = () =>
      Array.from(velo.querySelectorAll<HTMLElement>(ENFOCABLES)).filter((el) => el.offsetParent !== null || el === document.activeElement);

    // Foco inicial: el primer campo si lo hay; si no, el primer control
    const inicial = velo.querySelector<HTMLElement>('input:not([type="hidden"]):not([disabled]), textarea, select') || enfocables()[0];
    inicial?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (pila[pila.length - 1] !== velo) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cerrar.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const lista = enfocables();
      if (!lista.length) { e.preventDefault(); return; }
      const primero = lista[0];
      const ultimo = lista[lista.length - 1];
      const activo = document.activeElement as HTMLElement | null;
      if (!activo || !velo.contains(activo)) { e.preventDefault(); primero.focus(); return; }
      if (e.shiftKey && activo === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && activo === ultimo) { e.preventDefault(); primero.focus(); }
    };
    document.addEventListener('keydown', onKey, true);

    return () => {
      document.removeEventListener('keydown', onKey, true);
      const i = pila.lastIndexOf(velo);
      if (i >= 0) pila.splice(i, 1);
      if (previo && document.contains(previo)) previo.focus({ preventScroll: true });
    };
  }, [label]);

  return <span ref={marca} hidden />;
}
