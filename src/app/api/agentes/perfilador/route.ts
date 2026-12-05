import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { VehicleProfileAgent } from '@/lib/agents/perfilador';
import { leerCuerpo, errorInterno, zTexto, opcional } from '@/lib/api';

const zPerfil = z
  .object({
    qrToken: opcional(zTexto(100)),
    placa: opcional(zTexto(12)),
    conductorId: opcional(zTexto(60)),
  })
  .refine((b) => b.qrToken || b.placa, { message: 'Envíe el token QR o la placa' });

export async function POST(req: NextRequest) {
  try {
    const cuerpo = await leerCuerpo(req, zPerfil);
    if (!cuerpo.ok) return cuerpo.res;
    const result = await VehicleProfileAgent.resolveProfile(cuerpo.data);
    // 200 también cuando no encuentra el vehículo: el escáner muestra el resumen.
    return NextResponse.json(result);
  } catch (error) {
    return errorInterno('Error en perfilador', error);
  }
}
