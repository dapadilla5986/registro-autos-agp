import { prisma } from '../../prisma';
import { AgentExecutionResult } from '../types';
import { detectarRiesgos, parsearFecha } from './riesgo';

export interface RegistrarSalidaInput {
  vehiculoPlaca: string;
  conductorId: string;
  puntoInicial: string;
  puntoEntrega: string;
  puntoFinal: string;
  horaInicio?: string; // HH:MM
  kilometrajeInicio?: number;
  novedadesInicio?: string;
  actor?: string;
}

export interface RegistrarLlegadaInput {
  asignacionId: string;
  horaFin?: string; // HH:MM
  kilometrajeFin?: number;
  novedadesRuta?: string;
  novedadesFin?: string;
  actor?: string;
}

/** Error de negocio dentro de una transacción: se convierte en respuesta de rechazo. */
class Rechazo extends Error {
  constructor(msg: string, public bloqueo = false) {
    super(msg);
  }
}

export class TripDispatchAgent {
  static readonly NAME = 'TripDispatchAgent (Control de Despachos & Recorridos)';

  /** Hora actual HH:MM en Bogotá */
  private static getHoraActual(): string {
    const d = new Date();
    return d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Bogota' });
  }

  private static actor(a?: string) {
    return a ? `${a} vía ${this.NAME}` : this.NAME;
  }

  private static fallo(summary: string, blockTriggered = false): AgentExecutionResult {
    return { success: false, agentName: this.NAME, timestamp: new Date().toISOString(), summary, blockTriggered };
  }

  /**
   * Registra el inicio de un recorrido conforme al Formato V1.00
   */
  static async registrarSalida(input: RegistrarSalidaInput): Promise<AgentExecutionResult> {
    const timestamp = new Date().toISOString();
    const hora = input.horaInicio || this.getHoraActual();
    const placa = input.vehiculoPlaca.toUpperCase().trim();

    const vehiculo = await prisma.vehiculo.findUnique({ where: { placa } });
    if (!vehiculo) return this.fallo(`Vehículo con placa ${input.vehiculoPlaca} no existe en el registro.`);

    if (!vehiculo.habilitadoHseq) {
      return this.fallo(
        `RECORRIDO DENEGADO POR SEGURIDAD: El vehículo ${vehiculo.placa} se encuentra BLOQUEADO por HSEQ. Motivo: ${vehiculo.bloqueoMotivo || 'Revisión técnica pendiente'}.`,
        true
      );
    }

    const conductor = await prisma.conductor.findUnique({ where: { id: input.conductorId } });
    if (!conductor || !conductor.activo || !conductor.autorizadoHseq) {
      return this.fallo('RECORRIDO DENEGADO: El conductor asignado no se encuentra habilitado o autorizado por Gestión Humana / HSEQ.', true);
    }

    // Licencia de conducción vencida
    const vigencia = parsearFecha(conductor.licenciaVigencia);
    if (conductor.licenciaVigencia && !vigencia) {
      return this.fallo(`RECORRIDO DENEGADO: la vigencia de licencia de ${conductor.nombres} ("${conductor.licenciaVigencia}") no tiene un formato válido. Corríjala en la ficha del conductor.`, true);
    }
    if (vigencia && vigencia.getTime() < Date.now()) {
      return this.fallo(`RECORRIDO DENEGADO: la licencia de conducción de ${conductor.nombres} venció el ${conductor.licenciaVigencia}.`, true);
    }

    // Kilometraje: nunca menor que el último registrado
    const kmInicio = input.kilometrajeInicio ?? vehiculo.kilometrajeActual;
    if (kmInicio < vehiculo.kilometrajeActual) {
      return this.fallo(
        `El kilometraje de salida (${kmInicio.toLocaleString('es-CO')} km) es menor que el registrado para ${vehiculo.placa} (${vehiculo.kilometrajeActual.toLocaleString('es-CO')} km). Verifique el odómetro.`
      );
    }

    // Novedad al inicio (Regla ISO 1.4: si impide operar seguro, no iniciar)
    const novInicio = (input.novedadesInicio || '').trim();
    const riesgos = detectarRiesgos(novInicio);

    if (riesgos.length > 0) {
      await prisma.$transaction([
        prisma.vehiculo.update({
          where: { placa: vehiculo.placa },
          data: { habilitadoHseq: false, bloqueoMotivo: `Novedad crítica detectada al inicio: ${novInicio}` },
        }),
        prisma.alertaHseq.create({
          data: {
            vehiculoPlaca: vehiculo.placa,
            origen: 'RECORRIDO_NOVEDAD',
            titulo: 'Bloqueo al inicio de recorrido',
            descripcion: `Conductor ${conductor.nombres} reportó: "${novInicio}" (${riesgos.join(', ')}). Recorrido abortado preventivamente.`,
            severidad: 'CRITICA',
            bloqueoActivo: true,
          },
        }),
        prisma.auditLog.create({
          data: {
            entidad: 'VEHICULO',
            entidadId: vehiculo.placa,
            accion: 'BLOQUEAR',
            actor: this.actor(input.actor),
            detalles: `Despacho abortado por novedad al inicio: ${novInicio}`,
          },
        }),
      ]);
      return this.fallo(
        `DESPACHO ABORTADO: La novedad al inicio ("${novInicio}") compromete la seguridad operacional (${riesgos.join(', ')}). Se activó el bloqueo preventivo del vehículo.`,
        true
      );
    }

    const momentoNovedad = novInicio ? 'AL_INICIO' : 'SIN_NOVEDAD';
    const textoNovedades = novInicio ? `Al inicio: ${novInicio}` : 'Sin novedad';

    try {
      const asignacion = await prisma.$transaction(async (tx) => {
        // Dentro de la transacción para que dos envíos simultáneos no creen dos viajes
        const enCursoVeh = await tx.asignacionRecorrido.findFirst({ where: { vehiculoPlaca: vehiculo.placa, estado: 'EN_CURSO' } });
        if (enCursoVeh) {
          throw new Rechazo(`El vehículo ${vehiculo.placa} ya tiene un recorrido en curso (salió a las ${enCursoVeh.horaInicio}). Registre su llegada antes de un nuevo despacho.`);
        }
        const enCursoCond = await tx.asignacionRecorrido.findFirst({ where: { conductorId: conductor.id, estado: 'EN_CURSO' } });
        if (enCursoCond) {
          throw new Rechazo(`${conductor.nombres} ya tiene un recorrido en curso con el vehículo ${enCursoCond.vehiculoPlaca}. Registre esa llegada primero.`);
        }
        const a = await tx.asignacionRecorrido.create({
          data: {
            vehiculoPlaca: vehiculo.placa,
            conductorId: conductor.id,
            puntoInicial: input.puntoInicial,
            puntoEntrega: input.puntoEntrega,
            puntoFinal: input.puntoFinal,
            horaInicio: hora,
            kilometrajeInicio: kmInicio,
            estado: 'EN_CURSO',
            momentoNovedad,
            observacionesNovedades: textoNovedades,
            severidadNovedad: novInicio ? 'LEVE' : 'SIN_NOVEDAD',
          },
        });
        await tx.auditLog.create({
          data: {
            entidad: 'RECORRIDO',
            entidadId: a.id,
            accion: 'SALIDA_REGISTRADA',
            actor: this.actor(input.actor),
            detalles: `Salida autorizada para ${vehiculo.placa} a las ${hora}. Conductor: ${conductor.nombres}. Ruta: ${input.puntoInicial} -> ${input.puntoEntrega}. Km: ${kmInicio}.`,
          },
        });
        return a;
      });

      return {
        success: true,
        agentName: this.NAME,
        timestamp,
        summary: `Salida registrada exitosamente a las ${hora}. Vehículo ${vehiculo.placa} en ruta con ${conductor.nombres}.`,
        data: asignacion,
      };
    } catch (e) {
      if (e instanceof Rechazo) return this.fallo(e.message, e.bloqueo);
      throw e;
    }
  }

  /**
   * Registra la llegada y cierre del recorrido
   */
  static async registrarLlegada(input: RegistrarLlegadaInput): Promise<AgentExecutionResult> {
    const timestamp = new Date().toISOString();
    const hora = input.horaFin || this.getHoraActual();

    const asignacion = await prisma.asignacionRecorrido.findUnique({
      where: { id: input.asignacionId },
      include: { vehiculo: true, conductor: true },
    });
    if (!asignacion) return this.fallo(`No se encontró la asignación de recorrido especificada (${input.asignacionId}).`);
    if (asignacion.estado !== 'EN_CURSO') {
      return this.fallo(`El recorrido de ${asignacion.vehiculoPlaca} ya está ${asignacion.estado.toLowerCase().replace('_', ' ')}; no se puede cerrar de nuevo.`);
    }

    const kmIni = asignacion.kilometrajeInicio ?? asignacion.vehiculo.kilometrajeActual;
    if (input.kilometrajeFin !== undefined && input.kilometrajeFin < kmIni) {
      return this.fallo(
        `El kilometraje de llegada (${input.kilometrajeFin.toLocaleString('es-CO')} km) es menor que el de salida (${kmIni.toLocaleString('es-CO')} km). Verifique el odómetro.`
      );
    }

    const novRuta = input.novedadesRuta?.trim() || '';
    const novFin = input.novedadesFin?.trim() || '';
    const esSinNovedad = (t: string) => /^sin novedad(es)?\.?$/i.test(t);

    const partesNovedades: string[] = [];
    if (asignacion.observacionesNovedades && asignacion.observacionesNovedades !== 'Sin novedad') {
      partesNovedades.push(asignacion.observacionesNovedades);
    }
    if (novRuta && !esSinNovedad(novRuta)) partesNovedades.push(`Durante el recorrido: ${novRuta}`);
    if (novFin && !esSinNovedad(novFin)) partesNovedades.push(`Al final: ${novFin}`);

    const textoFinal = partesNovedades.length > 0 ? partesNovedades.join(' | ') : 'Sin novedad';
    const momento = novFin && !esSinNovedad(novFin) ? 'AL_FINAL' : novRuta && !esSinNovedad(novRuta) ? 'EN_RUTA' : asignacion.momentoNovedad;

    // Regla ISO 1.4: una novedad que compromete la seguridad en ruta o al final bloquea el vehículo
    const riesgos = [...new Set([...detectarRiesgos(novRuta), ...detectarRiesgos(novFin)])];
    const bloquear = riesgos.length > 0;

    const ops = await prisma.$transaction(async (tx) => {
      const r = await tx.asignacionRecorrido.updateMany({
        where: { id: asignacion.id, estado: 'EN_CURSO' },
        data: {
          horaFin: hora,
          kilometrajeFin: input.kilometrajeFin,
          estado: 'FINALIZADO',
          momentoNovedad: momento,
          observacionesNovedades: textoFinal,
          ...(bloquear ? { severidadNovedad: 'ALERTA_HSEQ' } : {}),
        },
      });
      if (r.count === 0) throw new Rechazo('El recorrido ya fue cerrado por otra solicitud.');

      if (input.kilometrajeFin !== undefined && input.kilometrajeFin > asignacion.vehiculo.kilometrajeActual) {
        await tx.vehiculo.update({ where: { placa: asignacion.vehiculoPlaca }, data: { kilometrajeActual: input.kilometrajeFin } });
      }

      if (bloquear) {
        const motivo = `Novedad en recorrido: ${[novRuta, novFin].filter(Boolean).join(' / ')}`;
        await tx.vehiculo.update({ where: { placa: asignacion.vehiculoPlaca }, data: { habilitadoHseq: false, bloqueoMotivo: motivo } });
        await tx.alertaHseq.create({
          data: {
            vehiculoPlaca: asignacion.vehiculoPlaca,
            origen: 'RECORRIDO_NOVEDAD',
            titulo: `Bloqueo por novedad ${momento === 'AL_FINAL' ? 'al final' : 'en ruta'}`,
            descripcion: `Conductor ${asignacion.conductor.nombres} reportó: ${motivo} (${riesgos.join(', ')}).`,
            severidad: 'CRITICA',
            bloqueoActivo: true,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          entidad: 'RECORRIDO',
          entidadId: asignacion.id,
          accion: 'LLEGADA_REGISTRADA',
          actor: this.actor(input.actor),
          detalles: `Recorrido finalizado a las ${hora}. Novedades finales: ${textoFinal}${bloquear ? ' · Vehículo bloqueado por HSEQ.' : ''}`,
        },
      });
      return tx.asignacionRecorrido.findUnique({ where: { id: asignacion.id } });
    }).catch((e) => {
      if (e instanceof Rechazo) return e;
      throw e;
    });

    if (ops instanceof Rechazo) return this.fallo(ops.message);

    return {
      success: true,
      agentName: this.NAME,
      timestamp,
      summary: bloquear
        ? `Recorrido cerrado a las ${hora} para ${asignacion.vehiculoPlaca}. La novedad reportada (${riesgos.join(', ')}) bloqueó el vehículo hasta revisión HSEQ.`
        : `Recorrido cerrado a las ${hora} para ${asignacion.vehiculoPlaca}. Novedades: ${textoFinal}`,
      blockTriggered: bloquear,
      data: ops,
    };
  }
}
