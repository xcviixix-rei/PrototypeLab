// Rarity tiers (GDD §5.2).

export interface RarityDef {
  id: string;
  name: string;
  color: string;
  /** Shape shown beside the name, so rarity never depends on colour alone (GDD §10.3). */
  icon: string;
  weight: number;
  mult: number;
  /** Seconds of reel fight in shallow zones; 0 = no fight. */
  reel: boolean;
}

export const RARITIES: RarityDef[] = [
  { id: 'common', name: 'Common', color: '#e8eef2', icon: '●', weight: 700, mult: 1, reel: false },
  { id: 'uncommon', name: 'Uncommon', color: '#5fd35f', icon: '◆', weight: 220, mult: 2.5, reel: false },
  { id: 'rare', name: 'Rare', color: '#4aa8ff', icon: '▲', weight: 60, mult: 6, reel: false },
  { id: 'epic', name: 'Epic', color: '#b46cff', icon: '★', weight: 17, mult: 15, reel: true },
  { id: 'legendary', name: 'Legendary', color: '#ffc23a', icon: '✹', weight: 2.7, mult: 60, reel: true },
  { id: 'mythic', name: 'Mythic', color: '#ff5fd2', icon: '❖', weight: 0.3, mult: 300, reel: true },
];

export const RARE = 2;
export const EPIC = 3;
export const LEGENDARY = 4;
export const MYTHIC = 5;

/** Weights after luck: non-common tiers scale by (1 + luck)^tier. */
export function rarityWeights(luck: number): number[] {
  return RARITIES.map((r, i) => (i === 0 ? r.weight : r.weight * Math.pow(1 + Math.max(0, luck), i)));
}
