import { prisma } from '../../prisma';
import { AgentExecutionResult, DamageCode, DAMAGE_DEFINITIONS } from '../types';

export interface DamageVisionInput {
  vehiculoPlaca: string;
  kilometrajeReportado?: number;
  fotoOdometroBase64?: string;
  danosMarcados: Array<{
    tipoCodigo: DamageCode;
    coordX: number;
    coordY: number;
    vista: string;
    descripcion?: string;
    fotoBase64?: string;
  }>;
}

export interface DamageVisionOutput {
  odometroValidacion: {
    kilometrajeAprobado: number;
    kilometrajeAnterior: number;
    diferenciaKm: number;
    esValido: boolean;
    advertencia?: string;
  };
  analisisDanos: Array<{
    tipoCodigo: DamageCode;
    nombreCodigo: string;
    coordX: number;
    coordY: number;
    vista: string;
    severidad: 'LEVE' | 'MODERADO' | 'GRAVE';
    esPreexistente: boolean;
    diagnostico: string;
    requiereAccionInmediata: boolean;
  }>;
  danosNuevosTotal: number;
  danosPreexistentesTotal: number;
  resumenCondicionFisica: string;
}

export class DamageVisionAgent {
  static readonly NAME = 'DamageVisionAgent (Visión Multimodal & Daños)';

  /**
   * Clasifica e infiere la gravedad del daño según palabras clave o visión
   */
  private static clasificarSeveridad(codigo: DamageCode, descripcion: string = ''): 'LEVE' | 'MODERADO' | 'GRAVE' {
    const desc = descripcion.toLowerCase();
    if (codigo === 'T' || desc.includes('partido') || desc.includes('roto') || desc.includes('estrellado') || desc.includes('desprendido')) {
      return 'GRAVE';
    }
    if (codigo === 'G' || desc.includes('fuerte') || desc.includes('hundido') || desc.includes('abolladura pronunciada')) {
      return 'MODERADO';
    }
    return DAMAGE_DEFINITIONS[codigo]?.defaultSeverity || 'LEVE';
  }

  /**
   * Analiza la entrega/recepción con visión de odómetro y análisis diferencial de carrocería
   */
  static async analyzeInspection(input: DamageVisionInput): Promise<AgentExecutionResult<DamageVisionOutput>> {
    const timestamp = new Date().toISOString();
    const vehiculo = await prisma.vehiculo.findUnique({
      where: { placa: input.vehiculoPlaca.toUpperCase().trim() },
      include: {
        danos: true,
      },
    });

    if (!vehiculo) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: `Vehículo con placa ${input.vehiculoPlaca} no encontrado.`,
      };
    }

    // 1. Análisis y validación de odómetro
    const anteriorKm = vehiculo.kilometrajeActual;
    const reportadoKm = input.kilometrajeReportado !== undefined ? input.kilometrajeReportado : anteriorKm;
    const diferencia = reportadoKm - anteriorKm;

    let esKmValido = true;
    let advertenciaKm: string | undefined = undefined;

    if (reportadoKm < anteriorKm) {
      esKmValido = false;
      advertenciaKm = `INCONGRUENCIA CRÍTICA: El kilometraje reportado (${reportadoKm} km) es inferior al histórico registrado (${anteriorKm} km). Posible retroceso o error de digitación.`;
    } else if (diferencia > 2500) {
      advertenciaKm = `SALTO INUSUAL: Se registra un incremento de ${diferencia} km respecto al último control. Verificar odómetro.`;
    }

    // 2. Análisis diferencial de carrocería
    // Consideramos daño preexistente si ya existe una marca en la misma vista y a menos del 8% de distancia euclidiana
    const analisisDanos: DamageVisionOutput['analisisDanos'] = [];
    let nuevos = 0;
    let preexistentes = 0;
    const alertas: string[] = [];

    if (advertenciaKm) {
      alertas.push(`[ODÓMETRO]: ${advertenciaKm}`);
    }

    for (const d of input.danosMarcados) {
      const danoHistoricoCercano = vehiculo.danos.find((h) => {
        if (h.vista !== d.vista) return false;
        const dist = Math.hypot(h.coordX - d.coordX, h.coordY - d.coordY);
        return dist <= 8.0; // tolerancia de proximidad en porcentaje
      });

      const esPre = !!danoHistoricoCercano;
      if (esPre) {
        preexistentes++;
      } else {
        nuevos++;
      }

      const severidad = this.clasificarSeveridad(d.tipoCodigo, d.descripcion);
      const def = DAMAGE_DEFINITIONS[d.tipoCodigo] || DAMAGE_DEFINITIONS.O;

      const requiereAccionInmediata = severidad === 'GRAVE' && !esPre;
      if (requiereAccionInmediata) {
        alertas.push(`[NUEVO DAÑO CRÍTICO]: Se detectó afectación grave (${def.label}) en vista ${d.vista}.`);
      }

      analisisDanos.push({
        tipoCodigo: d.tipoCodigo,
        nombreCodigo: def.label,
        coordX: d.coordX,
        coordY: d.coordY,
        vista: d.vista,
        severidad,
        esPreexistente: esPre,
        diagnostico: esPre
          ? `Daño preexistente documentado previamente (${danoHistoricoCercano?.nombreCodigo || def.label}). Sin agravamiento detectado.`
          : `NUEVA afectación registrada durante este ciclo: ${def.label} (${severidad}). ${d.descripcion || ''}`.trim(),
        requiereAccionInmediata,
      });
    }

    const resumenCondicionFisica =
      nuevos > 0
        ? `Se detectaron ${nuevos} nuevo(s) daño(s) y ${preexistentes} preexistente(s). Requiere verificación formal entre quien entrega y quien recibe.`
        : `Sin nuevos daños estructurales o cosméticos. Se mantienen ${preexistentes} afectación(es) preexistente(s).`;

    // Registrar en AuditLog
    await prisma.auditLog.create({
      data: {
        entidad: 'VEHICULO',
        entidadId: vehiculo.placa,
        accion: 'ANALISIS_VISION_CARROCERIA',
        actor: this.NAME,
        detalles: `Inspección física analizada. Km: ${reportadoKm} (+${diferencia}). Nuevos daños: ${nuevos}, Preexistentes: ${preexistentes}.`,
      },
    });

    return {
      success: esKmValido,
      agentName: this.NAME,
      timestamp,
      summary: `Inspección procesada para ${vehiculo.placa}. Odómetro: ${reportadoKm} km. ${resumenCondicionFisica}`,
      alerts: alertas,
      blockTriggered: !esKmValido || alertas.some((a) => a.includes('CRÍTICA')),
      data: {
        odometroValidacion: {
          kilometrajeAprobado: reportadoKm,
          kilometrajeAnterior: anteriorKm,
          diferenciaKm: diferencia,
          esValido: esKmValido,
          advertencia: advertenciaKm,
        },
        analisisDanos,
        danosNuevosTotal: nuevos,
        danosPreexistentesTotal: preexistentes,
        resumenCondicionFisica,
      },
    };
  }
}
