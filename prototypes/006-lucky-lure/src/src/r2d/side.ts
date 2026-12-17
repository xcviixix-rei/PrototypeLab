// The "Side view" art style (GDD §11.6): the water cut open. Metres away from the angler become metres of
// depth at the same scale, so distances, lure radii and clicks mean the same as on the top-down board; the
// ring sits around the hook under water and the fish are dark shapes seen from the side.
import { canvas, ctx2d, hash, blit, disc, ring, line, mix, shade, type Ctx } from './pix';
import { Layout, ROD_SPOTS, ART_ROWS, type ZoneArt } from './board';
import { View, SHADOW_SCALE } from './view';
import { SPR } from './sprites';
import { FISH, fishFrames, drawFishAt } from './fishart';
import { FACE, nature, type NatureId } from './pack';
import { autumn, falls, lit as multiplied, millWheel, prop, type FALL } from './places';
import { TUNING } from '../data/tuning';
import { SPECIES, type ZoneId } from '../data/species';
import type { CatchResult, Game, Rod, Shadow } from '../sim/game';

const W = TUNING.world;
/** Art rows from the surface to the shallowest water, the pier's height, and the rows the tab bar covers. */
const TOP_GAP = 5, DECK = 11, BOTTOM = 24;
/** Points at least this high (metres) are in the sky, not over the spot's own depth. */
const SKY_H = 2.5;

export class SideLayout extends Layout {
  /** Row of the water surface. */
  surf = 57;
  override fit(cssW: number, cssH: number, dpr: number) {
    this.scale = Math.max(2, Math.round((cssH * dpr) / ART_ROWS));
    this.vw = Math.ceil((cssW * dpr) / this.scale);
    this.vh = Math.ceil((cssH * dpr) / this.scale);
    this.surf = Math.round(this.vh * 0.31);
    this.u = Math.max(3, Math.min(this.vw / 33, (this.vh - this.surf - TOP_GAP - BOTTOM) / (W.waterMaxZ - W.waterMinZ)));
    this.cx = Math.round(this.vw / 2);
    this.oy = this.surf;
  }
  override Y(z: number, h = 0) { return this.surf + TOP_GAP + (W.waterMaxZ - z - h) * this.u; }
  override wz(Y: number) { return W.waterMaxZ - (Y - this.surf - TOP_GAP) / this.u; }
  /** The z that maps exactly onto the surface. */
  get zs() { return W.waterMaxZ + TOP_GAP / this.u; }
}

// ------------------------------------------------------------------ zone looks

interface Look {
  sky: string[]; far: [number, number, number, string][]; shore: string | null; trees: NatureId[]; haze: string;
  water: string[]; line: [string, string, string]; shafts: number; ridge: [string, string];
  sand: [string, string]; weed: [string, string][]; tint: string; rocks: NatureId[]; shadow: string; rim: string; foam: string;
}
const LOOKS: Record<ZoneId, Look> = {
  pond: {
    sky: ['#5fb0e8', '#86c8ee', '#b4dcec', '#f4dfc0', '#ffcf9a'], far: [[14, 18, 2, '#9cc4cc'], [8, 14, 5, '#74ac9c'], [3, 9, 9, '#539078']],
    shore: '#5c9a5c', trees: ['pine', 'treeGreen', 'treeRound', 'treeGreen2'], haze: '#8cbcae',
    water: ['#49c0d0', '#2fa2c4', '#2184b0', '#1a6898', '#154f7e', '#113a64'], line: ['#ffffff', '#b4f0ee', '#7adce0'], shafts: 0.2, ridge: ['#1c5a82', '#164a72'],
    sand: ['#e0bd84', '#c49a68'], weed: [['#2f8a5a', '#54b06a'], ['#1f6a80', '#267a88']], tint: '#17608c', rocks: ['boulderBrown', 'boulderBlue', 'stoneRound'], shadow: '#0c2c4c', rim: '#3f9ac0', foam: '#d8fbf8',
  },
  river: {
    sky: ['#6fb4e0', '#9ccdea', '#c8e2ee', '#f2e6cc', '#ffd8a0'], far: [[22, 30, 12, '#b4bccc'], [13, 20, 15, '#b08c84'], [5, 10, 19, '#b4683c']],
    shore: '#c08038', trees: ['treeRound', 'treeGreen', 'treeRound', 'pine', 'treeGreen2'], haze: '#d0a890',
    water: ['#7cd4dc', '#4fb4cc', '#3492b6', '#26749c', '#1d5a82', '#17456a'], line: ['#ffffff', '#d4f6f6', '#a0e4ea'], shafts: 0.18, ridge: ['#2a6a8a', '#21587a'],
    sand: ['#b4b8b0', '#7c8680'], weed: [['#3a8a6a', '#66b07a'], ['#2a6a80', '#347c8a']], tint: '#1f668c', rocks: ['rockGreyBig', 'rockGreySmall', 'boulderBlue', 'rockGreyBig', 'rockGreySmall2'], shadow: '#10344e', rim: '#5ab0cc', foam: '#e8fdff',
  },
  sea: {
    sky: ['#2f8ae0', '#54a8ec', '#86c8f4', '#bfe4f8', '#f4f0d8'], far: [[5, 13, 23, '#8ab8d4']],
    shore: null, trees: [], haze: '#8ab8d4',
    water: ['#3fc8dc', '#22a4d0', '#1682bc', '#1164a2', '#0d4a84', '#0a3466'], line: ['#ffffff', '#c0f4f8', '#78dcec'], shafts: 0.2, ridge: ['#104e88', '#0c4076'],
    sand: ['#e8cf9c', '#c0a070'], weed: [['#c8506a', '#ff8a9a'], ['#2f8a7a', '#58b89a']], tint: '#0f5490', rocks: ['boulderBlue', 'boulderBrown'], shadow: '#08284c', rim: '#3a9ad0', foam: '#dffcff',
  },
  deep: {
    sky: ['#070b1e', '#0b1330', '#122044', '#1a2e58', '#24406c'], far: [[3, 9, 31, '#10203e']],
    shore: null, trees: [], haze: '#10203e',
    water: ['#2a6a94', '#205680', '#19456c', '#143658', '#102a48', '#0c203a'], line: ['#9ad8f0', '#4a94b8', '#2f7098'], shafts: 0, ridge: ['#12304e', '#0f2842'],
    sand: ['#56687e', '#3c4c62'], weed: [['#1f5a6a', '#2f7a84'], ['#1a4660', '#205470']], tint: '#12304e', rocks: ['boulderBlue', 'boulderBlue', 'stoneDark'], shadow: '#030a16', rim: '#1f5478', foam: '#6ad0ff',
  },
  abyss: {
    sky: ['#080312', '#0e0620', '#180a34', '#240f4a', '#341660'], far: [[4, 12, 37, '#150a2c']],
    shore: null, trees: [], haze: '#150a2c',
    water: ['#5a3494', '#48287e', '#391f68', '#2c1754', '#211042', '#180b32'], line: ['#e0a8ff', '#9a5ad8', '#6a3aa8'], shafts: 0, ridge: ['#26124a', '#1e0e3c'],
    sand: ['#54407a', '#3a2a5a'], weed: [['#a83a9a', '#ff70e0'], ['#4a2a8a', '#6a44b8']], tint: '#26124a', rocks: ['boulderBlue', 'stoneDark'], shadow: '#05020c', rim: '#5a2a94', foam: '#ff9af0',
  },
};

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16);
const dith = (x: number, y: number) => B4[(y & 3) * 4 + (x & 3)];
/** Smooth 1D noise in [0, 1]. */
const noise = (v: number, s: number) => { const i = Math.floor(v), f = v - i, k = f * f * (3 - 2 * f); return hash(i, s) * (1 - k) + hash(i + 1, s) * k; };
type RGB = readonly [number, number, number];
const rgbOf = (c: string): RGB => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const lerp = (a: RGB, c: RGB, t: number): RGB => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];

interface Weed { x: number; y: number; h: number; a: string; b: string; s: number; k: number }
interface Bit { x: number; y: number; vx: number; vy: number; life: number; max: number; col: string; size: number; g: number; wet: boolean }
interface Bubble { x: number; y: number; v: number; s: number; r: number }

/** Standing scenery, mixed toward the water's colour the deeper it sits. */
function washed(c: HTMLCanvasElement, col: string, a: number): HTMLCanvasElement {
  const o = canvas(c.width, c.height), x = ctx2d(o);
  x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, o.width, o.height);
  return o;
}

export class SideView extends View {
  declare L: SideLayout;
  protected override get ru() { return Math.max(7.4, this.L.u); }
  private look!: Look;
  private weeds!: Weed[];
  private bubbles!: Bubble[];
  private bits!: Bit[];
  private front!: HTMLCanvasElement | null;
  /** Dark zones: the night keeps off the sky and the banks, and lies lighter on the water than from above. */
  private thin: HTMLCanvasElement | null = null;
  private bed!: number[];
  private faceOf = new Map<number, number>();
  private clouds!: { x: number; y: number; k: number; v: number }[];
  private rodNow: Rod | null = null;

  constructor(c: HTMLCanvasElement) {
    super(c);
    this.tilt = 1;
  }

  override resize() {
    if (!(this.L instanceof SideLayout)) this.L = new SideLayout();
    super.resize();
  }

  override toScreen(x: number, h: number, z: number) { return super.toScreen(x, h, h >= SKY_H ? this.L.zs : z); }

  // ------------------------------------------------------------------ the painted backdrop

  protected override isWater(_id: ZoneId, X: number, Y: number) { return Y > this.L.surf + 2 && Y < this.bed[X]; }

  /** The bottom under column X: a bowl between two banks in the Pond, open water elsewhere. */
  private floorAt(id: ZoneId, X: number): number {
    const L = this.L, x = L.wx(X), n = 3 * noise(X / 9, 1) + 1.5 * noise(X / 4, 7);
    const deep = L.Y(W.waterMinZ) + 3 - 9 * Math.exp(-(((x - 11) / 4) ** 2)) - 5 * Math.exp(-(((x + 8) / 3) ** 2));
    // Banks at both ends: earth, the lagoon's beaches, walls of ice, temple terraces.
    const [at, soft, top] = { pond: [14.9, 0.75, 5], river: [16.6, 0.16 + 0.1 * noise(X / 5, 4), x < 0 ? 32 : 6], sea: [18.2, 1, 6], deep: [17, 0.3, 15 + 6 * noise(X / 13, 4)], abyss: [17.6, 0.05, 9] }[id];
    const l = 1 / (1 + Math.exp((x + at) / soft)), r = 1 / (1 + Math.exp((at - x) / soft)), k = l + r - l * r;
    return (id === 'pond' ? deep : Math.min(L.vh - 6, deep + 4)) * (1 - k) + (L.surf - top) * k + (id === 'abyss' ? 0 : n * (1 - Math.max(l, r)));
  }

  protected override build(id: ZoneId): ZoneArt {
    const L = this.L, { vw, vh, surf: S } = L, look = this.look = LOOKS[id];
    const boat = id === 'sea', pier = id === 'pond', river = id === 'river', anims: ZoneArt['anims'] = [], dark = id === 'deep' || id === 'abyss', pond = id === 'pond';
    const base = canvas(vw, vh), b = ctx2d(base), over = canvas(vw, vh), o = ctx2d(over);
    const bed = this.bed = Array.from({ length: vw }, (_, X) => this.floorAt(id, X));
    const land = bed.map(y => y < S - 1);
    // Painting by pixel onto its own layer: null leaves what is under it.
    const layer = (y0: number, y1: number, f: (X: number, Y: number) => RGB | null) => {
      const c = canvas(vw, vh), x = ctx2d(c), im = x.createImageData(vw, vh), d = im.data;
      for (let Y = Math.max(0, Math.floor(y0)); Y < Math.min(vh, y1); Y++) for (let X = 0; X < vw; X++) {
        const q = f(X, Y); if (!q) continue;
        const k = (Y * vw + X) * 4; d[k] = q[0]; d[k + 1] = q[1]; d[k + 2] = q[2]; d[k + 3] = 255;
      }
      x.putImageData(im, 0, 0); b.drawImage(c, 0, 0);
    };
    const foot = (n: NatureId, X: number, Y: number, wash = 0, col = look.tint, to: Ctx = b) => {
      const s = wash ? washed(nature(n), col, wash) : nature(n);
      to.drawImage(s, Math.round(X - s.width / 2), Math.round(Y - s.height));
    };

    // Sky in dithered bands, sun or moon, stars, hills.
    const sky = look.sky.map(rgbOf);
    layer(0, S + 4, (X, Y) => sky[Math.max(0, Math.min(sky.length - 1, Math.round((Y / S) * (sky.length - 1) + (dith(X, Y) - 0.5) * 0.55)))]);
    if (dark) for (let k = 0; k < 70; k++) { b.fillStyle = hash(k, 4) < 0.2 ? '#ffffff' : mix(look.sky[4], '#ffffff', 0.35); b.fillRect(Math.floor(hash(k, 1) * vw), Math.floor(hash(1, k) * S * 0.8), 1, 1); }
    const sx = Math.round(vw * 0.7), sy = Math.round(S * 0.5);
    if (id === 'abyss') { disc(b, sx, sy, 10, '#5a1a6a'); disc(b, sx, sy, 8, '#ff70e0'); disc(b, sx - 3, sy - 2, 8, look.sky[2]); }
    else {
      disc(b, sx, sy, dark ? 8 : 11, dark ? '#8aa8c8' : '#fff3c4'); disc(b, sx, sy, dark ? 7 : 9, dark ? '#e8f0f8' : '#fffbe6');
      if (dark) { disc(b, sx - 3, sy - 2, 1.5, '#b8c8d8'); disc(b, sx + 2, sy + 2, 2, '#c4d2e0'); }
    }
    for (const [up, amp, s, c] of look.far) {
      const q = rgbOf(c);
      // Open water has islands on the horizon with gaps between them.
      const top = (X: number) => { const m = amp * noise(X / 38, s) + amp * 0.35 * noise(X / 11, s + 3); return look.shore ? S - up - m + amp * 0.4 : S + amp * 0.75 - m * 1.5; };
      layer(0, S + 4, (X, Y) => (Y > top(X) ? q : null));
    }
    if (look.trees.length) {
      for (let X = -8, i = 0; X < vw + 16; X += 15 + Math.floor(hash(i, 61) * 12), i++) { const n = look.trees[i % look.trees.length]; if (river && n !== 'pine') { const s = washed(autumn(n, (['red', 'orange', 'gold', 'orange'] as const)[i % 4]), look.haze, 0.42); b.drawImage(s, Math.round(X - s.width / 2), S + 2 - s.height); } else foot(n, X, S + 2, 0.5, look.haze); }
      const g = rgbOf(look.shore!);
      layer(S - 5, S + 2, (X, Y) => (Y >= S - 2 - 2 * noise(X / 5, 12) ? g : null));
    }

    // What stands on the horizon: more palm islands, snow peaks under an aurora, the temple itself.
    const shape = (f: (X: number) => number, c: string) => { const q = rgbOf(c); layer(0, S + 4, (X, Y) => (Y > f(X) ? q : null)); };
    if (id === 'sea') for (const [k, n, w] of [[0.16, 'palms', 46], [0.86, 'palms2', 54], [0.5, 'palm', 22]] as const) {
      const cx = vw * k; shape(X => S + 3 - 6 * Math.sqrt(Math.max(0, 1 - ((X - cx) / w) ** 2)) - (Math.abs(X - cx) < w ? 0 : -9), '#e8cc98'); b.drawImage(washed(prop(n), look.haze, 0.35), Math.round(cx - prop(n).width / 2), S + 1 - prop(n).height);
    }
    if (id === 'deep') {
      for (const [i, c] of ['#2ad8a0', '#30a8d0', '#7a5ae0'].entries()) for (let X = 0; X < vw; X++) {
        const y = S * (0.3 + i * 0.15) + Math.sin(X * 0.03 + i * 2) * 7 + Math.sin(X * 0.011 + i) * 8, h = 16 + 7 * Math.sin(X * 0.07 + i * 3);
        b.fillStyle = c; for (let q = 0; q < h; q++) if (dith(X, Math.round(y) - q) < (1 - q / h) * 0.75) { b.globalAlpha = 0.6; b.fillRect(X, Math.round(y) - q, 1, 1); } b.globalAlpha = 1;
      }
      const peak = (s: number, w: number, h: number) => (X: number) => { const i = Math.floor(X / w + s), f = X / w + s - i, a = hash(i, s * 7), q = hash(i + 1, s * 7); return S - 4 - h * (0.35 + 0.65 * (f < 0.5 ? a : q)) * (1 - Math.abs(f - (f < 0.5 ? 0 : 1)) * 1.7) - noise(X / 3, 2) * 1.5; };
      const p0 = peak(0.3, 46, 40), p1 = peak(0.7, 34, 24);
      shape(p0, '#3c5684'); layer(0, S, (X, Y) => { const d = Y - p0(X); return d > 0 && d < 7 + 5 * noise(X / 3, 6) ? rgbOf('#a8c4e8') : null; });
      shape(p1, '#5a78a8'); layer(0, S, (X, Y) => { const d = Y - p1(X); return d > 0 && d < 5 + 4 * noise(X / 3, 8) ? rgbOf('#d4e4f8') : null; });
    }
    if (id === 'abyss') {
      const far = (c: HTMLCanvasElement, X: number, Y: number, a = 0.62) => b.drawImage(washed(multiplied(c, '#9a70d0'), look.sky[3], a), Math.round(X - c.width / 2), Math.round(Y - c.height));
      for (const k of [0.1, 0.17, 0.31, 0.69, 0.83, 0.9]) far(prop(k === 0.17 || k === 0.69 ? 'snapped' : 'column'), vw * k, S + 3, 0.5);
      far(prop('lintel'), vw * 0.86, S - 44, 0.5);
      far(prop('roof'), vw * 0.5, S + 22, 0.66);
    }

    // Water: dithered depth bands, shafts of light, a far ridge.
    const wat = look.water.map(rgbOf), lit = rgbOf('#d8fbe8');
    const shafts = look.shafts ? [0.28, 0.4, 0.54, 0.66, 0.8].map((k, i) => [k * vw, [9, 16, 11, 18, 8][i]] as const) : [];
    layer(S, vh, (X, Y) => {
      const k = (Y - S) / (vh - S), d = ((Y - S) / (vh - S - 12)) * 5.2 + (dith(X, Y) - 0.5) * 0.6 + 0.35 * (noise(X / 30 + Y / 50, 21) - 0.5);
      let c = wat[Math.max(0, Math.min(5, Math.round(d)))];
      for (const [x0, w] of shafts) { const cx = x0 - (Y - S) * 0.42; if (X >= cx && X < cx + w * (1 + k * 0.7) && dith(X, Y) < 0.95 - k * 0.75) c = lerp(c, lit, look.shafts); }
      return c;
    });
    const r0 = rgbOf(look.ridge[0]), r1 = rgbOf(look.ridge[1]);
    layer(S, vh, (X, Y) => { const h = vh - 30 - 16 * noise(X / 30, 31) - 5 * noise(X / 9, 33); return Y < h ? null : Y < h + 2 ? r0 : r1; });

    // Sand and, around the Pond, the cut earth of the banks.
    const s0 = rgbOf(look.sand[0]), s1 = rgbOf(look.sand[1]), tint = rgbOf(look.tint);
    const grass = ['#a8c04a', '#7fa637', '#4f7a34'].map(rgbOf), earth = ['#b5744a', '#9a5c40', '#7a4638', '#5c3430'].map(rgbOf);
    const amber = ['#f0b048', '#d08838', '#8a5a2c'].map(rgbOf), rock = ['#a8b4a8', '#8a988c', '#6c7c74', '#54645e', '#40504e'].map(rgbOf);
    layer(S - 40, vh, (X, Y) => {
      const d = Y - bed[X];
      if (d < 0) return null;
      if (river) {
        // Grey gorge rock in blocks and cracks, under a skin of fallen leaves.
        if (land[X] && d < 4 + 2 * noise(X / 2.2, 8)) return amber[d < 1 ? 0 : d < 3 ? 1 : 2];
        if (!land[X] && d < 3 + 2 * noise(X / 6, 9)) return lerp(s0, tint, 0.4);
        let n0 = 1e9, n1 = 1e9, cx = 0, cy = 0, id0 = 0; const gx = Math.floor(X / 21), gy = Math.floor(Y / 17);
        for (let j = gy - 1; j <= gy + 1; j++) for (let i = gx - 1; i <= gx + 1; i++) {
          const px = (i + 0.1 + hash(i, j) * 0.8) * 21, py = (j + 0.1 + hash(j, i + 5) * 0.8) * 17, m = Math.hypot(X - px, (Y - py) * 1.25);
          if (m < n0) { n1 = n0; n0 = m; cx = px; cy = py; id0 = hash(i * 3, j * 7); } else if (m < n1) n1 = m;
        }
        // Each boulder is lit from the upper left.
        const c = n1 - n0 < 1.3 ? rock[4] : rock[Math.max(0, Math.min(3, Math.round(1.2 + id0 * 0.9 + ((X - cx) + (Y - cy) * 1.4) / 11 + (dith(X, Y) - 0.5) * 0.3)))];
        return Y > S ? lerp(c, tint, Math.min(0.66, 0.12 + (Y - S) / 170)) : c;
      }
      if (id === 'deep') {
        // Blue ice: snow on top, paler near the edge, cracked and darker inside and below.
        const e = Y - S, facet = noise((X * 1.3 + Y) / 26, 41) + noise((X - Y * 1.5) / 31, 43);
        if (land[X] && d < 5 + 2 * noise(X / 4, 8)) return rgbOf(d < 2 ? '#eef6ff' : '#c4d8f0');
        const c = rgbOf(facet > 1.35 ? '#9cc4e8' : facet < 0.6 ? '#4a70b0' : ['#86aede', '#6890c8', '#4e74b0', '#3a5a94'][Math.max(0, Math.min(3, Math.floor((e + 14 + dith(X, Y) * 12) / 30)))]);
        return e > 0 ? lerp(c, tint, Math.min(0.8, 0.3 + e / 150)) : c;
      }
      if (id === 'abyss') {
        // Temple masonry: courses of brick under a pale coping.
        const row = Math.floor(d / 8), bx = (X + (row % 2) * 8) % 16, c = rgbOf(d < 1 ? '#c8a8e0' : d < 4 ? '#9a7cbc' : d % 8 < 1 || bx === 0 ? '#3a2658' : d % 8 < 2 ? '#7a5c9c' : hash(Math.floor((X + (row % 2) * 8) / 16), row) < 0.3 ? '#5a4080' : '#664a8c');
        return Y > S ? lerp(c, tint, Math.min(0.72, 0.15 + (Y - S) / 150)) : c;
      }
      if (id === 'sea') {
        // Beach, damp sand in soft layers, and the reef rock the lagoon is cut into.
        const e = Y - S + 6 * noise(X / 16, 3) + 2 * noise(X / 4 + Y / 6, 5), n = d + 3 * noise(X / 7, 3);
        const c = land[X] && d < 2 ? rgbOf('#fff0c8') : n < 7 ? s0 : rgbOf(e < 20 ? '#e0be88' : e < 48 ? '#caa070' : e < 84 ? '#a87e5c' : '#86604c');
        return Y > S && !land[X] ? lerp(c, tint, Math.min(0.62, (Y - S) / 190 + 0.12) * Math.max(0, 1 - d / 22)) : c;
      }
      if (!pond) return lerp(d < 2.5 + noise(X / 6, 9) * 2 ? s0 : s1, tint, 0.45 + Math.min(0.4, d / 30));
      const j = 2 * noise(X / 2.2, 8), t = d + 3 * noise(X / 8, 3) + 2 * noise(X / 3 + Y / 5, 5);
      if (land[X] && d < 5 + j) return d < 1 ? grass[0] : d < 3 + j ? grass[1] : grass[2];
      let c = !land[X] && t < 2.5 ? s0 : !land[X] && t < 6 ? s1 : null;
      if (!c) { const e = Y - S + 5 * noise(X / 14, 3) + 2 * noise(X / 4 + Y / 6, 5); c = earth[e < 14 ? 0 : e < 34 ? 1 : e < 66 ? 2 : 3]; }
      if (Y > S && !land[X]) c = lerp(c, tint, Math.min(0.62, (Y - S) / 170 + 0.12) * Math.max(0, 1 - d / 16));
      return c;
    });
    if (pond) for (let k = 0; k < 60; k++) {
      const X = Math.floor(hash(k, 71) * vw), Y = S + 14 + Math.floor(hash(71, k) * (vh - S - 16));
      if (Y < bed[X] + 10) continue;
      const r = 1.5 + hash(k, 72) * 1.5; disc(b, X, Y, r, '#5a342e', r * 0.7); disc(b, X, Y - 1, r * 0.7, '#c48a60', r * 0.4);
    }

    // Things on the bottom.
    look.rocks.concat(look.rocks).forEach((n, i) => { const X = Math.floor(vw * (0.5 + (hash(i, 91) - 0.5) * (pond || river ? 0.66 : 0.96))); if (bed[X] > S + (pond ? 50 : 90)) foot(n, X, bed[X] + 4, dark ? 0.55 : 0.36); });
    if (pond) for (const [j, k] of [['boot', 0.62], ['can', 0.46]] as const) { const s = washed(fishFrames(j)[0], look.tint, 0.35), X = Math.floor(k * vw); b.drawImage(s, X, Math.round(bed[X] - s.height + 2)); }
    if (id === 'sea') for (let k = 0; k < 46; k++) { const X = Math.floor(hash(k, 93) * vw); if (bed[X] < S + 12) continue; blit(b, washed(multiplied(SPR.coral, ['#ffffff', '#ffb870', '#e090ff', '#ffe070'][k % 4]), look.tint, 0.12), X, bed[X] - 1); }
    if (id === 'abyss') {
      // The drowned hall: columns, an arch and statues on the paved floor.
      const under = (n: Parameters<typeof prop>[0], x: number, a = 0.36) => { const X = Math.round(L.X(x)), s = washed(multiplied(prop(n), '#b48ae0'), look.tint, a); b.drawImage(s, Math.round(X - s.width / 2), Math.round(bed[Math.max(0, Math.min(vw - 1, X))] + 2 - s.height)); };
      under('arch', 0, 0.58); under('column', -14.6); under('snapped', -11.4); under('column', -8, 0.5); under('column', 8.2, 0.5); under('statue', 11.6); under('column', 15, 0.36); under('stump', 5.4); under('rubble', -5.6); under('rubble2', 13.2);
    }
    if (id === 'deep') for (const [x, w, h] of [[-12.4, 9, 26], [11.8, 12, 34], [14.6, 7, 18], [-15, 8, 16]]) {
      // Icebergs: a little above the water, most of it below.
      const cx = Math.round(L.X(x)), up = Math.round(h * 0.3);
      for (let j = -up; j < h; j++) { const t = j < 0 ? 1 + j / up : 1 - j / h, hw = Math.round(w * (j < 0 ? 0.35 + 0.65 * t : Math.pow(t, 0.7)) + 2 * noise(j / 3, w)); for (let q = -hw; q <= hw; q++) { b.fillStyle = j < 0 ? (q < -hw * 0.1 ? '#f4faff' : '#b8d0ee') : mix(q < -hw * 0.1 ? '#8fc0e8' : '#5c8cc4', look.tint, 0.15 + (j / h) * 0.5); b.fillRect(cx + q, S + j, 1, 1); } }
    }
    if (dark) for (let k = 0; k < 22; k++) {
      if (bed[Math.floor(hash(k, 95) * vw)] < S + 12) continue;
      // Spires: rock in the Deep, lit crystal in the Abyss.
      const X = Math.floor(hash(k, 95) * vw), h = 6 + Math.floor(hash(95, k) * 20), c = id === 'abyss' ? ['#6a2ab0', '#b050e8', '#ff9af0'] : ['#0e2238', '#18344e', '#2a5070'];
      for (let j = 0; j < h; j++) {
        const w = Math.max(1, Math.round((1 - j / h) * (2 + h * 0.16))), Y = Math.round(bed[X]) - j + 2;
        b.fillStyle = c[0]; b.fillRect(X - w, Y, w * 2 + 1, 1); b.fillStyle = c[1]; b.fillRect(X - w, Y, w, 1);
        if (id === 'abyss' && j > h - 4) { b.fillStyle = c[2]; b.fillRect(X, Y, 1, 1); }
      }
    }
    this.weeds = [];
    for (let k = 0; k < 46; k++) {
      const X = Math.floor(hash(k, 41) * vw); if (land[X] || bed[X] < S + 30) continue;
      const [a, c] = look.weed[k % 3 === 0 ? 1 : 0];
      this.weeds.push({ x: X, y: Math.round(bed[X] + 2), h: Math.round((dark ? 5 : 8) + hash(41, k) * (dark ? 10 : 20)), a, b: c, s: k * 1.7, k: 0.5 + hash(k, 43) * 0.6 });
    }

    // The pond's banks grow things.
    if (pond) {
      const put: [NatureId, number][] = [['bigGreen', -23.5], ['treePink', 21.2], ['treeGreen', 18.6], ['treeLeafy', -28], ['bigLime', 26], ['bush', -18.6], ['redFlower', -20.4], ['reeds', -16.6], ['reeds', 16.2], ['daisy', 20], ['bushRound', 23], ['tallGrass', 17.2], ['daisy', -25.5]];
      for (const [n, x] of put) { const X = Math.round(L.X(x)); if (X > -30 && X < vw + 30) foot(n, X, bed[Math.max(0, Math.min(vw - 1, X))] + 3, 0, '', o); }
    }

    const stand = (c: HTMLCanvasElement, x: number, dy = 2) => { const X = Math.round(L.X(x)); o.drawImage(c, Math.round(X - c.width / 2), Math.round(bed[Math.max(0, Math.min(vw - 1, X))] + dy - c.height)); };
    if (river) {
      const leaf = (n: NatureId, h: keyof typeof FALL) => autumn(n, h);
      stand(nature('pine'), -29); stand(leaf('maple', 'red'), -24.6, 3); stand(prop('torii'), -20.2); stand(leaf('fern', 'gold'), -22.2);
      // The fall runs down the gorge's left wall into the pool; the mill turns on the right bank.
      const fx = Math.round(L.X(-16.6)) - 4, fy = S - 35; anims.push({ frames: falls(2, 1 + Math.ceil(39 / 16)).map(c => { const q = canvas(32, 41); ctx2d(q).drawImage(c, 0, 0, 32, 34, 0, 0, 32, 34); ctx2d(q).drawImage(c, 0, c.height - 14, 32, 14, 0, 27, 32, 14); return q; }), x: fx, y: fy, fps: 9 });
      stand(prop('millHouse'), 22.6, 3); stand(leaf('maple', 'orange'), 28.2, 3); stand(leaf('bush', 'red'), 26.4); anims.push({ frames: millWheel(), x: Math.round(L.X(17.5)) - 16, y: S - 23, fps: 7 });
    }
    if (id === 'sea') { stand(prop('palms2'), -24, 3); stand(prop('palm2'), -20.4, 3); stand(prop('palms'), 24.6, 3); stand(prop('chest'), 20.6, 3); stand(nature('fern'), 21.8, 3); stand(nature('redFlower'), -21.6, 3); }
    if (id === 'deep') { const n = (c: HTMLCanvasElement) => multiplied(c, '#a8c0ec'); stand(n(nature('bigSnowPine')), -24.5); stand(n(nature('snowPine')), -20); stand(n(prop('tent')), 21.4); stand(n(nature('snowPine')), 26.2); stand(n(nature('snowRock')), -18); }
    if (id === 'abyss') { const n = (c: HTMLCanvasElement) => multiplied(c, '#a884d8'); stand(n(prop('column')), -18.8); stand(n(prop('statue')), -22.6); stand(n(prop('snapped')), -26); stand(n(prop('column')), 18.8); stand(n(prop('statue')), 22.8); stand(n(prop('column')), 26.4); stand(nature('gemPink'), -20.6); stand(nature('gemPink'), 20.6); }

    // The pier on its posts, the boat, the ice ledge or the temple platform.
    this.front = null;
    if (pier) {
      const x1 = Math.round(L.X(4.8)), x0 = pond ? Math.round(L.X(-17)) : -4, y = S - DECK;
      for (let X = x1 - 6; X > Math.max(0, x0 + 8); X -= 27) {
        const bot = Math.round(bed[X]);
        for (let Y = y + 3; Y < Math.min(vh, bot + 2); Y++) ['#3a2220', '#c8784a', '#a45a38', '#8a4a2a', '#3a2220'].forEach((c, i) => { b.fillStyle = Y > S + 1 ? mix(c, look.tint, Math.min(0.78, 0.34 + (Y - S) / 130)) : c; b.fillRect(X + i, Y, 1, 1); });
      }
      const r = (X: number, Y: number, w: number, h: number, c: string) => { o.fillStyle = c; o.fillRect(X, Y, w, h); };
      r(x0 - 1, y - 1, x1 - x0 + 2, 6, '#2b1d1d'); r(x0, y, x1 - x0, 2, '#ffc078'); r(x0, y + 2, x1 - x0, 2, '#e08a50');
      for (let X = x0 + 5; X < x1; X += 6) r(X, y, 1, 4, '#a45a38');
      r(x1 - 6, y - 7, 5, 7, '#2b1d1d'); r(x1 - 5, y - 6, 3, 6, '#c8784a'); r(x1 - 5, y - 6, 3, 1, '#ffb070');
      blit(o, SPR.bucket, Math.round(L.X(-5.4)), y - 4); blit(o, SPR.crate, Math.round(L.X(-7.2)), y - 4);
    } else if (river) {
      // The log raft end on: a row of cut logs, half under water, with planks lashed across and a mooring line.
      const y = S - DECK, hw = Math.round(6 * L.u), n = Math.round(hw / 5.5), r = (X: number, Y: number, w: number, h: number, c: string) => { o.fillStyle = c; o.fillRect(X, Y, w, h); };
      for (let i = -n; i <= n; i++) {
        const X = L.cx + Math.round(i * hw / n); disc(o, X, S - 1, 6, '#2b1d1d'); disc(o, X, S - 1, 5, '#b8683c'); disc(o, X, S - 1, 4, '#f0a868'); disc(o, X, S - 1, 2.4, '#d08048'); disc(o, X, S - 1, 1, '#f0b880');
        o.globalAlpha = 0.5; o.fillStyle = look.water[1]; for (let Y = S + 1; Y < S + 6; Y++) { const q = Math.round(Math.sqrt(Math.max(0, 36 - (Y - S + 1) ** 2))); o.fillRect(X - q, Y, q * 2 + 1, 1); } o.globalAlpha = 1;
      }
      r(L.cx - hw - 5, y - 1, hw * 2 + 10, 6, '#2b1d1d'); r(L.cx - hw - 4, y, hw * 2 + 8, 2, '#f0a868'); r(L.cx - hw - 4, y + 2, hw * 2 + 8, 2, '#c07040');
      for (const k of [-0.82, -0.28, 0.28, 0.82]) { r(L.cx + Math.round(hw * k), y - 1, 4, 7, '#2b1d1d'); r(L.cx + Math.round(hw * k) + 1, y - 1, 2, 6, '#f0dcb0'); }
      const a = L.cx + hw + 2, e = Math.round(L.X(18)); for (let X = a; X < e; X++) { const t = (X - a) / (e - a); r(X, Math.round(y + 1 + (S - 8 - y) * t + 6 * Math.sin(t * Math.PI)), 1, 1, '#e8d0a0'); }
      blit(o, SPR.bucket, Math.round(L.X(-5.2)), y - 4); blit(o, SPR.crate, Math.round(L.X(5.4)), y - 4);
    } else if (!boat) {
      // Standing ground: a floe thick as a house, or a slab on two columns.
      const hw = Math.round(6.4 * L.u), y = S - DECK;
      if (id === 'deep') for (let X = -hw; X <= hw; X++) {
        const t = Math.abs(X) / hw, low = Math.round((24 + 10 * noise(X / 7, 12) + 5 * noise(X / 2.5, 14)) * Math.pow(1 - t * t, 0.35)), up = t > 0.94 ? 2 : 0;
        for (let Y = y + up; Y < S + low; Y++) { const d = Y - y - up, e = Y - S; o.fillStyle = d < 2 ? '#ffffff' : d < 4 + noise(X / 3, 5) * 2 ? '#dce8fa' : e < 0 ? (t > 0.95 ? '#7aa0d4' : '#a4c4ec') : mix(noise((X * 1.4 + Y) / 11, 17) > 0.62 ? '#a8d8f6' : noise((X - Y * 1.6) / 13, 19) > 0.6 ? '#5c8cc8' : '#78aadc', look.tint, Math.min(0.6, 0.12 + e / 60)); o.fillRect(L.cx + X, Y, 1, 1); }
      } else {
        const c = multiplied(prop('column'), '#c8a0f0');
        for (const x of [-4.4, 4.4]) { const X = Math.round(L.X(x)), bot = Math.round(bed[X]) + 2; b.save(); b.beginPath(); b.rect(0, S, vw, vh); b.clip(); for (let Y = bot - c.height; Y > S - 46; Y -= 28) b.drawImage(washed(c, look.tint, 0.3), 0, 0, c.width, 46, Math.round(X - c.width / 2), Y, c.width, 46); b.drawImage(washed(c, look.tint, 0.4), Math.round(X - c.width / 2), bot - c.height); b.restore(); }
        const r = (X: number, Y: number, w: number, h: number, q: string) => { o.fillStyle = q; o.fillRect(L.cx + X, Y, w, h); };
        r(-hw - 1, y - 1, hw * 2 + 2, 10, '#1c1226'); r(-hw, y, hw * 2, 2, '#f0dcff'); r(-hw, y + 2, hw * 2, 2, '#c0a0dc'); r(-hw, y + 4, hw * 2, 4, '#8a68b0');
        for (let X = -hw + 8; X < hw; X += 16) r(X, y + 4, 1, 4, '#4a3068');
        r(-hw + 5, y + 9, hw * 2 - 10, 5, '#1c1226'); r(-hw + 6, y + 9, hw * 2 - 12, 4, '#6a4a90');
      }
    } else {
      // A clinker hull seen from the side, drawn over the crew's feet.
      const f = canvas(vw, vh), x = ctx2d(f), hw = 6.6 * L.u, top = S - DECK + 1, H = DECK + 4;
      const c = dark ? ['#2a1c1c', '#8a5030', '#a8683c', '#c98850'] : ['#2b1d1d', '#a45a38', '#c8784a', '#ffc078'];
      for (let Y = 0; Y < H; Y++) {
        const k = Y / H, w = Math.round(hw * (1 - 0.3 * k * k));
        for (let X = -w; X <= w; X++) {
          const yy = top + Y - Math.round(4 * Math.pow(Math.abs(X) / hw, 4)), e = Math.abs(X) >= w - 1 || Y === H - 1 || Y === 0;
          x.fillStyle = e ? c[0] : Y < 3 ? c[3] : Y % 4 === 2 ? shade(c[1], -0.25) : Y % 4 === 3 ? c[2] : c[1];
          x.fillRect(L.cx + X, yy, 1, 1);
          if (!e && yy > S) { x.fillStyle = look.water[1]; x.globalAlpha = 0.55; x.fillRect(L.cx + X, yy, 1, 1); x.globalAlpha = 1; }
        }
      }
      this.front = f;
    }

    this.thin = null;
    if (dark) {
      const t = ctx2d(this.thin = canvas(vw, vh));
      for (let X = 0; X < vw; X++) {
        t.fillStyle = 'rgba(0,0,0,0.94)'; t.fillRect(X, 0, 1, S); const y = Math.max(S, Math.round(bed[X])); t.fillStyle = 'rgba(0,0,0,0.5)'; t.fillRect(X, S, 1, y - S); t.fillStyle = 'rgba(0,0,0,0.78)'; t.fillRect(X, y, 1, vh - y);
      }
    }
    this.bits = []; this.bubbles = [];
    for (let k = 0; k < 18; k++) this.bubbles.push(this.newBubble(true));
    this.clouds = dark ? [] : [0.1, 0.34, 0.58, 0.9].map((k, i) => ({ x: k * vw, y: 8 + hash(i, 5) * S * 0.36, k: 0.5 + hash(i, 6) * 0.45, v: 0.5 + hash(i, 7) }));
    const sparkles = Array.from({ length: dark ? 46 : 0 }, (_, k) => ({ x: Math.floor(hash(k, 51) * vw), y: S + 4 + Math.floor(hash(51, k) * (vh - S)), ph: hash(k, 52) * 40, len: 1 }));
    return {
      id, base, over, sparkles, shore: [], hull: [], cover: null, anims, crests: [], dark, boat,
      col: { foam: look.foam, shallow: look.water[0], deep: look.water[4], shadow: look.shadow, spark: '#ffffff', line: dark ? '#9ab0c8' : '#fffdf0', crest: look.line[1] },
    };
  }

  private newBubble(any = false): Bubble {
    const X = Math.random() * this.L.vw, floor = this.bed[Math.floor(X)];
    return { x: X, y: any ? this.L.surf + Math.random() * (floor - this.L.surf) : floor, v: 6 + Math.random() * 8, s: Math.random() * 9, r: Math.random() < 0.3 ? 2 : 1 };
  }

  // ------------------------------------------------------------------ water

  private wave(X: number) { return Math.round(0.9 * Math.sin(X * 0.21 + this.time * 1.6) + 0.6 * Math.sin(X * 0.07 - this.time * 0.9 + 2)); }

  protected override drawWater(_g: Game, dt: number) {
    const x = this.x, L = this.L, S = L.surf, lk = this.look;
    for (const c of this.clouds) {
      c.x += c.v * dt; if (c.x > L.vw + 40) c.x = -40;
      for (const [dy, col, f] of [[1, '#cfe2ee', 0.62], [-1, '#ffffff', 0.6]] as const) for (const [dx, oy, r] of [[0, 0, 7], [9, -3, 8], [19, 0, 7], [27, 2, 5], [-8, 2, 5]]) disc(x, c.x + dx * c.k, c.y + oy * c.k + dy, r * c.k, col, r * c.k * f);
    }
    for (const a of this.art!.anims) x.drawImage(a.frames[Math.floor(this.time * a.fps) % a.frames.length], a.x, a.y);
    // Weed sways from the root up.
    for (const w of this.weeds) for (let k = 0; k < w.h; k++) {
      const X = Math.round(w.x + Math.sin(k * 0.35 + w.s + this.time * w.k) * 2 * (k / w.h + 0.2)), Y = w.y - k;
      x.fillStyle = w.a; x.fillRect(X, Y, 1, 1); if (k % 4 === 2) x.fillRect(X - 2, Y, 2, 1);
      x.fillStyle = w.b; x.fillRect(X + 1, Y, 1, 1); if (k % 4 === 2) x.fillRect(X + 2, Y - 1, 2, 1);
    }
    x.fillStyle = lk.foam;
    x.globalAlpha = 0.5;
    for (const b of this.bubbles) {
      b.y -= b.v * dt; if (this.zone === 'river') b.x += TUNING.river.drift * L.u * 0.5 * dt;
      if (b.y < S + 3) Object.assign(b, this.newBubble());
      const X = Math.round(b.x + Math.sin(this.time * 2 + b.s) * 1.5), Y = Math.round(b.y);
      if (b.r === 1) x.fillRect(X, Y, 1, 1);
      else { x.fillRect(X, Y - 1, 1, 1); x.fillRect(X - 1, Y, 1, 1); x.fillRect(X + 1, Y, 1, 1); x.fillRect(X, Y + 1, 1, 1); }
    }
    // The surface: a bright rolling line with dashes of light under it, golden while the water glows.
    x.globalAlpha = 1;
    const c = this.glow > 0.5 ? ['#fff3b0', '#ffd84a', '#e8b03a'] : lk.line;
    for (let X = 0; X < L.vw; X++) {
      if (this.bed[X] <= S) continue;
      const o = S + this.wave(X);
      x.fillStyle = c[0]; x.fillRect(X, o, 1, 1); x.fillStyle = c[1]; x.fillRect(X, o + 1, 1, 1); x.fillStyle = c[2]; x.fillRect(X, o + 2, 1, 1);
      const m = Math.floor(X - this.time * 2.5);
      if ((Math.floor(m / 7) + Math.floor(m / 3)) % 4 === 0) x.fillRect(X, o + 5, 1, 1);
      if (Math.floor(m / 5) % 5 === 1) x.fillRect(X, o + 8, 1, 1);
    }
    this.sonarT += dt;
    if (this.sonarT < 1.3) ring(x, L.X(W.castOrigin.x), S, (0.5 + this.sonarT * 23) * L.u, '#6ad0ff', undefined, 2);
  }

  // ------------------------------------------------------------------ fish

  /** Built fish of this zone and size stand in for the shadow; which one says nothing about the catch. */
  private shapeFor(s: Shadow): string {
    if (s.kind === 'salmon') return 'salmon';
    if (s.kind === 'deepmaw') return 'deepmaw';
    if (s.kind === 'whale') return 'sturgeon';
    if (s.kind === 'lantern') return 'lanternfish';
    const pool = SPECIES.filter(q => q.zone === this.zone && q.shadow === s.size && FISH[q.id] && !q.boss);
    return pool.length ? pool[s.id % pool.length].id : 'perch';
  }

  protected override drawShadows(g: Game, glowPass: boolean) {
    const x = this.x, L = this.L, dark = this.art!.dark;
    const alive = new Set<number>();
    for (const s of g.shadows) {
      alive.add(s.id);
      if (!g.shadowVisible(s)) continue;
      const fade = s.fleeing ? Math.max(0, 1 - s.age / 2.2) : Math.min(1, s.age / 1.2);
      if (fade <= 0.05) continue;
      const inPool = this.zone === 'deep' && Math.hypot(s.x - W.castOrigin.x, s.z - W.castOrigin.z) <= g.lanternRadius() * 0.85;
      const glows = dark && s.kind !== 'deepmaw' && (!inPool || s.kind === 'lantern');
      if (dark && (s.kind === 'deepmaw' ? !glowPass : glowPass !== glows)) continue;
      let body = this.look.shadow, rim = this.look.rim;
      if (glows) [body, rim] = s.kind === 'lantern' ? ['#4ab8d0', '#c0fbff'] : this.zone === 'abyss' ? ['#5a34a0', '#b08aff'] : g.sonarOn() ? ['#2a68a8', '#7ac4ff'] : ['#1e4a72', '#4a8ab8'];
      if (s.kind === 'deepmaw') [body, rim] = ['#0a0414', '#9a4aff'];
      if (s.kind === 'salmon') [body, rim] = ['#5a2a2a', '#e08a6a'];
      if (s.glow) rim = '#ffd84a';
      const id = this.shapeFor(s);
      const want = s.kind === 'whale' ? 11 * L.u : s.kind === 'deepmaw' ? 13 * L.u : { S: 1.15, M: 1.6, L: 2.3, XL: 3.6 }[s.size] * SHADOW_SCALE * this.ru;
      const f = fishFrames(id, Math.max(0.6, Math.round((want / FISH[id].len) * 10) / 10))[Math.floor(this.time * (s.rod >= 0 ? 12 : 6) + s.id) % 4];
      // Which way it faces flips only on a clear turn, and it noses up or down a little, never straight.
      const cx = Math.cos(s.heading), was = this.faceOf.get(s.id) ?? (cx < 0 ? -1 : 1), dir = Math.abs(cx) > 0.25 ? Math.sign(cx) : was;
      this.faceOf.set(s.id, dir);
      const pitch = Math.max(-0.5, Math.min(0.5, -Math.sin(s.heading) * 0.6));
      x.globalAlpha = fade;
      x.save();
      x.translate(Math.round(L.X(s.x)), Math.round(L.Y(s.z))); x.scale(dir, 1); x.rotate(pitch);
      const px = -Math.round(f.width / 2), py = -Math.round(f.height / 2);
      const halo = this.tinted(f, rim);
      if (s.glow) { x.globalAlpha = fade * (0.6 + 0.35 * Math.sin(this.time * 4)); for (const [a, b] of [[-1, 0], [1, 0], [0, 1]]) x.drawImage(halo, px + a, py + b); x.globalAlpha = fade; }
      // A faint edge all round keeps overlapping fish apart; the back catches the light.
      const edge = this.tinted(f, mix(body, rim, 0.4));
      for (const [a, b] of [[-1, 0], [1, 0], [0, 1]]) x.drawImage(edge, px + a, py + b);
      x.drawImage(halo, px, py - 1);
      x.drawImage(this.tinted(f, body), px, py);
      if (s.kind === 'deepmaw') {
        x.globalAlpha = fade * (0.6 + 0.4 * Math.sin(this.time * 2.2));
        for (const [ex, ey] of [[0.36, -0.06], [0.3, -0.09], [0.24, -0.05], [0.33, 0.02], [0.27, 0.01], [0.2, -0.1]]) { const X = Math.round(ex * f.width), Y = Math.round(ey * f.width); x.fillStyle = '#8a3a10'; x.fillRect(X - 1, Y - 1, 4, 4); x.fillStyle = '#ffe04a'; x.fillRect(X, Y, 2, 2); }
      }
      x.restore();
      x.globalAlpha = 1;
    }
    for (const id of [...this.faceOf.keys()]) if (!alive.has(id)) this.faceOf.delete(id);
  }

  // ------------------------------------------------------------------ people, rods, lines

  protected override footY(_z: number) { return this.L.surf - DECK; }
  protected override restFace(r: Rod) {
    if (r.state === 'ready' || r.state === 'recover' || r.state === 'reveal') return r.index % 2 ? FACE.left : FACE.right;
    return r.x < this.spot(r.index).x - 0.2 ? FACE.left : FACE.right;
  }
  protected override thinDarkness(c: Ctx) { if (this.thin) c.drawImage(this.thin, 0, 0); }
  protected override drawFront() { if (this.front) this.x.drawImage(this.front, 0, 0); }
  protected override trapRope(X: number, Y: number) {
    const S = this.L.surf, x = this.x;
    x.globalAlpha = 0.7;
    line(x, X, S + 1, X, Y - 2, '#e8d8b0');
    x.globalAlpha = 1;
    blit(x, SPR.bobber, Math.round(X), S + this.wave(X) - 1);
  }
  protected override drawLantern() {
    const X = this.L.X(5.4), y = this.L.surf - DECK;
    line(this.x, X, y - 3, X, y + 2, '#3a3a40'); blit(this.x, SPR.lantern, X, y - 5);
  }

  protected override tip(_g: Game, r: Rod) {
    const sp = this.spot(r.index);
    let k = this.restFace(r) === FACE.left ? -0.75 : 0.75, h = 3.2;
    if (!['ready', 'recover', 'reveal'].includes(r.state)) { const a = (r.x - sp.x) / 3.5; k = Math.sign(a || 1) * Math.max(0.55, Math.min(1.15, Math.abs(a))); }
    if (r.state === 'casting') { const t = Math.min(1, r.stateT / TUNING.cast.flightTime); k *= t * 2 - 1; h = 3.9; }
    if (r.state === 'reel' || r.state === 'landing') h = 2.7 + Math.sin(this.time * 18) * 0.08;
    if (r.state === 'bite') h = 2.9;
    return { x: sp.x + k * 2.9, z: this.L.zs, h: DECK / this.L.u + h };
  }
  protected override bobber(g: Game, r: Rod) {
    const t = this.tip(g, r), z = this.L.zs;
    if (r.state === 'ready' || r.state === 'reveal' || r.state === 'recover') return { x: t.x, z, h: t.h - 1.4 };
    if (r.state === 'casting') { const k = Math.min(1, r.stateT / TUNING.cast.flightTime); return { x: t.x + (r.x - t.x) * k, z, h: (t.h - 1.2) * (1 - k) + Math.sin(k * Math.PI) * 2.2 }; }
    return { x: r.x, z, h: 0.2 };
  }
  protected override drawRodWater(g: Game, r: Rod, glowPass = false) { this.rodNow = r; super.drawRodWater(g, r, glowPass); }
  /** The bobber rides the surface; its line runs down to the hook, which sinks in as it lands. */
  protected override drawFloat(X: number, Y: number, dip: boolean) {
    const x = this.x, r = this.rodNow!, S = this.L.surf;
    const k = r.state === 'waiting' ? Math.min(1, r.stateT / 0.3) : 1, hy = Math.round(S + (Y - S) * k);
    X = Math.round(X);
    x.globalAlpha = 0.75; x.fillStyle = '#dff8f4'; x.fillRect(X, S + 3, 1, Math.max(0, hy - S - 4)); x.globalAlpha = 1;
    x.fillStyle = '#e8eef4'; x.fillRect(X, hy - 2, 1, 4); x.fillRect(X - 2, hy + 1, 2, 1); x.fillRect(X - 3, hy - 1, 1, 2);
    x.fillStyle = '#ff8ac0'; x.fillRect(X - 1, hy, 2, 2);
    blit(x, dip ? SPR.bobberDip : SPR.bobber, X, S + this.wave(X) - (dip ? 0 : 1));
  }

  // ------------------------------------------------------------------ effects

  override emit(x: number, h: number, z: number, n: number, col: string, speed: number, o: { up?: number; life?: number; gravity?: number; size?: number } = {}) {
    const L = this.L, u = L.u, X = L.X(x), Y = L.Y(h >= SKY_H ? L.zs : z, h), wet = Y > L.surf + 1;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = speed * u * (0.3 + Math.random() * 0.7), life = (o.life ?? 0.7) * (0.6 + Math.random() * 0.6) * (wet ? 1.5 : 1);
      // Under water everything drifts up like bubbles instead of falling.
      this.bits.push({
        x: X, y: Y, vx: Math.cos(a) * s * (wet ? 0.8 : 1), vy: wet ? Math.sin(a) * s * 0.8 - 3 : -(o.up ?? 1.5) * u * (0.6 + Math.random() * 0.8) + Math.sin(a) * s * 0.3,
        life, max: life, col, size: (o.size ?? 0.2) > 0.2 ? 2 : 1, g: wet ? -14 : (o.gravity ?? 4) * u, wet,
      });
    }
    if (this.bits.length > 900) this.bits.splice(0, this.bits.length - 900);
  }
  override splash(x: number, z: number, big = 1) {
    super.splash(x, z, big);
    if (z < this.L.zs - 0.1) super.splash(x, this.L.zs, big * 0.7); // and where the line meets the surface
  }
  override leap(r: CatchResult, x: number, z: number) {
    const L = this.L;
    // A trail of bubbles from where it was hooked, then it breaks the surface right above.
    for (let k = 0; k < 7; k++) this.emit(x, 0, z + (L.zs - z) * (k / 7), 3, this.look.foam, 0.7, { life: 0.8 });
    this.ripple(x, z, 1.4);
    super.leap(r, x, L.zs);
    const lp = this.leaps[this.leaps.length - 1];
    lp.x1 = ROD_SPOTS[0].x - 4.6; lp.z1 = L.zs;
  }
  override trapHaul(i: number, fish: CatchResult[]) {
    super.trapHaul(i, fish);
    for (const lp of this.leaps.slice(-fish.length)) { lp.x1 = ROD_SPOTS[0].x - 4.6; lp.z1 = this.L.zs; }
  }
  protected override drawParts(dt: number) {
    const x = this.x, S = this.L.surf;
    for (const p of this.bits) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
      if (p.wet) { p.vx *= 1 - dt * 2; if (p.y < S + 1) p.life = 0; } else if (p.y > S && p.vy > 0) p.life = Math.min(p.life, 0.05);
    }
    this.bits = this.bits.filter(p => p.life > 0);
    for (const p of this.bits) { x.globalAlpha = Math.min(1, (p.life / p.max) * 2); x.fillStyle = p.col; x.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); }
    x.globalAlpha = 1;
  }
  protected override drawAmbient(dt: number) {
    const x = this.x, L = this.L, S = L.surf;
    for (const lf of this.leaves) {
      lf.x += TUNING.river.drift * 0.8 * dt; lf.spin += dt; if (lf.x > 16) lf.x = -15.4;
      const X = Math.round(L.X(lf.x)), Y = S + this.wave(X) - 1;
      x.fillStyle = shade(lf.col, -0.4); x.fillRect(X - 1, Y + 1, 3, 1); x.fillStyle = lf.col; x.fillRect(X - 1, Y, 3, 1); x.fillRect(Math.floor(lf.spin) % 2 ? X - 1 : X + 1, Y - 1, 1, 1);
    }
    if (!this.art!.dark) {
      this.nextJump -= dt;
      if (this.nextJump <= 0) {
        this.nextJump = 5 + Math.random() * 7;
        const pool = SPECIES.filter(q => q.zone === this.zone && !q.junk && q.shadow !== 'XL' && !q.boss), sp = pool[Math.floor(Math.random() * pool.length)];
        const jx = (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 5);
        if (sp) { this.jumps.push({ id: sp.id, x: jx, z: L.zs, t: 0, dir: Math.random() < 0.5 ? 1 : -1 }); this.splash(jx, L.zs, 0.6); }
      }
    }
    for (const j of this.jumps) {
      j.t += dt; const k = j.t / 0.7; if (k >= 1) { this.splash(j.x + j.dir * 1.6, L.zs, 0.5); continue; }
      drawFishAt(x, j.id, L.X(j.x + j.dir * k * 1.6), L.Y(L.zs, Math.sin(k * Math.PI) * 2), Math.floor(j.t * 12), j.dir < 0);
    }
    this.jumps = this.jumps.filter(j => j.t < 0.7);
  }
  protected override drawGulls(g: Game) {
    for (const gl of g.gulls) blit(this.x, SPR.gull[Math.floor(this.time * 6 + gl.id) % 2], this.L.X(gl.x), this.L.Y(this.L.zs, gl.y), gl.vx < 0);
  }
  protected override drawRain(dt: number) {
    const x = this.x, L = this.L, want = Math.round(this.rain * 150);
    while (this.drops.length < want) this.drops.push({ x: Math.random() * L.vw, y: Math.random() * L.surf, v: 140 + Math.random() * 80 });
    if (this.drops.length > want) this.drops.length = want;
    if (!want) return;
    x.fillStyle = `rgba(30,40,70,${0.18 * this.rain})`; x.fillRect(0, 0, L.vw, L.vh);
    x.fillStyle = 'rgba(220,235,255,0.7)';
    for (const d of this.drops) {
      d.y += d.v * dt; d.x -= d.v * dt * 0.25; if (d.x < 0) d.x += L.vw;
      if (d.y > L.surf) { x.fillRect(Math.round(d.x) - 1, L.surf - 2, 1, 1); x.fillRect(Math.round(d.x) + 1, L.surf - 2, 1, 1); d.y = -4; d.x = Math.random() * (L.vw + 20); }
      x.fillRect(Math.round(d.x), Math.round(d.y), 1, 3);
    }
  }
}
