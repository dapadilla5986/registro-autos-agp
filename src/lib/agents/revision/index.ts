import path from 'path';
import fs from 'fs';
import ExcelJS from 'exceljs';
import { prisma } from '../../prisma';
import { AgentExecutionResult } from '../types';
import {
  SECCIONES,
  MESES,
  COLUMNA_MES,
  TOTAL_ITEMS,
  buscarItem,
  diasHasta,
  EstadoItem,
  SeccionRevision,
} from '../../revision/catalogo';

const PLANTILLA_V3 = 'FORMATO CONTROL Y REVISION DE VEHICULOS V3.00.xlsx';
const HOJA_V3 = 'FORMATO REV VEHICULOS';
const DIAS_AVISO_VENCIMIENTO = 30;
const KM_AVISO_MANTENIMIENTO = 1000;

/** AAAA-MM-DD → DD/MM/AAAA (formato del instructivo). */
const fmtFecha = (f?: string | null) => {
  const m = f ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(f) : null;
  return m ? `${m[3]}/${m[2]}/${m[1]}` : f || '';
};

export interface HallazgoFicha {
  tipo: 'DOCUMENTO_VENCIDO' | 'DOCUMENTO_POR_VENCER' | 'MANTENIMIENTO_VENCIDO' | 'MANTENIMIENTO_PROXIMO' | 'GARANTIA_VENCIDA' | 'DATO_FALTANTE';
  severidad: 'INFO' | 'MEDIA' | 'ALTA' | 'CRITICA';
  seccion: SeccionRevision;
  itemKey: string;
  item: string;
  detalle: string;
  bloquea: boolean;
}

export interface FichaItemInput {
  seccion: SeccionRevision;
  itemKey: string;
  fechaExpedicion?: string | null;
  fechaVencimiento?: string | null;
  entidad?: string | null;
  numero?: string | null;
  ubicacion?: string | null;
  garantia?: string | null;
  kmInicial?: number | null;
  kmCambio?: number | null;
  observaciones?: string | null;
}

export interface RegistrarRevisionInput {
  placa: string;
  fechaRevision: string; // AAAA-MM-DD
  revisor: string;
  cargoRevisor?: string;
  kilometraje: number;
  observaciones?: string;
  firmaRevisor?: string;
  items: Array<{ seccion: SeccionRevision; itemKey: string; estado: EstadoItem; nota?: string }>;
  /** Usuario autenticado (cabecera X-Remote-User) que envía la revisión. */
  usuario?: string;
}

export interface RegistrarRevisionOutput {
  revisionId: string;
  resultado: 'CONFORME' | 'CON_NOVEDADES' | 'NO_CONFORME';
  totalNok: number;
  nokCriticos: string[];
  nokMenores: string[];
  hallazgosFicha: HallazgoFicha[];
  bloqueoAplicado: boolean;
  alertasGeneradas: number;
  ticketsMantoIA: Array<{ tipo: 'CORRECTIVO' | 'PREVENTIVO' | 'INSPECCION'; prioridad: 'MEDIA' | 'ALTA' | 'CRITICA'; causaFalla: string; sistemaAfectado: string }>;
}

type FichaRow = Awaited<ReturnType<typeof prisma.fichaRevisionItem.findMany>>[number];

export class VehicleReviewAgent {
  static readonly NAME = 'VehicleReviewAgent (Revisión Mensual de Flota V3.00)';

  /**
   * Analiza la ficha del vehículo: documentos vencidos o por vencer, mantenimientos por kilometraje
   * y garantías vencidas de elementos, botiquín y accesorios.
   */
  static diagnosticarFicha(ficha: FichaRow[], kilometrajeActual: number, hoy: Date = new Date()): HallazgoFicha[] {
    const hallazgos: HallazgoFicha[] = [];
    const porClave = new Map(ficha.map((f) => [`${f.seccion}:${f.itemKey}`, f]));

    for (const seccion of SECCIONES) {
      for (const item of seccion.items) {
        const f = porClave.get(`${seccion.id}:${item.key}`);
        const base = { seccion: seccion.id, itemKey: item.key, item: item.label };

        if (seccion.id === 'DOCUMENTOS') {
          if (!f?.fechaVencimiento) {
            if (item.critico) {
              hallazgos.push({ ...base, tipo: 'DATO_FALTANTE', severidad: 'INFO', detalle: 'Sin fecha de vencimiento registrada en la ficha.', bloquea: false });
            }
            continue;
          }
          const dias = diasHasta(f.fechaVencimiento, hoy);
          if (dias === null) continue;
          if (dias < 0) {
            hallazgos.push({
              ...base,
              tipo: 'DOCUMENTO_VENCIDO',
              severidad: item.critico ? 'CRITICA' : 'ALTA',
              detalle: `Vencido desde ${fmtFecha(f.fechaVencimiento)} (hace ${Math.abs(dias)} días).`,
              bloquea: Boolean(item.critico),
            });
          } else if (dias <= DIAS_AVISO_VENCIMIENTO) {
            hallazgos.push({
              ...base,
              tipo: 'DOCUMENTO_POR_VENCER',
              severidad: 'MEDIA',
              detalle: `Vence el ${fmtFecha(f.fechaVencimiento)} (en ${dias} días). Programar renovación.`,
              bloquea: false,
            });
          }
          continue;
        }

        if (seccion.id === 'PERIODICAS') {
          if (!f?.kmCambio) continue;
          const restante = f.kmCambio - kilometrajeActual;
          if (restante <= 0) {
            hallazgos.push({
              ...base,
              tipo: 'MANTENIMIENTO_VENCIDO',
              severidad: item.critico ? 'ALTA' : 'MEDIA',
              detalle: `Cambio previsto a ${f.kmCambio.toLocaleString('es-CO')} km; el vehículo va en ${kilometrajeActual.toLocaleString('es-CO')} km (excedido ${Math.abs(restante).toLocaleString('es-CO')} km).`,
              bloquea: false,
            });
          } else if (restante <= KM_AVISO_MANTENIMIENTO) {
            hallazgos.push({
              ...base,
              tipo: 'MANTENIMIENTO_PROXIMO',
              severidad: 'INFO',
              detalle: `Faltan ${restante.toLocaleString('es-CO')} km para el cambio (${f.kmCambio.toLocaleString('es-CO')} km).`,
              bloquea: false,
            });
          }
          continue;
        }

        // Garantías / vencimientos de elementos (ELEMENTOS, BOTIQUIN, ACCESORIOS, CHIPS)
        const dias = diasHasta(f?.garantia, hoy);
        if (dias !== null && dias < 0) {
          const esBotiquin = seccion.id === 'BOTIQUIN';
          hallazgos.push({
            ...base,
            tipo: 'GARANTIA_VENCIDA',
            severidad: esBotiquin || item.critico ? 'ALTA' : 'INFO',
            detalle: esBotiquin
              ? `Elemento del botiquín vencido desde ${fmtFecha(f!.garantia)}. Reponer.`
              : `Garantía vencida desde ${fmtFecha(f!.garantia)}.`,
            bloquea: false,
          });
        }
      }
    }
    return hallazgos;
  }

  /** Expediente anual del vehículo: ficha, revisiones del año y diagnóstico al día de hoy. */
  static async obtenerExpediente(placa: string, anio: number) {
    const vehiculo = await prisma.vehiculo.findUnique({ where: { placa: placa.toUpperCase().trim() } });
    if (!vehiculo) return null;

    const [ficha, revisiones] = await Promise.all([
      prisma.fichaRevisionItem.findMany({ where: { vehiculoPlaca: vehiculo.placa } }),
      prisma.revisionMensual.findMany({
        where: { vehiculoPlaca: vehiculo.placa, anio },
        include: { items: true },
        orderBy: { mes: 'asc' },
      }),
    ]);

    const hallazgos = this.diagnosticarFicha(ficha, vehiculo.kilometrajeActual);
    return { vehiculo, ficha, revisiones, hallazgos };
  }

  /** Guarda (crea o actualiza) los datos fijos de la ficha del vehículo. */
  static async guardarFicha(placa: string, items: FichaItemInput[], actor = 'Logística'): Promise<AgentExecutionResult<{ guardados: number; hallazgos: HallazgoFicha[] }>> {
    const timestamp = new Date().toISOString();
    const vehiculo = await prisma.vehiculo.findUnique({ where: { placa: placa.toUpperCase().trim() } });
    if (!vehiculo) {
      return { success: false, agentName: this.NAME, timestamp, summary: `Vehículo ${placa} no encontrado.` };
    }

    const limpiar = (v?: string | null) => (v === undefined || v === null || String(v).trim() === '' ? null : String(v).trim());
    const entero = (v?: number | null) => (v === undefined || v === null || Number.isNaN(Number(v)) ? null : Math.round(Number(v)));

    let guardados = 0;
    for (const it of items) {
      if (!buscarItem(it.seccion, it.itemKey)) continue;
      const data = {
        fechaExpedicion: limpiar(it.fechaExpedicion),
        fechaVencimiento: limpiar(it.fechaVencimiento),
        entidad: limpiar(it.entidad),
        numero: limpiar(it.numero),
        ubicacion: limpiar(it.ubicacion),
        garantia: limpiar(it.garantia),
        kmInicial: entero(it.kmInicial),
        kmCambio: entero(it.kmCambio),
        observaciones: limpiar(it.observaciones),
      };
      await prisma.fichaRevisionItem.upsert({
        where: { vehiculoPlaca_seccion_itemKey: { vehiculoPlaca: vehiculo.placa, seccion: it.seccion, itemKey: it.itemKey } },
        create: { vehiculoPlaca: vehiculo.placa, seccion: it.seccion, itemKey: it.itemKey, ...data },
        update: data,
      });
      guardados++;
    }

    await prisma.auditLog.create({
      data: {
        entidad: 'VEHICULO',
        entidadId: vehiculo.placa,
        accion: 'ACTUALIZAR_FICHA_V3',
        actor: `${this.NAME} (por ${actor})`,
        detalles: `${guardados} ítems de la ficha de revisión actualizados.`,
      },
    });

    const ficha = await prisma.fichaRevisionItem.findMany({ where: { vehiculoPlaca: vehiculo.placa } });
    const hallazgos = this.diagnosticarFicha(ficha, vehiculo.kilometrajeActual);
    return {
      success: true,
      agentName: this.NAME,
      timestamp,
      summary: `Ficha de ${vehiculo.placa} actualizada (${guardados} ítems).`,
      data: { guardados, hallazgos },
    };
  }

  /**
   * Registra la revisión mensual. Reglas:
   * - NOK en un ítem crítico (SOAT, extintor, frenos, luces, cinturones…) → bloqueo HSEQ + alerta CRÍTICA.
   * - Documento crítico vencido según la ficha → bloqueo HSEQ.
   * - NOK en un ítem no crítico o mantenimiento vencido → alerta sin bloqueo (llega a MantoIA).
   * - Si el mes ya tenía revisión, se reemplaza y sus alertas pendientes se rehacen.
   */
  static async registrarRevision(input: RegistrarRevisionInput): Promise<AgentExecutionResult<RegistrarRevisionOutput>> {
    const timestamp = new Date().toISOString();
    const placa = input.placa.toUpperCase().trim();
    const vehiculo = await prisma.vehiculo.findUnique({ where: { placa } });
    if (!vehiculo) {
      return { success: false, agentName: this.NAME, timestamp, summary: `Vehículo ${placa} no encontrado.` };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fechaRevision)) {
      return { success: false, agentName: this.NAME, timestamp, summary: 'La fecha de revisión debe tener formato AAAA-MM-DD.' };
    }
    if (!input.revisor?.trim()) {
      return { success: false, agentName: this.NAME, timestamp, summary: 'Indique quién realiza la revisión.' };
    }
    const km = Math.round(Number(input.kilometraje));
    if (!Number.isFinite(km) || km <= 0) {
      return { success: false, agentName: this.NAME, timestamp, summary: 'Kilometraje inválido.' };
    }

    const fecha = new Date(`${input.fechaRevision}T12:00:00`);
    const anio = fecha.getFullYear();
    const mes = fecha.getMonth() + 1;

    // El odómetro solo sube: no menos que la revisión anterior, no más que la siguiente (si se corrige un mes pasado),
    // y para revisiones recientes no menos que el kilometraje vigente del vehículo.
    const [revisionPrevia, revisionSiguiente] = await Promise.all([
      prisma.revisionMensual.findFirst({
        where: { vehiculoPlaca: placa, OR: [{ anio: { lt: anio } }, { anio, mes: { lt: mes } }] },
        orderBy: [{ anio: 'desc' }, { mes: 'desc' }],
      }),
      prisma.revisionMensual.findFirst({
        where: { vehiculoPlaca: placa, OR: [{ anio: { gt: anio } }, { anio, mes: { gt: mes } }] },
        orderBy: [{ anio: 'asc' }, { mes: 'asc' }],
      }),
    ]);
    if (revisionPrevia && km < revisionPrevia.kilometraje) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: `El kilometraje (${km.toLocaleString('es-CO')}) es menor que el de la revisión de ${MESES[revisionPrevia.mes - 1]} ${revisionPrevia.anio} (${revisionPrevia.kilometraje.toLocaleString('es-CO')}). Verifique el odómetro.`,
      };
    }
    if (revisionSiguiente && km > revisionSiguiente.kilometraje) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: `El kilometraje (${km.toLocaleString('es-CO')}) es mayor que el de la revisión posterior de ${MESES[revisionSiguiente.mes - 1]} ${revisionSiguiente.anio} (${revisionSiguiente.kilometraje.toLocaleString('es-CO')}). Verifique el odómetro.`,
      };
    }
    const diasDesdeRevision = (Date.now() - fecha.getTime()) / 86400000;
    if (!revisionSiguiente && diasDesdeRevision <= 3 && km < vehiculo.kilometrajeActual) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: `El kilometraje (${km.toLocaleString('es-CO')}) es menor que el registrado para ${placa} (${vehiculo.kilometrajeActual.toLocaleString('es-CO')} km). Verifique el odómetro.`,
      };
    }

    // Normalizar ítems: los que no vienen se toman como OK para no dejar huecos en la sábana.
    const recibidos = new Map(input.items.map((i) => [`${i.seccion}:${i.itemKey}`, i]));
    const items = SECCIONES.flatMap((s) =>
      s.items.map((it) => {
        const r = recibidos.get(`${s.id}:${it.key}`);
        const estado: EstadoItem = r && ['OK', 'NOK', 'NA'].includes(r.estado) ? r.estado : 'OK';
        return { seccion: s.id, itemKey: it.key, estado, nota: r?.nota?.trim() || null, label: it.label, critico: Boolean(it.critico) };
      })
    );

    const nok = items.filter((i) => i.estado === 'NOK');
    const nokCriticos = nok.filter((i) => i.critico);
    const nokMenores = nok.filter((i) => !i.critico);

    const ficha = await prisma.fichaRevisionItem.findMany({ where: { vehiculoPlaca: placa } });
    const kmParaDiagnostico = Math.max(km, vehiculo.kilometrajeActual);
    const hallazgosFicha = this.diagnosticarFicha(ficha, kmParaDiagnostico, fecha);
    const hallazgosBloqueo = hallazgosFicha.filter((h) => h.bloquea);
    const hallazgosAlerta = hallazgosFicha.filter((h) => !h.bloquea && (h.severidad === 'ALTA' || h.severidad === 'MEDIA'));

    const resultado: RegistrarRevisionOutput['resultado'] =
      nokCriticos.length > 0 || hallazgosBloqueo.length > 0
        ? 'NO_CONFORME'
        : nokMenores.length > 0 || hallazgosAlerta.length > 0
        ? 'CON_NOVEDADES'
        : 'CONFORME';

    const existente = await prisma.revisionMensual.findUnique({
      where: { vehiculoPlaca_anio_mes: { vehiculoPlaca: placa, anio, mes } },
    });

    const datosRevision = {
      fechaRevision: fecha,
      revisor: input.revisor.trim(),
      cargoRevisor: input.cargoRevisor?.trim() || null,
      kilometraje: km,
      resultado,
      totalItems: TOTAL_ITEMS,
      totalNok: nok.length,
      observaciones: input.observaciones?.trim() || null,
      firmaRevisor: input.firmaRevisor || null,
    };

    const prefijo = `[Revisión ${MESES[mes - 1]} ${anio}]`;
    const revision = await prisma.$transaction(async (tx) => {
      // upsert: dos envíos simultáneos del mismo mes no chocan por la clave única
      const rev = await tx.revisionMensual.upsert({
        where: { vehiculoPlaca_anio_mes: { vehiculoPlaca: placa, anio, mes } },
        create: { vehiculoPlaca: placa, anio, mes, ...datosRevision },
        update: datosRevision,
      });
      await tx.revisionMensualItem.deleteMany({ where: { revisionId: rev.id } });
      await tx.revisionMensualItem.createMany({
        data: items.map((i) => ({ revisionId: rev.id, seccion: i.seccion, itemKey: i.itemKey, estado: i.estado, nota: i.nota })),
      });

      // Alertas de este mismo mes: se cierran (no se borran, son evidencia ISO) y se generan de nuevo abajo.
      const previas = await tx.alertaHseq.findMany({
        where: { vehiculoPlaca: placa, origen: 'REVISION_MENSUAL', resuelto: false, titulo: { startsWith: prefijo } },
        select: { id: true, titulo: true },
      });
      if (previas.length > 0) {
        await tx.alertaHseq.updateMany({
          where: { id: { in: previas.map((a) => a.id) } },
          data: { resuelto: true, bloqueoActivo: false },
        });
        await tx.auditLog.create({
          data: {
            entidad: 'ALERTA',
            entidadId: previas.map((a) => a.id).join(','),
            accion: 'CERRAR_POR_CORRECCION',
            actor: `${input.usuario ? `${input.usuario} vía ` : ''}${this.NAME} (revisor: ${input.revisor.trim()})`,
            detalles: `Revisión ${MESES[mes - 1]} ${anio} de ${placa} corregida: ${previas.length} alerta(s) anteriores cerradas y reemplazadas (${previas.map((a) => a.titulo).join(' | ')}).`,
          },
        });
      }
      return rev;
    });

    const ticketsMantoIA: RegistrarRevisionOutput['ticketsMantoIA'] = [];
    let alertasGeneradas = 0;
    const causalesBloqueo = [
      ...nokCriticos.map((i) => `${i.label}: no conforme${i.nota ? ` (${i.nota})` : ''}`),
      ...hallazgosBloqueo.map((h) => `${h.item}: ${h.detalle}`),
    ];

    if (causalesBloqueo.length > 0) {
      const motivo = `Revisión mensual ${MESES[mes - 1]} ${anio}: ${causalesBloqueo.join('; ')}`;
      await prisma.vehiculo.update({ where: { placa }, data: { habilitadoHseq: false, bloqueoMotivo: motivo } });
      await prisma.alertaHseq.create({
        data: {
          vehiculoPlaca: placa,
          origen: 'REVISION_MENSUAL',
          titulo: `${prefijo} Bloqueo HSEQ por ítems críticos`,
          descripcion: causalesBloqueo.join('; '),
          severidad: 'CRITICA',
          bloqueoActivo: true,
        },
      });
      alertasGeneradas++;
      ticketsMantoIA.push({
        tipo: 'CORRECTIVO',
        prioridad: 'CRITICA',
        causaFalla: causalesBloqueo.join('; '),
        sistemaAfectado: 'Seguridad y Cumplimiento Normativo HSEQ',
      });
    } else if (existente && !vehiculo.habilitadoHseq && vehiculo.bloqueoMotivo?.startsWith(`Revisión mensual ${MESES[mes - 1]} ${anio}:`)) {
      // La revisión corregida de este mes ya no tiene causales: se levanta el bloqueo que ella misma puso.
      await prisma.vehiculo.update({ where: { placa }, data: { habilitadoHseq: true, bloqueoMotivo: null } });
    }

    const novedadesMenores = [
      ...nokMenores.map((i) => `${i.label}${i.nota ? ` (${i.nota})` : ''}`),
      ...hallazgosAlerta.map((h) => `${h.item}: ${h.detalle}`),
    ];
    if (novedadesMenores.length > 0) {
      const hayMantenimiento = hallazgosAlerta.some((h) => h.tipo === 'MANTENIMIENTO_VENCIDO');
      await prisma.alertaHseq.create({
        data: {
          vehiculoPlaca: placa,
          origen: 'REVISION_MENSUAL',
          titulo: `${prefijo} Novedades sin bloqueo (${novedadesMenores.length})`,
          descripcion: novedadesMenores.join('; '),
          severidad: hayMantenimiento ? 'ALTA' : 'MEDIA',
          bloqueoActivo: false,
        },
      });
      alertasGeneradas++;
      ticketsMantoIA.push({
        tipo: hayMantenimiento ? 'PREVENTIVO' : 'INSPECCION',
        prioridad: hayMantenimiento ? 'ALTA' : 'MEDIA',
        causaFalla: novedadesMenores.join('; '),
        sistemaAfectado: hayMantenimiento ? 'Mantenimiento periódico por kilometraje' : 'Elementos y accesorios del vehículo',
      });
    }

    if (km > vehiculo.kilometrajeActual) {
      await prisma.vehiculo.update({ where: { placa }, data: { kilometrajeActual: km } });
    }

    const resumen =
      resultado === 'CONFORME'
        ? `Revisión ${MESES[mes - 1]} ${anio} de ${placa}: conforme en los ${TOTAL_ITEMS} ítems.`
        : resultado === 'CON_NOVEDADES'
        ? `Revisión ${MESES[mes - 1]} ${anio} de ${placa}: ${novedadesMenores.length} novedad(es) sin bloqueo.`
        : `Revisión ${MESES[mes - 1]} ${anio} de ${placa}: NO CONFORME. Vehículo bloqueado por ${causalesBloqueo.length} causal(es) crítica(s).`;

    await prisma.auditLog.create({
      data: {
        entidad: 'VEHICULO',
        entidadId: placa,
        accion: existente ? 'ACTUALIZAR_REVISION_MENSUAL' : 'REVISION_MENSUAL',
        actor: `${input.usuario ? `${input.usuario} vía ` : ''}${this.NAME} (revisor: ${input.revisor.trim()})`,
        detalles: resumen,
      },
    });

    return {
      success: true,
      agentName: this.NAME,
      timestamp,
      summary: resumen,
      blockTriggered: causalesBloqueo.length > 0,
      alerts: [...causalesBloqueo, ...novedadesMenores],
      data: {
        revisionId: revision.id,
        resultado,
        totalNok: nok.length,
        nokCriticos: nokCriticos.map((i) => i.label),
        nokMenores: nokMenores.map((i) => i.label),
        hallazgosFicha,
        bloqueoAplicado: causalesBloqueo.length > 0,
        alertasGeneradas,
        ticketsMantoIA,
      },
    };
  }

  /** Estado de la flota para un mes: quién ya fue revisado, resultado y vencimientos. */
  static async resumenFlota(anio: number, mes: number) {
    const vehiculos = await prisma.vehiculo.findMany({
      include: {
        fichaRevision: true,
        revisionesMensuales: { where: { anio }, select: { mes: true, resultado: true, fechaRevision: true, revisor: true, totalNok: true, kilometraje: true } },
      },
      orderBy: { placa: 'asc' },
    });

    const filas = vehiculos.map((v) => {
      const hallazgos = this.diagnosticarFicha(v.fichaRevision, v.kilometrajeActual);
      const delMes = v.revisionesMensuales.find((r) => r.mes === mes) || null;
      return {
        placa: v.placa,
        marca: v.marca,
        modelo: v.modelo,
        tipoPlantilla: v.tipoPlantilla,
        habilitadoHseq: v.habilitadoHseq,
        kilometrajeActual: v.kilometrajeActual,
        revisionMes: delMes,
        mesesRevisados: v.revisionesMensuales.map((r) => ({ mes: r.mes, resultado: r.resultado })),
        hallazgos: hallazgos.filter((h) => h.severidad !== 'INFO' || h.tipo === 'MANTENIMIENTO_PROXIMO'),
        fichaCompleta: v.fichaRevision.length > 0,
      };
    });

    const revisados = filas.filter((f) => f.revisionMes).length;
    return {
      anio,
      mes,
      totalVehiculos: filas.length,
      revisados,
      pendientes: filas.length - revisados,
      cobertura: filas.length ? Math.round((revisados / filas.length) * 100) : 0,
      documentosPorVencer: filas.reduce((n, f) => n + f.hallazgos.filter((h) => h.tipo === 'DOCUMENTO_POR_VENCER').length, 0),
      documentosVencidos: filas.reduce((n, f) => n + f.hallazgos.filter((h) => h.tipo === 'DOCUMENTO_VENCIDO').length, 0),
      mantenimientosVencidos: filas.reduce((n, f) => n + f.hallazgos.filter((h) => h.tipo === 'MANTENIMIENTO_VENCIDO').length, 0),
      vehiculos: filas,
    };
  }

  /**
   * Inyecta la ficha y las 12 revisiones del año en el libro oficial V3.00, sobre la hoja
   * "FORMATO REV VEHICULOS", conservando CONTROL DOCUMENTOS e INSTRUCTIVO.
   * Cada mes revisado lleva el día de la revisión (instructivo 2.4); un NOK va en rojo con nota.
   */
  static async exportarExcel(placa: string, anio: number): Promise<AgentExecutionResult<{ buffer: Buffer; fileName: string }>> {
    const timestamp = new Date().toISOString();
    const templatePath = path.resolve(process.cwd(), PLANTILLA_V3);
    if (!fs.existsSync(templatePath)) {
      return { success: false, agentName: this.NAME, timestamp, summary: `No se encontró la plantilla oficial en ${templatePath}` };
    }
    const exp = await this.obtenerExpediente(placa, anio);
    if (!exp) {
      return { success: false, agentName: this.NAME, timestamp, summary: `Vehículo ${placa} no encontrado.` };
    }
    const { vehiculo: v, ficha, revisiones } = exp;

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);
    const ws = workbook.getWorksheet(HOJA_V3);
    if (!ws) {
      return { success: false, agentName: this.NAME, timestamp, summary: `No se localizó la hoja ${HOJA_V3} en la plantilla V3.00.` };
    }

    const ultimoKm = revisiones.length ? revisiones[revisiones.length - 1].kilometraje : v.kilometrajeActual;

    // 1. Datos básicos (salen del QR del vehículo)
    ws.getCell('A2').value = `PLACA: ${v.placa}`;
    ws.getCell('B2').value = `KILOMETRAJE: ${ultimoKm.toLocaleString('es-CO')}`;
    ws.getCell('C2').value = `MOTOR: ${v.motor}`;
    ws.getCell('D2').value = `CLASE: ${v.clase}`;
    ws.getCell('E2').value = `CILINDRAJE: ${v.cilindraje}`;
    ws.getCell('G2').value = `CHASIS: ${v.chasisVin}`;
    ws.getCell('J2').value = `MARCA: ${v.marca}`;
    ws.getCell('M2').value = `MODELO: ${v.modelo}`;
    ws.getCell('O2').value = `COLOR: ${v.color}`;
    // Las celdas de la fila 2 son angostas en el formato: el valor va en una segunda línea.
    for (const ref of ['A2', 'B2', 'C2', 'D2', 'E2', 'G2', 'J2', 'M2', 'O2']) {
      const c = ws.getCell(ref);
      c.value = String(c.value).replace(': ', ':\n');
      c.alignment = { ...(c.alignment || {}), wrapText: true, vertical: 'top' };
    }
    ws.getRow(2).height = 40;

    const marca = (texto: string, opcion: string, elegido: boolean) =>
      texto.replace(new RegExp(`(${opcion}:?\\s*)_______`), elegido ? '$1___X___' : '$1_______');
    let gasolina = 'GASOLINA: \nCorriente _______    Extra: _______';
    gasolina = marca(gasolina, 'Corriente', v.combustible === 'Corriente');
    gasolina = marca(gasolina, 'Extra', v.combustible === 'Extra');
    if (!['Corriente', 'Extra'].includes(v.combustible)) gasolina += '    No aplica';
    ws.getCell('A3').value = gasolina;

    let tipo = 'TIPO\nDiesel _______           Eléctrico _______           Híbrido _______           Gas _______           Otro _______';
    const energias = ['Diesel', 'Eléctrico', 'Híbrido', 'Gas'];
    for (const e of energias) tipo = marca(tipo, e, v.tipoEnergia === e);
    tipo = marca(tipo, 'Otro', !energias.includes(v.tipoEnergia));
    if (!energias.includes(v.tipoEnergia)) tipo += ` (${v.tipoEnergia})`;
    ws.getCell('D3').value = tipo;

    ws.getCell('A4').value = `NOMBRE O RAZÓN SOCIAL PROPIETARIO: ${v.propietario}`;
    ws.getCell('G4').value = `ID PROPIETARIO: ${v.idPropietario}`;
    ws.getCell('M4').value = `FECHA DE COMPRA: ${fmtFecha(v.fechaCompra) || 'N/A'}`;

    // 2. Ficha fija (columnas A–D)
    const porClave = new Map(ficha.map((f) => [`${f.seccion}:${f.itemKey}`, f]));
    const obsPeriodicas = new Map<number, string[]>();

    for (const s of SECCIONES) {
      for (const it of s.items) {
        const f = porClave.get(`${s.id}:${it.key}`);
        if (!f) continue;
        if (s.id === 'DOCUMENTOS') {
          ws.getCell(it.fila, 2).value = fmtFecha(f.fechaExpedicion) || 'N/A';
          ws.getCell(it.fila, 3).value = fmtFecha(f.fechaVencimiento) || 'N/A';
          ws.getCell(it.fila, 4).value = f.entidad || 'N/A';
        } else if (s.id === 'CHIPS') {
          ws.getCell(it.fila, 1).value = f.numero || 'N/A';
          ws.getCell(it.fila, 2).value = f.ubicacion || '';
          ws.getCell(it.fila, 3).value = fmtFecha(f.garantia) || 'N/A';
          ws.getCell(it.fila, 4).value = f.observaciones || '';
        } else if (s.id === 'PERIODICAS') {
          ws.getCell(it.fila, 2).value = f.kmInicial ?? '';
          ws.getCell(it.fila, 3).value = f.kmCambio ?? '';
          ws.getCell(it.fila, 4).value = f.entidad || '';
          if (f.observaciones && it.filaObs) obsPeriodicas.set(it.filaObs, [f.observaciones]);
        } else {
          ws.getCell(it.fila, 2).value = fmtFecha(f.garantia) || '';
          ws.getCell(it.fila, 3).value = f.observaciones || ''; // C:D combinadas
        }
      }
    }

    // 3. Meses (columnas E–P): día de revisión, en rojo si NOK
    const rojo = { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFFDE2E2' } };
    for (const rev of revisiones) {
      const col = COLUMNA_MES(rev.mes);
      const dia = String(new Date(rev.fechaRevision).getDate()).padStart(2, '0');
      for (const ri of rev.items) {
        const it = buscarItem(ri.seccion, ri.itemKey);
        if (!it) continue;
        const cell = ws.getCell(it.fila, col);
        const font = { ...(cell.font || {}), name: 'Arial', size: 9 };
        if (ri.estado === 'NA') {
          cell.value = 'N/A';
          cell.font = { ...font, bold: false, color: { argb: 'FF64748B' } };
        } else if (ri.estado === 'NOK') {
          cell.value = `${dia} ✗`;
          cell.font = { ...font, bold: true, color: { argb: 'FFB91C1C' } };
          cell.fill = rojo;
          cell.note = `${MESES[rev.mes - 1]} ${anio} · No conforme${ri.nota ? `: ${ri.nota}` : ''} · Revisó ${rev.revisor}`;
          if (it.filaObs) {
            const lista = obsPeriodicas.get(it.filaObs) || [];
            lista.push(`${MESES[rev.mes - 1]}: ${ri.nota || 'no conforme'}`);
            obsPeriodicas.set(it.filaObs, lista);
          }
        } else {
          cell.value = dia;
          cell.font = { ...font, bold: false, color: { argb: 'FF0F172A' } };
        }
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }
    }

    for (const [fila, textos] of obsPeriodicas) {
      ws.getCell(fila, 1).value = `Observaciones \n${textos.join(' · ')}`;
      ws.getCell(fila, 1).alignment = { wrapText: true, vertical: 'top' };
    }

    // 4. Trazabilidad de revisiones bajo el formato
    const inicio = 130;
    const borde = { top: { style: 'thin' as const }, left: { style: 'thin' as const }, bottom: { style: 'thin' as const }, right: { style: 'thin' as const } };
    ws.mergeCells(inicio, 1, inicio, 16);
    const titulo = ws.getCell(inicio, 1);
    titulo.value = `TRAZABILIDAD DE REVISIONES ${anio} (generado por ${this.NAME.split(' ')[0]} · ${new Date().toLocaleDateString('es-CO')})`;
    titulo.font = { name: 'Arial', size: 10, bold: true };
    titulo.alignment = { horizontal: 'center' };
    const cab = ['Mes', 'Fecha', 'Revisó', 'Cargo', 'Kilometraje', 'Resultado', 'Ítems NOK', 'Observaciones'];
    const colsCab = [1, 2, 3, 4, 5, 7, 9, 10];
    const fCab = ws.getRow(inicio + 1);
    cab.forEach((t, i) => {
      const c = fCab.getCell(colsCab[i]);
      c.value = t;
      c.font = { name: 'Arial', size: 9, bold: true };
      c.border = borde;
    });
    ws.mergeCells(inicio + 1, 5, inicio + 1, 6);
    ws.mergeCells(inicio + 1, 7, inicio + 1, 8);
    ws.mergeCells(inicio + 1, 10, inicio + 1, 16);
    revisiones.forEach((rev, idx) => {
      const r = inicio + 2 + idx;
      const fila = ws.getRow(r);
      const vals: Array<[number, string | number]> = [
        [1, MESES[rev.mes - 1]],
        [2, new Date(rev.fechaRevision).toLocaleDateString('es-CO')],
        [3, rev.revisor],
        [4, rev.cargoRevisor || ''],
        [5, rev.kilometraje],
        [7, rev.resultado.replace('_', ' ')],
        [9, rev.totalNok],
        [10, rev.observaciones || ''],
      ];
      for (const [c, val] of vals) {
        const cell = fila.getCell(c);
        cell.value = val;
        cell.font = { name: 'Arial', size: 9, color: rev.resultado === 'NO_CONFORME' && c === 7 ? { argb: 'FFB91C1C' } : undefined };
        cell.border = borde;
        cell.alignment = { vertical: 'middle', wrapText: c === 10 };
      }
      ws.mergeCells(r, 5, r, 6);
      ws.mergeCells(r, 7, r, 8);
      ws.mergeCells(r, 10, r, 16);
    });

    const outputBuffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const fileName = `CONTROL_REVISION_${v.placa}_${anio}.xlsx`;

    await prisma.auditLog.create({
      data: {
        entidad: 'VEHICULO',
        entidadId: v.placa,
        accion: 'EXPORTAR_EXCEL_REVISION_V3',
        actor: this.NAME,
        detalles: `Formato V3.00 ${anio} exportado con ${revisiones.length} revisión(es) mensual(es).`,
      },
    });

    return {
      success: true,
      agentName: this.NAME,
      timestamp,
      summary: `Archivo ${fileName} generado con ${revisiones.length} revisión(es).`,
      data: { buffer: outputBuffer, fileName },
    };
  }
}
