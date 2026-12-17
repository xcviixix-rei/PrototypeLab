// Multi-run economy sim: run 1 → Return to the Sea → buy Tide Tree nodes → run 2 … → the Deepmaw.
// Usage: npx tsx tools/sim/campaign.ts [--runs 6] [--seeds 3] [--profile casual,skilled] [--stay 4] [--patience 12] [--max 90] [--label x]
// A run ends `--stay` minutes after reaching the furthest zone it can reach (the next one is gated or not
// built), when no new zone has been reached for `--patience` minutes, at `--max` minutes, or when the
// Deepmaw is landed (the campaign ends there). Checks GDD §8.5 / §14: run 1 ≈ 45 min to the Sea; run 2
// reaches the River in ≤ 40% of run 1's time; the ending in ~2.5–3.5 h (skilled) / ~4–5 h (casual).
import fs from 'node:fs';
import path from 'node:path';
import { Game } from '../../src/sim/game';
import { newSave } from '../../src/sim/state';
import { TREE } from '../../src/data/tree';
import { Bot, PROFILES, applyOverrides } from './bot';

const args = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const runs = Number(arg('runs', '6'));
const patience = Number(arg('patience', '15')) * 60;
const seeds = Number(arg('seeds', '3'));
const profiles = arg('profile', 'casual,skilled').split(',');
const stay = Number(arg('stay', '4')) * 60;
const maxT = Number(arg('max', '90')) * 60;
applyOverrides(arg('set', ''));
const label = arg('label', 'campaign');
/** --gaps N: print every no-affordable-purchase gap longer than N seconds, with what the run was saving for. */
const gapReport = Number(arg('gaps', '0'));
const outDir = path.join('tools/sim/out', `${new Date().toISOString().slice(0, 10)}-${label}`);
fs.mkdirSync(outDir, { recursive: true });

interface RunStat {
  run: number; river: number; sea: number; deep: number; abyss: number; maw: number; end: number; pearls: number; banked: number; fromCoins: number;
  nodes: string[]; trapShare: number; trapN: number; feats: number; buys: Record<string, number>; coinsAtEnd: number; longestGap: number;
}

const KEY_BUYS = ['trap', 'rod:fiberglass', 'travel:river', 'net', 'almanac', 'rod:carbon', 'bait:glowjig', 'travel:sea', 'aquarium', 'winch', 'rod:deeprig', 'travel:deep', 'bait:squid', 'travel:abyss', 'rod:titan', 'bait:abysslure'];

/** Tree shopping: cheapest available node first, preferring the economy branches for the profile. */
function buyNodes(g: Game, profile: string): string[] {
  const bought: string[] = [];
  const pref = profile === 'skilled' ? ['merchant', 'angler', 'naturalist', 'crew', 'gate'] : ['merchant', 'crew', 'naturalist', 'angler', 'gate'];
  for (let guard = 0; guard < 200; guard++) {
    // Save up for a gate that is unlocked but not yet affordable.
    const gate = TREE.find(n => n.branch === 'gate' && g.nodeState(n.id) === 'poor');
    if (gate && TREE.some(n => n.branch === 'gate' && g.nodeState(n.id) === 'available') === false) break;
    const avail = TREE.filter(n => g.nodeState(n.id) === 'available');
    if (!avail.length) break;
    // Gates are the progress: buy them the moment they open. Otherwise cheapest first.
    avail.sort((a, b) => (b.branch === 'gate' ? 1 : 0) - (a.branch === 'gate' ? 1 : 0) || g.nodeCost(a.id) - g.nodeCost(b.id) || pref.indexOf(a.branch) - pref.indexOf(b.branch));
    if (!g.buyNode(avail[0].id)) break;
    bought.push(avail[0].id);
  }
  g.refreshRunStart();
  return bought;
}

/** Coins earned per second-of-play by zone, split into trap fish and the rest (to tune traps.valueByZone). */
const tally: Record<string, Record<string, { all: number; trap: number }>> = {};

function campaign(profile: string, seed: number): RunStat[] {
  const tl = (tally[profile] ??= {});
  const g = new Game(newSave(seed));
  const out: RunStat[] = [];
  const dt = 1 / 60;
  for (let run = 1; run <= runs; run++) {
    const bot = new Bot(g, PROFILES[profile], seed * 7 + run);
    const st: RunStat = { run, river: -1, sea: -1, deep: -1, abyss: -1, maw: -1, end: 0, pearls: 0, banked: 0, fromCoins: 0, nodes: [], trapShare: 0, trapN: 0, feats: 0, buys: {}, coinsAtEnd: 0, longestGap: 0 };
    let gapStart = 0;
    const featsBefore = g.meta.feats.length;
    if (g.run.maxZone >= 1) st.river = 0;
    if (g.run.maxZone >= 2) st.sea = 0;
    let lastAdvance = 0;
    const pearlHist: { t: number; p: number }[] = [];
    const earned: { t: number; c: number }[] = [];
    let lastAll = g.run.runCoins, lastTrap = g.run.counters.trapCoins ?? 0;
    while (g.run.runTime < maxT) {
      bot.tick();
      g.step(dt);
      if (Math.floor(g.run.runTime * 60) % 60 === 0) {
        const z = (tl[g.run.zone] ??= { all: 0, trap: 0 });
        const tc = g.run.counters.trapCoins ?? 0;
        z.all += g.run.runCoins - lastAll; z.trap += tc - lastTrap;
        lastAll = g.run.runCoins; lastTrap = tc;
      }
      const t = g.run.runTime;
      for (const e of g.drainEvents()) {
        if (e.t === 'purchase') {
          if (KEY_BUYS.includes(e.item) && st.buys[e.item] === undefined) st.buys[e.item] = Math.round(t);
          if (e.item === 'travel:river' && st.river < 0) { st.river = t; lastAdvance = t; }
          if (e.item === 'travel:sea' && st.sea < 0) { st.sea = t; lastAdvance = t; }
          if (e.item === 'travel:deep' && st.deep < 0) { st.deep = t; lastAdvance = t; }
          if (e.item === 'travel:abyss' && st.abyss < 0) { st.abyss = t; lastAdvance = t; }
        }
        if (e.t === 'deepmaw') st.maw = t;
      }
      if (st.maw >= 0) break;
      if (Math.floor(t * 60) % 60 === 0) {
        const any = g.shop().some(e => e.affordable && !e.owned && !(e.id.startsWith('travel:') && e.cost === 0));
        if (any) {
          if (gapReport && t - 1 - gapStart > gapReport) {
            const want = g.shop().filter(e => !e.owned && e.cost > 0 && !(e.max !== undefined && (e.level ?? 0) >= e.max)).sort((a, b) => a.cost - b.cost).slice(0, 3).map(e => `${e.id} ${fmt(e.cost)}`).join(', ');
            console.log(`    gap ${Math.round(t - gapStart)}s run ${run} ending ${mm(t)} in ${g.run.zone}, income ${fmt(g.incomePerSecond())}/s, coins ${fmt(g.run.coins)}; cheapest: ${want}`);
          }
          gapStart = t;
        } else st.longestGap = Math.max(st.longestGap, t - gapStart);
      }
      // Leave when the furthest reachable zone has been fished for a while, or progress stalled.
      const next = g.allShop().find(e => e.id.startsWith('travel:') && e.cost > 0);
      const gated = !next || next.desc.startsWith('Needs');
      // With the Leviathan Hook owned, nobody leaves the Abyss while the Titan Line is within `--patience` minutes.
      if (Math.floor(t * 60) % 600 === 0) earned.push({ t, c: g.run.runCoins });
      const past = earned.find(h => h.t >= t - 180);
      const rate = past && t > past.t ? (g.run.runCoins - past.c) / (t - past.t) : 0;
      const titan = g.allShop().find(e => e.id === 'rod:titan');
      const savingForMaw = !!g.tree('leviathan') && !!titan && !titan.owned && (titan.cost - g.run.coins) < rate * patience;
      const huntingMaw = g.zoneIndex === 4 && (g.mawCatchable() || savingForMaw);
      // Diminishing returns: the run's Pearls grew less than 8% over the last 2 minutes.
      if (Math.floor(t * 60) % 600 === 0) pearlHist.push({ t, p: g.prestigePreview().total });
      const old = pearlHist.find(h => h.t >= t - 120);
      const flat = !!old && t - old.t > 100 && g.prestigePreview().total < old.p * 1.08;
      if (g.canPrestige() && g.run.maxZone >= 2 && !huntingMaw && t - lastAdvance >= stay && (gated ? flat : t - lastAdvance >= patience)) break;
    }
    st.end = g.run.runTime;
    st.coinsAtEnd = g.run.runCoins;
    st.trapShare = (g.run.counters.trapCoins ?? 0) / Math.max(1, g.run.runCoins);
    st.trapN = g.run.traps.length;
    st.feats = g.meta.feats.length - featsBefore;
    const pv = g.prestigePreview();
    st.banked = pv.banked; st.fromCoins = pv.fromCoins;
    out.push(st);
    if (st.maw >= 0) break;
    if (run < runs && g.canPrestige()) {
      st.pearls = g.prestige();
      st.nodes = buyNodes(g, profile);
    }
    if (!g.canPrestige() && g.meta.prestiges === 0) break;
  }
  return out;
}

const mm = (s: number) => s < 0 ? '—' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const fmt = (n: number) => n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(Math.round(n));
const all: Record<string, RunStat[][]> = {};
for (const profile of profiles) {
  all[profile] = [];
  for (let s = Number(arg("from", "1")); s <= seeds; s++) {
    const t0 = Date.now();
    const res = campaign(profile, s);
    all[profile].push(res);
    console.log(`\n== ${profile} seed ${s} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    for (const r of res) {
      console.log(`  run ${r.run}: river ${mm(r.river)}  sea ${mm(r.sea)}  deep ${mm(r.deep)}  abyss ${mm(r.abyss)}${r.maw >= 0 ? `  DEEPMAW ${mm(r.maw)}` : ''}  end ${mm(r.end)}  earned ${fmt(r.coinsAtEnd)}  traps ${r.trapN} (${Math.round(r.trapShare * 100)}% of income, ${Math.round(r.trapShare / Math.max(0.001, 1 - r.trapShare) * 100)}% of the rest)  gap ${Math.round(r.longestGap)}s  pearls ${r.pearls} (banked ${r.banked} + coins ${r.fromCoins}, ${r.feats} feats)  nodes ${r.nodes.length}`);
      console.log(`         buys ${Object.entries(r.buys).map(([k, v]) => `${k}@${mm(v)}`).join(' ')}`);
    }
    if (res.length >= 2 && res[0].river > 0 && res[1].river >= 0) {
      console.log(`  run 2 River time = ${(res[1].river / res[0].river * 100).toFixed(0)}% of run 1 (target ≤ 40%)`);
    }
    const total = res.reduce((a, r) => a + (r.maw >= 0 ? r.maw : r.end), 0);
    const ended = res.some(r => r.maw >= 0);
    console.log(`  ${ended ? 'ENDING reached' : 'no ending'} after ${res.length} runs, ${(total / 3600).toFixed(2)} h of play (target skilled 2.5–3.5 h, casual 4–5 h)`);
  }
}
for (const [p, zs] of Object.entries(tally)) {
  console.log(`\ntrap income by zone, ${p}: ` + Object.entries(zs).map(([z, v]) => `${z} ${Math.round(100 * v.trap / Math.max(1, v.all - v.trap))}% of the rest`).join('  '));
}
fs.writeFileSync(path.join(outDir, 'campaign.json'), JSON.stringify(all, null, 1));
console.log(`\nraw output: ${outDir}`);
