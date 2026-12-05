import { prisma } from '../../prisma';
import { AgentExecutionResult } from '../types';

export interface VehicleProfileInput {
  qrToken?: string;
  placa?: string;
  conductorId?: string;
}

export interface VehicleProfileOutput {
  vehiculo: {
    placa: string;
    tipoPlantilla: string;
    marca: string;
    modelo: string;
    clase: string;
    chasisVin: string;
    motor: string;
    cilindraje: string;
    color: string;
    combustible: string;
    tipoEnergia: string;
    kilometrajeActual: number;
    propietario: string;
    idPropietario: string;
    fechaCompra: string | null;
    qrToken: string;
    habilitadoHseq: boolean;
    bloqueoMotivo: string | null;
  };
  conductorValidado?: {
    id: string;
    nombres: string;
    identificacion: string | null;
    licenciaNumero: string | null;
    licenciaVigencia: string | null;
    autorizadoHseq: boolean;
    esAptoParaVehiculo: boolean;
    observacionLicencia?: string;
  };
  plantillaVisual: {
    tipo: string;
    vistas: string[];
    guiaConvenciones: string;
  };
  alertasActivas: string[];
}

export class VehicleProfileAgent {
  static readonly NAME = 'VehicleProfileAgent (Perfilador & QR)';

  /**
   * Resuelve la identidad de un vehículo por QR o placa y valida la aptitud del conductor
   */
  static async resolveProfile(input: VehicleProfileInput): Promise<AgentExecutionResult<VehicleProfileOutput>> {
    const timestamp = new Date().toISOString();

    if (!input.qrToken && !input.placa) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: 'No se suministró ni token QR ni número de placa para identificar el vehículo.',
      };
    }

    const vehiculo = await prisma.vehiculo.findFirst({
      where: input.qrToken ? { qrToken: input.qrToken } : { placa: input.placa?.toUpperCase().trim() },
      include: {
        alertasHseq: {
          where: { resuelto: false },
        },
      },
    });

    if (!vehiculo) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: `No se encontró ningún vehículo en el parque automotor de AGP con el criterio: ${input.qrToken || input.placa}`,
      };
    }

    // Mapeo de vistas según la tipología oficial V4.00
    const plantillasMap: Record<string, string[]> = {
      AUTOMOVIL: ['/assets/vehicles/automovil_view1.png', '/assets/vehicles/automovil_view2.png'],
      KANGOO: ['/assets/vehicles/kangoo_view1.png', '/assets/vehicles/kangoo_view2.png'],
      PLATON: ['/assets/vehicles/platon_view1.png', '/assets/vehicles/platon_view2.png'],
      FURGON: ['/assets/vehicles/furgon_view1.png', '/assets/vehicles/furgon_view2.png'],
      CARPA: ['/assets/vehicles/carpa_view1.png', '/assets/vehicles/carpa_view2.png'],
    };

    const vistas = plantillasMap[vehiculo.tipoPlantilla] || plantillasMap.AUTOMOVIL;

    // Validación del conductor si se proveyó
    let conductorValidado: VehicleProfileOutput['conductorValidado'] = undefined;
    const alertas: string[] = [];

    if (vehiculo.alertasHseq.length > 0) {
      vehiculo.alertasHseq.forEach((a) => alertas.push(`[ALERTA HSEQ VIGENTE]: ${a.titulo} - ${a.descripcion}`));
    }

    if (!vehiculo.habilitadoHseq) {
      alertas.push(`[VEHÍCULO BLOQUEADO POR SEGURIDAD]: ${vehiculo.bloqueoMotivo || 'Restricción HSEQ activa'}`);
    }

    if (input.conductorId) {
      const conductor = await prisma.conductor.findUnique({
        where: { id: input.conductorId },
      });

      if (conductor) {
        let esApto = conductor.activo && conductor.autorizadoHseq;
        let observacionLicencia = 'Licencia válida y conductor autorizado.';

        // Regla de categorías de licencia en Colombia si está registrada
        const esCamion = vehiculo.tipoPlantilla === 'FURGON' || vehiculo.tipoPlantilla === 'CARPA';
        if (conductor.licenciaNumero) {
          if (esCamion && !conductor.licenciaNumero.toUpperCase().startsWith('C2') && !conductor.licenciaNumero.toUpperCase().startsWith('C3')) {
            esApto = false;
            observacionLicencia = 'Para camiones de carga (Furgón/Carpa) se requiere licencia categoría C2 o C3.';
            alertas.push(`[CATEGORÍA INSUFICIENTE]: ${conductor.nombres} posee categoría no homologada para camiones.`);
          }
        }

        conductorValidado = {
          id: conductor.id,
          nombres: conductor.nombres,
          identificacion: conductor.identificacion,
          licenciaNumero: conductor.licenciaNumero,
          licenciaVigencia: conductor.licenciaVigencia,
          autorizadoHseq: conductor.autorizadoHseq,
          esAptoParaVehiculo: esApto,
          observacionLicencia,
        };
      }
    }

    // Registro de auditoría
    await prisma.auditLog.create({
      data: {
        entidad: 'VEHICULO',
        entidadId: vehiculo.placa,
        accion: 'RESOLUCION_PERFIL_QR',
        actor: this.NAME,
        detalles: `Perfil cargado satisfactoriamente para ${vehiculo.placa} (${vehiculo.tipoPlantilla}). Habilitado HSEQ: ${vehiculo.habilitadoHseq}`,
      },
    });

    return {
      success: true,
      agentName: this.NAME,
      timestamp,
      summary: `Vehículo ${vehiculo.placa} (${vehiculo.marca} ${vehiculo.modelo}) perfilado con éxito. Plantilla: ${vehiculo.tipoPlantilla}.`,
      alerts: alertas,
      blockTriggered: !vehiculo.habilitadoHseq,
      data: {
        vehiculo: {
          placa: vehiculo.placa,
          tipoPlantilla: vehiculo.tipoPlantilla,
          marca: vehiculo.marca,
          modelo: vehiculo.modelo,
          clase: vehiculo.clase,
          chasisVin: vehiculo.chasisVin,
          motor: vehiculo.motor,
          cilindraje: vehiculo.cilindraje,
          color: vehiculo.color,
          combustible: vehiculo.combustible,
          tipoEnergia: vehiculo.tipoEnergia,
          kilometrajeActual: vehiculo.kilometrajeActual,
          propietario: vehiculo.propietario,
          idPropietario: vehiculo.idPropietario,
          fechaCompra: vehiculo.fechaCompra,
          qrToken: vehiculo.qrToken,
          habilitadoHseq: vehiculo.habilitadoHseq,
          bloqueoMotivo: vehiculo.bloqueoMotivo,
        },
        conductorValidado,
        plantillaVisual: {
          tipo: vehiculo.tipoPlantilla,
          vistas,
          guiaConvenciones: '/assets/vehicles/convencion_danos.png',
        },
        alertasActivas: alertas,
      },
    };
  }
}
