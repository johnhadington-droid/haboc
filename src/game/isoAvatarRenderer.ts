import type { AvatarConfig, EmoteType, StudioAnimationId } from '../types/game';
import { mixColor, rgba, shadeColor } from './isoMath';

export interface DrawAvatarOptions {
  ctx: CanvasRenderingContext2D;
  avatar: AvatarConfig;
  cx: number;
  footY: number;
  scale?: number;
  rotDeg?: number;
  animation?: StudioAnimationId;
  emote?: EmoteType | null;
  isMoving?: boolean;
  isRunning?: boolean;
  isSitting?: boolean;
  timeSec?: number;
  faceOnly?: boolean;
  highlightRim?: boolean;
}

/**
 * Draws an anatomically tapered, volumetrically lit two-segment limb with
 * soft joint blending, subsurface shadow gradient, and directional key-light rim.
 */
function drawTaperedLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  jx: number,
  jy: number,
  x2: number,
  y2: number,
  rStart: number,
  rMid: number,
  rEnd: number,
  fill: string,
  outline: string,
  highlightHex?: string,
  isSkin = false
) {
  const seg = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    ra: number,
    rb: number,
    isProximal: boolean
  ) => {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    // Anatomical muscular curve bulge: fuller outer contour on upper arm/quad, sculpted taper at wrist/ankle
    const midX = (ax + bx) * 0.5;
    const midY = (ay + by) * 0.5;
    const outerBulge = isProximal ? (ra + rb) * 0.62 : (ra + rb) * 0.57;
    const innerBulge = isProximal ? (ra + rb) * 0.5 : (ra + rb) * 0.48;

    ctx.beginPath();
    ctx.moveTo(ax + nx * ra, ay + ny * ra);
    ctx.quadraticCurveTo(midX + nx * outerBulge, midY + ny * outerBulge, bx + nx * rb, by + ny * rb);
    ctx.arc(bx, by, rb, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true);
    ctx.quadraticCurveTo(midX - nx * innerBulge, midY - ny * innerBulge, ax - nx * ra, ay - ny * ra);
    ctx.arc(ax, ay, ra, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true);
    ctx.closePath();

    const grad = ctx.createLinearGradient(ax + nx * ra, ay - 2, ax - nx * ra, by + 2);
    if (isSkin) {
      grad.addColorStop(0, shadeColor(fill, 22));
      grad.addColorStop(0.28, shadeColor(fill, 9));
      grad.addColorStop(0.66, fill);
      grad.addColorStop(1, mixColor(shadeColor(fill, -28), '#6b2d26', 0.18));
    } else {
      grad.addColorStop(0, shadeColor(fill, 20));
      grad.addColorStop(0.42, fill);
      grad.addColorStop(0.82, shadeColor(fill, -12));
      grad.addColorStop(1, shadeColor(fill, -28));
    }
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.92;
    ctx.stroke();

    // Specular skin / fabric edge sheen on key-lit side + subtle shadow occlusion on opposite side
    if (highlightHex) {
      ctx.beginPath();
      ctx.moveTo(ax + nx * ra * 0.45, ay + ny * ra * 0.45);
      ctx.quadraticCurveTo(
        midX + nx * outerBulge * 0.46,
        midY + ny * outerBulge * 0.46,
        bx + nx * rb * 0.45,
        by + ny * rb * 0.45
      );
      ctx.strokeStyle = rgba(highlightHex, isSkin ? 0.42 : 0.28);
      ctx.lineWidth = Math.max(0.8, rb * 0.46);
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ax - nx * ra * 0.62, ay - ny * ra * 0.62);
      ctx.quadraticCurveTo(
        midX - nx * innerBulge * 0.62,
        midY - ny * innerBulge * 0.62,
        bx - nx * rb * 0.62,
        by - ny * rb * 0.62
      );
      ctx.strokeStyle = rgba(shadeColor(fill, -44), isSkin ? 0.24 : 0.28);
      ctx.lineWidth = Math.max(0.65, rb * 0.34);
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  };

  ctx.save();
  seg(x1, y1, jx, jy, rStart, rMid, true);
  seg(jx, jy, x2, y2, rMid * 0.95, rEnd, false);

  // Subtle joint definition (knee / elbow contour + crease)
  if (isSkin) {
    ctx.fillStyle = rgba(shadeColor(fill, 24), 0.34);
    ctx.beginPath();
    ctx.ellipse(jx, jy, rMid * 0.52, rMid * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(jx - rMid * 0.55, jy + 0.4);
    ctx.quadraticCurveTo(jx, jy + 1.4, jx + rMid * 0.55, jy + 0.4);
    ctx.strokeStyle = rgba(shadeColor(fill, -36), 0.28);
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSculptedHand(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  side: -1 | 1,
  isFemale: boolean,
  skin: string,
  skinShadow: string,
  skinHighlight: string,
  outline: string,
  raised: number
) {
  ctx.save();
  ctx.translate(hx, hy + 1.0);
  ctx.rotate(side * (0.12 - raised * 0.2));
  const rx = isFemale ? 1.85 : 2.3;
  const ry = isFemale ? 2.65 : 2.95;

  // Tapered palm transitioning into grouped fingers
  ctx.beginPath();
  ctx.moveTo(-rx * 0.68, -ry * 0.72);
  ctx.quadraticCurveTo(0, -ry * 0.96, rx * 0.68, -ry * 0.72);
  ctx.bezierCurveTo(rx * 1.05, -ry * 0.1, rx * 0.92, ry * 0.68, rx * 0.3, ry * 0.98);
  ctx.quadraticCurveTo(0, ry * 1.12, -rx * 0.35, ry * 0.96);
  ctx.bezierCurveTo(-rx * 0.95, ry * 0.62, -rx * 1.02, -ry * 0.1, -rx * 0.68, -ry * 0.72);
  ctx.closePath();

  const hGrad = ctx.createRadialGradient(-rx * 0.25, -ry * 0.3, 0.25, 0, 0.25, ry * 1.18);
  hGrad.addColorStop(0, skinHighlight);
  hGrad.addColorStop(0.58, skin);
  hGrad.addColorStop(1, skinShadow);
  ctx.fillStyle = hGrad;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 0.78;
  ctx.stroke();

  // Articulated thumb
  ctx.beginPath();
  ctx.ellipse(-side * rx * 0.78, -0.15, rx * 0.38, ry * 0.44, -side * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 0.65;
  ctx.stroke();

  // Subtle finger separations
  ctx.strokeStyle = rgba(skinShadow, 0.5);
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(-rx * 0.22, ry * 0.3);
  ctx.lineTo(-rx * 0.24, ry * 0.88);
  ctx.moveTo(rx * 0.2, ry * 0.26);
  ctx.lineTo(rx * 0.2, ry * 0.9);
  ctx.stroke();
  ctx.restore();
}

export function drawIsometricAvatar({
  ctx,
  avatar,
  cx,
  footY,
  scale = 1,
  rotDeg = 22,
  animation = 'idle',
  emote = null,
  isMoving = false,
  isRunning = false,
  isSitting = false,
  timeSec = 0,
  faceOnly = false,
  highlightRim = false,
}: DrawAvatarOptions): void {
  const normDeg = ((rotDeg % 360) + 360) % 360;
  const rad = (normDeg * Math.PI) / 180;
  const facingSin = Math.sin(rad);
  const facingCos = Math.cos(rad);
  const isBack = facingCos < -0.15;

  const activeAnim: StudioAnimationId =
    emote || (isSitting ? 'sit' : isRunning ? 'run' : isMoving ? 'walk' : animation);

  const isFemale = avatar.gender === 'female';
  const buildScale =
    avatar.bodyBuild === 'athletic' ? 1.09 : avatar.bodyBuild === 'slender' ? 0.92 : 1.0;

  let bobY = Math.sin(timeSec * 2.0) * 0.9;
  let jumpOffset = 0;
  let walkCycle = 0;
  let strideAmp = 0;
  let armWave = 0;
  let leanAngle = Math.sin(timeSec * 1.15) * 0.012;
  let hipSwayX = Math.sin(timeSec * 1.15) * 0.45;
  let breathScale = 1 + Math.sin(timeSec * 2.0) * 0.012;

  if (activeAnim === 'walk') {
    walkCycle = timeSec * 8.4;
    strideAmp = 1.14;
    bobY = -Math.abs(Math.sin(walkCycle)) * 2.55;
    leanAngle = 0.042 * (facingSin >= 0 ? 1 : -1) + Math.sin(walkCycle) * 0.018;
    hipSwayX = Math.sin(walkCycle) * 1.15;
  } else if (activeAnim === 'run') {
    walkCycle = timeSec * 13.8;
    strideAmp = 1.56;
    bobY = -Math.abs(Math.sin(walkCycle)) * 4.35;
    leanAngle = 0.115 * (facingSin >= 0 ? 1 : -1) + Math.sin(walkCycle) * 0.026;
    hipSwayX = Math.sin(walkCycle) * 1.45;
  } else if (activeAnim === 'jump') {
    const jPhase = Math.abs(Math.sin(timeSec * 4.5));
    jumpOffset = -jPhase * 17;
    bobY = 0;
    armWave = jPhase * 0.95;
  } else if (activeAnim === 'dance') {
    bobY = Math.abs(Math.sin(timeSec * 8)) * -3.6;
    walkCycle = timeSec * 4.2;
    strideAmp = 0.55;
    armWave = 0.55 + Math.sin(timeSec * 8) * 0.65;
    leanAngle = Math.sin(timeSec * 4.2) * 0.095;
    hipSwayX = Math.sin(timeSec * 4.2) * 2.2;
  } else if (activeAnim === 'wave') {
    armWave = 1.46 + Math.sin(timeSec * 10) * 0.45;
    leanAngle = -0.025 * (facingSin >= 0 ? 1 : -1);
  } else if (activeAnim === 'clap') {
    armWave = 0.88 + Math.abs(Math.sin(timeSec * 12)) * 0.36;
  } else if (activeAnim === 'laugh') {
    bobY = Math.sin(timeSec * 13) * 2.4;
    leanAngle = -0.06;
  } else if (activeAnim === 'love') {
    bobY = Math.sin(timeSec * 3.4) * 1.9;
    armWave = 0.52;
    leanAngle = Math.sin(timeSec * 2.4) * 0.035;
  } else if (activeAnim === 'blow_kiss') {
    bobY = Math.sin(timeSec * 3.8) * 1.4;
    armWave = 1.18 + Math.sin(timeSec * 6) * 0.18;
    leanAngle = 0.045 * (facingSin >= 0 ? 1 : -1);
  } else if (activeAnim === 'pose_glam') {
    bobY = Math.sin(timeSec * 2.4) * 1.1;
    armWave = 0.72 + Math.sin(timeSec * 2.5) * 0.1;
    leanAngle = -0.085 * (facingSin >= 0 ? 1 : -1);
    hipSwayX = -1.3 * (facingSin >= 0 ? 1 : -1);
  } else if (activeAnim === 'toast') {
    bobY = Math.sin(timeSec * 2.8) * 1.1;
    armWave = 1.12 + Math.sin(timeSec * 3.4) * 0.12;
    leanAngle = -0.03 * (facingSin >= 0 ? 1 : -1);
  } else if (activeAnim === 'lie') {
    bobY = Math.sin(timeSec * 1.6) * 0.45;
    armWave = 0.14;
    leanAngle = 0;
    hipSwayX = 0;
  } else if (activeAnim === 'sit') {
    bobY = Math.sin(timeSec * 1.8) * 0.55;
    leanAngle = 0;
    hipSwayX = 0;
  } else if (activeAnim === 'cool') {
    leanAngle = -0.055;
    armWave = 0.32;
    hipSwayX = -1.1 * (facingSin >= 0 ? 1 : -1);
  }

  const isLying = !faceOnly && activeAnim === 'lie';

  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(scale, scale);

  // Grounded multi-pass contact shadow + directional cast shadow (key light top-left)
  if (!faceOnly && activeAnim !== 'sit') {
    if (isLying) {
      const shGrad = ctx.createRadialGradient(2, -9.5, 4, 2, -9.5, 40);
      shGrad.addColorStop(0, 'rgba(3, 7, 18, 0.58)');
      shGrad.addColorStop(0.62, 'rgba(3, 7, 18, 0.22)');
      shGrad.addColorStop(1, 'rgba(3, 7, 18, 0)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.ellipse(2, -9.5, 37, 9.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const shScale = Math.max(0.66, 1 - Math.abs(jumpOffset) / 42);
      // Directional ambient cast shadow angled right-back
      const castGrad = ctx.createRadialGradient(4.5, 2.2, 2, 5.5, 2.5, 22 * shScale);
      castGrad.addColorStop(0, 'rgba(2, 6, 16, 0.42)');
      castGrad.addColorStop(0.6, 'rgba(2, 6, 16, 0.16)');
      castGrad.addColorStop(1, 'rgba(2, 6, 16, 0)');
      ctx.fillStyle = castGrad;
      ctx.beginPath();
      ctx.ellipse(5.5, 2.2, 20.5 * shScale, 7.6 * shScale, 0.12, 0, Math.PI * 2);
      ctx.fill();

      // Tight dark foot contact occlusion
      const shGrad = ctx.createRadialGradient(0, 1, 1.5, 0, 1, 14.5 * shScale);
      shGrad.addColorStop(0, 'rgba(2, 5, 14, 0.66)');
      shGrad.addColorStop(0.55, 'rgba(2, 5, 14, 0.26)');
      shGrad.addColorStop(1, 'rgba(2, 5, 14, 0)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.ellipse(0, 1.4, 14.5 * shScale, 5.8 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (isLying) {
    ctx.translate(0, -14 + bobY);
    ctx.rotate(facingSin >= 0 ? -Math.PI / 2 : Math.PI / 2);
    ctx.translate(0, 44);
  } else {
    ctx.translate(0, jumpOffset + bobY);
    ctx.rotate(leanAngle);
  }

  // Natural stylized-realist human proportions (sleeker cranium vs taller torso & legs)
  const hipY = activeAnim === 'sit' ? -20 : -34.2;
  const shoulderY = activeAnim === 'sit' ? -46.2 : -61.2;
  const neckY = shoulderY - 3.6;
  const headCenterY = shoulderY - 17.6;
  const headRx = isFemale ? 12.1 : 12.8;
  const headRy = 13.8;
  const lookShiftX = facingSin * 4.5;

  const skin = avatar.skinColor || '#efb792';
  const skinShadow = mixColor(shadeColor(skin, -22), '#7c2d12', 0.14);
  const skinDeepShadow = mixColor(shadeColor(skin, -36), '#5c1d16', 0.18);
  const skinHighlight = shadeColor(skin, 18);
  const skinSubsurface = mixColor(skin, '#fb7185', 0.22);
  const outlineDark = 'rgba(8, 12, 24, 0.68)';

  const hasOutfit = avatar.outfitStyle && avatar.outfitStyle !== 'none';
  const isResortOutfit = avatar.outfitStyle === 'resort_swim';

  const isBikiniTop = avatar.topStyle === 'bikini_top' || (isFemale && isResortOutfit);
  const isResortBare = avatar.topStyle === 'resort_bare' || (!isFemale && isResortOutfit);
  const isBareSkinTorso = isBikiniTop || isResortBare;

  const topCol =
    avatar.outfitStyle === 'tuxedo'
      ? '#111827'
      : avatar.outfitStyle === 'gala_dress'
      ? '#881337'
      : avatar.outfitStyle === 'cocktail'
      ? '#1d4ed8'
      : avatar.outfitStyle === 'pilot'
      ? '#f8fafc'
      : avatar.outfitStyle === 'sunset_lounge'
      ? '#0f766e'
      : avatar.outfitStyle === 'velvet_evening'
      ? '#4c1d95'
      : isResortOutfit
      ? isFemale
        ? '#be123c'
        : '#0f766e'
      : avatar.topColor;
  const bottomCol = isResortOutfit
    ? isFemale
      ? '#9f1239'
      : '#0f766e'
    : avatar.outfitStyle === 'sunset_lounge'
    ? '#0d5f59'
    : hasOutfit
    ? topCol
    : avatar.bottomColor;

  if (!faceOnly) {
    // Layered Feathered Wings Behind Torso
    if (avatar.accessoryStyle === 'wings_angel' || avatar.accessoryStyle === 'wings_dark') {
      const wingFill = avatar.accessoryStyle === 'wings_angel' ? '#f8fafc' : '#1e1b4b';
      const wingEdge = avatar.accessoryStyle === 'wings_angel' ? '#38bdf8' : '#a855f7';
      const flap = Math.sin(timeSec * 3.5) * 3;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(side * 5, shoulderY + 4);
        ctx.bezierCurveTo(
          side * 30,
          shoulderY - 21 + flap,
          side * 37,
          shoulderY + 9,
          side * 11,
          shoulderY + 22
        );
        ctx.closePath();
        const wGrad = ctx.createLinearGradient(side * 5, shoulderY, side * 35, shoulderY + 14);
        wGrad.addColorStop(0, rgba(wingFill, 0.96));
        wGrad.addColorStop(1, rgba(wingEdge, 0.42));
        ctx.fillStyle = wGrad;
        ctx.fill();
        ctx.strokeStyle = wingEdge;
        ctx.lineWidth = 1.15;
        ctx.stroke();

        // Feather barbs
        ctx.strokeStyle = rgba(wingEdge, 0.45);
        ctx.lineWidth = 0.8;
        for (const f of [0.35, 0.6, 0.82]) {
          ctx.beginPath();
          ctx.moveTo(side * (9 + f * 6), shoulderY + 6 + f * 5);
          ctx.lineTo(side * (26 + f * 6), shoulderY - 4 + f * 14 + flap * 0.4);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Multi-layered Back Hair Under-Drape (visible behind shoulders/neck in front & 3/4 views)
    if (
      avatar.hairStyle === 'long_waves' ||
      avatar.hairStyle === 'braid_crown' ||
      avatar.hairStyle === 'wolf_cut' ||
      avatar.hairStyle === 'sleek_bob' ||
      avatar.hairStyle === 'high_ponytail'
    ) {
      const hBase = avatar.hairColor || '#191c24';
      const backHairLen =
        avatar.hairStyle === 'sleek_bob'
          ? 15
          : avatar.hairStyle === 'wolf_cut'
          ? 24
          : 31;
      const hx = -lookShiftX * 0.28;
      const sway = isMoving ? Math.sin(walkCycle) * 1.4 : Math.sin(timeSec * 1.6) * 0.4;
      const bGrad = ctx.createLinearGradient(hx, headCenterY - 6, hx, headCenterY + backHairLen);
      bGrad.addColorStop(0, shadeColor(hBase, -12));
      bGrad.addColorStop(0.5, shadeColor(hBase, -26));
      bGrad.addColorStop(1, shadeColor(hBase, -38));
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(hx - headRx - 2.2, headCenterY - 4);
      ctx.bezierCurveTo(
        hx - headRx - 5.4,
        headCenterY + backHairLen * 0.38,
        hx - headRx - 3.0 + sway * 0.6,
        headCenterY + backHairLen * 0.85,
        hx - 4 + sway,
        headCenterY + backHairLen * 0.98
      );
      ctx.quadraticCurveTo(
        hx + sway,
        headCenterY + backHairLen + 2.5,
        hx + 4 + sway,
        headCenterY + backHairLen * 0.98
      );
      ctx.bezierCurveTo(
        hx + headRx + 3.0 + sway * 0.6,
        headCenterY + backHairLen * 0.85,
        hx + headRx + 5.4,
        headCenterY + backHairLen * 0.38,
        hx + headRx + 2.2,
        headCenterY - 4
      );
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Layered strand depth highlights behind shoulders
      ctx.strokeStyle = rgba(shadeColor(hBase, 24), 0.22);
      ctx.lineWidth = 0.85;
      for (const sx of [-0.65, -0.25, 0.25, 0.65]) {
        ctx.beginPath();
        ctx.moveTo(hx + headRx * sx, headCenterY + 3);
        ctx.quadraticCurveTo(
          hx + headRx * sx * 1.18 + sway * 0.4,
          headCenterY + backHairLen * 0.5,
          hx + headRx * sx * 0.88 + sway,
          headCenterY + backHairLen * 0.9
        );
        ctx.stroke();
      }
    }

    // Articulated Tapered Legs + Sculpted Footwear / Barefoot
    const legSwingL = Math.sin(walkCycle) * strideAmp;
    const legSwingR = Math.sin(walkCycle + Math.PI) * strideAmp;
    const drawLeg = (hipX: number, phase: number, shadeDelta: number) => {
      const bareLegs =
        avatar.bottomStyle === 'skirt' ||
        avatar.bottomStyle === 'mini' ||
        avatar.bottomStyle === 'sarong' ||
        avatar.bottomStyle === 'shorts' ||
        avatar.bottomStyle === 'swim_brief' ||
        avatar.outfitStyle === 'gala_dress' ||
        avatar.outfitStyle === 'cocktail' ||
        avatar.outfitStyle === 'sunset_lounge' ||
        isResortOutfit;
      const legCol = bareLegs
        ? shadeColor(skin, shadeDelta)
        : shadeColor(bottomCol, shadeDelta);

      const isSit = activeAnim === 'sit';
      const strideDir = facingSin >= 0 ? 1 : -1;
      // Asymmetric swing knee flexion vs trailing push-off heel lift
      const swingLift = phase > 0 ? phase * -5.8 : Math.max(0, -phase - 0.35) * -2.2;
      const footLift = isSit ? 0 : swingLift;
      const sitForwardX = facingSin * 10.5;
      const sitKneeDrop = facingCos >= 0 ? 5.2 : 1.8;
      const fx = isSit
        ? hipX + sitForwardX * 1.15
        : hipX + phase * 8.1 * strideDir;
      const fy = isSit ? hipY + 19.2 : footLift;
      const kneeDrive = phase > 0 ? phase * 4.1 * strideDir : phase * 1.4 * strideDir;
      const kneeX = isSit
        ? hipX + sitForwardX * 0.92
        : (hipX + fx) * 0.5 + kneeDrive;
      const kneeY = isSit
        ? hipY + sitKneeDrop
        : (hipY + fy) * 0.5 - Math.max(0, phase) * 2.2 + Math.max(0, -phase) * 0.8;
      const footTilt = isSit ? 0 : -phase * 0.22 * strideDir;

      const rThigh = (isFemale ? 3.7 : 4.25) * buildScale;
      const rKnee = (isFemale ? 2.7 : 3.25) * buildScale;
      const rAnkle = (isFemale ? 2.1 : 2.6) * buildScale;

      drawTaperedLimb(
        ctx,
        hipX + hipSwayX * 0.55,
        hipY,
        kneeX,
        kneeY,
        fx,
        fy - 4,
        rThigh,
        rKnee,
        rAnkle,
        legCol,
        outlineDark,
        bareLegs ? skinHighlight : '#ffffff',
        bareLegs
      );

      // Tailored trouser outseam, front crease, slant pocket welt, knee fold & cuffed hem
      if (!bareLegs) {
        const sgn = hipX >= 0 ? 1 : -1;
        const outerX = hipX + hipSwayX * 0.55 + sgn * rThigh * 0.5;
        ctx.beginPath();
        ctx.moveTo(outerX, hipY + 3);
        ctx.lineTo(kneeX + sgn * rKnee * 0.36, kneeY);
        ctx.lineTo(fx + sgn * rAnkle * 0.32, fy - 5);
        ctx.strokeStyle = rgba(shadeColor(bottomCol, shadeDelta - 34), 0.42);
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // Crisp pressed trouser front crease
        ctx.beginPath();
        ctx.moveTo(hipX + hipSwayX * 0.45, hipY + 4.5);
        ctx.lineTo(kneeX, kneeY - 0.5);
        ctx.lineTo(fx, fy - 5.2);
        ctx.strokeStyle = rgba(shadeColor(bottomCol, shadeDelta + 26), 0.25);
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // Slant pocket welt stitch near hip
        ctx.beginPath();
        ctx.moveTo(hipX + sgn * rThigh * 0.72, hipY + 2.2);
        ctx.lineTo(hipX + sgn * rThigh * 0.18, hipY + 6.4);
        ctx.strokeStyle = rgba(shadeColor(bottomCol, shadeDelta - 40), 0.55);
        ctx.lineWidth = 0.85;
        ctx.stroke();

        // Knee fabric tension fold
        ctx.beginPath();
        ctx.moveTo(kneeX - rKnee * 0.58, kneeY + 0.6);
        ctx.quadraticCurveTo(kneeX, kneeY + 1.8, kneeX + rKnee * 0.58, kneeY + 0.6);
        ctx.strokeStyle = rgba(shadeColor(bottomCol, shadeDelta - 38), 0.36);
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Cuffed trouser hem
        ctx.beginPath();
        ctx.ellipse(fx, fy - 4.2, rAnkle + 0.7, 1.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = shadeColor(bottomCol, shadeDelta - 18);
        ctx.fill();
        ctx.strokeStyle = rgba(outlineDark, 0.48);
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }

      const shoeCol = shadeColor(avatar.shoeColor, shadeDelta);
      const isBarefoot = avatar.shoeStyle === 'barefoot' || isResortOutfit;
      const isHeels =
        !isBarefoot &&
        (avatar.shoeStyle === 'heels' ||
          (isFemale && (avatar.outfitStyle === 'gala_dress' || avatar.outfitStyle === 'cocktail')));

      if (isBarefoot) {
        const toeDir = facingSin >= 0 ? 1 : -1;
        ctx.save();
        ctx.translate(fx + toeDir * 1.8, fy - 1.8);
        ctx.rotate(footTilt);
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.0, 2.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = shadeColor(skin, shadeDelta + 4);
        ctx.fill();
        ctx.strokeStyle = outlineDark;
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.restore();
        if (isFemale) {
          ctx.beginPath();
          ctx.arc(fx, fy - 4.4, 2.8, 0.2, Math.PI - 0.2);
          ctx.strokeStyle = '#f5c451';
          ctx.lineWidth = 1.05;
          ctx.stroke();
        }
      } else if (isHeels) {
        const toeDir = facingSin >= 0 ? 1 : -1;
        ctx.save();
        ctx.translate(fx, fy - 2.0);
        ctx.rotate(footTilt * 0.85);
        ctx.beginPath();
        ctx.moveTo(-toeDir * 2.4, -1.0);
        ctx.lineTo(-toeDir * 3.1, 2.6);
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 1.45;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-toeDir * 3.4, -1.6);
        ctx.quadraticCurveTo(toeDir * 2.5, -2.4, toeDir * 6.8, 0.8);
        ctx.quadraticCurveTo(toeDir * 1.5, 2.6, -toeDir * 3.4, 0.4);
        ctx.closePath();
        const pumpGrad = ctx.createLinearGradient(-3, -2, 6, 2);
        pumpGrad.addColorStop(0, shadeColor(shoeCol, 24));
        pumpGrad.addColorStop(0.55, shoeCol);
        pumpGrad.addColorStop(1, shadeColor(shoeCol, -24));
        ctx.fillStyle = pumpGrad;
        ctx.fill();
        ctx.strokeStyle = outlineDark;
        ctx.lineWidth = 0.9;
        ctx.stroke();
        // Ankle strap & glossy vamp highlight
        ctx.beginPath();
        ctx.arc(0, -2.4, 2.3, 0.15, Math.PI - 0.15);
        ctx.strokeStyle = shadeColor(shoeCol, 14);
        ctx.lineWidth = 0.95;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(toeDir * 0.5, -1.3);
        ctx.lineTo(toeDir * 4.2, -0.1);
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.restore();
      } else {
        // Sculpted sneaker / dress shoe with heel counter + sole welt + laces + heel-toe tilt
        const sx = fx + facingSin * 2.3;
        const sy = fy - 2.1;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(footTilt);
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.4, 3.35, 0, 0, Math.PI * 2);
        const sGrad = ctx.createLinearGradient(-6, -3, 6, 3);
        sGrad.addColorStop(0, shadeColor(shoeCol, 26));
        sGrad.addColorStop(0.5, shoeCol);
        sGrad.addColorStop(1, shadeColor(shoeCol, -28));
        ctx.fillStyle = sGrad;
        ctx.fill();
        ctx.strokeStyle = outlineDark;
        ctx.lineWidth = 0.95;
        ctx.stroke();

        // Crisp stitched welt & lace eyelets
        ctx.beginPath();
        ctx.moveTo(-facingSin * 0.6 - 1.2, -1.5);
        ctx.lineTo(facingSin * 0.8 + 0.8, -1.2);
        ctx.moveTo(-facingSin * 0.4 - 0.5, -0.8);
        ctx.lineTo(facingSin * 1.1 + 1.2, -0.5);
        ctx.strokeStyle =
          avatar.shoeStyle === 'sneakers' || avatar.shoeStyle === 'cyber'
            ? 'rgba(248, 250, 252, 0.85)'
            : 'rgba(255, 255, 255, 0.32)';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // Glossy toe cap highlight
        ctx.beginPath();
        ctx.ellipse(facingSin * 1.4 - 0.6, -0.95, 2.5, 0.95, -0.18, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.fill();

        if (avatar.shoeStyle === 'sneakers' || avatar.shoeStyle === 'cyber') {
          ctx.beginPath();
          ctx.ellipse(0, 1.55, 6.3, 1.55, 0, 0, Math.PI);
          ctx.fillStyle = avatar.shoeStyle === 'cyber' ? '#38bdf8' : '#f8fafc';
          ctx.fill();
          ctx.strokeStyle = rgba(outlineDark, 0.45);
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    const leftLegX = -4.8 + facingSin * 1.25;
    const rightLegX = 4.8 + facingSin * 1.25;
    if (facingSin >= 0) {
      drawLeg(leftLegX, legSwingL, -10);
      drawLeg(rightLegX, legSwingR, 4);
    } else {
      drawLeg(rightLegX, legSwingR, -10);
      drawLeg(leftLegX, legSwingL, 4);
    }

    // Tailored Skirts / Dresses / Sarong Wraps
    if (
      avatar.bottomStyle === 'skirt' ||
      avatar.bottomStyle === 'mini' ||
      avatar.bottomStyle === 'sarong' ||
      avatar.outfitStyle === 'gala_dress' ||
      avatar.outfitStyle === 'cocktail' ||
      avatar.outfitStyle === 'sunset_lounge'
    ) {
      const isGala = avatar.outfitStyle === 'gala_dress';
      const isCocktail = avatar.outfitStyle === 'cocktail';
      const isSarong = avatar.bottomStyle === 'sarong' || avatar.outfitStyle === 'sunset_lounge';
      const skirtLen =
        activeAnim === 'sit'
          ? 10.5
          : isGala
          ? 24.5
          : isSarong
          ? 16.5
          : avatar.bottomStyle === 'mini' || isCocktail
          ? 10.5
          : 14.5;
      const topSkirtW = (isFemale ? 8.6 : 8.4) * buildScale;
      const botSkirtW = (isGala ? 13.8 : isFemale ? 11.4 : 13.8) * buildScale;
      ctx.beginPath();
      ctx.moveTo(-topSkirtW, hipY - 3);
      ctx.lineTo(topSkirtW, hipY - 3);
      ctx.quadraticCurveTo(botSkirtW * 1.04, hipY + skirtLen * 0.45, botSkirtW, hipY + skirtLen);
      if (isFemale && (isGala || isCocktail || isSarong || avatar.bottomStyle === 'mini')) {
        const slitX = (facingSin >= 0 ? 1 : -1) * botSkirtW * 0.42;
        ctx.lineTo(slitX + 2.1, hipY + skirtLen);
        ctx.lineTo(slitX, hipY + skirtLen * 0.36);
        ctx.lineTo(slitX - 1.5, hipY + skirtLen + 1.5);
      }
      ctx.quadraticCurveTo(0, hipY + skirtLen + 3.5, -botSkirtW, hipY + skirtLen);
      ctx.quadraticCurveTo(-botSkirtW * 1.04, hipY + skirtLen * 0.45, -topSkirtW, hipY - 3);
      ctx.closePath();
      const skGrad = ctx.createLinearGradient(-botSkirtW, hipY - 3, botSkirtW, hipY + skirtLen);
      skGrad.addColorStop(0, shadeColor(bottomCol, 24));
      skGrad.addColorStop(0.42, bottomCol);
      skGrad.addColorStop(0.75, shadeColor(bottomCol, 10));
      skGrad.addColorStop(1, shadeColor(bottomCol, -28));
      ctx.fillStyle = skGrad;
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.95;
      ctx.stroke();

      // Draped silk fabric pleats
      ctx.strokeStyle = rgba(shadeColor(bottomCol, -40), 0.38);
      ctx.lineWidth = 0.85;
      for (const pf of [-0.45, -0.05, 0.36]) {
        ctx.beginPath();
        ctx.moveTo(topSkirtW * pf, hipY);
        ctx.quadraticCurveTo(
          botSkirtW * pf * 1.08,
          hipY + skirtLen * 0.55,
          botSkirtW * pf,
          hipY + skirtLen - 1.5
        );
        ctx.stroke();
      }
      if (isSarong) {
        ctx.beginPath();
        ctx.moveTo(-topSkirtW + 0.5, hipY - 2);
        ctx.quadraticCurveTo(0, hipY + 1.2, topSkirtW - 0.5, hipY - 2);
        ctx.strokeStyle = '#f5c451';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    }

    const torsoW = (isFemale ? 9.6 : 11.9) * buildScale * breathScale;
    const isBareShoulderTop =
      isBareSkinTorso ||
      avatar.topStyle === 'satin_halter' ||
      avatar.outfitStyle === 'sunset_lounge' ||
      (isFemale &&
        (!avatar.jacketStyle || avatar.jacketStyle === 'none') &&
        (avatar.topStyle === 'corset' ||
          avatar.topStyle === 'crop' ||
          avatar.topStyle === 'tee' ||
          avatar.outfitStyle === 'gala_dress' ||
          avatar.outfitStyle === 'cocktail'));
    const armCol =
      avatar.jacketStyle && avatar.jacketStyle !== 'none'
        ? shadeColor(avatar.jacketColor, -8)
        : isBareShoulderTop || avatar.topStyle === 'tee' || avatar.topStyle === 'crop'
        ? skin
        : shadeColor(topCol, -8);

    const drawArm = (side: -1 | 1, swingPhase: number, raised: number, holdToast = false) => {
      const sx = side * (torsoW + (isFemale ? 0.25 : 0.85));
      const sy = shoulderY + 3.6;
      const swingX = swingPhase * 5.8;
      const isSitRest = activeAnim === 'sit' && raised === 0;
      const hx = holdToast
        ? sx + side * 6.2 + facingSin * 2.5
        : isSitRest
        ? sx + side * 0.9 + facingSin * 4.4
        : sx + side * (2.6 + raised * 5.2) + swingX;
      const hy = holdToast
        ? sy - 6.8 + Math.sin(timeSec * 3.4) * 1.1
        : isSitRest
        ? sy + 16.5
        : sy + 18.8 - raised * 24 - Math.max(0, swingPhase) * 3.1 - Math.abs(swingPhase) * 1.4;
      const elbowLag = swingPhase > 0 ? -swingPhase * 1.8 : -swingPhase * 2.1;
      const ex = holdToast
        ? sx + side * 4.5
        : isSitRest
        ? sx + side * 2.9
        : (sx + hx) * 0.5 + side * 1.8 + elbowLag * side;
      const ey = holdToast
        ? sy + 4.8
        : isSitRest
        ? sy + 9.2
        : (sy + hy) * 0.5 + 1.4;

      const rUpper = (isFemale ? 2.45 : 3.08) * buildScale;
      const rElbow = (isFemale ? 1.95 : 2.52) * buildScale;
      const rWrist = (isFemale ? 1.6 : 2.02) * buildScale;
      const armIsSkin = armCol === skin;

      // Sculpted rounded deltoid shoulder cap
      ctx.beginPath();
      ctx.arc(sx, sy + 0.4, rUpper * 1.12, 0, Math.PI * 2);
      const deltGrad = ctx.createRadialGradient(sx - 0.8, sy - 0.8, 0.4, sx, sy + 0.4, rUpper * 1.15);
      deltGrad.addColorStop(0, armIsSkin ? skinHighlight : shadeColor(armCol, 22));
      deltGrad.addColorStop(0.6, armCol);
      deltGrad.addColorStop(1, armIsSkin ? skinShadow : shadeColor(armCol, -24));
      ctx.fillStyle = deltGrad;
      ctx.fill();
      ctx.strokeStyle = rgba(outlineDark, 0.55);
      ctx.lineWidth = 0.7;
      ctx.stroke();

      drawTaperedLimb(
        ctx,
        sx,
        sy,
        ex,
        ey,
        hx,
        hy,
        rUpper,
        rElbow,
        rWrist,
        armCol,
        outlineDark,
        armIsSkin ? skinHighlight : '#ffffff',
        armIsSkin
      );

      // Tailored sleeve cuff / tee hem / wristwatch detail
      if (!armIsSkin) {
        ctx.beginPath();
        ctx.ellipse(hx, hy - 0.6, rWrist + 0.55, 1.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = shadeColor(armCol, -20);
        ctx.fill();
        ctx.strokeStyle = rgba('#ffffff', 0.25);
        ctx.lineWidth = 0.55;
        ctx.stroke();
      } else if ((avatar.topStyle === 'tee' || avatar.topStyle === 'crop') && (!avatar.jacketStyle || avatar.jacketStyle === 'none')) {
        ctx.beginPath();
        ctx.ellipse(sx, sy + 1.5, rUpper + 0.55, 2.2, side * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = topCol;
        ctx.fill();
        ctx.strokeStyle = outlineDark;
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }
      if (side === (facingSin >= 0 ? 1 : -1) && !isBikiniTop && !isResortBare) {
        ctx.beginPath();
        ctx.arc(hx, hy - 1.1, rWrist + 0.6, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(245, 196, 81, 0.82)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      drawSculptedHand(ctx, hx, hy, side, isFemale, skin, skinShadow, skinHighlight, outlineDark, raised);

      // Sparkling VIP cocktail / champagne coupe during Brindis +18 emote
      if (holdToast) {
        ctx.save();
        ctx.translate(hx + side * 0.5, hy - 3.5);
        // Stem & base
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.9)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(0, 3);
        ctx.lineTo(0, -3.2);
        ctx.moveTo(-2.6, 3.2);
        ctx.lineTo(2.6, 3.2);
        ctx.stroke();

        // Coupe bowl
        ctx.beginPath();
        ctx.moveTo(-4.6, -8.8);
        ctx.quadraticCurveTo(-4.2, -3.0, 0, -3.0);
        ctx.quadraticCurveTo(4.2, -3.0, 4.6, -8.8);
        ctx.closePath();
        ctx.fillStyle = 'rgba(248, 250, 252, 0.28)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 0.9;
        ctx.stroke();

        // Golden champagne / amber cocktail liquid
        ctx.beginPath();
        ctx.moveTo(-3.9, -7.2);
        ctx.quadraticCurveTo(0, -6.5, 3.9, -7.2);
        ctx.quadraticCurveTo(3.5, -3.3, 0, -3.3);
        ctx.quadraticCurveTo(-3.5, -3.3, -3.9, -7.2);
        ctx.closePath();
        const liqGrad = ctx.createLinearGradient(0, -7.2, 0, -3.3);
        liqGrad.addColorStop(0, '#fde68a');
        liqGrad.addColorStop(1, '#d97706');
        ctx.fillStyle = liqGrad;
        ctx.fill();

        // Rising effervescent champagne sparkles
        const b1 = (timeSec * 16) % 10;
        const b2 = (timeSec * 16 + 5) % 10;
        ctx.fillStyle = 'rgba(254, 243, 199, 0.9)';
        ctx.beginPath();
        ctx.arc(-1.4, -9 - b1, 0.9, 0, Math.PI * 2);
        ctx.arc(1.8, -8 - b2, 0.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const backSide: -1 | 1 = facingSin >= 0 ? -1 : 1;
    const frontSide: -1 | 1 = facingSin >= 0 ? 1 : -1;

    drawArm(
      backSide,
      legSwingR * 0.78,
      activeAnim === 'dance' || activeAnim === 'clap' ? armWave * 0.7 : activeAnim === 'pose_glam' ? 0.25 : 0,
      false
    );

    // Volumetric Anatomical Torso (defined athletic V-taper vs sculpted hourglass)
    const waistW = (isFemale ? 5.45 : avatar.bodyBuild === 'athletic' ? 8.85 : 9.4) * buildScale;
    const hipFlareW = (isFemale ? 9.35 : 9.75) * buildScale;
    ctx.beginPath();
    if (isFemale) {
      const midY = (shoulderY + hipY) * 0.5 + 2.4;
      ctx.moveTo(-torsoW, shoulderY + 1.1);
      ctx.quadraticCurveTo(0, shoulderY - 2.8, torsoW, shoulderY + 1.1);
      ctx.bezierCurveTo(torsoW + 0.85, shoulderY + 7.6, waistW + 0.3, midY - 2.5, waistW, midY + 1);
      ctx.quadraticCurveTo(waistW + 1.8, hipY - 3, hipFlareW, hipY + 1.1);
      ctx.quadraticCurveTo(0, hipY + 4.6, -hipFlareW, hipY + 1.1);
      ctx.quadraticCurveTo(-waistW - 1.8, hipY - 3, -waistW, midY + 1);
      ctx.bezierCurveTo(-waistW - 0.3, midY - 2.5, -torsoW - 0.85, shoulderY + 7.6, -torsoW, shoulderY + 1.1);
    } else {
      ctx.moveTo(-torsoW, shoulderY);
      ctx.quadraticCurveTo(0, shoulderY - 3.3, torsoW, shoulderY);
      ctx.bezierCurveTo(torsoW - 0.3, shoulderY + 9, waistW + 0.6, hipY - 8, waistW, hipY + 1);
      ctx.quadraticCurveTo(0, hipY + 4.2, -waistW, hipY + 1);
      ctx.bezierCurveTo(-waistW - 0.6, hipY - 8, -torsoW + 0.3, shoulderY + 9, -torsoW, shoulderY);
    }
    ctx.closePath();

    const torsoBaseColor = isBareSkinTorso ? skin : topCol;
    const torsoGrad = ctx.createLinearGradient(-torsoW, shoulderY, torsoW, hipY);
    if (isBareSkinTorso) {
      torsoGrad.addColorStop(0, skinHighlight);
      torsoGrad.addColorStop(0.45, skin);
      torsoGrad.addColorStop(1, skinShadow);
    } else {
      torsoGrad.addColorStop(0, shadeColor(torsoBaseColor, 22));
      torsoGrad.addColorStop(0.38, torsoBaseColor);
      torsoGrad.addColorStop(0.74, shadeColor(torsoBaseColor, 7));
      torsoGrad.addColorStop(1, shadeColor(torsoBaseColor, -28));
    }
    ctx.fillStyle = torsoGrad;
    ctx.fill();
    ctx.strokeStyle = outlineDark;
    ctx.lineWidth = 1.02;
    ctx.stroke();

    // Subtle lateral ribcage / waist ambient shading for 3D body depth
    if (!isBack) {
      const ribShift = lookShiftX * 0.25;
      ctx.fillStyle = rgba(isBareSkinTorso ? skinShadow : shadeColor(torsoBaseColor, -34), 0.16);
      ctx.beginPath();
      ctx.ellipse(ribShift - waistW * 0.65, (shoulderY + hipY) * 0.52, 2.0, 6.2, 0.12, 0, Math.PI * 2);
      ctx.ellipse(ribShift + waistW * 0.65, (shoulderY + hipY) * 0.52, 2.0, 6.2, -0.12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle collarbone & pectoral/sternum shading or fabric creases
    if (isBareSkinTorso) {
      const nShift = lookShiftX * 0.28;
      ctx.beginPath();
      ctx.moveTo(nShift - 6.0, shoulderY + 3.2);
      ctx.quadraticCurveTo(nShift - 3, shoulderY + 4.3, nShift - 0.6, shoulderY + 3.8);
      ctx.moveTo(nShift + 6.0, shoulderY + 3.2);
      ctx.quadraticCurveTo(nShift + 3, shoulderY + 4.3, nShift + 0.6, shoulderY + 3.8);
      ctx.strokeStyle = rgba(skinShadow, 0.7);
      ctx.lineWidth = 0.95;
      ctx.stroke();

      if (isBikiniTop) {
        const cupY = shoulderY + 8.5;
        if (!isBack) {
          ctx.beginPath();
          ctx.moveTo(-torsoW + 3, shoulderY + 1);
          ctx.lineTo(nShift - 2.6, cupY);
          ctx.moveTo(torsoW - 3, shoulderY + 1);
          ctx.lineTo(nShift + 2.6, cupY);
          ctx.strokeStyle = topCol;
          ctx.lineWidth = 1.15;
          ctx.stroke();

          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(nShift + side * 0.6, cupY + 3);
            ctx.quadraticCurveTo(nShift + side * 4.5, cupY - 2.4, nShift + side * 7.4, cupY + 2.2);
            ctx.quadraticCurveTo(nShift + side * 4, cupY + 5.1, nShift + side * 0.6, cupY + 3);
            ctx.closePath();
            const cupGrad = ctx.createLinearGradient(0, cupY - 2, 0, cupY + 5);
            cupGrad.addColorStop(0, shadeColor(topCol, 22));
            cupGrad.addColorStop(1, shadeColor(topCol, -22));
            ctx.fillStyle = cupGrad;
            ctx.fill();
            ctx.strokeStyle = '#f5c451';
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(nShift, cupY + 7);
          ctx.lineTo(nShift, hipY - 6);
          ctx.strokeStyle = rgba(skinShadow, 0.34);
          ctx.lineWidth = 0.8;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(-torsoW + 2, shoulderY + 10);
          ctx.lineTo(torsoW - 2, shoulderY + 10);
          ctx.strokeStyle = topCol;
          ctx.lineWidth = 1.9;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.moveTo(-hipFlareW + 0.3, hipY - 4);
        ctx.quadraticCurveTo(0, hipY - 2.2, hipFlareW - 0.3, hipY - 4);
        ctx.lineTo(hipFlareW, hipY + 1);
        ctx.quadraticCurveTo(0, hipY + 4.4, -hipFlareW, hipY + 1);
        ctx.closePath();
        ctx.fillStyle = bottomCol;
        ctx.fill();
        ctx.strokeStyle = '#f5c451';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      } else {
        if (!isBack) {
          ctx.beginPath();
          ctx.moveTo(nShift - 7.0, shoulderY + 8.5);
          ctx.quadraticCurveTo(nShift - 3.2, shoulderY + 11.2, nShift - 0.4, shoulderY + 9.2);
          ctx.moveTo(nShift + 7.0, shoulderY + 8.5);
          ctx.quadraticCurveTo(nShift + 3.2, shoulderY + 11.2, nShift + 0.4, shoulderY + 9.2);
          ctx.strokeStyle = rgba(skinShadow, 0.62);
          ctx.lineWidth = 1.0;
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(nShift, shoulderY + 9.5);
          ctx.lineTo(nShift, hipY - 5);
          ctx.strokeStyle = rgba(skinShadow, 0.34);
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.moveTo(-waistW - 0.2, hipY - 6);
        ctx.lineTo(waistW + 0.2, hipY - 6);
        ctx.lineTo(hipFlareW + 0.4, hipY + 2);
        ctx.quadraticCurveTo(0, hipY + 4.8, -hipFlareW - 0.4, hipY + 2);
        ctx.closePath();
        ctx.fillStyle = bottomCol;
        ctx.fill();
        ctx.strokeStyle = outlineDark;
        ctx.lineWidth = 0.95;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(nShift - 4, hipY - 5.2);
        ctx.lineTo(nShift + 4, hipY - 5.2);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.05;
        ctx.stroke();
      }
    } else {
      // Natural tailored fabric tension folds, seams, and textile sheen
      const centerShift = lookShiftX * 0.32;
      ctx.beginPath();
      ctx.moveTo(-torsoW * 0.46, shoulderY + 7);
      ctx.quadraticCurveTo(centerShift, shoulderY + 12, waistW * 0.5, hipY - 6);
      ctx.moveTo(torsoW * 0.36, shoulderY + 10);
      ctx.quadraticCurveTo(centerShift - 2, hipY - 9, -waistW * 0.42, hipY - 4);
      ctx.strokeStyle = rgba(shadeColor(topCol, -38), 0.32);
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Shoulder & princess tailoring seam lines + specular chest fold
      ctx.beginPath();
      ctx.moveTo(-torsoW + 1.2, shoulderY + 1.4);
      ctx.quadraticCurveTo(-torsoW * 0.55, shoulderY + 0.5, centerShift - 3.6, shoulderY + 0.4);
      ctx.moveTo(torsoW - 1.2, shoulderY + 1.4);
      ctx.quadraticCurveTo(torsoW * 0.55, shoulderY + 0.5, centerShift + 3.6, shoulderY + 0.4);
      ctx.strokeStyle = rgba(shadeColor(topCol, 34), 0.36);
      ctx.lineWidth = 0.75;
      ctx.stroke();

      // Tailored lower hem stitch & subtle woven ribbing
      ctx.beginPath();
      ctx.moveTo(-waistW + 0.8, hipY - 0.6);
      ctx.quadraticCurveTo(0, hipY + 1.8, waistW - 0.8, hipY - 0.6);
      ctx.strokeStyle = rgba(shadeColor(topCol, -42), 0.42);
      ctx.lineWidth = 0.8;
      ctx.stroke();

      if (
        !hasOutfit &&
        avatar.bottomStyle !== 'skirt' &&
        avatar.bottomStyle !== 'mini' &&
        avatar.topStyle !== 'crop'
      ) {
        // Tailored belt, stitched loops & brushed metal buckle
        ctx.beginPath();
        ctx.moveTo(-waistW + 0.4, hipY - 2);
        ctx.quadraticCurveTo(0, hipY - 0.3, waistW - 0.4, hipY - 2);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        for (const lx of [-3.8, 3.8]) {
          ctx.fillStyle = shadeColor(bottomCol, -18);
          ctx.fillRect(centerShift + lx - 0.55, hipY - 3.2, 1.1, 2.4);
        }
        ctx.fillStyle = '#f5c451';
        ctx.fillRect(centerShift - 1.7, hipY - 2.5, 3.4, 2.2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(centerShift - 1.2, hipY - 2.1, 1.2, 0.7);
      }
    }

    if (!isBack && !isBareSkinTorso) {
      if (
        avatar.topStyle === 'satin_halter' ||
        avatar.outfitStyle === 'sunset_lounge' ||
        (isFemale &&
          (avatar.topStyle === 'corset' ||
            avatar.topStyle === 'crop' ||
            avatar.outfitStyle === 'gala_dress' ||
            avatar.outfitStyle === 'cocktail'))
      ) {
        const neckShift = lookShiftX * 0.32;
        const isHalter =
          avatar.topStyle === 'satin_halter' || avatar.outfitStyle === 'sunset_lounge';
        ctx.beginPath();
        ctx.moveTo(-torsoW + 1.5, shoulderY + 0.8);
        ctx.quadraticCurveTo(neckShift - 3, shoulderY + 6.5, neckShift, shoulderY + 8.5);
        ctx.quadraticCurveTo(neckShift + 3, shoulderY + 6.5, torsoW - 1.5, shoulderY + 0.8);
        ctx.quadraticCurveTo(0, shoulderY - 2.6, -torsoW + 1.5, shoulderY + 0.8);
        ctx.closePath();
        ctx.fillStyle = skinHighlight;
        ctx.fill();

        if (isHalter) {
          ctx.beginPath();
          ctx.moveTo(neckShift - 2.6, shoulderY - 1.2);
          ctx.lineTo(neckShift - 5.2, shoulderY + 6.8);
          ctx.moveTo(neckShift + 2.6, shoulderY - 1.2);
          ctx.lineTo(neckShift + 5.2, shoulderY + 6.8);
          ctx.strokeStyle = topCol;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // Satin neckline piping & tailored bodice seams
        ctx.beginPath();
        ctx.moveTo(-torsoW + 2.2, shoulderY + 2.2);
        ctx.quadraticCurveTo(neckShift - 3, shoulderY + 7.2, neckShift, shoulderY + 9);
        ctx.quadraticCurveTo(neckShift + 3, shoulderY + 7.2, torsoW - 2.2, shoulderY + 2.2);
        ctx.strokeStyle = rgba('#f5c451', 0.78);
        ctx.lineWidth = 0.95;
        ctx.stroke();

        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(neckShift + side * 4.0, shoulderY + 6.8);
          ctx.quadraticCurveTo(neckShift + side * 3.1, shoulderY + 13, side * (waistW * 0.45), hipY - 3);
          ctx.strokeStyle = rgba(shadeColor(topCol, -36), 0.35);
          ctx.lineWidth = 0.75;
          ctx.stroke();
        }

        if (avatar.topStyle === 'crop') {
          ctx.beginPath();
          ctx.moveTo(-waistW - 0.5, hipY - 4);
          ctx.lineTo(waistW + 0.5, hipY - 4);
          ctx.lineTo(hipFlareW - 0.4, hipY + 1);
          ctx.quadraticCurveTo(0, hipY + 3.5, -hipFlareW + 0.4, hipY + 1);
          ctx.closePath();
          ctx.fillStyle = skin;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(-waistW, hipY - 5);
          ctx.quadraticCurveTo(0, hipY - 3, waistW, hipY - 5);
          ctx.strokeStyle = rgba('#f5c451', 0.72);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      if (avatar.topStyle === 'hoodie') {
        const hx = lookShiftX * 0.35;
        // Layered hood folds with interior depth shadow
        ctx.beginPath();
        ctx.ellipse(hx, shoulderY + 1.2, 7.8, 3.9, 0, 0, Math.PI * 2);
        ctx.fillStyle = shadeColor(topCol, -24);
        ctx.fill();
        ctx.strokeStyle = rgba('#040914', 0.48);
        ctx.lineWidth = 0.85;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(hx, shoulderY + 2.0, 5.2, 2.3, 0, 0, Math.PI * 2);
        ctx.fillStyle = shadeColor(topCol, -36);
        ctx.fill();

        // Drawstrings with metallic aglets
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(hx - 2.3, shoulderY + 3);
        ctx.lineTo(hx - 2.3, shoulderY + 11.4);
        ctx.moveTo(hx + 2.3, shoulderY + 3);
        ctx.lineTo(hx + 2.3, shoulderY + 11.4);
        ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(hx - 2.75, shoulderY + 10.6, 0.9, 1.7);
        ctx.fillRect(hx + 1.85, shoulderY + 10.6, 0.9, 1.7);

        // Stitched kangaroo pocket
        ctx.beginPath();
        ctx.roundRect(-5.6 + lookShiftX * 0.3, hipY - 9, 11.2, 6.6, 2);
        ctx.fillStyle = rgba(shadeColor(topCol, -12), 0.45);
        ctx.fill();
        ctx.strokeStyle = rgba(shadeColor(topCol, -36), 0.78);
        ctx.lineWidth = 0.9;
        ctx.stroke();
      } else if (
        avatar.topStyle === 'shirt' ||
        avatar.topStyle === 'cabana_shirt' ||
        avatar.outfitStyle === 'tuxedo' ||
        avatar.outfitStyle === 'velvet_evening'
      ) {
        const cxCollar = lookShiftX * 0.35;
        ctx.beginPath();
        ctx.moveTo(cxCollar - 4.4, shoulderY - 0.8);
        ctx.lineTo(cxCollar, shoulderY + 11.5);
        ctx.lineTo(cxCollar + 4.4, shoulderY - 0.8);
        ctx.closePath();
        ctx.fillStyle = avatar.topStyle === 'cabana_shirt' ? skinHighlight : '#f8fafc';
        ctx.fill();

        // Crisp folded shirt collar + center placket + pearl buttons
        ctx.beginPath();
        ctx.moveTo(cxCollar - 4.4, shoulderY - 0.8);
        ctx.lineTo(cxCollar - 2, shoulderY + 3.4);
        ctx.lineTo(cxCollar, shoulderY + 1);
        ctx.lineTo(cxCollar + 2, shoulderY + 3.4);
        ctx.lineTo(cxCollar + 4.4, shoulderY - 0.8);
        ctx.strokeStyle =
          avatar.outfitStyle === 'velvet_evening' ? '#f5c451' : rgba('#0f172a', 0.48);
        ctx.lineWidth = avatar.outfitStyle === 'velvet_evening' ? 1.1 : 0.85;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cxCollar, shoulderY + 3.2);
        ctx.lineTo(cxCollar, hipY - 4);
        ctx.strokeStyle = rgba('#0f172a', 0.18);
        ctx.lineWidth = 0.7;
        ctx.stroke();

        ctx.fillStyle = avatar.outfitStyle === 'tuxedo' ? '#0f172a' : '#e2e8f0';
        for (const by of [shoulderY + 5.6, shoulderY + 9.4, shoulderY + 13.2]) {
          ctx.beginPath();
          ctx.arc(cxCollar, by, 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Crew / V-neck ribbed collar trim & chest pocket on tees/knitwear
        const cxNeck = lookShiftX * 0.35;
        ctx.beginPath();
        ctx.arc(cxNeck, shoulderY + 0.6, 4.3, 0.15, Math.PI - 0.15);
        ctx.strokeStyle = shadeColor(topCol, -24);
        ctx.lineWidth = 1.45;
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(cxNeck + 2.5, shoulderY + 5.8, 3.6, 3.8, 0.8);
        ctx.strokeStyle = rgba(shadeColor(topCol, -30), 0.55);
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }

      if (avatar.jacketStyle && avatar.jacketStyle !== 'none') {
        const jCol = avatar.jacketColor;
        const jMid = lookShiftX * 0.35;
        const isZipJacket = avatar.jacketStyle === 'bomber' || avatar.jacketStyle === 'leather';
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * torsoW, shoulderY);
          ctx.lineTo(side * 2.7 + jMid, shoulderY + 1);
          ctx.lineTo(side * 2.3 + lookShiftX * 0.3, hipY + 2);
          ctx.lineTo(side * (waistW + 0.9), hipY + 1);
          ctx.closePath();
          const jGrad = ctx.createLinearGradient(side * torsoW, shoulderY, side * 2 + jMid, hipY);
          jGrad.addColorStop(0, shadeColor(jCol, side === 1 ? -2 : 24));
          jGrad.addColorStop(0.5, jCol);
          jGrad.addColorStop(1, shadeColor(jCol, side === 1 ? -26 : -8));
          ctx.fillStyle = jGrad;
          ctx.fill();
          ctx.strokeStyle = outlineDark;
          ctx.lineWidth = 0.9;
          ctx.stroke();

          // Tailored notch lapel with highlight stitch
          ctx.beginPath();
          ctx.moveTo(side * 2.7 + jMid, shoulderY + 1);
          ctx.lineTo(side * 5.2 + jMid, shoulderY + 5.5);
          ctx.lineTo(side * 2.4 + jMid, shoulderY + 10.8);
          ctx.fillStyle = shadeColor(jCol, 14);
          ctx.fill();
          ctx.strokeStyle = shadeColor(jCol, 34);
          ctx.lineWidth = 0.9;
          ctx.stroke();

          // Welt pocket flap & metallic zipper trim on bomber/leather
          ctx.beginPath();
          ctx.moveTo(side * 4.1 + jMid, hipY - 5.2);
          ctx.lineTo(side * 7.1 + jMid, hipY - 5.2);
          ctx.strokeStyle = isZipJacket ? '#cbd5e1' : shadeColor(jCol, -30);
          ctx.lineWidth = 1.1;
          ctx.stroke();

          if (isZipJacket) {
            ctx.beginPath();
            ctx.moveTo(side * 2.5 + jMid, shoulderY + 2.5);
            ctx.lineTo(side * 2.3 + lookShiftX * 0.3, hipY + 1.2);
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
        }
        // Pocket square / gold lapel pin + front closure button
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(jMid + 4.4, shoulderY + 6.8, 2.4, 1.3);
        ctx.fillStyle = '#f5c451';
        ctx.beginPath();
        ctx.arc(jMid + 5.2, shoulderY + 7.5, 1.15, 0, Math.PI * 2);
        ctx.arc(jMid - 2.6, shoulderY + 14.5, 0.95, 0, Math.PI * 2);
        ctx.fill();
      }

      if (avatar.accessoryStyle === 'chain') {
        ctx.beginPath();
        ctx.arc(lookShiftX * 0.35, shoulderY + 2.2, 5.6, 0.2, Math.PI - 0.2);
        ctx.strokeStyle = '#f5c451';
        ctx.lineWidth = 1.9;
        ctx.stroke();
      } else if (avatar.accessoryStyle === 'scarf') {
        ctx.beginPath();
        ctx.roundRect(-7.8 + lookShiftX * 0.3, shoulderY - 3, 15.6, 6.0, 3);
        ctx.fillStyle = '#b91c1c';
        ctx.fill();
        ctx.strokeStyle = rgba('#450a0a', 0.6);
        ctx.lineWidth = 0.8;
        ctx.stroke();
      } else if (avatar.accessoryStyle === 'tie') {
        ctx.beginPath();
        ctx.moveTo(lookShiftX * 0.35 - 1.4, shoulderY + 1);
        ctx.lineTo(lookShiftX * 0.35 + 1.4, shoulderY + 1);
        ctx.lineTo(lookShiftX * 0.35 + 2.1, shoulderY + 14);
        ctx.lineTo(lookShiftX * 0.35, shoulderY + 16.8);
        ctx.lineTo(lookShiftX * 0.35 - 2.1, shoulderY + 14);
        ctx.closePath();
        ctx.fillStyle = '#991b1b';
        ctx.fill();
      }
    } else if (isBack && !isBareSkinTorso && avatar.jacketStyle && avatar.jacketStyle !== 'none') {
      const jCol = avatar.jacketColor;
      const jGrad = ctx.createLinearGradient(-torsoW, shoulderY, torsoW, hipY);
      jGrad.addColorStop(0, shadeColor(jCol, 16));
      jGrad.addColorStop(0.5, jCol);
      jGrad.addColorStop(1, shadeColor(jCol, -24));
      ctx.beginPath();
      ctx.moveTo(-torsoW, shoulderY);
      ctx.quadraticCurveTo(0, shoulderY - 2.6, torsoW, shoulderY);
      ctx.lineTo(waistW + 1.0, hipY + 1.5);
      ctx.quadraticCurveTo(0, hipY + 3.4, -waistW - 1.0, hipY + 1.5);
      ctx.closePath();
      ctx.fillStyle = jGrad;
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.88;
      ctx.stroke();

      // Tailored back seam & vent
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 1);
      ctx.lineTo(0, hipY + 1.8);
      ctx.strokeStyle = rgba(shadeColor(jCol, -36), 0.55);
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }

    drawArm(frontSide, legSwingL * 0.78, armWave, activeAnim === 'toast');

    // Anatomically tapered neck with smooth trapezius flare, tendons & chin cast shadow
    const neckWTop = isFemale ? 3.1 : 3.7;
    const neckWBot = isFemale ? 4.4 : 5.1;
    const neckGrad = ctx.createLinearGradient(-neckWBot, neckY - 6, neckWBot, neckY + 5);
    neckGrad.addColorStop(0, skinDeepShadow);
    neckGrad.addColorStop(0.42, skinShadow);
    neckGrad.addColorStop(0.78, skin);
    neckGrad.addColorStop(1, skinHighlight);
    ctx.fillStyle = neckGrad;
    ctx.beginPath();
    ctx.moveTo(-neckWTop, neckY - 6);
    ctx.lineTo(neckWTop, neckY - 6);
    ctx.quadraticCurveTo(neckWTop + 0.3, neckY + 1, neckWBot + 1.4, shoulderY + 1.8);
    ctx.quadraticCurveTo(0, shoulderY + 4.4, -neckWBot - 1.4, shoulderY + 1.8);
    ctx.quadraticCurveTo(-neckWTop - 0.3, neckY + 1, -neckWTop, neckY - 6);
    ctx.closePath();
    ctx.fill();

    // Sternocleidomastoid tendons, suprasternal notch & jaw cast occlusion
    if (!isBack) {
      ctx.fillStyle = rgba(skinDeepShadow, 0.38);
      ctx.beginPath();
      ctx.ellipse(lookShiftX * 0.22, neckY - 4.2, neckWTop * 0.92, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = rgba(skinShadow, 0.48);
      ctx.lineWidth = 0.68;
      ctx.beginPath();
      ctx.moveTo(-neckWTop * 0.58, neckY - 2.6);
      ctx.lineTo(-0.7 + lookShiftX * 0.2, neckY + 3.6);
      ctx.moveTo(neckWTop * 0.58, neckY - 2.6);
      ctx.lineTo(0.7 + lookShiftX * 0.2, neckY + 3.6);
      ctx.stroke();

      // Collarbone highlights on open necklines
      if (isBareShoulderTop || avatar.topStyle === 'corset' || avatar.topStyle === 'satin_halter' || avatar.topStyle === 'crop') {
        const cShift = lookShiftX * 0.25;
        ctx.strokeStyle = rgba(skinShadow, 0.45);
        ctx.lineWidth = 0.78;
        ctx.beginPath();
        ctx.moveTo(cShift - 1.3, shoulderY + 2.2);
        ctx.quadraticCurveTo(cShift - 4.2, shoulderY + 2.8, cShift - 6.8, shoulderY + 1.9);
        ctx.moveTo(cShift + 1.3, shoulderY + 2.2);
        ctx.quadraticCurveTo(cShift + 4.2, shoulderY + 2.8, cShift + 6.8, shoulderY + 1.9);
        ctx.stroke();
      }
    }
  } else {
    ctx.translate(0, -headCenterY + 62);
  }

  // SCULPTED HEAD, SUBSURFACE SKIN SHADING & EXPRESSIVE FEATURES
  ctx.save();
  ctx.translate(0, headCenterY);

  const hairCoversBackEars =
    isBack &&
    (avatar.hairStyle === 'long_waves' ||
      avatar.hairStyle === 'sleek_bob' ||
      avatar.hairStyle === 'braid_crown' ||
      avatar.hairStyle === 'wolf_cut' ||
      avatar.hairStyle === 'messy_fringe');

  // Anatomical Ears with inner helix shadow (tucked behind long hair when viewed from back)
  if (!hairCoversBackEars) {
    for (const side of [-1, 1]) {
      const ex = side * (headRx - 0.55) - lookShiftX * 0.18;
      const ey = 1.8;
      ctx.beginPath();
      if (avatar.earStyle === 'elf') {
        ctx.moveTo(ex, ey - 2.8);
        ctx.lineTo(ex + side * 6.0, ey - 4.8);
        ctx.lineTo(ex + side * 1.4, ey + 3.6);
        ctx.closePath();
      } else {
        ctx.ellipse(ex, ey, 2.35, 3.65, side * 0.08, 0, Math.PI * 2);
      }
      ctx.fillStyle = skinShadow;
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.62;
      ctx.stroke();

      // Inner concha fold
      ctx.beginPath();
      ctx.arc(ex + side * 0.3, ey, 1.15, 0, Math.PI * 1.5);
      ctx.strokeStyle = rgba(skinDeepShadow, 0.52);
      ctx.lineWidth = 0.65;
      ctx.stroke();

      if (avatar.earStyle === 'stud') {
        ctx.fillStyle = '#f5c451';
        ctx.beginPath();
        ctx.arc(ex + side * 0.78, ey + 2.4, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Head silhouette (distinct anatomical jawlines by faceShape)
  ctx.beginPath();
  if (avatar.faceShape === 'sculpted') {
    ctx.moveTo(-headRx, -2);
    ctx.bezierCurveTo(-headRx, -headRy * 1.14, headRx, -headRy * 1.14, headRx, -2);
    ctx.lineTo(headRx * 0.9, headRy * 0.54);
    ctx.quadraticCurveTo(headRx * 0.45, headRy * 0.95, 0, headRy);
    ctx.quadraticCurveTo(-headRx * 0.45, headRy * 0.95, -headRx * 0.9, headRy * 0.54);
    ctx.closePath();
  } else if (avatar.faceShape === 'diamond') {
    ctx.moveTo(-headRx * 1.02, -1);
    ctx.bezierCurveTo(-headRx * 0.96, -headRy * 1.14, headRx * 0.96, -headRy * 1.14, headRx * 1.02, -1);
    ctx.bezierCurveTo(headRx * 0.96, headRy * 0.62, headRx * 0.36, headRy * 0.96, 0, headRy * 1.02);
    ctx.bezierCurveTo(-headRx * 0.36, headRy * 0.96, -headRx * 0.96, headRy * 0.62, -headRx * 1.02, -1);
    ctx.closePath();
  } else if (avatar.faceShape === 'soft') {
    ctx.moveTo(-headRx, -1.5);
    ctx.bezierCurveTo(-headRx, -headRy * 1.1, headRx, -headRy * 1.1, headRx, -1.5);
    ctx.bezierCurveTo(headRx * 0.98, headRy * 0.82, headRx * 0.5, headRy * 0.98, 0, headRy * 0.97);
    ctx.bezierCurveTo(-headRx * 0.5, headRy * 0.98, -headRx * 0.98, headRy * 0.82, -headRx, -1.5);
    ctx.closePath();
  } else {
    ctx.moveTo(-headRx, -2);
    ctx.bezierCurveTo(-headRx, -headRy * 1.12, headRx, -headRy * 1.12, headRx, -2);
    ctx.bezierCurveTo(headRx * 0.92, headRy * 0.72, headRx * 0.38, headRy * 0.97, 0, headRy);
    ctx.bezierCurveTo(-headRx * 0.38, headRy * 0.97, -headRx * 0.92, headRy * 0.72, -headRx, -2);
    ctx.closePath();
  }

  // 3D ILLUSTRATION HEAD GEOMETRY, SCULPTED PLANES & SUBSURFACE LIGHTING
  const headGrad = ctx.createRadialGradient(-3.4 + lookShiftX * 0.45, -5.4, 1.5, 0, 1.8, headRy * 1.28);
  headGrad.addColorStop(0, shadeColor(skinHighlight, 6));
  headGrad.addColorStop(0.42, skinHighlight);
  headGrad.addColorStop(0.7, skin);
  headGrad.addColorStop(0.9, mixColor(skin, skinShadow, 0.65));
  headGrad.addColorStop(1, skinShadow);
  ctx.fillStyle = headGrad;
  ctx.fill();

  // Soft 3D rim light on right-lower jaw contour + clean editorial outline
  ctx.save();
  ctx.clip();
  const rimGrad = ctx.createLinearGradient(-headRx, -headRy, headRx, headRy);
  rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  rimGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  rimGrad.addColorStop(1, 'rgba(56, 189, 248, 0.16)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(-headRx - 2, -headRy - 2, headRx * 2 + 4, headRy * 2 + 4);
  ctx.restore();

  ctx.strokeStyle = outlineDark;
  ctx.lineWidth = 0.9;
  ctx.stroke();

  if (highlightRim) {
    ctx.strokeStyle = 'rgba(245, 196, 81, 0.68)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  if (!isBack) {
    const faceX = lookShiftX;

    // 3D cheekbone specular highlight + soft subsurface blush warmth
    for (const side of [-1, 1]) {
      const cxCheek = faceX + side * 6.0;
      const cheekGrad = ctx.createRadialGradient(cxCheek, 3.8, 0.35, cxCheek, 3.8, 3.7);
      cheekGrad.addColorStop(0, rgba(skinSubsurface, isFemale ? 0.52 : 0.3));
      cheekGrad.addColorStop(0.6, rgba(skinSubsurface, isFemale ? 0.2 : 0.09));
      cheekGrad.addColorStop(1, rgba(skinSubsurface, 0));
      ctx.fillStyle = cheekGrad;
      ctx.beginPath();
      ctx.ellipse(cxCheek, 3.8, 3.7, 2.15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft 3D cheekbone gloss crest
      ctx.fillStyle = rgba('#ffffff', isFemale ? 0.22 : 0.13);
      ctx.beginPath();
      ctx.ellipse(cxCheek + side * 0.35, 2.4, 1.7, 0.65, side * -0.22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Forehead & brow-ridge soft 3D volume highlight + temporal shadow
    const browGlow = ctx.createRadialGradient(faceX - 1.1, -5.5, 0.6, faceX, -5.0, 5.8);
    browGlow.addColorStop(0, rgba('#ffffff', 0.22));
    browGlow.addColorStop(1, rgba('#ffffff', 0));
    ctx.fillStyle = browGlow;
    ctx.beginPath();
    ctx.ellipse(faceX, -5.0, 5.8, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const side of [-1, 1]) {
      ctx.fillStyle = rgba(skinShadow, 0.18);
      ctx.beginPath();
      ctx.ellipse(faceX + side * 8.1, -3.2, 2.0, 3.4, side * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sculpted jaw plane & chin occlusion shadow
    ctx.fillStyle = rgba(skinShadow, 0.24);
    ctx.beginPath();
    ctx.ellipse(faceX - 8.4, 5.9, 1.9, 3.5, 0.35, 0, Math.PI * 2);
    ctx.ellipse(faceX + 8.4, 5.9, 1.9, 3.5, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgba(skinDeepShadow, 0.24);
    ctx.beginPath();
    ctx.ellipse(faceX, 10.4, 2.6, 0.95, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgba('#ffffff', 0.16);
    ctx.beginPath();
    ctx.ellipse(faceX + facingSin * 0.28, 11.4, 1.6, 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    if (avatar.beardStyle !== 'none') {
      ctx.fillStyle = rgba(avatar.hairColor, avatar.beardStyle === 'stubble' ? 0.24 : 0.84);
      if (avatar.beardStyle === 'goatee') {
        ctx.beginPath();
        ctx.ellipse(faceX, 10.1, 3.6, 2.9, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(faceX * 0.6, 3.9, headRx * 0.8, 0.2, Math.PI - 0.2);
        ctx.fill();
      }
    }

    const blink = Math.sin(timeSec * 1.9 + cx * 0.05) > 0.985;
    const eyeY = -0.6;
    const eyeSpacing = 4.55;
    const eyeW = avatar.eyeStyle === 'almond' ? 3.05 : avatar.eyeStyle === 'sharp' ? 3.15 : 2.95;
    const eyeH = avatar.eyeStyle === 'sharp' ? 2.55 : avatar.eyeStyle === 'dreamy' ? 3.35 : 3.05;

    for (const side of [-1, 1]) {
      const ex = faceX + side * eyeSpacing;
      if (blink) {
        ctx.beginPath();
        ctx.moveTo(ex - eyeW * 0.88, eyeY);
        ctx.quadraticCurveTo(ex, eyeY + 1.4, ex + eyeW * 0.88, eyeY);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.stroke();
      } else {
        // Soft orbital eye-socket ambient occlusion
        ctx.fillStyle = rgba(skinShadow, 0.22);
        ctx.beginPath();
        ctx.ellipse(ex, eyeY + 0.8, eyeW + 0.45, 2.35, 0, 0, Math.PI * 2);
        ctx.fill();

        // Spherical 3D almond sclera with radial corner shading + tear duct
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ex - eyeW, eyeY + 0.15);
        ctx.quadraticCurveTo(ex, eyeY - eyeH, ex + eyeW, eyeY + 0.15);
        ctx.quadraticCurveTo(ex, eyeY + eyeH * 0.85, ex - eyeW, eyeY + 0.15);
        ctx.closePath();
        const scleraGrad = ctx.createRadialGradient(ex, eyeY + 0.2, 0.5, ex, eyeY, eyeW + 0.3);
        scleraGrad.addColorStop(0, '#ffffff');
        scleraGrad.addColorStop(0.75, '#f1f5f9');
        scleraGrad.addColorStop(1, '#cbd5e1');
        ctx.fillStyle = scleraGrad;
        ctx.fill();
        ctx.clip();

        // Subtle inner corner pink caruncle
        ctx.fillStyle = 'rgba(244, 114, 182, 0.38)';
        ctx.beginPath();
        ctx.arc(ex - side * (eyeW * 0.82), eyeY + 0.18, 0.65, 0, Math.PI * 2);
        ctx.fill();

        // Upper eyelid ambient cast shadow across top of eyeball
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY - 1.35, eyeW + 0.2, 1.28, 0, 0, Math.PI);
        ctx.fill();

        // Layered 3D Iris: dark limbal ring + gradient iris + lower bounce glow
        const irisX = ex + facingSin * 0.32;
        const irisY = eyeY + 0.12;
        const irisR = isFemale ? 1.98 : 1.92;
        const irisGrad = ctx.createRadialGradient(irisX, irisY + 0.5, 0.22, irisX, irisY, irisR);
        irisGrad.addColorStop(0, shadeColor(avatar.eyeColor, 48));
        irisGrad.addColorStop(0.55, avatar.eyeColor);
        irisGrad.addColorStop(0.88, shadeColor(avatar.eyeColor, -42));
        irisGrad.addColorStop(1, '#060a14');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
        ctx.fill();

        // Radial iris fibers & luminous lower crescent
        ctx.strokeStyle = rgba(shadeColor(avatar.eyeColor, 40), 0.38);
        ctx.lineWidth = 0.42;
        for (let a = 0; a < 8; a++) {
          const ang = (a * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(irisX + Math.cos(ang) * 0.88, irisY + Math.sin(ang) * 0.88);
          ctx.lineTo(irisX + Math.cos(ang) * (irisR * 0.86), irisY + Math.sin(ang) * (irisR * 0.86));
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(irisX, irisY + 0.32, irisR * 0.68, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.strokeStyle = rgba(shadeColor(avatar.eyeColor, 68), 0.78);
        ctx.lineWidth = 0.62;
        ctx.stroke();

        // Deep pupil
        ctx.fillStyle = '#050811';
        ctx.beginPath();
        ctx.arc(irisX, irisY, 0.86, 0, Math.PI * 2);
        ctx.fill();

        // Dual glossy specular catchlights
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(irisX - 0.62, irisY - 0.75, 0.74, 0, Math.PI * 2);
        ctx.arc(irisX + 0.76, irisY + 0.72, 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Sculpted upper lash line & subtle lower rim
        ctx.beginPath();
        ctx.moveTo(ex - eyeW - 0.05, eyeY + 0.18);
        ctx.quadraticCurveTo(ex, eyeY - eyeH - 0.05, ex + eyeW + 0.05, eyeY + 0.18);
        ctx.strokeStyle = '#0b1120';
        ctx.lineWidth = isFemale || avatar.eyeStyle === 'dreamy' ? 1.7 : 1.25;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(ex - eyeW * 0.72, eyeY + 1.4);
        ctx.quadraticCurveTo(ex, eyeY + 2.25, ex + eyeW * 0.72, eyeY + 1.4);
        ctx.strokeStyle = rgba(skinShadow, 0.56);
        ctx.lineWidth = 0.62;
        ctx.stroke();

        if (isFemale) {
          ctx.beginPath();
          ctx.moveTo(ex + side * (eyeW * 0.78), eyeY - 0.4);
          ctx.quadraticCurveTo(ex + side * (eyeW + 0.8), eyeY - 1.15, ex + side * (eyeW + 1.55), eyeY - 2.05);
          ctx.moveTo(ex + side * (eyeW * 0.55), eyeY - 1.65);
          ctx.lineTo(ex + side * (eyeW * 0.92), eyeY - 2.8);
          ctx.strokeStyle = '#0b1120';
          ctx.lineWidth = 1.05;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      // Sculpted layered 3D eyebrow (soft under-brow highlight + tapered arch)
      const browY = eyeY - 4.15;
      const browArch =
        avatar.browStyle === 'arched'
          ? -1.55
          : avatar.browStyle === 'bold'
          ? -0.45
          : avatar.browStyle === 'relaxed'
          ? -0.35
          : -0.88;
      const browCol = mixColor(avatar.hairColor, '#111827', 0.42);
      ctx.beginPath();
      ctx.moveTo(ex - 2.5, browY + 0.75);
      ctx.quadraticCurveTo(ex, browY + browArch + 0.65, ex + 2.5, browY + 0.9);
      ctx.strokeStyle = rgba('#ffffff', 0.16);
      ctx.lineWidth = 0.75;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ex - 2.6, browY + 0.1);
      ctx.quadraticCurveTo(ex - 0.2, browY + browArch, ex + 2.55, browY + 0.35);
      ctx.strokeStyle = browCol;
      ctx.lineWidth = avatar.browStyle === 'bold' ? 1.7 : 1.28;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Upper eyelid crease fold
    for (const side of [-1, 1]) {
      const ex = faceX + side * eyeSpacing;
      ctx.beginPath();
      ctx.arc(ex, eyeY - 1.2, 2.95, Math.PI * 1.15, Math.PI * 1.85);
      ctx.strokeStyle = rgba(skinShadow, 0.52);
      ctx.lineWidth = 0.68;
      ctx.stroke();
    }

    // Sculpted 3D nose bridge + soft lateral shadow + nostrils + philtrum + luminous tip
    const noseTipY = avatar.noseStyle === 'button' ? 2.45 : 2.85;
    ctx.beginPath();
    ctx.moveTo(faceX + facingSin * 0.35 - 0.85, -0.2);
    ctx.lineTo(faceX + facingSin * 0.6 - 1.05, noseTipY);
    ctx.strokeStyle = rgba(skinShadow, 0.32);
    ctx.lineWidth = 1.0;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(faceX + facingSin * 0.35, -0.3);
    ctx.lineTo(faceX + facingSin * 0.7, noseTipY - 0.15);
    ctx.strokeStyle = rgba(skinHighlight, 0.92);
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.fillStyle = rgba('#ffffff', 0.36);
    ctx.beginPath();
    ctx.ellipse(faceX + facingSin * 0.6, noseTipY - 0.2, 0.88, 0.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgba(skinDeepShadow, 0.42);
    ctx.beginPath();
    ctx.arc(faceX + facingSin * 0.42 - 0.78, noseTipY + 0.45, 0.38, 0, Math.PI * 2);
    ctx.arc(faceX + facingSin * 0.42 + 0.78, noseTipY + 0.45, 0.38, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(
      faceX + facingSin * 0.42,
      noseTipY + 0.3,
      avatar.noseStyle === 'defined' ? 1.28 : 1.02,
      0.14,
      Math.PI - 0.14
    );
    ctx.strokeStyle = rgba(skinDeepShadow, 0.72);
    ctx.lineWidth = 0.92;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(faceX + facingSin * 0.24, noseTipY + 1.3);
    ctx.lineTo(faceX + facingSin * 0.18, 5.8);
    ctx.strokeStyle = rgba(skinShadow, 0.3);
    ctx.lineWidth = 0.72;
    ctx.stroke();

    // Sculpted 3D Mouth & Multi-tone Lips with Cupid's Bow & Lower-Lip Shadow
    const mouthY = 7.45;
    if (activeAnim === 'laugh') {
      ctx.beginPath();
      ctx.arc(faceX, mouthY - 0.45, 3.25, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = '#9f1239';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(faceX - 2.2, mouthY - 0.45, 4.4, 1.05);
    } else if (activeAnim === 'blow_kiss') {
      ctx.beginPath();
      ctx.ellipse(faceX + facingSin * 0.75, mouthY + 0.2, 1.75, 1.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#e11d48';
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(faceX + facingSin * 0.45, mouthY - 0.1, 0.42, 0, Math.PI * 2);
      ctx.fill();
    } else if (isFemale || avatar.mouthStyle === 'glossy') {
      ctx.beginPath();
      ctx.moveTo(faceX - 3.1, mouthY);
      ctx.quadraticCurveTo(faceX - 1.3, mouthY - 1.5, faceX, mouthY - 0.78);
      ctx.quadraticCurveTo(faceX + 1.3, mouthY - 1.5, faceX + 3.1, mouthY);
      ctx.quadraticCurveTo(faceX, mouthY + 2.35, faceX - 3.1, mouthY);
      ctx.closePath();
      const lipGrad = ctx.createLinearGradient(faceX, mouthY - 1.5, faceX, mouthY + 2.35);
      lipGrad.addColorStop(0, avatar.mouthStyle === 'glossy' ? '#881337' : '#9f1239');
      lipGrad.addColorStop(0.45, '#e11d48');
      lipGrad.addColorStop(1, avatar.mouthStyle === 'glossy' ? '#fb7185' : '#f43f5e');
      ctx.fillStyle = lipGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(faceX - 2.45, mouthY);
      ctx.quadraticCurveTo(faceX, mouthY + 0.32, faceX + 2.45, mouthY);
      ctx.strokeStyle = 'rgba(69, 10, 10, 0.38)';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(faceX - 0.3, mouthY + 0.65, 1.15, 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (avatar.mouthStyle === 'smirk') {
      ctx.beginPath();
      ctx.moveTo(faceX - 2.2, mouthY);
      ctx.quadraticCurveTo(faceX + 0.95, mouthY + 0.65, faceX + 2.9, mouthY - 1.05);
      ctx.strokeStyle = mixColor(skinDeepShadow, '#7c2d12', 0.58);
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      ctx.stroke();
    } else {
      const naturalLip = mixColor(skinSubsurface, '#9a3412', 0.48);
      ctx.beginPath();
      ctx.moveTo(faceX - 2.65, mouthY - 0.18);
      ctx.quadraticCurveTo(faceX, mouthY + 1.75, faceX + 2.65, mouthY - 0.18);
      ctx.quadraticCurveTo(faceX, mouthY + 0.55, faceX - 2.65, mouthY - 0.18);
      ctx.fillStyle = rgba(naturalLip, 0.55);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(faceX - 2.7, mouthY - 0.25);
      ctx.quadraticCurveTo(faceX, mouthY + 1.35, faceX + 2.7, mouthY - 0.25);
      ctx.strokeStyle = mixColor(skinDeepShadow, '#7c2d12', 0.58);
      ctx.lineWidth = 1.15;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    if (avatar.maskStyle === 'noir') {
      ctx.beginPath();
      ctx.roundRect(faceX - 7.2, 4.0, 14.4, 8.8, 3.8);
      ctx.fillStyle = '#111827';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 0.85;
      ctx.stroke();
    } else if (avatar.maskStyle === 'masquerade') {
      ctx.beginPath();
      ctx.roundRect(faceX - 9.6, -3.2, 19.2, 5.2, 2.8);
      ctx.fillStyle = '#f5c451';
      ctx.fill();
    }

    if (avatar.eyewearStyle !== 'none') {
      ctx.save();
      ctx.strokeStyle = avatar.eyewearColor || '#f5c451';
      ctx.lineWidth = 1.2;
      if (avatar.eyewearStyle === 'visor') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.beginPath();
        ctx.roundRect(faceX - 9.6, -3.2, 19.2, 5.2, 2.4);
        ctx.fill();
        ctx.stroke();
      } else if (avatar.eyewearStyle === 'monocle') {
        ctx.beginPath();
        ctx.arc(faceX + eyeSpacing, eyeY, 3.55, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
        ctx.fill();
        ctx.stroke();
      } else {
        for (const side of [-1, 1]) {
          ctx.beginPath();
          if (avatar.eyewearStyle === 'round') {
            ctx.arc(faceX + side * eyeSpacing, eyeY, 3.45, 0, Math.PI * 2);
          } else {
            ctx.roundRect(faceX + side * eyeSpacing - 3.7, eyeY - 2.7, 7.4, 5.1, 1.6);
          }
          ctx.fillStyle =
            avatar.eyewearStyle === 'wayfarer'
              ? 'rgba(15, 23, 42, 0.82)'
              : 'rgba(15, 23, 42, 0.45)';
          ctx.fill();
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(faceX - 1.2, eyeY - 1);
        ctx.lineTo(faceX + 1.2, eyeY - 1);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // FULL 360-DEGREE VOLUMETRIC HAIR (COMPLETE OCCIPITAL & NAPE COVERAGE FROM BEHIND)
  const hCol = avatar.hairColor || '#191c24';
  const hLight = shadeColor(hCol, 28);
  const hMid = shadeColor(hCol, 8);
  const hDeep = shadeColor(hCol, -28);
  const hairGrad = ctx.createLinearGradient(-headRx, -headRy - 8, headRx, headRy + 10);
  hairGrad.addColorStop(0, hLight);
  hairGrad.addColorStop(0.42, hCol);
  hairGrad.addColorStop(0.75, hMid);
  hairGrad.addColorStop(1, hDeep);
  ctx.fillStyle = hairGrad;

  const hairSway = isMoving ? Math.sin(walkCycle) * 1.4 : Math.sin(timeSec * 1.6) * 0.4;

  if (isBack) {
    // BACK VIEW: Cover the ENTIRE back cranium and nape so zero bald scalp ever shows
    if (avatar.hairStyle === 'buzz_fade') {
      ctx.beginPath();
      ctx.moveTo(-headRx - 0.3, -1);
      ctx.bezierCurveTo(-headRx - 0.5, -headRy * 1.1, headRx + 0.5, -headRy * 1.1, headRx + 0.3, -1);
      ctx.quadraticCurveTo(headRx * 0.85, headRy * 0.65, 0, headRy * 0.62);
      ctx.quadraticCurveTo(-headRx * 0.85, headRy * 0.65, -headRx - 0.3, -1);
      ctx.closePath();
      ctx.fill();
    } else if (
      avatar.hairStyle === 'modern_crop' ||
      avatar.hairStyle === 'side_sweep' ||
      avatar.hairStyle === 'slick_back' ||
      avatar.hairStyle === 'curly_fade'
    ) {
      // Full tapered barber back coverage down to clean nape hairline
      ctx.beginPath();
      ctx.moveTo(-headRx - 1.0, 0);
      ctx.bezierCurveTo(-headRx - 1.5, -headRy - 6.5, headRx + 1.5, -headRy - 6.5, headRx + 1.0, 0);
      ctx.quadraticCurveTo(headRx * 0.82, headRy * 0.78, 0, headRy * 0.82);
      ctx.quadraticCurveTo(-headRx * 0.82, headRy * 0.78, -headRx - 1.0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.85;
      ctx.stroke();

      if (avatar.hairStyle === 'curly_fade') {
        for (let i = -3; i <= 3; i++) {
          ctx.beginPath();
          ctx.arc(i * 3.5, -headRy * 0.72 + Math.abs(i) * 0.9, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = rgba(hDeep, 0.42);
          ctx.lineWidth = 0.75;
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = rgba(hDeep, 0.38);
        ctx.lineWidth = 0.75;
        for (const sx of [-0.55, -0.2, 0.18, 0.55]) {
          ctx.beginPath();
          ctx.moveTo(headRx * sx, -headRy * 0.9);
          ctx.quadraticCurveTo(headRx * sx * 0.9, 0, headRx * sx * 0.55, headRy * 0.72);
          ctx.stroke();
        }
      }
      // Crown silk sheen
      ctx.beginPath();
      ctx.arc(0, -headRy * 0.38, headRx * 0.68, Math.PI * 1.15, Math.PI * 1.85);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (avatar.hairStyle === 'high_ponytail') {
      // Full brushed-up cranial dome & nape (zero bare skin on back of head!)
      ctx.beginPath();
      ctx.moveTo(-headRx - 1.2, 0);
      ctx.bezierCurveTo(-headRx - 1.6, -headRy - 6, headRx + 1.6, -headRy - 6, headRx + 1.2, 0);
      ctx.bezierCurveTo(headRx * 0.95, headRy * 0.78, headRx * 0.45, headRy * 0.98, 0, headRy * 0.96);
      ctx.bezierCurveTo(-headRx * 0.45, headRy * 0.98, -headRx * 0.95, headRy * 0.78, -headRx - 1.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.88;
      ctx.stroke();

      // Upward-brushed tension strands converging to ponytail tie
      const tieX = -lookShiftX * 0.25;
      const tieY = -headRy * 0.46;
      ctx.strokeStyle = rgba(hDeep, 0.42);
      ctx.lineWidth = 0.75;
      for (const sx of [-0.65, -0.3, 0, 0.3, 0.65]) {
        ctx.beginPath();
        ctx.moveTo(headRx * sx * 0.72, headRy * 0.86);
        ctx.quadraticCurveTo(headRx * sx * 0.45, 2, tieX, tieY);
        ctx.stroke();
      }

      // Metallic gold ponytail ring
      ctx.fillStyle = '#f5c451';
      ctx.beginPath();
      ctx.ellipse(tieX, tieY, 3.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // Full cascading ponytail flowing down the back over neck & shoulders
      const tailLen = faceOnly ? 16 : 36;
      const tailGrad = ctx.createLinearGradient(tieX, tieY, tieX + hairSway, tieY + tailLen);
      tailGrad.addColorStop(0, hLight);
      tailGrad.addColorStop(0.35, hCol);
      tailGrad.addColorStop(1, hDeep);
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(tieX - 2.6, tieY + 0.5);
      ctx.bezierCurveTo(
        tieX - 8.8,
        tieY + tailLen * 0.28,
        tieX - 7.8 + hairSway,
        tieY + tailLen * 0.75,
        tieX + hairSway,
        tieY + tailLen
      );
      ctx.bezierCurveTo(
        tieX + 7.8 + hairSway,
        tieY + tailLen * 0.75,
        tieX + 8.8,
        tieY + tailLen * 0.28,
        tieX + 2.6,
        tieY + 0.5
      );
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Specular wave sheen along the cascading ponytail
      ctx.beginPath();
      ctx.moveTo(tieX - 3.2, tieY + tailLen * 0.24);
      ctx.quadraticCurveTo(tieX + hairSway * 0.3, tieY + tailLen * 0.32, tieX + 3.2, tieY + tailLen * 0.24);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (avatar.hairStyle === 'space_buns') {
      // Full back-of-head brushed hair from nape up to the twin buns
      ctx.beginPath();
      ctx.moveTo(-headRx - 1.1, 0);
      ctx.bezierCurveTo(-headRx - 1.5, -headRy - 4, headRx + 1.5, -headRy - 4, headRx + 1.1, 0);
      ctx.bezierCurveTo(headRx * 0.94, headRy * 0.76, headRx * 0.42, headRy * 0.96, 0, headRy * 0.94);
      ctx.bezierCurveTo(-headRx * 0.42, headRy * 0.96, -headRx * 0.94, headRy * 0.76, -headRx - 1.1, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.88;
      ctx.stroke();

      // Center vertical part + upward strand lines
      ctx.strokeStyle = rgba(hDeep, 0.48);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, -headRy * 0.7);
      ctx.lineTo(0, headRy * 0.88);
      ctx.stroke();

      // Twin sculpted spiral buns
      for (const side of [-1, 1]) {
        const bx = side * (headRx * 0.76);
        const by = -headRy * 0.82;
        ctx.fillStyle = hairGrad;
        ctx.beginPath();
        ctx.arc(bx, by, 5.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = outlineDark;
        ctx.lineWidth = 0.9;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0.3, Math.PI * 1.6);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    } else {
      // FULL BACK DRAPE FOR long_waves, sleek_bob, braid_crown, wolf_cut, messy_fringe
      const isShortBack = avatar.hairStyle === 'messy_fringe';
      const isBob = avatar.hairStyle === 'sleek_bob';
      const isWolf = avatar.hairStyle === 'wolf_cut';
      const drapeBot = faceOnly
        ? headRy + 4
        : isShortBack
        ? headRy + 2
        : isBob
        ? headRy + 12.5
        : isWolf
        ? headRy + 22
        : headRy + 32;
      const midW = isShortBack ? headRx + 1.4 : isBob ? headRx + 3.2 : headRx + 4.4;
      const botW = isShortBack ? headRx * 0.7 : isBob ? headRx * 0.95 : headRx * 1.12;

      const fullBackGrad = ctx.createLinearGradient(0, -headRy - 6, 0, drapeBot);
      fullBackGrad.addColorStop(0, hLight);
      fullBackGrad.addColorStop(0.26, hCol);
      fullBackGrad.addColorStop(0.68, hMid);
      fullBackGrad.addColorStop(1, hDeep);
      ctx.fillStyle = fullBackGrad;

      ctx.beginPath();
      ctx.moveTo(-headRx - 1.5, -3);
      ctx.bezierCurveTo(-headRx - 2.2, -headRy - 8.5, headRx + 2.2, -headRy - 8.5, headRx + 1.5, -3);
      ctx.bezierCurveTo(
        midW,
        drapeBot * 0.38,
        botW + hairSway * 0.5,
        drapeBot * 0.78,
        botW * 0.65 + hairSway,
        drapeBot * 0.95
      );
      if (isBob) {
        ctx.quadraticCurveTo(hairSway * 0.4, drapeBot + 2.5, -botW * 0.65 + hairSway, drapeBot * 0.95);
      } else {
        // Soft natural wavy layered hem
        ctx.quadraticCurveTo(botW * 0.25 + hairSway, drapeBot + 3.2, hairSway * 0.6, drapeBot * 0.92);
        ctx.quadraticCurveTo(-botW * 0.25 + hairSway, drapeBot + 3.2, -botW * 0.65 + hairSway, drapeBot * 0.95);
      }
      ctx.bezierCurveTo(
        -botW + hairSway * 0.5,
        drapeBot * 0.78,
        -midW,
        drapeBot * 0.38,
        -headRx - 1.5,
        -3
      );
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Natural layered strands + soft wave curves down the back
      ctx.strokeStyle = rgba(hDeep, 0.36);
      ctx.lineWidth = 0.85;
      for (const sx of [-0.62, -0.28, 0.04, 0.32, 0.64]) {
        ctx.beginPath();
        ctx.moveTo(headRx * sx, -headRy * 0.85);
        ctx.bezierCurveTo(
          headRx * sx * 1.15,
          drapeBot * 0.25,
          headRx * sx * 0.92 + hairSway * 0.5,
          drapeBot * 0.62,
          headRx * sx * 0.8 + hairSway,
          drapeBot * 0.9
        );
        ctx.stroke();
      }

      // Dual glossy anisotropic silk sheen highlights (crown + mid-back curve)
      ctx.beginPath();
      ctx.arc(0, -headRy * 0.35, headRx * 0.76, Math.PI * 1.15, Math.PI * 1.82);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.stroke();

      if (!isShortBack) {
        ctx.beginPath();
        ctx.moveTo(-headRx * 0.75, drapeBot * 0.36);
        ctx.quadraticCurveTo(hairSway * 0.3, drapeBot * 0.48, headRx * 0.75, drapeBot * 0.36);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1.65;
        ctx.stroke();
      }

      // Woven herringbone crown braid visible across the back on braid_crown
      if (avatar.hairStyle === 'braid_crown') {
        ctx.beginPath();
        ctx.arc(0, -headRy * 0.22, headRx * 0.92, Math.PI * 1.06, Math.PI * 1.94);
        ctx.strokeStyle = shadeColor(hCol, 22);
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.strokeStyle = rgba(hDeep, 0.55);
        ctx.lineWidth = 0.9;
        for (let b = -4; b <= 4; b++) {
          ctx.beginPath();
          ctx.moveTo(b * 2.2 - 1, -headRy * 0.85 + Math.abs(b) * 0.45);
          ctx.lineTo(b * 2.2 + 1.2, -headRy * 0.65 + Math.abs(b) * 0.45);
          ctx.stroke();
        }
      }
    }
  } else {
    // FRONT & 3/4 VIEW HAIR
    // Rear-side occipital filler behind the far ear so 3/4 profile angles have zero bald gaps
    const isFemaleOrLong =
      isFemale ||
      avatar.hairStyle === 'long_waves' ||
      avatar.hairStyle === 'sleek_bob' ||
      avatar.hairStyle === 'braid_crown' ||
      avatar.hairStyle === 'wolf_cut' ||
      avatar.hairStyle === 'messy_fringe';
    if (Math.abs(facingSin) > 0.2 && avatar.hairStyle !== 'buzz_fade') {
      const rearSide: -1 | 1 = facingSin >= 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(rearSide * (headRx * 0.3), -headRy * 0.9);
      ctx.bezierCurveTo(
        rearSide * (headRx + 2.2),
        -headRy * 0.4,
        rearSide * (headRx + 2.4),
        headRy * (isFemaleOrLong ? 0.88 : 0.56),
        rearSide * (headRx * 0.35),
        headRy * (isFemaleOrLong ? 0.85 : 0.58)
      );
      ctx.closePath();
      ctx.fillStyle = shadeColor(hCol, -18);
      ctx.fill();
    }

    if (avatar.hairStyle === 'buzz_fade') {
      ctx.beginPath();
      ctx.arc(0, -2.5, headRx + 0.35, Math.PI, 0);
      ctx.fill();
    } else if (avatar.hairStyle === 'space_buns') {
      ctx.beginPath();
      ctx.arc(-headRx * 0.78, -headRy * 0.85, 5.9, 0, Math.PI * 2);
      ctx.arc(headRx * 0.78, -headRy * 0.85, 5.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.88;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-headRx - 1.1, -2);
      ctx.bezierCurveTo(-headRx - 1.5, -headRy - 4, headRx + 1.5, -headRy - 4, headRx + 1.1, -2);
      ctx.quadraticCurveTo(lookShiftX + 4, -8.8, lookShiftX, -5.5);
      ctx.quadraticCurveTo(lookShiftX - 4, -8.8, -headRx - 1.1, -2);
      ctx.closePath();
      ctx.fill();
    } else if (avatar.hairStyle === 'high_ponytail') {
      ctx.beginPath();
      ctx.ellipse(-lookShiftX * 0.75 - 5.5, -headRy * 0.78, 5.2, 8.8, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.85;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-headRx - 1.1, -2);
      ctx.bezierCurveTo(-headRx - 1.5, -headRy - 4.5, headRx + 1.5, -headRy - 4.5, headRx + 1.1, -2);
      ctx.quadraticCurveTo(lookShiftX + 4.2, -9.2, lookShiftX, -6.2);
      ctx.quadraticCurveTo(lookShiftX - 4.2, -9.2, -headRx - 1.1, -2);
      ctx.closePath();
      ctx.fill();
    } else if (avatar.hairStyle === 'curly_fade') {
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(i * 3.55, -headRy * 0.74 + Math.abs(i) * 0.75, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rgba(hDeep, 0.35);
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }
    } else {
      // Sculpted crown & natural parted bangs
      ctx.beginPath();
      ctx.moveTo(-headRx - 1.2, -2);
      ctx.bezierCurveTo(-headRx - 1.8, -headRy - 8.2, headRx + 1.8, -headRy - 8.2, headRx + 1.2, -2);
      if (avatar.hairStyle === 'slick_back') {
        ctx.quadraticCurveTo(lookShiftX, -11.4, -headRx - 1.2, -2);
      } else {
        ctx.quadraticCurveTo(lookShiftX + 5.2, -8.5, lookShiftX + 1.8, -5.6);
        ctx.quadraticCurveTo(lookShiftX - 4.5, -10.5, -headRx - 1.2, -2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = outlineDark;
      ctx.lineWidth = 0.88;
      ctx.stroke();

      // Silky anisotropic crown sheen + subtle parting strands
      ctx.beginPath();
      ctx.arc(0, -headRy * 0.4, headRx * 0.72, Math.PI * 1.15, Math.PI * 1.68);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 1.85;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.strokeStyle = rgba(hDeep, 0.36);
      ctx.lineWidth = 0.75;
      for (const sx of [-0.52, -0.15, 0.22, 0.56]) {
        ctx.beginPath();
        ctx.moveTo(headRx * sx, -headRy * 0.96);
        ctx.quadraticCurveTo(headRx * sx * 1.06, -headRy * 0.6, headRx * sx * 0.88, -4.5);
        ctx.stroke();
      }

      // Face-framing side waves / Parisian bob panels
      if (
        avatar.hairStyle === 'long_waves' ||
        avatar.hairStyle === 'braid_crown' ||
        avatar.hairStyle === 'wolf_cut' ||
        avatar.hairStyle === 'sleek_bob'
      ) {
        const lockDrop = avatar.hairStyle === 'sleek_bob' ? 14.5 : 22.5;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * (headRx - 0.8), -2.5);
          ctx.quadraticCurveTo(
            side * (headRx + 3.8),
            lockDrop * 0.45,
            side * (headRx - 1.2) + hairSway * 0.4,
            lockDrop
          );
          ctx.quadraticCurveTo(
            side * (headRx - 4.0),
            lockDrop * 0.5,
            side * (headRx - 2.6),
            -1.2
          );
          ctx.closePath();
          ctx.fillStyle = hairGrad;
          ctx.fill();
          ctx.strokeStyle = rgba(outlineDark, 0.45);
          ctx.lineWidth = 0.65;
          ctx.stroke();
        }
      }
    }
  }

  // Headwear & Accessories
  if (avatar.hatStyle !== 'none') {
    const hatCol = avatar.hatColor || '#1e3a8a';
    if (avatar.hatStyle === 'crown' || avatar.hatStyle === 'tiara') {
      ctx.beginPath();
      ctx.moveTo(-8.4, -headRy + 1);
      ctx.lineTo(-9.4, -headRy - 8);
      ctx.lineTo(-3.8, -headRy - 3);
      ctx.lineTo(0, -headRy - 11);
      ctx.lineTo(3.8, -headRy - 3);
      ctx.lineTo(9.4, -headRy - 8);
      ctx.lineTo(8.4, -headRy + 1);
      ctx.closePath();
      ctx.fillStyle = avatar.hatStyle === 'tiara' ? '#e2e8f0' : '#f5c451';
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 0.95;
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, -headRy - 3.5, 1.65, 0, Math.PI * 2);
      ctx.fill();
    } else if (avatar.hatStyle === 'cap') {
      ctx.beginPath();
      ctx.arc(0, -headRy * 0.55, headRx + 1.6, Math.PI, 0);
      ctx.fillStyle = hatCol;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(lookShiftX * 0.9, -headRy * 0.55, 12.2, 3.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(hatCol, -18);
      ctx.fill();
    } else if (avatar.hatStyle === 'fedora') {
      ctx.beginPath();
      ctx.ellipse(0, -headRy * 0.55, headRx + 6.4, 3.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = hatCol;
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-9.4, -headRy - 6, 18.8, 10.6, 4);
      ctx.fill();
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(-9.4, -headRy + 1, 18.8, 1.9);
    } else if (avatar.hatStyle === 'headphones') {
      ctx.beginPath();
      ctx.arc(0, -2, headRx + 2.2, Math.PI, 0);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.0;
      ctx.stroke();
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * (headRx + 1.3), 1, 3.2, 5.6, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(0, -headRy * 0.68, headRx + 2.2, 8.5, avatar.hatStyle === 'beret' ? -0.18 : 0, Math.PI, 0);
      ctx.fillStyle = hatCol;
      ctx.fill();
    }
  }

  ctx.restore();

  if (activeAnim === 'love' || activeAnim === 'blow_kiss') {
    const lift1 = (timeSec * 24) % 20;
    const lift2 = ((timeSec * 24) + 10) % 20;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fb7185';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('♥', activeAnim === 'blow_kiss' ? 16 * (facingSin >= 0 ? 1 : -1) : 13, shoulderY - 18 - lift1);
    ctx.fillStyle = '#fda4af';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('♥', activeAnim === 'blow_kiss' ? 8 * (facingSin >= 0 ? 1 : -1) : -12, shoulderY - 14 - lift2);
  } else if (activeAnim === 'pose_glam') {
    const pulse = 0.65 + 0.35 * Math.sin(timeSec * 4.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba('#f5c451', pulse);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('✦', -15, shoulderY - 22);
    ctx.fillStyle = rgba('#fde68a', 1 - pulse * 0.35);
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('✦', 16, shoulderY - 14);
  } else if (activeAnim === 'toast') {
    const pulse = 0.65 + 0.35 * Math.sin(timeSec * 5.2);
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba('#fbbf24', pulse);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('✦', 18 * (facingSin >= 0 ? 1 : -1), shoulderY - 20);
  }

  ctx.restore();
}