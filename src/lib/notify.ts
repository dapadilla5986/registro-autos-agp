// Notificaciones tipo toast (reemplazan a window.alert en la app).
// Uso: notify('Texto'); notify('Texto', 'ok' | 'warn' | 'bad')
export type ToastKind = 'info' | 'ok' | 'warn' | 'bad';

export interface ToastEvent {
  id: number;
  text: string;
  kind: ToastKind;
}

let seq = 0;

function inferKind(text: string): ToastKind {
  const t = text.toLowerCase();
  if (/error|no reconocido|no se pudo|fall|inválid|rechaz|bloquead/.test(t)) return 'bad';
  if (/falta|por favor|debe|requer|advertencia|pendiente|¿deseas/.test(t)) return 'warn';
  if (/✅|éxito|exito|registrad|autorizad|habilitad|finalizad|reconocido|completad|generad/.test(t)) return 'ok';
  return 'info';
}

export function notify(text: string, kind?: ToastKind) {
  if (typeof window === 'undefined') return;
  const ev: ToastEvent = { id: ++seq, text: String(text), kind: kind || inferKind(String(text)) };
  window.dispatchEvent(new CustomEvent<ToastEvent>('agp:toast', { detail: ev }));
}
