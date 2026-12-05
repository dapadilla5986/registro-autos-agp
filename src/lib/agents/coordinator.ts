import { VehicleProfileAgent, VehicleProfileInput } from './perfilador';
import { DamageVisionAgent, DamageVisionInput } from './vision';
import { TripDispatchAgent, RegistrarSalidaInput, RegistrarLlegadaInput } from './despacho';
import { HseqSentinelAgent } from './centinela';
import { IsoComplianceAgent } from './iso';
import { VehicleReviewAgent } from './revision';
import { prisma } from '../prisma';

/** Ítems del checklist de entrega (formato V4.00). Cada uno se envía con sufijo Entrega y Recibe. */
export const CHECKLIST_ENTREGA = {
  documentos: ['tarjetaPropiedad', 'manualVehiculo', 'soat', 'polizaTodoRiesgo', 'tecnomecanica', 'revisionGases', 'picoPlacaSolidario', 'stickerSeguros'],
  chips: ['chipPeaje', 'chipGasolina', 'chipSatelital'],
  elementos: ['cableReinicio', 'extintor', 'gatoHidraulico', 'linterna', 'llantaRepuesto', 'botiquin', 'cajaHerramientas'],
} as const;

export type EstadoCheck = 'OK' | 'NOK' | 'NA';

export interface WorkflowRecepcionInput {
  qrToken?: string;
  placa: string;
  quienEntregaId: string;
  quienRecibeId: string;
  kilometraje: number;
  tipoEvento?: 'ENTREGA' | 'RECEPCION';
  documentos: Record<string, string | undefined>;
  chips: Record<string, string | undefined>;
  elementos: Record<string, string | undefined>;
  danosMarcados: Array<{
    tipoCodigo: 'R' | 'G' | 'A' | 'T' | 'M' | 'PS' | 'O';
    coordX: number;
    coordY: number;
    vista: string;
    descripcion?: string;
  }>;
  observacionesGenerales?: string;
  firmaEntrega?: string;
  firmaRecibe?: string;
  actor?: string;
}

export interface WorkflowRecepcionResult {
  success: boolean;
  summary?: string;
  error?: string;
  faltantes?: string[];
  entregaId?: string;
  trace?: string[];
  vision?: unknown;
  centinela?: unknown;
  bloqueado?: boolean;
}

/** Lista los ítems sin respuesta válida (OK/NOK/NA). No se asume OK por defecto. */
export function itemsFaltantes(input: Pick<WorkflowRecepcionInput, 'documentos' | 'chips' | 'elementos'>): string[] {
  const faltan: string[] = [];
  for (const grupo of Object.keys(CHECKLIST_ENTREGA) as Array<keyof typeof CHECKLIST_ENTREGA>) {
    const valores = input[grupo] || {};
    for (const base of CHECKLIST_ENTREGA[grupo]) {
      for (const lado of ['Entrega', 'Recibe']) {
        const v = valores[`${base}${lado}`];
        if (v !== 'OK' && v !== 'NOK' && v !== 'NA') faltan.push(`${grupo}.${base}${lado}`);
      }
    }
  }
  return faltan;
}

class RechazoEntrega extends Error {}

export class CoordinatorAgent {
  static readonly NAME = 'CoordinatorAgent (Orquestador Multi-Agente AGP)';

  /**
   * Flujo de Entrega y Recepción:
   * 1. Valida que el checklist venga completo (sin OK implícitos)
   * 2. Perfilador valida vehículo y conductores
   * 3. Reglas de odómetro y daños (rechaza kilometraje menor al registrado)
   * 4. Persiste la inspección en una sola transacción
   * 5. Centinela HSEQ audita el vehículo y determina si habilita o bloquea
   */
  static async procesarRecepcionInteligente(input: WorkflowRecepcionInput): Promise<WorkflowRecepcionResult> {
    const logTrace: string[] = [];
    const rechazo = (summary: string, extra: Partial<WorkflowRecepcionResult> = {}): WorkflowRecepcionResult => ({
      success: false,
      summary,
      error: summary,
      trace: logTrace,
      ...extra,
    });
    const placa = input.placa.toUpperCase().trim();
    const actor = input.actor ? `${input.actor} vía ${this.NAME}` : this.NAME;
    logTrace.push('Iniciando registro de Entrega/Recepción...');

    // Paso 1: checklist completo
    const faltantes = itemsFaltantes(input);
    if (faltantes.length > 0) {
      return rechazo(`Faltan ${faltantes.length} ítem(s) del checklist por responder (OK, NOK o NA).`, { faltantes });
    }

    // Paso 2: Perfilador
    const perfil = await VehicleProfileAgent.resolveProfile({ placa, conductorId: input.quienRecibeId });
    logTrace.push(`[Perfilador]: ${perfil.summary}`);
    if (!perfil.success || !perfil.data) return rechazo(perfil.summary);

    const conductores = await prisma.conductor.findMany({ where: { id: { in: [input.quienEntregaId, input.quienRecibeId] } } });
    if (!conductores.some((c) => c.id === input.quienEntregaId)) return rechazo('La persona que entrega no existe en el registro de conductores.');
    if (!conductores.some((c) => c.id === input.quienRecibeId)) return rechazo('La persona que recibe no existe en el registro de conductores.');

    // Paso 3: odómetro (el kilometraje solo sube) y daños
    const kmActual = perfil.data.vehiculo.kilometrajeActual || 0;
    if (input.kilometraje < kmActual) {
      return rechazo(
        `El kilometraje reportado (${input.kilometraje.toLocaleString('es-CO')} km) es menor que el registrado para ${placa} (${kmActual.toLocaleString('es-CO')} km). Verifique el odómetro; la entrega no se guardó.`
      );
    }
    const vision = await DamageVisionAgent.analyzeInspection({
      vehiculoPlaca: placa,
      kilometrajeReportado: input.kilometraje,
      danosMarcados: input.danosMarcados,
    });
    logTrace.push(`[Visión]: ${vision.summary}`);
    if (!vision.data) return rechazo(vision.summary);

    const d = input.documentos as Record<string, EstadoCheck>;
    const c = input.chips as Record<string, EstadoCheck>;
    const e = input.elementos as Record<string, string>;
    const tipoEvento = input.tipoEvento === 'RECEPCION' ? 'RECEPCION' : 'ENTREGA';

    // Paso 4: persistencia atómica
    let entregaId: string;
    try {
      entregaId = await prisma.$transaction(async (tx) => {
        const entrega = await tx.entregaRecepcion.create({
          data: {
            vehiculoPlaca: placa,
            quienEntregaId: input.quienEntregaId,
            quienRecibeId: input.quienRecibeId,
            kilometraje: input.kilometraje,
            tipoEvento,
            observacionesGenerales: input.observacionesGenerales || vision.data?.resumenCondicionFisica,
            firmaEntrega: input.firmaEntrega,
            firmaRecibe: input.firmaRecibe,
            estadoAprobacion: vision.blockTriggered ? 'BLOQUEADO_HSEQ' : 'APROBADO',
            documentos: {
              create: {
                tarjetaPropiedadEntrega: d.tarjetaPropiedadEntrega,
                tarjetaPropiedadRecibe: d.tarjetaPropiedadRecibe,
                manualVehiculoEntrega: d.manualVehiculoEntrega,
                manualVehiculoRecibe: d.manualVehiculoRecibe,
                soatEntrega: d.soatEntrega,
                soatRecibe: d.soatRecibe,
                polizaTodoRiesgoEntrega: d.polizaTodoRiesgoEntrega,
                polizaTodoRiesgoRecibe: d.polizaTodoRiesgoRecibe,
                tecnomecanicaEntrega: d.tecnomecanicaEntrega,
                tecnomecanicaRecibe: d.tecnomecanicaRecibe,
                revisionGasesEntrega: d.revisionGasesEntrega,
                revisionGasesRecibe: d.revisionGasesRecibe,
                picoPlacaSolidarioEntrega: d.picoPlacaSolidarioEntrega,
                picoPlacaSolidarioRecibe: d.picoPlacaSolidarioRecibe,
                stickerSegurosEntrega: d.stickerSegurosEntrega,
                stickerSegurosRecibe: d.stickerSegurosRecibe,
                observaciones: input.documentos.observaciones,
              },
            },
            chips: {
              create: {
                chipPeajeEntrega: c.chipPeajeEntrega,
                chipPeajeRecibe: c.chipPeajeRecibe,
                chipGasolinaEntrega: c.chipGasolinaEntrega,
                chipGasolinaRecibe: c.chipGasolinaRecibe,
                chipSatelitalEntrega: c.chipSatelitalEntrega,
                chipSatelitalRecibe: c.chipSatelitalRecibe,
                observaciones: input.chips.observaciones,
              },
            },
            elementos: {
              create: {
                cableReinicioEntrega: e.cableReinicioEntrega,
                cableReinicioRecibe: e.cableReinicioRecibe,
                extintorEntrega: e.extintorEntrega,
                extintorRecibe: e.extintorRecibe,
                gatoHidraulicoEntrega: e.gatoHidraulicoEntrega,
                gatoHidraulicoRecibe: e.gatoHidraulicoRecibe,
                linternaEntrega: e.linternaEntrega,
                linternaRecibe: e.linternaRecibe,
                llantaRepuestoEntrega: e.llantaRepuestoEntrega,
                llantaRepuestoRecibe: e.llantaRepuestoRecibe,
                botiquinEntrega: e.botiquinEntrega,
                botiquinRecibe: e.botiquinRecibe,
                botiquinDetalle: e.botiquinDetalle || null,
                cajaHerramientasEntrega: e.cajaHerramientasEntrega,
                cajaHerramientasRecibe: e.cajaHerramientasRecibe,
                cajaHerramientasDetalle: e.cajaHerramientasDetalle || null,
                observaciones: e.observaciones,
              },
            },
          },
        });

        if (vision.data?.analisisDanos?.length) {
          await tx.danoExterior.createMany({
            data: vision.data.analisisDanos.map((dn) => ({
              entregaId: entrega.id,
              vehiculoPlaca: placa,
              tipoCodigo: dn.tipoCodigo,
              nombreCodigo: dn.nombreCodigo,
              coordX: dn.coordX,
              coordY: dn.coordY,
              vista: dn.vista,
              severidad: dn.severidad,
              esPreexistente: dn.esPreexistente,
              notas: dn.diagnostico,
            })),
          });
        }

        // El kilometraje solo sube; se relee dentro de la transacción por si cambió
        const actual = await tx.vehiculo.findUnique({ where: { placa }, select: { kilometrajeActual: true } });
        if (actual && input.kilometraje < actual.kilometrajeActual) {
          throw new RechazoEntrega(`Otro registro actualizó el kilometraje de ${placa} a ${actual.kilometrajeActual} km mientras se guardaba esta entrega. Verifique el odómetro.`);
        }
        if (actual && input.kilometraje > actual.kilometrajeActual) {
          await tx.vehiculo.update({ where: { placa }, data: { kilometrajeActual: input.kilometraje } });
        }

        await tx.auditLog.create({
          data: {
            entidad: 'ENTREGA',
            entidadId: entrega.id,
            accion: tipoEvento === 'RECEPCION' ? 'RECEPCION_REGISTRADA' : 'ENTREGA_REGISTRADA',
            actor,
            detalles: `${tipoEvento === 'RECEPCION' ? 'Recepción' : 'Entrega'} de ${placa} con ${input.kilometraje} km. Firmas: entrega ${input.firmaEntrega ? 'sí' : 'no'}, recibe ${input.firmaRecibe ? 'sí' : 'no'}.`,
          },
        });
        return entrega.id;
      });
    } catch (err) {
      if (err instanceof RechazoEntrega) return rechazo(err.message);
      throw err;
    }

    // Paso 5: Centinela HSEQ audita el vehículo recién inspeccionado
    const centinela = await HseqSentinelAgent.runFleetAudit(placa);
    logTrace.push(`[Centinela HSEQ]: ${centinela.summary}`);

    return {
      success: true,
      summary: `${tipoEvento === 'RECEPCION' ? 'Recepción' : 'Entrega'} de ${placa} registrada.`,
      entregaId,
      trace: logTrace,
      vision: vision.data,
      centinela: centinela.data,
      bloqueado: centinela.blockTriggered,
    };
  }

  /**
   * Obtiene el estado consolidado de los 5 agentes y métricas globales de la flota
   */
  static async obtenerEstadoEquipoAgentes() {
    const hoy = new Date();
    const [
      totalVehiculos,
      operativos,
      bloqueados,
      enRuta,
      totalEntregas,
      entregasAprobadas,
      totalRecorridos,
      totalDanos,
      kmTotalFlota,
      danosPorTipo,
      ultimosLogs,
      alertas,
      revisionMes,
    ] = await Promise.all([
      prisma.vehiculo.count(),
      prisma.vehiculo.count({ where: { habilitadoHseq: true } }),
      prisma.vehiculo.count({ where: { habilitadoHseq: false } }),
      prisma.asignacionRecorrido.count({ where: { estado: 'EN_CURSO' } }),
      prisma.entregaRecepcion.count(),
      prisma.entregaRecepcion.count({ where: { estadoAprobacion: 'APROBADO' } }),
      prisma.asignacionRecorrido.count(),
      prisma.danoExterior.count(),
      prisma.vehiculo.aggregate({ _sum: { kilometrajeActual: true } }),
      prisma.danoExterior.groupBy({ by: ['tipoCodigo'], _count: { tipoCodigo: true } }),
      prisma.auditLog.findMany({ orderBy: { timestamp: 'desc' }, take: 10 }),
      prisma.alertaHseq.findMany({ where: { resuelto: false }, orderBy: { createdAt: 'desc' } }),
      VehicleReviewAgent.resumenFlota(hoy.getFullYear(), hoy.getMonth() + 1),
    ]);

    const indiceConformidad = totalEntregas > 0
      ? Math.round((entregasAprobadas / totalEntregas) * 100)
      : 100;

    return {
      metricas: {
        totalVehiculos,
        operativos,
        bloqueados,
        enRuta,
        alertasActivas: alertas.length,
        totalEntregas,
        entregasAprobadas,
        totalRecorridos,
        totalDanos,
        kmTotalFlota: kmTotalFlota._sum.kilometrajeActual || 0,
        indiceConformidad,
        danosPorTipo: danosPorTipo.map((d) => ({ codigo: d.tipoCodigo, cantidad: d._count.tipoCodigo })),
        revisionMensual: {
          mes: revisionMes.mes,
          revisados: revisionMes.revisados,
          pendientes: revisionMes.pendientes,
          cobertura: revisionMes.cobertura,
          documentosVencidos: revisionMes.documentosVencidos,
          documentosPorVencer: revisionMes.documentosPorVencer,
          mantenimientosVencidos: revisionMes.mantenimientosVencidos,
          placasPendientes: revisionMes.vehiculos.filter((v) => !v.revisionMes).map((v) => v.placa),
        },
      },
      agentes: [
        {
          id: 'perfilador',
          nombre: VehicleProfileAgent.NAME,
          rol: 'Identificación instantánea por QR y verificación de conductores',
          estado: 'ACTIVO',
          icono: 'QrCode',
        },
        {
          id: 'vision',
          nombre: DamageVisionAgent.NAME,
          rol: 'Reglas de odómetro (el kilometraje solo sube) y comparación de daños contra el historial de carrocería',
          estado: 'ACTIVO',
          icono: 'Eye',
        },
        {
          id: 'despacho',
          nombre: TripDispatchAgent.NAME,
          rol: 'Gestión y trazabilidad de salidas, llegadas y novedades en 3 tiempos',
          estado: 'ACTIVO',
          icono: 'Navigation',
        },
        {
          id: 'centinela',
          nombre: HseqSentinelAgent.NAME,
          rol: 'Bloqueo preventivo por inspección, revisión diaria de vencimientos y enlace con MantoIA',
          estado: 'ACTIVO',
          icono: 'ShieldAlert',
        },
        {
          id: 'iso',
          nombre: IsoComplianceAgent.NAME,
          rol: 'Generación e inyección fidedigna de Excel oficial ISO 9001 (V1.00 / V4.00)',
          estado: 'ACTIVO',
          icono: 'FileSpreadsheet',
        },
        {
          id: 'revision',
          nombre: VehicleReviewAgent.NAME,
          rol: 'Revisión mensual V3.00: vencimientos de documentos, mantenimientos por km y elementos críticos',
          estado: 'ACTIVO',
          icono: 'CalendarCheck',
        },
      ],
      alertas,
      ultimosLogs,
    };
  }
}

// Ejecución directa por CLI si se corre: tsx src/lib/agents/coordinator.ts
if (require.main === module || process.argv[1]?.endsWith('coordinator.ts')) {
  (async () => {
    console.log('🤖  INICIANDO ORQUESTADOR GENERAL DE AGENTES AGP...');
    const estado = await CoordinatorAgent.obtenerEstadoEquipoAgentes();
    console.log('\n📊 ESTADO GLOBAL DEL SWARM:');
    console.log(`- Flota total: ${estado.metricas.totalVehiculos}`);
    console.log(`- Vehículos operativos: ${estado.metricas.operativos}`);
    console.log(`- Vehículos en ruta activa: ${estado.metricas.enRuta}`);
    console.log(`- Bloqueos de seguridad activos: ${estado.metricas.bloqueados}`);
    console.log(`- Alertas pendientes: ${estado.metricas.alertasActivas}`);

    console.log('\n👥 AGENTES EN VIGILANCIA:');
    for (const a of estado.agentes) {
      console.log(`  • [${a.estado}] ${a.nombre}`);
    }

    if (estado.alertas.length > 0) {
      console.log('\n⚠️  ALERTAS CRÍTICAS DE SEGURIDAD:');
      for (const al of estado.alertas) {
        console.log(`  • [${al.vehiculoPlaca}] ${al.titulo}: ${al.descripcion}`);
      }
    }
  })()
    .catch((err) => {
      console.error('Error en ejecución del coordinador:', err);
      process.exit(1);
    })
    .finally(() => {
      process.exit(0);
    });
}
