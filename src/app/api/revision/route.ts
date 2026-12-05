import { NextRequest, NextResponse } from 'next/server';
import { errorInterno } from '@/lib/api';
import { VehicleReviewAgent } from '@/lib/agents/revision';

// GET /api/revision?placa=WLM-452&anio=2026 → ficha, revisiones del año y diagnóstico
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const placa = searchParams.get('placa');
    const anio = Number(searchParams.get('anio')) || new Date().getFullYear();
    if (!placa) return NextResponse.json({ success: false, error: 'Parámetro placa requerido' }, { status: 400 });

    const exp = await VehicleReviewAgent.obtenerExpediente(placa, anio);
    if (!exp) return NextResponse.json({ success: false, error: `Vehículo ${placa} no encontrado` }, { status: 404 });
    return NextResponse.json({ success: true, anio, ...exp });
  } catch (error) {
    return errorInterno('Error al obtener expediente de revisión', error);
  }
}
