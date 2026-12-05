import { prisma } from '../../prisma';
import { AgentExecutionResult } from '../types';
import { SECCIONES, diasHasta } from '../../revision/catalogo';

/** Documentos cuyo vencimiento bloquea el vehículo (ficha V3.00, sección DOCUMENTOS). */
export const DOCS_BLOQUEANTES = ['soat', 'tecnomecanica', 'revisionGases', 'polizaTodoRiesgo'] as const;
export const DIAS_AVISO_VENCIMIENTO = 30;
/** Orígenes de alerta que el desbloqueo manual puede cerrar (las de revisión y vencimientos tienen su propio ciclo). */
const ORIGENES_DESBLOQUEABLES = ['ELEMENTO_FALTANTE', 'INSPECCION_ENTREGA', 'RECORRIDO_NOVEDAD'];

export interface VencimientoDoc {
  placa: string;
  itemKey: string;
  documento: string;
  fechaVencimiento: string;
  dias: number;
}

export interface VencimientosResult {
  revisados: number;
  vencidos: VencimientoDoc[];
  porVencer: VencimientoDoc[];
  bloqueosAplicados: number;
  alertasGeneradas: number;
}

const etiquetaDoc = (key: string) =>
  SECCIONES.find((s) => s.id === 'DOCUMENTOS')?.items.find((i) => i.key === key)?.label || key;

export interface SentinelScanResult {
  vehiculosInspeccionados: number;
  bloqueosAplicados: number;
  bloqueosLevantados: number;
  alertasGeneradas: number;
  ticketsMantenimientoSugeridos: Array<{
    placa: string;
    tipo: 'CORRECTIVO' | 'INSPECCION' | 'PREVENTIVO';
    prioridad: 'MEDIA' | 'ALTA' | 'CRITICA';
    causaFalla: string;
    sistemaAfectado: string;
  }>;
  resumenEjecutivo: string;
}

export class HseqSentinelAgent {
  static readonly NAME = 'HseqSentinelAgent (Centinela HSEQ & Seguridad Flota)';

  /**
   * Ejecuta una auditoría integral de la flota evaluando checklists, documentos y estados de seguridad
   */
  static async runFleetAudit(soloPlaca?: string): Promise<AgentExecutionResult<SentinelScanResult>> {
    const timestamp = new Date().toISOString();
    const vehiculos = await prisma.vehiculo.findMany({
      where: soloPlaca ? { placa: soloPlaca.toUpperCase().trim() } : undefined,
      include: {
        entregas: {
          orderBy: { fechaEntrega: 'desc' },
          take: 1,
          include: {
            documentos: true,
            elementos: true,
            chips: true,
            danos: true,
          },
        },
        recorridos: {
          where: { estado: 'EN_CURSO' },
        },
        alertasHseq: {
          where: { resuelto: false },
        },
      },
    });

    let bloqueosAplicados = 0;
    let alertasGeneradas = 0;
    const ticketsSugeridos: SentinelScanResult['ticketsMantenimientoSugeridos'] = [];
    const detalles: string[] = [];

    for (const v of vehiculos) {
      const ultimaEntrega = v.entregas[0];
      const causalesBloqueo: string[] = [];

      if (ultimaEntrega) {
        // 1. Chequeo de documentos obligatorios
        const docs = ultimaEntrega.documentos;
        if (docs) {
          if (docs.soatEntrega === 'NOK' || docs.soatRecibe === 'NOK') {
            causalesBloqueo.push('SOAT no disponible o vencido');
          }
          if (docs.tecnomecanicaEntrega === 'NOK' || docs.tecnomecanicaRecibe === 'NOK') {
            causalesBloqueo.push('Revisión técnico-mecánica no aprobada');
          }
          if (docs.tarjetaPropiedadEntrega === 'NOK' || docs.tarjetaPropiedadRecibe === 'NOK') {
            causalesBloqueo.push('Tarjeta de propiedad ausente en vehículo');
          }
        }

        // 2. Chequeo de elementos mínimos de seguridad
        const elems = ultimaEntrega.elementos;
        if (elems) {
          if (elems.extintorEntrega === 'NOK' || elems.extintorRecibe === 'NOK') {
            causalesBloqueo.push('Extintor reglamentario descargado o ausente');
          }
          if (elems.llantaRepuestoEntrega === 'NOK' || elems.llantaRepuestoRecibe === 'NOK') {
            causalesBloqueo.push('Llanta de repuesto no apta o ausente');
          }
          if (elems.botiquinEntrega === 'NOK' || elems.botiquinRecibe === 'NOK') {
            causalesBloqueo.push('Botiquín reglamentario incompleto o ausente');
          }
        }

        // 3. Daños críticos
        const danosGraves = ultimaEntrega.danos.filter((d) => d.severidad === 'GRAVE' && !d.esPreexistente);
        if (danosGraves.length > 0) {
          causalesBloqueo.push(`Daño exterior severo no subsanado (${danosGraves.map((d) => d.nombreCodigo).join(', ')})`);
        }
      }

      // Aplicar o levantar bloqueo
      if (causalesBloqueo.length > 0) {
        const motivo = causalesBloqueo.join('; ');
        if (v.habilitadoHseq) {
          await prisma.vehiculo.update({
            where: { placa: v.placa },
            data: {
              habilitadoHseq: false,
              bloqueoMotivo: motivo,
            },
          });
          bloqueosAplicados++;

          await prisma.alertaHseq.create({
            data: {
              vehiculoPlaca: v.placa,
              origen: 'ELEMENTO_FALTANTE',
              titulo: `Bloqueo HSEQ de vehículo ${v.placa}`,
              descripcion: motivo,
              severidad: 'CRITICA',
              bloqueoActivo: true,
            },
          });
          alertasGeneradas++;

          // Generar ticket compatible con MantoIA
          ticketsSugeridos.push({
            placa: v.placa,
            tipo: 'CORRECTIVO',
            prioridad: 'CRITICA',
            causaFalla: motivo,
            sistemaAfectado: 'Seguridad y Cumplimiento Normativo HSEQ',
          });

          detalles.push(`Vehículo ${v.placa} BLOQUEADO: ${motivo}`);
        }
      }
    }

    const resumenEjecutivo = `Auditoría HSEQ ejecutada sobre ${vehiculos.length} vehículo(s)${soloPlaca ? ` (${soloPlaca.toUpperCase().trim()})` : ''}. Bloqueos aplicados: ${bloqueosAplicados}. Alertas activadas: ${alertasGeneradas}.`;

    await prisma.auditLog.create({
      data: {
        entidad: 'SISTEMA',
        entidadId: 'HSEQ-SWARM',
        accion: 'AUDITORIA_HSEQ_COMPLETA',
        actor: this.NAME,
        detalles: resumenEjecutivo,
      },
    });

    return {
      success: true,
      agentName: this.NAME,
      timestamp,
      summary: resumenEjecutivo,
      blockTriggered: bloqueosAplicados > 0,
      data: {
        vehiculosInspeccionados: vehiculos.length,
        bloqueosAplicados,
        bloqueosLevantados: 0,
        alertasGeneradas,
        ticketsMantenimientoSugeridos: ticketsSugeridos,
        resumenEjecutivo,
      },
    };
  }

  /**
   * Revisa las fechas de vencimiento de la ficha V3.00 de toda la flota (pensado para correr a diario).
   * Documento bloqueante vencido → bloqueo HSEQ + una sola alerta abierta por documento.
   * Devuelve también los que vencen en los próximos 30 días.
   */
  static async auditarVencimientos(actor?: string, hoy: Date = new Date()): Promise<AgentExecutionResult<VencimientosResult>> {
    const timestamp = new Date().toISOString();
    const vehiculos = await prisma.vehiculo.findMany({
      include: {
        fichaRevision: { where: { seccion: 'DOCUMENTOS' } },
        alertasHseq: { where: { resuelto: false, origen: 'VENCIMIENTO_DOCUMENTO' } },
      },
    });

    const vencidos: VencimientoDoc[] = [];
    const porVencer: VencimientoDoc[] = [];
    let bloqueosAplicados = 0;
    let alertasGeneradas = 0;

    for (const v of vehiculos) {
      const vencidosVeh: VencimientoDoc[] = [];
      for (const f of v.fichaRevision) {
        const dias = diasHasta(f.fechaVencimiento, hoy);
        if (dias === null || !f.fechaVencimiento) continue;
        const reg = { placa: v.placa, itemKey: f.itemKey, documento: etiquetaDoc(f.itemKey), fechaVencimiento: f.fechaVencimiento, dias };
        if (dias < 0 && (DOCS_BLOQUEANTES as readonly string[]).includes(f.itemKey)) vencidosVeh.push(reg);
        else if (dias < 0) porVencer.push(reg); // vencido pero no bloqueante: se informa
        else if (dias <= DIAS_AVISO_VENCIMIENTO) porVencer.push(reg);
      }
      vencidos.push(...vencidosVeh);

      for (const doc of vencidosVeh) {
        const titulo = `Documento vencido: ${doc.documento}`;
        if (v.alertasHseq.some((a) => a.titulo === titulo)) continue;
        await prisma.alertaHseq.create({
          data: {
            vehiculoPlaca: v.placa,
            origen: 'VENCIMIENTO_DOCUMENTO',
            titulo,
            descripcion: `${doc.documento} de ${v.placa} venció el ${doc.fechaVencimiento} (hace ${Math.abs(doc.dias)} días). El vehículo no puede despacharse hasta renovarlo y actualizar la ficha.`,
            severidad: 'CRITICA',
            bloqueoActivo: true,
          },
        });
        alertasGeneradas++;
      }

      if (vencidosVeh.length > 0 && v.habilitadoHseq) {
        const motivo = `Documentos vencidos: ${vencidosVeh.map((d) => `${d.documento} (${d.fechaVencimiento})`).join('; ')}`;
        await prisma.vehiculo.update({ where: { placa: v.placa }, data: { habilitadoHseq: false, bloqueoMotivo: motivo } });
        bloqueosAplicados++;
      }
    }

    const summary = `Vencimientos revisados en ${vehiculos.length} vehículos: ${vencidos.length} documento(s) vencido(s), ${porVencer.length} por vencer o vencidos no bloqueantes. Bloqueos aplicados: ${bloqueosAplicados}.`;
    await prisma.auditLog.create({
      data: {
        entidad: 'SISTEMA',
        entidadId: 'HSEQ-VENCIMIENTOS',
        accion: 'AUDITORIA_VENCIMIENTOS',
        actor: actor ? `${actor} vía ${this.NAME}` : this.NAME,
        detalles: summary,
      },
    });

    return {
      success: true,
      agentName: this.NAME,
      timestamp,
      summary,
      blockTriggered: bloqueosAplicados > 0,
      data: { revisados: vehiculos.length, vencidos, porVencer: porVencer.sort((a, b) => a.dias - b.dias), bloqueosAplicados, alertasGeneradas },
    };
  }

  /**
   * Desbloquea un vehículo una vez solventadas las causales por HSEQ.
   * No se desbloquea si sigue con un documento bloqueante vencido en la ficha.
   * Solo cierra las alertas de inspección y recorrido; las de revisión mensual se cierran con la siguiente revisión.
   */
  static async desbloquearVehiculo(placa: string, motivoSubsanacion: string, responsableHseq: string): Promise<AgentExecutionResult> {
    const timestamp = new Date().toISOString();
    const vehiculo = await prisma.vehiculo.findUnique({
      where: { placa: placa.toUpperCase().trim() },
      include: { fichaRevision: { where: { seccion: 'DOCUMENTOS' } } },
    });

    if (!vehiculo) {
      return { success: false, agentName: this.NAME, timestamp, summary: `Vehículo con placa ${placa} no encontrado.` };
    }

    const sigueVencido = vehiculo.fichaRevision.filter((f) => {
      const dias = diasHasta(f.fechaVencimiento);
      return dias !== null && dias < 0 && (DOCS_BLOQUEANTES as readonly string[]).includes(f.itemKey);
    });
    if (sigueVencido.length > 0) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: `No se puede desbloquear ${vehiculo.placa}: siguen vencidos ${sigueVencido.map((f) => `${etiquetaDoc(f.itemKey)} (${f.fechaVencimiento})`).join(', ')}. Actualice la ficha con la renovación primero.`,
      };
    }

    const [, cerradas, revisionAbiertas] = await prisma.$transaction([
      prisma.vehiculo.update({ where: { placa: vehiculo.placa }, data: { habilitadoHseq: true, bloqueoMotivo: null } }),
      prisma.alertaHseq.updateMany({
        where: { vehiculoPlaca: vehiculo.placa, resuelto: false, origen: { in: [...ORIGENES_DESBLOQUEABLES, 'VENCIMIENTO_DOCUMENTO'] } },
        data: { resuelto: true, bloqueoActivo: false },
      }),
      prisma.alertaHseq.updateMany({
        where: { vehiculoPlaca: vehiculo.placa, resuelto: false, origen: { notIn: [...ORIGENES_DESBLOQUEABLES, 'VENCIMIENTO_DOCUMENTO'] } },
        data: { bloqueoActivo: false },
      }),
    ]);

    await prisma.auditLog.create({
      data: {
        entidad: 'VEHICULO',
        entidadId: vehiculo.placa,
        accion: 'DESBLOQUEO_HSEQ_AUTORIZADO',
        actor: `${responsableHseq} vía ${this.NAME}`,
        detalles: `Bloqueo de seguridad levantado. Justificación: ${motivoSubsanacion}. Alertas cerradas: ${cerradas.count}.${
          revisionAbiertas.count ? ` ${revisionAbiertas.count} alerta(s) de revisión mensual quedan abiertas hasta la próxima revisión.` : ''
        }`,
      },
    });

    return {
      success: true,
      agentName: this.NAME,
      timestamp,
      summary: `Vehículo ${vehiculo.placa} habilitado y disponible para asignación.${
        revisionAbiertas.count ? ` Quedan ${revisionAbiertas.count} novedad(es) de revisión mensual abiertas.` : ''
      }`,
    };
  }
}
