import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import { GeminiQuotaError, generateNpcReply } from './server/npcAi.ts';
import {
  ALLOWED_BOT_ACTIONS,
  ALLOWED_COUPLE_ACTIONS,
  ALLOWED_EMOTES,
  ALLOWED_PRIVACY,
  ALLOWED_PROPERTY_TYPES,
  ALLOWED_ROOM_THEMES,
  formatSessionCookie,
  getClientIp,
  isValidRotation,
  PersistenceStore,
  sanitizeHexColor,
  SessionTokenManager,
  SlidingWindowRateLimiter,
  timingSafeSecretMatch,
  verifySameOriginMutation,
  type PersistedUser,
} from './server/store.ts';
import {
  DEFAULT_FEMALE_AVATAR,
  DEFAULT_MALE_AVATAR,
  normalizeAvatarConfig,
  STARTER_OUTFIT_PRESETS,
} from './src/data/catalog.ts';
import { getFurniCatalogItem } from './src/data/furni150.ts';
import {
  canPlaceFurni,
  findNearestWalkableTile,
  findPathAStar,
  getFurniFootprint,
  getSeatFacingDeg,
  isFurniSittable,
  isTileWalkable,
} from './src/game/roomNavigation.ts';
import type {
  AuthUserDTO,
  AvatarConfig,
  AvatarProfileRecord,
  BotInteractionAction,
  BotRelationship,
  ChatMessage,
  ClientWsMessage,
  EmoteType,
  FriendInfo,
  HotelAlert,
  HotelAlertPriority,
  MapLotSummary,
  PlacedFurni,
  PlayerState,
  PropertyType,
  RomanceStage,
  RoomFullState,
  RoomPrivacy,
  RoomSummary,
  RoomTheme,
  ServerWsMessage,
} from './src/types/game.ts';

type StoredUser = PersistedUser;

interface InternalRoom extends RoomSummary {
  furni: PlacedFurni[];
  players: Map<string, PlayerState>;
  paths: Map<string, Array<{ x: number; z: number }>>;
  messages: ChatMessage[];
}

interface ClientConn {
  ws: WebSocket;
  userId: string;
  roomId: string | null;
}

interface HeartbeatSocket extends WebSocket {
  isAlive?: boolean;
  upgradeCookieToken?: string;
}

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE = 'habbox_token';
const MAX_CUSTOM_ROOMS_PER_USER = 5;

const store = new PersistenceStore();
const tokenManager = new SessionTokenManager();
const rateLimiter = new SlidingWindowRateLimiter();

const usersById = new Map<string, StoredUser>();
const rooms = new Map<string, InternalRoom>();
const connections = new Map<WebSocket, ClientConn>();
const onlineUserConn = new Map<string, ClientConn>();
const pendingPartnerProposals = new Map<string, Set<string>>();
const pendingArrivalEmotes = new Map<string, EmoteType>();
const ALLOWED_ALERT_PRIORITIES = new Set<HotelAlertPriority>(['info', 'event', 'urgent']);
let activeHotelAlert: HotelAlert | null = null;

function emitHotelAlert(
  ws: WebSocket,
  user: StoredUser,
  rawTitle: unknown,
  rawMessage: unknown,
  rawPriority: unknown,
  rawTargetRoomId?: unknown
): boolean {
  if (user.role !== 'superadmin' && user.role !== 'staff') {
    sendWs(ws, {
      type: 'error',
      message: 'Solo Dirección o Staff puede emitir alertas globales del hotel.',
    });
    return false;
  }

  const rl = rateLimiter.check(`hotel_alert:${user.id}`, 5, 60_000);
  if (!rl.allowed) {
    sendWs(ws, {
      type: 'error',
      message: `Espera ${rl.retryAfterSec}s antes de emitir otra alerta global.`,
    });
    return false;
  }

  const cleanMsg = typeof rawMessage === 'string' ? rawMessage.trim().slice(0, 240) : '';
  if (!cleanMsg) {
    sendWs(ws, {
      type: 'error',
      message: 'Escribe el mensaje de la alerta antes de enviarla.',
    });
    return false;
  }

  const cleanTitle =
    (typeof rawTitle === 'string' ? rawTitle.trim().slice(0, 64) : '') ||
    'Comunicado de Dirección';
  const priority: HotelAlertPriority =
    typeof rawPriority === 'string' && ALLOWED_ALERT_PRIORITIES.has(rawPriority as HotelAlertPriority)
      ? (rawPriority as HotelAlertPriority)
      : 'info';

  const targetRoom =
    typeof rawTargetRoomId === 'string' && rawTargetRoomId
      ? rooms.get(rawTargetRoomId)
      : undefined;
  const usableRoom = targetRoom && targetRoom.isPublic ? targetRoom : undefined;

  const now = Date.now();
  const alert: HotelAlert = {
    id: `alert_${now}_${crypto.randomBytes(3).toString('hex')}`,
    title: cleanTitle,
    message: cleanMsg,
    priority,
    senderId: user.id,
    senderName: user.username,
    senderRole: user.role === 'superadmin' ? 'superadmin' : 'staff',
    targetRoomId: usableRoom?.id,
    targetRoomName: usableRoom?.name,
    createdAt: now,
    expiresAt: now + 90_000,
  };

  activeHotelAlert = alert;
  broadcastAll({ type: 'hotel_alert', alert });

  for (const r of rooms.values()) {
    const alertChat: ChatMessage = {
      id: `${alert.id}_${r.id}`,
      roomId: r.id,
      senderId: user.id,
      senderName: `${user.username} · Alerta Global`,
      senderRole: user.role,
      text: `${cleanTitle}: ${cleanMsg}`,
      createdAt: now,
      type: 'alert',
      alertPriority: priority,
    };
    r.messages.push(alertChat);
    if (r.messages.length > 80) r.messages.shift();
    if (r.players.size > 0) {
      broadcastToRoom(r.id, { type: 'chat_message', message: alertChat });
    }
  }
  return true;
}

function persistIfNeeded(user?: StoredUser) {
  if (!user || user.role !== 'guest') {
    store.scheduleSave();
  }
}

function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(pw: string, stored: string): boolean {
  if (!pw || !stored) return false;
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(pw, salt, 32).toString('hex');
  const hashBuf = Buffer.from(hash, 'hex');
  const candBuf = Buffer.from(candidate, 'hex');
  return hashBuf.length === candBuf.length && crypto.timingSafeEqual(hashBuf, candBuf);
}

function toAuthDTO(u: StoredUser): AuthUserDTO {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    role: u.role,
    coins: u.coins,
    vipClub: u.vipClub,
    avatar: u.avatar,
    motto: u.motto,
    unlockedItems: u.unlockedItems,
    favoriteAvatars: u.favoriteAvatars,
    avatarHistory: u.avatarHistory,
    partnerId: u.partnerId,
    partnerName: u.partnerName,
  };
}

function toRoomSummary(r: InternalRoom): RoomSummary {
  return {
    id: r.id,
    name: r.name,
    ownerId: r.ownerId,
    ownerName: r.ownerName,
    theme: r.theme,
    privacy: r.privacy,
    propertyType: r.propertyType,
    width: r.width,
    depth: r.depth,
    isPublic: r.isPublic,
    maxGuests: r.maxGuests,
    playerCount: r.players.size,
    description: r.description,
    floorStyle: r.floorStyle,
    wallStyle: r.wallStyle,
    lotId: r.lotId,
    adultOnly: r.adultOnly,
  };
}

function toRoomFull(r: InternalRoom): RoomFullState {
  return {
    ...toRoomSummary(r),
    furni: r.furni,
    players: Array.from(r.players.values()),
  };
}

const REMOVED_DEFAULT_ROOM_IDS = new Set([
  'room_gallery',
  'room_arcade',
  'room_library',
  'room_garden',
  'room_penthouse',
  'room_terrace',
  'room_theater',
]);

const MAP_LOTS: MapLotSummary[] = [
  { id: 'lot_plaza', name: 'Gran Lobby Central', district: 'Distrito Real', propertyType: 'club', x: 50, y: 46, price: 0, roomId: 'room_plaza', ownerName: 'Hotel Habbox' },
  { id: 'lot_vip', name: 'Club VIP Black Velvet', district: 'Distrito Real', propertyType: 'club', x: 34, y: 34, price: 0, roomId: 'room_vip', ownerName: 'Club Black', vipOnly: true },
  { id: 'lot_cafe', name: 'Bistró Espresso París', district: 'Boulevard Norte', propertyType: 'studio', x: 64, y: 38, price: 0, roomId: 'room_cafe', ownerName: 'Chef Mateo' },
  { id: 'lot_pool', name: 'Terraza Piscina Rooftop', district: 'Mirador Cielo', propertyType: 'villa', x: 74, y: 24, price: 0, roomId: 'room_pool', ownerName: 'Resort Habbox' },
  { id: 'lot_afterhours', name: 'Lounge +18 Midnight Velvet', district: 'Distrito Nocturno', propertyType: 'club', x: 46, y: 62, price: 0, roomId: 'room_afterhours', ownerName: 'Dante · VIP +18' },
  { id: 'lot_private_1', name: 'Solar Mirador Azul', district: 'Mirador Cielo', propertyType: 'penthouse', x: 82, y: 54, price: 650 },
  { id: 'lot_private_2', name: 'Villa Jardín Sur', district: 'Parque Esmeralda', propertyType: 'villa', x: 62, y: 76, price: 480 },
  { id: 'lot_private_3', name: 'Estudio Atelier 14', district: 'Barrio Arte', propertyType: 'studio', x: 18, y: 30, price: 320 },
];

function seedNpcsAndRooms() {
  // Ensure Superadmin John exists without any hardcoded boot password
  const johnId = 'user_superadmin_john';
  if (!usersById.has(johnId)) {
    usersById.set(johnId, {
      id: johnId,
      username: 'John',
      email: 'JohnHadington@gmail.com',
      passwordHash: '',
      role: 'superadmin',
      coins: 9999999,
      vipClub: true,
      avatar: normalizeAvatarConfig({
        ...STARTER_OUTFIT_PRESETS[0].avatar,
        emblemId: 'staff_shield',
        hatStyle: 'crown',
      }),
      motto: 'Director del Gran Hotel HABBOX',
      unlockedItems: [],
      favoriteAvatars: [],
      avatarHistory: [],
      friends: [],
      relationships: {},
    });
  }

  const createNpc = (
    id: string,
    username: string,
    npcRole: string,
    npcPersonality: string,
    avatar: AvatarConfig,
    x: number,
    z: number,
    motto: string
  ): PlayerState => ({
    id,
    username,
    role: 'staff',
    isNpc: true,
    npcRole,
    npcPersonality,
    avatar,
    x,
    z,
    targetX: x,
    targetZ: z,
    dir: 0,
    isSitting: false,
    vipClub: true,
    motto,
  });

  const roomDefs: Array<{
    id: string;
    name: string;
    theme: RoomTheme;
    propertyType: PropertyType;
    width: number;
    depth: number;
    description: string;
    adultOnly?: boolean;
    furni: Array<{ itemId: string; x: number; z: number; rot: 0 | 90 | 180 | 270 }>;
    npcs: PlayerState[];
  }> = [
    {
      id: 'room_plaza',
      name: 'Gran Lobby Central',
      theme: 'plaza',
      propertyType: 'club',
      width: 14,
      depth: 12,
      description: 'Recepción principal del Gran Hotel con fuente de mármol, piano de cola y salones de bienvenida.',
      furni: [
        { itemId: 'rug_persian_1', x: 5, z: 4, rot: 0 },
        { itemId: 'fountain_tiered_fountain_1', x: 6, z: 5, rot: 0 },
        { itemId: 'sofa_chesterfield_1', x: 2, z: 2, rot: 0 },
        { itemId: 'table_marble_dining_1', x: 2, z: 4, rot: 0 },
        { itemId: 'armchair_egg_lounge_1', x: 1, z: 5, rot: 90 },
        { itemId: 'plant_monstera_1', x: 0, z: 0, rot: 0 },
        { itemId: 'plant_ficus_2', x: 13, z: 0, rot: 0 },
        { itemId: 'plant_palm_3', x: 0, z: 11, rot: 0 },
        { itemId: 'painting_landscape_oil_1', x: 4, z: 0, rot: 0 },
        { itemId: 'painting_portrait_oil_3', x: 9, z: 0, rot: 0 },
        { itemId: 'lamp_arc_lamp_1', x: 1, z: 1, rot: 0 },
        { itemId: 'piano_grand_piano_1', x: 10, z: 2, rot: 0 },
        { itemId: 'bar_cocktail_bar_1', x: 10, z: 8, rot: 0 },
        { itemId: 'chair_barstool_2', x: 10, z: 9, rot: 0 },
        { itemId: 'chair_barstool_2', x: 11, z: 9, rot: 0 },
        { itemId: 'sculpture_marble_bust_1', x: 8, z: 1, rot: 0 },
        { itemId: 'wall_hanging_ivy_wall_6', x: 6, z: 0, rot: 0 },
        { itemId: 'wall_hanging_ivy_wall_6', x: 7, z: 0, rot: 0 },
        { itemId: 'plant_bird_paradise_13', x: 0, z: 6, rot: 0 },
        { itemId: 'plant_hanging_vines_7', x: 13, z: 11, rot: 0 },
        { itemId: 'mossfloor_moss_stepping_3', x: 1, z: 8, rot: 0 },
      ],
      npcs: [
        createNpc(
          'npc_sofia',
          'Sofía',
          'Anfitriona Real del Lobby',
          'Carismática, ingeniosa, coqueta con elegancia y amante de la música nocturna y las buenas charlas.',
          normalizeAvatarConfig({
            ...DEFAULT_FEMALE_AVATAR,
            hairStyle: 'long_waves',
            hairColor: '#6e3f28',
            topStyle: 'corset',
            topColor: '#9f1239',
            bottomStyle: 'mini',
            bottomColor: '#0f172a',
            shoeStyle: 'heels',
            shoeColor: '#be123c',
            mouthStyle: 'glossy',
            eyeStyle: 'dreamy',
            emblemId: 'royal_crown',
          }),
          4,
          7,
          'Bienvenidos al Gran Lobby Crepúsculo'
        ),
        createNpc(
          'npc_adrian',
          'Adrián',
          'Pianista Residente',
          'Romántico, bohemio, apasionado por el jazz y el piano de cola.',
          normalizeAvatarConfig({
            ...DEFAULT_MALE_AVATAR,
            outfitStyle: 'tuxedo',
            hairStyle: 'side_sweep',
            emblemId: 'neon_star',
          }),
          9,
          4,
          'Tocando melodías nocturnas en vivo'
        ),
      ],
    },
    {
      id: 'room_vip',
      name: 'Club VIP Black Velvet',
      theme: 'vip',
      propertyType: 'club',
      width: 12,
      depth: 12,
      description: 'Salón privado con sofás imperiales, cabina DJ oro y barra de champán.',
      furni: [
        { itemId: 'rug_geometric_2', x: 4, z: 4, rot: 0 },
        { itemId: 'sofa_imperial_4', x: 3, z: 1, rot: 0 },
        { itemId: 'sofa_burdeos_6', x: 7, z: 1, rot: 0 },
        { itemId: 'arcade_dj_booth_2', x: 5, z: 2, rot: 0 },
        { itemId: 'bar_cocktail_bar_3', x: 9, z: 5, rot: 90 },
        { itemId: 'lamp_neon_pillar_3', x: 0, z: 0, rot: 0 },
        { itemId: 'lamp_neon_pillar_3', x: 11, z: 0, rot: 0 },
        { itemId: 'plant_bonsai_4', x: 1, z: 10, rot: 0 },
        { itemId: 'sculpture_modern_bronze_2', x: 10, z: 10, rot: 0 },
        { itemId: 'armchair_shell_chair_3', x: 2, z: 6, rot: 0 },
        { itemId: 'table_glass_coffee_3', x: 4, z: 6, rot: 0 },
      ],
      npcs: [
        createNpc(
          'npc_valeria',
          'Valeria',
          'Directora del Club VIP Black',
          'Sofisticada, misteriosa, elegante y selectiva con los invitados.',
          normalizeAvatarConfig({
            ...DEFAULT_FEMALE_AVATAR,
            outfitStyle: 'gala_dress',
            hairStyle: 'braid_crown',
            hairColor: '#191c24',
            hatStyle: 'tiara',
            emblemId: 'vip_diamond',
          }),
          5,
          8,
          'Solo estilo impecable en el Club Black'
        ),
      ],
    },
    {
      id: 'room_cafe',
      name: 'Bistró Espresso París',
      theme: 'cafe',
      propertyType: 'studio',
      width: 12,
      depth: 10,
      description: 'Aroma a café recién molido, vitrina de pastelería francesa y mesas bistró de mármol.',
      furni: [
        { itemId: 'bar_espresso_bar_2', x: 1, z: 1, rot: 0 },
        { itemId: 'kitchen_pastry_case_2', x: 4, z: 1, rot: 0 },
        { itemId: 'table_bistro_round_4', x: 3, z: 5, rot: 0 },
        { itemId: 'chair_bistro_1', x: 2, z: 5, rot: 0 },
        { itemId: 'chair_bistro_1', x: 4, z: 5, rot: 180 },
        { itemId: 'table_bistro_round_4', x: 8, z: 5, rot: 0 },
        { itemId: 'chair_bistro_1', x: 7, z: 5, rot: 0 },
        { itemId: 'chair_bistro_1', x: 9, z: 5, rot: 180 },
        { itemId: 'plant_olive_5', x: 0, z: 8, rot: 0 },
        { itemId: 'plant_monstera_1', x: 11, z: 0, rot: 0 },
        { itemId: 'painting_botanical_print_4', x: 8, z: 0, rot: 0 },
        { itemId: 'lamp_tiffany_2', x: 10, z: 2, rot: 0 },
        { itemId: 'plant_herb_box_9', x: 0, z: 3, rot: 0 },
        { itemId: 'plant_hanging_vines_7', x: 11, z: 8, rot: 0 },
        { itemId: 'wall_ivy_trellis_5', x: 6, z: 0, rot: 0 },
      ],
      npcs: [
        createNpc(
          'npc_mateo',
          'Mateo',
          'Barista Maestro',
          'Cálido, conversador, experto en espresso italiano y repostería.',
          normalizeAvatarConfig({
            ...DEFAULT_MALE_AVATAR,
            topStyle: 'shirt',
            topColor: '#f8fafc',
            jacketStyle: 'vest',
            hairStyle: 'curly_fade',
            beardStyle: 'goatee',
            emblemId: 'crimson_rose',
          }),
          3,
          3,
          'Un espresso doble siempre mejora la noche'
        ),
      ],
    },
    {
      id: 'room_pool',
      name: 'Terraza Piscina Rooftop',
      theme: 'pool',
      propertyType: 'villa',
      width: 12,
      depth: 12,
      description: 'Jacuzzi iluminado bajo el cielo estrellado con tumbonas resort y palmeras kentia.',
      furni: [
        { itemId: 'pool_jacuzzi_1', x: 4, z: 4, rot: 0 },
        { itemId: 'pool_cabana_lounger_2', x: 1, z: 3, rot: 0 },
        { itemId: 'pool_cabana_lounger_2', x: 8, z: 3, rot: 0 },
        { itemId: 'plant_palm_3', x: 0, z: 0, rot: 0 },
        { itemId: 'plant_palm_3', x: 11, z: 0, rot: 0 },
        { itemId: 'plant_palm_3', x: 11, z: 11, rot: 0 },
        { itemId: 'bar_cocktail_bar_1', x: 4, z: 9, rot: 0 },
        { itemId: 'lamp_neon_pillar_3', x: 1, z: 9, rot: 0 },
        { itemId: 'plant_bird_paradise_13', x: 0, z: 11, rot: 0 },
        { itemId: 'plant_fern_clump_8', x: 11, z: 6, rot: 0 },
        { itemId: 'mossfloor_moss_stepping_3', x: 2, z: 6, rot: 0 },
        { itemId: 'wall_hanging_ivy_wall_6', x: 5, z: 0, rot: 0 },
      ],
      npcs: [
        createNpc(
          'npc_camila',
          'Camila',
          'Anfitriona Sunset Pool',
          'Alegre, atrevida, extrovertida y encantadora bajo las estrellas de la azotea.',
          normalizeAvatarConfig({
            ...DEFAULT_FEMALE_AVATAR,
            hairStyle: 'high_ponytail',
            hairColor: '#c89b54',
            topStyle: 'crop',
            topColor: '#0284c7',
            bottomStyle: 'mini',
            bottomColor: '#f8fafc',
            shoeStyle: 'heels',
            shoeColor: '#f5c451',
            mouthStyle: 'glossy',
            eyewearStyle: 'aviator',
            emblemId: 'sunset_phoenix',
          }),
          3,
          7,
          'Brisa fresca y música en la azotea'
        ),
      ],
    },
    {
      id: 'room_afterhours',
      name: 'Lounge +18 · Midnight Velvet',
      theme: 'vip',
      propertyType: 'club',
      width: 12,
      depth: 12,
      adultOnly: true,
      description: 'Club nocturno exclusivo +18 con barra de cócteles de autor, cabina DJ, reservados de terciopelo rubí y jacuzzi privado.',
      furni: [
        { itemId: 'rug_geometric_2', x: 4, z: 4, rot: 0 },
        { itemId: 'bar_cocktail_bar_3', x: 1, z: 1, rot: 0 },
        { itemId: 'chair_barstool_2', x: 1, z: 3, rot: 0 },
        { itemId: 'chair_barstool_2', x: 2, z: 3, rot: 0 },
        { itemId: 'sofa_burdeos_6', x: 7, z: 1, rot: 0 },
        { itemId: 'sofa_imperial_4', x: 9, z: 4, rot: 90 },
        { itemId: 'table_glass_coffee_3', x: 7, z: 3, rot: 0 },
        { itemId: 'arcade_dj_booth_2', x: 5, z: 1, rot: 0 },
        { itemId: 'pool_jacuzzi_1', x: 1, z: 8, rot: 0 },
        { itemId: 'lamp_neon_pillar_3', x: 0, z: 0, rot: 0 },
        { itemId: 'lamp_neon_pillar_3', x: 11, z: 0, rot: 0 },
        { itemId: 'lamp_neon_pillar_3', x: 11, z: 11, rot: 0 },
      ],
      npcs: [
        createNpc(
          'npc_dante',
          'Dante',
          'Bartender +18',
          'Carismático, nocturno, elegante y maestro mixólogo del Lounge Midnight Velvet.',
          normalizeAvatarConfig({
            ...DEFAULT_MALE_AVATAR,
            outfitStyle: 'velvet_evening',
            hairStyle: 'curly_fade',
            hairColor: '#111827',
            beardStyle: 'stubble',
            emblemId: 'crimson_rose',
          }),
          3,
          2,
          'Cócteles signature y ambiente nocturno +18'
        ),
        createNpc(
          'npc_valentina',
          'Valentina',
          'Anfitriona VIP del Lounge',
          'Magnética, segura y amante de la música electrónica y los cócteles de autor.',
          normalizeAvatarConfig({
            ...DEFAULT_FEMALE_AVATAR,
            skinColor: '#efb792',
            hairStyle: 'long_waves',
            hairColor: '#191c24',
            topStyle: 'bikini_top',
            topColor: '#be123c',
            bottomStyle: 'mini',
            bottomColor: '#0f172a',
            shoeStyle: 'heels',
            shoeColor: '#be123c',
            mouthStyle: 'glossy',
            emblemId: 'crimson_rose',
          }),
          4,
          4,
          'Brindando en la zona VIP del Lounge'
        ),
        createNpc(
          'npc_kiara',
          'Kiara',
          'Invitada Jacuzzi VIP',
          'Espontánea, divertida y fan del jacuzzi nocturno bajo luces neón.',
          normalizeAvatarConfig({
            ...DEFAULT_FEMALE_AVATAR,
            skinColor: '#d99b72',
            hairStyle: 'high_ponytail',
            hairColor: '#c89b54',
            topStyle: 'bikini_top',
            topColor: '#be123c',
            bottomStyle: 'swim_brief',
            bottomColor: '#9f1239',
            outfitStyle: 'resort_swim',
            shoeStyle: 'barefoot',
            mouthStyle: 'glossy',
            emblemId: 'sunset_phoenix',
          }),
          4,
          8,
          'Relax nocturno junto al jacuzzi'
        ),
        createNpc(
          'npc_nadia',
          'Nadia',
          'Modelo After-Hours',
          'Elegante, pícara y siempre lista para posar o charlar en los sofás rubí.',
          normalizeAvatarConfig({
            ...DEFAULT_FEMALE_AVATAR,
            skinColor: '#f7ceb0',
            hairStyle: 'sleek_bob',
            hairColor: '#eadcb8',
            topStyle: 'satin_halter',
            topColor: '#7c3aed',
            bottomStyle: 'mini',
            bottomColor: '#0f172a',
            shoeStyle: 'heels',
            shoeColor: '#f5c451',
            mouthStyle: 'glossy',
            emblemId: 'vip_diamond',
          }),
          8,
          6,
          'Noche de terciopelo y champagne'
        ),
        createNpc(
          'npc_bianca',
          'Bianca',
          'Invitada Resort Lounge',
          'Carismática, cálida y experta en baile frente a la cabina DJ.',
          normalizeAvatarConfig({
            ...DEFAULT_FEMALE_AVATAR,
            skinColor: '#bd7c52',
            hairStyle: 'wolf_cut',
            hairColor: '#8b2f24',
            topStyle: 'bikini_top',
            topColor: '#0f766e',
            bottomStyle: 'sarong',
            bottomColor: '#135344',
            shoeStyle: 'barefoot',
            mouthStyle: 'glossy',
            emblemId: 'emerald_leaf',
          }),
          6,
          5,
          'Ritmo nocturno en Midnight Velvet'
        ),
        createNpc(
          'npc_roxana',
          'Roxana',
          'Promotora Midnight Velvet',
          'Coqueta, energética y siempre animando la pista del Lounge +18.',
          normalizeAvatarConfig({
            ...DEFAULT_FEMALE_AVATAR,
            skinColor: '#fde2cf',
            hairStyle: 'space_buns',
            hairColor: '#f472b6',
            topStyle: 'crop',
            topColor: '#db2777',
            bottomStyle: 'shorts',
            bottomColor: '#1e293b',
            shoeStyle: 'heels',
            shoeColor: '#f472b6',
            mouthStyle: 'glossy',
            emblemId: 'neon_star',
          }),
          5,
          10,
          '¡Bienvenidos a la mejor fiesta +18!'
        ),
      ],
    },
  ];

  for (const def of roomDefs) {
    if (rooms.has(def.id)) continue;
    const players = new Map<string, PlayerState>();
    for (const npc of def.npcs) {
      players.set(npc.id, npc);
    }
    const furni: PlacedFurni[] = def.furni.map((f, i) => ({
      id: `${def.id}_f_${i + 1}`,
      itemId: f.itemId,
      x: f.x,
      z: f.z,
      rot: f.rot,
      state: 'on',
      ownerId: johnId,
    }));

    rooms.set(def.id, {
      id: def.id,
      name: def.name,
      ownerId: johnId,
      ownerName: 'Hotel Habbox',
      theme: def.theme,
      privacy: 'public',
      propertyType: def.propertyType,
      width: def.width,
      depth: def.depth,
      isPublic: true,
      maxGuests: 30,
      playerCount: players.size,
      description: def.description,
      adultOnly: def.adultOnly,
      furni,
      players,
      paths: new Map(),
      messages: [
        {
          id: `sys_${def.id}`,
          roomId: def.id,
          senderId: 'system',
          senderName: 'Conserjería',
          text: `Bienvenido a ${def.name}.`,
          createdAt: Date.now(),
          type: 'system',
        },
      ],
    });
  }
}

seedNpcsAndRooms();

// Restore persisted users, custom rooms, modified furni/styles, and lot claims
const savedSnapshot = store.load();
if (savedSnapshot) {
  for (const u of savedSnapshot.users) {
    if (u.role !== 'guest') {
      usersById.set(u.id, u);
    }
  }
  for (const r of savedSnapshot.rooms) {
    if (REMOVED_DEFAULT_ROOM_IDS.has(r.id)) continue;
    const existing = rooms.get(r.id);
    if (!existing) continue;
    existing.furni = Array.isArray(r.furni) ? r.furni : existing.furni;
    existing.floorStyle = r.floorStyle;
    existing.wallStyle = r.wallStyle;
    existing.privacy = ALLOWED_PRIVACY.has(r.privacy) ? r.privacy : existing.privacy;
    existing.isPublic = existing.privacy === 'public';
    existing.adultOnly = existing.adultOnly ?? r.adultOnly;
  }
  if (savedSnapshot.claimedLots && typeof savedSnapshot.claimedLots === 'object') {
    for (const [lotId, claim] of Object.entries(savedSnapshot.claimedLots)) {
      const lot = MAP_LOTS.find((l) => l.id === lotId);
      if (lot && claim && typeof claim.roomId === 'string' && rooms.has(claim.roomId)) {
        lot.roomId = claim.roomId;
        lot.ownerName = claim.ownerName;
      }
    }
  }

  // Idempotently enrich restored default public rooms with botanical vines, moss & herbs
  const botanicalUpgrades: Record<string, Array<{ itemId: string; x: number; z: number; rot: 0 | 90 | 180 | 270 }>> = {
    room_plaza: [
      { itemId: 'wall_hanging_ivy_wall_6', x: 6, z: 0, rot: 0 },
      { itemId: 'wall_hanging_ivy_wall_6', x: 7, z: 0, rot: 0 },
      { itemId: 'plant_bird_paradise_13', x: 0, z: 6, rot: 0 },
      { itemId: 'plant_hanging_vines_7', x: 13, z: 11, rot: 0 },
      { itemId: 'mossfloor_moss_stepping_3', x: 1, z: 8, rot: 0 },
    ],
    room_cafe: [
      { itemId: 'plant_herb_box_9', x: 0, z: 3, rot: 0 },
      { itemId: 'plant_hanging_vines_7', x: 11, z: 8, rot: 0 },
      { itemId: 'wall_ivy_trellis_5', x: 6, z: 0, rot: 0 },
    ],
    room_pool: [
      { itemId: 'plant_bird_paradise_13', x: 0, z: 11, rot: 0 },
      { itemId: 'plant_fern_clump_8', x: 11, z: 6, rot: 0 },
      { itemId: 'mossfloor_moss_stepping_3', x: 2, z: 6, rot: 0 },
      { itemId: 'wall_hanging_ivy_wall_6', x: 5, z: 0, rot: 0 },
    ],
  };

  for (const [rId, extras] of Object.entries(botanicalUpgrades)) {
    const rm = rooms.get(rId);
    if (!rm) continue;
    if (rm.furni.some((f) => f.id.includes('_botanical_v2_'))) continue;
    const roomDto: RoomFullState = {
      id: rm.id,
      name: rm.name,
      ownerId: rm.ownerId,
      ownerName: rm.ownerName,
      theme: rm.theme,
      privacy: rm.privacy,
      propertyType: rm.propertyType,
      width: rm.width,
      depth: rm.depth,
      isPublic: rm.isPublic,
      maxGuests: rm.maxGuests,
      playerCount: rm.playerCount,
      description: rm.description,
      floorStyle: rm.floorStyle,
      wallStyle: rm.wallStyle,
      furni: rm.furni,
      players: [...rm.players.values()],
    };
    extras.forEach((b, idx) => {
      const catItem = getFurniCatalogItem(b.itemId);
      if (!catItem) return;
      if (rm.furni.some((f) => f.itemId === b.itemId && f.x === b.x && f.z === b.z)) return;
      if (canPlaceFurni(b.x, b.z, catItem.w, catItem.d, b.rot, catItem.walkable, roomDto, roomDto.players)) {
        rm.furni.push({
          id: `${rId}_botanical_v2_${idx + 1}`,
          itemId: b.itemId,
          x: b.x,
          z: b.z,
          rot: b.rot,
          state: 'on',
          ownerId: rm.ownerId,
        });
      }
    });
  }
}

store.bindSerializer(() => {
  const claimedLots: Record<string, { roomId: string; ownerName: string }> = {};
  for (const lot of MAP_LOTS) {
    if (lot.roomId) {
      claimedLots[lot.id] = {
        roomId: lot.roomId,
        ownerName: lot.ownerName || 'Propietario',
      };
    }
  }
  return {
    version: 1,
    savedAt: Date.now(),
    users: Array.from(usersById.values()).filter((u) => u.role !== 'guest'),
    rooms: Array.from(rooms.values()).map((r) => ({
      id: r.id,
      name: r.name,
      ownerId: r.ownerId,
      ownerName: r.ownerName,
      theme: r.theme,
      privacy: r.privacy,
      propertyType: r.propertyType,
      width: r.width,
      depth: r.depth,
      isPublic: r.isPublic,
      maxGuests: r.maxGuests,
      description: r.description,
      floorStyle: r.floorStyle,
      wallStyle: r.wallStyle,
      lotId: r.lotId,
      adultOnly: r.adultOnly,
      furni: r.furni,
    })),
    claimedLots,
  };
});

function parseCookie(header: string | undefined, key: string): string | undefined {
  if (!header) return undefined;
  const parts = header.split(';');
  for (const part of parts) {
    const [k, ...v] = part.trim().split('=');
    if (k === key) {
      try {
        return decodeURIComponent(v.join('='));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

function getUserFromRequest(req: express.Request): StoredUser | undefined {
  const auth = req.headers.authorization;
  const bearer = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : undefined;
  const cookieToken = parseCookie(req.headers.cookie, SESSION_COOKIE);
  const token = bearer || cookieToken;
  const verified = tokenManager.verify(token);
  return verified ? usersById.get(verified.userId) : undefined;
}

function createSessionToken(userId: string): string {
  return tokenManager.issue(userId);
}

function sendWs(ws: WebSocket, msg: ServerWsMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastToRoom(roomId: string, msg: ServerWsMessage, excludeWs?: WebSocket) {
  for (const [ws, conn] of connections.entries()) {
    if (conn.roomId === roomId && ws !== excludeWs) {
      sendWs(ws, msg);
    }
  }
}

function broadcastAll(msg: ServerWsMessage) {
  for (const ws of connections.keys()) {
    sendWs(ws, msg);
  }
}

function buildFriendsList(user: StoredUser): FriendInfo[] {
  return user.friends
    .map((fid) => usersById.get(fid))
    .filter((u): u is StoredUser => Boolean(u))
    .map((u) => {
      const conn = onlineUserConn.get(u.id);
      const room = conn?.roomId ? rooms.get(conn.roomId) : undefined;
      return {
        id: u.id,
        username: u.username,
        online: Boolean(conn),
        roomId: room?.id,
        roomName: room?.name,
        avatar: u.avatar,
        role: u.role,
      };
    });
}

function getRoomListAndLots() {
  const roomList = Array.from(rooms.values()).map(toRoomSummary);
  const lots = MAP_LOTS.map((l) => {
    const r = l.roomId ? rooms.get(l.roomId) : undefined;
    return {
      ...l,
      ownerName: r?.ownerName || l.ownerName,
    };
  });
  return { rooms: roomList, mapLots: lots };
}

function computeStage(romance: number, affinity: number): RomanceStage {
  if (romance >= 80) return 'pareja';
  if (romance >= 55) return 'enamorado';
  if (romance >= 30) return 'chispa';
  if (affinity >= 25 || romance >= 10) return 'amistad';
  return 'desconocido';
}

function leaveCurrentRoom(conn: ClientConn) {
  if (!conn.roomId) return;
  const oldRoom = rooms.get(conn.roomId);
  if (oldRoom) {
    oldRoom.players.delete(conn.userId);
    oldRoom.paths.delete(conn.userId);
    broadcastToRoom(oldRoom.id, { type: 'player_left', roomId: oldRoom.id, playerId: conn.userId });
  }
  conn.roomId = null;
}

function joinRoom(conn: ClientConn, roomId: string) {
  const target = rooms.get(roomId);
  const user = usersById.get(conn.userId);
  if (!target || !user) {
    sendWs(conn.ws, { type: 'error', message: 'Sala no encontrada.' });
    return;
  }

  const isStaffMember = user.role === 'superadmin' || user.role === 'staff';
  if (target.privacy === 'private' && target.ownerId !== user.id && !isStaffMember) {
    sendWs(conn.ws, { type: 'error', message: 'Esta sala privada requiere invitación del anfitrión.' });
    return;
  }
  if (target.privacy === 'friends' && target.ownerId !== user.id && !isStaffMember) {
    const owner = usersById.get(target.ownerId);
    const isFriendOfOwner = Boolean(owner?.friends.includes(user.id));
    if (!isFriendOfOwner) {
      sendWs(conn.ws, { type: 'error', message: 'Esta sala está reservada para amigos del anfitrión.' });
      return;
    }
  }
  if (!isStaffMember && target.ownerId !== user.id && target.players.size >= target.maxGuests) {
    sendWs(conn.ws, { type: 'error', message: 'Esta sala ha alcanzado su aforo máximo.' });
    return;
  }

  leaveCurrentRoom(conn);
  conn.roomId = target.id;

  const fullBefore = toRoomFull(target);
  const spawn = findNearestWalkableTile(
    Math.floor(target.width * 0.5),
    target.depth - 2,
    fullBefore,
    user.id
  ) || { x: 1, z: target.depth - 1 };

  const player: PlayerState = {
    id: user.id,
    username: user.username,
    role: user.role,
    avatar: user.avatar,
    x: spawn.x,
    z: spawn.z,
    targetX: spawn.x,
    targetZ: spawn.z,
    dir: 0,
    isSitting: false,
    vipClub: user.vipClub,
    coins: user.coins,
    motto: user.motto,
    partnerId: user.partnerId,
    partnerName: user.partnerName,
  };

  target.players.set(user.id, player);
  sendWs(conn.ws, {
    type: 'room_state',
    room: toRoomFull(target),
    messages: target.messages.slice(-50),
  });
  broadcastToRoom(target.id, { type: 'player_joined', roomId: target.id, player }, conn.ws);
  const meta = getRoomListAndLots();
  broadcastAll({ type: 'rooms_updated', rooms: meta.rooms, mapLots: meta.mapLots });

}

const npcBusySpeaking = new Set<string>();
const npcTaskQueues = new Map<string, Promise<void>>();
const savedPreResortAvatar = new Map<string, Partial<AvatarConfig>>();

function enqueueNpcTask(npcId: string, task: () => Promise<void>): void {
  const prev = npcTaskQueues.get(npcId) ?? Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      npcBusySpeaking.add(npcId);
      try {
        await task();
      } finally {
        npcBusySpeaking.delete(npcId);
      }
    });
  npcTaskQueues.set(npcId, next);
}

function toggleResortAttire(entityId: string, current: AvatarConfig): { avatar: AvatarConfig; isResort: boolean } {
  const currentlyResort = current.outfitStyle === 'resort_swim';
  if (currentlyResort) {
    const saved = savedPreResortAvatar.get(entityId);
    savedPreResortAvatar.delete(entityId);
    const base = current.gender === 'female' ? DEFAULT_FEMALE_AVATAR : DEFAULT_MALE_AVATAR;
    return {
      isResort: false,
      avatar: normalizeAvatarConfig({
        ...current,
        topStyle: saved?.topStyle ?? base.topStyle,
        topColor: saved?.topColor ?? base.topColor,
        jacketStyle: saved?.jacketStyle ?? base.jacketStyle,
        jacketColor: saved?.jacketColor ?? base.jacketColor,
        bottomStyle: saved?.bottomStyle ?? base.bottomStyle,
        bottomColor: saved?.bottomColor ?? base.bottomColor,
        outfitStyle: saved?.outfitStyle ?? 'none',
        shoeStyle: saved?.shoeStyle ?? base.shoeStyle,
        shoeColor: saved?.shoeColor ?? base.shoeColor,
      }),
    };
  }

  savedPreResortAvatar.set(entityId, {
    topStyle: current.topStyle,
    topColor: current.topColor,
    jacketStyle: current.jacketStyle,
    jacketColor: current.jacketColor,
    bottomStyle: current.bottomStyle,
    bottomColor: current.bottomColor,
    outfitStyle: current.outfitStyle,
    shoeStyle: current.shoeStyle,
    shoeColor: current.shoeColor,
  });

  const isFemale = current.gender === 'female';
  return {
    isResort: true,
    avatar: normalizeAvatarConfig({
      ...current,
      topStyle: isFemale ? 'bikini_top' : 'resort_bare',
      topColor: isFemale ? '#be123c' : current.skinColor,
      jacketStyle: 'none',
      bottomStyle: 'swim_brief',
      bottomColor: isFemale ? '#9f1239' : '#0f766e',
      outfitStyle: 'resort_swim',
      shoeStyle: 'barefoot',
      shoeColor: current.skinColor,
    }),
  };
}

function emitNpcRoomSpeech(room: InternalRoom, npc: PlayerState, text: string) {
  npc.bubbleText = text;
  npc.bubbleExpiresAt = Date.now() + 7500;
  broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: npc });

  const chatMsg: ChatMessage = {
    id: `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    roomId: room.id,
    senderId: npc.id,
    senderName: npc.username,
    senderRole: 'staff',
    text,
    createdAt: Date.now(),
    type: 'npc',
  };
  room.messages.push(chatMsg);
  if (room.messages.length > 80) room.messages.shift();
  broadcastToRoom(room.id, { type: 'chat_message', message: chatMsg });
}

async function handleNpcConversation(
  room: InternalRoom,
  user: StoredUser,
  npc: PlayerState,
  text: string,
  action?: BotInteractionAction
) {
  const rel: BotRelationship = user.relationships[npc.id] || {
    botId: npc.id,
    affinity: 15,
    romance: 0,
    stage: 'desconocido',
    lastInteractionAt: Date.now(),
    interactionsCount: 0,
  };

  let affinityDelta = 6;
  let romanceDelta = 0;
  if (action === 'flirt') {
    affinityDelta = 5;
    romanceDelta = 10;
  } else if (action === 'gift_rose') {
    affinityDelta = 8;
    romanceDelta = 14;
  } else if (action === 'compliment' || action === 'dance') {
    affinityDelta = 8;
    romanceDelta = 6;
  } else if (action === 'coffee' || action === 'deep_talk') {
    affinityDelta = 10;
    romanceDelta = 5;
  } else if (action === 'joke') {
    affinityDelta = 9;
    romanceDelta = 2;
  } else if (action === 'toggle_resort_wear') {
    affinityDelta = 4;
    romanceDelta = 4;
  } else if (action === 'romantic_night') {
    affinityDelta = 10;
    romanceDelta = 12;
  } else if (action === 'intimate_moment') {
    affinityDelta = 10;
    romanceDelta = 16;
  }

  const userConn = onlineUserConn.get(user.id);
  if ((action === 'toggle_resort_wear' || action === 'romantic_night' || action === 'intimate_moment') && rel.stage !== 'enamorado' && rel.stage !== 'pareja') {
    if (userConn) {
      sendWs(userConn.ws, {
        type: 'error',
        message: `Alcanza la etapa Enamorado o Pareja con ${npc.username} para desbloquear momentos íntimos de resort.`,
      });
    }
    return;
  }

  rel.affinity = Math.min(100, rel.affinity + affinityDelta);
  rel.romance = Math.min(100, rel.romance + romanceDelta);
  rel.interactionsCount += 1;
  rel.lastInteractionAt = Date.now();
  rel.stage = computeStage(rel.romance, rel.affinity);
  user.relationships[npc.id] = rel;
  persistIfNeeded(user);

  if (userConn) {
    sendWs(userConn.ws, { type: 'bot_relationship', relationship: rel });
  }

  if (action === 'toggle_resort_wear') {
    const toggledNpc = toggleResortAttire(npc.id, npc.avatar);
    npc.avatar = toggledNpc.avatar;
    npc.emote = 'love';
    npc.emoteExpiresAt = Date.now() + 4000;
    broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: npc });

    const playerObj = room.players.get(user.id);
    if (playerObj) {
      const toggledUser = toggleResortAttire(user.id, user.avatar);
      user.avatar = toggledUser.avatar;
      playerObj.avatar = toggledUser.avatar;
      playerObj.emote = 'love';
      playerObj.emoteExpiresAt = Date.now() + 4000;
      if (userConn) sendWs(userConn.ws, { type: 'user_updated', user: toAuthDTO(user) });
      broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: playerObj });
    }
  } else if (action === 'romantic_night' || action === 'intimate_moment' || action === 'flirt' || action === 'gift_rose') {
    npc.emote = 'love';
    npc.emoteExpiresAt = Date.now() + (action === 'intimate_moment' ? 5600 : 4500);
    broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: npc });
    const playerObj = room.players.get(user.id);
    if (playerObj && (action === 'romantic_night' || action === 'intimate_moment' || action === 'gift_rose')) {
      playerObj.emote = 'love';
      playerObj.emoteExpiresAt = Date.now() + (action === 'intimate_moment' ? 5600 : 4500);
      broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: playerObj });
    }
  } else if (action === 'greet') {
    npc.emote = 'wave';
    npc.emoteExpiresAt = Date.now() + 3600;
    broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: npc });
  } else if (action === 'joke') {
    npc.emote = 'laugh';
    npc.emoteExpiresAt = Date.now() + 3600;
    broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: npc });
  } else if (action === 'dance') {
    npc.isSitting = false;
    npc.sittingFurniId = undefined;
    npc.emote = 'dance';
    npc.emoteExpiresAt = Date.now() + 4800;
    broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: npc });
  } else if (action === 'compliment') {
    npc.emote = 'cool';
    npc.emoteExpiresAt = Date.now() + 3400;
    broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: npc });
  }

  const speakerPlayer = room.players.get(user.id);
  if (speakerPlayer && !room.paths.has(npc.id) && !npc.isSitting) {
    const dx = speakerPlayer.x - npc.x;
    const dz = speakerPlayer.z - npc.z;
    if (Math.hypot(dx, dz) > 0.2) {
      npc.dir = Math.round((Math.atan2(dx - dz, dx + dz) * 180) / Math.PI);
      broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: npc });
    }
  }

  enqueueNpcTask(npc.id, async () => {
    if (!room.players.has(npc.id)) return;
    try {
      const recentMessages = room.messages
        .filter((m) => m.type !== 'system')
        .slice(-8)
        .map((m) => ({ sender: m.senderName, text: m.text }));

      const result = await generateNpcReply({
        npcName: npc.username,
        npcRole: npc.npcRole || 'Anfitrión del Hotel',
        npcPersonality: npc.npcPersonality || 'Amable y atento.',
        roomName: room.name,
        roomDescription: room.description,
        playerName: user.username,
        userMessage: text,
        action,
        affinity: rel.affinity,
        romance: rel.romance,
        stage: rel.stage,
        recentMessages,
      });

      if (room.players.has(npc.id)) {
        emitNpcRoomSpeech(room, npc, result.reply);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No fue posible conectar con IA de NPCs.';
      if (err instanceof GeminiQuotaError) {
        console.warn(`[NPC AI quota] ${npc.username}: ${msg}`);
      } else {
        console.warn(`[NPC AI reply] ${npc.username}: ${msg}`);
      }
      if (userConn) {
        sendWs(userConn.ws, { type: 'error', message: msg });
      }
    }
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers (no X-Frame-Options because applet renders inside AI Studio iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '512kb' }));

  // Origin check for cookie-authenticated mutations
  app.use('/api/auth', (req, res, next) => {
    if (req.method === 'POST' && !verifySameOriginMutation(req)) {
      res.status(403).json({ error: 'Origen de solicitud no autorizado.' });
      return;
    }
    next();
  });

  // REST Auth & Health Endpoints
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: rooms.size,
      clients: connections.size,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.get('/api/public-summary', (_req, res) => {
    const publicRooms = Array.from(rooms.values())
      .filter((r) => r.isPublic)
      .map(toRoomSummary);
    const totalActive = publicRooms.reduce((acc, r) => acc + r.playerCount, 0);
    res.json({
      rooms: publicRooms,
      totalPlayers: totalActive,
    });
  });

  app.get('/api/auth/superadmin-status', (_req, res) => {
    const envConfigured = Boolean(process.env.SUPERADMIN_PASSCODE?.trim());
    const persistedClaimed = Boolean(store.getClaimedAdminHash());
    res.json({
      requirePasscode: true,
      needsFirstRunSetup: !envConfigured && !persistedClaimed,
      username: 'John',
      email: 'JohnHadington@gmail.com',
    });
  });

  app.post('/api/auth/claim-superadmin', (req, res) => {
    const ip = getClientIp(req);
    const rl = rateLimiter.check(`sa:${ip}`, 8, 5 * 60_000);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Demasiados intentos. Espera ${rl.retryAfterSec}s antes de reintentar.`,
      });
      return;
    }

    const envPasscode = process.env.SUPERADMIN_PASSCODE?.trim();
    const persistedHash = store.getClaimedAdminHash();
    const provided = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';

    if (envPasscode) {
      if (!provided || !timingSafeSecretMatch(provided, envPasscode)) {
        res.status(401).json({ error: 'Código de acceso Superadmin incorrecto.' });
        return;
      }
    } else if (persistedHash) {
      if (!verifyPassword(provided, persistedHash)) {
        res.status(401).json({ error: 'Código de acceso Superadmin incorrecto.' });
        return;
      }
    } else {
      if (provided.length < 6) {
        res.status(400).json({
          error:
            'Configura una clave maestra de al menos 6 caracteres para activar Director John (o define SUPERADMIN_PASSCODE).',
        });
        return;
      }
      store.setClaimedAdminHash(hashPassword(provided));
    }

    const john = usersById.get('user_superadmin_john');
    if (!john) {
      res.status(500).json({ error: 'Perfil Superadmin no inicializado.' });
      return;
    }
    const token = createSessionToken(john.id);
    res.append('Set-Cookie', formatSessionCookie(SESSION_COOKIE, token, req, 7 * 24 * 60 * 60));
    res.json({ user: toAuthDTO(john), token });
  });

  app.post('/api/auth/register', (req, res) => {
    const ip = getClientIp(req);
    const rl = rateLimiter.check(`reg:${ip}`, 8, 10 * 60_000);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Demasiados registros desde esta red. Espera ${rl.retryAfterSec}s.`,
      });
      return;
    }

    const username = String(req.body?.username || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const avatarRaw = req.body?.avatar as Partial<AvatarConfig> | undefined;

    if (!/^[a-zA-Z0-9À-ÿ _.-]{2,20}$/.test(username)) {
      res.status(400).json({
        error: 'El nombre de usuario debe tener 2–20 caracteres alfanuméricos válidos.',
      });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Formato de correo electrónico inválido.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'La contraseña debe tener entre 6 y 128 caracteres.' });
      return;
    }
    for (const existing of usersById.values()) {
      if (existing.username.toLowerCase() === username.toLowerCase()) {
        res.status(409).json({ error: 'Ese nombre ya está en uso en el hotel.' });
        return;
      }
      if (email && existing.email?.toLowerCase() === email) {
        res.status(409).json({ error: 'Ese correo electrónico ya está registrado.' });
        return;
      }
    }

    const id = `user_${crypto.randomBytes(6).toString('hex')}`;
    const newUser: StoredUser = {
      id,
      username,
      email: email || undefined,
      passwordHash: hashPassword(password),
      role: 'user',
      coins: 3500,
      vipClub: false,
      avatar: normalizeAvatarConfig(avatarRaw),
      motto: 'Nuevo huésped en Habbox',
      unlockedItems: [],
      favoriteAvatars: [],
      avatarHistory: [],
      friends: ['user_superadmin_john'],
      relationships: {},
    };
    usersById.set(id, newUser);
    store.scheduleSave();
    const token = createSessionToken(id);
    res.append('Set-Cookie', formatSessionCookie(SESSION_COOKIE, token, req, 7 * 24 * 60 * 60));
    res.json({ user: toAuthDTO(newUser), token });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = getClientIp(req);
    const rl = rateLimiter.check(`login:${ip}`, 12, 5 * 60_000);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Demasiados intentos de acceso. Espera ${rl.retryAfterSec}s.`,
      });
      return;
    }

    const identifier = String(req.body?.identifier || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const found = Array.from(usersById.values()).find(
      (u) =>
        u.role !== 'guest' &&
        (u.username.toLowerCase() === identifier ||
          (u.email && u.email.toLowerCase() === identifier))
    );
    if (!found || !verifyPassword(password, found.passwordHash)) {
      res.status(401).json({ error: 'Credenciales inválidas. Verifica usuario/correo y contraseña.' });
      return;
    }
    const token = createSessionToken(found.id);
    res.append('Set-Cookie', formatSessionCookie(SESSION_COOKIE, token, req, 7 * 24 * 60 * 60));
    res.json({ user: toAuthDTO(found), token });
  });

  app.post('/api/auth/logout', (req, res) => {
    const auth = req.headers.authorization;
    const bearer = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : undefined;
    const cookieToken = parseCookie(req.headers.cookie, SESSION_COOKIE);
    if (bearer) tokenManager.revoke(bearer);
    if (cookieToken) tokenManager.revoke(cookieToken);
    res.append('Set-Cookie', formatSessionCookie(SESSION_COOKIE, '', req, 0));
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = getUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: 'No autenticado' });
      return;
    }
    res.json({ user: toAuthDTO(user) });
  });

  const httpServer = http.createServer(app);

  // WebSocket Multiplayer Server on /ws with maxPayload guard
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: 64 * 1024,
  });

  wss.on('connection', (rawWs: WebSocket, req: http.IncomingMessage) => {
    const ws = rawWs as HeartbeatSocket;
    ws.isAlive = true;

    const wsOrigin = req.headers.origin;
    const wsHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    let originTrusted = true;
    if (wsOrigin) {
      try {
        originTrusted = Boolean(wsHost) && new URL(wsOrigin).host.toLowerCase() === wsHost;
      } catch {
        originTrusted = false;
      }
    }
    ws.upgradeCookieToken = originTrusted
      ? parseCookie(req.headers.cookie, SESSION_COOKIE)
      : undefined;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (raw) => {
      let msg: ClientWsMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientWsMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'auth_session') {
        let user: StoredUser | undefined;
        const candidateToken = msg.token || ws.upgradeCookieToken;
        const verified = tokenManager.verify(candidateToken);
        if (verified) {
          user = usersById.get(verified.userId);
        }
        if (!user) {
          const guestId = `guest_${crypto.randomBytes(5).toString('hex')}`;
          const guestName =
            String(msg.guestName || '').trim().slice(0, 18) ||
            `Huésped_${Math.floor(100 + Math.random() * 899)}`;
          user = {
            id: guestId,
            username: guestName,
            passwordHash: '',
            role: 'guest',
            coins: 1200,
            vipClub: false,
            avatar: normalizeAvatarConfig(msg.avatar),
            motto: 'Explorando el hotel',
            unlockedItems: [],
            favoriteAvatars: [],
            avatarHistory: [],
            friends: [],
            relationships: {},
          };
          usersById.set(guestId, user);
        }

        const prev = onlineUserConn.get(user.id);
        if (prev && prev.ws !== ws) {
          leaveCurrentRoom(prev);
          connections.delete(prev.ws);
          prev.ws.close(4001, 'Sesión iniciada en otra ventana');
        }

        const conn: ClientConn = { ws, userId: user.id, roomId: null };
        connections.set(ws, conn);
        onlineUserConn.set(user.id, conn);

        const meta = getRoomListAndLots();
        const currentAlert =
          activeHotelAlert && activeHotelAlert.expiresAt > Date.now()
            ? activeHotelAlert
            : null;
        sendWs(ws, {
          type: 'welcome',
          user: toAuthDTO(user),
          rooms: meta.rooms,
          mapLots: meta.mapLots,
          friends: buildFriendsList(user),
          activeAlert: currentAlert,
        });
        for (const rel of Object.values(user.relationships)) {
          sendWs(ws, { type: 'bot_relationship', relationship: rel });
        }

        const requestedRoom =
          typeof msg.initialRoomId === 'string' ? rooms.get(msg.initialRoomId) : undefined;
        const canEnterInitial =
          requestedRoom &&
          (requestedRoom.isPublic ||
            requestedRoom.ownerId === user.id ||
            user.role === 'superadmin' ||
            user.role === 'staff');
        const targetInitial = canEnterInitial && requestedRoom ? requestedRoom.id : 'room_plaza';
        joinRoom(conn, targetInitial);
        return;
      }

      const conn = connections.get(ws);
      if (!conn) return;
      const user = usersById.get(conn.userId);
      if (!user) return;

      // Per-connection burst limit
      const burst = rateLimiter.check(`ws:${user.id}`, 45, 10_000);
      if (!burst.allowed) {
        sendWs(ws, { type: 'error', message: 'Demasiadas acciones seguidas. Respira un segundo.' });
        return;
      }

      const room = conn.roomId ? rooms.get(conn.roomId) : undefined;

      switch (msg.type) {
        case 'join_room': {
          if (typeof msg.roomId !== 'string') break;
          joinRoom(conn, msg.roomId);
          break;
        }

        case 'move': {
          if (!room) break;
          if (!Number.isInteger(msg.x) || !Number.isInteger(msg.z)) break;
          if (msg.x < 0 || msg.x >= room.width || msg.z < 0 || msg.z >= room.depth) break;
          const player = room.players.get(user.id);
          if (!player) break;
          const seatFurni = msg.sitFurniId
            ? room.furni.find((f) => f.id === msg.sitFurniId)
            : undefined;
          const seatItem = seatFurni ? getFurniCatalogItem(seatFurni.itemId) : undefined;
          const validSitId =
            seatFurni && isFurniSittable(seatItem) ? seatFurni.id : undefined;

          const roomFull = toRoomFull(room);
          const curX = Math.round(player.x);
          const curZ = Math.round(player.z);
          const requestedArriveEmote =
            msg.arriveEmote && ALLOWED_EMOTES.has(msg.arriveEmote) ? msg.arriveEmote : undefined;

          if (validSitId && seatFurni && curX === msg.x && curZ === msg.z) {
            room.paths.delete(user.id);
            pendingArrivalEmotes.delete(user.id);
            player.x = msg.x;
            player.z = msg.z;
            player.targetX = msg.x;
            player.targetZ = msg.z;
            player.isSitting = true;
            player.sittingFurniId = validSitId;
            player.dir = getSeatFacingDeg(seatFurni.rot);
            if (requestedArriveEmote) {
              player.emote = requestedArriveEmote;
              player.emoteExpiresAt = Date.now() + (requestedArriveEmote === 'lie' ? 25000 : 4200);
            }
            broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player });
            break;
          }

          const pathTiles = findPathAStar(
            curX,
            curZ,
            msg.x,
            msg.z,
            roomFull,
            user.id,
            validSitId
          );
          if (pathTiles.length > 0) {
            player.isSitting = false;
            player.sittingFurniId = validSitId;
            if (player.emote === 'lie') {
              player.emote = undefined;
              player.emoteExpiresAt = undefined;
            }
            if (requestedArriveEmote) {
              pendingArrivalEmotes.set(user.id, requestedArriveEmote);
            } else {
              pendingArrivalEmotes.delete(user.id);
            }
            room.paths.set(user.id, pathTiles);
            broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player });
          } else if (validSitId && seatFurni) {
            // Try another free cushion tile on the same furniture first
            const fp = getFurniFootprint(seatFurni);
            let seatedAlt = false;
            for (let fx = fp.minX; fx <= fp.maxX && !seatedAlt; fx++) {
              for (let fz = fp.minZ; fz <= fp.maxZ && !seatedAlt; fz++) {
                if (!isTileWalkable(fx, fz, roomFull, user.id, validSitId)) continue;
                if (curX === fx && curZ === fz) {
                  room.paths.delete(user.id);
                  pendingArrivalEmotes.delete(user.id);
                  player.isSitting = true;
                  player.sittingFurniId = validSitId;
                  player.dir = getSeatFacingDeg(seatFurni.rot);
                  if (requestedArriveEmote) {
                    player.emote = requestedArriveEmote;
                    player.emoteExpiresAt = Date.now() + (requestedArriveEmote === 'lie' ? 25000 : 4200);
                  }
                  broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player });
                  seatedAlt = true;
                  break;
                }
                const altPath = findPathAStar(curX, curZ, fx, fz, roomFull, user.id, validSitId);
                if (altPath.length > 0) {
                  player.isSitting = false;
                  player.sittingFurniId = validSitId;
                  if (player.emote === 'lie') {
                    player.emote = undefined;
                    player.emoteExpiresAt = undefined;
                  }
                  if (requestedArriveEmote) {
                    pendingArrivalEmotes.set(user.id, requestedArriveEmote);
                  } else {
                    pendingArrivalEmotes.delete(user.id);
                  }
                  room.paths.set(user.id, altPath);
                  broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player });
                  seatedAlt = true;
                }
              }
            }
            if (!seatedAlt) {
              const near = findNearestWalkableTile(msg.x, msg.z, roomFull, user.id);
              if (near) {
                const nearPath = findPathAStar(curX, curZ, near.x, near.z, roomFull, user.id);
                if (nearPath.length > 0) {
                  player.isSitting = false;
                  player.sittingFurniId = undefined;
                  pendingArrivalEmotes.delete(user.id);
                  room.paths.set(user.id, nearPath);
                  broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player });
                }
              }
            }
          }
          break;
        }

        case 'emote': {
          if (!room) break;
          if (!ALLOWED_EMOTES.has(msg.emote)) break;
          const player = room.players.get(user.id);
          if (!player) break;
          player.emote = msg.emote;
          player.emoteExpiresAt = Date.now() + (msg.emote === 'lie' ? 25000 : 3400);
          broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player });
          break;
        }

        case 'chat': {
          if (!room) break;
          const chatRl = rateLimiter.check(`chat:${user.id}`, 8, 15_000);
          if (!chatRl.allowed) {
            sendWs(ws, { type: 'error', message: `Chat rápido: espera ${chatRl.retryAfterSec}s.` });
            break;
          }
          const clean = String(msg.text || '').trim().slice(0, 220);
          if (!clean) break;
          if (clean.toLowerCase().startsWith('/alerta ')) {
            emitHotelAlert(
              ws,
              user,
              'Comunicado de Dirección',
              clean.slice(8),
              'event',
              room.isPublic ? room.id : undefined
            );
            break;
          }
          const player = room.players.get(user.id);
          if (player) {
            player.bubbleText = clean;
            player.bubbleExpiresAt = Date.now() + 6500;
            broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player });
          }
          const chatMsg: ChatMessage = {
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            roomId: room.id,
            senderId: user.id,
            senderName: user.username,
            senderRole: user.role,
            text: clean,
            createdAt: Date.now(),
            type: 'chat',
          };
          room.messages.push(chatMsg);
          if (room.messages.length > 80) room.messages.shift();
          broadcastToRoom(room.id, { type: 'chat_message', message: chatMsg });

          // Route to mentioned, nearest, or primary NPC in the room so multi-NPC rooms always respond intelligently
          const npcs = Array.from(room.players.values()).filter((p) => p.isNpc);
          let targetNpc: PlayerState | undefined =
            (msg.targetNpcId && npcs.find((n) => n.id === msg.targetNpcId)) ||
            npcs.find((n) => clean.toLowerCase().includes(n.username.toLowerCase()));

          if (!targetNpc && npcs.length > 0 && player) {
            const sortedByDist = [...npcs].sort(
              (a, b) =>
                Math.hypot(a.x - player.x, a.z - player.z) -
                Math.hypot(b.x - player.x, b.z - player.z)
            );
            targetNpc = sortedByDist[0];
          } else if (!targetNpc && npcs.length > 0) {
            targetNpc = npcs[0];
          }

          if (targetNpc) {
            void handleNpcConversation(room, user, targetNpc, clean);
          }
          break;
        }

        case 'send_hotel_alert': {
          emitHotelAlert(
            ws,
            user,
            msg.title,
            msg.message,
            msg.priority,
            msg.targetRoomId
          );
          break;
        }

        case 'whisper': {
          if (!room) break;
          const wRl = rateLimiter.check(`whisper:${user.id}`, 10, 15_000);
          if (!wRl.allowed) {
            sendWs(ws, { type: 'error', message: `Espera ${wRl.retryAfterSec}s para enviar otro susurro.` });
            break;
          }
          if (typeof msg.targetId !== 'string' || msg.targetId === user.id) break;
          const clean = String(msg.text || '').trim().slice(0, 200);
          if (!clean) break;
          const targetPlayer = room.players.get(msg.targetId);
          if (targetPlayer?.isNpc) {
            void handleNpcConversation(room, user, targetPlayer, clean);
            break;
          }
          const targetUser = usersById.get(msg.targetId);
          const targetConn = onlineUserConn.get(msg.targetId);
          if (!targetUser || !targetConn) {
            sendWs(ws, { type: 'error', message: 'Ese huésped no está en línea en este momento.' });
            break;
          }
          const now = Date.now();
          sendWs(ws, {
            type: 'chat_message',
            message: {
              id: `wh_out_${now}_${Math.random().toString(36).slice(2, 6)}`,
              roomId: room.id,
              senderId: user.id,
              senderName: `${user.username} → ${targetUser.username}`,
              senderRole: user.role,
              text: clean,
              createdAt: now,
              type: 'whisper',
            },
          });
          sendWs(targetConn.ws, {
            type: 'chat_message',
            message: {
              id: `wh_in_${now}_${Math.random().toString(36).slice(2, 6)}`,
              roomId: targetConn.roomId || room.id,
              senderId: user.id,
              senderName: `${user.username} (susurro)`,
              senderRole: user.role,
              text: clean,
              createdAt: now,
              type: 'whisper',
            },
          });
          break;
        }

        case 'bot_interact': {
          if (!room) break;
          if (!ALLOWED_BOT_ACTIONS.has(msg.action)) break;
          const botRl = rateLimiter.check(`bot:${user.id}`, 6, 20_000);
          if (!botRl.allowed) {
            sendWs(ws, { type: 'error', message: `Espera ${botRl.retryAfterSec}s antes de otra interacción IA.` });
            break;
          }
          const npc = room.players.get(msg.botId);
          if (!npc || !npc.isNpc) break;
          const cleanPrompt = msg.customPrompt?.trim().slice(0, 220);
          if (cleanPrompt) {
            const player = room.players.get(user.id);
            if (player) {
              player.bubbleText = cleanPrompt;
              player.bubbleExpiresAt = Date.now() + 6500;
              broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player });
            }
            const chatMsg: ChatMessage = {
              id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              roomId: room.id,
              senderId: user.id,
              senderName: user.username,
              senderRole: user.role,
              text: cleanPrompt,
              createdAt: Date.now(),
              type: 'chat',
            };
            room.messages.push(chatMsg);
            if (room.messages.length > 80) room.messages.shift();
            broadcastToRoom(room.id, { type: 'chat_message', message: chatMsg });
          }
          const prompt = cleanPrompt || `Acción: ${msg.action}`;
          void handleNpcConversation(room, user, npc, prompt, msg.action);
          break;
        }

        case 'update_avatar': {
          const normalized = normalizeAvatarConfig(msg.avatar);
          user.avatar = normalized;
          if (typeof msg.motto === 'string') {
            user.motto = msg.motto.trim().slice(0, 80);
          }
          user.avatarHistory.unshift({
            id: `hist_${Date.now()}`,
            name: msg.saveName || `Look ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`,
            avatar: normalized,
            updatedAt: Date.now(),
          });
          if (user.avatarHistory.length > 8) user.avatarHistory.pop();
          persistIfNeeded(user);

          sendWs(ws, { type: 'user_updated', user: toAuthDTO(user) });
          if (room) {
            const p = room.players.get(user.id);
            if (p) {
              p.avatar = normalized;
              p.motto = user.motto;
              broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: p });
            }
          }
          break;
        }

        case 'save_favorite_avatar': {
          const fav: AvatarProfileRecord = {
            id: `fav_${Date.now()}`,
            name: String(msg.name || 'Estilo Guardado').trim().slice(0, 28) || 'Estilo Guardado',
            avatar: normalizeAvatarConfig(msg.avatar),
            updatedAt: Date.now(),
          };
          user.favoriteAvatars.unshift(fav);
          if (user.favoriteAvatars.length > 12) user.favoriteAvatars.pop();
          persistIfNeeded(user);
          sendWs(ws, { type: 'user_updated', user: toAuthDTO(user) });
          break;
        }

        case 'delete_favorite_avatar': {
          if (typeof msg.id !== 'string') break;
          user.favoriteAvatars = user.favoriteAvatars.filter((f) => f.id !== msg.id);
          persistIfNeeded(user);
          sendWs(ws, { type: 'user_updated', user: toAuthDTO(user) });
          break;
        }

        case 'place_furni': {
          if (!room) break;
          const placeRl = rateLimiter.check(`furni:${user.id}`, 15, 15_000);
          if (!placeRl.allowed) {
            sendWs(ws, { type: 'error', message: `Espera ${placeRl.retryAfterSec}s para colocar más muebles.` });
            break;
          }
          if (!Number.isInteger(msg.x) || !Number.isInteger(msg.z) || !isValidRotation(msg.rot)) break;
          const isOwnerOrStaff =
            room.ownerId === user.id || user.role === 'superadmin' || user.role === 'staff';
          if (!isOwnerOrStaff) {
            sendWs(ws, {
              type: 'error',
              message: 'Solo puedes colocar furnis en tus propias salas o con rango Staff.',
            });
            break;
          }
          const catItem = getFurniCatalogItem(msg.itemId);
          if (!catItem) break;
          if (catItem.vipOnly && !user.vipClub && user.role !== 'superadmin') {
            sendWs(ws, { type: 'error', message: 'Este furni exclusivo requiere Club VIP Black.' });
            break;
          }
          const isFreeStaff = user.role === 'superadmin' || user.role === 'staff';
          if (!isFreeStaff && user.coins < catItem.price) {
            sendWs(ws, { type: 'error', message: 'Créditos insuficientes para adquirir este furni.' });
            break;
          }

          const roomFull = toRoomFull(room);
          if (
            !canPlaceFurni(
              msg.x,
              msg.z,
              catItem.w,
              catItem.d,
              msg.rot,
              catItem.walkable,
              roomFull,
              roomFull.players
            )
          ) {
            sendWs(ws, { type: 'error', message: 'Esa casilla está ocupada o fuera de los límites.' });
            break;
          }

          if (!isFreeStaff) {
            user.coins -= catItem.price;
            sendWs(ws, { type: 'user_updated', user: toAuthDTO(user) });
          }

          const placed: PlacedFurni = {
            id: `pf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            itemId: catItem.id,
            x: msg.x,
            z: msg.z,
            rot: msg.rot,
            state: 'on',
            ownerId: user.id,
          };
          room.furni.push(placed);
          store.scheduleSave();
          broadcastToRoom(room.id, { type: 'furni_placed', roomId: room.id, furni: placed });
          break;
        }

        case 'move_furni': {
          if (!room || typeof msg.furniId !== 'string') break;
          const moveRl = rateLimiter.check(`furni:${user.id}`, 30, 15_000);
          if (!moveRl.allowed) {
            sendWs(ws, { type: 'error', message: `Espera ${moveRl.retryAfterSec}s para seguir moviendo muebles.` });
            break;
          }
          if (!Number.isInteger(msg.x) || !Number.isInteger(msg.z)) break;
          if (msg.rot !== undefined && !isValidRotation(msg.rot)) break;
          const isOwnerOrStaff =
            room.ownerId === user.id || user.role === 'superadmin' || user.role === 'staff';
          if (!isOwnerOrStaff) {
            sendWs(ws, {
              type: 'error',
              message: 'Solo puedes mover furnis en tus propias salas o con rango Staff.',
            });
            break;
          }
          const f = room.furni.find((item) => item.id === msg.furniId);
          if (!f) break;
          const catItem = getFurniCatalogItem(f.itemId);
          if (!catItem) break;
          const targetRot = msg.rot ?? f.rot;
          const roomFull = toRoomFull(room);
          if (
            !canPlaceFurni(
              msg.x,
              msg.z,
              catItem.w,
              catItem.d,
              targetRot,
              catItem.walkable,
              roomFull,
              roomFull.players,
              f.id
            )
          ) {
            sendWs(ws, { type: 'error', message: 'No se puede mover ahí: casilla ocupada o fuera de los límites.' });
            break;
          }
          f.x = msg.x;
          f.z = msg.z;
          f.rot = targetRot;
          for (const pl of room.players.values()) {
            if (pl.sittingFurniId === f.id) {
              pl.isSitting = false;
              pl.sittingFurniId = undefined;
              broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: pl });
            }
          }
          store.scheduleSave();
          broadcastToRoom(room.id, { type: 'furni_updated', roomId: room.id, furni: f });
          break;
        }

        case 'toggle_furni': {
          if (!room || typeof msg.furniId !== 'string') break;
          const f = room.furni.find((item) => item.id === msg.furniId);
          if (!f) break;
          f.state = f.state === 'off' ? 'on' : 'off';
          store.scheduleSave();
          broadcastToRoom(room.id, { type: 'furni_updated', roomId: room.id, furni: f });
          break;
        }

        case 'rotate_furni': {
          if (!room || typeof msg.furniId !== 'string') break;
          if (room.ownerId !== user.id && user.role !== 'superadmin' && user.role !== 'staff') break;
          const f = room.furni.find((item) => item.id === msg.furniId);
          if (!f) break;
          const catItem = getFurniCatalogItem(f.itemId);
          const nextRot = (((f.rot + 90) % 360) as 0 | 90 | 180 | 270);
          if (catItem) {
            const roomFull = toRoomFull(room);
            if (
              !canPlaceFurni(
                f.x,
                f.z,
                catItem.w,
                catItem.d,
                nextRot,
                catItem.walkable,
                roomFull,
                roomFull.players,
                f.id
              )
            ) {
              sendWs(ws, { type: 'error', message: 'No hay espacio libre para rotar este mueble aquí.' });
              break;
            }
          }
          f.rot = nextRot;
          store.scheduleSave();
          broadcastToRoom(room.id, { type: 'furni_updated', roomId: room.id, furni: f });
          break;
        }

        case 'remove_furni': {
          if (!room || typeof msg.furniId !== 'string') break;
          if (room.ownerId !== user.id && user.role !== 'superadmin' && user.role !== 'staff') break;
          const idx = room.furni.findIndex((item) => item.id === msg.furniId);
          if (idx === -1) break;
          const removedId = room.furni[idx].id;
          room.furni.splice(idx, 1);
          for (const pl of room.players.values()) {
            if (pl.sittingFurniId === removedId) {
              pl.isSitting = false;
              pl.sittingFurniId = undefined;
              broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: pl });
            }
          }
          store.scheduleSave();
          broadcastToRoom(room.id, { type: 'furni_removed', roomId: room.id, furniId: msg.furniId });
          break;
        }

        case 'create_room': {
          const createRl = rateLimiter.check(`room:${user.id}`, 3, 60_000);
          if (!createRl.allowed) {
            sendWs(ws, { type: 'error', message: `Espera ${createRl.retryAfterSec}s antes de inaugurar otra sala.` });
            break;
          }
          const isStaffUser = user.role === 'superadmin' || user.role === 'staff';
          const ownedCount = Array.from(rooms.values()).filter((r) => r.ownerId === user.id).length;
          if (!isStaffUser && ownedCount >= MAX_CUSTOM_ROOMS_PER_USER) {
            sendWs(ws, {
              type: 'error',
              message: `Has alcanzado el máximo de ${MAX_CUSTOM_ROOMS_PER_USER} salas personales.`,
            });
            break;
          }

          const theme: RoomTheme = ALLOWED_ROOM_THEMES.has(msg.theme) ? msg.theme : 'penthouse';
          const privacy: RoomPrivacy = ALLOWED_PRIVACY.has(msg.privacy) ? msg.privacy : 'public';
          const propertyType: PropertyType = ALLOWED_PROPERTY_TYPES.has(msg.propertyType)
            ? msg.propertyType
            : 'suite';
          const roomName = String(msg.name || `Suite de ${user.username}`).trim().slice(0, 32);
          if (roomName.length < 2) {
            sendWs(ws, { type: 'error', message: 'El nombre de la sala debe tener al menos 2 caracteres.' });
            break;
          }

          let claimedLot: MapLotSummary | undefined;
          if (msg.lotId) {
            claimedLot = MAP_LOTS.find((l) => l.id === msg.lotId);
            if (!claimedLot) {
              sendWs(ws, { type: 'error', message: 'Solar del distrito no encontrado.' });
              break;
            }
            if (claimedLot.roomId) {
              sendWs(ws, { type: 'error', message: 'Ese solar ya pertenece a otro propietario.' });
              break;
            }
            if (claimedLot.vipOnly && !user.vipClub && !isStaffUser) {
              sendWs(ws, { type: 'error', message: 'Este solar exclusivo requiere Club VIP Black.' });
              break;
            }
            if (claimedLot.price > 0 && !isStaffUser) {
              if (user.coins < claimedLot.price) {
                sendWs(ws, {
                  type: 'error',
                  message: `Necesitas ${claimedLot.price}c para adquirir este solar.`,
                });
                break;
              }
              user.coins -= claimedLot.price;
              sendWs(ws, { type: 'user_updated', user: toAuthDTO(user) });
            }
          }

          const newId = `room_custom_${crypto.randomBytes(4).toString('hex')}`;
          const newRoom: InternalRoom = {
            id: newId,
            name: roomName,
            ownerId: user.id,
            ownerName: user.username,
            theme,
            privacy,
            propertyType,
            width: 12,
            depth: 10,
            isPublic: privacy === 'public',
            maxGuests: 24,
            playerCount: 0,
            description: `Propiedad privada creada por ${user.username}.`,
            lotId: claimedLot?.id,
            furni: [
              { id: `${newId}_f1`, itemId: 'sofa_chesterfield_1', x: 3, z: 2, rot: 0, state: 'on', ownerId: user.id },
              { id: `${newId}_f2`, itemId: 'plant_monstera_1', x: 0, z: 0, rot: 0, state: 'on', ownerId: user.id },
              { id: `${newId}_f3`, itemId: 'lamp_arc_lamp_1', x: 2, z: 2, rot: 0, state: 'on', ownerId: user.id },
            ],
            players: new Map(),
            paths: new Map(),
            messages: [
              {
                id: `sys_${newId}`,
                roomId: newId,
                senderId: 'system',
                senderName: 'Conserjería',
                text: `Bienvenidos a la nueva sala de ${user.username}.`,
                createdAt: Date.now(),
                type: 'system',
              },
            ],
          };
          rooms.set(newId, newRoom);
          if (claimedLot) {
            claimedLot.roomId = newId;
            claimedLot.ownerName = user.username;
          }
          store.scheduleSave();
          const meta = getRoomListAndLots();
          broadcastAll({ type: 'rooms_updated', rooms: meta.rooms, mapLots: meta.mapLots });
          joinRoom(conn, newId);
          break;
        }

        case 'update_room_style': {
          if (typeof msg.roomId !== 'string') break;
          const target = rooms.get(msg.roomId);
          if (!target) break;
          if (target.ownerId !== user.id && user.role !== 'superadmin' && user.role !== 'staff') break;
          if (typeof msg.floorStyle === 'string') {
            const safeFloor = sanitizeHexColor(msg.floorStyle);
            if (safeFloor || /^[a-z0-9_-]{1,24}$/i.test(msg.floorStyle)) {
              target.floorStyle = msg.floorStyle.slice(0, 24);
            }
          }
          if (typeof msg.wallStyle === 'string') {
            const safeWall = sanitizeHexColor(msg.wallStyle);
            if (safeWall || /^[a-z0-9_-]{1,24}$/i.test(msg.wallStyle)) {
              target.wallStyle = msg.wallStyle.slice(0, 24);
            }
          }
          if (msg.privacy && ALLOWED_PRIVACY.has(msg.privacy)) {
            target.privacy = msg.privacy;
            target.isPublic = msg.privacy === 'public';
          }
          store.scheduleSave();
          broadcastToRoom(target.id, {
            type: 'room_state',
            room: toRoomFull(target),
            messages: target.messages.slice(-50),
          });
          break;
        }

        case 'add_friend': {
          if (typeof msg.targetId !== 'string' || msg.targetId === user.id) break;
          const targetUser = usersById.get(msg.targetId);
          if (!targetUser) break;
          const alreadyFriends =
            user.friends.includes(targetUser.id) && targetUser.friends.includes(user.id);
          if (!user.friends.includes(targetUser.id)) user.friends.push(targetUser.id);
          if (!targetUser.friends.includes(user.id)) targetUser.friends.push(user.id);
          persistIfNeeded(user);
          persistIfNeeded(targetUser);
          sendWs(ws, { type: 'friends_updated', friends: buildFriendsList(user) });
          const targetConn = onlineUserConn.get(targetUser.id);
          if (targetConn) {
            sendWs(targetConn.ws, {
              type: 'friends_updated',
              friends: buildFriendsList(targetUser),
            });
            if (!alreadyFriends) {
              const senderRoom = conn.roomId ? rooms.get(conn.roomId) : undefined;
              sendWs(targetConn.ws, {
                type: 'friend_added',
                friend: {
                  id: user.id,
                  username: user.username,
                  avatar: user.avatar,
                  roomId: conn.roomId || undefined,
                  roomName: senderRoom?.name,
                },
                createdAt: Date.now(),
              });
            }
          }
          break;
        }

        case 'invite_friend': {
          if (typeof msg.targetId !== 'string' || typeof msg.roomId !== 'string') break;
          const invRl = rateLimiter.check(`invite:${user.id}`, 6, 30_000);
          if (!invRl.allowed) {
            sendWs(ws, { type: 'error', message: `Espera ${invRl.retryAfterSec}s antes de enviar otra invitación.` });
            break;
          }
          const isStaffUser = user.role === 'superadmin' || user.role === 'staff';
          if (!isStaffUser && !user.friends.includes(msg.targetId)) break;
          const targetConn = onlineUserConn.get(msg.targetId);
          const targetRoom = rooms.get(msg.roomId);
          if (!targetConn || !targetRoom) break;
          if (!targetRoom.isPublic && targetRoom.ownerId !== user.id && !isStaffUser) break;
          sendWs(targetConn.ws, {
            type: 'room_invite',
            invite: {
              id: `inv_${Date.now()}`,
              fromId: user.id,
              fromName: user.username,
              roomId: targetRoom.id,
              roomName: targetRoom.name,
              createdAt: Date.now(),
            },
          });
          break;
        }

        case 'buy_vip_club': {
          if (user.vipClub) break;
          if (user.coins < 500 && user.role !== 'superadmin') {
            sendWs(ws, { type: 'error', message: 'Necesitas 500 créditos para unirte al Club VIP Black.' });
            break;
          }
          if (user.role !== 'superadmin') user.coins -= 500;
          user.vipClub = true;
          if (user.role === 'user') user.role = 'vip';
          persistIfNeeded(user);
          sendWs(ws, { type: 'user_updated', user: toAuthDTO(user) });
          if (room) {
            const p = room.players.get(user.id);
            if (p) {
              p.vipClub = true;
              p.role = user.role;
              broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: p });
            }
          }
          break;
        }

        case 'propose_partner': {
          if (typeof msg.targetId !== 'string' || msg.targetId === user.id) break;
          const targetUser = usersById.get(msg.targetId);
          const targetConn = onlineUserConn.get(msg.targetId);
          if (!targetUser || !targetConn) {
            sendWs(ws, { type: 'error', message: 'Ese huésped no está conectado en este momento.' });
            break;
          }
          if (user.partnerId === targetUser.id) {
            sendWs(ws, { type: 'error', message: `Ya eres pareja de ${targetUser.username}.` });
            break;
          }
          let pending = pendingPartnerProposals.get(targetUser.id);
          if (!pending) {
            pending = new Set<string>();
            pendingPartnerProposals.set(targetUser.id, pending);
          }
          pending.add(user.id);
          sendWs(targetConn.ws, {
            type: 'partner_proposal',
            fromId: user.id,
            fromName: user.username,
          });
          sendWs(ws, {
            type: 'error',
            message: `Propuesta de pareja enviada a ${targetUser.username}.`,
          });
          break;
        }

        case 'respond_partner': {
          if (typeof msg.fromId !== 'string') break;
          const pendingForUser = pendingPartnerProposals.get(user.id);
          if (!pendingForUser || !pendingForUser.has(msg.fromId)) {
            sendWs(ws, {
              type: 'error',
              message: 'No hay ninguna propuesta de pareja pendiente de ese huésped.',
            });
            break;
          }
          pendingForUser.delete(msg.fromId);
          if (pendingForUser.size === 0) pendingPartnerProposals.delete(user.id);

          const fromUser = usersById.get(msg.fromId);
          const fromConn = onlineUserConn.get(msg.fromId);
          if (!fromUser) break;
          if (!msg.accept) {
            if (fromConn) {
              sendWs(fromConn.ws, {
                type: 'error',
                message: `${user.username} rechazó la propuesta por ahora.`,
              });
            }
            break;
          }

          // Clear any previous partner links cleanly
          if (user.partnerId) {
            const prevPartner = usersById.get(user.partnerId);
            if (prevPartner) {
              prevPartner.partnerId = undefined;
              prevPartner.partnerName = undefined;
              const prevConn = onlineUserConn.get(prevPartner.id);
              if (prevConn) sendWs(prevConn.ws, { type: 'user_updated', user: toAuthDTO(prevPartner) });
            }
          }
          if (fromUser.partnerId) {
            const prevFromPartner = usersById.get(fromUser.partnerId);
            if (prevFromPartner) {
              prevFromPartner.partnerId = undefined;
              prevFromPartner.partnerName = undefined;
              const prevConn = onlineUserConn.get(prevFromPartner.id);
              if (prevConn) sendWs(prevConn.ws, { type: 'user_updated', user: toAuthDTO(prevFromPartner) });
            }
          }

          user.partnerId = fromUser.id;
          user.partnerName = fromUser.username;
          fromUser.partnerId = user.id;
          fromUser.partnerName = user.username;
          persistIfNeeded(user);

          sendWs(ws, { type: 'user_updated', user: toAuthDTO(user) });
          if (fromConn) sendWs(fromConn.ws, { type: 'user_updated', user: toAuthDTO(fromUser) });

          for (const r of rooms.values()) {
            const p1 = r.players.get(user.id);
            if (p1) {
              p1.partnerId = user.partnerId;
              p1.partnerName = user.partnerName;
              p1.emote = 'love';
              p1.emoteExpiresAt = Date.now() + 4500;
              broadcastToRoom(r.id, { type: 'player_updated', roomId: r.id, player: p1 });
            }
            const p2 = r.players.get(fromUser.id);
            if (p2) {
              p2.partnerId = fromUser.partnerId;
              p2.partnerName = fromUser.partnerName;
              p2.emote = 'love';
              p2.emoteExpiresAt = Date.now() + 4500;
              broadcastToRoom(r.id, { type: 'player_updated', roomId: r.id, player: p2 });
            }
          }

          if (room) {
            const notice: ChatMessage = {
              id: `sys_couple_${Date.now()}`,
              roomId: room.id,
              senderId: 'system',
              senderName: 'Conserjería',
              text: `♥ ${fromUser.username} y ${user.username} ahora son pareja oficial en el hotel.`,
              createdAt: Date.now(),
              type: 'system',
            };
            room.messages.push(notice);
            if (room.messages.length > 80) room.messages.shift();
            broadcastToRoom(room.id, { type: 'chat_message', message: notice });
          }
          break;
        }

        case 'break_partner': {
          const oldPartnerId = user.partnerId;
          user.partnerId = undefined;
          user.partnerName = undefined;
          if (user.avatar.outfitStyle === 'resort_swim') {
            user.avatar = toggleResortAttire(user.id, user.avatar).avatar;
          }
          persistIfNeeded(user);
          sendWs(ws, { type: 'user_updated', user: toAuthDTO(user) });

          if (oldPartnerId) {
            const partnerUser = usersById.get(oldPartnerId);
            if (partnerUser) {
              partnerUser.partnerId = undefined;
              partnerUser.partnerName = undefined;
              if (partnerUser.avatar.outfitStyle === 'resort_swim') {
                partnerUser.avatar = toggleResortAttire(partnerUser.id, partnerUser.avatar).avatar;
              }
              const pConn = onlineUserConn.get(partnerUser.id);
              if (pConn) {
                sendWs(pConn.ws, { type: 'user_updated', user: toAuthDTO(partnerUser) });
                sendWs(pConn.ws, {
                  type: 'error',
                  message: `${user.username} finalizó el vínculo de pareja.`,
                });
              }
            }
          }

          for (const r of rooms.values()) {
            for (const pid of [user.id, oldPartnerId].filter((x): x is string => Boolean(x))) {
              const p = r.players.get(pid);
              const u = usersById.get(pid);
              if (p && u) {
                p.partnerId = undefined;
                p.partnerName = undefined;
                p.avatar = u.avatar;
                broadcastToRoom(r.id, { type: 'player_updated', roomId: r.id, player: p });
              }
            }
          }
          break;
        }

        case 'couple_action': {
          if (!room) break;
          if (!ALLOWED_COUPLE_ACTIONS.has(msg.action)) break;
          if (!user.partnerId || user.partnerId !== msg.targetId) {
            sendWs(ws, { type: 'error', message: 'Deben ser pareja oficial para usar acciones de pareja.' });
            break;
          }
          const selfPlayer = room.players.get(user.id);
          const partnerUser = usersById.get(msg.targetId);
          const partnerPlayer = room.players.get(msg.targetId);

          if (msg.action === 'toggle_resort_wear') {
            const toggled = toggleResortAttire(user.id, user.avatar);
            user.avatar = toggled.avatar;
            persistIfNeeded(user);
            sendWs(ws, { type: 'user_updated', user: toAuthDTO(user) });
            if (selfPlayer) {
              selfPlayer.avatar = toggled.avatar;
              selfPlayer.emote = 'love';
              selfPlayer.emoteExpiresAt = Date.now() + 3400;
              broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: selfPlayer });
            }
            sendWs(ws, {
              type: 'error',
              message: toggled.isResort
                ? 'Modo Resort / Poca Ropa activado.'
                : 'Has vuelto a tu vestuario habitual.',
            });
            break;
          }

          const momentLabel =
            msg.action === 'kiss'
              ? `le da un beso romántico a ${partnerUser?.username || 'su pareja'} ♥`
              : msg.action === 'cuddle'
              ? `abraza con cariño a ${partnerUser?.username || 'su pareja'} ♥`
              : msg.action === 'intimate_moment'
              ? `comparte un encuentro íntimo y reservado en suite (+18) con ${partnerUser?.username || 'su pareja'} ♥`
              : `comparte una velada romántica en suite con ${partnerUser?.username || 'su pareja'} ♥`;

          const durationMs = msg.action === 'intimate_moment' ? 5600 : 4500;
          if (selfPlayer) {
            selfPlayer.emote = 'love';
            selfPlayer.emoteExpiresAt = Date.now() + durationMs;
            selfPlayer.bubbleText = `♥ ${momentLabel}`;
            selfPlayer.bubbleExpiresAt = Date.now() + 5200;
            broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: selfPlayer });
          }
          if (partnerPlayer) {
            partnerPlayer.emote = 'love';
            partnerPlayer.emoteExpiresAt = Date.now() + durationMs;
            broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player: partnerPlayer });
          }
          const notice: ChatMessage = {
            id: `sys_rom_${Date.now()}`,
            roomId: room.id,
            senderId: 'system',
            senderName: 'Romance +18',
            text: `♥ ${user.username} ${momentLabel}`,
            createdAt: Date.now(),
            type: 'system',
          };
          room.messages.push(notice);
          if (room.messages.length > 80) room.messages.shift();
          broadcastToRoom(room.id, { type: 'chat_message', message: notice });
          break;
        }
      }
    });

    ws.on('close', () => {
      const conn = connections.get(ws);
      if (conn) {
        leaveCurrentRoom(conn);
        connections.delete(ws);
        if (onlineUserConn.get(conn.userId)?.ws === ws) {
          onlineUserConn.delete(conn.userId);
          const closingUser = usersById.get(conn.userId);
          if (closingUser?.role === 'guest') {
            pendingPartnerProposals.delete(conn.userId);
            pendingArrivalEmotes.delete(conn.userId);
            savedPreResortAvatar.delete(conn.userId);
            if (closingUser.partnerId) {
              const pUser = usersById.get(closingUser.partnerId);
              if (pUser) {
                pUser.partnerId = undefined;
                pUser.partnerName = undefined;
                const pConn = onlineUserConn.get(pUser.id);
                if (pConn) sendWs(pConn.ws, { type: 'user_updated', user: toAuthDTO(pUser) });
              }
            }
            usersById.delete(conn.userId);
          }
        }
        const meta = getRoomListAndLots();
        broadcastAll({ type: 'rooms_updated', rooms: meta.rooms, mapLots: meta.mapLots });
      }
    });
  });

  // WebSocket 30s ping/pong heartbeat sweep to clean up stale connections
  const heartbeatInterval = setInterval(() => {
    for (const rawWs of wss.clients) {
      const sock = rawWs as HeartbeatSocket;
      if (sock.isAlive === false) {
        sock.terminate();
        continue;
      }
      sock.isAlive = false;
      sock.ping();
    }
  }, 30_000);

  // Authoritative smooth movement & bubble expiration loop (every 95ms)
  const movementInterval = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      for (const [pid, player] of room.players.entries()) {
        let changed = false;

        if (player.bubbleExpiresAt && now > player.bubbleExpiresAt) {
          player.bubbleText = undefined;
          player.bubbleExpiresAt = undefined;
          changed = true;
        }
        if (player.emoteExpiresAt && now > player.emoteExpiresAt) {
          player.emote = null;
          player.emoteExpiresAt = undefined;
          changed = true;
        }

        const pathQueue = room.paths.get(pid);
        if (pathQueue && pathQueue.length > 0) {
          const next = pathQueue[0];
          const finalNode = pathQueue[pathQueue.length - 1];
          const dx = next.x - player.x;
          const dz = next.z - player.z;
          const dist = Math.hypot(dx, dz);
          const step = 0.5;

          if (dist > 0.01) {
            const screenDx = dx - dz;
            const screenDy = dx + dz;
            player.dir = Math.round((Math.atan2(screenDx, screenDy) * 180) / Math.PI);
          }

          if (dist <= step) {
            player.x = next.x;
            player.z = next.z;
            pathQueue.shift();
          } else {
            player.x = Number((player.x + (dx / dist) * step).toFixed(2));
            player.z = Number((player.z + (dz / dist) * step).toFixed(2));
          }

          player.targetX = finalNode.x;
          player.targetZ = finalNode.z;

          if (pathQueue.length === 0) {
            room.paths.delete(pid);
            if (player.sittingFurniId) {
              const seat = room.furni.find((f) => f.id === player.sittingFurniId);
              if (seat) {
                const fp = getFurniFootprint(seat);
                const rx = Math.round(player.x);
                const rz = Math.round(player.z);
                if (rx >= fp.minX && rx <= fp.maxX && rz >= fp.minZ && rz <= fp.maxZ) {
                  player.isSitting = true;
                  player.dir = getSeatFacingDeg(seat.rot);
                  const arrEmote = pendingArrivalEmotes.get(pid);
                  if (arrEmote) {
                    player.emote = arrEmote;
                    player.emoteExpiresAt = Date.now() + (arrEmote === 'lie' ? 25000 : 4200);
                  }
                } else {
                  player.isSitting = false;
                  player.sittingFurniId = undefined;
                }
              } else {
                player.isSitting = false;
                player.sittingFurniId = undefined;
              }
            }
            pendingArrivalEmotes.delete(pid);
          }
          changed = true;
        }

        if (changed) {
          broadcastToRoom(room.id, { type: 'player_updated', roomId: room.id, player });
        }
      }
    }
  }, 95);

  // Subtle autonomous NPC promenade & occasional sitting (every 9s)
  const npcInterval = setInterval(() => {
    for (const room of rooms.values()) {
      const roomFull = toRoomFull(room);
      for (const player of room.players.values()) {
        if (!player.isNpc) continue;
        if (room.paths.has(player.id)) continue;
        if (Math.random() > 0.32) continue;

        // 25% chance to walk to & sit on an open chair/sofa when idle
        if (!player.isSitting && Math.random() < 0.25) {
          const seats = room.furni.filter((f) => isFurniSittable(getFurniCatalogItem(f.itemId)));
          if (seats.length > 0) {
            const seat = seats[Math.floor(Math.random() * seats.length)];
            const fp = getFurniFootprint(seat);
            if (isTileWalkable(fp.minX, fp.minZ, roomFull, player.id, seat.id)) {
              const sitPath = findPathAStar(
                Math.round(player.x),
                Math.round(player.z),
                fp.minX,
                fp.minZ,
                roomFull,
                player.id,
                seat.id
              );
              if (sitPath.length > 0 && sitPath.length <= 7) {
                player.sittingFurniId = seat.id;
                room.paths.set(player.id, sitPath);
                continue;
              }
            }
          }
        }

        const dx = Math.floor(Math.random() * 5) - 2;
        const dz = Math.floor(Math.random() * 5) - 2;
        const tx = Math.max(1, Math.min(room.width - 2, Math.round(player.x + dx)));
        const tz = Math.max(1, Math.min(room.depth - 2, Math.round(player.z + dz)));
        const pathTiles = findPathAStar(player.x, player.z, tx, tz, roomFull, player.id);
        if (pathTiles.length > 0 && pathTiles.length <= 5) {
          player.isSitting = false;
          player.sittingFurniId = undefined;
          room.paths.set(player.id, pathTiles);
        }
      }
    }
  }, 9000);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Aplicación no compilada. Ejecuta npm run build.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HABBOX Social Hotel server listening on http://0.0.0.0:${PORT}`);
  });

  // Graceful shutdown flushing persisted hotel state
  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[HABBOX] Recibida señal ${signal}, guardando estado y cerrando...`);
    clearInterval(heartbeatInterval);
    clearInterval(movementInterval);
    clearInterval(npcInterval);
    store.flushSync();
    for (const client of wss.clients) {
      client.close(1001, 'Servidor reiniciando');
    }
    wss.close(() => {
      httpServer.close(() => {
        process.exit(0);
      });
    });
    setTimeout(() => process.exit(0), 2500).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Error fatal al iniciar el servidor HABBOX:', err);
  process.exit(1);
});
