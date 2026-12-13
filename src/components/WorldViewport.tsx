import React, { useEffect, useRef, useState } from 'react';
import { LocateFixed, ZoomIn, ZoomOut } from 'lucide-react';
import { getFurniCatalogItem } from '../data/furni150';
import { drawIsometricAvatar } from '../game/isoAvatarRenderer';
import { drawIsometricFurni } from '../game/isoFurniRenderer';
import {
  drawIsoDiamond,
  ELEV_PX,
  screenToWorld,
  worldToScreen,
} from '../game/isoMath';
import { drawIsometricRoom } from '../game/isoRoomRenderer';
import {
  canPlaceFurni,
  findFurniAtTile,
  findNearestWalkableTile,
  findPathAStar,
  getFurniFootprint,
  isFurniSittable,
} from '../game/roomNavigation';
import type {
  FurniCatalogItem,
  PlacedFurni,
  PlayerState,
  RoomFullState,
} from '../types/game';

interface WorldViewportProps {
  room: RoomFullState;
  selfId: string;
  selectedPlayerId: string | null;
  selectedFurniId: string | null;
  placingItem: FurniCatalogItem | null;
  placingRot: 0 | 90 | 180 | 270;
  movingFurni: PlacedFurni | null;
  movingRot: 0 | 90 | 180 | 270;
  onMoveTile: (x: number, z: number, sitFurniId?: string) => void;
  onSelectPlayer: (player: PlayerState | null) => void;
  onSelectFurni: (furni: PlacedFurni | null) => void;
  onPlaceFurniAt: (x: number, z: number) => void;
  onMoveFurniAt: (x: number, z: number) => void;
  onToggleFurni: (furniId: string) => void;
  onRotatePlacing: () => void;
  onCancelPlacing: () => void;
  onRotateMoving: () => void;
  onCancelMoving: () => void;
  onStartMoveSelected?: () => void;
}

interface RenderInterp {
  x: number;
  z: number;
  dir: number;
  moving: boolean;
  running: boolean;
}

export const WorldViewport: React.FC<WorldViewportProps> = ({
  room,
  selfId,
  selectedPlayerId,
  selectedFurniId,
  placingItem,
  placingRot,
  movingFurni,
  movingRot,
  onMoveTile,
  onSelectPlayer,
  onSelectFurni,
  onPlaceFurniAt,
  onMoveFurniAt,
  onToggleFurni,
  onRotatePlacing,
  onCancelPlacing,
  onRotateMoving,
  onCancelMoving,
  onStartMoveSelected,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1.18);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const hoverTileRef = useRef<{ x: number; z: number } | null>(null);
  const hoverFurniIdRef = useRef<string | null>(null);
  const activePathRef = useRef<Array<{ x: number; z: number }>>([]);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });
  const interpRef = useRef<Map<string, RenderInterp>>(new Map());
  const screenHitPlayersRef = useRef<
    Array<{ player: PlayerState; cx: number; topY: number; botY: number }>
  >([]);

  useEffect(() => {
    setPan({ x: 0, y: 0 });
    activePathRef.current = [];
  }, [room.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        if (placingItem) {
          onCancelPlacing();
          return;
        }
        if (movingFurni) {
          onCancelMoving();
          return;
        }
      }
      if (e.key === 'r' || e.key === 'R') {
        if (placingItem) {
          e.preventDefault();
          onRotatePlacing();
          return;
        }
        if (movingFurni) {
          e.preventDefault();
          onRotateMoving();
          return;
        }
      }
      if ((e.key === 'm' || e.key === 'M') && !placingItem && !movingFurni && selectedFurniId && onStartMoveSelected) {
        e.preventDefault();
        onStartMoveSelected();
        return;
      }

      const self = room.players.find((p) => p.id === selfId);
      if (!self) return;

      let dx = 0;
      let dz = 0;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dz = -1;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dz = 1;
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dx = -1;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dx = 1;

      if (dx !== 0 || dz !== 0) {
        e.preventDefault();
        const nx = Math.max(0, Math.min(room.width - 1, Math.round(self.x) + dx));
        const nz = Math.max(0, Math.min(room.depth - 1, Math.round(self.z) + dz));
        onMoveTile(nx, nz);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    room,
    selfId,
    selectedFurniId,
    placingItem,
    movingFurni,
    onMoveTile,
    onRotatePlacing,
    onCancelPlacing,
    onRotateMoving,
    onCancelMoving,
    onStartMoveSelected,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const startMs = performance.now();
    let prevMs = startMs;

    const renderFrame = (nowMs: number) => {
      const dt = Math.min(0.05, (nowMs - prevMs) / 1000);
      prevMs = nowMs;
      const t = (nowMs - startMs) / 1000;

      const dpr = window.devicePixelRatio || 1;
      const cw = canvas.clientWidth || 1024;
      const ch = canvas.clientHeight || 640;

      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }

      const originX = cw * 0.5 + pan.x - (room.width - room.depth) * 14 * zoom;
      const originY = ch * 0.3 + pan.y;

      ctx.save();
      ctx.scale(dpr, dpr);

      const themeBackdrop: Record<string, [string, string, string]> = {
        vip: ['#020204', '#06050a', '#0c0914'],
        theater: ['#020204', '#070406', '#10070c'],
        cafe: ['#020204', '#060504', '#0e0b08'],
        library: ['#020204', '#060504', '#0e0b08'],
        garden: ['#020204', '#040705', '#080e0a'],
        pool: ['#020204', '#04060a', '#080c14'],
        terrace: ['#020204', '#04060a', '#080c14'],
      };
      const [bg0, bg1, bg2] = themeBackdrop[room.theme] ?? ['#020204', '#050609', '#0a0c12'];

      const bg = ctx.createLinearGradient(0, 0, 0, ch);
      bg.addColorStop(0, bg0);
      bg.addColorStop(0.55, bg1);
      bg.addColorStop(1, bg2);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);

      // 1. Isometric Room Architecture
      drawIsometricRoom(
        ctx,
        room.width,
        room.depth,
        room.theme,
        originX,
        originY,
        zoom,
        t,
        room.floorStyle,
        room.wallStyle
      );

      // 2. Active Walking Path Breadcrumbs & Destination Ring
      const selfPlayer = room.players.find((p) => p.id === selfId);
      if (selfPlayer && activePathRef.current.length > 0) {
        const dest = activePathRef.current[activePathRef.current.length - 1];
        if (Math.hypot(selfPlayer.x - dest.x, selfPlayer.z - dest.z) < 0.2) {
          activePathRef.current = [];
        } else {
          for (let i = 0; i < activePathRef.current.length; i++) {
            const node = activePathRef.current[i];
            const pt = worldToScreen(node.x + 0.5, node.z + 0.5, 0.02, originX, originY, zoom);
            if (i === activePathRef.current.length - 1) {
              const pulse = 1 + 0.16 * Math.sin(t * 7);
              ctx.beginPath();
              ctx.ellipse(pt.x, pt.y, 14 * zoom * pulse, 7 * zoom * pulse, 0, 0, Math.PI * 2);
              ctx.strokeStyle = '#f5c451';
              ctx.lineWidth = Math.max(1.4, 2 * zoom);
              ctx.stroke();
            } else {
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, 2.5 * zoom, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
              ctx.fill();
            }
          }
        }
      }

      // 3. Hovered Tile Indicator
      const ht = hoverTileRef.current;
      const movingItem = movingFurni ? getFurniCatalogItem(movingFurni.itemId) : undefined;
      const previewItem = placingItem || movingItem;
      const previewRot = placingItem ? placingRot : movingRot;
      const previewIgnoreId = movingFurni ? movingFurni.id : undefined;

      if (ht && ht.x >= 0 && ht.z >= 0 && ht.x < room.width && ht.z < room.depth) {
        if (previewItem) {
          const valid = canPlaceFurni(
            ht.x,
            ht.z,
            previewItem.w,
            previewItem.d,
            previewRot,
            previewItem.walkable,
            room,
            room.players,
            previewIgnoreId
          );
          const rw = previewRot === 90 || previewRot === 270 ? previewItem.d : previewItem.w;
          const rd = previewRot === 90 || previewRot === 270 ? previewItem.w : previewItem.d;
          drawIsoDiamond(
            ctx,
            ht.x,
            ht.z,
            rw,
            rd,
            0.015,
            originX,
            originY,
            zoom,
            valid ? 'rgba(16, 185, 129, 0.28)' : 'rgba(239, 68, 68, 0.30)',
            valid ? '#34d399' : '#f87171',
            2.2
          );
        } else {
          drawIsoDiamond(
            ctx,
            ht.x,
            ht.z,
            1,
            1,
            0.01,
            originX,
            originY,
            zoom,
            'rgba(56, 189, 248, 0.16)',
            'rgba(245, 196, 81, 0.65)',
            1.4
          );
        }
      }

      // 4. Floor Rugs
      for (const f of room.furni) {
        const item = getFurniCatalogItem(f.itemId);
        if (!item || item.type !== 'rug') continue;
        drawIsometricFurni({
          ctx,
          item,
          placed: f,
          originX,
          originY,
          zoom,
          timeSec: t,
          isSelected: selectedFurniId === f.id,
          isMovingSource: movingFurni?.id === f.id,
        });
      }

      // 5. Depth-sorted Furni & Players
      type DrawEntity =
        | { kind: 'furni'; depth: number; f: PlacedFurni; item: FurniCatalogItem }
        | {
            kind: 'player';
            depth: number;
            p: PlayerState;
            rx: number;
            rz: number;
            rdir: number;
            moving: boolean;
            running: boolean;
          };

      const drawList: DrawEntity[] = [];

      for (const f of room.furni) {
        const item = getFurniCatalogItem(f.itemId);
        if (!item || item.type === 'rug') continue;
        const rotated = f.rot === 90 || f.rot === 270;
        const fw = rotated ? item.d : item.w;
        const fd = rotated ? item.w : item.d;
        drawList.push({
          kind: 'furni',
          depth: f.x + fw * 0.5 + (f.z + fd * 0.5),
          f,
          item,
        });
      }

      const seenIds = new Set<string>();
      for (const p of room.players) {
        seenIds.add(p.id);
        let st = interpRef.current.get(p.id);
        if (!st) {
          st = { x: p.x, z: p.z, dir: p.dir ?? 22, moving: false, running: false };
          interpRef.current.set(p.id, st);
        }

        const dx = p.x - st.x;
        const dz = p.z - st.z;
        const dist = Math.hypot(dx, dz);
        const remTarget = Math.hypot(p.targetX - st.x, p.targetZ - st.z);
        const isFastRun = remTarget > 2.3;
        const baseSpeed = isFastRun ? 5.8 : 4.2;
        // Smooth ease-out deceleration as avatar approaches destination
        const speed = dist < 0.45 ? baseSpeed * (0.44 + dist * 1.24) : baseSpeed;

        if (dist > 0.015 && dist < 6) {
          const moveStep = Math.min(dist, speed * Math.max(0.016, dt));
          st.x += (dx / dist) * moveStep;
          st.z += (dz / dist) * moveStep;
          st.moving = true;
          st.running = isFastRun;
        } else {
          st.x = p.x;
          st.z = p.z;
          st.moving = false;
          st.running = false;
        }

        // Smooth shortest-arc rotation interpolation
        const targetDir = p.dir ?? 22;
        const diff = ((((targetDir - st.dir) % 360) + 540) % 360) - 180;
        st.dir += diff * 0.3;

        let playerDepth = st.x + 0.5 + (st.z + 0.5) + 0.05;
        if (p.isSitting) {
          const sitFurni =
            (p.sittingFurniId && room.furni.find((f) => f.id === p.sittingFurniId)) ||
            findFurniAtTile(Math.round(st.x), Math.round(st.z), room.furni);
          if (sitFurni) {
            const sitItem = getFurniCatalogItem(sitFurni.itemId);
            const rotated = sitFurni.rot === 90 || sitFurni.rot === 270;
            const sfw = sitItem ? (rotated ? sitItem.d : sitItem.w) : 1;
            const sfd = sitItem ? (rotated ? sitItem.w : sitItem.d) : 1;
            const sitFurniDepth = sitFurni.x + sfw * 0.5 + (sitFurni.z + sfd * 0.5);
            playerDepth = Math.max(playerDepth, sitFurniDepth + 0.18);
          }
        }

        drawList.push({
          kind: 'player',
          depth: playerDepth,
          p,
          rx: st.x,
          rz: st.z,
          rdir: st.dir,
          moving: st.moving,
          running: st.running,
        });
      }
      for (const id of interpRef.current.keys()) {
        if (!seenIds.has(id)) interpRef.current.delete(id);
      }

      drawList.sort((a, b) => a.depth - b.depth);

      const hitBoxes: Array<{ player: PlayerState; cx: number; topY: number; botY: number }> = [];

      for (const ent of drawList) {
        if (ent.kind === 'furni') {
          const hovered =
            hoverFurniIdRef.current !== null
              ? hoverFurniIdRef.current === ent.f.id
              : ht !== null && findFurniAtTile(ht.x, ht.z, [ent.f]) !== undefined;
          drawIsometricFurni({
            ctx,
            item: ent.item,
            placed: ent.f,
            originX,
            originY,
            zoom,
            timeSec: t,
            isHovered: hovered,
            isSelected: selectedFurniId === ent.f.id,
            isMovingSource: movingFurni?.id === ent.f.id,
          });
        } else {
          const { p, rx, rz, rdir, moving, running } = ent;
          let seatWy = 0;
          if (p.isSitting) {
            const sitFurni =
              (p.sittingFurniId && room.furni.find((f) => f.id === p.sittingFurniId)) ||
              findFurniAtTile(Math.round(rx), Math.round(rz), room.furni);
            const sitItem = sitFurni ? getFurniCatalogItem(sitFurni.itemId) : undefined;
            if (sitItem?.variant === 'barstool') seatWy = 0.65;
            else if (sitItem?.type === 'bed') seatWy = 0.5;
            else if (sitItem?.variant === 'cabana_lounger') seatWy = 0.34;
            else if (sitItem?.variant === 'jacuzzi') seatWy = 0.24;
            else seatWy = 0.42;
          }

          const screen = worldToScreen(
            rx + 0.5,
            rz + 0.5,
            seatWy,
            originX,
            originY,
            zoom
          );
          const isSelected = selectedPlayerId === p.id;
          const isSelf = p.id === selfId;

          if ((isSelected || isSelf) && !p.isSitting) {
            ctx.beginPath();
            ctx.ellipse(screen.x, screen.y + 2 * zoom, 19 * zoom, 8.5 * zoom, 0, 0, Math.PI * 2);
            ctx.strokeStyle = isSelected ? '#f5c451' : 'rgba(56, 189, 248, 0.72)';
            ctx.lineWidth = Math.max(1.4, 2 * zoom);
            ctx.stroke();
          }

          drawIsometricAvatar({
            ctx,
            avatar: p.avatar,
            cx: screen.x,
            footY: screen.y + 2 * zoom,
            scale: zoom * 0.94,
            rotDeg: rdir,
            emote: p.emote,
            isMoving: moving,
            isRunning: running,
            isSitting: p.isSitting,
            timeSec: t,
            highlightRim: isSelected || p.role === 'superadmin',
          });

          hitBoxes.push({
            player: p,
            cx: screen.x,
            topY: screen.y - (p.emote === 'lie' ? 36 : p.isSitting ? 68 : 84) * zoom,
            botY: screen.y + 22 * zoom,
          });

          ctx.save();
          ctx.font = `600 ${Math.max(10, Math.round(11 * zoom))}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          const tagText = p.isNpc ? `${p.username} · IA` : p.username;
          const textW = ctx.measureText(tagText).width;
          const badgeY = screen.y + 12 * zoom;
          ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 2;
          ctx.fillStyle = isSelected
            ? '#f5c451'
            : 'rgba(10, 12, 18, 0.92)';
          ctx.beginPath();
          ctx.roundRect(screen.x - textW * 0.5 - 8, badgeY - 9.5, textW + 16, 18, 6);
          ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.strokeStyle = isSelected
            ? '#f5c451'
            : p.role === 'superadmin'
            ? 'rgba(245, 196, 81, 0.72)'
            : p.isNpc
            ? 'rgba(56, 189, 248, 0.55)'
            : 'rgba(255, 255, 255, 0.18)';
          ctx.lineWidth = isSelected ? 1.5 : 1;
          ctx.stroke();

          ctx.fillStyle = isSelected
            ? '#050507'
            : p.role === 'superadmin'
            ? '#f5c451'
            : p.isNpc
            ? '#7dd3fc'
            : '#f8fafc';
          ctx.fillText(tagText, screen.x, badgeY + 3);
          ctx.restore();
        }
      }

      screenHitPlayersRef.current = hitBoxes;

      if (previewItem && ht && ht.x >= 0 && ht.z >= 0 && ht.x < room.width && ht.z < room.depth) {
        drawIsometricFurni({
          ctx,
          item: previewItem,
          placed: {
            x: ht.x,
            z: ht.z,
            rot: previewRot,
            state: movingFurni?.state || 'on',
          },
          originX,
          originY,
          zoom,
          timeSec: t,
          isGhost: true,
        });
      }

      interface BubbleLayout {
        hb: (typeof hitBoxes)[number];
        lines: string[];
        boxW: number;
        boxH: number;
        bx: number;
        by: number;
        lineH: number;
      }

      const activeBubbles: BubbleLayout[] = [];
      for (const hb of hitBoxes) {
        const text = hb.player.bubbleText;
        if (!text) continue;
        ctx.save();
        ctx.font = `500 ${Math.max(11, Math.round(11.5 * zoom))}px "Plus Jakarta Sans", sans-serif`;
        const maxW = 212;
        const words = text.split(' ');
        const lines: string[] = [];
        let cur = '';
        for (const w of words) {
          const next = cur ? `${cur} ${w}` : w;
          if (ctx.measureText(next).width > maxW) {
            if (cur) lines.push(cur);
            cur = w;
          } else {
            cur = next;
          }
        }
        if (cur) lines.push(cur);

        const bodyW = Math.max(...lines.map((l) => ctx.measureText(l).width), 56);
        ctx.font = `700 ${Math.max(9.5, Math.round(10 * zoom))}px "Plus Jakarta Sans", sans-serif`;
        const roleTag = hb.player.isNpc
          ? ' · IA'
          : hb.player.role === 'superadmin'
          ? ' · Director'
          : hb.player.vipClub
          ? ' · VIP'
          : '';
        const headerW = ctx.measureText(`${hb.player.username}${roleTag}`).width + 20;
        ctx.restore();

        const boxW = Math.min(maxW + 32, Math.max(bodyW + 28, headerW + 18));
        const lineH = Math.max(15, Math.round(15.5 * zoom));
        const boxH = lines.length * lineH + 34;
        const floatY = Math.sin(t * 2.2 + hb.cx * 0.035) * 1.1;
        const bx = Math.max(10, Math.min(cw - boxW - 10, hb.cx - boxW * 0.5));
        const by = Math.max(10, hb.topY - boxH - 18 + floatY);
        activeBubbles.push({ hb, lines, boxW, boxH, bx, by, lineH });
      }

      // Stagger overlapping bubbles vertically so multiple speakers stay readable
      activeBubbles.sort((a, b) => b.by - a.by);
      for (let i = 0; i < activeBubbles.length; i++) {
        for (let j = 0; j < i; j++) {
          const a = activeBubbles[i];
          const b = activeBubbles[j];
          const overlapX = a.bx < b.bx + b.boxW + 6 && a.bx + a.boxW + 6 > b.bx;
          const overlapY = a.by < b.by + b.boxH + 8 && a.by + a.boxH + 8 > b.by;
          if (overlapX && overlapY) {
            a.by = Math.max(10, b.by - a.boxH - 10);
          }
        }
      }

      const wallNowMs = Date.now();
      for (const b of activeBubbles) {
        const { hb, lines, boxW, boxH, bx, by, lineH } = b;
        const isNpc = Boolean(hb.player.isNpc);
        const isVip = hb.player.role === 'superadmin' || Boolean(hb.player.vipClub);
        const isSelfSpeaker = hb.player.id === selfId;

        const fadeAlpha =
          hb.player.bubbleExpiresAt && hb.player.bubbleExpiresAt - wallNowMs < 700
            ? Math.max(0.12, (hb.player.bubbleExpiresAt - wallNowMs) / 700)
            : 1;

        const tailX = Math.max(bx + 18, Math.min(bx + boxW - 18, hb.cx));
        const tailTipY = by + boxH + 7;
        const r = 14;

        ctx.save();
        ctx.globalAlpha = fadeAlpha;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 6;

        // Clean obsidian speech capsule
        ctx.beginPath();
        ctx.moveTo(bx + r, by);
        ctx.lineTo(bx + boxW - r, by);
        ctx.quadraticCurveTo(bx + boxW, by, bx + boxW, by + r);
        ctx.lineTo(bx + boxW, by + boxH - r);
        ctx.quadraticCurveTo(bx + boxW, by + boxH, bx + boxW - r, by + boxH);
        ctx.lineTo(tailX + 7, by + boxH);
        ctx.quadraticCurveTo(tailX + 2, by + boxH + 4, tailX, tailTipY);
        ctx.quadraticCurveTo(tailX - 2, by + boxH + 4, tailX - 7, by + boxH);
        ctx.lineTo(bx + r, by + boxH);
        ctx.quadraticCurveTo(bx, by + boxH, bx, by + boxH - r);
        ctx.lineTo(bx, by + r);
        ctx.quadraticCurveTo(bx, by, bx + r, by);
        ctx.closePath();

        ctx.fillStyle = 'rgba(10, 12, 18, 0.95)';
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = isNpc
          ? 'rgba(56, 189, 248, 0.52)'
          : isVip
          ? 'rgba(245, 196, 81, 0.55)'
          : isSelfSpeaker
          ? 'rgba(248, 250, 252, 0.32)'
          : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Subtle speaker header
        ctx.font = `700 ${Math.max(9.5, Math.round(10 * zoom))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillStyle = isNpc
          ? '#38bdf8'
          : isVip
          ? '#f5c451'
          : isSelfSpeaker
          ? '#ffffff'
          : '#94a3b8';
        const label = isNpc
          ? `${hb.player.username} · IA`
          : hb.player.role === 'superadmin'
          ? `${hb.player.username} · Director`
          : isVip
          ? `${hb.player.username} · VIP`
          : hb.player.username;
        ctx.fillText(label, bx + 13, by + 17);

        // Subtle separator line
        ctx.beginPath();
        ctx.moveTo(bx + 12, by + 23);
        ctx.lineTo(bx + boxW - 12, by + 23);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Crisp light ink body text
        ctx.font = `500 ${Math.max(11, Math.round(11.5 * zoom))}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'left';
        lines.forEach((line, idx) => {
          ctx.fillText(line, bx + 13, by + 38 + idx * lineH);
        });
        ctx.restore();
      }

      ctx.restore();
      raf = requestAnimationFrame(renderFrame);
    };

    raf = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(raf);
  }, [room, selfId, selectedPlayerId, selectedFurniId, placingItem, placingRot, movingFurni, movingRot, zoom, pan]);

  const getTileFromEvent = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const cw = canvas.clientWidth || 1024;
    const ch = canvas.clientHeight || 640;
    const originX = cw * 0.5 + pan.x - (room.width - room.depth) * 14 * zoom;
    const originY = ch * 0.3 + pan.y;

    if (!placingItem && !movingFurni) {
      // Check elevated isometric furniture bounds front-to-back so clicking cushions/backrests hits accurately
      const sortedFurni = room.furni
        .map((f) => {
          const item = getFurniCatalogItem(f.itemId);
          if (!item || item.type === 'rug') return null;
          const rotated = f.rot === 90 || f.rot === 270;
          const fw = rotated ? item.d : item.w;
          const fd = rotated ? item.w : item.d;
          const depth = f.x + fw * 0.5 + (f.z + fd * 0.5) + (item.h ?? 0.6) * 0.05;
          return { f, item, fw, fd, depth };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .sort((a, b) => b.depth - a.depth);

      for (const entry of sortedFurni) {
        const fh = Math.max(0.45, entry.item.h ?? 0.8);
        const layers = [
          Math.min(fh, 1.05),
          Math.min(fh * 0.68, 0.65),
          Math.min(fh * 0.38, 0.38),
          0.14,
          0,
        ];
        for (const wy of layers) {
          const w = screenToWorld(sx, sy + wy * ELEV_PX * zoom, originX, originY, zoom);
          if (
            w.x >= entry.f.x &&
            w.x < entry.f.x + entry.fw &&
            w.z >= entry.f.z &&
            w.z < entry.f.z + entry.fd
          ) {
            return {
              sx,
              sy,
              tx: Math.floor(w.x),
              tz: Math.floor(w.z),
              furni: entry.f,
            };
          }
        }
      }
    }

    const w = screenToWorld(sx, sy, originX, originY, zoom);
    const tx = Math.floor(w.x);
    const tz = Math.floor(w.z);
    return {
      sx,
      sy,
      tx,
      tz,
      furni: findFurniAtTile(tx, tz, room.furni),
    };
  };

  return (
    <div className="relative w-full h-full">
      <canvas
        ref={canvasRef}
        className={`w-full h-full block ${placingItem || movingFurni ? 'cursor-crosshair' : 'cursor-pointer'}`}
        onWheel={(e) => {
          const delta = e.deltaY > 0 ? -0.08 : 0.08;
          setZoom((z) => Math.max(0.7, Math.min(1.85, Number((z + delta).toFixed(2)))));
        }}
        onMouseDown={(e) => {
          dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            origX: pan.x,
            origY: pan.y,
            moved: false,
          };
        }}
        onMouseMove={(e) => {
          if (dragRef.current.active) {
            const dx = e.clientX - dragRef.current.startX;
            const dy = e.clientY - dragRef.current.startY;
            if (Math.hypot(dx, dy) > 5) {
              dragRef.current.moved = true;
              setPan({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy });
            }
          }
          const hit = getTileFromEvent(e);
          if (hit) {
            hoverTileRef.current = { x: hit.tx, z: hit.tz };
            hoverFurniIdRef.current = hit.furni ? hit.furni.id : null;
          }
        }}
        onMouseUp={(e) => {
          const wasDragged = dragRef.current.moved;
          dragRef.current.active = false;
          if (wasDragged) return;

          const info = getTileFromEvent(e);
          if (!info) return;

          if (placingItem) {
            if (info.tx >= 0 && info.tz >= 0 && info.tx < room.width && info.tz < room.depth) {
              onPlaceFurniAt(info.tx, info.tz);
            }
            return;
          }

          if (movingFurni) {
            if (info.tx >= 0 && info.tz >= 0 && info.tx < room.width && info.tz < room.depth) {
              onMoveFurniAt(info.tx, info.tz);
            }
            return;
          }

          for (let i = screenHitPlayersRef.current.length - 1; i >= 0; i--) {
            const hb = screenHitPlayersRef.current[i];
            if (
              Math.abs(info.sx - hb.cx) <= 20 * zoom &&
              info.sy >= hb.topY &&
              info.sy <= hb.botY
            ) {
              onSelectPlayer(hb.player);
              onSelectFurni(null);
              return;
            }
          }

          if (info.tx < 0 || info.tz < 0 || info.tx >= room.width || info.tz >= room.depth) {
            onSelectPlayer(null);
            onSelectFurni(null);
            return;
          }

          const self = room.players.find((p) => p.id === selfId);
          const triggerWalkTo = (tx: number, tz: number, sitId?: string) => {
            if (self) {
              activePathRef.current = findPathAStar(
                Math.round(self.x),
                Math.round(self.z),
                tx,
                tz,
                room,
                selfId,
                sitId
              );
            }
            onMoveTile(tx, tz, sitId);
          };

          const clickedFurni = info.furni || findFurniAtTile(info.tx, info.tz, room.furni);
          if (clickedFurni) {
            const catItem = getFurniCatalogItem(clickedFurni.itemId);
            onSelectFurni(clickedFurni);
            onSelectPlayer(null);
            if (isFurniSittable(catItem)) {
              // If clicked cushion tile is occupied by another avatar, choose a free tile on the same furniture
              let targetSeatX = info.tx;
              let targetSeatZ = info.tz;
              const isOccupied = (sx: number, sz: number) =>
                room.players.some(
                  (pl) => pl.id !== selfId && Math.round(pl.x) === sx && Math.round(pl.z) === sz
                );
              if (isOccupied(targetSeatX, targetSeatZ)) {
                const fp = getFurniFootprint(clickedFurni);
                for (let fx = fp.minX; fx <= fp.maxX; fx++) {
                  for (let fz = fp.minZ; fz <= fp.maxZ; fz++) {
                    if (!isOccupied(fx, fz)) {
                      targetSeatX = fx;
                      targetSeatZ = fz;
                      break;
                    }
                  }
                }
              }
              triggerWalkTo(targetSeatX, targetSeatZ, clickedFurni.id);
              return;
            }
            if (catItem?.interactive) {
              onToggleFurni(clickedFurni.id);
              return;
            }
            if (!catItem?.walkable) {
              const near = findNearestWalkableTile(info.tx, info.tz, room, selfId);
              if (near) triggerWalkTo(near.x, near.z);
              return;
            }
          }

          onSelectPlayer(null);
          onSelectFurni(null);
          triggerWalkTo(info.tx, info.tz);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (placingItem) onRotatePlacing();
          else if (movingFurni) onRotateMoving();
        }}
      />

      {/* Camera Zoom & Recenter Floating Pill */}
      <div className="fixed bottom-[122px] sm:bottom-[78px] right-3 sm:right-4 z-20 flex items-center gap-1 rounded-2xl border border-white/10 bg-[#0a0c12]/95 backdrop-blur-xl p-1 shadow-[0_12px_30px_rgba(0,0,0,0.55)]">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.12).toFixed(2))))}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
          title="Alejar cámara"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="px-1.5 text-[11px] font-mono-tabular font-semibold text-slate-200">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.85, Number((z + 0.12).toFixed(2))))}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
          title="Acercar cámara"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1.18);
            setPan({ x: 0, y: 0 });
          }}
          className="p-2 rounded-xl text-[#f5c451] hover:bg-white/10 transition"
          title="Centrar sala"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
