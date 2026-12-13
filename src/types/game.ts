export type AvatarGender = 'male' | 'female';

export type EmblemId =
  | 'royal_crown'
  | 'vip_diamond'
  | 'staff_shield'
  | 'neon_star'
  | 'obsidian_crest'
  | 'emerald_leaf'
  | 'sunset_phoenix'
  | 'azure_compass'
  | 'gold_key'
  | 'crimson_rose';

export type StudioAnimationId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'wave'
  | 'dance'
  | 'clap'
  | 'laugh'
  | 'love'
  | 'sit'
  | 'lie'
  | 'blow_kiss'
  | 'pose_glam'
  | 'cool'
  | 'toast'
  | 'spin';

export type EmoteType =
  | 'wave'
  | 'dance'
  | 'clap'
  | 'laugh'
  | 'love'
  | 'lie'
  | 'blow_kiss'
  | 'pose_glam'
  | 'toast'
  | 'cool';

export interface AvatarConfig {
  gender: AvatarGender;
  skinColor: string;
  faceShape: string;
  eyeStyle: string;
  eyeColor: string;
  browStyle: string;
  noseStyle: string;
  mouthStyle: string;
  earStyle: string;
  expression: string;
  beardStyle: string;
  bodyBuild: string;
  proportion: string;
  hairStyle: string;
  hairColor: string;
  topStyle: string;
  topColor: string;
  jacketStyle: string;
  jacketColor: string;
  bottomStyle: string;
  bottomColor: string;
  outfitStyle: string;
  shoeStyle: string;
  shoeColor: string;
  hatStyle: string;
  hatColor: string;
  eyewearStyle: string;
  eyewearColor: string;
  maskStyle: string;
  accessoryStyle: string;
  emblemId: EmblemId;
}

export interface AvatarProfileRecord {
  id: string;
  name: string;
  avatar: AvatarConfig;
  updatedAt: number;
}

export type FurniType =
  | 'sofa'
  | 'armchair'
  | 'chair'
  | 'bed'
  | 'table'
  | 'desk'
  | 'plant'
  | 'lamp'
  | 'painting'
  | 'sculpture'
  | 'wall'
  | 'rug'
  | 'bar'
  | 'kitchen'
  | 'arcade'
  | 'tv'
  | 'bookshelf'
  | 'pool'
  | 'fountain'
  | 'door'
  | 'fireplace'
  | 'piano'
  | 'mirror';

export type FurniMaterial =
  | 'velvet'
  | 'leather'
  | 'oak'
  | 'walnut'
  | 'marble'
  | 'brass'
  | 'chrome'
  | 'glass'
  | 'ceramic'
  | 'stone'
  | 'botanical'
  | 'neon'
  | 'fabric';

export interface FurniCatalogItem {
  id: string;
  name: string;
  category: string;
  type: FurniType;
  w: number;
  d: number;
  h: number;
  price: number;
  vipOnly?: boolean;
  sittable?: boolean;
  walkable?: boolean;
  interactive?: boolean;
  wallItem?: boolean;
  color: string;
  trimColor: string;
  accentColor: string;
  material: FurniMaterial;
  variant: string;
  description: string;
}

export interface PlacedFurni {
  id: string;
  itemId: string;
  x: number;
  z: number;
  rot: 0 | 90 | 180 | 270;
  state?: 'off' | 'on';
  ownerId?: string;
}

export type RoomTheme =
  | 'plaza'
  | 'vip'
  | 'cafe'
  | 'pool'
  | 'gallery'
  | 'arcade'
  | 'library'
  | 'garden'
  | 'penthouse'
  | 'terrace'
  | 'theater'
  | 'loft';

export type RoomPrivacy = 'public' | 'friends' | 'private';

export type PropertyType = 'suite' | 'penthouse' | 'villa' | 'club' | 'garden' | 'studio';

export interface RoomSummary {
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
  playerCount: number;
  description: string;
  floorStyle?: string;
  wallStyle?: string;
  lotId?: string;
  adultOnly?: boolean;
}

export interface PlayerState {
  id: string;
  username: string;
  role: 'guest' | 'user' | 'vip' | 'staff' | 'superadmin';
  isNpc?: boolean;
  npcRole?: string;
  npcPersonality?: string;
  avatar: AvatarConfig;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  dir: number;
  isSitting: boolean;
  sittingFurniId?: string;
  emote?: EmoteType | null;
  emoteExpiresAt?: number;
  bubbleText?: string;
  bubbleExpiresAt?: number;
  vipClub?: boolean;
  coins?: number;
  motto?: string;
  partnerId?: string;
  partnerName?: string;
}

export interface RoomFullState extends RoomSummary {
  furni: PlacedFurni[];
  players: PlayerState[];
}

export interface MapLotSummary {
  id: string;
  name: string;
  district: string;
  propertyType: PropertyType;
  x: number;
  y: number;
  price: number;
  roomId?: string;
  ownerName?: string;
  vipOnly?: boolean;
}

export interface FriendInfo {
  id: string;
  username: string;
  online: boolean;
  roomId?: string;
  roomName?: string;
  avatar?: AvatarConfig;
  role?: string;
}

export type HotelAlertPriority = 'info' | 'event' | 'urgent';

export interface HotelAlert {
  id: string;
  title: string;
  message: string;
  priority: HotelAlertPriority;
  senderId: string;
  senderName: string;
  senderRole: 'staff' | 'superadmin';
  targetRoomId?: string;
  targetRoomName?: string;
  createdAt: number;
  expiresAt: number;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderRole?: string;
  text: string;
  createdAt: number;
  type: 'chat' | 'whisper' | 'system' | 'npc' | 'alert';
  alertPriority?: HotelAlertPriority;
}

export interface RoomInvite {
  id: string;
  fromId: string;
  fromName: string;
  roomId: string;
  roomName: string;
  createdAt: number;
}

export type BotInteractionAction =
  | 'greet'
  | 'flirt'
  | 'compliment'
  | 'coffee'
  | 'gift_rose'
  | 'dance'
  | 'joke'
  | 'deep_talk'
  | 'toggle_resort_wear'
  | 'romantic_night'
  | 'intimate_moment';

export type RomanceStage = 'desconocido' | 'amistad' | 'chispa' | 'enamorado' | 'pareja';

export interface BotRelationship {
  botId: string;
  affinity: number;
  romance: number;
  stage: RomanceStage;
  lastInteractionAt: number;
  interactionsCount: number;
}

export interface AuthUserDTO {
  id: string;
  username: string;
  email?: string;
  role: 'guest' | 'user' | 'vip' | 'staff' | 'superadmin';
  coins: number;
  vipClub: boolean;
  avatar: AvatarConfig;
  motto: string;
  partnerId?: string;
  partnerName?: string;
  unlockedItems: string[];
  favoriteAvatars: AvatarProfileRecord[];
  avatarHistory: AvatarProfileRecord[];
}

export type ClientWsMessage =
  | { type: 'auth_session'; token?: string; guestName?: string; avatar?: AvatarConfig; initialRoomId?: string }
  | { type: 'join_room'; roomId: string }
  | { type: 'move'; x: number; z: number; sitFurniId?: string; arriveEmote?: EmoteType }
  | { type: 'chat'; text: string; targetNpcId?: string }
  | { type: 'whisper'; targetId: string; text: string }
  | { type: 'emote'; emote: EmoteType }
  | { type: 'update_avatar'; avatar: AvatarConfig; motto?: string; saveName?: string }
  | { type: 'save_favorite_avatar'; name: string; avatar: AvatarConfig }
  | { type: 'delete_favorite_avatar'; id: string }
  | { type: 'place_furni'; itemId: string; x: number; z: number; rot: 0 | 90 | 180 | 270 }
  | { type: 'move_furni'; furniId: string; x: number; z: number; rot?: 0 | 90 | 180 | 270 }
  | { type: 'toggle_furni'; furniId: string }
  | { type: 'rotate_furni'; furniId: string }
  | { type: 'remove_furni'; furniId: string }
  | { type: 'create_room'; name: string; theme: RoomTheme; privacy: RoomPrivacy; propertyType: PropertyType; lotId?: string }
  | { type: 'update_room_style'; roomId: string; floorStyle?: string; wallStyle?: string; privacy?: RoomPrivacy }
  | { type: 'add_friend'; targetId: string }
  | { type: 'invite_friend'; targetId: string; roomId: string }
  | { type: 'buy_vip_club' }
  | { type: 'bot_interact'; botId: string; action: BotInteractionAction; customPrompt?: string }
  | { type: 'propose_partner'; targetId: string }
  | { type: 'respond_partner'; fromId: string; accept: boolean }
  | { type: 'break_partner' }
  | { type: 'couple_action'; targetId: string; action: 'toggle_resort_wear' | 'kiss' | 'cuddle' | 'romantic_night' | 'intimate_moment' }
  | { type: 'send_hotel_alert'; title: string; message: string; priority: HotelAlertPriority; targetRoomId?: string };

export type ServerWsMessage =
  | { type: 'welcome'; user: AuthUserDTO; rooms: RoomSummary[]; mapLots: MapLotSummary[]; friends: FriendInfo[]; activeAlert?: HotelAlert | null }
  | { type: 'room_state'; room: RoomFullState; messages: ChatMessage[] }
  | { type: 'rooms_updated'; rooms: RoomSummary[]; mapLots: MapLotSummary[] }
  | { type: 'player_joined'; roomId: string; player: PlayerState }
  | { type: 'player_left'; roomId: string; playerId: string }
  | { type: 'player_updated'; roomId: string; player: PlayerState }
  | { type: 'furni_placed'; roomId: string; furni: PlacedFurni }
  | { type: 'furni_updated'; roomId: string; furni: PlacedFurni }
  | { type: 'furni_removed'; roomId: string; furniId: string }
  | { type: 'chat_message'; message: ChatMessage }
  | { type: 'hotel_alert'; alert: HotelAlert }
  | { type: 'user_updated'; user: AuthUserDTO }
  | { type: 'friends_updated'; friends: FriendInfo[] }
  | {
      type: 'friend_added';
      friend: {
        id: string;
        username: string;
        avatar: AvatarConfig;
        roomId?: string;
        roomName?: string;
      };
      createdAt: number;
    }
  | { type: 'room_invite'; invite: RoomInvite }
  | { type: 'partner_proposal'; fromId: string; fromName: string }
  | { type: 'bot_relationship'; relationship: BotRelationship }
  | { type: 'error'; message: string };
