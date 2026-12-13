import React, { useState } from 'react';
import { Building2, Globe, Lock, Map, Plus, Users, X } from 'lucide-react';
import type {
  MapLotSummary,
  PropertyType,
  RoomPrivacy,
  RoomSummary,
  RoomTheme,
} from '../types/game';
import { CityMapPreview } from './CityMapPreview';

interface RoomsModalProps {
  rooms: RoomSummary[];
  mapLots: MapLotSummary[];
  currentRoomId: string;
  selfId: string;
  onClose: () => void;
  onJoinRoom: (roomId: string) => void;
  onCreateRoom: (
    name: string,
    theme: RoomTheme,
    privacy: RoomPrivacy,
    propertyType: PropertyType,
    lotId?: string
  ) => void;
}

const ROOM_THEMES: Array<{ id: RoomTheme; label: string }> = [
  { id: 'plaza', label: 'Gran Lobby Noir' },
  { id: 'vip', label: 'Club VIP Black' },
  { id: 'cafe', label: 'Bistró Nocturno' },
  { id: 'pool', label: 'Terraza Piscina' },
  { id: 'penthouse', label: 'Penthouse Obsidiana' },
  { id: 'garden', label: 'Jardín de Medianoche' },
];

export const RoomsModal: React.FC<RoomsModalProps> = ({
  rooms,
  mapLots,
  currentRoomId,
  selfId,
  onClose,
  onJoinRoom,
  onCreateRoom,
}) => {
  const [tab, setTab] = useState<'public' | 'mine' | 'map' | 'create'>('public');
  const [name, setName] = useState('Mi Suite Nocturna');
  const [theme, setTheme] = useState<RoomTheme>('plaza');
  const [privacy, setPrivacy] = useState<RoomPrivacy>('public');
  const [propertyType, setPropertyType] = useState<PropertyType>('suite');
  const [selectedLotId, setSelectedLotId] = useState<string | undefined>(undefined);

  const visibleRooms =
    tab === 'mine' ? rooms.filter((r) => r.ownerId === selfId) : rooms;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="flex flex-col w-full max-w-4xl max-h-[85vh] rounded-2xl border border-white/12 bg-[#0a0c12] shadow-[0_28px_72px_rgba(0,0,0,0.75)] overflow-hidden text-[#f8fafc]">
        <header className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#050507]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#f5c451] flex items-center justify-center text-[#050507] shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold tracking-tight text-[#f8fafc] truncate">
                Navegador de Salas del Hotel
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Selecciona uno de los salones principales, explora el plano o inaugura tu suite privada
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar navegador de salas"
            className="p-2 rounded-xl border border-white/15 bg-[#0a0c12] hover:bg-white/10 text-slate-400 hover:text-white transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex items-center gap-2 px-6 py-2.5 border-b border-white/10 bg-[#0a0c12] overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('public')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition ${
              tab === 'public'
                ? 'bg-[#f5c451] text-[#050507] font-bold'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span className="font-mono-tabular">Salones ({rooms.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition ${
              tab === 'mine'
                ? 'bg-[#f5c451] text-[#050507] font-bold'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Mis Suites</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition ${
              tab === 'map'
                ? 'bg-[#f5c451] text-[#050507] font-bold'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            <span>Plano del Hotel</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`ml-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition ${
              tab === 'create'
                ? 'bg-[#f5c451] text-[#050507]'
                : 'bg-[#121622] border border-white/15 text-[#f8fafc] hover:border-[#f5c451]/60'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva Suite</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto habbox-scroll p-6 bg-[#050507]">
          {(tab === 'public' || tab === 'mine') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {visibleRooms.length === 0 ? (
                <p className="text-xs text-slate-400 col-span-2">
                  Aún no has inaugurado ninguna suite propia. Pulsa &ldquo;Nueva Suite&rdquo; para construir una.
                </p>
              ) : (
                visibleRooms.map((r) => {
                  const isCurrent = r.id === currentRoomId;
                  return (
                    <div
                      key={r.id}
                      className={`flex flex-col justify-between p-4 rounded-xl border transition bg-[#0a0c12] ${
                        isCurrent
                          ? 'border-[#f5c451] ring-1 ring-[#f5c451]/25'
                          : 'border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <h3 className="font-display text-sm font-bold text-[#f8fafc] truncate">
                            {r.name}
                          </h3>
                          <div className="flex items-center gap-2 shrink-0 font-mono-tabular text-xs">
                            {r.adultOnly && (
                              <span className="font-extrabold text-rose-400">+18</span>
                            )}
                            <span className="inline-flex items-center gap-1 text-slate-300 font-semibold">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              {r.playerCount}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-slate-400 line-clamp-2 mb-3 leading-relaxed">
                          {r.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-white/10">
                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1.5 font-mono-tabular">
                          {r.privacy === 'private' && <Lock className="w-3 h-3 text-[#f5c451]" />}
                          <span>{r.ownerName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{r.width}×{r.depth}</span>
                        </span>
                        <button
                          type="button"
                          disabled={isCurrent}
                          onClick={() => {
                            onJoinRoom(r.id);
                            onClose();
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-[#f5c451] hover:bg-[#fbd46d] disabled:bg-[#141824] disabled:text-slate-400 text-[#050507] text-xs font-bold whitespace-nowrap transition"
                        >
                          {isCurrent ? 'Sala Actual' : 'Visitar'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'map' && (
            <div className="space-y-4">
              <CityMapPreview
                lots={mapLots}
                onSelectLot={(lot) => {
                  if (lot.roomId) {
                    onJoinRoom(lot.roomId);
                    onClose();
                  } else {
                    setSelectedLotId(lot.id);
                    setName(lot.name);
                    setPropertyType(lot.propertyType);
                    setTab('create');
                  }
                }}
              />
              <p className="text-xs text-slate-400">
                Haz clic en cualquiera de los 5 salones principales para entrar al instante, o selecciona un solar disponible para construir tu suite.
              </p>
            </div>
          )}

          {tab === 'create' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim()) return;
                onCreateRoom(name.trim(), theme, privacy, propertyType, selectedLotId);
                onClose();
              }}
              className="max-w-lg space-y-4 bg-[#0a0c12] p-5 rounded-2xl border border-white/10"
            >
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Nombre de la Suite
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={32}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/15 text-sm text-[#f8fafc] focus:outline-none focus:border-[#f5c451]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Estilo Arquitectónico
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {ROOM_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      className={`p-2.5 rounded-xl border text-xs font-medium text-left transition ${
                        theme === t.id
                          ? 'border-[#f5c451] bg-[#f5c451] text-[#050507] font-bold'
                          : 'border-white/10 bg-[#050507] text-slate-300 hover:bg-[#141824] hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Privacidad
                  </label>
                  <select
                    value={privacy}
                    onChange={(e) => setPrivacy(e.target.value as RoomPrivacy)}
                    className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/15 text-xs text-[#f8fafc]"
                  >
                    <option value="public">Pública (Todos)</option>
                    <option value="friends">Solo Amigos</option>
                    <option value="private">Privada (Invitación)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Tipo de Propiedad
                  </label>
                  <select
                    value={propertyType}
                    onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                    className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/15 text-xs text-[#f8fafc]"
                  >
                    <option value="suite">Suite Hotel</option>
                    <option value="penthouse">Penthouse</option>
                    <option value="villa">Villa</option>
                    <option value="club">Club Social</option>
                    <option value="garden">Jardín</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-xs font-bold tracking-wide transition"
              >
                Inaugurar Suite y Entrar
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
