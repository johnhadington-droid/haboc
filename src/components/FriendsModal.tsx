import React from 'react';
import { ArrowRight, Send, Users, X } from 'lucide-react';
import { getAvatarPortraitDataUrl } from '../game/avatarPortraitThumb';
import type { FriendInfo } from '../types/game';

interface FriendsModalProps {
  friends: FriendInfo[];
  currentRoomId: string;
  onClose: () => void;
  onJoinRoom: (roomId: string) => void;
  onInviteFriend: (friendId: string, roomId: string) => void;
}

export const FriendsModal: React.FC<FriendsModalProps> = ({
  friends,
  currentRoomId,
  onClose,
  onJoinRoom,
  onInviteFriend,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="flex flex-col w-full max-w-md max-h-[80vh] rounded-2xl border border-white/12 bg-[#0a0c12] shadow-[0_28px_72px_rgba(0,0,0,0.8)] overflow-hidden text-[#f8fafc]">
        <header className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#050507]">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#f5c451]" />
            <h2 className="font-display text-base font-bold text-[#f8fafc]">
              Consola de Amigos ({friends.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar consola de amigos"
            className="p-1.5 rounded-xl border border-white/15 bg-[#0a0c12] text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto habbox-scroll p-4 space-y-2.5 bg-[#050507]">
          {friends.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              Haz clic sobre cualquier huésped en la sala para añadirlo a tu lista de amigos.
            </div>
          ) : (
            friends.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-white/10 bg-[#0a0c12]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative">
                    {f.avatar && (
                      <img
                        src={getAvatarPortraitDataUrl(f.avatar, 'face', 56)}
                        alt={f.username}
                        className="w-10 h-10 rounded-xl border border-white/15 bg-[#050507]"
                      />
                    )}
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#0a0c12] ${
                        f.online ? 'bg-emerald-500' : 'bg-slate-500'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#f8fafc] truncate">{f.username}</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {f.online ? f.roomName || 'En línea' : 'Desconectado'}
                    </div>
                  </div>
                </div>

                {f.online && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {f.roomId && f.roomId !== currentRoomId && (
                      <button
                        type="button"
                        onClick={() => {
                          onJoinRoom(f.roomId!);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-[11px] font-bold transition"
                        title="Ir a su sala"
                      >
                        <ArrowRight className="w-3 h-3" />
                        <span>Seguir</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onInviteFriend(f.id, currentRoomId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#121622] hover:border-white/30 text-slate-200 text-[11px] font-semibold transition"
                      title="Invitar a esta sala"
                    >
                      <Send className="w-3 h-3" />
                      <span>Invitar</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
