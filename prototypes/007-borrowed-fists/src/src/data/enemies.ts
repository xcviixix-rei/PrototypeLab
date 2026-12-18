import type { EnemyId, MoveId } from './types';

export interface EnemyDef {
  id: EnemyId;
  name: string;
  hp: number;
  color: string;
  trim: string;
  /** The move you take when you finish it (null: a boss, which drops moves instead). */
  move: MoveId | null;
  speed: number;
  notice: number;
  /** Warning before the attack, seconds. */
  warn: number;
  /** Distance at which it starts to attack. */
  startDist: number;
  /** friendly: the strike also hurts other enemies in its path (a whip can hit a partner). */
  strike: { reach: number; top: number; bottom: number; dur: number; lunge: number; needGround: boolean; friendly?: boolean };
  /** Thrown instead of struck: a knife that flies `range` px at `speed`, at `y` px above the feet. */
  ranged?: { speed: number; range: number; y: number };
  recover: number;
  uninterruptible: boolean;
  /** Cannot be thrown or launched. */
  heavy: boolean;
  /** Drops moves as its health falls, shown with a health bar. */
  boss: boolean;
  halfW: number;
  height: number;
  scale: number;
  /** Carries a shield: hits from the front are blocked (not from behind, from above, or area blasts). */
  shield?: boolean;
  /** Seconds it needs to turn round when you are behind it. */
  turn?: number;
  /** Loses patience: after this many hits it winds up at once and keeps turning to face you until `lock` seconds before the strike. */
  fedUp?: { hits: number; lock: number };
  /** Lobs a bomb instead of striking: it lands where you stood and goes off `fuse` seconds after the throw. */
  lob?: { fuse: number; radius: number; range: number };
  /** Copies a move: it shows one and attacks with that move's enemy version (see MOVE_SOURCE). The Mimic copies your active move, the Master your last used one, the Elite and Collector use their own. */
  copies?: boolean;
  /** Parries the move it shows: that move does no damage to it (The Old Master). */
  parries?: boolean;
  /** Copying bosses wind their copied attacks up this much slower (1 = as the enemy it comes from). */
  warnK?: number;
  /** After a parry the next warning starts at once with this share of it already gone. */
  parryWarn?: number;
}

/** Whose attack a move turns into when an enemy uses it: the warning, reach, knife or bomb of the enemy the move comes from. */
export const MOVE_SOURCE: Record<MoveId, EnemyId> = { jab: 'boxer', kick: 'kicker', throw: 'wrestler', whip: 'chain', knife: 'knifer', bash: 'shield', bomb: 'bomber', palm: 'monk' };

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  boxer: {
    id: 'boxer', name: 'Boxer', hp: 2, color: '#ef4b52', trim: '#ffd0d2', move: 'jab',
    speed: 150, notice: 300, warn: 0.45, startDist: 74,
    strike: { reach: 68, top: 108, bottom: 46, dur: 0.12, lunge: 460, needGround: false },
    recover: 0.7, uninterruptible: false, heavy: false, boss: false, halfW: 20, height: 98, scale: 1,
  },
  kicker: {
    id: 'kicker', name: 'Kicker', hp: 3, color: '#f4c20d', trim: '#fff1a8', move: 'kick',
    speed: 135, notice: 300, warn: 0.55, startDist: 70,
    strike: { reach: 84, top: 175, bottom: 0, dur: 0.18, lunge: 0, needGround: false },
    recover: 0.8, uninterruptible: false, heavy: false, boss: false, halfW: 18, height: 100, scale: 1.05,
  },
  wrestler: {
    id: 'wrestler', name: 'Wrestler', hp: 4, color: '#4a86ff', trim: '#cfe0ff', move: 'throw',
    speed: 85, notice: 300, warn: 0.8, startDist: 66,
    strike: { reach: 78, top: 104, bottom: 0, dur: 0.15, lunge: 0, needGround: true },
    recover: 1.0, uninterruptible: true, heavy: false, boss: false, halfW: 28, height: 100, scale: 1.12,
  },
  tuan: {
    id: 'tuan', name: 'Big Tuan', hp: 12, color: '#2d4fb0', trim: '#ffd25a', move: null,
    speed: 110, notice: 400, warn: 0.9, startDist: 96,
    strike: { reach: 112, top: 160, bottom: 0, dur: 0.18, lunge: 0, needGround: true },
    recover: 0.9, uninterruptible: true, heavy: true, boss: true, halfW: 42, height: 150, scale: 1.7,
  },
  chain: {
    id: 'chain', name: 'Chain Thug', hp: 2, color: '#3fcf6d', trim: '#c8ffd9', move: 'whip',
    speed: 125, notice: 300, warn: 0.7, startDist: 200,
    strike: { reach: 215, top: 100, bottom: 30, dur: 0.2, lunge: 0, needGround: false, friendly: true },
    recover: 0.8, uninterruptible: false, heavy: false, boss: false, halfW: 20, height: 100, scale: 1,
  },
  knifer: {
    id: 'knifer', name: 'Knifer', hp: 2, color: '#a45cf5', trim: '#e6ceff', move: 'knife',
    speed: 120, notice: 420, warn: 0.6, startDist: 360,
    strike: { reach: 0, top: 0, bottom: 0, dur: 0.25, lunge: 0, needGround: false },
    ranged: { speed: 520, range: 500, y: 56 },
    recover: 1.0, uninterruptible: false, heavy: false, boss: false, halfW: 18, height: 100, scale: 1,
  },
  twinc: {
    id: 'twinc', name: 'Twin Chain', hp: 8, color: '#2fcf8f', trim: '#d6ffe9', move: null,
    speed: 120, notice: 500, warn: 0.8, startDist: 190,
    strike: { reach: 205, top: 100, bottom: 30, dur: 0.2, lunge: 0, needGround: false, friendly: true },
    recover: 1.0, uninterruptible: true, heavy: false, boss: true, halfW: 22, height: 112, scale: 1.15,
  },
  shield: {
    id: 'shield', name: 'Shield Cop', hp: 3, color: '#8fa3b8', trim: '#e3edf7', move: 'bash',
    speed: 115, notice: 300, warn: 0.7, startDist: 84,
    strike: { reach: 70, top: 96, bottom: 0, dur: 0.28, lunge: 420, needGround: false },
    recover: 0.8, uninterruptible: false, heavy: false, boss: false, halfW: 24, height: 104, scale: 1,
    shield: true, turn: 0.45,
  },
  bomber: {
    id: 'bomber', name: 'Bomber', hp: 2, color: '#ff8a1f', trim: '#ffd9a8', move: 'bomb',
    speed: 120, notice: 440, warn: 0.45, startDist: 320,
    strike: { reach: 0, top: 0, bottom: 0, dur: 0.25, lunge: 0, needGround: false },
    recover: 1.0, uninterruptible: false, heavy: false, boss: false, halfW: 22, height: 104, scale: 1,
    lob: { fuse: 1.0, radius: 90, range: 380 },
  },
  conductor: {
    id: 'conductor', name: 'The Conductor', hp: 15, color: '#3b5bd6', trim: '#ffd25a', move: null,
    speed: 105, notice: 700, warn: 0.65, startDist: 120,
    strike: { reach: 84, top: 96, bottom: 0, dur: 0.3, lunge: 420, needGround: false },
    recover: 0.9, uninterruptible: true, heavy: true, boss: true, halfW: 30, height: 140, scale: 1.5,
    shield: true, turn: 0.5, fedUp: { hits: 2, lock: 0.25 },
  },
  twink: {
    id: 'twink', name: 'Twin Knife', hp: 8, color: '#b46cff', trim: '#ecd9ff', move: null,
    speed: 120, notice: 500, warn: 0.75, startDist: 320,
    strike: { reach: 0, top: 0, bottom: 0, dur: 0.25, lunge: 0, needGround: false },
    ranged: { speed: 520, range: 500, y: 60 },
    recover: 1.0, uninterruptible: true, heavy: false, boss: true, halfW: 22, height: 112, scale: 1.15,
  },
  // Phase 3 (D4 and D5). Not part of the hash of any D1 to D3 room.
  monk: {
    id: 'monk', name: 'Monk', hp: 4, color: '#f1efe6', trim: '#b8b19a', move: 'palm',
    speed: 115, notice: 300, warn: 0.65, startDist: 190,
    strike: { reach: 200, top: 100, bottom: 0, dur: 0.22, lunge: 0, needGround: false },
    recover: 0.9, uninterruptible: false, heavy: false, boss: false, halfW: 20, height: 100, scale: 1,
  },
  mimic: {
    id: 'mimic', name: 'Mimic', hp: 2, color: '#aab7cc', trim: '#e6edf8', move: null,
    speed: 130, notice: 300, warn: 0.45, startDist: 74,
    strike: { reach: 68, top: 108, bottom: 46, dur: 0.12, lunge: 460, needGround: false },
    recover: 0.8, uninterruptible: false, heavy: false, boss: false, halfW: 20, height: 98, scale: 1,
    copies: true,
  },
  master: {
    id: 'master', name: 'The Old Master', hp: 15, color: '#8a3b2b', trim: '#f1efe6', move: null,
    speed: 105, notice: 700, warn: 0.65, startDist: 190,
    strike: { reach: 200, top: 100, bottom: 0, dur: 0.22, lunge: 0, needGround: false },
    recover: 0.9, uninterruptible: true, heavy: true, boss: true, halfW: 26, height: 128, scale: 1.4,
    copies: true, parries: true, warnK: 1.4, parryWarn: 0.25,
  },
  // D5: the Elite alternates a fixed pair of moves; The Collector steals your active move and attacks with it
  elite: {
    id: 'elite', name: 'Elite', hp: 5, color: '#5b5b6e', trim: '#ffd25a', move: null,
    speed: 120, notice: 400, warn: 0.6, startDist: 74,
    strike: { reach: 68, top: 108, bottom: 46, dur: 0.12, lunge: 460, needGround: false },
    recover: 0.9, uninterruptible: true, heavy: false, boss: false, halfW: 22, height: 108, scale: 1.1,
    copies: true,
  },
  collector: {
    id: 'collector', name: 'The Collector', hp: 20, color: '#3a2a4a', trim: '#ffd25a', move: null,
    speed: 105, notice: 700, warn: 0.6, startDist: 74,
    strike: { reach: 68, top: 108, bottom: 46, dur: 0.12, lunge: 460, needGround: false },
    recover: 1.2, uninterruptible: true, heavy: true, boss: true, halfW: 30, height: 140, scale: 1.5,
    copies: true, warnK: 2,
  },
};
