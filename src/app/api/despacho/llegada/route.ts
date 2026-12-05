import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { TripDispatchAgent } from '@/lib/agents/despacho';
import { leerCuerpo, errorInterno, estadoDe, zKm, zTexto, zHora, opcional } from '@/lib/api';
import { getActor } from '@/lib/actor';

const zLlegada = z.object({
  asignacionId: z.string().min(1, 'recorrido requerido').max(60),
  horaFin: opcional(zHora),
  kilometrajeFin: opcional(zKm),
  novedadesRuta: opcional(zTexto(1000)),
  novedadesFin: opcional(zTexto(1000)),
});

export async function POST(req: NextRequest) {
  try {
    const cuerpo = await leerCuerpo(req, zLlegada);
    if (!cuerpo.ok) return cuerpo.res;
    const result = await TripDispatchAgent.registrarLlegada({ ...cuerpo.data, actor: getActor(req) });
    return NextResponse.json(result, { status: estadoDe(result) });
  } catch (error) {
    return errorInterno('Error al registrar llegada', error);
  }
}
