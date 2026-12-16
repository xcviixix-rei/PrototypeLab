// Where the zones past the Pond are (GDD §11.2): the River is an autumn gorge with a waterfall, the Sea a palm lagoon,
// the Deep Sea a frozen fjord at night, the Abyss a drowned temple. One outline per zone, shared by every art style, and the pack art that furnishes them.
import { canvas, ctx2d, hash } from './pix';
import { crop, nature, sheet, tile, trimmed, type NatureId, type Sheet } from './pack';
import { palette } from './limited';
import type { ZoneId } from '../data/species';

/** Sea islands: centre x, z and half width, half depth, metres. The last few only show in the 3D styles. */
export const ISLES: [number, number, number, number][] = [
  [-20, -22, 6.4, 4.6], [20.5, -21.5, 6, 5], [-22, 1.6, 6, 4.4], [22.5, -1, 5.4, 5.6], [1.5, -29.5, 7, 4], [-39, -27, 8, 5], [41, -31, 8, 6], [-40, -8, 6, 5],
];
/** Temple terraces: x0, x1, z0, z1, metres. The first is the one the crew stands on. */
export const TERRACES: [number, number, number, number][] = [
  [-6.2, 6.2, -2.5, 14], [-60, -10.5, 1, 14], [10.5, 60, 1, 14], [-9, 9, -34, -21.6], [-40, -17.4, -17.5, -9.5], [17.4, 40, -13.5, -5.5], [-40, -16.2, -32, -22.4], [16.2, 40, -30, -20.6],
];
/** Temple columns: x, z and how whole they are (0 whole, 1 snapped, 2 a stump). */
export const COLUMNS: [number, number, 0 | 1 | 2][] = [
  [-15.4, -18.6, 0], [-15.6, -13.4, 1], [-15.5, -7.8, 0], [-15.6, -2.4, 2], [15.4, -18.4, 1], [15.6, -13, 0], [15.5, -7.4, 2], [15.6, -2, 0],
  [-11.4, -21.6, 2], [11.6, -21.4, 0], [-7.6, -22, 0], [7.6, -22, 0],
];

/** The River's waterfall: left and right edge, metres. It drops off the cliff behind the far bank. */
export const FALLS = { x0: -11.4, x1: -4.2, z: -19.6 };
/** Boulders standing in the river, clear of the fishing water: x, z and size. */
export const BOULDERS: [number, number, number][] = [[-15.6, -15.4, 1.5], [-17.4, -13.6, 1], [15.8, -9.4, 1.2], [16.8, -5.4, 1.6], [18.8, -4, 1], [-15.4, -6.6, 1.2], [21, -8.6, 1.1], [-21.6, -10.4, 1.2]];
const ease = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };

const noise = (v: number, s: number) => { const i = Math.floor(v), f = v - i, k = f * f * (3 - 2 * f); return hash(i, s) * (1 - k) + hash(i + 1, s) * k; };

/** Metres inland (negative over water) in the zones past the Pond. */
function inland(zone: ZoneId, x: number, z: number): number {
  let d = -99;
  if (zone === 'sea') for (const [cx, cz, w, h] of ISLES) d = Math.max(d, (1 - Math.hypot((x - cx) / w, (z - cz) / h)) * Math.min(w, h));
  else if (zone === 'river') {
    // The banks close in on both sides of the fishing water: the river squeezes in from the left and bends away down to the right.
    const far = -19.7 + 5.6 * ease((-x - 14) / 8) + 9 * ease((x - 14) / 11) + 0.8 * noise(x / 3, 4) * ease((Math.abs(x) - 12) / 3);
    const near = -0.5 - 6 * ease((-x - 14) / 8) + 5 * ease((x - 13) / 9) + 0.35 * noise(x / 3.5, 6);
    d = Math.max(far - z, z - near);
  } else if (zone === 'deep') {
    const side = Math.abs(x) - 15.2 - 3 * noise(z / 3.4, x < 0 ? 3 : 8);
    // The fjord opens to the north through a channel in the ice.
    const far = -20.6 - z - 9 * Math.exp(-((x - 2) ** 2) / 26) - 1.6 * noise(x / 3, 5);
    d = Math.max(side, far, z - 0.4 - 0.8 * noise(x / 4, 9), Math.min(6 - Math.abs(x), z + 2.3));
  } else for (const [x0, x1, z0, z1] of TERRACES) d = Math.max(d, Math.min(x - x0, x1 - x, z - z0, z1 - z));
  return d;
}
/** The same scale as waterEdge() in board.ts: 1 at the shore, more inland, less over water. */
export const placeEdge = (zone: ZoneId, x: number, z: number) => Math.max(0.1, 1 + inland(zone, x, z) / 12);

// ------------------------------------------------------------------ pack props

const PROPS = {
  logEnd: ['nature', 192, 208, 16, 16], torii: ['house', 8, 80, 32, 32], millHouse: ['house', 304, 304, 48, 48],
  column: ['temple', 0, 0, 16, 48], snapped: ['temple', 32, 0, 16, 45], stump: ['temple', 16, 16, 16, 16], stump2: ['temple', 16, 32, 16, 16],
  lintel: ['temple', 0, 48, 80, 16], arch: ['temple', 192, 96, 80, 80], roof: ['temple', 176, 0, 144, 96], door: ['temple', 128, 96, 48, 48], wall: ['temple', 64, 96, 48, 48],
  statue: ['temple', 16, 192, 32, 48], medal: ['temple', 80, 48, 48, 48], medalDark: ['temple', 128, 48, 48, 48], paver: ['temple', 80, 0, 32, 32], paverDark: ['temple', 128, 0, 32, 32],
  stairs: ['temple', 32, 160, 48, 32], rubble: ['temple', 192, 176, 16, 16], rubble2: ['temple', 208, 176, 16, 16], rubble3: ['temple', 224, 176, 16, 16], brick: ['temple', 80, 112, 32, 16],
  palm: ['desert', 160, 160, 32, 32], palm2: ['desert', 192, 160, 32, 32], palms: ['desert', 160, 64, 64, 48], palms2: ['desert', 160, 112, 64, 48],
  awning: ['desert', 32, 160, 32, 32], chest: ['desert', 112, 176, 16, 16], skull: ['desert', 288, 176, 16, 16], bones: ['desert', 272, 176, 16, 16], vine: ['desert', 128, 160, 32, 32],
  tent: ['camp', 64, 0, 48, 48], lampPost: ['camp', 96, 80, 16, 32], barrel: ['camp', 64, 96, 32, 32], rack: ['camp', 128, 64, 32, 16], keg: ['camp', 64, 80, 16, 16],
} as const satisfies Record<string, readonly [Sheet, number, number, number, number]>;
export type PropId = keyof typeof PROPS;
const props = new Map<PropId, HTMLCanvasElement>();
/** A piece of the temple or camp sheets with its empty margins trimmed. */
export function prop(id: PropId): HTMLCanvasElement {
  let c = props.get(id);
  if (!c) { const [s, x, y, w, h] = PROPS[id]; c = trimmed(crop(s, x, y, w, h)).c; props.set(id, c); }
  return c;
}

/** A copy of a sprite multiplied by a colour: daylight art seen at night. */
export function lit(c: HTMLCanvasElement, col: string, a = 1): HTMLCanvasElement {
  const o = canvas(c.width, c.height), x = ctx2d(o);
  x.drawImage(c, 0, 0); x.globalCompositeOperation = 'multiply'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, o.width, o.height);
  x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.drawImage(c, 0, 0);
  return o;
}

// ------------------------------------------------------------------ shores of sand and snow

export type Shore = 'grass' | 'autumn' | 'sand' | 'snow';
export const SHORE_OF: Partial<Record<ZoneId, Shore>> = { pond: 'grass', river: 'autumn', sea: 'sand', deep: 'snow' };
const OFF = { grass: [0, 0], autumn: [0, 0], sand: [0, -6], snow: [13, -6] } as const;
const shoreCache = new Map<string, HTMLCanvasElement>();
/** One 16 px shore tile (tx, ty in the grass set). `cut` leaves the water and its foam line out. The pack's snow set has
 *  frozen, striped water, so the matching sand tile says where the water is. */
export function shoreTile(kind: Shore, tx: number, ty: number, cut = false): HTMLCanvasElement {
  const key = `${kind}:${tx}:${ty}:${cut}:${kind === 'autumn' && !!palette()}`;
  let c = shoreCache.get(key);
  if (c) return c;
  c = canvas(16, 16);
  const x = ctx2d(c), [ox, oy] = OFF[kind], get = (sx: number, sy: number) => { x.clearRect(0, 0, 16, 16); x.drawImage(sheet('water'), sx * 16, sy * 16, 16, 16, 0, 0, 16, 16); return x.getImageData(0, 0, 16, 16); };
  const sea = get(1, 7).data, mask = kind === 'snow' ? get(tx, ty - 6).data : null, img = get(tx + ox, ty + oy), d = img.data, m = mask ?? d.slice();
  for (let i = 0; i < d.length; i += 4) {
    const wet = m[i + 2] > m[i] + 40 && m[i + 2] > m[i + 1] - 10, foam = m[i] > 225 && m[i + 1] > 225 && m[i + 2] > 225;
    if (cut && (wet || foam || m[i + 3] < 100)) d[i + 3] = 0;
    else if (wet && !cut) { d[i] = sea[i]; d[i + 1] = sea[i + 1]; d[i + 2] = sea[i + 2]; d[i + 3] = 255; }
  }
  if (kind === 'autumn') turn(d, AMBER);
  x.putImageData(img, 0, 0);
  shoreCache.set(key, c);
  return c;
}
/** Ground tiles of each shore: sheet and tile, mostly plain. */
function groundTile(kind: Shore, i: number, j: number): [Sheet, number, number] {
  const r = hash(i, j * 3 + 1);
  if (kind === 'autumn') return ['floor', r < 0.6 ? 0 : 1 + Math.floor(r * 40) % 4, 12];
  if (kind === 'sand') return r < 0.86 ? ['water', 0, 5] : ['floor', r < 0.95 ? 0 : 1, 4];
  return r < 0.8 ? ['water', 13, 5] : ['floor', r < 0.95 ? 0 : 1, 18];
}
/** Lays one ground tile; the autumn set is the pack's grass turned to amber. */
export function layGround(x: CanvasRenderingContext2D, kind: Shore, i: number, j: number, X: number, Y: number) {
  const [s, tx, ty] = groundTile(kind, i, j);
  if (kind === 'autumn') x.drawImage(turned(crop(s, tx * 16, ty * 16, 16, 16), AMBER), X, Y); else tile(x, s, tx, ty, X, Y);
}

// ------------------------------------------------------------------ autumn

type Ramp = readonly [string, string, string, string];
const AMBER: Ramp = ['#8a5a2c', '#b87a34', '#c88c3c', '#dca048'];
export const FALL: Record<'red' | 'orange' | 'gold', Ramp> = {
  red: ['#6e2232', '#a83230', '#d84c30', '#f47c44'], orange: ['#8a3a22', '#c85c26', '#ee8a30', '#ffb04c'], gold: ['#8a5e22', '#c48a28', '#e8b838', '#fbdc68'],
};
/** Turns the greens of some pixels to a ramp of four shades, dark to light. The limited palette colours by the original greens. */
function turn(d: Uint8ClampedArray, ramp: Ramp) {
  if (palette()) return;
  const q = ramp.map(c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (d[i + 3] < 100 || g < r * 0.94 || g < b + 14 || g < 70) continue;
    const l = 0.3 * r + 0.59 * g + 0.11 * b, v = q[l < 105 ? 0 : l < 138 ? 1 : l < 158 ? 2 : 3];
    d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2];
  }
}
const turnedCache = new Map<Ramp, Map<HTMLCanvasElement, HTMLCanvasElement>>();
function turned(c: HTMLCanvasElement, ramp: Ramp): HTMLCanvasElement {
  if (palette()) return c;
  let m = turnedCache.get(ramp); if (!m) turnedCache.set(ramp, m = new Map());
  let o = m.get(c);
  if (!o) { o = canvas(c.width, c.height); const x = ctx2d(o); x.drawImage(c, 0, 0); const im = x.getImageData(0, 0, o.width, o.height); turn(im.data, ramp); x.putImageData(im, 0, 0); m.set(c, o); }
  return o;
}
/** A pack tree or bush in autumn leaf. */
export const autumn = (n: NatureId, hue: keyof typeof FALL) => turned(nature(n), FALL[hue]);

/** Rock faces that stand side by side along the gorge, and how far along the next one starts, in pixels. */
export const CRAGS: [NatureId, number][] = [['cliffGrey', 50], ['rockGreyBig', 24], ['cliffGreyTall', 25], ['rockGreyBig', 22], ['cliffGreyTall', 26]];
/** A strip of the pack's grey cliff, `w` tiles wide and `h` tall, its snowy lip turned to fallen leaves. */
export function cliff(w: number, h: number): HTMLCanvasElement {
  const c = canvas(w * 16, h * 16), x = ctx2d(c);
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) x.drawImage(sheet('relief'), (i === 0 ? 4 : i === w - 1 ? 6 : 5) * 16, (j === 0 ? 0 : j === h - 1 ? 2 : 1) * 16, 16, 16, i * 16, j * 16, 16, 16);
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) if (d[i] > 220 && d[i + 1] > 215) { d[i] = 220; d[i + 1] = 160; d[i + 2] = 72; }
  x.putImageData(im, 0, 0);
  return c;
}
/** The pack's animated waterfall, `w` tiles wide and `h` tall, as 15 whole frames. */
export function falls(w: number, h: number): HTMLCanvasElement[] {
  return Array.from({ length: 15 }, (_, f) => {
    const c = canvas(w * 16, h * 16), x = ctx2d(c);
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const [s, n] = j === 0 ? ['fallsTop', 5] as const : j === h - 1 ? ['fallsEnd', 3] as const : ['fallsMid', 5] as const; x.drawImage(sheet(s), (f % n) * 16, 0, 16, 16, i * 16, j * 16, 16, 16); }
    return c;
  });
}
/** The mill's wheel seen from the front, 33 px across: an eighth of a turn in six steps, then it repeats. */
export function millWheel(): HTMLCanvasElement[] {
  return Array.from({ length: 6 }, (_, f) => {
    const c = canvas(33, 33), x = ctx2d(c), turn = (f / 6) * (Math.PI / 4), ink = '#2b1d1d';
    const px = (r: number, a: number, w: number, col: string) => { x.fillStyle = col; x.fillRect(Math.round(16 + Math.cos(a) * r - w / 2), Math.round(16 + Math.sin(a) * r - w / 2), w, w); };
    // Paddles, the rim, then the spokes: each outlined first.
    for (const [g, p] of [[2, ink], [0, '#c8784a']] as const) for (let i = 0; i < 8; i++) for (let r = 11; r < 15; r++) px(r, turn + i * Math.PI / 4, 3 + g, p);
    for (const [w, p] of [[5, ink], [3, '#a45a38'], [1, '#ffb070']] as const) for (let a = 0; a < 90; a++) px(10.5, a * Math.PI / 45, w, p);
    for (const [w, p] of [[3, ink], [1, '#e08a50']] as const) for (let i = 0; i < 8; i++) for (let r = 1; r < 9; r++) px(r, turn + i * Math.PI / 4, w, p);
    px(0, 0, 7, ink); px(0, 0, 5, '#8a4a2a'); px(0, 0, 3, '#ffb070');
    return c;
  });
}
