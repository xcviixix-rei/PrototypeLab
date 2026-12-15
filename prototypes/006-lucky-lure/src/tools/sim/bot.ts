// Scripted players that drive the real Game through its public input API.
import { Game, type ShopEntry } from '../../src/sim/game';
import { Rng } from '../../src/sim/rng';

export interface Profile {
  name: string;
  /** Clicks per second spent rippling waiting bobbers. */
  cps: number;
  /** Seconds between seeing something and acting on it. */
  reaction: number;
  /** Std-dev of hook timing error, seconds. */
  hookSigma: number;
  /** Mean bias of the hook click relative to ring contact (positive = late). */
  hookBias: number;
  /** Chance to keep clicking through the ring start (a flinch). */
  flinchChance: number;
  /** Prefers big shadows when casting. */
  greedy: boolean;
  /** Reel: hold below / release above. */
  reelLow: number; reelHigh: number;
  /** How often the bot checks the shop, seconds. */
  shopEvery: number;
  buy: 'cheapest' | 'smart';
  /** Chance to click a passing gull. */
  gulls: number;
  /** Uses the Net when at least this many small shadows fit in it. */
  netMin: number;
}

export const PROFILES: Record<string, Profile> = {
  casual: { name: 'casual', cps: 3, reaction: 0.35, hookSigma: 0.1, hookBias: 0.03, flinchChance: 0.12, greedy: false, reelLow: 0.45, reelHigh: 0.7, shopEvery: 8, buy: 'cheapest', gulls: 0.5, netMin: 4 },
  skilled: { name: 'skilled', cps: 6, reaction: 0.18, hookSigma: 0.05, hookBias: 0.0, flinchChance: 0.03, greedy: true, reelLow: 0.5, reelHigh: 0.65, shopEvery: 3, buy: 'smart', gulls: 0.9, netMin: 3 },
};

export class Bot {
  private rng: Rng;
  private nextClick = 0;
  private plannedHook = new Map<number, number>();
  private castAt = new Map<number, number>();
  private nextShop = 0;
  private gullSeen = new Set<number>();
  private nextNet = 0;

  constructor(public game: Game, public p: Profile, seed: number) {
    this.rng = new Rng(seed);
  }

  private bossPlan = '';
  private bossHookAt = Infinity;

  tick() {
    const g = this.game;
    const now = g.now;

    // The Deepmaw's ring phases: hook each ring with the profile's timing error.
    if (g.boss && !g.reel) {
      const ring = g.bossRing();
      if (ring && ring.t0 !== Infinity) {
        const key = `${g.boss.attempts}:${g.boss.phase}:${g.boss.idx}`;
        if (key !== this.bossPlan) {
          this.bossPlan = key;
          this.bossHookAt = ring.t0 + Math.max(0.02, ring.ringTime + this.p.hookBias + this.rng.normal() * this.p.hookSigma);
        }
        if (now >= this.bossHookAt) { g.bossHook(); this.bossHookAt = Infinity; }
      }
      return;
    }

    if (g.reel) {
      const r = g.reel;
      if (!r.holding && r.needle < this.p.reelLow + this.rng.range(-0.05, 0.05)) g.pointerDown(0, -5);
      else if (r.holding && r.needle > this.p.reelHigh + this.rng.range(-0.05, 0.05)) g.pointerUp();
      return;
    }

    const mine = g.rods.filter(r => !r.crew);
    for (const rod of mine) {
      if (rod.state === 'bite') {
        if (!this.plannedHook.has(rod.index)) {
          const t = g.ringTime(rod) + this.p.reaction * 0 + this.p.hookBias + this.rng.normal() * this.p.hookSigma;
          this.plannedHook.set(rod.index, rod.ringT + Math.max(0.02, t));
          if (this.rng.chance(this.p.flinchChance)) g.pointerDown(rod.x, rod.z);
        }
        if (now >= this.plannedHook.get(rod.index)!) {
          g.pointerDown(rod.x, rod.z);
          this.plannedHook.set(rod.index, Infinity);
        }
      } else {
        this.plannedHook.delete(rod.index);
      }
    }

    // Cast ready rods after a reaction delay.
    for (const rod of mine) {
      if (rod.state !== 'ready') { this.castAt.delete(rod.index); continue; }
      if (!this.castAt.has(rod.index)) this.castAt.set(rod.index, now + this.p.reaction * this.rng.range(0.6, 1.4));
      if (now >= this.castAt.get(rod.index)!) {
        const target = this.pickShadow();
        g.selectedRod = rod.index;
        g.pointerDown(target.x, target.z);
        g.selectedRod = -1;
        this.castAt.delete(rod.index);
      }
    }

    // Ripple waiting bobbers.
    if (now >= this.nextClick) {
      // A hooked fish being reeled in comes first: it is the reveal the player is waiting for.
      const landing = mine.find(r => r.state === 'landing');
      const waiting = mine.filter(r => r.state === 'waiting');
      if (landing) g.pointerDown(landing.x + this.rng.range(-0.3, 0.3), landing.z + this.rng.range(-0.3, 0.3));
      else if (waiting.length) {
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
      // Skip unlocks that coins alone cannot buy (a crew hire needs a free rod first).
      const unlock = seen.filter(e => isUnlock(e.id) && !(e.id.startsWith('crew:') && e.desc.includes('needs a free rod'))).sort((a, b) => a.cost - b.cost)[0];
      if (unlock) {
        if (unlock.affordable) { g.buy(unlock.id); continue; }
        // New waters are worth saving for longer.
        const travel = unlock.id.startsWith('travel:');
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
  return id === 'slot' || id.startsWith('rod:') || id.startsWith('bait:') || id.startsWith('travel:') || id.startsWith('crew:') ||
    id === 'almanac' || id === 'net' || id === 'aquarium';
}

function cheapest(items: ShopEntry[]) {
  return items.slice().sort((a, b) => a.cost - b.cost)[0];
}

function smart(items: ShopEntry[]) {
  // Big unlocks first, then the best-value upgrade.
  const prio = (e: ShopEntry) =>
    e.id === 'slot' ? 0 : e.id.startsWith('rod:') ? 1 : e.id.startsWith('travel:') ? 2 : e.id.startsWith('bait:') ? 3 :
    e.id.startsWith('crew:') || e.id === 'net' || e.id === 'almanac' || e.id === 'aquarium' ? 3 :
    e.id === 'strongline' ? 4 : e.id === 'luckycharm' ? 5 : 6;
  return items.slice().sort((a, b) => prio(a) - prio(b) || a.cost - b.cost)[0];
}
