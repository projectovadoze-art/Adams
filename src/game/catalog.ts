import type { CardRarity, WeaponId } from './types';

export interface SportsCardDef {
  id: string;
  number: string;
  name: string;
  sport: 'Basketball' | 'Football' | 'Baseball' | 'Soccer';
  team: string;
  rarity: CardRarity;
  value: number;
  color: string;
  accent: string;
  rating: number;
}

export const SKIN_TONES: Array<{ label: string; color: string }> = [
  { label: 'Fair', color: '#F9DEC9' },
  { label: 'Peach', color: '#ECC29E' },
  { label: 'Tan', color: '#D9A077' },
  { label: 'Caramel', color: '#BD8156' },
  { label: 'Brown', color: '#965D3B' },
  { label: 'Rich', color: '#6F4126' },
  { label: 'Deep', color: '#4A2A18' },
];

export const SPORTS_CARDS: SportsCardDef[] = [
  // Common (5)
  { id: 'c_hoops_1', number: '01', name: 'Devon Brooks', sport: 'Basketball', team: 'Oak Grove Hoops', rarity: 'common', value: 15, color: '#EA580C', accent: '#FED7AA', rating: 78 },
  { id: 'c_foot_1', number: '02', name: 'Mason Carter', sport: 'Football', team: 'Maple Bears', rarity: 'common', value: 15, color: '#1D4ED8', accent: '#BFDBFE', rating: 76 },
  { id: 'c_base_1', number: '03', name: 'Leo Rivera', sport: 'Baseball', team: 'Block Sluggers', rarity: 'common', value: 15, color: '#15803D', accent: '#BBF7D0', rating: 77 },
  { id: 'c_socc_1', number: '04', name: 'Amina Hassan', sport: 'Soccer', team: 'Sunset United', rarity: 'common', value: 15, color: '#0891B2', accent: '#A5F3FC', rating: 79 },
  { id: 'c_hoops_2', number: '05', name: 'Noah Patel', sport: 'Basketball', team: 'Briarwood Jays', rarity: 'common', value: 18, color: '#2563EB', accent: '#DBEAFE', rating: 80 },

  // Rare (5)
  { id: 'r_foot_1', number: '06', name: 'Trey Mercer', sport: 'Football', team: 'Iron Sharks', rarity: 'rare', value: 35, color: '#0F766E', accent: '#5EEAD4', rating: 86 },
  { id: 'r_base_1', number: '07', name: 'Maya Reyes', sport: 'Baseball', team: 'Golden Gloves', rarity: 'rare', value: 35, color: '#B45309', accent: '#FDE68A', rating: 87 },
  { id: 'r_socc_1', number: '08', name: 'Kofi Mensah', sport: 'Soccer', team: 'Creek Strikers', rarity: 'rare', value: 38, color: '#047857', accent: '#6EE7B7', rating: 88 },
  { id: 'r_hoops_1', number: '09', name: 'Zoe Lin', sport: 'Basketball', team: 'Sky Flyers', rarity: 'rare', value: 38, color: '#7C3AED', accent: '#DDD6FE', rating: 87 },
  { id: 'r_foot_2', number: '10', name: 'Caleb Grant', sport: 'Football', team: 'Red Rockets', rarity: 'rare', value: 40, color: '#B91C1C', accent: '#FCA5A5', rating: 88 },

  // Epic (4)
  { id: 'e_hoops_1', number: '11', name: 'Jalen King', sport: 'Basketball', team: 'Downtown Kings', rarity: 'epic', value: 70, color: '#9333EA', accent: '#FDE047', rating: 93 },
  { id: 'e_socc_1', number: '12', name: 'Sofia Torres', sport: 'Soccer', team: 'Nova FC', rarity: 'epic', value: 72, color: '#DB2777', accent: '#FBCFE8', rating: 92 },
  { id: 'e_base_1', number: '13', name: 'Dante Cole', sport: 'Baseball', team: 'Diamond Aces', rarity: 'epic', value: 75, color: '#4338CA', accent: '#C7D2FE', rating: 94 },
  { id: 'e_foot_1', number: '14', name: 'Isaiah Ford', sport: 'Football', team: 'Metro Titans', rarity: 'epic', value: 75, color: '#0E7490', accent: '#FDE047', rating: 93 },

  // Legendary (2)
  { id: 'l_goat_1', number: '15', name: 'Air Vance #23', sport: 'Basketball', team: 'Adams Legends', rarity: 'legendary', value: 140, color: '#D97706', accent: '#FEF08A', rating: 99 },
  { id: 'l_goat_2', number: '16', name: 'Coach Ace MVP', sport: 'Football', team: 'Hall of Fame', rarity: 'legendary', value: 150, color: '#B91C1C', accent: '#FDE047', rating: 99 },
];

export const SPORTS_CARDS_BY_ID: Record<string, SportsCardDef> = Object.fromEntries(
  SPORTS_CARDS.map((c) => [c.id, c])
);

export const RARITY_COLORS: Record<CardRarity, string> = {
  common: '#94A3B8',
  rare: '#38BDF8',
  epic: '#C084FC',
  legendary: '#FACC15',
};

export const RARITY_LABEL: Record<CardRarity, string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};

export const WEAPON_UNLOCK_COST: Record<WeaponId, number> = {
  slingshot: 0,
  watergun: 45,
  nerf: 65,
};

export const WEAPON_UPGRADE_COSTS: [number, number] = [55, 110];

export const DEFAULT_UNLOCKED_CLOTHES: string[] = [
  'hat:none',
  'hat:cap',
  'glasses:none',
  'top:tshirt',
  'bottom:jeans',
  'hatColor:#FBBF24',
  'topColor:#2563EB',
  'bottomColor:#1E3A5F',
  'sneaker:#E11D48',
];

export const CLOTHES_ITEM_PRICE: Record<string, number> = {
  // Hats
  'hat:none': 0,
  'hat:cap': 0,
  'hat:backcap': 20,
  'hat:beanie': 25,
  'hat:bucket': 30,
  // Sunglasses
  'glasses:none': 0,
  'glasses:classic': 25,
  'glasses:retro': 35,
  'glasses:aviator': 45,
  'glasses:sport': 55,
  // Shirts
  'top:tshirt': 0,
  'top:polo': 25,
  'top:jersey': 40,
  // Bottoms
  'bottom:jeans': 0,
  'bottom:shorts': 20,
  // Colors
  'hatColor:#FBBF24': 0,
  'hatColor:#EF4444': 10,
  'hatColor:#1E3A8A': 10,
  'hatColor:#15803D': 10,
  'hatColor:#FFFDF5': 15,
  'hatColor:#7C3AED': 15,
  'topColor:#2563EB': 0,
  'topColor:#DC2626': 10,
  'topColor:#15803D': 10,
  'topColor:#F59E0B': 12,
  'topColor:#EC4899': 15,
  'topColor:#1E293B': 15,
  'bottomColor:#1E3A5F': 0,
  'bottomColor:#60A5FA': 10,
  'bottomColor:#1E293B': 12,
  'bottomColor:#D4B996': 12,
  'bottomColor:#334155': 10,
  'bottomColor:#B91C1C': 15,
  // Sneakers
  'sneaker:#E11D48': 0,
  'sneaker:#F8FAFC': 20,
  'sneaker:#84CC16': 25,
  'sneaker:#2563EB': 25,
  'sneaker:#F59E0B': 35,
  'sneaker:#1E293B': 45,
};

export function pickRandomCard(preferred?: CardRarity): SportsCardDef {
  if (preferred) {
    const pool = SPORTS_CARDS.filter((c) => c.rarity === preferred);
    if (pool.length > 0) return pool[Math.floor(Math.random() * pool.length)];
  }
  const r = Math.random();
  const rarity: CardRarity =
    r < 0.5 ? 'common' : r < 0.8 ? 'rare' : r < 0.95 ? 'epic' : 'legendary';
  const pool = SPORTS_CARDS.filter((c) => c.rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)] ?? SPORTS_CARDS[0];
}
