import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ConversationalDispatchAgent } from '@/lib/agents/conversacional';
import { leerCuerpo, errorInterno, zTexto, opcional } from '@/lib/api';
import { getActor } from '@/lib/actor';

const zMensaje = z.object({
  mensaje: zTexto(1000).min(1, 'Mensaje requerido'),
  remitente: opcional(zTexto(120)),
});

export async function POST(req: NextRequest) {
  try {
    const cuerpo = await leerCuerpo(req, zMensaje);
    if (!cuerpo.ok) return cuerpo.res;
    // Se responde 200 aunque la acción no se ejecute: el chat muestra la respuesta conversacional.
    const resultado = await ConversationalDispatchAgent.procesarMensaje({ ...cuerpo.data, actor: getActor(req) });
    return NextResponse.json(resultado);
  } catch (err) {
    return errorInterno('Error en agente conversacional', err);
  }
}
