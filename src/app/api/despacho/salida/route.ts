import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { TripDispatchAgent } from '@/lib/agents/despacho';
import { leerCuerpo, errorInterno, estadoDe, zPlaca, zKm, zTexto, zHora, opcional } from '@/lib/api';
import { getActor } from '@/lib/actor';

const zSalida = z.object({
  vehiculoPlaca: zPlaca,
  conductorId: z.string().min(1, 'seleccione el conductor').max(60),
  puntoInicial: zTexto(200).min(1, 'indique el punto inicial'),
  puntoEntrega: zTexto(200).min(1, 'indique el punto de entrega'),
  puntoFinal: zTexto(200).min(1, 'indique el punto final'),
  horaInicio: opcional(zHora),
  kilometrajeInicio: opcional(zKm),
  novedadesInicio: opcional(zTexto(1000)),
});

export async function POST(req: NextRequest) {
  try {
    const cuerpo = await leerCuerpo(req, zSalida);
    if (!cuerpo.ok) return cuerpo.res;
    const result = await TripDispatchAgent.registrarSalida({ ...cuerpo.data, actor: getActor(req) });
    return NextResponse.json(result, { status: estadoDe(result) });
  } catch (error) {
    return errorInterno('Error al registrar salida', error);
  }
}
