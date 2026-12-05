'use client';

import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, AlertTriangle, Sparkles, RotateCcw, Wrench } from 'lucide-react';
import { FocoModal } from '@/components/FocoModal';

export interface HerramientaItem {
  nombre: string;
  estado: string; // Cantidad / Estado (ej: Completo, 1 unidad, Buen estado)
  conforme: boolean;
  observaciones?: string;
}

export const CAJA_HERRAMIENTAS_BASE: Array<{ nombre: string; defaultEstado: string }> = [
  { nombre: 'Chaleco reflectivo', defaultEstado: '1 unidad · Conforme' },
  { nombre: 'Cinta aislante', defaultEstado: '1 rollo · Conforme' },
  { nombre: 'Conos reflectivos (4)', defaultEstado: '4 unidades · Conforme' },
  { nombre: 'Destornillador estrella', defaultEstado: '1 unidad · Conforme' },
  { nombre: 'Destornillador pala', defaultEstado: '1 unidad · Conforme' },
  { nombre: 'Extintor (1)', defaultEstado: '1 unidad · Vigente' },
  { nombre: 'Gato hidráulico (1)', defaultEstado: '1 unidad · Operativo' },
  { nombre: 'Guantes', defaultEstado: '1 par · Conforme' },
  { nombre: 'Hombro solo', defaultEstado: '1 unidad · Operativo' },
  { nombre: 'Juego llaves bristol', defaultEstado: 'Juego completo · Conforme' },
  { nombre: 'Linterna', defaultEstado: '1 unidad · Operativa' },
  { nombre: 'Llanta de repuesto (1)', defaultEstado: '1 unidad · Calibrada' },
  { nombre: 'Llave alemana o expansión', defaultEstado: '1 unidad · Conforme' },
  { nombre: 'Llave inglesa', defaultEstado: '1 unidad · Conforme' },
];

interface CajaHerramientasModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: string; // JSON string
  onSave: (dataJson: string, isAllConforme: boolean) => void;
}

export const CajaHerramientasModal: React.FC<CajaHerramientasModalProps> = ({
  isOpen,
  onClose,
  initialData,
  onSave,
}) => {
  const getDefaultItems = (): HerramientaItem[] => {
    return CAJA_HERRAMIENTAS_BASE.map((item) => ({
      nombre: item.nombre,
      estado: item.defaultEstado,
      conforme: true,
      observaciones: '',
    }));
  };

  const [items, setItems] = useState<HerramientaItem[]>(getDefaultItems);

  useEffect(() => {
    if (initialData) {
      try {
        const parsed = JSON.parse(initialData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const merged = CAJA_HERRAMIENTAS_BASE.map((base) => {
            const found = parsed.find((p: HerramientaItem) => p.nombre.toLowerCase() === base.nombre.toLowerCase());
            return found || { nombre: base.nombre, estado: base.defaultEstado, conforme: true, observaciones: '' };
          });
          setItems(merged);
          return;
        }
      } catch (e) {
        console.error('Error parseando cajaHerramientasDetalle:', e);
      }
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleUpdateEstado = (index: number, val: string) => {
    const updated = [...items];
    updated[index].estado = val;
    setItems(updated);
  };

  const handleToggleConforme = (index: number) => {
    const updated = [...items];
    updated[index].conforme = !updated[index].conforme;
    setItems(updated);
  };

  const handleSetAllConforme = () => {
    const updated = CAJA_HERRAMIENTAS_BASE.map((base) => ({
      nombre: base.nombre,
      estado: base.defaultEstado,
      conforme: true,
      observaciones: '',
    }));
    setItems(updated);
  };

  const handleClearAll = () => {
    const updated = items.map((it) => ({
      ...it,
      estado: 'Faltante / No conforme',
      conforme: false,
    }));
    setItems(updated);
  };

  const handleSave = () => {
    const isAllConforme = items.every((i) => i.conforme);
    const jsonStr = JSON.stringify(items);
    onSave(jsonStr, isAllConforme);
    onClose();
  };

  const totalConformes = items.filter((i) => i.conforme).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <FocoModal onClose={onClose} label="Inspección de la caja de herramientas" />
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera del Modal */}
        <div className="bg-gradient-to-r from-blue-700 via-blue-800 to-slate-900 text-white p-4 sm:p-5 flex items-center justify-between shadow-sm">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center text-white shadow-inner">
              <Wrench className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-400 text-slate-900 uppercase tracking-wider">
                  ISO 9001:2015 · HSEQ
                </span>
                <span className="text-xs text-blue-200 font-medium hidden sm:inline">
                  Elementos Mínimos Reglamentarios
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white tracking-tight mt-0.5">
                Inspección de Caja de Herramientas y Equipo de Carretera
              </h3>
            </div>
          </div>

          <button
            aria-label="Cerrar"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de Acciones Rápidas y Resumen */}
        <div className="bg-slate-50 border-b border-slate-200 p-3 sm:px-5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center space-x-3">
            <span className="text-slate-600 font-medium">Estado del Kit:</span>
            <span
              className={`px-2 py-0.5 rounded-full font-bold text-[11px] flex items-center space-x-1 ${
                totalConformes === 14
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-amber-100 text-amber-800 border border-amber-300'
              }`}
            >
              {totalConformes === 14 ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>14/14 Herramientas Completas y Conformes</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>{totalConformes}/14 Herramientas Conformes</span>
                </>
              )}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleSetAllConforme}
              className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-md font-medium text-[11px] transition flex items-center space-x-1 shadow-sm"
              title="Marcar todas las 14 herramientas como conformes"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Marcar Todas OK (14/14)</span>
            </button>

            <button
              type="button"
              onClick={handleClearAll}
              className="px-2 py-1 bg-white hover:bg-red-50 border border-slate-300 hover:border-red-300 text-slate-500 hover:text-red-600 rounded-md text-[11px] transition flex items-center space-x-1"
              title="Limpiar conformidades"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Reiniciar</span>
            </button>
          </div>
        </div>

        {/* Tabla Oficial de Herramientas y Equipo de Carretera */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3">
          <p className="text-xs text-slate-500">
            Verifique la presencia física y operatividad de cada una de las 14 herramientas reglamentarias del kit de carretera:
          </p>

          <div className="border border-slate-300 rounded-xl overflow-x-auto shadow-sm">
            <table className="w-full min-w-[500px] border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3 w-10 text-center border-r border-slate-200">#</th>
                  <th className="py-2.5 px-4 border-r border-slate-200">HERRAMIENTAS / ELEMENTOS</th>
                  <th className="py-2.5 px-3 w-48 sm:w-60 text-center border-r border-slate-200">
                    Estado / Cantidad
                  </th>
                  <th className="py-2.5 px-3 w-24 text-center">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item, idx) => {
                  return (
                    <tr
                      key={item.nombre}
                      className={`transition ${
                        !item.conforme
                          ? 'bg-red-50/70 hover:bg-red-50'
                          : idx % 2 === 0
                          ? 'bg-white hover:bg-slate-50/80'
                          : 'bg-slate-50/50 hover:bg-slate-100/60'
                      }`}
                    >
                      {/* Número */}
                      <td className="py-2 px-3 text-center font-mono text-[11px] text-slate-400 border-r border-slate-200">
                        {idx + 1}
                      </td>

                      {/* Nombre */}
                      <td className="py-2 px-4 font-semibold text-slate-800 border-r border-slate-200">
                        <div className="flex items-center space-x-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              item.conforme ? 'bg-emerald-500' : 'bg-red-500'
                            }`}
                          />
                          <span>{item.nombre}</span>
                        </div>
                      </td>

                      {/* Estado / Cantidad */}
                      <td className="py-1.5 px-2.5 border-r border-slate-200">
                        <input
                          type="text"
                          placeholder="Ej: Completo, 1 unidad, Buen estado"
                          value={item.estado}
                          onChange={(e) => handleUpdateEstado(idx, e.target.value)}
                          className="w-full text-xs font-mono px-2.5 py-1 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition"
                        />
                      </td>

                      {/* Estado OK / NOK */}
                      <td className="py-1.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleConforme(idx)}
                          className={`px-2.5 py-0.5 rounded text-[11px] font-bold border transition ${
                            item.conforme
                              ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border-emerald-300'
                              : 'bg-red-100 hover:bg-red-200 text-red-800 border-red-300'
                          }`}
                        >
                          {item.conforme ? 'OK' : 'NOK'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pie del Modal */}
        <div className="bg-slate-50 border-t border-slate-200 p-3 sm:px-5 flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500 hidden sm:block">
            El detalle del equipo quedará certificado en el acta oficial de entrega ISO 9001:2015.
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center space-x-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Guardar Detalle de Herramientas</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

