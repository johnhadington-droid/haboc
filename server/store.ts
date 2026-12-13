import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { normalizeAvatarConfig } from '../src/data/catalog.ts';
import type {
  AvatarConfig,
  AvatarProfileRecord,
  BotInteractionAction,
  BotRelationship,
  EmoteType,
  PlacedFurni,
  PropertyType,
  RoomPrivacy,
  RoomTheme,
} from '../src/types/game.ts';

export interface PersistedUser {
  id: string;
  username: string;
  email?: string;
  passwordHash: string;
  role: 'guest' | 'user' | 'vip' | 'staff' | 'superadmin';
  coins: number;
  vipClub: boolean;
  avatar: AvatarConfig;
  motto: string;
  unlockedItems: string[];
  favoriteAvatars: AvatarProfileRecord[];
  avatarHistory: AvatarProfileRecord[];
  friends: string[];
  relationships: Record<string, BotRelationship>;
  partnerId?: string;
  partnerName?: string;
}

export interface PersistedRoomRecord {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  theme: RoomTheme;
  privacy: RoomPrivacy;
  propertyType: PropertyType;
  width: number;
  depth: number;
  isPublic: boolean;
  maxGuests: number;
  description: string;
  floorStyle?: string;
  wallStyle?: string;
  lotId?: string;
  adultOnly?: boolean;
  furni: PlacedFurni[];
}

export interface PersistedLotClaim {
  roomId: string;
  ownerName: string;
}

export interface PersistedSnapshot {
  version: 1;
  savedAt: number;
  claimedAdminHash?: string;
  users: PersistedUser[];
  rooms: PersistedRoomRecord[];
  claimedLots: Record<string, PersistedLotClaim>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STATE_FILE = path.resolve(DATA_DIR, 'habbox-state.json');
const TEMP_FILE = path.resolve(DATA_DIR, 'habbox-state.tmp.json');

function assertConfinedDataPath(target: string): void {
  if (!target.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Ruta de persistencia fuera del directorio autorizado.');
  }
}

export class PersistenceStore {
  private claimedAdminHash: string | undefined;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private serializeFn: (() => PersistedSnapshot) | null = null;
  private dirty = false;

  load(): PersistedSnapshot | null {
    assertConfinedDataPath(STATE_FILE);
    try {
      if (!fs.existsSync(STATE_FILE)) return null;
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as PersistedSnapshot;
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.users) || !Array.isArray(parsed.rooms)) {
        return null;
      }
      this.claimedAdminHash =
        typeof parsed.claimedAdminHash === 'string' && parsed.claimedAdminHash.includes(':')
          ? parsed.claimedAdminHash
          : undefined;

      // Normalize avatar configs on load to stay forward-compatible with catalog updates
      for (const u of parsed.users) {
        u.avatar = normalizeAvatarConfig(u.avatar);
        if (!Array.isArray(u.friends)) u.friends = [];
        if (!Array.isArray(u.unlockedItems)) u.unlockedItems = [];
        if (!Array.isArray(u.favoriteAvatars)) u.favoriteAvatars = [];
        if (!Array.isArray(u.avatarHistory)) u.avatarHistory = [];
        if (!u.relationships || typeof u.relationships !== 'object') u.relationships = {};
      }
      return parsed;
    } catch (err) {
      console.warn('[PersistenceStore] No se pudo leer el estado persistido, iniciando limpio:', err);
      return null;
    }
  }

  bindSerializer(fn: () => PersistedSnapshot): void {
    this.serializeFn = fn;
  }

  getClaimedAdminHash(): string | undefined {
    return this.claimedAdminHash;
  }

  setClaimedAdminHash(hash: string): void {
    this.claimedAdminHash = hash;
    this.flushSync();
  }

  scheduleSave(delayMs = 400): void {
    this.dirty = true;
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushSync();
    }, delayMs);
  }

  flushSync(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (!this.serializeFn) return;
    assertConfinedDataPath(STATE_FILE);
    assertConfinedDataPath(TEMP_FILE);
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const snapshot = this.serializeFn();
      snapshot.claimedAdminHash = this.claimedAdminHash;
      fs.writeFileSync(TEMP_FILE, JSON.stringify(snapshot), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(TEMP_FILE, STATE_FILE);
      this.dirty = false;
    } catch (err) {
      console.error('[PersistenceStore] Error al guardar instantánea:', err);
    }
  }

  isDirty(): boolean {
    return this.dirty;
  }
}

// HMAC-SHA256 signed session tokens with server-side revocation for logout
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export class SessionTokenManager {
  private readonly secret: Buffer;
  private readonly revokedJtis = new Map<string, number>();

  constructor() {
    const envSecret = process.env.SESSION_SECRET?.trim();
    this.secret = envSecret
      ? crypto.createHash('sha256').update(envSecret).digest()
      : crypto.randomBytes(32);
  }

  issue(userId: string): string {
    const payload = {
      uid: userId,
      exp: Date.now() + SESSION_TTL_MS,
      jti: crypto.randomBytes(12).toString('hex'),
    };
    const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', this.secret).update(body).digest('base64url');
    return `${body}.${sig}`;
  }

  verify(token: string | undefined): { userId: string; jti: string; exp: number } | null {
    if (!token || typeof token !== 'string') return null;
    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0 || dotIdx === token.length - 1) return null;
    const body = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    if (!body || !sig) return null;

    const expectedSig = crypto.createHmac('sha256', this.secret).update(body).digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    try {
      const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
        uid?: unknown;
        exp?: unknown;
        jti?: unknown;
      };
      if (
        typeof parsed.uid !== 'string' ||
        typeof parsed.exp !== 'number' ||
        typeof parsed.jti !== 'string'
      ) {
        return null;
      }
      if (Date.now() > parsed.exp) return null;
      if (this.revokedJtis.has(parsed.jti)) return null;
      return { userId: parsed.uid, jti: parsed.jti, exp: parsed.exp };
    } catch {
      return null;
    }
  }

  revoke(token: string | undefined): void {
    const info = this.verify(token);
    if (!info) return;
    this.revokedJtis.set(info.jti, info.exp);
    if (this.revokedJtis.size > 500) {
      const now = Date.now();
      for (const [jti, exp] of this.revokedJtis.entries()) {
        if (exp <= now) this.revokedJtis.delete(jti);
      }
    }
  }
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private lastPruneAt = Date.now();

  check(key: string, maxHits: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    if (now - this.lastPruneAt > 60_000) {
      this.prune(now, windowMs);
    }
    const hits = (this.buckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (hits.length >= maxHits) {
      const oldest = hits[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
      this.buckets.set(key, hits);
      return { allowed: false, retryAfterSec };
    }
    hits.push(now);
    this.buckets.set(key, hits);
    return { allowed: true, retryAfterSec: 0 };
  }

  private prune(now: number, maxWindowMs: number): void {
    this.lastPruneAt = now;
    const cutoff = now - Math.max(maxWindowMs, 300_000);
    for (const [k, hits] of this.buckets.entries()) {
      const recent = hits.filter((ts) => ts >= cutoff);
      if (recent.length === 0) {
        this.buckets.delete(k);
      } else {
        this.buckets.set(k, recent);
      }
    }
  }
}

export const ALLOWED_ROOM_THEMES = new Set<RoomTheme>([
  'plaza',
  'vip',
  'cafe',
  'pool',
  'gallery',
  'arcade',
  'library',
  'garden',
  'penthouse',
  'terrace',
  'theater',
  'loft',
]);

export const ALLOWED_PRIVACY = new Set<RoomPrivacy>(['public', 'friends', 'private']);

export const ALLOWED_PROPERTY_TYPES = new Set<PropertyType>([
  'suite',
  'penthouse',
  'villa',
  'club',
  'garden',
  'studio',
]);

export const ALLOWED_EMOTES = new Set<EmoteType>([
  'wave',
  'dance',
  'clap',
  'laugh',
  'love',
  'lie',
  'blow_kiss',
  'pose_glam',
  'toast',
  'cool',
]);

export const ALLOWED_BOT_ACTIONS = new Set<BotInteractionAction>([
  'greet',
  'flirt',
  'compliment',
  'coffee',
  'gift_rose',
  'dance',
  'joke',
  'deep_talk',
  'toggle_resort_wear',
  'romantic_night',
  'intimate_moment',
]);

export const ALLOWED_COUPLE_ACTIONS = new Set([
  'toggle_resort_wear',
  'kiss',
  'cuddle',
  'romantic_night',
  'intimate_moment',
]);

export function sanitizeHexColor(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : undefined;
}

export function isValidRotation(rot: unknown): rot is 0 | 90 | 180 | 270 {
  return rot === 0 || rot === 90 || rot === 180 || rot === 270;
}

export function getClientIp(req: express.Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function verifySameOriginMutation(req: express.Request): boolean {
  const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim().toLowerCase();
  if (!host) return false;

  const origin = req.get('origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return originHost === host;
    } catch {
      return false;
    }
  }

  const referer = req.get('referer');
  if (referer) {
    try {
      const refHost = new URL(referer).host.toLowerCase();
      return refHost === host;
    } catch {
      return false;
    }
  }

  // Non-browser API requests without Origin/Referer cannot be triggered via browser CSRF
  return true;
}

export function formatSessionCookie(
  cookieName: string,
  value: string,
  req: express.Request,
  maxAgeSec: number
): string {
  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
  const attrs = [
    `${cookieName}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  return attrs.join('; ');
}

export function timingSafeSecretMatch(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}
