'use client';

import React, { useState, useEffect } from 'react';
import { X, ShieldAlert, CheckCircle2, AlertTriangle, Calendar, Sparkles, RotateCcw, PlusCircle } from 'lucide-react';
import { FocoModal } from '@/components/FocoModal';

export interface BotiquinItem {
  nombre: string;
  garantia: string; // Fecha de vencimiento o vigencia de garantía (ej: 2027-11, Vigente, etc.)
  conforme: boolean; // Si está presente y en buen estado
  observaciones?: string;
}

export const BOTIQUIN_ITEMS_BASE: Omit<BotiquinItem, 'garantia' | 'conforme'>[] = [
  { nombre: 'Agua oxigenada' },
  { nombre: 'Alcohol' },
  { nombre: 'Algodón' },
  { nombre: 'Esparadrapo' },
  { nombre: 'Gasas' },
  { nombre: 'Jabón líquido' },
  { nombre: 'Medicamentos analgésicos o antipiréticos' },
  { nombre: 'Tijeras' },
  { nombre: 'Vendas' },
];

interface BotiquinModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: string; // JSON string
  onSave: (dataJson: string, isAllConforme: boolean) => void;
}

export const BotiquinModal: React.FC<BotiquinModalProps> = ({
  isOpen,
  onClose,
  initialData,
  onSave,
}) => {
  const getDefaultItems = (): BotiquinItem[] => {
    // Fecha sugerida por defecto: 2 años hacia adelante
    const defaultDate = new Date();
    defaultDate.setFullYear(defaultDate.getFullYear() + 2);
    const defaultGarantia = defaultDate.toISOString().substring(0, 7); // AAAA-MM

    return BOTIQUIN_ITEMS_BASE.map((item) => ({
      nombre: item.nombre,
      garantia: defaultGarantia,
      conforme: true,
      observaciones: '',
    }));
  };

  const [items, setItems] = useState<BotiquinItem[]>(getDefaultItems);

  useEffect(() => {
    if (initialData) {
      try {
        const parsed = JSON.parse(initialData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Fusionar con los 9 base por si faltara alguno
          const merged = BOTIQUIN_ITEMS_BASE.map((base) => {
            const found = parsed.find((p: BotiquinItem) => p.nombre.toLowerCase() === base.nombre.toLowerCase());
            return found || { nombre: base.nombre, garantia: '', conforme: true, observaciones: '' };
          });
          setItems(merged);
          return;
        }
      } catch (e) {
        console.error('Error parseando botiquinDetalle:', e);
      }
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleUpdateGarantia = (index: number, val: string) => {
    const updated = [...items];
    updated[index].garantia = val;
    setItems(updated);
  };

  const handleToggleConforme = (index: number) => {
    const updated = [...items];
    updated[index].conforme = !updated[index].conforme;
    setItems(updated);
  };

  const handleSetAllGarantia2Years = () => {
    const targetDate = new Date();
    targetDate.setFullYear(targetDate.getFullYear() + 2);
    const dateStr = targetDate.toISOString().substring(0, 7); // AAAA-MM

    const updated = items.map((it) => ({
      ...it,
      garantia: dateStr,
      conforme: true,
    }));
    setItems(updated);
  };

  const handleClearAll = () => {
    const updated = items.map((it) => ({
      ...it,
      garantia: '',
      conforme: false,
    }));
    setItems(updated);
  };

  const handleSave = () => {
    const isAllConforme = items.every((i) => i.conforme && i.garantia.trim().length > 0);
    const jsonStr = JSON.stringify(items);
    onSave(jsonStr, isAllConforme);
    onClose();
  };

  const totalConformes = items.filter((i) => i.conforme).length;
  const totalConGarantia = items.filter((i) => i.garantia.trim().length > 0).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <FocoModal onClose={onClose} label="Inspección del botiquín" />
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera del Modal */}
        <div className="bg-gradient-to-r from-red-600 via-red-700 to-rose-800 text-white p-4 sm:p-5 flex items-center justify-between shadow-sm">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center text-white shadow-inner">
              <span className="text-2xl font-bold leading-none">+</span>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-black bg-white text-red-700 uppercase tracking-wider">
                  ISO 9001:2015 · HSEQ
                </span>
                <span className="text-xs text-red-100 font-medium hidden sm:inline">
                  Elementos Mínimos Reglamentarios
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white tracking-tight mt-0.5">
                Inspección Detallada de Botiquín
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
            <span className="text-slate-600 font-medium">Estado actual:</span>
            <span
              className={`px-2 py-0.5 rounded-full font-bold text-[11px] flex items-center space-x-1 ${
                totalConformes === 9 && totalConGarantia === 9
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-amber-100 text-amber-800 border border-amber-300'
              }`}
            >
              {totalConformes === 9 && totalConGarantia === 9 ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>9/9 Insumos Completos con Garantía</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>{totalConformes}/9 Conformes · {totalConGarantia}/9 Con Garantía</span>
                </>
              )}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleSetAllGarantia2Years}
              className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-md font-medium text-[11px] transition flex items-center space-x-1 shadow-sm"
              title="Asigna fecha de vencimiento a 2 años y marca todos como conformes"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Vigencia Rápida (+2 Años)</span>
            </button>

            <button
              type="button"
              onClick={handleClearAll}
              className="px-2 py-1 bg-white hover:bg-red-50 border border-slate-300 hover:border-red-300 text-slate-500 hover:text-red-600 rounded-md text-[11px] transition flex items-center space-x-1"
              title="Limpiar fechas y conformidades"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Limpiar</span>
            </button>
          </div>
        </div>

        {/* Tabla Fidedigna según Formato Oficial (ELEMENTOS / Garantía) */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3">
          <p className="text-xs text-slate-500">
            Diligencie la fecha de vencimiento o vigencia de garantía de cada insumo reglamentario según el equipo de prevención y seguridad de la unidad:
          </p>

          <div className="border border-slate-300 rounded-xl overflow-x-auto shadow-sm">
            <table className="w-full min-w-[500px] border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-4 w-12 text-center border-r border-slate-200">#</th>
                  <th className="py-2.5 px-4 border-r border-slate-200">ELEMENTOS</th>
                  <th className="py-2.5 px-4 w-44 sm:w-56 text-center border-r border-slate-200">
                    Garantía (Vencimiento)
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
                      <td className="py-2.5 px-4 text-center font-mono text-[11px] text-slate-400 border-r border-slate-200">
                        {idx + 1}
                      </td>

                      {/* Nombre del Elemento */}
                      <td className="py-2.5 px-4 font-semibold text-slate-800 border-r border-slate-200">
                        <div className="flex items-center space-x-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              item.conforme ? 'bg-emerald-500' : 'bg-red-500'
                            }`}
                          />
                          <span>{item.nombre}</span>
                        </div>
                      </td>

                      {/* Columna Garantía */}
                      <td className="py-2 px-3 border-r border-slate-200">
                        <div className="relative flex items-center">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                          <input
                            type="text"
                            placeholder="Ej: 2027-10 o Vigente"
                            value={item.garantia}
                            onChange={(e) => handleUpdateGarantia(idx, e.target.value)}
                            className="w-full text-xs font-mono pl-8 pr-2 py-1.5 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500 transition"
                          />
                        </div>
                      </td>

                      {/* Estado Conforme / No Conforme */}
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleConforme(idx)}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold border transition ${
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

        {/* Pie del Modal con Guardar */}
        <div className="bg-slate-50 border-t border-slate-200 p-3 sm:px-5 flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500 hidden sm:block">
            El detalle quedará registrado y certificado en el acta oficial de entrega ISO 9001:2015.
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
              className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center space-x-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Guardar Detalle de Botiquín</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

