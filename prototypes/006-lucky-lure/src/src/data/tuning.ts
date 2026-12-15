// Core-loop numbers (GDD §4). Every value here is a starting point for the economy sim.

export type ShadowSize = 'S' | 'M' | 'L' | 'XL';
export const SHADOW_SIZES: ShadowSize[] = ['S', 'M', 'L', 'XL'];

export const TUNING = {
  sim: { hz: 60 },

  world: {
    /** Rod tip / cast origin, metres. The angler stands at the origin facing -Z. */
    castOrigin: { x: 0, z: -1.2 },
    waterMinX: -13, waterMaxX: 13, waterMinZ: -19, waterMaxZ: -1.5,
  },

  cast: {
    flightTime: 0.35,
    baseRange: 8,
    commitRadius: 2.5,
    inputBuffer: 0.2,
  },

  shadow: {
    biteTime: { S: 2.5, M: 3.5, L: 5.0, XL: 7.0 } as Record<ShadowSize, number>,
    luckBonus: { S: 0, M: 0.05, L: 0.15, XL: 0.4 } as Record<ShadowSize, number>,
    /** Distance band from the cast origin where each size swims. */
    band: { S: [2.5, 10], M: [4.5, 12], L: [7.5, 15.5], XL: [10.5, 16.5] } as Record<ShadowSize, [number, number]>,
    /** Target live count per size before multipliers. */
    count: { S: 7, M: 4, L: 2, XL: 0.35 } as Record<ShadowSize, number>,
    speed: { S: 0.9, M: 0.7, L: 0.5, XL: 0.35 } as Record<ShadowSize, number>,
  },

  lure: {
    radius: 1.5,
    cutPerRipple: 0.35,
    maxPerSecond: 8,
    minBiteAfterLand: 0.5,
  },

  /** Quick reel (GDD §4.5): taps that bring a hooked non-fighting fish in, and the rarity glow builds. */
  quickReel: {
    /** Taps needed before upgrades; a Perfect hook skips some. 0 lands at once. */
    taps: 4,
    perfectSkip: 2,
    /** Taps count at most this often per bobber. */
    maxPerSecond: 12,
    /** Untouched, the line reels itself one tap per this many seconds (no fish is ever lost). */
    autoEvery: 1.2,
    /** With the Ripple Drone keystone. */
    droneEvery: 0.4,
    /** Share of the distance to the dock the bobber travels over the whole reel. */
    pull: 0.45,
  },

  hook: {
    ringTime: 0.8,
    goodEarly: 0.12,
    goodLate: 0.18,
    perfectHalf: 0.035,
    flinchLockout: 0.25,
  },

  reel: {
    /** Seconds of progress needed, by rarity index (only Epic+ fight in shallow zones). */
    duration: [0, 0, 1.2, 1.5, 2.5, 3.5],
    riseRate: 1.15,
    fallRate: 0.95,
    greenMin: 0.28,
    redMin: 0.84,
    maxRedTime: 0.4,
    thrashEvery: [0.4, 0.9] as [number, number],
    thrashPower: [0.12, 0.26] as [number, number],
    /** Seconds of slack (needle below green) before the fish shakes loose. */
    maxSlack: 2.5,
    biteHoldDuringReel: 1.0,
  },

  reveal: {
    returnDelay: 0.4,
  },

  streak: {
    perGood: 1,
    perPerfect: 2,
    multPerPoint: 0.02,
    baseCap: 1.5,
    decayAfter: 5,
    decayPerSecond: 2,
    /** Share of the streak a miss leaves. */
    missKeeps: 0.5,
    tiers: [10, 25, 50, 100],
  },

  size: { sigma: 0.25, trophyAt: 1.8, valueExp: 1.5 },

  junkChanceS: 0.03,

  /** Never longer than this many catches without a Rare. */
  pity: { rareAfter: 45 },

  /** GDD §5.4. Chances are per catch, before event / tree multipliers. */
  mutations: {
    golden: { chance: 0.01, mult: 5 },
    albino: { chance: 0.006, mult: 3 },
    giant: { chance: 0.005, size: 3 },
    cursed: { chance: 0.004, mult: 10, seconds: 10, biteSlow: 2, ringFast: 1.3 },
  },

  /** River current (GDD §6.2). The current flows toward +X. */
  river: { drift: 0.6, upstreamLuck: 0.1, upstreamBite: 0.8, laneHalf: 1.2 },

  /** Sea gulls (GDD §6.3). */
  gulls: { every: [20, 40] as [number, number], speed: 3.2, height: 3.2, incomeSeconds: 20, buffSeconds: 30 },

  /** Drifting flotsam in the Pond and River (GDD §6.1b): click a floating crate for a small pouch. */
  flotsam: { every: [40, 70] as [number, number], firstAt: 45, speed: 0.7, radius: 1.3, incomeSeconds: 10, buffSeconds: 20 },

  net: { cooldown: 45, maxRadius: 3, luckPenalty: 0.2 },

  crew: { castDelay: [0.6, 1.4] as [number, number], offlineRate: 0.25, offlineCapH: 8, nightRate: 0.6, nightCapH: 16 },

  aquarium: { slots: 3, perSecond: 0.01, offerSeconds: 3, setSize: 3, zoneSetBonus: 0.1, raritySetLuck: 0.05 },

  fever: { atStreak: 25, seconds: 8, cooldown: 60 },

  prestige: {
    coinFactor: 8, coinExp: 0.36, unlockZone: 2,
    /** Pearls from coins above `coinKnee` count at this share, so one huge run cannot pay for the whole tree. Not in Endless. */
    coinKnee: 70, coinOver: 0.1,
  },

  /** Deep Sea darkness (GDD §6.4). */
  deep: {
    lanternRadius: 5, lanternPerLevel: 0.2,
    sonarCooldown: 20, sonarSeconds: 3,
    /** Share of small shadows that are glowing Lanternfish, visible in the dark. */
    litChance: 0.25,
    /** Anglerfish decoy lights: seconds between them, how long each glows. */
    decoyEvery: [7, 13] as [number, number], decoyLife: 4.5, decoyMax: 2, decoyHit: 0.8,
  },

  /** Abyss pressure and the Deepmaw (GDD §6.5–6.6). */
  abyss: {
    /** Reel fights closer together than this keep their line tension. */
    tensionGap: 3, tensionStep: 0.25, /** Pressure Reel: tension step −10% per level. */ tensionStepCut: 0.1, tensionMax: 1,
    /** Seconds between Deepmaw passes; the Abyss Lure halves them. */
    teaserEvery: [150, 220] as [number, number], teaserLife: 38, lureMult: 0.5,
  },
  deepmaw: {
    pullDuration: 12, pullThrash: 1.5,
    diveRings: 4, diveGap: 0.25,
    surfaceRings: 8, surfaceRingStart: 1.0, surfaceRingEnd: 0.6, surfaceGoal: 7, perfectPull: 1.5,
    /** Landing value: at least this, or ten minutes of current income. */
    minValue: 50e9, incomeSeconds: 600,
  },
  /** After the ending: every zone turns Tidal. */
  endless: { valueMult: 10, luck: 0.5 },

  /** Shared drop buffs: gull pouches and Messages in a Bottle. */
  buffs: {
    luck: { name: 'Lucky Breeze', desc: 'Luck +0.3', luck: 0.3 },
    value: { name: 'Fat Wallet', desc: 'Catch value ×2', value: 2 },
    bite: { name: 'Hungry Fish', desc: 'Bites 50% faster', bite: 0.5 },
  } as Record<string, { name: string; desc: string; luck?: number; value?: number; bite?: number }>,

  save: { everySeconds: 10, key: 'prototype-lab:006-lucky-lure:save-v1', version: 3 },
} as const;
