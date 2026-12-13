import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Armchair,
  Building2,
  ChevronDown,
  Coins,
  Compass,
  Crown,
  Heart,
  LogOut,
  Megaphone,
  Move,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCircle2,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wine,
  X,
} from 'lucide-react';
import { AvatarStudioModal } from './components/AvatarStudioModal';
import { ChatDock } from './components/ChatDock';
import { EmblemBadge } from './components/EmblemBadge';
import { FriendsModal } from './components/FriendsModal';
import { FurniCatalogModal } from './components/FurniCatalogModal';
import { HotelAlertBanner } from './components/HotelAlertBanner';
import { HotelAlertModal } from './components/HotelAlertModal';
import { IndexPortal } from './components/IndexPortal';
import { PlayerProfileCard } from './components/PlayerProfileCard';
import { RoomsModal } from './components/RoomsModal';
import { StartupLoadingScreen } from './components/StartupLoadingScreen';
import { VipExclusivityModal } from './components/VipExclusivityModal';
import { WorldViewport } from './components/WorldViewport';
import {
  DEFAULT_FEMALE_AVATAR,
  DEFAULT_MALE_AVATAR,
} from './data/catalog';
import { getFurniCatalogItem } from './data/furni150';
import { getAvatarPortraitDataUrl } from './game/avatarPortraitThumb';
import { getFurniThumbnail } from './game/furniThumbnails';
import { getFurniFootprint, isFurniSittable } from './game/roomNavigation';
import {
  isSoundMuted,
  playChat,
  playClick,
  playCoin,
  playEmote,
  playEquip,
  toggleSoundMuted,
} from './game/sound';
import type {
  AuthUserDTO,
  AvatarConfig,
  AvatarGender,
  BotInteractionAction,
  BotRelationship,
  ChatMessage,
  ClientWsMessage,
  FriendInfo,
  FurniCatalogItem,
  HotelAlert,
  MapLotSummary,
  PlacedFurni,
  PlayerState,
  RoomFullState,
  RoomInvite,
  RoomSummary,
  ServerWsMessage,
} from './types/game';

export default function App() {
  const [bootProgress, setBootProgress] = useState(14);
  const [bootDone, setBootDone] = useState(false);

  // Index & Auth Gate state
  const [authChecked, setAuthChecked] = useState(false);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [totalPublicPlayers, setTotalPublicPlayers] = useState(0);
  const [selectedEntryRoomId, setSelectedEntryRoomId] = useState('room_plaza');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [starterPresetAvatar, setStarterPresetAvatar] = useState<AvatarConfig | null>(null);

  const [loginId, setLoginId] = useState('');
  const [loginPw, setLoginPw] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPw, setRegPw] = useState('');
  const [regGender, setRegGender] = useState<AvatarGender>('male');
  const [guestName, setGuestName] = useState('Visitante');
  const [superadminRequireCode, setSuperadminRequireCode] = useState(true);
  const [superadminNeedsSetup, setSuperadminNeedsSetup] = useState(false);
  const [superadminCode, setSuperadminCode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Live Multiplayer State (sessionToken kept strictly in memory; HttpOnly Partitioned cookie handles reloads)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [mapLots, setMapLots] = useState<MapLotSummary[]>([]);
  const [currentRoom, setCurrentRoom] = useState<RoomFullState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [friends, setFriends] = useState<FriendInfo[]>([]);
  const [relationships, setRelationships] = useState<Record<string, BotRelationship>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [inviteBanner, setInviteBanner] = useState<RoomInvite | null>(null);
  const [activeAlert, setActiveAlert] = useState<HotelAlert | null>(null);
  const [partnerProposal, setPartnerProposal] = useState<{ fromId: string; fromName: string } | null>(null);
  const [friendNotification, setFriendNotification] = useState<{
    id: string;
    username: string;
    avatar: AvatarConfig;
    roomId?: string;
    roomName?: string;
  } | null>(null);

  // World & Menu UI state
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedFurniId, setSelectedFurniId] = useState<string | null>(null);
  const [placingItem, setPlacingItem] = useState<FurniCatalogItem | null>(null);
  const [placingRot, setPlacingRot] = useState<0 | 90 | 180 | 270>(0);
  const [movingFurni, setMovingFurni] = useState<PlacedFurni | null>(null);
  const [movingRot, setMovingRot] = useState<0 | 90 | 180 | 270>(0);
  const [emotesOpen, setEmotesOpen] = useState(false);
  const [roomDropdownOpen, setRoomDropdownOpen] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMuted());

  const [studioOpen, setStudioOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [vipOpen, setVipOpen] = useState(false);
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [adultVerified, setAdultVerified] = useState(false);
  const [pendingAdultRoom, setPendingAdultRoom] = useState<RoomSummary | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const intentionalLogoutRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentRoomIdRef = useRef<string | undefined>(undefined);
  const lastWsOptsRef = useRef<{
    token?: string;
    guestName?: string;
    avatar?: AvatarConfig;
    initialRoomId?: string;
  } | null>(null);

  // Startup loading sequence + public index summary + session check
  useEffect(() => {
    const t1 = setTimeout(() => setBootProgress((p) => Math.max(p, 42)), 380);
    const t2 = setTimeout(() => setBootProgress((p) => Math.max(p, 74)), 920);
    const t3 = setTimeout(() => setBootProgress((p) => Math.max(p, 96)), 1450);

    let minDelayReached = false;
    let apiDone = false;

    const finishIfReady = () => {
      if (minDelayReached && apiDone) {
        setBootProgress(100);
        setTimeout(() => setBootDone(true), 240);
      }
    };

    const minTimer = setTimeout(() => {
      minDelayReached = true;
      finishIfReady();
    }, 1750);

    Promise.all([
      fetch('/api/auth/superadmin-status')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/public-summary')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/auth/me', {
        credentials: 'same-origin',
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([saStatus, summaryData, meData]) => {
      if (saStatus) {
        setSuperadminRequireCode(Boolean(saStatus.requirePasscode));
        setSuperadminNeedsSetup(Boolean(saStatus.needsFirstRunSetup));
      }
      if (summaryData?.rooms) {
        setPublicRooms(summaryData.rooms);
        setTotalPublicPlayers(summaryData.totalPlayers || 0);
      }
      if (meData?.user) {
        connectWebSocket({ initialRoomId: 'room_plaza' });
      }
      setAuthChecked(true);
      apiDone = true;
      finishIfReady();
    });

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(minTimer);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        intentionalLogoutRef.current = true;
        wsRef.current.close();
      }
    };
  }, []);

  useEffect(() => {
    currentRoomIdRef.current = currentRoom?.id;
  }, [currentRoom?.id]);

  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (pendingAdultRoom) setPendingAdultRoom(null);
      else if (vipOpen) setVipOpen(false);
      else if (friendsOpen) setFriendsOpen(false);
      else if (roomsOpen) setRoomsOpen(false);
      else if (catalogOpen) setCatalogOpen(false);
      else if (studioOpen) setStudioOpen(false);
      else if (roomDropdownOpen) setRoomDropdownOpen(false);
      else if (emotesOpen) setEmotesOpen(false);
      else if (movingFurni) setMovingFurni(null);
      else if (placingItem) setPlacingItem(null);
      else if (selectedPlayerId) setSelectedPlayerId(null);
      else if (selectedFurniId) setSelectedFurniId(null);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [
    pendingAdultRoom,
    vipOpen,
    friendsOpen,
    roomsOpen,
    catalogOpen,
    studioOpen,
    roomDropdownOpen,
    emotesOpen,
    movingFurni,
    placingItem,
    selectedPlayerId,
    selectedFurniId,
  ]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!friendNotification) return;
    const t = setTimeout(() => setFriendNotification(null), 8500);
    return () => clearTimeout(t);
  }, [friendNotification]);

  useEffect(() => {
    if (!roomDropdownOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setRoomDropdownOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [roomDropdownOpen]);

  const sendWs = (payload: ClientWsMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const requestJoinRoom = (roomId: string) => {
    const target = rooms.find((r) => r.id === roomId);
    if (target?.adultOnly && !adultVerified) {
      setPendingAdultRoom(target);
      return;
    }
    sendWs({ type: 'join_room', roomId });
  };

  const connectWebSocket = (opts: {
    token?: string;
    guestName?: string;
    avatar?: AvatarConfig;
    initialRoomId?: string;
  }) => {
    intentionalLogoutRef.current = false;
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    lastWsOptsRef.current = opts;
    if (wsRef.current) {
      const prevWs = wsRef.current;
      prevWs.onclose = null;
      prevWs.close();
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      reconnectAttemptsRef.current = 0;
      setReconnecting(false);
      ws.send(
        JSON.stringify({
          type: 'auth_session',
          token: opts.token,
          guestName: opts.guestName,
          avatar: opts.avatar,
          initialRoomId: opts.initialRoomId,
        } satisfies ClientWsMessage)
      );
    };

    ws.onmessage = (ev) => {
      let msg: ServerWsMessage;
      try {
        msg = JSON.parse(ev.data) as ServerWsMessage;
      } catch {
        return;
      }

      switch (msg.type) {
        case 'welcome':
          setConnected(true);
          setReconnecting(false);
          setUser(msg.user);
          setRooms(msg.rooms);
          setMapLots(msg.mapLots);
          setFriends(msg.friends);
          setActiveAlert(msg.activeAlert ?? null);
          break;

        case 'room_state':
          setCurrentRoom(msg.room);
          setMessages(msg.messages);
          setSelectedPlayerId(null);
          setSelectedFurniId(null);
          setPlacingItem(null);
          setMovingFurni(null);
          setRoomDropdownOpen(false);
          break;

        case 'rooms_updated':
          setRooms(msg.rooms);
          setMapLots(msg.mapLots);
          break;

        case 'player_joined':
          setCurrentRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            const filtered = prev.players.filter((p) => p.id !== msg.player.id);
            return { ...prev, players: [...filtered, msg.player] };
          });
          break;

        case 'player_left':
          setCurrentRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return {
              ...prev,
              players: prev.players.filter((p) => p.id !== msg.playerId),
            };
          });
          break;

        case 'player_updated':
          setCurrentRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return {
              ...prev,
              players: prev.players.map((p) =>
                p.id === msg.player.id ? msg.player : p
              ),
            };
          });
          break;

        case 'furni_placed':
          playEquip();
          setCurrentRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return { ...prev, furni: [...prev.furni, msg.furni] };
          });
          break;

        case 'furni_updated':
          setCurrentRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return {
              ...prev,
              furni: prev.furni.map((f) =>
                f.id === msg.furni.id ? msg.furni : f
              ),
            };
          });
          break;

        case 'furni_removed':
          setCurrentRoom((prev) => {
            if (!prev || prev.id !== msg.roomId) return prev;
            return {
              ...prev,
              furni: prev.furni.filter((f) => f.id !== msg.furniId),
            };
          });
          setSelectedFurniId((cur) => (cur === msg.furniId ? null : cur));
          setMovingFurni((cur) => (cur?.id === msg.furniId ? null : cur));
          break;

        case 'chat_message':
          playChat();
          setMessages((prev) => [...prev.slice(-79), msg.message]);
          break;

        case 'hotel_alert':
          playEmote();
          setActiveAlert(msg.alert);
          break;

        case 'user_updated':
          setUser(msg.user);
          break;

        case 'friends_updated':
          setFriends(msg.friends);
          break;

        case 'friend_added':
          playEmote();
          setFriendNotification(msg.friend);
          break;

        case 'room_invite':
          setInviteBanner(msg.invite);
          break;

        case 'partner_proposal':
          setPartnerProposal({ fromId: msg.fromId, fromName: msg.fromName });
          break;

        case 'bot_relationship':
          setRelationships((prev) => ({
            ...prev,
            [msg.relationship.botId]: msg.relationship,
          }));
          break;

        case 'error':
          setToast(msg.message);
          break;
      }
    };

    ws.onclose = (ev) => {
      if (intentionalLogoutRef.current || ev.code === 4001) {
        setConnected(false);
        setReconnecting(false);
        if (ev.code === 4001) {
          setToast('Tu sesión se abrió en otra ventana.');
        }
        return;
      }
      const attempt = reconnectAttemptsRef.current;
      if (attempt < 6 && lastWsOptsRef.current) {
        setReconnecting(true);
        const delayMs = Math.min(15000, 1000 * Math.pow(2, attempt));
        reconnectAttemptsRef.current = attempt + 1;
        reconnectTimerRef.current = setTimeout(() => {
          const baseOpts = lastWsOptsRef.current;
          if (!baseOpts || intentionalLogoutRef.current) return;
          connectWebSocket({
            ...baseOpts,
            initialRoomId: currentRoomIdRef.current || baseOpts.initialRoomId,
          });
        }, delayMs);
      } else {
        setConnected(false);
        setReconnecting(false);
        setToast('Conexión perdida. Vuelve a entrar para reconectar.');
      }
    };
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: loginId, password: loginPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'No se pudo iniciar sesión.');
        return;
      }
      setSessionToken(data.token);
      connectWebSocket({ token: data.token, initialRoomId: selectedEntryRoomId });
    } catch {
      setAuthError('Error de conexión con el hotel.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const avatar =
        regGender === 'female' ? DEFAULT_FEMALE_AVATAR : DEFAULT_MALE_AVATAR;
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: regName,
          email: regEmail,
          password: regPw,
          avatar,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'No se pudo crear la cuenta.');
        return;
      }
      setSessionToken(data.token);
      connectWebSocket({ token: data.token, initialRoomId: selectedEntryRoomId });
    } catch {
      setAuthError('Error al registrar tu cuenta.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleClaimJohn = async () => {
    setAuthError(null);
    const trimmedCode = superadminCode.trim();
    if (superadminNeedsSetup && trimmedCode.length < 6) {
      setAuthError('Configura una clave maestra de al menos 6 caracteres para activar Director John.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/claim-superadmin', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmedCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Acceso Superadmin denegado.');
        return;
      }
      setSuperadminNeedsSetup(false);
      setSuperadminCode('');
      setSessionToken(data.token);
      connectWebSocket({ token: data.token, initialRoomId: selectedEntryRoomId });
    } catch {
      setAuthError('Error conectando con la Dirección del Hotel.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEnterGuest = (e?: React.FormEvent, overrideRoomId?: string) => {
    if (e) e.preventDefault();
    playClick();
    const avatar =
      starterPresetAvatar ||
      (regGender === 'female' ? DEFAULT_FEMALE_AVATAR : DEFAULT_MALE_AVATAR);
    connectWebSocket({
      guestName: guestName.trim() || 'Visitante',
      avatar,
      initialRoomId: overrideRoomId || selectedEntryRoomId,
    });
  };

  const handleLogout = async () => {
    intentionalLogoutRef.current = true;
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
    }).catch(() => {});
    setSessionToken(null);
    wsRef.current?.close();
    setConnected(false);
    setReconnecting(false);
    setUser(null);
    setCurrentRoom(null);
  };

  const selectedPlayer = useMemo(
    () => currentRoom?.players.find((p) => p.id === selectedPlayerId) || null,
    [currentRoom, selectedPlayerId]
  );

  const selectedFurni: PlacedFurni | null = useMemo(
    () => currentRoom?.furni.find((f) => f.id === selectedFurniId) || null,
    [currentRoom, selectedFurniId]
  );

  const previewAvatarPortrait = useMemo(
    () =>
      getAvatarPortraitDataUrl(
        starterPresetAvatar ||
          (regGender === 'female' ? DEFAULT_FEMALE_AVATAR : DEFAULT_MALE_AVATAR),
        'face',
        76
      ),
    [regGender, starterPresetAvatar]
  );

  const isStaff = user?.role === 'superadmin' || user?.role === 'staff';
  const canEditRoom = Boolean(
    user &&
      currentRoom &&
      (currentRoom.ownerId === user.id || isStaff)
  );

  if (!bootDone || !authChecked) {
    const label =
      bootProgress < 40
        ? 'Esculpiendo mobiliario isométrico 3D...'
        : bootProgress < 75
        ? 'Sincronizando suites y salones reales...'
        : 'Preparando avatares y recepción...';
    return (
      <StartupLoadingScreen
        progress={bootProgress}
        statusLabel={label}
        onSkip={authChecked ? () => setBootDone(true) : undefined}
      />
    );
  }

  if (!connected || !user || !currentRoom) {
    return (
      <IndexPortal
        publicRooms={publicRooms}
        totalPublicPlayers={totalPublicPlayers}
        selectedEntryRoomId={selectedEntryRoomId}
        onSelectEntryRoom={setSelectedEntryRoomId}
        previewAvatarPortrait={previewAvatarPortrait}
        selectedPresetId={selectedPresetId}
        onSelectPreset={(presetId, avatar) => {
          setSelectedPresetId(presetId);
          setStarterPresetAvatar(avatar);
          setRegGender(avatar.gender);
        }}
        guestName={guestName}
        onGuestNameChange={setGuestName}
        regGender={regGender}
        onGenderChange={(gender) => {
          setRegGender(gender);
          setSelectedPresetId(null);
          setStarterPresetAvatar(null);
        }}
        loginId={loginId}
        onLoginIdChange={setLoginId}
        loginPw={loginPw}
        onLoginPwChange={setLoginPw}
        regName={regName}
        onRegNameChange={setRegName}
        regEmail={regEmail}
        onRegEmailChange={setRegEmail}
        regPw={regPw}
        onRegPwChange={setRegPw}
        superadminRequireCode={superadminRequireCode}
        superadminNeedsSetup={superadminNeedsSetup}
        superadminCode={superadminCode}
        onSuperadminCodeChange={setSuperadminCode}
        authError={authError}
        onClearError={() => setAuthError(null)}
        authLoading={authLoading}
        onEnterGuest={handleEnterGuest}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onClaimJohn={handleClaimJohn}
      />
    );
  }

  const selfPortrait = getAvatarPortraitDataUrl(user.avatar, 'face', 64);

  const startMovingFurni = (furni: PlacedFurni) => {
    if (!canEditRoom) return;
    playClick();
    setPlacingItem(null);
    setMovingFurni(furni);
    setMovingRot(furni.rot);
  };

  const navItems = [
    {
      id: 'rooms',
      label: 'Salas',
      icon: Building2,
      active: roomsOpen,
      onClick: () => setRoomsOpen(true),
    },
    {
      id: 'furni',
      label: 'Muebles',
      icon: Armchair,
      active: catalogOpen || Boolean(placingItem) || Boolean(movingFurni),
      onClick: () => setCatalogOpen(true),
    },
    {
      id: 'avatar',
      label: 'Avatar',
      icon: UserCircle2,
      active: studioOpen,
      onClick: () => setStudioOpen(true),
    },
    {
      id: 'friends',
      label: 'Amigos',
      icon: Users,
      active: friendsOpen,
      onClick: () => setFriendsOpen(true),
    },
    {
      id: 'vip',
      label: 'Club VIP',
      icon: Crown,
      active: vipOpen,
      isVip: true,
      onClick: () => setVipOpen(true),
    },
  ];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#050507] text-[#f8fafc] select-none">
      {/* FULLSCREEN 2D ISOMETRIC WORLD */}
      <WorldViewport
        room={currentRoom}
        selfId={user.id}
        selectedPlayerId={selectedPlayerId}
        selectedFurniId={selectedFurniId}
        placingItem={placingItem}
        placingRot={placingRot}
        movingFurni={movingFurni}
        movingRot={movingRot}
        onMoveTile={(x, z, sitFurniId) => sendWs({ type: 'move', x, z, sitFurniId })}
        onSelectPlayer={(p) => {
          setSelectedPlayerId(p ? p.id : null);
          if (p) setSelectedFurniId(null);
        }}
        onSelectFurni={(f) => {
          setSelectedFurniId(f ? f.id : null);
          if (f) setSelectedPlayerId(null);
        }}
        onPlaceFurniAt={(x, z) => {
          if (!placingItem) return;
          sendWs({ type: 'place_furni', itemId: placingItem.id, x, z, rot: placingRot });
          setPlacingItem(null);
        }}
        onMoveFurniAt={(x, z) => {
          if (!movingFurni) return;
          playEquip();
          sendWs({
            type: 'move_furni',
            furniId: movingFurni.id,
            x,
            z,
            rot: movingRot,
          });
          setMovingFurni(null);
        }}
        onToggleFurni={(furniId) => sendWs({ type: 'toggle_furni', furniId })}
        onRotatePlacing={() =>
          setPlacingRot((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))
        }
        onCancelPlacing={() => setPlacingItem(null)}
        onRotateMoving={() =>
          setMovingRot((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))
        }
        onCancelMoving={() => setMovingFurni(null)}
        onStartMoveSelected={
          canEditRoom && selectedFurni
            ? () => startMovingFurni(selectedFurni)
            : undefined
        }
      />

      {/* FLOATING OBSIDIAN BOTTOM NAVIGATOR DOCK */}
      <header className="fixed bottom-3 inset-x-3 sm:inset-x-4 z-30 mx-auto max-w-[1440px] h-14 rounded-2xl border border-white/12 bg-[#0a0c12]/95 backdrop-blur-xl shadow-[0_16px_44px_rgba(0,0,0,0.75)] px-3.5 sm:px-5 flex items-center justify-between gap-3">
        {/* Left: Brand Wordmark + Compact Room Switcher Popover */}
        <div ref={dropdownRef} className="relative flex items-center gap-3 min-w-0">
          <span className="font-display text-base font-extrabold tracking-tight text-[#f8fafc] whitespace-nowrap shrink-0">
            HABBOX<span className="text-[#f5c451]">.</span>
          </span>

          <span className="h-5 w-px bg-white/15 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => {
              playClick();
              setRoomDropdownOpen((v) => !v);
            }}
            className="flex items-center gap-2 min-w-0 px-3 py-1.5 rounded-xl bg-[#121622] hover:bg-[#1a2032] border border-white/10 text-left transition"
          >
            <span className="text-xs font-semibold text-[#f8fafc] truncate max-w-[130px] sm:max-w-[200px]">
              {currentRoom.name}
            </span>
            <span className="hidden sm:inline font-mono-tabular text-[11px] text-slate-400 whitespace-nowrap shrink-0">
              · {currentRoom.players.length}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
                roomDropdownOpen ? 'text-[#f5c451]' : 'rotate-180'
              }`}
            />
          </button>

          {/* Obsidian Popover Room Selector (opens upward) */}
          {roomDropdownOpen && (
            <div className="absolute left-0 bottom-full mb-2.5 w-80 rounded-2xl border border-white/12 bg-[#0a0c12] shadow-[0_24px_60px_rgba(0,0,0,0.8)] overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-[#050507]">
                <span className="text-xs font-bold text-[#f8fafc]">Salones del Hotel</span>
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  {rooms.length} salones
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto habbox-scroll p-2 space-y-1">
                {rooms.map((r) => {
                  const active = r.id === currentRoom.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        if (!active) {
                          playClick();
                          requestJoinRoom(r.id);
                        }
                        setRoomDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-left text-xs transition ${
                        active
                          ? 'bg-[#161c2c] border-[#f5c451]/60 text-[#f8fafc] font-semibold'
                          : 'bg-[#0a0c12] border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="truncate">{r.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono-tabular mt-0.5">
                          {r.width}×{r.depth} · {r.ownerName}
                        </div>
                      </div>
                      <span className="flex items-center gap-2 shrink-0 font-mono-tabular">
                        {r.adultOnly && (
                          <span className="text-[10px] font-bold text-rose-400">+18</span>
                        )}
                        <span className="text-[11px] font-semibold text-[#f5c451]">
                          {r.playerCount}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="p-2.5 border-t border-white/10 bg-[#050507]">
                <button
                  type="button"
                  onClick={() => {
                    setRoomDropdownOpen(false);
                    setRoomsOpen(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#121622] hover:bg-[#1a2030] border border-white/15 text-xs font-semibold text-slate-200 transition"
                >
                  <Compass className="w-3.5 h-3.5 text-[#f5c451]" />
                  <span>Plano del Hotel y Suites</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Center: Clean Segmented Obsidian Navigation Console (Desktop) */}
        <nav aria-label="Menú principal del hotel" className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[#050507] border border-white/10">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playClick();
                  item.onClick();
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  item.active
                    ? 'bg-[#1b2234] text-[#f5c451] font-bold shadow-sm'
                    : item.isVip
                    ? 'text-[#f5c451] hover:bg-white/5'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Staff Alert + Credits + Profile Avatar + Utilities */}
        <div className="flex items-center gap-2 shrink-0">
          {isStaff && (
            <button
              type="button"
              onClick={() => {
                playClick();
                setAlertModalOpen(true);
              }}
              aria-label="Enviar alerta global del hotel"
              title="Emitir alerta global a todos los salones"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-xs font-bold whitespace-nowrap shrink-0 transition"
            >
              <Megaphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Alerta</span>
            </button>
          )}

          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#121622] border border-white/10 text-xs font-mono-tabular font-semibold text-[#f5c451] whitespace-nowrap">
            <Coins className="w-3.5 h-3.5 text-[#f5c451] shrink-0" />
            <span>{isStaff ? '9,999,999c' : `${user.coins.toLocaleString('es-ES')}c`}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick();
              setStudioOpen(true);
            }}
            className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-xl bg-[#121622] hover:bg-[#1a2030] border border-white/10 transition"
            title="Editar Avatar"
          >
            <img
              src={selfPortrait}
              alt={user.username}
              className="w-7 h-7 rounded-lg border border-white/15 bg-[#050507] shrink-0"
            />
            <div className="hidden lg:flex items-center gap-1.5 text-left">
              <span className="text-xs font-semibold text-[#f8fafc] whitespace-nowrap">
                {user.username}
              </span>
              <EmblemBadge emblemId={user.avatar.emblemId} size="xs" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMuted(toggleSoundMuted())}
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
            title={muted ? 'Activar sonido' : 'Silenciar'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Salir al Menú Principal"
            className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition"
            title="Salir al Menú Principal"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* FLOATING MOBILE SUB-FOOTER MENU STRIP */}
      <nav
        aria-label="Menú móvil"
        className="fixed bottom-[72px] inset-x-3 z-20 flex md:hidden items-center justify-around h-10 rounded-xl border border-white/12 bg-[#0a0c12]/95 backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.7)] px-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playClick();
                item.onClick();
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                item.active
                  ? 'text-[#f5c451] bg-[#161c2c] font-semibold'
                  : item.isVip
                  ? 'text-[#f5c451]'
                  : 'text-slate-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {reconnecting && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-xl border border-[#f5c451]/45 bg-[#0a0c12] text-xs font-semibold text-[#f5c451] shadow-2xl">
          Reconectando con el hotel...
        </div>
      )}

      {/* UNOBTRUSIVE KEYBOARD CONTROLS HINT */}
      {!movingFurni && !placingItem && (
        <div className="pointer-events-none fixed top-4 left-4 z-20 hidden lg:flex items-center gap-2 text-[11px] text-slate-400 bg-[#0a0c12]/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/12 shadow-lg">
          <span>Clic: caminar</span>
          <span aria-hidden="true">·</span>
          <span>WASD: mover</span>
          <span aria-hidden="true">·</span>
          <span>Clic mueble + M: mover · R: rotar</span>
        </div>
      )}

      {/* PLACING OR MOVING FURNI HELPER BAR */}
      {(placingItem || movingFurni) && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2 rounded-xl border border-white/15 bg-[#0a0c12]/96 backdrop-blur-xl shadow-2xl text-xs text-[#f8fafc] whitespace-nowrap max-w-[calc(100vw-24px)] overflow-x-auto">
          {movingFurni ? (
            <Move className="w-4 h-4 text-[#38bdf8] shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-[#f5c451] shrink-0" />
          )}
          <span>
            {movingFurni ? (
              <>
                Moviendo{' '}
                <strong>
                  {getFurniCatalogItem(movingFurni.itemId)?.name || 'Mueble'}
                </strong>{' '}
                · Haz clic en la nueva casilla
              </>
            ) : (
              <>
                Colocando <strong>{placingItem?.name}</strong> · Haz clic en una casilla libre
              </>
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              if (movingFurni) {
                setMovingRot((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270));
              } else {
                setPlacingRot((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270));
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] font-bold transition"
          >
            <RotateCw className="w-3 h-3" />
            Rotar (R)
          </button>
          <button
            type="button"
            onClick={() => {
              setPlacingItem(null);
              setMovingFurni(null);
            }}
            aria-label="Cancelar acción"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* RIGHT-SIDE OBSIDIAN FURNI INSPECTOR PANEL WITH ITEM PREVIEW & DESCRIPTION */}
      {selectedFurni && !placingItem && !movingFurni && (() => {
        const furniItem = getFurniCatalogItem(selectedFurni.itemId);
        const furniThumb = getFurniThumbnail(selectedFurni.itemId);
        const isBed = furniItem?.type === 'bed';
        const functionTag = isBed
          ? 'Cama · Descanso'
          : furniItem?.sittable
          ? 'Asiento'
          : furniItem?.walkable
          ? 'Transitable'
          : furniItem?.interactive
          ? 'Interactivo'
          : 'Decorativo';
        const pickFreeFurniTile = () => {
          const fp = getFurniFootprint(selectedFurni);
          let sx = selectedFurni.x;
          let sz = selectedFurni.z;
          for (let fx = fp.minX; fx <= fp.maxX; fx++) {
            let chosen = false;
            for (let fz = fp.minZ; fz <= fp.maxZ; fz++) {
              const busy = currentRoom.players.some(
                (pl) => pl.id !== user.id && Math.round(pl.x) === fx && Math.round(pl.z) === fz
              );
              if (!busy) {
                sx = fx;
                sz = fz;
                chosen = true;
                break;
              }
            }
            if (chosen) break;
          }
          return { sx, sz };
        };
        return (
          <aside
            aria-label="Inspector del ítem seleccionado"
            className="fixed top-4 right-3 sm:right-4 z-30 w-[min(340px,calc(100vw-24px))] rounded-2xl border border-white/12 bg-[#0a0c12]/96 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden text-xs text-[#f8fafc]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-[#050507]">
              <span className="text-[11px] font-bold text-[#f8fafc]">
                Detalle del Ítem
              </span>
              <button
                type="button"
                onClick={() => setSelectedFurniId(null)}
                aria-label="Cerrar inspector de mueble"
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Visual Item Showcase */}
            <div className="p-4 space-y-3">
              <div className="relative h-32 rounded-xl border border-white/10 bg-[#050507] flex items-center justify-center overflow-hidden">
                <img
                  src={furniThumb}
                  alt={furniItem?.name || 'Mueble'}
                  className="w-28 h-28 object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
                />
              </div>

              <div>
                <h3 className="font-display text-base font-bold text-[#f8fafc] leading-snug">
                  {furniItem?.name || 'Mueble'}
                </h3>
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-[11px]">
                  <span className="font-semibold text-[#38bdf8]">
                    {furniItem?.category || 'Mobiliario'}
                  </span>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span className="text-slate-300 font-medium">{functionTag}</span>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span className="font-mono-tabular text-slate-400">
                    {furniItem ? `${furniItem.w}×${furniItem.d}` : '1×1'} · ({selectedFurni.x}, {selectedFurni.z}) · {selectedFurni.rot}°
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed border-t border-white/10 pt-2.5">
                {furniItem?.description || 'Mobiliario de diseño exclusivo del hotel.'}
              </p>

              {/* Contextual Actions */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {isBed && (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      const { sx, sz } = pickFreeFurniTile();
                      sendWs({
                        type: 'move',
                        x: sx,
                        z: sz,
                        sitFurniId: selectedFurni.id,
                        arriveEmote: 'lie',
                      });
                    }}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] font-bold whitespace-nowrap transition text-center"
                  >
                    Acostarse en cama
                  </button>
                )}

                {isFurniSittable(furniItem) && (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      const { sx, sz } = pickFreeFurniTile();
                      sendWs({ type: 'move', x: sx, z: sz, sitFurniId: selectedFurni.id });
                    }}
                    className={`flex-1 px-3 py-2 rounded-lg whitespace-nowrap transition text-center ${
                      isBed
                        ? 'bg-[#121622] hover:bg-[#1a2030] border border-white/15 text-slate-200 font-semibold'
                        : 'bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] font-bold'
                    }`}
                  >
                    Sentarse
                  </button>
                )}

                {furniItem?.interactive && (
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'toggle_furni', furniId: selectedFurni.id })}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#121622] hover:bg-[#1a2030] border border-white/12 text-slate-200 font-semibold whitespace-nowrap transition text-center"
                  >
                    Usar
                  </button>
                )}

                {canEditRoom ? (
                  <>
                    <button
                      type="button"
                      onClick={() => startMovingFurni(selectedFurni)}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-[#121622] hover:bg-[#1a2030] border border-white/12 text-slate-200 font-semibold whitespace-nowrap transition"
                      title="Mover mueble a otra casilla (M)"
                    >
                      <Move className="w-3.5 h-3.5" />
                      <span>Mover</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'rotate_furni', furniId: selectedFurni.id })}
                      aria-label="Rotar mueble 90 grados"
                      className="p-2 rounded-lg bg-[#121622] hover:bg-[#1a2030] border border-white/12 text-slate-200 transition"
                      title="Rotar 90°"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'remove_furni', furniId: selectedFurni.id })}
                      aria-label="Recoger mueble"
                      className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 transition"
                      title="Recoger mueble"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setRoomsOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#121622] hover:bg-[#1a2030] border border-white/12 text-slate-300 hover:text-white whitespace-nowrap transition"
                    title="Solo el dueño o staff puede mover muebles aquí. Crea tu suite para decorar libremente."
                  >
                    <Move className="w-3 h-3" />
                    <span>Tu suite</span>
                  </button>
                )}
              </div>
            </div>
          </aside>
        );
      })()}

      {/* PLAYER / NPC PROFILE INSPECTOR */}
      {selectedPlayer && (
        <div className="fixed top-4 right-3 sm:right-4 z-30">
          <PlayerProfileCard
            player={selectedPlayer}
            isSelf={selectedPlayer.id === user.id}
            isFriend={friends.some((f) => f.id === selectedPlayer.id)}
            currentUserPartnerId={user.partnerId}
            relationship={relationships[selectedPlayer.id]}
            onClose={() => setSelectedPlayerId(null)}
            onAddFriend={(pid) => {
              playCoin();
              sendWs({ type: 'add_friend', targetId: pid });
              setToast(`Solicitud de amistad enviada a ${selectedPlayer.username} · Ahora son amigos`);
            }}
            onProposePartner={(pid) => sendWs({ type: 'propose_partner', targetId: pid })}
            onBreakPartner={() => sendWs({ type: 'break_partner' })}
            onCoupleAction={(targetId, action) =>
              sendWs({ type: 'couple_action', targetId, action })
            }
            onBotInteract={(botId: string, action: BotInteractionAction, customPrompt?: string) =>
              sendWs({ type: 'bot_interact', botId, action, customPrompt })
            }
            onWhisper={(targetId, text) => sendWs({ type: 'whisper', targetId, text })}
            onOpenStudio={() => {
              setSelectedPlayerId(null);
              setStudioOpen(true);
            }}
          />
        </div>
      )}

      {/* REDESIGNED ARCHITECTURAL CHAT DOCK */}
      <ChatDock
        messages={messages}
        selfId={user.id}
        selectedNpc={selectedPlayer?.isNpc ? selectedPlayer : null}
        emotesOpen={emotesOpen}
        onToggleEmotes={() => setEmotesOpen((v) => !v)}
        onCloseEmotes={() => setEmotesOpen(false)}
        onClearNpcTarget={() => setSelectedPlayerId(null)}
        onSelectSender={(senderId) => {
          const match = currentRoom.players.find((p) => p.id === senderId);
          if (match) {
            playClick();
            setSelectedPlayerId(match.id);
            setSelectedFurniId(null);
          }
        }}
        onSendChat={(text, targetNpcId) =>
          sendWs({ type: 'chat', text, targetNpcId })
        }
        onSendEmote={(emote) => sendWs({ type: 'emote', emote })}
      />

      {/* GLOBAL HOTEL ADMIN ALERT BANNER */}
      {activeAlert && (
        <HotelAlertBanner
          alert={activeAlert}
          currentRoomId={currentRoom.id}
          onJoinTargetRoom={(roomId) => {
            playClick();
            requestJoinRoom(roomId);
            setActiveAlert(null);
          }}
          onDismiss={() => setActiveAlert(null)}
        />
      )}

      {/* TOAST, LIVE FRIEND REQUEST NOTIFICATION & ROOM INVITE */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl border border-white/15 bg-[#0a0c12]/96 text-xs font-semibold text-[#f8fafc] shadow-2xl whitespace-nowrap">
          {toast}
        </div>
      )}

      {friendNotification && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[min(460px,calc(100vw-24px))] flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-white/15 bg-[#0a0c12]/96 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.75)] text-xs text-[#f8fafc]">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={getAvatarPortraitDataUrl(friendNotification.avatar, 'face', 64)}
              alt={friendNotification.username}
              className="w-10 h-10 rounded-xl border border-white/15 bg-[#050507] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#38bdf8]">
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span>Nueva Amistad Confirmada</span>
              </div>
              <p className="text-slate-300 leading-snug mt-0.5 truncate">
                <strong className="text-white">{friendNotification.username}</strong> te envió una solicitud de amistad
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {friendNotification.roomId && friendNotification.roomId !== currentRoom.id ? (
              <button
                type="button"
                onClick={() => {
                  requestJoinRoom(friendNotification.roomId!);
                  setFriendNotification(null);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] font-bold whitespace-nowrap transition"
              >
                Ir a su sala
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFriendsOpen(true);
                  setFriendNotification(null);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#121622] hover:bg-[#1a2030] border border-white/12 text-slate-200 font-semibold whitespace-nowrap transition"
              >
                Ver Amigos
              </button>
            )}
            <button
              type="button"
              onClick={() => setFriendNotification(null)}
              aria-label="Cerrar notificación de amistad"
              className="p-1 text-slate-400 hover:text-white transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {inviteBanner && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl border border-white/15 bg-[#0a0c12]/96 text-xs text-[#f8fafc] shadow-2xl">
          <span>
            <strong>{inviteBanner.fromName}</strong> te invita a <strong>{inviteBanner.roomName}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              requestJoinRoom(inviteBanner.roomId);
              setInviteBanner(null);
            }}
            className="px-3 py-1 rounded-lg bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] font-bold transition"
          >
            Ir ahora
          </button>
          <button
            type="button"
            onClick={() => setInviteBanner(null)}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {partnerProposal && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl border border-rose-500/40 bg-[#0a0c12]/96 backdrop-blur-xl shadow-2xl text-xs text-[#f8fafc]">
          <Heart className="w-4 h-4 text-rose-400 fill-rose-400 shrink-0" />
          <span>
            <strong>{partnerProposal.fromName}</strong> te propone ser <strong>pareja oficial</strong> ♥
          </span>
          <button
            type="button"
            onClick={() => {
              playEmote();
              sendWs({ type: 'respond_partner', fromId: partnerProposal.fromId, accept: true });
              setPartnerProposal(null);
            }}
            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold"
          >
            Aceptar ♥
          </button>
          <button
            type="button"
            onClick={() => {
              sendWs({ type: 'respond_partner', fromId: partnerProposal.fromId, accept: false });
              setPartnerProposal(null);
            }}
            className="px-2.5 py-1 rounded-lg border border-white/15 bg-[#121622] text-slate-300 hover:text-white"
          >
            Rechazar
          </button>
        </div>
      )}

      {/* MODALS */}
      {studioOpen && (
        <AvatarStudioModal
          initialAvatar={user.avatar}
          initialMotto={user.motto}
          vipClub={user.vipClub}
          isStaff={isStaff}
          favoriteAvatars={user.favoriteAvatars}
          avatarHistory={user.avatarHistory}
          onClose={() => setStudioOpen(false)}
          onApply={(avatar, motto) => sendWs({ type: 'update_avatar', avatar, motto })}
          onSaveFavorite={(name, avatar) =>
            sendWs({ type: 'save_favorite_avatar', name, avatar })
          }
          onDeleteFavorite={(id) => sendWs({ type: 'delete_favorite_avatar', id })}
        />
      )}

      {catalogOpen && (
        <FurniCatalogModal
          coins={user.coins}
          vipClub={user.vipClub}
          isStaff={isStaff}
          canPlaceInCurrentRoom={canEditRoom}
          onClose={() => setCatalogOpen(false)}
          onSelectForPlacement={(item) => {
            setMovingFurni(null);
            setPlacingItem(item);
            setPlacingRot(0);
          }}
          onOpenVip={() => setVipOpen(true)}
        />
      )}

      {roomsOpen && (
        <RoomsModal
          rooms={rooms}
          mapLots={mapLots}
          currentRoomId={currentRoom.id}
          selfId={user.id}
          onClose={() => setRoomsOpen(false)}
          onJoinRoom={(roomId) => requestJoinRoom(roomId)}
          onCreateRoom={(name, theme, privacy, propertyType, lotId) =>
            sendWs({ type: 'create_room', name, theme, privacy, propertyType, lotId })
          }
        />
      )}

      {friendsOpen && (
        <FriendsModal
          friends={friends}
          currentRoomId={currentRoom.id}
          onClose={() => setFriendsOpen(false)}
          onJoinRoom={(roomId) => requestJoinRoom(roomId)}
          onInviteFriend={(targetId, roomId) => {
            sendWs({ type: 'invite_friend', targetId, roomId });
            setToast('Invitación enviada');
          }}
        />
      )}

      {vipOpen && (
        <VipExclusivityModal
          vipClub={user.vipClub}
          coins={user.coins}
          isStaff={isStaff}
          onClose={() => setVipOpen(false)}
          onBuyVip={() => {
            playCoin();
            sendWs({ type: 'buy_vip_club' });
          }}
        />
      )}

      {alertModalOpen && isStaff && (
        <HotelAlertModal
          rooms={rooms}
          currentRoomId={currentRoom.id}
          onClose={() => setAlertModalOpen(false)}
          onSendAlert={(payload) =>
            sendWs({
              type: 'send_hotel_alert',
              title: payload.title,
              message: payload.message,
              priority: payload.priority,
              targetRoomId: payload.targetRoomId,
            })
          }
        />
      )}

      {pendingAdultRoom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="adult-gate-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#0a0c12] shadow-[0_24px_60px_rgba(0,0,0,0.8)] overflow-hidden text-[#f8fafc]">
            <div className="px-5 py-4 border-b border-white/10 bg-[#050507] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-rose-400">
                  <Wine className="w-4 h-4" />
                </div>
                <div>
                  <h2 id="adult-gate-title" className="font-display text-base font-bold text-[#f8fafc]">
                    Acceso Lounge +18
                  </h2>
                  <p className="text-[11px] text-rose-400 font-semibold">
                    {pendingAdultRoom.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingAdultRoom(null)}
                aria-label="Cerrar aviso +18"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                Este salón nocturno está ambientado para público adulto (+18), con cócteles de autor, música DJ y charla social nocturna. Confirma que eres mayor de 18 años para acceder.
              </p>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const targetId = pendingAdultRoom.id;
                    setAdultVerified(true);
                    setPendingAdultRoom(null);
                    playClick();
                    sendWs({ type: 'join_room', roomId: targetId });
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-xs font-bold transition"
                >
                  Tengo 18 años o más · Entrar
                </button>
                <button
                  type="button"
                  onClick={() => setPendingAdultRoom(null)}
                  className="py-2.5 px-4 rounded-xl border border-white/15 bg-[#121622] hover:bg-[#1a2030] text-xs font-medium text-slate-300 transition"
                >
                  Volver
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
