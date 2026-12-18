import { H, W } from '../data/tuning';
import type { Level } from '../data/types';
import { SilhouetteArt, type FighterArt } from './art';
import type { LayerKind, LayerPost } from './background';
import { AtlasTheme } from './atlas';
import { SpriteArt, type SpriteFilter, type StageImages } from './sprites';
import { ClassicWorld } from './world';
import { HUD_STYLES, WORLD_STYLES, type Ctx, type HudStyle, type SceneArgs, type Theme, type WorldStyle } from './theme';

/** The six-colour theme: the current art, converted to six colours and drawn at 480 x 270, then scaled up without smoothing. */
export const PALETTE_HEX = ['#14101f', '#3b2350', '#7a2f5c', '#e8433f', '#ffb25a', '#fff1cf'] as const;
const PAL: [number, number, number][] = PALETTE_HEX.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
const SW = 480, SH = 270;

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map(r => r.map(v => v / 16 - 0.47));
const lum = (r: number, g: number, b: number) => (0.3 * r + 0.59 * g + 0.11 * b) / 255;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ------------------------------------------------------------------------------ the per-frame palette pass

/** 5 bits per channel -> packed little-endian RGBA of the nearest palette colour. Red is kept for clearly red pixels (danger), everything else goes by brightness. */
const LUT = (() => {
  const lut = new Uint32Array(32768);
  const packed = PAL.map(([r, g, b]) => (255 << 24) | (b << 16) | (g << 8) | r);
  for (let i = 0; i < 32768; i++) {
    const r = ((i >> 10) & 31) * 255 / 31, g = ((i >> 5) & 31) * 255 / 31, b = (i & 31) * 255 / 31, l = lum(r, g, b);
    const red = r > 105 && r - Math.max(g, b) > 42 && g < 0.55 * r && b < 0.6 * r;
    lut[i] = packed[red ? 3 : l < 0.115 ? 0 : l < 0.215 ? 1 : l < 0.48 ? 2 : l < 0.82 ? 4 : 5] >>> 0;
  }
  return lut;
})();

function snapToPalette(ctx: CanvasRenderingContext2D): void {
  const id = ctx.getImageData(0, 0, SW, SH), px = new Uint32Array(id.data.buffer);
  for (let i = 0; i < px.length; i++) {
    const v = px[i];
    px[i] = LUT[(((v & 255) >> 3) << 10) | ((((v >> 8) & 255) >> 3) << 5) | (((v >> 16) & 255) >> 3)];
  }
  ctx.putImageData(id, 0, 0);
}

// ------------------------------------------------------------------------------ load-time conversions

const withPixels = (cv: HTMLCanvasElement, fn: (d: Uint8ClampedArray, w: number, h: number) => void): HTMLCanvasElement => {
  const c = cv.getContext('2d', { willReadFrequently: true })!, id = c.getImageData(0, 0, cv.width, cv.height);
  fn(id.data, cv.width, cv.height); c.putImageData(id, 0, 0); return cv;
};
const put = (d: Uint8ClampedArray, i: number, p: [number, number, number]) => { d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = 255; };

/** [lowest palette index, highest, brightness gain]: backgrounds stay in the dark part of the palette so fighters read against them. */
const LAYER_RANGE: Record<LayerKind, [number, number, number]> = { sky: [1, 2.35, 3.4], far: [0.8, 2.15, 2.8], mid: [0.5, 2.3, 2.4], near: [0, 2.0, 1.9] };

/** A cached background layer -> half-size picture in palette colours 0..2 with ordered dithering (cream only for the moon). Fixed to the picture, so it does not shimmer when scrolled. */
export const quantLayer: LayerPost = (cv, kind) => {
  const dw = Math.ceil(cv.width / 2), dh = Math.ceil(cv.height / 2);
  const small = document.createElement('canvas'); small.width = dw; small.height = dh;
  const sc = small.getContext('2d', { willReadFrequently: true })!; sc.imageSmoothingQuality = 'high'; sc.drawImage(cv, 0, 0, dw, dh);
  const [lo, hi, gain] = LAYER_RANGE[kind];
  withPixels(small, (d, w, h) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 110) { d[i + 3] = 0; continue; }
      const l = lum(d[i], d[i + 1], d[i + 2]);
      if (kind === 'sky' && l > 0.88) { put(d, i, PAL[5]); continue; }
      const f = lo + clamp(l * gain, 0, 1) * (hi - lo) + BAYER[y & 3][x & 3] * 0.9;
      put(d, i, PAL[clamp(Math.round(f), 0, 2)]);
    }
  });
  (small as HTMLCanvasElement & { k?: number }).k = 2;
  return small;
};

/** Scenery drawn straight onto the world (floor tiles, deck girders, roof props): same palette, same size. */
const quantScenery = (cv: HTMLCanvasElement): HTMLCanvasElement => {
  const [lo, hi, gain] = LAYER_RANGE.near;
  return withPixels(cv, (d, w, h) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 110) { d[i + 3] = 0; continue; }
      const f = lo + clamp(lum(d[i], d[i + 1], d[i + 2]) * gain * 1.25, 0, 1) * (hi - lo) + BAYER[y & 3][x & 3] * 0.9;
      put(d, i, PAL[clamp(Math.round(f), 0, 2)]);
    }
  });
};

/**
 * Fighter frames: the full range of the palette, flat (no dither), plus a dark outline so they stand out. Red belongs to the player;
 * enemies drop one step (red -> purple, purple -> dark) so a red shape on screen means danger or you.
 */
const quantFighter = (cv: HTMLCanvasElement, foe: boolean, cellW: number): HTMLCanvasElement => withPixels(cv, (d, w, h) => {
  const solid = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (d[i + 3] < 100) { d[i + 3] = 0; continue; }
    solid[p] = 1;
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, l = lum(d[i], d[i + 1], d[i + 2]);
    let k = l > 0.56 ? 5 : l > 0.4 ? 4 : r > 0.55 && g < 0.35 && b < 0.5 ? 3 : l > 0.2 ? 2 : 0;
    if (foe) k = k === 2 ? 0 : k === 3 ? 2 : k;
    put(d, i, PAL[k]);
  }
  // outline inside each frame cell
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x; if (solid[p]) continue;
    const cx = x % cellW;
    if ((cx > 0 && solid[p - 1]) || (cx < cellW - 1 && x + 1 < w && solid[p + 1]) || (y > 0 && solid[p - w]) || (y + 1 < h && solid[p + w])) put(d, p * 4, PAL[0]);
  }
});

const FILTER: SpriteFilter = {
  fighter: (cv, foe, cellW) => quantFighter(cv, foe, cellW),
  scenery: quantScenery,
  layer: (cv) => quantScenery(cv),
};

// ------------------------------------------------------------------------------ the theme

export class SixTheme implements Theme {
  readonly id = 'six' as const;
  readonly smooth = false;
  readonly lowRes = true;
  readonly hud: HudStyle = HUD_STYLES.six;
  readonly world: WorldStyle = WORLD_STYLES.six;
  art: FighterArt;
  /** Optional art/themes/six/theme.json: the Phase 3 fighters and the D4 and D5 scenes, drawn through the shared atlas code. Everything else stays in code. */
  private extra: AtlasTheme | null = null;
  private base: FighterArt;
  private useExtra = false;
  private scene = new ClassicWorld({ post: quantLayer, snap: true });
  private low: HTMLCanvasElement;
  private lc: CanvasRenderingContext2D;
  /** milliseconds the last palette pass + scale-up took (a testing aid, see `window.__bfCost` under ?debug) */
  passMs = 0;

  /** With no sprites the drawn silhouettes are used (they pass through the same palette pass). */
  constructor(sprites: SpriteArt | null = null) {
    this.base = sprites ?? new SilhouetteArt();
    this.art = { drawFighter: (c, p) => { const x = this.extra; (x && x.hasFighter(p.kind) ? x.art : this.base).drawFighter(c, p); } };
    this.scene.stage = sprites?.stage ?? null;
    this.low = document.createElement('canvas'); this.low.width = SW; this.low.height = SH;
    this.lc = this.low.getContext('2d', { willReadFrequently: true })!;
  }

  static async load(): Promise<SixTheme> {
    const t = new SixTheme(await SpriteArt.load(FILTER));
    t.extra = await AtlasTheme.loadPartial('six'); // quiet fallback: without the file the new fighters and rooms use the old art
    return t;
  }

  get boom(): CanvasImageSource | null { return this.scene.stage?.train.boom ?? null; }

  setLevel(level: Level): void {
    this.scene.setLevel(level);
    this.useExtra = !!this.extra && this.extra.hasScene(level);
    if (this.useExtra) this.extra!.setLevel(level);
  }

  /** A css colour -> the palette colour it snaps to (alpha kept). Cached. */
  private mapped = new Map<string, string>();
  private remap(css: string): string {
    const hit = this.mapped.get(css); if (hit) return hit;
    let out = css;
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(css), q = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(css);
    let rgb: number[] | null = null, a = '';
    if (m) { const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; rgb = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
    else if (q) { rgb = [+q[1], +q[2], +q[3]]; a = q[4] ?? ''; }
    if (rgb) {
      const v = LUT[(clamp(rgb[0] | 0, 0, 255) >> 3 << 10) | (clamp(rgb[1] | 0, 0, 255) >> 3 << 5) | (clamp(rgb[2] | 0, 0, 255) >> 3)];
      const r = v & 255, g = (v >> 8) & 255, b = (v >> 16) & 255;
      out = a ? `rgba(${r},${g},${b},${a})` : `rgb(${r},${g},${b})`;
    }
    this.mapped.set(css, out); return out;
  }
  private proxy: Ctx | null = null;
  overlayCtx(main: Ctx): Ctx {
    if (this.proxy && (this.proxy as unknown as { __t?: Ctx }).__t === main) return this.proxy;
    const p = new Proxy(main, {
      get: (t, k) => { if (k === '__t') return t; const v = (t as never)[k]; return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(t) : v; },
      set: (t, k, v) => { (t as never)[k] = ((k === 'fillStyle' || k === 'strokeStyle') && typeof v === 'string' ? this.remap(v) : v) as never; return true; },
    });
    this.proxy = p; return p;
  }

  beginWorld(): Ctx {
    const c = this.lc;
    c.setTransform(SW / W, 0, 0, SH / H, 0, 0); c.imageSmoothingEnabled = false; c.globalAlpha = 1;
    this.extra?.setScale(SW / W);
    return c;
  }
  drawScene(c: Ctx, a: SceneArgs): void { if (this.useExtra) this.extra!.drawScene(c, a); else this.scene.draw(c, a); }
  endWorld(main: Ctx, cw: number, ch: number): void {
    const t0 = performance.now();
    this.lc.setTransform(1, 0, 0, 1, 0, 0);
    snapToPalette(this.lc);
    main.setTransform(1, 0, 0, 1, 0, 0); main.imageSmoothingEnabled = false;
    main.drawImage(this.low, 0, 0, SW, SH, 0, 0, cw, ch);
    this.passMs = performance.now() - t0;
  }
}

export type { StageImages };
