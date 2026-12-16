// In-run purchases (GDD §7). Everything here resets on prestige.

import { TUNING } from './tuning';

export type ShopTab = 'shop' | 'bait' | 'gear' | 'travel';

export interface LevelUpgrade {
  id: string;
  name: string;
  desc: (lvl: number) => string;
  base: number;
  growth: number;
  max: number;
  /** Lowest zone index where it can appear. */
  zone: number;
}

export const UPGRADES: LevelUpgrade[] = [
  { id: 'strongline', name: 'Strong Line', base: 15, growth: 1.3, max: 9999, zone: 0,
    desc: l => `+20% catch value per level (×2 every 25th). Now ×${strongLineMult(l).toFixed(2)}` },
  { id: 'bitetime', name: 'Bite Time', base: 25, growth: 1.65, max: 10, zone: 0,
    desc: l => `Fish bite 7% sooner. Now ×${biteTimeMult(l).toFixed(2)} bite time` },
  { id: 'reelstrength', name: 'Reel Strength', base: 45, growth: 3.2, max: 3, zone: 0,
    desc: l => `Fish need 1 less pull to land. Now ${TUNING.quickReel.taps - l}, or ${Math.max(0, TUNING.quickReel.taps - TUNING.quickReel.perfectSkip - l)} after a Perfect hook (a gold pull counts as ${TUNING.pull.gold})` },
  { id: 'chum', name: 'Chum Bucket', base: 40, growth: 1.7, max: 10, zone: 0,
    desc: l => `Ripples cut +0.05 s more. Now ${(0.35 + 0.05 * l).toFixed(2)} s per ripple` },
  { id: 'sharphook', name: 'Sharp Hook', base: 60, growth: 1.75, max: 8, zone: 0,
    desc: l => `Perfect window wider by 0.01 s. Now ${(2 * (TUNING.hook.perfectHalf + TUNING.hook.perfectPerSharpHook * l)).toFixed(2)} s` },
  { id: 'wideripple', name: 'Wide Ripple', base: 90, growth: 1.9, max: 5, zone: 0,
    desc: l => `Lure radius +10%. Now ${(1.5 * (1 + 0.1 * l)).toFixed(2)} m` },
  { id: 'longcast', name: 'Long Cast', base: 300, growth: 2.6, max: 4, zone: 0,
    desc: l => `Cast range +15% to reach big shadows. Now ${(8 * (1 + 0.15 * l)).toFixed(1)} m` },
  { id: 'luckycharm', name: 'Lucky Charm', base: 250, growth: 1.6, max: 10, zone: 0,
    desc: l => `Luck +0.03. Now +${(0.03 * l).toFixed(2)}` },
  { id: 'streakcap', name: 'Streak Cap', base: 1500, growth: 3.5, max: 6, zone: 0,
    desc: l => `Streak multiplier cap +0.25. Now ×${(1.5 + 0.25 * l).toFixed(2)}` },
  { id: 'lantern', name: 'Brighter Lantern', base: 60e6, growth: 2, max: 5, zone: 3,
    desc: l => `Lantern light +20% wider. Now ${(100 + 20 * l)}%` },
  { id: 'pressurereel', name: 'Pressure Reel', base: 250e6, growth: 1.5, max: 5, zone: 4,
    desc: l => `Line tension builds 10% slower between Abyss fights. Now +${(25 * (1 - 0.1 * l)).toFixed(1)}% per fight` },
];

export function biteTimeMult(l: number): number { return Math.pow(0.93, l); }

export function strongLineMult(l: number): number {
  return (1 + 0.2 * l) * Math.pow(2, Math.floor(l / 25));
}

export function upgradeCost(u: LevelUpgrade, lvl: number, growthBonus = 0): number {
  return Math.ceil(u.base * Math.pow(Math.max(1.01, u.growth - growthBonus), lvl));
}

export interface BaitDef {
  id: string;
  name: string;
  cost: number;
  zone: number;
  luck: number;
  biteMult: number;
  /** Multiplies spawn counts of these shadow sizes. */
  shadowBoost?: Partial<Record<'S' | 'M' | 'L' | 'XL', number>>;
  /** Extra multiplier on Rare+ weights. */
  rareMult?: number;
  desc: string;
}

export const BAITS: BaitDef[] = [
  { id: 'worm', name: 'Worm', cost: 0, zone: 0, luck: 0, biteMult: 1, desc: 'A classic. Fish respect the classics.' },
  { id: 'cricket', name: 'Cricket', cost: 600, zone: 0, luck: 0.1, biteMult: 1, shadowBoost: { M: 1.3 }, desc: 'Luck +0.10, more medium shadows' },
  { id: 'spinner', name: 'Spinner', cost: 8000, zone: 0, luck: 0.2, biteMult: 0.9, desc: 'Luck +0.20, bites 10% faster' },
  { id: 'glowjig', name: 'Glow Jig', cost: 60000, zone: 1, luck: 0.3, biteMult: 0.9, rareMult: 1.5, desc: 'Luck +0.30, Rare+ ×1.5' },
  { id: 'shrimp', name: 'Live Shrimp', cost: 500000, zone: 2, luck: 0.4, biteMult: 0.9, shadowBoost: { L: 1.3, XL: 1.3 }, desc: 'Luck +0.40, more big shadows' },
  { id: 'squid', name: 'Squid Strip', cost: 200e6, zone: 3, luck: 0.55, biteMult: 0.85, desc: 'Luck +0.55' },
  { id: 'abysslure', name: 'Abyss Lure', cost: 30e9, zone: 4, luck: 0.75, biteMult: 0.85, desc: 'Luck +0.75; the Deepmaw surfaces more often' },
];

export interface RodDef { id: string; name: string; cost: number; zone: number; mult: number; desc: string }

export const RODS: RodDef[] = [
  { id: 'bamboo', name: 'Bamboo Rod', cost: 0, zone: 0, mult: 1, desc: 'Grandpa\'s. It has stories.' },
  { id: 'fiberglass', name: 'Fiberglass Rod', cost: 3000, zone: 0, mult: 2, desc: 'Catch value ×2' },
  { id: 'carbon', name: 'Carbon Rod', cost: 150000, zone: 1, mult: 4, desc: 'Catch value ×4' },
  { id: 'deeprig', name: 'Deep-Sea Rig', cost: 20e6, zone: 2, mult: 8, desc: 'Catch value ×8' },
  { id: 'titan', name: 'Titan Line', cost: 6e9, zone: 4, mult: 16, desc: 'Catch value ×16. Strong enough for the Deepmaw' },
];

/** Cost of rod slot #2, #3, #4 (index 1..3). */
export const ROD_SLOTS = [0, 700, 60000, 3e6];

/** One-off purchases that unlock a system (GDD §7.5–7.8). */
export interface SpecialDef { id: string; name: string; cost: number; zone: number; tab: ShopTab; desc: string }

export const SPECIALS: SpecialDef[] = [
  { id: 'almanac', name: 'The Almanac', cost: 15000, zone: 1, tab: 'shop', desc: 'Unlocks mutations: Golden, Albino, Giant and Cursed fish' },
  { id: 'net', name: 'The Net', cost: 20000, zone: 1, tab: 'gear', desc: 'Drag a circle on the water to scoop every small shadow inside. 45 s cooldown' },
  { id: 'aquarium', name: 'Aquarium', cost: 1e6, zone: 2, tab: 'gear', desc: 'Keep Rare+ fish: each earns 1% of its value every second' },
];

/** Crew (GDD §7.6): each takes a rod, from the last rod backwards. */
export interface CrewDef {
  id: string; name: string; cost: number; zone: number;
  /** Chance to hook a bite (never Perfect). */
  hook: number;
  /** Ripples per second while waiting. */
  ripple: number;
  /** Chance to win a reel fight. */
  reel: number;
  /** Can target XL shadows. */
  xl: boolean;
  color: string;
  desc: string;
}

export const CREW: CrewDef[] = [
  { id: 'nephew', name: 'The Nephew', cost: 25000, zone: 1, hook: 0.7, ripple: 0, reel: 0.3, xl: false, color: '#ff9a3a', desc: 'Takes a rod. Casts at random, never ripples, hooks 70% of bites' },
  { id: 'oldsalt', name: 'Old Salt', cost: 2e6, zone: 1, hook: 0.9, ripple: 2, reel: 0.45, xl: false, color: '#3a6aff', desc: 'Takes a rod. Ripples at 2/s and hooks 90% of bites' },
  { id: 'diver', name: 'The Diver', cost: 300e6, zone: 3, hook: 0.9, ripple: 2, reel: 0.6, xl: true, color: '#20c0a0', desc: 'Takes a rod. Reaches XL shadows and wins 60% of reel fights' },
];
