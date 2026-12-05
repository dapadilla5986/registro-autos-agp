import { NextResponse } from 'next/server';
import { errorInterno } from '@/lib/api';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const recorridos = await prisma.asignacionRecorrido.findMany({
      include: {
        vehiculo: true,
        conductor: true,
      },
      orderBy: { fecha: 'desc' },
      take: 100,
    });
    return NextResponse.json({ success: true, recorridos });
  } catch (error) {
    return errorInterno('Error al obtener recorridos', error);
  }
}

