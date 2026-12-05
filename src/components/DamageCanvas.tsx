'use client';

import React, { useState, useRef } from 'react';
import { DAMAGE_DEFINITIONS, DamageCode } from '@/lib/agents/types';
import { Plus, Trash2, AlertCircle, Info, Sparkles } from 'lucide-react';

export interface DamageMarker {
  id: string;
  tipoCodigo: DamageCode;
  coordX: number; // Porcentaje 0 a 100
  coordY: number; // Porcentaje 0 a 100
  vista: 'VISTA_1' | 'VISTA_2';
  descripcion?: string;
  severidad?: 'LEVE' | 'MODERADO' | 'GRAVE';
  esPreexistente?: boolean;
}

interface DamageCanvasProps {
  tipoPlantilla: string; // AUTOMOVIL, KANGOO, PLATON, FURGON, CARPA
  danosExistentes?: DamageMarker[];
  danosNuevos: DamageMarker[];
  onAddDano: (dano: DamageMarker) => void;
  onRemoveDano: (id: string) => void;
}

export const DamageCanvas: React.FC<DamageCanvasProps> = ({
  tipoPlantilla,
  danosExistentes = [],
  danosNuevos = [],
  onAddDano,
  onRemoveDano,
}) => {
  const [activeVista, setActiveVista] = useState<'VISTA_1' | 'VISTA_2'>('VISTA_1');
  const [selectedDamageCode, setSelectedDamageCode] = useState<DamageCode>('R');
  const [damageNotes, setDamageNotes] = useState('');
  const [pendingCoords, setPendingCoords] = useState<{ x: number; y: number } | null>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);

  // Mapeo de vistas
  const viewsMap: Record<string, { v1: string; v2: string; label1: string; label2: string }> = {
    AUTOMOVIL: {
      v1: '/assets/vehicles/automovil_view1.webp',
      v2: '/assets/vehicles/automovil_view2.webp',
      label1: 'Vistas Frontal, Trasera y Techo',
      label2: 'Vistas Laterales Izquierda y Derecha',
    },
    KANGOO: {
      v1: '/assets/vehicles/kangoo_view1.webp',
      v2: '/assets/vehicles/kangoo_view2.webp',
      label1: 'Vistas Frontal, Trasera y Techo',
      label2: 'Vistas Laterales y Compartimiento',
    },
    PLATON: {
      v1: '/assets/vehicles/platon_view1.webp',
      v2: '/assets/vehicles/platon_view2.webp',
      label1: 'Vistas Frontal, Trasera y Cabina',
      label2: 'Vistas Laterales y Platón de Carga',
    },
    FURGON: {
      v1: '/assets/vehicles/furgon_view1.webp',
      v2: '/assets/vehicles/furgon_view2.webp',
      label1: 'Vistas Frontal y Trasera de Furgón',
      label2: 'Vistas Laterales de Cabina y Caja',
    },
    CARPA: {
      v1: '/assets/vehicles/carpa_view1.webp',
      v2: '/assets/vehicles/carpa_view2.webp',
      label1: 'Vistas Frontal y Estacas Traseras',
      label2: 'Vistas Laterales de Carpa y Chasis',
    },
  };

  const currentView = viewsMap[tipoPlantilla] || viewsMap.AUTOMOVIL;
  const currentImageUrl = activeVista === 'VISTA_1' ? currentView.v1 : currentView.v2;

  // Filtrar marcadores para la vista actual
  const allDanosVista = [
    ...danosExistentes.map((d) => ({ ...d, esPreexistente: true })),
    ...danosNuevos.map((d) => ({ ...d, esPreexistente: false })),
  ].filter((d) => d.vista === activeVista);

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!imageContainerRef.current) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    setPendingCoords({ x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) });
  };

  const handleConfirmPin = () => {
    if (!pendingCoords) return;
    const def = DAMAGE_DEFINITIONS[selectedDamageCode];

    const nuevo: DamageMarker = {
      id: `dano-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      tipoCodigo: selectedDamageCode,
      coordX: pendingCoords.x,
      coordY: pendingCoords.y,
      vista: activeVista,
      descripcion: damageNotes.trim() || def.label,
      severidad: def.defaultSeverity,
      esPreexistente: false,
    };

    onAddDano(nuevo);
    setPendingCoords(null);
    setDamageNotes('');
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
      {/* Encabezado y Selector de Vistas */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-bold text-slate-800 flex items-center space-x-2">
            <span>Inspección Exterior 360° (Nomenclatura Oficial V4.00)</span>
            <span className="text-xs font-semibold px-2 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-200">
              {tipoPlantilla}
            </span>
          </h3>
          <p className="text-xs text-slate-500">
            Elige el tipo de daño y toca la silueta donde está. En el celular puedes deslizar la silueta a los lados para verla más grande.
          </p>
        </div>

        {/* Botones de alternancia de vista */}
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
          <button
            type="button"
            onClick={() => {
              setActiveVista('VISTA_1');
              setPendingCoords(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition ${
              activeVista === 'VISTA_1'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Vista 1: Frontal / Techo
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveVista('VISTA_2');
              setPendingCoords(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition ${
              activeVista === 'VISTA_2'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Vista 2: Laterales / Caja
          </button>
        </div>
      </div>

      {/* Selector Rápido de Nomenclatura oficial */}
      <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
        <p className="text-xs font-semibold text-slate-700 block mb-2" id="tipo-dano-titulo">
          Selecciona el tipo de condición a estampar:
        </p>
        <div role="radiogroup" aria-labelledby="tipo-dano-titulo" className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
          {(Object.keys(DAMAGE_DEFINITIONS) as DamageCode[]).map((code) => {
            const def = DAMAGE_DEFINITIONS[code];
            const isSelected = selectedDamageCode === code;
            return (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedDamageCode(code)}
                className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition text-left ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`w-5 h-5 flex items-center justify-center rounded text-[11px] font-black font-mono ${
                    isSelected ? 'bg-white text-blue-600' : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  {code}
                </span>
                <span className="truncate">{def.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Contenedor del Lienzo Gráfico 2D */}
      <div className="lienzo-blanco relative border border-slate-200 rounded-xl overflow-hidden bg-slate-100 flex flex-col select-none">
        <div className="lienzo-scroll w-full overflow-x-auto overscroll-x-contain">
        <div
          ref={imageContainerRef}
          onClick={handleImageClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setPendingCoords({ x: 50, y: 50 });
            }
          }}
          tabIndex={0}
          role="button"
          aria-label={`Silueta ${activeVista === 'VISTA_1' ? 'vista 1' : 'vista 2'} del vehículo. Toca donde está el daño; con el teclado, Enter marca el centro.`}
          className="lienzo-silueta relative w-full max-w-3xl mx-auto cursor-crosshair group focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
        >
          {/* Imagen de la silueta del vehículo */}
          <img
            src={currentImageUrl}
            alt={`Vista ${activeVista} - ${tipoPlantilla}`}
            className="w-full h-auto object-contain block mx-auto py-2"
          />

          {/* Pines estampados existentes y nuevos */}
          {allDanosVista.map((dano) => {
            const isPre = dano.esPreexistente;
            return (
              <div
                key={dano.id}
                style={{ left: `${dano.coordX}%`, top: `${dano.coordY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 group/pin z-10"
                title={`${dano.tipoCodigo} - ${dano.descripcion || ''} (${isPre ? 'Preexistente' : 'Nuevo'})`}
                role="img"
                aria-label={`${DAMAGE_DEFINITIONS[dano.tipoCodigo]?.label || dano.tipoCodigo}${dano.descripcion ? `: ${dano.descripcion}` : ''}, ${isPre ? 'preexistente' : 'nuevo'}`}
              >
                <div
                  className={`pin-dano w-6 h-6 rounded-full flex items-center justify-center text-xs font-black font-mono shadow-md border transition transform hover:scale-125 ${
                    isPre
                      ? 'bg-amber-500 text-white border-amber-300 ring-2 ring-amber-400/40'
                      : 'bg-red-600 text-white border-white ring-2 ring-red-500/50'
                  }`}
                >
                  {dano.tipoCodigo}
                </div>

                {/* Tooltip flotante al pasar el mouse */}
                <div className="hidden group-hover/pin:flex absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 bg-slate-900 text-white text-[11px] py-1 px-2 rounded whitespace-nowrap z-20 shadow-lg flex-col items-center pointer-events-none">
                  <span className="font-bold">
                    {dano.tipoCodigo} · {DAMAGE_DEFINITIONS[dano.tipoCodigo]?.label} ({isPre ? 'Histórico' : 'Nuevo'})
                  </span>
                  {dano.descripcion && <span className="text-slate-300 text-[10px]">{dano.descripcion}</span>}
                </div>
              </div>
            );
          })}

          {/* Pin flotante provisional esperando confirmación */}
          {pendingCoords && (
            <div
              style={{ left: `${pendingCoords.x}%`, top: `${pendingCoords.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
            >
              <div className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold font-mono text-xs flex items-center justify-center border-2 border-white shadow-xl animate-bounce">
                {selectedDamageCode}
              </div>
            </div>
          )}
        </div>
        </div>

        {/* Modal/Banner de confirmación cuando se hace clic */}
        {pendingCoords && (
          <div className="w-full bg-blue-50 border-t border-blue-200 p-3 flex flex-col sm:flex-row items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-center space-x-2 text-xs text-blue-900 w-full sm:w-auto">
              <span className="w-6 h-6 rounded bg-blue-600 text-white font-bold flex items-center justify-center font-mono">
                {selectedDamageCode}
              </span>
              <span className="font-semibold">
                Nuevo punto en ({pendingCoords.x}%, {pendingCoords.y}%):
              </span>
              <input
                type="text"
                placeholder="Observación específica (opcional)..."
                value={damageNotes}
                onChange={(e) => setDamageNotes(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirmPin();
                }}
                className="px-2.5 py-1 text-xs border border-blue-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 flex-1 sm:w-64"
                autoFocus
              />
            </div>
            <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => setPendingCoords(null)}
                className="px-3 py-1 text-xs font-medium text-slate-600 hover:text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-50 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmPin}
                className="px-3 py-1 text-xs font-bold text-white bg-blue-600 rounded hover:bg-blue-700 shadow-sm transition flex items-center space-x-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Confirmar Marca</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Convención Gráfica y Resumen de Daños */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
        {/* Banner de convención oficial extraído del XLSX */}
        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
          <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700 mb-2">
            <Info className="w-3.5 h-3.5 text-blue-600" />
            <span>Guía de Nomenclatura ISO (Formato V4.00)</span>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-slate-600">
            <div><strong className="text-red-600">R</strong> = Rayón superficial</div>
            <div><strong className="text-red-600">G</strong> = Golpe de carrocería</div>
            <div><strong className="text-red-600">A</strong> = Abolladura / Sumido</div>
            <div><strong className="text-red-600">T</strong> = Roto (vidrio/farola)</div>
            <div><strong className="text-red-600">M</strong> = Manchado</div>
            <div><strong className="text-red-600">PS</strong> = Pintura salteada</div>
            <div><strong className="text-red-600">O</strong> = Otro no tipificado</div>
          </div>
        </div>

        {/* Lista de Daños Nuevos de esta sesión */}
        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-2">
            <span>Afectaciones Registradas en esta Entrega ({danosNuevos.length})</span>
            {danosNuevos.length > 0 && (
              <span className="text-[10px] font-semibold text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                Requiere validación dual
              </span>
            )}
          </div>

          {danosNuevos.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-2">
              Sin nuevas afectaciones marcadas. La carrocería se encuentra en el mismo estado documentado.
            </p>
          ) : (
            <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1">
              {danosNuevos.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                >
                  <div className="flex items-center space-x-2">
                    <span className="w-5 h-5 rounded bg-red-600 text-white font-bold font-mono text-[10px] flex items-center justify-center">
                      {d.tipoCodigo}
                    </span>
                    <span className="font-medium text-slate-800">
                      {DAMAGE_DEFINITIONS[d.tipoCodigo]?.label} ({d.vista})
                    </span>
                    {d.descripcion && (
                      <span className="text-slate-500 text-[11px] truncate max-w-[120px] sm:max-w-[180px]">
                        - {d.descripcion}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveDano(d.id)}
                    className="text-slate-400 hover:text-red-600 p-1 transition"
                    title="Eliminar marca"
                    aria-label={`Eliminar marca ${d.tipoCodigo}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

