import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { VehicleReviewAgent } from '@/lib/agents/revision';
import { leerCuerpo, errorInterno, estadoDe, zPlaca, zKm, zTexto, zFirma, opcional } from '@/lib/api';
import { getActor } from '@/lib/actor';

const zSeccion = z.enum(['DOCUMENTOS', 'CHIPS', 'PERIODICAS', 'ELEMENTOS', 'BOTIQUIN', 'ACCESORIOS']);
const zRevision = z.object({
  placa: zPlaca,
  fechaRevision: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'formato AAAA-MM-DD'),
  revisor: zTexto(120).min(1, 'indique quién realiza la revisión'),
  cargoRevisor: opcional(zTexto(120)),
  kilometraje: zKm.refine((n) => n > 0, 'kilometraje inválido'),
  observaciones: opcional(zTexto(3000)),
  firmaRevisor: opcional(zFirma),
  items: z
    .array(z.object({ seccion: zSeccion, itemKey: zTexto(60), estado: z.enum(['OK', 'NOK', 'NA']), nota: opcional(zTexto(500)) }))
    .max(200)
    .default([]),
});

// POST /api/revision/mensual { placa, fechaRevision, revisor, cargoRevisor?, kilometraje, observaciones?, firmaRevisor?, items }
export async function POST(req: NextRequest) {
  try {
    const cuerpo = await leerCuerpo(req, zRevision);
    if (!cuerpo.ok) return cuerpo.res;
    const res = await VehicleReviewAgent.registrarRevision({ ...cuerpo.data, usuario: getActor(req) });
    return NextResponse.json(res, { status: estadoDe(res) });
  } catch (error) {
    return errorInterno('Error al registrar revisión mensual', error);
  }
}
