/**
 * Route bot: plays a room through the real sim from a plan (a kill order and the moves it may burn).
 * It proves a room can be cleared and finds fast routes; it is not a model of a human.
 */
import { ENEMIES } from '../src/data/enemies';
import { TUNING as T } from '../src/data/tuning';
import type { Level, MoveId, NavLink } from '../src/data/types';
import { IN, Sim } from '../src/sim/sim';
import type { Enemy } from '../src/sim/types';

export interface Plan { order: number[]; burns: MoveId[]; /** Always go for the nearest living enemy. */ nearest?: boolean; /** Trades up to this many hits instead of dodging warnings. */ trade?: number; /** Boss rooms: helpers to finish before going for the boss. */ farm?: number }
export interface BotRun {
  won: boolean; time: number; hearts: number; burns: number;
  kills: number[]; // spawn index of each required enemy, in kill order
  allKills: string[];
}

type Edge = NavLink | { from: string; to: string; kind: 'drop'; standX: number; dir: 1 | -1 };

function allEdges(level: Level): Edge[] {
  const out: Edge[] = [...level.links];
  for (const a of level.platforms) {
    for (const s of [-1, 1] as const) {
      const edge = s < 0 ? a.x0 : a.x1;
      for (const b of level.platforms) {
        if (b.y > a.y && edge + s * 20 >= b.x0 && edge + s * 20 <= b.x1) out.push({ from: a.id, to: b.id, kind: 'drop', standX: edge - s * 4, dir: s });
      }
    }
  }
  return out;
}

const burnFor: Record<string, MoveId> = { dash: 'jab', hjump: 'kick', pull: 'whip', swap: 'knife', swapkill: 'knife', blast: 'bomb', still: 'palm' };
const GIVERS = ['boxer', 'kicker', 'wrestler', 'chain', 'knifer', 'shield', 'bomber', 'monk'] as const;

function findPath(edges: Edge[], from: string, to: string, allowed: MoveId[]): Edge[] | null {
  if (from === to) return [];
  const seen = new Set([from]);
  const q: { id: string; path: Edge[] }[] = [{ id: from, path: [] }];
  while (q.length) {
    const c = q.shift()!;
    for (const e of edges) {
      if (e.from !== c.id || seen.has(e.to)) continue;
      const need = burnFor[e.kind];
      if (need && !allowed.includes(need)) continue;
      const path = [...c.path, e];
      if (e.to === to) return path;
      seen.add(e.to); q.push({ id: e.to, path });
    }
  }
  return null;
}

const reachOf = (m: MoveId | 'shove') => T[m].reach;

/** A bot that decides one input mask per call from the sim's current state (also driven from the page when testing). */
export function makeBot(sim: Sim, level: Level, plan: Plan): () => number {
  const edges = allEdges(level);
  let curPlat = level.start.plat;
  let airDir = 0;
  let airSwap: { startX: number; dir: 1 | -1; done: boolean } | null = null;
  const pitLevel = level.district !== 'D1';
  return decide;

  /** Out of the blast radius of any bomb that is not ours (and Bash it back if it lands right in front of us). */
  function bombDodge(): number | null {
    const p = sim.p;
    for (const b of sim.bombs) {
      if (b.mine) continue;
      const R = T.bomb.radius + 24;
      if (Math.abs(p.x - b.x) > R || Math.abs(p.y - b.y) > T.bomb.band) continue;
      const q = sim.plats[p.plat];
      if (p.slots[0]?.move === 'bash' && b.grounded && (b.x - p.x) * p.facing > 0 && (b.x - p.x) * p.facing < T.bash.returnReach - 14 && b.fuse > 36) return IN.HIT;
      const away = p.x >= b.x ? 1 : -1;
      const room = (d: number) => (d > 0 ? q.x1 - 10 - p.x : p.x - (q.x0 + 10));
      const need = (d: number) => (d === away ? R + 4 - Math.abs(p.x - b.x) : Math.abs(p.x - b.x) + R + 4);
      const dir = room(away) >= need(away) ? away : -away;
      return dir > 0 ? IN.R : IN.L;
    }
    return null;
  }

  /** Never walk into a beam that is on or about to be: wait at a distance (a Dash has BURN in its mask and goes through). */
  function decide(): number {
    const m = decideRaw();
    const fs = level.fences;
    if (!fs || (m & IN.BURN) || !(m & (IN.L | IN.R))) return m;
    const p = sim.p, dir = (m & IN.R) ? 1 : -1;
    for (let i = 0; i < fs.length; i++) {
      const f = fs[i], d = (f.x - p.x) * dir;
      if (sim.fenceLevel(i) > 0 && d > -4 && d < 30 && !level.links.some(l => (l.kind === 'dash' || l.kind === 'swap') && Math.abs(l.standX - f.x) < 40) && p.y >= f.y1 && p.y - T.playerH <= f.y0) return m & ~(IN.L | IN.R);
    }
    return m;
  }

  function decideRaw(): number {
    const p = sim.p;
    if (p.onGround) { curPlat = sim.plats[p.plat].id; }
    if (!p.onGround) {
      // Swap in mid-air over a gap: the enemy is left there to fall into the pit
      if (airSwap && !airSwap.done && (p.x - airSwap.startX) * airSwap.dir >= 70 && p.slots[0]?.move === 'knife') { airSwap.done = true; return IN.BURN | (airSwap.dir > 0 ? IN.R : IN.L); }
      return airDir > 0 ? IN.R : airDir < 0 ? IN.L : 0;
    }
    airDir = 0; airSwap = null;
    const dodge = bombDodge();
    if (dodge !== null) return dodge;
    const alive = sim.enemies.filter(e => e.state !== 'dead');
    const active = p.slots[0]?.move ?? null;
    const holds = (m: MoveId) => p.slots.some(s => s && s.move === m);
    const platOf = (e: Enemy) => sim.plats[e.plat].id;
    // target
    let target: Enemy | undefined;
    for (const idx of plan.order) {
      // an optional enemy named in the order (a move source) is fought once, not every time it respawns
      if (level.enemies[idx]?.optional && sim.order.some(o => o.k === 'k' && o.spawn === idx)) continue;
      target = alive.find(e => e.spawn === idx && (!e.optional || !!level.enemies[idx]?.optional));
      if (target) break;
    }
    if (plan.nearest) target = alive.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    const helperKills = sim.order.filter(o => o.k === 'k' && o.optional).length;
    if (level.boss && target && ENEMIES[target.kind].boss && helperKills < (plan.farm ?? 0)) {
      const hs = alive.filter(e => !ENEMIES[e.kind].boss).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
      if (hs[0]) target = hs[0];
    } else if (level.boss && target && ENEMIES[target.kind].boss && (!p.slots[0] || (ENEMIES[target.kind].parries && active === target.show && !(p.slots[1] && p.slots[1].move !== target.show)))) {
      const helpers = alive.filter(e => !ENEMIES[e.kind].boss).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
      if (helpers[0]) target = helpers[0];
    }
    if (!target) return 0;
    // a boss and no helper to take a move from yet: keep clear of him instead of walking into his attacks
    if (level.boss && ENEMIES[target.kind].boss && ((!p.slots[0] && helperKills < (plan.farm ?? 0)) || (ENEMIES[target.kind].parries && active === target.show && !(p.slots[1] && p.slots[1].move !== target.show))) && !alive.some(e => !ENEMIES[e.kind].boss)) {
      const q = sim.plats[p.plat], away = p.x >= target.x ? 1 : -1;
      if (Math.abs(p.x - target.x) < 330) { if ((away > 0 && p.x < q.x1 - 60) || (away < 0 && p.x > q.x0 + 60)) return away > 0 ? IN.R : IN.L; }
      else if (sim.startTick < 0) return IN.L;
    }
    // path and acquisition
    let path = findPath(edges, curPlat, platOf(target), plan.burns);
    if (!path) return 0;
    const needBurn = path.find(e => burnFor[e.kind]);
    if (needBurn) {
      const need = burnFor[needBurn.kind];
      if (!holds(need) && !(need === 'palm' && sim.stillT > 0)) {
        const giver = GIVERS.find(k => ENEMIES[k].move === need)!;
        const cands = alive.filter(e => e.kind === giver && findPath(edges, curPlat, platOf(e), []) !== null)
          .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
        if (!cands[0]) return 0; // wait for a respawn
        target = cands[0];
        path = findPath(edges, curPlat, platOf(target), []);
        if (!path) return 0;
      }
    }
    if (path.length > 0 && rangedHere(target)) return fight(target);
    if (path.length > 0) return nav(path[0]);
    return fight(target);

    /** Whip or Knife in hand and the target in line (even across a gap): shoot from the edge instead of crossing. */
    function rangedHere(t: Enemy): boolean {
      if (active !== 'whip' && active !== 'knife') return false;
      const dy = t.y - p.y;
      if (dy < -55 || dy > 40) return false;
      const q = sim.plats[p.plat];
      const xs = Math.min(q.x1 - 12, Math.max(q.x0 + 12, t.x));
      return Math.abs(t.x - xs) <= T[active].reach + ENEMIES[t.kind].halfW - 14;
    }

    function reserved(m: MoveId): boolean {
      return plan.burns.includes(m) && level.links.some(l => burnFor[l.kind] === m);
    }

    function nav(e: Edge): number {
      const dirBit = e.dir > 0 ? IN.R : IN.L;
      let standX = e.standX;
      let wait = false;
      const mov = e.kind !== 'drop' && (level.platforms.find(q => q.id === e.from)?.move || level.platforms.find(q => q.id === e.to)?.move);
      if (mov) {
        // a moving floor: stand at the live edge and go when the gap is right
        const fq = sim.plats.find(q => q.id === e.from)!, tq = sim.plats.find(q => q.id === e.to)!;
        standX = e.dir > 0 ? fq.x1 - 8 : fq.x0 + 8;
        const gap = e.dir > 0 ? tq.x0 - fq.x1 : fq.x0 - tq.x1;
        wait = gap > (e.kind === 'blast' ? 360 : 120);
      }
      const walkLike = e.kind === 'drop' || e.kind === 'walk' || e.kind === 'still' || e.kind === 'lift';
      const reached = walkLike ? (p.x - standX) * e.dir >= -5 : Math.abs(p.x - standX) <= 6;
      if (!reached) return p.x < standX ? IN.R : IN.L;
      if (wait) return 0;
      if (e.kind === 'lift') {
        // board when the lift is level with (or a little below) where we stand; step off when it is level with (or a little above) the far ledge
        const fq = sim.plats.find(q => q.id === e.from)!, tq = sim.plats.find(q => q.id === e.to)!;
        const ok = fq.lift ? fq.y <= tq.y + 1 && fq.y >= tq.y - 36 : tq.y >= fq.y - 1 && tq.y <= fq.y + 36;
        if (!ok) { if (!fq.lift && tq.y < fq.y - 1 && tq.y >= fq.y - 80) { airDir = e.dir; return IN.JUMP | dirBit; } return 0; } // the lift is already up: jump aboard
        airDir = e.dir; return dirBit;
      }
      airDir = e.dir;
      if (e.kind === 'jump') return IN.JUMP | dirBit;
      if (e.kind === 'drop' || e.kind === 'walk') return dirBit;
      if (e.kind === 'still') return sim.stillT > 0 ? dirBit : p.slots[0]?.move === 'palm' ? (IN.BURN | dirBit) : IN.SWAP; // Stillness first, then walk on
      const need = burnFor[e.kind];
      if (active !== need) return IN.SWAP;
      if (e.kind === 'swapkill') { airSwap = { startX: p.x, dir: e.dir, done: false }; return IN.JUMP | dirBit; }
      return IN.BURN | dirBit;
    }

    function fight(t: Enemy): number {
      const d = ENEMIES[t.kind];
      // slam when a crowd is on top of us
      if (plan.burns.includes('throw') && holds('throw')) {
        const near = alive.filter(e => Math.abs(e.x - p.x) <= T.slam.radius - 15 && Math.abs(e.y - p.y) <= T.slam.vertical);
        if (near.length >= 2) return active === 'throw' ? IN.BURN : IN.SWAP;
      }
      const dx = t.x - p.x, adx = Math.abs(dx), face: 1 | -1 = dx >= 0 ? 1 : -1;
      const q0 = sim.plats[p.plat];
      const shieldedNow = (e: Enemy) => !!ENEMIES[e.kind].shield && e.shieldOff <= 0 && (p.x - e.x) * e.facing > 0 && p.y > e.y - T.shield.above;
      // Charge: carry a crowd off the end of the roof
      if (plan.burns.includes('bash') && holds('bash')) {
        const edge = p.facing > 0 ? q0.x1 : q0.x0, de = (edge - p.x) * p.facing;
        const beyond = edge + p.facing * 30;
        const pit = !sim.plats.some(o => Math.abs(o.y - q0.y) < 40 && o.x0 <= beyond && o.x1 >= beyond);
        const n = alive.filter(e => !ENEMIES[e.kind].boss && e.state !== 'air' && (e.x - p.x) * p.facing > 10 && (e.x - p.x) * p.facing <= de + 40 && Math.abs(e.y - p.y) < 60).length;
        if (pit && de <= T.charge.dist - 25 && n >= 2 && (t.x - p.x) * p.facing > 0) return active === 'bash' ? (IN.BURN | (p.facing > 0 ? IN.R : IN.L)) : IN.SWAP;
      }
      // a bomb: toss it at a shield that is standing still (winding up or recovering), otherwise keep it for the blast jump
      if (active === 'bomb') {
        const dd = (t.x - p.x) * p.facing;
        if (d.shield && p.facing === face && dd >= 140 && dd <= 260 && (t.state === 'recover' || t.state === 'warn' || t.state === 'stun') && !reserved('bomb')) return IN.HIT;
        if (p.slots[1] || !reserved('bomb')) return IN.SWAP;
      }
      // a long dash must not carry us off the roof
      const dashRoom = face > 0 ? q0.x1 - p.x : p.x - q0.x0;
      // pull yourself to a far target (and stun it)
      if (pitLevel && plan.burns.includes('whip') && !reserved('whip') && holds('whip') && adx > 300 && adx < T.pull.range - 20 && Math.abs(t.y - p.y) < 60 && (!alive.some(e => e !== t && e.state !== 'air' && (e.x - p.x) * face > 12 && Math.hypot(e.x - p.x, e.y - p.y) < Math.hypot(t.x - p.x, t.y - p.y)))) {
        if (p.facing !== face) return face > 0 ? IN.R : IN.L;
        return active === 'whip' ? (IN.BURN | (face > 0 ? IN.R : IN.L)) : IN.SWAP;
      }
      // dash across a long empty stretch
      if (plan.burns.includes('jab') && holds('jab') && adx > 330 && (!pitLevel || dashRoom > 260) && !alive.some(e => e !== t && Math.abs(e.x - p.x) < 160)) return active === 'jab' ? (IN.BURN | (face > 0 ? IN.R : IN.L)) : IN.SWAP;
      const reach = reachOf(active ?? 'shove') + d.halfW - 10;
      if (pitLevel && sim.hitsTaken >= (plan.trade ?? 0)) {
        for (const pr of sim.projs) {
          if (pr.mine || Math.sign(pr.vx) !== Math.sign(p.x - pr.x) || Math.abs(p.x - pr.x) > 150 || pr.y < p.y - T.playerH || pr.y > p.y) continue;
          return IN.JUMP;
        }
      }
      // dodge a warning, unless we can interrupt it in time
      let hold = false;
      if (sim.hitsTaken >= (plan.trade ?? 0)) for (const e of alive) {
        if (e.state !== 'warn' && e.state !== 'strike') continue;
        const ed = sim.attackDef(e);
        const edx = e.x - p.x;
        const eff = ed.strike.reach + ed.strike.lunge * ed.strike.dur + 38;
        if (Math.abs(e.y - p.y) > 46 || Math.abs(edx) > eff + 70) continue;
        if (ed.lob) continue;
        if (e === t && ed.shield) continue; // run through it instead
        if (e === t && e.state === 'warn' && !ed.uninterruptible && !ENEMIES[e.kind].uninterruptible) {
          const mv = active ?? 'shove';
          const closing = (Math.max(0, adx - reach) / T.runSpeed) * 120 + (p.facing === face ? 0 : 2);
          const remain = sim.warnOf(e) * 120 - e.t;
          if (closing + T[mv].impact * 120 + 4 < remain) continue;
        }
        if (Math.abs(edx) > eff) { hold = true; continue; }
        const away = edx > 0 ? -1 : 1;
        const q = sim.plats[p.plat];
        const blocked = p.x + away * 36 < q.x0 + 16 || p.x + away * 36 > q.x1 - 16;
        if (blocked) { airDir = -away; return IN.JUMP | (away > 0 ? IN.R : IN.L); }
        return away > 0 ? IN.R : IN.L;
      }
      if (hold) return 0;
      // keep the Whip or Knife for the burn that crosses a pit: hit with the other move while it is held
      if (pitLevel && active && reserved(active) && (!p.slots[1] || !reserved(p.slots[1].move)) && !(active === 'whip' && rangedHere(t))) return IN.SWAP;
      if (shieldedNow(t)) return face > 0 ? IN.R : IN.L; // through to its back
      // The Old Master parries the move he is showing: hit with the other one, or wait for a different move
      if (d.parries && active && active === t.show) return p.slots[1] && p.slots[1].move !== t.show ? IN.SWAP : active === 'whip' || active === 'knife' ? IN.HIT : IN.BURN; // nothing else to hit with: spend it as a burn
      if (adx <= reach) {
        if (p.facing !== face) return face > 0 ? IN.R : IN.L;
        return IN.HIT;
      }
      const q = sim.plats[p.plat];
      if ((face > 0 && p.x >= q.x1 - 12) || (face < 0 && p.x <= q.x0 + 12)) return 0; // never walk off the roof towards a target across a gap
      return face > 0 ? IN.R : IN.L;
    }
  }
}

export function runPlan(level: Level, plan: Plan, maxSeconds = 70): BotRun {
  const sim = new Sim(level);
  const decide = makeBot(sim, level, plan);
  const steps = maxSeconds * 120;
  for (let i = 0; i < steps && sim.status === 'running'; i++) sim.step(decide());
  const req = sim.order.filter(o => o.k === 'k' && !o.optional).map(o => o.spawn);
  return {
    won: sim.status === 'won', time: sim.status === 'won' ? sim.time : Infinity, hearts: sim.p.hp, burns: sim.burns,
    kills: req, allKills: sim.order.filter(o => o.k === 'k').map(o => o.id),
  };
}
