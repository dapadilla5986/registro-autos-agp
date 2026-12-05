import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { VehicleReviewAgent } from '@/lib/agents/revision';
import { leerCuerpo, errorInterno, estadoDe, zPlaca, zTexto } from '@/lib/api';
import { getActor } from '@/lib/actor';

const zNullTexto = (max: number) => zTexto(max).nullish();
const zNullNum = z.preprocess((v) => (v === '' ? null : v), z.coerce.number().int().nonnegative().max(5_000_000).nullish());
const zFicha = z.object({
  placa: zPlaca,
  items: z
    .array(
      z.object({
        seccion: z.enum(['DOCUMENTOS', 'CHIPS', 'PERIODICAS', 'ELEMENTOS', 'BOTIQUIN', 'ACCESORIOS']),
        itemKey: zTexto(60),
        fechaExpedicion: zNullTexto(20),
        fechaVencimiento: zNullTexto(20),
        entidad: zNullTexto(200),
        numero: zNullTexto(100),
        ubicacion: zNullTexto(200),
        garantia: zNullTexto(40),
        kmInicial: zNullNum,
        kmCambio: zNullNum,
        observaciones: zNullTexto(1000),
      })
    )
    .max(200),
  actor: zTexto(120).optional(),
});

// PUT /api/revision/ficha { placa, items: [...], actor? }
export async function PUT(req: NextRequest) {
  try {
    const cuerpo = await leerCuerpo(req, zFicha);
    if (!cuerpo.ok) return cuerpo.res;
    const usuario = getActor(req);
    const actor = cuerpo.data.actor ? `${usuario} (${cuerpo.data.actor})` : usuario;
    const res = await VehicleReviewAgent.guardarFicha(cuerpo.data.placa, cuerpo.data.items, actor);
    return NextResponse.json(res, { status: estadoDe(res) });
  } catch (error) {
    return errorInterno('Error al guardar ficha', error);
  }
}
