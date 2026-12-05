'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Cpu,
  Gauge,
  Wrench,
  HeartPulse,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Save,
  RefreshCw,
  ClipboardList,
  Table2,
  Bot,
  Lock,
} from 'lucide-react';
import { SignaturePad } from './SignaturePad';
import {
  SECCIONES,
  MESES,
  TOTAL_ITEMS,
  ETIQUETA_CAMPO,
  diasHasta,
  EstadoItem,
  SeccionRevision,
} from '@/lib/revision/catalogo';

type Hallazgo = {
  tipo: string;
  severidad: 'INFO' | 'MEDIA' | 'ALTA' | 'CRITICA';
  seccion: SeccionRevision;
  itemKey: string;
  item: string;
  detalle: string;
  bloquea: boolean;
};

type FichaItem = {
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
};

type Revision = {
  id: string;
  mes: number;
  anio: number;
  fechaRevision: string;
  revisor: string;
  cargoRevisor?: string | null;
  kilometraje: number;
  resultado: 'CONFORME' | 'CON_NOVEDADES' | 'NO_CONFORME';
  totalNok: number;
  observaciones?: string | null;
  firmaRevisor?: string | null;
  items: Array<{ seccion: SeccionRevision; itemKey: string; estado: EstadoItem; nota?: string | null }>;
};

type ResumenVehiculo = {
  placa: string;
  marca: string;
  modelo: string;
  tipoPlantilla: string;
  habilitadoHseq: boolean;
  kilometrajeActual: number;
  revisionMes: { mes: number; resultado: string; fechaRevision: string; revisor: string; totalNok: number } | null;
  mesesRevisados: Array<{ mes: number; resultado: string }>;
  hallazgos: Hallazgo[];
};

type Resumen = {
  anio: number;
  mes: number;
  totalVehiculos: number;
  revisados: number;
  pendientes: number;
  cobertura: number;
  documentosPorVencer: number;
  documentosVencidos: number;
  mantenimientosVencidos: number;
  vehiculos: ResumenVehiculo[];
};

const ICONO_SECCION: Record<SeccionRevision, React.ElementType> = {
  DOCUMENTOS: FileText,
  CHIPS: Cpu,
  PERIODICAS: Gauge,
  ELEMENTOS: Wrench,
  BOTIQUIN: HeartPulse,
  ACCESORIOS: Sparkles,
};

const COLOR_RESULTADO: Record<string, string> = {
  CONFORME: 'bg-emerald-500',
  CON_NOVEDADES: 'bg-amber-400',
  NO_CONFORME: 'bg-red-600',
};

const ETIQUETA_RESULTADO: Record<string, string> = {
  CONFORME: 'Conforme',
  CON_NOVEDADES: 'Con novedades',
  NO_CONFORME: 'No conforme',
};

const fmt = (f?: string | null) => {
  if (!f) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : f;
};
const km = (n?: number | null) => (n === null || n === undefined ? '—' : `${n.toLocaleString('es-CO')} km`);
const pad = (n: number) => String(n).padStart(2, '0');
const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const ultimoDia = (anio: number, mes: number) => new Date(anio, mes, 0).getDate();

interface Props {
  vehiculos: Array<{ placa: string; kilometrajeActual: number; marca: string; modelo: string }>;
  placaInicial?: string;
  onDataChanged?: () => void;
}

export const RevisionMensualModule: React.FC<Props> = ({ vehiculos, placaInicial, onDataChanged }) => {
  const ahora = new Date();
  const [anio, setAnio] = useState(ahora.getFullYear());
  const [mes, setMes] = useState(ahora.getMonth() + 1);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [placa, setPlaca] = useState(placaInicial || '');
  const [vista, setVista] = useState<'revision' | 'ficha' | 'sabana'>('revision');
  const [expediente, setExpediente] = useState<{ ficha: FichaItem[]; revisiones: Revision[]; hallazgos: Hallazgo[]; vehiculo: any } | null>(null);
  const [cargando, setCargando] = useState(false);

  // Formulario de revisión mensual
  const [fecha, setFecha] = useState(hoyISO());
  const [revisor, setRevisor] = useState('');
  const [cargo, setCargo] = useState('Jefe de planta');
  const [kilometraje, setKilometraje] = useState<number | ''>('');
  const [estados, setEstados] = useState<Record<string, EstadoItem>>({});
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [observaciones, setObservaciones] = useState('');
  const [firma, setFirma] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<any>(null);
  const [error, setError] = useState('');
  const [abiertas, setAbiertas] = useState<Record<string, boolean>>({ DOCUMENTOS: true });

  // Ficha editable
  const [fichaEdit, setFichaEdit] = useState<Record<string, FichaItem>>({});
  const [guardandoFicha, setGuardandoFicha] = useState(false);
  const [mensajeFicha, setMensajeFicha] = useState('');

  const cargarResumen = useCallback(async () => {
    const r = await fetch(`/api/revision/flota?anio=${anio}&mes=${mes}`).then((x) => x.json());
    if (r.success) {
      setResumen(r);
      setPlaca((p) => p || r.vehiculos.find((v: ResumenVehiculo) => !v.revisionMes)?.placa || r.vehiculos[0]?.placa || '');
    }
  }, [anio, mes]);

  const cargarExpediente = useCallback(async () => {
    if (!placa) return;
    setCargando(true);
    try {
      const r = await fetch(`/api/revision?placa=${encodeURIComponent(placa)}&anio=${anio}`).then((x) => x.json());
      if (r.success) {
        setExpediente(r);
        const mapa: Record<string, FichaItem> = {};
        for (const f of r.ficha) mapa[`${f.seccion}:${f.itemKey}`] = f;
        setFichaEdit(mapa);
      }
    } finally {
      setCargando(false);
    }
  }, [placa, anio]);

  useEffect(() => {
    cargarResumen();
  }, [cargarResumen]);

  useEffect(() => {
    cargarExpediente();
  }, [cargarExpediente]);

  useEffect(() => {
    if (placaInicial) setPlaca(placaInicial);
  }, [placaInicial]);

  const revisionDelMes = useMemo(() => expediente?.revisiones.find((r) => r.mes === mes) || null, [expediente, mes]);

  // Cargar el formulario con la revisión existente o con valores por defecto
  useEffect(() => {
    if (!expediente) return;
    setResultado(null);
    setError('');
    const esMesActual = anio === ahora.getFullYear() && mes === ahora.getMonth() + 1;
    if (revisionDelMes) {
      const e: Record<string, EstadoItem> = {};
      const n: Record<string, string> = {};
      for (const it of revisionDelMes.items) {
        e[`${it.seccion}:${it.itemKey}`] = it.estado;
        if (it.nota) n[`${it.seccion}:${it.itemKey}`] = it.nota;
      }
      setEstados(e);
      setNotas(n);
      setFecha(revisionDelMes.fechaRevision.slice(0, 10));
      setRevisor(revisionDelMes.revisor);
      setCargo(revisionDelMes.cargoRevisor || '');
      setKilometraje(revisionDelMes.kilometraje);
      setObservaciones(revisionDelMes.observaciones === 'Sin novedad' ? '' : revisionDelMes.observaciones || '');
      setFirma(revisionDelMes.firmaRevisor || '');
    } else {
      // Arranca solo con lo que el mes anterior quedó en N/A (p. ej. carpa en un sedán); lo demás queda sin marcar
      // para que quien revisa lo conteste (o use "Todo OK" por sección de forma explícita).
      const previa = [...expediente.revisiones].filter((r) => r.mes < mes).pop();
      const e: Record<string, EstadoItem> = {};
      previa?.items.filter((i) => i.estado === 'NA').forEach((i) => (e[`${i.seccion}:${i.itemKey}`] = 'NA'));
      setEstados(e);
      setNotas({});
      setFecha(esMesActual ? hoyISO() : `${anio}-${pad(mes)}-01`);
      setKilometraje(expediente.vehiculo?.kilometrajeActual ?? '');
      setObservaciones('');
      setFirma('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expediente, revisionDelMes, mes, anio]);

  const hallazgoPorItem = useMemo(() => {
    const m = new Map<string, Hallazgo>();
    expediente?.hallazgos.forEach((h) => m.set(`${h.seccion}:${h.itemKey}`, h));
    return m;
  }, [expediente]);

  const cambiarMes = (delta: number) => {
    let m = mes + delta;
    let a = anio;
    if (m < 1) {
      m = 12;
      a--;
    } else if (m > 12) {
      m = 1;
      a++;
    }
    setMes(m);
    setAnio(a);
  };

  const marcarSeccion = (seccion: SeccionRevision, estado: EstadoItem) => {
    const s = SECCIONES.find((x) => x.id === seccion)!;
    setEstados((prev) => {
      const next = { ...prev };
      for (const it of s.items) {
        // "Todo OK" no pisa los N/A, que suelen ser fijos para la tipología
        if (estado === 'OK' && prev[`${seccion}:${it.key}`] === 'NA') continue;
        next[`${seccion}:${it.key}`] = estado;
      }
      return next;
    });
  };

  const conteo = useMemo(() => {
    const vals = Object.entries(estados);
    const nok = vals.filter(([, v]) => v === 'NOK');
    const criticos = nok.filter(([k]) => {
      const [s, i] = k.split(':');
      return SECCIONES.find((x) => x.id === s)?.items.find((x) => x.key === i)?.critico;
    });
    const total = SECCIONES.reduce((n, sec) => n + sec.items.length, 0);
    const contestados = SECCIONES.reduce((n, sec) => n + sec.items.filter((it) => estados[`${sec.id}:${it.key}`]).length, 0);
    return { nok: nok.length, criticos: criticos.length, na: vals.filter(([, v]) => v === 'NA').length, pendientes: total - contestados };
  }, [estados]);

  const enviarRevision = async () => {
    setError('');
    if (!revisor.trim()) return setError('Escriba el nombre de quien realiza la revisión.');
    if (!kilometraje) return setError('Registre el kilometraje del odómetro.');
    if (conteo.pendientes > 0) {
      const secs = SECCIONES.filter((sec) => sec.items.some((it) => !estados[`${sec.id}:${it.key}`])).map((sec) => sec.titulo);
      setAbiertas((p) => ({ ...p, ...Object.fromEntries(SECCIONES.filter((sec) => secs.includes(sec.titulo)).map((sec) => [sec.id, true])) }));
      return setError(`Faltan ${conteo.pendientes} ítem(s) por marcar en: ${secs.join(', ')}. Marque cada uno o use "Todo OK" en la sección.`);
    }
    if (!firma) return setError('Falta la firma de quien realiza la revisión.');
    const sinNota = Object.entries(estados).filter(([k, v]) => v === 'NOK' && !notas[k]?.trim());
    if (sinNota.length > 0) return setError(`Describa la anomalía en los ${sinNota.length} ítem(s) marcados NOK (instructivo: dejar constancia de lo encontrado).`);

    setEnviando(true);
    try {
      const r = await fetch('/api/revision/mensual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placa,
          fechaRevision: fecha,
          revisor,
          cargoRevisor: cargo,
          kilometraje: Number(kilometraje),
          observaciones,
          firmaRevisor: firma,
          items: Object.entries(estados).map(([k, estado]) => {
            const [seccion, itemKey] = k.split(':');
            return { seccion, itemKey, estado, nota: notas[k] };
          }),
        }),
      }).then((x) => x.json().catch(() => ({ success: false, summary: `El servidor respondió ${x.status}` })));
      if (!r.success) {
        setError(r.summary || 'No se pudo registrar la revisión.');
        return;
      }
      setResultado(r);
      await Promise.all([cargarResumen(), cargarExpediente()]);
      onDataChanged?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  const guardarFicha = async () => {
    setGuardandoFicha(true);
    setMensajeFicha('');
    try {
      const r = await fetch('/api/revision/ficha', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placa, items: Object.values(fichaEdit), actor: revisor || 'Logística' }),
      }).then((x) => x.json());
      setMensajeFicha(r.success ? `Ficha guardada. ${r.data.hallazgos.filter((h: Hallazgo) => h.severidad !== 'INFO').length} alerta(s) de vencimiento.` : r.summary);
      if (r.success) await Promise.all([cargarExpediente(), cargarResumen()]);
    } finally {
      setGuardandoFicha(false);
    }
  };

  const setCampoFicha = (seccion: SeccionRevision, itemKey: string, campo: keyof FichaItem, valor: string) => {
    const k = `${seccion}:${itemKey}`;
    setFichaEdit((prev) => ({
      ...prev,
      [k]: {
        ...(prev[k] || { seccion, itemKey }),
        [campo]: campo === 'kmInicial' || campo === 'kmCambio' ? (valor === '' ? null : Number(valor)) : valor,
      },
    }));
  };

  const vehiculoSel = resumen?.vehiculos.find((v) => v.placa === placa);
  const hallazgosVisibles = (expediente?.hallazgos || []).filter((h) => h.severidad !== 'INFO' || h.tipo === 'MANTENIMIENTO_PROXIMO');

  return (
    <div className="space-y-6">
      {/* Encabezado del módulo y cobertura del mes */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start space-x-3">
            <div className="p-2 rounded-lg bg-blue-50 text-blue-700">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">Control y Revisión de Vehículos</h2>
                <span className="px-2 py-0.5 rounded bg-indigo-600 text-white font-mono text-[10px] font-bold">V3.00</span>
              </div>
              <p className="text-xs text-slate-500">
                Revisión mensual por logística o jefe de planta: documentos, chips, mantenimientos, elementos, botiquín y accesorios.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start md:self-auto">
            <button onClick={() => cambiarMes(-1)} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" aria-label="Mes anterior">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold text-slate-800 w-24 text-center">
              {MESES[mes - 1]} {anio}
            </span>
            <button onClick={() => cambiarMes(1)} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50" aria-label="Mes siguiente">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {resumen && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 col-span-2 md:col-span-1">
              <span className="text-[11px] font-semibold text-slate-500 uppercase">Cobertura del mes</span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-2xl font-black text-slate-900">{resumen.revisados}</span>
                <span className="text-xs text-slate-500">/ {resumen.totalVehiculos} revisados</span>
              </div>
              <div className="h-1.5 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${resumen.cobertura}%` }} />
              </div>
            </div>
            <div className="p-3 rounded-lg bg-red-50 border border-red-100">
              <span className="text-[11px] font-semibold text-red-700 uppercase">Documentos vencidos</span>
              <div className="text-2xl font-black text-red-700 mt-0.5">{resumen.documentosVencidos}</div>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-100">
              <span className="text-[11px] font-semibold text-amber-700 uppercase">Vencen en 30 días</span>
              <div className="text-2xl font-black text-amber-700 mt-0.5">{resumen.documentosPorVencer}</div>
            </div>
            <div className="p-3 rounded-lg bg-orange-50 border border-orange-100">
              <span className="text-[11px] font-semibold text-orange-700 uppercase">Mantenimientos vencidos</span>
              <div className="text-2xl font-black text-orange-700 mt-0.5">{resumen.mantenimientosVencidos}</div>
            </div>
          </div>
        )}

        {/* Flota: estado de cada vehículo en el mes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {resumen?.vehiculos.map((v) => {
            const sel = v.placa === placa;
            const alertas = v.hallazgos.filter((h) => h.severidad !== 'INFO').length;
            return (
              <button
                key={v.placa}
                onClick={() => {
                  setPlaca(v.placa);
                  setVista('revision');
                }}
                className={`text-left p-3 rounded-xl border transition ${
                  sel ? 'border-blue-600 ring-2 ring-blue-600/20 bg-blue-50/40' : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-sm text-slate-900">{v.placa}</span>
                  {!v.habilitadoHseq && <Lock className="w-3.5 h-3.5 text-red-600" aria-label="Bloqueado HSEQ" />}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {v.marca} {v.modelo}
                </div>
                <div className="mt-2 flex gap-0.5" title="Revisiones del año">
                  {MESES.map((m, i) => {
                    const r = v.mesesRevisados.find((x) => x.mes === i + 1);
                    return (
                      <span
                        key={m}
                        title={`${m}: ${r ? ETIQUETA_RESULTADO[r.resultado] : 'sin revisión'}`}
                        className={`h-1.5 flex-1 rounded-sm ${r ? COLOR_RESULTADO[r.resultado] : 'bg-slate-200'} ${i + 1 === mes ? 'outline outline-1 outline-offset-1 outline-slate-400' : ''}`}
                      />
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] min-h-[22px]">
                  {v.revisionMes ? (
                    <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Revisado el {new Date(v.revisionMes.fechaRevision).getDate()}
                    </span>
                  ) : (
                    <span className="text-slate-500 font-semibold">Pendiente</span>
                  )}
                  {alertas > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">{alertas} alerta{alertas > 1 ? 's' : ''}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Panel del vehículo seleccionado */}
      {placa && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900">
                <span className="font-mono">{placa}</span>
                {vehiculoSel && (
                  <span className="text-slate-500 font-normal text-sm">
                    {' '}
                    · {vehiculoSel.marca} {vehiculoSel.modelo} · {km(vehiculoSel.kilometrajeActual)}
                  </span>
                )}
              </h3>
              {vehiculoSel && !vehiculoSel.habilitadoHseq && (
                <p className="text-xs text-red-700 font-semibold mt-0.5">Bloqueado por HSEQ: se levanta desde el Monitor de Agentes.</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                {(
                  [
                    ['revision', 'Revisión del mes', ClipboardList],
                    ['ficha', 'Ficha del vehículo', FileText],
                    ['sabana', 'Sábana anual', Table2],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    onClick={() => setVista(id)}
                    className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition ${vista === id ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>
              <a
                href={`/api/exportar/revision?placa=${encodeURIComponent(placa)}&anio=${anio}`}
                className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Excel V3.00 {anio}
              </a>
            </div>
          </div>

          {cargando && !expediente ? (
            <div className="p-10 text-center text-sm text-slate-500">
              <RefreshCw className="w-5 h-5 animate-spin inline mr-2" /> Cargando expediente…
            </div>
          ) : (
            <div className="p-5 space-y-5">
              {/* Lo que el agente ya sabe antes de revisar */}
              {vista !== 'sabana' && hallazgosVisibles.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                    <Bot className="w-4 h-4" /> El agente revisó la ficha y encontró {hallazgosVisibles.length} punto(s)
                  </div>
                  <ul className="mt-2 space-y-1">
                    {hallazgosVisibles.map((h) => (
                      <li key={`${h.seccion}:${h.itemKey}:${h.tipo}`} className="text-xs text-slate-700 flex gap-2">
                        <span
                          className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                            h.severidad === 'CRITICA' ? 'bg-red-600' : h.severidad === 'ALTA' ? 'bg-orange-500' : h.severidad === 'MEDIA' ? 'bg-amber-400' : 'bg-slate-400'
                          }`}
                        />
                        <span>
                          <b>{h.item}:</b> {h.detalle}
                          {h.bloquea && <b className="text-red-700"> Bloquea el vehículo al registrar la revisión.</b>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* ================= REVISIÓN DEL MES ================= */}
              {vista === 'revision' && (
                <>
                  {revisionDelMes && !resultado && (
                    <div className="rounded-lg bg-blue-50 border border-blue-100 px-4 py-2.5 text-xs text-blue-900">
                      {MESES[mes - 1]} ya fue revisado el {new Date(revisionDelMes.fechaRevision).toLocaleDateString('es-CO')} por{' '}
                      <b>{revisionDelMes.revisor}</b> ({ETIQUETA_RESULTADO[revisionDelMes.resultado]}). Si guarda, la revisión se reemplaza.
                    </div>
                  )}

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <label className="text-xs font-semibold text-slate-600 space-y-1">
                      <span>Fecha de revisión</span>
                      <input
                        type="date"
                        value={fecha}
                        min={`${anio}-${pad(mes)}-01`}
                        max={`${anio}-${pad(mes)}-${pad(ultimoDia(anio, mes))}`}
                        onChange={(e) => setFecha(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-600 space-y-1">
                      <span>Kilometraje (odómetro)</span>
                      <input
                        type="number"
                        value={kilometraje}
                        onChange={(e) => setKilometraje(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-600 space-y-1">
                      <span>Revisó</span>
                      <input
                        value={revisor}
                        onChange={(e) => setRevisor(e.target.value)}
                        placeholder="Nombre completo"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-600 space-y-1">
                      <span>Cargo</span>
                      <select value={cargo} onChange={(e) => setCargo(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-normal bg-white">
                        <option>Jefe de planta</option>
                        <option>Analista de logística</option>
                        <option>Coordinador de logística</option>
                        <option>Inspector HSEQ</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2 py-1 rounded bg-slate-100 text-slate-700 font-semibold">{TOTAL_ITEMS} ítems</span>
                    <span className={`px-2 py-1 rounded font-semibold ${conteo.nok ? 'bg-red-100 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      {conteo.nok} NOK{conteo.criticos ? ` · ${conteo.criticos} crítico(s)` : ''}
                    </span>
                    <span className="px-2 py-1 rounded bg-slate-100 text-slate-500 font-semibold">{conteo.na} N/A</span>
                    {conteo.pendientes > 0 && (
                      <span className="px-2 py-1 rounded bg-amber-100 text-amber-800 font-semibold">{conteo.pendientes} sin marcar</span>
                    )}
                    <button
                      onClick={() => setAbiertas(Object.fromEntries(SECCIONES.map((s) => [s.id, true])))}
                      className="ml-auto text-blue-700 font-semibold hover:underline"
                    >
                      Expandir todo
                    </button>
                  </div>

                  {/* Secciones del formato */}
                  <div className="space-y-3">
                    {SECCIONES.map((s) => {
                      const Icon = ICONO_SECCION[s.id];
                      const nokSec = s.items.filter((it) => estados[`${s.id}:${it.key}`] === 'NOK').length;
                      const pendSec = s.items.filter((it) => !estados[`${s.id}:${it.key}`]).length;
                      const abierta = abiertas[s.id];
                      return (
                        <div key={s.id} className="rounded-xl border border-slate-200 overflow-hidden">
                          <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50">
                            <button onClick={() => setAbiertas((p) => ({ ...p, [s.id]: !p[s.id] }))} className="flex items-center gap-2 text-left flex-1">
                              <Icon className="w-4 h-4 text-blue-700" />
                              <span className="text-sm font-bold text-slate-900">{s.titulo}</span>
                              <span className="text-[11px] text-slate-500">({s.items.length})</span>
                              {nokSec > 0 && <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">{nokSec} NOK</span>}
                              {pendSec > 0 ? (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">{pendSec} sin marcar</span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">Completo</span>
                              )}
                              <ChevronRight className={`w-4 h-4 text-slate-400 transition ${abierta ? 'rotate-90' : ''}`} />
                            </button>
                            <button
                              onClick={() => marcarSeccion(s.id, 'OK')}
                              className="text-[11px] font-bold px-2 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                              Todo OK
                            </button>
                          </div>
                          {abierta && (
                            <div className="divide-y divide-slate-100">
                              {s.items.map((it) => {
                                const k = `${s.id}:${it.key}`;
                                const est = estados[k];
                                const f = fichaEdit[k];
                                const h = hallazgoPorItem.get(k);
                                let pista = '';
                                if (s.id === 'DOCUMENTOS' && f?.fechaVencimiento) pista = f.fechaVencimiento === 'N/A' ? 'No vence' : `Vence ${fmt(f.fechaVencimiento)}`;
                                if (s.id === 'PERIODICAS' && f?.kmCambio) pista = `Cambio a ${km(f.kmCambio)}`;
                                if (s.id === 'CHIPS' && f?.numero) pista = `No. ${f.numero}${f.ubicacion ? ` · ${f.ubicacion}` : ''}`;
                                if (['ELEMENTOS', 'BOTIQUIN', 'ACCESORIOS'].includes(s.id) && f?.garantia && f.garantia !== 'N/A') {
                                  const d = diasHasta(f.garantia);
                                  pista = `${s.id === 'BOTIQUIN' ? 'Vence' : 'Garantía'} ${fmt(f.garantia)}${d !== null && d < 0 ? ' (vencida)' : ''}`;
                                }
                                return (
                                  <div key={it.key} className={`px-4 py-2 ${est === 'NOK' ? 'bg-red-50/60' : ''}`}>
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                      <div className="flex-1 min-w-0">
                                        <div className="text-sm text-slate-800 flex items-center gap-1.5">
                                          {it.label}
                                          {it.critico && (
                                            <span title="Un NOK bloquea el vehículo" className="inline-flex">
                                              <ShieldAlert className="w-3.5 h-3.5 text-red-500" />
                                            </span>
                                          )}
                                        </div>
                                        {(pista || h) && (
                                          <div className={`text-[11px] ${h && h.severidad !== 'INFO' ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>
                                            {h && h.severidad !== 'INFO' ? h.detalle : pista}
                                          </div>
                                        )}
                                      </div>
                                      <div className="flex gap-1" role="group" aria-label={it.label}>
                                        {(['OK', 'NOK', 'NA'] as const).map((val) => {
                                          const on = est === val;
                                          const color = on
                                            ? val === 'OK'
                                              ? 'bg-emerald-600 text-white border-emerald-600'
                                              : val === 'NOK'
                                              ? 'bg-red-600 text-white border-red-600'
                                              : 'bg-slate-700 text-white border-slate-700'
                                            : est
                                            ? 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                            : 'bg-white text-slate-600 border-amber-300 border-dashed hover:bg-slate-50';
                                          return (
                                            <button
                                              key={val}
                                              type="button"
                                              aria-pressed={on}
                                              onClick={() => setEstados((p) => ({ ...p, [k]: val }))}
                                              className={`px-2.5 py-1 text-[11px] font-bold rounded border transition ${color}`}
                                            >
                                              {val === 'NA' ? 'N/A' : val}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                    {est === 'NOK' && (
                                      <input
                                        value={notas[k] || ''}
                                        onChange={(e) => setNotas((p) => ({ ...p, [k]: e.target.value }))}
                                        placeholder="¿Qué se encontró? (queda como constancia y llega a MantoIA)"
                                        className="mt-2 w-full px-3 py-1.5 rounded-lg border border-red-200 bg-white text-xs"
                                      />
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="text-xs font-semibold text-slate-600 space-y-1">
                      <span>Observaciones generales</span>
                      <textarea
                        value={observaciones}
                        onChange={(e) => setObservaciones(e.target.value)}
                        rows={5}
                        placeholder="Sin novedad"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-normal"
                      />
                    </label>
                    <SignaturePad key={`${placa}-${anio}-${mes}-${revisionDelMes?.id || 'nueva'}`} label="Firma de quien revisa" signatoryName={revisor} initialSignature={firma} onSaveSignature={setFirma} />
                  </div>

                  {error && (
                    <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-800 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
                    </div>
                  )}

                  <button
                    onClick={enviarRevision}
                    disabled={enviando}
                    className="w-full py-3 bg-[#0A2540] hover:bg-blue-900 disabled:opacity-60 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2"
                  >
                    {enviando ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
                    {revisionDelMes ? 'Actualizar' : 'Registrar'} revisión de {MESES[mes - 1]} y aplicar las reglas HSEQ
                  </button>

                  {resultado?.data && (
                    <div
                      className={`rounded-xl border p-4 space-y-2 ${
                        resultado.data.resultado === 'NO_CONFORME'
                          ? 'bg-red-50 border-red-200'
                          : resultado.data.resultado === 'CON_NOVEDADES'
                          ? 'bg-amber-50 border-amber-200'
                          : 'bg-emerald-50 border-emerald-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                        {resultado.data.resultado === 'CONFORME' ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : resultado.data.bloqueoAplicado ? (
                          <Lock className="w-5 h-5 text-red-600" />
                        ) : (
                          <AlertTriangle className="w-5 h-5 text-amber-600" />
                        )}
                        {ETIQUETA_RESULTADO[resultado.data.resultado]}
                      </div>
                      <p className="text-xs text-slate-700">{resultado.summary}</p>
                      {resultado.alerts?.length > 0 && (
                        <ul className="text-xs text-slate-700 list-disc pl-5 space-y-0.5">
                          {resultado.alerts.map((a: string) => (
                            <li key={a}>{a}</li>
                          ))}
                        </ul>
                      )}
                      {resultado.data.ticketsMantoIA?.length > 0 && (
                        <p className="text-[11px] text-slate-600">
                          {resultado.data.ticketsMantoIA.length} orden(es) de trabajo quedaron disponibles para MantoIA.
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* ================= FICHA DEL VEHÍCULO ================= */}
              {vista === 'ficha' && (
                <div className="space-y-5">
                  <p className="text-xs text-slate-500">
                    Datos fijos del formato (columnas B a D). Fechas en el calendario; escriba <b>N/A</b> o <b>Indefinido</b> donde aplique. El agente usa estas fechas y kilometrajes para avisar vencimientos.
                  </p>
                  {SECCIONES.map((s) => {
                    const Icon = ICONO_SECCION[s.id];
                    return (
                      <div key={s.id} className="rounded-xl border border-slate-200 overflow-x-auto">
                        <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                          <Icon className="w-4 h-4 text-blue-700" />
                          <span className="text-sm font-bold text-slate-900">{s.titulo}</span>
                        </div>
                        <table className="w-full text-xs min-w-[640px]">
                          <thead>
                            <tr className="text-left text-slate-500">
                              <th className="px-3 py-2 font-semibold w-1/4">Ítem</th>
                              {s.campos.map((c) => (
                                <th key={c} className="px-2 py-2 font-semibold">
                                  {ETIQUETA_CAMPO[c]}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {s.items.map((it) => {
                              const k = `${s.id}:${it.key}`;
                              const f = fichaEdit[k] || ({} as FichaItem);
                              const h = hallazgoPorItem.get(k);
                              return (
                                <tr key={it.key} className={h && h.severidad !== 'INFO' ? 'bg-amber-50/50' : ''}>
                                  <td className="px-3 py-1.5 text-slate-800">{it.label}</td>
                                  {s.campos.map((c) => {
                                    const val = f[c] ?? '';
                                    const esFecha = c === 'fechaExpedicion' || c === 'fechaVencimiento' || c === 'garantia';
                                    const esKm = c === 'kmInicial' || c === 'kmCambio';
                                    const esFechaISO = typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
                                    return (
                                      <td key={c} className="px-2 py-1.5">
                                        {esFecha ? (
                                          <div className="flex gap-1">
                                            <input
                                              type={esFechaISO || val === '' ? 'date' : 'text'}
                                              value={String(val)}
                                              onChange={(e) => setCampoFicha(s.id, it.key, c, e.target.value)}
                                              className="w-full min-w-[120px] px-2 py-1 rounded border border-slate-300"
                                            />
                                            <button
                                              type="button"
                                              title="Marcar como N/A"
                                              onClick={() => setCampoFicha(s.id, it.key, c, val === 'N/A' ? '' : 'N/A')}
                                              className={`px-1.5 rounded border text-[10px] font-bold ${val === 'N/A' ? 'bg-slate-700 text-white border-slate-700' : 'border-slate-300 text-slate-500'}`}
                                            >
                                              N/A
                                            </button>
                                          </div>
                                        ) : (
                                          <input
                                            type={esKm ? 'number' : 'text'}
                                            value={String(val)}
                                            onChange={(e) => setCampoFicha(s.id, it.key, c, e.target.value)}
                                            className="w-full min-w-[90px] px-2 py-1 rounded border border-slate-300"
                                          />
                                        )}
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                  <div className="flex items-center gap-3">
                    <button
                      onClick={guardarFicha}
                      disabled={guardandoFicha}
                      className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-sm font-bold flex items-center gap-2"
                    >
                      {guardandoFicha ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar ficha
                    </button>
                    {mensajeFicha && <span className="text-xs text-slate-600">{mensajeFicha}</span>}
                  </div>
                </div>
              )}

              {/* ================= SÁBANA ANUAL ================= */}
              {vista === 'sabana' && expediente && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                    <span>Cada celda muestra el día de la revisión, igual que el formato impreso.</span>
                    <span className="flex items-center gap-1">
                      <span className="w-3 h-3 rounded-sm bg-red-100 border border-red-300" /> No conforme
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-3 h-3 rounded-sm bg-slate-100 border border-slate-300" /> N/A
                    </span>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="text-[11px] min-w-[900px] w-full">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="sticky left-0 bg-slate-50 text-left px-3 py-2 font-bold text-slate-700 w-64">Ítem</th>
                          {MESES.map((m, i) => {
                            const r = expediente.revisiones.find((x) => x.mes === i + 1);
                            return (
                              <th key={m} className={`px-1 py-2 font-bold text-center ${i + 1 === mes ? 'text-blue-700' : 'text-slate-600'}`}>
                                {m}
                                {r && <span className={`block mx-auto mt-1 h-1 w-5 rounded ${COLOR_RESULTADO[r.resultado]}`} />}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {SECCIONES.map((s) => (
                          <React.Fragment key={s.id}>
                            <tr className="bg-[#0A2540] text-white">
                              <td colSpan={13} className="px-3 py-1.5 font-bold uppercase tracking-wide text-[10px]">
                                {s.titulo}
                              </td>
                            </tr>
                            {s.items.map((it) => (
                              <tr key={it.key} className="border-t border-slate-100">
                                <td className="sticky left-0 bg-white px-3 py-1 text-slate-800">{it.label}</td>
                                {MESES.map((m, i) => {
                                  const r = expediente.revisiones.find((x) => x.mes === i + 1);
                                  const ri = r?.items.find((x) => x.seccion === s.id && x.itemKey === it.key);
                                  const dia = r ? pad(new Date(r.fechaRevision).getDate()) : '';
                                  if (!ri) return <td key={m} className="text-center text-slate-300">·</td>;
                                  return (
                                    <td
                                      key={m}
                                      title={ri.nota || undefined}
                                      className={`text-center font-mono ${
                                        ri.estado === 'NOK' ? 'bg-red-100 text-red-700 font-bold' : ri.estado === 'NA' ? 'bg-slate-50 text-slate-400' : 'text-slate-700'
                                      }`}
                                    >
                                      {ri.estado === 'NA' ? 'N/A' : ri.estado === 'NOK' ? `${dia}✗` : dia}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {expediente.revisiones.length > 0 && (
                    <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                      {expediente.revisiones.map((r) => (
                        <div key={r.id} className="px-4 py-2 text-xs flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span className="font-bold w-10">{MESES[r.mes - 1]}</span>
                          <span className={`px-1.5 py-0.5 rounded text-white text-[10px] font-bold ${COLOR_RESULTADO[r.resultado]}`}>{ETIQUETA_RESULTADO[r.resultado]}</span>
                          <span className="text-slate-600">
                            {new Date(r.fechaRevision).toLocaleDateString('es-CO')} · {r.revisor}
                            {r.cargoRevisor ? ` (${r.cargoRevisor})` : ''}
                          </span>
                          <span className="text-slate-500">{km(r.kilometraje)}</span>
                          {r.observaciones && r.observaciones !== 'Sin novedad' && <span className="text-slate-700 basis-full sm:basis-auto">{r.observaciones}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
