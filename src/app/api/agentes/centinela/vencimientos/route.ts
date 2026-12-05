import { NextRequest, NextResponse } from 'next/server';
import { HseqSentinelAgent } from '@/lib/agents/centinela';
import { errorInterno } from '@/lib/api';
import { getActor } from '@/lib/actor';

/**
 * POST /api/agentes/centinela/vencimientos
 * Revisa SOAT, tecnomecánica, gases y póliza de toda la flota; bloquea los vencidos.
 * En producción lo llama un cron del servidor cada día a las 06:00 (deploy/deploy.sh).
 */
export async function POST(req: NextRequest) {
  try {
    const result = await HseqSentinelAgent.auditarVencimientos(req.headers.get('x-remote-user') ? getActor(req) : 'tarea-programada');
    return NextResponse.json(result);
  } catch (error) {
    return errorInterno('Error al auditar vencimientos', error);
  }
}
