// Where the open-water zones are (GDD §11.2): the Sea is a palm lagoon, the Deep Sea a frozen fjord at night, the
// Abyss a drowned temple. One outline per zone, shared by every art style, and the pack art that furnishes them.
import { canvas, ctx2d, hash } from './pix';
import { crop, sheet, trimmed, type Sheet } from './pack';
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

const noise = (v: number, s: number) => { const i = Math.floor(v), f = v - i, k = f * f * (3 - 2 * f); return hash(i, s) * (1 - k) + hash(i + 1, s) * k; };

/** Metres inland (negative over water) in the zones below the River. */
function inland(zone: ZoneId, x: number, z: number): number {
  let d = -99;
  if (zone === 'sea') for (const [cx, cz, w, h] of ISLES) d = Math.max(d, (1 - Math.hypot((x - cx) / w, (z - cz) / h)) * Math.min(w, h));
  else if (zone === 'deep') {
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

export type Shore = 'grass' | 'sand' | 'snow';
export const SHORE_OF: Partial<Record<ZoneId, Shore>> = { pond: 'grass', river: 'grass', sea: 'sand', deep: 'snow' };
const OFF = { grass: [0, 0], sand: [0, -6], snow: [13, -6] } as const;
const shoreCache = new Map<string, HTMLCanvasElement>();
/** One 16 px shore tile (tx, ty in the grass set). `cut` leaves the water and its foam line out. The pack's snow set has
 *  frozen, striped water, so the matching sand tile says where the water is. */
export function shoreTile(kind: Shore, tx: number, ty: number, cut = false): HTMLCanvasElement {
  const key = `${kind}:${tx}:${ty}:${cut}`;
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
  x.putImageData(img, 0, 0);
  shoreCache.set(key, c);
  return c;
}
/** Ground tiles of each shore: sheet and tile, mostly plain. */
export function groundTile(kind: Shore, i: number, j: number): [Sheet, number, number] {
  const r = hash(i, j * 3 + 1);
  if (kind === 'sand') return r < 0.86 ? ['water', 0, 5] : ['floor', r < 0.95 ? 0 : 1, 4];
  return r < 0.8 ? ['water', 13, 5] : ['floor', r < 0.95 ? 0 : 1, 18];
}
