import type { RoomTheme } from '../types/game';
import {
  drawIsoDiamond,
  mixColor,
  rgba,
  shadeColor,
  worldToScreen,
} from './isoMath';

interface ThemePalette {
  floorA: string;
  floorB: string;
  grout: string;
  slabSide: string;
  slabCap: string;
  wallLeft: string;
  wallRight: string;
  wainscot: string;
  trim: string;
  windowGlow: string;
  ambientHex: string;
  floorStyle: 'marble' | 'wood' | 'stone' | 'terrazzo';
  daylight?: boolean;
}

const THEME_PALETTES: Record<RoomTheme, ThemePalette> = {
  plaza: {
    floorA: '#1c202b',
    floorB: '#161922',
    grout: '#303647',
    slabSide: '#0f1219',
    slabCap: '#272c3a',
    wallLeft: '#181c26',
    wallRight: '#12151d',
    wainscot: '#0c0e14',
    trim: '#d4a656',
    windowGlow: '#f5c451',
    ambientHex: '#f5c451',
    floorStyle: 'marble',
    daylight: false,
  },
  vip: {
    floorA: '#221b2c',
    floorB: '#191422',
    grout: '#3f3352',
    slabSide: '#110d17',
    slabCap: '#2e253d',
    wallLeft: '#20182c',
    wallRight: '#171121',
    wainscot: '#0f0b16',
    trim: '#f5c451',
    windowGlow: '#f5c451',
    ambientHex: '#f5c451',
    floorStyle: 'terrazzo',
    daylight: false,
  },
  cafe: {
    floorA: '#4d3523',
    floorB: '#3f2b1c',
    grout: '#291b10',
    slabSide: '#17120e',
    slabCap: '#36271d',
    wallLeft: '#241c16',
    wallRight: '#1c1510',
    wainscot: '#120d0a',
    trim: '#d49b54',
    windowGlow: '#fde68a',
    ambientHex: '#fbbf24',
    floorStyle: 'wood',
    daylight: false,
  },
  pool: {
    floorA: '#1d2733',
    floorB: '#17202b',
    grout: '#2b394a',
    slabSide: '#0d141d',
    slabCap: '#233242',
    wallLeft: '#18222e',
    wallRight: '#121a24',
    wainscot: '#0c1219',
    trim: '#38bdf8',
    windowGlow: '#38bdf8',
    ambientHex: '#38bdf8',
    floorStyle: 'stone',
    daylight: false,
  },
  gallery: {
    floorA: '#1d1f24',
    floorB: '#17191e',
    grout: '#2d313a',
    slabSide: '#0e1014',
    slabCap: '#2a2d36',
    wallLeft: '#1b1d22',
    wallRight: '#14161a',
    wainscot: '#0d0e11',
    trim: '#cbd5e1',
    windowGlow: '#e2e8f0',
    ambientHex: '#f8fafc',
    floorStyle: 'marble',
    daylight: false,
  },
  arcade: {
    floorA: '#191d2b',
    floorB: '#131622',
    grout: '#2c334d',
    slabSide: '#0c0e17',
    slabCap: '#262d42',
    wallLeft: '#161a28',
    wallRight: '#10131e',
    wainscot: '#0a0c14',
    trim: '#38bdf8',
    windowGlow: '#38bdf8',
    ambientHex: '#38bdf8',
    floorStyle: 'terrazzo',
    daylight: false,
  },
  library: {
    floorA: '#442d1d',
    floorB: '#362316',
    grout: '#24160c',
    slabSide: '#140e0a',
    slabCap: '#2f2117',
    wallLeft: '#221811',
    wallRight: '#19110c',
    wainscot: '#100b07',
    trim: '#c9984d',
    windowGlow: '#fde68a',
    ambientHex: '#f59e0b',
    floorStyle: 'wood',
    daylight: false,
  },
  garden: {
    floorA: '#1b2620',
    floorB: '#151f1a',
    grout: '#293a31',
    slabSide: '#0c120e',
    slabCap: '#223028',
    wallLeft: '#17211c',
    wallRight: '#111915',
    wainscot: '#0b100d',
    trim: '#4ade80',
    windowGlow: '#86efac',
    ambientHex: '#4ade80',
    floorStyle: 'stone',
    daylight: false,
  },
  penthouse: {
    floorA: '#1d1c24',
    floorB: '#16151c',
    grout: '#2e2c3a',
    slabSide: '#0d0c12',
    slabCap: '#292734',
    wallLeft: '#1b1922',
    wallRight: '#131219',
    wainscot: '#0c0b10',
    trim: '#d4a656',
    windowGlow: '#f5c451',
    ambientHex: '#f5c451',
    floorStyle: 'marble',
    daylight: false,
  },
  terrace: {
    floorA: '#1d2229',
    floorB: '#171b21',
    grout: '#2e3642',
    slabSide: '#0d1015',
    slabCap: '#262d38',
    wallLeft: '#191e26',
    wallRight: '#12161d',
    wainscot: '#0c0e13',
    trim: '#38bdf8',
    windowGlow: '#7dd3fc',
    ambientHex: '#38bdf8',
    floorStyle: 'stone',
    daylight: false,
  },
  theater: {
    floorA: '#3d1522',
    floorB: '#30101a',
    grout: '#5c2034',
    slabSide: '#17080d',
    slabCap: '#33121e',
    wallLeft: '#260d15',
    wallRight: '#1b090f',
    wainscot: '#110509',
    trim: '#d4a656',
    windowGlow: '#fb7185',
    ambientHex: '#f5c451',
    floorStyle: 'wood',
    daylight: false,
  },
  loft: {
    floorA: '#2c2926',
    floorB: '#23201d',
    grout: '#3d3934',
    slabSide: '#12100f',
    slabCap: '#302d29',
    wallLeft: '#211f1d',
    wallRight: '#181615',
    wainscot: '#100f0e',
    trim: '#d4a656',
    windowGlow: '#fde68a',
    ambientHex: '#cbd5e1',
    floorStyle: 'wood',
    daylight: false,
  },
};

function drawWallSconce(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  zoom: number,
  trimColor: string,
  glowHex: string,
  timeSec: number
) {
  const pulse = 0.28 + 0.06 * Math.sin(timeSec * 2.4 + sx * 0.02);

  // Soft upward & downward wall-wash aura
  const wallWash = ctx.createRadialGradient(sx, sy + 6 * zoom, 1, sx, sy + 6 * zoom, 38 * zoom);
  wallWash.addColorStop(0, rgba(glowHex, pulse));
  wallWash.addColorStop(0.5, rgba(glowHex, pulse * 0.35));
  wallWash.addColorStop(1, rgba(glowHex, 0));
  ctx.fillStyle = wallWash;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 5 * zoom, 32 * zoom, 40 * zoom, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brass mounting backplate medallion
  ctx.beginPath();
  ctx.ellipse(sx, sy + 3.5 * zoom, 3.6 * zoom, 5.4 * zoom, 0, 0, Math.PI * 2);
  ctx.fillStyle = shadeColor(trimColor, -12);
  ctx.fill();
  ctx.strokeStyle = rgba('#fef3c7', 0.55);
  ctx.lineWidth = Math.max(0.7, 0.9 * zoom);
  ctx.stroke();

  // Curved brass bracket arm
  ctx.fillStyle = trimColor;
  ctx.fillRect(sx - 1.4 * zoom, sy - 0.5 * zoom, 2.8 * zoom, 6.5 * zoom);

  // Frosted alabaster / amber glass shade
  const shadeGrad = ctx.createLinearGradient(sx, sy - 7.5 * zoom, sx, sy);
  shadeGrad.addColorStop(0, '#fffbeb');
  shadeGrad.addColorStop(0.65, '#fde68a');
  shadeGrad.addColorStop(1, trimColor);
  ctx.beginPath();
  ctx.moveTo(sx - 5.2 * zoom, sy);
  ctx.lineTo(sx + 5.2 * zoom, sy);
  ctx.lineTo(sx + 3.2 * zoom, sy - 7.2 * zoom);
  ctx.lineTo(sx - 3.2 * zoom, sy - 7.2 * zoom);
  ctx.closePath();
  ctx.fillStyle = shadeGrad;
  ctx.fill();
  ctx.strokeStyle = rgba(trimColor, 0.75);
  ctx.lineWidth = Math.max(0.7, 0.85 * zoom);
  ctx.stroke();
}

function drawWallPilaster(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wz: number,
  wallHeight: number,
  axis: 'x' | 'z',
  originX: number,
  originY: number,
  zoom: number,
  wallColor: string,
  trimColor: string
) {
  const half = 0.14;
  const p0 =
    axis === 'x'
      ? worldToScreen(wx - half, wz, 0, originX, originY, zoom)
      : worldToScreen(wx, wz - half, 0, originX, originY, zoom);
  const p1 =
    axis === 'x'
      ? worldToScreen(wx + half, wz, 0, originX, originY, zoom)
      : worldToScreen(wx, wz + half, 0, originX, originY, zoom);
  const t1 =
    axis === 'x'
      ? worldToScreen(wx + half, wz, wallHeight, originX, originY, zoom)
      : worldToScreen(wx, wz + half, wallHeight, originX, originY, zoom);
  const t0 =
    axis === 'x'
      ? worldToScreen(wx - half, wz, wallHeight, originX, originY, zoom)
      : worldToScreen(wx, wz - half, wallHeight, originX, originY, zoom);

  const grad = ctx.createLinearGradient(t0.x, t0.y, p1.x, t1.y);
  grad.addColorStop(0, shadeColor(wallColor, 14));
  grad.addColorStop(0.55, shadeColor(wallColor, 4));
  grad.addColorStop(1, shadeColor(wallColor, -16));

  ctx.beginPath();
  ctx.moveTo(t0.x, t0.y);
  ctx.lineTo(t1.x, t1.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p0.x, p0.y);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Left highlight edge + right shadow line for crisp relief
  ctx.beginPath();
  ctx.moveTo(t0.x, t0.y);
  ctx.lineTo(p0.x, p0.y);
  ctx.strokeStyle = rgba('#ffffff', 0.14);
  ctx.lineWidth = Math.max(0.8, 1.1 * zoom);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(t1.x, t1.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.strokeStyle = 'rgba(2, 6, 18, 0.42)';
  ctx.lineWidth = Math.max(0.9, 1.2 * zoom);
  ctx.stroke();

  // Pilaster capital gold collar near cornice
  const c0 =
    axis === 'x'
      ? worldToScreen(wx - half - 0.04, wz, wallHeight - 0.16, originX, originY, zoom)
      : worldToScreen(wx, wz - half - 0.04, wallHeight - 0.16, originX, originY, zoom);
  const c1 =
    axis === 'x'
      ? worldToScreen(wx + half + 0.04, wz, wallHeight - 0.16, originX, originY, zoom)
      : worldToScreen(wx, wz + half + 0.04, wallHeight - 0.16, originX, originY, zoom);
  ctx.beginPath();
  ctx.moveTo(c0.x, c0.y);
  ctx.lineTo(c1.x, c1.y);
  ctx.strokeStyle = rgba(trimColor, 0.72);
  ctx.lineWidth = Math.max(1.2, 2.2 * zoom);
  ctx.stroke();
}

function drawWallClimbingVines(
  ctx: CanvasRenderingContext2D,
  width: number,
  depth: number,
  wallHeight: number,
  originX: number,
  originY: number,
  zoom: number,
  timeSec: number,
  dense: boolean
) {
  const sway = Math.sin(timeSec * 1.4) * 1.6 * zoom;
  const xAnchors = dense
    ? [0.6, 1.8, 3.2, 5.2, 7.6, 9.8, 11.2]
    : [0.8, 3.6, 7.4, 10.6];
  const zAnchors = dense
    ? [0.7, 2.1, 4.0, 6.4, 8.8, 10.6]
    : [1.0, 4.2, 8.0];

  const drawVineStrand = (
    wx: number,
    wz: number,
    topY: number,
    lenY: number,
    seed: number,
    isLeftWall: boolean
  ) => {
    const segs = dense ? 6 : 4;
    const pTop = worldToScreen(wx, wz, topY, originX, originY, zoom);
    const pBot = worldToScreen(wx, wz, Math.max(0.25, topY - lenY), originX, originY, zoom);
    const ctrlX = (pTop.x + pBot.x) * 0.5 + (seed % 2 === 0 ? 5 : -5) * zoom + sway * 0.45;
    const ctrlY = (pTop.y + pBot.y) * 0.5;

    ctx.beginPath();
    ctx.moveTo(pTop.x, pTop.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, pBot.x + sway * 0.7, pBot.y);
    ctx.strokeStyle = '#1f542c';
    ctx.lineWidth = Math.max(1.0, 1.45 * zoom);
    ctx.stroke();

    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const lx =
        (1 - f) * (1 - f) * pTop.x +
        2 * (1 - f) * f * ctrlX +
        f * f * (pBot.x + sway * 0.7);
      const ly =
        (1 - f) * (1 - f) * pTop.y +
        2 * (1 - f) * f * ctrlY +
        f * f * pBot.y;
      const side = (i + seed) % 2 === 0 ? 1 : -1;
      const rx = (3.4 + ((seed + i) % 3) * 0.65) * zoom;
      const ry = (2.1 + ((seed + i) % 2) * 0.55) * zoom;

      ctx.save();
      ctx.translate(lx + side * 2.2 * zoom, ly);
      ctx.rotate(side * 0.55 + (isLeftWall ? -0.25 : 0.25));
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle =
        (i + seed) % 3 === 0 ? '#4d9b54' : (i + seed) % 2 === 0 ? '#2b7a3f' : '#1d5c2f';
      ctx.fill();
      ctx.strokeStyle = 'rgba(7, 25, 14, 0.55)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.restore();
    }
  };

  xAnchors.forEach((ax, idx) => {
    if (ax >= width - 0.5) return;
    drawVineStrand(
      ax,
      0.03,
      wallHeight - 0.04,
      dense ? 1.15 + (idx % 3) * 0.42 : 0.75 + (idx % 2) * 0.35,
      idx + 1,
      true
    );
  });

  zAnchors.forEach((az, idx) => {
    if (az >= depth - 0.5) return;
    drawVineStrand(
      0.03,
      az,
      wallHeight - 0.04,
      dense ? 1.1 + (idx % 3) * 0.44 : 0.72 + (idx % 2) * 0.32,
      idx + 5,
      false
    );
  });
}

export function drawIsometricRoom(
  ctx: CanvasRenderingContext2D,
  width: number,
  depth: number,
  theme: RoomTheme,
  originX: number,
  originY: number,
  zoom: number,
  timeSec: number,
  floorOverride?: string,
  wallOverride?: string
): void {
  const pal = THEME_PALETTES[theme] || THEME_PALETTES.plaza;
  const floorA = floorOverride || pal.floorA;
  const floorB = floorOverride ? shadeColor(floorOverride, -9) : pal.floorB;
  const wallLeft = wallOverride || pal.wallLeft;
  const wallRight = wallOverride ? shadeColor(wallOverride, -14) : pal.wallRight;
  const isDay = pal.daylight !== false && !wallOverride;
  const wallHeight = 3.45;
  const wainscotH = wallHeight * 0.34;

  // Soft studio ambient glow + grounded architectural model drop shadow beneath the floor plinth
  const center = worldToScreen(width * 0.5, depth * 0.5, 0, originX, originY, zoom);
  const bgGlow = ctx.createRadialGradient(
    center.x,
    center.y - 45 * zoom,
    24 * zoom,
    center.x,
    center.y,
    Math.max(width, depth) * 52 * zoom
  );
  bgGlow.addColorStop(0, rgba(pal.ambientHex, isDay ? 0.35 : 0.16));
  bgGlow.addColorStop(0.55, rgba(pal.ambientHex, isDay ? 0.1 : 0.05));
  bgGlow.addColorStop(1, rgba(pal.ambientHex, 0));
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  // Soft grounded studio drop shadow beneath the entire isometric floor slab
  {
    const shOffset = 0.62;
    const sBL = worldToScreen(0, depth, -shOffset, originX, originY, zoom);
    const sFront = worldToScreen(width, depth, -shOffset, originX, originY, zoom);
    const sBR = worldToScreen(width, 0, -shOffset, originX, originY, zoom);
    const sBack = worldToScreen(0, 0, -shOffset, originX, originY, zoom);
    ctx.save();
    ctx.filter = `blur(${Math.max(8, Math.round(14 * zoom))}px)`;
    ctx.beginPath();
    ctx.moveTo(sBack.x, sBack.y);
    ctx.lineTo(sBR.x, sBR.y);
    ctx.lineTo(sFront.x, sFront.y);
    ctx.lineTo(sBL.x, sBL.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fill();
    ctx.restore();
  }

  const windowFloorPools: Array<{ wx0: number; wx1: number }> = [];

  // 1. Back-left wall (z = 0, x from 0..width)
  {
    const b0 = worldToScreen(0, 0, 0, originX, originY, zoom);
    const b1 = worldToScreen(width, 0, 0, originX, originY, zoom);
    const t1 = worldToScreen(width, 0, wallHeight, originX, originY, zoom);
    const t0 = worldToScreen(0, 0, wallHeight, originX, originY, zoom);

    const wallGrad = ctx.createLinearGradient(t0.x, t0.y, b0.x, b0.y);
    wallGrad.addColorStop(0, isDay ? shadeColor(wallLeft, 4) : shadeColor(wallLeft, 16));
    wallGrad.addColorStop(0.55, wallLeft);
    wallGrad.addColorStop(1, isDay ? shadeColor(wallLeft, -8) : shadeColor(wallLeft, -20));

    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.lineTo(b0.x, b0.y);
    ctx.closePath();
    ctx.fillStyle = wallGrad;
    ctx.fill();

    // Subtle vertical wallpaper/plaster striation bands
    for (let x = 1; x < width; x++) {
      const sTop = worldToScreen(x, 0, wallHeight - 0.14, originX, originY, zoom);
      const sBot = worldToScreen(x, 0, wainscotH, originX, originY, zoom);
      ctx.beginPath();
      ctx.moveTo(sTop.x, sTop.y);
      ctx.lineTo(sBot.x, sBot.y);
      ctx.strokeStyle = x % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
      ctx.lineWidth = Math.max(0.8, 1 * zoom);
      ctx.stroke();
    }

    // Molded wainscot lower paneling
    const wTop0 = worldToScreen(0, 0, wainscotH, originX, originY, zoom);
    const wTop1 = worldToScreen(width, 0, wainscotH, originX, originY, zoom);
    const wGrad = ctx.createLinearGradient(wTop0.x, wTop0.y, b0.x, b0.y);
    wGrad.addColorStop(0, shadeColor(pal.wainscot, 8));
    wGrad.addColorStop(1, shadeColor(pal.wainscot, -10));
    ctx.beginPath();
    ctx.moveTo(wTop0.x, wTop0.y);
    ctx.lineTo(wTop1.x, wTop1.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.lineTo(b0.x, b0.y);
    ctx.closePath();
    ctx.fillStyle = wGrad;
    ctx.fill();

    // Beveled wainscot picture-frame moldings every 2 tiles
    for (let x = 0; x < width - 1; x += 2) {
      const f0 = worldToScreen(x + 0.22, 0, 0.2, originX, originY, zoom);
      const f1 = worldToScreen(x + 1.78, 0, 0.2, originX, originY, zoom);
      const f2 = worldToScreen(x + 1.78, 0, wainscotH - 0.22, originX, originY, zoom);
      const f3 = worldToScreen(x + 0.22, 0, wainscotH - 0.22, originX, originY, zoom);

      ctx.beginPath();
      ctx.moveTo(f0.x, f0.y);
      ctx.lineTo(f1.x, f1.y);
      ctx.lineTo(f2.x, f2.y);
      ctx.lineTo(f3.x, f3.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
      ctx.fill();
      ctx.strokeStyle = rgba(pal.trim, 0.26);
      ctx.lineWidth = Math.max(0.85, 1.1 * zoom);
      ctx.stroke();

      // Inner bevel highlight along top & left
      ctx.beginPath();
      ctx.moveTo(f3.x, f3.y);
      ctx.lineTo(f2.x, f2.y);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = Math.max(0.6, 0.8 * zoom);
      ctx.stroke();
    }

    // Dado chair-rail + Crown cornice band
    const crownBot0 = worldToScreen(0, 0, wallHeight - 0.16, originX, originY, zoom);
    const crownBot1 = worldToScreen(width, 0, wallHeight - 0.16, originX, originY, zoom);
    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.lineTo(crownBot1.x, crownBot1.y);
    ctx.lineTo(crownBot0.x, crownBot0.y);
    ctx.closePath();
    ctx.fillStyle = shadeColor(wallLeft, 24);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(wTop0.x, wTop0.y);
    ctx.lineTo(wTop1.x, wTop1.y);
    ctx.strokeStyle = rgba(pal.trim, 0.72);
    ctx.lineWidth = Math.max(1.3, 2.2 * zoom);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.strokeStyle = rgba(pal.trim, 0.88);
    ctx.lineWidth = Math.max(1.5, 3 * zoom);
    ctx.stroke();

    // Panoramic twilight skyline windows with recessed embrasures & mullions
    const winCount = Math.max(1, Math.floor((width - 1) / 3.8));
    for (let i = 0; i < winCount; i++) {
      const wx0 = 1.0 + i * 3.8;
      const wx1 = wx0 + 2.0;
      if (wx1 >= width - 0.6) break;
      windowFloorPools.push({ wx0, wx1 });

      const wt0 = worldToScreen(wx0, 0, 2.9, originX, originY, zoom);
      const wt1 = worldToScreen(wx1, 0, 2.9, originX, originY, zoom);
      const wb1 = worldToScreen(wx1, 0, 1.24, originX, originY, zoom);
      const wb0 = worldToScreen(wx0, 0, 1.24, originX, originY, zoom);

      // Deep outer shadow bezel
      const pad = 3 * zoom;
      ctx.fillStyle = 'rgba(3, 7, 18, 0.45)';
      ctx.beginPath();
      ctx.moveTo(wt0.x - pad, wt0.y - pad);
      ctx.lineTo(wt1.x + pad, wt1.y - pad);
      ctx.lineTo(wb1.x + pad, wb1.y + pad);
      ctx.lineTo(wb0.x - pad, wb0.y + pad);
      ctx.closePath();
      ctx.fill();

      const skyGrad = ctx.createLinearGradient(wt0.x, wt0.y, wb0.x, wb0.y);
      if (isDay) {
        skyGrad.addColorStop(0, '#7dd3fc');
        skyGrad.addColorStop(0.55, '#bae6fd');
        skyGrad.addColorStop(1, '#f0f9ff');
      } else {
        skyGrad.addColorStop(0, '#040a18');
        skyGrad.addColorStop(0.45, shadeColor(pal.windowGlow, -45));
        skyGrad.addColorStop(1, rgba(pal.windowGlow, 0.56));
      }

      ctx.beginPath();
      ctx.moveTo(wt0.x, wt0.y);
      ctx.lineTo(wt1.x, wt1.y);
      ctx.lineTo(wb1.x, wb1.y);
      ctx.lineTo(wb0.x, wb0.y);
      ctx.closePath();
      ctx.fillStyle = skyGrad;
      ctx.fill();

      const midX = (wb0.x + wb1.x) * 0.5;
      const midY = (wb0.y + wb1.y) * 0.5;
      if (isDay) {
        // Distant sunlit architectural horizon silhouette
        ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.beginPath();
        ctx.moveTo(wb0.x, wb0.y);
        ctx.lineTo(wb0.x + (wb1.x - wb0.x) * 0.2, wb0.y - 10 * zoom);
        ctx.lineTo(wb0.x + (wb1.x - wb0.x) * 0.48, wb0.y - 6 * zoom);
        ctx.lineTo(midX + 6 * zoom, midY - 13 * zoom);
        ctx.lineTo(wb0.x + (wb1.x - wb0.x) * 0.82, wb1.y - 8 * zoom);
        ctx.lineTo(wb1.x, wb1.y);
        ctx.closePath();
        ctx.fill();
      } else {
        // Multi-tier hotel & city skyline silhouette inside window
        ctx.fillStyle = 'rgba(4, 9, 20, 0.72)';
        ctx.beginPath();
        ctx.moveTo(wb0.x, wb0.y);
        ctx.lineTo(wb0.x + (wb1.x - wb0.x) * 0.16, wb0.y - 14 * zoom);
        ctx.lineTo(wb0.x + (wb1.x - wb0.x) * 0.34, wb0.y - 10 * zoom);
        ctx.lineTo(midX, midY - 22 * zoom);
        ctx.lineTo(wb0.x + (wb1.x - wb0.x) * 0.68, wb1.y - 15 * zoom);
        ctx.lineTo(wb0.x + (wb1.x - wb0.x) * 0.85, wb1.y - 8 * zoom);
        ctx.lineTo(wb1.x, wb1.y);
        ctx.closePath();
        ctx.fill();

        // Twinkling skyline & city bokeh lights
        ctx.fillStyle = rgba('#fef08a', 0.65 + 0.28 * Math.sin(timeSec * 2 + i));
        ctx.beginPath();
        ctx.arc(midX - 6 * zoom, midY - 25 * zoom, 1.3 * zoom, 0, Math.PI * 2);
        ctx.arc(midX + 1 * zoom, midY - 12 * zoom, 1.0 * zoom, 0, Math.PI * 2);
        ctx.arc(midX + 8 * zoom, midY - 9 * zoom, 1.1 * zoom, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = rgba('#38bdf8', 0.35 + 0.15 * Math.cos(timeSec * 1.5 + i));
        ctx.beginPath();
        ctx.arc(midX - 9 * zoom, midY - 11 * zoom, 1.2 * zoom, 0, Math.PI * 2);
        ctx.arc(midX + 4 * zoom, midY - 17 * zoom, 0.9 * zoom, 0, Math.PI * 2);
        ctx.fill();
      }

      // Diagonal glass specular reflection streak
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(wt0.x, wt0.y);
      ctx.lineTo(wt1.x, wt1.y);
      ctx.lineTo(wb1.x, wb1.y);
      ctx.lineTo(wb0.x, wb0.y);
      ctx.closePath();
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(wt0.x + (wt1.x - wt0.x) * 0.12, wt0.y);
      ctx.lineTo(wt0.x + (wt1.x - wt0.x) * 0.34, wt0.y);
      ctx.lineTo(wb0.x + (wb1.x - wb0.x) * 0.62, wb1.y);
      ctx.lineTo(wb0.x + (wb1.x - wb0.x) * 0.44, wb0.y);
      ctx.closePath();
      ctx.fillStyle = isDay ? 'rgba(255, 255, 255, 0.35)' : 'rgba(255, 255, 255, 0.09)';
      ctx.fill();
      ctx.restore();

      // Gold window frame, center mullion & transom bar
      ctx.beginPath();
      ctx.moveTo(wt0.x, wt0.y);
      ctx.lineTo(wt1.x, wt1.y);
      ctx.lineTo(wb1.x, wb1.y);
      ctx.lineTo(wb0.x, wb0.y);
      ctx.closePath();
      ctx.strokeStyle = rgba(pal.trim, 0.84);
      ctx.lineWidth = Math.max(1.3, 2 * zoom);
      ctx.stroke();

      const wmTop = worldToScreen((wx0 + wx1) * 0.5, 0, 2.9, originX, originY, zoom);
      const wmBot = worldToScreen((wx0 + wx1) * 0.5, 0, 1.24, originX, originY, zoom);
      ctx.beginPath();
      ctx.moveTo(wmTop.x, wmTop.y);
      ctx.lineTo(wmBot.x, wmBot.y);
      ctx.strokeStyle = rgba(pal.trim, 0.55);
      ctx.lineWidth = Math.max(1, 1.35 * zoom);
      ctx.stroke();

      const trL = worldToScreen(wx0, 0, 2.42, originX, originY, zoom);
      const trR = worldToScreen(wx1, 0, 2.42, originX, originY, zoom);
      ctx.beginPath();
      ctx.moveTo(trL.x, trL.y);
      ctx.lineTo(trR.x, trR.y);
      ctx.stroke();

      // Sill ledge highlight
      ctx.beginPath();
      ctx.moveTo(wb0.x, wb0.y + 1.5 * zoom);
      ctx.lineTo(wb1.x, wb1.y + 1.5 * zoom);
      ctx.strokeStyle = rgba('#ffffff', 0.25);
      ctx.lineWidth = Math.max(1, 1.6 * zoom);
      ctx.stroke();

      // Wall sconce between windows
      if (wx1 + 0.9 < width - 0.5) {
        const sc = worldToScreen(wx1 + 0.85, 0, 2.15, originX, originY, zoom);
        drawWallSconce(ctx, sc.x, sc.y, zoom, pal.trim, pal.windowGlow, timeSec);
      }
    }

    // Architectural pilasters along back-left wall
    for (let px = 4; px < width - 0.6; px += 4) {
      drawWallPilaster(ctx, px, 0, wallHeight, 'x', originX, originY, zoom, wallLeft, pal.trim);
    }
  }

  // 2. Back-right wall (x = 0, z from 0..depth)
  {
    const b0 = worldToScreen(0, 0, 0, originX, originY, zoom);
    const b1 = worldToScreen(0, depth, 0, originX, originY, zoom);
    const t1 = worldToScreen(0, depth, wallHeight, originX, originY, zoom);
    const t0 = worldToScreen(0, 0, wallHeight, originX, originY, zoom);

    const wallGrad = ctx.createLinearGradient(t0.x, t0.y, b0.x, b0.y);
    wallGrad.addColorStop(0, shadeColor(wallRight, 11));
    wallGrad.addColorStop(0.55, wallRight);
    wallGrad.addColorStop(1, shadeColor(wallRight, -22));

    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.lineTo(b0.x, b0.y);
    ctx.closePath();
    ctx.fillStyle = wallGrad;
    ctx.fill();

    // Subtle plaster vertical shading on right wall
    for (let z = 1; z < depth; z++) {
      const sTop = worldToScreen(0, z, wallHeight - 0.14, originX, originY, zoom);
      const sBot = worldToScreen(0, z, wainscotH, originX, originY, zoom);
      ctx.beginPath();
      ctx.moveTo(sTop.x, sTop.y);
      ctx.lineTo(sBot.x, sBot.y);
      ctx.strokeStyle = z % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.09)';
      ctx.lineWidth = Math.max(0.8, 1 * zoom);
      ctx.stroke();
    }

    const wTop0 = worldToScreen(0, 0, wainscotH, originX, originY, zoom);
    const wTop1 = worldToScreen(0, depth, wainscotH, originX, originY, zoom);
    const wGrad = ctx.createLinearGradient(wTop0.x, wTop0.y, b0.x, b0.y);
    wGrad.addColorStop(0, shadeColor(pal.wainscot, 2));
    wGrad.addColorStop(1, shadeColor(pal.wainscot, -14));
    ctx.beginPath();
    ctx.moveTo(wTop0.x, wTop0.y);
    ctx.lineTo(wTop1.x, wTop1.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.lineTo(b0.x, b0.y);
    ctx.closePath();
    ctx.fillStyle = wGrad;
    ctx.fill();

    for (let z = 0; z < depth - 1; z += 2) {
      const f0 = worldToScreen(0, z + 0.22, 0.2, originX, originY, zoom);
      const f1 = worldToScreen(0, z + 1.78, 0.2, originX, originY, zoom);
      const f2 = worldToScreen(0, z + 1.78, wainscotH - 0.22, originX, originY, zoom);
      const f3 = worldToScreen(0, z + 0.22, wainscotH - 0.22, originX, originY, zoom);
      ctx.beginPath();
      ctx.moveTo(f0.x, f0.y);
      ctx.lineTo(f1.x, f1.y);
      ctx.lineTo(f2.x, f2.y);
      ctx.lineTo(f3.x, f3.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
      ctx.fill();
      ctx.strokeStyle = rgba(pal.trim, 0.22);
      ctx.lineWidth = Math.max(0.8, 1 * zoom);
      ctx.stroke();
    }

    // Crown cornice band on back-right wall
    const crownBot0 = worldToScreen(0, 0, wallHeight - 0.16, originX, originY, zoom);
    const crownBot1 = worldToScreen(0, depth, wallHeight - 0.16, originX, originY, zoom);
    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.lineTo(crownBot1.x, crownBot1.y);
    ctx.lineTo(crownBot0.x, crownBot0.y);
    ctx.closePath();
    ctx.fillStyle = shadeColor(wallRight, 18);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(wTop0.x, wTop0.y);
    ctx.lineTo(wTop1.x, wTop1.y);
    ctx.strokeStyle = rgba(pal.trim, 0.56);
    ctx.lineWidth = Math.max(1.1, 2 * zoom);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.strokeStyle = rgba(pal.trim, 0.72);
    ctx.lineWidth = Math.max(1.3, 2.6 * zoom);
    ctx.stroke();

    for (let pz = 4; pz < depth - 0.6; pz += 4) {
      drawWallPilaster(ctx, 0, pz, wallHeight, 'z', originX, originY, zoom, wallRight, pal.trim);
    }

    // Sconces on back-right wall
    for (let z = 2.2; z < depth - 1; z += 4) {
      const sc = worldToScreen(0, z, 2.15, originX, originY, zoom);
      drawWallSconce(ctx, sc.x, sc.y, zoom, pal.trim, pal.windowGlow, timeSec);
    }
  }

  // Corner architectural pilaster at (0,0)
  drawWallPilaster(ctx, 0.08, 0, wallHeight, 'x', originX, originY, zoom, mixColor(wallLeft, wallRight, 0.5), pal.trim);

  // 3. Architectural Floor Slab Thickness (Two-layer bullnose rim + structural plinth)
  const capDrop = -0.11;
  const slabDrop = -0.44;
  {
    const fBL = worldToScreen(0, depth, 0, originX, originY, zoom);
    const fFront = worldToScreen(width, depth, 0, originX, originY, zoom);
    const fBR = worldToScreen(width, 0, 0, originX, originY, zoom);

    const cBL = worldToScreen(0, depth, capDrop, originX, originY, zoom);
    const cFront = worldToScreen(width, depth, capDrop, originX, originY, zoom);
    const cBR = worldToScreen(width, 0, capDrop, originX, originY, zoom);

    const dBL = worldToScreen(0, depth, slabDrop, originX, originY, zoom);
    const dFront = worldToScreen(width, depth, slabDrop, originX, originY, zoom);
    const dBR = worldToScreen(width, 0, slabDrop, originX, originY, zoom);

    // Lower dark structural slab
    ctx.beginPath();
    ctx.moveTo(cBL.x, cBL.y);
    ctx.lineTo(cFront.x, cFront.y);
    ctx.lineTo(dFront.x, dFront.y);
    ctx.lineTo(dBL.x, dBL.y);
    ctx.closePath();
    ctx.fillStyle = pal.slabSide;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cBR.x, cBR.y);
    ctx.lineTo(cFront.x, cFront.y);
    ctx.lineTo(dFront.x, dFront.y);
    ctx.lineTo(dBR.x, dBR.y);
    ctx.closePath();
    ctx.fillStyle = shadeColor(pal.slabSide, -32);
    ctx.fill();

    // Subtle tile rib seams along slab apron
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = Math.max(0.7, 0.9 * zoom);
    for (let x = 1; x < width; x++) {
      const rt = worldToScreen(x, depth, capDrop, originX, originY, zoom);
      const rb = worldToScreen(x, depth, slabDrop, originX, originY, zoom);
      ctx.beginPath();
      ctx.moveTo(rt.x, rt.y);
      ctx.lineTo(rb.x, rb.y);
      ctx.stroke();
    }
    for (let z = 1; z < depth; z++) {
      const rt = worldToScreen(width, z, capDrop, originX, originY, zoom);
      const rb = worldToScreen(width, z, slabDrop, originX, originY, zoom);
      ctx.beginPath();
      ctx.moveTo(rt.x, rt.y);
      ctx.lineTo(rb.x, rb.y);
      ctx.stroke();
    }

    // Upper bullnose trim cap
    ctx.beginPath();
    ctx.moveTo(fBL.x, fBL.y);
    ctx.lineTo(fFront.x, fFront.y);
    ctx.lineTo(cFront.x, cFront.y);
    ctx.lineTo(cBL.x, cBL.y);
    ctx.closePath();
    ctx.fillStyle = pal.slabCap;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(fBR.x, fBR.y);
    ctx.lineTo(fFront.x, fFront.y);
    ctx.lineTo(cFront.x, cFront.y);
    ctx.lineTo(cBR.x, cBR.y);
    ctx.closePath();
    ctx.fillStyle = shadeColor(pal.slabCap, -22);
    ctx.fill();
  }

  // 4. Floor Tiles with material-specific herringbone wood, veined marble, chamfered stone, or terrazzo
  for (let x = 0; x < width; x++) {
    for (let z = 0; z < depth; z++) {
      const checker = (x + z) % 2 === 0;
      const baseTile = checker ? floorA : floorB;
      const distNorm =
        Math.hypot(x + 0.5 - width * 0.5, z + 0.5 - depth * 0.5) /
        Math.max(width, depth);
      const wallProximity = x === 0 || z === 0 ? -9 : x === 1 || z === 1 ? -3 : 0;
      const litColor = shadeColor(baseTile, Math.round((0.34 - distNorm) * 18) + wallProximity);

      drawIsoDiamond(
        ctx,
        x,
        z,
        1,
        1,
        0,
        originX,
        originY,
        zoom,
        litColor,
        rgba(pal.grout, 0.36),
        Math.max(0.6, 0.85 * zoom)
      );

      if (pal.floorStyle === 'marble') {
        if ((x * 3 + z * 5) % 4 === 0) {
          const pA = worldToScreen(x + 0.14, z + 0.22, 0, originX, originY, zoom);
          const pB = worldToScreen(x + 0.86, z + 0.78, 0, originX, originY, zoom);
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.bezierCurveTo(
            (pA.x + pB.x) * 0.5 + 6 * zoom,
            (pA.y + pB.y) * 0.5 - 3.5 * zoom,
            (pA.x + pB.x) * 0.5 - 4 * zoom,
            (pA.y + pB.y) * 0.5 + 2.5 * zoom,
            pB.x,
            pB.y
          );
          ctx.strokeStyle = isDay ? rgba('#94a3b8', 0.24) : rgba('#ffffff', 0.11);
          ctx.lineWidth = Math.max(0.75, 1.05 * zoom);
          ctx.stroke();
        }
        if (checker) {
          const h0 = worldToScreen(x + 0.08, z + 0.08, 0, originX, originY, zoom);
          const h1 = worldToScreen(x + 0.92, z + 0.08, 0, originX, originY, zoom);
          ctx.beginPath();
          ctx.moveTo(h0.x, h0.y);
          ctx.lineTo(h1.x, h1.y);
          ctx.strokeStyle = rgba('#ffffff', isDay ? 0.45 : 0.08);
          ctx.lineWidth = Math.max(0.6, 0.85 * zoom);
          ctx.stroke();
        }
      } else if (pal.floorStyle === 'wood') {
        const horiz = (x + z) % 2 === 0;
        for (const seam of [0.33, 0.67]) {
          const pA = horiz
            ? worldToScreen(x + 0.06, z + seam, 0, originX, originY, zoom)
            : worldToScreen(x + seam, z + 0.06, 0, originX, originY, zoom);
          const pB = horiz
            ? worldToScreen(x + 0.94, z + seam, 0, originX, originY, zoom)
            : worldToScreen(x + seam, z + 0.94, 0, originX, originY, zoom);
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.strokeStyle = rgba('#000000', 0.16);
          ctx.lineWidth = Math.max(0.6, 0.85 * zoom);
          ctx.stroke();
        }
        // Subtle warm wood grain highlight
        const gA = horiz
          ? worldToScreen(x + 0.15, z + 0.5, 0, originX, originY, zoom)
          : worldToScreen(x + 0.5, z + 0.15, 0, originX, originY, zoom);
        const gB = horiz
          ? worldToScreen(x + 0.85, z + 0.5, 0, originX, originY, zoom)
          : worldToScreen(x + 0.5, z + 0.85, 0, originX, originY, zoom);
        ctx.beginPath();
        ctx.moveTo(gA.x, gA.y);
        ctx.lineTo(gB.x, gB.y);
        ctx.strokeStyle = rgba('#fde68a', 0.05);
        ctx.lineWidth = Math.max(0.6, 0.8 * zoom);
        ctx.stroke();
      } else if (pal.floorStyle === 'stone') {
        if ((x + z * 3) % 3 === 0) {
          const pt = worldToScreen(x + 0.48, z + 0.52, 0, originX, originY, zoom);
          ctx.fillStyle = rgba('#ffffff', 0.07);
          ctx.beginPath();
          ctx.arc(pt.x - 5 * zoom, pt.y - 1 * zoom, 1.1 * zoom, 0, Math.PI * 2);
          ctx.arc(pt.x + 6 * zoom, pt.y + 1.5 * zoom, 0.85 * zoom, 0, Math.PI * 2);
          ctx.fill();
        }
        // Natural mossy stone joint tufts in botanical / terrace spaces
        if ((theme === 'garden' || theme === 'terrace') && (x * 5 + z * 7) % 4 === 0) {
          const mPt = worldToScreen(x + 0.14, z + 0.86, 0.005, originX, originY, zoom);
          ctx.fillStyle = theme === 'garden' ? 'rgba(67, 148, 78, 0.55)' : 'rgba(67, 148, 78, 0.28)';
          ctx.beginPath();
          ctx.ellipse(mPt.x, mPt.y, 4.4 * zoom, 2.1 * zoom, 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(163, 230, 53, 0.45)';
          ctx.beginPath();
          ctx.arc(mPt.x - 1.5 * zoom, mPt.y - 0.6 * zoom, 1.1 * zoom, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pal.floorStyle === 'terrazzo') {
        const pt = worldToScreen(x + 0.5, z + 0.5, 0, originX, originY, zoom);
        ctx.fillStyle = rgba(pal.trim, (x + z) % 2 === 0 ? 0.18 : 0.11);
        ctx.beginPath();
        ctx.arc(pt.x - 5 * zoom, pt.y - 0.5 * zoom, 1.2 * zoom, 0, Math.PI * 2);
        ctx.arc(pt.x + 5 * zoom, pt.y + 2 * zoom, 0.9 * zoom, 0, Math.PI * 2);
        ctx.fill();
        if ((x * 2 + z) % 3 === 0) {
          ctx.fillStyle = rgba(pal.ambientHex, 0.16);
          ctx.beginPath();
          ctx.arc(pt.x + 1 * zoom, pt.y - 2.5 * zoom, 0.95 * zoom, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // 5. Cast soft sunlit or twilight light-pools onto floor beneath windows
  for (const wPool of windowFloorPools) {
    const pA = worldToScreen(wPool.wx0, 0.05, 0.005, originX, originY, zoom);
    const pB = worldToScreen(wPool.wx1, 0.05, 0.005, originX, originY, zoom);
    const pC = worldToScreen(wPool.wx1 + 0.25, 2.55, 0.005, originX, originY, zoom);
    const pD = worldToScreen(wPool.wx0 - 0.15, 2.55, 0.005, originX, originY, zoom);
    const lGrad = ctx.createLinearGradient(
      (pA.x + pB.x) * 0.5,
      (pA.y + pB.y) * 0.5,
      (pC.x + pD.x) * 0.5,
      (pC.y + pD.y) * 0.5
    );
    lGrad.addColorStop(0, isDay ? 'rgba(255, 255, 255, 0.42)' : rgba(pal.windowGlow, 0.14));
    lGrad.addColorStop(1, isDay ? 'rgba(255, 255, 255, 0)' : rgba(pal.windowGlow, 0));
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.lineTo(pC.x, pC.y);
    ctx.lineTo(pD.x, pD.y);
    ctx.closePath();
    ctx.fillStyle = lGrad;
    ctx.fill();
  }

  // 5b. Subtle floor polish reflection sheen across the room surface
  if (pal.floorStyle === 'marble' || pal.floorStyle === 'terrazzo' || pal.floorStyle === 'wood') {
    const s0 = worldToScreen(width * 0.12, depth * 0.18, 0.004, originX, originY, zoom);
    const s1 = worldToScreen(width * 0.85, depth * 0.78, 0.004, originX, originY, zoom);
    const floorSheen = ctx.createLinearGradient(s0.x, s0.y, s1.x, s1.y);
    floorSheen.addColorStop(0, isDay ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.06)');
    floorSheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
    floorSheen.addColorStop(1, isDay ? 'rgba(15, 23, 42, 0.04)' : 'rgba(2, 6, 16, 0.14)');
    const pFL = worldToScreen(0, depth, 0.004, originX, originY, zoom);
    const pFR = worldToScreen(width, depth, 0.004, originX, originY, zoom);
    const pBR = worldToScreen(width, 0, 0.004, originX, originY, zoom);
    const pBL = worldToScreen(0, 0, 0.004, originX, originY, zoom);
    ctx.beginPath();
    ctx.moveTo(pBL.x, pBL.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pFR.x, pFR.y);
    ctx.lineTo(pFL.x, pFL.y);
    ctx.closePath();
    ctx.fillStyle = floorSheen;
    ctx.fill();
  }

  // 6. Architectural Perimeter Border Inlay (1 tile inset)
  if (width >= 6 && depth >= 6) {
    drawIsoDiamond(
      ctx,
      0.85,
      0.85,
      width - 1.7,
      depth - 1.7,
      0.004,
      originX,
      originY,
      zoom,
      'rgba(0,0,0,0)',
      rgba(pal.trim, 0.24),
      Math.max(0.85, 1.15 * zoom)
    );
  }

  // Gold / cyan outer perimeter floor trim
  const edge0 = worldToScreen(0, depth, 0, originX, originY, zoom);
  const edge1 = worldToScreen(width, depth, 0, originX, originY, zoom);
  const edge2 = worldToScreen(width, 0, 0, originX, originY, zoom);
  ctx.beginPath();
  ctx.moveTo(edge0.x, edge0.y);
  ctx.lineTo(edge1.x, edge1.y);
  ctx.lineTo(edge2.x, edge2.y);
  ctx.strokeStyle = rgba(pal.trim, 0.68);
  ctx.lineWidth = Math.max(1.3, 2 * zoom);
  ctx.stroke();

  // Architectural top wall parapet cap shadow + baseboard skirting molding
  const topLeftCap = worldToScreen(0, depth, wallHeight + 0.06, originX, originY, zoom);
  const topCornerCap = worldToScreen(0, 0, wallHeight + 0.06, originX, originY, zoom);
  const topRightCap = worldToScreen(width, 0, wallHeight + 0.06, originX, originY, zoom);
  ctx.beginPath();
  ctx.moveTo(topLeftCap.x, topLeftCap.y);
  ctx.lineTo(topCornerCap.x, topCornerCap.y);
  ctx.lineTo(topRightCap.x, topRightCap.y);
  ctx.strokeStyle = rgba('#ffffff', 0.16);
  ctx.lineWidth = Math.max(1.2, 2.0 * zoom);
  ctx.stroke();

  // Baseboard wall-floor contact shadow line + subtle skirting band
  const wb0 = worldToScreen(0, depth, 0, originX, originY, zoom);
  const wc0 = worldToScreen(0, 0, 0, originX, originY, zoom);
  const wa0 = worldToScreen(width, 0, 0, originX, originY, zoom);
  const sb0 = worldToScreen(0, depth, 0.09, originX, originY, zoom);
  const sc0 = worldToScreen(0, 0, 0.09, originX, originY, zoom);
  const sa0 = worldToScreen(width, 0, 0.09, originX, originY, zoom);
  ctx.beginPath();
  ctx.moveTo(sb0.x, sb0.y);
  ctx.lineTo(sc0.x, sc0.y);
  ctx.lineTo(sa0.x, sa0.y);
  ctx.strokeStyle = rgba(pal.wainscot, 0.92);
  ctx.lineWidth = Math.max(2.6, 4.2 * zoom);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(wb0.x, wb0.y);
  ctx.lineTo(wc0.x, wc0.y);
  ctx.lineTo(wa0.x, wa0.y);
  ctx.strokeStyle = isDay ? 'rgba(15, 23, 42, 0.16)' : 'rgba(0, 0, 0, 0.56)';
  ctx.lineWidth = Math.max(1.8, 2.8 * zoom);
  ctx.stroke();

  const cTop = worldToScreen(0, 0, wallHeight, originX, originY, zoom);
  ctx.beginPath();
  ctx.moveTo(wc0.x, wc0.y);
  ctx.lineTo(cTop.x, cTop.y);
  ctx.strokeStyle = isDay ? 'rgba(15, 23, 42, 0.12)' : 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = Math.max(1.1, 1.8 * zoom);
  ctx.stroke();

  if (theme === 'garden' || theme === 'terrace' || theme === 'pool' || theme === 'cafe') {
    drawWallClimbingVines(
      ctx,
      width,
      depth,
      wallHeight,
      originX,
      originY,
      zoom,
      timeSec,
      theme === 'garden'
    );
  }
}
