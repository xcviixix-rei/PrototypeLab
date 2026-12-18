import { ENEMIES, type EnemyDef } from '../data/enemies';
import { MOVES } from '../data/moves';
import { H, HZ, TUNING as T, W } from '../data/tuning';
import type { EnemyId, Level, MoveId } from '../data/types';
import type { Bomb, Enemy, Player, Proj, SimEvent } from '../sim/types';
import type { Sim } from '../sim/sim';
import { type Anim, type FighterPose } from './art';
import { drawEnemyBadge, drawFlame, drawHitIcon } from './icons';
import { drawHud, fmtTime, type HudKeys, type Orb } from './hud';
import { drawCrumbles, drawFences, drawLifts, drawSlab, drawStillness } from './hazards';
import { drawAtmosphere, drawForeground } from './atmos';
import type { Ctx, Theme } from './theme';

interface Fx { type: 'spark' | 'ring' | 'dust' | 'text' | 'orb' | 'streak' | 'lash' | 'boom' | 'wave' | 'slab' | 'puff' | 'flare'; x: number; y: number; t: number; life: number; color: string; n?: number; text?: string; x2?: number; y2?: number; slot?: number; move?: MoveId }
/** A drawn-only squash, stretch and offset around one fighter (feet at pose.x, pose.y). The sim never sees it. */
interface Body { sx: number; sy: number; dx: number; dy: number; rot: number }
const NO_BODY: Body = { sx: 1, sy: 1, dx: 0, dy: 0, rot: 0 };
/** One afterimage of the player during a burn. */
interface Ghosting { pose: FighterPose; body: Body; t: number }
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export interface ViewOpts { prompt: string | null; shake: boolean; reduceMotion: boolean; levelName: string; /** a see-through replay of your best run */ ghost: Sim | null; ghostTime: number | null;
  /** what the key chips and prompts say, and extra HUD lines (Gauntlet, Assist) */ keys: HudKeys; tags: string[];
  /** spawn indexes of the enemies a hint marks 1 and 2, or null */ hint: number[] | null;
  /** false behind full-screen menus (title, room list): the room is drawn without its HUD */ hud?: boolean }

export { fmtTime };

/** Draws the game. Everything about looks (scenery, fighters, HUD style) comes from the current `Theme`; the shared parts (danger zones, bombs, knives, effects) live here. */
export class Renderer {
  private ctx: Ctx;
  private level: Level | null = null;
  private fx: Fx[] = [];
  private cam = 0;
  private shake = 0;
  private hurtFlash = 0;
  private clock = 0;
  private deadAt = -1;
  /** Real seconds since the last kill of a room (the zoom and slow motion), or -1. Look only: the sim never sees it. */
  private winT = -1;
  private lastKill = { x: 0, y: 0 };
  private scale = 1;
  // ---- look-only feel state (never read by the sim)
  /** Seconds left of the landing squash and of the take-off stretch. */
  private landT = 0; private jumpT = 0;
  private runAcc = 0;
  /** Burn afterimages, a kill's white flash, and the clock second the room was won (-1 while not won). */
  private trail: Ghosting[] = []; private trailAcc = 0;
  private flashT = 0;
  private wonAt = -1;
  /** Per move card: seconds until (negative) or since a stolen move arrived (the card pulses). */
  private pulse: number[] = [-9, -9, -9];
  /** Per heart: seconds since it was lost (-1 = not lost just now). */
  private heartT: number[] = [];
  private lastHp = -1;
  private lastLeft = -1; private popT = 9;
  /** Drawing a low-res theme postpones text, badges and bubbles until after the scale-up, so they stay sharp. */
  private overlay: ((c: Ctx) => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, private theme: Theme) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** Swap the look at once; the room, camera and effects carry on. */
  setTheme(theme: Theme): void { this.theme = theme; if (this.level) theme.setLevel(this.level); }
  get themeId() { return this.theme.id; }
  /** Milliseconds the last palette pass and scale-up took (low-res themes), else 0. */
  get passMs(): number { return (this.theme as { passMs?: number }).passMs ?? 0; }

  /** Match the backing store to the CSS size (called on resize). */
  resize(cssW: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.max(320, Math.round(cssW * dpr));
    this.canvas.width = px; this.canvas.height = Math.round(px * H / W);
    this.scale = this.canvas.width / W;
  }

  setLevel(level: Level): void {
    this.level = level;
    this.theme.setLevel(level);
    this.fx = []; this.cam = 0; this.shake = 0; this.hurtFlash = 0; this.deadAt = -1; this.winT = -1;
    this.landT = 0; this.jumpT = 0; this.trail = []; this.flashT = 0; this.wonAt = -1; this.pulse = [-9, -9, -9]; this.heartT = []; this.lastHp = -1; this.lastLeft = -1; this.popT = 9;
  }

  /** A big picture of one enemy type (the "new fighter" card), drawn with the current theme's art. */
  portrait(kind: EnemyId, cv: HTMLCanvasElement): void {
    const c = cv.getContext('2d')!, d = ENEMIES[kind];
    c.clearRect(0, 0, cv.width, cv.height);
    c.fillStyle = 'rgba(255,255,255,0.1)'; c.beginPath(); c.ellipse(cv.width / 2, cv.height - 26, 74, 13, 0, 0, 7); c.fill();
    const k = Math.min(2.3, Math.max(1.2, 170 / d.height));
    c.save(); c.translate(cv.width / 2, cv.height - 28); c.scale(k, k);
    this.theme.art.drawFighter(c, { kind, x: 0, y: 0, facing: 1, anim: 'idle', t: 0.4, progress: 0, move: null, flash: 0, fist: '#ffffff', alpha: 1 });
    c.restore();
  }

  snapCamera(sim: Sim): void { this.cam = this.camTarget(sim); }
  private camTarget(sim: Sim): number {
    const w = sim.level.width;
    return Math.min(Math.max(0, sim.p.x - W / 2 + sim.p.facing * 50), Math.max(0, w - W));
  }

  private stipples = new Map<string, CanvasPattern>();
  /** One red pixel in four (early warning) or in two (strike near), as a checker of the small picture's pixels. */
  private stipplePattern(c: Ctx, pr: number, rgb: string): CanvasPattern {
    const dense = pr >= 0.5, key = rgb + dense;
    let p = this.stipples.get(key);
    if (!p) {
      const cv = document.createElement('canvas'); cv.width = 4; cv.height = 4;
      const x = cv.getContext('2d')!; x.fillStyle = `rgb(${rgb})`; x.fillRect(0, 0, 2, 2); if (dense) x.fillRect(2, 2, 2, 2);
      p = c.createPattern(cv, 'repeat')!; this.stipples.set(key, p);
    }
    return p;
  }
  private wfont(size: number, weight = 800): string { const ws = this.theme.world; return `${weight} ${size}px ${ws.family}`; }
  /** Run a drawing now, or (low-res themes) after the scale-up. It draws in world units either way. */
  private top(c: Ctx, fn: (c: Ctx) => void): void { if (this.theme.lowRes) this.overlay.push(fn); else fn(c); }

  /** Turn sim events into effects. Call after each sim step with the events it produced. */
  consume(events: SimEvent[], sim: Sim, reduce: boolean): void {
    const k = reduce ? 0.5 : 1;
    for (const ev of events) {
      switch (ev.t) {
        case 'hit': {
          const col = MOVES[(ev.move as MoveId) in MOVES ? (ev.move as MoveId) : 'shove']?.color ?? '#ffffff';
          if (ev.dmg > 0) {
            const heavy = ev.move === 'throw' || ev.move === 'kick' || ev.move === 'bash';
            this.fx.push({ type: 'spark', x: ev.x, y: ev.y, t: 0, life: 0.24, color: col, n: Math.round(8 * k) + 2 });
            this.fx.push({ type: 'flare', x: ev.x, y: ev.y, t: 0, life: 0.16, color: '#ffffff', n: heavy ? 58 : 38, x2: sim.p.facing });
            if (!reduce) this.shake = Math.max(this.shake, heavy ? 3.4 : 2.2);
          } else this.fx.push({ type: 'ring', x: ev.x, y: ev.y, t: 0, life: 0.2, color: col });
          break;
        }
        case 'throwHit': this.fx.push({ type: 'spark', x: ev.x, y: ev.y, t: 0, life: 0.32, color: '#cfe0ff', n: 14 }); this.shake = Math.max(this.shake, 7); break;
        case 'swing': if (ev.move === 'throw') this.shake = Math.max(this.shake, 3); break;
        case 'kill': {
          this.lastKill = { x: ev.x, y: ev.y - 50 };
          if (!reduce) { this.flashT = 0.16; this.shake = Math.max(this.shake, 4); }
          this.fx.push({ type: 'flare', x: ev.x, y: ev.y - 40, t: 0, life: 0.22, color: ENEMIES[ev.kind].color, n: 82, x2: sim.p.facing });
          this.fx.push({ type: 'ring', x: ev.x, y: ev.y - 30, t: 0, life: 0.35, color: ENEMIES[ev.kind].color });
          if (!reduce) this.fx.push({ type: 'spark', x: ev.x, y: ev.y - 40, t: 0, life: 0.3, color: ENEMIES[ev.kind].color, n: 10 });
          for (let i = 0; i < 5 * k + 1; i++) this.fx.push({ type: 'dust', x: ev.x + (i - 2) * 6, y: ev.y - 6, t: 0, life: 0.5, color: ENEMIES[ev.kind].trim, n: i });
          break;
        }
        case 'steal': {
          const idx = [sim.p.slots[0], sim.p.slots[1], sim.p.third].findIndex(s => s && s.move === ev.move);
          const mv = MOVES[ev.move];
          // the stolen move's icon leaves the body and flies to its card (slower than before, so it reads); the card pulses when it lands
          const orbLife = reduce ? 0.2 : 0.5;
          this.fx.push({ type: 'orb', x: ev.x, y: ev.y, t: 0, life: orbLife, color: mv.color, slot: Math.max(0, idx), n: 0, move: ev.move });
          this.pulse[Math.max(0, idx)] = -orbLife;
          // trailer bursts (off with Reduce motion): a stolen move leaves in a flash of its colour
          if (!reduce && !ev.drop) {
            this.fx.push({ type: 'ring', x: ev.x, y: ev.y, t: 0, life: 0.45, color: mv.color });
            this.fx.push({ type: 'ring', x: ev.x, y: ev.y, t: 0, life: 0.3, color: '#ffffff' });
            this.fx.push({ type: 'spark', x: ev.x, y: ev.y, t: 0, life: 0.4, color: mv.color, n: 14 });
          }
          const label = ev.drop ? `${mv.name.toUpperCase()}!` : ev.refill ? `${mv.name.toUpperCase()} REFILL` : mv.name.toUpperCase();
          // one popup at a time: a newer steal replaces any popup still on screen
          this.fx = this.fx.filter(f => !(f.type === 'text' && f.t < 0.6));
          this.fx.push({ type: 'text', x: ev.x, y: ev.y - 40, t: 0, life: 0.8, color: mv.color, text: label });
          break;
        }
        case 'burn': {
          const p = sim.p;
          this.fx.push({ type: 'ring', x: p.x, y: p.y - 30, t: 0, life: 0.3, color: MOVES[ev.move].color });
          if (!reduce) {
            this.fx.push({ type: 'ring', x: p.x, y: p.y - 30, t: 0, life: 0.5, color: '#ffffff' });
            this.fx.push({ type: 'spark', x: p.x, y: p.y - 40, t: 0, life: 0.4, color: MOVES[ev.move].color, n: 16 });
            this.shake = Math.max(this.shake, 4);
          }
          if (ev.move === 'bomb') this.fx.push({ type: 'ring', x: p.x, y: p.y - 4, t: 0, life: 0.4, color: MOVES.bomb.color, n: 90 });
          if (ev.move === 'jab') this.fx.push({ type: 'streak', x: p.x, y: p.y - 30, t: 0, life: 0.32, color: MOVES.jab.color, x2: p.facing });
          break;
        }
        case 'slam': this.fx.push({ type: 'ring', x: ev.x, y: ev.y - 4, t: 0, life: 0.45, color: MOVES.throw.color, n: 140 }); this.shake = Math.max(this.shake, 9);
          for (let i = 0; i < 8 * k; i++) this.fx.push({ type: 'dust', x: ev.x + (i - 4) * 28, y: ev.y - 4, t: 0, life: 0.55, color: '#cfc7dd', n: i }); break;
        case 'jump':
          this.fx.push({ type: 'dust', x: sim.p.x, y: sim.p.y - 2, t: 0, life: 0.35, color: '#b9b0cc', n: 0 });
          if (!reduce) { this.jumpT = 0.16; for (const d of [-1, 1]) this.fx.push({ type: 'puff', x: sim.p.x + d * 6, y: sim.p.y - 3, t: 0, life: 0.3, color: '#b9b0cc', x2: d, n: 0 }); }
          break;
        case 'land':
          this.fx.push({ type: 'dust', x: sim.p.x, y: sim.p.y - 2, t: 0, life: 0.35, color: '#b9b0cc', n: 0 });
          if (!reduce) { this.landT = 0.2; for (const d of [-1, 1]) for (let i = 0; i < 2; i++) this.fx.push({ type: 'puff', x: sim.p.x + d * (8 + i * 6), y: sim.p.y - 3, t: 0, life: 0.38 + i * 0.08, color: '#b9b0cc', x2: d, n: i + 1 }); }
          break;
        case 'lose':
          this.fx = this.fx.filter(f => !(f.type === 'text' && f.t < 0.6));
          this.fx.push({ type: 'text', x: ev.x, y: ev.y - 24, t: 0, life: 0.9, color: '#ff8a8a', text: `${MOVES[ev.move].name.toUpperCase()} LOST` });
          break;
        case 'lash': { const p = sim.p; this.fx.push({ type: 'lash', x: p.x + p.facing * 16, y: p.y - 62, x2: ev.x, y2: ev.y, t: 0, life: 0.18, color: MOVES.whip.color }); break; }
        case 'whiff': if (ev.move === 'whip') { const p = sim.p; this.fx.push({ type: 'lash', x: p.x + p.facing * 16, y: p.y - 62, x2: p.x + p.facing * T.whip.reach, y2: p.y - 58, t: 0, life: 0.18, color: MOVES.whip.color }); } break;
        case 'pull': this.fx.push({ type: 'lash', x: ev.x1, y: ev.y1, x2: ev.x2, y2: ev.y2, t: 0, life: 0.3, color: MOVES.whip.color, n: 1 }); this.fx.push({ type: 'ring', x: ev.x2, y: ev.y2, t: 0, life: 0.3, color: MOVES.whip.color }); break;
        case 'swapPlaces':
          this.fx.push({ type: 'lash', x: ev.x1, y: ev.y1, x2: ev.x2, y2: ev.y2, t: 0, life: 0.3, color: MOVES.knife.color, n: 1 });
          this.fx.push({ type: 'ring', x: ev.x1, y: ev.y1, t: 0, life: 0.3, color: MOVES.knife.color }); this.fx.push({ type: 'ring', x: ev.x2, y: ev.y2, t: 0, life: 0.3, color: MOVES.knife.color }); break;
        case 'refuse':
          this.fx = this.fx.filter(f => !(f.type === 'text' && f.t < 0.6));
          this.fx.push({ type: 'text', x: sim.p.x, y: sim.p.y - 120, t: 0, life: 0.9, color: '#ffb066', text: `NO TARGET IN FRONT: ${MOVES[ev.move].burnName.toUpperCase()} KEPT` });
          break;
        case 'block': {
          this.fx.push({ type: 'spark', x: ev.x, y: ev.y, t: 0, life: 0.28, color: '#cfe8ff', n: Math.round(8 * k) + 4 });
          this.fx.push({ type: 'ring', x: ev.x, y: ev.y, t: 0, life: 0.25, color: '#ffffff' });
          this.fx = this.fx.filter(f => !(f.type === 'text' && f.t < 0.6));
          this.fx.push({ type: 'text', x: ev.x, y: ev.y - 30, t: 0, life: 1.1, color: '#bfe3ff', text: ev.why === 'aside' ? 'SHIELD KNOCKED ASIDE: HIT NOW' : 'BLOCKED: GET BEHIND OR ABOVE' });
          break;
        }
        case 'boom': this.fx.push({ type: 'boom', x: ev.x, y: ev.y, t: 0, life: 0.6, color: ev.mine ? '#9fd0ff' : '#ff8a1f', n: ev.r }); this.shake = Math.max(this.shake, reduce ? 0 : 4); break;
        case 'returned': this.fx.push({ type: 'text', x: ev.x, y: ev.y - 30, t: 0, life: 0.8, color: MOVES.bash.color, text: 'RETURNED!' }); this.fx.push({ type: 'ring', x: ev.x, y: ev.y, t: 0, life: 0.3, color: MOVES.bash.color }); break;
        case 'charge': this.fx.push({ type: 'streak', x: sim.p.x, y: sim.p.y - 40, t: 0, life: 0.4, color: MOVES.bash.color, x2: sim.p.facing }); break;
        case 'wave': this.fx.push({ type: 'wave', x: ev.x, y: ev.y, x2: ev.dir, n: ev.reach, t: 0, life: 0.3, color: ev.mine ? MOVES.palm.color : '#ffd9b0' }); break;
        case 'parry':
          this.fx.push({ type: 'spark', x: ev.x, y: ev.y, t: 0, life: 0.3, color: '#ffe9a0', n: Math.round(8 * k) + 4 });
          this.fx.push({ type: 'ring', x: ev.x, y: ev.y, t: 0, life: 0.28, color: '#ffffff' });
          this.fx = this.fx.filter(f => !(f.type === 'text' && f.t < 0.6));
          this.fx.push({ type: 'text', x: ev.x, y: ev.y - 36, t: 0, life: 1.1, color: '#ffe9a0', text: 'PARRIED: USE ANOTHER MOVE' });
          break;
        case 'stillness': { const p = sim.p; this.fx.push({ type: 'ring', x: p.x, y: p.y - 40, t: 0, life: 0.5, color: '#e8f1ff', n: 150 }); this.fx.push({ type: 'text', x: p.x, y: p.y - 130, t: 0, life: 1, color: '#e8f1ff', text: 'STILLNESS' }); break; }
        case 'crumble':
          if (ev.phase === 'shake') for (let i = 0; i < 4 * k + 1; i++) this.fx.push({ type: 'dust', x: sim.p.x + (i - 2) * 12, y: ev.y, t: 0, life: 0.5, color: '#b9a98a', n: i });
          else if (ev.phase === 'fall') { this.fx.push({ type: 'slab', x: ev.x0, x2: ev.x1, y: ev.y, t: 0, life: 0.9, color: '' }); this.shake = Math.max(this.shake, reduce ? 0 : 3); }
          break;
        case 'fence':
          if (ev.phase === 'hit') {
            this.fx.push({ type: 'spark', x: ev.x, y: Math.min(ev.y0, sim.p.y) - 40, t: 0, life: 0.3, color: '#ffffff', n: Math.round(8 * k) + 4 });
            this.fx = this.fx.filter(f => !(f.type === 'text' && f.t < 0.6));
            this.fx.push({ type: 'text', x: ev.x, y: ev.y1 - 52, t: 0, life: 1.1, color: '#ffffff', text: 'BEAM: ONLY DASH OR SWAP PASSES' });
          }
          break;
        case 'note':
          this.fx = this.fx.filter(f => !(f.type === 'text' && f.t < 0.6));
          this.fx.push({ type: 'text', x: sim.p.x, y: sim.p.y - 125, t: 0, life: 1.1, color: '#9cf0b0', text: ev.text });
          break;
        case 'win': this.wonAt = this.clock; if (!reduce) this.winT = 0; break;
        case 'playerHurt': this.hurtFlash = reduce ? 0.2 : 0.5; if (!reduce) this.shake = Math.max(this.shake, 6); break;
        case 'dead': this.deadAt = this.clock; break;
        default: break;
      }
    }
  }

  frame(sim: Sim, dt: number, o: ViewOpts): void {
    const T_ = this.theme, c0 = this.ctx, lv = this.level!;
    // the last kill of a room: effects run in slow motion for half a second while the picture zooms in (real time, drawing only)
    const realDt = dt;
    if (this.winT >= 0) { if (this.winT < 0.6) dt *= 0.35; this.winT += realDt; }
    this.clock += dt;
    this.cam += (this.camTarget(sim) - this.cam) * Math.min(1, dt * 9);
    if (this.shake > 0.05) this.shake *= Math.pow(0.0008, dt); else this.shake = 0;
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.4);
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter(f => f.t < f.life);
    this.feel(sim, dt, o);

    const cw = this.canvas.width, ch = this.canvas.height;
    const c = T_.beginWorld(c0, this.scale, cw, ch);
    c.fillStyle = '#07060c'; c.fillRect(0, 0, W, H);
    const sh = o.shake && !o.reduceMotion ? this.shake : 0;
    const ox = sh ? Math.sin(this.clock * 90) * sh : 0, oy = sh ? Math.cos(this.clock * 77) * sh * 0.6 : 0;
    c.save(); c.translate(ox, oy);
    // crumbling floors are drawn here, the same in every theme; the theme draws the rest of the scenery
    const solid = lv.platforms.some(q => q.crumble) ? sim.plats.filter(q => !q.crumble) : sim.plats;
    const motion = o.reduceMotion ? 0 : 1;
    T_.drawScene(c, { level: lv, plats: solid, cam: this.cam, clock: this.clock, motion });
    drawAtmosphere(c, lv, this.cam, this.clock, motion);
    c.save(); c.translate(-this.cam, 0);
    if (solid !== sim.plats) drawCrumbles(c, sim.plats, this.clock, T_.world, o.reduceMotion ? 0 : 1);
    if (lv.platforms.some(q => q.lift)) drawLifts(c, sim.plats, lv.platforms, T_.world, this.clock);
    if (lv.fences) drawFences(c, lv.fences, lv.fences.map((_, i) => sim.fenceLevel(i)), T_.world, this.clock, o.reduceMotion ? 0 : 1);
    this.fighters(c, sim, o);
    this.worldFx(c);
    c.restore();
    drawForeground(c, lv, this.cam, this.clock, motion);
    c.restore();

    if (this.hurtFlash > 0) {
      const g = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
      g.addColorStop(0, `rgba(${T_.world.hurt},0)`); g.addColorStop(1, `rgba(${T_.world.hurt},${this.hurtFlash})`);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    if (sim.p.hp === 1 && sim.status === 'running' && !o.reduceMotion) {
      const a = 0.1 + 0.07 * Math.sin(this.clock * 6);
      const g = c.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.9);
      g.addColorStop(0, `rgba(${T_.world.hurt},0)`); g.addColorStop(1, `rgba(${T_.world.hurt},${a})`);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    if (this.flashT > 0) { c.fillStyle = `rgba(255,255,255,${(0.3 * this.flashT / 0.16).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    if (sim.stillT > 0) drawStillness(c, W, H, T_.world, sim.stillT / (T.still.dur * HZ), sim.p.x - this.cam, sim.p.y - 45);
    T_.endWorld(c0, cw, ch);
    const top = T_.overlayCtx ? T_.overlayCtx(c0) : c0;
    if (this.overlay.length) {
      top.setTransform(this.scale, 0, 0, this.scale, (ox - this.cam) * this.scale, oy * this.scale);
      for (const fn of this.overlay) { top.save(); fn(top); top.restore(); }
      this.overlay.length = 0;
    }
    if (this.winT >= 0) {
      const k = Math.min(1, this.winT / 0.5), z = 1 + 0.16 * (1 - (1 - k) * (1 - k));
      const cw2 = c0.canvas.width, ch2 = c0.canvas.height, sw = cw2 / z, sh = ch2 / z;
      const fx = Math.min(cw2, Math.max(0, (this.lastKill.x - this.cam) * this.scale)), fy = Math.min(ch2, Math.max(0, this.lastKill.y * this.scale));
      const sx = Math.min(cw2 - sw, Math.max(0, fx - sw / 2)), sy = Math.min(ch2 - sh, Math.max(0, fy - sh / 2));
      c0.setTransform(1, 0, 0, 1, 0, 0);
      c0.imageSmoothingEnabled = !T_.lowRes;
      c0.drawImage(c0.canvas, sx, sy, sw, sh, 0, 0, cw2, ch2);
    }
    if (o.hud === false) return;
    const orbs: Orb[] = [];
    for (const f of this.fx) if (f.type === 'orb') orbs.push({ x: f.x, y: f.y, t: f.t, life: f.life, color: T_.hud.moveColors ? f.color : T_.hud.hl, slot: f.slot, move: f.move });
    const pulse = this.pulse.map(v => (v >= 0 && v < 0.35 ? 1 - v / 0.35 : 0));
    drawHud(top, this.scale, sim, { prompt: o.prompt, levelName: o.levelName, ghostTime: o.ghostTime, keys: o.keys, tags: o.tags, fx: { pulse, heartT: this.heartT, popT: this.popT, clock: this.clock, still: o.reduceMotion } }, T_.hud, orbs, this.cam);
  }

  // ------------------------------------------------------------------ feel (drawing only)

  /** Timers for squash, flashes, pulses, run dust and burn afterimages. */
  private feel(sim: Sim, dt: number, o: ViewOpts): void {
    this.landT = Math.max(0, this.landT - dt); this.jumpT = Math.max(0, this.jumpT - dt); this.flashT = Math.max(0, this.flashT - dt);
    for (let i = 0; i < 3; i++) this.pulse[i] = Math.min(1, this.pulse[i] + dt);
    const p = sim.p, hp = p.hp;
    if (this.lastHp >= 0 && hp < this.lastHp) for (let i = hp; i < this.lastHp; i++) this.heartT[i] = 0;
    this.lastHp = hp;
    for (let i = 0; i < this.heartT.length; i++) if (this.heartT[i] >= 0) { this.heartT[i] += dt; if (this.heartT[i] > 0.7) this.heartT[i] = -1; }
    const left = Math.max(0, sim.required);
    if (this.lastLeft >= 0 && left < this.lastLeft) this.popT = 0;
    this.lastLeft = left; this.popT += dt;
    if (o.reduceMotion || sim.status !== 'running') { this.trail.length = 0; this.trailAcc = 0; return; }
    // run dust: a small puff behind the heels while running on the ground
    if (p.onGround && !p.act && Math.abs(p.vx) > 140) {
      this.runAcc += dt;
      if (this.runAcc > 0.08) { this.runAcc = 0; this.fx.push({ type: 'puff', x: p.x - p.facing * 12, y: p.y - 2, t: 0, life: 0.3, color: '#b9b0cc', x2: -p.facing, n: 0 }); }
    } else this.runAcc = 0.06;
    // burn trail: afterimages of the body while a burn carries it
    const burning = (p.act && (p.act.type === 'dash' || p.act.type === 'pull')) || p.burnFx > 0;
    if (burning) {
      this.trailAcc += dt;
      while (this.trailAcc > 0.022) { this.trailAcc -= 0.022; this.trail.push({ pose: this.playerPose(p, sim, -1, 1), body: this.playerBody(p, sim, false, true), t: 0 }); }
      if (this.trail.length > 16) this.trail.splice(0, this.trail.length - 16);
    } else this.trailAcc = 0;
    for (const g of this.trail) g.t += dt;
    this.trail = this.trail.filter(g => g.t < 0.26);
  }

  /** Squash, stretch and offsets of the player's body: breathing, wind-up and follow-through, take-off and landing, a hop when the room is won. */
  private playerBody(p: Player, who: Sim, reduce: boolean, live: boolean): Body {
    if (reduce || who.status === 'dead') return NO_BODY;
    let sx = 1, sy = 1, dx = 0, dy = 0;
    const a = p.act, f = p.facing;
    if (who.status === 'won') {
      if (live && this.wonAt >= 0) { const w = this.clock - this.wonAt; dy = -Math.abs(Math.sin(w * 8)) * 12 * Math.max(0, 1 - w / 1.1); }
    } else if (a && a.type === 'attack') {
      // anticipation (a small pull back), then the lunge and a stretch that settles
      const pr = Math.min(1, a.t / a.dur), wind = pr < 0.2 ? pr / 0.2 : 0, hit = pr >= 0.2 ? Math.max(0, 1 - (pr - 0.2) / 0.45) : 0;
      dx = f * (-3.5 * wind + 5 * hit); sx = 1 - 0.04 * wind + 0.07 * hit; sy = 1 + 0.02 * wind - 0.03 * hit;
    } else if (p.hurt > 0) dx = Math.sin(this.clock * 90) * 1.8;
    else if (!a && !p.onGround) { const v = Math.min(1, Math.abs(p.vy) / 700); sy = 1 + 0.09 * v; sx = 1 - 0.05 * v; }
    else if (!a && Math.abs(p.vx) <= 10) { const b = Math.sin(this.clock * 3.2); sy = 1 + 0.012 * b; sx = 1 - 0.006 * b; }
    if (live) {
      const lk = clamp01(this.landT / 0.2), jk = clamp01(this.jumpT / 0.16);
      sy += -0.18 * lk + 0.1 * jk; sx += 0.14 * lk - 0.07 * jk;
    }
    return { sx, sy, dx, dy, rot: 0 };
  }

  /** The same for an enemy: a crouch while it winds up, a stretch on the strike, a knock-back on a hit and a hop when it is finished. */
  private enemyBody(e: Enemy, sim: Sim, reduce: boolean): Body {
    if (reduce) return NO_BODY;
    let sx = 1, sy = 1, dx = 0, dy = 0;
    const f = e.facing;
    switch (e.state) {
      case 'warn': { const pr = clamp01(e.t / (sim.warnOf(e) * HZ)), k = pr * pr * (3 - 2 * pr); sy = 1 - 0.07 * k; sx = 1 + 0.05 * k; dx = -f * 3 * k; break; }
      case 'strike': { const pr = clamp01(e.t / (sim.attackDef(e).strike.dur * HZ)); sx = 1 + 0.1 * (1 - pr); sy = 1 - 0.04 * (1 - pr); dx = f * 4 * (1 - pr); break; }
      case 'hurt': { const k = clamp01(e.t / (0.18 * HZ)), r = (1 - k) * (1 - k); dx = -f * 9 * r; sx = 1 - 0.09 * r; sy = 1 + 0.06 * r; break; }
      case 'dead': { const t = e.t / HZ; dy = -Math.sin(clamp01(t * 3.2) * Math.PI) * 24; dx = -f * Math.min(1, t * 4) * 30; break; }
      case 'idle': case 'approach': { const b = Math.sin((sim.tick + e.id * 17) / HZ * 3.2); sy = 1 + 0.01 * b; sx = 1 - 0.005 * b; break; }
      default: break;
    }
    return { sx, sy, dx, dy, rot: 0 };
  }

  /** Draws a fighter through its body transform (feet stay at pose.x, pose.y). */
  private drawBody(c: Ctx, pose: FighterPose, b: Body): void {
    if (b.sx === 1 && b.sy === 1 && b.dx === 0 && b.dy === 0) { this.theme.art.drawFighter(c, pose); return; }
    c.save(); c.translate(pose.x + b.dx, pose.y + b.dy); c.scale(b.sx, b.sy); c.translate(-pose.x, -pose.y);
    this.theme.art.drawFighter(c, pose);
    c.restore();
  }

  // ------------------------------------------------------------------ world

  /** Every bomb: its blast footprint (so you can step out of it), a fuse that burns down, and the seconds left. Yours are blue and never hurt you. */
  private bombs(c: Ctx, bombs: Bomb[], tick: number) {
    const R = T.bomb.radius, ink = this.theme.world.ink === '#07060c' ? '#0b0a14' : '#0b0a14';
    for (const b of bombs) {
      const left = Math.max(0, b.fuse / b.fuseMax), col = b.mine ? '120,190,255' : '255,70,50';
      if (b.grounded) {
        const a = 0.1 + 0.32 * (1 - left);
        c.fillStyle = `rgba(${col},${a})`; c.beginPath(); c.ellipse(b.x, b.y, R, R * 0.26, 0, 0, 7); c.fill();
        c.strokeStyle = `rgba(${col},0.9)`; c.lineWidth = 2.5; c.setLineDash([9, 7]); c.beginPath(); c.ellipse(b.x, b.y, R, R * 0.26, 0, 0, 7); c.stroke(); c.setLineDash([]);
        c.strokeStyle = `rgba(255,255,255,0.8)`; c.lineWidth = 2; c.beginPath(); c.ellipse(b.x, b.y, R * (1 - left), R * 0.26 * (1 - left), 0, 0, 7); c.stroke();
      }
      const by = b.grounded ? b.y - 9 : b.y;
      const fl = 6 + 10 * left;
      if (!this.theme.drawBomb?.(c, b, by)) {
        c.fillStyle = ink; c.beginPath(); c.arc(b.x, by, 10.5, 0, 7); c.fill();
        c.fillStyle = b.mine ? '#3a5a88' : '#3a3346'; c.beginPath(); c.arc(b.x, by, 8.6, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(b.x - 3, by - 3, 2.6, 0, 7); c.fill();
        c.strokeStyle = '#d9c9a0'; c.lineWidth = 2; c.beginPath(); c.moveTo(b.x, by - 9); c.lineTo(b.x + 3, by - 9 - fl); c.stroke();
        if (Math.floor(tick / 12) % 2 === 0) { c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(b.x + 3, by - 10 - fl, 3, 0, 7); c.fill(); }
      }
      const txt = (b.fuse / HZ).toFixed(1), tx = b.x, ty = by - 30, mine = b.mine;
      this.top(c, (o) => { o.font = this.wfont(13); o.textAlign = 'center'; o.textBaseline = 'middle'; o.lineWidth = 3.5; o.strokeStyle = 'rgba(6,6,14,0.9)'; o.lineJoin = 'round'; o.strokeText(txt, tx, ty); o.fillStyle = mine ? '#9fd0ff' : '#ffb08a'; o.fillText(txt, tx, ty); });
    }
  }

  private enemyPose(e: Enemy, sim: Sim): FighterPose {
    const d = ENEMIES[e.kind], a = sim.attackDef(e);
    let anim: Anim = 'idle', progress = 0;
    switch (e.state) {
      case 'approach': anim = 'run'; break;
      case 'warn': anim = 'warn'; progress = Math.min(1, e.t / (sim.warnOf(e) * HZ)); break;
      case 'strike': anim = 'strike'; progress = Math.min(1, e.t / (a.strike.dur * HZ)); break;
      case 'recover': anim = 'recover'; break;
      case 'hurt': anim = 'hurt'; break;
      case 'stun': anim = 'stun'; break;
      case 'air': anim = 'air'; break;
      case 'dead': anim = 'dead'; break;
      default: anim = 'idle';
    }
    const t = e.state === 'approach' || e.state === 'idle' ? (sim.tick + e.id * 17) / HZ * 0.6 : e.t / HZ;
    // a bright blink as the wind-up starts: the tell is easy to catch
    const blink = e.state === 'warn' && e.t < 5;
    return { kind: e.kind, x: e.x, y: e.y, facing: e.facing, anim, t, progress, move: d.copies ? e.copy : null, flash: e.flash > 0 || blink ? 1 : 0, fist: '#fff', alpha: 1,
      shield: d.shield ? (e.shieldOff > 0 ? 'off' : e.blockT > 0 ? 'block' : 'up') : undefined };
  }

  /** The animation the player's body should show (used for the live player and the ghost). */
  private playerPose(p: Player, who: Sim, t0: number, alpha: number): FighterPose {
    let anim: Anim = 'idle', progress = 0, t = p.animT / HZ, move: FighterPose['move'] = null;
    const a = p.act;
    if (who.status === 'dead') { anim = 'dead'; t = Math.max(0, this.clock - t0); }
    else if (who.status === 'won') { anim = 'burn'; t = Math.max(0, this.clock - Math.max(0, this.wonAt)); }
    else if (a) {
      if (a.type === 'attack') { anim = 'attack'; progress = Math.min(1, a.t / a.dur); t = a.t / HZ; move = a.move; }
      else if (a.type === 'dash' || a.type === 'pull') anim = 'dash';
      else { anim = 'slam'; }
    } else if (p.hurt > 0) anim = 'hurt';
    else if (!p.onGround) anim = p.burnFx > 0 ? 'burn' : p.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(p.vx) > 10) anim = 'run';
    const fist = MOVES[p.slots[0]?.move ?? 'shove'].color;
    return { kind: 'player', x: p.x, y: p.y, facing: p.facing, anim, t, progress, move, flash: 0, fist, alpha };
  }

  /** Whip and knife telegraphs, and the chain itself while it cracks. */
  private reachFx(c: Ctx, e: Enemy, d: EnemyDef) {
    if (e.state !== 'warn' && e.state !== 'strike') return;
    const hx = e.x + e.facing * 16;
    if (d.ranged) {
      const pr = e.state === 'warn' ? Math.min(1, e.t / (d.warn * HZ)) : 1, y = e.y - d.ranged.y;
      c.strokeStyle = `rgba(255,110,150,${0.2 + 0.5 * pr})`; c.lineWidth = 2; c.setLineDash([10, 8]);
      c.beginPath(); c.moveTo(hx, y); c.lineTo(hx + e.facing * d.ranged.range, y); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#e6ceff'; c.beginPath(); c.moveTo(hx + e.facing * (6 + 18 * (1 - pr)), y - 6); c.lineTo(hx + e.facing * (6 + 18 * (1 - pr) + 22), y); c.lineTo(hx + e.facing * (6 + 18 * (1 - pr)), y + 6); c.fill();
    } else if (d.strike.friendly) {
      const y = e.y - 66, reach = d.strike.reach;
      if (e.state === 'warn') {
        const pr = Math.min(1, e.t / (d.warn * HZ)), r = 12 + 10 * pr, a = e.t / HZ * 14;
        c.strokeStyle = '#0c1410'; c.lineWidth = 5; c.beginPath(); c.arc(hx, y - 10, r, a, a + Math.PI * 1.6); c.stroke();
        c.strokeStyle = '#c8ffd9'; c.lineWidth = 2.4; c.setLineDash([3, 4]); c.beginPath(); c.arc(hx, y - 10, r, a, a + Math.PI * 1.6); c.stroke(); c.setLineDash([]);
      } else {
        c.strokeStyle = '#0c1410'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(hx, y); c.lineTo(e.x + e.facing * reach, y + 4); c.stroke();
        c.strokeStyle = '#c8ffd9'; c.lineWidth = 3.4; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(hx, y); c.lineTo(e.x + e.facing * reach, y + 4); c.stroke(); c.setLineDash([]);
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(e.x + e.facing * reach, y + 4, 5, 0, 7); c.fill();
      }
    }
  }

  private knives(c: Ctx, projs: Proj[]) {
    for (const k of projs) {
      const dir = Math.sign(k.vx) || 1;
      c.save(); c.translate(k.x, k.y); c.scale(dir, 1);
      c.strokeStyle = k.mine ? 'rgba(180,108,255,0.5)' : 'rgba(255,110,150,0.5)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-34, 0); c.lineTo(-8, 0); c.stroke();
      if (this.theme.drawKnife?.(c, k)) { c.restore(); continue; }
      c.fillStyle = '#0b0a14'; c.beginPath(); c.moveTo(-12, -6); c.lineTo(20, 0); c.lineTo(-12, 6); c.closePath(); c.fill();
      c.fillStyle = k.mine ? '#e6ceff' : '#ffc2d6'; c.beginPath(); c.moveTo(-10, -4); c.lineTo(17, 0); c.lineTo(-10, 4); c.closePath(); c.fill();
      c.fillStyle = k.mine ? '#b46cff' : '#ff4f86'; c.fillRect(-18, -3, 8, 6);
      c.restore();
    }
  }

  private fighters(c: Ctx, sim: Sim, o: ViewOpts) {
    const lv = this.level!, ws = this.theme.world, art = this.theme.art;
    // telegraphs first, under the bodies
    for (const e of sim.enemies) {
      if (e.state !== 'warn') continue;
      const d = sim.attackDef(e), s = d.strike, pr = Math.min(1, e.t / (sim.warnOf(e) * HZ));
      if (d.ranged || d.lob) {
        if (d.lob) { // where the bomb will land if you stay put
          const tx = Math.min(e.x + d.lob.range, Math.max(e.x - d.lob.range, sim.p.x));
          c.strokeStyle = `rgba(255,110,60,${0.3 + 0.5 * pr})`; c.lineWidth = 2; c.setLineDash([8, 6]); c.beginPath(); c.ellipse(tx, e.y, d.lob.radius, d.lob.radius * 0.26, 0, 0, 7); c.stroke(); c.setLineDash([]);
        }
        continue;
      }
      const bk = d.shield ? 18 : 0;
      const x0 = e.facing > 0 ? e.x + bk : e.x - s.reach - s.lunge * s.dur, w = s.reach + s.lunge * s.dur - bk;
      c.fillStyle = ws.stipple ? this.stipplePattern(c, pr, ws.danger) : `rgba(${ws.danger},${ws.teleFill[0] + ws.teleFill[1] * pr})`;
      c.fillRect(x0, e.y - s.top, w, s.top - s.bottom);
      c.strokeStyle = `rgba(${ws.danger},${ws.teleLine[0] + ws.teleLine[1] * pr})`; c.lineWidth = 1.5; c.strokeRect(x0, e.y - s.top, w, s.top - s.bottom);
    }
    // the ghost: your best run, see-through, under everything else
    if (o.ghost) {
      const g = o.ghost, gp = g.p;
      art.drawFighter(c, this.playerPose(gp, g, 0, 0.3));
      this.top(c, (o) => { o.font = this.wfont(11); o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillStyle = 'rgba(140,240,255,0.8)'; o.fillText('GHOST', gp.x, gp.y - 118); });
    }
    for (const e of sim.enemies) this.drawBody(c, this.enemyPose(e, sim), this.enemyBody(e, sim, o.reduceMotion));
    for (const e of sim.enemies) this.reachFx(c, e, sim.attackDef(e));
    this.knives(c, sim.projs);
    this.bombs(c, sim.bombs, sim.tick);
    for (const e of sim.enemies) if (e.state !== 'dead') this.overhead(c, e, sim, o);
    if (o.hint) o.hint.forEach((spawn, i) => { const e = sim.enemies.find(q => q.spawn === spawn && q.state !== 'dead'); if (e) this.hintMark(c, e, i + 1); });
    // player
    const p = sim.p, a = p.act;
    const blink = p.invuln > 0 && sim.status === 'running' && Math.floor(p.invuln / 6) % 2 === 0 && !(a && (a.type === 'dash' || a.type === 'pull'));
    for (const g of this.trail) { const k = g.t / 0.26; this.drawBody(c, { ...g.pose, alpha: 0.4 * (1 - k) }, g.body); }
    this.drawBody(c, this.playerPose(p, sim, this.deadAt, blink ? 0.35 : 1), this.playerBody(p, sim, o.reduceMotion, true));
    if (p.slots[0] && sim.status === 'running') {
      const s = p.slots[0], px = p.x, py = p.y - 112, n = Math.max(3, s.uses);
      this.top(c, (o) => {
        o.fillStyle = 'rgba(8,8,16,0.7)'; o.beginPath(); o.roundRect(px - 20, py - 11, 40, 22, 11); o.fill();
        drawHitIcon(o, s.move, px - 9, py, 7, MOVES[s.move].color);
        for (let i = 0; i < n; i++) { o.fillStyle = i < s.uses ? MOVES[s.move].color : 'rgba(255,255,255,0.2)'; o.beginPath(); o.arc(px + 3 + i * (n > 3 ? 4.4 : 6), py, 2.2, 0, 7); o.fill(); }
      });
    }
    void lv;
  }

  /** Hint marker: a numbered tag above an enemy (drawn after the scale-up, so it is the same in every theme). */
  private hintMark(c0: Ctx, e: Enemy, n: number) {
    const d = ENEMIES[e.kind], x = e.x, y = e.y - d.height - 74 + Math.sin(this.clock * 5) * 3;
    this.top(c0, (c) => {
      c.fillStyle = '#14101f'; c.beginPath(); c.moveTo(x - 8, y + 12); c.lineTo(x + 8, y + 12); c.lineTo(x, y + 25); c.closePath(); c.fill();
      c.fillStyle = '#14101f'; c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill();
      c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill();
      c.fillStyle = '#14101f'; c.font = this.wfont(20, 900); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), x, y + 1);
    });
  }

  private overhead(c0: Ctx, e: Enemy, sim: Sim, o: ViewOpts) {
    this.top(c0, (c) => this.overheadNow(c, e, sim, o));
  }

  private overheadNow(c: Ctx, e: Enemy, sim: Sim, o: ViewOpts) {
    const d = ENEMIES[e.kind];
    const y = e.y - d.height - 12;
    // hit points
    const pw = 7, gap = 2, n = e.maxHp, bw = n * (pw + gap) - gap;
    if (!d.boss) {
      for (let i = 0; i < n; i++) { c.fillStyle = i < e.hp ? '#f2f2f6' : 'rgba(255,255,255,0.18)'; c.fillRect(e.x - bw / 2 + i * (pw + gap), y - 4, pw, 5); }
    }
    const by = y - 18;
    if (e.state === 'warn') {
      const pr = Math.min(1, e.t / (sim.warnOf(e) * HZ));
      // the "!" pops in with a little overshoot
      const pk = o.reduceMotion ? 1 : Math.min(1, e.t / HZ / 0.14) - 1, pop = o.reduceMotion ? 1 : 1 + 2.7 * pk * pk * pk + 1.7 * pk * pk;
      c.save(); c.translate(e.x, by); c.scale(pop, pop); c.translate(-e.x, -by);
      c.fillStyle = '#ff3b4a'; c.beginPath(); c.arc(e.x, by, 12, 0, 7); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.arc(e.x, by, 15, -Math.PI / 2, -Math.PI / 2 + pr * Math.PI * 2); c.stroke();
      c.fillStyle = '#fff'; c.font = this.wfont(17, 900); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', e.x, by + 1);
      // a copying fighter says which move is coming: its icon stays beside the warning
      if (d.copies && e.copy) drawEnemyBadge(c, e.kind, e.x + 30, by, 11, e.copy);
      c.restore();
    } else if (e.pair) {
      // an Elite shows both of its moves; the one it uses next is lit and larger
      for (const k of [0, 1] as const) {
        const next = e.pi === k, bx = e.x + (k ? 17 : -17);
        drawEnemyBadge(c, e.kind, bx, by, next ? 12 : 9, e.pair[k]);
        c.strokeStyle = next ? '#ffffff' : 'rgba(255,255,255,0.35)'; c.lineWidth = next ? 3 : 1.5; c.beginPath(); c.arc(bx, by, next ? 15 : 11.5, 0, 7); c.stroke();
      }
    } else {
      drawEnemyBadge(c, e.kind, e.x, by, 11, d.copies ? e.show : null);
    }
    if (e.stolen) {
      // The Collector holds what he took from you, over his head, until you hit him
      const sy = by - 34;
      c.fillStyle = 'rgba(10,8,20,0.8)'; c.beginPath(); c.arc(e.x, sy, 17, 0, 7); c.fill();
      c.strokeStyle = '#ffd25a'; c.lineWidth = 3; c.setLineDash([5, 4]); c.beginPath(); c.arc(e.x, sy, 19, 0, 7); c.stroke(); c.setLineDash([]);
      drawHitIcon(c, e.stolen.move, e.x, sy, 11, MOVES[e.stolen.move].color);
      c.font = this.wfont(11, 800); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = '#14101f'; c.strokeText('YOURS: HIT HIM', e.x, sy - 25); c.fillStyle = '#ffd25a'; c.fillText('YOURS: HIT HIM', e.x, sy - 25);
    }
    if (d.shield) { // a small shield: bright while it covers its front, dim when knocked aside
      const sx = e.x + 24, off = e.shieldOff > 0;
      c.fillStyle = off ? 'rgba(143,180,224,0.3)' : '#8fb4e0'; c.strokeStyle = '#0b0d16'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(sx - 7, by - 8); c.lineTo(sx + 7, by - 8); c.lineTo(sx + 7, by + 2); c.quadraticCurveTo(sx + 7, by + 9, sx, by + 11); c.quadraticCurveTo(sx - 7, by + 9, sx - 7, by + 2); c.closePath(); c.fill(); c.stroke();
    }
    void sim; void o;
  }

  private worldFx(c: Ctx) {
    for (const f of this.fx) {
      const k = f.t / f.life;
      c.save();
      if (f.type === 'spark') {
        c.strokeStyle = f.color; c.lineWidth = 3 * (1 - k) + 0.5; c.lineCap = 'round';
        const n = f.n ?? 8;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.3, r0 = 6 + 10 * k, r1 = 14 + 26 * k; c.beginPath(); c.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0); c.lineTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); c.stroke(); }
        c.fillStyle = `rgba(255,255,255,${0.9 * (1 - k)})`; c.beginPath(); c.arc(f.x, f.y, 10 * (1 - k) + 2, 0, 7); c.fill();
      } else if (f.type === 'ring') {
        c.strokeStyle = f.color; c.globalAlpha = 1 - k; c.lineWidth = 4 * (1 - k) + 1; c.beginPath(); c.ellipse(f.x, f.y, (f.n ?? 46) * k + 6, ((f.n ?? 46) * k + 6) * (f.n ? 0.28 : 1), 0, 0, 7); c.stroke();
      } else if (f.type === 'dust') {
        c.fillStyle = f.color; c.globalAlpha = 0.5 * (1 - k); const i = f.n ?? 0;
        c.beginPath(); c.arc(f.x + Math.sin(i * 2.3) * 14 * k, f.y - 10 * k - (i % 3) * 3 * k, 4 + 7 * k, 0, 7); c.fill();
      } else if (f.type === 'text') {
        const a = 1 - k * k, txt = f.text!, tx = f.x, ty = f.y - 26 * k, col = f.color;
        this.top(c, (o) => { o.globalAlpha = a; o.font = this.wfont(15); o.textAlign = 'center'; o.textBaseline = 'middle'; o.lineWidth = 4; o.lineJoin = 'round'; o.strokeStyle = '#0b0d16'; o.strokeText(txt, tx, ty); o.fillStyle = col; o.fillText(txt, tx, ty); o.globalAlpha = 1; });
      } else if (f.type === 'lash') {
        // a chain or line from (x,y) to (x2,y2); `n` marks a long-lived burn trail
        c.globalAlpha = 1 - k; c.lineCap = 'round';
        c.strokeStyle = '#0b0d16'; c.lineWidth = f.n ? 8 : 6; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x2!, f.y2!); c.stroke();
        c.strokeStyle = f.color; c.lineWidth = f.n ? 4.5 : 3.4; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x2!, f.y2!); c.stroke(); c.setLineDash([]);
      } else if (f.type === 'boom') {
        const boom = this.theme.boom, r = f.n ?? 90;
        if (boom) { const fr = Math.min(15, Math.floor(k * 16)), sz = r * 2.0; c.imageSmoothingEnabled = false; c.globalAlpha = 0.85 * (1 - k * 0.6); c.drawImage(boom, fr * 80, 0, 80, 80, f.x - sz / 2, f.y - sz + sz * 0.1, sz, sz); }
        else { c.fillStyle = f.color; c.globalAlpha = 0.6 * (1 - k); c.beginPath(); c.arc(f.x, f.y - 30, r * (0.4 + 0.6 * k), 0, 7); c.fill(); }
        c.strokeStyle = f.color; c.globalAlpha = 0.8 * (1 - k); c.lineWidth = 3; c.beginPath(); c.ellipse(f.x, f.y, r * Math.min(1, k * 2.5), r * 0.26 * Math.min(1, k * 2.5), 0, 0, 7); c.stroke();
      } else if (f.type === 'wave') {
        // the palm wave: arcs that run out along the line it covers
        const dir = f.x2 ?? 1, reach = f.n ?? 200;
        c.translate(f.x, f.y); c.scale(dir, 1); c.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const r = Math.max(8, reach * Math.min(1, k * 1.25) - i * 34);
          c.globalAlpha = (1 - k) * (1 - i * 0.25);
          c.strokeStyle = '#0b0d16'; c.lineWidth = 9 * (1 - k * 0.5); c.beginPath(); c.arc(0, 0, r, -0.8, 0.8); c.stroke();
          c.strokeStyle = f.color; c.lineWidth = 5 * (1 - k * 0.5); c.beginPath(); c.arc(0, 0, r, -0.8, 0.8); c.stroke();
        }
      } else if (f.type === 'slab') {
        drawSlab(c, f.x, f.x2!, f.y, this.theme.world, { dy: 650 * k * k, rot: 0.3 * k, alpha: 1 - k * k, crack: 1 });
      } else if (f.type === 'puff') {
        // dust kicked up sideways (run, take-off, landing)
        const dir = f.x2 ?? 1, i = f.n ?? 0;
        c.fillStyle = f.color; c.globalAlpha = 0.55 * (1 - k);
        c.beginPath(); c.arc(f.x + dir * (14 + 10 * i) * k, f.y - 4 * k - i * 2, 3 + 6 * k, 0, 7); c.fill();
      } else if (f.type === 'flare') {
        // the flash of an impact: a white core and a short starburst, biggest on the first frames
        const r = f.n ?? 40, dir = f.x2 ?? 1, a = (1 - k) * (1 - k);
        c.globalAlpha = a; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(f.x, f.y, r * 0.3 * (0.6 + k), 0, 7); c.fill();
        c.strokeStyle = f.color; c.lineWidth = 4 * (1 - k) + 1; c.lineCap = 'round';
        for (const [ax, ay, len] of [[dir, 0, 1], [dir, -0.7, 0.7], [dir, 0.7, 0.7], [-dir, 0, 0.45]] as const) {
          c.beginPath(); c.moveTo(f.x + ax * r * 0.15, f.y + ay * r * 0.15); c.lineTo(f.x + ax * r * len * (0.45 + 0.75 * k), f.y + ay * r * len * (0.45 + 0.75 * k)); c.stroke();
        }
      } else if (f.type === 'streak') {
        c.strokeStyle = f.color; c.globalAlpha = 0.7 * (1 - k); c.lineWidth = 3; const dir = f.x2 ?? 1;
        for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(f.x - dir * 6, f.y + i * 9); c.lineTo(f.x - dir * (60 + 120 * k), f.y + i * 9); c.stroke(); }
      }
      c.restore();
    }
  }
}

export { drawFlame, drawEnemyBadge };
