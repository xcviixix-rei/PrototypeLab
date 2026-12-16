// Random events (GDD §7.9).

export interface EventDef {
  id: string;
  name: string;
  banner: string;
  zones: number[];
  duration: number;
  shadowMult: number;
  biteMult: number;
  goldenMult: number;
  /** Requires mutations to be unlocked. */
  needsMutations?: boolean;
  /** Extra luck while it lasts. */
  luck?: number;
  /** The bite ring breathes this much slower (and the Perfect window is this much wider) while it lasts. */
  pulse?: number;
  /** Extra taps to reel each fish in while it lasts. */
  taps?: number;
  /** Catch value multiplier while it lasts. */
  valueMult?: number;
  /** Deep Sea: lantern radius multiplier. */
  lanternMult?: number;
  /** Special behaviour handled by the game. */
  special?: 'salmon' | 'whale' | 'bloom';
}

export const EVENTS: EventDef[] = [
  { id: 'frenzy', name: 'Feeding Frenzy', banner: 'FEEDING FRENZY! Shadows ×3, faster bites', zones: [0, 1, 2, 3, 4], duration: 20, shadowMult: 3, biteMult: 0.7, goldenMult: 1 },
  { id: 'golden', name: 'Golden Hour', banner: 'GOLDEN HOUR! Golden fish ×10', zones: [0, 1, 2, 3, 4], duration: 20, shadowMult: 1, biteMult: 1, goldenMult: 10, needsMutations: true },
  { id: 'salmon', name: 'Salmon Run', banner: 'SALMON RUN! A school swims upstream: +1 extra streak each', zones: [1], duration: 20, shadowMult: 1, biteMult: 0.8, goldenMult: 1, special: 'salmon' },
  { id: 'whale', name: 'Whale Pass', banner: "WHALE PASS! Cast on the whale's barnacle for a coin shower", zones: [2], duration: 25, shadowMult: 1, biteMult: 1, goldenMult: 1, special: 'whale' },
  { id: 'bloom', name: 'Bloom', banner: 'BLOOM! The deep lights up: every shadow is visible', zones: [3, 4], duration: 25, shadowMult: 1.5, biteMult: 0.85, goldenMult: 1, special: 'bloom' },
  { id: 'squall', name: 'Squall', banner: 'SQUALL! Rough seas: catches ×1.5, but every fish takes one more pull', zones: [2], duration: 20, shadowMult: 1.2, biteMult: 0.8, goldenMult: 1, valueMult: 1.5, taps: 1 },
  { id: 'baitball', name: 'Bait Ball', banner: 'BAIT BALL! Sardines swarm: shadows ×4, luck +0.2', zones: [2], duration: 18, shadowMult: 4, biteMult: 0.6, goldenMult: 1, luck: 0.2 },
  { id: 'moonrise', name: 'Moonrise', banner: 'MOONRISE! The lantern reaches twice as far, luck +0.3', zones: [3], duration: 25, shadowMult: 1.2, biteMult: 0.9, goldenMult: 1, luck: 0.3, lanternMult: 2 },
  { id: 'quake', name: 'Trench Quake', banner: 'TRENCH QUAKE! The deep stirs: luck +0.5, catches ×1.5', zones: [4], duration: 20, shadowMult: 1.5, biteMult: 0.85, goldenMult: 1, luck: 0.5, valueMult: 1.5 },
  { id: 'rain', name: 'Rainstorm', banner: 'RAINSTORM! Fish bite twice as fast', zones: [0, 1], duration: 20, shadowMult: 1.3, biteMult: 0.5, goldenMult: 1 },
  { id: 'market', name: 'Market Day', banner: 'MARKET DAY! Every catch sells for double', zones: [0, 1, 2], duration: 20, shadowMult: 1, biteMult: 1, goldenMult: 1, valueMult: 2 },
  { id: 'calm', name: 'Dead Calm', banner: 'DEAD CALM! The ring breathes slowly, luck +0.2: go for Perfects', zones: [0, 1, 2], duration: 20, shadowMult: 1, biteMult: 0.9, goldenMult: 1, luck: 0.2, pulse: 1.5 },
  { id: 'starfall', name: 'Starfall', banner: 'STARFALL! Wishes sink into the deep: luck +0.4, Golden fish ×5', zones: [3, 4], duration: 20, shadowMult: 1, biteMult: 0.9, goldenMult: 5, luck: 0.4, needsMutations: true },
  { id: 'migration', name: 'Great Migration', banner: 'GREAT MIGRATION! Shadows ×2 and hungry, catches ×1.25', zones: [2, 3, 4], duration: 25, shadowMult: 2, biteMult: 0.75, goldenMult: 1, valueMult: 1.25 },
];

export const EVENT_TIMING = {
  /** Run seconds before the first event (scripted to be the Feeding Frenzy). */
  firstAt: 660,
  gapMin: 240,
  gapMax: 360,
};
