'use client';

import React from 'react';
import Image from 'next/image';
import { Bot, ShieldCheck, QrCode, FileSpreadsheet, RefreshCw, MessageSquare, Printer } from 'lucide-react';
import Link from 'next/link';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenAgentMonitor: () => void;
  onOpenQrScanner: () => void;
  onOpenConversational?: () => void;
  metricas?: {
    totalVehiculos: number;
    operativos: number;
    bloqueados: number;
    enRuta: number;
    alertasActivas: number;
  };
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  onOpenAgentMonitor,
  onOpenQrScanner,
  onOpenConversational,
  metricas,
}) => {
  return (
    <header className="bg-[#0A2540] text-white shadow-md border-b border-slate-700 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo y Título */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveTab('tablero')}>
            <div className="bg-white p-1 rounded-md flex items-center justify-center">
              {/* Logo AGP extraído */}
              <img
                src="/assets/branding/logo.png"
                alt="AGP Representaciones"
                className="h-8 w-auto object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-lg tracking-tight text-white">Registro de Autos</span>
                <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-semibold bg-blue-600/60 text-blue-200 rounded border border-blue-400/30">
                  ISO 9001:2015
                </span>
              </div>
              <p className="text-xs text-slate-300 hidden sm:block">
                Logística, Inspección y Trazabilidad de Flota · Grupo AGP
              </p>
            </div>
          </div>

          {/* Estado de Agentes y Acciones Rápidas */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            {/* Botón Chat Conversacional */}
            {onOpenConversational && (
              <button
                onClick={onOpenConversational}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium transition shadow-sm"
                title="Asistente Conversacional tipo WhatsApp"
              >
                <MessageSquare className="w-4 h-4" />
                <span className="hidden md:inline">Chat Despacho</span>
              </button>
            )}

            {/* Botón Escáner QR */}
            <button
              onClick={onOpenQrScanner}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-medium transition shadow-sm"
              title="Escanear QR de Vehículo"
            >
              <QrCode className="w-4 h-4" />
              <span className="hidden md:inline">Escanear QR</span>
            </button>

            {/* Pill del Equipo de Agentes IA */}
            <button
              onClick={onOpenAgentMonitor}
              className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                metricas?.bloqueados && metricas.bloqueados > 0
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
              }`}
            >
              <span className="relative flex h-2 w-2">
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    metricas?.bloqueados && metricas.bloqueados > 0 ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    metricas?.bloqueados && metricas.bloqueados > 0 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                />
              </span>
              <Bot className="w-4 h-4 text-emerald-300" />
              <span className="hidden sm:inline">6 Agentes IA</span>
              {metricas?.bloqueados ? (
                <span className="px-1.5 py-0.2 bg-amber-500 text-slate-900 rounded-full text-[10px] font-bold">
                  {metricas.bloqueados} bloq.
                </span>
              ) : null}
            </button>
          </div>
        </div>

        {/* Pestañas de Navegación Principal */}
        <nav className="flex space-x-1 overflow-x-auto py-2 text-xs sm:text-sm font-medium border-t border-slate-700/60">
          <button
            onClick={() => setActiveTab('tablero')}
            className={`px-3 py-1.5 rounded-md whitespace-nowrap transition ${
              activeTab === 'tablero'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            Tablero General
          </button>
          <button
            onClick={() => setActiveTab('entrega')}
            className={`px-3 py-1.5 rounded-md whitespace-nowrap transition flex items-center space-x-1.5 ${
              activeTab === 'entrega'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <span>Entrega y Recepción</span>
            <span className="text-[10px] bg-slate-700/80 px-1.5 py-0.2 rounded font-mono">V4.00</span>
          </button>
          <button
            onClick={() => setActiveTab('asignacion')}
            className={`px-3 py-1.5 rounded-md whitespace-nowrap transition flex items-center space-x-1.5 ${
              activeTab === 'asignacion'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <span>Control de Asignación</span>
            <span className="text-[10px] bg-slate-700/80 px-1.5 py-0.2 rounded font-mono">V1.00</span>
          </button>
          <button
            onClick={() => setActiveTab('revision')}
            className={`px-3 py-1.5 rounded-md whitespace-nowrap transition flex items-center space-x-1.5 ${
              activeTab === 'revision'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <span>Revisión Mensual</span>
            <span className="text-[10px] bg-slate-700/80 px-1.5 py-0.2 rounded font-mono">V3.00</span>
          </button>
          <button
            onClick={() => setActiveTab('flota')}
            className={`px-3 py-1.5 rounded-md whitespace-nowrap transition ${
              activeTab === 'flota'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            Parque Automotor & QR
          </button>
          <Link
            href="/imprimir-qr"
            className="px-3 py-1.5 rounded-md whitespace-nowrap transition text-slate-300 hover:text-white hover:bg-slate-800 flex items-center space-x-1"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir QRs</span>
          </Link>
          <button
            onClick={() => setActiveTab('exportador')}
            className={`px-3 py-1.5 rounded-md whitespace-nowrap transition flex items-center space-x-1 ${
              activeTab === 'exportador'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Exportador ISO</span>
          </button>
        </nav>
      </div>
    </header>
  );
};

