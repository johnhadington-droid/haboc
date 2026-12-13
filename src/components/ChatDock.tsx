import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Lock,
  Maximize2,
  Megaphone,
  MessageSquare,
  Minimize2,
  Send,
  Smile,
  X,
} from 'lucide-react';
import { EMOTE_LIST } from '../data/catalog';
import { playClick, playEmote } from '../game/sound';
import type { ChatMessage, EmoteType, PlayerState } from '../types/game';

type ChatChannel = 'all' | 'room' | 'npc' | 'whisper';

interface ChatDockProps {
  messages: ChatMessage[];
  selfId: string;
  selectedNpc: PlayerState | null;
  emotesOpen: boolean;
  onToggleEmotes: () => void;
  onCloseEmotes: () => void;
  onClearNpcTarget: () => void;
  onSelectSender: (senderId: string) => void;
  onSendChat: (text: string, targetNpcId?: string) => void;
  onSendEmote: (emote: EmoteType) => void;
}

function formatChatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const ChatDock: React.FC<ChatDockProps> = ({
  messages,
  selfId,
  selectedNpc,
  emotesOpen,
  onToggleEmotes,
  onCloseEmotes,
  onClearNpcTarget,
  onSelectSender,
  onSendChat,
  onSendEmote,
}) => {
  const [channel, setChannel] = useState<ChatChannel>('all');
  const [open, setOpen] = useState(true);
  const [tall, setTall] = useState(false);
  const [text, setText] = useState('');
  const [unreadWhileClosed, setUnreadWhileClosed] = useState(0);
  const endRef = useRef<HTMLDivElement | null>(null);
  const prevLenRef = useRef(messages.length);

  useEffect(() => {
    if (!open && messages.length > prevLenRef.current) {
      setUnreadWhileClosed((c) => c + (messages.length - prevLenRef.current));
    }
    prevLenRef.current = messages.length;
  }, [messages.length, open]);

  useEffect(() => {
    if (open) {
      setUnreadWhileClosed(0);
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, open, channel, tall]);

  const filteredMessages = useMemo(() => {
    if (channel === 'all') return messages;
    if (channel === 'npc') return messages.filter((m) => m.type === 'npc');
    if (channel === 'whisper') return messages.filter((m) => m.type === 'whisper');
    return messages.filter(
      (m) => m.type === 'chat' || m.type === 'system' || m.type === 'alert'
    );
  }, [messages, channel]);

  const counts = useMemo(() => {
    let npc = 0;
    let whisper = 0;
    for (const m of messages) {
      if (m.type === 'npc') npc++;
      else if (m.type === 'whisper') whisper++;
    }
    return { all: messages.length, npc, whisper };
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSendChat(trimmed, selectedNpc?.id);
    setText('');
    if (!open) setOpen(true);
  };

  return (
    <section
      aria-label="Consola de conversación de sala"
      className="fixed bottom-[122px] sm:bottom-[82px] left-3 right-3 sm:left-4 sm:right-auto sm:w-[404px] z-30 flex flex-col gap-2"
    >
      {emotesOpen && (
        <div
          role="region"
          aria-label="Selector de gestos"
          className="rounded-2xl border border-white/12 bg-[#0a0c12]/96 backdrop-blur-xl p-3 shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
        >
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-white/10">
            <span className="text-[11px] font-semibold text-[#f8fafc]">
              Gestos y Expresiones
            </span>
            <button
              type="button"
              onClick={onCloseEmotes}
              aria-label="Cerrar gestos"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {EMOTE_LIST.map((em) => (
              <button
                key={em.id}
                type="button"
                onClick={() => {
                  playEmote();
                  onSendEmote(em.id as EmoteType);
                  onCloseEmotes();
                }}
                className="px-2.5 py-2 rounded-xl bg-[#121622] hover:bg-[#f5c451] hover:text-[#050507] border border-white/10 text-xs font-medium text-slate-200 text-center whitespace-nowrap transition"
              >
                {em.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-white/12 bg-[#0a0c12]/95 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.65)] overflow-hidden text-[#f8fafc]">
        {/* Obsidian Console Header */}
        <div className="flex items-center justify-between gap-2 px-3 h-10 border-b border-white/10 bg-[#0a0c12]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#f8fafc] shrink-0">
              <MessageSquare className="w-3.5 h-3.5 text-[#f5c451]" aria-hidden="true" />
              <span className="hidden sm:inline">Chat</span>
            </div>

            <span className="h-3.5 w-px bg-white/15 shrink-0" aria-hidden="true" />

            <nav aria-label="Canales de chat" className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#050507] border border-white/10">
              {[
                { id: 'all', label: 'Todo', count: 0 },
                { id: 'room', label: 'Sala', count: 0 },
                { id: 'npc', label: 'IA', count: counts.npc },
                { id: 'whisper', label: 'Privado', count: counts.whisper },
              ].map((tab) => {
                const active = channel === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      playClick();
                      setChannel(tab.id as ChatChannel);
                      if (!open) setOpen(true);
                    }}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#1a2030] text-[#f8fafc] font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                    {tab.count > 0 && (
                      <span className="ml-1 font-mono-tabular text-[10px] text-[#38bdf8] font-semibold">
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {!open && unreadWhileClosed > 0 && (
              <span className="font-mono-tabular text-[11px] font-bold text-[#f5c451] mr-1.5">
                +{unreadWhileClosed}
              </span>
            )}
            {open && (
              <button
                type="button"
                onClick={() => setTall((v) => !v)}
                aria-label={tall ? 'Altura compacta' : 'Ampliar chat'}
                title={tall ? 'Altura compacta' : 'Ampliar chat'}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
              >
                {tall ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'Minimizar chat' : 'Abrir chat'}
              title={open ? 'Minimizar chat' : 'Abrir chat'}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            >
              {open ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Obsidian Feed Stream */}
        {open && (
          <div
            className={`${
              tall ? 'h-72' : 'h-48'
            } overflow-y-auto habbox-scroll px-3 py-2.5 space-y-1.5 text-xs bg-[#050507] transition-[height] duration-150`}
          >
            {filteredMessages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center text-[11px] text-slate-500 px-4">
                {channel === 'whisper'
                  ? 'Sin mensajes privados aún. Haz clic sobre cualquier huésped para susurrarle.'
                  : channel === 'npc'
                  ? 'Aún no hay intervenciones de anfitriones en este salón.'
                  : 'Las conversaciones en vivo aparecerán aquí.'}
              </div>
            ) : (
              filteredMessages.map((m) => {
                if (m.type === 'system') {
                  return (
                    <div
                      key={m.id}
                      className="flex items-center gap-2 py-1 text-[11px] text-slate-400"
                    >
                      <span className="h-px flex-1 bg-white/10" />
                      <span className="text-center px-1">{m.text}</span>
                      <span className="h-px flex-1 bg-white/10" />
                    </div>
                  );
                }

                if (m.type === 'alert') {
                  const isUrgent = m.alertPriority === 'urgent';
                  const isEvent = m.alertPriority === 'event';
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl border px-3 py-2 leading-relaxed ${
                        isUrgent
                          ? 'bg-rose-950/50 border-rose-500/40 text-rose-100'
                          : isEvent
                          ? 'bg-sky-950/50 border-sky-500/40 text-sky-100'
                          : 'bg-amber-950/45 border-amber-500/40 text-amber-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${
                            isUrgent
                              ? 'text-rose-300'
                              : isEvent
                              ? 'text-sky-300'
                              : 'text-amber-300'
                          }`}
                        >
                          <Megaphone className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{m.senderName}</span>
                        </span>
                        <span className="font-mono-tabular text-[10px] text-slate-400">
                          {formatChatTime(m.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs font-medium">{m.text}</p>
                    </div>
                  );
                }

                const isSelfMsg = m.senderId === selfId;
                const isNpcMsg = m.type === 'npc';
                const isWhisperMsg = m.type === 'whisper';
                const isVipMsg = m.senderRole === 'superadmin' || m.senderRole === 'vip';
                const timeStr = formatChatTime(m.createdAt);

                return (
                  <div
                    key={m.id}
                    className={`rounded-xl border px-3 py-2 leading-relaxed transition-colors ${
                      isWhisperMsg
                        ? 'bg-purple-950/40 border-purple-500/35 text-purple-100'
                        : isNpcMsg
                        ? 'bg-sky-950/35 border-sky-500/25 text-slate-100'
                        : isSelfMsg
                        ? 'bg-[#141824] border-white/15 text-[#f8fafc]'
                        : 'bg-[#0c0f17] border-white/8 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isWhisperMsg && (
                          <Lock className="w-3 h-3 text-purple-400 shrink-0" />
                        )}
                        {isNpcMsg && (
                          <Bot className="w-3 h-3 text-[#38bdf8] shrink-0" />
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectSender(m.senderId)}
                          className={`text-[11px] font-bold truncate hover:underline text-left ${
                            isWhisperMsg
                              ? 'text-purple-300'
                              : isNpcMsg
                              ? 'text-[#38bdf8]'
                              : isVipMsg
                              ? 'text-[#f5c451]'
                              : 'text-[#f8fafc]'
                          }`}
                        >
                          {m.senderName}
                        </button>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                          {isWhisperMsg
                            ? '· Privado'
                            : isNpcMsg
                            ? '· Anfitrión'
                            : m.senderRole === 'superadmin'
                            ? '· Director'
                            : isVipMsg
                            ? '· VIP'
                            : isSelfMsg
                            ? '· Tú'
                            : ''}
                        </span>
                      </div>
                      {timeStr && (
                        <span className="font-mono-tabular text-[10px] text-slate-500 shrink-0">
                          {timeStr}
                        </span>
                      )}
                    </div>
                    <p className={`text-xs ${isWhisperMsg ? 'italic' : ''}`}>{m.text}</p>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>
        )}

        {/* Active AI Target Strip */}
        {selectedNpc && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-t border-white/10 bg-sky-950/45 text-[11px]">
            <span className="flex items-center gap-1.5 text-sky-200 truncate">
              <Bot className="w-3.5 h-3.5 shrink-0 text-[#38bdf8]" />
              <span>
                Conversando con <strong>{selectedNpc.username}</strong>
              </span>
            </span>
            <button
              type="button"
              onClick={onClearNpcTarget}
              aria-label="Dejar de hablar directo con anfitrión IA"
              className="text-slate-400 hover:text-white p-0.5 rounded transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Obsidian Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-1.5 p-2 border-t border-white/10 bg-[#0a0c12]"
        >
          <button
            type="button"
            onClick={() => {
              playClick();
              onToggleEmotes();
            }}
            aria-label="Abrir expresiones"
            title="Expresiones"
            className={`p-2 rounded-xl border transition shrink-0 ${
              emotesOpen
                ? 'border-[#f5c451] bg-[#f5c451] text-[#050507]'
                : 'border-white/10 bg-[#121622] text-slate-300 hover:text-white hover:border-white/25'
            }`}
          >
            <Smile className="w-4 h-4" />
          </button>

          <div className="relative flex-1 min-w-0">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={200}
              placeholder={
                selectedNpc
                  ? `Escribe a ${selectedNpc.username}...`
                  : 'Di algo en el salón...'
              }
              className="w-full px-3 py-2 pr-11 rounded-xl bg-[#050507] border border-white/15 text-xs text-[#f8fafc] placeholder-slate-500 focus:outline-none focus:border-[#f5c451] transition-colors"
            />
            {text.length > 110 && (
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono-tabular text-[10px] text-slate-400">
                {text.length}/200
              </span>
            )}
          </div>

          <button
            type="submit"
            aria-label="Enviar mensaje"
            title="Enviar mensaje"
            className="px-3.5 py-2 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] font-bold transition shrink-0 inline-flex items-center gap-1.5 text-xs whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Enviar</span>
          </button>
        </form>
      </div>
    </section>
  );
};
