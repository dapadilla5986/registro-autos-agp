'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, ArrowLeft, Shield, CheckCircle } from 'lucide-react';
import Link from 'next/link';

interface VehiculoQR {
  placa: string;
  marca: string;
  modelo: string;
  clase: string;
  tipoPlantilla: string;
  qrToken: string;
  qrDataUrl?: string;
}

export default function ImprimirQRPage() {
  const [vehiculos, setVehiculos] = useState<VehiculoQR[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadQRs() {
      try {
        const res = await fetch('/api/vehiculos').then((r) => r.json());
        if (res.success && res.vehiculos) {
          const conQRs: VehiculoQR[] = await Promise.all(
            res.vehiculos.map(async (v: any) => {
              const url = await QRCode.toDataURL(v.qrToken, {
                width: 350,
                margin: 2,
                color: { dark: '#0A2540', light: '#FFFFFF' },
              });
              return { ...v, qrDataUrl: url };
            })
          );
          setVehiculos(conQRs);
        }
      } catch (err) {
        console.error('Error generando QRs:', err);
      } finally {
        setLoading(false);
      }
    }
    loadQRs();
  }, []);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-slate-100 p-4 sm:p-8 text-slate-900 print:bg-white print:p-0">
      {/* Barra de Controles (oculta al imprimir) */}
      <div className="max-w-5xl mx-auto mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 print:hidden">
        <Link
          href="/tablero"
          className="flex items-center space-x-2 text-xs font-bold text-slate-700 hover:text-blue-600 bg-white px-3 py-2 rounded-lg border border-slate-300 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al Tablero Principal</span>
        </Link>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-medium hidden md:inline">
            Formato listo para impresión térmica o plastificado en parabrisas
          </span>
          <button
            onClick={handlePrint}
            className="flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-sm w-full sm:w-auto justify-center"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir Tarjetas QR</span>
          </button>
        </div>
      </div>

      {/* Hoja de Impresión */}
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 print:border-none print:shadow-none">
          <div className="text-center border-b border-slate-200 pb-4 mb-6">
            <h1 className="text-lg font-black tracking-tight text-slate-900 uppercase">
              Tarjetas Oficiales de Identificación Vehicular por Código QR
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              AGP Representaciones S.A.S. · Sistema de Calidad ISO 9001:2015 · Ubicar en extremo interior derecho del parabrisas
            </p>
          </div>

          {loading ? (
            <div className="text-center py-12 text-slate-400 text-xs">
              Generando códigos QR de alta resolución...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-2">
              {vehiculos.map((v) => (
                <div
                  key={v.placa}
                  className="border-2 border-dashed border-slate-400 rounded-xl p-5 flex flex-col justify-between bg-white relative break-inside-avoid shadow-sm print:shadow-none"
                >
                  {/* Encabezado de la Tarjeta */}
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        AGP REPRESENTACIONES S.A.S.
                      </div>
                      <div className="text-xl font-black font-mono text-slate-900">
                        {v.placa}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-900 text-[10px] font-bold font-mono">
                        {v.tipoPlantilla}
                      </span>
                      <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
                        {v.marca} {v.modelo}
                      </div>
                    </div>
                  </div>

                  {/* Cuerpo con QR grande */}
                  <div className="py-4 flex flex-col items-center justify-center">
                    {v.qrDataUrl && (
                      <img
                        src={v.qrDataUrl}
                        alt={`QR ${v.placa}`}
                        className="w-48 h-48 object-contain"
                      />
                    )}
                    <span className="font-mono text-xs font-bold text-slate-800 tracking-wider mt-2">
                      {v.qrToken}
                    </span>
                  </div>

                  {/* Pie con advertencia de control */}
                  <div className="border-t border-slate-200 pt-2 text-[9px] text-slate-500 flex items-center justify-between">
                    <span>Válido para Entrega/Recepción y Asignación</span>
                    <span className="font-semibold text-slate-700">ISO 9001:2015</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

