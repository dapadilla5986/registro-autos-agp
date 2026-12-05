import path from 'path';
import fs from 'fs';
import ExcelJS from 'exceljs';
import { prisma } from '../../prisma';
import { AgentExecutionResult } from '../types';

export class IsoComplianceAgent {
  static readonly NAME = 'IsoComplianceAgent (Auditor ISO & Motor Documental)';

  /**
   * Genera el libro Excel oficial de Asignación y Recorridos (Formato V1.00)
   */
  static async exportarControlAsignacion(filtroFecha?: Date): Promise<AgentExecutionResult<{ buffer: Buffer; fileName: string }>> {
    const timestamp = new Date().toISOString();
    const templatePath = path.resolve(process.cwd(), 'FORMATO CONTROL ASIGNACION DE VEHICULOS V1.00.xlsx');

    if (!fs.existsSync(templatePath)) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: `No se encontró la plantilla oficial en ${templatePath}`,
      };
    }

    const recorridos = await prisma.asignacionRecorrido.findMany({
      include: {
        vehiculo: true,
        conductor: true,
      },
      orderBy: { fecha: 'desc' },
      take: 100,
    });

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);

    const sheet = workbook.getWorksheet('FORMATO ENTREGA VEHICULOS') || workbook.worksheets[2];
    if (!sheet) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: 'No se localizó la hoja operativa en el archivo Excel.',
      };
    }

    // Iniciar llenado a partir de la fila 3
    let currentRow = 3;
    for (const r of recorridos) {
      const fechaStr = new Date(r.fecha).toLocaleDateString('es-CO');
      const row = sheet.getRow(currentRow);

      row.getCell(1).value = fechaStr; // FECHA
      row.getCell(2).value = r.vehiculoPlaca; // PLACA
      row.getCell(3).value = r.puntoInicial; // PUNTO INICIAL
      row.getCell(4).value = r.puntoEntrega; // PUNTO ENTREGA
      row.getCell(5).value = r.puntoFinal; // PUNTO FINAL
      row.getCell(6).value = r.horaInicio; // HORA INICIO
      row.getCell(7).value = r.horaFin || 'En ruta'; // HORA FIN
      row.getCell(8).value = r.conductor.nombres; // CONDUCTOR
      row.getCell(9).value = r.observacionesNovedades || 'Sin novedad'; // OBSERVACIONES Y/O NOVEDADES

      // Estilo de bordes y alineación
      for (let c = 1; c <= 9; c++) {
        const cell = row.getCell(c);
        cell.alignment = { vertical: 'middle', horizontal: c === 1 || c === 2 || c === 6 || c === 7 ? 'center' : 'left' };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' },
        };
      }
      row.commit();
      currentRow++;
    }

    const outputBuffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const fileName = `CONTROL_ASIGNACION_${new Date().toISOString().slice(0, 10)}.xlsx`;

    await prisma.auditLog.create({
      data: {
        entidad: 'SISTEMA',
        entidadId: 'ISO-EXPORT-V1',
        accion: 'EXPORTAR_EXCEL_ASIGNACION',
        actor: this.NAME,
        detalles: `Exportación generada con ${recorridos.length} registros operativos bajo formato V1.00.`,
      },
    });

    return {
      success: true,
      agentName: this.NAME,
      timestamp,
      summary: `Archivo ${fileName} generado con ${recorridos.length} registros de trazabilidad ISO 9001.`,
      data: {
        buffer: outputBuffer,
        fileName,
      },
    };
  }

  /**
   * Genera el libro Excel oficial de Entrega y Recepción (Formato V4.00) con la hoja del tipo de vehículo
   */
  static async exportarEntregaRecepcion(entregaId: string): Promise<AgentExecutionResult<{ buffer: Buffer; fileName: string }>> {
    const timestamp = new Date().toISOString();
    const templatePath = path.resolve(process.cwd(), 'FORMATO ENTREGA DE VEHICULOS V4.00.xlsx');

    if (!fs.existsSync(templatePath)) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: `No se encontró la plantilla oficial en ${templatePath}`,
      };
    }

    const entrega = await prisma.entregaRecepcion.findUnique({
      where: { id: entregaId },
      include: {
        vehiculo: true,
        quienEntrega: true,
        quienRecibe: true,
        documentos: true,
        chips: true,
        elementos: true,
        danos: true,
      },
    });

    if (!entrega) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: `Inspección de entrega ${entregaId} no encontrada.`,
      };
    }

    const sheetNameMap: Record<string, string> = {
      AUTOMOVIL: 'FTO ENTREGA AUTOMOVIL',
      KANGOO: 'FTO ENTREGA KANGOO',
      PLATON: 'FTO ENTREGA CAMIONETA PLATON',
      FURGON: 'FTO ENTREGA CAMION FURGON',
      CARPA: 'FTO ENTREGA CAMION CARPA',
    };

    const targetSheetName = sheetNameMap[entrega.vehiculo.tipoPlantilla] || 'FTO ENTREGA AUTOMOVIL';

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);

    const ws = workbook.getWorksheet(targetSheetName);
    if (!ws) {
      return {
        success: false,
        agentName: this.NAME,
        timestamp,
        summary: `No se localizó la hoja ${targetSheetName} en la plantilla oficial V4.00.`,
      };
    }

    const v = entrega.vehiculo;
    // R2: PLACA, KILOMETRAJE, MOTOR, CLASE, CILINDRAJE, CHASIS, MARCA, MODELO, COLOR
    ws.getCell('A2').value = `PLACA: ${v.placa}`;
    ws.getCell('B2').value = `KILOMETRAJE: ${entrega.kilometraje}`;
    ws.getCell('C2').value = `MOTOR: ${v.motor}`;
    ws.getCell('D2').value = `CLASE: ${v.clase}`;
    ws.getCell('E2').value = `CILINDRAJE: ${v.cilindraje}`;
    ws.getCell('G2').value = `CHASIS: ${v.chasisVin}`;
    ws.getCell('H2').value = `MARCA: ${v.marca}`;
    ws.getCell('J2').value = `MODELO: ${v.modelo}`;
    ws.getCell('K2').value = `COLOR: ${v.color}`;

    // R4: PROPIETARIO, ID, FECHA COMPRA
    ws.getCell('A4').value = `NOMBRE O RAZÓN SOCIAL PROPIETARIO: ${v.propietario}`;
    ws.getCell('G4').value = `ID PROPIETARIO: ${v.idPropietario}`;
    ws.getCell('J4').value = `FECHA DE COMPRA: ${v.fechaCompra || 'N/A'}`;

    // R7: ENTREGA / RECIBE / FECHA
    ws.getCell('A7').value = `Nombre de quien entrega el vehículo: ${entrega.quienEntrega.nombres}`;
    ws.getCell('E7').value = `Nombre de quien recibe el vehículo: ${entrega.quienRecibe.nombres}`;
    ws.getCell('J7').value = `Fecha entrega/recepción: ${new Date(entrega.fechaEntrega).toLocaleDateString('es-CO')}`;

    // Documentos checks (R12 - R14)
    if (entrega.documentos) {
      const d = entrega.documentos;
      ws.getCell('B12').value = d.tarjetaPropiedadEntrega;
      ws.getCell('C12').value = d.tarjetaPropiedadRecibe;
      ws.getCell('E12').value = d.manualVehiculoEntrega;
      ws.getCell('F12').value = d.manualVehiculoRecibe;
      ws.getCell('H12').value = d.soatEntrega;
      ws.getCell('I12').value = d.soatRecibe;

      ws.getCell('B13').value = d.polizaTodoRiesgoEntrega;
      ws.getCell('C13').value = d.polizaTodoRiesgoRecibe;
      ws.getCell('E13').value = d.tecnomecanicaEntrega;
      ws.getCell('F13').value = d.tecnomecanicaRecibe;
      ws.getCell('H13').value = d.revisionGasesEntrega;
      ws.getCell('I13').value = d.revisionGasesRecibe;

      ws.getCell('B14').value = d.picoPlacaSolidarioEntrega;
      ws.getCell('C14').value = d.picoPlacaSolidarioRecibe;
      ws.getCell('E14').value = d.stickerSegurosEntrega;
      ws.getCell('F14').value = d.stickerSegurosRecibe;
      ws.getCell('J12').value = d.observaciones || '';
    }

    // Chips checks (R19)
    if (entrega.chips) {
      const ch = entrega.chips;
      ws.getCell('B19').value = ch.chipPeajeEntrega;
      ws.getCell('C19').value = ch.chipPeajeRecibe;
      ws.getCell('E19').value = ch.chipGasolinaEntrega;
      ws.getCell('F19').value = ch.chipGasolinaRecibe;
      ws.getCell('H19').value = ch.chipSatelitalEntrega;
      ws.getCell('I19').value = ch.chipSatelitalRecibe;
      ws.getCell('J19').value = ch.observaciones || '';
    }

    // Elementos mínimos (R24 - R25)
    if (entrega.elementos) {
      const el = entrega.elementos;
      ws.getCell('B24').value = el.cableReinicioEntrega;
      ws.getCell('C24').value = el.cableReinicioRecibe;
      ws.getCell('E24').value = el.extintorEntrega;
      ws.getCell('F24').value = el.extintorRecibe;
      ws.getCell('H24').value = el.gatoHidraulicoEntrega;
      ws.getCell('I24').value = el.gatoHidraulicoRecibe;

      ws.getCell('B25').value = el.linternaEntrega;
      ws.getCell('C25').value = el.linternaRecibe;
      ws.getCell('E25').value = el.llantaRepuestoEntrega;
      ws.getCell('F25').value = el.llantaRepuestoRecibe;
      ws.getCell('H25').value = el.botiquinEntrega;
      ws.getCell('I25').value = el.botiquinRecibe;
      ws.getCell('J24').value = el.observaciones || '';
    }

    const outputBuffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const fileName = `ENTREGA_${v.placa}_${new Date(entrega.fechaEntrega).toISOString().slice(0, 10)}.xlsx`;

    return {
      success: true,
      agentName: this.NAME,
      timestamp,
      summary: `Inspección física de entrega V4.00 exportada para ${v.placa} (${targetSheetName}).`,
      data: {
        buffer: outputBuffer,
        fileName,
      },
    };
  }
}

