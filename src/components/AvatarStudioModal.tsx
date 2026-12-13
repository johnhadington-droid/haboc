import React, { useMemo, useState } from 'react';
import {
  Activity,
  Armchair,
  Award,
  Bookmark,
  Check,
  Crown,
  Footprints,
  Hand,
  Heart,
  Laugh,
  Music,
  Palette,
  RefreshCw,
  RotateCw,
  Scissors,
  Shirt,
  Shuffle,
  Sliders,
  Smile,
  Sparkles,
  Trash2,
  UserCheck,
  Wine,
  X,
  Zap,
} from 'lucide-react';
import {
  APPAREL_COLORS,
  AVATAR_CATEGORIES,
  BEARD_STYLES,
  BODY_BUILDS,
  BROW_STYLES,
  DEFAULT_FEMALE_AVATAR,
  DEFAULT_MALE_AVATAR,
  EAR_STYLES,
  EXPRESSION_STYLES,
  EYE_COLORS,
  EYE_STYLES,
  FACE_SHAPES,
  getClothingBySlot,
  HAIR_COLORS,
  HAIR_STYLES,
  MOUTH_STYLES,
  NOSE_STYLES,
  SKIN_TONES,
  STARTER_OUTFIT_PRESETS,
  STUDIO_ANIMATIONS_CATALOG,
  type AvatarCategoryInfo,
} from '../data/catalog';
import { EMBLEM_CATALOG } from '../data/emblems';
import { getAvatarPortraitDataUrl } from '../game/avatarPortraitThumb';
import { getClothingThumbnail } from '../game/clothingPreview';
import { playClick, playEquip } from '../game/sound';
import type {
  AvatarConfig,
  AvatarProfileRecord,
  StudioAnimationId,
} from '../types/game';
import { AvatarPreviewStage } from './AvatarPreviewStage';
import { EmblemBadge } from './EmblemBadge';

interface AvatarStudioModalProps {
  initialAvatar: AvatarConfig;
  initialMotto: string;
  vipClub: boolean;
  isStaff: boolean;
  favoriteAvatars: AvatarProfileRecord[];
  avatarHistory: AvatarProfileRecord[];
  onClose: () => void;
  onApply: (avatar: AvatarConfig, motto: string) => void;
  onSaveFavorite: (name: string, avatar: AvatarConfig) => void;
  onDeleteFavorite: (id: string) => void;
}

const ANIM_ICONS: Record<StudioAnimationId, React.ReactNode> = {
  idle: <Smile className="w-3.5 h-3.5" />,
  walk: <Footprints className="w-3.5 h-3.5" />,
  run: <Zap className="w-3.5 h-3.5" />,
  jump: <Activity className="w-3.5 h-3.5" />,
  wave: <Hand className="w-3.5 h-3.5" />,
  dance: <Music className="w-3.5 h-3.5" />,
  clap: <Sparkles className="w-3.5 h-3.5" />,
  laugh: <Laugh className="w-3.5 h-3.5" />,
  love: <Heart className="w-3.5 h-3.5" />,
  blow_kiss: <Heart className="w-3.5 h-3.5 text-rose-500" />,
  pose_glam: <Crown className="w-3.5 h-3.5 text-amber-600" />,
  sit: <Armchair className="w-3.5 h-3.5" />,
  lie: <Armchair className="w-3.5 h-3.5 text-sky-600" />,
  cool: <UserCheck className="w-3.5 h-3.5" />,
  toast: <Wine className="w-3.5 h-3.5 text-amber-600" />,
  spin: <RotateCw className="w-3.5 h-3.5" />,
};

const CAT_ICONS: Record<AvatarCategoryInfo['id'], React.ReactNode> = {
  presets: <Sparkles className="w-4 h-4" />,
  face: <Smile className="w-4 h-4" />,
  body: <Sliders className="w-4 h-4" />,
  hair: <Scissors className="w-4 h-4" />,
  tops: <Shirt className="w-4 h-4" />,
  jackets: <Shirt className="w-4 h-4" />,
  bottoms: <Footprints className="w-4 h-4" />,
  accessories: <Crown className="w-4 h-4" />,
  emblem: <Award className="w-4 h-4" />,
  saved: <Bookmark className="w-4 h-4" />,
};

export const AvatarStudioModal: React.FC<AvatarStudioModalProps> = ({
  initialAvatar,
  initialMotto,
  vipClub,
  isStaff,
  favoriteAvatars,
  avatarHistory,
  onClose,
  onApply,
  onSaveFavorite,
  onDeleteFavorite,
}) => {
  const [draft, setDraft] = useState<AvatarConfig>({ ...initialAvatar });
  const [hoverPreview, setHoverPreview] = useState<Partial<AvatarConfig> | null>(null);
  const [motto, setMotto] = useState(initialMotto);
  const [activeCat, setActiveCat] = useState<AvatarCategoryInfo['id']>('presets');
  const [anim, setAnim] = useState<StudioAnimationId>('idle');
  const [focusMode, setFocusMode] = useState<'full' | 'face'>('full');
  const [compareOn, setCompareOn] = useState(false);
  const [saveName, setSaveName] = useState('');

  const effectiveAvatar = useMemo(
    () => (hoverPreview ? { ...draft, ...hoverPreview } : draft),
    [draft, hoverPreview]
  );

  const canUseVip = vipClub || isStaff;

  const updateField = <K extends keyof AvatarConfig>(key: K, val: AvatarConfig[K]) => {
    playEquip();
    setDraft((prev) => ({ ...prev, [key]: val }));
    setHoverPreview(null);
  };

  const handleRandomize = () => {
    playClick();
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const gender = draft.gender;
    const hairs = HAIR_STYLES.filter(
      (h) => (!h.vipOnly || canUseVip) && (h.genderHint === 'unisex' || h.genderHint === gender)
    );
    const tops = getClothingBySlot('top').filter((c) => !c.vipOnly || canUseVip);
    const jackets = getClothingBySlot('jacket').filter((c) => !c.vipOnly || canUseVip);
    const bottoms = getClothingBySlot('bottom').filter((c) => !c.vipOnly || canUseVip);
    const shoes = getClothingBySlot('shoe').filter((c) => !c.vipOnly || canUseVip);

    setDraft((prev) => ({
      ...prev,
      skinColor: pick(SKIN_TONES).hex,
      hairStyle: pick(hairs).id,
      hairColor: pick(HAIR_COLORS).hex,
      eyeColor: pick(EYE_COLORS).hex,
      topStyle: pick(tops).styleKey,
      topColor: pick(APPAREL_COLORS),
      jacketStyle: pick(jackets).styleKey,
      jacketColor: pick(APPAREL_COLORS),
      bottomStyle: pick(bottoms).styleKey,
      bottomColor: pick(APPAREL_COLORS),
      shoeStyle: pick(shoes).styleKey,
      outfitStyle: 'none',
    }));
  };

  const renderSwatchRow = (
    colors: string[],
    selected: string,
    onSelect: (hex: string) => void
  ) => (
    <div className="flex flex-wrap gap-2">
      {colors.map((hex) => {
        const active = selected.toLowerCase() === hex.toLowerCase();
        return (
          <button
            key={hex}
            type="button"
            onClick={() => onSelect(hex)}
            className={`w-7 h-7 rounded-lg border transition-transform ${
              active
                ? 'border-[#f5c451] scale-110 ring-2 ring-[#f5c451]/35'
                : 'border-white/20 hover:scale-105'
            }`}
            style={{ backgroundColor: hex }}
            aria-label={hex}
          />
        );
      })}
    </div>
  );

  const renderSlotGrid = (
    slot: 'top' | 'jacket' | 'bottom' | 'outfit' | 'shoe' | 'hat' | 'eyewear' | 'mask' | 'accessory',
    styleField: keyof AvatarConfig,
    colorField?: keyof AvatarConfig
  ) => {
    const entries = getClothingBySlot(slot);
    const currentStyle = draft[styleField] as string;
    const currentColor = colorField ? (draft[colorField] as string) : undefined;

    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {entries.map((entry) => {
          const locked = Boolean(entry.vipOnly && !canUseVip);
          const active = currentStyle === entry.styleKey;
          const thumb = getClothingThumbnail(entry, active && currentColor ? currentColor : entry.defaultColor);

          return (
            <button
              key={entry.id}
              type="button"
              disabled={locked}
              onMouseEnter={() => {
                if (!locked) {
                  setHoverPreview({
                    [styleField]: entry.styleKey,
                    ...(colorField && entry.styleKey !== 'none'
                      ? { [colorField]: entry.defaultColor }
                      : {}),
                  });
                }
              }}
              onMouseLeave={() => setHoverPreview(null)}
              onClick={() => {
                if (locked) return;
                playEquip();
                setDraft((prev) => ({
                  ...prev,
                  [styleField]: entry.styleKey,
                  ...(slot !== 'outfit' && (slot === 'top' || slot === 'bottom')
                    ? { outfitStyle: 'none' }
                    : {}),
                  ...(colorField && entry.styleKey !== 'none'
                    ? { [colorField]: entry.defaultColor }
                    : {}),
                }));
                setHoverPreview(null);
              }}
              className={`group relative flex flex-col items-center p-2.5 rounded-xl border text-left transition bg-[#0a0c12] ${
                active
                  ? 'border-[#f5c451] ring-1 ring-[#f5c451]/25 shadow-sm'
                  : locked
                  ? 'border-white/10 bg-[#07090e] opacity-45 cursor-not-allowed'
                  : 'border-white/10 hover:border-white/30 hover:bg-[#121622]'
              }`}
            >
              {entry.vipOnly && (
                <span className="absolute top-1.5 right-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#f5c451] text-[#050507]">
                  VIP
                </span>
              )}
              <img src={thumb} alt={entry.name} className="w-14 h-14 object-contain mb-1.5" />
              <span className="text-[11px] font-semibold text-slate-200 text-center leading-tight line-clamp-2">
                {entry.name}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5">
      <div className="relative flex flex-col w-full max-w-6xl h-[90vh] max-h-[820px] rounded-2xl border border-white/12 bg-[#0a0c12] shadow-[0_28px_72px_rgba(0,0,0,0.85)] overflow-hidden text-[#f8fafc]">
        {/* Header Bar */}
        <header className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#050507] shrink-0">
          <div className="flex items-center gap-3">
            <EmblemBadge emblemId={effectiveAvatar.emblemId} size="md" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight text-[#f8fafc]">
                Atelier de Personaje
              </h2>
              <p className="text-xs text-slate-400">
                Estudio HD en tiempo real · Rasgos expresivos, vestuario y pose
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Gender Selector */}
            <div className="flex items-center rounded-xl bg-[#0a0c12] border border-white/12 p-1">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setDraft((prev) => ({
                    ...DEFAULT_MALE_AVATAR,
                    ...prev,
                    gender: 'male',
                    hairStyle: 'side_sweep',
                    beardStyle: prev.beardStyle,
                  }));
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  draft.gender === 'male'
                    ? 'bg-[#f5c451] text-[#050507] font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Masculino
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setDraft((prev) => ({
                    ...DEFAULT_FEMALE_AVATAR,
                    ...prev,
                    gender: 'female',
                    hairStyle: 'long_waves',
                    beardStyle: 'none',
                  }));
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  draft.gender === 'female'
                    ? 'bg-[#f5c451] text-[#050507] font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Femenino
              </button>
            </div>

            <button
              type="button"
              onClick={handleRandomize}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/15 bg-[#0a0c12] hover:border-[#f5c451]/60 text-xs font-semibold text-slate-200 transition whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#f5c451]" />
              <span>Aleatorio</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-white/15 bg-[#0a0c12] hover:bg-white/10 text-slate-400 hover:text-white transition"
              aria-label="Cerrar Atelier"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* 3-Zone Main Workbench */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[156px_380px_1fr]">
          {/* Zone 1: Vertical Category Rail */}
          <nav className="flex lg:flex-col gap-1 p-2.5 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#050507] overflow-x-auto lg:overflow-y-auto habbox-scroll shrink-0">
            {AVATAR_CATEGORIES.map((cat) => {
              const active = activeCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setActiveCat(cat.id);
                    if (cat.id === 'face' || cat.id === 'hair') setFocusMode('face');
                    else if (cat.id !== 'emblem') setFocusMode('full');
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#f5c451] text-[#050507] font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span className={active ? 'text-[#050507]' : 'text-slate-400'}>
                    {CAT_ICONS[cat.id]}
                  </span>
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 2: Live Turntable Preview + Pose Strip */}
          <div className="flex flex-col gap-3 p-4 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0a0c12] min-h-[340px]">
            <div className="flex-1 min-h-[260px]">
              <AvatarPreviewStage
                avatar={effectiveAvatar}
                compareAvatar={compareOn ? initialAvatar : null}
                animation={anim}
                focusMode={focusMode}
                onFocusModeChange={setFocusMode}
              />
            </div>

            {/* Pose Grid */}
            <div className="grid grid-cols-4 gap-1.5">
              {STUDIO_ANIMATIONS_CATALOG.map((item) => {
                const active = anim === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAnim(item.id)}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border text-[11px] font-medium transition ${
                      active
                        ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                        : 'border-white/10 bg-[#050507] text-slate-300 hover:text-white hover:bg-[#141824]'
                    }`}
                  >
                    {ANIM_ICONS[item.id]}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Compare & Motto */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCompareOn((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition whitespace-nowrap ${
                  compareOn
                    ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                    : 'border-white/15 bg-[#050507] text-slate-300 hover:text-white'
                }`}
              >
                Comparar Original
              </button>
              <input
                type="text"
                value={motto}
                onChange={(e) => setMotto(e.target.value)}
                maxLength={60}
                placeholder="Tu lema en el hotel..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#050507] border border-white/15 text-xs text-[#f8fafc] placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451]"
              />
            </div>
          </div>

          {/* Zone 3: Customization Options Workbench */}
          <div className="flex-1 min-h-0 overflow-y-auto habbox-scroll p-5 bg-[#050507] space-y-6">
            {activeCat === 'presets' && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#f8fafc] mb-1">
                    Estilos de Firma HABBOX
                  </h3>
                  <p className="text-xs text-slate-400">
                    Aplica una base completa al instante y ajústala a tu gusto.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STARTER_OUTFIT_PRESETS.map((preset) => {
                    const thumb = getAvatarPortraitDataUrl(preset.avatar, 'full', 100);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          playEquip();
                          setDraft({ ...preset.avatar });
                        }}
                        className="flex items-center gap-3 p-3 rounded-xl border border-white/10 bg-[#0a0c12] hover:border-[#f5c451] transition text-left"
                      >
                        <img
                          src={thumb}
                          alt={preset.name}
                          className="w-16 h-16 rounded-xl border border-white/12 bg-[#050507] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#f8fafc] truncate">{preset.name}</div>
                          <div className="text-xs text-slate-400">{preset.subtitle}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeCat === 'face' && (
              <div className="space-y-5">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5">
                    Tono de Piel
                  </h4>
                  {renderSwatchRow(
                    SKIN_TONES.map((s) => s.hex),
                    draft.skinColor,
                    (hex) => updateField('skinColor', hex)
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Forma de Rostro
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {FACE_SHAPES.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => updateField('faceShape', item.id)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                            draft.faceShape === item.id
                              ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                              : 'border-white/12 bg-[#0a0c12] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          {item.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Estilo de Ojos
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {EYE_STYLES.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => updateField('eyeStyle', item.id)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                            draft.eyeStyle === item.id
                              ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                              : 'border-white/12 bg-[#0a0c12] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          {item.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                    Color de Iris
                  </h4>
                  {renderSwatchRow(
                    EYE_COLORS.map((c) => c.hex),
                    draft.eyeColor,
                    (hex) => updateField('eyeColor', hex)
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Cejas
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {BROW_STYLES.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => updateField('browStyle', b.id)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                            draft.browStyle === b.id
                              ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                              : 'border-white/12 bg-[#0a0c12] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          {b.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Boca y Labios
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {MOUTH_STYLES.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => updateField('mouthStyle', m.id)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                            draft.mouthStyle === m.id
                              ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                              : 'border-white/12 bg-[#0a0c12] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          {m.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Nariz
                    </h4>
                    <div className="flex flex-col gap-1.5">
                      {NOSE_STYLES.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => updateField('noseStyle', n.id)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium text-left ${
                            draft.noseStyle === n.id
                              ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                              : 'border-white/12 bg-[#0a0c12] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          {n.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Orejas & Joyería
                    </h4>
                    <div className="flex flex-col gap-1.5">
                      {EAR_STYLES.map((er) => (
                        <button
                          key={er.id}
                          type="button"
                          onClick={() => updateField('earStyle', er.id)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium text-left ${
                            draft.earStyle === er.id
                              ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                              : 'border-white/12 bg-[#0a0c12] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          {er.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Barba / Vello
                    </h4>
                    <div className="flex flex-col gap-1.5">
                      {BEARD_STYLES.map((bd) => (
                        <button
                          key={bd.id}
                          type="button"
                          onClick={() => updateField('beardStyle', bd.id)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium text-left ${
                            draft.beardStyle === bd.id
                              ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                              : 'border-white/12 bg-[#0a0c12] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          {bd.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeCat === 'body' && (
              <div className="space-y-5">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5">
                    Complexión Corporal
                  </h4>
                  <div className="grid grid-cols-3 gap-2.5">
                    {BODY_BUILDS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => updateField('bodyBuild', b.id)}
                        className={`p-3 rounded-xl border text-xs font-semibold ${
                          draft.bodyBuild === b.id
                            ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                            : 'border-white/12 bg-[#0a0c12] text-slate-300 hover:border-white/30'
                        }`}
                      >
                        {b.name}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                    Actitud / Expresión Base
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {EXPRESSION_STYLES.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => updateField('expression', ex.id)}
                        className={`p-2.5 rounded-xl border text-xs font-medium ${
                          draft.expression === ex.id
                            ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                            : 'border-white/12 bg-[#0a0c12] text-slate-300 hover:border-white/30'
                        }`}
                      >
                        {ex.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeCat === 'hair' && (
              <div className="space-y-5">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5">
                    Color de Cabello
                  </h4>
                  {renderSwatchRow(
                    HAIR_COLORS.map((c) => c.hex),
                    draft.hairColor,
                    (hex) => updateField('hairColor', hex)
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                    Peinados Esculpidos
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {HAIR_STYLES.map((hs) => {
                      const locked = Boolean(hs.vipOnly && !canUseVip);
                      const active = draft.hairStyle === hs.id;
                      return (
                        <button
                          key={hs.id}
                          type="button"
                          disabled={locked}
                          onMouseEnter={() => !locked && setHoverPreview({ hairStyle: hs.id })}
                          onMouseLeave={() => setHoverPreview(null)}
                          onClick={() => !locked && updateField('hairStyle', hs.id)}
                          className={`relative p-3 rounded-xl border text-left transition ${
                            active
                              ? 'border-[#f5c451] bg-[#f5c451] text-[#050507]'
                              : locked
                              ? 'border-white/10 bg-[#07090e] opacity-45 cursor-not-allowed'
                              : 'border-white/12 bg-[#0a0c12] hover:border-white/30'
                          }`}
                        >
                          {hs.vipOnly && (
                            <span className="absolute top-2 right-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500 text-[#050507]">
                              VIP
                            </span>
                          )}
                          <div className={`text-xs font-semibold pr-8 ${active ? 'text-[#050507] font-bold' : 'text-[#f8fafc]'}`}>
                            {hs.name}
                          </div>
                          <div className={`text-[11px] mt-0.5 ${active ? 'text-[#050507]/75' : 'text-slate-400'}`}>
                            {hs.genderHint === 'female'
                              ? 'Femenino'
                              : hs.genderHint === 'male'
                              ? 'Masculino'
                              : 'Unisex'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeCat === 'tops' && (
              <div className="space-y-5">
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5">
                    <Palette className="w-3.5 h-3.5" />
                    <span>Color de Prenda</span>
                  </h4>
                  {renderSwatchRow(APPAREL_COLORS, draft.topColor, (hex) =>
                    updateField('topColor', hex)
                  )}
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                    Prendas Superiores
                  </h4>
                  {renderSlotGrid('top', 'topStyle', 'topColor')}
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                    Conjuntos Completos (Gala / Trajes)
                  </h4>
                  {renderSlotGrid('outfit', 'outfitStyle')}
                </div>
              </div>
            )}

            {activeCat === 'jackets' && (
              <div className="space-y-5">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5">
                    Color de Chaqueta
                  </h4>
                  {renderSwatchRow(APPAREL_COLORS, draft.jacketColor, (hex) =>
                    updateField('jacketColor', hex)
                  )}
                </div>
                {renderSlotGrid('jacket', 'jacketStyle', 'jacketColor')}
              </div>
            )}

            {activeCat === 'bottoms' && (
              <div className="space-y-5">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5">
                    Color de Pantalón / Falda
                  </h4>
                  {renderSwatchRow(APPAREL_COLORS, draft.bottomColor, (hex) =>
                    updateField('bottomColor', hex)
                  )}
                </div>
                {renderSlotGrid('bottom', 'bottomStyle', 'bottomColor')}

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                    Calzado & Color
                  </h4>
                  <div className="mb-3">
                    {renderSwatchRow(APPAREL_COLORS, draft.shoeColor, (hex) =>
                      updateField('shoeColor', hex)
                    )}
                  </div>
                  {renderSlotGrid('shoe', 'shoeStyle', 'shoeColor')}
                </div>
              </div>
            )}

            {activeCat === 'accessories' && (
              <div className="space-y-6">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5">
                    Sombreros & Coronas
                  </h4>
                  <div className="mb-3">
                    {renderSwatchRow(APPAREL_COLORS, draft.hatColor, (hex) =>
                      updateField('hatColor', hex)
                    )}
                  </div>
                  {renderSlotGrid('hat', 'hatStyle', 'hatColor')}
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                    Gafas & Visores
                  </h4>
                  {renderSlotGrid('eyewear', 'eyewearStyle', 'eyewearColor')}
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                    Antifaces & Máscaras
                  </h4>
                  {renderSlotGrid('mask', 'maskStyle')}
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                    Joyas, Alas & Complementos
                  </h4>
                  {renderSlotGrid('accessory', 'accessoryStyle')}
                </div>
              </div>
            )}

            {activeCat === 'emblem' && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#f8fafc] mb-1">
                    Emblema de Identidad del Hotel
                  </h3>
                  <p className="text-xs text-slate-400">
                    Aparece junto a tu nombre en el encabezado y en tu tarjeta de perfil.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {EMBLEM_CATALOG.map((emb) => {
                    const locked =
                      (emb.vipOnly && !canUseVip) || (emb.staffOnly && !isStaff);
                    const active = draft.emblemId === emb.id;
                    return (
                      <button
                        key={emb.id}
                        type="button"
                        disabled={locked}
                        onClick={() => !locked && updateField('emblemId', emb.id)}
                        className={`flex items-center gap-3 p-3 rounded-xl border text-left transition bg-[#0a0c12] ${
                          active
                            ? 'border-[#f5c451] ring-1 ring-[#f5c451]/30'
                            : locked
                            ? 'border-white/10 bg-[#07090e] opacity-45 cursor-not-allowed'
                            : 'border-white/12 hover:border-white/30'
                        }`}
                      >
                        <EmblemBadge emblemId={emb.id} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#f8fafc] truncate">{emb.name}</div>
                          <div className="text-[11px] text-slate-400 line-clamp-2">
                            {emb.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeCat === 'saved' && (
              <div className="space-y-6">
                <div className="p-4 rounded-xl border border-white/12 bg-[#0a0c12] space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Guardar Aspecto Actual en Favoritos
                  </h4>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={saveName}
                      onChange={(e) => setSaveName(e.target.value)}
                      placeholder="Nombre del conjunto (ej. Noche de Gala)"
                      maxLength={28}
                      className="flex-1 px-3 py-2 rounded-xl bg-[#050507] border border-white/15 text-xs text-[#f8fafc] placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onSaveFavorite(saveName.trim() || 'Look Guardado', draft);
                        setSaveName('');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-xs font-bold transition whitespace-nowrap"
                    >
                      Guardar
                    </button>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                    Favoritos Guardados ({favoriteAvatars.length})
                  </h4>
                  {favoriteAvatars.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Aún no tienes looks guardados en favoritos.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {favoriteAvatars.map((fav) => (
                        <div
                          key={fav.id}
                          className="flex items-center gap-3 p-2.5 rounded-xl border border-white/12 bg-[#0a0c12]"
                        >
                          <img
                            src={getAvatarPortraitDataUrl(fav.avatar, 'face', 64)}
                            alt={fav.name}
                            className="w-12 h-12 rounded-lg border border-white/12 bg-[#050507]"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-[#f8fafc] truncate">{fav.name}</div>
                            <button
                              type="button"
                              onClick={() => {
                                playEquip();
                                setDraft({ ...fav.avatar });
                              }}
                              className="text-[11px] font-semibold text-[#f5c451] hover:underline mt-0.5"
                            >
                              Equipar ahora
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteFavorite(fav.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                            title="Eliminar favorito"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                    Historial Reciente
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {avatarHistory.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => {
                          playEquip();
                          setDraft({ ...h.avatar });
                        }}
                        className="flex items-center gap-2 p-2 rounded-xl border border-white/12 bg-[#0a0c12] hover:border-[#f5c451]/60 text-left"
                      >
                        <img
                          src={getAvatarPortraitDataUrl(h.avatar, 'face', 48)}
                          alt={h.name}
                          className="w-9 h-9 rounded-lg border border-white/12 bg-[#050507]"
                        />
                        <span className="text-[11px] font-medium text-slate-200 truncate">
                          {h.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Action Bar */}
        <footer className="flex items-center justify-between px-5 py-3 border-t border-white/10 bg-[#050507] shrink-0">
          <button
            type="button"
            onClick={() => setDraft({ ...initialAvatar })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 bg-[#0a0c12] hover:bg-white/10 text-xs font-semibold text-slate-300 hover:text-white transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Restaurar Actual</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-white/15 bg-[#0a0c12] text-xs font-semibold text-slate-300 hover:text-white transition"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                playEquip();
                onApply(draft, motto);
                onClose();
              }}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-xs font-bold tracking-wide shadow-sm transition"
            >
              <Check className="w-4 h-4" />
              <span>Guardar y Lucir en Sala</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
