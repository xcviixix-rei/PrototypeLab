import { LEVELS } from '../data/levels';
import { BOOSTS, BOOST_BY_ID, MAX_HEARTS, boostOpts, type BoostId } from '../data/boosts';
import { MEDALS } from '../data/medals';
import type { SimOpts } from '../sim/sim';
import { commit, save } from './save';

/**
 * The Gauntlet: a lap is 8 random cleared rooms then one cleared boss, on one health bar. Everything here is plain data plus a seeded
 * random generator, so a run can be saved at the start of a room and resumed exactly. The sim is never told it is in a Gauntlet: it only gets options.
 */
export interface GauntletRun {
  seed: number;
  /** Random generator state (mulberry32), saved so a resumed run draws the same boosts and laps. */
  rng: number;
  lap: number;
  /** Index into `queue` of the room being played (0..8). */
  room: number;
  /** The nine level ids of this lap, the boss last. */
  queue: string[];
  hp: number; maxHp: number;
  boosts: BoostId[];
  score: number;
  /** Rooms cleared in the whole run. */
  cleared: number;
  /** Steals since the last hit (the "fed up" boost carries it between rooms). */
  streak: number;
  /** 'room': play queue[room]. 'pick': the room was cleared, choose one of `offer`. */
  phase: 'room' | 'pick';
  offer: BoostId[];
  /** Techniques worn when the run began are not frozen: the current ones apply, as in the campaign. Assisted runs do not set records. */
  assisted: boolean;
  /** What the last cleared room gave, for the pick screen. */
  lastGain: { points: number; heart: boolean; time: number; silver: number; name: string } | null;
}
export interface GauntletSave { run: GauntletRun | null; bestScore: number; bestLap: number }

export const ROOMS_PER_LAP = 8;
export const POINTS = { room: 100, boss: 500, perTenth: 10 };

export function nextRand(run: { rng: number }): number {
  let t = (run.rng = (run.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const gauntletOpen = (): boolean => !!save.stages['d2-boss'];
export const GAUNTLET_LOCK = 'Beat The Twins (the boss of Rooftops) to open the Gauntlet.';

const clearedIds = (boss: boolean): string[] => LEVELS.filter(l => (l.index === 8) === boss && save.stages[l.id]).map(l => l.id);

function pick(run: GauntletRun, pool: string[], n: number): string[] {
  const bag = [...pool], out: string[] = [];
  while (out.length < n && pool.length) {
    if (!bag.length) bag.push(...pool); // fewer cleared rooms than the lap needs: allow repeats, never twice in a row
    const i = Math.floor(nextRand(run) * bag.length);
    const id = bag[i];
    if (out[out.length - 1] === id && bag.length > 1) continue;
    bag.splice(i, 1); out.push(id);
  }
  return out;
}

/** Eight cleared rooms and one cleared boss, in random order. */
export function makeLap(run: GauntletRun): string[] {
  const rooms = pick(run, clearedIds(false), ROOMS_PER_LAP);
  const boss = pick(run, clearedIds(true), 1);
  return [...rooms, ...boss];
}

export function newRun(seed: number, baseHearts: number, assisted: boolean): GauntletRun {
  const run: GauntletRun = {
    seed, rng: seed >>> 0, lap: 1, room: 0, queue: [], hp: baseHearts, maxHp: baseHearts, boosts: [], score: 0, cleared: 0, streak: 0,
    phase: 'room', offer: [], assisted, lastGain: null,
  };
  run.queue = makeLap(run);
  return run;
}

/** Everything the sim needs for the room now: carried hearts, the boosts and the lap's extra enemy health. */
export function runOpts(run: GauntletRun, assistHearts: boolean): SimOpts {
  return { ...boostOpts(run.boosts), hp: run.hp, maxHp: run.maxHp, enemyHp: run.lap - 1, streak: run.streak, ...(assistHearts ? { hearts: 5 } : {}) };
}

export const roomId = (run: GauntletRun): string => run.queue[run.room];
export const isBossRoom = (run: GauntletRun): boolean => run.room >= ROOMS_PER_LAP;

/** 100 per room or 500 per boss, plus 10 per tenth of a second under silver, all times the lap. */
export function roomScore(run: GauntletRun, id: string, time: number): { points: number; under: boolean } {
  const silver = MEDALS[id]?.silver ?? 0;
  const tenths = Math.max(0, Math.floor((silver - time) * 10));
  const base = isBossRoom(run) ? POINTS.boss : POINTS.room;
  return { points: (base + tenths * POINTS.perTenth) * run.lap, under: time < silver };
}

function offerThree(run: GauntletRun): BoostId[] {
  const pool = BOOSTS.filter(b => (b.repeat ? run.maxHp < MAX_HEARTS : !run.boosts.includes(b.id))).map(b => b.id);
  const out: BoostId[] = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(nextRand(run) * pool.length), 1)[0]);
  return out;
}

/** The player cleared the room: score, heart, then the boost pick. `hp` and `streak` are what the sim ended with. */
export function clearRoom(run: GauntletRun, time: number, hp: number, streak: number): void {
  const id = roomId(run), gain = roomScore(run, id, time);
  run.score += gain.points; run.cleared++;
  run.hp = hp; run.streak = streak;
  const heart = gain.under && run.hp < run.maxHp;
  if (heart) run.hp++;
  run.lastGain = { points: gain.points, heart, time, silver: MEDALS[id]?.silver ?? 0, name: LEVELS.find(l => l.id === id)?.name ?? id };
  run.offer = offerThree(run);
  run.phase = 'pick';
}

/** After the pick: the next room, or the next lap (harder) once the boss is down. */
export function takeBoost(run: GauntletRun, boost: BoostId | null): void {
  if (boost) {
    if (boost === 'heart') { run.maxHp = Math.min(MAX_HEARTS, run.maxHp + 1); run.hp = Math.min(run.maxHp, run.hp + 1); }
    else run.boosts.push(boost);
  }
  run.offer = []; run.phase = 'room';
  if (isBossRoom(run)) { run.lap++; run.room = 0; run.queue = makeLap(run); } else run.room++;
}

/** The run ended (all hearts lost, or abandoned): keep the records and forget the run. Returns true if either record was beaten. */
export function endRun(run: GauntletRun): { newScore: boolean; newLap: boolean } {
  const g = save.gauntlet;
  const r = { newScore: false, newLap: false };
  if (!run.assisted) {
    if (run.score > g.bestScore) { g.bestScore = run.score; r.newScore = true; }
    if (run.lap > g.bestLap) { g.bestLap = run.lap; r.newLap = true; }
  }
  g.run = null; commit();
  return r;
}

export const boostName = (id: BoostId): string => BOOST_BY_ID[id].name;
