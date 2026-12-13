import type { FurniCatalogItem, PlacedFurni } from '../types/game';
import {
  drawIsoGlowPool,
  ELEV_PX,
  rgba,
  shadeColor,
  TILE_H,
  TILE_W,
  worldToScreen,
} from './isoMath';

interface RenderFurniParams {
  ctx: CanvasRenderingContext2D;
  item: FurniCatalogItem;
  placed: Pick<PlacedFurni, 'x' | 'z' | 'rot' | 'state'>;
  originX: number;
  originY: number;
  zoom: number;
  timeSec: number;
  isHovered?: boolean;
  isSelected?: boolean;
  isGhost?: boolean;
  isMovingSource?: boolean;
}

interface WorldBounds {
  wx0: number;
  wz0: number;
  wy0: number;
  wx1: number;
  wz1: number;
  wy1: number;
}

interface IsoSubPart extends WorldBounds {
  orderBias?: number;
  draw: () => void;
}

function ellipsePath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot = 0
) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, Math.PI * 2);
}

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha = 0.42
) {
  // Soft directional ambient cast shadow (warm top-left studio lighting -> bottom-right falloff)
  const castX = cx + rx * 0.2;
  const castY = cy + ry * 0.14;
  const cast = ctx.createRadialGradient(castX, castY, rx * 0.12, castX, castY, rx * 1.18);
  cast.addColorStop(0, `rgba(2, 6, 16, ${alpha * 0.52})`);
  cast.addColorStop(0.58, `rgba(2, 6, 16, ${alpha * 0.22})`);
  cast.addColorStop(1, 'rgba(2, 6, 16, 0)');
  ctx.fillStyle = cast;
  ellipsePath(ctx, castX, castY, rx * 1.18, ry * 1.08, 0.14);
  ctx.fill();

  const g = ctx.createRadialGradient(cx, cy, rx * 0.08, cx, cy, rx);
  g.addColorStop(0, `rgba(2, 6, 16, ${alpha})`);
  g.addColorStop(0.56, `rgba(2, 6, 16, ${alpha * 0.44})`);
  g.addColorStop(1, 'rgba(2, 6, 16, 0)');
  ctx.fillStyle = g;
  ellipsePath(ctx, cx, cy, rx, ry);
  ctx.fill();

  // Crisp ambient-occlusion contact ring
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx * 0.62);
  core.addColorStop(0, `rgba(2, 5, 14, ${Math.min(0.8, alpha * 1.38)})`);
  core.addColorStop(0.7, `rgba(2, 5, 14, ${alpha * 0.42})`);
  core.addColorStop(1, 'rgba(2, 5, 14, 0)');
  ctx.fillStyle = core;
  ellipsePath(ctx, cx, cy, rx * 0.62, ry * 0.62);
  ctx.fill();
}

function localToWorld(
  u: number,
  v: number,
  placedX: number,
  placedZ: number,
  fw: number,
  fd: number,
  rot: 0 | 90 | 180 | 270
): { wx: number; wz: number } {
  switch (rot) {
    case 90:
      return { wx: placedX + v * fw, wz: placedZ + (1 - u) * fd };
    case 180:
      return { wx: placedX + (1 - u) * fw, wz: placedZ + (1 - v) * fd };
    case 270:
      return { wx: placedX + (1 - v) * fw, wz: placedZ + u * fd };
    case 0:
    default:
      return { wx: placedX + u * fw, wz: placedZ + v * fd };
  }
}

function localBoxToWorldBounds(
  u0: number,
  v0: number,
  wy0: number,
  u1: number,
  v1: number,
  wy1: number,
  placedX: number,
  placedZ: number,
  fw: number,
  fd: number,
  rot: 0 | 90 | 180 | 270
): WorldBounds {
  const pA = localToWorld(u0, v0, placedX, placedZ, fw, fd, rot);
  const pB = localToWorld(u1, v1, placedX, placedZ, fw, fd, rot);
  return {
    wx0: Math.min(pA.wx, pB.wx),
    wx1: Math.max(pA.wx, pB.wx),
    wz0: Math.min(pA.wz, pB.wz),
    wz1: Math.max(pA.wz, pB.wz),
    wy0: Math.min(wy0, wy1),
    wy1: Math.max(wy0, wy1),
  };
}

function sortIsoParts(parts: IsoSubPart[]): IsoSubPart[] {
  const n = parts.length;
  if (n <= 1) return parts;
  const eps = 0.008;
  const adj: number[][] = Array.from({ length: n }, () => []);
  const indeg = new Array<number>(n).fill(0);

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = parts[i];
      const b = parts[j];
      const aBehindB =
        a.wx1 <= b.wx0 + eps || a.wz1 <= b.wz0 + eps || a.wy1 <= b.wy0 + eps;
      const bBehindA =
        b.wx1 <= a.wx0 + eps || b.wz1 <= a.wz0 + eps || b.wy1 <= a.wy0 + eps;

      if (aBehindB && !bBehindA) {
        adj[i].push(j);
        indeg[j]++;
      } else if (bBehindA && !aBehindB) {
        adj[j].push(i);
        indeg[i]++;
      } else if (aBehindB && bBehindA) {
        const da = (a.wx0 + a.wx1) * 0.5 + (a.wz0 + a.wz1) * 0.5 + a.wy0 * 0.15 + (a.orderBias ?? 0);
        const db = (b.wx0 + b.wx1) * 0.5 + (b.wz0 + b.wz1) * 0.5 + b.wy0 * 0.15 + (b.orderBias ?? 0);
        if (da <= db) {
          adj[i].push(j);
          indeg[j]++;
        } else {
          adj[j].push(i);
          indeg[i]++;
        }
      }
    }
  }

  const queue: number[] = [];
  for (let i = 0; i < n; i++) {
    if (indeg[i] === 0) queue.push(i);
  }
  const result: IsoSubPart[] = [];
  while (queue.length > 0) {
    queue.sort((ia, ib) => {
      const a = parts[ia];
      const b = parts[ib];
      const da = (a.wx0 + a.wx1) * 0.5 + (a.wz0 + a.wz1) * 0.5 + a.wy0 * 0.15 + (a.orderBias ?? 0);
      const db = (b.wx0 + b.wx1) * 0.5 + (b.wz0 + b.wz1) * 0.5 + b.wy0 * 0.15 + (b.orderBias ?? 0);
      return da - db;
    });
    const cur = queue.shift()!;
    result.push(parts[cur]);
    for (const nxt of adj[cur]) {
      indeg[nxt]--;
      if (indeg[nxt] === 0) queue.push(nxt);
    }
  }

  if (result.length < n) {
    const used = new Set(result);
    const rem = parts.filter((p) => !used.has(p));
    rem.sort((a, b) => a.wx0 + a.wz0 + a.wy0 - (b.wx0 + b.wz0 + b.wy0));
    result.push(...rem);
  }
  return result;
}

interface PrismOptions {
  topColor?: string;
  leftColor?: string;
  rightColor?: string;
  outline?: string;
  rimHighlight?: number;
  crownDome?: number;
  tuftDots?: number;
  tuftColor?: string;
  diamondTuft?: boolean;
  leatherStitch?: boolean;
  velvetSheen?: boolean;
  metallic?: 'brass' | 'chrome';
  bevelEdge?: boolean;
  channelLines?: number;
  pipingColor?: string;
  woodGrain?: boolean;
  marbleVeins?: boolean;
  glass?: boolean;
  slats?: number;
}

function drawWorldIsoPrism(
  ctx: CanvasRenderingContext2D,
  b: WorldBounds,
  originX: number,
  originY: number,
  zoom: number,
  baseColor: string,
  opts: PrismOptions = {}
) {
  const { wx0, wz0, wy0, wx1, wz1, wy1 } = b;
  const dome = opts.crownDome ?? 0;

  const t0 = worldToScreen(wx0, wz0, wy1, originX, originY, zoom);
  const t1 = worldToScreen(wx1, wz0, wy1, originX, originY, zoom);
  const t2 = worldToScreen(wx1, wz1, wy1, originX, originY, zoom);
  const t3 = worldToScreen(wx0, wz1, wy1, originX, originY, zoom);

  const b1 = worldToScreen(wx1, wz0, wy0, originX, originY, zoom);
  const b2 = worldToScreen(wx1, wz1, wy0, originX, originY, zoom);
  const b3 = worldToScreen(wx0, wz1, wy0, originX, originY, zoom);

  const topCol = opts.topColor ?? shadeColor(baseColor, opts.metallic ? 28 : 18);
  const leftCol = opts.leftColor ?? shadeColor(baseColor, -8);
  const rightCol = opts.rightColor ?? shadeColor(baseColor, -26);
  const outlineCol = opts.outline ?? rgba(shadeColor(baseColor, -56), 0.8);
  const alpha = opts.glass ? 0.52 : 1;

  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;

  // 1. Left-front face (+z face)
  ctx.beginPath();
  ctx.moveTo(t3.x, t3.y);
  if (dome > 0) {
    ctx.quadraticCurveTo((t3.x + t2.x) * 0.5, (t3.y + t2.y) * 0.5 - dome * zoom, t2.x, t2.y);
  } else {
    ctx.lineTo(t2.x, t2.y);
  }
  ctx.lineTo(b2.x, b2.y);
  ctx.lineTo(b3.x, b3.y);
  ctx.closePath();

  const lGrad = ctx.createLinearGradient(t3.x, t3.y, b2.x, b2.y);
  if (opts.metallic) {
    lGrad.addColorStop(0, shadeColor(leftCol, 28));
    lGrad.addColorStop(0.35, shadeColor(leftCol, -6));
    lGrad.addColorStop(0.65, shadeColor(leftCol, 22));
    lGrad.addColorStop(1, shadeColor(leftCol, -28));
  } else {
    lGrad.addColorStop(0, shadeColor(leftCol, 14));
    lGrad.addColorStop(0.55, leftCol);
    lGrad.addColorStop(1, shadeColor(leftCol, -18));
  }
  ctx.fillStyle = lGrad;
  ctx.fill();

  if (!opts.glass && Math.hypot(b3.x - t3.x, b3.y - t3.y) > 4 * zoom) {
    const aoL = ctx.createLinearGradient(t3.x, t3.y, b3.x, b3.y);
    aoL.addColorStop(0.68, 'rgba(3, 7, 18, 0)');
    aoL.addColorStop(1, 'rgba(3, 7, 18, 0.34)');
    ctx.fillStyle = aoL;
    ctx.fill();
  }
  ctx.strokeStyle = outlineCol;
  ctx.lineWidth = Math.max(0.85, 1.05 * zoom);
  ctx.stroke();

  // 2. Right-front face (+x face)
  ctx.beginPath();
  ctx.moveTo(t1.x, t1.y);
  if (dome > 0) {
    ctx.quadraticCurveTo((t1.x + t2.x) * 0.5, (t1.y + t2.y) * 0.5 - dome * zoom, t2.x, t2.y);
  } else {
    ctx.lineTo(t2.x, t2.y);
  }
  ctx.lineTo(b2.x, b2.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.closePath();

  const rGrad = ctx.createLinearGradient(t1.x, t1.y, b2.x, b2.y);
  if (opts.metallic) {
    rGrad.addColorStop(0, shadeColor(rightCol, 20));
    rGrad.addColorStop(0.42, shadeColor(rightCol, -14));
    rGrad.addColorStop(0.74, shadeColor(rightCol, 14));
    rGrad.addColorStop(1, shadeColor(rightCol, -30));
  } else {
    rGrad.addColorStop(0, shadeColor(rightCol, 8));
    rGrad.addColorStop(0.55, rightCol);
    rGrad.addColorStop(1, shadeColor(rightCol, -22));
  }
  ctx.fillStyle = rGrad;
  ctx.fill();

  if (!opts.glass && Math.hypot(b1.x - t1.x, b1.y - t1.y) > 4 * zoom) {
    const aoR = ctx.createLinearGradient(t1.x, t1.y, b1.x, b1.y);
    aoR.addColorStop(0.68, 'rgba(3, 7, 18, 0)');
    aoR.addColorStop(1, 'rgba(3, 7, 18, 0.36)');
    ctx.fillStyle = aoR;
    ctx.fill();
  }
  ctx.strokeStyle = outlineCol;
  ctx.lineWidth = Math.max(0.85, 1.05 * zoom);
  ctx.stroke();

  // 3. Top face (+y face)
  ctx.beginPath();
  ctx.moveTo(t0.x, t0.y);
  if (dome > 0) {
    ctx.quadraticCurveTo((t0.x + t1.x) * 0.5, (t0.y + t1.y) * 0.5 - dome * zoom, t1.x, t1.y);
    ctx.quadraticCurveTo((t1.x + t2.x) * 0.5, (t1.y + t2.y) * 0.5 - dome * zoom, t2.x, t2.y);
    ctx.quadraticCurveTo((t2.x + t3.x) * 0.5, (t2.y + t3.y) * 0.5 - dome * zoom, t3.x, t3.y);
    ctx.quadraticCurveTo((t3.x + t0.x) * 0.5, (t3.y + t0.y) * 0.5 - dome * zoom, t0.x, t0.y);
  } else {
    ctx.lineTo(t1.x, t1.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.lineTo(t3.x, t3.y);
  }
  ctx.closePath();

  const topGrad = ctx.createLinearGradient(t0.x, t0.y, t2.x, t2.y);
  if (opts.velvetSheen) {
    topGrad.addColorStop(0, shadeColor(topCol, 22));
    topGrad.addColorStop(0.38, topCol);
    topGrad.addColorStop(0.68, shadeColor(topCol, 14));
    topGrad.addColorStop(1, shadeColor(topCol, -14));
  } else {
    topGrad.addColorStop(0, shadeColor(topCol, 16));
    topGrad.addColorStop(0.48, topCol);
    topGrad.addColorStop(1, shadeColor(topCol, -12));
  }
  ctx.fillStyle = topGrad;
  ctx.fill();
  ctx.strokeStyle = opts.pipingColor ? opts.pipingColor : outlineCol;
  ctx.lineWidth = Math.max(0.85, (opts.pipingColor ? 1.35 : 1.0) * zoom);
  ctx.stroke();

  if (opts.bevelEdge && !opts.glass) {
    ctx.beginPath();
    ctx.moveTo(t0.x * 0.88 + t2.x * 0.12, t0.y * 0.88 + t2.y * 0.12);
    ctx.lineTo(t1.x * 0.88 + t3.x * 0.12, t1.y * 0.88 + t3.y * 0.12);
    ctx.lineTo(t2.x * 0.88 + t0.x * 0.12, t2.y * 0.88 + t0.y * 0.12);
    ctx.lineTo(t3.x * 0.88 + t1.x * 0.12, t3.y * 0.88 + t1.y * 0.12);
    ctx.closePath();
    ctx.strokeStyle = rgba('#ffffff', 0.18);
    ctx.lineWidth = Math.max(0.7, 0.85 * zoom);
    ctx.stroke();
  }

  // Leather double top-stitch seam along cushion perimeter
  if (opts.leatherStitch) {
    ctx.save();
    ctx.setLineDash([2.2 * zoom, 2.2 * zoom]);
    ctx.beginPath();
    ctx.moveTo(t0.x * 0.9 + t2.x * 0.1, t0.y * 0.9 + t2.y * 0.1);
    ctx.lineTo(t1.x * 0.9 + t3.x * 0.1, t1.y * 0.9 + t3.y * 0.1);
    ctx.lineTo(t2.x * 0.9 + t0.x * 0.1, t2.y * 0.9 + t0.y * 0.1);
    ctx.lineTo(t3.x * 0.9 + t1.x * 0.1, t3.y * 0.9 + t1.y * 0.1);
    ctx.closePath();
    ctx.strokeStyle = rgba('#fde68a', 0.42);
    ctx.lineWidth = Math.max(0.7, 0.9 * zoom);
    ctx.stroke();
    ctx.restore();
  }

  // Organic multi-curve wood grain, plank seams & warm lacquer sheen
  if (opts.woodGrain) {
    ctx.strokeStyle = rgba(shadeColor(topCol, -38), 0.42);
    ctx.lineWidth = Math.max(0.7, 0.92 * zoom);
    for (const f of [0.16, 0.33, 0.52, 0.7, 0.86]) {
      const gx0 = t0.x + (t3.x - t0.x) * f;
      const gy0 = t0.y + (t3.y - t0.y) * f;
      const gx1 = t1.x + (t2.x - t1.x) * f;
      const gy1 = t1.y + (t2.y - t1.y) * f;
      const mx = (gx0 + gx1) * 0.5;
      const my = (gy0 + gy1) * 0.5 + (f > 0.5 ? -1.6 : 1.6) * zoom;
      ctx.beginPath();
      ctx.moveTo(gx0, gy0);
      ctx.quadraticCurveTo(mx, my, gx1, gy1);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba('#fef3c7', 0.12);
    ctx.lineWidth = Math.max(0.6, 0.85 * zoom);
    ctx.beginPath();
    ctx.moveTo((t0.x + t1.x) * 0.5, (t0.y + t1.y) * 0.5);
    ctx.lineTo((t2.x + t3.x) * 0.5, (t2.y + t3.y) * 0.5);
    ctx.stroke();
  }

  // Branching realistic marble veins + polished stone sheen
  if (opts.marbleVeins) {
    ctx.strokeStyle = rgba('#475569', 0.34);
    ctx.lineWidth = Math.max(0.85, 1.15 * zoom);
    ctx.beginPath();
    ctx.moveTo(t0.x * 0.72 + t3.x * 0.28, t0.y * 0.72 + t3.y * 0.28);
    ctx.bezierCurveTo(
      (t0.x + t2.x) * 0.5,
      (t0.y + t2.y) * 0.5 - 3.5 * zoom,
      (t1.x + t3.x) * 0.5,
      (t1.y + t3.y) * 0.5 + 2.5 * zoom,
      t1.x * 0.3 + t2.x * 0.7,
      t1.y * 0.3 + t2.y * 0.7
    );
    ctx.stroke();

    ctx.strokeStyle = rgba('#94a3b8', 0.3);
    ctx.lineWidth = Math.max(0.55, 0.75 * zoom);
    ctx.beginPath();
    ctx.moveTo((t0.x + t1.x) * 0.5, (t0.y + t1.y) * 0.5);
    ctx.quadraticCurveTo(
      (t0.x + t2.x) * 0.52,
      (t0.y + t2.y) * 0.52,
      t2.x * 0.55 + t3.x * 0.45,
      t2.y * 0.55 + t3.y * 0.45
    );
    ctx.stroke();

    ctx.strokeStyle = rgba('#ffffff', 0.24);
    ctx.lineWidth = Math.max(0.8, 1.4 * zoom);
    ctx.beginPath();
    ctx.moveTo(t0.x * 0.8 + t3.x * 0.2, t0.y * 0.8 + t3.y * 0.2);
    ctx.lineTo(t1.x * 0.2 + t2.x * 0.8, t1.y * 0.2 + t2.y * 0.8);
    ctx.stroke();
  }

  // Crisp double specular glass streaks & beveled glass rim
  if (opts.glass) {
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.2, 2.2 * zoom);
    ctx.beginPath();
    ctx.moveTo(t0.x * 0.7 + t1.x * 0.3, t0.y * 0.7 + t1.y * 0.3);
    ctx.lineTo(t3.x * 0.3 + t2.x * 0.7, t3.y * 0.3 + t2.y * 0.7);
    ctx.stroke();
    ctx.lineWidth = Math.max(0.7, 1.0 * zoom);
    ctx.beginPath();
    ctx.moveTo(t0.x * 0.48 + t1.x * 0.52, t0.y * 0.48 + t1.y * 0.52);
    ctx.lineTo(t3.x * 0.52 + t2.x * 0.48, t3.y * 0.52 + t2.y * 0.48);
    ctx.stroke();
    ctx.globalAlpha = alpha;
  }

  if (opts.slats && opts.slats > 0) {
    ctx.strokeStyle = rgba('#040914', 0.3);
    ctx.lineWidth = Math.max(0.7, 0.9 * zoom);
    for (let i = 1; i < opts.slats; i++) {
      const f = i / opts.slats;
      ctx.beginPath();
      ctx.moveTo(t3.x + (t2.x - t3.x) * f, t3.y + (t2.y - t3.y) * f);
      ctx.lineTo(b3.x + (b2.x - b3.x) * f, b3.y + (b2.y - b3.y) * f);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(t1.x + (t2.x - t1.x) * f, t1.y + (t2.y - t1.y) * f);
      ctx.lineTo(b1.x + (b2.x - b1.x) * f, b1.y + (b2.y - b1.y) * f);
      ctx.stroke();
    }
  }

  const rim = opts.rimHighlight ?? 0.34;
  if (rim > 0) {
    ctx.beginPath();
    ctx.moveTo(t3.x, t3.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.strokeStyle = `rgba(255, 255, 255, ${rim})`;
    ctx.lineWidth = Math.max(0.9, 1.25 * zoom);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(t2.x, t2.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.strokeStyle = `rgba(255, 255, 255, ${rim * 0.55})`;
    ctx.lineWidth = Math.max(0.75, 1.0 * zoom);
    ctx.stroke();
  }

  // Ground contact ambient occlusion line along bottom front edges
  if (!opts.glass && wy0 <= 0.04) {
    ctx.beginPath();
    ctx.moveTo(b3.x, b3.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.strokeStyle = 'rgba(2, 6, 16, 0.52)';
    ctx.lineWidth = Math.max(1.2, 1.75 * zoom);
    ctx.stroke();
  }

  if (opts.tuftDots && opts.tuftDots > 0) {
    const faceSpanL = Math.hypot(t2.x - t3.x, t2.y - t3.y);
    const faceSpanR = Math.hypot(t2.x - t1.x, t2.y - t1.y);
    const useLeft = faceSpanL >= faceSpanR;
    const pA = useLeft ? t3 : t1;
    const pB = t2;
    const pBotA = useLeft ? b3 : b1;
    const pBotB = b2;
    for (let i = 1; i <= opts.tuftDots; i++) {
      const f = i / (opts.tuftDots + 1);
      const tx = (pA.x + (pB.x - pA.x) * f) * 0.52 + (pBotA.x + (pBotB.x - pBotA.x) * f) * 0.48;
      const ty = (pA.y + (pB.y - pA.y) * f) * 0.52 + (pBotA.y + (pBotB.y - pBotA.y) * f) * 0.48;

      if (opts.diamondTuft) {
        const upX = (pA.x + (pB.x - pA.x) * f) * 0.78 + (pBotA.x + (pBotB.x - pBotA.x) * f) * 0.22;
        const upY = (pA.y + (pB.y - pA.y) * f) * 0.78 + (pBotA.y + (pBotB.y - pBotA.y) * f) * 0.22;
        const dnX = (pA.x + (pB.x - pA.x) * f) * 0.22 + (pBotA.x + (pBotB.x - pBotA.x) * f) * 0.78;
        const dnY = (pA.y + (pB.y - pA.y) * f) * 0.22 + (pBotA.y + (pBotB.y - pBotA.y) * f) * 0.78;
        const spread = 4.2 * zoom;
        ctx.strokeStyle = rgba(shadeColor(baseColor, -42), 0.48);
        ctx.lineWidth = Math.max(0.7, 0.85 * zoom);
        ctx.beginPath();
        ctx.moveTo(upX - spread, upY);
        ctx.lineTo(tx, ty);
        ctx.lineTo(dnX - spread, dnY);
        ctx.moveTo(upX + spread, upY);
        ctx.lineTo(tx, ty);
        ctx.lineTo(dnX + spread, dnY);
        ctx.stroke();
      }

      const tHalo = ctx.createRadialGradient(tx, ty, 0, tx, ty, 3.4 * zoom);
      tHalo.addColorStop(0, rgba('#040814', 0.55));
      tHalo.addColorStop(1, 'rgba(4, 8, 20, 0)');
      ctx.fillStyle = tHalo;
      ctx.beginPath();
      ctx.arc(tx, ty, 3.4 * zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tx, ty, 1.3 * zoom, 0, Math.PI * 2);
      ctx.fillStyle = opts.tuftColor ?? shadeColor(baseColor, 26);
      ctx.fill();
    }
  }

  if (opts.channelLines && opts.channelLines > 0) {
    const faceSpanL = Math.hypot(t2.x - t3.x, t2.y - t3.y);
    const faceSpanR = Math.hypot(t2.x - t1.x, t2.y - t1.y);
    const useLeft = faceSpanL >= faceSpanR;
    const pA = useLeft ? t3 : t1;
    const pB = t2;
    const pBotA = useLeft ? b3 : b1;
    const pBotB = b2;
    ctx.strokeStyle = rgba(shadeColor(baseColor, -42), 0.56);
    ctx.lineWidth = Math.max(0.8, 1.05 * zoom);
    for (let i = 1; i <= opts.channelLines; i++) {
      const f = i / (opts.channelLines + 1);
      ctx.beginPath();
      ctx.moveTo(pA.x + (pB.x - pA.x) * f, pA.y + (pB.y - pA.y) * f);
      ctx.lineTo(pBotA.x + (pBotB.x - pBotA.x) * f, pBotA.y + (pBotB.y - pBotA.y) * f);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawWorldIsoCylinder(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wz: number,
  wy0: number,
  wy1: number,
  rTiles: number,
  originX: number,
  originY: number,
  zoom: number,
  color: string,
  topColor?: string,
  rimColor?: string,
  fluted = false
) {
  const bot = worldToScreen(wx, wz, wy0, originX, originY, zoom);
  const top = worldToScreen(wx, wz, wy1, originX, originY, zoom);
  const rx = rTiles * TILE_W * 0.5 * zoom;
  const ry = rTiles * TILE_H * 0.5 * zoom;

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(bot.x, bot.y, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(top.x - rx, top.y);
  ctx.lineTo(top.x + rx, top.y);
  ctx.closePath();

  const sGrad = ctx.createLinearGradient(top.x - rx, top.y, top.x + rx, bot.y);
  sGrad.addColorStop(0, shadeColor(color, 10));
  sGrad.addColorStop(0.24, shadeColor(color, 30));
  sGrad.addColorStop(0.56, color);
  sGrad.addColorStop(0.84, shadeColor(color, -36));
  sGrad.addColorStop(1, shadeColor(color, -20));
  ctx.fillStyle = sGrad;
  ctx.fill();
  ctx.strokeStyle = rgba(shadeColor(color, -50), 0.74);
  ctx.lineWidth = Math.max(0.85, 1.05 * zoom);
  ctx.stroke();

  if (fluted) {
    ctx.strokeStyle = rgba('#040914', 0.28);
    ctx.lineWidth = Math.max(0.7, 0.9 * zoom);
    for (const f of [-0.62, -0.32, 0, 0.32, 0.62]) {
      const fx = top.x + rx * f;
      const yOff = Math.sqrt(Math.max(0, 1 - f * f)) * ry;
      ctx.beginPath();
      ctx.moveTo(fx, top.y + yOff);
      ctx.lineTo(fx, bot.y + yOff);
      ctx.stroke();
    }
  }

  ellipsePath(ctx, top.x, top.y, rx, ry);
  const tGrad = ctx.createRadialGradient(top.x - rx * 0.28, top.y - ry * 0.28, 1, top.x, top.y, rx);
  tGrad.addColorStop(0, shadeColor(topColor ?? color, 28));
  tGrad.addColorStop(0.65, shadeColor(topColor ?? color, 8));
  tGrad.addColorStop(1, shadeColor(topColor ?? color, -8));
  ctx.fillStyle = tGrad;
  ctx.fill();
  ctx.strokeStyle = rimColor ?? rgba('#ffffff', 0.28);
  ctx.lineWidth = Math.max(0.85, 1.05 * zoom);
  ctx.stroke();
  ctx.restore();
}

function drawTurnedLeg(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wz: number,
  wyTop: number,
  originX: number,
  originY: number,
  zoom: number,
  woodColor: string,
  ferruleColor: string,
  taperR = 2.3
) {
  const pFoot = worldToScreen(wx, wz, 0, originX, originY, zoom);
  const pTop = worldToScreen(wx, wz, wyTop, originX, originY, zoom);
  const pFerrule = worldToScreen(wx, wz, 0.055, originX, originY, zoom);

  ctx.save();
  // Wood shaft
  ctx.beginPath();
  ctx.moveTo(pTop.x - taperR * zoom, pTop.y);
  ctx.lineTo(pTop.x + taperR * zoom, pTop.y);
  ctx.lineTo(pFerrule.x + taperR * 0.6 * zoom, pFerrule.y);
  ctx.lineTo(pFerrule.x - taperR * 0.6 * zoom, pFerrule.y);
  ctx.closePath();
  const lGrad = ctx.createLinearGradient(pTop.x - taperR * zoom, pTop.y, pTop.x + taperR * zoom, pFerrule.y);
  lGrad.addColorStop(0, shadeColor(woodColor, 20));
  lGrad.addColorStop(0.5, woodColor);
  lGrad.addColorStop(1, shadeColor(woodColor, -28));
  ctx.fillStyle = lGrad;
  ctx.fill();
  ctx.strokeStyle = rgba(shadeColor(woodColor, -52), 0.75);
  ctx.lineWidth = Math.max(0.7, 0.9 * zoom);
  ctx.stroke();

  // Brass sabot ferrule tip
  ctx.beginPath();
  ctx.moveTo(pFerrule.x - taperR * 0.6 * zoom, pFerrule.y);
  ctx.lineTo(pFerrule.x + taperR * 0.6 * zoom, pFerrule.y);
  ctx.lineTo(pFoot.x + taperR * 0.45 * zoom, pFoot.y);
  ctx.lineTo(pFoot.x - taperR * 0.45 * zoom, pFoot.y);
  ctx.closePath();
  ctx.fillStyle = ferruleColor;
  ctx.fill();
  ctx.restore();
}

function drawMossCushion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  zoom: number,
  baseColor: string,
  accentColor: string,
  seed = 1
) {
  ctx.save();
  // Soft moss contact shadow
  ellipsePath(ctx, cx + 1.2 * zoom, cy + 1.4 * zoom, rx * 1.06, ry * 1.05);
  ctx.fillStyle = 'rgba(2, 8, 6, 0.36)';
  ctx.fill();

  // Domed velvet moss mound
  const mGrad = ctx.createRadialGradient(cx - rx * 0.28, cy - ry * 0.36, 1, cx, cy, Math.max(rx, 2));
  mGrad.addColorStop(0, shadeColor(accentColor, 18));
  mGrad.addColorStop(0.45, shadeColor(baseColor, 12));
  mGrad.addColorStop(1, shadeColor(baseColor, -34));
  ellipsePath(ctx, cx, cy, rx, ry);
  ctx.fillStyle = mGrad;
  ctx.fill();
  ctx.strokeStyle = rgba(shadeColor(baseColor, -48), 0.72);
  ctx.lineWidth = Math.max(0.7, 0.85 * zoom);
  ctx.stroke();

  // Tiny velvety moss spore stipples
  const dots = 7;
  for (let i = 0; i < dots; i++) {
    const a = ((i + seed * 1.7) * 2.39996) % (Math.PI * 2);
    const dist = 0.24 + ((i * 19 + seed * 7) % 55) / 100;
    const dx = Math.cos(a) * rx * dist;
    const dy = Math.sin(a) * ry * dist - ry * 0.14;
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, Math.max(0.9, 1.3 * zoom), 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? rgba(accentColor, 0.65) : rgba('#d9f99d', 0.44);
    ctx.fill();
  }
  ctx.restore();
}

function drawGrassTuft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  zoom: number,
  baseColor: string,
  accentColor: string,
  timeSec: number,
  seed: number,
  flowerColor?: string
) {
  ctx.save();
  const sway = Math.sin(timeSec * 1.9 + seed * 1.3) * 1.8 * scale * zoom;
  const blades = [
    { dx: -6.5, h: 9.5, curve: -3.5, tone: -14 },
    { dx: -2.4, h: 13.5, curve: -1.5, tone: 8 },
    { dx: 1.5, h: 14.5, curve: 1.2, tone: 16 },
    { dx: 5.5, h: 10.5, curve: 3.6, tone: -6 },
    { dx: 8.2, h: 7.5, curve: 4.5, tone: -18 },
  ];
  for (const b of blades) {
    const tx = x + b.dx * scale * zoom + sway;
    const ty = y - b.h * scale * zoom;
    ctx.beginPath();
    ctx.moveTo(x - 1.1 * scale * zoom, y);
    ctx.quadraticCurveTo(x + b.curve * scale * zoom, y - b.h * 0.55 * scale * zoom, tx, ty);
    ctx.quadraticCurveTo(x + (b.curve + 1.2) * scale * zoom, y - b.h * 0.45 * scale * zoom, x + 1.1 * scale * zoom, y);
    ctx.closePath();
    const g = ctx.createLinearGradient(x, y, tx, ty);
    g.addColorStop(0, shadeColor(baseColor, -22));
    g.addColorStop(0.6, shadeColor(baseColor, b.tone));
    g.addColorStop(1, shadeColor(accentColor, 14));
    ctx.fillStyle = g;
    ctx.fill();
  }

  if (flowerColor) {
    const fx = x + 1.6 * scale * zoom + sway * 1.05;
    const fy = y - 14.5 * scale * zoom;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + seed * 0.4;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * 1.9 * zoom, fy + Math.sin(a) * 1.4 * zoom, 1.3 * zoom, 0, Math.PI * 2);
      ctx.fillStyle = flowerColor;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(fx, fy, 1.1 * zoom, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
  }
  ctx.restore();
}

function drawMonsteraLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  rotA: number,
  zoom: number,
  baseColor: string,
  accentColor: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotA);
  const L = len * zoom;
  const W = wid * zoom;

  // Heart-lobed fenestrated silhouette
  ctx.beginPath();
  ctx.moveTo(-L * 0.72, 0);
  ctx.bezierCurveTo(-L * 0.85, -W * 0.92, -L * 0.35, -W * 1.05, -L * 0.14, -W * 0.82);
  ctx.lineTo(-L * 0.08, -W * 0.38);
  ctx.lineTo(L * 0.02, -W * 0.86);
  ctx.bezierCurveTo(L * 0.28, -W * 0.84, L * 0.38, -W * 0.56, L * 0.44, -W * 0.45);
  ctx.lineTo(L * 0.36, -W * 0.24);
  ctx.lineTo(L * 0.56, -W * 0.38);
  ctx.quadraticCurveTo(L * 0.82, -W * 0.18, L * 0.88, 0);
  ctx.quadraticCurveTo(L * 0.82, W * 0.18, L * 0.56, W * 0.38);
  ctx.lineTo(L * 0.36, W * 0.24);
  ctx.lineTo(L * 0.44, W * 0.45);
  ctx.bezierCurveTo(L * 0.38, W * 0.56, L * 0.28, W * 0.84, L * 0.02, W * 0.86);
  ctx.lineTo(-L * 0.08, W * 0.38);
  ctx.lineTo(-L * 0.14, W * 0.82);
  ctx.bezierCurveTo(-L * 0.35, W * 1.05, -L * 0.85, W * 0.92, -L * 0.72, 0);
  ctx.closePath();

  const grad = ctx.createLinearGradient(-L * 0.6, -W * 0.6, L * 0.8, W * 0.6);
  grad.addColorStop(0, shadeColor(accentColor, 18));
  grad.addColorStop(0.5, baseColor);
  grad.addColorStop(1, shadeColor(baseColor, -30));
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = rgba(shadeColor(baseColor, -48), 0.78);
  ctx.lineWidth = Math.max(0.75, 0.95 * zoom);
  ctx.stroke();

  // Midrib + lateral veins
  ctx.beginPath();
  ctx.moveTo(-L * 0.66, 0);
  ctx.lineTo(L * 0.76, 0);
  for (const vx of [-0.34, -0.02, 0.28]) {
    ctx.moveTo(L * vx, 0);
    ctx.lineTo(L * (vx + 0.18), -W * 0.55);
    ctx.moveTo(L * vx, 0);
    ctx.lineTo(L * (vx + 0.18), W * 0.55);
  }
  ctx.strokeStyle = rgba('#d9f99d', 0.42);
  ctx.lineWidth = Math.max(0.65, 0.82 * zoom);
  ctx.stroke();
  ctx.restore();
}

function drawTrailingVineStrand(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  len: number,
  zoom: number,
  sway: number,
  baseColor: string,
  accentColor: string,
  seed: number,
  flowerColor?: string
) {
  ctx.save();
  const L = len * zoom;
  const xEnd = x0 + Math.sin(seed * 1.9) * 5 * zoom + sway * 1.15;
  const yEnd = y0 + L;
  const cx1 = x0 + Math.cos(seed * 2.4) * 5.5 * zoom + sway * 0.45;
  const cy1 = y0 + L * 0.46;

  // Vine stem
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx1, cy1, xEnd, yEnd);
  ctx.strokeStyle = shadeColor(baseColor, -34);
  ctx.lineWidth = Math.max(1.0, 1.45 * zoom);
  ctx.lineCap = 'round';
  ctx.stroke();

  // Alternate heart-shaped leaves along the vine
  const leafCount = Math.max(4, Math.floor(len / 5.5));
  for (let i = 1; i <= leafCount; i++) {
    const t = i / leafCount;
    const mt = 1 - t;
    const lx = mt * mt * x0 + 2 * mt * t * cx1 + t * t * xEnd;
    const ly = mt * mt * y0 + 2 * mt * t * cy1 + t * t * yEnd;
    const side = (i + seed) % 2 === 0 ? 1 : -1;
    const sz = (1 - t * 0.32) * 3.4 * zoom;

    ctx.save();
    ctx.translate(lx + side * 2.2 * zoom, ly);
    ctx.rotate(side * 0.62);
    const lGrad = ctx.createRadialGradient(-sz * 0.2, -sz * 0.2, 0.5, 0, 0, sz * 1.3);
    lGrad.addColorStop(0, shadeColor(accentColor, 20));
    lGrad.addColorStop(0.65, baseColor);
    lGrad.addColorStop(1, shadeColor(baseColor, -30));
    ellipsePath(ctx, 0, 0, sz * 1.15, sz * 0.72);
    ctx.fillStyle = lGrad;
    ctx.fill();
    ctx.strokeStyle = rgba(shadeColor(baseColor, -48), 0.72);
    ctx.lineWidth = Math.max(0.6, 0.75 * zoom);
    ctx.stroke();

    // Central highlight vein
    ctx.beginPath();
    ctx.moveTo(-sz * 0.65, 0);
    ctx.lineTo(sz * 0.72, 0);
    ctx.strokeStyle = rgba('#ecfccb', 0.42);
    ctx.lineWidth = Math.max(0.5, 0.65 * zoom);
    ctx.stroke();
    ctx.restore();

    if (flowerColor && i % 3 === 2) {
      ctx.beginPath();
      ctx.arc(lx + side * 1.5 * zoom, ly - 1.2 * zoom, 1.85 * zoom, 0, Math.PI * 2);
      ctx.fillStyle = flowerColor;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lx + side * 1.5 * zoom, ly - 1.2 * zoom, 0.75 * zoom, 0, Math.PI * 2);
      ctx.fillStyle = '#fef08a';
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFernFrond(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  dx: number,
  dy: number,
  curve: number,
  zoom: number,
  baseColor: string,
  accentColor: string
) {
  ctx.save();
  const cx = x0 + dx * 0.45 * zoom;
  const cy = y0 + (dy * 0.65 - curve) * zoom;
  const x1 = x0 + dx * zoom;
  const y1 = y0 + dy * zoom;

  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.strokeStyle = shadeColor(baseColor, -26);
  ctx.lineWidth = Math.max(1.0, 1.35 * zoom);
  ctx.stroke();

  const pinnae = 8;
  for (let i = 1; i < pinnae; i++) {
    const t = i / pinnae;
    const mt = 1 - t;
    const px = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
    const py = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
    const len = Math.sin(t * Math.PI) * 5.2 * zoom;
    const dirAngle = Math.atan2(y1 - y0, x1 - x0);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(dirAngle + side * 1.15);
      ellipsePath(ctx, len * 0.5, 0, len * 0.58, 1.45 * zoom);
      ctx.fillStyle = i % 2 === 0 ? baseColor : shadeColor(accentColor, -6);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawIsometricFurni({
  ctx,
  item,
  placed,
  originX,
  originY,
  zoom,
  timeSec,
  isHovered,
  isSelected,
  isGhost,
  isMovingSource,
}: RenderFurniParams): void {
  const rot = placed.rot;
  const rotated = rot === 90 || rot === 270;
  const fw = rotated ? item.d : item.w;
  const fd = rotated ? item.w : item.d;

  const cxWorld = placed.x + fw * 0.5;
  const czWorld = placed.z + fd * 0.5;
  const base = worldToScreen(cxWorld, czWorld, 0, originX, originY, zoom);
  const pBack = worldToScreen(placed.x, placed.z, 0, originX, originY, zoom);
  const pRight = worldToScreen(placed.x + fw, placed.z, 0, originX, originY, zoom);
  const pFront = worldToScreen(placed.x + fw, placed.z + fd, 0, originX, originY, zoom);
  const pLeft = worldToScreen(placed.x, placed.z + fd, 0, originX, originY, zoom);

  const spanW = Math.max(pRight.x - pLeft.x, TILE_W * zoom * 0.85);
  const spanD = Math.max(pFront.y - pBack.y, TILE_H * zoom * 0.85);
  const isLit = placed.state !== 'off';
  const isVelvet = item.material === 'velvet';
  const isLeather = item.material === 'leather';
  const isWood = item.material === 'oak' || item.material === 'walnut';
  const isMarble = item.material === 'marble';
  const isMetal = item.material === 'brass' ? 'brass' : item.material === 'chrome' ? 'chrome' : undefined;

  ctx.save();
  if (isGhost) ctx.globalAlpha *= 0.72;
  if (isMovingSource) ctx.globalAlpha *= 0.35;

  if (isSelected || isHovered) {
    ctx.beginPath();
    ctx.moveTo(pBack.x, pBack.y);
    ctx.lineTo(pRight.x, pRight.y);
    ctx.lineTo(pFront.x, pFront.y);
    ctx.lineTo(pLeft.x, pLeft.y);
    ctx.closePath();
    ctx.fillStyle = isSelected ? 'rgba(245, 196, 81, 0.24)' : 'rgba(56, 189, 248, 0.16)';
    ctx.fill();
    ctx.strokeStyle = isSelected ? '#f5c451' : '#38bdf8';
    ctx.lineWidth = Math.max(1.5, 2.1 * zoom);
    ctx.stroke();
  }

  if (item.type !== 'rug' && item.type !== 'pool' && item.variant !== 'vine_arch' && !isGhost) {
    drawGroundShadow(ctx, base.x, base.y + 3 * zoom, spanW * 0.46, spanD * 0.46, 0.4);
  }

  const parts: IsoSubPart[] = [];
  const addBox = (
    u0: number,
    v0: number,
    wy0: number,
    u1: number,
    v1: number,
    wy1: number,
    color: string,
    opts?: PrismOptions,
    orderBias = 0
  ) => {
    const wb = localBoxToWorldBounds(u0, v0, wy0, u1, v1, wy1, placed.x, placed.z, fw, fd, rot);
    parts.push({
      ...wb,
      orderBias,
      draw: () => drawWorldIsoPrism(ctx, wb, originX, originY, zoom, color, opts),
    });
  };

  const addCustom = (
    u0: number,
    v0: number,
    wy0: number,
    u1: number,
    v1: number,
    wy1: number,
    drawFn: () => void,
    orderBias = 0
  ) => {
    const wb = localBoxToWorldBounds(u0, v0, wy0, u1, v1, wy1, placed.x, placed.z, fw, fd, rot);
    parts.push({
      ...wb,
      orderBias,
      draw: drawFn,
    });
  };

  switch (item.type) {
    case 'rug': {
      const isBotanicalFloor =
        item.variant === 'moss_patch' ||
        item.variant === 'herb_meadow' ||
        item.variant === 'moss_stepping';

      if (isBotanicalFloor) {
        const inset = 0.08;
        const r0 = worldToScreen(placed.x + inset, placed.z + inset, 0, originX, originY, zoom);
        const r1 = worldToScreen(placed.x + fw - inset, placed.z + inset, 0, originX, originY, zoom);
        const r2 = worldToScreen(placed.x + fw - inset, placed.z + fd - inset, 0, originX, originY, zoom);
        const r3 = worldToScreen(placed.x + inset, placed.z + fd - inset, 0, originX, originY, zoom);

        // Dark loamy humus edge shadow
        ellipsePath(ctx, base.x, base.y + 2 * zoom, spanW * 0.48, spanD * 0.46);
        ctx.fillStyle = 'rgba(2, 10, 6, 0.34)';
        ctx.fill();

        // Organic scalloped mossy base
        const mossGrad = ctx.createRadialGradient(base.x - spanW * 0.12, base.y - spanD * 0.14, 2, base.x, base.y, spanW * 0.5);
        mossGrad.addColorStop(0, shadeColor(item.color, 18));
        mossGrad.addColorStop(0.58, item.color);
        mossGrad.addColorStop(1, shadeColor(item.color, -32));
        ctx.beginPath();
        ctx.moveTo((r0.x + r1.x) * 0.5, (r0.y + r1.y) * 0.5);
        ctx.quadraticCurveTo(r1.x, r1.y, (r1.x + r2.x) * 0.5, (r1.y + r2.y) * 0.5);
        ctx.quadraticCurveTo(r2.x, r2.y, (r2.x + r3.x) * 0.5, (r2.y + r3.y) * 0.5);
        ctx.quadraticCurveTo(r3.x, r3.y, (r3.x + r0.x) * 0.5, (r3.y + r0.y) * 0.5);
        ctx.quadraticCurveTo(r0.x, r0.y, (r0.x + r1.x) * 0.5, (r0.y + r1.y) * 0.5);
        ctx.closePath();
        ctx.fillStyle = mossGrad;
        ctx.fill();
        ctx.strokeStyle = rgba(shadeColor(item.color, -45), 0.72);
        ctx.lineWidth = Math.max(1.0, 1.3 * zoom);
        ctx.stroke();

        // 3D Velvet moss pillows scattered across footprint
        const cushions = [
          [0.32, 0.34, 0.17, 1],
          [0.68, 0.32, 0.15, 2],
          [0.52, 0.54, 0.21, 3],
          [0.28, 0.68, 0.14, 4],
          [0.72, 0.66, 0.16, 5],
        ];
        for (const [lu, lv, sc, seed] of cushions) {
          const mp = worldToScreen(placed.x + fw * lu, placed.z + fd * lv, 0, originX, originY, zoom);
          drawMossCushion(ctx, mp.x, mp.y, spanW * sc, spanD * sc, zoom, item.color, item.accentColor, seed);
        }

        if (item.variant === 'moss_stepping') {
          // Flat beveled slate stepping stones nestled inside moss
          for (const [su, sv, rw, rd] of [
            [0.32, 0.34, 0.22, 0.19],
            [0.66, 0.5, 0.24, 0.21],
            [0.38, 0.7, 0.21, 0.18],
          ]) {
            const sp = worldToScreen(placed.x + fw * su, placed.z + fd * sv, 0.03, originX, originY, zoom);
            ellipsePath(ctx, sp.x, sp.y + 1.8 * zoom, spanW * rw * 0.54, spanD * rd * 0.54);
            ctx.fillStyle = shadeColor(item.trimColor, -38);
            ctx.fill();
            ellipsePath(ctx, sp.x, sp.y, spanW * rw * 0.52, spanD * rd * 0.52);
            const sGrad = ctx.createLinearGradient(sp.x - spanW * 0.1, sp.y - spanD * 0.08, sp.x + spanW * 0.1, sp.y + spanD * 0.08);
            sGrad.addColorStop(0, shadeColor(item.trimColor, 20));
            sGrad.addColorStop(1, shadeColor(item.trimColor, -14));
            ctx.fillStyle = sGrad;
            ctx.fill();
            ctx.strokeStyle = rgba('#f8fafc', 0.24);
            ctx.lineWidth = Math.max(0.7, 0.9 * zoom);
            ctx.stroke();
          }
        }

        // Swaying grass & wild herb blades + optional wildflowers
        const tufts =
          item.variant === 'herb_meadow'
            ? [
                [0.2, 0.26, 0.95, 1, '#fef9c3'],
                [0.45, 0.22, 1.05, 2, undefined],
                [0.74, 0.28, 0.9, 3, '#fde047'],
                [0.18, 0.56, 1.0, 4, '#ffffff'],
                [0.54, 0.48, 1.12, 5, '#fef9c3'],
                [0.82, 0.54, 0.95, 6, undefined],
                [0.3, 0.78, 1.02, 7, '#fde047'],
                [0.64, 0.78, 1.06, 8, '#ffffff'],
              ]
            : [
                [0.22, 0.26, 0.8, 1, undefined],
                [0.76, 0.28, 0.78, 2, undefined],
                [0.22, 0.74, 0.85, 3, undefined],
                [0.78, 0.72, 0.82, 4, undefined],
              ];
        for (const t of tufts) {
          const lu = t[0] as number;
          const lv = t[1] as number;
          const sc = t[2] as number;
          const seed = t[3] as number;
          const fl = t[4] as string | undefined;
          const gp = worldToScreen(placed.x + fw * lu, placed.z + fd * lv, 0.02, originX, originY, zoom);
          drawGrassTuft(ctx, gp.x, gp.y, sc, zoom, item.color, item.accentColor, timeSec, seed + placed.x, fl);
        }
        break;
      }

      const inset = 0.07;
      const r0 = worldToScreen(placed.x + inset, placed.z + inset, 0, originX, originY, zoom);
      const r1 = worldToScreen(placed.x + fw - inset, placed.z + inset, 0, originX, originY, zoom);
      const r2 = worldToScreen(placed.x + fw - inset, placed.z + fd - inset, 0, originX, originY, zoom);
      const r3 = worldToScreen(placed.x + inset, placed.z + fd - inset, 0, originX, originY, zoom);

      // Thick woven carpet edge shadow
      ctx.beginPath();
      ctx.moveTo(r0.x, r0.y + 2.5 * zoom);
      ctx.lineTo(r1.x, r1.y + 2.5 * zoom);
      ctx.lineTo(r2.x, r2.y + 3 * zoom);
      ctx.lineTo(r3.x, r3.y + 2.5 * zoom);
      ctx.closePath();
      ctx.fillStyle = 'rgba(2, 6, 16, 0.36)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(r0.x, r0.y);
      ctx.lineTo(r1.x, r1.y);
      ctx.lineTo(r2.x, r2.y);
      ctx.lineTo(r3.x, r3.y);
      ctx.closePath();
      const rugGrad = ctx.createLinearGradient(r0.x, r0.y, r2.x, r2.y);
      rugGrad.addColorStop(0, shadeColor(item.color, 18));
      rugGrad.addColorStop(0.5, item.color);
      rugGrad.addColorStop(1, shadeColor(item.color, -20));
      ctx.fillStyle = rugGrad;
      ctx.fill();
      ctx.strokeStyle = shadeColor(item.trimColor, 12);
      ctx.lineWidth = Math.max(1.5, 2.3 * zoom);
      ctx.stroke();

      // Double ornamental woven inner frame
      for (const inDist of [0.22, 0.34]) {
        const b0 = worldToScreen(placed.x + inDist, placed.z + inDist, 0, originX, originY, zoom);
        const b1 = worldToScreen(placed.x + fw - inDist, placed.z + inDist, 0, originX, originY, zoom);
        const b2 = worldToScreen(placed.x + fw - inDist, placed.z + fd - inDist, 0, originX, originY, zoom);
        const b3 = worldToScreen(placed.x + inDist, placed.z + fd - inDist, 0, originX, originY, zoom);
        ctx.beginPath();
        ctx.moveTo(b0.x, b0.y);
        ctx.lineTo(b1.x, b1.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.lineTo(b3.x, b3.y);
        ctx.closePath();
        ctx.strokeStyle = rgba(inDist < 0.3 ? item.trimColor : item.accentColor, 0.72);
        ctx.lineWidth = Math.max(0.85, 1.25 * zoom);
        ctx.stroke();
      }

      if (item.variant === 'geometric') {
        for (const [lu, lv] of [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) {
          const gp = worldToScreen(placed.x + fw * lu, placed.z + fd * lv, 0, originX, originY, zoom);
          ellipsePath(ctx, gp.x, gp.y, spanW * 0.08, spanD * 0.08);
          ctx.strokeStyle = rgba(item.trimColor, 0.6);
          ctx.lineWidth = Math.max(0.9, 1.15 * zoom);
          ctx.stroke();
        }
      }

      // Layered central medallion
      ellipsePath(ctx, base.x, base.y, spanW * 0.22, spanD * 0.22);
      ctx.fillStyle = rgba(item.accentColor, 0.44);
      ctx.fill();
      ctx.strokeStyle = rgba(item.trimColor, 0.88);
      ctx.lineWidth = Math.max(1, 1.35 * zoom);
      ctx.stroke();

      ellipsePath(ctx, base.x, base.y, spanW * 0.11, spanD * 0.11);
      ctx.fillStyle = rgba(item.trimColor, 0.7);
      ctx.fill();

      // Fine hand-knotted fringe along front edges
      for (let i = 0; i < 16; i++) {
        const t = (i + 0.5) / 16;
        const fx = r3.x + (r2.x - r3.x) * t;
        const fy = r3.y + (r2.y - r3.y) * t;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx - 3.4 * zoom, fy + 2.8 * zoom);
        ctx.strokeStyle = rgba('#f3ead8', 0.72);
        ctx.lineWidth = Math.max(0.75, 0.95 * zoom);
        ctx.stroke();

        const rx = r1.x + (r2.x - r1.x) * t;
        const ry = r1.y + (r2.y - r1.y) * t;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 3.4 * zoom, ry + 2.8 * zoom);
        ctx.stroke();
      }
      break;
    }

    case 'sofa':
    case 'armchair':
    case 'chair': {
      if (item.variant === 'barstool' || item.variant === 'bistro') {
        const isStool = item.variant === 'barstool';
        const seatY = isStool ? 0.68 : 0.45;
        const cPos = localToWorld(0.5, 0.5, placed.x, placed.z, fw, fd, rot);

        addCustom(0.2, 0.2, 0, 0.8, 0.8, seatY - 0.04, () => {
          const legOffsets = [
            [0.23, 0.23],
            [0.77, 0.23],
            [0.23, 0.77],
            [0.77, 0.77],
          ];
          for (const [lu, lv] of legOffsets) {
            const wFoot = localToWorld(lu, lv, placed.x, placed.z, fw, fd, rot);
            drawTurnedLeg(ctx, wFoot.wx, wFoot.wz, seatY - 0.03, originX, originY, zoom, item.trimColor, item.accentColor, 1.9);
          }
          const ringPt = worldToScreen(cPos.wx, cPos.wz, isStool ? 0.26 : 0.17, originX, originY, zoom);
          ellipsePath(ctx, ringPt.x, ringPt.y, 11.4 * zoom, 5.7 * zoom);
          ctx.strokeStyle = item.trimColor;
          ctx.lineWidth = Math.max(1.5, 2.1 * zoom);
          ctx.stroke();
        });

        addCustom(0.18, 0.18, seatY - 0.04, 0.82, 0.82, seatY + 0.1, () => {
          drawWorldIsoCylinder(
            ctx,
            cPos.wx,
            cPos.wz,
            seatY - 0.03,
            seatY + 0.01,
            0.33,
            originX,
            originY,
            zoom,
            item.trimColor,
            item.trimColor,
            item.accentColor
          );
          drawWorldIsoCylinder(
            ctx,
            cPos.wx,
            cPos.wz,
            seatY + 0.01,
            seatY + 0.1,
            0.31,
            originX,
            originY,
            zoom,
            item.color,
            shadeColor(item.color, 20),
            item.accentColor
          );
        });

        if (!isStool) {
          addBox(0.2, 0.14, seatY + 0.05, 0.27, 0.25, seatY + 0.45, item.trimColor, { woodGrain: true });
          addBox(0.46, 0.15, seatY + 0.06, 0.54, 0.24, seatY + 0.43, item.trimColor, { woodGrain: true });
          addBox(0.73, 0.14, seatY + 0.05, 0.8, 0.25, seatY + 0.45, item.trimColor, { woodGrain: true });
          addBox(0.17, 0.13, seatY + 0.35, 0.83, 0.27, seatY + 0.54, item.color, {
            crownDome: 3.6,
            woodGrain: true,
            pipingColor: rgba(item.accentColor, 0.65),
          });
        } else {
          addBox(0.22, 0.15, seatY + 0.07, 0.78, 0.27, seatY + 0.28, item.color, {
            crownDome: 2.8,
            velvetSheen: isVelvet,
            pipingColor: item.trimColor,
          });
        }
        break;
      }

      if (item.variant === 'egg_lounge') {
        const cPos = localToWorld(0.5, 0.5, placed.x, placed.z, fw, fd, rot);
        addCustom(0.18, 0.18, 0, 0.82, 0.82, 0.34, () => {
          for (const [lu, lv] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) {
            const pF = localToWorld(lu, lv, placed.x, placed.z, fw, fd, rot);
            const sF = worldToScreen(pF.wx, pF.wz, 0.02, originX, originY, zoom);
            const sC = worldToScreen(cPos.wx, cPos.wz, 0.08, originX, originY, zoom);
            ctx.beginPath();
            ctx.moveTo(sF.x, sF.y);
            ctx.lineTo(sC.x, sC.y);
            ctx.strokeStyle = item.trimColor;
            ctx.lineWidth = Math.max(2.2, 3 * zoom);
            ctx.stroke();
          }
          drawWorldIsoCylinder(ctx, cPos.wx, cPos.wz, 0.07, 0.34, 0.075, originX, originY, zoom, item.trimColor);
        });
        addBox(0.14, 0.22, 0.32, 0.86, 0.86, 0.45, shadeColor(item.color, -12), {
          crownDome: 3.2,
          pipingColor: rgba(item.accentColor, 0.55),
        });
        addBox(0.18, 0.28, 0.44, 0.82, 0.84, 0.54, shadeColor(item.color, 12), {
          crownDome: 4.0,
          velvetSheen: isVelvet,
        });
        addBox(0.12, 0.14, 0.4, 0.88, 0.35, 1.08, item.color, {
          crownDome: 6.5,
          velvetSheen: isVelvet,
          pipingColor: rgba(item.accentColor, 0.6),
        });
        addBox(0.1, 0.24, 0.4, 0.25, 0.72, 0.82, shadeColor(item.color, -6), { crownDome: 3.8 });
        addBox(0.75, 0.24, 0.4, 0.9, 0.72, 0.82, shadeColor(item.color, -6), { crownDome: 3.8 });
        addBox(0.32, 0.34, 0.53, 0.68, 0.49, 0.72, item.accentColor, { crownDome: 2.6 });
        break;
      }

      const isDouble = item.type === 'sofa' && Math.max(fw, fd) >= 2;
      const legH = 0.19;
      const plinthTop = 0.29;
      const seatTop = 0.5;
      const armTop = 0.75;
      const backTop =
        item.variant === 'wingback' || item.variant === 'throne'
          ? 1.22
          : item.variant === 'shell_chair'
          ? 1.08
          : 1.0;

      // 4 Sculpted turned wooden legs with brass sabots
      addCustom(0.08, 0.12, 0, 0.92, 0.9, legH, () => {
        for (const [lu, lv] of [[0.13, 0.18], [0.87, 0.18], [0.13, 0.84], [0.87, 0.84]]) {
          const wPos = localToWorld(lu, lv, placed.x, placed.z, fw, fd, rot);
          drawTurnedLeg(ctx, wPos.wx, wPos.wz, legH, originX, originY, zoom, item.trimColor, item.accentColor, 2.3);
        }
      });

      // Molded hardwood plinth apron with brass inlay beading
      addBox(0.08, 0.12, legH, 0.92, 0.9, plinthTop, item.trimColor, {
        woodGrain: true,
        bevelEdge: true,
        pipingColor: rgba(item.accentColor, 0.62),
      });

      // Sculpted Backrest (Diamond Tufted or Shell Channel Fluting)
      addBox(0.08, 0.1, plinthTop, 0.92, 0.31, backTop, item.color, {
        crownDome: item.variant === 'curved_lounge' || item.variant === 'shell_chair' ? 6.2 : 3.6,
        tuftDots: item.variant === 'shell_chair' || item.variant === 'sculpted_chair' ? 0 : isDouble ? 6 : 3,
        diamondTuft: item.variant === 'chesterfield' || item.variant === 'imperial' || item.variant === 'wingback',
        tuftColor: item.accentColor,
        velvetSheen: isVelvet,
        leatherStitch: isLeather,
        channelLines: item.variant === 'shell_chair' ? 6 : item.variant === 'sculpted_chair' ? 3 : 0,
        pipingColor: rgba(item.accentColor, 0.64),
      });

      if (item.variant === 'throne') {
        addBox(0.32, 0.11, backTop, 0.68, 0.27, backTop + 0.22, item.trimColor, {
          crownDome: 5.0,
          metallic: 'brass',
          pipingColor: item.accentColor,
        });
      } else if (item.variant === 'wingback') {
        addBox(0.08, 0.28, armTop, 0.22, 0.48, backTop - 0.08, item.color, {
          crownDome: 2.8,
          leatherStitch: isLeather,
        });
        addBox(0.78, 0.28, armTop, 0.92, 0.48, backTop - 0.08, item.color, {
          crownDome: 2.8,
          leatherStitch: isLeather,
        });
      }

      // Tailored Seat Cushions + Contrast Throw Pillows + Cashmere Blanket
      if (isDouble) {
        addBox(0.18, 0.3, plinthTop, 0.495, 0.91, seatTop, shadeColor(item.color, 6), {
          crownDome: 3.6,
          velvetSheen: isVelvet,
          leatherStitch: isLeather,
          pipingColor: rgba(shadeColor(item.color, -34), 0.85),
        });
        addBox(0.505, 0.3, plinthTop, 0.82, 0.91, seatTop, shadeColor(item.color, 10), {
          crownDome: 3.6,
          velvetSheen: isVelvet,
          leatherStitch: isLeather,
          pipingColor: rgba(shadeColor(item.color, -34), 0.85),
        });
        // Folded knit cashmere throw over armrest/seat edge
        addBox(0.67, 0.44, seatTop - 0.01, 0.83, 0.94, seatTop + 0.04, item.accentColor, {
          crownDome: 1.6,
          slats: 4,
        });
        // Plush corner throw pillows
        addBox(0.21, 0.31, seatTop, 0.35, 0.48, seatTop + 0.24, item.accentColor, {
          crownDome: 3.0,
          pipingColor: shadeColor(item.accentColor, -28),
        });
        addBox(0.66, 0.31, seatTop, 0.79, 0.48, seatTop + 0.22, shadeColor(item.accentColor, -14), {
          crownDome: 3.0,
        });
      } else {
        addBox(0.19, 0.3, plinthTop, 0.81, 0.91, seatTop, shadeColor(item.color, 8), {
          crownDome: 3.8,
          velvetSheen: isVelvet,
          leatherStitch: isLeather,
          pipingColor: rgba(shadeColor(item.color, -34), 0.85),
        });
        if (item.type === 'armchair') {
          addBox(0.32, 0.31, seatTop, 0.68, 0.46, seatTop + 0.2, item.accentColor, {
            crownDome: 2.5,
            pipingColor: shadeColor(item.accentColor, -26),
          });
        }
      }

      // Sculpted Rolled Armrests + Brass Nailhead Studs along front bolster face
      addBox(0.06, 0.22, plinthTop, 0.2, 0.9, armTop, shadeColor(item.color, -2), {
        crownDome: 3.8,
        velvetSheen: isVelvet,
        leatherStitch: isLeather,
        pipingColor: rgba(item.accentColor, 0.56),
      });
      addBox(0.8, 0.22, plinthTop, 0.94, 0.9, armTop, shadeColor(item.color, -6), {
        crownDome: 3.8,
        velvetSheen: isVelvet,
        leatherStitch: isLeather,
        pipingColor: rgba(item.accentColor, 0.56),
      });
      addCustom(0.06, 0.88, plinthTop + 0.05, 0.94, 0.92, armTop - 0.04, () => {
        for (const u of [0.1, 0.13, 0.16, 0.84, 0.87, 0.9]) {
          for (const wy of [0.42, 0.54, 0.65]) {
            const stud = localToWorld(u, 0.91, placed.x, placed.z, fw, fd, rot);
            const sp = worldToScreen(stud.wx, stud.wz, wy, originX, originY, zoom);
            ctx.fillStyle = item.accentColor;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 1.05 * zoom, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
      break;
    }

    case 'table':
    case 'desk': {
      const isRound = item.variant === 'bistro_round';
      if (isRound) {
        const cPos = localToWorld(0.5, 0.5, placed.x, placed.z, fw, fd, rot);
        addCustom(0.22, 0.22, 0, 0.78, 0.78, 0.92, () => {
          drawWorldIsoCylinder(
            ctx,
            cPos.wx,
            cPos.wz,
            0,
            0.07,
            0.3,
            originX,
            originY,
            zoom,
            item.trimColor,
            undefined,
            item.accentColor,
            true
          );
          drawWorldIsoCylinder(ctx, cPos.wx, cPos.wz, 0.07, 0.69, 0.065, originX, originY, zoom, item.trimColor);
          drawWorldIsoCylinder(
            ctx,
            cPos.wx,
            cPos.wz,
            0.68,
            0.76,
            0.48,
            originX,
            originY,
            zoom,
            shadeColor(item.color, -10),
            item.color,
            item.accentColor
          );

          // Porcelain saucer, espresso cup + gentle animated steam
          const cupW = localToWorld(0.62, 0.52, placed.x, placed.z, fw, fd, rot);
          drawWorldIsoCylinder(ctx, cupW.wx, cupW.wz, 0.76, 0.78, 0.1, originX, originY, zoom, '#f8fafc', '#ffffff');
          drawWorldIsoCylinder(ctx, cupW.wx, cupW.wz, 0.78, 0.87, 0.062, originX, originY, zoom, '#f8fafc', '#6b2f0e');
          const cupTop = worldToScreen(cupW.wx, cupW.wz, 0.89, originX, originY, zoom);
          ctx.beginPath();
          ctx.moveTo(cupTop.x, cupTop.y);
          ctx.quadraticCurveTo(
            cupTop.x + Math.sin(timeSec * 3) * 3 * zoom,
            cupTop.y - 6 * zoom,
            cupTop.x + 1.5 * zoom,
            cupTop.y - 11 * zoom
          );
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
          ctx.lineWidth = Math.max(0.8, 1.1 * zoom);
          ctx.stroke();

          // Croissant on marble plate
          const plateW = localToWorld(0.36, 0.46, placed.x, placed.z, fw, fd, rot);
          drawWorldIsoCylinder(ctx, plateW.wx, plateW.wz, 0.76, 0.78, 0.125, originX, originY, zoom, '#f1f5f9', '#ffffff');
          drawWorldIsoCylinder(ctx, plateW.wx, plateW.wz, 0.78, 0.83, 0.068, originX, originY, zoom, '#d97706', '#f59e0b');
        });
        break;
      }

      if (item.variant === 'glass_coffee') {
        // Sculptural crossed brass legs visible under tempered smoked glass
        addBox(0.22, 0.24, 0, 0.78, 0.76, 0.06, item.trimColor, { metallic: 'brass' });
        addCustom(0.18, 0.2, 0.04, 0.82, 0.8, 0.42, () => {
          const a0 = localToWorld(0.22, 0.24, placed.x, placed.z, fw, fd, rot);
          const a1 = localToWorld(0.78, 0.76, placed.x, placed.z, fw, fd, rot);
          const b0 = localToWorld(0.22, 0.76, placed.x, placed.z, fw, fd, rot);
          const b1 = localToWorld(0.78, 0.24, placed.x, placed.z, fw, fd, rot);
          const p0 = worldToScreen(a0.wx, a0.wz, 0.05, originX, originY, zoom);
          const p1 = worldToScreen(a1.wx, a1.wz, 0.4, originX, originY, zoom);
          const q0 = worldToScreen(b0.wx, b0.wz, 0.05, originX, originY, zoom);
          const q1 = worldToScreen(b1.wx, b1.wz, 0.4, originX, originY, zoom);
          ctx.strokeStyle = item.accentColor;
          ctx.lineWidth = Math.max(2.2, 3 * zoom);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.moveTo(q0.x, q0.y);
          ctx.lineTo(q1.x, q1.y);
          ctx.stroke();
        });
        addBox(0.08, 0.1, 0.4, 0.92, 0.9, 0.46, item.color, {
          glass: true,
          pipingColor: rgba(item.accentColor, 0.72),
        });
        addBox(0.24, 0.34, 0.46, 0.48, 0.66, 0.52, '#f8fafc', { pipingColor: '#cbd5e1' });
        addBox(0.26, 0.36, 0.52, 0.46, 0.64, 0.56, '#1e3a8a');
        break;
      }

      const legTop = 0.68;
      const topH = 0.78;
      const isDesk = item.type === 'desk';

      if (isDesk) {
        addBox(0.08, 0.12, 0, 0.34, 0.88, legTop, item.color, {
          slats: 2,
          tuftDots: 2,
          tuftColor: item.accentColor,
          woodGrain: isWood,
        });
        addBox(0.66, 0.12, 0, 0.92, 0.88, legTop, item.color, {
          slats: 2,
          tuftDots: 2,
          tuftColor: item.accentColor,
          woodGrain: isWood,
        });
        addBox(0.34, 0.12, 0.46, 0.66, 0.86, legTop, shadeColor(item.color, -8), {
          tuftDots: 1,
          tuftColor: item.accentColor,
        });
      } else {
        addCustom(0.08, 0.1, 0, 0.92, 0.9, legTop, () => {
          for (const [lu, lv] of [[0.13, 0.16], [0.87, 0.16], [0.13, 0.84], [0.87, 0.84]]) {
            const wPos = localToWorld(lu, lv, placed.x, placed.z, fw, fd, rot);
            drawTurnedLeg(ctx, wPos.wx, wPos.wz, legTop, originX, originY, zoom, item.trimColor, item.accentColor, 2.4);
          }
        });
        addBox(0.11, 0.14, 0.57, 0.89, 0.86, legTop, shadeColor(item.color, -16), { woodGrain: isWood });
      }

      // Chamfered & Beveled Tabletop Slab
      addBox(0.06, 0.08, legTop, 0.94, 0.92, topH, item.color, {
        woodGrain: isWood,
        marbleVeins: isMarble,
        glass: item.material === 'glass',
        bevelEdge: true,
        pipingColor: rgba(item.trimColor, 0.7),
      });

      if (isDesk) {
        if (item.variant === 'vanity') {
          addBox(0.26, 0.14, topH, 0.74, 0.22, topH + 0.62, item.trimColor, { metallic: 'brass' });
          addBox(0.31, 0.21, topH + 0.06, 0.69, 0.24, topH + 0.56, isLit ? '#bae6fd' : '#475569', {
            glass: true,
          });
          // Hollywood Perimeter Vanity Bulbs
          addCustom(0.26, 0.2, topH + 0.04, 0.74, 0.26, topH + 0.64, () => {
            if (isLit) drawIsoGlowPool(ctx, base.x, base.y - 26 * zoom, 32 * zoom, '#fde68a', 0.24);
            for (const [bu, bwy] of [
              [0.3, topH + 0.14],
              [0.3, topH + 0.36],
              [0.36, topH + 0.56],
              [0.5, topH + 0.58],
              [0.64, topH + 0.56],
              [0.7, topH + 0.36],
              [0.7, topH + 0.14],
            ]) {
              const bp = localToWorld(bu, 0.24, placed.x, placed.z, fw, fd, rot);
              const bs = worldToScreen(bp.wx, bp.wz, bwy, originX, originY, zoom);
              ctx.fillStyle = isLit ? '#fef08a' : '#64748b';
              ctx.beginPath();
              ctx.arc(bs.x, bs.y, 1.8 * zoom, 0, Math.PI * 2);
              ctx.fill();
            }
          });
          addBox(0.14, 0.45, topH, 0.22, 0.62, topH + 0.16, item.accentColor, { glass: true });
          addBox(0.76, 0.45, topH, 0.85, 0.62, topH + 0.14, '#f472b6', { glass: true });
        } else {
          // Executive leather blotter, dual-screen/widescreen monitor with UI graph, leather mouse pad, brass banker lamp, books & mug
          addBox(0.3, 0.4, topH, 0.7, 0.8, topH + 0.02, '#0f172a', { leatherStitch: true });
          addBox(0.72, 0.48, topH, 0.84, 0.68, topH + 0.02, '#1e293b', { leatherStitch: true });
          addBox(0.45, 0.22, topH, 0.55, 0.3, topH + 0.12, '#94a3b8');
          addBox(0.24, 0.2, topH + 0.1, 0.76, 0.26, topH + 0.47, '#090f1f', { bevelEdge: true });
          addBox(0.27, 0.25, topH + 0.13, 0.73, 0.27, topH + 0.44, isLit ? '#38bdf8' : '#1e293b', {
            rimHighlight: 0.46,
            channelLines: 4,
          });
          // Keyboard & mouse on blotter
          addBox(0.37, 0.48, topH + 0.02, 0.63, 0.58, topH + 0.04, '#334155', { slats: 6 });
          addBox(0.75, 0.53, topH + 0.02, 0.8, 0.6, topH + 0.045, '#e2e8f0', { crownDome: 1.4 });
          addBox(0.1, 0.22, topH, 0.2, 0.36, topH + 0.05, item.accentColor, { metallic: 'brass' });
          addBox(0.13, 0.26, topH + 0.05, 0.17, 0.32, topH + 0.28, item.accentColor, { metallic: 'brass' });
          addBox(0.09, 0.22, topH + 0.28, 0.21, 0.36, topH + 0.37, isLit ? '#10b981' : '#334155', {
            crownDome: 2.4,
          });
          addBox(0.78, 0.7, topH, 0.88, 0.85, topH + 0.06, '#7f1d1d', { pipingColor: '#f5c451' });
          addBox(0.79, 0.71, topH + 0.06, 0.87, 0.84, topH + 0.11, '#1e3a8a', { pipingColor: '#f5c451' });
          addBox(0.18, 0.66, topH, 0.26, 0.76, topH + 0.09, '#f8fafc');
        }
      } else {
        // Formal dining centerpiece: brass tray + glowing candles + crystal wine goblets
        const cPos = localToWorld(0.5, 0.5, placed.x, placed.z, fw, fd, rot);
        addCustom(0.32, 0.34, topH, 0.68, 0.68, topH + 0.28, () => {
          drawWorldIsoCylinder(ctx, cPos.wx, cPos.wz, topH, topH + 0.035, 0.18, originX, originY, zoom, item.trimColor, item.trimColor, item.accentColor);
          drawWorldIsoCylinder(ctx, cPos.wx, cPos.wz, topH + 0.035, topH + 0.18, 0.07, originX, originY, zoom, item.accentColor);
          if (isLit) {
            const fPt = worldToScreen(cPos.wx, cPos.wz, topH + 0.2, originX, originY, zoom);
            drawIsoGlowPool(ctx, fPt.x, fPt.y, 18 * zoom, '#fde68a', 0.28);
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.ellipse(fPt.x, fPt.y - 2 * zoom, 1.8 * zoom, 3.2 * zoom, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          for (const [gu, gv] of [[0.28, 0.58], [0.72, 0.42]]) {
            const gp = localToWorld(gu, gv, placed.x, placed.z, fw, fd, rot);
            drawWorldIsoCylinder(ctx, gp.wx, gp.wz, topH, topH + 0.12, 0.05, originX, originY, zoom, '#bae6fd', '#e0f2fe', '#ffffff');
          }
        });
      }
      break;
    }

    case 'bed': {
      for (const [lu0, lv0, lu1, lv1] of [
        [0.06, 0.06, 0.13, 0.13],
        [0.87, 0.06, 0.94, 0.13],
        [0.06, 0.87, 0.13, 0.94],
        [0.87, 0.87, 0.94, 0.94],
      ]) {
        addBox(lu0, lv0, 0, lu1, lv1, 0.14, item.accentColor, { metallic: 'brass' });
      }

      addBox(0.05, 0.05, 0.12, 0.95, 0.95, 0.34, item.trimColor, {
        woodGrain: true,
        bevelEdge: true,
        pipingColor: rgba(item.accentColor, 0.45),
      });

      // Tall Diamond-Tufted Headboard + Twin Brass Reading Sconces
      addBox(0.05, 0.04, 0.34, 0.95, 0.17, 1.24, item.trimColor, {
        crownDome: 5.0,
        tuftDots: item.variant === 'japandi_bed' ? 0 : 4,
        diamondTuft: item.variant !== 'japandi_bed',
        tuftColor: item.accentColor,
        velvetSheen: isVelvet,
        channelLines: item.variant === 'japandi_bed' ? 6 : 0,
        pipingColor: item.accentColor,
      });

      if (item.variant === 'japandi_bed') {
        addBox(0.0, 0.06, 0.16, 0.13, 0.28, 0.38, item.trimColor, { woodGrain: true });
        addBox(0.87, 0.06, 0.16, 1.0, 0.28, 0.38, item.trimColor, { woodGrain: true });
        addBox(0.03, 0.12, 0.38, 0.11, 0.24, 0.56, isLit ? '#fef08a' : '#94a3b8', { crownDome: 2 });
        addBox(0.89, 0.12, 0.38, 0.97, 0.24, 0.56, isLit ? '#fef08a' : '#94a3b8', { crownDome: 2 });
      } else {
        addBox(0.11, 0.17, 0.84, 0.17, 0.24, 0.98, isLit ? '#fde68a' : '#64748b', { metallic: 'brass' });
        addBox(0.83, 0.17, 0.84, 0.89, 0.24, 0.98, isLit ? '#fde68a' : '#64748b', { metallic: 'brass' });
      }

      if (isLit) {
        addCustom(0.04, 0.12, 0.4, 0.96, 0.3, 1.05, () => {
          const sL = localToWorld(0.14, 0.2, placed.x, placed.z, fw, fd, rot);
          const sR = localToWorld(0.86, 0.2, placed.x, placed.z, fw, fd, rot);
          const pL = worldToScreen(sL.wx, sL.wz, 0.88, originX, originY, zoom);
          const pR = worldToScreen(sR.wx, sR.wz, 0.88, originX, originY, zoom);
          drawIsoGlowPool(ctx, pL.x, pL.y, 16 * zoom, '#fde68a', 0.24);
          drawIsoGlowPool(ctx, pR.x, pR.y, 16 * zoom, '#fde68a', 0.24);
        });
      }

      if (item.variant === 'canopy_vip') {
        for (const [pu0, pv0, pu1, pv1] of [
          [0.05, 0.05, 0.11, 0.11],
          [0.89, 0.05, 0.95, 0.11],
          [0.05, 0.89, 0.11, 0.95],
          [0.89, 0.89, 0.95, 0.95],
        ]) {
          addBox(pu0, pv0, 0.34, pu1, pv1, 1.68, item.trimColor, { metallic: 'brass' });
        }
        addBox(0.05, 0.05, 1.6, 0.95, 0.95, 1.68, item.accentColor, { glass: true });
        // Sheer gathered corner drapery panels
        addBox(0.06, 0.08, 0.36, 0.16, 0.22, 1.58, '#e2e8f0', { glass: true, slats: 2 });
        addBox(0.84, 0.08, 0.36, 0.94, 0.22, 1.58, '#e2e8f0', { glass: true, slats: 2 });
      } else {
        // Turned footboard corner finials
        addBox(0.05, 0.9, 0.34, 0.11, 0.96, 0.56, item.trimColor, { metallic: 'brass', crownDome: 2.2 });
        addBox(0.89, 0.9, 0.34, 0.95, 0.96, 0.56, item.trimColor, { metallic: 'brass', crownDome: 2.2 });
      }

      // Multi-layered mattress, folded sheet cuff, quilted duvet & luxury throw
      addBox(0.09, 0.17, 0.34, 0.91, 0.92, 0.54, '#f8fafc', { crownDome: 2.2 });
      addBox(0.08, 0.38, 0.38, 0.92, 0.48, 0.6, '#ffffff', { crownDome: 2.2, pipingColor: '#e2e8f0' });
      addBox(0.08, 0.45, 0.38, 0.92, 0.93, 0.59, item.color, {
        crownDome: 3.4,
        velvetSheen: isVelvet,
        leatherStitch: true,
        pipingColor: rgba(item.accentColor, 0.72),
      });
      // Diamond quilted stitching pattern on duvet surface
      addCustom(0.12, 0.48, 0.59, 0.88, 0.9, 0.62, () => {
        ctx.strokeStyle = rgba(item.accentColor, 0.28);
        ctx.lineWidth = Math.max(0.6, 0.8 * zoom);
        for (const u of [0.24, 0.42, 0.6, 0.78]) {
          const pA = localToWorld(u, 0.48, placed.x, placed.z, fw, fd, rot);
          const pB = localToWorld(Math.min(0.88, u + 0.16), 0.7, placed.x, placed.z, fw, fd, rot);
          const sA = worldToScreen(pA.wx, pA.wz, 0.605, originX, originY, zoom);
          const sB = worldToScreen(pB.wx, pB.wz, 0.605, originX, originY, zoom);
          ctx.beginPath();
          ctx.moveTo(sA.x, sA.y);
          ctx.lineTo(sB.x, sB.y);
          ctx.stroke();
        }
      });
      addBox(0.08, 0.72, 0.4, 0.92, 0.88, 0.61, item.accentColor, { crownDome: 1.8, slats: 4 });

      // 4 layered pillows (rear sleeping pillows + front contrast sham pillows)
      addBox(0.14, 0.18, 0.54, 0.47, 0.35, 0.72, '#ffffff', { crownDome: 3.4, pipingColor: '#cbd5e1' });
      addBox(0.53, 0.18, 0.54, 0.86, 0.35, 0.72, '#f1f5f9', { crownDome: 3.4, pipingColor: '#cbd5e1' });
      addBox(0.18, 0.28, 0.56, 0.43, 0.41, 0.71, item.accentColor, { crownDome: 2.8, pipingColor: shadeColor(item.accentColor, -24) });
      addBox(0.57, 0.28, 0.56, 0.82, 0.41, 0.71, item.accentColor, { crownDome: 2.8, pipingColor: shadeColor(item.accentColor, -24) });
      break;
    }

    case 'plant': {
      const cPos = localToWorld(0.5, 0.5, placed.x, placed.z, fw, fd, rot);
      const sway = Math.sin(timeSec * 1.6 + placed.x * 0.7 + placed.z * 0.5) * 1.7 * zoom;
      const v = item.variant;

      if (v === 'herb_box') {
        // Raised cedar planter box filled with aromatic rosemary, lavender, basil & mint
        addBox(0.1, 0.22, 0, 0.9, 0.78, 0.36, item.trimColor, {
          woodGrain: true,
          slats: 4,
          bevelEdge: true,
          pipingColor: rgba('#2b170c', 0.65),
        });
        addBox(0.14, 0.26, 0.33, 0.86, 0.74, 0.38, '#26180f');
        addCustom(0.12, 0.24, 0.36, 0.88, 0.76, 1.05, () => {
          const soilTop = worldToScreen(cPos.wx, cPos.wz, 0.39, originX, originY, zoom);
          drawMossCushion(ctx, soilTop.x - 10 * zoom, soilTop.y + 1 * zoom, 8 * zoom, 4 * zoom, zoom, item.color, '#84cc16', 2);
          drawMossCushion(ctx, soilTop.x + 9 * zoom, soilTop.y + 1 * zoom, 7.5 * zoom, 3.8 * zoom, zoom, item.color, '#84cc16', 5);
          for (const [lu, lv, fl, seed] of [
            [0.24, 0.45, undefined, 1],
            [0.44, 0.4, '#a855f7', 2],
            [0.64, 0.46, '#c084fc', 3],
            [0.34, 0.6, '#ffffff', 4],
            [0.58, 0.6, undefined, 5],
            [0.76, 0.52, '#a855f7', 6],
          ] as Array<[number, number, string | undefined, number]>) {
            const hp = worldToScreen(placed.x + fw * lu, placed.z + fd * lv, 0.38, originX, originY, zoom);
            drawGrassTuft(ctx, hp.x, hp.y, 1.08, zoom, item.color, '#84cc16', timeSec, seed + placed.x, fl);
          }
          // Tiny wooden botanical label stake
          ctx.beginPath();
          ctx.moveTo(soilTop.x + 11 * zoom, soilTop.y + 4 * zoom);
          ctx.lineTo(soilTop.x + 13 * zoom, soilTop.y - 4 * zoom);
          ctx.strokeStyle = '#e7d8c1';
          ctx.lineWidth = Math.max(1.4, 2.0 * zoom);
          ctx.stroke();
        });
        break;
      }

      if (v === 'moss_rock') {
        addCustom(0.12, 0.14, 0, 0.88, 0.86, 1.05, () => {
          // Layered natural slate boulders
          const rocks = [
            { dx: -9, dy: -4, rx: 14, ry: 9, shade: -8 },
            { dx: 8, dy: -2, rx: 12, ry: 8, shade: 4 },
            { dx: -1, dy: -11, rx: 11, ry: 8.5, shade: 14 },
          ];
          for (const rk of rocks) {
            const bx = base.x + rk.dx * zoom;
            const by = base.y + rk.dy * zoom;
            const rGrad = ctx.createRadialGradient(bx - rk.rx * 0.3 * zoom, by - rk.ry * 0.4 * zoom, 1, bx, by, rk.rx * zoom);
            rGrad.addColorStop(0, shadeColor(item.trimColor, rk.shade + 24));
            rGrad.addColorStop(0.55, shadeColor(item.trimColor, rk.shade));
            rGrad.addColorStop(1, shadeColor(item.trimColor, rk.shade - 32));
            ellipsePath(ctx, bx, by, rk.rx * zoom, rk.ry * zoom);
            ctx.fillStyle = rGrad;
            ctx.fill();
            ctx.strokeStyle = rgba('#0f172a', 0.72);
            ctx.lineWidth = Math.max(0.8, 1.0 * zoom);
            ctx.stroke();
          }

          // Thick velvety emerald moss caps + wild grass + forest mushrooms
          drawMossCushion(ctx, base.x - 10 * zoom, base.y - 8 * zoom, 11.5 * zoom, 5.8 * zoom, zoom, item.color, item.accentColor, 2);
          drawMossCushion(ctx, base.x + 1 * zoom, base.y - 16 * zoom, 10 * zoom, 5.2 * zoom, zoom, item.color, item.accentColor, 4);
          drawMossCushion(ctx, base.x + 9 * zoom, base.y - 5 * zoom, 9.5 * zoom, 4.8 * zoom, zoom, item.color, item.accentColor, 7);

          drawFernFrond(ctx, base.x - 4 * zoom, base.y - 14 * zoom, -14 + sway * 0.4, -14, 5, zoom, item.color, item.accentColor);
          drawFernFrond(ctx, base.x + 3 * zoom, base.y - 13 * zoom, 15 + sway * 0.5, -12, 4, zoom, item.color, item.accentColor);
          drawGrassTuft(ctx, base.x - 14 * zoom, base.y + 3 * zoom, 0.95, zoom, item.color, item.accentColor, timeSec, 2);
          drawGrassTuft(ctx, base.x + 13 * zoom, base.y + 2 * zoom, 0.9, zoom, item.color, item.accentColor, timeSec, 6, '#f8fafc');
          drawTrailingVineStrand(ctx, base.x + 6 * zoom, base.y - 7 * zoom, 12, zoom, sway * 0.4, item.color, item.accentColor, 3);
        });
        break;
      }

      if (v === 'vine_pillar') {
        addCustom(0.18, 0.18, 0, 0.82, 0.82, 1.82, () => {
          // Architectural stone plinth + fluted limestone shaft + capital
          drawWorldIsoCylinder(ctx, cPos.wx, cPos.wz, 0, 0.18, 0.34, originX, originY, zoom, item.trimColor, shadeColor(item.trimColor, 14), rgba('#ffffff', 0.25));
          drawWorldIsoCylinder(ctx, cPos.wx, cPos.wz, 0.18, 1.54, 0.21, originX, originY, zoom, shadeColor(item.trimColor, 6), shadeColor(item.trimColor, 18), rgba('#ffffff', 0.24), true);
          drawWorldIsoCylinder(ctx, cPos.wx, cPos.wz, 1.54, 1.68, 0.31, originX, originY, zoom, shadeColor(item.trimColor, 12), shadeColor(item.trimColor, 24), rgba('#ffffff', 0.32));

          // Moss at base + cascading jasmine-studded ivy wrapping around column
          drawMossCushion(ctx, base.x - 6 * zoom, base.y - 2 * zoom, 9 * zoom, 4.5 * zoom, zoom, item.color, '#84cc16', 3);
          drawMossCushion(ctx, base.x + 7 * zoom, base.y - 1 * zoom, 8 * zoom, 4 * zoom, zoom, item.color, '#84cc16', 5);
          const capPt = worldToScreen(cPos.wx, cPos.wz, 1.62, originX, originY, zoom);
          drawMossCushion(ctx, capPt.x, capPt.y - 2 * zoom, 13 * zoom, 5.5 * zoom, zoom, item.color, '#a3e635', 1);
          drawTrailingVineStrand(ctx, capPt.x - 9 * zoom, capPt.y + 1 * zoom, 46, zoom, sway * 0.45, item.color, '#a3e635', 1, item.accentColor);
          drawTrailingVineStrand(ctx, capPt.x + 1 * zoom, capPt.y + 3 * zoom, 52, zoom, sway * 0.55, item.color, '#a3e635', 2, item.accentColor);
          drawTrailingVineStrand(ctx, capPt.x + 9 * zoom, capPt.y + 1 * zoom, 42, zoom, sway * 0.4, item.color, '#a3e635', 4, item.accentColor);
        });
        break;
      }

      if (v === 'bamboo_grove') {
        addCustom(0.14, 0.14, 0, 0.86, 0.86, 1.72, () => {
          // Dark slate basin + mossy cushion bed
          drawWorldIsoCylinder(ctx, cPos.wx, cPos.wz, 0, 0.22, 0.39, originX, originY, zoom, item.trimColor, '#1f2937', rgba('#94a3b8', 0.3));
          const soilPt = worldToScreen(cPos.wx, cPos.wz, 0.23, originX, originY, zoom);
          drawMossCushion(ctx, soilPt.x - 6 * zoom, soilPt.y + 1 * zoom, 11 * zoom, 5.5 * zoom, zoom, '#235e31', item.accentColor, 2);
          drawMossCushion(ctx, soilPt.x + 7 * zoom, soilPt.y + 1.5 * zoom, 10 * zoom, 5 * zoom, zoom, '#286b37', item.accentColor, 6);

          // 5 segmented bamboo culms with horizontal nodes & pointed bamboo leaves
          const stalks = [
            { ox: -10, h: 46, w: 3.1, lean: -2 },
            { ox: -4, h: 58, w: 3.5, lean: 1 },
            { ox: 2, h: 52, w: 3.2, lean: -1 },
            { ox: 8, h: 44, w: 2.9, lean: 3 },
            { ox: 12, h: 36, w: 2.6, lean: 4 },
          ];
          for (const st of stalks) {
            const x0 = soilPt.x + st.ox * zoom;
            const y0 = soilPt.y;
            const x1 = x0 + st.lean * zoom + sway * (st.h / 55);
            const y1 = y0 - st.h * zoom;
            const bGrad = ctx.createLinearGradient(x0 - st.w * zoom, y0, x0 + st.w * zoom, y0);
            bGrad.addColorStop(0, shadeColor(item.color, 26));
            bGrad.addColorStop(0.6, item.color);
            bGrad.addColorStop(1, shadeColor(item.color, -32));
            ctx.beginPath();
            ctx.moveTo(x0 - st.w * 0.55 * zoom, y0);
            ctx.lineTo(x1 - st.w * 0.45 * zoom, y1);
            ctx.lineTo(x1 + st.w * 0.45 * zoom, y1);
            ctx.lineTo(x0 + st.w * 0.55 * zoom, y0);
            ctx.closePath();
            ctx.fillStyle = bGrad;
            ctx.fill();

            // Segment node rings
            for (const f of [0.24, 0.48, 0.72, 0.92]) {
              const nx = x0 + (x1 - x0) * f;
              const ny = y0 + (y1 - y0) * f;
              ctx.beginPath();
              ctx.moveTo(nx - st.w * 0.62 * zoom, ny);
              ctx.lineTo(nx + st.w * 0.62 * zoom, ny);
              ctx.strokeStyle = '#bef264';
              ctx.lineWidth = Math.max(0.9, 1.15 * zoom);
              ctx.stroke();
            }

            // Narrow lance bamboo leaf sprays
            for (const ang of [-0.95, -0.35, 0.45, 1.05]) {
              ctx.save();
              ctx.translate(x1, y1 + 4 * zoom);
              ctx.rotate(ang);
              ellipsePath(ctx, 5.5 * zoom, 0, 6.2 * zoom, 1.55 * zoom);
              ctx.fillStyle = ang < 0 ? shadeColor(item.accentColor, -8) : item.color;
              ctx.fill();
              ctx.restore();
            }
          }
        });
        break;
      }

      const isBonsai = v === 'bonsai';
      const isPalm = v === 'palm';
      const isOlive = v === 'olive';
      const isFloral = v === 'floral_urn';
      const isHangingVines = v === 'hanging_vines';
      const isFern = v === 'fern_clump';
      const isBird = v === 'bird_paradise';

      addCustom(0.18, 0.18, 0, 0.82, 0.82, 1.62, () => {
        const potH = isBonsai ? 0.22 : isHangingVines ? 0.62 : isFern ? 0.34 : 0.44;
        const potR = isBonsai ? 0.36 : isHangingVines ? 0.24 : 0.29;
        drawWorldIsoCylinder(
          ctx,
          cPos.wx,
          cPos.wz,
          0,
          potH,
          potR,
          originX,
          originY,
          zoom,
          item.trimColor,
          '#2b1b12',
          shadeColor(item.trimColor, 18),
          !isBonsai && !isFern
        );
        drawWorldIsoCylinder(
          ctx,
          cPos.wx,
          cPos.wz,
          potH - 0.03,
          potH + 0.04,
          potR + 0.025,
          originX,
          originY,
          zoom,
          shadeColor(item.trimColor, 16),
          '#2b1b12',
          rgba('#ffffff', 0.24)
        );

        const soilPt = worldToScreen(cPos.wx, cPos.wz, potH + 0.02, originX, originY, zoom);
        // Living moss mulch covering potting soil
        drawMossCushion(ctx, soilPt.x, soilPt.y + 0.5 * zoom, potR * TILE_W * 0.4 * zoom, potR * TILE_H * 0.36 * zoom, zoom, '#235e30', '#84cc16', 1);

        if (isHangingVines) {
          // Lush crown + 7 cascading pothos/ivy trailing strands down the terracotta pedestal
          drawMossCushion(ctx, soilPt.x, soilPt.y - 4 * zoom, 15 * zoom, 7.5 * zoom, zoom, item.color, item.accentColor, 4);
          for (const lf of [
            { x: -11, y: -12, rx: 8.5, ry: 5, r: -0.5 },
            { x: 0, y: -15, rx: 9, ry: 5.2, r: 0.05 },
            { x: 11, y: -11, rx: 8.5, ry: 5, r: 0.55 },
          ]) {
            ctx.save();
            ctx.translate(soilPt.x + lf.x * zoom, soilPt.y + lf.y * zoom);
            ctx.rotate(lf.r);
            ellipsePath(ctx, 0, 0, lf.rx * zoom, lf.ry * zoom);
            ctx.fillStyle = shadeColor(item.color, 12);
            ctx.fill();
            ctx.restore();
          }
          for (const st of [
            { ox: -12, len: 28, seed: 1 },
            { ox: -6, len: 34, seed: 2 },
            { ox: -1, len: 38, seed: 3 },
            { ox: 5, len: 33, seed: 4 },
            { ox: 11, len: 26, seed: 5 },
          ]) {
            drawTrailingVineStrand(ctx, soilPt.x + st.ox * zoom, soilPt.y - 1 * zoom, st.len, zoom, sway * 0.55, item.color, item.accentColor, st.seed);
          }
          return;
        }

        if (isFern) {
          // Arching forest fern fronds + wild grasses around pot rim
          const fronds = [
            { dx: -20, dy: -16, c: 8 },
            { dx: -14, dy: -28, c: 7 },
            { dx: -4, dy: -34, c: 5 },
            { dx: 7, dy: -32, c: 5 },
            { dx: 16, dy: -24, c: 7 },
            { dx: 21, dy: -14, c: 8 },
            { dx: -8, dy: -14, c: 4 },
            { dx: 9, dy: -12, c: 4 },
          ];
          for (const fr of fronds) {
            drawFernFrond(ctx, soilPt.x, soilPt.y, fr.dx + sway * 0.65, fr.dy, fr.c, zoom, item.color, item.accentColor);
          }
          drawGrassTuft(ctx, soilPt.x - 10 * zoom, soilPt.y + 3 * zoom, 0.85, zoom, item.color, item.accentColor, timeSec, 2);
          drawGrassTuft(ctx, soilPt.x + 10 * zoom, soilPt.y + 3 * zoom, 0.85, zoom, item.color, item.accentColor, timeSec, 5);
          return;
        }

        if (isBonsai) {
          // Gnarled S-curved woody bonsai trunk + nebari root flare
          ctx.beginPath();
          ctx.moveTo(soilPt.x - 3.5 * zoom, soilPt.y + 1.5 * zoom);
          ctx.bezierCurveTo(
            soilPt.x - 16 * zoom,
            soilPt.y - 10 * zoom,
            soilPt.x + 14 * zoom,
            soilPt.y - 22 * zoom,
            soilPt.x - 4 * zoom + sway * 0.5,
            soilPt.y - 34 * zoom
          );
          ctx.strokeStyle = '#5c3c24';
          ctx.lineWidth = Math.max(3, 4.6 * zoom);
          ctx.lineCap = 'round';
          ctx.stroke();

          ellipsePath(ctx, soilPt.x + 9 * zoom, soilPt.y + 2 * zoom, 4.8 * zoom, 2.9 * zoom);
          ctx.fillStyle = '#64748b';
          ctx.fill();
        } else {
          const stemTips = isPalm
            ? [
                { dx: -20, dy: -28, c: -8 },
                { dx: -11, dy: -42, c: -5 },
                { dx: 0, dy: -47, c: 2 },
                { dx: 13, dy: -40, c: 6 },
                { dx: 21, dy: -26, c: 9 },
              ]
            : [
                { dx: -14, dy: -32, c: -5 },
                { dx: 0, dy: -45, c: 2 },
                { dx: 14, dy: -30, c: 7 },
                { dx: -17, dy: -22, c: -10 },
                { dx: 16, dy: -20, c: 10 },
              ];

          for (const st of stemTips) {
            ctx.beginPath();
            ctx.moveTo(soilPt.x, soilPt.y);
            ctx.quadraticCurveTo(
              soilPt.x + st.c * zoom,
              soilPt.y + st.dy * 0.55 * zoom,
              soilPt.x + st.dx * zoom + sway * 0.85,
              soilPt.y + st.dy * zoom
            );
            ctx.strokeStyle = isOlive || v === 'ficus' ? '#6b4b33' : '#3b6e3c';
            ctx.lineWidth = Math.max(1.8, (isOlive ? 3.2 : 2.3) * zoom);
            ctx.stroke();
          }
        }

        if (v === 'monstera') {
          const mLeaves = [
            { x: -14, y: -23, len: 13.5, wid: 8.8, r: -2.4, col: shadeColor(item.color, -10) },
            { x: 15, y: -22, len: 13.5, wid: 8.6, r: 0.4, col: shadeColor(item.color, -14) },
            { x: -9, y: -35, len: 15.5, wid: 9.8, r: -1.9, col: item.color },
            { x: 11, y: -33, len: 15, wid: 9.5, r: -0.5, col: shadeColor(item.color, 6) },
            { x: 0, y: -44, len: 16.5, wid: 10.4, r: -1.35, col: shadeColor(item.color, 14) },
          ];
          for (const ml of mLeaves) {
            drawMonsteraLeaf(ctx, soilPt.x + ml.x * zoom + sway * 0.75, soilPt.y + ml.y * zoom, ml.len, ml.wid, ml.r, zoom, ml.col, item.accentColor);
          }
          return;
        }

        if (isPalm) {
          for (const pfr of [
            { dx: -20, dy: -27, c: 8 },
            { dx: -11, dy: -41, c: 7 },
            { dx: 1, dy: -46, c: 5 },
            { dx: 14, dy: -39, c: 7 },
            { dx: 21, dy: -26, c: 8 },
          ]) {
            drawFernFrond(ctx, soilPt.x, soilPt.y - 6 * zoom, pfr.dx + sway * 0.85, pfr.dy, pfr.c, zoom, item.color, item.accentColor);
          }
          return;
        }

        const leafPads = isBonsai
          ? [
              { x: -13, y: -20, rx: 11, ry: 5.2, rotA: -0.1, tone: -10 },
              { x: 11, y: -25, rx: 11.5, ry: 5.5, rotA: 0.08, tone: 0 },
              { x: -3, y: -36, rx: 14, ry: 6.5, rotA: -0.04, tone: 16 },
            ]
          : isBird
          ? [
              { x: -15, y: -24, rx: 13.5, ry: 4.5, rotA: -0.95, tone: -12 },
              { x: 15, y: -23, rx: 13.5, ry: 4.5, rotA: 0.95, tone: -14 },
              { x: -9, y: -36, rx: 15, ry: 5.0, rotA: -0.58, tone: 4 },
              { x: 9, y: -35, rx: 15, ry: 5.0, rotA: 0.58, tone: 0 },
              { x: 0, y: -44, rx: 15.5, ry: 5.2, rotA: -1.45, tone: 14 },
            ]
          : [
              { x: -15, y: -22, rx: isOlive ? 7.5 : 10.8, ry: isOlive ? 3.8 : 6.2, rotA: -0.55, tone: -14 },
              { x: 16, y: -21, rx: isOlive ? 7.5 : 10.8, ry: isOlive ? 3.8 : 6.2, rotA: 0.55, tone: -18 },
              { x: -10, y: -33, rx: isOlive ? 8.5 : 12.6, ry: isOlive ? 4.2 : 7.0, rotA: -0.35, tone: 0 },
              { x: 11, y: -31, rx: isOlive ? 8.5 : 12.2, ry: isOlive ? 4.2 : 6.6, rotA: 0.42, tone: -8 },
              { x: 0, y: -44, rx: isOlive ? 9 : 13.2, ry: isOlive ? 4.4 : 7.4, rotA: -0.08, tone: 16 },
              { x: -4, y: -26, rx: 10, ry: 6, rotA: 0.2, tone: 10 },
              { x: 6, y: -18, rx: 9, ry: 5.2, rotA: 0.65, tone: 4 },
            ];

        for (const lf of leafPads) {
          const lx = soilPt.x + lf.x * zoom + sway * (Math.abs(lf.y) / 42);
          const ly = soilPt.y + lf.y * zoom;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(lf.rotA);
          const lGrad = ctx.createRadialGradient(-2 * zoom, -1 * zoom, 1, 0, 0, lf.rx * zoom);
          lGrad.addColorStop(0, shadeColor(isBird ? '#4ade80' : item.accentColor, lf.tone + 20));
          lGrad.addColorStop(0.65, shadeColor(item.color, lf.tone));
          lGrad.addColorStop(1, shadeColor(item.color, lf.tone - 26));
          ellipsePath(ctx, 0, 0, lf.rx * zoom, lf.ry * zoom);
          ctx.fillStyle = lGrad;
          ctx.fill();
          ctx.strokeStyle = rgba(shadeColor(item.color, -38), 0.72);
          ctx.lineWidth = Math.max(0.75, 0.95 * zoom);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-lf.rx * 0.72 * zoom, 0);
          ctx.lineTo(lf.rx * 0.78 * zoom, 0);
          ctx.strokeStyle = rgba('#d9f99d', 0.48);
          ctx.lineWidth = Math.max(0.7, 0.9 * zoom);
          ctx.stroke();
          ctx.restore();
        }

        if (isBird) {
          // Exotic orange + violet crane-beak Strelitzia blossoms
          for (const [bx, by] of [[-5, -44], [6, -40]]) {
            const fx = soilPt.x + bx * zoom + sway;
            const fy = soilPt.y + by * zoom;
            ctx.beginPath();
            ctx.moveTo(fx - 3 * zoom, fy + 2 * zoom);
            ctx.lineTo(fx + 5 * zoom, fy - 5 * zoom);
            ctx.lineTo(fx + 2 * zoom, fy + 1 * zoom);
            ctx.closePath();
            ctx.fillStyle = item.accentColor;
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(fx, fy - 1 * zoom);
            ctx.lineTo(fx + 2 * zoom, fy - 7 * zoom);
            ctx.lineTo(fx + 4 * zoom, fy - 2 * zoom);
            ctx.closePath();
            ctx.fillStyle = '#7c3aed';
            ctx.fill();
          }
        }

        if (isFloral) {
          for (const b of [
            { x: -9, y: -33 },
            { x: 6, y: -40 },
            { x: 13, y: -23 },
            { x: -2, y: -24 },
            { x: -12, y: -18 },
          ]) {
            const bx = soilPt.x + b.x * zoom + sway;
            const by = soilPt.y + b.y * zoom;
            ctx.beginPath();
            ctx.arc(bx, by, 4.2 * zoom, 0, Math.PI * 2);
            ctx.fillStyle = item.accentColor;
            ctx.fill();
            ctx.beginPath();
            ctx.arc(bx, by, 1.6 * zoom, 0, Math.PI * 2);
            ctx.fillStyle = '#fde68a';
            ctx.fill();
          }
        }
      });
      break;
    }

    case 'fireplace': {
      if (isLit) drawIsoGlowPool(ctx, base.x, base.y + 4 * zoom, 62 * zoom, '#fb923c', 0.42);

      addBox(0.04, 0.14, 0, 0.96, 0.94, 0.12, shadeColor(item.color, 10), {
        marbleVeins: isMarble,
        bevelEdge: true,
        pipingColor: rgba(item.trimColor, 0.48),
      });
      addBox(0.08, 0.18, 0.12, 0.28, 0.72, 1.12, item.color, { slats: 3, marbleVeins: isMarble });
      addBox(0.72, 0.18, 0.12, 0.92, 0.72, 1.12, item.color, { slats: 3, marbleVeins: isMarble });
      addBox(0.28, 0.18, 0.12, 0.72, 0.56, 0.86, '#14171f', { slats: 5, channelLines: 3 });
      addBox(0.08, 0.18, 0.86, 0.92, 0.72, 1.14, item.color, {
        marbleVeins: isMarble,
        tuftDots: 3,
        tuftColor: item.accentColor,
      });
      addBox(0.04, 0.14, 1.14, 0.96, 0.78, 1.24, shadeColor(item.color, 18), {
        bevelEdge: true,
        pipingColor: item.trimColor,
      });
      // Mantel brass clock & twin candlesticks
      addBox(0.43, 0.36, 1.24, 0.57, 0.56, 1.44, '#f5c451', { crownDome: 3, metallic: 'brass' });
      addBox(0.16, 0.38, 1.24, 0.22, 0.5, 1.4, '#fef3c7');
      addBox(0.78, 0.38, 1.24, 0.84, 0.5, 1.4, '#fef3c7');

      if (isLit) {
        const firePos = localToWorld(0.5, 0.5, placed.x, placed.z, fw, fd, rot);
        addCustom(0.32, 0.4, 0.14, 0.68, 0.7, 0.78, () => {
          const fPt = worldToScreen(firePos.wx, firePos.wz, 0.18, originX, originY, zoom);
          const flick = Math.sin(timeSec * 11) * 2.5 * zoom;
          // Cast-iron andirons, glowing ember bed & stacked charred logs
          ctx.fillStyle = '#3b1506';
          ctx.fillRect(fPt.x - 13 * zoom, fPt.y - 2 * zoom, 26 * zoom, 4.4 * zoom);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(fPt.x - 9 * zoom, fPt.y - 0.5 * zoom, 18 * zoom, 2 * zoom);
          drawIsoGlowPool(ctx, fPt.x, fPt.y, 18 * zoom, '#f97316', 0.52);
          ctx.beginPath();
          ctx.moveTo(fPt.x - 10 * zoom, fPt.y);
          ctx.quadraticCurveTo(fPt.x - 2 * zoom, fPt.y - 23 * zoom + flick, fPt.x + 10 * zoom, fPt.y);
          ctx.closePath();
          ctx.fillStyle = '#f97316';
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(fPt.x - 5.5 * zoom, fPt.y);
          ctx.quadraticCurveTo(fPt.x + 1 * zoom, fPt.y - 14 * zoom - flick * 0.5, fPt.x + 5.5 * zoom, fPt.y);
          ctx.closePath();
          ctx.fillStyle = '#fde047';
          ctx.fill();
          const spY = ((timeSec * 22) % 18) * zoom;
          ctx.fillStyle = 'rgba(254, 240, 138, 0.88)';
          ctx.beginPath();
          ctx.arc(fPt.x + Math.sin(timeSec * 6) * 4 * zoom, fPt.y - 8 * zoom - spY, 1.15 * zoom, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      break;
    }

    case 'bookshelf': {
      addBox(0.06, 0.14, 0, 0.94, 0.74, 0.14, shadeColor(item.color, -14), { woodGrain: true });
      addBox(0.06, 0.14, 0.14, 0.15, 0.72, 1.56, item.color, { woodGrain: isWood, metallic: isMetal });
      addBox(0.85, 0.14, 0.14, 0.94, 0.72, 1.56, item.color, { woodGrain: isWood, metallic: isMetal });
      addBox(0.15, 0.14, 0.14, 0.85, 0.34, 1.56, shadeColor(item.color, -32));

      const bookPalette = ['#dc2626', '#2563eb', '#d97706', '#059669', '#f5c451', '#7c3aed'];
      const shelvesY = [0.16, 0.6, 1.04];
      shelvesY.forEach((sy, rIdx) => {
        addBox(0.15, 0.34, sy - 0.04, 0.85, 0.72, sy + 0.03, shadeColor(item.color, 6), {
          glass: item.variant === 'modern_shelf',
        });
        for (let b = 0; b < 6; b++) {
          const u0 = 0.17 + b * 0.11;
          const bh = 0.24 + ((b * 3 + rIdx) % 3) * 0.05;
          const bCol = bookPalette[(rIdx * 2 + b) % bookPalette.length];
          addBox(u0, 0.38, sy + 0.03, u0 + 0.095, 0.66, sy + 0.03 + bh, bCol, {
            rimHighlight: 0.34,
            pipingColor: rgba('#f5c451', b % 2 === 0 ? 0.5 : 0.18),
          });
        }
      });

      addBox(0.04, 0.11, 1.54, 0.96, 0.76, 1.66, shadeColor(item.color, 12), {
        bevelEdge: true,
        pipingColor: item.accentColor,
      });
      break;
    }

    case 'piano': {
      for (const [lu0, lv0, lu1, lv1] of [
        [0.12, 0.12, 0.2, 0.2],
        [0.8, 0.12, 0.88, 0.2],
        [0.46, 0.76, 0.54, 0.84],
      ]) {
        addBox(lu0, lv0, 0, lu1, lv1, 0.06, item.trimColor, { metallic: 'brass' });
        addBox(lu0, lv0, 0.06, lu1, lv1, 0.62, item.color);
      }

      // Pedal lyre & brass pedals
      addBox(0.45, 0.68, 0.02, 0.55, 0.74, 0.6, item.trimColor, { metallic: 'brass' });

      // Curved grand piano rim + lacquered body
      addBox(0.1, 0.12, 0.6, 0.9, 0.68, 0.9, item.color, {
        bevelEdge: true,
        pipingColor: item.trimColor,
      });
      addBox(0.14, 0.58, 0.6, 0.72, 0.9, 0.88, item.color, {
        bevelEdge: true,
        pipingColor: item.trimColor,
      });

      addCustom(0.12, 0.14, 0.9, 0.88, 0.86, 1.5, () => {
        const l0 = localToWorld(0.14, 0.16, placed.x, placed.z, fw, fd, rot);
        const l1 = localToWorld(0.84, 0.16, placed.x, placed.z, fw, fd, rot);
        const l2 = localToWorld(0.84, 0.68, placed.x, placed.z, fw, fd, rot);
        const l3 = localToWorld(0.14, 0.68, placed.x, placed.z, fw, fd, rot);

        const h0 = worldToScreen(l0.wx, l0.wz, 0.91, originX, originY, zoom);
        const h2 = worldToScreen(l2.wx, l2.wz, 0.91, originX, originY, zoom);
        ctx.strokeStyle = rgba('#f5c451', 0.78);
        ctx.lineWidth = Math.max(0.8, 1.05 * zoom);
        for (let s = -3; s <= 3; s++) {
          ctx.beginPath();
          ctx.moveTo(h0.x + s * 3.0 * zoom, h0.y + 4 * zoom);
          ctx.lineTo(h2.x + s * 2.2 * zoom, h2.y - 3 * zoom);
          ctx.stroke();
        }

        const s0 = worldToScreen(l0.wx, l0.wz, 0.92, originX, originY, zoom);
        const s1 = worldToScreen(l1.wx, l1.wz, 1.4, originX, originY, zoom);
        const s2 = worldToScreen(l2.wx, l2.wz, 1.36, originX, originY, zoom);
        const s3 = worldToScreen(l3.wx, l3.wz, 0.92, originX, originY, zoom);

        ctx.beginPath();
        ctx.moveTo(s0.x, s0.y);
        ctx.lineTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.lineTo(s3.x, s3.y);
        ctx.closePath();
        const lidGrad = ctx.createLinearGradient(s0.x, s1.y, s2.x, s3.y);
        lidGrad.addColorStop(0, shadeColor(item.color, 30));
        lidGrad.addColorStop(0.5, shadeColor(item.color, 12));
        lidGrad.addColorStop(1, item.color);
        ctx.fillStyle = lidGrad;
        ctx.fill();
        ctx.strokeStyle = item.trimColor;
        ctx.lineWidth = Math.max(1, 1.35 * zoom);
        ctx.stroke();

        const pBot = worldToScreen(l2.wx, l2.wz, 0.9, originX, originY, zoom);
        ctx.beginPath();
        ctx.moveTo(pBot.x, pBot.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.strokeStyle = item.trimColor;
        ctx.lineWidth = Math.max(1.4, 1.9 * zoom);
        ctx.stroke();
      });

      addBox(0.16, 0.84, 0.72, 0.7, 0.93, 0.79, '#f8fafc', { slats: 12 });
      // Ebony sharp keys + brass music desk with sheet music
      addCustom(0.16, 0.76, 0.78, 0.7, 0.94, 1.08, () => {
        for (let k = 0; k < 10; k++) {
          if (k % 7 === 2 || k % 7 === 6) continue;
          const ku = 0.19 + k * 0.047;
          const kp = localToWorld(ku, 0.86, placed.x, placed.z, fw, fd, rot);
          const ks = worldToScreen(kp.wx, kp.wz, 0.795, originX, originY, zoom);
          ctx.fillStyle = '#090d16';
          ctx.fillRect(ks.x - 1.1 * zoom, ks.y - 1.2 * zoom, 2.2 * zoom, 3.2 * zoom);
        }
        const m0 = localToWorld(0.32, 0.76, placed.x, placed.z, fw, fd, rot);
        const m1 = localToWorld(0.56, 0.76, placed.x, placed.z, fw, fd, rot);
        const s0 = worldToScreen(m0.wx, m0.wz, 0.91, originX, originY, zoom);
        const s1 = worldToScreen(m1.wx, m1.wz, 0.91, originX, originY, zoom);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(s0.x, s0.y);
        ctx.lineTo(s1.x, s1.y);
        ctx.lineTo(s1.x, s1.y - 12 * zoom);
        ctx.lineTo(s0.x, s0.y - 12 * zoom);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = item.trimColor;
        ctx.lineWidth = Math.max(0.8, 1.0 * zoom);
        ctx.stroke();
      });
      break;
    }

    case 'painting': {
      addBox(0.24, 0.16, 0, 0.3, 0.24, 0.8, item.trimColor, { woodGrain: true });
      addBox(0.7, 0.16, 0, 0.76, 0.24, 0.8, item.trimColor, { woodGrain: true });
      addBox(0.1, 0.12, 0.65, 0.9, 0.24, 1.48, item.trimColor, {
        bevelEdge: true,
        metallic: item.material === 'chrome' ? 'chrome' : 'brass',
        pipingColor: shadeColor(item.trimColor, -25),
      });
      addBox(0.16, 0.22, 0.72, 0.84, 0.26, 1.4, item.color, {
        rimHighlight: 0.38,
      });

      // Variant-specific gallery artwork & museum picture rail light
      if (item.variant === 'botanical_print') {
        addBox(0.24, 0.24, 0.82, 0.76, 0.27, 1.3, '#f8fafc');
        addBox(0.44, 0.25, 0.9, 0.56, 0.28, 1.22, item.accentColor, { crownDome: 2 });
      } else if (item.variant === 'portrait_oil') {
        addBox(0.38, 0.24, 0.8, 0.62, 0.28, 1.08, '#1e293b');
        addBox(0.42, 0.25, 1.08, 0.58, 0.29, 1.26, '#e6b89c', { crownDome: 2 });
      } else {
        addBox(0.55, 0.25, 1.1, 0.7, 0.28, 1.24, item.accentColor, { crownDome: 1.8 });
        addBox(0.22, 0.25, 0.82, 0.56, 0.28, 0.94, shadeColor(item.accentColor, -24));
      }
      // Top brass gallery light bar
      addBox(0.36, 0.24, 1.48, 0.64, 0.34, 1.54, '#f5c451', { metallic: 'brass' });
      break;
    }

    case 'sculpture': {
      const cPos = localToWorld(0.5, 0.5, placed.x, placed.z, fw, fd, rot);
      drawIsoGlowPool(ctx, base.x, base.y, 44 * zoom, item.accentColor, 0.24);

      addBox(0.2, 0.2, 0, 0.8, 0.8, 0.12, shadeColor(item.trimColor, -12), { marbleVeins: true });
      addBox(0.26, 0.26, 0.12, 0.74, 0.74, 0.78, item.trimColor, { slats: 3, marbleVeins: true });
      addBox(0.2, 0.2, 0.78, 0.8, 0.8, 0.88, shadeColor(item.trimColor, 18), {
        bevelEdge: true,
        pipingColor: item.accentColor,
      });
      // Brass nameplate plaque on front of pedestal
      addBox(0.38, 0.73, 0.52, 0.62, 0.76, 0.6, '#f5c451', { metallic: 'brass' });

      addCustom(0.25, 0.25, 0.88, 0.75, 0.75, 1.52, () => {
        const sTop = worldToScreen(cPos.wx, cPos.wz, 0.9, originX, originY, zoom);
        if (item.variant === 'globe_stand') {
          ctx.strokeStyle = item.accentColor;
          ctx.lineWidth = Math.max(1.5, 2.2 * zoom);
          ctx.beginPath();
          ctx.arc(sTop.x, sTop.y - 12 * zoom, 12 * zoom, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.stroke();

          const gGrad = ctx.createRadialGradient(
            sTop.x - 4 * zoom,
            sTop.y - 16 * zoom,
            2,
            sTop.x,
            sTop.y - 12 * zoom,
            10.5 * zoom
          );
          gGrad.addColorStop(0, shadeColor(item.color, 34));
          gGrad.addColorStop(1, shadeColor(item.color, -26));
          ctx.fillStyle = gGrad;
          ctx.beginPath();
          ctx.arc(sTop.x, sTop.y - 12 * zoom, 9.8 * zoom, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = rgba(item.accentColor, 0.58);
          ellipsePath(ctx, sTop.x - 2 * zoom, sTop.y - 14 * zoom, 3.8 * zoom, 2.2 * zoom, 0.4);
          ctx.fill();
        } else if (item.variant === 'modern_bronze') {
          ctx.strokeStyle = item.color;
          ctx.lineWidth = Math.max(3, 4.2 * zoom);
          ctx.beginPath();
          ctx.ellipse(sTop.x, sTop.y - 14 * zoom, 8.5 * zoom, 12 * zoom, 0.35, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = item.accentColor;
          ctx.lineWidth = Math.max(1.2, 1.6 * zoom);
          ctx.beginPath();
          ctx.ellipse(sTop.x - 1 * zoom, sTop.y - 15 * zoom, 6.5 * zoom, 10 * zoom, -0.3, 0.4, Math.PI * 1.6);
          ctx.stroke();
        } else {
          drawWorldIsoCylinder(ctx, cPos.wx, cPos.wz, 0.88, 1.06, 0.22, originX, originY, zoom, item.color);
          const headY = sTop.y - 16 * zoom;
          const bGrad = ctx.createRadialGradient(sTop.x - 3 * zoom, headY - 3 * zoom, 1.5, sTop.x, headY, 11 * zoom);
          bGrad.addColorStop(0, shadeColor(item.color, 26));
          bGrad.addColorStop(1, shadeColor(item.color, -26));
          ctx.fillStyle = bGrad;
          ellipsePath(ctx, sTop.x, headY, 6 * zoom, 7.8 * zoom);
          ctx.fill();
          ctx.strokeStyle = rgba(shadeColor(item.color, -45), 0.6);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });
      break;
    }

    case 'lamp': {
      if (isLit) drawIsoGlowPool(ctx, base.x, base.y, 56 * zoom, item.accentColor, 0.38);
      const cPos = localToWorld(0.5, 0.5, placed.x, placed.z, fw, fd, rot);

      if (item.variant === 'neon_pillar') {
        addBox(0.24, 0.24, 0, 0.76, 0.76, 0.14, item.trimColor, { bevelEdge: true });
        addBox(0.36, 0.36, 0.14, 0.64, 0.64, 1.5, isLit ? item.color : '#334155', {
          rimHighlight: 0.48,
        });
        addBox(0.28, 0.28, 1.5, 0.72, 0.72, 1.6, item.trimColor);
      } else if (item.variant === 'candelabra') {
        addCustom(0.2, 0.2, 0, 0.8, 0.8, 1.55, () => {
          drawWorldIsoCylinder(ctx, cPos.wx, cPos.wz, 0, 0.12, 0.24, originX, originY, zoom, item.color, item.color, item.accentColor);
          drawWorldIsoCylinder(ctx, cPos.wx, cPos.wz, 0.12, 1.18, 0.06, originX, originY, zoom, item.color);
          const stemTop = worldToScreen(cPos.wx, cPos.wz, 1.18, originX, originY, zoom);
          for (const dx of [-12, -6, 0, 6, 12]) {
            const cy = stemTop.y - (dx === 0 ? 12 : 6) * zoom;
            ctx.beginPath();
            ctx.moveTo(stemTop.x, stemTop.y + 4 * zoom);
            ctx.quadraticCurveTo(stemTop.x + dx * 0.6 * zoom, stemTop.y + 2 * zoom, stemTop.x + dx * zoom, cy + 7 * zoom);
            ctx.strokeStyle = item.color;
            ctx.lineWidth = Math.max(1.2, 1.6 * zoom);
            ctx.stroke();

            ctx.fillStyle = '#fefce8';
            ctx.fillRect(stemTop.x + dx * zoom - 1.5 * zoom, cy, 3 * zoom, 7 * zoom);
            if (isLit) {
              ctx.fillStyle = '#fef08a';
              ctx.beginPath();
              ctx.ellipse(stemTop.x + dx * zoom, cy - 2 * zoom + Math.sin(timeSec * 9 + dx) * 0.6, 1.4 * zoom, 2.6 * zoom, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        });
      } else {
        addCustom(0.22, 0.22, 0, 0.78, 0.78, 1.6, () => {
          drawWorldIsoCylinder(
            ctx,
            cPos.wx,
            cPos.wz,
            0,
            0.14,
            0.25,
            originX,
            originY,
            zoom,
            item.trimColor,
            undefined,
            item.accentColor
          );
          const pBot = worldToScreen(cPos.wx, cPos.wz, 0.14, originX, originY, zoom);
          const pTop = worldToScreen(cPos.wx, cPos.wz, 1.48, originX, originY, zoom);
          ctx.beginPath();
          ctx.moveTo(pBot.x, pBot.y);
          if (item.variant === 'tiffany') {
            ctx.lineTo(pBot.x, pTop.y + 8 * zoom);
          } else {
            ctx.quadraticCurveTo(pBot.x - 8 * zoom, (pBot.y + pTop.y) * 0.5, pTop.x + 8 * zoom, pTop.y + 6 * zoom);
          }
          ctx.strokeStyle = item.variant === 'tiffany' ? item.trimColor : item.color;
          ctx.lineWidth = Math.max(2, 2.5 * zoom);
          ctx.stroke();

          const sx = item.variant === 'tiffany' ? pBot.x : pTop.x + 8 * zoom;
          const sy = pTop.y + 8 * zoom;
          ctx.beginPath();
          ctx.arc(sx, sy, 11 * zoom, Math.PI, 0);
          ctx.closePath();
          ctx.fillStyle = shadeColor(item.color, 14);
          ctx.fill();
          ctx.strokeStyle = rgba('#040914', 0.45);
          ctx.lineWidth = 1;
          ctx.stroke();

          if (item.variant === 'tiffany') {
            ctx.strokeStyle = rgba('#0f172a', 0.55);
            ctx.lineWidth = 0.85;
            for (const ang of [-0.6, -0.2, 0.2, 0.6]) {
              ctx.beginPath();
              ctx.moveTo(sx, sy - 11 * zoom);
              ctx.lineTo(sx + Math.sin(ang) * 11 * zoom, sy);
              ctx.stroke();
            }
          }

          ellipsePath(ctx, sx, sy, 11 * zoom, 4.2 * zoom);
          ctx.fillStyle = isLit ? item.accentColor : '#64748b';
          ctx.fill();
        });
      }
      break;
    }

    case 'pool': {
      if (item.variant === 'cabana_lounger') {
        addCustom(0.06, 0.06, 0, 0.94, 0.94, 0.2, () => {
          for (const [lu, lv] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) {
            const wPos = localToWorld(lu, lv, placed.x, placed.z, fw, fd, rot);
            drawTurnedLeg(ctx, wPos.wx, wPos.wz, 0.19, originX, originY, zoom, item.trimColor, '#f5c451', 2.0);
          }
        });
        addBox(0.06, 0.06, 0.18, 0.94, 0.94, 0.28, item.trimColor, { woodGrain: true, slats: 5 });
        addBox(0.1, 0.34, 0.28, 0.9, 0.92, 0.4, item.color, { crownDome: 2.8, pipingColor: item.accentColor });
        addBox(0.1, 0.08, 0.28, 0.9, 0.36, 0.64, shadeColor(item.color, 6), { crownDome: 3.2 });
        addBox(0.24, 0.12, 0.62, 0.76, 0.26, 0.75, item.accentColor, { crownDome: 2.2 });
        break;
      }

      addBox(0.03, 0.03, 0, 0.97, 0.97, 0.38, item.trimColor, { woodGrain: true, slats: 6, bevelEdge: true });
      addCustom(0.12, 0.12, 0.36, 0.88, 0.88, 0.44, () => {
        const w0 = worldToScreen(placed.x + 0.22, placed.z + 0.22, 0.38, originX, originY, zoom);
        const w1 = worldToScreen(placed.x + fw - 0.22, placed.z + 0.22, 0.38, originX, originY, zoom);
        const w2 = worldToScreen(placed.x + fw - 0.22, placed.z + fd - 0.22, 0.38, originX, originY, zoom);
        const w3 = worldToScreen(placed.x + 0.22, placed.z + fd - 0.22, 0.38, originX, originY, zoom);
        ctx.beginPath();
        ctx.moveTo(w0.x, w0.y);
        ctx.lineTo(w1.x, w1.y);
        ctx.lineTo(w2.x, w2.y);
        ctx.lineTo(w3.x, w3.y);
        ctx.closePath();
        const waterGrad = ctx.createLinearGradient(w0.x, w0.y, w2.x, w2.y);
        waterGrad.addColorStop(0, isLit ? '#38bdf8' : '#1e3a5f');
        waterGrad.addColorStop(1, isLit ? '#0284c7' : '#0f172a');
        ctx.fillStyle = waterGrad;
        ctx.fill();

        if (isLit) {
          drawIsoGlowPool(ctx, base.x, base.y - 8 * zoom, 32 * zoom, '#38bdf8', 0.25);
          const ripple = 9 * zoom + Math.sin(timeSec * 3) * 3 * zoom;
          const wc = worldToScreen(cxWorld, czWorld, 0.39, originX, originY, zoom);
          ellipsePath(ctx, wc.x, wc.y, ripple * 1.4, ripple * 0.7);
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
          ctx.lineWidth = Math.max(1, 1.3 * zoom);
          ctx.stroke();
          for (let b = 0; b < 4; b++) {
            const bx = wc.x + Math.sin(timeSec * 2.4 + b * 1.7) * 14 * zoom;
            const by = wc.y + Math.cos(timeSec * 3.1 + b * 1.3) * 5 * zoom;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
            ctx.beginPath();
            ctx.arc(bx, by, 1.4 * zoom, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
      break;
    }

    case 'fountain': {
      addCustom(0.1, 0.1, 0, 0.9, 0.9, 1.52, () => {
        drawWorldIsoCylinder(
          ctx,
          cxWorld,
          czWorld,
          0,
          0.28,
          0.85,
          originX,
          originY,
          zoom,
          item.color,
          '#0ea5e9',
          shadeColor(item.color, 20),
          true
        );
        drawWorldIsoCylinder(ctx, cxWorld, czWorld, 0.26, 0.88, 0.16, originX, originY, zoom, item.color);
        drawWorldIsoCylinder(
          ctx,
          cxWorld,
          czWorld,
          0.84,
          1.0,
          0.44,
          originX,
          originY,
          zoom,
          shadeColor(item.color, 10),
          '#38bdf8',
          '#ffffff'
        );
        drawWorldIsoCylinder(ctx, cxWorld, czWorld, 0.98, 1.24, 0.1, originX, originY, zoom, shadeColor(item.color, 18));

        const topWater = worldToScreen(cxWorld, czWorld, 1.26, originX, originY, zoom);
        const basinWater = worldToScreen(cxWorld, czWorld, 0.3, originX, originY, zoom);
        for (let i = -1; i <= 1; i += 2) {
          const pulse = Math.sin(timeSec * 5 + i) * 2.2 * zoom;
          ctx.beginPath();
          ctx.moveTo(topWater.x, topWater.y);
          ctx.quadraticCurveTo(
            topWater.x + i * 16 * zoom,
            topWater.y - 12 * zoom + pulse,
            basinWater.x + i * 18 * zoom,
            basinWater.y
          );
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
          ctx.lineWidth = Math.max(1.5, 2.2 * zoom);
          ctx.stroke();
        }
      });
      break;
    }

    case 'bar':
    case 'kitchen': {
      addBox(0.06, 0.14, 0, 0.94, 0.86, 0.82, item.color, { slats: 7, woodGrain: isWood });
      addBox(0.07, 0.84, 0.74, 0.93, 0.88, 0.8, isLit ? item.accentColor : '#334155');
      addBox(0.04, 0.1, 0.82, 0.96, 0.92, 0.94, item.trimColor, {
        marbleVeins: isMarble,
        bevelEdge: true,
        pipingColor: item.accentColor,
      });
      addBox(0.08, 0.88, 0.12, 0.92, 0.93, 0.17, '#f5c451', { metallic: 'brass' });

      if (item.variant === 'pastry_case') {
        addBox(0.12, 0.22, 0.94, 0.88, 0.8, 1.38, '#bae6fd', { glass: true });
        addBox(0.2, 0.32, 0.96, 0.36, 0.56, 1.07, '#f472b6', { crownDome: 2 });
        addBox(0.42, 0.32, 0.96, 0.58, 0.56, 1.07, '#d97706', { crownDome: 2 });
        addBox(0.64, 0.32, 0.96, 0.8, 0.56, 1.07, '#fde047', { crownDome: 2 });
      } else if (item.variant === 'chef_island') {
        addBox(0.16, 0.26, 0.94, 0.46, 0.66, 0.97, '#94a3b8', { metallic: 'chrome' });
        addBox(0.3, 0.28, 0.97, 0.34, 0.34, 1.24, '#cbd5e1', { metallic: 'chrome' });
        addBox(0.56, 0.28, 0.94, 0.84, 0.72, 1.0, '#b45309', { woodGrain: true });
      } else {
        addBox(0.14, 0.24, 0.94, 0.46, 0.62, 1.3, '#e2e8f0', { slats: 2, metallic: 'chrome', pipingColor: '#f5c451' });
        addBox(0.6, 0.28, 0.94, 0.73, 0.52, 1.22, item.accentColor, { metallic: 'brass', glass: true });
        addBox(0.76, 0.34, 0.94, 0.86, 0.54, 1.18, '#38bdf8', { glass: true });
        addBox(0.5, 0.38, 0.94, 0.57, 0.52, 1.12, '#f59e0b', { glass: true });
      }
      break;
    }

    case 'arcade': {
      if (item.variant === 'dj_booth') {
        addBox(0.05, 0.12, 0, 0.95, 0.88, 0.92, item.color, { slats: 4 });
        addBox(0.05, 0.1, 0.92, 0.95, 0.9, 1.02, item.trimColor, { bevelEdge: true });
        addBox(0.12, 0.26, 1.02, 0.36, 0.72, 1.08, '#1e293b', { pipingColor: item.accentColor });
        addBox(0.64, 0.26, 1.02, 0.88, 0.72, 1.08, '#1e293b', { pipingColor: item.accentColor });
        addBox(0.4, 0.28, 1.02, 0.6, 0.7, 1.1, isLit ? item.accentColor : '#334155');
        addCustom(0.14, 0.28, 1.08, 0.86, 0.72, 1.14, () => {
          for (const u of [0.24, 0.76]) {
            const dp = localToWorld(u, 0.5, placed.x, placed.z, fw, fd, rot);
            const ds = worldToScreen(dp.wx, dp.wz, 1.09, originX, originY, zoom);
            ellipsePath(ctx, ds.x, ds.y, 7 * zoom, 3.6 * zoom);
            ctx.fillStyle = '#090d16';
            ctx.fill();
            ctx.strokeStyle = isLit ? item.accentColor : '#64748b';
            ctx.lineWidth = Math.max(0.8, 1 * zoom);
            ctx.stroke();
            const ang = isLit ? timeSec * 4 : 0;
            ctx.beginPath();
            ctx.moveTo(ds.x, ds.y);
            ctx.lineTo(ds.x + Math.cos(ang) * 5 * zoom, ds.y + Math.sin(ang) * 2.4 * zoom);
            ctx.strokeStyle = '#f5c451';
            ctx.stroke();
          }
        });
      } else {
        addBox(0.14, 0.12, 0, 0.86, 0.88, 0.78, item.color, { pipingColor: item.trimColor });
        addBox(0.14, 0.45, 0.78, 0.86, 0.92, 0.92, shadeColor(item.color, 12));
        addBox(0.28, 0.62, 0.92, 0.36, 0.74, 1.02, '#f43f5e');
        addBox(0.54, 0.64, 0.92, 0.62, 0.74, 0.96, '#f5c451');
        addBox(0.14, 0.12, 0.78, 0.86, 0.52, 1.54, item.color, { pipingColor: item.trimColor });
        addBox(0.2, 0.5, 0.94, 0.8, 0.54, 1.34, isLit ? item.accentColor : '#334155', {
          rimHighlight: 0.48,
        });
        addBox(0.14, 0.36, 1.38, 0.86, 0.56, 1.54, isLit ? '#f5c451' : '#475569');
      }
      break;
    }

    case 'tv': {
      addBox(0.06, 0.16, 0, 0.94, 0.84, 0.44, item.trimColor, {
        slats: 4,
        woodGrain: true,
        tuftDots: 2,
        tuftColor: item.accentColor,
      });
      if (item.variant === 'vinyl_console') {
        addBox(0.22, 0.28, 0.44, 0.78, 0.72, 0.56, '#1e293b', { pipingColor: '#f5c451' });
        addCustom(0.28, 0.32, 0.56, 0.72, 0.7, 0.6, () => {
          const lp = localToWorld(0.5, 0.5, placed.x, placed.z, fw, fd, rot);
          const ls = worldToScreen(lp.wx, lp.wz, 0.57, originX, originY, zoom);
          ellipsePath(ctx, ls.x, ls.y, 10 * zoom, 5 * zoom);
          ctx.fillStyle = '#090d16';
          ctx.fill();
          ellipsePath(ctx, ls.x, ls.y, 3.2 * zoom, 1.6 * zoom);
          ctx.fillStyle = '#f5c451';
          ctx.fill();
        });
      } else {
        addBox(0.42, 0.38, 0.44, 0.58, 0.52, 0.6, '#94a3b8');
        addBox(0.1, 0.32, 0.58, 0.9, 0.42, 1.24, '#090f1f', { pipingColor: '#334155', bevelEdge: true });
        addBox(0.13, 0.4, 0.62, 0.87, 0.44, 1.2, isLit ? item.accentColor : '#1e293b', {
          rimHighlight: 0.42,
          glass: isLit,
        });
      }
      break;
    }

    case 'door': {
      addBox(0.06, 0.32, 0, 0.16, 0.68, 1.78, item.trimColor, { metallic: 'brass' });
      addBox(0.84, 0.32, 0, 0.94, 0.68, 1.78, item.trimColor, { metallic: 'brass' });
      addBox(0.06, 0.3, 1.68, 0.94, 0.7, 1.84, item.trimColor, { metallic: 'brass' });
      addBox(0.16, 0.38, 0, 0.49, 0.62, 1.68, item.color, { woodGrain: true, pipingColor: item.trimColor });
      addBox(0.51, 0.38, 0, 0.84, 0.62, 1.68, item.color, { woodGrain: true, pipingColor: item.trimColor });
      addBox(0.22, 0.61, 0.86, 0.43, 0.64, 1.48, item.accentColor, { glass: true });
      addBox(0.57, 0.61, 0.86, 0.78, 0.64, 1.48, item.accentColor, { glass: true });
      addBox(0.43, 0.62, 0.72, 0.47, 0.67, 0.86, '#f5c451', { metallic: 'brass' });
      addBox(0.53, 0.62, 0.72, 0.57, 0.67, 0.86, '#f5c451', { metallic: 'brass' });
      break;
    }

    case 'wall':
    default: {
      const sway = Math.sin(timeSec * 1.45 + placed.x * 0.8 + placed.z * 0.5) * 1.5 * zoom;

      if (item.variant === 'vine_arch') {
        // Walkable 2x1 stone & cedar garden arbor blanketed in moss, roses, and swaying ivy
        addBox(0.03, 0.24, 0, 0.16, 0.76, 0.18, '#64748b', { bevelEdge: true });
        addBox(0.84, 0.24, 0, 0.97, 0.76, 0.18, '#64748b', { bevelEdge: true });
        addBox(0.05, 0.3, 0.18, 0.14, 0.7, 1.72, item.trimColor, { woodGrain: true, slats: 3 });
        addBox(0.86, 0.3, 0.18, 0.95, 0.7, 1.72, item.trimColor, { woodGrain: true, slats: 3 });
        addBox(0.02, 0.24, 1.68, 0.98, 0.76, 1.88, item.trimColor, { woodGrain: true, bevelEdge: true, pipingColor: rgba('#2b170c', 0.65) });

        // Mossy column plinths & climbing roses / hanging ivy garlands
        addCustom(0.02, 0.24, 0.05, 0.98, 0.76, 2.02, () => {
          const pL = localToWorld(0.1, 0.5, placed.x, placed.z, fw, fd, rot);
          const pR = localToWorld(0.9, 0.5, placed.x, placed.z, fw, fd, rot);
          const plBase = worldToScreen(pL.wx, pL.wz, 0.16, originX, originY, zoom);
          const prBase = worldToScreen(pR.wx, pR.wz, 0.16, originX, originY, zoom);
          drawMossCushion(ctx, plBase.x, plBase.y, 10 * zoom, 5 * zoom, zoom, item.color, '#84cc16', 1);
          drawMossCushion(ctx, prBase.x, prBase.y, 10 * zoom, 5 * zoom, zoom, item.color, '#84cc16', 4);

          for (const t of [0.1, 0.28, 0.5, 0.72, 0.9]) {
            const topW = localToWorld(t, 0.5, placed.x, placed.z, fw, fd, rot);
            const topPt = worldToScreen(topW.wx, topW.wz, 1.86, originX, originY, zoom);
            drawMossCushion(ctx, topPt.x, topPt.y, 13 * zoom, 6.2 * zoom, zoom, item.color, '#a3e635', Math.round(t * 10));
            const hangLen = t < 0.2 || t > 0.8 ? 44 : 20;
            drawTrailingVineStrand(
              ctx,
              topPt.x,
              topPt.y + 3 * zoom,
              hangLen,
              zoom,
              sway * 0.65,
              item.color,
              '#84cc16',
              Math.round(t * 17),
              item.accentColor
            );
          }
        }, 0.08);
        break;
      }

      addBox(0.04, 0.32, 0, 0.96, 0.68, 0.16, shadeColor(item.trimColor, -10));
      if (item.variant === 'artdeco_screen') {
        addBox(0.06, 0.36, 0.16, 0.94, 0.64, 1.54, item.color, {
          channelLines: 4,
          pipingColor: item.trimColor,
        });
      } else if (item.variant === 'marble_partition') {
        addBox(0.05, 0.34, 0.16, 0.95, 0.66, 0.78, item.color, { marbleVeins: true });
        addBox(0.06, 0.38, 0.78, 0.94, 0.62, 1.54, item.accentColor, { glass: true, slats: 5 });
      } else if (item.variant === 'living_wall' || item.variant === 'ivy_trellis' || item.variant === 'hanging_ivy_wall') {
        const isTrellis = item.variant === 'ivy_trellis';
        const isCurtain = item.variant === 'hanging_ivy_wall';
        addBox(0.05, 0.36, 0.16, 0.95, 0.64, 1.54, isTrellis ? item.trimColor : item.color, {
          slats: isTrellis ? 6 : 0,
          woodGrain: isTrellis,
          tuftDots: isTrellis ? 0 : 5,
          tuftColor: item.accentColor,
        });

        addCustom(0.04, 0.34, 0.16, 0.96, 0.68, 1.66, () => {
          for (const u of [0.22, 0.5, 0.78]) {
            const topW = localToWorld(u, 0.55, placed.x, placed.z, fw, fd, rot);
            const midW = localToWorld(u, 0.55, placed.x, placed.z, fw, fd, rot);
            const topPt = worldToScreen(topW.wx, topW.wz, 1.52, originX, originY, zoom);
            const midPt = worldToScreen(midW.wx, midW.wz, 0.88, originX, originY, zoom);
            drawMossCushion(ctx, topPt.x, topPt.y, 11 * zoom, 5.5 * zoom, zoom, item.color, '#84cc16', Math.round(u * 10));
            if (!isTrellis) {
              drawMossCushion(ctx, midPt.x, midPt.y, 10.5 * zoom, 5.2 * zoom, zoom, item.color, item.accentColor, Math.round(u * 13));
            }
            drawTrailingVineStrand(
              ctx,
              topPt.x,
              topPt.y + 2 * zoom,
              isCurtain ? 42 : isTrellis ? 34 : 26,
              zoom,
              sway * 0.5,
              item.color,
              isTrellis ? '#84cc16' : item.accentColor,
              Math.round(u * 23),
              isTrellis ? item.accentColor : undefined
            );
          }
          if (!isTrellis) {
            const pF = localToWorld(0.5, 0.6, placed.x, placed.z, fw, fd, rot);
            const fPt = worldToScreen(pF.wx, pF.wz, 1.1, originX, originY, zoom);
            drawFernFrond(ctx, fPt.x, fPt.y, -13 + sway * 0.4, -8, 4, zoom, item.color, item.accentColor);
            drawFernFrond(ctx, fPt.x, fPt.y, 14 + sway * 0.4, -7, 4, zoom, item.color, item.accentColor);
          }
        }, 0.06);
      } else {
        addBox(0.04, 0.34, 0.16, 0.96, 0.66, 1.54, item.color, {
          slats: 3,
          woodGrain: isWood,
          tuftDots: 2,
          tuftColor: item.accentColor,
        });
      }
      addBox(0.03, 0.3, 1.54, 0.97, 0.7, 1.68, item.trimColor, {
        bevelEdge: true,
        pipingColor: item.accentColor,
      });
      break;
    }
  }

  if (parts.length > 0) {
    const ordered = sortIsoParts(parts);
    for (const part of ordered) {
      part.draw();
    }
  }

  void ELEV_PX;
  ctx.restore();
}
