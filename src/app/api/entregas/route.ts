import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CoordinatorAgent } from '@/lib/agents/coordinator';
import { prisma } from '@/lib/prisma';
import { leerCuerpo, errorInterno, zPlaca, zKm, zTexto, zFirma, opcional } from '@/lib/api';
import { getActor } from '@/lib/actor';

const zEstado = z.enum(['OK', 'NOK', 'NA']);
// Los grupos aceptan cualquier clave *Entrega/*Recibe con OK/NOK/NA, más observaciones y detalles JSON.
// La completitud la valida el coordinador (itemsFaltantes) para poder listar lo que falta.
const zGrupo = z.record(z.string(), z.union([zEstado, z.string().max(20_000), z.null()])).default({});

const zEntrega = z.object({
  qrToken: opcional(zTexto(100)),
  placa: zPlaca,
  quienEntregaId: z.string().min(1, 'indique quién entrega').max(60),
  quienRecibeId: z.string().min(1, 'indique quién recibe').max(60),
  kilometraje: zKm,
  tipoEvento: opcional(z.enum(['ENTREGA', 'RECEPCION'])),
  documentos: zGrupo,
  chips: zGrupo,
  elementos: zGrupo,
  danosMarcados: z
    .array(
      z.object({
        tipoCodigo: z.enum(['R', 'G', 'A', 'T', 'M', 'PS', 'O']),
        coordX: z.coerce.number().min(0).max(100),
        coordY: z.coerce.number().min(0).max(100),
        vista: zTexto(20),
        descripcion: opcional(zTexto(500)),
      })
    )
    .max(60, 'demasiados daños marcados')
    .default([]),
  observacionesGenerales: opcional(zTexto(2000)),
  firmaEntrega: opcional(zFirma),
  firmaRecibe: opcional(zFirma),
});

export async function GET() {
  try {
    const entregas = await prisma.entregaRecepcion.findMany({
      // Sin las firmas (base64): el listado no las necesita y pesan
      omit: { firmaEntrega: true, firmaRecibe: true },
      include: {
        vehiculo: true,
        quienEntrega: true,
        quienRecibe: true,
        documentos: true,
        chips: true,
        elementos: true,
        danos: true,
      },
      orderBy: { fechaEntrega: 'desc' },
      take: 50,
    });
    return NextResponse.json({ success: true, entregas });
  } catch (error) {
    return errorInterno('Error al obtener entregas', error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const cuerpo = await leerCuerpo(req, zEntrega);
    if (!cuerpo.ok) return cuerpo.res;
    const result = await CoordinatorAgent.procesarRecepcionInteligente({
      ...cuerpo.data,
      documentos: cuerpo.data.documentos as Record<string, string>,
      chips: cuerpo.data.chips as Record<string, string>,
      elementos: cuerpo.data.elementos as Record<string, string>,
      actor: getActor(req),
    });
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch (error) {
    return errorInterno('Error al procesar entrega', error);
  }
}
