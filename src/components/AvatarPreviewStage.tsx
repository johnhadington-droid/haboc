import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Sun, Moon, Sparkles, ZoomIn, ZoomOut, User, ScanFace } from 'lucide-react';
import { drawIsometricAvatar } from '../game/isoAvatarRenderer';
import type { AvatarConfig, StudioAnimationId } from '../types/game';

interface AvatarPreviewStageProps {
  avatar: AvatarConfig;
  compareAvatar?: AvatarConfig | null;
  animation: StudioAnimationId;
  focusMode: 'full' | 'face';
  onFocusModeChange: (mode: 'full' | 'face') => void;
}

type LightingPreset = 'studio' | 'golden' | 'twilight';

export const AvatarPreviewStage: React.FC<AvatarPreviewStageProps> = ({
  avatar,
  compareAvatar,
  animation,
  focusMode,
  onFocusModeChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rotDeg, setRotDeg] = useState(24);
  const [zoom, setZoom] = useState(1);
  const [lighting, setLighting] = useState<LightingPreset>('twilight');
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 380;
      const h = canvas.clientHeight || 420;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const activeDeg = animation === 'spin' ? (rotDeg + t * 90) % 360 : rotDeg;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Lighting preset background
      const bg = ctx.createRadialGradient(
        w * 0.5,
        h * 0.4,
        14,
        w * 0.5,
        h * 0.52,
        Math.max(w, h) * 0.72
      );
      if (lighting === 'golden') {
        bg.addColorStop(0, '#fffdf7');
        bg.addColorStop(0.55, '#fef3c7');
        bg.addColorStop(1, '#f3e8d2');
      } else if (lighting === 'twilight') {
        bg.addColorStop(0, '#13274a');
        bg.addColorStop(0.58, '#09162d');
        bg.addColorStop(1, '#050b18');
      } else {
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.6, '#f8fafc');
        bg.addColorStop(1, '#e2e8f0');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Atelier Pedestal Disc
      const pedY = focusMode === 'face' ? h * 0.88 : h * 0.82;
      const isDark = lighting === 'twilight';

      if (isDark) {
        const discGlow = ctx.createRadialGradient(w * 0.5, pedY, 10, w * 0.5, pedY, 110);
        discGlow.addColorStop(0, 'rgba(56, 189, 248, 0.27)');
        discGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = discGlow;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, pedY, 115, 36, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(w * 0.5, pedY + 8, 90, 24, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#071225';
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        const floorShadow = ctx.createRadialGradient(w * 0.5, pedY + 10, 14, w * 0.5, pedY + 10, 115);
        floorShadow.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
        floorShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = floorShadow;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, pedY + 12, 115, 34, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(w * 0.5, pedY + 8, 92, 24, 0, 0, Math.PI * 2);
        ctx.fillStyle = lighting === 'golden' ? '#fffbeb' : '#ffffff';
        ctx.fill();
        ctx.strokeStyle = lighting === 'golden' ? 'rgba(217, 119, 6, 0.35)' : 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      const baseScale = focusMode === 'face' ? 3.2 * zoom : 2.35 * zoom;

      if (compareAvatar) {
        drawIsometricAvatar({
          ctx,
          avatar: compareAvatar,
          cx: w * 0.3,
          footY: pedY + 4,
          scale: baseScale * 0.86,
          rotDeg: activeDeg,
          animation,
          timeSec: t,
          faceOnly: focusMode === 'face',
        });
        drawIsometricAvatar({
          ctx,
          avatar,
          cx: w * 0.7,
          footY: pedY + 4,
          scale: baseScale * 0.86,
          rotDeg: activeDeg,
          animation,
          timeSec: t,
          faceOnly: focusMode === 'face',
          highlightRim: true,
        });
      } else {
        drawIsometricAvatar({
          ctx,
          avatar,
          cx: w * 0.5,
          footY: pedY + 4,
          scale: baseScale,
          rotDeg: activeDeg,
          animation,
          timeSec: t,
          faceOnly: focusMode === 'face',
          highlightRim: lighting === 'golden',
        });
      }

      ctx.restore();
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [avatar, compareAvatar, animation, focusMode, rotDeg, zoom, lighting]);

  return (
    <div className="relative flex flex-col w-full h-full rounded-2xl overflow-hidden border border-white/12 bg-[#050507]">
      {/* Top Lighting & Focus Controls */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl bg-[#0a0c12]/90 backdrop-blur-md border border-white/12 p-1">
          <button
            type="button"
            onClick={() => setLighting('studio')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
              lighting === 'studio'
                ? 'bg-[#f5c451] text-[#050507] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Estudio</span>
          </button>
          <button
            type="button"
            onClick={() => setLighting('golden')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
              lighting === 'golden'
                ? 'bg-[#f5c451] text-[#050507] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Dorado</span>
          </button>
          <button
            type="button"
            onClick={() => setLighting('twilight')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
              lighting === 'twilight'
                ? 'bg-[#f5c451] text-[#050507] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Noche</span>
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 rounded-xl bg-[#0a0c12]/90 backdrop-blur-md border border-white/12 p-1">
          <button
            type="button"
            onClick={() => onFocusModeChange('full')}
            title="Vista cuerpo completo"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
              focusMode === 'full'
                ? 'bg-[#f5c451] text-[#050507] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Cuerpo</span>
          </button>
          <button
            type="button"
            onClick={() => onFocusModeChange('face')}
            title="Vista primer plano rostro"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
              focusMode === 'face'
                ? 'bg-[#f5c451] text-[#050507] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <ScanFace className="w-3.5 h-3.5" />
            <span>Rostro</span>
          </button>
        </div>
      </div>

      {/* Turntable Interactive Canvas */}
      <div className="flex-1 min-h-0 relative">
        <canvas
          ref={canvasRef}
          className="w-full h-full block cursor-grab active:cursor-grabbing"
          onMouseDown={(e) => {
            dragRef.current = { active: true, lastX: e.clientX };
          }}
          onMouseMove={(e) => {
            if (!dragRef.current.active) return;
            const dx = e.clientX - dragRef.current.lastX;
            dragRef.current.lastX = e.clientX;
            setRotDeg((r) => (r + dx * 0.9 + 360) % 360);
          }}
          onMouseUp={() => {
            dragRef.current.active = false;
          }}
          onMouseLeave={() => {
            dragRef.current.active = false;
          }}
        />
      </div>

      {/* Bottom Turntable Controls */}
      <div className="flex items-center justify-between px-3 py-2 border-t border-white/10 bg-[#0a0c12] text-xs text-slate-400">
        <span>Arrastra para rotar 360°</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
            title="Alejar"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
            title="Acercar"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setRotDeg(24);
              setZoom(1);
            }}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#f5c451]"
            title="Centrar vista"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
