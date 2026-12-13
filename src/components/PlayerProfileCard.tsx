import React, { useState } from 'react';
import {
  Check,
  Coffee,
  Flame,
  Flower2,
  Heart,
  HeartHandshake,
  HeartOff,
  MessageCircle,
  MoonStar,
  Music,
  Send,
  ShieldCheck,
  Shirt,
  Smile,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { getAvatarPortraitDataUrl } from '../game/avatarPortraitThumb';
import type {
  BotInteractionAction,
  BotRelationship,
  PlayerState,
} from '../types/game';
import { EmblemBadge } from './EmblemBadge';

interface PlayerProfileCardProps {
  player: PlayerState;
  isSelf: boolean;
  isFriend: boolean;
  currentUserPartnerId?: string;
  relationship?: BotRelationship;
  onClose: () => void;
  onAddFriend: (playerId: string) => void;
  onProposePartner: (playerId: string) => void;
  onBreakPartner: () => void;
  onCoupleAction: (
    targetId: string,
    action: 'toggle_resort_wear' | 'kiss' | 'cuddle' | 'romantic_night' | 'intimate_moment'
  ) => void;
  onBotInteract: (botId: string, action: BotInteractionAction, customPrompt?: string) => void;
  onWhisper: (targetId: string, text: string) => void;
  onOpenStudio: () => void;
}

const BOT_ACTIONS: Array<{ id: BotInteractionAction; label: string; icon: React.ReactNode }> = [
  { id: 'greet', label: 'Saludar', icon: <Smile className="w-3.5 h-3.5" /> },
  { id: 'compliment', label: 'Elogiar', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: 'coffee', label: 'Invitar Café', icon: <Coffee className="w-3.5 h-3.5" /> },
  { id: 'flirt', label: 'Coquetear', icon: <Flame className="w-3.5 h-3.5" /> },
  { id: 'gift_rose', label: 'Regalar Rosa', icon: <Flower2 className="w-3.5 h-3.5" /> },
  { id: 'dance', label: 'Bailar', icon: <Music className="w-3.5 h-3.5" /> },
];

export const PlayerProfileCard: React.FC<PlayerProfileCardProps> = ({
  player,
  isSelf,
  isFriend,
  currentUserPartnerId,
  relationship,
  onClose,
  onAddFriend,
  onProposePartner,
  onBreakPartner,
  onCoupleAction,
  onBotInteract,
  onWhisper,
  onOpenStudio,
}) => {
  const [prompt, setPrompt] = useState('');
  const [whisperText, setWhisperText] = useState('');
  const portraitUrl = getAvatarPortraitDataUrl(player.avatar, 'full', 120);
  const isPartnerWithSelf = Boolean(currentUserPartnerId && currentUserPartnerId === player.id);
  const npcCoupleUnlocked =
    relationship?.stage === 'enamorado' || relationship?.stage === 'pareja';

  return (
    <div className="w-[340px] rounded-2xl border border-white/12 bg-[#0a0c12]/96 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden text-[#f8fafc]">
      <div className="flex items-start justify-between p-4 border-b border-white/10 bg-[#0a0c12]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-16 h-16 rounded-xl border border-white/15 bg-[#050507] overflow-hidden shrink-0">
            <img src={portraitUrl} alt={player.username} className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-400">
              Nickname
            </div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-base font-extrabold text-[#f8fafc] truncate">
                {player.username}
              </h3>
              <EmblemBadge emblemId={player.avatar.emblemId} size="xs" />
            </div>
            <div className="text-[11px] font-semibold text-[#38bdf8] mt-0.5 flex items-center gap-1">
              {player.role === 'superadmin' && (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#f5c451]" />
                  <span className="text-[#f5c451]">Director Superadmin</span>
                </>
              )}
              {player.isNpc && <span>{player.npcRole || 'Residente IA'}</span>}
              {!player.isNpc && player.role !== 'superadmin' && (
                <span className="text-slate-300">
                  {player.vipClub ? 'Socio VIP Black' : 'Huésped'}
                </span>
              )}
            </div>
            {player.partnerName && (
              <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-rose-400 max-w-full">
                <Heart className="w-3 h-3 text-rose-400 shrink-0 fill-rose-400" />
                <span className="truncate">Pareja de {player.partnerName}</span>
              </div>
            )}
            {player.motto && (
              <p className="text-xs text-slate-400 italic truncate mt-1">"{player.motto}"</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar perfil"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-3.5">
        {player.isNpc ? (
          <>
            {relationship && (
              <div className="space-y-2 p-3 rounded-xl bg-[#121622] border border-white/10">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    Vínculo · <strong className="text-[#f5c451] uppercase">{relationship.stage}</strong>
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#f8fafc]">{relationship.affinity}%</span>
                </div>
                <div className="h-1.5 rounded-sm bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#f5c451]"
                    style={{ width: `${relationship.affinity}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                    <Heart className="w-3 h-3" /> Romance
                  </span>
                  <span className="font-mono-tabular text-rose-400 font-semibold">{relationship.romance}%</span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5">
              {BOT_ACTIONS.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => onBotInteract(player.id, act.id)}
                  className="flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-xl border border-white/10 bg-[#121622] hover:border-[#f5c451]/60 hover:bg-[#181d2c] text-[11px] font-medium text-slate-200 transition"
                >
                  <span className="text-[#f5c451]">{act.icon}</span>
                  <span className="truncate w-full text-center">{act.label}</span>
                </button>
              ))}
            </div>

            {npcCoupleUnlocked && (
              <div className="space-y-1.5 pt-1.5 border-t border-white/10">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onBotInteract(player.id, 'toggle_resort_wear')}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border border-rose-500/35 bg-rose-500/15 hover:bg-rose-500/25 text-[11px] font-semibold text-rose-200 transition"
                  >
                    <Shirt className="w-3.5 h-3.5" />
                    <span>Poca Ropa (Resort)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onBotInteract(player.id, 'romantic_night')}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border border-amber-400/35 bg-amber-500/15 hover:bg-amber-500/25 text-[11px] font-semibold text-amber-200 transition"
                  >
                    <MoonStar className="w-3.5 h-3.5" />
                    <span>Velada Suite</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onBotInteract(player.id, 'intimate_moment')}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border border-rose-400/40 bg-rose-600/25 hover:bg-rose-600/35 text-[11px] font-bold text-rose-100 transition"
                >
                  <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
                  <span>Encuentro Íntimo en Suite (+18)</span>
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!prompt.trim()) return;
                onBotInteract(player.id, 'deep_talk', prompt.trim());
                setPrompt('');
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={`Conversar con ${player.username}...`}
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#050507] border border-white/15 text-xs text-[#f8fafc] placeholder-slate-500 focus:outline-none focus:border-[#f5c451]"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] font-bold transition"
                title="Enviar mensaje a IA"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </>
        ) : isSelf ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={onOpenStudio}
              className="w-full py-2.5 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-xs font-bold transition"
            >
              Abrir Atelier de Personaje
            </button>
            {player.partnerId && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onCoupleAction(player.partnerId!, 'toggle_resort_wear')}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-rose-500/35 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-200 transition"
                >
                  <Shirt className="w-3.5 h-3.5" />
                  <span>Poca Ropa (Resort)</span>
                </button>
                <button
                  type="button"
                  onClick={onBreakPartner}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-white/15 bg-[#121622] hover:bg-rose-500/15 text-xs font-semibold text-slate-300 hover:text-rose-200 transition"
                >
                  <HeartOff className="w-3.5 h-3.5" />
                  <span>Terminar Pareja</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {isPartnerWithSelf ? (
              <div className="space-y-2 p-3 rounded-xl bg-[#161018] border border-rose-500/30">
                <div className="text-[11px] font-bold text-rose-300 flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                  <span>Modo Pareja Activo</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onCoupleAction(player.id, 'toggle_resort_wear')}
                    className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-[#0a0c12] hover:bg-rose-500/20 border border-rose-500/30 text-[11px] font-semibold text-rose-200 transition"
                  >
                    <Shirt className="w-3.5 h-3.5" />
                    <span>Poca Ropa</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCoupleAction(player.id, 'kiss')}
                    className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-[#0a0c12] hover:bg-rose-500/20 border border-rose-500/30 text-[11px] font-semibold text-rose-200 transition"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    <span>Beso ♥</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCoupleAction(player.id, 'cuddle')}
                    className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-[#0a0c12] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200 transition"
                  >
                    <HeartHandshake className="w-3.5 h-3.5 text-[#38bdf8]" />
                    <span>Abrazo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCoupleAction(player.id, 'romantic_night')}
                    className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-[#0a0c12] hover:bg-amber-500/15 border border-amber-400/30 text-[11px] font-semibold text-amber-200 transition"
                  >
                    <MoonStar className="w-3.5 h-3.5" />
                    <span>Velada Suite</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onCoupleAction(player.id, 'intimate_moment')}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border border-rose-400/40 bg-rose-600/25 hover:bg-rose-600/35 text-[11px] font-bold text-rose-100 transition"
                >
                  <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
                  <span>Encuentro Íntimo en Suite (+18)</span>
                </button>
                <button
                  type="button"
                  onClick={onBreakPartner}
                  className="w-full py-1.5 rounded-lg border border-white/10 bg-[#0a0c12] hover:bg-rose-500/15 text-[11px] font-semibold text-slate-400 hover:text-rose-200 transition"
                >
                  Terminar Pareja
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onProposePartner(player.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
              >
                <Heart className="w-3.5 h-3.5 fill-white" />
                <span>Proponer Pareja</span>
              </button>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!whisperText.trim()) return;
                onWhisper(player.id, whisperText.trim());
                setWhisperText('');
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={whisperText}
                onChange={(e) => setWhisperText(e.target.value)}
                maxLength={200}
                placeholder={`Susurrar a ${player.username}...`}
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#050507] border border-white/15 text-xs text-[#f8fafc] placeholder-slate-500 focus:outline-none focus:border-[#f5c451]"
              />
              <button
                type="submit"
                aria-label="Enviar susurro privado"
                className="px-3 py-2 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] font-bold transition"
                title="Enviar susurro privado"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={isFriend}
                onClick={() => onAddFriend(player.id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs whitespace-nowrap transition ${
                  isFriend
                    ? 'bg-[#121622] text-emerald-300 border border-emerald-500/30 font-semibold cursor-default'
                    : 'bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] font-bold'
                }`}
              >
                {isFriend ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Amigos confirmados</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>Enviar solicitud de amistad</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2.5 rounded-xl border border-white/15 bg-[#121622] hover:bg-[#1a2030] text-xs font-medium text-slate-300 inline-flex items-center gap-1.5 shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Cerrar</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
