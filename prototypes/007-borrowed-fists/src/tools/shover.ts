/** Proof that a boss can be beaten with shoves only: hands are emptied every tick, and a planner looks about a second ahead
 *  in copies of the real sim and plays the best short sequence it finds. It shows that a careful player CAN win, not how hard
 *  that is. Used by `npm run routes -- --shoves` (boss stages). */
import { ENEMIES } from '../src/data/enemies';
import type { Level } from '../src/data/types';
import { IN, Sim } from '../src/sim/sim';

const STEP = 12, DEPTH = 10, TRIES = 70;
const ACTS = [0, IN.L, IN.R, IN.L, IN.R, IN.HIT, IN.HIT, IN.JUMP | IN.L, IN.JUMP | IN.R];

const copy = (s: Sim): Sim => {
  const { level, ...rest } = s as unknown as Record<string, unknown>;
  return Object.assign(Object.create(Sim.prototype), structuredClone(rest), { level }) as Sim;
};
/** Holds a direction for the whole step; Hit and Jump are pressed on its first tick only. */
function play(s: Sim, a: number) {
  for (let i = 0; i < STEP && s.status === 'running'; i++) {
    s.p.slots[0] = s.p.slots[1] = null;
    s.step(i ? a & (IN.L | IN.R) : a); s.events.length = 0;
  }
}
function score(s: Sim): number {
  if (s.status === 'won') return 1e6 - s.time;
  const b = s.enemies.find(e => ENEMIES[e.kind].boss)!, helpers = s.enemies.filter(e => e !== b && e.state !== 'dead');
  const hp = s.status === 'running' ? s.p.hp : -5;
  return hp * 60 - b.hp * 10 - helpers.reduce((t, e) => t + 3 + e.hp * 3, 0) - Math.abs(b.x - s.p.x) * 0.004 - Math.abs(s.p.x - s.level.width / 2) * 0.003;
}

/** Time of the win, or Infinity. */
export function shoveOnly(l: Level, seed = 1, maxSeconds = 150): number {
  let r = seed * 7919; const rnd = (n: number) => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296 * n) | 0;
  const s = new Sim(l); let keep: number[] = [];
  while (s.status === 'running' && s.time < maxSeconds) {
    let best = -Infinity, plan: number[] = [0];
    for (let t = 0; t < TRIES; t++) {
      const seq = t === 0 && keep.length ? [...keep, 0] : Array.from({ length: DEPTH }, () => ACTS[rnd(ACTS.length)]);
      const c = copy(s); for (const a of seq) play(c, a);
      const v = score(c); if (v > best) { best = v; plan = seq; }
    }
    play(s, plan[0]); keep = plan.slice(1);
  }
  return s.status === 'won' ? s.time : Infinity;
}
