/** Every number the fight depends on. Seconds unless the name says otherwise; the sim converts to 120 Hz steps. */
export const HZ = 120;
export const DT = 1 / HZ;
export const W = 960;
export const H = 540;
export const GROUND = 440;
export const PIT_Y = 640;

export const TUNING = {
  gravity: 1840,
  runSpeed: 260,
  jumpV: 636, // 110 px high, about 180 px across at run speed
  hearts: 3,
  invuln: 0.8,
  hurtStun: 0.22,
  hurtKnock: 200,
  pitInvuln: 1.2,
  coyote: 0.08,
  buffer: 0.12,
  uses: 3,
  maxUses: 6,
  hitStop: 0.04,
  killStop: 0.09,

  shove: { dur: 0.45, impact: 0.12, reach: 40, dmg: 1 },
  jab: { dur: 0.18, impact: 0.06, reach: 64, dmg: 1 },
  kick: { dur: 0.30, impact: 0.12, reach: 70, dmg: 1, airV: 600, airVx: 180 },
  throw: { dur: 0.45, impact: 0.16, reach: 58, dmg: 2, vx: 520, vy: 340, hitW: 30 },

  whip: { dur: 0.35, impact: 0.12, reach: 260, dmg: 1 },
  knife: { dur: 0.30, impact: 0.10, reach: 500, dmg: 1, speed: 900, range: 500, y: 58 },
  pull: { range: 420, speed: 1500, stun: 0.5, gap: 40 },
  swap: { range: 500, invuln: 0.2 },

  dash: { dist: 220, dur: 0.18 },
  hjump: { height: 230 },
  slam: { radius: 140, vertical: 70, dmg: 1, stun: 1.0, fallV: 1400, dur: 0.25, impact: 0.08 },

  enemyHurt: 0.3,
  enemyLand: 0.25,
  playerHalfW: 14,
  playerH: 90,

  // Phase 2b (D3). Kept last so the hash of D1 and D2 rooms ignores them (see data/hash.ts).
  bash: { dur: 0.34, impact: 0.12, reach: 66, dmg: 1, knockV: 640, knockUp: 220, returnReach: 90 },
  bomb: { dur: 0.30, impact: 0.10, reach: 0, dmg: 2, toss: 200, fuse: 0.8, radius: 90, flight: 0.45, band: 70 },
  charge: { dist: 350, dur: 0.30, gap: 40, spacing: 30 },
  blast: { height: 260, forward: 200, radius: 90, dmg: 1 },
  shield: { aside: 0.6, above: 55 },
  lob: { flight: 0.5, dmgEnemy: 2 },

  // Phase 3 (D4). Left out of the hash of D1 to D3 rooms (see data/hash.ts).
  palm: { dur: 0.35, impact: 0.12, reach: 200, dmg: 1 },
  /** Stillness: everything but the player and the timer runs at `rate` of its speed for `dur` seconds. */
  still: { dur: 2, rate: 0.3 },
  /** Crumbling floor: shakes `shake` seconds, then falls; comes back `back` seconds later. */
  crumble: { shake: 0.6, back: 4 },
  /** Thick Skin and One Trick: base uses per move. Empty Hands: run speed multiplier. */
  fence: { warn: 0.4, dmg: 2, push: 14, passW: 8 },
  tech: { thickUses: 2, oneUses: 5, thickHearts: 4, emptyRun: 1.25 },
} as const;
/** Keys of TUNING that only D3 rooms use. */
export const D3_KEYS = ['bash', 'bomb', 'charge', 'blast', 'shield', 'lob'] as const;
/** Keys of TUNING that only D4 and later rooms use. */
export const D4_KEYS = ['palm', 'still', 'crumble', 'tech'] as const;
/** Numbers only The Tower uses: left out of the hash of every earlier room. */
export const D5_KEYS = ['fence'] as const;
