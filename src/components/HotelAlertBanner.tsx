import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Megaphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { HotelAlert } from '../types/game';

interface HotelAlertBannerProps {
  alert: HotelAlert;
  currentRoomId: string;
  onJoinTargetRoom: (roomId: string) => void;
  onDismiss: () => void;
}

const PRIORITY_STYLES = {
  info: {
    label: 'Comunicado',
    border: 'border-[#f5c451]/45',
    accent: 'text-[#f5c451]',
    bar: 'bg-[#f5c451]',
    surface: 'bg-[#0a0c12]/96',
    Icon: Megaphone,
  },
  event: {
    label: 'Evento en Vivo',
    border: 'border-[#38bdf8]/45',
    accent: 'text-[#38bdf8]',
    bar: 'bg-[#38bdf8]',
    surface: 'bg-[#0a0c12]/96',
    Icon: Sparkles,
  },
  urgent: {
    label: 'Aviso Urgente',
    border: 'border-rose-500/50',
    accent: 'text-rose-400',
    bar: 'bg-rose-500',
    surface: 'bg-[#160b10]/96',
    Icon: AlertTriangle,
  },
} as const;

export const HotelAlertBanner: React.FC<HotelAlertBannerProps> = ({
  alert,
  currentRoomId,
  onJoinTargetRoom,
  onDismiss,
}) => {
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, alert.expiresAt - Date.now())
  );

  useEffect(() => {
    const tick = () => {
      const rem = Math.max(0, alert.expiresAt - Date.now());
      setRemainingMs(rem);
      if (rem <= 0) {
        onDismiss();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [alert.id, alert.expiresAt, onDismiss]);

  const theme = PRIORITY_STYLES[alert.priority] || PRIORITY_STYLES.info;
  const Icon = theme.Icon;
  const totalMs = Math.max(1000, alert.expiresAt - alert.createdAt);
  const pct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));
  const remSec = Math.ceil(remainingMs / 1000);
  const canJump = Boolean(alert.targetRoomId && alert.targetRoomId !== currentRoomId);

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`fixed top-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-xl rounded-2xl border ${theme.border} ${theme.surface} backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden`}
    >
      <div className="px-4 py-3.5 flex items-start gap-3">
        <div
          className={`w-9 h-9 rounded-xl border border-white/10 bg-[#050507] flex items-center justify-center shrink-0 ${theme.accent}`}
        >
          <Icon className="w-4 h-4" aria-hidden="true" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] mb-1">
            <span className={`font-bold ${theme.accent}`}>{theme.label}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-300 font-medium truncate">
              {alert.senderName} ({alert.senderRole === 'superadmin' ? 'Dirección' : 'Staff'})
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono-tabular text-slate-400">{remSec}s</span>
          </div>

          <h3 className="font-display text-sm font-bold text-[#f8fafc] leading-snug">
            {alert.title}
          </h3>
          <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
            {alert.message}
          </p>

          {canJump && alert.targetRoomId && (
            <div className="mt-2.5">
              <button
                type="button"
                onClick={() => onJoinTargetRoom(alert.targetRoomId!)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-[11px] font-bold whitespace-nowrap transition"
              >
                <span>Ir a {alert.targetRoomName || 'el salón'}</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar alerta global"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="h-0.5 w-full bg-white/10">
        <div
          className={`h-full ${theme.bar} transition-[width] duration-1000 linear`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};
