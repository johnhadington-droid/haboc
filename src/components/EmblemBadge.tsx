import React from 'react';
import {
  Compass,
  Crown,
  Flame,
  Gem,
  KeyRound,
  Leaf,
  Moon,
  Rose,
  Shield,
  Sparkles,
} from 'lucide-react';
import { getEmblemById } from '../data/emblems';
import type { EmblemId } from '../types/game';

interface EmblemBadgeProps {
  emblemId: EmblemId | string | undefined;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export const EmblemBadge: React.FC<EmblemBadgeProps> = ({
  emblemId,
  size = 'sm',
  showLabel = false,
}) => {
  const def = getEmblemById(emblemId);

  const dims =
    size === 'xs'
      ? 'w-5 h-5'
      : size === 'sm'
      ? 'w-7 h-7'
      : size === 'md'
      ? 'w-9 h-9'
      : 'w-12 h-12';
  const iconSize = size === 'xs' ? 11 : size === 'sm' ? 14 : size === 'md' ? 18 : 22;

  const IconComp = (() => {
    switch (def.id) {
      case 'royal_crown':
        return Crown;
      case 'vip_diamond':
        return Gem;
      case 'staff_shield':
        return Shield;
      case 'neon_star':
        return Sparkles;
      case 'obsidian_crest':
        return Moon;
      case 'emerald_leaf':
        return Leaf;
      case 'sunset_phoenix':
        return Flame;
      case 'azure_compass':
        return Compass;
      case 'gold_key':
        return KeyRound;
      case 'crimson_rose':
        return Rose;
      default:
        return Crown;
    }
  })();

  return (
    <span className="inline-flex items-center gap-2 shrink-0">
      <span
        className={`${dims} relative inline-flex items-center justify-center rounded-lg border shadow-inner`}
        style={{
          background: `linear-gradient(145deg, ${def.primaryColor}, ${def.secondaryColor})`,
          borderColor: def.rimColor,
          boxShadow: `0 4px 12px ${def.secondaryColor}66`,
        }}
        title={def.name}
      >
        <IconComp size={iconSize} className="text-white drop-shadow" strokeWidth={2.2} />
      </span>
      {showLabel && (
        <span className="text-xs font-semibold tracking-wide text-[#f3f7ff] whitespace-nowrap">
          {def.name}
        </span>
      )}
    </span>
  );
};
