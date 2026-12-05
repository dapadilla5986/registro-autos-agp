'use client';

import React, { useState } from 'react';
import { CheckCircle2, XCircle, MinusCircle, FileText, Cpu, Wrench } from 'lucide-react';
import { BotiquinModal } from './BotiquinModal';
import { CajaHerramientasModal } from './CajaHerramientasModal';

export const DOCS_LIST = [
  { key: 'tarjetaPropiedad', label: 'Tarjeta de propiedad', isRisk: true },
  { key: 'soat', label: 'SOAT (Seguro obligatorio)', isRisk: true },
  { key: 'polizaTodoRiesgo', label: 'Póliza todo riesgo', isRisk: false },
  { key: 'tecnomecanica', label: 'Revisión técnico–mecánica', isRisk: true },
  { key: 'revisionGases', label: 'Revisión de gases', isRisk: true },
  { key: 'manualVehiculo', label: 'Manual del vehículo', isRisk: false },
  { key: 'picoPlacaSolidario', label: 'Pico y Placa Solidario', isRisk: false },
  { key: 'stickerSeguros', label: 'Sticker informativo seguros', isRisk: false },
];

export const CHIPS_LIST = [
  { key: 'chipPeaje', label: 'Chip de Peaje (Flypass/FacilPass)', isRisk: false },
  { key: 'chipGasolina', label: 'Chip de Gasolina (Terpel/Primax)', isRisk: false },
  { key: 'chipSatelital', label: 'Chip Satelital / GPS Flota', isRisk: true },
];

export const ELEMENTOS_LIST = [
  { key: 'cableReinicio', label: 'Cable de reinicio de batería', isRisk: false },
  { key: 'extintor', label: 'Extintor (Carga y vigencia al día)', isRisk: true },
  { key: 'gatoHidraulico', label: 'Gato hidráulico de capacidad', isRisk: false },
  { key: 'linterna', label: 'Linterna operativa', isRisk: false },
  { key: 'llantaRepuesto', label: 'Llanta de repuesto calibrada', isRisk: true },
  { key: 'botiquin', label: 'Botiquín reglamentario completo', isRisk: true },
  { key: 'cajaHerramientas', label: 'Caja de herramientas y equipo de carretera', isRisk: false },
];

/** Claves Entrega/Recibe de una lista: cada ítem se contesta dos veces (doble verificación). */
export const clavesDe = (lista: { key: string }[]) =>
  lista.flatMap((i) => [`${i.key}Entrega`, `${i.key}Recibe`]);

/** Cuántas casillas de la lista siguen sin contestar. */
export const pendientesDe = (lista: { key: string }[], valores: Record<string, string>) =>
  clavesDe(lista).filter((k) => !['OK', 'NOK', 'NA'].includes(valores[k])).length;

const TriStateButton: React.FC<{
  current?: string;
  onChange: (val: string) => void;
  labelRole: string;
  itemLabel: string;
}> = ({ current, onChange, labelRole, itemLabel }) => {
  const sinContestar = !current;
  return (
    <div className="flex items-center space-x-1" role="group" aria-label={`${itemLabel}, ${labelRole}`}>
      <span className={`text-[10px] font-semibold uppercase mr-1 w-11 text-right ${sinContestar ? 'text-amber-600' : 'text-slate-400'}`}>
        {labelRole}:
      </span>
      {(['OK', 'NOK', 'NA'] as const).map((val) => {
        const isSelected = current === val;
        let colorClasses = sinContestar
          ? 'bg-white text-slate-600 hover:bg-slate-100 border-amber-300 border-dashed'
          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border-slate-200';
        if (isSelected) {
          if (val === 'OK') colorClasses = 'bg-emerald-600 text-white border-emerald-600 shadow-sm';
          else if (val === 'NOK') colorClasses = 'bg-red-600 text-white border-red-600 shadow-sm';
          else colorClasses = 'bg-slate-700 text-white border-slate-700 shadow-sm';
        }

        return (
          <button
            key={val}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(val)}
            className={`tri px-2 py-0.5 text-[11px] font-bold rounded border transition ${colorClasses}`}
          >
            {val}
          </button>
        );
      })}
    </div>
  );
};

/** Cabecera de sección: título, cuántas casillas faltan y "Todo OK" (sigue siendo editable). */
const CabeceraSeccion: React.FC<{
  icon: React.ReactNode;
  titulo: string;
  pendientes: number;
  total: number;
  onTodoOk: () => void;
  id: string;
}> = ({ icon, titulo, pendientes, total, onTodoOk, id }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3" id={id}>
    <div className="flex items-center space-x-2 min-w-0">
      {icon}
      <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">{titulo}</h3>
    </div>
    <div className="flex items-center gap-2">
      <span
        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
          pendientes === 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
        }`}
        aria-live="polite"
      >
        {pendientes === 0 ? 'Completo' : `${pendientes} de ${total} sin marcar`}
      </span>
      <button
        type="button"
        onClick={onTodoOk}
        className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
        title="Marca OK en Entrega y Recibe de toda la sección. Cada ítem se puede cambiar después."
      >
        Todo OK
      </button>
    </div>
  </div>
);

export const ChecklistSection: React.FC<{
  documentos: Record<string, string>;
  chips: Record<string, string>;
  elementos: Record<string, string>;
  onChangeDocumentos: (k: string, v: string) => void;
  onChangeChips: (k: string, v: string) => void;
  onChangeElementos: (k: string, v: string) => void;
}> = ({
  documentos,
  chips,
  elementos,
  onChangeDocumentos,
  onChangeChips,
  onChangeElementos,
}) => {
  const [isBotiquinModalOpen, setIsBotiquinModalOpen] = useState(false);
  const [isCajaModalOpen, setIsCajaModalOpen] = useState(false);
  const docsList = DOCS_LIST;
  const chipsList = CHIPS_LIST;
  const elementosList = ELEMENTOS_LIST;
  const todoOk = (lista: { key: string }[], set: (k: string, v: string) => void) =>
    clavesDe(lista).forEach((k) => set(k, 'OK'));

  return (
    <div className="space-y-6">
      {/* 1. DOCUMENTOS OBLIGATORIOS */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
        <CabeceraSeccion
          id="seccion-documentos"
          icon={<FileText className="w-4 h-4 text-blue-600" />}
          titulo="1. Documentos obligatorios"
          pendientes={pendientesDe(docsList, documentos)}
          total={docsList.length * 2}
          onTodoOk={() => todoOk(docsList, onChangeDocumentos)}
        />

        <div className="grid grid-cols-1 min-[1400px]:grid-cols-2 gap-3">
          {docsList.map((doc) => {
            const eKey = `${doc.key}Entrega`;
            const rKey = `${doc.key}Recibe`;
            const isNok = documentos[eKey] === 'NOK' || documentos[rKey] === 'NOK';

            return (
              <div
                key={doc.key}
                className={`p-2.5 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition ${
                  isNok && doc.isRisk
                    ? 'bg-red-50 border-red-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center space-x-1.5">
                  <span className={`w-2 h-2 rounded-full ${doc.isRisk ? 'bg-amber-500' : 'bg-slate-400'}`} />
                  <span className="font-semibold text-slate-800">{doc.label}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
                  <TriStateButton
                    current={documentos[eKey]}
                    itemLabel={doc.label}
                    onChange={(val) => onChangeDocumentos(eKey, val)}
                    labelRole="Entrega"
                  />
                  <TriStateButton
                    current={documentos[rKey]}
                    itemLabel={doc.label}
                    onChange={(val) => onChangeDocumentos(rKey, val)}
                    labelRole="Recibe"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <label htmlFor="obs-documentos" className="text-xs font-semibold text-slate-600 block mb-1">
            Observaciones de Documentos:
          </label>
          <input
            id="obs-documentos"
            type="text"
            placeholder="Anotaciones sobre vigencias, pólizas, fotocopias autorizadas..."
            value={documentos.observaciones || ''}
            onChange={(e) => onChangeDocumentos('observaciones', e.target.value)}
            className="w-full text-xs px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* 2. REVISIÓN DE CHIPS */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
        <CabeceraSeccion
          id="seccion-chips"
          icon={<Cpu className="w-4 h-4 text-blue-600" />}
          titulo="2. Chips y telemetría"
          pendientes={pendientesDe(chipsList, chips)}
          total={chipsList.length * 2}
          onTodoOk={() => todoOk(chipsList, onChangeChips)}
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {chipsList.map((chip) => {
            const eKey = `${chip.key}Entrega`;
            const rKey = `${chip.key}Recibe`;

            return (
              <div
                key={chip.key}
                className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-2"
              >
                <div className="font-semibold text-slate-800">{chip.label}</div>
                <div className="flex flex-col space-y-1.5">
                  <TriStateButton
                    current={chips[eKey]}
                    itemLabel={chip.label}
                    onChange={(val) => onChangeChips(eKey, val)}
                    labelRole="Entrega"
                  />
                  <TriStateButton
                    current={chips[rKey]}
                    itemLabel={chip.label}
                    onChange={(val) => onChangeChips(rKey, val)}
                    labelRole="Recibe"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. ELEMENTOS MÍNIMOS DE CARRETERA */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
        <CabeceraSeccion
          id="seccion-elementos"
          icon={<Wrench className="w-4 h-4 text-blue-600" />}
          titulo="3. Elementos mínimos (kit de carretera)"
          pendientes={pendientesDe(elementosList, elementos)}
          total={elementosList.length * 2}
          onTodoOk={() => todoOk(elementosList, onChangeElementos)}
        />

        <div className="grid grid-cols-1 min-[1400px]:grid-cols-2 gap-3">
          {elementosList.map((elem) => {
            const eKey = `${elem.key}Entrega`;
            const rKey = `${elem.key}Recibe`;
            const isNok = elementos[eKey] === 'NOK' || elementos[rKey] === 'NOK';

            return (
              <div
                key={elem.key}
                className={`p-2.5 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition ${
                  isNok && elem.isRisk
                    ? 'bg-red-50 border-red-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex flex-col space-y-1">
                  <div className="flex items-center space-x-1.5">
                    <span className={`w-2 h-2 rounded-full ${elem.isRisk ? 'bg-amber-500' : 'bg-slate-400'}`} />
                    <span className="font-semibold text-slate-800">{elem.label}</span>
                  </div>
                  {elem.key === 'botiquin' && (
                    <div className="flex items-center space-x-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setIsBotiquinModalOpen(true)}
                        className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition shadow-2xs cursor-pointer"
                        title="Abrir formulario detallado de insumos y garantías del botiquín"
                      >
                        <span className="w-3.5 h-3.5 rounded-full bg-red-600 text-white flex items-center justify-center font-bold text-[10px] leading-none">+</span>
                        <span>
                          {elementos.botiquinDetalle
                            ? 'Ver / Editar Garantías (9 ítems)'
                            : 'Inspeccionar Garantías (9 ítems)'}
                        </span>
                      </button>

                      {elementos.botiquinDetalle && (
                        <span className="text-[10px] text-emerald-700 font-semibold flex items-center space-x-0.5">
                          <span>✓ Detalle registrado</span>
                        </span>
                      )}
                    </div>
                  )}

                  {elem.key === 'cajaHerramientas' && (
                    <div className="flex items-center space-x-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setIsCajaModalOpen(true)}
                        className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition shadow-2xs cursor-pointer"
                        title="Abrir formulario detallado de herramientas y equipo de carretera"
                      >
                        <Wrench className="w-3.5 h-3.5 text-blue-600" />
                        <span>
                          {elementos.cajaHerramientasDetalle
                            ? 'Ver / Editar Herramientas (14 ítems)'
                            : 'Inspeccionar Herramientas (14 ítems)'}
                        </span>
                      </button>

                      {elementos.cajaHerramientasDetalle && (
                        <span className="text-[10px] text-emerald-700 font-semibold flex items-center space-x-0.5">
                          <span>✓ Detalle registrado</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
                  <TriStateButton
                    current={elementos[eKey]}
                    itemLabel={elem.label}
                    onChange={(val) => onChangeElementos(eKey, val)}
                    labelRole="Entrega"
                  />
                  <TriStateButton
                    current={elementos[rKey]}
                    itemLabel={elem.label}
                    onChange={(val) => onChangeElementos(rKey, val)}
                    labelRole="Recibe"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <label htmlFor="obs-elementos" className="text-xs font-semibold text-slate-600 block mb-1">
            Observaciones de Elementos:
          </label>
          <input
            id="obs-elementos"
            type="text"
            placeholder="Anotaciones sobre estado de botiquín, fecha del extintor, herramientas..."
            value={elementos.observaciones || ''}
            onChange={(e) => onChangeElementos('observaciones', e.target.value)}
            className="w-full text-xs px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Popup / Modal de Inspección Detallada de Botiquín */}
      <BotiquinModal
        isOpen={isBotiquinModalOpen}
        onClose={() => setIsBotiquinModalOpen(false)}
        initialData={elementos.botiquinDetalle}
        onSave={(dataJson, isAllConforme) => {
          onChangeElementos('botiquinDetalle', dataJson);
          if (isAllConforme) {
            onChangeElementos('botiquinEntrega', 'OK');
            onChangeElementos('botiquinRecibe', 'OK');
          }
        }}
      />

      {/* Popup / Modal de Inspección de Caja de Herramientas */}
      <CajaHerramientasModal
        isOpen={isCajaModalOpen}
        onClose={() => setIsCajaModalOpen(false)}
        initialData={elementos.cajaHerramientasDetalle}
        onSave={(dataJson, isAllConforme) => {
          onChangeElementos('cajaHerramientasDetalle', dataJson);
          if (isAllConforme) {
            onChangeElementos('cajaHerramientasEntrega', 'OK');
            onChangeElementos('cajaHerramientasRecibe', 'OK');
          }
        }}
      />
    </div>
  );
};
