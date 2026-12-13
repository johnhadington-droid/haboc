import React, { useState } from 'react';
import {
  AlertTriangle,
  Megaphone,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { playClick } from '../game/sound';
import type { HotelAlertPriority, RoomSummary } from '../types/game';

interface HotelAlertModalProps {
  rooms: RoomSummary[];
  currentRoomId: string;
  onClose: () => void;
  onSendAlert: (payload: {
    title: string;
    message: string;
    priority: HotelAlertPriority;
    targetRoomId?: string;
  }) => void;
}

const PRIORITY_OPTIONS: Array<{
  id: HotelAlertPriority;
  label: string;
  hint: string;
}> = [
  { id: 'info', label: 'Comunicado', hint: 'Aviso dorado de Dirección' },
  { id: 'event', label: 'Evento', hint: 'Invitación destacada en azul' },
  { id: 'urgent', label: 'Urgente', hint: 'Alerta prioritaria inmediata' },
];

export const HotelAlertModal: React.FC<HotelAlertModalProps> = ({
  rooms,
  currentRoomId,
  onClose,
  onSendAlert,
}) => {
  const [title, setTitle] = useState('Aviso de Dirección');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<HotelAlertPriority>('event');
  const [targetRoomId, setTargetRoomId] = useState<string>(currentRoomId);

  const publicRooms = rooms.filter((r) => r.isPublic);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMsg = message.trim();
    if (!cleanMsg) return;
    playClick();
    onSendAlert({
      title: title.trim() || 'Comunicado de Dirección',
      message: cleanMsg,
      priority,
      targetRoomId: targetRoomId || undefined,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Emitir alerta global de hotel"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#0a0c12] text-[#f8fafc] shadow-[0_28px_72px_rgba(0,0,0,0.8)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#050507]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#f5c451] flex items-center justify-center text-[#050507]">
              <Megaphone className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#f8fafc]">
                Alerta Global de Hotel
              </h2>
              <p className="text-xs text-slate-400">
                Transmite un mensaje destacado a todos los salones activos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de alertas"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-300 mb-1.5">
              Prioridad de la alerta
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#050507] border border-white/10">
              {PRIORITY_OPTIONS.map((opt) => {
                const active = priority === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      playClick();
                      setPriority(opt.id);
                    }}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center justify-center gap-1.5 ${
                      active
                        ? opt.id === 'urgent'
                          ? 'bg-rose-950/60 text-rose-300 border border-rose-500/45'
                          : opt.id === 'event'
                          ? 'bg-sky-950/60 text-[#38bdf8] border border-sky-500/45'
                          : 'bg-amber-950/60 text-[#f5c451] border border-[#f5c451]/45'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {opt.id === 'urgent' ? (
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : opt.id === 'event' ? (
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="alert-title"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              Título destacado
            </label>
            <input
              id="alert-title"
              type="text"
              maxLength={64}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Fiesta en el Gran Lobby"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/15 text-sm text-[#f8fafc] placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="alert-message"
                className="text-xs font-semibold text-slate-300"
              >
                Mensaje para todos los salones
              </label>
              <span className="font-mono-tabular text-[11px] text-slate-400">
                {message.length}/240
              </span>
            </div>
            <textarea
              id="alert-message"
              required
              rows={3}
              maxLength={240}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Escribe el anuncio que aparecerá en la parte superior y en el chat de todos los salones..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/15 text-sm text-[#f8fafc] placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451] resize-none"
            />
          </div>

          <div>
            <label
              htmlFor="alert-room"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              Botón de salto directo a un salón (opcional)
            </label>
            <select
              id="alert-room"
              value={targetRoomId}
              onChange={(e) => setTargetRoomId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/15 text-sm text-[#f8fafc] focus:outline-none focus:border-[#f5c451]"
            >
              <option value="">Sin botón de destino</option>
              {publicRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.playerCount} en sala)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-white/15 bg-[#121622] text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!message.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] disabled:opacity-45 text-[#050507] text-xs font-bold whitespace-nowrap transition"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Enviar a Todos los Salones</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
