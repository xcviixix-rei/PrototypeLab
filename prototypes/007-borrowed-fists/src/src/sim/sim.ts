import { ENEMIES, MOVE_SOURCE, type EnemyDef } from '../data/enemies';
import { DT, HZ, PIT_Y, TUNING as T } from '../data/tuning';
import type { EnemyId, Level, MoveId, Platform } from '../data/types';
import type { TechId } from '../data/techniques';
import { IN, type Act, type Bomb, type Enemy, type EState, type OrderTok, type Player, type Proj, type SimEvent } from './types';

export { IN };
const tk = (s: number) => Math.max(1, Math.round(s * HZ));
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const BUF = tk(T.buffer);
/** What The Collector uses while he holds nothing of yours. */
const COLLECTOR_CYCLE: readonly MoveId[] = ['jab', 'whip', 'bash'];

export type Status = 'running' | 'won' | 'dead';

/**
 * Options that change the rules of one attempt. Every field is optional and the default is the campaign's behaviour, so a room played without
 * options (the campaign, ghosts, the route bot) is exactly what it was before. Used by the Gauntlet's boosts and the assist options.
 */
export interface SimOpts {
  /** Hearts at the start (carried over in the Gauntlet) and the maximum. */
  hp?: number; maxHp?: number;
  /** Assist: the base number of hearts (the larger of this and the normal base is used). */
  hearts?: number;
  /** Added to every enemy's health (Gauntlet laps). */
  enemyHp?: number;
  /** Extra uses a stolen move starts with, per move. */
  useBonus?: Partial<Record<MoveId, number>>;
  /** Start the room holding a Jab. */
  startJab?: boolean;
  /** A third move slot (Swap cycles active, held, third). */
  third?: boolean;
  /** The first burn of the room leaves the move with 1 use. */
  burnKeep?: boolean;
  /** Every 12th steal without being hit heals a heart. */
  stealHeal?: boolean;
  /** Steals made since the last hit (carried over by the Gauntlet). */
  streak?: number;
  /** A thrown enemy bounces once when it lands. */
  throwBounce?: boolean;
  /** Stuns from Pull, Slam and Charge last twice as long. */
  stunLong?: boolean;
}

/**
 * The whole fight. No DOM, no randomness: the same level and the same inputs always give the same attempt.
 * Steps at a fixed 120 Hz; `step(mask)` takes the keys of that step (see IN).
 */
export class Sim {
  readonly level: Level;
  /** Live platforms (a copy of the level's: moving floors change x0 and x1). */
  readonly plats: Platform[];
  bombs: Bomb[] = [];
  private movers: number[] = [];
  private offs: number[] = [];
  tick = 0;
  startTick = -1;
  endTick = -1;
  status: Status = 'running';
  freeze = 0;
  p: Player;
  enemies: Enemy[] = [];
  events: SimEvent[] = [];
  order: OrderTok[] = [];
  burns = 0;
  hitsTaken = 0;
  required = 0;
  inputs: number[] = [];
  projs: Proj[] = [];
  /** Counted per attempt; the page adds them to the saved deeds that unlock techniques. */
  stats = { shoves: 0, moveSwings: 0, refills: 0, pits: 0, air: 0, burnKills: 0, steal3: false };
  readonly tech: Record<TechId, boolean>;
  /** Stillness: ticks left (everything but you and the timer runs at T.still.rate of its speed), and the accumulator that decides which steps the world takes. */
  stillT = 0;
  private stillAcc = 0;
  /** True on the steps the world (enemies, knives, bombs, floors) moves: every step, except under Stillness. */
  private world = true;
  /** Ticks of the room timer that the world has lived through (equals the timer without Stillness). */
  private wClock = 0;
  private crumbles: { i: number; st: 0 | 1 | 2; t: number }[] = [];
  private lifts: number[] = [];
  private lastDash = false;
  private liftPh: number[] = [];
  private liftOff: number[] = [];
  private fenceSt: number[] = [];
  /** Per-move counters for the ending screen (hits and burns). */
  moveUse: Partial<Record<MoveId, number>> = {};

  private nextId = 1;
  private stealTicks: number[] = [];
  private bJump = 0; private bHit = 0; private bBurn = 0; private bSwap = 0;
  private respawns: { at: number; spawn: number; left: number }[] = [];
  private waveN = 0;

  readonly opts: SimOpts;
  /** Steals since the last hit (Gauntlet boost: every 12th heals). */
  streak = 0;
  private burnKept = false;

  constructor(level: Level, tech: readonly TechId[] = [], opts: SimOpts = {}) {
    this.level = level;
    this.opts = opts;
    this.streak = opts.streak ?? 0;
    this.tech = { followThrough: false, lightFeet: false, deepPockets: false, hotHands: false, ironShove: false, partingGift: false, pitBoss: false, juggler: false, quickSwap: false, emptyHands: false, thickSkin: false, oneTrick: false };
    for (const t of tech) this.tech[t] = true;
    if (this.tech.thickSkin && this.tech.oneTrick) this.tech.thickSkin = false; // they exclude each other
    this.plats = level.platforms.map(q => ({ ...q }));
    level.platforms.forEach((q, i) => { if (q.move) { this.movers.push(i); } if (q.crumble) this.crumbles.push({ i, st: 0, t: 0 }); if (q.lift) { this.lifts.push(i); this.liftPh[i] = q.lift.phase ?? 0; this.liftOff[i] = q.lift.amp * Math.sin(2 * Math.PI * this.liftPh[i]); this.plats[i].y = q.y + this.liftOff[i]; } this.offs.push(0); });
    this.fenceSt = (level.fences ?? []).map(() => 0);
    const sp = this.platIndex(level.start.plat);
    const q = this.plats[sp];
    this.p = {
      x: level.start.x, y: q.y, vx: 0, vy: 0, facing: 1, onGround: true, plat: sp, hp: opts.hp ?? Math.max(opts.hearts ?? 0, this.tech.thickSkin ? T.tech.thickHearts : T.hearts), maxHp: opts.maxHp ?? Math.max(opts.hearts ?? 0, this.tech.thickSkin ? T.tech.thickHearts : T.hearts), quick: false, fencePass: 0, third: null,
      invuln: 0, hurt: 0, coyote: 0, slots: [null, null], act: null, safeX: level.start.x, safeY: q.y, animT: 0, burnFx: 0, extraJump: 0, kickVx: 0, safePlat: sp, safeRel: level.start.x - q.x0,
    };
    if (opts.startJab) this.p.slots[0] = { move: 'jab', uses: Math.min(T.maxUses, this.baseUses() + (opts.useBonus?.jab ?? 0)) };
    level.enemies.forEach((s, i) => {
      const e = this.addEnemy(s.kind, s.x, this.platIndex(s.plat), i, !!s.optional, !!s.aggro, s.respawn ? s.respawn.times : 0, s.facing ?? -1);
      if (!s.optional) this.required++;
      return e;
    });
  }

  private baseUses(): number { return this.tech.thickSkin ? T.tech.thickUses : this.tech.oneTrick ? T.tech.oneUses : T.uses; }

  private platIndex(id: string) { return this.plats.findIndex(p => p.id === id); }

  private addEnemy(kind: EnemyId, x: number, plat: number, spawn: number, optional: boolean, aggro: boolean, respawnLeft: number, facing: 1 | -1 = -1): Enemy {
    const d = ENEMIES[kind];
    const e: Enemy = {
      id: this.nextId++, spawn, kind, x, y: this.plats[plat].y, vx: 0, vy: 0, facing, hp: d.hp + (this.opts.enemyHp ?? 0), maxHp: d.hp + (this.opts.enemyHp ?? 0), bounced: false,
      state: 'idle', t: 0, plat, optional, aggro, hitDone: false, thrown: false, thrownPaid: false, launched: false,
      hitSet: [], flash: 0, respawnLeft, dropsGiven: 0, stunT: 0, swapped: false, turnT: 0, hitsIn: 0, shieldOff: 0, blockT: 0,
      show: d.copies ? (kind === 'master' ? 'palm' : 'jab') : null, copy: d.copies ? (kind === 'master' ? 'palm' : 'jab') : null, lockT: 0,
      pair: this.level.enemies[spawn]?.pair ?? null, pi: 0, stolen: null, ci: 0,
    };
    if (e.pair) { e.show = e.pair[0]; e.copy = e.pair[0]; }
    if (kind === 'collector') { e.show = 'jab'; e.copy = 'jab'; }
    this.enemies.push(e);
    return e;
  }

  /** Seconds on the room timer (it starts on the first input). */
  get time(): number {
    if (this.startTick < 0) return 0;
    return ((this.endTick >= 0 ? this.endTick : this.tick) - this.startTick) / HZ;
  }

  /** Seconds of warning before the enemy's attack (the copied move's, stretched for The Old Master). */
  warnOf(e: Enemy): number { return this.attackDef(e).warn * (ENEMIES[e.kind].warnK ?? 1); }

  /** The attack an enemy is using now: its own, or (copying enemies) the enemy version of the move it copies. Everything about a warning, a strike, a knife or a bomb is read from this. */
  attackDef(e: Enemy): EnemyDef {
    const d = ENEMIES[e.kind];
    return d.copies && e.copy ? ENEMIES[MOVE_SOURCE[e.copy]] : d;
  }

  step(mask: number): void {
    if (this.status !== 'running') return;
    this.inputs.push(mask);
    this.tick++;
    if (this.startTick < 0 && mask !== 0) this.startTick = this.tick - 1;
    if (mask & IN.JUMP) this.bJump = BUF;
    if (mask & IN.HIT) this.bHit = BUF;
    if (mask & IN.BURN) this.bBurn = BUF;
    if (mask & IN.SWAP) this.bSwap = BUF;
    // Stillness: the world takes 3 of every 10 steps; the player, the timer and the hit-stop run as usual
    this.world = true;
    if (this.stillT > 0) { this.stillT--; this.stillAcc += T.still.rate; if (this.stillAcc >= 1) this.stillAcc -= 1; else this.world = false; }
    if (this.startTick >= 0 && this.world) this.wClock++;
    if (this.freeze > 0) { this.freeze--; return; }
    this.updatePlatforms();
    this.updatePlayer(mask);
    if (this.status !== 'running') return;
    if (this.startTick < 0) return; // nobody attacks before the first key
    if (this.world) {
      this.updateSchedule();
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.state !== 'dead') { const ox = e.x; this.updateEnemy(e); if (this.fenceSt.length) this.fenceEnemy(e, ox); } else e.t++;
      }
      this.updateProjs();
      this.updateBombs();
    }
    if (this.bJump > 0) this.bJump--;
    if (this.bHit > 0) this.bHit--;
    if (this.bBurn > 0) this.bBurn--;
    if (this.bSwap > 0) this.bSwap--;
    if (this.enemies.length > 24) this.enemies = this.enemies.filter(e => e.state !== 'dead' || e.t < 60);
  }

  /** Moving floors: x offset is a pure function of the ticks on the room timer. Whoever stands on a floor is carried by its movement. */
  private updatePlatforms() {
    if (!this.world || (!this.movers.length && !this.crumbles.length && !this.lifts.length && !this.fenceSt.length)) return;
    if (this.crumbles.length) this.updateCrumbles();
    if (this.lifts.length) this.updateLifts();
    if (this.fenceSt.length) this.updateFenceStates();
    if (!this.movers.length) return;
    const t = this.wClock;
    const p = this.p;
    for (const i of this.movers) {
      const m = this.level.platforms[i].move!;
      const off = m.amp * Math.sin((2 * Math.PI * t) / (m.period * HZ));
      const d = off - this.offs[i];
      if (d === 0) continue;
      this.offs[i] = off;
      const q = this.plats[i], b = this.level.platforms[i];
      q.x0 = b.x0 + off; q.x1 = b.x1 + off;
      if (p.onGround && p.plat === i && !(p.act && (p.act.type === 'dash' || p.act.type === 'pull'))) p.x += d;
      for (const e of this.enemies) if (e.plat === i && e.state !== 'air' && e.state !== 'dead') e.x += d;
      for (const b2 of this.bombs) if (b2.grounded && b2.plat === i) b2.x += d;
    }
  }

  /** The number of moves the boss has dropped so far: fences and lifts change pattern with it. */
  bossPhase(): number { let n = 0; for (const e of this.enemies) if (ENEMIES[e.kind].boss) n = Math.max(n, e.dropsGiven); return n; }

  private updateLifts() {
    const p = this.p, ph = this.bossPhase();
    if (this.startTick < 0) return; // lifts start with the first key
    for (const i of this.lifts) {
      const b = this.level.platforms[i], l = b.lift!, per = l.periods ? l.periods[Math.min(ph, l.periods.length - 1)] : l.period;
      this.liftPh[i] += 1 / (per * HZ);
      const off = l.amp * Math.sin(2 * Math.PI * this.liftPh[i]);
      const dy = off - this.liftOff[i];
      this.liftOff[i] = off;
      const q = this.plats[i]; q.y = b.y + off; q.dir = dy < -0.01 ? -1 : dy > 0.01 ? 1 : 0;
      if (p.onGround && p.plat === i && !(p.act && (p.act.type === 'dash' || p.act.type === 'pull'))) p.y += dy;
      for (const e of this.enemies) if (e.plat === i && e.state !== 'air' && e.state !== 'dead') e.y += dy;
      for (const b2 of this.bombs) if (b2.grounded && b2.plat === i) b2.y += dy;
    }
  }

  /** 0 off, 1 about to turn on (0.4 s warning), 2 on. */
  fenceLevel(i: number): number {
    const f = this.level.fences![i], ph = f.phases ? f.phases[Math.min(this.bossPhase(), f.phases.length - 1)] : f;
    if (!ph.period || !ph.on) return 2;
    const t = (this.wClock / HZ + (ph.offset ?? 0)) % ph.period, onAt = ph.period - ph.on;
    if (t >= onAt) return 2;
    return t >= onAt - T.fence.warn ? 1 : 0;
  }

  private updateFenceStates() {
    const fs = this.level.fences!;
    for (let i = 0; i < fs.length; i++) {
      const s = this.fenceLevel(i);
      if (s !== this.fenceSt[i]) { this.fenceSt[i] = s; this.events.push({ t: 'fence', id: fs[i].id, phase: s === 2 ? 'on' : s === 1 ? 'warn' : 'off', x: fs[i].x, y0: fs[i].y0, y1: fs[i].y1 }); }
    }
  }

  /** The player touches a beam: a heart, the active move, and a push back. Dash and Swap pass. */
  private fencePlayer(prevX: number, passing: boolean) {
    const p = this.p, fs = this.level.fences!;
    for (let i = 0; i < fs.length; i++) {
      const f = fs[i];
      if (this.fenceSt[i] === 0 || passing) continue;
      if (p.y < f.y1 || p.y - T.playerH > f.y0) continue; // above or below the beam
      const lo = Math.min(prevX, p.x) - T.playerHalfW * 0.4, hi = Math.max(prevX, p.x) + T.playerHalfW * 0.4;
      if (f.x < lo || f.x > hi) continue;
      const side: 1 | -1 = prevX < f.x ? -1 : prevX > f.x ? 1 : (p.facing > 0 ? -1 : 1);
      p.x = f.x + side * (T.playerHalfW + T.fence.push); p.vx = side * T.hurtKnock * 0.6;
      if (this.fenceSt[i] !== 2) continue; // only a beam that is on hurts; the warning one merely stops you
      this.events.push({ t: 'fence', id: f.id, phase: 'hit', x: f.x, y0: f.y0, y1: f.y1 });
      if (p.invuln <= 0 && this.status === 'running') {
        p.hp--; this.hitsTaken++; this.streak = 0; p.invuln = tk(T.invuln); p.hurt = tk(T.hurtStun); p.act = null;
        this.events.push({ t: 'playerHurt' });
        const lost = p.slots[0];
        if (lost) { this.dropActive(); this.events.push({ t: 'lose', move: lost.move, x: p.x, y: p.y - T.playerH }); }
        if (p.hp <= 0) this.playerDead();
      }
      return;
    }
  }

  /** Enemies do not walk through a beam that is on or warning; one thrown or knocked into it takes 2 damage. */
  private fenceEnemy(e: Enemy, ox: number) {
    if (e.state === 'dead') return;
    const fs = this.level.fences!;
    for (let i = 0; i < fs.length; i++) {
      if (this.fenceSt[i] === 0) continue;
      const f = fs[i];
      if ((ox - f.x) * (e.x - f.x) >= 0 && Math.abs(e.x - f.x) > 1) continue;
      if (e.y < f.y1 || e.y - ENEMIES[e.kind].height > f.y0) continue;
      if (e.state === 'air') { if (this.fenceSt[i] === 2 && !e.hitSet.includes(-1 - i)) { e.hitSet.push(-1 - i); this.events.push({ t: 'fence', id: f.id, phase: 'hit', x: f.x, y0: f.y0, y1: f.y1 }); this.damageEnemy(e, T.fence.dmg, 'fence'); } continue; }
      e.x = ox;
    }
  }

  /** Crumbling floors: shake as soon as the player stands on one, fall `shake` seconds later, come back `back` seconds after that (never while someone is in the way). Enemies on it fall with it. */
  private updateCrumbles() {
    const p = this.p;
    for (const c of this.crumbles) {
      const q = this.plats[c.i];
      if (c.st === 0) {
        if (p.onGround && p.plat === c.i) { c.st = 1; c.t = 0; this.events.push({ t: 'crumble', id: q.id, phase: 'shake', x0: q.x0, x1: q.x1, y: q.y }); }
      } else if (c.st === 1) {
        c.t++; q.shake = c.t / tk(T.crumble.shake);
        if (c.t >= tk(T.crumble.shake)) {
          c.st = 2; c.t = 0; q.gone = true; q.shake = 0; q.back = 0;
          if (p.onGround && p.plat === c.i) { p.onGround = false; p.plat = -1; p.coyote = 0; }
          for (const e of this.enemies) if (e.plat === c.i && e.state !== 'air' && e.state !== 'dead') { e.state = 'air'; e.t = 0; e.vx = 0; e.vy = 0; e.thrown = false; e.launched = true; e.hitSet = []; }
          for (const b of this.bombs) if (b.grounded && b.plat === c.i) { b.grounded = false; b.plat = -1; b.vx = 0; b.vy = 0; }
          this.events.push({ t: 'crumble', id: q.id, phase: 'fall', x0: q.x0, x1: q.x1, y: q.y });
        }
      } else {
        c.t++; q.back = Math.min(1, c.t / tk(T.crumble.back));
        if (c.t >= tk(T.crumble.back) && !this.occupied(q)) { c.st = 0; c.t = 0; q.gone = false; q.back = 0; this.events.push({ t: 'crumble', id: q.id, phase: 'back', x0: q.x0, x1: q.x1, y: q.y }); }
      }
    }
  }

  /** Is anyone's body where a floor would come back? */
  private occupied(q: Platform): boolean {
    const hit = (x: number, y: number, hw: number, h: number) => x + hw >= q.x0 && x - hw <= q.x1 && y >= q.y - 6 && y - h <= q.y + 14;
    if (hit(this.p.x, this.p.y, T.playerHalfW, T.playerH)) return true;
    for (const e of this.enemies) { if (e.state === 'dead') continue; const d = ENEMIES[e.kind]; if (hit(e.x, e.y, d.halfW, d.height)) return true; }
    return false;
  }

  // ------------------------------------------------------------------ player

  private landOn(prevY: number, x: number, y: number, vy: number): number {
    if (vy < 0) return -1;
    let best = -1, by = 1e9;
    for (let i = 0; i < this.plats.length; i++) {
      const q = this.plats[i];
      if (!q.gone && x >= q.x0 - 4 && x <= q.x1 + 4 && prevY <= q.y + 1 && y >= q.y && q.y < by) { best = i; by = q.y; }
    }
    return best;
  }

  private updatePlayer(mask: number) {
    const p = this.p;
    const fx0 = p.x;
    p.animT++;
    if (p.invuln > 0) p.invuln--;
    if (p.hurt > 0) p.hurt--;
    if (p.burnFx > 0) p.burnFx--;
    const dir = ((mask & IN.R) ? 1 : 0) - ((mask & IN.L) ? 1 : 0);

    if (this.bSwap > 0 && (!p.act || p.act.type === 'attack')) {
      this.bSwap = 0;
      if (!this.tech.oneTrick && this.opts.third && (p.slots[0] || p.slots[1] || p.third)) { const a = p.slots[0]; p.slots = [p.slots[1], p.third]; p.third = a; p.quick = this.tech.quickSwap; this.events.push({ t: 'swap' }); }
      else if (!this.tech.oneTrick && (p.slots[0] || p.slots[1])) { p.slots = [p.slots[1], p.slots[0]]; p.quick = this.tech.quickSwap; this.events.push({ t: 'swap' }); }
    }

    if (p.act) this.updateAct(dir);
    else if (p.hurt === 0) this.freeActions(dir);

    // horizontal
    const a = p.act;
    const flight = !!a && (a.type === 'dash' || a.type === 'pull');
    if (a && a.type === 'dash') { p.vx = a.dir * (T.dash.dist / T.dash.dur); p.vy = 0; }
    else if (a && a.type === 'pull') { p.vx = 0; p.vy = 0; }
    else if (a && a.type === 'slam') p.vx = 0;
    else if (a && a.type === 'charge') p.vx = a.dir * (T.charge.dist / T.charge.dur);
    else if (a) { if (p.onGround) p.vx = 0; }
    else if (p.hurt > 0) p.vx *= 0.9;
    else { p.vx = dir * T.runSpeed * (this.tech.emptyHands && !p.slots[0] && !p.slots[1] ? T.tech.emptyRun : 1) + (p.onGround ? 0 : p.kickVx); if (dir !== 0) p.facing = dir as 1 | -1; }

    // vertical + integrate
    const prevY = p.y;
    if (!flight) {
      if (a && a.type === 'slam') p.vy = T.slam.fallV; else p.vy += T.gravity * DT;
    }
    if (p.onGround && !flight) { p.vy = 0; } 
    const w = this.level.width;
    p.x = clamp(p.x + p.vx * DT, 14, w - 14);
    if (!p.onGround || flight) p.y += p.vy * DT;
    // a hit near an edge must not knock you into the pit
    if (p.onGround && p.hurt > 0) { const q = this.plats[p.plat]; p.x = clamp(p.x, q.x0 + 2, q.x1 - 2); }
    if (a && a.type === 'charge') {
      if (p.onGround) { const q = this.plats[p.plat]; p.x = clamp(p.x, q.x0 + 6, q.x1 - 6); }
      this.chargePush(a.dir);
    }
    if (this.level.lows) for (const lw of this.level.lows) if (p.x >= lw.x0 && p.x <= lw.x1 && p.y - T.playerH < lw.y) { p.y = lw.y + T.playerH; if (p.vy < 0) p.vy = 0; }

    if (p.onGround) {
      const q = this.plats[p.plat];
      if (p.x < q.x0 - 4 || p.x > q.x1 + 4) { p.onGround = false; p.plat = -1; p.coyote = tk(T.coyote); }
      else if (!(a && a.type === 'dash') && !q.crumble && !q.lift) {
        p.safeX = clamp(p.x, q.x0 + 24, Math.max(q.x0 + 24, q.x1 - 24)); p.safeY = q.y; p.safePlat = p.plat; p.safeRel = p.safeX - q.x0;
      }
    }
    if (!p.onGround && !(a && a.type === 'pull')) {
      if (p.coyote > 0) p.coyote--;
      const li = this.landOn(prevY, p.x, p.y, p.vy);
      if (li >= 0) {
        const hard = p.vy > 300;
        p.y = this.plats[li].y; p.vy = 0; p.onGround = true; p.plat = li; p.coyote = 0; p.extraJump = 0; p.kickVx = 0;
        if (hard) this.events.push({ t: 'land' });
        if (a && a.type === 'slam') this.slamArea(true);
      } else if (p.y > PIT_Y) this.playerFell();
    }
    if (this.fenceSt.length && this.status === 'running') {
      const dashing = !!(p.act && p.act.type === 'dash');
      if (this.lastDash && !dashing) { // a dash ends clear of every beam, on the side it was heading for
        for (const f of this.level.fences!) if (Math.abs(p.x - f.x) < T.playerHalfW + T.fence.push && p.y >= f.y1 && p.y - T.playerH <= f.y0) p.x = f.x + (p.facing > 0 ? 1 : -1) * (T.playerHalfW + T.fence.push + 2);
      }
      this.fencePlayer(fx0, dashing || p.fencePass > 0 || this.lastDash);
      this.lastDash = dashing;
      if (p.fencePass > 0) p.fencePass--;
    }
  }

  private freeActions(dir: number) {
    const p = this.p;
    if (this.bBurn > 0) {
      this.bBurn = 0;
      if (p.slots[0]) {
        if (this.burnRefused(dir)) this.events.push({ t: 'refuse', move: p.slots[0].move });
        else { this.doBurn(dir); return; }
      }
    }
    if (this.bHit > 0) { this.bHit = 0; this.startAttack(); return; }
    if (this.bJump > 0 && (p.onGround || p.coyote > 0 || p.extraJump > 0)) {
      if (!p.onGround && p.coyote <= 0) p.extraJump--;
      this.bJump = 0; p.vy = -T.jumpV; p.onGround = false; p.plat = -1; p.coyote = 0;
      this.events.push({ t: 'jump' });
    }
  }

  private spend(): { move: MoveId | 'shove'; last: boolean } {
    const p = this.p, s = p.slots[0];
    if (!s) return { move: 'shove', last: false };
    s.uses--;
    const last = s.uses <= 0;
    if (last) this.dropActive();
    return { move: s.move, last };
  }

  /** Active slot became empty: the held move steps up. */
  private dropActive() {
    const p = this.p;
    p.slots = [p.slots[1], p.third]; p.third = null;
  }

  private startAttack() {
    const p = this.p;
    const { move, last } = this.spend();
    const c = T[move];
    const slow = move === 'shove' && this.tech.ironShove ? 1.3 : 1;
    if (move === 'shove') this.stats.shoves++; else this.stats.moveSwings++;
    const dur = tk(c.dur * slow);
    const impact = p.quick ? 1 : tk(c.impact * slow);
    p.quick = false;
    const parry = move === 'shove' ? false : this.onUse(move, dur);
    p.act = { type: 'attack', move, t: 0, dur, impact, done: false, dir: p.facing, last, parry };
    if (move !== 'shove') this.moveUse[move] = (this.moveUse[move] ?? 0) + 1;
    this.events.push({ t: 'swing', move });
  }

  /**
   * A move is used (a hit or a burn; a shove is not). Copying enemies pick it up: the Mimic shows it and keeps showing it until the action ends; The Old Master
   * shows it from now on. Returns true if The Old Master was showing this same move when it began, so it does nothing to him.
   */
  private onUse(move: MoveId, dur: number): boolean {
    let parry = false;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const d = ENEMIES[e.kind];
      if (!d.copies) continue;
      const attacking = e.state === 'warn' || e.state === 'strike';
      if (d.parries) { if (e.show === move) parry = true; e.show = move; if (!attacking) e.copy = move; }
      else if (e.kind === 'mimic' && !attacking) { e.show = move; e.copy = move; e.lockT = Math.max(e.lockT, dur); }
    }
    return parry;
  }

  /** Copying enemies follow what they are meant to show: the Mimic your active move (unless it is locked or attacking), the Master the move he last picked up. */
  private syncCopy(e: Enemy) {
    if (e.state === 'warn' || e.state === 'strike') return;
    if (e.kind === 'mimic') { if (e.lockT > 0) e.lockT--; else e.show = this.p.slots[0]?.move ?? 'jab'; }
    else if (e.pair) e.show = e.pair[e.pi];
    else if (e.kind === 'collector') e.show = e.stolen ? e.stolen.move : COLLECTOR_CYCLE[e.ci % COLLECTOR_CYCLE.length];
    e.copy = e.show;
  }

  private burnFace(dir: number): 1 | -1 { return dir !== 0 ? (dir as 1 | -1) : this.p.facing; }

  /** Pull and Swap need an enemy in front; with none the burn is refused and the move is kept. */
  private burnRefused(dir: number): boolean {
    const m = this.p.slots[0]?.move;
    return (m === 'whip' || m === 'knife') && !this.burnTarget(m === 'whip' ? T.pull.range : T.swap.range, this.burnFace(dir));
  }

  /** The nearest living enemy the player faces within `range`. Airborne enemies cannot be targeted. */
  private burnTarget(range: number, face: 1 | -1): Enemy | null {
    const p = this.p;
    let best: Enemy | null = null, bd = 1e9;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.state === 'air') continue;
      if ((e.x - p.x) * face < 12) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > range || d >= bd) continue;
      bd = d; best = e;
    }
    return best;
  }

  private doBurn(dir: number) {
    const p = this.p;
    const s = p.slots[0]!;
    const move = s.move;
    this.moveUse[move] = (this.moveUse[move] ?? 0) + 1;
    const face = this.burnFace(dir);
    const tgt = move === 'whip' ? this.burnTarget(T.pull.range, face) : move === 'knife' ? this.burnTarget(T.swap.range, face) : null;
    if (this.opts.burnKeep && !this.burnKept && !this.tech.oneTrick) { this.burnKept = true; s.uses = 1; this.events.push({ t: 'note', text: '1 USE KEPT' }); }
    else { p.slots[0] = null; this.dropActive(); }
    const parry = this.onUse(move, tk(0.4));
    this.burns++;
    this.order.push({ k: 'b', id: move, spawn: -1, optional: false });
    this.events.push({ t: 'burn', move });
    if (dir !== 0) p.facing = face;
    const sx = p.x, sy = p.y;
    if (move === 'jab') {
      p.act = { type: 'dash', move: null, t: 0, dur: tk(T.dash.dur), impact: 0, done: true, dir: p.facing };
      p.onGround = false; p.plat = -1; p.coyote = 0;
    } else if (move === 'kick') {
      p.vy = -Math.sqrt(2 * T.gravity * T.hjump.height); p.onGround = false; p.plat = -1; p.coyote = 0; p.burnFx = tk(0.25);
    } else if (move === 'whip') {
      if (tgt) this.startPull(tgt, face);
    } else if (move === 'knife') {
      if (tgt) this.swapPlaces(tgt);
    } else if (move === 'bash') {
      p.act = { type: 'charge', move: null, t: 0, dur: tk(T.charge.dur), impact: 0, done: true, dir: p.facing };
      this.events.push({ t: 'charge' });
    } else if (move === 'bomb') {
      p.vy = -Math.sqrt(2 * T.gravity * T.blast.height); p.onGround = false; p.plat = -1; p.coyote = 0; p.burnFx = tk(0.3); p.kickVx = p.facing * T.blast.forward;
      this.explodeAt(sx, sy, T.blast.radius, T.blast.dmg, true, 'blast', parry);
    } else if (move === 'palm') {
      this.stillT = tk(T.still.dur);
      this.events.push({ t: 'stillness' });
    } else {
      if (p.onGround) p.act = { type: 'stomp', move: null, t: 0, dur: tk(T.slam.dur), impact: tk(T.slam.impact), done: false, dir: p.facing, parry };
      else { p.act = { type: 'slam', move: null, t: 0, dur: 9999, impact: 0, done: true, dir: p.facing, parry }; }
    }
    if (this.tech.lightFeet) p.extraJump = 1;
    if (this.tech.partingGift) {
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        if (Math.abs(e.x - sx) <= 60 && Math.abs(e.y - sy) <= 70) this.damageEnemy(e, 1, 'gift');
      }
    }
  }

  /** Pull: fly in a straight line to a spot beside the target, on its platform, and stun it. Immune while flying. */
  private startPull(t: Enemy, face: 1 | -1) {
    const p = this.p, q = this.plats[t.plat], d = ENEMIES[t.kind];
    const side = p.x <= t.x ? -1 : 1;
    const tx = clamp(t.x + side * (d.halfW + T.playerHalfW + T.pull.gap), q.x0 + 14, q.x1 - 14), ty = q.y;
    const dist = Math.hypot(tx - p.x, ty - p.y);
    const dur = Math.max(6, Math.round(dist / T.pull.speed * HZ));
    p.act = { type: 'pull', move: null, t: 0, dur, impact: 0, done: true, dir: face, sx: p.x, sy: p.y, tx, ty, tp: t.plat };
    p.onGround = false; p.plat = -1; p.coyote = 0; p.vx = 0; p.vy = 0;
    t.state = 'stun'; t.t = 0; t.stunT = dur + tk(T.pull.stun * (this.opts.stunLong ? 2 : 1)); t.hitDone = true;
    this.events.push({ t: 'pull', x1: p.x, y1: p.y - 45, x2: tx, y2: ty - 45 });
  }

  /** Swap: trade places. The enemy lands where you stood; if you were in the air it is left there to fall (over a pit that finishes it). */
  private swapPlaces(t: Enemy) {
    const p = this.p;
    let px = p.x, py = p.y, pplat = p.plat, grounded = p.onGround;
    if (!grounded && ENEMIES[t.kind].boss) { px = p.safeX; py = p.safeY; pplat = this.plats.findIndex(q => q.y === p.safeY && px >= q.x0 - 4 && px <= q.x1 + 4); if (pplat < 0) pplat = 0; grounded = true; }
    const tq = this.plats[t.plat];
    const ex = t.x;
    this.events.push({ t: 'swapPlaces', x1: p.x, y1: p.y - 45, x2: ex, y2: tq.y - 45 });
    p.fencePass = 2;
    p.x = ex; p.y = tq.y; p.plat = t.plat; p.onGround = true; p.vx = 0; p.vy = 0; p.coyote = 0; p.act = null;
    p.invuln = Math.max(p.invuln, tk(T.swap.invuln));
    t.swapped = true; t.hitDone = true; t.thrown = false; t.hitSet = [];
    if (grounded) {
      const q = this.plats[pplat];
      t.x = clamp(px, q.x0 + 14, q.x1 - 14); t.y = q.y; t.plat = pplat; t.launched = true; t.vx = 0; t.vy = 0;
      this.setState(t, 'recover');
    } else {
      t.x = px; t.y = py; t.vx = 0; t.vy = 0; t.launched = true;
      this.setState(t, 'air');
    }
  }

  private updateAct(dir: number) {
    const p = this.p, a = p.act as Act;
    a.t++;
    if (a.type === 'attack') {
      if (!a.done && a.t >= a.impact) { a.done = true; this.resolveAttack(a.move as MoveId | 'shove', !!a.last, !!a.parry); }
      if (a.done && a.t >= a.impact && this.bBurn > 0 && p.slots[0]) {
        this.bBurn = 0;
        if (this.burnRefused(dir)) this.events.push({ t: 'refuse', move: p.slots[0].move });
        else { p.act = null; this.doBurn(dir); return; }
      }
      if (a.t >= a.dur) p.act = null;
    } else if (a.type === 'dash') {
      if (a.t >= a.dur) { p.act = null; p.vx = 0; }
    } else if (a.type === 'charge') {
      if (a.t >= a.dur) { p.act = null; p.vx = 0; }
    } else if (a.type === 'stomp') {
      if (!a.done && a.t >= a.impact) { a.done = true; this.slamArea(false); }
      if (a.t >= a.dur) p.act = null;
    } else if (a.type === 'pull') {
      const k = Math.min(1, a.t / a.dur);
      p.x = a.sx! + (a.tx! - a.sx!) * k; p.y = a.sy! + (a.ty! - a.sy!) * k;
      if (a.t >= a.dur) {
        p.x = a.tx!; p.y = a.ty!; p.onGround = true; p.plat = a.tp!; p.vx = 0; p.vy = 0; p.coyote = 0; p.act = null; p.facing = a.dir;
      }
    }
  }

  private slamArea(landed: boolean) {
    const p = this.p;
    const parry = !!p.act?.parry;
    this.events.push({ t: 'slam', x: p.x, y: p.y });
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (Math.abs(e.x - p.x) <= T.slam.radius && Math.abs(e.y - p.y) <= T.slam.vertical) {
        this.damageEnemy(e, T.slam.dmg, 'slam', undefined, parry);
        const st = e.state as EState;
        if (st !== 'dead' && st !== 'air') { e.state = 'stun'; e.t = 0; e.hitDone = true; e.stunT = this.opts.stunLong ? tk(T.slam.stun * 2) : 0; }
      }
    }
    if (landed) p.act = { type: 'stomp', move: null, t: 0, dur: tk(0.18), impact: 9999, done: true, dir: p.facing };
  }

  private frontTarget(reach: number): Enemy | null {
    const p = this.p;
    let best: Enemy | null = null, bd = 1e9;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const d = ENEMIES[e.kind];
      const dx = (e.x - p.x) * p.facing;
      if (dx < -10 || dx > reach + d.halfW) continue;
      if (e.y - d.height > p.y || e.y < p.y - T.playerH) continue;
      if (dx < bd) { bd = dx; best = e; }
    }
    return best;
  }

  private resolveAttack(move: MoveId | 'shove', last: boolean, parry: boolean) {
    const p = this.p;
    const c = T[move];
    const bonus = last && this.tech.followThrough ? 1 : 0;
    if (move === 'knife') {
      this.projs.push({ id: this.nextId++, x: p.x + p.facing * 18, y: p.y - T.knife.y, vx: p.facing * T.knife.speed, left: T.knife.range, mine: true, owner: 0, dmg: T.knife.dmg + bonus, hit: [], parry });
      return;
    }
    if (move === 'bomb') {
      const q = p.onGround ? this.plats[p.plat] : null;
      const tx = q ? clamp(p.x + p.facing * T.bomb.toss, q.x0 + 10, q.x1 - 10) : p.x + p.facing * T.bomb.toss;
      this.lobBomb(p.x + p.facing * 10, p.y - 60, tx, p.onGround ? p.y : p.safeY, true, T.bomb.flight, T.bomb.fuse, T.bomb.dmg, 0, parry);
      return;
    }
    if (move === 'palm') {
      // everyone in a line in front of you, once
      this.events.push({ t: 'wave', x: p.x + p.facing * 14, y: p.y - 50, dir: p.facing, reach: T.palm.reach, mine: true });
      const hits = this.enemies.filter(e => {
        if (e.state === 'dead') return false;
        const d = ENEMIES[e.kind], dx = (e.x - p.x) * p.facing;
        return dx >= -10 && dx <= T.palm.reach + d.halfW && e.y - d.height <= p.y && e.y >= p.y - T.playerH;
      });
      if (!hits.length) this.events.push({ t: 'whiff', move });
      for (const e of hits) this.damageEnemy(e, T.palm.dmg + bonus, 'palm', { x: p.x, y: p.y }, parry);
      return;
    }
    const returned = move === 'bash' ? this.bashReturn() : false;
    const t = this.frontTarget(c.reach);
    if (!t) { if (!returned) this.events.push({ t: 'whiff', move }); return; }
    const d = ENEMIES[t.kind];
    if (move === 'throw') {
      this.events.push({ t: 'hit', x: t.x, y: t.y - d.height / 2, dmg: 0, move });
      if (d.heavy) { this.damageEnemy(t, T.throw.dmg + bonus, move, { x: p.x, y: p.y }, parry); return; }
      t.state = 'air'; t.t = 0; t.thrown = true; t.thrownPaid = false; t.hitSet = [t.id]; t.launched = false;
      t.vx = p.facing * T.throw.vx; t.vy = -T.throw.vy; t.facing = p.facing; t.hitDone = true;
      return;
    }
    if (move === 'whip') this.events.push({ t: 'lash', x: t.x, y: t.y - d.height / 2 });
    const dmg = (move === 'shove' && this.tech.ironShove ? 2 : c.dmg) + bonus;
    const ok = this.damageEnemy(t, dmg, move, { x: p.x, y: p.y }, parry);
    if (move === 'bash' && ok && t.state !== 'dead' && !d.heavy) {
      t.state = 'air'; t.t = 0; t.launched = true; t.thrown = false; t.vx = p.facing * T.bash.knockV; t.vy = -T.bash.knockUp;
    }
    if (move === 'kick' && ok && t.state !== 'dead' && !d.heavy) {
      t.state = 'air'; t.t = 0; t.launched = true; t.thrown = false; t.vx = p.facing * T.kick.airVx; t.vy = -T.kick.airV;
    }
  }

  private hitPlayer(srcX: number, by?: Enemy): boolean {
    const p = this.p;
    if (p.invuln > 0 || (p.act && (p.act.type === 'dash' || p.act.type === 'pull' || p.act.type === 'charge')) || this.status !== 'running') return false;
    p.hp--; this.hitsTaken++; this.streak = 0;
    p.invuln = tk(T.invuln); p.hurt = tk(T.hurtStun); p.act = null;
    p.vx = (p.x < srcX ? -1 : 1) * T.hurtKnock;
    this.events.push({ t: 'playerHurt' });
    // an enemy hit knocks the active move out of your hands; the held one steps up
    const lost = p.slots[0];
    if (lost) {
      this.dropActive(); this.events.push({ t: 'lose', move: lost.move, x: p.x, y: p.y - T.playerH });
      // The Collector keeps what he knocks out of your hands: it hangs over his head until you land a hit on him
      if (by && by.kind === 'collector' && !by.stolen) { by.stolen = { move: lost.move, uses: lost.uses }; by.show = lost.move; by.copy = lost.move; }
    }
    this.freeze = Math.max(this.freeze, 6);
    if (p.hp <= 0) this.playerDead();
    return true;
  }

  private playerDead() { this.status = 'dead'; this.endTick = this.tick; this.events.push({ t: 'dead' }); }

  private playerFell() {
    const p = this.p;
    this.events.push({ t: 'pit', who: 'player', x: p.x });
    p.hp--; this.hitsTaken++; this.streak = 0;
    if (p.hp <= 0) { this.playerDead(); return; }
    p.kickVx = 0;
    if (p.safePlat >= 0 && this.level.platforms[p.safePlat].move) { const q = this.plats[p.safePlat]; p.x = q.x0 + p.safeRel; p.safeX = p.x; } else p.x = p.safeX;
    p.y = p.safeY; p.vx = 0; p.vy = 0; p.onGround = true; p.act = null; p.hurt = 0;
    p.plat = this.plats.findIndex(q => !q.gone && q.y === p.safeY && p.x >= q.x0 - 4 && p.x <= q.x1 + 4);
    if (p.plat < 0) p.plat = 0;
    p.invuln = tk(T.pitInvuln);
  }

  // ------------------------------------------------------------------ stealing

  giveMove(move: MoveId, drop: boolean, x: number, y: number, pit = false, exact?: number) {
    const p = this.p;
    let uses: number = exact ?? (this.baseUses() + (this.opts.useBonus?.[move] ?? 0));
    if (!drop) {
      if (this.tech.hotHands && this.stealTicks.length && this.tick - this.stealTicks[this.stealTicks.length - 1] <= tk(1)) uses++;
      if (pit && this.tech.pitBoss) uses++;
      this.stealTicks.push(this.tick);
      if (this.opts.stealHeal && ++this.streak >= 12) { this.streak = 0; if (p.hp < p.maxHp) { p.hp++; this.events.push({ t: 'note', text: '+1 HEART' }); } }
      const n = this.stealTicks.length;
      if (n >= 3 && this.tick - this.stealTicks[n - 3] <= tk(3)) this.stats.steal3 = true;
    }
    const all = [p.slots[0], p.slots[1], p.third];
    const have = all.findIndex(s => s && s.move === move);
    let refill = false;
    if (have >= 0) { refill = true; if (this.tech.deepPockets) uses++; }
    uses = Math.min(T.maxUses, uses);
    if (have >= 0) all[have]!.uses = uses;
    else if (this.tech.oneTrick) { p.slots[0] = { move, uses }; p.slots[1] = null; }
    else if (!p.slots[0]) p.slots[0] = { move, uses };
    else if (!p.slots[1]) p.slots[1] = { move, uses };
    else if (this.opts.third && !p.third) p.third = { move, uses };
    else p.slots[0] = { move, uses };
    if (refill && !drop) this.stats.refills++;
    this.events.push({ t: 'steal', move, x, y, refill, drop });
  }

  // ------------------------------------------------------------------ enemies

  /** Is a hit from (src) stopped by this enemy's shield? Not from behind, not from clearly above, not once knocked aside. */
  private shielded(e: Enemy, d: EnemyDef, src: { x: number; y: number }): boolean {
    if (!d.shield || e.shieldOff > 0 || e.state === 'air' || e.state === 'dead') return false;
    if ((src.x - e.x) * e.facing <= 0) return false;
    return src.y > e.y - T.shield.above;
  }

  private blockHit(e: Enemy, d: EnemyDef, move: string) {
    e.blockT = tk(0.3);
    this.freeze = Math.max(this.freeze, tk(T.hitStop));
    const shove = move === 'shove';
    if (shove) {
      // a shove knocks the shield aside for a moment, so empty hands are never stuck (Iron Shove is slower, so the window grows with it)
      e.shieldOff = tk(T.shield.aside * (this.tech.ironShove ? 1.3 : 1));
      if (!d.uninterruptible && e.state !== 'strike' && e.state !== 'air' && e.state !== 'stun') { e.state = 'hurt'; e.t = 0; e.vx = -e.facing * 40; }
    }
    this.events.push({ t: 'block', x: e.x + e.facing * (d.halfW + 6), y: e.y - 60, move, why: shove ? 'aside' : 'front' });
  }

  private damageEnemy(e: Enemy, dmg: number, move: string, src?: { x: number; y: number }, parry = false): boolean {
    if (e.state === 'dead') return false;
    const d = ENEMIES[e.kind];
    if (parry && d.parries) { this.events.push({ t: 'parry', x: e.x, y: e.y - d.height * 0.6 }); this.freeze = Math.max(this.freeze, tk(T.hitStop));
      // a parry is answered at once: the next warning starts now and is shorter, so repeating a move is punished
      if (d.parryWarn && (e.state === 'idle' || e.state === 'approach' || e.state === 'recover')) { this.setState(e, 'warn'); e.t = tk(this.warnOf(e) * d.parryWarn); this.events.push({ t: 'warn', kind: e.kind, x: e.x, y: e.y }); }
      return false; }
    if (src && d.shield && this.shielded(e, d, src)) { this.blockHit(e, d, move); return false; }
    if (e.stolen && dmg > 0 && move !== 'fence') { const s = e.stolen; e.stolen = null; this.giveMove(s.move, true, e.x, e.y - d.height / 2, false, s.uses); }
    const wasAir = e.state === 'air';
    if (this.tech.juggler && wasAir && move !== 'friendly') dmg++;
    e.hp -= dmg; e.flash = 8;
    this.events.push({ t: 'hit', x: e.x, y: e.y - d.height / 2, dmg, move });
    const boss = this.level.boss;
    if (boss && d.boss && e.hp > 0) {
      const drops = boss.drops.filter(x => !x.kind || x.kind === e.kind);
      while (e.dropsGiven < drops.length && e.hp <= drops[e.dropsGiven].atHp) {
        this.giveMove(drops[e.dropsGiven].move, true, e.x, e.y - d.height / 2);
        e.dropsGiven++;
      }
    }
    if (e.hp <= 0) { this.freeze = Math.max(this.freeze, tk(T.killStop)); if (wasAir) this.stats.air++; this.kill(e, move); return true; }
    this.freeze = Math.max(this.freeze, tk(T.hitStop));
    if (!d.uninterruptible && e.state !== 'air' && e.state !== 'stun' && e.state !== 'strike') {
      e.state = 'hurt'; e.t = 0; e.vx = this.p.facing * 60;
    }
    if (d.fedUp && ++e.hitsIn >= d.fedUp.hits && (e.state === 'approach' || e.state === 'idle' || e.state === 'recover')) { this.setState(e, 'warn'); e.turnT = 0; this.events.push({ t: 'warn', kind: e.kind, x: e.x, y: e.y }); }
    return true;
  }

  private kill(e: Enemy, how: string) {
    const d = ENEMIES[e.kind];
    e.state = 'dead'; e.t = 0; e.hp = 0;
    const burn = how === 'slam' || how === 'gift' || (how === 'pit' && e.swapped);
    if (burn) this.stats.burnKills++;
    if (how === 'pit') this.stats.pits++;
    this.order.push({ k: 'k', id: e.kind, spawn: e.spawn, optional: e.optional });
    this.events.push({ t: 'kill', x: e.x, y: e.y, kind: e.kind, how, burn });
    const gives = e.kind === 'mimic' ? e.show : d.move;
    if (e.pair) {
      // an Elite fills both slots: its first move active, its second held, replacing whatever you had
      const u = this.baseUses(), ey = e.y - d.height / 2, ub = this.opts.useBonus ?? {};
      this.p.slots = [null, null]; this.p.third = null;
      this.giveMove(e.pair[0], false, e.x, ey, how === 'pit', u + (ub[e.pair[0]] ?? 0));
      if (!this.tech.oneTrick) this.giveMove(e.pair[1], false, e.x, ey, false, u + (ub[e.pair[1]] ?? 0));
    } else if (gives) this.giveMove(gives, false, e.x, e.y - d.height / 2, how === 'pit');
    if (!e.optional) this.required--;
    if (e.respawnLeft > 0 && e.spawn >= 0) {
      this.respawns.push({ at: this.tick + tk(this.level.enemies[e.spawn].respawn!.delay), spawn: e.spawn, left: e.respawnLeft - 1 });
    }
    if (this.required <= 0 && this.status === 'running') {
      this.status = 'won'; this.endTick = this.tick; this.events.push({ t: 'win' });
    }
  }

  /** Knives in flight: the player's pierce everything in line; an enemy's hits the player, or stops at the first other enemy it meets. */
  private updateProjs() {
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const pr = this.projs[i];
      const dx = pr.vx * DT;
      pr.x += dx; pr.left -= Math.abs(dx);
      let gone = pr.left <= 0 || pr.x < -30 || pr.x > this.level.width + 30;
      if (!gone && pr.mine) {
        for (const e of this.enemies) {
          if (e.state === 'dead' || pr.hit.includes(e.id)) continue;
          const d = ENEMIES[e.kind];
          if (Math.abs(e.x - pr.x) <= d.halfW + 6 && pr.y >= e.y - d.height && pr.y <= e.y) { pr.hit.push(e.id); this.damageEnemy(e, pr.dmg, 'knife', { x: pr.x - Math.sign(pr.vx) * 40, y: e.y }, pr.parry); }
        }
      } else if (!gone) {
        const p = this.p;
        if (Math.abs(p.x - pr.x) <= T.playerHalfW + 6 && pr.y >= p.y - T.playerH && pr.y <= p.y) { if (this.hitPlayer(pr.x - Math.sign(pr.vx) * 40, this.enemies.find(o => o.id === pr.owner))) gone = true; }
        if (!gone) for (const e of this.enemies) {
          if (e.id === pr.owner || e.state === 'dead') continue;
          const d = ENEMIES[e.kind];
          if (Math.abs(e.x - pr.x) <= d.halfW + 6 && pr.y >= e.y - d.height && pr.y <= e.y) { if (!this.damageEnemy(e, 1, 'friendly', { x: pr.x - Math.sign(pr.vx) * 40, y: e.y })) { gone = true; break; } gone = true; break; }
        }
      }
      if (gone) this.projs.splice(i, 1);
      if (this.status !== 'running') return;
    }
  }

  private updateSchedule() {
    for (let i = this.respawns.length - 1; i >= 0; i--) {
      const r = this.respawns[i];
      if (this.tick >= r.at) {
        this.respawns.splice(i, 1);
        const s = this.level.enemies[r.spawn];
        const e = this.addEnemy(s.kind, s.x, this.platIndex(s.plat), r.spawn, true, false, r.left);
        e.state = 'approach';
        this.events.push({ t: 'respawn', kind: s.kind });
      }
    }
    const b = this.level.boss;
    if (b && this.startTick >= 0) {
      const due = (b.helperFirst + this.waveN * b.helperEvery) * HZ;
      if (this.wClock >= due) {
        const alive = this.enemies.filter(e => e.state !== 'dead' && e.optional && e.spawn < 0).length;
        if (alive < b.maxHelpers) {
          const h = b.helperCycle[this.waveN % b.helperCycle.length];
          const pi = this.plats.findIndex(q => h.x >= q.x0 && h.x <= q.x1 && q.kind === 'ground');
          const e = this.addEnemy(h.kind, h.x, pi < 0 ? 0 : pi, -1, true, true, 0);
          e.state = 'approach';
          this.waveN++;
          this.events.push({ t: 'helper', kind: h.kind });
        }
      }
    }
  }

  private attackers(except: Enemy): number {
    let n = 0;
    for (const o of this.enemies) if (o !== except && (o.state === 'warn' || o.state === 'strike')) n++;
    return n;
  }

  private setState(e: Enemy, s: EState) { e.state = s; e.t = 0; }

  private updateEnemy(e: Enemy) {
    const d: EnemyDef = ENEMIES[e.kind];
    const p = this.p;
    if (d.copies) this.syncCopy(e);
    const a = this.attackDef(e);
    e.t++;
    if (e.flash > 0) e.flash--;
    if (e.shieldOff > 0) e.shieldOff--;
    if (e.blockT > 0) e.blockT--;
    if (e.state === 'air') { this.updateAir(e, d); return; }
    const plat = this.plats[e.plat];
    const minX = plat.x0 + 14, maxX = plat.x1 - 14;
    switch (e.state) {
      case 'hurt':
        e.x = clamp(e.x + e.vx * DT, minX, maxX); e.vx *= 0.92;
        if (e.t >= tk(T.enemyHurt)) this.setState(e, 'approach');
        break;
      case 'stun':
        if (e.t >= (e.stunT > 0 ? e.stunT : tk(T.slam.stun))) { e.stunT = 0; this.setState(e, 'approach'); }
        break;
      case 'recover':
        if (e.t >= tk(e.thrown || e.launched ? T.enemyLand : d.recover)) { e.thrown = false; e.launched = false; this.setState(e, 'approach'); }
        break;
      case 'warn':
        if (d.fedUp && e.t < tk(a.warn - d.fedUp.lock)) e.facing = p.x >= e.x ? 1 : -1;
        if (e.t >= tk(this.warnOf(e))) {
          e.hitsIn = 0;
          this.setState(e, 'strike'); e.hitDone = false; e.hitSet = []; this.events.push({ t: 'strike', kind: e.kind, x: e.x, y: e.y, dir: e.facing, copy: d.copies ? e.copy : null });
          if (a.id === 'monk') this.events.push({ t: 'wave', x: e.x + e.facing * 16, y: e.y - 50, dir: e.facing, reach: a.strike.reach, mine: false });
          if (a.lob) this.lobBomb(e.x + e.facing * 16, e.y - 70, clamp(p.x, e.x - a.lob.range, e.x + a.lob.range), e.y, false, T.lob.flight, a.lob.fuse, T.lob.dmgEnemy, e.id);
          if (a.ranged) this.projs.push({ id: this.nextId++, x: e.x + e.facing * 20, y: e.y - a.ranged.y, vx: e.facing * a.ranged.speed, left: a.ranged.range, mine: false, owner: e.id, dmg: 1, hit: [] });
        }
        break;
      case 'strike': {
        // a lunge stops at the player instead of running through them
        let nx = e.x + a.strike.lunge * e.facing * DT;
        const stop = p.x - e.facing * 22;
        if (a.strike.lunge > 0 && (nx - stop) * e.facing > 0 && (e.x - stop) * e.facing <= 0) nx = stop;
        e.x = clamp(nx, minX, maxX);
        if (!e.hitDone && !a.ranged && !a.lob) {
          const s = a.strike;
          const bk = a.shield ? 18 : 0; // a shield rush does not hit someone standing at its back
          const x0 = e.facing > 0 ? e.x + bk : e.x - s.reach, x1 = e.facing > 0 ? e.x + s.reach : e.x - bk;
          const overX = p.x + T.playerHalfW >= x0 && p.x - T.playerHalfW <= x1;
          const overY = p.y - T.playerH <= e.y - s.bottom && p.y >= e.y - s.top;
          if (overX && overY && (!s.needGround || p.y >= e.y - 20)) { e.hitDone = true; this.hitPlayer(e.x, e); }
        }
        if (a.strike.friendly) {
          const s = a.strike, x0 = e.facing > 0 ? e.x : e.x - s.reach, x1 = e.facing > 0 ? e.x + s.reach : e.x;
          for (const o of this.enemies) {
            if (o === e || o.state === 'dead' || e.hitSet.includes(o.id)) continue;
            const od = ENEMIES[o.kind];
            if (o.x + od.halfW >= x0 && o.x - od.halfW <= x1 && o.y - od.height <= e.y - s.bottom && o.y >= e.y - s.top) { e.hitSet.push(o.id); this.damageEnemy(o, 1, 'friendly', { x: e.x, y: e.y }); }
          }
        }
        if (e.t >= tk(a.strike.dur)) { this.setState(e, 'recover'); if (e.pair) e.pi = e.pi ? 0 : 1; else if (e.kind === 'collector' && !e.stolen) e.ci++; }
        break;
      }
      default: {
        const dx = p.x - e.x, adx = Math.abs(dx);
        const dist = Math.hypot(dx, p.y - e.y);
        if (!e.aggro && dist >= d.notice) { e.state = 'idle'; if (!d.turn) e.facing = dx >= 0 ? 1 : -1; break; }
        e.state = 'approach';
        if (!this.faceToward(e, d, dx)) { e.state = 'idle'; break; }
        const sameLevel = Math.abs(p.y - e.y) < 46;
        const free = this.attackers(e) < 2 && !(d.boss && this.level.boss?.takeTurns && this.enemies.some(o => o !== e && ENEMIES[o.kind].boss && (o.state === 'warn' || o.state === 'strike')));
        let move = 0;
        if (sameLevel && free) {
          if (adx <= a.startDist) { this.setState(e, 'warn'); this.events.push({ t: 'warn', kind: e.kind, x: e.x, y: e.y }); break; }
          move = dx >= 0 ? 1 : -1;
        } else if (sameLevel) {
          if (adx < 150) move = dx >= 0 ? -1 : 1; else if (adx > 190) move = dx >= 0 ? 1 : -1;
        } else {
          const tx = clamp(p.x, minX, maxX);
          if (Math.abs(tx - e.x) > 6) move = tx > e.x ? 1 : -1;
        }
        e.x = clamp(e.x + move * d.speed * DT, minX, maxX);
      }
    }
  }

  /** Turns to face the player. Shielded enemies take `turn` seconds to do it, which is the time you have to hit them from behind. */
  private faceToward(e: Enemy, d: EnemyDef, dx: number): boolean {
    const want: 1 | -1 = dx >= 0 ? 1 : -1;
    if (!d.turn || want === e.facing) { e.facing = d.turn ? e.facing : want; e.turnT = 0; return true; }
    if (++e.turnT >= tk(d.turn)) { e.facing = want; e.turnT = 0; return true; }
    return false;
  }

  // ------------------------------------------------------------------ bombs and pushing

  /** Throws a bomb from (x0, y0) so that it lands at tx, on the floor at height fy, after `flight` seconds. */
  private lobBomb(x0: number, y0: number, tx: number, fy: number, mine: boolean, flight: number, fuse: number, dmg: number, owner: number, parry = false) {
    const vx = (tx - x0) / flight, vy = (fy - y0 - 0.5 * T.gravity * flight * flight) / flight;
    this.bombs.push({ id: this.nextId++, x: x0, y: y0, vx, vy, grounded: false, plat: -1, fuse: tk(fuse), fuseMax: tk(fuse), mine, owner, dmg, parry });
    this.events.push({ t: 'bombLob', x: x0, y: y0 });
  }

  /** Bash returns knives and bombs in front of you: they fly back, now yours. */
  private bashReturn(): boolean {
    const p = this.p;
    let any = false;
    for (const pr of this.projs) {
      if (pr.mine) continue;
      const dx = (pr.x - p.x) * p.facing;
      if (dx < -10 || dx > T.bash.returnReach || pr.y < p.y - T.playerH - 10 || pr.y > p.y + 10) continue;
      pr.vx = -pr.vx; pr.mine = true; pr.left = T.knife.range; pr.hit = []; pr.owner = 0; any = true;
      this.events.push({ t: 'returned', x: pr.x, y: pr.y });
    }
    for (const b of this.bombs) {
      if (b.mine) continue;
      const dx = (b.x - p.x) * p.facing;
      if (dx < -10 || dx > T.bash.returnReach || Math.abs(b.y - p.y) > 110) continue;
      let tgt: Enemy | null = null, bd = 520;
      for (const e of this.enemies) { const ed = (e.x - p.x) * p.facing; if (e.state !== 'dead' && ed > 40 && ed < bd) { bd = ed; tgt = e; } }
      const tx = tgt ? tgt.x : p.x + p.facing * 260, fy = tgt ? tgt.y : p.y;
      const flight = T.bomb.flight, vx = (tx - b.x) / flight;
      b.vx = vx; b.vy = (fy - b.y - 0.5 * T.gravity * flight * flight) / flight; b.grounded = false; b.plat = -1; b.mine = true; b.fuse = Math.max(b.fuse, tk(0.7));
      any = true;
      this.events.push({ t: 'returned', x: b.x, y: b.y });
    }
    return any;
  }

  private updateBombs() {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.fuse--;
      if (!b.grounded) {
        const prevY = b.y;
        b.vy += T.gravity * DT; b.x += b.vx * DT; b.y += b.vy * DT;
        const li = this.landOn(prevY, b.x, b.y, b.vy);
        if (li >= 0) { b.y = this.plats[li].y; b.grounded = true; b.plat = li; b.vx = 0; b.vy = 0; }
        else if (b.y > PIT_Y) { this.bombs.splice(i, 1); continue; }
      }
      if (b.fuse <= 0) { this.bombs.splice(i, 1); this.explodeAt(b.x, b.y, T.bomb.radius, b.dmg, b.mine, 'bomb', b.parry); if (this.status !== 'running') return; }
    }
  }

  /** A blast: everyone within `r` px sideways and the band above and below takes `dmg` (shields do not stop it). The player is hurt only by a Bomber's bombs. */
  private explodeAt(x: number, y: number, r: number, dmg: number, mine: boolean, how: string, parry = false) {
    this.events.push({ t: 'boom', x, y, r, mine });
    for (const e of this.enemies.slice()) {
      if (e.state === 'dead') continue;
      if (Math.abs(e.x - x) <= r && Math.abs(e.y - y) <= T.bomb.band) this.damageEnemy(e, dmg, how, undefined, parry);
    }
    const p = this.p;
    if (!mine && Math.abs(p.x - x) <= r && Math.abs(p.y - y) <= T.bomb.band) this.hitPlayer(x);
  }

  /** Charge: everything in front of you is carried along; whatever goes past the end of its platform falls. */
  private chargePush(dir: 1 | -1) {
    const p = this.p;
    const list = this.enemies.filter(e => e.state !== 'dead' && e.state !== 'air' && !ENEMIES[e.kind].boss && Math.abs(e.y - p.y) < 60 && (e.x - p.x) * dir > -6)
      .sort((a, b) => (a.x - b.x) * dir);
    let lim = 0;
    for (const e of list) {
      const d = ENEMIES[e.kind];
      const need = Math.max(T.playerHalfW + d.halfW + 4, lim);
      if ((e.x - p.x) * dir < need) {
        e.x = p.x + dir * need;
        const q = this.plats[e.plat];
        if (e.x > q.x1 - 2 || e.x < q.x0 + 2) { e.state = 'air'; e.t = 0; e.vx = dir * 260; e.vy = -120; e.launched = true; e.thrown = false; }
        else { e.state = 'stun'; e.t = 0; e.stunT = tk(this.opts.stunLong ? 1 : 0.5); e.hitDone = true; }
      }
      lim = (e.x - p.x) * dir + T.charge.spacing;
    }
  }

  private updateAir(e: Enemy, d: EnemyDef) {
    const prevY = e.y;
    e.vy += T.gravity * DT;
    e.x += e.vx * DT; e.y += e.vy * DT;
    e.x = clamp(e.x, 10, this.level.width - 10);
    if (e.thrown) {
      for (const o of this.enemies) {
        if (o === e || o.state === 'dead' || e.hitSet.includes(o.id)) continue;
        const od = ENEMIES[o.kind];
        if (Math.abs(o.x - e.x) < T.throw.hitW + od.halfW - 16 && e.y > o.y - od.height && e.y - d.height < o.y) {
          e.hitSet.push(o.id);
          this.events.push({ t: 'throwHit', x: o.x, y: o.y - od.height / 2 });
          this.damageEnemy(o, T.throw.dmg, 'throw');
          if (!e.thrownPaid) { e.thrownPaid = true; this.damageEnemy(e, T.throw.dmg, 'throw'); }
          if (e.state === 'dead') return;
        }
      }
    }
    const li = this.landOn(prevY, e.x, e.y, e.vy);
    if (li >= 0) {
      const pvx = e.vx;
      e.y = this.plats[li].y; e.vy = 0; e.vx = 0; e.plat = li;
      if (e.thrown && !e.thrownPaid) { e.thrownPaid = true; this.damageEnemy(e, T.throw.dmg, 'throw'); }
      if (e.thrown && this.opts.throwBounce && !e.bounced && e.state !== 'dead') { e.bounced = true; e.vy = -380; e.vx = -pvx * 0.8; e.hitSet = [e.id]; e.y -= 1; return; }
      if (e.state !== 'dead') { e.state = 'recover'; e.t = 0; }
    } else if (e.y > PIT_Y) {
      this.events.push({ t: 'pit', who: 'enemy', x: e.x });
      this.kill(e, 'pit');
    }
  }
}

/** Replays recorded inputs through a fresh sim (used by ghosts later and by the route checker). */
export function replay(level: Level, inputs: ArrayLike<number>, tech: readonly TechId[] = []): Sim {
  const s = new Sim(level, tech);
  for (let i = 0; i < inputs.length && s.status === 'running'; i++) s.step(inputs[i]);
  return s;
}

export function rleEncode(a: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < a.length;) { let j = i; while (j < a.length && a[j] === a[i]) j++; out.push(a[i], j - i); i = j; }
  return out;
}
export function rleDecode(r: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i + 1 < r.length; i += 2) for (let k = 0; k < r[i + 1]; k++) out.push(r[i]);
  return out;
}
