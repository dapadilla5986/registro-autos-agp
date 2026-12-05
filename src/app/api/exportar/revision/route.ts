import { NextRequest, NextResponse } from 'next/server';
import { errorInterno } from '@/lib/api';
import { VehicleReviewAgent } from '@/lib/agents/revision';

// GET /api/exportar/revision?placa=WLM-452&anio=2026 → libro oficial V3.00 diligenciado
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const placa = searchParams.get('placa');
    const anio = Number(searchParams.get('anio')) || new Date().getFullYear();
    if (!placa) return NextResponse.json({ success: false, error: 'Parámetro placa requerido' }, { status: 400 });

    const res = await VehicleReviewAgent.exportarExcel(placa, anio);
    if (!res.success || !res.data) return NextResponse.json({ success: false, error: res.summary }, { status: 400 });

    return new NextResponse(new Uint8Array(res.data.buffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${res.data.fileName}"`,
      },
    });
  } catch (error) {
    return errorInterno('Error al exportar revisión V3.00', error);
  }
}
