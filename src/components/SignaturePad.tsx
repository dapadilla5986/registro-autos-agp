'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { PenTool, RotateCcw, Check } from 'lucide-react';

interface SignaturePadProps {
  label: string;
  signatoryName: string;
  initialSignature?: string;
  onSaveSignature: (dataUrl: string) => void;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({
  label,
  signatoryName,
  initialSignature = '',
  onSaveSignature,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDrawingRef = useRef(false);
  const hasSignedRef = useRef(Boolean(initialSignature));
  const [hasSigned, setHasSigned] = useState(Boolean(initialSignature));

  // Inicializar o redimensionar el canvas manteniendo resolución nítida (1:1 con DPI)
  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const width = Math.floor(rect.width);
    const height = Math.floor(rect.height || 120);

    if (width === 0) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

    // Solo redimensionar si las dimensiones cambiaron
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      // Guardar contenido previo si existe
      let previousData: string | null = null;
      if (hasSignedRef.current) {
        try {
          previousData = canvas.toDataURL('image/png');
        } catch {}
      }

      canvas.width = width * dpr;
      canvas.height = height * dpr;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
        ctx.strokeStyle = '#0A2540';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Restaurar dibujo previo o inicial
        const sourceToDraw = previousData || initialSignature;
        if (sourceToDraw) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            ctx.drawImage(img, 0, 0, width, height);
            hasSignedRef.current = true;
            setHasSigned(true);
          };
          img.src = sourceToDraw;
        }
      }
    }
  }, [initialSignature]);

  useEffect(() => {
    setupCanvas();

    const handleResize = () => {
      setupCanvas();
    };

    window.addEventListener('resize', handleResize);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      ro = new ResizeObserver(() => {
        setupCanvas();
      });
      ro.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      if (ro) ro.disconnect();
    };
  }, [setupCanvas]);

  // Manejo unificado de dibujo con Pointer Events (Touch, Mouse, Stylus/Lápiz)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.strokeStyle = '#0A2540';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(x, y);
    // Trazar punto inmediato por si el usuario solo hace un clic/toque
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();

    isDrawingRef.current = true;
    hasSignedRef.current = true;
    setHasSigned(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    const canvas = canvasRef.current;
    if (canvas && hasSignedRef.current) {
      const dataUrl = canvas.toDataURL('image/png');
      onSaveSignature(dataUrl);
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    handlePointerUp(e);
  };

  // Limpiar firma
  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();

    isDrawingRef.current = false;
    hasSignedRef.current = false;
    setHasSigned(false);
    onSaveSignature('');
  };

  // Si el formulario se reinicia desde fuera (firma vacía), limpiar también el lienzo
  const prevInicial = useRef(initialSignature);
  useEffect(() => {
    if (prevInicial.current && !initialSignature && hasSignedRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
      hasSignedRef.current = false;
      setHasSigned(false);
    }
    prevInicial.current = initialSignature;
  }, [initialSignature]);

  return (
    <div ref={containerRef} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <div className="truncate pr-2">
          <span className="font-bold text-slate-800">{label}:</span>
          <span className="text-slate-600 ml-1.5 font-medium">{signatoryName || 'Sin asignar'}</span>
        </div>
        {hasSigned ? (
          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 flex items-center space-x-1 shrink-0">
            <Check className="w-3 h-3" />
            <span>Firmado</span>
          </span>
        ) : (
          <span className="text-[10px] font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 flex items-center space-x-1 shrink-0">
            <PenTool className="w-3 h-3" />
            <span>Pendiente</span>
          </span>
        )}
      </div>

      <div className="lienzo-blanco relative border-2 border-dashed border-slate-300 rounded-lg bg-white overflow-hidden shadow-inner">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${label}${hasSigned ? ': firmado' : ': pendiente'}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          style={{ touchAction: 'none' }}
          className="w-full h-28 cursor-crosshair block select-none"
        />

        {/* Guía visual de firma en la base */}
        <div className="absolute bottom-6 left-6 right-6 border-b border-dashed border-slate-200 pointer-events-none" />

        {!hasSigned && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-300 text-xs font-mono select-none px-4 text-center">
            Firme aquí
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-[11px] text-slate-500 min-w-0">Firma a mano, con el dedo o el lápiz.</span>

        <button
          type="button"
          onClick={handleClear}
          className="text-[11px] text-slate-500 hover:text-red-600 flex items-center gap-1 whitespace-nowrap shrink-0 transition"
          title="Borrar y volver a firmar"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Limpiar firma</span>
        </button>
      </div>
    </div>
  );
};
