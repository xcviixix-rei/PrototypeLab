export type MoveId = 'jab' | 'kick' | 'throw' | 'whip' | 'knife' | 'bash' | 'bomb' | 'palm';
export type EnemyId = 'boxer' | 'kicker' | 'wrestler' | 'tuan' | 'chain' | 'knifer' | 'twinc' | 'twink' | 'shield' | 'bomber' | 'conductor' | 'monk' | 'mimic' | 'master' | 'elite' | 'collector';

/** A floor that slides sideways: x offset = amp * sin(2 pi * t / period), t = seconds on the room timer (it starts at the first key). */
export interface Mover { amp: number; period: number }
export interface Platform {
  id: string; x0: number; x1: number; y: number; kind: 'ground' | 'ledge'; move?: Mover;
  /** D4: shakes once the player stands on it, falls 0.6 s later and comes back 4 s after that. */
  crumble?: boolean;
  /** D5: a lift. Its height is y + amp * sin(2 pi * phase); amp is negative to rise first. `periods` (seconds) can change with the boss's phase. Not drawn as a floor edge only: it carries whoever stands on it. */
  lift?: { amp: number; period: number; periods?: number[]; phase?: number };
  /** Live state (the sim's copy only): 0..1 of the way to falling, fallen, and 0..1 of the way back. Not part of the room's hash. */
  shake?: number; gone?: boolean; back?: number;
  /** Live: which way a lift is moving (-1 up, 1 down, 0 still). */
  dir?: -1 | 0 | 1;
}
/** A low signal gantry: while the player is under it their head cannot rise above `y`, so there is no jumping over things there. */
export interface Low { x0: number; x1: number; y: number }

/**
 * D5: a vertical beam between two posts at x, from y1 (top) down to y0 (bottom). Only Dash and Swap pass it. With `period` it is on for the last `on`
 * seconds of every period (a warning shows 0.4 s before); without it, always on. `phases` replaces period/on/offset once the boss has dropped that many moves.
 */
export interface Fence { id: string; x: number; y0: number; y1: number; period?: number; on?: number; offset?: number; phases?: { period: number; on: number; offset?: number }[] }

export interface SpawnDef {
  /** Elite: its fixed pair of moves, used in turn. */
  pair?: [MoveId, MoveId];
  kind: EnemyId;
  x: number;
  plat: string;
  /** Does not count towards clearing the room. */
  optional?: boolean;
  /** Comes back (as an optional copy) after `delay` seconds when killed, up to `times` times. */
  respawn?: { delay: number; times: number };
  /** Notices the player from anywhere. */
  aggro?: boolean;
  /** Which way it faces at the start (default left). Matters for shields. */
  facing?: 1 | -1;
}

/** How the route bot (and a designer) gets from one platform to another. Drops are derived automatically. */
export interface NavLink { from: string; to: string; /** pull = burn a Whip, swap = burn a Knife on the far enemy, swapkill = jump, then burn the Knife in the air so the enemy is left over the pit. */
  kind: 'jump' | 'dash' | 'hjump' | 'pull' | 'swap' | 'swapkill' | 'blast' | 'still' | 'walk' | 'lift'; standX: number; dir: 1 | -1 }

export interface BossDef {
  /** When the boss falls to `atHp` or below it drops `move`: the player steals it at once. */
  drops: { atHp: number; move: MoveId; /** only this boss drops it (default: every boss) */ kind?: EnemyId }[];
  /** Seconds on the timer until the first helper, then one every `helperEvery`. */
  helperFirst: number;
  helperEvery: number;
  helperCycle: { kind: EnemyId; x: number }[];
  maxHelpers: number;
  /** Two bosses in one room never wind up or strike at the same time. */
  takeTurns?: boolean;
}

export interface Level {
  id: string;
  district: string;
  index: number; // 1..7, 8 = boss
  name: string;
  teaches: string;
  width: number;
  platforms: Platform[];
  start: { x: number; plat: string };
  enemies: SpawnDef[];
  links: NavLink[];
  /** Route checker only: which moves the bot may try burning here (default jab, kick, throw). */
  routeBurns?: MoveId[];
  boss?: BossDef;
  lows?: Low[];
  /** D5 laser fences. */
  fences?: Fence[];
  /** Scenery for D3: on the carriage roofs or inside a carriage. */
  look?: 'roof' | 'inside';
}
