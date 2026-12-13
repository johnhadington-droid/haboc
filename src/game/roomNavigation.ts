import { getFurniCatalogItem } from '../data/furni150';
import type { PlacedFurni, PlayerState, RoomFullState } from '../types/game';

export interface FurniFootprint {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  w: number;
  d: number;
}

export function getFurniFootprint(placed: PlacedFurni): FurniFootprint {
  const item = getFurniCatalogItem(placed.itemId);
  const rawW = item?.w ?? 1;
  const rawD = item?.d ?? 1;
  const rotated = placed.rot === 90 || placed.rot === 270;
  const w = rotated ? rawD : rawW;
  const d = rotated ? rawW : rawD;
  return {
    minX: placed.x,
    maxX: placed.x + w - 1,
    minZ: placed.z,
    maxZ: placed.z + d - 1,
    w,
    d,
  };
}

export function isFurniSittable(
  item: { sittable?: boolean; type?: string; variant?: string } | undefined
): boolean {
  if (!item) return false;
  return Boolean(
    item.sittable ||
      item.type === 'sofa' ||
      item.type === 'armchair' ||
      item.type === 'chair' ||
      item.type === 'bed' ||
      item.variant === 'cabana_lounger' ||
      item.variant === 'jacuzzi'
  );
}

export function getSeatFacingDeg(rot: 0 | 90 | 180 | 270): number {
  switch (rot) {
    case 90:
      return 42;
    case 180:
      return 138;
    case 270:
      return 222;
    case 0:
    default:
      return -42;
  }
}

export function isTileWalkable(
  x: number,
  z: number,
  room: RoomFullState,
  selfId: string,
  allowFurniId?: string
): boolean {
  if (x < 0 || z < 0 || x >= room.width || z >= room.depth) return false;

  for (const f of room.furni) {
    if (allowFurniId && f.id === allowFurniId) continue;
    const item = getFurniCatalogItem(f.itemId);
    if (!item || item.walkable) continue;
    const fp = getFurniFootprint(f);
    if (x >= fp.minX && x <= fp.maxX && z >= fp.minZ && z <= fp.maxZ) {
      return false;
    }
  }

  for (const p of room.players) {
    if (p.id === selfId) continue;
    const px = Math.round(p.x);
    const pz = Math.round(p.z);
    if (px === x && pz === z) return false;
  }

  return true;
}

export function findFurniAtTile(
  x: number,
  z: number,
  furniList: PlacedFurni[]
): PlacedFurni | undefined {
  // Check non-walkable / taller items first so rugs don't shadow sofas on top
  const sorted = [...furniList].sort((a, b) => {
    const ia = getFurniCatalogItem(a.itemId);
    const ib = getFurniCatalogItem(b.itemId);
    const wa = ia?.walkable ? 0 : 1;
    const wb = ib?.walkable ? 0 : 1;
    if (wa !== wb) return wb - wa;
    return (ib?.h ?? 1) - (ia?.h ?? 1);
  });

  for (const f of sorted) {
    const fp = getFurniFootprint(f);
    if (x >= fp.minX && x <= fp.maxX && z >= fp.minZ && z <= fp.maxZ) {
      return f;
    }
  }
  return undefined;
}

export function findNearestWalkableTile(
  tx: number,
  tz: number,
  room: RoomFullState,
  selfId: string,
  allowFurniId?: string
): { x: number; z: number } | null {
  const cx = Math.max(0, Math.min(room.width - 1, Math.round(tx)));
  const cz = Math.max(0, Math.min(room.depth - 1, Math.round(tz)));
  if (isTileWalkable(cx, cz, room, selfId, allowFurniId)) {
    return { x: cx, z: cz };
  }

  for (let r = 1; r <= 4; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        const nx = cx + dx;
        const nz = cz + dz;
        if (isTileWalkable(nx, nz, room, selfId, allowFurniId)) {
          return { x: nx, z: nz };
        }
      }
    }
  }
  return null;
}

export function findPathAStar(
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number,
  room: RoomFullState,
  selfId: string,
  allowFurniId?: string
): Array<{ x: number; z: number }> {
  const sx = Math.max(0, Math.min(room.width - 1, Math.round(startX)));
  const sz = Math.max(0, Math.min(room.depth - 1, Math.round(startZ)));
  const gx = Math.max(0, Math.min(room.width - 1, Math.round(goalX)));
  const gz = Math.max(0, Math.min(room.depth - 1, Math.round(goalZ)));

  if (sx === gx && sz === gz) return [];
  if (!isTileWalkable(gx, gz, room, selfId, allowFurniId)) return [];

  const key = (x: number, z: number) => `${x},${z}`;
  const open: Array<{ x: number; z: number; g: number; f: number }> = [
    { x: sx, z: sz, g: 0, f: Math.abs(gx - sx) + Math.abs(gz - sz) },
  ];
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[key(sx, sz), 0]]);
  const closed = new Set<string>();

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.41],
    [1, -1, 1.41],
    [-1, 1, 1.41],
    [-1, -1, 1.41],
  ];

  let iterations = 0;
  while (open.length > 0 && iterations < 500) {
    iterations++;
    open.sort((a, b) => a.f - b.f);
    const current = open.shift()!;
    const cKey = key(current.x, current.z);
    if (current.x === gx && current.z === gz) {
      const path: Array<{ x: number; z: number }> = [];
      let curKey: string | undefined = cKey;
      while (curKey && curKey !== key(sx, sz)) {
        const [px, pz] = curKey.split(',').map(Number);
        path.unshift({ x: px, z: pz });
        curKey = cameFrom.get(curKey);
      }
      return path;
    }

    closed.add(cKey);

    for (const [dx, dz, cost] of dirs) {
      const nx = current.x + dx;
      const nz = current.z + dz;
      const nKey = key(nx, nz);
      if (closed.has(nKey)) continue;
      if (!isTileWalkable(nx, nz, room, selfId, allowFurniId)) continue;

      // Prevent corner clipping through furniture/players when moving diagonally
      if (dx !== 0 && dz !== 0) {
        if (
          !isTileWalkable(current.x + dx, current.z, room, selfId, allowFurniId) ||
          !isTileWalkable(current.x, current.z + dz, room, selfId, allowFurniId)
        ) {
          continue;
        }
      }

      const tentativeG = current.g + cost;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, cKey);
        gScore.set(nKey, tentativeG);
        const h = Math.hypot(gx - nx, gz - nz);
        const existing = open.find((o) => o.x === nx && o.z === nz);
        if (existing) {
          existing.g = tentativeG;
          existing.f = tentativeG + h;
        } else {
          open.push({ x: nx, z: nz, g: tentativeG, f: tentativeG + h });
        }
      }
    }
  }

  return [];
}

export function canPlaceFurni(
  x: number,
  z: number,
  itemW: number,
  itemD: number,
  rot: 0 | 90 | 180 | 270,
  walkable: boolean | undefined,
  room: RoomFullState,
  players: PlayerState[],
  ignoreFurniId?: string
): boolean {
  const rotated = rot === 90 || rot === 270;
  const w = rotated ? itemD : itemW;
  const d = rotated ? itemW : itemD;

  if (x < 0 || z < 0 || x + w > room.width || z + d > room.depth) return false;
  if (walkable) return true;

  for (let tx = x; tx < x + w; tx++) {
    for (let tz = z; tz < z + d; tz++) {
      for (const f of room.furni) {
        if (ignoreFurniId && f.id === ignoreFurniId) continue;
        const fi = getFurniCatalogItem(f.itemId);
        if (!fi || fi.walkable) continue;
        const fp = getFurniFootprint(f);
        if (tx >= fp.minX && tx <= fp.maxX && tz >= fp.minZ && tz <= fp.maxZ) {
          return false;
        }
      }
      for (const p of players) {
        if (Math.round(p.x) === tx && Math.round(p.z) === tz) {
          return false;
        }
      }
    }
  }
  return true;
}
