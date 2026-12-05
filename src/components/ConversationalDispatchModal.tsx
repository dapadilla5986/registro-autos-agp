'use client';

import React, { useState } from 'react';
import { X, Send, Bot, MessageSquare, Sparkles, User, CheckCircle2, AlertTriangle } from 'lucide-react';
import { FocoModal } from '@/components/FocoModal';

interface ConversationalDispatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onActionCompleted: () => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: string;
  actionSuccess?: boolean;
}

export const ConversationalDispatchModal: React.FC<ConversationalDispatchModalProps> = ({
  isOpen,
  onClose,
  onActionCompleted,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'agent',
      text: '👋 Hola, soy tu Asistente de Despachos y Flota AGP. Escríbeme salidas, llegadas o consultas en una frase corta, indicando la placa y el conductor:\n\n• "Salgo en la WLM-452 con Carlos Gómez para Fontibón con 42360 km"\n• "Llegando a bodega en la FRZ-891 sin novedad, 28145 km"\n• "Consultar estado del furgón SZO-715"',
      timestamp: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);

  if (!isOpen) return null;

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isSending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsSending(true);

    try {
      const res = await fetch('/api/agentes/conversacional', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: text }),
      });
      const data = await res.json();

      const agentMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        sender: 'agent',
        text: data.data?.respuestaConversacional || data.summary || 'Mensaje procesado.',
        timestamp: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
        actionSuccess: data.data?.accionEjecutada,
      };

      setMessages((prev) => [...prev, agentMsg]);
      if (data.data?.accionEjecutada) {
        onActionCompleted();
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'agent',
          text: 'Error de comunicación con el agente: ' + (err as Error).message,
          timestamp: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const sampleChips = [
    'Salgo en la WLM-452 con Carlos Gómez hacia Fontibón con 42360 km',
    'Llegando a bodega en la FRZ-891 sin novedad, 28150 km',
    'Estado del furgón SZO-715',
    'Salgo en el camión UYN-928 con Julián Morales para Girardot',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fadeIn">
      <FocoModal onClose={onClose} label="Chat de despacho" />
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl h-[88vh] max-h-[580px] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="bg-[#0A2540] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
              <Bot className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Despacho Rápido Conversacional</h3>
              <div className="flex items-center space-x-1 text-[11px] text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Asistente de despacho por texto (dentro de la app)</span>
              </div>
            </div>
          </div>
          <button
            aria-label="Cerrar"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Historial de Mensajes */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-sm leading-relaxed whitespace-pre-wrap ${
                  m.sender === 'user'
                    ? 'bg-blue-600 text-white rounded-tr-none'
                    : 'bg-white text-slate-800 border border-slate-200 rounded-tl-none'
                }`}
              >
                {m.text}
              </div>
              <span className="text-[10px] text-slate-400 mt-0.5 px-1">{m.timestamp}</span>
            </div>
          ))}
          {isSending && (
            <div className="flex items-center space-x-2 text-xs text-slate-400 italic">
              <Bot className="w-3.5 h-3.5 animate-spin text-blue-600" />
              <span>El Agente de Despacho está procesando tu solicitud...</span>
            </div>
          )}
        </div>

        {/* Chips de Mensajes Rápidos */}
        <div className="px-3 py-2 bg-slate-100 border-t border-slate-200 overflow-x-auto flex space-x-2">
          {sampleChips.map((chip, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(chip)}
              className="px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 text-[10px] font-medium whitespace-nowrap transition shadow-2xs"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Barra de Entrada de Texto */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 bg-white border-t border-slate-200 flex items-center space-x-2"
        >
          <input
            type="text"
            placeholder="Escribe tu salida, llegada o novedad en lenguaje natural..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isSending}
            className="flex-1 text-xs px-3.5 py-2 border border-slate-300 rounded-full focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isSending}
            className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full transition disabled:opacity-50 shadow-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

