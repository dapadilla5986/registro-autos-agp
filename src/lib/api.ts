import { NextRequest, NextResponse } from 'next/server';
import { z, ZodTypeAny } from 'zod';

/** Lee y valida el cuerpo JSON. Devuelve los datos o una respuesta 400 lista para retornar. */
export async function leerCuerpo<S extends ZodTypeAny>(
  req: NextRequest,
  schema: S
): Promise<{ ok: true; data: z.infer<S> } | { ok: false; res: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { ok: false, res: NextResponse.json({ success: false, summary: 'El cuerpo de la solicitud no es JSON válido.', error: 'JSON inválido' }, { status: 400 }) };
  }
  const r = schema.safeParse(raw);
  if (!r.success) {
    const detalle = r.error.issues
      .slice(0, 8)
      .map((i) => `${i.path.join('.') || 'cuerpo'}: ${i.message}`)
      .join('; ');
    const summary = `Datos inválidos. ${detalle}`;
    return { ok: false, res: NextResponse.json({ success: false, summary, error: summary }, { status: 400 }) };
  }
  return { ok: true, data: r.data };
}

/** Respuesta 500 genérica: el detalle va solo al log del servidor. */
export function errorInterno(contexto: string, error: unknown) {
  console.error(`${contexto}:`, error);
  const summary = 'Ocurrió un error interno. Intente de nuevo; si persiste, avise a soporte.';
  return NextResponse.json({ success: false, summary, error: summary }, { status: 500 });
}

/** Estado HTTP de un resultado de agente: 200 si salió bien, 400 si fue rechazado. */
export const estadoDe = (r: { success: boolean }) => (r.success ? 200 : 400);

// Mensajes de zod en español (los usuarios ven el resumen en un toast)
z.setErrorMap((issue, ctx) => {
  if (issue.code === 'invalid_type') {
    if (issue.received === 'undefined' || issue.received === 'null') return { message: 'campo requerido' };
    return { message: `tipo inválido (se esperaba ${issue.expected})` };
  }
  if (issue.code === 'invalid_enum_value') return { message: `valor inválido; use ${issue.options.join(', ')}` };
  if (issue.code === 'too_small') return { message: issue.type === 'string' ? 'campo requerido' : `mínimo ${issue.minimum}` };
  if (issue.code === 'too_big') return { message: issue.type === 'string' ? `máximo ${issue.maximum} caracteres` : `máximo ${issue.maximum}` };
  return { message: ctx.defaultError };
});

// Piezas de esquema reutilizables
export const zPlaca = z.string().trim().min(3, 'placa requerida').max(12).transform((s) => s.toUpperCase());
export const zKm = z.coerce.number({ invalid_type_error: 'debe ser un número' }).int('debe ser entero').nonnegative('no puede ser negativo').max(5_000_000);
export const zTexto = (max = 500) => z.string().trim().max(max);
export const zHora = z.string().regex(/^\d{2}:\d{2}$/, 'formato HH:MM');
export const zFirma = z.string().max(400_000, 'la firma es demasiado grande');
/** Campo opcional que acepta "", null o undefined como ausente. */
export const opcional = <T extends ZodTypeAny>(s: T) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v), s.optional());
