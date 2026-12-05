import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { ArrowLeft, Printer, ShieldCheck, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { PrintButton } from '@/components/PrintButton';
import { DAMAGE_DEFINITIONS, DamageCode } from '@/lib/agents/types';

export const dynamic = 'force-dynamic';


/** Valor de una casilla con su color: OK verde, NOK rojo, NA gris; sin dato = "—". */
function Valor({ v }: { v?: string | null }) {
  const t = v || '—';
  const color = t === 'OK' ? 'text-emerald-700' : t === 'NOK' ? 'text-red-700' : 'text-slate-500';
  return <span className={color}>{t}</span>;
}

function FilaCheck({ label, e, r }: { label: string; e?: string | null; r?: string | null }) {
  const nok = e === 'NOK' || r === 'NOK';
  return (
    <div className={`flex justify-between gap-2 ${nok ? 'bg-red-50 -mx-1 px-1 rounded' : ''}`}>
      <span>{label}:</span>
      <span className="font-mono font-bold whitespace-nowrap">
        <Valor v={e} /> / <Valor v={r} />
      </span>
    </div>
  );
}

const COLOR_ESTADO: Record<string, string> = {
  APROBADO: 'text-emerald-700',
  OBSERVADO: 'text-amber-700',
  BLOQUEADO_HSEQ: 'text-red-700',
};

export default async function ActaEntregaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const entrega = await prisma.entregaRecepcion.findUnique({
    where: { id },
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
    notFound();
  }

  const v = entrega.vehiculo;
  const docs = entrega.documentos;
  const chips = entrega.chips;
  const elems = entrega.elementos;

  let botiquinItems: Array<{ nombre: string; garantia: string; conforme: boolean }> = [];
  if (elems?.botiquinDetalle) {
    try {
      botiquinItems = JSON.parse(elems.botiquinDetalle);
    } catch {}
  }

  let cajaItems: Array<{ nombre: string; estado: string; conforme: boolean }> = [];
  if (elems?.cajaHerramientasDetalle) {
    try {
      cajaItems = JSON.parse(elems.cajaHerramientasDetalle);
    } catch {}
  }

  const viewsMap: Record<string, { v1: string; v2: string }> = {
    AUTOMOVIL: { v1: '/assets/vehicles/automovil_view1.webp', v2: '/assets/vehicles/automovil_view2.webp' },
    KANGOO: { v1: '/assets/vehicles/kangoo_view1.webp', v2: '/assets/vehicles/kangoo_view2.webp' },
    PLATON: { v1: '/assets/vehicles/platon_view1.webp', v2: '/assets/vehicles/platon_view2.webp' },
    FURGON: { v1: '/assets/vehicles/furgon_view1.webp', v2: '/assets/vehicles/furgon_view2.webp' },
    CARPA: { v1: '/assets/vehicles/carpa_view1.webp', v2: '/assets/vehicles/carpa_view2.webp' },
  };

  const currentView = viewsMap[v.tipoPlantilla] || viewsMap.AUTOMOVIL;

  return (
    <div className="min-h-screen bg-slate-100 p-3 sm:p-8 text-slate-900 print:bg-white print:p-0">
      {/* Barra de Controles superior (oculta al imprimir) */}
      <div className="max-w-4xl mx-auto mb-4 sm:mb-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 print:hidden">
        <Link
          href="/tablero"
          className="flex items-center justify-center space-x-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al Sistema</span>
        </Link>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
          <a
            href={`/api/exportar/entrega?id=${entrega.id}`}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm text-center"
          >
            <span>Descargar XLSX V4.00</span>
          </a>
          <PrintButton />
        </div>
      </div>

      {/* ACTA OFICIAL ISO 9001:2015 */}
      <div className="max-w-4xl mx-auto bg-white border border-slate-300 shadow-md rounded-2xl p-4 sm:p-10 space-y-6 print:border-none print:shadow-none print:p-0">
        {/* Encabezado Oficial */}
        <div className="border border-slate-800 rounded-lg overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 text-center items-center">
            {/* Logo */}
            <div className="col-span-1 sm:col-span-3 p-3 flex flex-col items-center justify-center">
              <img
                src="/assets/branding/logo.png"
                alt="AGP Representaciones"
                className="h-10 w-auto object-contain"
              />
              <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase">Grupo AGP</span>
            </div>

            {/* Título */}
            <div className="col-span-1 sm:col-span-6 p-3 flex flex-col justify-center">
              <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">
                SISTEMA DE GESTIÓN DE LA CALIDAD ISO 9001:2015
              </span>
              <h1 className="text-sm font-black uppercase tracking-tight text-slate-900 mt-0.5">
                ACTA FORMAL DE ENTREGA Y RECEPCIÓN DE VEHÍCULOS
              </h1>
              <span className="text-[10px] text-slate-600 font-semibold">
                LOGÍSTICA Y DESPACHOS · HSEQ · GESTIÓN HUMANA
              </span>
            </div>

            {/* Metadatos ISO */}
            <div className="col-span-1 sm:col-span-3 p-2.5 text-left text-[10px] space-y-1 font-mono bg-slate-50 sm:bg-transparent">
              <div><strong>CÓDIGO:</strong> FTO-LOG-04</div>
              <div><strong>VERSIÓN:</strong> 4.00</div>
              <div><strong>FECHA:</strong> {new Date(entrega.fechaEntrega).toLocaleDateString('es-CO')}</div>
              <div><strong>FOLIO:</strong> {entrega.id.slice(-6).toUpperCase()}</div>
            </div>
          </div>
        </div>

        {/* 1. DATOS BÁSICOS DEL VEHÍCULO */}
        <div className="border border-slate-300 rounded-lg overflow-hidden text-xs acta-bloque">
          <div className="bg-slate-100 px-3 py-1.5 font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 flex items-center justify-between">
            <span>1. Datos Básicos del Vehículo</span>
            <span className="font-mono text-blue-700">{v.tipoPlantilla}</span>
          </div>

          <div className="p-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono text-[11px]">
            <div><strong className="text-slate-600 block text-[9px] font-sans">PLACA:</strong> {v.placa}</div>
            <div><strong className="text-slate-600 block text-[9px] font-sans">KILOMETRAJE:</strong> {entrega.kilometraje} km</div>
            <div><strong className="text-slate-600 block text-[9px] font-sans">MARCA / MODELO:</strong> {v.marca} {v.modelo}</div>
            <div><strong className="text-slate-600 block text-[9px] font-sans">CLASE:</strong> {v.clase}</div>
            <div><strong className="text-slate-600 block text-[9px] font-sans">MOTOR:</strong> {v.motor}</div>
            <div><strong className="text-slate-600 block text-[9px] font-sans">CHASIS / VIN:</strong> {v.chasisVin}</div>
            <div><strong className="text-slate-600 block text-[9px] font-sans">COLOR:</strong> {v.color}</div>
            <div><strong className="text-slate-600 block text-[9px] font-sans">COMBUSTIBLE:</strong> {v.combustible} ({v.tipoEnergia})</div>
          </div>

          <div className="bg-slate-50 px-3 py-1.5 border-t border-slate-200 text-[10px] text-slate-600 flex justify-between">
            <span><strong>PROPIETARIO:</strong> {v.propietario} (NIT: {v.idPropietario})</span>
            <span><strong>TOKEN QR:</strong> {v.qrToken}</span>
          </div>
        </div>

        {/* 2. RESPONSABLES DE LA OPERACIÓN */}
        <div className="border border-slate-300 rounded-lg overflow-hidden text-xs acta-bloque">
          <div className="bg-slate-100 px-3 py-1.5 font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300">
            2. Entrega y Recepción del Vehículo
          </div>
          <div className="p-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <span className="text-[10px] font-semibold text-slate-500 uppercase block">Quién Entrega:</span>
              <span className="font-bold text-slate-900">{entrega.quienEntrega.nombres}</span>
              {entrega.quienEntrega.identificacion || entrega.quienEntrega.licenciaNumero ? (
                <div className="text-[10px] text-slate-600 font-mono">
                  {entrega.quienEntrega.identificacion && `CC: ${entrega.quienEntrega.identificacion}`}
                  {entrega.quienEntrega.identificacion && entrega.quienEntrega.licenciaNumero && ' · '}
                  {entrega.quienEntrega.licenciaNumero && `Lic: ${entrega.quienEntrega.licenciaNumero}`}
                </div>
              ) : (
                <div className="text-[10px] text-slate-500 font-mono">Colaborador Autorizado</div>
              )}
            </div>
            <div>
              <span className="text-[10px] font-semibold text-slate-500 uppercase block">Quién Recibe:</span>
              <span className="font-bold text-slate-900">{entrega.quienRecibe.nombres}</span>
              {entrega.quienRecibe.identificacion || entrega.quienRecibe.licenciaNumero ? (
                <div className="text-[10px] text-slate-600 font-mono">
                  {entrega.quienRecibe.identificacion && `CC: ${entrega.quienRecibe.identificacion}`}
                  {entrega.quienRecibe.identificacion && entrega.quienRecibe.licenciaNumero && ' · '}
                  {entrega.quienRecibe.licenciaNumero && `Lic: ${entrega.quienRecibe.licenciaNumero}`}
                </div>
              ) : (
                <div className="text-[10px] text-slate-500 font-mono">Colaborador Autorizado</div>
              )}
            </div>
            <div>
              <span className="text-[10px] font-semibold text-slate-500 uppercase block">Fecha y Hora de Certificación:</span>
              <span className="font-bold text-slate-900">{new Date(entrega.fechaEntrega).toLocaleString('es-CO')}</span>
              <div className={`text-[10px] font-semibold ${COLOR_ESTADO[entrega.estadoAprobacion] || 'text-slate-700'}`}>
                Estado: {entrega.estadoAprobacion.replace('_', ' ')}
              </div>
              <div className="text-[10px] text-slate-600 font-semibold">
                Tipo de registro: {(entrega as any).tipoEvento === 'RECEPCION' ? 'Recepción' : 'Entrega'}
              </div>
            </div>
          </div>
        </div>

        {/* 3. CHECKLISTS (Documentos, Chips, Elementos) · columnas Entrega / Recibe */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs acta-bloque">
          {/* Documentos */}
          <div className="border border-slate-300 rounded-lg overflow-hidden">
            <div className="bg-slate-100 px-2.5 py-1 font-bold text-[11px] uppercase tracking-wide border-b border-slate-300">
              Check Documentos <span className="font-normal normal-case text-slate-500">(entrega / recibe)</span>
            </div>
            <div className="p-2 space-y-1 text-[10px]">
              <FilaCheck label="Tarjeta Propiedad" e={docs?.tarjetaPropiedadEntrega} r={docs?.tarjetaPropiedadRecibe} />
              <FilaCheck label="SOAT" e={docs?.soatEntrega} r={docs?.soatRecibe} />
              <FilaCheck label="Póliza Todo Riesgo" e={docs?.polizaTodoRiesgoEntrega} r={docs?.polizaTodoRiesgoRecibe} />
              <FilaCheck label="Técnico-Mecánica" e={docs?.tecnomecanicaEntrega} r={docs?.tecnomecanicaRecibe} />
              <FilaCheck label="Revisión Gases" e={docs?.revisionGasesEntrega} r={docs?.revisionGasesRecibe} />
              <FilaCheck label="Manual Vehículo" e={docs?.manualVehiculoEntrega} r={docs?.manualVehiculoRecibe} />
              <FilaCheck label="Pico y Placa Solidario" e={docs?.picoPlacaSolidarioEntrega} r={docs?.picoPlacaSolidarioRecibe} />
              <FilaCheck label="Sticker Seguros" e={docs?.stickerSegurosEntrega} r={docs?.stickerSegurosRecibe} />
              {docs?.observaciones && <p className="pt-1 text-slate-600">Obs.: {docs.observaciones}</p>}
            </div>
          </div>

          {/* Chips */}
          <div className="border border-slate-300 rounded-lg overflow-hidden">
            <div className="bg-slate-100 px-2.5 py-1 font-bold text-[11px] uppercase tracking-wide border-b border-slate-300">
              Revisión de Chips <span className="font-normal normal-case text-slate-500">(entrega / recibe)</span>
            </div>
            <div className="p-2 space-y-1 text-[10px]">
              <FilaCheck label="Chip de Peaje" e={chips?.chipPeajeEntrega} r={chips?.chipPeajeRecibe} />
              <FilaCheck label="Chip de Gasolina" e={chips?.chipGasolinaEntrega} r={chips?.chipGasolinaRecibe} />
              <FilaCheck label="Chip Satelital / GPS" e={chips?.chipSatelitalEntrega} r={chips?.chipSatelitalRecibe} />
              {chips?.observaciones && <p className="pt-1 text-slate-600">Obs.: {chips.observaciones}</p>}
            </div>
          </div>

          {/* Elementos Mínimos */}
          <div className="border border-slate-300 rounded-lg overflow-hidden">
            <div className="bg-slate-100 px-2.5 py-1 font-bold text-[11px] uppercase tracking-wide border-b border-slate-300">
              Elementos Mínimos (Kit) <span className="font-normal normal-case text-slate-500">(entrega / recibe)</span>
            </div>
            <div className="p-2 space-y-1 text-[10px]">
              <FilaCheck label="Cable Reinicio" e={elems?.cableReinicioEntrega} r={elems?.cableReinicioRecibe} />
              <FilaCheck label="Extintor (Carga)" e={elems?.extintorEntrega} r={elems?.extintorRecibe} />
              <FilaCheck label="Gato Hidráulico" e={elems?.gatoHidraulicoEntrega} r={elems?.gatoHidraulicoRecibe} />
              <FilaCheck label="Linterna" e={elems?.linternaEntrega} r={elems?.linternaRecibe} />
              <FilaCheck label="Llanta Repuesto" e={elems?.llantaRepuestoEntrega} r={elems?.llantaRepuestoRecibe} />
              <FilaCheck label="Botiquín Reglam." e={elems?.botiquinEntrega} r={elems?.botiquinRecibe} />
              <FilaCheck label="Caja Herramientas" e={elems?.cajaHerramientasEntrega} r={elems?.cajaHerramientasRecibe} />
              {elems?.observaciones && <p className="pt-1 text-slate-600">Obs.: {elems.observaciones}</p>}
            </div>
          </div>
        </div>

        {/* Detalle de Insumos y Garantías de Botiquín si fue diligenciado */}
        {botiquinItems.length > 0 && (
          <div className="border border-slate-300 rounded-lg overflow-hidden text-xs acta-bloque">
            <div className="bg-slate-100 px-3 py-1.5 font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 flex items-center justify-between">
              <span>Detalle de Insumos y Garantías de Botiquín Reglamentario</span>
              <span className="text-[10px] text-slate-600 font-mono font-semibold">{botiquinItems.filter((i) => i.conforme).length} de {botiquinItems.length} conformes</span>
            </div>
            <div className="p-3 bg-white overflow-x-auto">
              <table className="w-full text-[10px] border border-slate-200">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase">
                    <th className="py-1 px-2 text-left border-r border-slate-200">ELEMENTOS</th>
                    <th className="py-1 px-2 text-center border-r border-slate-200">Garantía / Vencimiento</th>
                    <th className="py-1 px-2 text-center">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {botiquinItems.map((item, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                      <td className="py-1 px-2 font-sans font-medium text-slate-800 border-r border-slate-200">
                        {item.nombre}
                      </td>
                      <td className="py-1 px-2 text-center text-slate-700 border-r border-slate-200">
                        {item.garantia || '—'}
                      </td>
                      <td className={`py-1 px-2 text-center font-bold ${item.conforme ? 'text-emerald-700' : 'text-red-700'}`}>
                        {item.conforme ? 'OK' : 'NOK'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Detalle de Caja de Herramientas y Equipo de Carretera si fue diligenciado */}
        {cajaItems.length > 0 && (
          <div className="border border-slate-300 rounded-lg overflow-hidden text-xs acta-bloque">
            <div className="bg-slate-100 px-3 py-1.5 font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 flex items-center justify-between">
              <span>Detalle de Caja de Herramientas y Equipo de Carretera</span>
              <span className="text-[10px] text-slate-600 font-mono font-semibold">{cajaItems.filter((i) => i.conforme).length} de {cajaItems.length} conformes</span>
            </div>
            <div className="p-3 bg-white overflow-x-auto">
              <table className="w-full text-[10px] border border-slate-200">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase">
                    <th className="py-1 px-2 text-left border-r border-slate-200">HERRAMIENTAS / ELEMENTOS</th>
                    <th className="py-1 px-2 text-center border-r border-slate-200">Estado / Cantidad</th>
                    <th className="py-1 px-2 text-center">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {cajaItems.map((item, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                      <td className="py-1 px-2 font-sans font-medium text-slate-800 border-r border-slate-200">
                        {item.nombre}
                      </td>
                      <td className="py-1 px-2 text-center text-slate-700 border-r border-slate-200">
                        {item.estado || '—'}
                      </td>
                      <td className={`py-1 px-2 text-center font-bold ${item.conforme ? 'text-emerald-700' : 'text-red-700'}`}>
                        {item.conforme ? 'OK' : 'NOK'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. ESTADO EXTERIOR Y CARROCERÍA 2D */}
        <div className="border border-slate-300 rounded-lg overflow-hidden text-xs acta-bloque">
          <div className="bg-slate-100 px-3 py-1.5 font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 flex items-center justify-between">
            <span>4. Estado Exterior de Carrocería ({entrega.danos.length} marcas registradas)</span>
            <span className="text-[10px] text-slate-600 font-normal">Nomenclatura Oficial: R, G, A, T, M, PS, O</span>
          </div>

          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-center bg-slate-50">
            {/* Vista 1 */}
            <div className="relative border border-slate-200 rounded-lg bg-white p-2 flex flex-col items-center">
              <span className="text-[10px] font-bold text-slate-500 mb-1">Vista 1: Frontal, Techo y Trasera</span>
              <div className="relative w-full max-w-sm">
                <img src={currentView.v1} alt="Vista 1" className="w-full h-auto object-contain" />
                {entrega.danos.filter(d => d.vista === 'VISTA_1').map(d => (
                  <div
                    key={d.id}
                    style={{ left: `${d.coordX}%`, top: `${d.coordY}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-red-600 text-white font-mono text-[9px] font-black flex items-center justify-center border border-white shadow"
                  >
                    {d.tipoCodigo}
                  </div>
                ))}
              </div>
            </div>

            {/* Vista 2 */}
            <div className="relative border border-slate-200 rounded-lg bg-white p-2 flex flex-col items-center">
              <span className="text-[10px] font-bold text-slate-500 mb-1">Vista 2: Laterales y Compartimientos</span>
              <div className="relative w-full max-w-sm">
                <img src={currentView.v2} alt="Vista 2" className="w-full h-auto object-contain" />
                {entrega.danos.filter(d => d.vista === 'VISTA_2').map(d => (
                  <div
                    key={d.id}
                    style={{ left: `${d.coordX}%`, top: `${d.coordY}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-red-600 text-white font-mono text-[9px] font-black flex items-center justify-center border border-white shadow"
                  >
                    {d.tipoCodigo}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Tabla de afectaciones */}
          {entrega.danos.length > 0 && (
            <div className="p-3 border-t border-slate-200">
              <table className="w-full text-[10px] text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase">
                    <th className="py-1">Cód.</th>
                    <th className="py-1">Condición</th>
                    <th className="py-1">Vista</th>
                    <th className="py-1">Severidad</th>
                    <th className="py-1">Tipo</th>
                    <th className="py-1">Observación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {entrega.danos.map(d => (
                    <tr key={d.id}>
                      <td className="py-1 font-bold text-red-600">{d.tipoCodigo}</td>
                      <td className="py-1">{d.nombreCodigo}</td>
                      <td className="py-1">{d.vista}</td>
                      <td className="py-1">{d.severidad}</td>
                      <td className="py-1">{d.esPreexistente ? 'Preexistente' : 'Nuevo'}</td>
                      <td className="py-1 text-slate-600 font-sans">{d.notas || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 5. OBSERVACIONES Y FIRMAS DIGITALES */}
        <div className="border border-slate-300 rounded-lg overflow-hidden text-xs acta-bloque">
          <div className="bg-slate-100 px-3 py-1.5 font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300">
            5. Declaración de Conformidad y Firmas Digitales
          </div>

          <div className="p-3 text-[11px] text-slate-600 leading-relaxed border-b border-slate-200">
            {entrega.observacionesGenerales ? (
              <p><strong>Observaciones registradas:</strong> {entrega.observacionesGenerales}</p>
            ) : (
              <p className="italic">Sin observaciones adicionales reportadas al momento de la entrega/recepción.</p>
            )}
            <p className="text-[10px] text-slate-400 mt-1">
              Las partes firmantes certifican bajo la gravedad de juramento que la información suministrada corresponde fielmente al estado físico y mecánico del vehículo al momento de la suscripción del presente documento bajo las políticas de calidad ISO 9001:2015 de Grupo AGP.
            </p>
          </div>

          <div className="p-4 grid grid-cols-2 gap-6 items-end bg-slate-50">
            {/* Firma Entrega */}
            <div className="text-center space-y-1">
              {entrega.firmaEntrega ? (
                <img
                  src={entrega.firmaEntrega}
                  alt="Firma Entrega"
                  className="h-16 w-auto mx-auto object-contain block mb-1"
                />
              ) : (
                <div className="h-16 flex items-center justify-center font-mono text-[10px] text-red-700 italic">
                  Sin firma registrada
                </div>
              )}
              <div className="border-t-2 border-slate-800 pt-1.5 font-bold text-slate-900">{entrega.quienEntrega.nombres}</div>
              <div className="text-[10px] text-slate-500 font-mono">
                {entrega.quienEntrega.identificacion
                  ? `CC ${entrega.quienEntrega.identificacion} · Entrega`
                  : 'Colaborador Autorizado · Entrega'}
              </div>
            </div>

            {/* Firma Recibe */}
            <div className="text-center space-y-1">
              {entrega.firmaRecibe ? (
                <img
                  src={entrega.firmaRecibe}
                  alt="Firma Recibe"
                  className="h-16 w-auto mx-auto object-contain block mb-1"
                />
              ) : (
                <div className="h-16 flex items-center justify-center font-mono text-[10px] text-red-700 italic">
                  Sin firma registrada
                </div>
              )}
              <div className="border-t-2 border-slate-800 pt-1.5 font-bold text-slate-900">{entrega.quienRecibe.nombres}</div>
              <div className="text-[10px] text-slate-500 font-mono">
                {entrega.quienRecibe.identificacion
                  ? `CC ${entrega.quienRecibe.identificacion} · Recibe`
                  : 'Colaborador Autorizado · Recibe'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
