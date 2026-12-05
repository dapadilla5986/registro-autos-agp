'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, QrCode, Camera, Check, Car, CameraOff } from 'lucide-react';
import { FocoModal } from '@/components/FocoModal';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (qrToken: string) => void;
  vehiculos?: Array<{
    placa: string;
    marca: string;
    modelo: string;
    tipoPlantilla: string;
    qrToken: string;
  }>;
}

type EstadoCamara = 'iniciando' | 'activa' | 'denegada' | 'sin-camara' | 'error';

const ID_VISOR = 'agp-visor-qr';

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  isOpen,
  onClose,
  onScan,
  vehiculos = [],
}) => {
  const [manualToken, setManualToken] = useState('');
  const [estado, setEstado] = useState<EstadoCamara>('iniciando');
  const [aviso, setAviso] = useState('');
  const lector = useRef<any>(null);
  const yaLeido = useRef(false);
  const vehiculosRef = useRef(vehiculos);
  vehiculosRef.current = vehiculos;
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  /** Convierte lo leído (token, placa o URL con ?token=) en el token QR de un vehículo de la flota. */
  const resolver = (texto: string): string | null => {
    let t = texto.trim();
    try {
      const u = new URL(t);
      t = u.searchParams.get('token') || u.searchParams.get('qr') || u.searchParams.get('placa') || u.pathname.split('/').filter(Boolean).pop() || t;
    } catch {}
    const norm = t.toUpperCase().replace(/\s+/g, '');
    const sinGuion = norm.replace(/-/g, '');
    const v = vehiculosRef.current.find(
      (x) =>
        x.qrToken.toUpperCase() === norm ||
        x.placa.toUpperCase() === norm ||
        x.placa.toUpperCase().replace(/-/g, '') === sinGuion
    );
    return v ? v.qrToken : null;
  };

  const detener = async () => {
    const l = lector.current;
    lector.current = null;
    if (!l) return;
    try {
      if (l.isScanning) await l.stop();
      l.clear();
    } catch {}
  };

  useEffect(() => {
    if (!isOpen) return;
    let cancelado = false;
    yaLeido.current = false;
    setEstado('iniciando');
    setAviso('');

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setEstado('sin-camara');
        return;
      }
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (cancelado) return;
        const l = new Html5Qrcode(ID_VISOR, { verbose: false });
        lector.current = l;
        await l.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: (w: number, h: number) => {
              const lado = Math.floor(Math.min(w, h) * 0.7);
              return { width: lado, height: lado };
            },
          },
          (texto: string) => {
            if (yaLeido.current) return;
            const token = resolver(texto);
            if (!token) {
              setAviso(`El código leído no corresponde a ningún vehículo de la flota (${texto.slice(0, 40)}).`);
              return;
            }
            yaLeido.current = true;
            detener().finally(() => {
              onScanRef.current(token);
              onCloseRef.current();
            });
          },
          () => {}
        );
        if (cancelado) {
          detener();
          return;
        }
        setEstado('activa');
      } catch (err: any) {
        if (cancelado) return;
        const nombre = String(err?.name || err || '');
        if (/NotAllowed|Permission/i.test(nombre)) setEstado('denegada');
        else if (/NotFound|Overconstrained|DevicesNotFound|Requested device/i.test(nombre)) setEstado('sin-camara');
        else setEstado('error');
      }
    })();

    return () => {
      cancelado = true;
      detener();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSelect = (token: string) => {
    detener();
    onScan(token);
    onClose();
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualToken.trim()) return;
    const token = resolver(manualToken);
    if (!token) {
      setAviso(`No hay ningún vehículo con la placa o el código "${manualToken.trim()}".`);
      return;
    }
    handleSelect(token);
  };

  const mensajeCamara: Record<Exclude<EstadoCamara, 'activa'>, string> = {
    iniciando: 'Abriendo la cámara…',
    denegada:
      'El navegador no tiene permiso para usar la cámara. Actívalo en la configuración del sitio, o elige el vehículo de la lista.',
    'sin-camara': 'Este equipo no tiene cámara disponible. Elige el vehículo de la lista o escribe la placa.',
    error: 'No se pudo abrir la cámara. Elige el vehículo de la lista o escribe la placa.',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4 animate-fadeIn">
      <FocoModal onClose={onClose} label="Escáner QR de vehículos" />
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-hidden flex flex-col">
        {/* Cabecera */}
        <div className="bg-[#0A2540] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5">
            <QrCode className="w-5 h-5 text-blue-400" />
            <h3 className="font-bold text-sm text-white">Escanear QR del vehículo</h3>
          </div>
          <button aria-label="Cerrar" onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <p className="text-xs text-slate-600">
            Apunta la cámara trasera al QR pegado en el parabrisas. Si no hay cámara, elige la unidad de la lista o escribe la placa.
          </p>

          {/* Visor real de la cámara (html5-qrcode) */}
          <div className="relative w-full aspect-[4/3] max-h-72 bg-slate-900 rounded-xl overflow-hidden border border-slate-700">
            <div id={ID_VISOR} className="visor-qr absolute inset-0" />
            {estado !== 'activa' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center" role="status">
                {estado === 'iniciando' ? (
                  <Camera className="w-8 h-8 text-blue-400/80 animate-pulse" />
                ) : (
                  <CameraOff className="w-8 h-8 text-slate-400" />
                )}
                <p className="text-xs text-slate-300 max-w-xs">{mensajeCamara[estado]}</p>
              </div>
            )}
          </div>

          {aviso && (
            <p role="alert" className="text-xs p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900">
              {aviso}
            </p>
          )}

          {/* Lista de la flota como respaldo */}
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">Unidades de la flota:</p>
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {vehiculos.map((v) => (
                <button
                  key={v.placa}
                  onClick={() => handleSelect(v.qrToken)}
                  className="w-full flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 text-left transition group"
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <div className="p-1.5 rounded-md bg-slate-100 group-hover:bg-blue-600 group-hover:text-white transition text-slate-700 shrink-0">
                      <Car className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 group-hover:text-blue-700 truncate">
                        {v.placa} · {v.marca} {v.modelo}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono truncate">{v.tipoPlantilla}</div>
                    </div>
                  </div>
                  <Check className="w-4 h-4 text-blue-600 opacity-0 group-hover:opacity-100 transition shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {/* Ingreso manual por placa o código */}
          <form onSubmit={handleManualSubmit} className="pt-2 border-t border-slate-100">
            <label htmlFor="qr-manual" className="text-xs font-bold text-slate-700 block mb-1">
              Escribir la placa
            </label>
            <div className="flex gap-2">
              <input
                id="qr-manual"
                type="text"
                placeholder="Ej: ABC-123"
                autoComplete="off"
                value={manualToken}
                onChange={(e) => {
                  setManualToken(e.target.value);
                  setAviso('');
                }}
                className="min-w-0 flex-1 text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono uppercase"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-sm shrink-0"
              >
                Buscar
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
