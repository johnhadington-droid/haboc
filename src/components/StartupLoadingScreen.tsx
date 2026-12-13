import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import obsidianLoungeImg from '../assets/images/habbox_obsidian_lounge_1797129518516.jpg';

interface StartupLoadingScreenProps {
  progress: number;
  statusLabel: string;
  onSkip?: () => void;
}

const LOADING_PHASES = [
  { id: '01', threshold: 25, label: 'Arquitectura nocturna del hotel' },
  { id: '02', threshold: 62, label: 'Mobiliario 3D y vestuario' },
  { id: '03', threshold: 95, label: 'Conexión en tiempo real' },
];

export const StartupLoadingScreen: React.FC<StartupLoadingScreenProps> = ({
  progress,
  statusLabel,
  onSkip,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const clamped = Math.max(6, Math.min(100, progress));

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 bg-[#050507] text-slate-100 select-none overflow-y-auto habbox-scroll flex items-center px-6 lg:px-14 py-10"
    >
      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-10 lg:gap-14 items-center">
        {/* Obsidian Architectural Preview Card */}
        <div className="rounded-2xl border border-white/10 bg-[#0a0c12] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.65)] order-2 lg:order-1">
          <div className="aspect-[16/10] w-full bg-[#10131c] overflow-hidden relative">
            {!imgFailed ? (
              <img
                src={obsidianLoungeImg}
                alt="Salón nocturno del Hotel Habbox"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#10131c] to-[#050507] flex items-center justify-center text-xs text-slate-400">
                Gran Lobby Central
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0a0c12] to-transparent pointer-events-none" />
          </div>

          <div className="px-6 py-4 divide-y divide-white/10">
            {LOADING_PHASES.map((phase) => {
              const done = clamped >= phase.threshold;
              const active = !done && clamped >= phase.threshold - 35;
              return (
                <div
                  key={phase.id}
                  className="flex items-center justify-between py-2.5 text-xs first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold ${
                        done
                          ? 'text-[#f5c451]'
                          : active
                          ? 'text-slate-200'
                          : 'text-slate-500'
                      }`}
                    >
                      {phase.id}
                    </span>
                    <span
                      className={
                        done
                          ? 'text-slate-100 font-medium truncate'
                          : active
                          ? 'text-slate-300 truncate'
                          : 'text-slate-500 truncate'
                      }
                    >
                      {phase.label}
                    </span>
                  </div>
                  <span className="text-[11px] shrink-0 ml-3">
                    {done ? (
                      <span className="inline-flex items-center gap-1 text-[#f5c451] font-semibold">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Listo
                      </span>
                    ) : active ? (
                      <span className="text-slate-300">Cargando</span>
                    ) : (
                      <span className="text-slate-500">En espera</span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Obsidian Brand & Progress Column */}
        <div className="space-y-7 order-1 lg:order-2">
          <p className="text-xs font-medium tracking-wider uppercase text-[#f5c451]">
            Edición Nocturna · Cinco Salones en Vivo
          </p>

          <div className="space-y-3">
            <h1
              className="font-display font-extrabold tracking-tight text-white leading-[0.98]"
              style={{ fontSize: 'clamp(3.25rem, 6vw, 5rem)', textWrap: 'balance' }}
            >
              HABBOX
            </h1>
            <p className="text-sm sm:text-base text-slate-400 max-w-md leading-relaxed">
              Preparando los salones nocturnos, detalles de diseño y conexión en vivo para tu llegada.
            </p>
          </div>

          <div className="max-w-md space-y-3 pt-1">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-xs font-medium text-slate-300 truncate">
                {statusLabel}
              </span>
              <span className="font-mono-tabular text-sm font-semibold text-[#f5c451] shrink-0">
                {Math.round(clamped)}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={Math.round(clamped)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-[3px] rounded-full bg-white/10 overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-[#f5c451] transition-[width] duration-300 ease-out"
                style={{ width: `${clamped}%` }}
              />
            </div>

            <div className="pt-4 h-11 flex items-center">
              {onSkip && (
                <button
                  type="button"
                  onClick={onSkip}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-xs font-bold whitespace-nowrap transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f5c451] focus-visible:outline-offset-2"
                >
                  <span>Entrar ahora</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
