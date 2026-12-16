import type { UiSize } from '../data/ui';
import type { OrderState } from '../data/orders';

// Persistent save shape. `run` resets on prestige, `meta` and `settings` never do.
import type { ZoneId } from '../data/species';
import { ART_STYLES, type ArtStyle } from '../data/palettes';
import { TUNING } from '../data/tuning';
import { foldOldTree } from '../data/tree';

export const MARK = { caught: 1, rare: 2, legendary: 4, trophy: 8, albino: 16 } as const;
export const MARK_BITS = [1, 2, 4, 8, 16];
export const MARK_PEARLS: Record<number, number> = { 1: 1, 2: 1, 4: 2, 8: 1, 16: 1 };

/** A fish kept in the aquarium (GDD §7.8). */
export interface AquaFish { speciesId: string; rarity: number; value: number; zone: string; mutation: string | null }

export interface LogEntry {
  marks: number;
  count: number;
  bestKg: number;
  bestRarity: number;
}

export interface RunState {
  coins: number;
  runCoins: number;
  runTime: number;
  zone: ZoneId;
  maxZone: number;
  upgrades: Record<string, number>;
  baits: string[];
  bait: string;
  rodTier: number;
  rodSlots: number;
  /** Shop item ids the player has seen (they stay listed). */
  seen: string[];
  /** Feature ids revealed this run (tabs, abilities). */
  revealed: string[];
  nextEventAt: number;
  eventsFired: number;
  catchesSinceRare: number;
  /** One-off unlocks bought this run: almanac, net, aquarium. */
  specials: string[];
  crew: string[];
  aquarium: AquaFish[];
  /** True once the run's first cast happened (respec becomes paid). */
  firstCast: boolean;
  /** Per-run feat counters (gulls, trophies, perfect chains…). */
  counters: Record<string, number>;
  /** Measured crew income per second, for offline progress. */
  crewRate: number;
  /** The Orders board (GDD §7.11): the current request, completed count, skip cooldown (run time). */
  order: OrderState | null;
  ordersDone: number;
  orderSkipAt: number;
}

export interface MetaState {
  pearls: number;
  pearlsBanked: number;
  /** Tide Tree: owned rank per skill id. */
  tree: Record<string, number>;
  feats: string[];
  log: Record<string, LogEntry>;
  prestiges: number;
  lifetimeCoins: number;
  totalTime: number;
  stats: Stats;
  tutorialDone: boolean;
  /** Onboarding tips already shown (GDD §10.5). */
  tips: string[];
  /** Per unfinished tip: times shown and seconds on screen, so no tip can nag across reloads. */
  tipLog: Record<string, { shows: number; secs: number }>;
  /** Tips were seeded for a save from before the coach existed. */
  tipsInit: boolean;
  /** Return to the Sea is available (first reached the Sea). */
  prestigeUnlocked: boolean;
  /** Aquarium fish carried through prestige by the Kept Fish node. */
  keptFish: AquaFish[];
  /** Fastest run time to the Sea, seconds (0 = never). */
  fastestSea: number;
  /** Run lengths of finished runs, seconds. */
  runTimes: number[];
  /** The Deepmaw has been landed: the ending played and Endless (Tidal) mode is on. */
  endless: boolean;
  /** Total play time when the Deepmaw was landed (0 = not yet). */
  deepmawAt: number;
}

export interface Stats {
  catches: number;
  perfects: number;
  goods: number;
  misses: number;
  flinches: number;
  snaps: number;
  bestStreak: number;
  byRarity: number[];
  biggestCatchValue: number;
}

export interface Settings {
  master: number;
  sfx: number;
  music: number;
  shake: number;
  flash: number;
  /** Onboarding tips on (GDD §10.5). */
  tips: boolean;
  /** Render quality: 'auto' lowers the resolution when the frame rate drops (GDD §11.5). */
  quality: 'auto' | 'high' | 'low';
  /** Art style (GDD §11.6): full colour (default) or the limited palette. */
  art: ArtStyle;
  uiSize: UiSize;
}

export interface SaveState {
  version: number;
  seed: number;
  savedAt: number;
  run: RunState;
  meta: MetaState;
  settings: Settings;
  /** Random streams at the last save, so a reload cannot replay or reroll a catch. */
  rng?: { roll: number[]; world: number[] };
}

export function newRun(): RunState {
  return {
    coins: 0,
    runCoins: 0,
    runTime: 0,
    zone: 'pond',
    maxZone: 0,
    upgrades: {},
    baits: ['worm'],
    bait: 'worm',
    rodTier: 0,
    rodSlots: 1,
    seen: [],
    revealed: [],
    nextEventAt: 660,
    eventsFired: 0,
    catchesSinceRare: 0,
    specials: [],
    crew: [],
    aquarium: [],
    firstCast: false,
    counters: {},
    crewRate: 0,
    order: null,
    ordersDone: 0,
    orderSkipAt: 0,
  };
}

export function newSave(seed = (Math.random() * 2 ** 31) | 0): SaveState {
  return {
    version: TUNING.save.version,
    seed,
    savedAt: Date.now(),
    run: newRun(),
    meta: {
      pearls: 0,
      pearlsBanked: 0,
      tree: {},
      feats: [],
      log: {},
      prestiges: 0,
      lifetimeCoins: 0,
      totalTime: 0,
      stats: { catches: 0, perfects: 0, goods: 0, misses: 0, flinches: 0, snaps: 0, bestStreak: 0, byRarity: [0, 0, 0, 0, 0, 0], biggestCatchValue: 0 },
      tutorialDone: false,
      tips: [],
      tipLog: {},
      tipsInit: false,
      prestigeUnlocked: false,
      keptFish: [],
      fastestSea: 0,
      runTimes: [],
      endless: false,
      deepmawAt: 0,
    },
    settings: { master: 0.8, sfx: 0.9, music: 0.6, shake: 1, flash: 1, quality: 'auto', art: 'pixel', uiSize: 'normal', tips: true },
  };
}

/** Upgrades an older save in place. One step per version bump. */
export function migrate(s: SaveState): SaveState {
  const fresh = newSave(s.seed);
  // Fill any missing keys from a fresh save so additive changes never crash old saves.
  s.run = { ...fresh.run, ...s.run };
  s.meta = { ...fresh.meta, ...s.meta, stats: { ...fresh.meta.stats, ...(s.meta?.stats ?? {}) } };
  s.settings = { ...fresh.settings, ...s.settings };
  // Saves from before v1.0 may still name the removed smooth render.
  if (!ART_STYLES.some(a => a.id === s.settings.art)) s.settings.art = 'pixel';
  // v3: Tide Tree levels became ranks of one skill.
  if ((s.version ?? 0) < 3) s.meta.tree = foldOldTree(s.meta.tree);
  s.version = TUNING.save.version;
  return s;
}
