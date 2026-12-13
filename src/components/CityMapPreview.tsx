import React from 'react';
import { Building2, Crown, MapPin } from 'lucide-react';
import type { MapLotSummary } from '../types/game';

interface CityMapPreviewProps {
  lots: MapLotSummary[];
  onSelectLot: (lot: MapLotSummary) => void;
}

export const CityMapPreview: React.FC<CityMapPreviewProps> = ({ lots, onSelectLot }) => {
  return (
    <div className="relative w-full h-72 rounded-2xl border border-white/12 bg-[#050507] overflow-hidden shadow-inner">
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(245, 196, 81, 0.12), transparent 72%)',
        }}
      />

      {lots.map((lot) => {
        const occupied = Boolean(lot.roomId);
        return (
          <button
            key={lot.id}
            type="button"
            onClick={() => onSelectLot(lot)}
            style={{ left: `${lot.x}%`, top: `${lot.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 group flex flex-col items-center"
          >
            <span
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shadow-sm transition-transform group-hover:scale-110 ${
                lot.vipOnly
                  ? 'bg-amber-950/75 border-[#f5c451]/60 text-[#f5c451]'
                  : occupied
                  ? 'bg-[#f5c451] border-[#f5c451] text-[#050507]'
                  : 'bg-[#0a0c12] border-emerald-400/70 text-emerald-300'
              }`}
            >
              {lot.vipOnly ? (
                <Crown className="w-4 h-4" />
              ) : occupied ? (
                <Building2 className="w-4 h-4" />
              ) : (
                <MapPin className="w-4 h-4" />
              )}
            </span>
            <span className="mt-1 px-2 py-0.5 rounded-md bg-[#0a0c12]/95 border border-white/15 text-[10px] font-semibold text-[#f8fafc] whitespace-nowrap">
              {lot.name}
            </span>
          </button>
        );
      })}
    </div>
  );
};
