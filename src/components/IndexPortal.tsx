import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import obsidianLoungeImg from '../assets/images/habbox_obsidian_lounge_1797129518516.jpg';
import { STARTER_OUTFIT_PRESETS } from '../data/catalog';
import { getAvatarPortraitDataUrl } from '../game/avatarPortraitThumb';
import { playClick } from '../game/sound';
import type { AvatarConfig, AvatarGender, RoomSummary } from '../types/game';

type AuthTab = 'guest' | 'login' | 'register' | 'director';

interface IndexPortalProps {
  publicRooms: RoomSummary[];
  totalPublicPlayers: number;
  selectedEntryRoomId: string;
  onSelectEntryRoom: (roomId: string) => void;
  previewAvatarPortrait: string;
  selectedPresetId: string | null;
  onSelectPreset: (presetId: string, avatar: AvatarConfig) => void;
  guestName: string;
  onGuestNameChange: (val: string) => void;
  regGender: AvatarGender;
  onGenderChange: (g: AvatarGender) => void;
  loginId: string;
  onLoginIdChange: (val: string) => void;
  loginPw: string;
  onLoginPwChange: (val: string) => void;
  regName: string;
  onRegNameChange: (val: string) => void;
  regEmail: string;
  onRegEmailChange: (val: string) => void;
  regPw: string;
  onRegPwChange: (val: string) => void;
  superadminRequireCode: boolean;
  superadminNeedsSetup: boolean;
  superadminCode: string;
  onSuperadminCodeChange: (val: string) => void;
  authError: string | null;
  onClearError: () => void;
  authLoading: boolean;
  onEnterGuest: (e?: React.FormEvent, overrideRoomId?: string) => void;
  onLogin: (e: React.FormEvent) => void;
  onRegister: (e: React.FormEvent) => void;
  onClaimJohn: () => void;
}

export const IndexPortal: React.FC<IndexPortalProps> = ({
  publicRooms,
  totalPublicPlayers,
  selectedEntryRoomId,
  onSelectEntryRoom,
  previewAvatarPortrait,
  selectedPresetId,
  onSelectPreset,
  guestName,
  onGuestNameChange,
  regGender,
  onGenderChange,
  loginId,
  onLoginIdChange,
  loginPw,
  onLoginPwChange,
  regName,
  onRegNameChange,
  regEmail,
  onRegEmailChange,
  regPw,
  onRegPwChange,
  superadminRequireCode,
  superadminNeedsSetup,
  superadminCode,
  onSuperadminCodeChange,
  authError,
  onClearError,
  authLoading,
  onEnterGuest,
  onLogin,
  onRegister,
  onClaimJohn,
}) => {
  const [authTab, setAuthTab] = useState<AuthTab>('guest');
  const [showPassword, setShowPassword] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const roomsRef = useRef<HTMLDivElement | null>(null);
  const checkInRef = useRef<HTMLElement | null>(null);

  const curatedRooms = useMemo(() => publicRooms.slice(0, 5), [publicRooms]);

  const entryRoom =
    curatedRooms.find((r) => r.id === selectedEntryRoomId) || curatedRooms[0];

  const presetThumbs = useMemo(
    () =>
      STARTER_OUTFIT_PRESETS.slice(0, 4).map((preset) => ({
        ...preset,
        thumb: getAvatarPortraitDataUrl(preset.avatar, 'face', 48),
      })),
    []
  );

  const switchAuthTab = (tab: AuthTab) => {
    playClick();
    onClearError();
    setShowPassword(false);
    setAuthTab(tab);
  };

  const focusSection = (target: 'rooms' | 'login' | 'register' | 'vip') => {
    playClick();
    if (target === 'rooms') {
      roomsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (target === 'vip') {
      const vipRoom = curatedRooms.find((r) => r.id === 'room_vip') || curatedRooms[0];
      if (vipRoom) onSelectEntryRoom(vipRoom.id);
      roomsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    switchAuthTab(target);
    checkInRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="fixed inset-0 bg-[#050507] text-slate-100 flex flex-col overflow-hidden">
      {/* Sleek Obsidian Top Navigation */}
      <header className="h-16 px-6 lg:px-14 border-b border-white/10 bg-[#050507]/95 backdrop-blur-md flex items-center justify-between gap-8 shrink-0">
        <a
          href="#inicio"
          onClick={(e) => {
            e.preventDefault();
            switchAuthTab('guest');
          }}
          className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f5c451] focus-visible:outline-offset-4 rounded"
        >
          HABBOX <span className="text-[#f5c451]">NOIR</span>
        </a>

        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-400"
        >
          <button
            type="button"
            onClick={() => focusSection('rooms')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Salones
          </button>
          <button
            type="button"
            onClick={() => focusSection('vip')}
            className="hover:text-[#f5c451] transition-colors whitespace-nowrap shrink-0"
          >
            Club VIP
          </button>
          <button
            type="button"
            onClick={() => focusSection('login')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => focusSection('register')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Registro
          </button>
        </nav>

        <button
          type="button"
          onClick={() => onEnterGuest(undefined, selectedEntryRoomId)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-xs font-bold whitespace-nowrap shrink-0 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f5c451] focus-visible:outline-offset-2"
        >
          <span>Entrar ahora</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </header>

      {/* Editorial Obsidian Layout: Left Check-In Console, Right Architectural Lobby & 5 Salons */}
      <main className="flex-1 min-h-0 overflow-y-auto habbox-scroll px-6 lg:px-14 py-8 lg:py-10 flex items-center">
        <div className="w-full max-w-[1180px] mx-auto grid grid-cols-1 lg:grid-cols-[390px_1fr] gap-10 xl:gap-14 items-start">
          {/* Check-In Console */}
          <aside
            ref={checkInRef}
            aria-label="Recepción e inicio de sesión"
            className="rounded-2xl border border-white/10 bg-[#0a0c12] p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.6)] space-y-5 order-2 lg:order-1"
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                {authTab === 'director' ? (
                  <div className="w-11 h-11 rounded-xl border border-[#f5c451]/35 bg-[#121622] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5 text-[#f5c451]" aria-hidden="true" />
                  </div>
                ) : (
                  <img
                    src={previewAvatarPortrait}
                    alt="Vista previa de avatar"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-xl border border-white/15 bg-[#121622] shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold text-white">
                    {authTab === 'director' ? 'Dirección' : 'Acceso al Hotel'}
                  </h2>
                  <p className="text-xs text-slate-400 truncate">
                    Destino: <span className="text-[#f5c451] font-medium">{entryRoom?.name || 'Gran Lobby Central'}</span>
                  </p>
                </div>
              </div>
              {authTab === 'director' && (
                <span className="font-mono-tabular text-xs font-semibold text-[#f5c451] shrink-0">
                  9,999,999c
                </span>
              )}
            </div>

            <div
              role="tablist"
              aria-label="Tipo de acceso"
              className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#050507] border border-white/10"
            >
              {(
                [
                  { id: 'guest', label: 'Invitado' },
                  { id: 'login', label: 'Entrar' },
                  { id: 'register', label: 'Registro' },
                  { id: 'director', label: 'Dirección' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={authTab === t.id}
                  onClick={() => switchAuthTab(t.id)}
                  className={`py-2 px-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f5c451] ${
                    authTab === t.id
                      ? 'bg-[#171c28] text-[#f5c451] font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            {authTab === 'guest' && (
              <form onSubmit={(e) => onEnterGuest(e)} className="space-y-4">
                <div>
                  <label
                    htmlFor="guest-name"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Tu apodo
                  </label>
                  <input
                    id="guest-name"
                    type="text"
                    autoComplete="nickname"
                    value={guestName}
                    onChange={(e) => onGuestNameChange(e.target.value)}
                    maxLength={18}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451] transition-colors"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">Estilo inicial</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onGenderChange('male')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                          regGender === 'male'
                            ? 'bg-[#f5c451] text-[#050507] font-semibold'
                            : 'bg-[#131722] text-slate-400 hover:text-white'
                        }`}
                      >
                        Masculino
                      </button>
                      <button
                        type="button"
                        onClick={() => onGenderChange('female')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                          regGender === 'female'
                            ? 'bg-[#f5c451] text-[#050507] font-semibold'
                            : 'bg-[#131722] text-slate-400 hover:text-white'
                        }`}
                      >
                        Femenino
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {presetThumbs.map((preset) => {
                      const active = selectedPresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            playClick();
                            onSelectPreset(preset.id, preset.avatar);
                          }}
                          title={preset.name}
                          className={`p-1.5 rounded-xl border transition flex items-center justify-center bg-[#050507] ${
                            active
                              ? 'border-[#f5c451] ring-1 ring-[#f5c451]/60'
                              : 'border-white/10 hover:border-white/30'
                          }`}
                        >
                          <img
                            src={preset.thumb}
                            alt={preset.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-xs font-bold transition inline-flex items-center justify-center gap-1.5"
                >
                  <span>Entrar como Invitado</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </form>
            )}

            {authTab === 'login' && (
              <form onSubmit={onLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-id"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Usuario o Correo
                  </label>
                  <input
                    id="login-id"
                    type="text"
                    required
                    autoComplete="username"
                    value={loginId}
                    onChange={(e) => onLoginIdChange(e.target.value)}
                    placeholder="tu@correo.com o usuario"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451] transition-colors"
                  />
                </div>
                <div>
                  <label
                    htmlFor="login-pw"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <input
                      id="login-pw"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPw}
                      onChange={(e) => onLoginPwChange(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#050507] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white rounded"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] disabled:opacity-60 text-[#050507] text-xs font-bold transition"
                >
                  {authLoading ? 'Conectando...' : 'Iniciar Sesión'}
                </button>
              </form>
            )}

            {authTab === 'register' && (
              <form onSubmit={onRegister} className="space-y-3">
                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Nombre de Usuario
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    autoComplete="username"
                    value={regName}
                    onChange={(e) => onRegNameChange(e.target.value)}
                    placeholder="Elige tu nombre en el hotel"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#050507] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Correo Electrónico (opcional)
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => onRegEmailChange(e.target.value)}
                    placeholder="tu@correo.com"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#050507] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-pw"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <input
                      id="reg-pw"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={regPw}
                      onChange={(e) => onRegPwChange(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full pl-3.5 pr-10 py-2 rounded-xl bg-[#050507] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white rounded"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onGenderChange('male')}
                    className={`py-2 rounded-xl border text-xs font-medium transition ${
                      regGender === 'male'
                        ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-semibold'
                        : 'border-white/10 bg-[#050507] text-slate-400 hover:text-white'
                    }`}
                  >
                    Masculino
                  </button>
                  <button
                    type="button"
                    onClick={() => onGenderChange('female')}
                    className={`py-2 rounded-xl border text-xs font-medium transition ${
                      regGender === 'female'
                        ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-semibold'
                        : 'border-white/10 bg-[#050507] text-slate-400 hover:text-white'
                    }`}
                  >
                    Femenino
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] disabled:opacity-60 text-[#050507] text-xs font-bold font-mono-tabular transition"
                >
                  {authLoading ? 'Creando cuenta...' : 'Crear Cuenta (+3,500c)'}
                </button>
              </form>
            )}

            {authTab === 'director' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onClaimJohn();
                }}
                className="space-y-4"
              >
                <div className="pb-2 border-b border-white/10 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">Director John</span>
                    <span className="text-[#f5c451] font-medium">Superadmin</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    JohnHadington@gmail.com · Control total del hotel
                  </p>
                </div>

                {superadminRequireCode && (
                  <div>
                    <label
                      htmlFor="director-code"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      {superadminNeedsSetup
                        ? 'Nueva Clave Maestra (mín. 6 caracteres)'
                        : 'Código de Autorización'}
                    </label>
                    {superadminNeedsSetup && (
                      <p className="text-[11px] text-slate-400 mb-2 leading-relaxed">
                        Primera activación: define una clave maestra segura para Dirección.
                      </p>
                    )}
                    <div className="relative">
                      <input
                        id="director-code"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete={
                          superadminNeedsSetup ? 'new-password' : 'current-password'
                        }
                        value={superadminCode}
                        onChange={(e) => onSuperadminCodeChange(e.target.value)}
                        placeholder={
                          superadminNeedsSetup
                            ? 'Crea clave maestra segura'
                            : 'Ingresa tu clave maestra'
                        }
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#050507] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Ocultar código' : 'Mostrar código'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white rounded"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] disabled:opacity-60 text-[#050507] text-xs font-bold transition"
                >
                  {authLoading
                    ? 'Verificando...'
                    : superadminNeedsSetup
                    ? 'Activar Dirección John'
                    : 'Entrar como Director John'}
                </button>
              </form>
            )}

            <p className="text-[11px] text-slate-500 pt-3 border-t border-white/10 text-center">
              Sin descargas · Acceso inmediato en navegador
            </p>
          </aside>

          {/* Architectural Showcase & Live Salons */}
          <div className="space-y-6 min-w-0 order-1 lg:order-2">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
                <span className="font-semibold uppercase tracking-wider text-[#f5c451]">
                  Hotel Nocturno
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {curatedRooms.length || 5} salones exclusivos
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-white font-semibold">
                  {totalPublicPlayers} huéspedes en línea
                </span>
              </div>

              <h1
                className="font-display font-extrabold tracking-tight text-white leading-[1.04]"
                style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.25rem)', textWrap: 'balance' }}
              >
                Tu hotel nocturno en vivo, diseño en obsidiana
              </h1>

              <p className="text-sm sm:text-base text-slate-400 max-w-2xl leading-relaxed">
                Explora cinco salones temáticos de estética nocturna, decora suites privadas con mobiliario detallado y conecta al instante.
              </p>
            </div>

            {/* Obsidian Boutique Lobby Photography */}
            <div className="relative aspect-[16/8.6] w-full rounded-2xl border border-white/10 bg-[#0a0c12] overflow-hidden shadow-[0_28px_70px_rgba(0,0,0,0.65)]">
              {!imgFailed ? (
                <img
                  src={obsidianLoungeImg}
                  alt={`Vista nocturna del hotel para ${entryRoom?.name || 'Gran Lobby Central'}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#10131c] to-[#050507] flex items-center justify-center text-xs text-slate-400">
                  {entryRoom?.name || 'Gran Lobby Central'}
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-[#050507]/95 via-[#050507]/55 to-transparent flex items-end justify-between gap-4">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#f5c451] font-semibold">
                    Salón seleccionado
                  </div>
                  <div className="font-display text-lg font-bold text-white">
                    {entryRoom?.name || 'Gran Lobby Central'}
                  </div>
                </div>
                <div className="text-right font-mono-tabular text-xs text-slate-300">
                  {entryRoom?.playerCount ?? totalPublicPlayers} activos
                </div>
              </div>
            </div>

            {/* Horizontal 5-Room Architectural Selector */}
            <div ref={roomsRef} className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-400 pb-1.5 border-b border-white/10">
                <span className="font-medium text-slate-200">Selecciona tu salón de entrada</span>
                <span className="font-mono-tabular text-[#f5c451]">
                  {entryRoom?.name || 'Gran Lobby Central'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {curatedRooms.map((room, idx) => {
                  const active = room.id === selectedEntryRoomId;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => {
                        playClick();
                        onSelectEntryRoom(room.id);
                      }}
                      className={`flex items-center justify-between gap-3 py-3 px-3.5 rounded-xl border text-left transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f5c451] ${
                        active
                          ? 'bg-[#121622] border-[#f5c451]/70 text-white font-semibold'
                          : 'bg-[#0a0c12] border-white/10 text-slate-400 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-mono-tabular text-xs shrink-0 ${
                            active ? 'text-[#f5c451] font-bold' : 'text-slate-500'
                          }`}
                        >
                          0{idx + 1}
                        </span>
                        <span className="text-xs sm:text-sm truncate">{room.name}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 font-mono-tabular text-xs">
                        {room.adultOnly && (
                          <span className="font-semibold text-rose-400">+18</span>
                        )}
                        <span className={active ? 'text-[#f5c451] font-bold' : 'text-slate-400'}>
                          {room.playerCount}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
