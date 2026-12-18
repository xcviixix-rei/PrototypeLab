/**
 * Route checker. For every room a bot searches kill orders and burn choices through the real sim and reports
 * whether the room is clearable (with and without burns), its best time, and how many distinct kill orders
 * finish under the gold time. Run: npm run routes   (add --write to store bot-derived medal times in data/medals.ts)
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LEVELS } from '../src/data/levels';
import { MEDALS } from '../src/data/medals';
import { HINTS } from '../src/data/hints';
import type { MoveId } from '../src/data/types';
import { runPlan, type BotRun, type Plan } from './bot';
import { mash } from './masher';
import { shoveOnly } from './shover';

const WRITE = process.argv.includes('--write');
/** --hints stores the first two kills of a gold route per stage in src/data/hints.ts (kept for stages not run this time). */
const HINT_WRITE = process.argv.includes('--hints');
const hints: Record<string, number[]> = { ...HINTS };
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const dist = process.argv.find(a => a.startsWith('--district='))?.slice(11);
const RETIME = process.argv.find(a => a.startsWith('--retime='))?.slice(9);
const SAMPLE = 700;

let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

function perms(a: number[]): number[][] {
  if (a.length <= 1) return [a];
  const out: number[][] = [];
  a.forEach((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).forEach(r => out.push([x, ...r])));
  return out;
}
function shuffled(a: number[]) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

/** The burns the bot may try in a room: the level's routeBurns, or the three Phase 1 moves. */
const subsetsFor = (moves: MoveId[]): MoveId[][] => {
  const out: MoveId[][] = [];
  for (let m = 0; m < 1 << moves.length; m++) out.push(moves.filter((_, i) => m & (1 << i)));
  return out;
};

const GOLD_RATIO = 1.15, SILVER_RATIO = 1.6;
const rows: string[][] = [];
const medals: Record<string, { gold: number; silver: number; botBest: number }> = { ...MEDALS };
let allOk = true;

for (const level of LEVELS) {
  if (only && level.id !== only) continue;
  if (dist && level.district !== dist) continue;
  const t0 = Date.now();
  const subsets = subsetsFor(level.routeBurns ?? ['jab', 'kick', 'throw']);
  // rooftop rooms also let the bot name a respawning move source in its order (it may fetch the whip first)
  const req = level.enemies.map((e, i) => (e.optional && !(level.district !== 'D1' && !level.boss && e.respawn) ? -1 : i)).filter(i => i >= 0);
  let orders = req.length <= 6 ? perms(req) : [req, [...req].reverse(), ...Array.from({ length: SAMPLE }, () => shuffled(req))];
  const sampled = req.length > 6;
  const results: { plan: Plan; run: BotRun }[] = [];
  for (const order of orders) for (const burns of subsets) {
    for (const trade of [0, 1, 2]) {
      if (level.boss) {
        // Bosses: finish the required enemies in the given order, after `farm` helpers (the bosses are all the required enemies)
        for (let farm = 0; farm <= 5; farm++) { const plan: Plan = { order, burns, farm, trade }; results.push({ plan, run: runPlan(level, plan) }); }
        continue;
      }
      const plan: Plan = { order, burns, trade };
      results.push({ plan, run: runPlan(level, plan) });
    }
  }
  // too many orders to try them all: improve the best sampled ones by moving one enemy at a time
  if (sampled) for (let round = 0; round < 4; round++) {
    const tried = new Set(results.map(r => r.plan.order.join() + r.plan.burns.join() + r.plan.trade));
    const top = results.filter(r => r.run.won).sort((a, b) => a.run.time - b.run.time).slice(0, 12);
    for (const r of top) for (let i = 0; i < req.length; i++) for (let j = 0; j < req.length; j++) {
      const order = [...r.plan.order]; const [x] = order.splice(i, 1); order.splice(j, 0, x);
      const plan: Plan = { ...r.plan, order }; const k = order.join() + plan.burns.join() + plan.trade;
      if (tried.has(k)) continue; tried.add(k);
      results.push({ plan, run: runPlan(level, plan) });
    }
  }
  const nearestRuns = subsets.flatMap(burns => (level.boss ? [0, 1, 2] : [undefined]).map(trade => ({ plan: { order: req, burns, nearest: true, trade } as Plan, run: runPlan(level, { order: req, burns, nearest: true, trade }) })));
  results.push(...nearestRuns);
  const nearestBest = nearestRuns.filter(r => r.run.won).reduce<number>((b, r) => Math.min(b, r.run.time), Infinity);
  const wins = results.filter(r => r.run.won);
  const noBurn = wins.filter(r => r.plan.burns.length === 0);
  const best = wins.reduce<typeof wins[number] | null>((b, r) => (!b || r.run.time < b.run.time ? r : b), null);
  const bestNoBurn = noBurn.reduce<typeof wins[number] | null>((b, r) => (!b || r.run.time < b.run.time ? r : b), null);
  if (!best) { allOk = false; rows.push([level.id, level.name, 'NO', 'NO', '-', '-', '-', '-', '-', '0']); console.log(`${level.id} FAILED`); continue; }
  const goldNew = Math.ceil(best.run.time * GOLD_RATIO * 10) / 10;
  const silverNew = Math.ceil(best.run.time * SILVER_RATIO * 10) / 10;
  // the checks below judge a stage against the medal times people can earn, not against what the bot would set today
  const published = MEDALS[level.id] && RETIME !== level.id ? MEDALS[level.id] : null;
  const gold = published ? published.gold : goldNew, silver = published ? published.silver : silverNew;
  // published times stay as they are: a change to the bot must not move medals people already hold (--retime=<id> replaces one stage on purpose)
  if (!MEDALS[level.id] || RETIME === level.id) medals[level.id] = { gold: goldNew, silver: silverNew, botBest: Math.round(best.run.time * 100) / 100 };
  const key = (r: BotRun) => (level.boss ? r.allKills.join('>') : r.kills.join('>'));
  if (HINT_WRITE) {
    const pubGold = MEDALS[level.id]?.gold ?? gold;
    const goldWin = level.boss ? null : wins.filter(r => r.run.time <= pubGold && r.run.kills.length >= 2).reduce<typeof wins[number] | null>((b, r) => (!b || r.run.time < b.run.time ? r : b), null);
    if (goldWin) hints[level.id] = goldWin.run.kills.slice(0, 2); else delete hints[level.id];
  }
  const goldOrders = new Set(wins.filter(r => r.run.time <= gold).map(r => key(r.run)));
  const goldBurnOrders = new Set(wins.filter(r => r.run.time <= gold && r.run.burns > 0).map(r => key(r.run)));
  if (process.argv.includes('--orders')) { const by = new Map<string, number>(); for (const r of wins) by.set(key(r.run), Math.min(by.get(key(r.run)) ?? Infinity, r.run.time)); [...by].sort((a, b) => a[1] - b[1]).slice(0, 8).forEach(([k, t]) => console.log('   ', t.toFixed(2), k)); }
  rows.push([
    level.id, level.name, noBurn.length ? 'yes' : 'NO (needs a burn)', 'yes', best.run.time.toFixed(2) + (best.plan.burns.length ? ' +burn' : ''),
    bestNoBurn ? bestNoBurn.run.time.toFixed(2) : '-', `${gold.toFixed(1)} / ${silver.toFixed(1)}`,
    (isFinite(nearestBest) ? nearestBest.toFixed(2) : 'fails') + (nearestBest > gold ? ' (misses gold)' : ' (GOLD)'),
    (m => `${m.filter(t => t <= gold).length}/${m.length} gold, best ${Math.min(...m) === Infinity ? '-' : Math.min(...m).toFixed(1)}`)(mash(level)),
    `${goldOrders.size} (${goldBurnOrders.size} with a burn)${sampled ? ' sampled' : ''}`,
  ]);
  console.log(`${level.id} done in ${((Date.now() - t0) / 1000).toFixed(1)}s: ${wins.length}/${results.length} plans win; best order ${best.run.kills.join('>')} burns [${best.plan.burns.join(',')}]`);
}

const head = ['stage', 'name', 'clear w/o burns', 'clearable', 'best (s)', 'best w/o burns', 'gold / silver', 'nearest-only', 'masher', 'gold orders'];
const widths = head.map((h, i) => Math.max(h.length, ...rows.map(r => r[i].length)));
const fmt = (r: string[]) => r.map((c, i) => c.padEnd(widths[i])).join(' | ');
console.log('\n' + fmt(head) + '\n' + widths.map(w => '-'.repeat(w)).join('-|-'));
rows.forEach(r => console.log(fmt(r)));
console.log(allOk ? '\nEvery stage is clearable.' : '\nSOME STAGES ARE NOT CLEARABLE.');

if (process.argv.includes('--shoves')) for (const l of LEVELS) if (l.boss && (!only || only === l.id)) console.log(`${l.id}: shoves only, look-ahead player: ${shoveOnly(l).toFixed(1)} s`);

if (HINT_WRITE) {
  const body = Object.entries(hints).sort(([a], [b]) => LEVELS.findIndex(l => l.id === a) - LEVELS.findIndex(l => l.id === b)).map(([id, k]) => `  '${id}': [${k.join(', ')}],`).join('\n');
  writeFileSync(fileURLToPath(new URL('../src/data/hints.ts', import.meta.url)),
    `/** GENERATED by \`npm run routes -- --hints\`: for each stage, the spawn indexes of the first two enemies of a gold route (the fastest the route bot found under the published gold time). Bosses and stages the bot cannot solve have no entry. */\nexport const HINTS: Record<string, number[]> = {\n${body}\n};\n`);
  console.log('Wrote src/data/hints.ts');
}
if (WRITE) {
  const body = Object.entries(medals).sort(([a], [b]) => LEVELS.findIndex(l => l.id === a) - LEVELS.findIndex(l => l.id === b)).map(([id, m]) => `  '${id}': { gold: ${m.gold}, silver: ${m.silver}, botBest: ${m.botBest} },`).join('\n');
  writeFileSync(fileURLToPath(new URL('../src/data/medals.ts', import.meta.url)),
    `/** Gold/silver in seconds. GENERATED by \`npm run routes -- --write\` from the route bot's best run (gold = best x ${GOLD_RATIO}, silver = best x ${SILVER_RATIO}).\n *  These are bot-derived first estimates, not human-tested: retune once people have played. */\nexport interface MedalTimes { gold: number; silver: number; botBest: number }\nexport const MEDAL_SOURCE = 'bot-derived, not human-tested';\nexport const MEDALS: Record<string, MedalTimes> = {\n${body}\n};\n`);
  console.log('Wrote src/data/medals.ts');
}
process.exit(allOk ? 0 : 1);
