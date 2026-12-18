import { ENEMIES } from './enemies';
import { D3_KEYS, D4_KEYS, D5_KEYS, TUNING } from './tuning';
import type { Level } from './types';

/** Bump when the sim's rules change in a way the numbers do not show: every saved ghost then stops matching. */
export const SIM_VERSION = 3;

function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

const enemyRules = (level: Level) => {
  const kinds = new Set<string>([...level.enemies.map(e => e.kind), ...(level.boss?.helperCycle.map(h => h.kind) ?? [])]);
  // copying enemies use the attacks of the others, so a D4 or D5 room depends on every enemy's rules
  const all = level.district === 'D4' || level.district === 'D5';
  return Object.values(ENEMIES).filter(d => all || kinds.has(d.id)).map(d => [d.id, d.hp, d.move, d.speed, d.notice, d.warn, d.startDist, d.strike, d.ranged ?? null, d.recover, d.uninterruptible, d.heavy, d.boss, d.halfW, d.height, ...(d.shield || d.lob ? [d.shield ?? null, d.turn ?? null, d.lob ?? null] : []), ...(d.fedUp ? [d.fedUp] : []), ...(d.copies ? [d.copies, d.parries ?? null, d.warnK ?? 1, d.parryWarn ?? 0] : [])]);
};

/**
 * A fingerprint of everything a recorded run depends on: the room's layout, enemies and boss schedule, every tuning number,
 * the rules of the enemies that appear in it and SIM_VERSION. Names, colours and art are left out. A ghost whose hash differs would desync, so it is not shown.
 */
export function simHash(level: Level): string {
  const d4 = level.district === 'D4' || level.district === 'D5';
  const d3 = level.district === 'D3' || level.platforms.some(p => p.move) || !!level.lows;
  // numbers only later rooms use are left out of the earlier ones, so their saved ghosts stay valid
  const d5 = level.district === 'D5';
  const skip: readonly string[] = d5 ? [] : d4 ? D5_KEYS : d3 ? [...D4_KEYS, ...D5_KEYS] : [...D3_KEYS, ...D4_KEYS, ...D5_KEYS];
  const tuning = Object.fromEntries(Object.entries(TUNING).filter(([k]) => !skip.includes(k)));
  const room = { w: level.width, p: level.platforms, s: level.start, e: level.enemies, b: level.boss ?? null, f: level.fences };
  return fnv(JSON.stringify([SIM_VERSION, room, tuning, enemyRules(level)]));
}
