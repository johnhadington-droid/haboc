import type { AvatarConfig } from '../types/game';
import { drawIsometricAvatar } from './isoAvatarRenderer';

const portraitCache = new Map<string, string>();

export function getAvatarPortraitDataUrl(
  avatar: AvatarConfig,
  mode: 'face' | 'full' = 'face',
  size = 96
): string {
  const key = `${mode}:${size}:${JSON.stringify(avatar)}`;
  if (portraitCache.has(key)) {
    return portraitCache.get(key)!;
  }
  if (typeof document === 'undefined') return '';

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createRadialGradient(size * 0.5, size * 0.35, 4, size * 0.5, size * 0.5, size * 0.6);
  bg.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  bg.addColorStop(0.6, 'rgba(15, 34, 66, 0.65)');
  bg.addColorStop(1, 'rgba(6, 14, 29, 0.92)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  if (mode === 'face') {
    drawIsometricAvatar({
      ctx,
      avatar,
      cx: size * 0.5,
      footY: size * 0.92,
      scale: size / 56,
      rotDeg: 18,
      faceOnly: true,
      timeSec: 0,
    });
  } else {
    drawIsometricAvatar({
      ctx,
      avatar,
      cx: size * 0.5,
      footY: size * 0.9,
      scale: size / 108,
      rotDeg: 22,
      faceOnly: false,
      timeSec: 0,
    });
  }

  const url = canvas.toDataURL('image/png');
  if (portraitCache.size > 120) {
    const firstKey = portraitCache.keys().next().value;
    if (firstKey) portraitCache.delete(firstKey);
  }
  portraitCache.set(key, url);
  return url;
}