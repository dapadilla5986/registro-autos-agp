'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Sidebar, TabId } from '@/components/Sidebar';
import { Toasts } from '@/components/Toasts';
import { notify } from '@/lib/notify';
import { DamageCanvas, DamageMarker } from '@/components/DamageCanvas';
import { ChecklistSection, DOCS_LIST, CHIPS_LIST, ELEMENTOS_LIST, pendientesDe } from '@/components/ChecklistSection';
import { AgentMonitorModal } from '@/components/AgentMonitorModal';
import { QrScannerModal } from '@/components/QrScannerModal';
import { ConversationalDispatchModal } from '@/components/ConversationalDispatchModal';
import { SignaturePad } from '@/components/SignaturePad';
import { RevisionMensualModule } from '@/components/RevisionMensualModule';
import Link from 'next/link';
import {
  Car,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  QrCode,
  FileSpreadsheet,
  Download,
  Plus,
  Send,
  Eye,
  RefreshCw,
  MapPin,
  User,
  Activity,
  Bot,
  AlertCircle,
  MessageSquare,
  Printer,
  PenTool,
  BarChart3,
  TrendingUp,
  CheckCheck,
  X,
} from 'lucide-react';
import { FocoModal } from '@/components/FocoModal';

export default function Home() {
  const [activeTab, setActiveTab] = useState<TabId>('tablero');
  const [menuColapsado, setMenuColapsado] = useState(false);
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isConversationalOpen, setIsConversationalOpen] = useState(false);
  const [firmaEntregaUrl, setFirmaEntregaUrl] = useState('');
  const [firmaRecibeUrl, setFirmaRecibeUrl] = useState('');
  const [loading, setLoading] = useState(true);

  // Datos globales del sistema
  const [estadoAgentes, setEstadoAgentes] = useState<any>(null);
  const [vehiculos, setVehiculos] = useState<any[]>([]);
  const [conductores, setConductores] = useState<any[]>([]);
  const [recorridos, setRecorridos] = useState<any[]>([]);
  const [entregas, setEntregas] = useState<any[]>([]);

  // Estado del Formulario de Entrega / Recepción (V4.00)
  const [selectedPlaca, setSelectedPlaca] = useState('');
  const [tipoEvento, setTipoEvento] = useState<'ENTREGA' | 'RECEPCION'>('ENTREGA');
  const [selectedEntregaConductor, setSelectedEntregaConductor] = useState('');
  const [selectedRecibeConductor, setSelectedRecibeConductor] = useState('');
  const [kilometrajeReportado, setKilometrajeReportado] = useState('');
  const [erroresEntrega, setErroresEntrega] = useState<{ texto: string; ancla?: string }[]>([]);
  const [borradorRecuperado, setBorradorRecuperado] = useState<number | null>(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [danosNuevos, setDanosNuevos] = useState<DamageMarker[]>([]);
  const [observacionesGenerales, setObservacionesGenerales] = useState('');
  const [documentosCheck, setDocumentosCheck] = useState<Record<string, string>>({});
  const [chipsCheck, setChipsCheck] = useState<Record<string, string>>({});
  const [elementosCheck, setElementosCheck] = useState<Record<string, string>>({});
  const [submittingEntrega, setSubmittingEntrega] = useState(false);
  const [resultadoEntrega, setResultadoEntrega] = useState<any>(null);

  // Estado del Formulario de Despacho (V1.00)
  const [despachoPlaca, setDespachoPlaca] = useState('');
  const [despachoConductor, setDespachoConductor] = useState('');
  const [puntoInicial, setPuntoInicial] = useState('Sede Principal AGP');
  const [puntoEntrega, setPuntoEntrega] = useState('');
  const [puntoFinal, setPuntoFinal] = useState('Sede Principal AGP');
  const [horaInicioDespacho, setHoraInicioDespacho] = useState('');
  const [novedadesInicioDespacho, setNovedadesInicioDespacho] = useState('');
  const [kmInicioDespacho, setKmInicioDespacho] = useState('');
  const [submittingDespacho, setSubmittingDespacho] = useState(false);

  // Modal de Cierre de Recorrido
  const [recorridoCierre, setRecorridoCierre] = useState<any>(null);
  const [horaFinCierre, setHoraFinCierre] = useState('');
  const [kmFinCierre, setKmFinCierre] = useState('');
  const [novedadesRutaCierre, setNovedadesRutaCierre] = useState('');
  const [novedadesFinCierre, setNovedadesFinCierre] = useState('');
  const [errorLlegada, setErrorLlegada] = useState('');
  const [submittingLlegada, setSubmittingLlegada] = useState(false);

  // Cargar datos al montar
  const fetchData = async () => {
    const leer = async (url: string) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${url} respondió ${r.status}`);
      return r.json();
    };
    try {
      setLoading(true);
      const [resEstado, resVeh, resRec, resEnt] = await Promise.all([
        leer('/api/agentes/estado'),
        leer('/api/vehiculos'),
        leer('/api/recorridos'),
        leer('/api/entregas'),
      ]);

      if (resEstado.success) setEstadoAgentes(resEstado);
      if (resVeh.success) {
        setVehiculos(resVeh.vehiculos || []);
        setConductores(resVeh.conductores || []);
      }
      if (resRec.success) setRecorridos(resRec.recorridos || []);
      if (resEnt.success) setEntregas(resEnt.entregas || []);
      setErrorCarga('');
    } catch (err) {
      console.error('Error cargando datos:', err);
      setErrorCarga('No se pudieron cargar los datos del servidor. Revisa la conexión e inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Tema de la app (escena del patio + estándar visual AGP) solo mientras esta vista está montada
  useEffect(() => {
    document.documentElement.classList.add('tema-app');
    return () => document.documentElement.classList.remove('tema-app');
  }, []);

  // Pestaña activa en la URL (?tab=), para que recargar no devuelva al tablero
  const TABS_VALIDAS: TabId[] = ['tablero', 'entrega', 'asignacion', 'revision', 'flota', 'exportador'];
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab') as TabId | null;
    if (t && TABS_VALIDAS.includes(t)) setActiveTab(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (activeTab === 'tablero') url.searchParams.delete('tab');
    else url.searchParams.set('tab', activeTab);
    window.history.replaceState(null, '', url.toString());
  }, [activeTab]);

  // ---- Borrador automático del formulario de entrega (localStorage) ----
  const CLAVE_BORRADOR = 'agp-borrador-entrega';
  const borradorListo = React.useRef(false);
  const formularioSucio = Boolean(
    selectedPlaca ||
      selectedEntregaConductor ||
      selectedRecibeConductor ||
      observacionesGenerales ||
      danosNuevos.length ||
      Object.keys(documentosCheck).length ||
      Object.keys(chipsCheck).length ||
      Object.keys(elementosCheck).length ||
      firmaEntregaUrl ||
      firmaRecibeUrl
  );

  const limpiarFormularioEntrega = () => {
    setSelectedPlaca('');
    setTipoEvento('ENTREGA');
    setSelectedEntregaConductor('');
    setSelectedRecibeConductor('');
    setKilometrajeReportado('');
    setDanosNuevos([]);
    setObservacionesGenerales('');
    setDocumentosCheck({});
    setChipsCheck({});
    setElementosCheck({});
    setFirmaEntregaUrl('');
    setFirmaRecibeUrl('');
    setErroresEntrega([]);
    setBorradorRecuperado(null);
    try { localStorage.removeItem(CLAVE_BORRADOR); } catch {}
  };

  // Recuperar al montar
  useEffect(() => {
    try {
      const crudo = localStorage.getItem(CLAVE_BORRADOR);
      if (crudo) {
        const b = JSON.parse(crudo);
        setSelectedPlaca(b.placa || '');
        setTipoEvento(b.tipoEvento === 'RECEPCION' ? 'RECEPCION' : 'ENTREGA');
        setSelectedEntregaConductor(b.entrega || '');
        setSelectedRecibeConductor(b.recibe || '');
        setKilometrajeReportado(b.km ?? '');
        setDanosNuevos(Array.isArray(b.danos) ? b.danos : []);
        setObservacionesGenerales(b.obs || '');
        setDocumentosCheck(b.docs || {});
        setChipsCheck(b.chips || {});
        setElementosCheck(b.elem || {});
        setFirmaEntregaUrl(b.firmaE || '');
        setFirmaRecibeUrl(b.firmaR || '');
        setBorradorRecuperado(b.t || Date.now());
      }
    } catch {}
    borradorListo.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Guardar con cada cambio (con una pequeña espera)
  useEffect(() => {
    if (!borradorListo.current) return;
    const id = window.setTimeout(() => {
      try {
        if (!formularioSucio) { localStorage.removeItem(CLAVE_BORRADOR); return; }
        const firmaCabe = (f: string) => (f && f.length < 200_000 ? f : '');
        localStorage.setItem(CLAVE_BORRADOR, JSON.stringify({
          t: Date.now(), placa: selectedPlaca, tipoEvento, entrega: selectedEntregaConductor, recibe: selectedRecibeConductor,
          km: kilometrajeReportado, danos: danosNuevos, obs: observacionesGenerales,
          docs: documentosCheck, chips: chipsCheck, elem: elementosCheck,
          firmaE: firmaCabe(firmaEntregaUrl), firmaR: firmaCabe(firmaRecibeUrl),
        }));
      } catch {}
    }, 400);
    return () => window.clearTimeout(id);
  }, [formularioSucio, selectedPlaca, tipoEvento, selectedEntregaConductor, selectedRecibeConductor, kilometrajeReportado,
      danosNuevos, observacionesGenerales, documentosCheck, chipsCheck, elementosCheck, firmaEntregaUrl, firmaRecibeUrl]);

  // Avisar antes de salir si hay una entrega a medias
  useEffect(() => {
    if (!formularioSucio) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [formularioSucio]);

  const heroVista = useMemo(() => ({
    tablero: { eyebrow: 'Tablero general', titulo: <>La flota de AGP, <em>en un vistazo</em>.</>, lead: 'Estado operativo, despachos vigentes, bloqueos HSEQ y lo que registraron las reglas automáticas que revisan cada entrega y cada recorrido.' },
    entrega: { eyebrow: 'Formato V4.00', titulo: <>Entrega y <em>recepción</em> de vehículos.</>, lead: 'Escanea el QR, verifica documentos, chips y elementos mínimos, marca la carrocería y firma. El acta queda lista para auditoría.' },
    asignacion: { eyebrow: 'Formato V1.00', titulo: <>Control de <em>asignación</em> y recorridos.</>, lead: 'Autoriza salidas de patio, registra la llegada y las novedades en los tres momentos: inicio, ruta y fin.' },
    revision: { eyebrow: 'Formato V3.00', titulo: <>Revisión <em>mensual</em> de la flota.</>, lead: 'Ficha anual de cada vehículo y la revisión de cada mes con el resultado conforme, con novedades o no conforme.' },
    flota: { eyebrow: 'Parque automotor', titulo: <>Vehículos y <em>códigos QR</em>.</>, lead: 'Ficha técnica, estado HSEQ y el QR que va pegado en el parabrisas de cada unidad.' },
    exportador: { eyebrow: 'Exportador ISO', titulo: <>Los formatos oficiales, <em>diligenciados</em>.</>, lead: 'Descarga los libros Excel V1.00, V3.00 y V4.00 con los datos reales, conservando estilos y diagramas del original.' },
  } as Record<TabId, { eyebrow: string; titulo: React.ReactNode; lead: string }>), []);

  const vehiculoSeleccionado = vehiculos.find((v) => v.placa === selectedPlaca);

  // Actualizar kilometraje al cambiar vehículo seleccionado
  const handleSelectVehiculo = (placa: string) => {
    setSelectedPlaca(placa);
    const v = vehiculos.find((x) => x.placa === placa);
    setDanosNuevos([]);
    setResultadoEntrega(null);
    setErroresEntrega([]);
    setKilometrajeReportado(v ? String(v.kilometrajeActual) : '');
  };

  // Manejador del Escáner QR
  const handleQrScanned = async (qrToken: string) => {
    try {
      const res = await fetch('/api/agentes/perfilador', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.data?.vehiculo) {
        handleSelectVehiculo(data.data.vehiculo.placa);
        setActiveTab('entrega');
        notify(`Vehículo reconocido por QR: ${data.data.vehiculo.placa} (${data.data.vehiculo.marca} ${data.data.vehiculo.modelo})`);
      } else {
        notify(data.summary || 'QR no reconocido en la flota');
      }
    } catch (err) {
      notify('Error al escanear QR: ' + (err as Error).message);
    }
  };

  // Enviar Entrega / Recepción
  const handleSubmitEntrega = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingEntrega) return;
    const errores: { texto: string; ancla?: string }[] = [];
    if (!selectedPlaca) errores.push({ texto: 'Elige el vehículo o escanea su QR.', ancla: 'entrega-placa' });
    if (!selectedEntregaConductor) errores.push({ texto: 'Indica quién entrega el vehículo.', ancla: 'entrega-quien-entrega' });
    if (!selectedRecibeConductor) errores.push({ texto: 'Indica quién recibe el vehículo.', ancla: 'entrega-quien-recibe' });
    if (selectedEntregaConductor && selectedEntregaConductor === selectedRecibeConductor)
      errores.push({ texto: 'Quien entrega y quien recibe deben ser personas distintas.', ancla: 'entrega-quien-recibe' });
    const km = Number(kilometrajeReportado);
    if (kilometrajeReportado === '' || !Number.isFinite(km) || km < 0)
      errores.push({ texto: 'Escribe el kilometraje del odómetro.', ancla: 'entrega-km' });
    else if (vehiculoSeleccionado && km < vehiculoSeleccionado.kilometrajeActual)
      errores.push({ texto: `El kilometraje (${km.toLocaleString('es-CO')}) es menor que el último registrado (${Number(vehiculoSeleccionado.kilometrajeActual).toLocaleString('es-CO')} km).`, ancla: 'entrega-km' });
    const pd = pendientesDe(DOCS_LIST, documentosCheck);
    const pc = pendientesDe(CHIPS_LIST, chipsCheck);
    const pe = pendientesDe(ELEMENTOS_LIST, elementosCheck);
    if (pd) errores.push({ texto: `Documentos: faltan ${pd} casilla(s) por marcar.`, ancla: 'seccion-documentos' });
    if (pc) errores.push({ texto: `Chips: faltan ${pc} casilla(s) por marcar.`, ancla: 'seccion-chips' });
    if (pe) errores.push({ texto: `Elementos mínimos: faltan ${pe} casilla(s) por marcar.`, ancla: 'seccion-elementos' });
    if (!firmaEntregaUrl) errores.push({ texto: 'Falta la firma de quien entrega.', ancla: 'firmas' });
    if (!firmaRecibeUrl) errores.push({ texto: 'Falta la firma de quien recibe.', ancla: 'firmas' });
    setErroresEntrega(errores);
    if (errores.length) return;

    setSubmittingEntrega(true);
    setResultadoEntrega(null);
    try {
      const payload = {
        placa: selectedPlaca,
        tipoEvento,
        quienEntregaId: selectedEntregaConductor,
        quienRecibeId: selectedRecibeConductor,
        kilometraje: km,
        documentos: documentosCheck,
        chips: chipsCheck,
        elementos: elementosCheck,
        danosMarcados: danosNuevos.map((d) => ({
          tipoCodigo: d.tipoCodigo,
          coordX: d.coordX,
          coordY: d.coordY,
          vista: d.vista,
          descripcion: d.descripcion,
        })),
        observacionesGenerales,
        firmaEntrega: firmaEntregaUrl,
        firmaRecibe: firmaRecibeUrl,
      };

      const res = await fetch('/api/entregas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({ success: false, error: `El servidor respondió ${res.status}` }));
      if (!res.ok || data.success === false) {
        // El borrador se conserva para poder corregir y reenviar
        setResultadoEntrega({ ...data, success: false, error: data.summary || data.error || `El servidor respondió ${res.status}` });
        notify(data.summary || data.error || 'No se pudo registrar la entrega', 'bad');
      } else {
        setResultadoEntrega(data);
        limpiarFormularioEntrega();
        notify('Entrega registrada. El acta ya está disponible.', 'ok');
        fetchData();
      }
    } catch (err) {
      notify('Sin conexión con el servidor. El borrador quedó guardado en este equipo: vuelve a intentarlo cuando tengas señal.', 'bad');
    } finally {
      setSubmittingEntrega(false);
    }
  };

  // Registrar Salida de Recorrido (V1.00)
  const handleRegistrarSalida = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!despachoPlaca || !despachoConductor || !puntoEntrega) {
      notify('Por favor selecciona placa, conductor y destino de entrega.');
      return;
    }

    setSubmittingDespacho(true);
    try {
      const res = await fetch('/api/despacho/salida', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehiculoPlaca: despachoPlaca,
          conductorId: despachoConductor,
          puntoInicial,
          puntoEntrega,
          puntoFinal,
          horaInicio: horaInicioDespacho || undefined,
          kilometrajeInicio: kmInicioDespacho !== '' ? Number(kmInicioDespacho) : undefined,
          novedadesInicio: novedadesInicioDespacho,
        }),
      });
      const data = await res.json().catch(() => ({ success: false, summary: `El servidor respondió ${res.status}` }));
      if (!res.ok || !data.success) {
        notify(data.summary || 'Error al autorizar salida');
      } else {
        notify(data.summary);
        setPuntoEntrega('');
        setNovedadesInicioDespacho('');
        setDespachoPlaca('');
        setKmInicioDespacho('');
        setHoraInicioDespacho('');
        fetchData();
      }
    } catch (err) {
      notify('Error en despacho: ' + (err as Error).message);
    } finally {
      setSubmittingDespacho(false);
    }
  };

  // Registrar Llegada de Recorrido
  const cerrarModalLlegada = () => {
    setRecorridoCierre(null);
    setHoraFinCierre('');
    setKmFinCierre('');
    setNovedadesRutaCierre('');
    setNovedadesFinCierre('');
    setErrorLlegada('');
  };
  const kmInicioCierre = recorridoCierre?.kilometrajeInicio ?? null;
  const kmFinInvalido =
    kmFinCierre !== '' && kmInicioCierre != null && Number(kmFinCierre) < Number(kmInicioCierre);

  const handleConfirmarLlegada = async () => {
    if (!recorridoCierre || submittingLlegada) return;
    if (kmFinCierre !== '' && (!Number.isFinite(Number(kmFinCierre)) || Number(kmFinCierre) < 0)) {
      setErrorLlegada('Escribe un kilometraje válido.');
      return;
    }
    if (kmFinInvalido) {
      setErrorLlegada(`El kilometraje final no puede ser menor que el de salida (${Number(kmInicioCierre).toLocaleString('es-CO')} km).`);
      return;
    }
    setSubmittingLlegada(true);
    setErrorLlegada('');
    try {
      const res = await fetch('/api/despacho/llegada', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          asignacionId: recorridoCierre.id,
          horaFin: horaFinCierre || undefined,
          kilometrajeFin: kmFinCierre ? parseInt(kmFinCierre) : undefined,
          novedadesRuta: novedadesRutaCierre,
          novedadesFin: novedadesFinCierre,
        }),
      });
      const data = await res.json().catch(() => ({ success: false, summary: `El servidor respondió ${res.status}` }));
      if (!res.ok || data.success === false) {
        setErrorLlegada(data.summary || data.error || 'No se pudo cerrar el recorrido.');
        return;
      }
      notify(data.summary || 'Recorrido finalizado', 'ok');
      cerrarModalLlegada();
      fetchData();
    } catch (err) {
      setErrorLlegada('Sin conexión con el servidor. Inténtalo de nuevo.');
    } finally {
      setSubmittingLlegada(false);
    }
  };

  return (
    <div className={`app-shell app-ui${menuColapsado ? ' menu-col' : ''}`}>
      <Sidebar
        activeTab={activeTab}
        setActiveTab={(t) => setActiveTab(t)}
        onOpenAgentMonitor={() => setIsAgentModalOpen(true)}
        onOpenQrScanner={() => setIsQrModalOpen(true)}
        onOpenConversational={() => setIsConversationalOpen(true)}
        onCollapsedChange={setMenuColapsado}
        metricas={estadoAgentes?.metricas}
      />

      {/* Contenido Principal según Pestaña */}
      <main id="main">
        <div className="vista vista-entra" key={activeTab}>
        <header className="hero">
          <p className="eyebrow">{heroVista[activeTab].eyebrow}</p>
          <h1>{heroVista[activeTab].titulo}</h1>
          <p className="lead">{heroVista[activeTab].lead}</p>
        </header>
        {/* ======================================================== */}
        {/* PESTAÑA 1: TABLERO GENERAL */}
        {/* ======================================================== */}
        {errorCarga && (
          <div role="alert" className="mb-4 p-4 rounded-xl border border-red-200 bg-red-50 text-red-900 text-sm flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2"><AlertCircle className="w-5 h-5 text-red-600 shrink-0" />{errorCarga}</span>
            <button type="button" onClick={fetchData} className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 flex items-center gap-1.5">
              <RefreshCw className="w-4 h-4" /> Reintentar
            </button>
          </div>
        )}
        {activeTab === 'tablero' && loading && !estadoAgentes && (
          <div className="space-y-4" aria-busy="true" aria-label="Cargando tablero">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="esqueleto h-[92px] rounded-xl" />
              ))}
            </div>
            <div className="esqueleto h-28 rounded-2xl" />
            <div className="esqueleto h-48 rounded-xl" />
          </div>
        )}
        {activeTab === 'tablero' && !(loading && !estadoAgentes) && (
          <div className="space-y-6">
            {/* Tarjetas de Indicadores Clave */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Flota Total
                </span>
                <div className="text-2xl font-black text-slate-900 mt-1 flex items-center justify-between">
                  <span>{estadoAgentes?.metricas?.totalVehiculos || vehiculos.length}</span>
                  <Car className="w-5 h-5 text-blue-600" />
                </div>
                <span className="text-[11px] text-slate-400">5 Tipologías oficiales</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Operativos
                </span>
                <div className="text-2xl font-black text-emerald-600 mt-1 flex items-center justify-between">
                  <span>{estadoAgentes?.metricas?.operativos || 0}</span>
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                </div>
                <span className="text-[11px] text-emerald-600/80 font-medium">Habilitados HSEQ</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  En Ruta Activa
                </span>
                <div className="text-2xl font-black text-blue-600 mt-1 flex items-center justify-between">
                  <span>{estadoAgentes?.metricas?.enRuta || 0}</span>
                  <Clock className="w-5 h-5 text-blue-600" />
                </div>
                <span className="text-[11px] text-blue-600/80 font-medium">Despachos vigentes</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Bloqueados HSEQ
                </span>
                <div className="text-2xl font-black text-amber-600 mt-1 flex items-center justify-between">
                  <span>{estadoAgentes?.metricas?.bloqueados || 0}</span>
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <span className="text-[11px] text-amber-600/80 font-medium">Prevención de riesgo</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm col-span-2 md:col-span-1">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Reglas automáticas
                </span>
                <div className="text-2xl font-black text-indigo-600 mt-1 flex items-center justify-between">
                  <span>6</span>
                  <Bot className="w-5 h-5 text-indigo-600" />
                </div>
                <span className="text-[11px] text-indigo-600/80 font-medium">Revisan cada registro</span>
              </div>
            </div>

            {/* Banner del Equipo de Agentes con Acciones */}
            <div className="bg-gradient-to-r from-[#0A2540] to-blue-900 rounded-2xl p-5 text-white shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-400 text-slate-900 font-mono uppercase">
                    Reglas HSEQ activas
                  </span>
                  <span className="text-xs text-blue-200">ISO 9001:2015 · Grupo AGP</span>
                </div>
                <h2 className="text-lg font-bold text-white">
                  Entrega, inspección y despachos de la flota
                </h2>
                <p className="text-xs text-blue-100 max-w-2xl">
                  Reconocimiento del vehículo por QR, daños marcados sobre la silueta y comparados con el historial, reglas HSEQ que bloquean el vehículo cuando algo falla y exportación de los formatos oficiales.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setIsConversationalOpen(true)}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center space-x-1.5 shadow-sm"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Despacho por Chat</span>
                </button>
                <button
                  onClick={() => setIsQrModalOpen(true)}
                  className="px-3.5 py-2 bg-blue-500 hover:bg-blue-400 text-white rounded-lg text-xs font-bold transition flex items-center space-x-1.5 shadow-sm"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Escanear QR</span>
                </button>
                <button
                  onClick={() => setActiveTab('entrega')}
                  className="px-3.5 py-2 bg-white text-slate-900 hover:bg-slate-100 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4 text-blue-600" />
                  <span>Nueva Entrega V4.00</span>
                </button>
                <button
                  onClick={() => setIsAgentModalOpen(true)}
                  className="px-3.5 py-2 bg-slate-800/80 hover:bg-slate-800 text-white border border-slate-600 rounded-lg text-xs font-bold transition flex items-center space-x-1.5"
                >
                  <Bot className="w-4 h-4 text-emerald-400" />
                  <span>Consola de reglas</span>
                </button>
              </div>
            </div>

            {/* Revisión mensual V3.00 */}
            {estadoAgentes?.metricas?.revisionMensual && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col md:flex-row md:items-center gap-4">
                <div className="flex items-center gap-3 md:w-72">
                  <div className="p-2 rounded-lg bg-indigo-50 text-indigo-700">
                    <CheckCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">Revisión mensual (V3.00)</h3>
                    <p className="text-[11px] text-slate-500">
                      {estadoAgentes.metricas.revisionMensual.revisados} de{' '}
                      {estadoAgentes.metricas.revisionMensual.revisados + estadoAgentes.metricas.revisionMensual.pendientes} vehículos revisados este mes
                    </p>
                  </div>
                </div>
                <div className="flex-1">
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{ width: `${estadoAgentes.metricas.revisionMensual.cobertura}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2 text-[11px]">
                    {estadoAgentes.metricas.revisionMensual.placasPendientes.length > 0 && (
                      <span className="text-slate-600">
                        Pendientes: <b className="font-mono">{estadoAgentes.metricas.revisionMensual.placasPendientes.join(', ')}</b>
                      </span>
                    )}
                    {estadoAgentes.metricas.revisionMensual.documentosVencidos > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-bold">
                        {estadoAgentes.metricas.revisionMensual.documentosVencidos} documento(s) vencido(s)
                      </span>
                    )}
                    {estadoAgentes.metricas.revisionMensual.documentosPorVencer > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                        {estadoAgentes.metricas.revisionMensual.documentosPorVencer} vence(n) en 30 días
                      </span>
                    )}
                    {estadoAgentes.metricas.revisionMensual.mantenimientosVencidos > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 font-bold">
                        {estadoAgentes.metricas.revisionMensual.mantenimientosVencidos} mantenimiento(s) vencido(s)
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setActiveTab('revision')}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold whitespace-nowrap"
                >
                  Ir a revisión mensual
                </button>
              </div>
            )}

            {/* Panel de Analítica y Calidad HSEQ (ISO 9001:2015) */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <BarChart3 className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-sm text-slate-800">
                    Indicadores de Gestión y Calidad Operativa (ISO 9001:2015)
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-500 font-mono">
                  AGP LOGÍSTICA & HSEQ
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {/* Conformidad */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-sm">
                    {estadoAgentes?.metricas?.indiceConformidad || 100}%
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">Conformidad Entregas</span>
                    <span className="text-xs font-bold text-slate-900">
                      {estadoAgentes?.metricas?.entregasAprobadas || 0} de {estadoAgentes?.metricas?.totalEntregas || 0} conformes
                    </span>
                  </div>
                </div>

                {/* Km Flota */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">Km Flota Total</span>
                    <span className="text-xs font-bold text-slate-900 font-mono">
                      {Number(estadoAgentes?.metricas?.kmTotalFlota || 0).toLocaleString('es-CO')} km
                    </span>
                  </div>
                </div>

                {/* Recorridos */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-sm">
                    <CheckCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">Recorridos Históricos</span>
                    <span className="text-xs font-bold text-slate-900">
                      {estadoAgentes?.metricas?.totalRecorridos || recorridos.length} viajes certificados
                    </span>
                  </div>
                </div>

                {/* Daños Registrados */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-sm">
                    {estadoAgentes?.metricas?.totalDanos || 0}
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">Marcas en Carrocería</span>
                    <span className="text-xs font-bold text-slate-900">
                      Trazabilidad física activa
                    </span>
                  </div>
                </div>
              </div>

              {/* Badges de distribución de afectaciones */}
              {estadoAgentes?.metricas?.danosPorTipo?.length > 0 && (
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[11px] font-bold text-slate-500 mr-1">Distribución de marcas:</span>
                  {estadoAgentes.metricas.danosPorTipo.map((d: any) => (
                    <span
                      key={d.codigo}
                      className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[11px] flex items-center space-x-1"
                    >
                      <strong className="text-blue-700">{d.codigo}</strong>
                      <span>({d.cantidad})</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Recorridos en Curso (Formato V1.00) */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-sm text-slate-800">
                    Vehículos en Recorrido Activo ({recorridos.filter((r) => r.estado === 'EN_CURSO').length})
                  </h3>
                </div>
                <button
                  onClick={() => setActiveTab('asignacion')}
                  className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                >
                  <span>Registrar Nueva Salida</span>
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {recorridos.filter((r) => r.estado === 'EN_CURSO').length === 0 ? (
                <div className="text-center py-6 text-slate-400 text-xs italic">
                  No hay vehículos en ruta en este momento. Todos los móviles se encuentran en patio/bodega.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {recorridos
                    .filter((r) => r.estado === 'EN_CURSO')
                    .map((rec) => (
                      <div
                        key={rec.id}
                        className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 flex flex-col justify-between space-y-3"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-mono font-bold text-xs">
                                {rec.vehiculoPlaca}
                              </span>
                              <span className="text-xs font-bold text-slate-800">
                                {rec.vehiculo?.marca} {rec.vehiculo?.modelo}
                              </span>
                            </div>
                            <div className="text-xs text-slate-600 mt-1 flex items-center space-x-1">
                              <User className="w-3 h-3 text-slate-400" />
                              <span>{rec.conductor?.nombres}</span>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 flex items-center space-x-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-ping" />
                            <span>En Ruta</span>
                          </span>
                        </div>

                        <div className="text-xs text-slate-600 space-y-1 bg-white p-2.5 rounded-lg border border-slate-200/80">
                          <div className="flex items-center space-x-1.5">
                            <MapPin className="w-3 h-3 text-emerald-600" />
                            <span><strong>Origen:</strong> {rec.puntoInicial}</span>
                          </div>
                          <div className="flex items-center space-x-1.5">
                            <MapPin className="w-3 h-3 text-blue-600" />
                            <span><strong>Destino:</strong> {rec.puntoEntrega}</span>
                          </div>
                          <div className="flex items-center space-x-1.5">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span><strong>Hora Salida:</strong> {rec.horaInicio} (Hoy)</span>
                          </div>
                        </div>

                        <button
                          onClick={() => setRecorridoCierre(rec)}
                          className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Registrar Llegada & Novedades</span>
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Últimas Inspecciones de Entrega (V4.00) */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <h3 className="font-bold text-sm text-slate-800">
                    Últimas Entregas y Recepciones Formales (V4.00)
                  </h3>
                </div>
                <button
                  onClick={() => setActiveTab('exportador')}
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center space-x-1"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Ver Exportador ISO</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
                    <tr>
                      <th className="px-3 py-2">Fecha</th>
                      <th className="px-3 py-2">Vehículo</th>
                      <th className="px-3 py-2">Entrega</th>
                      <th className="px-3 py-2">Recibe</th>
                      <th className="px-3 py-2">Km</th>
                      <th className="px-3 py-2">Daños</th>
                      <th className="px-3 py-2">Estado</th>
                      <th className="px-3 py-2 text-right">Descargar XLSX</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {entregas.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                          Todavía no hay entregas registradas.{' '}
                          <button type="button" onClick={() => setActiveTab('entrega')} className="font-bold text-blue-700 hover:underline">
                            Registrar la primera
                          </button>
                        </td>
                      </tr>
                    )}
                    {entregas.slice(0, 5).map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/50">
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                          {new Date(e.fechaEntrega).toLocaleDateString('es-CO')}
                        </td>
                        <td className="px-3 py-2.5 font-bold font-mono text-slate-900">
                          {e.vehiculoPlaca}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{e.quienEntrega?.nombres}</td>
                        <td className="px-3 py-2.5 text-slate-700">{e.quienRecibe?.nombres}</td>
                        <td className="px-3 py-2.5 font-mono text-slate-600">{e.kilometraje} km</td>
                        <td className="px-3 py-2.5">
                          {e.danos?.length > 0 ? (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              {e.danos.length} marcas
                            </span>
                          ) : (
                            <span className="text-slate-400">Sin marcas</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              e.estadoAprobacion === 'APROBADO'
                                ? 'bg-emerald-100 text-emerald-800'
                                : e.estadoAprobacion === 'OBSERVADO'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {e.estadoAprobacion}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <Link
                              href={`/acta/${e.id}`}
                              className="inline-flex items-center space-x-1 px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded font-semibold text-[11px] transition"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Acta</span>
                            </Link>
                            <a
                              href={`/api/exportar/entrega?id=${e.id}`}
                              className="inline-flex items-center space-x-1 px-2 py-1 bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-300 hover:border-emerald-300 rounded font-semibold text-[11px] transition"
                            >
                              <Download className="w-3 h-3" />
                              <span>V4.00</span>
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* PESTAÑA 2: ENTREGA Y RECEPCIÓN (FORMATO DIGITAL V4.00) */}
        {/* ======================================================== */}
        {activeTab === 'entrega' && (
          <form onSubmit={handleSubmitEntrega} noValidate className="space-y-6 animate-fadeIn">
            {borradorRecuperado && (
              <div role="status" className="p-3 rounded-xl border border-blue-200 bg-blue-50 text-blue-900 text-sm flex flex-wrap items-center justify-between gap-2">
                <span>
                  Se recuperó un borrador de las{' '}
                  <b>{new Date(borradorRecuperado).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false })}</b>
                  {' '}(se guarda solo en este equipo).
                </span>
                <span className="flex gap-2">
                  <button type="button" onClick={() => setBorradorRecuperado(null)} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700">Seguir</button>
                  <button type="button" onClick={limpiarFormularioEntrega} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-blue-300 text-blue-800 hover:bg-blue-100">Descartar</button>
                </span>
              </div>
            )}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                    <span>Protocolo de Entrega y Recepción de Vehículos</span>
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono text-xs">
                      FORMATO V4.00
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Inspección técnica integral, doble verificación y diagrama de carrocería especializado.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsQrModalOpen(true)}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition flex items-center space-x-1.5 self-start sm:self-auto"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Escanear QR de Unidad</span>
                </button>
              </div>

              <div role="radiogroup" aria-label="Tipo de registro" className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
                {(['ENTREGA', 'RECEPCION'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={tipoEvento === t}
                    onClick={() => setTipoEvento(t)}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                      tipoEvento === t ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t === 'ENTREGA' ? 'Entrega' : 'Recepción'}
                  </button>
                ))}
              </div>

              {/* Selector de Vehículo, personas y kilometraje */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="entrega-placa" className="text-xs font-bold text-slate-700 block mb-1">
                    Vehículo:
                  </label>
                  <select
                    id="entrega-placa"
                    value={selectedPlaca}
                    onChange={(e) => handleSelectVehiculo(e.target.value)}
                    aria-invalid={erroresEntrega.some((x) => x.ancla === 'entrega-placa') || undefined}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold"
                  >
                    <option value="">Elige o escanea el QR…</option>
                    {vehiculos.map((v) => (
                      <option key={v.placa} value={v.placa}>
                        {v.placa} · {v.marca} {v.modelo} ({v.tipoPlantilla})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="entrega-quien-entrega" className="text-xs font-bold text-slate-700 block mb-1">
                    Quién entrega:
                  </label>
                  <select
                    id="entrega-quien-entrega"
                    value={selectedEntregaConductor}
                    onChange={(e) => setSelectedEntregaConductor(e.target.value)}
                    aria-invalid={erroresEntrega.some((x) => x.ancla === 'entrega-quien-entrega') || undefined}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="">Selecciona la persona…</option>
                    {conductores.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombres}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="entrega-quien-recibe" className="text-xs font-bold text-slate-700 block mb-1">
                    Quién recibe:
                  </label>
                  <select
                    id="entrega-quien-recibe"
                    value={selectedRecibeConductor}
                    onChange={(e) => setSelectedRecibeConductor(e.target.value)}
                    aria-invalid={erroresEntrega.some((x) => x.ancla === 'entrega-quien-recibe') || undefined}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="">Selecciona la persona…</option>
                    {conductores.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombres}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="entrega-km" className="text-xs font-bold text-slate-700 block mb-1">
                    Kilometraje del odómetro:
                  </label>
                  <input
                    id="entrega-km"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={kilometrajeReportado}
                    onChange={(e) => setKilometrajeReportado(e.target.value)}
                    aria-invalid={erroresEntrega.some((x) => x.ancla === 'entrega-km') || undefined}
                    aria-describedby="entrega-km-ayuda"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold text-blue-700"
                  />
                  <span id="entrega-km-ayuda" className="text-[11px] text-slate-500 block mt-1">
                    {vehiculoSeleccionado
                      ? `Último registrado: ${Number(vehiculoSeleccionado.kilometrajeActual).toLocaleString('es-CO')} km`
                      : 'Se llena al elegir el vehículo.'}
                  </span>
                </div>
              </div>

              {/* Ficha Técnica del Instructivo V4.00 */}
              {vehiculoSeleccionado && (
                <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-xs grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Placa:</span>
                    <span className="font-bold text-slate-900 font-mono">{vehiculoSeleccionado.placa}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Clase / Tipo:</span>
                    <span className="font-semibold text-slate-800">{vehiculoSeleccionado.clase}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Motor:</span>
                    <span className="font-mono text-slate-800">{vehiculoSeleccionado.motor}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Chasis / VIN:</span>
                    <span className="font-mono text-slate-800 truncate block">{vehiculoSeleccionado.chasisVin}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Combustible:</span>
                    <span className="font-semibold text-slate-800">{vehiculoSeleccionado.combustible} ({vehiculoSeleccionado.tipoEnergia})</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Estado HSEQ:</span>
                    <span className={`font-bold ${vehiculoSeleccionado.habilitadoHseq ? 'text-emerald-700' : 'text-red-700'}`}>
                      {vehiculoSeleccionado.habilitadoHseq ? 'Habilitado' : 'Bloqueado'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {!vehiculoSeleccionado && (
              <div className="p-6 rounded-xl border border-dashed border-slate-300 bg-white/70 text-center text-sm text-slate-600">
                Elige el vehículo o escanea su QR para empezar la inspección.
              </div>
            )}
            {vehiculoSeleccionado && (<>
            {/* Checklist de Documentos, Chips y Elementos */}
            <ChecklistSection
              documentos={documentosCheck}
              chips={chipsCheck}
              elementos={elementosCheck}
              onChangeDocumentos={(k, v) => setDocumentosCheck((prev) => ({ ...prev, [k]: v }))}
              onChangeChips={(k, v) => setChipsCheck((prev) => ({ ...prev, [k]: v }))}
              onChangeElementos={(k, v) => setElementosCheck((prev) => ({ ...prev, [k]: v }))}
            />

            {/* Lienzo Interactivo 2D de Carrocería según tipología oficial */}
            <DamageCanvas
              tipoPlantilla={vehiculoSeleccionado?.tipoPlantilla || 'AUTOMOVIL'}
              danosExistentes={vehiculoSeleccionado?.danos || []}
              danosNuevos={danosNuevos}
              onAddDano={(d) => setDanosNuevos((prev) => [...prev, d])}
              onRemoveDano={(id) => setDanosNuevos((prev) => prev.filter((x) => x.id !== id))}
            />
            </>)}

            {/* Observaciones Generales y Envío */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div>
                <label htmlFor="entrega-observaciones" className="text-xs font-bold text-slate-700 block mb-1">
                  Observaciones Generales de la Entrega / Recepción:
                </label>
                <textarea
                  id="entrega-observaciones"
                  rows={2}
                  placeholder="Detalles sobre novedades mecánicas, limpieza, combustible restante o acuerdos entre las partes..."
                  value={observacionesGenerales}
                  onChange={(e) => setObservacionesGenerales(e.target.value)}
                  className="w-full text-xs p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Firmas Digitales de Quien Entrega y Quien Recibe */}
              <div className="pt-2" id="firmas">
                <div className="flex items-center space-x-2 mb-3">
                  <PenTool className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Firmas Digitales de Conformidad (ISO 9001:2015)
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <SignaturePad
                    label="Firma de Quien Entrega"
                    signatoryName={conductores.find((c) => c.id === selectedEntregaConductor)?.nombres || ''}
                    initialSignature={firmaEntregaUrl}
                    onSaveSignature={(url) => setFirmaEntregaUrl(url)}
                  />
                  <SignaturePad
                    label="Firma de Quien Recibe"
                    signatoryName={conductores.find((c) => c.id === selectedRecibeConductor)?.nombres || ''}
                    initialSignature={firmaRecibeUrl}
                    onSaveSignature={(url) => setFirmaRecibeUrl(url)}
                  />
                </div>
              </div>

              {/* Lo que falta antes de certificar */}
              {erroresEntrega.length > 0 && (
                <div role="alert" className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-sm space-y-2">
                  <p className="font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" /> Antes de certificar falta:
                  </p>
                  <ul className="list-disc pl-5 space-y-1">
                    {erroresEntrega.map((x, i) => (
                      <li key={i}>
                        {x.ancla ? (
                          <a
                            href={`#${x.ancla}`}
                            onClick={(ev) => {
                              ev.preventDefault();
                              const el = document.getElementById(x.ancla!);
                              el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              if (el && 'focus' in el && (el.tagName === 'SELECT' || el.tagName === 'INPUT')) (el as HTMLElement).focus();
                            }}
                            className="underline underline-offset-2 hover:text-amber-950"
                          >
                            {x.texto}
                          </a>
                        ) : (
                          x.texto
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                <div className="text-xs text-slate-500 flex items-center space-x-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Al certificar se valida el vehículo, se comparan los daños con su historial y se aplican las reglas HSEQ. Mientras tanto, el formulario se guarda solo en este equipo.</span>
                </div>

                <button
                  type="submit"
                  disabled={submittingEntrega}
                  aria-busy={submittingEntrega}
                  className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center justify-center space-x-2 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{submittingEntrega ? 'Certificando…' : tipoEvento === 'RECEPCION' ? 'Certificar recepción V4.00' : 'Certificar entrega V4.00'}</span>
                </button>
              </div>

              {/* Resultado del Pipeline Agéntico */}
              {resultadoEntrega && (
                <div
                  className={`mt-4 p-4 rounded-xl border text-xs space-y-2 ${
                    resultadoEntrega.success === false
                      ? 'bg-red-50 border-red-300 text-red-900'
                      : resultadoEntrega.bloqueado
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  }`}
                >
                  <div className="flex items-center space-x-2 font-bold text-sm">
                    {resultadoEntrega.success === false ? (
                      <AlertTriangle className="w-5 h-5 text-red-600" />
                    ) : resultadoEntrega.bloqueado ? (
                      <AlertTriangle className="w-5 h-5 text-amber-600" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    )}
                    <span>
                      {resultadoEntrega.success === false
                        ? `No se registró: ${resultadoEntrega.error || 'error desconocido'}`
                        : resultadoEntrega.bloqueado
                        ? 'Registrada con restricción preventiva HSEQ'
                        : 'Aprobada y certificada'}
                    </span>
                  </div>

                  <div className="bg-white/80 p-3 rounded-lg border border-slate-200 text-slate-800 space-y-1 font-mono text-[11px]">
                    {resultadoEntrega.trace?.map((t: string, i: number) => (
                      <div key={i}>{t}</div>
                    ))}
                  </div>

                  {resultadoEntrega.entregaId && (
                    <div className="pt-2 flex flex-wrap justify-end gap-2">
                      <Link
                        href={`/acta/${resultadoEntrega.entregaId}`}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow-sm"
                      >
                        <Eye className="w-4 h-4" />
                        <span>Ver Acta Oficial e Imprimir</span>
                      </Link>
                      <a
                        href={`/api/exportar/entrega?id=${resultadoEntrega.entregaId}`}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 shadow-sm"
                      >
                        <Download className="w-4 h-4" />
                        <span>Descargar Formato Oficial XLSX V4.00</span>
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          </form>
        )}

        {/* ======================================================== */}
        {/* PESTAÑA 3: CONTROL DE ASIGNACIÓN (FORMATO V1.00) */}
        {/* ======================================================== */}
        {activeTab === 'asignacion' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Formulario de Registro de Salida */}
            <form onSubmit={handleRegistrarSalida} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
                <Car className="w-4 h-4 text-blue-600" />
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    Registrar Asignación y Salida de Vehículo (Formato V1.00)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Trazabilidad diaria de recorridos, tiempos reales y novedades según el Instructivo ISO.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="despacho-placa" className="text-xs font-bold text-slate-700 block mb-1">Vehículo (Placa):</label>
                  <select
                    id="despacho-placa"
                    value={despachoPlaca}
                    onChange={(e) => {
                      setDespachoPlaca(e.target.value);
                      const v = vehiculos.find((x) => x.placa === e.target.value);
                      setKmInicioDespacho(v ? String(v.kilometrajeActual) : '');
                    }}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold"
                  >
                    <option value="">Selecciona vehículo...</option>
                    {vehiculos.map((v) => (
                      <option key={v.placa} value={v.placa}>
                        {v.placa} · {v.marca} ({v.habilitadoHseq ? 'Apto' : 'Bloqueado HSEQ'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="despacho-conductor" className="text-xs font-bold text-slate-700 block mb-1">Conductor Autorizado:</label>
                  <select
                    id="despacho-conductor"
                    value={despachoConductor}
                    onChange={(e) => setDespachoConductor(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="">Selecciona conductor...</option>
                    {conductores.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombres}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="despacho-inicial" className="text-xs font-bold text-slate-700 block mb-1">Punto Inicial (Origen):</label>
                  <input
                    id="despacho-inicial"
                    type="text"
                    value={puntoInicial}
                    onChange={(e) => setPuntoInicial(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                    placeholder="Sede Principal / Bodega Yumbo..."
                  />
                </div>

                <div>
                  <label htmlFor="despacho-destino" className="text-xs font-bold text-slate-700 block mb-1">Punto Entrega (Destino):</label>
                  <input
                    id="despacho-destino"
                    type="text"
                    value={puntoEntrega}
                    onChange={(e) => setPuntoEntrega(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                    placeholder="Cliente X / Zona Franca..."
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="despacho-final" className="text-xs font-bold text-slate-700 block mb-1">Punto Final (Donde queda el carro):</label>
                  <input
                    id="despacho-final"
                    type="text"
                    value={puntoFinal}
                    onChange={(e) => setPuntoFinal(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                    placeholder="Bodega Yumbo / Sede Principal..."
                  />
                </div>

                <div>
                  <label htmlFor="despacho-km" className="text-xs font-bold text-slate-700 block mb-1">Kilometraje de salida:</label>
                  <input
                    id="despacho-km"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={kmInicioDespacho}
                    onChange={(e) => setKmInicioDespacho(e.target.value)}
                    placeholder="Se llena con el vehículo"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label htmlFor="despacho-hora" className="text-xs font-bold text-slate-700 block mb-1">Hora Inicio Real (opcional):</label>
                  <input
                    id="despacho-hora"
                    type="time"
                    value={horaInicioDespacho}
                    onChange={(e) => setHoraInicioDespacho(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label htmlFor="despacho-novedad" className="text-xs font-bold text-slate-700 block mb-1">Novedad al Inicio (Regla 2.9.1):</label>
                  <input
                    id="despacho-novedad"
                    type="text"
                    value={novedadesInicioDespacho}
                    onChange={(e) => setNovedadesInicioDespacho(e.target.value)}
                    placeholder="Dejar vacío o escribir 'Sin novedad'..."
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={submittingDespacho}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{submittingDespacho ? 'Autorizando...' : 'Autorizar Salida de Recorrido'}</span>
                </button>
              </div>
            </form>

            {/* Historial Completo de Recorridos */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-sm text-slate-800">
                  Bitácora de Asignación y Recorridos (Todos los Registros)
                </h3>
                <a
                  href="/api/exportar/asignacion"
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition flex items-center space-x-1 shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar XLSX V1.00</span>
                </a>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
                    <tr>
                      <th className="px-3 py-2">Fecha</th>
                      <th className="px-3 py-2">Placa</th>
                      <th className="px-3 py-2">Punto Inicial</th>
                      <th className="px-3 py-2">Punto Entrega</th>
                      <th className="px-3 py-2">Punto Final</th>
                      <th className="px-3 py-2">H. Inicio</th>
                      <th className="px-3 py-2">H. Fin</th>
                      <th className="px-3 py-2">Conductor</th>
                      <th className="px-3 py-2">Observaciones / Novedades</th>
                      <th className="px-3 py-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recorridos.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/50">
                        <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                          {new Date(r.fecha).toLocaleDateString('es-CO')}
                        </td>
                        <td className="px-3 py-2 font-bold font-mono text-slate-900">{r.vehiculoPlaca}</td>
                        <td className="px-3 py-2 text-slate-700">{r.puntoInicial}</td>
                        <td className="px-3 py-2 text-slate-700">{r.puntoEntrega}</td>
                        <td className="px-3 py-2 text-slate-700">{r.puntoFinal}</td>
                        <td className="px-3 py-2 font-mono text-slate-600">{r.horaInicio}</td>
                        <td className="px-3 py-2 font-mono text-slate-600">{r.horaFin || 'En curso'}</td>
                        <td className="px-3 py-2 text-slate-800">{r.conductor?.nombres}</td>
                        <td className="px-3 py-2 text-slate-600 max-w-xs truncate" title={r.observacionesNovedades}>
                          {r.observacionesNovedades || 'Sin novedad'}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              r.estado === 'FINALIZADO'
                                ? 'bg-slate-100 text-slate-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {r.estado}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* PESTAÑA: CONTROL Y REVISIÓN MENSUAL (FORMATO V3.00) */}
        {/* ======================================================== */}
        {activeTab === 'revision' && (
          <RevisionMensualModule vehiculos={vehiculos} onDataChanged={fetchData} />
        )}

        {/* ======================================================== */}
        {/* PESTAÑA 4: PARQUE AUTOMOTOR & QR */}
        {/* ======================================================== */}
        {activeTab === 'flota' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Parque Automotor y Tarjetas QR de Identificación
                </h2>
                <p className="text-xs text-slate-500">
                  Flota corporativa de Grupo AGP catalogada con sus respectivas siluetas y tokens QR.
                </p>
              </div>
              <Link
                href="/imprimir-qr"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-sm self-start sm:self-auto"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir Tarjetas Plastificadas QR</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {vehiculos.map((v) => (
                <div
                  key={v.placa}
                  className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-xs font-bold text-blue-600 uppercase tracking-wide">
                          {v.tipoPlantilla}
                        </span>
                        <h3 className="text-lg font-black text-slate-900 font-mono">
                          {v.placa}
                        </h3>
                        <p className="text-xs font-medium text-slate-600">
                          {v.marca} {v.modelo} · {v.clase}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          v.habilitadoHseq
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-red-100 text-red-800 border border-red-300'
                        }`}
                      >
                        {v.habilitadoHseq ? 'Apto HSEQ' : 'Bloqueado'}
                      </span>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 space-y-1 text-xs text-slate-600 font-mono">
                      <div><strong className="text-slate-800">Motor:</strong> {v.motor}</div>
                      <div><strong className="text-slate-800">Chasis:</strong> {v.chasisVin}</div>
                      <div><strong className="text-slate-800">Odómetro:</strong> {v.kilometrajeActual} km</div>
                      <div><strong className="text-slate-800">Energía:</strong> {v.tipoEnergia} ({v.combustible})</div>
                    </div>
                  </div>

                  {/* Token QR Oficial */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <QrCode className="w-5 h-5 text-slate-600" />
                      <span className="text-[11px] font-mono text-slate-600">{v.qrToken}</span>
                    </div>
                    <button
                      onClick={() => {
                        handleSelectVehiculo(v.placa);
                        setActiveTab('entrega');
                      }}
                      className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold rounded-lg transition"
                    >
                      Inspeccionar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* PESTAÑA 5: EXPORTADOR ISO */}
        {/* ======================================================== */}
        {activeTab === 'exportador' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Exportador Oficial ISO 9001:2015 (Libros Excel Originales)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Generación fidedigna de hojas de cálculo aprobadas por Auditoría Interna, HSEQ y Gestión Humana.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                {/* Formato V1.00 */}
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-mono text-xs font-bold">
                        V1.00
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm">
                        Formato Control Asignación de Vehículos
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600">
                      Incluye las hojas: CONTROL DOCUMENTOS, INSTRUCTIVO y la sábana de FORMATO ENTREGA VEHICULOS poblada con los recorridos registrados en la base de datos.
                    </p>
                  </div>

                  <a
                    href="/api/exportar/asignacion"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-2 shadow-sm"
                  >
                    <Download className="w-4 h-4" />
                    <span>Descargar Sábana de Asignaciones (V1.00 XLSX)</span>
                  </a>
                </div>

                {/* Formato V4.00 */}
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-mono text-xs font-bold">
                        V4.00
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm">
                        Formato Entrega y Recepción de Vehículos
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600">
                      Exporta el libro de 5MB con la hoja especializada según el tipo de carrocería (Automóvil, Kangoo, Platón, Furgón, Carpa), checks de entrega/recibe y estado de la carrocería. Las firmas quedan en el acta imprimible.
                    </p>
                  </div>

                  {entregas.length > 0 ? (
                    <a
                      href={`/api/exportar/entrega?id=${entregas[0].id}`}
                      className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-2 shadow-sm"
                    >
                      <Download className="w-4 h-4" />
                      <span>Descargar Última Entrega Certificada ({entregas[0].vehiculoPlaca})</span>
                    </a>
                  ) : (
                    <button
                      disabled
                      className="w-full py-2.5 bg-slate-300 text-slate-500 rounded-xl text-xs font-bold"
                    >
                      Sin entregas registradas aún
                    </button>
                  )}
                </div>

                {/* Formato V3.00 */}
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-0.5 rounded bg-indigo-600 text-white font-mono text-xs font-bold">
                        V3.00
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm">
                        Formato Control y Revisión de Vehículos
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600">
                      Libro anual por vehículo: ficha de documentos, chips y mantenimientos, y el día de cada revisión mensual en las columnas ENE a DIC (NOK en rojo con nota).
                    </p>
                  </div>
                  <div className="space-y-2">
                    {vehiculos.map((v) => (
                      <a
                        key={v.placa}
                        href={`/api/exportar/revision?placa=${v.placa}&anio=${new Date().getFullYear()}`}
                        className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition flex items-center justify-center space-x-2 shadow-sm"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{v.placa} · {new Date().getFullYear()}</span>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        </div>
      </main>
      <Toasts />

      {/* Modal de Finalización de Recorrido */}
      {recorridoCierre && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fadeIn">
          <FocoModal onClose={cerrarModalLlegada} label="Registrar llegada" />
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900">
                Registrar Llegada: {recorridoCierre.vehiculoPlaca}
              </h3>
              <button onClick={cerrarModalLlegada} aria-label="Cerrar" className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-3">
              <div>
                <label htmlFor="llegada-hora" className="font-bold block mb-1">Hora Llegada Real:</label>
                <input
                  id="llegada-hora"
                  type="time"
                  value={horaFinCierre}
                  onChange={(e) => setHoraFinCierre(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>

              <div>
                <label htmlFor="llegada-km" className="font-bold block mb-1">Kilometraje Final del Odómetro:</label>
                <input
                  id="llegada-km"
                  type="number"
                  inputMode="numeric"
                  min={kmInicioCierre ?? 0}
                  placeholder={kmInicioCierre != null ? `Salió con ${Number(kmInicioCierre).toLocaleString('es-CO')} km` : 'Kilometraje al llegar'}
                  value={kmFinCierre}
                  onChange={(e) => { setKmFinCierre(e.target.value); setErrorLlegada(''); }}
                  aria-invalid={kmFinInvalido || undefined}
                  aria-describedby="llegada-km-ayuda"
                  className={`w-full px-3 py-1.5 border rounded ${kmFinInvalido ? 'border-red-400 bg-red-50' : 'border-slate-300'}`}
                />
                <span id="llegada-km-ayuda" className={`block mt-1 ${kmFinInvalido ? 'text-red-700 font-semibold' : 'text-slate-500'}`}>
                  {kmFinInvalido
                    ? `Debe ser igual o mayor que el de salida (${Number(kmInicioCierre).toLocaleString('es-CO')} km).`
                    : kmInicioCierre != null
                    ? `Kilometraje de salida: ${Number(kmInicioCierre).toLocaleString('es-CO')} km.`
                    : 'Opcional.'}
                </span>
              </div>

              <div>
                <label htmlFor="llegada-ruta" className="font-bold block mb-1">Novedades Durante el Recorrido (Regla 2.9.2):</label>
                <input
                  id="llegada-ruta"
                  type="text"
                  placeholder="Incidentes mecánicos, desvíos, retrasos o dejar vacío..."
                  value={novedadesRutaCierre}
                  onChange={(e) => setNovedadesRutaCierre(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>

              <div>
                <label htmlFor="llegada-final" className="font-bold block mb-1">Novedades al Final (Regla 2.9.3):</label>
                <input
                  id="llegada-final"
                  type="text"
                  placeholder="Condiciones finales al estacionar o 'Sin novedad'..."
                  value={novedadesFinCierre}
                  onChange={(e) => setNovedadesFinCierre(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>

              {errorLlegada && (
                <p role="alert" className="p-2.5 rounded-lg border border-red-200 bg-red-50 text-red-800 font-semibold">{errorLlegada}</p>
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={cerrarModalLlegada}
                className="px-4 py-2 border border-slate-300 text-slate-600 text-xs font-bold rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmarLlegada}
                disabled={submittingLlegada || kmFinInvalido}
                aria-busy={submittingLlegada}
                className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {submittingLlegada ? 'Guardando…' : 'Confirmar Llegada'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Monitor de Agentes Modal */}
      <AgentMonitorModal
        isOpen={isAgentModalOpen}
        onClose={() => setIsAgentModalOpen(false)}
        agentes={estadoAgentes?.agentes || []}
        alertas={estadoAgentes?.alertas || []}
        logs={estadoAgentes?.ultimosLogs || []}
        onRefresh={fetchData}
      />

      {/* Escáner QR Modal */}
      <QrScannerModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        onScan={handleQrScanned}
        vehiculos={vehiculos}
      />

      {/* Asistente de despacho por texto */}
      <ConversationalDispatchModal
        isOpen={isConversationalOpen}
        onClose={() => setIsConversationalOpen(false)}
        onActionCompleted={fetchData}
      />
    </div>
  );
}

