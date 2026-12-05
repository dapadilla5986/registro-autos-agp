/**
 * Datos de ejemplo del FORMATO CONTROL Y REVISIÓN DE VEHÍCULOS V3.00.
 * Idempotente: borra y rehace la ficha y las revisiones mensuales de los 5 vehículos de prueba.
 * Uso: npm run prisma:seed-revision (también lo llama prisma/seed.ts).
 */
import { PrismaClient } from '@prisma/client';
import { SECCIONES, TOTAL_ITEMS } from '../src/lib/revision/catalogo';

type Ficha = {
  docs: Record<string, [string, string, string]>; // expedición, vencimiento, entidad
  chips: Record<string, [string, string, string, string?]>; // número, ubicación, garantía, comentario
  periodicas: Record<string, [number, number, string]>; // km inicial, km cambio, entidad
};

const ENTIDAD_CDA = 'CDA Autotécnica del Valle';
const TALLER = 'Taller Autorizado AGP Yumbo';

function fichaBase(km: number, overrides: Partial<Ficha['docs']> = {}): Ficha {
  return {
    docs: {
      tarjetaPropiedad: ['2023-03-20', 'N/A', 'Secretaría de Movilidad de Cali'],
      manualVehiculo: ['2023-03-20', 'N/A', 'Concesionario'],
      soat: ['2026-03-01', '2027-02-28', 'Seguros Bolívar'],
      polizaTodoRiesgo: ['2026-04-01', '2027-03-31', 'Sura'],
      tecnomecanica: ['2026-05-15', '2027-05-14', ENTIDAD_CDA],
      revisionGases: ['2026-05-15', '2027-05-14', ENTIDAD_CDA],
      picoPlacaSolidario: ['N/A', 'N/A', 'N/A'],
      stickerSeguros: ['2026-03-01', '2027-02-28', 'Seguros Bolívar'],
      ...overrides,
    },
    chips: {
      chipPeaje: ['FP-0045821', 'Parabrisas, esquina superior derecha', 'Indefinido'],
      chipGasolina: ['TG-77310', 'Boca del tanque', '2027-12-31'],
      chipSatelital: ['GPS-AGP-3391', 'Bajo tablero, lado conductor', '2027-06-30', 'Monitoreo 24/7 Satrack'],
    },
    periodicas: {
      aceite: [km - 3800, km + 1200, TALLER],
      bateria: [km - 18000, km + 22000, TALLER],
      filtros: [km - 3800, km + 1200, TALLER],
      neumaticos: [km - 15000, km + 25000, 'Llantas del Pacífico'],
      suspension: [km - 20000, km + 20000, TALLER],
      frenos: [km - 9000, km + 11000, TALLER],
      correaDistribucion: [km - 30000, km + 30000, TALLER],
      alineacion: [km - 6000, km + 4000, 'Llantas del Pacífico'],
    },
  };
}

const FICHAS: Record<string, (km: number) => Ficha> = {
  'WLM-452': (km) => fichaBase(km),
  'FRZ-891': (km) => fichaBase(km, { polizaTodoRiesgo: ['2025-12-01', '2026-11-30', 'Sura'] }), // por vencer
  'THL-304': (km) => fichaBase(km, { polizaTodoRiesgo: ['2025-10-15', '2026-10-14', 'Allianz'] }), // vencida (no crítico)
  'SZO-715': (km) => {
    const f = fichaBase(km, { soat: ['2025-11-29', '2026-11-28', 'Seguros del Estado'] }); // SOAT por vencer
    f.periodicas.aceite = [km - 5400, km - 400, TALLER]; // cambio de aceite excedido
    f.periodicas.filtros = [km - 5400, km - 400, TALLER];
    return f;
  },
  'UYN-928': (km) => fichaBase(km, { tecnomecanica: ['2025-12-05', '2026-12-04', ENTIDAD_CDA] }),
};

const GARANTIAS: Record<string, string> = {
  extintor: '2027-03-31',
  gato: '2027-08-31',
  linterna: '2026-12-31',
  llantaRepuesto: '2028-01-31',
  aguaOxigenada: '2027-05-31',
  alcohol: '2027-09-30',
  gasas: '2028-02-29',
  esparadrapo: '2027-11-30',
  medicamentos: '2026-12-15',
  vendas: '2028-02-29',
  jabonLiquido: '2027-04-30',
  alarma: '2027-02-28',
  radio: '2026-03-15',
};

// Revisiones de jun–oct 2026 para todos y noviembre solo para 2 (los otros 3 quedan pendientes).
const NOVEDADES: Record<string, Record<number, Array<[string, string, string]>>> = {
  'WLM-452': { 8: [['ACCESORIOS', 'plumillas', 'Plumilla derecha cristalizada. Se reemplazó el 14/08.']] },
  'FRZ-891': { 7: [['BOTIQUIN', 'vendas', 'Faltaba un rollo de venda elástica. Repuesto.']] },
  'THL-304': {
    9: [['PERIODICAS', 'neumaticos', 'Desgaste irregular llanta delantera izquierda. Se rotaron.']],
    10: [['ELEMENTOS', 'cintaAislante', 'Sin cinta aislante en la caja de herramientas.']],
  },
  'SZO-715': { 10: [['ACCESORIOS', 'tapetes', 'Tapete del copiloto roto.']] },
};

const REVISORES = [
  ['Jonathan Gonzalez', 'Jefe de planta'],
  ['Laura Méndez', 'Analista de logística'],
];

export async function sembrarRevision(prisma: PrismaClient) {
  const vehiculos = await prisma.vehiculo.findMany();
  await prisma.revisionMensual.deleteMany({ where: { vehiculoPlaca: { in: vehiculos.map((v) => v.placa) } } });
  await prisma.fichaRevisionItem.deleteMany({ where: { vehiculoPlaca: { in: vehiculos.map((v) => v.placa) } } });

  for (const v of vehiculos) {
    const f = (FICHAS[v.placa] || fichaBase)(v.kilometrajeActual);

    const filas = [
      ...Object.entries(f.docs).map(([k, [exp, ven, ent]]) => ({
        seccion: 'DOCUMENTOS', itemKey: k, fechaExpedicion: exp, fechaVencimiento: ven, entidad: ent,
      })),
      ...Object.entries(f.chips).map(([k, [num, ub, gar, com]]) => ({
        seccion: 'CHIPS', itemKey: k, numero: num, ubicacion: ub, garantia: gar, observaciones: com ?? null,
      })),
      ...Object.entries(f.periodicas).map(([k, [ini, cambio, ent]]) => ({
        seccion: 'PERIODICAS', itemKey: k, kmInicial: ini, kmCambio: cambio, entidad: ent,
      })),
      ...SECCIONES.filter((s) => ['ELEMENTOS', 'BOTIQUIN', 'ACCESORIOS'].includes(s.id)).flatMap((s) =>
        s.items
          .filter((it) => GARANTIAS[it.key] || (it.key === 'carpa' && v.tipoPlantilla !== 'CARPA'))
          .map((it) => ({
            seccion: s.id,
            itemKey: it.key,
            garantia: GARANTIAS[it.key] ?? 'N/A',
            observaciones: it.key === 'carpa' ? 'No aplica para esta tipología' : it.key === 'extintor' ? 'Recarga anual ABC 10 lb' : null,
          }))
      ),
    ];
    await prisma.fichaRevisionItem.createMany({ data: filas.map((r) => ({ vehiculoPlaca: v.placa, ...r })) });

    const meses = [6, 7, 8, 9, 10, ...(['WLM-452', 'FRZ-891'].includes(v.placa) ? [11] : [])];
    for (const mes of meses) {
      const dia = mes === 11 ? (v.placa === 'WLM-452' ? 3 : 5) : 4 + (mes % 3);
      const km = v.kilometrajeActual - (11 - mes) * 1150 - (mes === 11 ? 0 : 200);
      const novedades = NOVEDADES[v.placa]?.[mes] || [];
      const [revisor, cargo] = REVISORES[mes % 2];

      await prisma.revisionMensual.create({
        data: {
          vehiculoPlaca: v.placa,
          anio: 2026,
          mes,
          fechaRevision: new Date(`2026-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}T12:00:00`),
          revisor,
          cargoRevisor: cargo,
          kilometraje: km,
          resultado: novedades.length ? 'CON_NOVEDADES' : 'CONFORME',
          totalItems: TOTAL_ITEMS,
          totalNok: novedades.length,
          observaciones: novedades.length ? novedades.map((n) => n[2]).join(' ') : 'Sin novedad',
          items: {
            create: SECCIONES.flatMap((s) =>
              s.items.map((it) => {
                const nov = novedades.find((n) => n[0] === s.id && n[1] === it.key);
                const na = (it.key === 'carpa' && v.tipoPlantilla !== 'CARPA') || (s.id === 'DOCUMENTOS' && it.key === 'picoPlacaSolidario');
                return { seccion: s.id, itemKey: it.key, estado: nov ? 'NOK' : na ? 'NA' : 'OK', nota: nov?.[2] ?? null };
              })
            ),
          },
        },
      });
    }
  }
  console.log(`✅ Ficha V3.00 y revisiones mensuales sembradas para ${vehiculos.length} vehículos`);
}

if (require.main === module) {
  const prisma = new PrismaClient();
  sembrarRevision(prisma)
    .catch((e) => {
      console.error('Error al sembrar revisiones:', e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
