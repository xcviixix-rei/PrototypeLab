// The "Limited palette" art style (GDD §11.6). The board's static layers are recoloured sprite by sprite when
// a zone is painted, so trees and bushes keep their volume; everything that moves is drawn as usual and
// the finished frame goes through a colour lookup table that snaps each pixel to the zone's palette.
import { canvas, hex } from './pix';
import { PALETTES, type Palette } from '../data/palettes';
import { RARITIES } from '../data/rarity';
import type { ZoneId } from '../data/species';

export type Tone = keyof Palette;

let pal: Palette | null = null;
/** The active palette, or null in the full-colour style. */
export const palette = () => pal;

/** Chooses the palette for a zone; null goes back to full colour. */
export function setPalette(zone: ZoneId | null) { pal = zone ? PALETTES[zone] : null; }

const lum = (r: number, g: number, b: number) => (0.3 * r + 0.59 * g + 0.11 * b) / 255;

function oklab(r: number, g: number, b: number): [number, number, number] {
  const f = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const R = f(r), G = f(g), B = f(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** How hard it is for a colour to become red or gold, or one of the rarity colours: they stay special. */
const ACCENT_COST = 1.35, RARITY_COST = 2.4;

const key15 = (r: number, g: number, b: number) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
const pack = (r: number, g: number, b: number) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;

const luts = new Map<Palette, Uint32Array>();
/** The lookup table of a palette: 15-bit colour to the nearest palette colour (canvas byte order). */
function lut(p: Palette): Uint32Array {
  let t = luts.get(p);
  if (t) return t;
  const base = Object.entries(p).map(([k, c]) => ({ rgb: hex(c), cost: k === 'red' || k === 'gold' ? ACCENT_COST : 1 }));
  // Uncommon to Mythic keep their colour, so a rare catch still reads at a glance.
  const rar = RARITIES.slice(1).map(r => ({ rgb: hex(r.color), cost: RARITY_COST }));
  const cols = [...base, ...rar].map(c => ({ ...c, lab: oklab(...c.rgb) }));
  t = new Uint32Array(32768);
  for (let i = 0; i < t.length; i++) {
    const q = oklab(((i >> 10) << 3) | 4, (((i >> 5) & 31) << 3) | 4, ((i & 31) << 3) | 4);
    let best = cols[0], bd = 1e9;
    for (const c of cols) {
      const d = Math.hypot(q[0] - c.lab[0], (q[1] - c.lab[1]) * 1.3, (q[2] - c.lab[2]) * 1.3) * c.cost;
      if (d < bd) { bd = d; best = c; }
    }
    t[i] = pack(...best.rgb);
  }
  // Palette colours always map to themselves.
  for (const c of [...rar, ...base]) t[key15(...c.rgb)] = pack(...c.rgb);
  // The signals a player times clicks by: "click now" is always gold, "last chance" always red.
  for (const c of ['#ffe36a', '#ffd84a', '#ffe04a']) t[key15(...hex(c))] = pack(...hex(p.gold));
  for (const c of ['#ff5a4a', '#ff5050']) t[key15(...hex(c))] = pack(...hex(p.red));
  luts.set(p, t);
  return t;
}

/** Snaps a whole image to the palette in place; see-through pixels become fully clear or solid. */
export function snap(img: ImageData, p: Palette) {
  const t = lut(p), d = new Uint32Array(img.data.buffer);
  for (let i = 0; i < d.length; i++) {
    const v = d[i];
    d[i] = v >>> 24 < 100 ? 0 : t[((v & 0xf8) << 7) | ((v >>> 6) & 0x3e0) | ((v >>> 19) & 31)];
  }
}

/** A copy of a sprite snapped to the active palette (Fish Log portraits); the sprite itself in full colour. */
export function snapped(c: HTMLCanvasElement): HTMLCanvasElement {
  if (!pal) return c;
  const o = canvas(c.width, c.height), x = o.getContext('2d')!;
  x.drawImage(c, 0, 0);
  const img = x.getImageData(0, 0, o.width, o.height);
  snap(img, pal);
  x.putImageData(img, 0, 0);
  return o;
}

const toned = new Map<string, WeakMap<HTMLCanvasElement, HTMLCanvasElement>>();
/** Recolours one sprite by the order of its own shades: its darkest lines become ink, then shadow, main
 *  colour and highlight. Keeps the volume that a straight nearest-colour match would flatten. */
export function tone(c: HTMLCanvasElement, shadow: Tone, main: Tone, light: Tone, petals = false): HTMLCanvasElement {
  if (!pal) return c;
  const k = `${pal.ink}${shadow}${main}${light}`;
  let m = toned.get(k);
  if (!m) toned.set(k, m = new WeakMap());
  const hit = m.get(c);
  if (hit) return hit;
  const o = canvas(c.width, c.height), x = o.getContext('2d')!;
  x.drawImage(c, 0, 0);
  const img = x.getImageData(0, 0, o.width, o.height), d = img.data;
  const count = new Map<number, number>();
  let total = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 100 || lum(d[i], d[i + 1], d[i + 2]) < 0.22) continue;
    const n = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    count.set(n, (count.get(n) ?? 0) + 1); total++;
  }
  // The same shade always gets the same tone: by where the middle of its share falls, dark to light.
  const to = new Map<number, [number, number, number]>();
  let seen = 0;
  const L = (n: number) => lum(n >> 16, (n >> 8) & 255, n & 255);
  for (const [n, q] of [...count].sort((a, b) => L(a[0]) - L(b[0]))) {
    const mid = (seen + q / 2) / total;
    seen += q;
    const r = n >> 16, g = (n >> 8) & 255;
    const petal = petals && r > g + 50 && r > 150;
    to.set(n, hex(pal[petal ? (g > 120 ? 'gold' : 'red') : petals && L(n) > 0.8 ? 'cream' : mid < 0.36 ? shadow : mid < 0.78 ? main : light]));
  }
  const ink = hex(pal.ink);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 100) { d[i + 3] = 0; continue; }
    const v = to.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) ?? ink;
    d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  m.set(c, o);
  return o;
}

const rings = new WeakMap<HTMLCanvasElement, { pal: Palette; c: HTMLCanvasElement }>();
/** The pack's ripple frames (16 px each) as thin rings: their soft filled discs would turn into solid blobs. */
export function rippleRings(s: HTMLCanvasElement): HTMLCanvasElement {
  if (!pal) return s;
  const hit = rings.get(s);
  if (hit?.pal === pal) return hit.c;
  const c = canvas(s.width, s.height), x = c.getContext('2d')!;
  const d = s.getContext('2d')!.getImageData(0, 0, s.width, s.height).data;
  const on = (X: number, Y: number) => d[(Y * s.width + X) * 4 + 3] > 100;
  x.fillStyle = pal.water; // quiet: they must never compete with the player's rings
  for (let Y = 0; Y < s.height; Y++) for (let X = 0; X < s.width; X++) {
    if (!on(X, Y)) continue;
    const l = X % 16, inner = l > 0 && l < 15 && Y > 0 && Y < s.height - 1 && on(X - 1, Y) && on(X + 1, Y) && on(X, Y - 1) && on(X, Y + 1);
    if (!inner) x.fillRect(X, Y, 1, 1);
  }
  rings.set(s, { pal, c });
  return c;
}

/** Ground and shore pixels (grass, bank, foam line) to the palette, by hue and brightness. */
export function groundTone(r: number, g: number, b: number): Tone {
  const l = lum(r, g, b), mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0;
  if (l < 0.22) return 'ink';
  if (s <= 0.22 && l >= 0.75) return 'cream';
  if (g >= r && g > b) return l < 0.34 ? 'deep' : l < 0.5 ? 'water' : l < 0.72 ? 'leaf' : 'light';
  if (b >= r) return l >= 0.74 ? 'cream' : 'deep';
  return l < 0.3 ? 'ink' : l < 0.5 ? 'deep' : l < 0.62 ? 'water' : 'light';
}

/** Open water by depth (0 shore, 1 middle): flat tones with a checkerboard where they meet. */
export function waterTone(depth: number, X: number, Y: number): Tone {
  return depth > 0.62 ? 'deep' : depth > 0.36 && (X + Y) % 2 === 0 ? 'deep' : 'water';
}

/** Repaints a layer of ground and water: `depthAt` gives the depth of a water pixel, or null for land. */
export function repaintGround(x: CanvasRenderingContext2D, W: number, H: number, depthAt: (X: number, Y: number) => number | null) {
  if (!pal) return;
  const img = x.getImageData(0, 0, W, H), d = new Uint32Array(img.data.buffer);
  const of = Object.fromEntries(Object.entries(pal).map(([k, c]) => [k, pack(...hex(c))])) as Record<Tone, number>;
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const i = Y * W + X, v = d[i], dep = depthAt(X, Y);
    d[i] = of[dep === null ? groundTone(v & 255, (v >>> 8) & 255, (v >>> 16) & 255) : waterTone(dep, X, Y)];
  }
  x.putImageData(img, 0, 0);
}
