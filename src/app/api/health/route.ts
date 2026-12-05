import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Chequeo liviano para el healthcheck de Docker y monitores externos. */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: 'ok', ts: new Date().toISOString() });
  } catch (error) {
    console.error('Healthcheck falló:', error);
    return NextResponse.json({ ok: false, db: 'error' }, { status: 503 });
  }
}
