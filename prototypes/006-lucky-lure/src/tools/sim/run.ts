// Headless economy simulator. Usage: npx tsx tools/sim/run.ts [--minutes 30] [--seeds 5] [--profile casual,skilled] [--label x]
import fs from 'node:fs';
import path from 'node:path';
import { Game } from '../../src/sim/game';
import { newSave } from '../../src/sim/state';
import { RARITIES } from '../../src/data/rarity';
import { Bot, PROFILES, applyOverrides } from './bot';

const args = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const minutes = Number(arg('minutes', '30'));
const seeds = Number(arg('seeds', '5'));
const profiles = arg('profile', 'casual,skilled').split(',');
applyOverrides(arg('set', ''));
const label = arg('label', 'run');
const outDir = path.join('tools/sim/out', `${new Date().toISOString().slice(0, 10)}-${label}`);
fs.mkdirSync(outDir, { recursive: true });

interface Result {
  profile: string; seed: number;
  firstCatch: number; firstPurchase: number;
  reveals: Record<string, number>;
  purchases: { t: number; id: string }[];
  longestGap: number; longestGapAt: number;
  coinsAt: Record<number, number>;
  catches: number; perMin: number; perfectRate: number; missRate: number;
  byRarity: number[]; species: number; firstRare: number; firstLegendary: number;
  pearls: number; bestStreak: number;
}

function simulate(profile: string, seed: number): Result {
  const g = new Game(newSave(seed));
  g.contentMaxZone = 4;
  const bot = new Bot(g, PROFILES[profile], seed * 7 + 1);
  const dt = 1 / 60;
  const res: Result = {
    profile, seed, firstCatch: -1, firstPurchase: -1, reveals: {}, purchases: [], longestGap: 0, longestGapAt: 0,
    coinsAt: {}, catches: 0, perMin: 0, perfectRate: 0, missRate: 0, byRarity: [], species: 0, firstRare: -1,
    firstLegendary: -1, pearls: 0, bestStreak: 0,
  };
  let gapStart = 0;
  const csv: string[] = ['t,coins,runCoins,income'];
  const end = minutes * 60;
  let nextSample = 0;
  while (g.run.runTime < end) {
    bot.tick();
    g.step(dt);
    const t = g.run.runTime;
    for (const e of g.drainEvents()) {
      if (e.t === 'catch') {
        if (res.firstCatch < 0) res.firstCatch = t;
        if (e.result.rarity >= 2 && res.firstRare < 0) res.firstRare = t;
        if (e.result.rarity >= 4 && res.firstLegendary < 0) res.firstLegendary = t;
      }
      if (e.t === 'purchase') {
        if (res.firstPurchase < 0) res.firstPurchase = t;
        res.purchases.push({ t, id: e.item });
      }
      if (e.t === 'reveal') res.reveals[e.feature] = t;
    }
    // Longest stretch where nothing in the (seen) shop is affordable.
    const any = g.shop().some(e => e.affordable && !(e.max !== undefined && (e.level ?? 0) >= e.max));
    if (any) {
      if (t - gapStart > res.longestGap) { res.longestGap = t - gapStart; res.longestGapAt = gapStart; }
      gapStart = t;
    }
    if (t >= nextSample) { csv.push(`${t.toFixed(0)},${g.run.coins.toFixed(0)},${g.run.runCoins.toFixed(0)},${g.incomePerSecond().toFixed(2)}`); nextSample += 10; }
    for (const m of [5, 10, 15, 20, 30, 45, 60]) if (res.coinsAt[m] === undefined && t >= m * 60) res.coinsAt[m] = g.run.runCoins;
  }
  if (end - gapStart > res.longestGap) { res.longestGap = end - gapStart; res.longestGapAt = gapStart; }
  const st = g.meta.stats;
  res.catches = st.catches;
  res.perMin = st.catches / minutes;
  const hooks = st.perfects + st.goods;
  res.perfectRate = st.perfects / Math.max(1, hooks);
  res.missRate = st.misses / Math.max(1, hooks + st.misses);
  res.byRarity = st.byRarity.slice();
  res.species = Object.keys(g.meta.log).length;
  res.pearls = g.meta.pearlsBanked;
  res.bestStreak = st.bestStreak;
  fs.writeFileSync(path.join(outDir, `${profile}-${seed}.csv`), csv.join('\n'));
  return res;
}

const fmt = (t: number) => t < 0 ? '—' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const med = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

for (const p of profiles) {
  const rs: Result[] = [];
  for (let s = 1; s <= seeds; s++) rs.push(simulate(p, s * 1013));
  fs.writeFileSync(path.join(outDir, `${p}-summary.json`), JSON.stringify(rs, null, 1));
  console.log(`\n=== ${p} (${seeds} seeds, ${minutes} min) — median [worst]`);
  const line = (name: string, vals: number[], isTime = true, worst: 'max' | 'min' = 'max') => {
    const w = worst === 'max' ? Math.max(...vals) : Math.min(...vals);
    console.log(`  ${name.padEnd(26)} ${isTime ? fmt(med(vals)) : med(vals).toFixed(2)}  [${isTime ? fmt(w) : w.toFixed(2)}]`);
  };
  line('first catch', rs.map(r => r.firstCatch));
  line('first purchase', rs.map(r => r.firstPurchase));
  line('longest no-buy gap (s)', rs.map(r => r.longestGap), false);
  console.log(`  ${'  …at'.padEnd(26)} ${rs.map(r => fmt(r.longestGapAt)).join(' ')}`);
  line('catches / min', rs.map(r => r.perMin), false, 'min');
  line('perfect rate', rs.map(r => r.perfectRate), false, 'min');
  line('miss rate', rs.map(r => r.missRate), false);
  line('first Rare', rs.map(r => r.firstRare));
  line('first Legendary', rs.map(r => r.firstLegendary < 0 ? 99999 : r.firstLegendary));
  line('species caught', rs.map(r => r.species), false, 'min');
  line('pearls banked', rs.map(r => r.pearls), false, 'min');
  line('best streak', rs.map(r => r.bestStreak), false, 'min');
  console.log('  rarity counts (median):', RARITIES.map((x, i) => `${x.name[0]}${med(rs.map(r => r.byRarity[i]))}`).join(' '));
  console.log('  coins earned at minute:', Object.keys(rs[0].coinsAt).map(m => `${m}:${fmtN(med(rs.map(r => r.coinsAt[+m])))}`).join('  '));
  const keys = new Set<string>(); rs.forEach(r => Object.keys(r.reveals).forEach(k => keys.add(k)));
  for (const k of keys) line('reveal ' + k, rs.map(r => r.reveals[k] ?? 99999));
  const firstBuy = (id: string) => rs.map(r => r.purchases.find(x => x.id === id)?.t ?? 99999);
  for (const id of ['strongline', 'bait:cricket', 'trap', 'rod:fiberglass', 'bait:spinner', 'longcast', 'streakcap', 'travel:river']) line('buy ' + id, firstBuy(id));
}

function fmtN(n: number) { return n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : n.toFixed(0); }
console.log('\nraw output:', outDir);
