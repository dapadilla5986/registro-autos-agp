/**
 * Catálogo del FORMATO CONTROL Y REVISIÓN DE VEHÍCULOS V3.00.
 * Cada ítem conoce su fila en la hoja "FORMATO REV VEHICULOS" para que el exportador
 * escriba sobre el libro oficial sin mover nada. Se usa en cliente y servidor.
 */

export type SeccionRevision = 'DOCUMENTOS' | 'CHIPS' | 'PERIODICAS' | 'ELEMENTOS' | 'BOTIQUIN' | 'ACCESORIOS';
export type EstadoItem = 'OK' | 'NOK' | 'NA';

export interface ItemRevision {
  key: string;
  label: string;
  fila: number; // fila del ítem en la hoja oficial
  filaObs?: number; // PERIODICAS: fila "Observaciones" debajo del ítem
  critico?: boolean; // un NOK bloquea el vehículo (HSEQ)
}

export interface SeccionInfo {
  id: SeccionRevision;
  titulo: string;
  descripcion: string;
  campos: Array<'fechaExpedicion' | 'fechaVencimiento' | 'entidad' | 'numero' | 'ubicacion' | 'garantia' | 'kmInicial' | 'kmCambio' | 'observaciones'>;
  items: ItemRevision[];
}

export const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
/** Columnas E..P del formato = meses 1..12 */
export const COLUMNA_MES = (mes: number) => 4 + mes; // E = 5

export const SECCIONES: SeccionInfo[] = [
  {
    id: 'DOCUMENTOS',
    titulo: 'Documentos obligatorios',
    descripcion: 'Fecha de expedición, vencimiento y entidad. Cada mes se anota el día de la revisión.',
    campos: ['fechaExpedicion', 'fechaVencimiento', 'entidad'],
    items: [
      { key: 'tarjetaPropiedad', label: 'Tarjeta de propiedad', fila: 8, critico: true },
      { key: 'manualVehiculo', label: 'Manual del vehículo', fila: 9 },
      { key: 'soat', label: 'SOAT (seguro obligatorio de accidentes de tránsito)', fila: 10, critico: true },
      { key: 'polizaTodoRiesgo', label: 'Póliza todo riesgo', fila: 11 },
      { key: 'tecnomecanica', label: 'Revisión técnico–mecánica', fila: 12, critico: true },
      { key: 'revisionGases', label: 'Revisión de gases', fila: 13, critico: true },
      { key: 'picoPlacaSolidario', label: 'Pico y Placa Solidario', fila: 14 },
      { key: 'stickerSeguros', label: 'Sticker con información de seguros', fila: 15 },
    ],
  },
  {
    id: 'CHIPS',
    titulo: 'Revisión de chips',
    descripcion: 'Número, ubicación en el vehículo, garantía y comentarios de cada chip.',
    campos: ['numero', 'ubicacion', 'garantia', 'observaciones'],
    items: [
      { key: 'chipPeaje', label: 'Chip de peaje', fila: 20 },
      { key: 'chipGasolina', label: 'Chip de gasolina', fila: 23 },
      { key: 'chipSatelital', label: 'Chip de control satelital', fila: 26 },
    ],
  },
  {
    id: 'PERIODICAS',
    titulo: 'Revisiones periódicas',
    descripcion: 'Kilometraje inicial (último cambio), kilometraje para cambio y entidad.',
    campos: ['kmInicial', 'kmCambio', 'entidad', 'observaciones'],
    items: [
      { key: 'aceite', label: 'Aceite', fila: 30, filaObs: 31 },
      { key: 'bateria', label: 'Batería', fila: 32, filaObs: 33 },
      { key: 'filtros', label: 'Filtros', fila: 34, filaObs: 35 },
      { key: 'neumaticos', label: 'Neumáticos', fila: 36, filaObs: 37, critico: true },
      { key: 'suspension', label: 'Suspensión - Amortiguadores', fila: 38, filaObs: 39, critico: true },
      { key: 'frenos', label: 'Frenos', fila: 40, filaObs: 41, critico: true },
      { key: 'correaDistribucion', label: 'Correa de distribución', fila: 42, filaObs: 43 },
      { key: 'escape', label: 'Sistemas de escape y catalizadores', fila: 44, filaObs: 45 },
      { key: 'alineacion', label: 'Alineación y balanceo', fila: 46, filaObs: 47 },
      { key: 'gases', label: 'Revisión de gases', fila: 48, filaObs: 49 },
      { key: 'aireAcondicionado', label: 'Aire acondicionado (ventiladores y tapas)', fila: 50, filaObs: 51 },
      { key: 'frenoMano', label: 'Freno de mano', fila: 52, filaObs: 53, critico: true },
      { key: 'cajaCambios', label: 'Caja de cambios', fila: 54, filaObs: 55 },
      { key: 'timon', label: 'Timón', fila: 56, filaObs: 57, critico: true },
    ],
  },
  {
    id: 'ELEMENTOS',
    titulo: 'Elementos mínimos',
    descripcion: 'Elementos de carretera y herramienta que debe portar el vehículo.',
    campos: ['garantia', 'observaciones'],
    items: [
      { key: 'aguaParabrisas', label: 'Agua parabrisas', fila: 63 },
      { key: 'alicates', label: 'Alicates', fila: 64 },
      { key: 'cableReinicio', label: 'Cable de reinicio', fila: 65 },
      { key: 'chaleco', label: 'Chaleco reflectivo', fila: 66, critico: true },
      { key: 'cintaAislante', label: 'Cinta aislante', fila: 67 },
      { key: 'conos', label: 'Conos reflectivos (4)', fila: 68, critico: true },
      { key: 'destornilladorEstrella', label: 'Destornillador estrella', fila: 69 },
      { key: 'destornilladorPala', label: 'Destornillador pala', fila: 70 },
      { key: 'extintor', label: 'Extintor (1)', fila: 71, critico: true },
      { key: 'gato', label: 'Gato hidráulico (1)', fila: 72, critico: true },
      { key: 'guantes', label: 'Guantes', fila: 73 },
      { key: 'hombroSolo', label: 'Hombre solo', fila: 74 },
      { key: 'llavesBristol', label: 'Juego llaves bristol', fila: 75 },
      { key: 'linterna', label: 'Linterna', fila: 76 },
      { key: 'llantaRepuesto', label: 'Llanta de repuesto (1)', fila: 77, critico: true },
      { key: 'llaveAlemana', label: 'Llave alemana o expansión', fila: 78 },
      { key: 'llaveInglesa', label: 'Llave inglesa', fila: 79 },
      { key: 'llavesCopia', label: 'Llaves y copia', fila: 80 },
      { key: 'refrigerante', label: 'Refrigerante', fila: 81 },
      { key: 'tacos', label: 'Tacos (2)', fila: 82, critico: true },
    ],
  },
  {
    id: 'BOTIQUIN',
    titulo: 'Revisión botiquín',
    descripcion: 'Contenido del botiquín y vencimiento de cada elemento.',
    campos: ['garantia', 'observaciones'],
    items: [
      { key: 'aguaOxigenada', label: 'Agua oxigenada', fila: 86 },
      { key: 'alcohol', label: 'Alcohol', fila: 87 },
      { key: 'algodon', label: 'Algodón', fila: 88 },
      { key: 'esparadrapo', label: 'Esparadrapo', fila: 89 },
      { key: 'gasas', label: 'Gasas', fila: 90 },
      { key: 'jabonLiquido', label: 'Jabón líquido', fila: 91 },
      { key: 'medicamentos', label: 'Medicamentos analgésicos o antipiréticos', fila: 92 },
      { key: 'tijeras', label: 'Tijeras', fila: 93 },
      { key: 'vendas', label: 'Vendas', fila: 94 },
    ],
  },
  {
    id: 'ACCESORIOS',
    titulo: 'Revisión accesorios',
    descripcion: 'Accesorios, carrocería, luces y elementos de seguridad activa.',
    campos: ['garantia', 'observaciones'],
    items: [
      { key: 'alarma', label: 'Alarma', fila: 98 },
      { key: 'antena', label: 'Antena', fila: 99 },
      { key: 'cabezales', label: 'Cabezales', fila: 100 },
      { key: 'cableCelular', label: 'Cable para carga de celular', fila: 101 },
      { key: 'carpa', label: 'Carpa (cuando aplique)', fila: 102 },
      { key: 'cinturones', label: 'Cinturones de seguridad', fila: 103, critico: true },
      { key: 'cojineria', label: 'Cojinería', fila: 104 },
      { key: 'direccionales', label: 'Direccionales', fila: 105, critico: true },
      { key: 'encendedor', label: 'Encendedor', fila: 106 },
      { key: 'espejos', label: 'Espejos', fila: 107, critico: true },
      { key: 'latoneria', label: 'Latonería', fila: 108 },
      { key: 'logoMarca', label: 'Logo marca vehículo', fila: 109 },
      { key: 'logosEmpresariales', label: 'Logos empresariales', fila: 110 },
      { key: 'lucesDelanteras', label: 'Luces delanteras (altas, bajas y medias)', fila: 111, critico: true },
      { key: 'lucesTraseras', label: 'Luces traseras (stop y reversa)', fila: 112, critico: true },
      { key: 'parabrisas', label: 'Parabrisas', fila: 113, critico: true },
      { key: 'parlantes', label: 'Parlantes (No.)', fila: 114 },
      { key: 'pintura', label: 'Pintura', fila: 115 },
      { key: 'pito', label: 'Pito', fila: 116, critico: true },
      { key: 'plumillas', label: 'Plumillas', fila: 117, critico: true },
      { key: 'placas', label: 'Placas', fila: 118, critico: true },
      { key: 'radio', label: 'Radio original (sí/no) o pantalla', fila: 119 },
      { key: 'rines', label: 'Rines', fila: 120 },
      { key: 'segurosPuertas', label: 'Seguros de puertas', fila: 121 },
      { key: 'soporteCelular', label: 'Soporte para teléfono móvil', fila: 122 },
      { key: 'tablero', label: 'Tablero de mando', fila: 123 },
      { key: 'tapaGasolina', label: 'Tapa de la gasolina', fila: 124 },
      { key: 'tapetes', label: 'Tapetes', fila: 125 },
      { key: 'vidriosPuertas', label: 'Vidrios puertas', fila: 126 },
      { key: 'visera', label: 'Visera para sol', fila: 127 },
    ],
  },
];

export const TOTAL_ITEMS = SECCIONES.reduce((n, s) => n + s.items.length, 0);

export function buscarItem(seccion: string, itemKey: string): ItemRevision | undefined {
  return SECCIONES.find((s) => s.id === seccion)?.items.find((i) => i.key === itemKey);
}

export const ETIQUETA_CAMPO: Record<string, string> = {
  fechaExpedicion: 'Expedición',
  fechaVencimiento: 'Vencimiento',
  entidad: 'Entidad / lugar',
  numero: 'No.',
  ubicacion: 'Ubicación',
  garantia: 'Garantía',
  kmInicial: 'Km inicial',
  kmCambio: 'Km para cambio',
  observaciones: 'Observaciones',
};

/** Días hasta una fecha AAAA-MM-DD (negativo = vencida). null si no es fecha. */
export function diasHasta(fecha?: string | null, hoy: Date = new Date()): number | null {
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const f = new Date(`${fecha}T00:00:00`);
  const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((f.getTime() - h.getTime()) / 86400000);
}
