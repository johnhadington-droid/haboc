import React, { useMemo, useState } from 'react';
import { Armchair, Coins, Crown, Search, Sparkles, X } from 'lucide-react';
import { FURNI_150, FURNI_CATEGORIES } from '../data/furni150';
import { getFurniThumbnail } from '../game/furniThumbnails';
import { playClick } from '../game/sound';
import type { FurniCatalogItem } from '../types/game';

interface FurniCatalogModalProps {
  coins: number;
  vipClub: boolean;
  isStaff: boolean;
  canPlaceInCurrentRoom: boolean;
  onClose: () => void;
  onSelectForPlacement: (item: FurniCatalogItem) => void;
  onOpenVip: () => void;
}

export const FurniCatalogModal: React.FC<FurniCatalogModalProps> = ({
  coins,
  vipClub,
  isStaff,
  canPlaceInCurrentRoom,
  onClose,
  onSelectForPlacement,
  onOpenVip,
}) => {
  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(FURNI_150[0]?.id || '');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FURNI_150.filter((item) => {
      if (category !== 'Todos' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    }).slice(0, 72);
  }, [category, search]);

  const activeItem = useMemo(
    () => FURNI_150.find((f) => f.id === selectedId) || filtered[0] || FURNI_150[0],
    [selectedId, filtered]
  );

  const canUseVip = vipClub || isStaff;
  const lockedVip = Boolean(activeItem?.vipOnly && !canUseVip);
  const insufficientCoins = Boolean(
    activeItem && !isStaff && coins < activeItem.price
  );

  const getFunctionLabel = (item: FurniCatalogItem) =>
    item.sittable
      ? 'Asiento'
      : item.walkable
      ? 'Transitable'
      : item.interactive
      ? 'Interactivo'
      : 'Decorativo';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5">
      <div className="flex flex-col w-full max-w-6xl h-[88vh] max-h-[820px] rounded-2xl border border-white/12 bg-[#0a0c12] shadow-[0_28px_72px_rgba(0,0,0,0.8)] overflow-hidden text-[#f8fafc]">
        {/* Obsidian Gallery Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 bg-[#050507] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#f5c451] flex items-center justify-center text-[#050507] shrink-0">
              <Armchair className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#f8fafc] truncate">
                  Vitrina de Mobiliario
                </h2>
                <span className="font-mono-tabular text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                  · {FURNI_150.length} piezas
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Galería de exhibición con ficha técnica y colocación directa en tu salón
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar pieza..."
                className="pl-8 pr-3 py-1.5 w-44 sm:w-56 rounded-xl bg-[#0a0c12] border border-white/15 text-xs text-[#f8fafc] placeholder:text-slate-500 focus:outline-none focus:border-[#f5c451] transition"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0a0c12] border border-white/15 text-xs font-mono-tabular font-bold text-[#f5c451] whitespace-nowrap">
              <Coins className="w-3.5 h-3.5 shrink-0 text-[#f5c451]" />
              <span>{isStaff ? '∞' : `${coins.toLocaleString('es-ES')}c`}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar vitrina de furnis"
              className="p-2 rounded-xl border border-white/15 bg-[#0a0c12] hover:bg-white/10 text-slate-400 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Clean Underline Category Tabs */}
        <div className="flex items-center gap-1 px-4 border-b border-white/10 bg-[#0a0c12] overflow-x-auto habbox-scroll shrink-0">
          {FURNI_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  playClick();
                  setCategory(cat);
                }}
                className={`px-3 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition ${
                  active
                    ? 'border-[#f5c451] text-[#f5c451]'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Vitrine Spotlight Hero Stage */}
        {activeItem && (
          <section
            aria-label="Pieza destacada en vitrina"
            className="shrink-0 border-b border-white/10 bg-[radial-gradient(ellipse_at_20%_50%,rgba(245,196,81,0.10),#050507_68%)] px-5 py-4"
          >
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-5 min-w-0 w-full md:w-auto">
                {/* Obsidian Studio Vitrine Plinth */}
                <div className="relative w-28 h-24 sm:w-32 sm:h-28 rounded-2xl border border-white/12 bg-[#0a0c12] flex items-center justify-center shrink-0 overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-4 bottom-2 h-2.5 rounded-full bg-[#f5c451]/15 blur-sm"
                  />
                  <img
                    src={getFurniThumbnail(activeItem.id)}
                    alt={activeItem.name}
                    className="relative w-24 h-20 sm:w-28 sm:h-24 object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]"
                  />
                </div>

                {/* Exhibit Details */}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                    <span className="uppercase tracking-wider text-[#38bdf8]">
                      {activeItem.category}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-slate-300">
                      {activeItem.w} × {activeItem.d} casillas
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-400">{getFunctionLabel(activeItem)}</span>
                    {activeItem.vipOnly && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[#f5c451]">
                          <Crown className="w-3 h-3" /> Exclusivo VIP
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#f8fafc] leading-tight truncate">
                    {activeItem.name}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed line-clamp-2 max-w-2xl">
                    {activeItem.description}
                  </p>
                </div>
              </div>

              {/* Placement CTA Cluster */}
              <div className="flex flex-col items-stretch sm:items-end gap-1.5 w-full md:w-auto shrink-0">
                {!canPlaceInCurrentRoom && (
                  <p className="text-[11px] text-amber-300 max-w-xs md:text-right">
                    Solo el anfitrión o Staff puede decorar esta sala. Crea tu suite para colocar mobiliario.
                  </p>
                )}

                <div className="flex items-center gap-3 justify-end">
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Valor</div>
                    <div className="font-mono-tabular text-base font-extrabold text-[#f5c451]">
                      {isStaff ? 'Gratis' : `${activeItem.price}c`}
                    </div>
                  </div>

                  {lockedVip ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenVip();
                      }}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] text-[#050507] text-xs font-extrabold whitespace-nowrap shrink-0 transition"
                    >
                      <Crown className="w-4 h-4 shrink-0" />
                      <span>Desbloquear VIP Black</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canPlaceInCurrentRoom || insufficientCoins}
                      onClick={() => {
                        onSelectForPlacement(activeItem);
                        onClose();
                      }}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] disabled:opacity-45 disabled:cursor-not-allowed text-[#050507] text-xs font-bold whitespace-nowrap shrink-0 transition"
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {insufficientCoins ? 'Créditos insuficientes' : 'Colocar en Sala'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Vitrine Display Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto habbox-scroll p-4 sm:p-5 bg-[#050507]">
          {filtered.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 gap-3">
              <p className="text-sm font-semibold text-[#f8fafc]">
                No hay piezas en vitrina que coincidan con "{search}"
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('Todos');
                }}
                className="px-4 py-2 rounded-xl border border-white/15 bg-[#0a0c12] hover:bg-white/10 text-xs font-semibold text-slate-200 transition"
              >
                Restablecer filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
              {filtered.map((item) => {
                const thumb = getFurniThumbnail(item.id);
                const selected = activeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playClick();
                      setSelectedId(item.id);
                    }}
                    className={`group relative flex flex-col rounded-2xl border overflow-hidden text-left transition bg-[#0a0c12] ${
                      selected
                        ? 'border-[#f5c451] ring-1 ring-[#f5c451]/30 shadow-[0_12px_30px_rgba(0,0,0,0.5)]'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    {/* Studio Vitrine Chamber */}
                    <div className="relative flex items-center justify-center h-28 w-full bg-[radial-gradient(circle_at_50%_62%,#161c2c,#050507_74%)] border-b border-white/10 px-3 pt-2">
                      {item.vipOnly && (
                        <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#f5c451]">
                          <Crown className="w-3 h-3" />
                          <span>VIP</span>
                        </span>
                      )}
                      <img
                        src={thumb}
                        alt={item.name}
                        className="w-22 h-20 object-contain group-hover:scale-105 transition-transform duration-200 drop-shadow-[0_8px_14px_rgba(0,0,0,0.65)]"
                      />
                    </div>

                    {/* Plinth Caption */}
                    <div className="p-3 flex flex-col justify-between gap-1.5 flex-1 w-full">
                      <div className="text-xs font-semibold text-[#f8fafc] line-clamp-2 leading-snug">
                        {item.name}
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                        <span className="font-bold text-[#f5c451]">
                          {isStaff ? 'Gratis' : `${item.price}c`}
                        </span>
                        <span className="text-slate-400">
                          {item.w}×{item.d}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
