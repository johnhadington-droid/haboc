export const TILE_W = 72;
export const TILE_H = 36;
export const ELEV_PX = 28;

export interface ScreenPoint {
  x: number;
  y: number;
}

export function worldToScreen(
  wx: number,
  wz: number,
  wy = 0,
  originX = 0,
  originY = 0,
  zoom = 1
): ScreenPoint {
  const halfW = (TILE_W * 0.5) * zoom;
  const halfH = (TILE_H * 0.5) * zoom;
  const x = originX + (wx - wz) * halfW;
  const y = originY + (wx + wz) * halfH - wy * ELEV_PX * zoom;
  return { x, y };
}

export function screenToWorld(
  sx: number,
  sy: number,
  originX = 0,
  originY = 0,
  zoom = 1
): { x: number; z: number } {
  const halfW = (TILE_W * 0.5) * zoom;
  const halfH = (TILE_H * 0.5) * zoom;
  const dx = (sx - originX) / halfW;
  const dy = (sy - originY) / halfH;
  const wx = (dx + dy) * 0.5;
  const wz = (dy - dx) * 0.5;
  return { x: wx, z: wz };
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [120, 130, 150];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function toHex(r: number, g: number, b: number): string {
  const hr = clampByte(r).toString(16).padStart(2, '0');
  const hg = clampByte(g).toString(16).padStart(2, '0');
  const hb = clampByte(b).toString(16).padStart(2, '0');
  return `#${hr}${hg}${hb}`;
}

export function shadeColor(hex: string, percent: number): string {
  const [r, g, b] = parseHex(hex);
  const factor = percent / 100;
  if (factor >= 0) {
    return toHex(r + (255 - r) * factor, g + (255 - g) * factor, b + (255 - b) * factor);
  }
  const mult = 1 + factor;
  return toHex(r * mult, g * mult, b * mult);
}

export function mixColor(hexA: string, hexB: string, weightB = 0.5): string {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return toHex(r1 + (r2 - r1) * w, g1 + (g2 - g1) * w, b1 + (b2 - b1) * w);
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function drawIsoDiamond(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wz: number,
  w: number,
  d: number,
  wy: number,
  originX: number,
  originY: number,
  zoom: number,
  fillStyle: string | CanvasGradient,
  strokeStyle?: string,
  lineWidth = 1
): void {
  const p0 = worldToScreen(wx, wz, wy, originX, originY, zoom);
  const p1 = worldToScreen(wx + w, wz, wy, originX, originY, zoom);
  const p2 = worldToScreen(wx + w, wz + d, wy, originX, originY, zoom);
  const p3 = worldToScreen(wx, wz + d, wy, originX, originY, zoom);

  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function drawIsoPrism(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wz: number,
  w: number,
  d: number,
  yBottom: number,
  height: number,
  originX: number,
  originY: number,
  zoom: number,
  baseColor: string,
  outlineAlpha = 0.25
): void {
  const yTop = yBottom + height;
  const t0 = worldToScreen(wx, wz, yTop, originX, originY, zoom);
  const t1 = worldToScreen(wx + w, wz, yTop, originX, originY, zoom);
  const t2 = worldToScreen(wx + w, wz + d, yTop, originX, originY, zoom);
  const t3 = worldToScreen(wx, wz + d, yTop, originX, originY, zoom);

  const b1 = worldToScreen(wx + w, wz, yBottom, originX, originY, zoom);
  const b2 = worldToScreen(wx + w, wz + d, yBottom, originX, originY, zoom);
  const b3 = worldToScreen(wx, wz + d, yBottom, originX, originY, zoom);

  // Left-front face (z = wz + d)
  ctx.beginPath();
  ctx.moveTo(t3.x, t3.y);
  ctx.lineTo(t2.x, t2.y);
  ctx.lineTo(b2.x, b2.y);
  ctx.lineTo(b3.x, b3.y);
  ctx.closePath();
  ctx.fillStyle = shadeColor(baseColor, -14);
  ctx.fill();
  if (outlineAlpha > 0) {
    ctx.strokeStyle = `rgba(6, 14, 29, ${outlineAlpha})`;
    ctx.lineWidth = Math.max(0.8, 1 * zoom);
    ctx.stroke();
  }

  // Right-front face (x = wx + w)
  ctx.beginPath();
  ctx.moveTo(t1.x, t1.y);
  ctx.lineTo(t2.x, t2.y);
  ctx.lineTo(b2.x, b2.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.closePath();
  ctx.fillStyle = shadeColor(baseColor, -30);
  ctx.fill();
  if (outlineAlpha > 0) {
    ctx.strokeStyle = `rgba(6, 14, 29, ${outlineAlpha})`;
    ctx.lineWidth = Math.max(0.8, 1 * zoom);
    ctx.stroke();
  }

  // Top face
  ctx.beginPath();
  ctx.moveTo(t0.x, t0.y);
  ctx.lineTo(t1.x, t1.y);
  ctx.lineTo(t2.x, t2.y);
  ctx.lineTo(t3.x, t3.y);
  ctx.closePath();
  ctx.fillStyle = shadeColor(baseColor, 14);
  ctx.fill();
  if (outlineAlpha > 0) {
    ctx.strokeStyle = `rgba(255, 255, 255, 0.14)`;
    ctx.lineWidth = Math.max(0.8, 1 * zoom);
    ctx.stroke();
  }
}

export function drawIsoGlowPool(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  colorHex: string,
  alpha = 0.28
): void {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0, rgba(colorHex, alpha));
  grad.addColorStop(0.55, rgba(colorHex, alpha * 0.4));
  grad.addColorStop(1, rgba(colorHex, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius, radius * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
}
