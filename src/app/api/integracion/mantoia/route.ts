import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { leerCuerpo, errorInterno, zTexto } from '@/lib/api';
import { getActor } from '@/lib/actor';

/** Código estable de la orden sugerida: depende solo de la alerta, no de su posición en la lista. */
const codigoOT = (alertaId: string) => `OT-${alertaId.slice(-6).toUpperCase()}`;

function configuracion() {
  const base = process.env.MANTOIA_API_URL?.trim().replace(/\/+$/, '');
  if (!base) return null;
  const ruta = process.env.MANTOIA_ORDENES_PATH?.trim() || '/api/ordenes';
  return { url: `${base}${ruta.startsWith('/') ? ruta : `/${ruta}`}`, apiKey: process.env.MANTOIA_API_KEY?.trim() };
}

export async function GET() {
  try {
    const alertas = await prisma.alertaHseq.findMany({
      where: { resuelto: false },
      include: { vehiculo: true },
      orderBy: { createdAt: 'desc' },
    });

    const ordenesSugeridas = alertas.map((a) => ({
      alertaId: a.id,
      codigoOT: a.ordenMantoId || codigoOT(a.id),
      sincronizada: Boolean(a.ordenMantoId),
      placa: a.vehiculoPlaca,
      claseVehiculo: a.vehiculo.clase,
      tipo: a.severidad === 'CRITICA' ? 'CORRECTIVO' : 'INSPECCION',
      prioridad: a.severidad,
      descripcion: a.titulo,
      causaFalla: a.descripcion,
      sistemaAfectado: 'Seguridad y Cumplimiento Normativo HSEQ',
      fechaGeneracion: a.createdAt,
      origenSistema: 'RegistroAutos-HseqSentinelAgent',
    }));

    return NextResponse.json({
      success: true,
      sistemaDestino: 'MantoIA - Grupo AGP',
      integracionConfigurada: Boolean(configuracion()),
      totalOrdenesPendientes: ordenesSugeridas.length,
      ordenes: ordenesSugeridas,
    });
  } catch (err) {
    return errorInterno('Error al listar órdenes para MantoIA', err);
  }
}

const zSync = z.object({ alertaId: zTexto(60).min(1, 'alertaId requerido') });

/** Envía la alerta a MantoIA como orden de trabajo y guarda el id que MantoIA devuelve. */
export async function POST(req: NextRequest) {
  try {
    const cuerpo = await leerCuerpo(req, zSync);
    if (!cuerpo.ok) return cuerpo.res;
    const cfg = configuracion();
    if (!cfg) {
      return NextResponse.json(
        { success: false, summary: 'Integración con MantoIA no configurada', error: 'Integración con MantoIA no configurada (falta MANTOIA_API_URL).' },
        { status: 503 }
      );
    }

    const alerta = await prisma.alertaHseq.findUnique({ where: { id: cuerpo.data.alertaId }, include: { vehiculo: true } });
    if (!alerta) return NextResponse.json({ success: false, summary: 'Alerta no encontrada', error: 'Alerta no encontrada' }, { status: 404 });
    if (alerta.ordenMantoId) {
      return NextResponse.json({ success: true, mensaje: `La alerta ya tiene la orden ${alerta.ordenMantoId} en MantoIA.`, alerta });
    }

    const orden = {
      referenciaExterna: alerta.id,
      codigoSugerido: codigoOT(alerta.id),
      placa: alerta.vehiculoPlaca,
      claseVehiculo: alerta.vehiculo.clase,
      tipo: alerta.severidad === 'CRITICA' ? 'CORRECTIVO' : 'INSPECCION',
      prioridad: alerta.severidad,
      titulo: alerta.titulo,
      descripcion: alerta.descripcion,
      origen: 'RegistroAutos',
      fechaReporte: alerta.createdAt,
    };

    let respuesta: Response;
    try {
      respuesta = await fetch(cfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}) },
        body: JSON.stringify(orden),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (e) {
      console.error('MantoIA no respondió:', e);
      return NextResponse.json({ success: false, summary: 'MantoIA no respondió. Intente más tarde.', error: 'MantoIA no respondió' }, { status: 502 });
    }
    if (!respuesta.ok) {
      console.error('MantoIA rechazó la orden:', respuesta.status, await respuesta.text().catch(() => ''));
      return NextResponse.json(
        { success: false, summary: `MantoIA rechazó la orden (HTTP ${respuesta.status}).`, error: `MantoIA HTTP ${respuesta.status}` },
        { status: 502 }
      );
    }
    const datos = (await respuesta.json().catch(() => ({}))) as Record<string, unknown>;
    const idRemoto = String(datos.codigo ?? datos.codigoOT ?? datos.id ?? (datos.orden as Record<string, unknown> | undefined)?.id ?? '');
    if (!idRemoto) {
      return NextResponse.json({ success: false, summary: 'MantoIA respondió sin identificador de orden.', error: 'Respuesta sin id' }, { status: 502 });
    }

    const alertaActualizada = await prisma.alertaHseq.update({ where: { id: alerta.id }, data: { ordenMantoId: idRemoto } });
    await prisma.auditLog.create({
      data: {
        entidad: 'ALERTA',
        entidadId: alerta.id,
        accion: 'SINCRONIZAR_MANTOIA',
        actor: `${getActor(req)} vía integración MantoIA`,
        detalles: `Orden creada en MantoIA con código ${idRemoto} para ${alerta.vehiculoPlaca}.`,
      },
    });

    return NextResponse.json({ success: true, mensaje: `Orden de mantenimiento creada en MantoIA (${idRemoto}).`, alerta: alertaActualizada });
  } catch (err) {
    return errorInterno('Error al sincronizar con MantoIA', err);
  }
}
