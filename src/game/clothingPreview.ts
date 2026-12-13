import type { ClothingCatalogEntry } from '../data/clothing200';
import { shadeColor } from './isoMath';

const garmentCache = new Map<string, string>();

export function getClothingThumbnail(entry: ClothingCatalogEntry, colorOverride?: string): string {
  const color = colorOverride || entry.defaultColor;
  const key = `${entry.id}:${color}`;
  if (garmentCache.has(key)) return garmentCache.get(key)!;
  if (typeof document === 'undefined') return '';

  const canvas = document.createElement('canvas');
  canvas.width = 76;
  canvas.height = 76;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const cx = 38;
  const cy = 38;

  // Soft studio tile glow
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
  g.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
  g.addColorStop(1, 'rgba(6, 14, 29, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 76, 76);

  if (entry.styleKey === 'none') {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.moveTo(cx - 10, cy + 10);
    ctx.lineTo(cx + 10, cy - 10);
    ctx.stroke();
  } else {
    const grad = ctx.createLinearGradient(cx - 16, cy - 18, cx + 16, cy + 18);
    grad.addColorStop(0, shadeColor(color, 22));
    grad.addColorStop(1, shadeColor(color, -22));
    ctx.fillStyle = grad;
    ctx.strokeStyle = 'rgba(6, 14, 29, 0.7)';
    ctx.lineWidth = 1.4;

    switch (entry.silhouette) {
      case 'hoodie':
      case 'shirt':
      case 'tee':
      case 'blazer':
      case 'trench':
      case 'puffer': {
        ctx.beginPath();
        ctx.moveTo(cx - 12, cy - 15);
        ctx.lineTo(cx - 22, cy - 6);
        ctx.lineTo(cx - 17, cy + 8);
        ctx.lineTo(cx - 11, cy + 4);
        ctx.lineTo(cx - 11, cy + 19);
        ctx.lineTo(cx + 11, cy + 19);
        ctx.lineTo(cx + 11, cy + 4);
        ctx.lineTo(cx + 17, cy + 8);
        ctx.lineTo(cx + 22, cy - 6);
        ctx.lineTo(cx + 12, cy - 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Collar / lapels / placket details
        ctx.fillStyle = entry.trimColor;
        ctx.fillRect(cx - 4.5, cy - 15, 9, 3);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1;
        if (entry.silhouette === 'blazer' || entry.silhouette === 'trench') {
          ctx.beginPath();
          ctx.moveTo(cx - 5, cy - 14);
          ctx.lineTo(cx - 1, cy + 3);
          ctx.moveTo(cx + 5, cy - 14);
          ctx.lineTo(cx + 1, cy + 3);
          ctx.stroke();
          ctx.fillStyle = '#f5c451';
          ctx.fillRect(cx + 3.5, cy - 3, 4, 1.5);
        } else if (entry.silhouette === 'hoodie') {
          ctx.beginPath();
          ctx.roundRect(cx - 7, cy + 7, 14, 8, 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(cx, cy - 12);
          ctx.lineTo(cx, cy + 16);
          ctx.stroke();
        }
        break;
      }
      case 'pants': {
        ctx.beginPath();
        ctx.moveTo(cx - 12, cy - 17);
        ctx.lineTo(cx + 12, cy - 17);
        ctx.lineTo(cx + 14, cy + 19);
        ctx.lineTo(cx + 3, cy + 19);
        ctx.lineTo(cx, cy - 2);
        ctx.lineTo(cx - 3, cy + 19);
        ctx.lineTo(cx - 14, cy + 19);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = entry.trimColor;
        ctx.fillRect(cx - 12, cy - 17, 24, 3);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(cx - 7.5, cy - 12);
        ctx.lineTo(cx - 8.5, cy + 16);
        ctx.moveTo(cx + 7.5, cy - 12);
        ctx.lineTo(cx + 8.5, cy + 16);
        ctx.stroke();
        break;
      }
      case 'skirt':
      case 'dress': {
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy - 16);
        ctx.lineTo(cx + 9, cy - 16);
        ctx.lineTo(cx + 18, cy + 18);
        ctx.lineTo(cx - 18, cy + 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(cx - 4, cy - 14);
        ctx.lineTo(cx - 8, cy + 16);
        ctx.moveTo(cx + 4, cy - 14);
        ctx.lineTo(cx + 8, cy + 16);
        ctx.stroke();
        break;
      }
      case 'sneaker':
      case 'boot':
      case 'heel': {
        ctx.beginPath();
        ctx.roundRect(cx - 16, cy - 4, 32, 14, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = entry.trimColor;
        ctx.fillRect(cx - 16, cy + 7, 32, 4);
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy - 1);
        ctx.lineTo(cx + 5, cy + 2);
        ctx.moveTo(cx - 4, cy + 2);
        ctx.lineTo(cx + 4, cy - 1);
        ctx.stroke();
        break;
      }
      case 'hat': {
        ctx.beginPath();
        ctx.arc(cx, cy + 4, 15, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = entry.trimColor;
        ctx.fillRect(cx - 17, cy + 2, 34, 4);
        break;
      }
      case 'glasses': {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(cx - 20, cy - 6, 16, 11, 3);
        ctx.roundRect(cx + 4, cy - 6, 16, 11, 3);
        ctx.moveTo(cx - 4, cy - 1);
        ctx.lineTo(cx + 4, cy - 1);
        ctx.stroke();
        break;
      }
      default: {
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
    }
  }

  const url = canvas.toDataURL('image/png');
  garmentCache.set(key, url);
  return url;
}
