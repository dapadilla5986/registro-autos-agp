'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard, ClipboardCheck, Route, CalendarCheck, Car, Printer, FileSpreadsheet,
  QrCode, MessageSquare, Bot, ChevronRight,
} from 'lucide-react';

export type TabId = 'tablero' | 'entrega' | 'asignacion' | 'revision' | 'flota' | 'exportador';

interface SidebarProps {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  onOpenAgentMonitor: () => void;
  onOpenQrScanner: () => void;
  onOpenConversational: () => void;
  onCollapsedChange?: (collapsed: boolean) => void;
  metricas?: {
    totalVehiculos: number;
    operativos: number;
    bloqueados: number;
    enRuta: number;
    alertasActivas: number;
  };
}

interface NavItem {
  id: TabId;
  label: string;
  tip: string;
  icon: React.ReactNode;
  version?: string;
  count?: number;
}

const STORAGE_KEY = 'agp-vehiculos-menu';

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab, setActiveTab, onOpenAgentMonitor, onOpenQrScanner, onOpenConversational, onCollapsedChange, metricas,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const glassRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; y: number; w: number; h: number; on: boolean; ready: boolean }>({ x: 0, y: 0, w: 0, h: 0, on: false, ready: false });

  // Estado colapsado persistente + atajo "["
  useEffect(() => {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      if (v === 'col') setCollapsed(true);
    } catch {}
  }, []);
  useEffect(() => {
    onCollapsedChange?.(collapsed);
    try { localStorage.setItem(STORAGE_KEY, collapsed ? 'col' : 'exp'); } catch {}
  }, [collapsed, onCollapsedChange]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === '[' && !e.metaKey && !e.ctrlKey && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const operacion: NavItem[] = [
    { id: 'tablero', label: 'Tablero general', tip: 'Tablero', icon: <LayoutDashboard />, count: metricas?.enRuta || undefined },
    { id: 'entrega', label: 'Entrega y recepción', tip: 'Entrega y recepción', icon: <ClipboardCheck />, version: 'V4.00' },
    { id: 'asignacion', label: 'Control asignación', tip: 'Control de asignación', icon: <Route />, version: 'V1.00' },
    { id: 'revision', label: 'Revisión mensual', tip: 'Revisión mensual', icon: <CalendarCheck />, version: 'V3.00' },
  ];
  const flota: NavItem[] = [
    { id: 'flota', label: 'Parque automotor', tip: 'Parque automotor', icon: <Car />, count: metricas?.totalVehiculos || undefined },
    { id: 'exportador', label: 'Exportador ISO', tip: 'Exportador ISO', icon: <FileSpreadsheet /> },
  ];

  // Píldora de vidrio que se desliza hasta la pestaña activa
  const medirPill = useCallback(() => {
    const glass = glassRef.current;
    if (!glass) return;
    const el = glass.querySelector<HTMLElement>('.gs-item[aria-current="page"]');
    if (!el) { setPill((p) => ({ ...p, on: false })); return; }
    const g = glass.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setPill((p) => ({ x: r.left - g.left, y: r.top - g.top, w: r.width, h: r.height, on: true, ready: p.on }));
  }, []);
  // En el celular, llevar la pestaña activa a la vista dentro de la barra superior
  const tbRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = tbRef.current?.querySelector<HTMLElement>('button[aria-current="page"]');
    const nav = tbRef.current;
    if (el && nav && nav.scrollWidth > nav.clientWidth) {
      nav.scrollTo({ left: el.offsetLeft - nav.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' });
    }
  }, [activeTab]);
  useLayoutEffect(() => {
    medirPill();
    const t = setTimeout(medirPill, 580); // tras la transición de ancho
    return () => clearTimeout(t);
  }, [activeTab, collapsed, medirPill]);
  useEffect(() => {
    const nav = navRef.current;
    window.addEventListener('resize', medirPill);
    nav?.addEventListener('scroll', medirPill);
    return () => { window.removeEventListener('resize', medirPill); nav?.removeEventListener('scroll', medirPill); };
  }, [medirPill]);

  const bloqueados = metricas?.bloqueados || 0;

  const Item = ({ it }: { it: NavItem }) => (
    <li>
      <button
        type="button"
        className="gs-item"
        aria-current={activeTab === it.id ? 'page' : undefined}
        data-tip={it.tip}
        title={collapsed ? it.tip : undefined}
        onClick={() => setActiveTab(it.id)}
      >
        <span className="gs-ico">{it.icon}</span>
        <span className="gs-label">{it.label}</span>
        {it.version && <span className="gs-count ver">{it.version}</span>}
        {it.count ? <span className="gs-count">{it.count}</span> : null}
      </button>
    </li>
  );

  return (
    <>
      {/* ============ Menú lateral de vidrio (escritorio) ============ */}
      <aside className="side">
        <nav className={`gs${collapsed ? ' is-collapsed' : ''}`} aria-label="Menú principal">
          <button className="gs-toggle" type="button" aria-label={collapsed ? 'Expandir menú' : 'Colapsar menú'} onClick={() => setCollapsed((c) => !c)}>
            <ChevronRight strokeWidth={2.6} />
          </button>
          <div className="gs-glass" ref={glassRef}>
            <span
              className={`gs-pill gs-pill--active${pill.on ? ' is-on' : ''}${pill.ready ? ' is-ready' : ''}`}
              aria-hidden="true"
              style={{ ['--x' as string]: `${pill.x}px`, ['--y' as string]: `${pill.y}px`, ['--w' as string]: `${pill.w}px`, ['--h' as string]: `${pill.h}px` }}
            />
            <div className="gs-head">
              <button type="button" className="gs-logo" aria-label="Registro de autos, inicio" onClick={() => setActiveTab('tablero')}>
                <img src="/assets/branding/logo.png" alt="" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; (e.currentTarget.parentElement as HTMLElement).textContent = 'AGP'; }} />
              </button>
              <div className="gs-brand"><b>Registro de autos</b><small>ISO 9001:2015 · Grupo AGP</small></div>
            </div>

            <button type="button" className="gs-item gs-cta" data-tip="Escanear QR" title={collapsed ? 'Escanear QR' : undefined} onClick={onOpenQrScanner}>
              <span className="gs-ico"><QrCode /></span><span className="gs-label">Escanear QR</span>
            </button>
            <button type="button" className="gs-item gs-cta verde" data-tip="Chat de despacho" title={collapsed ? 'Chat de despacho' : undefined} onClick={onOpenConversational}>
              <span className="gs-ico"><MessageSquare /></span><span className="gs-label">Chat de despacho</span>
            </button>

            <div className="gs-nav" ref={navRef}>
              <div className="gs-sec"><span>Operación</span></div>
              <ul className="gs-list">{operacion.map((it) => <Item key={it.id} it={it} />)}</ul>

              <div className="gs-sec"><span>Flota</span></div>
              <ul className="gs-list">
                {flota.map((it) => <Item key={it.id} it={it} />)}
                <li>
                  <Link href="/imprimir-qr" className="gs-item" data-tip="Imprimir QRs" title={collapsed ? 'Imprimir QRs' : undefined}>
                    <span className="gs-ico"><Printer /></span><span className="gs-label">Imprimir QRs</span>
                  </Link>
                </li>
              </ul>
            </div>

            <div className="gs-foot">
              <div className="gs-rule" />
              <button
                type="button"
                className={`gs-item gs-estado ${bloqueados > 0 ? 'mal' : 'ok'}`}
                data-tip="Consola de agentes"
                title={collapsed ? 'Consola de agentes' : undefined}
                onClick={onOpenAgentMonitor}
              >
                <span className="gs-ico"><i className="led" /></span>
                <span className="gs-label">{bloqueados > 0 ? `${bloqueados} vehículo${bloqueados > 1 ? 's' : ''} bloqueado${bloqueados > 1 ? 's' : ''}` : '6 agentes en vigilancia'}</span>
                <Bot style={{ width: 16, height: 16, opacity: .7 }} />
              </button>
            </div>
          </div>
        </nav>
      </aside>

      {/* ============ Barra superior (celular) ============ */}
      <header className="topbar">
        <button type="button" className="tb-logo" aria-label="Inicio" onClick={() => setActiveTab('tablero')}>
          <img src="/assets/branding/logo.png" alt="AGP" />
        </button>
        <nav className="tb-tabs" aria-label="Secciones" ref={tbRef}>
          {[...operacion, ...flota].map((it) => (
            <button key={it.id} type="button" aria-current={activeTab === it.id ? 'page' : undefined} onClick={() => setActiveTab(it.id)}>
              {it.tip}
            </button>
          ))}
          <Link href="/imprimir-qr">Imprimir QRs</Link>
        </nav>
        <button type="button" className="tb-qr" aria-label="Escanear QR" onClick={onOpenQrScanner}><QrCode style={{ width: 18, height: 18 }} /></button>
      </header>
    </>
  );
};
