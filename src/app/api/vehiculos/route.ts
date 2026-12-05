import { NextResponse } from 'next/server';
import { errorInterno } from '@/lib/api';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const [vehiculos, conductores] = await Promise.all([
      prisma.vehiculo.findMany({
        include: {
          alertasHseq: { where: { resuelto: false } },
          recorridos: { where: { estado: 'EN_CURSO' } },
        },
        orderBy: { placa: 'asc' },
      }),
      prisma.conductor.findMany({
        where: { activo: true },
        orderBy: { nombres: 'asc' },
      }),
    ]);

    return NextResponse.json({ success: true, vehiculos, conductores });
  } catch (error) {
    return errorInterno('Error al obtener vehículos', error);
  }
}

