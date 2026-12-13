import React from 'react';
import { Check, Crown, Gem, Sparkles, X } from 'lucide-react';

interface VipExclusivityModalProps {
  vipClub: boolean;
  coins: number;
  isStaff: boolean;
  onClose: () => void;
  onBuyVip: () => void;
}

export const VipExclusivityModal: React.FC<VipExclusivityModalProps> = ({
  vipClub,
  coins,
  isStaff,
  onClose,
  onBuyVip,
}) => {
  const active = vipClub || isStaff;
  const canAfford = coins >= 500 || isStaff;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md rounded-2xl border border-[#f5c451]/25 bg-[#0a0c12] shadow-[0_28px_72px_rgba(0,0,0,0.8)] overflow-hidden text-[#f8fafc]">
        <div
          className="p-6 border-b border-white/10"
          style={{
            background:
              'radial-gradient(circle at 20% 20%, rgba(245,196,81,0.18), #050507 72%)',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Club VIP"
            className="absolute top-4 right-4 p-1.5 rounded-xl border border-white/15 bg-[#0a0c12] text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-12 h-12 rounded-2xl bg-[#f5c451] flex items-center justify-center text-[#050507] shadow-sm mb-3">
            <Crown className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-extrabold text-[#f8fafc]">
            Club VIP Black
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Acceso exclusivo a prendas de gala, furnis imperiales y emblemas dorados.
          </p>
        </div>

        <div className="p-6 space-y-4">
          <ul className="space-y-2.5 text-xs">
            {[
              'Desbloquea el Piano de Cola Steinway, Sofás Imperiales y Cabina DJ Gold',
              'Acceso a Esmoquin, Vestidos de Gala, Corona Imperial y Alas Luminosas',
              'Emblema Diamante Club Black y prioridad en salas exclusivas',
            ].map((perk) => (
              <li key={perk} className="flex items-start gap-2.5">
                <span className="mt-0.5 w-4 h-4 rounded-md bg-[#f5c451]/15 text-[#f5c451] flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3" />
                </span>
                <span className="text-slate-300">{perk}</span>
              </li>
            ))}
          </ul>

          {active ? (
            <div className="flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-950/50 border border-emerald-500/35 text-emerald-300 text-xs font-bold">
              <Gem className="w-4 h-4" />
              <span>Membresía Club VIP Black Activa</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={!canAfford}
              onClick={() => {
                onBuyVip();
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#f5c451] hover:bg-[#fbd46d] disabled:opacity-45 text-[#050507] text-xs font-bold tracking-wide shadow-sm transition"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {canAfford
                  ? 'Activar Club VIP Black (500c)'
                  : 'Necesitas 500c para unirte'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
