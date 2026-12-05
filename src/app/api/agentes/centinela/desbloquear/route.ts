import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HseqSentinelAgent } from '@/lib/agents/centinela';
import { leerCuerpo, errorInterno, estadoDe, zPlaca, zTexto, opcional } from '@/lib/api';
import { getActor } from '@/lib/actor';

const zDesbloqueo = z.object({
  placa: zPlaca,
  motivoSubsanacion: opcional(zTexto(1000)),
  responsableHseq: opcional(zTexto(120)),
});

export async function POST(req: NextRequest) {
  try {
    const cuerpo = await leerCuerpo(req, zDesbloqueo);
    if (!cuerpo.ok) return cuerpo.res;
    const usuario = getActor(req);
    // El responsable registrado es el usuario autenticado; el nombre escrito solo se anota al lado.
    const responsable = cuerpo.data.responsableHseq ? `${usuario} (${cuerpo.data.responsableHseq})` : usuario;
    const result = await HseqSentinelAgent.desbloquearVehiculo(
      cuerpo.data.placa,
      cuerpo.data.motivoSubsanacion || 'Subsanación verificada por HSEQ',
      responsable
    );
    return NextResponse.json(result, { status: estadoDe(result) });
  } catch (error) {
    return errorInterno('Error al desbloquear', error);
  }
}
