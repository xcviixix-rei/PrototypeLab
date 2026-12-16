// The Ninja Adventure asset pack by Pixel-boy and AAA (CC0, https://pixel-boy.itch.io/ninja-adventure-asset-pack),
// copied into public/art/na/ (see ASSETS.md). The board, scenery, pier, boat and people are drawn from it
// (GDD §11.1); fish, effects and the rod are still drawn in code to match.
import { canvas, ctx2d, type Ctx } from './pix';

const FILES = {
  water: 'water.png', nature: 'nature.png', floor: 'floor.png', boat: 'boat.png', temple: 'temple.png', camp: 'camp.png', desert: 'desert.png',
  relief: 'relief.png', house: 'house.png', fallsTop: 'falls_top.png', fallsMid: 'falls_middle.png', fallsEnd: 'falls_bottom.png',
  ripples: 'ripples.png', ripplesPurple: 'ripples_purple.png', plant: 'plant.png', flower: 'flower.png',
  shadow: 'shadow.png',
  char_OldMan3: 'char_OldMan3.png', char_Boy: 'char_Boy.png', char_Hunter: 'char_Hunter.png', char_Eskimo: 'char_Eskimo.png',
} as const;
export type Sheet = keyof typeof FILES;

const imgs = new Map<Sheet, HTMLImageElement>();

/** Load every sheet once, before the first board is painted. */
export async function loadPack(): Promise<void> {
  const base = import.meta.env.BASE_URL + 'art/na/';
  await Promise.all(Object.entries(FILES).map(async ([k, f]) => {
    const im = new Image();
    im.src = base + f;
    await im.decode();
    imgs.set(k as Sheet, im);
  }));
}

export function sheet(s: Sheet): HTMLImageElement {
  const im = imgs.get(s);
  if (!im) throw new Error(`Pack sheet ${s} is not loaded`);
  return im;
}

/** Draw one 16 px tile (tx, ty in tiles) at art pixel X, Y. */
export function tile(x: Ctx, s: Sheet, tx: number, ty: number, X: number, Y: number) {
  x.drawImage(sheet(s), tx * 16, ty * 16, 16, 16, Math.round(X), Math.round(Y), 16, 16);
}

const crops = new Map<string, HTMLCanvasElement>();
/** A cropped region of a sheet as its own canvas (cached), in pixels. */
export function crop(s: Sheet, sx: number, sy: number, w: number, h: number, flip = false): HTMLCanvasElement {
  const key = `${s}:${sx}:${sy}:${w}:${h}:${flip ? 1 : 0}`;
  let c = crops.get(key);
  if (!c) {
    c = canvas(w, h);
    const g = ctx2d(c);
    if (flip) { g.translate(w, 0); g.scale(-1, 1); }
    g.drawImage(sheet(s), sx, sy, w, h, 0, 0, w, h);
    crops.set(key, c);
  }
  return c;
}

/** Trim transparent margins so sprites anchor on their real feet. */
export function trimmed(c: HTMLCanvasElement): { c: HTMLCanvasElement; ox: number; oy: number } {
  const g = ctx2d(c), d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return { c, ox: 0, oy: 0 };
  const t = canvas(x1 - x0 + 1, y1 - y0 + 1);
  ctx2d(t).drawImage(c, x0, y0, t.width, t.height, 0, 0, t.width, t.height);
  return { c: t, ox: x0, oy: y0 };
}

// ------------------------------------------------------------------ named sprites

/** Scenery from TilesetNature, in pixels: [x, y, w, h]. */
export const NATURE = {
  // 32 × 32 trees on rows 0–1.
  treeRound: [0, 0, 32, 32], pine: [32, 0, 32, 32], treeDead: [64, 0, 32, 32], treeLeafy: [96, 0, 32, 32],
  treePink: [224, 0, 32, 32], treeGreen: [256, 0, 32, 32], treeGreen2: [288, 0, 32, 32],
  // 64 × 48 big trees on rows 2–4.
  bigPine: [0, 32, 64, 48], bigGreen: [64, 32, 64, 48], bigPink: [192, 32, 64, 48], bigLime: [256, 32, 64, 48], bigLime2: [320, 32, 64, 48],
  // Stumps, a small tree, logs and boulders.
  stumpBig: [0, 128, 32, 32], stumpBig2: [32, 128, 32, 32], stump: [64, 128, 16, 16], smallTree: [96, 128, 32, 32],
  boulderBrown: [208, 128, 32, 32], boulderBlue: [0, 192, 32, 32],
  // Bushes, grass, ferns and flowers on rows 10–11.
  bushLeafy: [0, 160, 16, 16], bushRound: [16, 160, 16, 16], bush: [32, 160, 16, 16], tuft: [48, 160, 16, 16],
  tallGrass: [64, 160, 16, 16], grass: [80, 160, 16, 16], bushSmall: [96, 160, 16, 16], reeds: [112, 160, 16, 16],
  fern: [128, 160, 16, 16], fern2: [144, 160, 16, 16],
  sunflower: [0, 176, 16, 16], sunflower2: [16, 176, 16, 16], clover: [32, 176, 16, 16], redFlower: [48, 176, 16, 16],
  darkFern: [64, 176, 16, 16], daisy: [96, 176, 16, 16], hay: [112, 176, 16, 16],
  // Small rocks on rows 12–13.
  stoneDark: [112, 192, 16, 16], stoneRound: [128, 192, 16, 16], pebbles: [176, 192, 16, 16],
  rockBrown: [64, 208, 16, 16], rockOrange: [80, 208, 16, 16], rockSplit: [96, 208, 16, 16], rockGrey: [176, 208, 16, 16],
  // The lagoon, the ice and the temple: snowy trees and rocks, cliffs, crystals.
  snowPine: [160, 0, 32, 32], snowPineGreen: [128, 0, 32, 32], bigSnowPine: [128, 80, 64, 48], bigSnowGreen: [64, 80, 64, 48],
  snowBoulder: [32, 192, 32, 32], snowRock: [64, 192, 16, 16], snowBall: [80, 192, 16, 16], iceRock: [144, 192, 16, 16], snowPile: [160, 192, 16, 16],
  rockGreySmall: [272, 272, 16, 16], rockGreySmall2: [288, 272, 16, 16], maple: [48, 288, 48, 48],
  cliffTan: [272, 160, 64, 48], cliffTall: [336, 160, 32, 48], rockTan: [240, 160, 32, 32], cliffGrey: [272, 224, 64, 48], cliffGreyTall: [336, 224, 32, 48], rockGreyBig: [240, 224, 32, 32],
  gemBlue: [16, 224, 16, 16], gemPink: [32, 224, 16, 16], oreBlue: [144, 224, 32, 32], orePink: [112, 256, 32, 32], orePinkSmall: [64, 256, 16, 16],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type NatureId = keyof typeof NATURE;

const natCache = new Map<NatureId, HTMLCanvasElement>();
export function nature(id: NatureId) {
  let c = natCache.get(id);
  if (!c) { const [sx, sy, w, h] = NATURE[id]; c = trimmed(crop('nature', sx, sy, w, h)).c; natCache.set(id, c); }
  return c;
}

// ------------------------------------------------------------------ people

/** Which pack character plays each figure: the angler is the straw-hatted fisher, the crew follow. */
const CHAR_OF: Record<string, Sheet> = { angler: 'char_OldMan3', nephew: 'char_Boy', oldsalt: 'char_Hunter', diver: 'char_Eskimo' };
/** Character sheets are 4 columns (facing down, up, left, right) by 7 rows (walk ×4, attack, jump, extras). */
export const FACE = { down: 0, up: 1, left: 2, right: 3 } as const;

/** One 16 × 16 frame of a figure: `col` is the facing, `row` the animation row. */
export function charFrame(look: string, col: number, row: number): HTMLCanvasElement {
  return crop(CHAR_OF[look] ?? 'char_Boy', col * 16, row * 16, 16, 16);
}

const keyedCache = new Map<Sheet, HTMLCanvasElement>();
/** A sheet with its background colour (the top-left pixel) made transparent, e.g. the water behind the ripples. */
export function keyed(s: Sheet): HTMLCanvasElement {
  let c = keyedCache.get(s);
  if (c) return c;
  const im = sheet(s);
  c = canvas(im.width, im.height);
  const g = ctx2d(c);
  g.drawImage(im, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  const r0 = d[0], g0 = d[1], b0 = d[2];
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0) < 24) d[i + 3] = 0;
  g.putImageData(img, 0, 0);
  keyedCache.set(s, c);
  return c;
}

/** A 16 px tile with its corner colour keyed out (a lily pad without the water square behind it). */
export function keyedTile(s: Sheet, tx: number, ty: number): HTMLCanvasElement {
  const key = `k:${s}:${tx}:${ty}`;
  let c = crops.get(key);
  if (c) return c;
  c = canvas(16, 16);
  const g = ctx2d(c);
  g.drawImage(sheet(s), tx * 16, ty * 16, 16, 16, 0, 0, 16, 16);
  const img = g.getImageData(0, 0, 16, 16), d = img.data;
  const r0 = d[0], g0 = d[1], b0 = d[2];
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0) < 30) d[i + 3] = 0;
  g.putImageData(img, 0, 0);
  crops.set(key, c);
  return c;
}
