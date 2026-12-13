import React, { useEffect, useRef } from 'react';
import { DEFAULT_FEMALE_AVATAR, DEFAULT_MALE_AVATAR } from '../data/catalog';
import { drawIsometricAvatar } from '../game/isoAvatarRenderer';
import { rgba } from '../game/isoMath';

interface HotelExteriorStageProps {
  className?: string;
}

export const HotelExteriorStage: React.FC<HotelExteriorStageProps> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let raf = 0;
    const start = performance.now();

    const render = (now: number) => {
      const reduced = Boolean(motionQuery?.matches);
      const t = reduced ? 0 : (now - start) / 1000;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 420;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Royal twilight night sky backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#040812');
      sky.addColorStop(0.55, '#081429');
      sky.addColorStop(1, '#102140');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural grid lines at horizon
      ctx.strokeStyle = 'rgba(232, 184, 91, 0.045)';
      ctx.lineWidth = 1;
      for (let gx = -h; gx < w + h; gx += 72) {
        ctx.beginPath();
        ctx.moveTo(gx, h * 0.62);
        ctx.lineTo(gx + 140, h);
        ctx.stroke();
      }

      // Subtle moon & stars
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 97) % Math.max(120, w - 40)) + 20;
        const sy = ((i * 53) % Math.max(80, h * 0.55)) + 16;
        const twinkle = reduced
          ? 0.45
          : 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.8 + i));
        ctx.fillStyle = `rgba(243, 247, 255, ${twinkle})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 3 === 0 ? 1.5 : 1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Moon halo
      const moonX = w * 0.82;
      const moonY = h * 0.19;
      const mGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 68);
      mGlow.addColorStop(0, 'rgba(232, 184, 91, 0.34)');
      mGlow.addColorStop(1, 'rgba(232, 184, 91, 0)');
      ctx.fillStyle = mGlow;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 17, 0, Math.PI * 2);
      ctx.fill();

      // Isometric Hotel Facade Tower (framed cleanly near center-left on desktop)
      const cx = w >= 1024 ? w * 0.43 : w * 0.5;
      const baseY = h * 0.84;

      // Ambient courtyard golden glow
      const baseGlow = ctx.createRadialGradient(cx, baseY + 10, 12, cx, baseY + 10, 210);
      baseGlow.addColorStop(0, 'rgba(232, 184, 91, 0.16)');
      baseGlow.addColorStop(1, 'rgba(232, 184, 91, 0)');
      ctx.fillStyle = baseGlow;
      ctx.beginPath();
      ctx.arc(cx, baseY + 10, 210, 0, Math.PI * 2);
      ctx.fill();

      // Courtyard marble terrace diamond
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 46);
      ctx.lineTo(cx + 190, baseY + 12);
      ctx.lineTo(cx, baseY + 68);
      ctx.lineTo(cx - 190, baseY + 12);
      ctx.closePath();
      ctx.fillStyle = '#142544';
      ctx.fill();
      ctx.strokeStyle = 'rgba(232, 184, 91, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Building Left & Right Isometric Facades
      const bW = 94;
      const bH = 216;
      const topY = baseY - bH;

      // Left face
      ctx.beginPath();
      ctx.moveTo(cx - bW, baseY - 38);
      ctx.lineTo(cx, baseY + 4);
      ctx.lineTo(cx, topY + 24);
      ctx.lineTo(cx - bW, topY - 18);
      ctx.closePath();
      const lGrad = ctx.createLinearGradient(cx - bW, topY, cx, baseY);
      lGrad.addColorStop(0, '#18325e');
      lGrad.addColorStop(1, '#0b1830');
      ctx.fillStyle = lGrad;
      ctx.fill();

      // Right face
      ctx.beginPath();
      ctx.moveTo(cx, baseY + 4);
      ctx.lineTo(cx + bW, baseY - 38);
      ctx.lineTo(cx + bW, topY - 18);
      ctx.lineTo(cx, topY + 24);
      ctx.closePath();
      const rGrad = ctx.createLinearGradient(cx, topY, cx + bW, baseY);
      rGrad.addColorStop(0, '#102344');
      rGrad.addColorStop(1, '#071124');
      ctx.fillStyle = rGrad;
      ctx.fill();

      // Art Decó brass corner ridge
      ctx.strokeStyle = 'rgba(232, 184, 91, 0.4)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(cx, topY + 24);
      ctx.lineTo(cx, baseY + 4);
      ctx.stroke();

      // Glowing Art Decó Hotel Windows
      for (let floor = 0; floor < 6; floor++) {
        const fy = topY + 24 + floor * 26;
        for (let col = 0; col < 3; col++) {
          const lit = (floor + col) % 3 !== 0 || Math.sin(t + floor * 2 + col) > 0.2;
          const lx = cx - 74 + col * 24;
          const ly = fy - 24 + col * 11;
          ctx.fillStyle = lit ? rgba('#e8b85b', 0.85) : rgba('#1e3a8a', 0.4);
          ctx.fillRect(lx, ly, 12, 14);

          const rx = cx + 14 + col * 24;
          const ry = fy + 2 - col * 11;
          ctx.fillStyle = lit ? rgba('#38bdf8', 0.72) : rgba('#1e3a8a', 0.4);
          ctx.fillRect(rx, ry, 12, 14);
        }
      }

      // Rooftop golden crown canopy + glowing HABBOX sign
      ctx.beginPath();
      ctx.moveTo(cx - bW - 6, topY - 18);
      ctx.lineTo(cx, topY - 56);
      ctx.lineTo(cx + bW + 6, topY - 18);
      ctx.lineTo(cx, topY + 26);
      ctx.closePath();
      ctx.fillStyle = '#0f2242';
      ctx.fill();
      ctx.strokeStyle = '#e8b85b';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Illuminated Marquee Entrance
      ctx.beginPath();
      ctx.roundRect(cx - 46, topY - 32, 92, 22, 6);
      ctx.fillStyle = '#071225';
      ctx.fill();
      ctx.strokeStyle = '#e8b85b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#e8b85b';
      ctx.font = '800 12px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HABBOX', cx, topY - 17);

      // Welcome guests standing at courtyard
      drawIsometricAvatar({
        ctx,
        avatar: DEFAULT_MALE_AVATAR,
        cx: cx - 44,
        footY: baseY + 24,
        scale: 0.78,
        rotDeg: 28,
        animation: reduced ? 'idle' : 'wave',
        timeSec: t,
      });
      drawIsometricAvatar({
        ctx,
        avatar: DEFAULT_FEMALE_AVATAR,
        cx: cx + 44,
        footY: baseY + 26,
        scale: 0.78,
        rotDeg: -26,
        animation: 'idle',
        timeSec: t,
      });

      ctx.restore();
      if (!reduced) {
        raf = requestAnimationFrame(render);
      }
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvasRef} className={`w-full h-full block ${className}`} />;
};
