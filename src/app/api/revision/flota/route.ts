import { NextRequest, NextResponse } from 'next/server';
import { errorInterno } from '@/lib/api';
import { VehicleReviewAgent } from '@/lib/agents/revision';

// GET /api/revision/flota?anio=2026&mes=11 → cobertura del mes y vencimientos por vehículo
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const hoy = new Date();
    const anio = Number(searchParams.get('anio')) || hoy.getFullYear();
    const mes = Number(searchParams.get('mes')) || hoy.getMonth() + 1;
    const resumen = await VehicleReviewAgent.resumenFlota(anio, mes);
    return NextResponse.json({ success: true, ...resumen });
  } catch (error) {
    return errorInterno('Error al obtener resumen de revisiones', error);
  }
}
