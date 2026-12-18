import { H, W } from '../data/tuning';
import type { Level, Platform } from '../data/types';
import type { ThemeId } from '../data/themes';
import type { Bomb, Proj } from '../sim/types';
import { ART_FALLBACK, type FighterArt, type FighterPose } from './art';
import { HUD_STYLES, WORLD_STYLES, type Ctx, type HudStyle, type SceneArgs, type Theme, type WorldStyle } from './theme';
import { drawGantries } from './world';

/**
 * Theme made of data: `art/themes/<id>/theme.json` plus the pictures it names (format in DESIGN.md, "Art themes").
 * Fighters come from one sheet, scenery from a few tiled pictures per district.
 */

type Frame = number[]; // x, y, w, h, ax, ay (image px; ax, ay = the foot point)
interface AnimJson { f: Frame[]; fps?: number; spin?: boolean }
interface FighterJson { scale: number; anims: Record<string, AnimJson>; /** optional: where a shield is held, image px from the foot (forward, up) */ shield?: [number, number]; spin?: boolean }
type PropJson = number[]; // x, y, w, h, ax, ay, scale
interface LayerJson { img: string; scale: number; y: number; par: number; speed?: number }
interface SceneJson {
  sky: string;
  layers?: LayerJson[];
  ground?: { img: string; scale: number; up: number; fill: string; edge: string };
  ledge?: { img: string; scale: number; up: number; cap: number };
  pit?: [string, string];
}
export interface ThemeJson {
  smooth?: boolean; sheet: string;
  fighters: Record<string, FighterJson>;
  props?: { shield?: PropJson; shieldOff?: PropJson; knife?: PropJson; bomb?: PropJson };
  scenes?: Record<string, SceneJson>;
}
type Pic = HTMLImageElement | HTMLCanvasElement;

const loadImg = (src: string): Promise<HTMLImageElement> =>
  new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('failed to load ' + src)); i.src = src; });

const whiteCopy = (img: Pic): HTMLCanvasElement => {
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const x = cv.getContext('2d')!; x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
  return cv;
};

/** Animations that may be missing, and what to show instead (first one present wins). */
const FALLBACK: Record<string, string[]> = {
  attack: ['attack', 'strike', 'idle'], strike: ['strike', 'attack', 'idle'],
  warn: ['warn', 'idle'], recover: ['recover', 'idle'], stun: ['stun', 'hurt', 'idle'],
  fall: ['fall', 'jump', 'hurt', 'idle'], burn: ['burn', 'jump', 'hurt', 'idle'], dash: ['dash', 'jump', 'hurt', 'idle'],
  slam: ['slam', 'jump', 'hurt', 'idle'], air: ['air', 'jump', 'hurt', 'idle'], jump: ['jump', 'hurt', 'idle'],
  run: ['run', 'idle'], hurt: ['hurt', 'idle'], dead: ['dead', 'hurt', 'idle'], idle: ['idle'],
};

function check(j: ThemeJson, partial = false): void {
  if (!j || typeof j.sheet !== 'string' || !j.fighters || (!partial && !j.fighters.player)) throw new Error('theme.json: needs "sheet" and "fighters.player"');
  for (const [k, f] of Object.entries(j.fighters)) {
    if (!(f.scale > 0) || !f.anims?.idle?.f?.length) throw new Error(`theme.json: fighter "${k}" needs a scale and an idle animation`);
  }
}

class AtlasArt implements FighterArt {
  private white: HTMLCanvasElement;
  private shadowRx = new Map<string, number>();
  constructor(private j: ThemeJson, private sheet: Pic, private smooth: boolean) { this.white = whiteCopy(sheet); }

  private fighter(kind: string): FighterJson {
    const fb = ART_FALLBACK[kind as keyof typeof ART_FALLBACK];
    return this.j.fighters[kind] ?? (fb ? this.j.fighters[fb] : undefined) ?? this.j.fighters.boxer ?? this.j.fighters.player;
  }
  /** Does this theme file have its own art for the fighter (a partial theme only draws those)? */
  has(kind: string): boolean { return !!this.j.fighters[kind]; }

  private resolve(f: FighterJson, p: FighterPose): AnimJson {
    const chain = (p.anim === 'attack' || p.anim === 'strike') && p.move ? [`attack:${p.move}`, ...(FALLBACK[p.anim])] : FALLBACK[p.anim] ?? ['idle'];
    for (const k of chain) if (f.anims[k]?.f?.length) return f.anims[k];
    return f.anims.idle;
  }

  private frameOf(a: AnimJson, p: FighterPose): Frame {
    const n = a.f.length;
    let i = 0;
    if (n > 1) {
      if (a.fps) i = p.anim === 'dead' ? Math.min(n - 1, Math.floor(Math.max(0, p.t) * a.fps)) : Math.floor(Math.max(0, p.t) * a.fps) % n;
      else if (p.anim === 'attack' || p.anim === 'warn' || p.anim === 'strike') i = Math.min(n - 1, Math.floor(p.progress * n));
      else i = n - 1;
    }
    return a.f[i];
  }

  drawFighter(c: Ctx, p: FighterPose): void {
    const f = this.fighter(p.kind), s = f.scale, a = this.resolve(f, p), fr = this.frameOf(a, p);
    const [sx, sy, sw, sh, ax, ay] = fr;
    const alpha = p.alpha * (p.anim === 'dead' ? Math.max(0, 1 - p.t * 2.2) : 1);
    c.save();
    c.imageSmoothingEnabled = this.smooth;
    c.globalAlpha = alpha;
    if (p.anim !== 'dead') {
      let rx = this.shadowRx.get(p.kind);
      if (rx === undefined) { const i0 = f.anims.idle.f[0]; rx = Math.min(44, Math.max(14, i0[2] * s * 0.3)); this.shadowRx.set(p.kind, rx); }
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(p.x, p.y, rx, 4.5, 0, 0, 7); c.fill();
    }
    c.translate(p.x, p.y);
    if (p.kind !== 'player' && p.anim === 'warn') c.translate(Math.sin(p.t * 55) * 1.5 * p.progress * p.facing, 0);
    if ((a.spin || f.spin) && p.anim === 'air') {
      const px = (sw / 2 - ax) * s * p.facing, py = (sh / 2 - ay) * s;
      c.translate(px, py); c.rotate(-p.facing * p.t * 10); c.translate(-px, -py);
    }
    c.save();
    c.scale(p.facing * s, s);
    c.drawImage(this.sheet, sx, sy, sw, sh, -ax, -ay, sw, sh);
    if (p.flash > 0) { c.globalAlpha = alpha * 0.85; c.drawImage(this.white, sx, sy, sw, sh, -ax, -ay, sw, sh); c.globalAlpha = alpha; }
    c.restore();
    c.restore();
    c.save(); c.globalAlpha = alpha;
    if (p.shield && (p.kind === 'shield' || p.kind === 'conductor')) this.drawShield(c, p, f, fr);
    if (p.anim === 'stun') {
      c.fillStyle = '#ffe14a';
      const top = p.y - ay * s + 2, r = Math.max(2, 1.1 * s);
      for (let i = 0; i < 3; i++) { const t = p.t * 6 + i * 2.1; c.beginPath(); c.arc(p.x + Math.cos(t) * 9 * s * 0.6, top + Math.sin(t) * 2.5 * s * 0.5, r, 0, 7); c.fill(); }
    }
    c.restore();
  }

  /** The shield prop, held in front of the body; up, knocked aside (own picture, or tilted and dim) or just stopped a hit. */
  private drawShield(c: Ctx, p: FighterPose, f: FighterJson, fr: Frame): void {
    const pr = this.j.props, up = pr?.shield; if (!up) return;
    const off = p.shield === 'off', pic = off && pr?.shieldOff?.length ? pr.shieldOff : up;
    const [sx, sy, sw, sh, ax, ay, ps] = pic;
    const [dx, dy] = f.shield ?? [fr[2] * 0.32, fr[5] * 0.55];
    c.save();
    c.imageSmoothingEnabled = this.smooth;
    c.translate(p.x + p.facing * dx * f.scale, p.y - dy * f.scale);
    if (off && pic === up) { c.rotate(p.facing * 1.1); c.globalAlpha *= 0.55; }
    c.scale(p.facing * ps, ps);
    c.drawImage(this.sheet, sx, sy, sw, sh, -ax, -ay, sw, sh);
    if (p.shield === 'block') {
      c.globalAlpha = 0.85; c.drawImage(this.white, sx, sy, sw, sh, -ax, -ay, sw, sh);
      c.globalAlpha = 1; c.strokeStyle = '#ffffff'; c.lineWidth = 2 / ps; c.strokeRect(-ax - 2, -ay - 2, sw + 4, sh + 4);
    }
    c.restore();
  }

  prop(c: Ctx, kind: 'knife' | 'bomb', x: number, y: number, dir: number): boolean {
    const pr = this.j.props?.[kind]; if (!pr || pr.length < 7) return false;
    const [sx, sy, sw, sh, ax, ay, ps] = pr;
    c.save(); c.imageSmoothingEnabled = this.smooth; c.translate(x, y); c.scale(dir * ps, ps);
    c.drawImage(this.sheet, sx, sy, sw, sh, -ax, -ay, sw, sh);
    c.restore();
    return true;
  }
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

export class AtlasTheme implements Theme {
  readonly lowRes = false;
  readonly smooth: boolean;
  readonly hud: HudStyle;
  readonly world: WorldStyle;
  readonly art: AtlasArt;
  private scale = 1;
  private scene: SceneJson | null = null;

  private constructor(readonly id: ThemeId, private j: ThemeJson, sheet: Pic, private pics: Map<string, Pic>) {
    this.smooth = !!j.smooth;
    this.hud = HUD_STYLES[id]; this.world = WORLD_STYLES[id];
    this.art = new AtlasArt(j, sheet, this.smooth);
  }

  /** Loads only this theme's files. Rejects (missing file, bad JSON) so the caller can keep the theme that works. */
  static async load(id: ThemeId): Promise<AtlasTheme> {
    const t = await AtlasTheme.fetchTheme(id, false);
    if (!t) throw new Error(`theme ${id}: theme.json not found`);
    return t;
  }

  /** The six-colour theme's own theme.json (Phase 3 fighters and the D4 and D5 scenes only): null, quietly, when there is none or it is unusable. */
  static async loadPartial(id: ThemeId): Promise<AtlasTheme | null> {
    try { return await AtlasTheme.fetchTheme(id, true); } catch { return null; }
  }

  private static async fetchTheme(id: ThemeId, partial: boolean): Promise<AtlasTheme | null> {
    const dir = `art/themes/${id}/`;
    const res = await fetch(dir + 'theme.json');
    if (!res.ok) { if (partial) return null; throw new Error(`theme ${id}: theme.json not found (${res.status})`); }
    const j = (await res.json()) as ThemeJson;
    check(j, partial);
    const names = new Set<string>();
    for (const sc of Object.values(j.scenes ?? {})) { for (const l of sc.layers ?? []) names.add(l.img); if (sc.ground) names.add(sc.ground.img); if (sc.ledge) names.add(sc.ledge.img); }
    const [sheet, ...loaded] = await Promise.all([loadImg(dir + j.sheet), ...[...names].map(n => loadImg(dir + n))]);
    return new AtlasTheme(id, j, sheet, new Map([...names].map((n, i) => [n, loaded[i]] as [string, Pic])));
  }

  /** Partial themes: does this file draw the fighter, or the room's scenery? */
  hasFighter(kind: string): boolean { return this.art.has(kind); }
  hasScene(level: Level): boolean { return !!this.j.scenes?.[level.district]; }

  setLevel(level: Level): void {
    const sc = this.j.scenes ?? {};
    const key = level.district === 'D3' && level.look === 'inside' ? 'D3in' : level.district;
    // D4 and D5 look like D2 until a theme has its own pictures for them
    const late = level.district === 'D4' || level.district === 'D5' ? sc.D2 : undefined;
    this.scene = sc[key] ?? late ?? sc[level.district] ?? sc.D1 ?? Object.values(sc)[0] ?? null;
  }

  /** For a theme drawn into a smaller picture (the six-colour one): device pixels per game unit. */
  setScale(s: number): void { this.scale = s; }

  beginWorld(main: Ctx, scale: number): Ctx {
    this.scale = scale;
    main.setTransform(scale, 0, 0, scale, 0, 0); main.imageSmoothingEnabled = this.smooth;
    return main;
  }
  endWorld(main: Ctx): void { main.setTransform(1, 0, 0, 1, 0, 0); }

  drawKnife(c: Ctx, k: Proj): boolean { return this.art.prop(c, 'knife', k.x, k.y, Math.sign(k.vx) || 1); }
  drawBomb(c: Ctx, b: Bomb, by: number): boolean { return this.art.prop(c, 'bomb', b.x, by, 1); }

  /** Position on a whole device pixel (crisp pixels), or as it is for smooth themes. */
  private px(v: number): number { return this.smooth ? v : Math.round(v * this.scale) / this.scale; }

  drawScene(c: Ctx, a: SceneArgs): void {
    const sc = this.scene, { level: lv, plats, cam, clock, motion } = a;
    c.imageSmoothingEnabled = this.smooth;
    if (!sc) { c.fillStyle = '#1b1b24'; c.fillRect(0, 0, W, H); this.floors(c, lv, plats, cam, null); drawGantries(c, lv, cam); return; }
    c.fillStyle = sc.sky; c.fillRect(0, 0, W, H);
    const seam = 1 / this.scale;
    for (const L of sc.layers ?? []) {
      const img = this.pics.get(L.img); if (!img) continue;
      const tw = img.width * L.scale, th = img.height * L.scale, off = mod(cam * L.par + clock * (L.speed ?? 0) * motion, tw);
      for (let x = -off; x < W; x += tw) c.drawImage(img, this.px(x), this.px(L.y), tw + seam, th);
    }
    if (sc.pit) {
      const g = c.createLinearGradient(0, 300, 0, H); g.addColorStop(0, sc.pit[0]); g.addColorStop(1, sc.pit[1]);
      c.fillStyle = g; c.fillRect(0, 300, W, H - 300);
    }
    this.floors(c, lv, plats, cam, sc);
    drawGantries(c, lv, cam);
  }

  private floors(c: Ctx, lv: Level, plats: Platform[], cam: number, sc: SceneJson | null): void {
    const inside = lv.look === 'inside', seam = 1 / this.scale;
    for (const q of plats) {
      const x0 = this.px(q.x0 - cam), w = q.x1 - q.x0;
      if (x0 > W || x0 + w < 0) continue;
      if (q.kind === 'ground') {
        const gr = sc?.ground, img = gr ? this.pics.get(gr.img) : undefined;
        const top = q.y - (gr?.up ?? 0);
        c.save(); c.beginPath(); c.rect(x0, top, w, H - top + 2); c.clip();
        c.fillStyle = gr?.fill ?? '#25222e'; c.fillRect(x0, top, w, H - top + 2);
        if (gr && img) {
          const tw = img.width * gr.scale, th = img.height * gr.scale;
          for (let px = 0; px * tw < w; px++) c.drawImage(img, this.px(x0 + px * tw), top, tw + seam, th);
          c.fillStyle = gr.fill; c.fillRect(x0, top + th - 0.5, w, H - top - th + 2.5);
        }
        const leftPit = q.x0 > 0 && !inside, rightPit = q.x1 < lv.width && !inside;
        if (gr?.edge) { c.fillStyle = gr.edge; if (leftPit) c.fillRect(x0, top, 7, H - top); if (rightPit) c.fillRect(x0 + w - 7, top, 7, H - top); }
        // hazard stripes on the lip over a pit
        const stripe = (sx: number) => {
          c.save(); c.beginPath(); c.rect(sx, q.y + 1, 40, 9); c.clip();
          for (let i = -2; i < 8; i++) { c.fillStyle = i % 2 ? '#ffd25a' : '#14121c'; c.beginPath(); c.moveTo(sx + i * 10, q.y + 10); c.lineTo(sx + i * 10 + 10, q.y + 1); c.lineTo(sx + i * 10 + 20, q.y + 1); c.lineTo(sx + i * 10 + 10, q.y + 10); c.fill(); }
          c.restore();
        };
        if (leftPit) stripe(x0);
        if (rightPit) stripe(x0 + w - 40);
        // a moving carriage shows its rails: arrows on the side, so it does not read as a fixed roof
        const base = lv.platforms.find(o => o.id === q.id);
        if (base && q.x0 !== base.x0) { c.fillStyle = 'rgba(255,255,255,0.2)'; for (let ax = x0 + 20; ax < x0 + w - 20; ax += 140) { c.beginPath(); c.moveTo(ax, q.y + 30); c.lineTo(ax + 14, q.y + 36); c.lineTo(ax, q.y + 42); c.fill(); } }
        c.restore();
      } else {
        const le = sc?.ledge, img = le ? this.pics.get(le.img) : undefined;
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x0 + 4, q.y + 10, w, 8);
        if (le && img) {
          const s = le.scale, cap = Math.min(le.cap, img.width / 2), y = q.y - le.up, th = img.height * s, cw = cap * s, mw = (img.width - 2 * cap) * s;
          c.drawImage(img, 0, 0, cap, img.height, x0, y, cw, th);
          c.drawImage(img, img.width - cap, 0, cap, img.height, x0 + w - cw, y, cw, th);
          if (mw > 0) {
            c.save(); c.beginPath(); c.rect(x0 + cw, y, w - 2 * cw, th); c.clip();
            for (let x = x0 + cw; x < x0 + w - cw; x += mw) c.drawImage(img, cap, 0, img.width - 2 * cap, img.height, this.px(x), y, mw + seam, th);
            c.restore();
          }
        } else { c.fillStyle = '#4a4a5c'; c.fillRect(x0, q.y, w, 12); c.fillStyle = '#8a8aa0'; c.fillRect(x0, q.y, w, 3); }
      }
    }
  }
}
