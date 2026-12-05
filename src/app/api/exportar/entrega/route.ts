import { NextRequest, NextResponse } from 'next/server';
import { errorInterno } from '@/lib/api';
import { IsoComplianceAgent } from '@/lib/agents/iso';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const entregaId = searchParams.get('id');

    if (!entregaId) {
      return NextResponse.json({ success: false, error: 'Parámetro id requerido' }, { status: 400 });
    }

    const res = await IsoComplianceAgent.exportarEntregaRecepcion(entregaId);
    if (!res.success || !res.data) {
      return NextResponse.json({ success: false, error: res.summary }, { status: 400 });
    }

    return new NextResponse(new Uint8Array(res.data.buffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${res.data.fileName}"`,
      },
    });
  } catch (error) {
    return errorInterno('Error al exportar entrega', error);
  }
}
