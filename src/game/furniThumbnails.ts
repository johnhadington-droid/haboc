import { getFurniCatalogItem } from '../data/furni150';
import { drawIsometricFurni } from './isoFurniRenderer';

const thumbCache = new Map<string, string>();

export function getFurniThumbnail(itemId: string): string {
  if (thumbCache.has(itemId)) {
    return thumbCache.get(itemId)!;
  }

  if (typeof document === 'undefined') return '';
  const item = getFurniCatalogItem(itemId);
  if (!item) return '';

  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 148;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Obsidian gallery spotlight backdrop
  const bg = ctx.createRadialGradient(80, 98, 6, 80, 82, 74);
  bg.addColorStop(0, 'rgba(245, 196, 81, 0.16)');
  bg.addColorStop(0.55, 'rgba(18, 22, 34, 0.72)');
  bg.addColorStop(1, 'rgba(5, 5, 7, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 160, 148);

  const maxSpan = Math.max(item.w, item.d);
  const zoom = maxSpan >= 3 ? 0.52 : maxSpan >= 2 ? 0.66 : 0.9;
  const originX = 80 - (item.w - item.d) * 18 * zoom;
  const originY = item.h > 1.3 ? 100 : 88;

  drawIsometricFurni({
    ctx,
    item,
    placed: { x: 0, z: 0, rot: 0, state: 'on' },
    originX,
    originY,
    zoom,
    timeSec: 1.2,
  });

  const dataUrl = canvas.toDataURL('image/png');
  thumbCache.set(itemId, dataUrl);
  return dataUrl;
}
