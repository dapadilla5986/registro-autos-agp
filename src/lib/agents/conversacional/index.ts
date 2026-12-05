import { prisma } from '../../prisma';
import { TripDispatchAgent } from '../despacho';
import { HseqSentinelAgent } from '../centinela';
import { AgentExecutionResult } from '../types';

export interface ConversationalDispatchInput {
  mensaje: string;
  remitente?: string;
  actor?: string;
}

export interface ConversationalDispatchOutput {
  intencionDetectada: 'REGISTRAR_SALIDA' | 'REGISTRAR_LLEGADA' | 'REPORTAR_NOVEDAD' | 'CONSULTAR_ESTADO' | 'NO_RECONOCIDO';
  placaDetectada?: string;
  conductorDetectado?: string;
  accionEjecutada: boolean;
  respuestaConversacional: string;
  detallesTecnicos?: any;
}

export class ConversationalDispatchAgent {
  static readonly NAME = 'ConversationalDispatchAgent (Asistente Despacho Conversacional)';

  /**
   * Procesa mensajes en lenguaje natural tipo WhatsApp o radio de patio
   */
  static async procesarMensaje(input: ConversationalDispatchInput): Promise<AgentExecutionResult<ConversationalDispatchOutput>> {
    const timestamp = new Date().toISOString();
    const texto = input.mensaje.toLowerCase().trim();

    // 1. Detección de Placa en el texto
    const vehiculos = await prisma.vehiculo.findMany();
    const vehiculoEncontrado = vehiculos.find(
      (v) =>
        texto.includes(v.placa.toLowerCase()) ||
        texto.includes(v.placa.replace('-', '').toLowerCase()) ||
        (v.tipoPlantilla.toLowerCase() === 'kangoo' && texto.includes('kangoo')) ||
        (v.tipoPlantilla.toLowerCase() === 'furgon' && (texto.includes('furgon') || texto.includes('furgón'))) ||
        (v.tipoPlantilla.toLowerCase() === 'carpa' && texto.includes('carpa'))
    );
    const placa = vehiculoEncontrado?.placa;

    // 2. Detección de Conductor
    const conductores = await prisma.conductor.findMany({ where: { activo: true } });
    const conductorEncontrado = conductores.find((c) => {
      const nombresArr = c.nombres.toLowerCase().split(' ');
      return nombresArr.some((n) => n.length > 3 && texto.includes(n));
    });

    // 3. Extracción de Kilometraje numérico
    // Números de 4 a 6 cifras; un año (2020-2035) solo cuenta si va seguido de "km".
    let kmReportado: number | undefined;
    for (const m of texto.matchAll(/(?<![\d-])(\d{1,3}(?:[.,]\d{3})+|\d{4,6})(?!\d)\s*(km|kms|kilometros|kilómetros)?/g)) {
      const n = parseInt(m[1].replace(/[.,]/g, ''), 10);
      if (!Number.isFinite(n) || n < 1000) continue;
      const pareceAnio = n >= 2020 && n <= 2035 && !m[2];
      if (pareceAnio) continue;
      kmReportado = n;
      if (m[2]) break; // con unidad explícita es definitivo
    }

    // 4. Clasificación de Intención
    let intencion: ConversationalDispatchOutput['intencionDetectada'] = 'NO_RECONOCIDO';

    if (texto.includes('salgo') || texto.includes('saliendo') || texto.includes('salida') || texto.includes('iniciar viaje') || texto.includes('despacho hacia')) {
      intencion = 'REGISTRAR_SALIDA';
    } else if (texto.includes('llegando') || texto.includes('llegada') || texto.includes('finalizo') || texto.includes('entregado') || texto.includes('estacionado')) {
      intencion = 'REGISTRAR_LLEGADA';
    } else if (texto.includes('varado') || texto.includes('falla') || texto.includes('fuga') || texto.includes('testigo') || texto.includes('rayón') || texto.includes('golpe')) {
      intencion = 'REPORTAR_NOVEDAD';
    } else if (texto.includes('estado') || texto.includes('dónde está') || texto.includes('disponible') || texto.includes('consultar')) {
      intencion = 'CONSULTAR_ESTADO';
    }

    // 5. Ejecución según intención
    if (intencion === 'CONSULTAR_ESTADO' && placa) {
      const v = await prisma.vehiculo.findUnique({
        where: { placa },
        include: { recorridos: { where: { estado: 'EN_CURSO' }, include: { conductor: true } } },
      });

      const viajeActivo = v?.recorridos[0];
      const resp = viajeActivo
        ? `📍 El vehículo ${v?.placa} (${v?.marca} ${v?.modelo}) está EN RUTA hacia "${viajeActivo.puntoEntrega}" conducido por ${viajeActivo.conductor.nombres} (salió a las ${viajeActivo.horaInicio}).`
        : `✅ El vehículo ${v?.placa} se encuentra en patio/bodega, ${v?.habilitadoHseq ? 'APTO y habilitado para asignación' : `BLOQUEADO por HSEQ (${v?.bloqueoMotivo})`}. Odómetro: ${v?.kilometrajeActual} km.`;

      return {
        success: true,
        agentName: this.NAME,
        timestamp,
        summary: `Consulta de estado resuelta para ${placa}`,
        data: {
          intencionDetectada: intencion,
          placaDetectada: placa,
          accionEjecutada: true,
          respuestaConversacional: resp,
        },
      };
    }

    if (intencion === 'REGISTRAR_SALIDA') {
      if (!placa) {
        return {
          success: false,
          agentName: this.NAME,
          timestamp,
          summary: 'No se identificó la placa del vehículo en el mensaje.',
          data: {
            intencionDetectada: intencion,
            accionEjecutada: false,
            respuestaConversacional: '¿En qué vehículo vas a salir? Por favor indica la placa (ej: WLM-452, FRZ-891 o SZO-715).',
          },
        };
      }

      if (!conductorEncontrado) {
        return {
          success: false,
          agentName: this.NAME,
          timestamp,
          summary: 'No se identificó al conductor en el mensaje.',
          data: {
            intencionDetectada: intencion,
            placaDetectada: placa,
            accionEjecutada: false,
            respuestaConversacional: `¿Quién conduce la ${placa}? Escribe el nombre del conductor, por ejemplo: "Salgo en la ${placa} con Carlos Gómez para Fontibón".`,
          },
        };
      }
      const conductorId = conductorEncontrado.id;
      const destino = texto.includes('hacia')
        ? texto.split('hacia')[1].trim().split(/[.,]/)[0]
        : texto.includes('para')
        ? texto.split('para')[1].trim().split(/[.,]/)[0]
        : 'Destino no especificado';

      const resSalida = await TripDispatchAgent.registrarSalida({
        vehiculoPlaca: placa,
        conductorId,
        puntoInicial: 'Sede Principal AGP',
        puntoEntrega: destino || 'Cliente / Entrega Programada',
        puntoFinal: 'Sede Principal AGP',
        kilometrajeInicio: kmReportado,
        novedadesInicio: texto.includes('novedad') && !texto.includes('sin novedad') ? texto : undefined,
        actor: input.actor,
      });

      const resp = resSalida.success
        ? `🚀 ¡Salida autorizada y registrada! Vehículo ${placa} asignado a ${conductorEncontrado.nombres} hacia "${destino}". Buen viaje y conduce con precaución.`
        : `⚠️ ${resSalida.summary}`;

      return {
        success: resSalida.success,
        agentName: this.NAME,
        timestamp,
        summary: resSalida.summary,
        blockTriggered: resSalida.blockTriggered,
        data: {
          intencionDetectada: intencion,
          placaDetectada: placa,
          conductorDetectado: conductorEncontrado?.nombres,
          accionEjecutada: resSalida.success,
          respuestaConversacional: resp,
          detallesTecnicos: resSalida.data,
        },
      };
    }

    if (intencion === 'REGISTRAR_LLEGADA') {
      const activos = await prisma.asignacionRecorrido.findMany({
        where: {
          estado: 'EN_CURSO',
          ...(placa ? { vehiculoPlaca: placa } : {}),
        },
        include: { vehiculo: true, conductor: true },
        take: 10,
      });

      if (activos.length === 0) {
        return {
          success: false,
          agentName: this.NAME,
          timestamp,
          summary: 'No se encontró ningún recorrido activo para cerrar.',
          data: {
            intencionDetectada: intencion,
            accionEjecutada: false,
            respuestaConversacional: placa
              ? `No encontré ningún viaje en curso de la ${placa} pendiente de cierre.`
              : 'No encontré ningún viaje en curso pendiente de cierre.',
          },
        };
      }

      if (!placa && activos.length > 1) {
        return {
          success: false,
          agentName: this.NAME,
          timestamp,
          summary: 'Hay varios recorridos en curso; falta la placa.',
          data: {
            intencionDetectada: intencion,
            accionEjecutada: false,
            respuestaConversacional: `Hay ${activos.length} vehículos en ruta (${activos.map((a) => a.vehiculoPlaca).join(', ')}). ¿Cuál está llegando? Indica la placa.`,
          },
        };
      }
      const asignacionActiva = activos[0];

      const resLlegada = await TripDispatchAgent.registrarLlegada({
        asignacionId: asignacionActiva.id,
        kilometrajeFin: kmReportado,
        novedadesFin: texto.includes('sin novedad') ? 'Sin novedad' : texto,
        actor: input.actor,
      });

      if (!resLlegada.success) {
        return {
          success: false,
          agentName: this.NAME,
          timestamp,
          summary: resLlegada.summary,
          data: {
            intencionDetectada: intencion,
            placaDetectada: asignacionActiva.vehiculoPlaca,
            accionEjecutada: false,
            respuestaConversacional: `⚠️ ${resLlegada.summary}`,
          },
        };
      }

      const resp = resLlegada.blockTriggered
        ? `🏁 Recorrido de ${asignacionActiva.vehiculoPlaca} cerrado. ⚠️ La novedad reportada bloqueó el vehículo hasta que HSEQ lo revise.`
        : `🏁 Recorrido finalizado para el móvil ${asignacionActiva.vehiculoPlaca}. Kilometraje: ${kmReportado || asignacionActiva.vehiculo.kilometrajeActual} km. Novedades registradas en la bitácora V1.00.`;

      return {
        success: true,
        agentName: this.NAME,
        timestamp,
        summary: resLlegada.summary,
        blockTriggered: resLlegada.blockTriggered,
        data: {
          intencionDetectada: intencion,
          placaDetectada: asignacionActiva.vehiculoPlaca,
          accionEjecutada: true,
          respuestaConversacional: resp,
          detallesTecnicos: resLlegada.data,
        },
      };
    }

    // Por defecto respuesta asistida
    return {
      success: true,
      agentName: this.NAME,
      timestamp,
      summary: 'Mensaje procesado por el Asistente Conversacional',
      data: {
        intencionDetectada: intencion,
        placaDetectada: placa,
        accionEjecutada: false,
        respuestaConversacional:
          'Entendido. Puedes decirme por ejemplo:\n• "Salgo en la WLM-452 con Carlos Gómez para Fontibón con 42360 km"\n• "Llegando a bodega en la FRZ-891 sin novedad, 28145 km"\n• "Estado del furgón SZO-715"',
      },
    };
  }
}

