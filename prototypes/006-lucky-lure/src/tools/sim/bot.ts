// Scripted players that drive the real Game through its public input API.
import { Game, type ShopEntry } from '../../src/sim/game';
import { Rng } from '../../src/sim/rng';
import { TUNING } from '../../src/data/tuning';

/** `--set traps.value=1,traps.catchTime=12` overrides TUNING numbers for one sim run (tuning experiments). */
export function applyOverrides(spec: string) {
  for (const kv of spec.split(',').filter(Boolean)) {
    const [path, v] = kv.split('=');
    const keys = path.split('.');
    let o: Record<string, unknown> = TUNING as unknown as Record<string, unknown>;
    for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>;
    o[keys[keys.length - 1]] = Number(v);
  }
}

export interface Profile {
  name: string;
  /** Clicks per second spent rippling waiting bobbers. */
  cps: number;
  /** Seconds between seeing something and acting on it. */
  reaction: number;
  /** Std-dev and mean of the error when aiming at the ring's tight point, seconds. */
  hookSigma: number; hookBias: number;
  /** Chance to just click a bite without aiming. */
  hasty: number;
  /** Prefers big shadows when casting. */
  greedy: boolean;
  /** Clicks per second in a big-fish fight. */
  fightCps: number;
  /** How often the bot checks the shop, seconds. */
  shopEvery: number;
  buy: 'cheapest' | 'smart';
  /** Chance to click a passing gull. */
  gulls: number;
  /** Uses the Net when at least this many small shadows fit in it. */
  netMin: number;
  /** Seconds a trap waits (full) before the bot clicks it: [min, max]. */
  trapDelay: [number, number];
  /** Idle: fishes with the rod only until Trap #1 is bought, then only hauls traps. */
  idle?: boolean;
}

export const PROFILES: Record<string, Profile> = {
  casual: { name: 'casual', cps: 3, reaction: 0.35, hookSigma: 0.1, hookBias: 0.03, hasty: 0.25, greedy: false, fightCps: 4, shopEvery: 8, buy: 'cheapest', gulls: 0.5, netMin: 4, trapDelay: [3, 15] },
  skilled: { name: 'skilled', cps: 6, reaction: 0.18, hookSigma: 0.05, hookBias: 0, hasty: 0.05, greedy: true, fightCps: 7, shopEvery: 3, buy: 'smart', gulls: 0.9, netMin: 3, trapDelay: [1, 3] },
  idle: { name: 'idle', cps: 3, reaction: 0.35, hookSigma: 0.1, hookBias: 0.03, hasty: 0.25, greedy: false, fightCps: 4, shopEvery: 8, buy: 'cheapest', gulls: 0, netMin: 99, trapDelay: [3, 15], idle: true },
};

export class Bot {
  private rng: Rng;
  private nextClick = 0;
  private castAt = new Map<number, number>();
  private nextShop = 0;
  private gullSeen = new Set<number>();
  private nextNet = 0;
  private trapAct = new Map<number, number>();

  constructor(public game: Game, public p: Profile, seed: number) {
    this.rng = new Rng(seed);
  }

  private nextPull = 0;
  private hookAt = new Map<number, number>();
  private pullKey = -1;
  private pullAt = 0;

  /** Aims a pull at the reel ring that opened at `ringT`; true when it is time to click. */
  private pullDue(ringT: number) {
    const g = this.game;
    if (this.pullKey !== ringT) {
      this.pullKey = ringT;
      const hasty = this.rng.chance(this.p.hasty);
      this.pullAt = ringT + Math.max(0.12, hasty ? 1 / this.p.fightCps : g.pullTime() / 2 + this.p.hookBias + this.rng.normal() * this.p.hookSigma);
    }
    return g.now >= this.pullAt;
  }

  tick() {
    const g = this.game;
    const now = g.now;

    // Big-fish fights and the Deepmaw: tap, after a reaction to each new thing.
    if (g.reel) { if (this.pullDue(g.rods[g.reel.rod].ringT)) g.reelNearest(); return; }
    if (g.boss) {
      const ring = g.bossRing();
      if (ring && now < ring.t0 + this.p.reaction) return;
      if (now >= this.nextPull) {
        g.reelNearest();
        this.nextPull = now + 1 / this.p.fightCps * this.rng.range(0.8, 1.2);
      }
      return;
    }

    this.traps();
    // The idle profile stops fishing once it owns a trap (it only plays the rod to afford Trap #1).
    if (this.p.idle && g.run.traps.length > 0) {
      if (now >= this.nextShop) { this.nextShop = now + this.p.shopEvery; this.shop(); }
      return;
    }

    const mine = g.rods;
    // Bites: aim at the first tight point that leaves time to react, or just click.
    for (const rod of mine) {
      if (rod.state !== 'bite') { this.hookAt.delete(rod.index); continue; }
      if (!this.hookAt.has(rod.index)) {
        const P = g.pulseTime(), at = P / 2 > this.p.reaction ? P / 2 : P * 1.5;
        const t = this.rng.chance(this.p.hasty) ? this.p.reaction + 0.05 : at + this.p.hookBias + this.rng.normal() * this.p.hookSigma;
        this.hookAt.set(rod.index, Math.max(0.26, t));
      }
      if (now - rod.ringT >= this.hookAt.get(rod.index)!) g.pointerDown(rod.x, rod.z);
    }

    // Cast ready rods after a reaction delay.
    for (const rod of mine) {
      if (rod.state !== 'ready') { this.castAt.delete(rod.index); continue; }
      if (!this.castAt.has(rod.index)) this.castAt.set(rod.index, now + this.p.reaction * this.rng.range(0.6, 1.4));
      if (now >= this.castAt.get(rod.index)!) {
        const target = this.pickShadow();
        g.pointerDown(target.x, target.z);
        this.castAt.delete(rod.index);
      }
    }

    // A hooked fish comes first: pull on the ring, and lure again once it is in.
    const landing = mine.find(r => r.state === 'landing');
    if (landing) { if (this.pullDue(landing.ringT)) g.pointerDown(landing.x, landing.z); }
    else if (now >= this.nextClick) {
      const waiting = mine.filter(r => r.state === 'waiting');
      if (waiting.length) {
        const r = waiting[Math.floor(this.rng.next() * waiting.length)];
        g.pointerDown(r.x + this.rng.range(-0.3, 0.3), r.z + this.rng.range(-0.3, 0.3));
      }
      this.nextClick = now + 1 / this.p.cps * this.rng.range(0.8, 1.2);
    }

    // Deep Sea: ping the sonar when little is visible.
    if (g.sonarReady() && g.shadows.filter(s => g.shadowVisible(s) && s.rod < 0).length < 6) g.pingSonar();

    // Gulls: click some of them, after a reaction delay.
    for (const f of g.flotsam) {
      if (this.gullSeen.has(-f.id)) continue;
      if (f.t < this.p.reaction * 2) continue;
      this.gullSeen.add(-f.id);
      if (this.rng.chance(this.p.gulls)) g.clickFlotsam(f.x, f.z);
    }
    for (const gull of g.gulls) {
      if (this.gullSeen.has(gull.id)) continue;
      if (gull.t < this.p.reaction * 2) continue;
      this.gullSeen.add(gull.id);
      if (this.rng.chance(this.p.gulls)) g.clickGull(gull.id);
    }
    // Keep Rare+ fish in the aquarium when offered.
    if (g.keepOffer && g.run.coins >= g.keepOffer.result.value && this.rng.chance(this.p.buy === 'smart' ? 1 : 0.5)) g.keepFish();
    // The Net: throw it at the densest cluster of small shadows.
    if (g.netReady() && now >= this.nextNet) {
      this.nextNet = now + 1;
      let best: { x: number; z: number } | null = null, bestN = 0;
      const small = g.shadows.filter(q => q.size === 'S' && q.rod < 0 && !q.fleeing && (q.kind === 'fish' || q.kind === 'lantern'));
      for (const c of small) {
        const n = small.filter(q => Math.hypot(q.x - c.x, q.z - c.z) <= 3).length;
        if (n > bestN) { bestN = n; best = c; }
      }
      if (best && bestN >= this.p.netMin) g.throwNet(best.x, best.z, 3);
    }

    if (now >= this.nextShop) {
      this.nextShop = now + this.p.shopEvery;
      this.shop();
    }
  }

  /** Hauls full traps after the profile's reaction time. */
  private traps() {
    const g = this.game;
    const [lo, hi] = this.p.trapDelay;
    g.run.traps.forEach((t, i) => {
      if (t.phase !== 'full') { this.trapAct.delete(i); return; }
      if (!this.trapAct.has(i)) this.trapAct.set(i, g.now + this.rng.range(lo, hi));
      if (g.now >= this.trapAct.get(i)! && g.trapClick(i)) this.trapAct.delete(i);
    });
  }

  private pickShadow() {
    const g = this.game;
    const o = { x: 0, z: -1.2 };
    const range = g.castRange();
    // Go for the Deepmaw whenever it can be fought and is in reach.
    const maw = g.shadows.find(s => s.kind === 'deepmaw' && !s.fleeing && s.rod < 0);
    if (maw && g.mawCatchable() && Math.hypot(maw.x - o.x, maw.z - o.z) < range && !g.rods.some(r => r.shadowId === maw.id)) return maw;
    const free = g.shadows.filter(s => s.rod < 0 && !s.fleeing && s.kind !== 'deepmaw' && g.shadowVisible(s) && Math.hypot(s.x - o.x, s.z - o.z) < range);
    if (!free.length) return { x: this.rng.range(-3, 3), z: -4 };
    if (this.p.greedy) {
      const rank = { S: 1, M: 2, L: 3, XL: 4 } as const;
      free.sort((a, b) => rank[b.size] - rank[a.size]);
      return free[0];
    }
    return free[Math.floor(this.rng.next() * free.length)];
  }

  private shop() {
    const g = this.game;
    for (let n = 0; n < 6; n++) {
      const seen = g.shop().filter(e => !e.owned && !(e.max !== undefined && (e.level ?? 0) >= e.max) && !(e.id.startsWith('travel:') && e.cost === 0));
      // Save up for the cheapest big unlock when it is within reach.
      const unlock = seen.filter(e => isUnlock(e.id)).sort((a, b) => a.cost - b.cost)[0];
      if (unlock) {
        if (unlock.affordable) { g.buy(unlock.id); continue; }
        // New waters are worth saving for longer.
        const travel = unlock.id.startsWith('travel:') || unlock.id === 'trap';
        const window = this.p.buy === 'smart' ? (travel ? 300 : 90) : (travel ? 600 : 180);
        const reach = g.incomePerSecond() * window >= unlock.cost - g.run.coins;
        if (reach) return;
      }
      const items = seen.filter(e => e.affordable && !isUnlock(e.id));
      if (!items.length) return;
      const pick = this.p.buy === 'cheapest' ? cheapest(items) : smart(items);
      if (!pick || !g.buy(pick.id)) return;
    }
  }
}

function isUnlock(id: string) {
  return id === 'trap' || id.startsWith('rod:') || id.startsWith('bait:') || id.startsWith('travel:') ||
    id === 'almanac' || id === 'net' || id === 'aquarium' || id === 'winch';
}

function cheapest(items: ShopEntry[]) {
  return items.slice().sort((a, b) => a.cost - b.cost)[0];
}

function smart(items: ShopEntry[]) {
  // Big unlocks first, then the best-value upgrade.
  const prio = (e: ShopEntry) =>
    e.id === 'trap' ? 0 : e.id.startsWith('rod:') ? 1 : e.id.startsWith('travel:') ? 2 : e.id.startsWith('bait:') ? 3 :
    e.id === 'net' || e.id === 'almanac' || e.id === 'aquarium' || e.id === 'winch' ? 3 :
    e.id === 'strongline' || e.id === 'soaktime' || e.id === 'biggerpots' ? 4 : e.id === 'luckycharm' || e.id === 'scentedpots' ? 5 : 6;
  return items.slice().sort((a, b) => prio(a) - prio(b) || a.cost - b.cost)[0];
}
