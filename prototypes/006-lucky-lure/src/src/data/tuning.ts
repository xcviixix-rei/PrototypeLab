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

  /** The reel ring (GDD §4.5): it closes again after every click. A click on gold is a big pull. */
  pull: {
    /** Seconds per breath while reeling; gold comes half of this after each click. */
    pulse: 1.0,
    /** A gold pull counts as this many taps. */
    gold: 3,
    /** Perfect hook and only gold pulls: the fish sells for this much more. */
    flawless: 1.3,
  },

  /** Quick reel (GDD §4.5): taps that bring a hooked non-fighting fish in, and the rarity glow builds. */
  quickReel: {
    /** Taps needed before upgrades; a Perfect hook skips some. 0 lands at once. */
    taps: 8,
    perfectSkip: 2,
    /** Taps count at most this often per bobber. */
    maxPerSecond: 12,
    /** Untouched, the line reels itself one tap per this many seconds (no fish is ever lost). */
    autoEvery: 1.2,
    /** Share of the distance to the dock the bobber travels over the whole reel. */
    pull: 0.45,
  },

  /** The bite (GDD §4.4): a ring breathes in and out around the bobber. Any click hooks; on the tight point it is Perfect. */
  hook: {
    /** Seconds per breath; the ring is tightest in the middle of each. */
    pulse: 1.1,
    /** Breaths before the fish breaks free. */
    pulses: 4,
    /** A hook this close to the tight point (seconds, either side) is Perfect. */
    perfectHalf: 0.09, perfectPerSharpHook: 0.005,
    /** Clicks this soon after the bite are leftover lure taps and do nothing. */
    grace: 0.25,
    /** Seconds a crew member takes to hook a bite. */
    crewDelay: [0.68, 0.98] as [number, number],
  },

  /** Big-fish fights (GDD §4.5): a tug of war won by tapping. `progress` runs 0..1. */
  reel: {
    /** Taps to win if the fish never pulled back, by rarity index (only Epic+ fight in shallow zones). */
    taps: [0, 0, 14, 16, 20, 22],
    /** Share of the bar the fish drags back per second, by rarity index. */
    drag: [0, 0, 0.03, 0.03, 0.03, 0.03],
    start: 0.2, perfectStart: 0.45,
    /** Now and then the fish surges and takes back a chunk of the bar. */
    surgeEvery: [1.2, 2.2] as [number, number], surge: 0.04,
    /** Full line tension makes the fish pull this much harder. */
    tensionPull: 0.6,
    maxPerSecond: 12,
    /** The fish only gets away after the bar has been empty this long. */
    escapeAfter: 3,
    /** Seconds a crew member fights, by rarity index. */
    crewTime: [0, 0, 2, 2.3, 3.3, 4.3],
  },

  reveal: {
    returnDelay: 0.4,
  },

  /** Every fish the player hooks is worth this much more (crew and net catches are not): it stands in for the timed streak that once sat at its cap all game (GDD §4.7). */
  playerValue: 1.35,

  streak: {
    /** Only Perfects build the streak. A hook off the gold ends it; time never does (GDD §4.7). */
    perPerfect: 1,
    /** A Perfect on a Salmon Run fish counts this much more. */
    salmonBonus: 1,
    multPerPoint: 0.1,
    baseCap: 1.5,
    /** Share of the streak left after touching an anglerfish light. */
    decoyKeeps: 0.5,
    tiers: [3, 8, 15, 30],
    /** Streak each feat asks for (the ids keep their old numbers, because saves store them). */
    feats: { streak25: 5, streak50: 15, streak100: 30 },
    /** A lost streak of at least this many is announced. */
    tellLoss: 3,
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
    cursed: { chance: 0.004, mult: 10, seconds: 10, biteSlow: 2, extraTaps: 2 },
  },

  /** River current (GDD §6.2). The current flows toward +X. */
  river: { drift: 0.6, upstreamLuck: 0.1, upstreamBite: 0.8, laneHalf: 1.2 },

  /** Sea gulls (GDD §6.3). */
  gulls: { every: [20, 40] as [number, number], speed: 3.2, height: 3.2, incomeSeconds: 20, buffSeconds: 30 },

  /** Drifting flotsam in the Pond and River (GDD §6.1b): click a floating crate for a small pouch. */
  flotsam: { every: [40, 70] as [number, number], firstAt: 45, speed: 0.7, radius: 1.3, incomeSeconds: 10, buffSeconds: 20 },

  net: { cooldown: 45, maxRadius: 3, luckPenalty: 0.2 },

  /** Traps (GDD §4.8, §7.4). `value` is the trap fish value multiplier (tuned in the sim, §9). */
  traps: {
    spots: 6, popGap: 0.12, haulTail: 0.4,
    /** Seconds per fish at the start, and the starting capacity. */
    catchTime: 15, capacity: 3,
    /** Luck added to every trap roll, before Scented Pots and Lucky Pots. */
    luck: -0.2, fullBonus: 0.25,
    /** Trap fish value multiplier per zone (Pond … Abyss), tuned in the sim: S/M fish are worth less and less next to the L/XL fish the rod chases. */
    value: [5, 4.5, 8, 3, 8],
    /** Rod gear tiers (×2 … ×16) apply to trap fish to this power: 0 = not at all, 1 = fully. */
    rodGear: 1,
    /** Soak Time: catch time × this per level. Bigger Pots: capacity per level. Scented Pots: luck per level. */
    soakMult: 0.92, scentedLuck: 0.05,
    /** Trapper's Knot: traps fill this much faster. */
    knot: 0.2,
    /** Quiet Waters: traps fill this much faster. */
    quiet: 0.25,
    /** Full House: this many full traps hauled within this many seconds. */
    fullHouse: 4, fullHouseWindow: 5,
  },

  aquarium: { slots: 3, perSecond: 0.01, offerSeconds: 3, setSize: 3, zoneSetBonus: 0.1, raritySetLuck: 0.05 },

  fever: { atStreak: 8, seconds: 8, cooldown: 60 },

  prestige: {
    coinFactor: 5.5, coinExp: 0.36, unlockZone: 2,
    /** Pearls from coins above `coinKnee` count at this share, so one huge run cannot pay for the whole tree. Not in Endless. */
    coinKnee: 50, coinOver: 0.1,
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
    /** Phase 1: one long tug of war. */
    pullTaps: 48, pullDrag: 0.02,
    /** Phase 2: bobbers to tap up, one after another, each within `diveTime` seconds. */
    dives: 4, diveTaps: 5, diveTime: 3.5, diveGap: 0.25, diveDist: [7.5, 10.5] as [number, number],
    /** Phase 3: surges to answer, each shorter than the last; `surfaceGoal` pull wins. */
    surges: 8, surgeTaps: 4, surgeTimeStart: 2.4, surgeTimeEnd: 1.6, surfaceGoal: 7, perfectPull: 1.5, /** Phase 2-3 targets finished with this share of the time left count as Perfect. */ perfectLeft: 0.5,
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

  save: { everySeconds: 10, key: 'prototype-lab:006-lucky-lure:save-v1', version: 4 },
} as const;
