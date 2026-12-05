'use client';

import { notify } from '@/lib/notify';

import React, { useState } from 'react';
import {
  X,
  Bot,
  CalendarCheck,
  ShieldAlert,
  Eye,
  QrCode,
  Navigation,
  FileSpreadsheet,
  CheckCircle,
  AlertTriangle,
  Play,
  Unlock,
  History,
} from 'lucide-react';
import { FocoModal } from '@/components/FocoModal';

interface AgentMonitorModalProps {
  isOpen: boolean;
  onClose: () => void;
  agentes: Array<{
    id: string;
    nombre: string;
    rol: string;
    estado: string;
    icono: string;
  }>;
  alertas: Array<{
    id: string;
    vehiculoPlaca: string;
    titulo: string;
    descripcion: string;
    severidad: string;
    createdAt: string;
  }>;
  logs: Array<{
    id: string;
    entidad: string;
    entidadId: string;
    accion: string;
    actor: string;
    detalles: string | null;
    timestamp: string;
  }>;
  onRefresh: () => void;
}

export const AgentMonitorModal: React.FC<AgentMonitorModalProps> = ({
  isOpen,
  onClose,
  agentes = [],
  alertas = [],
  logs = [],
  onRefresh,
}) => {
  const [isRunningAudit, setIsRunningAudit] = useState(false);
  const [unblockingPlaca, setUnblockingPlaca] = useState<string | null>(null);
  const [unblockReason, setUnblockReason] = useState('');

  if (!isOpen) return null;

  const handleRunAudit = async () => {
    setIsRunningAudit(true);
    try {
      const res = await fetch('/api/agentes/centinela/auditar', { method: 'POST' });
      const data = await res.json();
      notify(`Auditoría HSEQ ejecutada:\n${data.summary || 'Proceso completado'}`);
      onRefresh();
    } catch (err) {
      notify('Error al ejecutar auditoría: ' + (err as Error).message);
    } finally {
      setIsRunningAudit(false);
    }
  };

  const handleUnblock = async (placa: string) => {
    if (!unblockReason.trim()) {
      notify('Por favor especifica la justificación de subsanación técnica.');
      return;
    }
    try {
      const res = await fetch('/api/agentes/centinela/desbloquear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placa, motivoSubsanacion: unblockReason }),
      });
      const data = await res.json();
      notify(data.summary || 'Vehículo habilitado');
      setUnblockingPlaca(null);
      setUnblockReason('');
      onRefresh();
    } catch (err) {
      notify('Error al desbloquear: ' + (err as Error).message);
    }
  };

  const getAgentIcon = (id: string) => {
    switch (id) {
      case 'perfilador':
        return <QrCode className="w-5 h-5 text-blue-400" />;
      case 'vision':
        return <Eye className="w-5 h-5 text-indigo-400" />;
      case 'despacho':
        return <Navigation className="w-5 h-5 text-cyan-400" />;
      case 'centinela':
        return <ShieldAlert className="w-5 h-5 text-amber-400" />;
      case 'iso':
        return <FileSpreadsheet className="w-5 h-5 text-emerald-400" />;
      case 'revision':
        return <CalendarCheck className="w-5 h-5 text-violet-400" />;
      default:
        return <Bot className="w-5 h-5 text-blue-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fadeIn">
      <FocoModal onClose={onClose} label="Consola de agentes" />
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Cabecera del Modal */}
        <div className="bg-[#0A2540] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center">
              <Bot className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center space-x-2">
                <span>Reglas automáticas de la flota</span>
                <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono">
                  {agentes.length} MÓDULOS
                </span>
              </h2>
              <p className="text-xs text-slate-300">
                Reglas fijas que revisan cada entrega, recorrido y revisión según ISO 9001:2015. No usan inteligencia artificial.
              </p>
            </div>
          </div>
          <button
            aria-label="Cerrar"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido scrolleable */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
          {/* Tarjetas de Agentes */}
          <div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 mb-3">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Módulos de reglas
              </h3>
              <button
                onClick={handleRunAudit}
                disabled={isRunningAudit}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-sm disabled:opacity-50 w-full sm:w-auto justify-center"
              >
                <Play className={`w-3.5 h-3.5 ${isRunningAudit ? 'animate-spin' : ''}`} />
                <span>{isRunningAudit ? 'Auditando...' : 'Ejecutar Auditoría HSEQ Ahora'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {agentes.map((ag) => (
                <div
                  key={ag.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:shadow-sm transition space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="p-1.5 rounded-lg bg-slate-900">{getAgentIcon(ag.id)}</div>
                      <span className="text-xs font-bold text-slate-900 truncate max-w-[170px]">
                        {ag.nombre.split('(')[0]}
                      </span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                      ACTIVO
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">{ag.rol}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Alertas HSEQ Activas */}
          {alertas.length > 0 && (
            <div className="bg-amber-50 rounded-xl border border-amber-200 p-4 space-y-3">
              <div className="flex items-center space-x-2 text-amber-900 font-bold text-xs uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Alertas y Bloqueos de Seguridad Preventivos ({alertas.length})</span>
              </div>

              <div className="space-y-2">
                {alertas.map((al) => (
                  <div
                    key={al.id}
                    className="p-3 bg-white rounded-lg border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center space-x-2 font-bold text-slate-900">
                        <span className="px-2 py-0.5 rounded bg-red-600 text-white font-mono text-[11px]">
                          {al.vehiculoPlaca}
                        </span>
                        <span>{al.titulo}</span>
                      </div>
                      <p className="text-slate-600 text-[11px] mt-1">{al.descripcion}</p>
                    </div>

                    {unblockingPlaca === al.vehiculoPlaca ? (
                      <div className="flex items-center space-x-1.5">
                        <input
                          type="text"
                          placeholder="Justificación HSEQ..."
                          value={unblockReason}
                          onChange={(e) => setUnblockReason(e.target.value)}
                          className="px-2 py-1 text-xs border border-slate-300 rounded"
                        />
                        <button
                          onClick={() => handleUnblock(al.vehiculoPlaca)}
                          className="px-2.5 py-1 bg-emerald-600 text-white rounded text-xs font-bold hover:bg-emerald-700"
                        >
                          Confirmar
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setUnblockingPlaca(al.vehiculoPlaca);
                          setUnblockReason('');
                        }}
                        className="flex items-center space-x-1 px-3 py-1.5 bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-300 hover:border-emerald-300 rounded-md font-semibold text-xs transition"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Subsanar y Habilitar</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Historial de Auditoría ISO 9001 (AuditLog) */}
          <div>
            <div className="flex items-center space-x-2 mb-3 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <History className="w-4 h-4 text-slate-500" />
              <span>Bitácora de Trazabilidad ISO 9001 (Últimas Acciones)</span>
            </div>

            <div className="bg-slate-900 rounded-xl p-3 text-slate-300 font-mono text-[11px] max-h-48 overflow-y-auto space-y-1.5 border border-slate-800">
              {logs.map((log) => (
                <div key={log.id} className="flex items-start space-x-2">
                  <span className="text-slate-500 whitespace-nowrap">
                    [{new Date(log.timestamp).toLocaleTimeString('es-CO')}]
                  </span>
                  <span className="text-blue-400 font-bold whitespace-nowrap">{log.actor}:</span>
                  <span className="text-slate-200">{log.detalles}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Pie del Modal */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition"
          >
            Cerrar Monitor
          </button>
        </div>
      </div>
    </div>
  );
};

