import type { EmblemId } from '../types/game';

export interface EmblemDefinition {
  id: EmblemId;
  name: string;
  shortLabel: string;
  primaryColor: string;
  secondaryColor: string;
  rimColor: string;
  vipOnly?: boolean;
  staffOnly?: boolean;
  description: string;
}

export const EMBLEM_CATALOG: EmblemDefinition[] = [
  {
    id: 'royal_crown',
    name: 'Corona Real Dorado',
    shortLabel: 'REAL',
    primaryColor: '#f5c451',
    secondaryColor: '#b45309',
    rimColor: '#fde68a',
    description: 'Insignia clásica de distinción en el Gran Hotel Habbox.',
  },
  {
    id: 'vip_diamond',
    name: 'Diamante Club Black',
    shortLabel: 'VIP',
    primaryColor: '#38bdf8',
    secondaryColor: '#0284c7',
    rimColor: '#bae6fd',
    vipOnly: true,
    description: 'Distintivo exclusivo de socios del Club VIP Black.',
  },
  {
    id: 'staff_shield',
    name: 'Escudo Dirección',
    shortLabel: 'STAFF',
    primaryColor: '#f59e0b',
    secondaryColor: '#1e3a8a',
    rimColor: '#fef08a',
    staffOnly: true,
    description: 'Emblema oficial de moderación y dirección del hotel.',
  },
  {
    id: 'neon_star',
    name: 'Estrella Crepúsculo',
    shortLabel: 'STAR',
    primaryColor: '#a855f7',
    secondaryColor: '#312e81',
    rimColor: '#e9d5ff',
    description: 'Brillo nocturno para residentes de la terraza rooftop.',
  },
  {
    id: 'obsidian_crest',
    name: 'Blasón Obsidiana',
    shortLabel: 'NOIR',
    primaryColor: '#475569',
    secondaryColor: '#0f172a',
    rimColor: '#cbd5e1',
    description: 'Minimalismo arquitectónico en grafito pulido y plata.',
  },
  {
    id: 'emerald_leaf',
    name: 'Laurel Botánico',
    shortLabel: 'VERDE',
    primaryColor: '#10b981',
    secondaryColor: '#064e3b',
    rimColor: '#a7f3d0',
    description: 'Símbolo del Conservatorio y los jardines del hotel.',
  },
  {
    id: 'sunset_phoenix',
    name: 'Fénix Ámbar',
    shortLabel: 'FÉNIX',
    primaryColor: '#fb7185',
    secondaryColor: '#881337',
    rimColor: '#fecdd3',
    vipOnly: true,
    description: 'Emblema ceremonial de gala y eventos privados.',
  },
  {
    id: 'azure_compass',
    name: 'Brújula Marina',
    shortLabel: 'NAVE',
    primaryColor: '#0ea5e9',
    secondaryColor: '#0c4a6e',
    rimColor: '#e0f2fe',
    description: 'Para exploradores de todas las salas del distrito.',
  },
  {
    id: 'gold_key',
    name: 'Llave Maestra',
    shortLabel: 'LLAVE',
    primaryColor: '#eab308',
    secondaryColor: '#713f12',
    rimColor: '#fef9c3',
    description: 'Acceso privilegiado a suites y salones de época.',
  },
  {
    id: 'crimson_rose',
    name: 'Rosa Rubí',
    shortLabel: 'ROSA',
    primaryColor: '#e11d48',
    secondaryColor: '#4c0519',
    rimColor: '#fda4af',
    description: 'Sello romántico para encuentros y citas en el café.',
  },
];

export function getEmblemById(id: EmblemId | string | undefined): EmblemDefinition {
  return EMBLEM_CATALOG.find((e) => e.id === id) || EMBLEM_CATALOG[0];
}
