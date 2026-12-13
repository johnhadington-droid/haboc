import type {
  AvatarConfig,
  EmoteType,
  StudioAnimationId,
} from '../types/game';
import { CLOTHING_200, type ClothingCatalogEntry } from './clothing200';

export const SKIN_TONES = [
  { id: 'porcelain', name: 'Porcelana', hex: '#fde2cf' },
  { id: 'ivory', name: 'Marfil Cálido', hex: '#f7ceb0' },
  { id: 'peach', name: 'Melocotón', hex: '#efb792' },
  { id: 'olive', name: 'Oliva Suave', hex: '#d99b72' },
  { id: 'caramel', name: 'Caramelo', hex: '#bd7c52' },
  { id: 'chestnut', name: 'Castaño', hex: '#945838' },
  { id: 'espresso', name: 'Ébano Cálido', hex: '#683b24' },
  { id: 'obsidian', name: 'Cacao Profundo', hex: '#492818' },
];

export const HAIR_COLORS = [
  { id: 'obsidian', name: 'Negro Azabache', hex: '#191c24' },
  { id: 'espresso', name: 'Castaño Espresso', hex: '#3d251b' },
  { id: 'chestnut', name: 'Castaño Cobrizo', hex: '#6e3f28' },
  { id: 'auburn', name: 'Caoba Rubí', hex: '#8b2f24' },
  { id: 'honey', name: 'Rubio Miel', hex: '#c89b54' },
  { id: 'platinum', name: 'Rubio Platino', hex: '#eadcb8' },
  { id: 'silver', name: 'Plata Lunar', hex: '#cbd5e1' },
  { id: 'sky', name: 'Azul Cian', hex: '#38bdf8' },
  { id: 'rose', name: 'Rosa Pastel', hex: '#f472b6' },
  { id: 'violet', name: 'Violeta Neón', hex: '#8b5cf6' },
];

export const EYE_COLORS = [
  { id: 'brown', name: 'Ámbar Oscuro', hex: '#54321c' },
  { id: 'hazel', name: 'Avellana Miel', hex: '#8c6229' },
  { id: 'emerald', name: 'Esmeralda', hex: '#15803d' },
  { id: 'sapphire', name: 'Zafiro Azul', hex: '#1d4ed8' },
  { id: 'sky', name: 'Azul Hielo', hex: '#38bdf8' },
  { id: 'violet', name: 'Amatista', hex: '#7c3aed' },
  { id: 'ruby', name: 'Carmesí', hex: '#be123c' },
  { id: 'slate', name: 'Gris Tormenta', hex: '#475569' },
];

export const APPAREL_COLORS = [
  '#0f172a',
  '#1e3a8a',
  '#2563eb',
  '#38bdf8',
  '#0f766e',
  '#15803d',
  '#881337',
  '#dc2626',
  '#d97706',
  '#f5c451',
  '#6d28d9',
  '#db2777',
  '#f8fafc',
  '#cbd5e1',
  '#5c3a21',
];

export const FACE_SHAPES = [
  { id: 'oval', name: 'Óvalo Clásico' },
  { id: 'sculpted', name: 'Mandíbula Definida' },
  { id: 'soft', name: 'Suave Juvenil' },
  { id: 'diamond', name: 'Diamante Editorial' },
];

export const EYE_STYLES = [
  { id: 'expressive', name: 'Expresivos HD' },
  { id: 'almond', name: 'Almendrados' },
  { id: 'sharp', name: 'Mirada Intensa' },
  { id: 'dreamy', name: 'Soñadores con Pestañas' },
];

export const BROW_STYLES = [
  { id: 'natural', name: 'Natural Perfilada' },
  { id: 'arched', name: 'Arco Elegante' },
  { id: 'bold', name: 'Gruesa Definida' },
  { id: 'relaxed', name: 'Suave Recta' },
];

export const NOSE_STYLES = [
  { id: 'classic', name: 'Clásica Sutil' },
  { id: 'button', name: 'Respingona' },
  { id: 'defined', name: 'Recta Fina' },
];

export const MOUTH_STYLES = [
  { id: 'smile', name: 'Sonrisa Serena' },
  { id: 'smirk', name: 'Sonrisa Pícara' },
  { id: 'neutral', name: 'Labios Definidos' },
  { id: 'glossy', name: 'Labios Satinados' },
];

export const EAR_STYLES = [
  { id: 'normal', name: 'Clásicas' },
  { id: 'stud', name: 'Con Pendiente Oro' },
  { id: 'elf', name: 'Élficas Finas' },
];

export const EXPRESSION_STYLES = [
  { id: 'warm', name: 'Cálida Amigable' },
  { id: 'confident', name: 'Segura VIP' },
  { id: 'playful', name: 'Alegre' },
  { id: 'mysterious', name: 'Misteriosa' },
];

export const BEARD_STYLES = [
  { id: 'none', name: 'Afeitado Limpio' },
  { id: 'stubble', name: 'Sombra 3 Días' },
  { id: 'goatee', name: 'Perilla Moderna' },
  { id: 'full', name: 'Barba Cuidada' },
];

export const BODY_BUILDS = [
  { id: 'balanced', name: 'Equilibrada' },
  { id: 'athletic', name: 'Atlética Hombros' },
  { id: 'slender', name: 'Esbelta Alta' },
];

export const PROPORTIONS = [
  { id: 'modern_neo', name: 'Neo-Habbo Moderno' },
  { id: 'stylized', name: 'Estilizado Boutique' },
];

export interface HairStyleOption {
  id: string;
  name: string;
  genderHint?: 'male' | 'female' | 'unisex';
  vipOnly?: boolean;
}

export const HAIR_STYLES: HairStyleOption[] = [
  { id: 'modern_crop', name: 'Crop Texturizado', genderHint: 'male' },
  { id: 'side_sweep', name: 'Tupé Elegante', genderHint: 'male' },
  { id: 'curly_fade', name: 'Rizos Fade', genderHint: 'male' },
  { id: 'slick_back', name: 'Peinado Atrás VIP', genderHint: 'male', vipOnly: true },
  { id: 'wolf_cut', name: 'Wolf Cut Urbano', genderHint: 'unisex' },
  { id: 'long_waves', name: 'Melena Ondas Seda', genderHint: 'female' },
  { id: 'sleek_bob', name: 'Bob Parisino', genderHint: 'female' },
  { id: 'high_ponytail', name: 'Coleta Alta Dinámica', genderHint: 'female' },
  { id: 'space_buns', name: 'Moños Dobles Pop', genderHint: 'female' },
  { id: 'braid_crown', name: 'Trenza Corona Gala', genderHint: 'female', vipOnly: true },
  { id: 'messy_fringe', name: 'Flequillo Desfilado', genderHint: 'unisex' },
  { id: 'buzz_fade', name: 'Rapado Degradado', genderHint: 'male' },
];

export interface AvatarCategoryInfo {
  id:
    | 'presets'
    | 'face'
    | 'body'
    | 'hair'
    | 'tops'
    | 'jackets'
    | 'bottoms'
    | 'accessories'
    | 'emblem'
    | 'saved';
  label: string;
}

export const AVATAR_CATEGORIES: AvatarCategoryInfo[] = [
  { id: 'presets', label: 'Estilos' },
  { id: 'face', label: 'Rostro' },
  { id: 'body', label: 'Cuerpo' },
  { id: 'hair', label: 'Cabello' },
  { id: 'tops', label: 'Prendas' },
  { id: 'jackets', label: 'Chaquetas' },
  { id: 'bottoms', label: 'Inferior' },
  { id: 'accessories', label: 'Accesorios' },
  { id: 'emblem', label: 'Emblema' },
  { id: 'saved', label: 'Guardados' },
];

export const DEFAULT_MALE_AVATAR: AvatarConfig = {
  gender: 'male',
  skinColor: '#efb792',
  faceShape: 'sculpted',
  eyeStyle: 'expressive',
  eyeColor: '#1d4ed8',
  browStyle: 'bold',
  noseStyle: 'classic',
  mouthStyle: 'smile',
  earStyle: 'normal',
  expression: 'confident',
  beardStyle: 'stubble',
  bodyBuild: 'athletic',
  proportion: 'modern_neo',
  hairStyle: 'side_sweep',
  hairColor: '#191c24',
  topStyle: 'hoodie',
  topColor: '#2563eb',
  jacketStyle: 'blazer',
  jacketColor: '#0f2242',
  bottomStyle: 'slim',
  bottomColor: '#1e293b',
  outfitStyle: 'none',
  shoeStyle: 'sneakers',
  shoeColor: '#f8fafc',
  hatStyle: 'none',
  hatColor: '#1e3a8a',
  eyewearStyle: 'none',
  eyewearColor: '#f5c451',
  maskStyle: 'none',
  accessoryStyle: 'chain',
  emblemId: 'royal_crown',
};

export const DEFAULT_FEMALE_AVATAR: AvatarConfig = {
  gender: 'female',
  skinColor: '#f7ceb0',
  faceShape: 'oval',
  eyeStyle: 'dreamy',
  eyeColor: '#15803d',
  browStyle: 'arched',
  noseStyle: 'button',
  mouthStyle: 'glossy',
  earStyle: 'stud',
  expression: 'confident',
  beardStyle: 'none',
  bodyBuild: 'slender',
  proportion: 'modern_neo',
  hairStyle: 'long_waves',
  hairColor: '#6e3f28',
  topStyle: 'corset',
  topColor: '#9f1239',
  jacketStyle: 'none',
  jacketColor: '#0f2242',
  bottomStyle: 'mini',
  bottomColor: '#0f172a',
  outfitStyle: 'none',
  shoeStyle: 'heels',
  shoeColor: '#be123c',
  hatStyle: 'none',
  hatColor: '#881337',
  eyewearStyle: 'none',
  eyewearColor: '#f5c451',
  maskStyle: 'none',
  accessoryStyle: 'chain',
  emblemId: 'vip_diamond',
};

export interface StarterPreset {
  id: string;
  name: string;
  subtitle: string;
  avatar: AvatarConfig;
}

export const STARTER_OUTFIT_PRESETS: StarterPreset[] = [
  {
    id: 'preset_twilight_vip',
    name: 'Director Crepúsculo',
    subtitle: 'Blazer azul noche · Detalle oro',
    avatar: { ...DEFAULT_MALE_AVATAR },
  },
  {
    id: 'preset_paris_gala',
    name: 'Gala Parisina',
    subtitle: 'Corsé rubí · Melena ondas',
    avatar: { ...DEFAULT_FEMALE_AVATAR },
  },
  {
    id: 'preset_street_cyan',
    name: 'Urbano Neón',
    subtitle: 'Sudadera hoodie · Gorra club',
    avatar: {
      ...DEFAULT_MALE_AVATAR,
      hairStyle: 'curly_fade',
      hairColor: '#3d251b',
      topStyle: 'hoodie',
      topColor: '#0f172a',
      jacketStyle: 'bomber',
      jacketColor: '#1e3a8a',
      hatStyle: 'cap',
      hatColor: '#1e3a8a',
      eyewearStyle: 'wayfarer',
      shoeStyle: 'cyber',
      shoeColor: '#0f172a',
      emblemId: 'neon_star',
    },
  },
  {
    id: 'preset_riviera_chic',
    name: 'Riviera Chic',
    subtitle: 'Bob francés · Gabardina arena',
    avatar: {
      ...DEFAULT_FEMALE_AVATAR,
      hairStyle: 'sleek_bob',
      hairColor: '#c89b54',
      topStyle: 'turtleneck',
      topColor: '#f8fafc',
      jacketStyle: 'trench',
      jacketColor: '#926741',
      bottomStyle: 'wide',
      bottomColor: '#334155',
      shoeStyle: 'boots',
      shoeColor: '#111827',
      eyewearStyle: 'aviator',
      emblemId: 'azure_compass',
    },
  },
  {
    id: 'preset_emerald_atelier',
    name: 'Esmeralda Atelier',
    subtitle: 'Esmoquin VIP · Corona real',
    avatar: {
      ...DEFAULT_MALE_AVATAR,
      hairStyle: 'slick_back',
      hairColor: '#191c24',
      outfitStyle: 'tuxedo',
      topColor: '#0f5c46',
      jacketStyle: 'none',
      eyewearStyle: 'monocle',
      emblemId: 'royal_crown',
    },
  },
  {
    id: 'preset_sakura_pop',
    name: 'Estrella Rooftop',
    subtitle: 'Moños pop · Alas luminosas',
    avatar: {
      ...DEFAULT_FEMALE_AVATAR,
      hairStyle: 'space_buns',
      hairColor: '#f472b6',
      topStyle: 'crop',
      topColor: '#6d28d9',
      bottomStyle: 'mini',
      bottomColor: '#1e293b',
      accessoryStyle: 'wings_angel',
      shoeStyle: 'sneakers',
      shoeColor: '#f8fafc',
      emblemId: 'sunset_phoenix',
    },
  },
  {
    id: 'preset_sunset_resort',
    name: 'Atardecer Resort',
    subtitle: 'Halter satén · Pareo seda',
    avatar: {
      ...DEFAULT_FEMALE_AVATAR,
      hairStyle: 'high_ponytail',
      hairColor: '#c89b54',
      topStyle: 'satin_halter',
      topColor: '#0f766e',
      bottomStyle: 'sarong',
      bottomColor: '#0f766e',
      shoeStyle: 'barefoot',
      eyewearStyle: 'aviator',
      emblemId: 'azure_compass',
    },
  },
  {
    id: 'preset_velvet_lounge',
    name: 'Cabana & Lounge',
    subtitle: 'Camisa lino · Bermuda resort',
    avatar: {
      ...DEFAULT_MALE_AVATAR,
      hairStyle: 'wolf_cut',
      hairColor: '#3d251b',
      topStyle: 'cabana_shirt',
      topColor: '#f8fafc',
      jacketStyle: 'none',
      bottomStyle: 'shorts',
      bottomColor: '#1e3a8a',
      shoeStyle: 'loafers',
      shoeColor: '#3b1f14',
      eyewearStyle: 'wayfarer',
      emblemId: 'sunset_phoenix',
    },
  },
];

export const STUDIO_ANIMATIONS_CATALOG: Array<{
  id: StudioAnimationId;
  label: string;
}> = [
  { id: 'idle', label: 'Reposo' },
  { id: 'walk', label: 'Caminar' },
  { id: 'run', label: 'Correr' },
  { id: 'jump', label: 'Saltar' },
  { id: 'wave', label: 'Saludar' },
  { id: 'dance', label: 'Bailar' },
  { id: 'clap', label: 'Aplaudir' },
  { id: 'laugh', label: 'Reír' },
  { id: 'love', label: 'Cariño' },
  { id: 'blow_kiss', label: 'Beso al Aire' },
  { id: 'pose_glam', label: 'Pose Glamour' },
  { id: 'toast', label: 'Brindis +18' },
  { id: 'sit', label: 'Sentado' },
  { id: 'lie', label: 'Acostarse' },
  { id: 'cool', label: 'Posar' },
  { id: 'spin', label: 'Girar 360°' },
];

export const EMOTE_LIST: Array<{ id: EmoteType; label: string }> = [
  { id: 'wave', label: 'Saludar' },
  { id: 'dance', label: 'Bailar' },
  { id: 'clap', label: 'Aplaudir' },
  { id: 'laugh', label: 'Reír' },
  { id: 'love', label: 'Corazón' },
  { id: 'blow_kiss', label: 'Beso ♥' },
  { id: 'pose_glam', label: 'Pose VIP' },
  { id: 'toast', label: 'Brindis +18' },
  { id: 'lie', label: 'Acostarse' },
  { id: 'cool', label: 'Estilo' },
];

const VALID_EMBLEMS = new Set([
  'royal_crown',
  'vip_diamond',
  'staff_shield',
  'neon_star',
  'obsidian_crest',
  'emerald_leaf',
  'sunset_phoenix',
  'azure_compass',
  'gold_key',
  'crimson_rose',
]);

function cleanHex(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function cleanStyleKey(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return /^[a-z0-9_-]{1,32}$/i.test(trimmed) ? trimmed : fallback;
}

export function normalizeAvatarConfig(raw?: Partial<AvatarConfig> | null): AvatarConfig {
  const gender = raw?.gender === 'female' ? 'female' : 'male';
  const base = gender === 'female' ? DEFAULT_FEMALE_AVATAR : DEFAULT_MALE_AVATAR;
  const emblemId =
    typeof raw?.emblemId === 'string' && VALID_EMBLEMS.has(raw.emblemId)
      ? raw.emblemId
      : base.emblemId;

  return {
    gender,
    skinColor: cleanHex(raw?.skinColor, base.skinColor),
    faceShape: cleanStyleKey(raw?.faceShape, base.faceShape),
    eyeStyle: cleanStyleKey(raw?.eyeStyle, base.eyeStyle),
    eyeColor: cleanHex(raw?.eyeColor, base.eyeColor),
    browStyle: cleanStyleKey(raw?.browStyle, base.browStyle),
    noseStyle: cleanStyleKey(raw?.noseStyle, base.noseStyle),
    mouthStyle: cleanStyleKey(raw?.mouthStyle, base.mouthStyle),
    earStyle: cleanStyleKey(raw?.earStyle, base.earStyle),
    expression: cleanStyleKey(raw?.expression, base.expression),
    beardStyle: cleanStyleKey(raw?.beardStyle, base.beardStyle),
    bodyBuild: cleanStyleKey(raw?.bodyBuild, base.bodyBuild),
    proportion: cleanStyleKey(raw?.proportion, base.proportion),
    hairStyle: cleanStyleKey(raw?.hairStyle, base.hairStyle),
    hairColor: cleanHex(raw?.hairColor, base.hairColor),
    topStyle: cleanStyleKey(raw?.topStyle, base.topStyle),
    topColor: cleanHex(raw?.topColor, base.topColor),
    jacketStyle: cleanStyleKey(raw?.jacketStyle, base.jacketStyle),
    jacketColor: cleanHex(raw?.jacketColor, base.jacketColor),
    bottomStyle: cleanStyleKey(raw?.bottomStyle, base.bottomStyle),
    bottomColor: cleanHex(raw?.bottomColor, base.bottomColor),
    outfitStyle: cleanStyleKey(raw?.outfitStyle, base.outfitStyle),
    shoeStyle: cleanStyleKey(raw?.shoeStyle, base.shoeStyle),
    shoeColor: cleanHex(raw?.shoeColor, base.shoeColor),
    hatStyle: cleanStyleKey(raw?.hatStyle, base.hatStyle),
    hatColor: cleanHex(raw?.hatColor, base.hatColor),
    eyewearStyle: cleanStyleKey(raw?.eyewearStyle, base.eyewearStyle),
    eyewearColor: cleanHex(raw?.eyewearColor, base.eyewearColor),
    maskStyle: cleanStyleKey(raw?.maskStyle, base.maskStyle),
    accessoryStyle: cleanStyleKey(raw?.accessoryStyle, base.accessoryStyle),
    emblemId,
  };
}

export function getClothingBySlot(
  slot: ClothingCatalogEntry['slot']
): ClothingCatalogEntry[] {
  return CLOTHING_200.filter((item) => item.slot === slot);
}

export function resolveClothingVisual(
  slot: ClothingCatalogEntry['slot'],
  styleKey: string
): ClothingCatalogEntry | undefined {
  return CLOTHING_200.find((item) => item.slot === slot && item.styleKey === styleKey);
}
