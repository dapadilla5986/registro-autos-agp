import { NextResponse } from 'next/server';
import { errorInterno } from '@/lib/api';
import { CoordinatorAgent } from '@/lib/agents/coordinator';

export async function GET() {
  try {
    const estado = await CoordinatorAgent.obtenerEstadoEquipoAgentes();
    return NextResponse.json({ success: true, ...estado });
  } catch (error) {
    return errorInterno('Error al obtener estado de agentes', error);
  }
}

