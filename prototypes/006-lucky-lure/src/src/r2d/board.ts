// The board (GDD §11.2): a top-down view of the zone at about 180 art pixels tall. Layout maps world
// metres (the sim's x, z plane) to art pixels; buildZone() paints each zone's static layers once:
//   base  - ground and water (fish shadows, ripples and foam draw on top of it)
//   over  - things standing over the water or ground: lily pads, reeds, trees, the dock or the boat
import { canvas, ctx2d, hash, mix, shade, blit, type Ctx } from './pix';
import { SPR } from './sprites';
import { tile, sheet, crop, nature, keyedTile, type NatureId } from './pack';
import { palette, repaintGround, tone } from './limited';
import { ZONE_BY_ID } from '../data/zones';
import type { ZoneId } from '../data/species';

/** Art pixels from top to bottom of the window, before rounding to a whole pixel size. */
export const ART_ROWS = 190;

export class Layout {
  /** Device pixels per art pixel, the art canvas size, metres-to-pixels, and the screen spot of x = 0, z = 0. */
  scale = 4; vw = 320; vh = 180; u = 8; cx = 160; oy = 168;
  fit(cssW: number, cssH: number, dpr: number) {
    this.scale = Math.max(2, Math.round((cssH * dpr) / ART_ROWS));
    this.vw = Math.ceil((cssW * dpr) / this.scale);
    this.vh = Math.ceil((cssH * dpr) / this.scale);
    // The board spans at least x ±20 m and z from -25.6 (woods beyond the far shore) to +1.4 (the near
    // bank), so the 16 px pack tiles (about 2.4 m) frame the pond with a band of land and trees.
    this.u = Math.max(4, Math.min(this.vw / 40, (this.vh - 14) / 27));
    this.cx = Math.round(this.vw / 2);
    // The near bank sits above the tab bar at the bottom of the window.
    this.oy = Math.round(this.vh - 1.4 * this.u - 14);
  }
  X(x: number) { return this.cx + x * this.u; }
  Y(z: number, h = 0) { return this.oy + (z - h) * this.u; }
  wx(X: number) { return (X - this.cx) / this.u; }
  wz(Y: number) { return (Y - this.oy) / this.u; }
}

// ------------------------------------------------------------------ zone shapes

export function riverCentre(x: number) { return -9.5 + Math.sin(x * 0.07 + 0.6) * 1.1; }

/** 0 in open water rising to 1 at the shore; above 1 is land. */
export function waterEdge(zone: ZoneId, x: number, z: number): number {
  if (zone === 'pond') {
    // A rounded pond with a gently wobbling shoreline around the sim's water rectangle.
    const a = Math.atan2(z + 10.1, x);
    const wob = 1 + 0.028 * Math.sin(a * 5 + 0.7) + 0.016 * Math.sin(a * 9 + 2.1);
    return Math.pow(Math.pow(Math.abs(x) / 15.4, 5) + Math.pow(Math.abs(z + 10.1) / 9.95, 5), 1 / 5) / wob;
  }
  if (zone === 'river') return Math.abs(z - riverCentre(x)) / 9.1;
  return 0.5;
}

/** Smooth value noise in [0, 1], for organic depth and texture. */
function vnoise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy);
}

/** The dock (Pond, River) or the boat (Sea and below) outline, in metres. */
export const DOCK = { x0: -4.6, x1: 4.6, z0: -2.8, z1: 3 };
export const BOAT_BOX = { x0: -5, x1: 5, z0: -2.3, z1: 1.7 };

/** Where each rod stands (index 0 is the angler's own), in metres. */
export const ROD_SPOTS = [
  { x: 0, z: -1.3 }, { x: -3.2, z: -0.9 }, { x: 3.2, z: -0.9 }, { x: -1.7, z: 0.9 },
];

export interface ZoneArt {
  id: ZoneId;
  base: HTMLCanvasElement;
  over: HTMLCanvasElement;
  /** Water pixels, for sparkles and marine snow. */
  sparkles: { x: number; y: number; ph: number; len: number }[];
  /** Water pixels touching the shore, with a phase that travels along it (animated foam). */
  shore: { x: number; y: number; ph: number }[];
  /** Hull outline pixels (boat zones), for the foam ring. */
  hull: { x: number; y: number; ph: number }[];
  /** Wave crests on open water. */
  crests: { x: number; y: number; ph: number; w: number }[];
  dark: boolean;
  boat: boolean;
  /** Colours used by the animated layer. */
  col: { foam: string; shallow: string; deep: string; shadow: string; spark: string; line: string; crest: string };
}

const hexRgb = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/** Marching-squares shore tiles from TilesetWater's grass set, by water corners TL 8, TR 4, BR 2, BL 1. */
export const SHORE: Record<number, [number, number]> = {
  15: [1, 7],
  2: [0, 6], 1: [2, 6], 4: [0, 8], 8: [2, 8],
  3: [1, 6], 12: [1, 8], 6: [0, 7], 9: [2, 7],
  13: [5, 7], 14: [6, 7], 11: [5, 8], 7: [6, 8],
};
/** Plain and tufted grass tiles from TilesetFloor (mostly plain, the odd tuft). */
export const GRASS_TILES: [number, number][] = [[0, 12], [0, 12], [0, 12], [4, 12], [0, 12], [4, 12], [1, 12], [2, 11], [3, 12], [3, 11]];
/** How dark each zone's open water is drawn over the pack's bright water tile. */
const WATER_TINT: Partial<Record<ZoneId, [string, number]>> = {
  river: ['#2a6a9a', 0.12], sea: ['#1a4a8a', 0.3], deep: ['#0a1a4a', 0.55], abyss: ['#120a30', 0.7],
};

export function buildZone(L: Layout, id: ZoneId): ZoneArt {
  const z = ZONE_BY_ID[id];
  const boat = z.index >= 2;
  const dark = z.index >= 3;
  const W = L.vw, H = L.vh;
  const base = canvas(W, H), b = ctx2d(base);
  const over = canvas(W, H), o = ctx2d(over);
  const shallow = z.water.shallow, deep = z.water.deep, foam = z.water.foam;
  const hasLand = !boat;
  const edgeAt = (X: number, Y: number) => waterEdge(id, L.wx(X + 0.5), L.wz(Y + 0.5));

  // A 16 px tile grid aligned so the pier's centre line falls on a tile edge.
  const gx0 = (Math.round(L.cx) % 16) - 16, gy0 = (Math.round(L.oy) % 16) - 16;
  const cols = Math.ceil((W - gx0) / 16) + 1, rows = Math.ceil((H - gy0) / 16) + 1;
  // Water at each tile corner; diagonal-only cells are filled in so every cell has a shore tile.
  const wv = new Uint8Array((cols + 1) * (rows + 1));
  const V = (i: number, j: number) => wv[j * (cols + 1) + i];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    wv[j * (cols + 1) + i] = !hasLand || edgeAt(gx0 + i * 16, gy0 + j * 16) < 1 ? 1 : 0;
  }
  const mask = (i: number, j: number) => (V(i, j) << 3) | (V(i + 1, j) << 2) | (V(i + 1, j + 1) << 1) | V(i, j + 1);
  for (let pass = 0; pass < 3; pass++) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const m = mask(i, j);
    if (m === 5) wv[j * (cols + 1) + i] = 1;
    if (m === 10) wv[j * (cols + 1) + i + 1] = 1;
  }

  // Ground and water tiles. Lily pads go on after the depth tint so they stay bright.
  const lilies: [number, number][] = [];
  const isLily = (i: number, j: number) => id === 'pond' && hash(i * 7, j * 13) < 0.07;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const X = gx0 + i * 16, Y = gy0 + j * 16, m = mask(i, j);
    if (m === 0) { const g = GRASS_TILES[Math.floor(hash(i, j * 3 + 1) * GRASS_TILES.length)]; tile(b, 'floor', g[0], g[1], X, Y); continue; }
    if (m === 15) {
      // Open water: the plain water tile, with lily pads well inside the pond's rim.
      const rim = mask(i - 1, j) !== 15 || mask(i + 1, j) !== 15 || mask(i, j - 1) !== 15 || mask(i, j + 1) !== 15;
      tile(b, 'water', 1, 7, X, Y);
      if (hasLand && rim && isLily(i, j) && L.wz(Y + 8) < -3.5) lilies.push([X, Y]);
      continue;
    }
    // A shore tile has grass in it: lay grass first so its transparent corners show ground.
    tile(b, 'floor', 0, 12, X, Y);
    const t = SHORE[m];
    tile(b, 'water', t[0], t[1], X, Y);
  }
  // Zone tint over the open water, so the Sea reads deeper than the Pond and the Abyss nearly black.
  const tint = WATER_TINT[id];
  const land = new Uint8Array(W * H);
  if (hasLand) {
    const d = b.getImageData(0, 0, W, H).data;
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
      // Water pixels are the blue ones; everything else (grass, banks, foam) counts as land for effects.
      const k = (Y * W + X) * 4, r = d[k], g = d[k + 1], bl = d[k + 2];
      land[Y * W + X] = bl > r + 40 && bl > g - 10 ? 0 : 1;
    }
  }
  const depthAt = (X: number, Y: number) => {
    const n = (vnoise(X * 0.09, Y * 0.09) - 0.5) * 0.12;
    return hasLand ? (1 - edgeAt(X, Y)) + n : 0.3 + (-L.wz(Y) / 22) * 0.5 + n;
  };
  // Depth: pixels far from the shore darken in two soft-edged steps.
  const pal = palette();
  if (pal) repaintGround(b, W, H, (X, Y) => (land[Y * W + X] ? null : depthAt(X, Y)));
  b.save();
  if (!pal) for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    if (land[Y * W + X]) continue;
    const depth = depthAt(X, Y);
    const a = depth > 0.62 ? 0.2 : depth > 0.36 ? 0.1 : 0;
    if (!a) continue;
    b.fillStyle = `rgba(20,70,110,${a})`;
    b.fillRect(X, Y, 1, 1);
  }
  if (tint && !pal) { b.globalAlpha = tint[1]; b.fillStyle = tint[0]; for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) if (!land[Y * W + X]) b.fillRect(X, Y, 1, 1); }
  b.restore();

  for (const [X, Y] of lilies) b.drawImage(tone(keyedTile('water', 11, 3), 'leaf', 'leaf', 'light'), X, Y);

  // Shore foam pixels: water pixels next to the bank.
  const shore: ZoneArt['shore'] = [];
  if (hasLand) for (let Y = 1; Y < H - 1; Y++) for (let X = 1; X < W - 1; X++) {
    if (land[Y * W + X]) continue;
    if (land[Y * W + X - 1] || land[Y * W + X + 1] || land[(Y - 1) * W + X] || land[(Y + 1) * W + X]) {
      const wx = L.wx(X), wz = L.wz(Y);
      shore.push({ x: X, y: Y, ph: id === 'pond' ? Math.atan2(wz + 10.1, wx) * 9 : wx * 0.9 });
    }
  }

  // Scenery on land, sorted by height on screen so nearer things overlap farther ones.
  if (hasLand) {
    const items: { Y: number; draw: () => void }[] = [];
    const nearDock = (x: number, zz: number) => zz > DOCK.z0 - 1.5 && Math.abs(x) < DOCK.x1 + 2;
    // Every corner of a footprint must be on dry land, clear of the shore.
    const dry = (X: number, Y: number, w: number) => edgeAt(X - w / 2, Y) > 1.08 && edgeAt(X + w / 2, Y) > 1.08 && edgeAt(X, Y - 4) > 1.08;
    // Standing things keep apart so trees and bushes don't pile into one clump.
    const placed: { X: number; Y: number; r: number }[] = [];
    const put = (s: HTMLCanvasElement, X: number, Y: number, onTop: boolean) => {
      const r = s.width * 0.42;
      if (onTop && placed.some(p => Math.hypot(p.X - X, (p.Y - Y) * 1.4) < p.r + r)) return;
      if (onTop) placed.push({ X, Y, r });
      const dx = Math.round(X - s.width / 2), dy = Math.round(Y - s.height);
      items.push({ Y, draw: () => (onTop ? o : b).drawImage(s, dx, dy) });
    };
    // In the limited palette greenery is darker than the grass, so it stands out from it.
    const tree = (n: NatureId) => tone(nature(n), 'deep', 'water', 'leaf');
    const pondTrees: NatureId[] = ['treeGreen', 'treeGreen2', 'treeRound', 'pine', 'treeGreen', 'treeLeafy', 'treeGreen2'];
    const riverTrees: NatureId[] = ['pine', 'pine', 'treeRound', 'treeGreen', 'pine', 'treeLeafy'];
    const bigs: NatureId[] = id === 'river' ? ['bigPine', 'bigGreen', 'bigPine'] : ['bigGreen', 'bigLime', 'bigLime2', 'bigGreen', 'bigPine', 'bigLime', 'bigPink'];
    const smalls: NatureId[] = ['bush', 'bushRound', 'bushLeafy', 'bushSmall', 'fern', 'tallGrass'];
    const flowers: NatureId[] = ['daisy', 'redFlower', 'clover', 'sunflower', 'daisy', 'clover'];
    const rocks: NatureId[] = ['rockGrey', 'stoneRound', 'rockBrown', 'pebbles', 'stoneDark'];
    for (let k = 0; k < 520; k++) {
      const X = Math.floor(hash(k, 21) * W), Y = Math.floor(hash(21, k) * (H + 20));
      const x = L.wx(X), zz = L.wz(Y), r = hash(k * 3, 27);
      if (nearDock(x, zz)) continue;
      const far = edgeAt(X, Y);
      if (far < 1.08) continue;
      // Big trees in the far woods and the corners; smaller trees, bushes, flowers and rocks elsewhere.
      if (r < 0.08 && far > 1.3 && dry(X, Y, 44)) put(tree(bigs[k % bigs.length]), X, Y, true);
      else if (r < 0.24 && far > 1.16 && dry(X, Y, 26)) put(tree((id === 'river' ? riverTrees : pondTrees)[k % 7 % (id === 'river' ? 6 : 7)]), X, Y, true);
      else if (r < 0.36 && dry(X, Y, 12)) put(tree(smalls[k % smalls.length]), X, Y, true);
      else if (r < 0.5 && dry(X, Y, 10)) put(tone(nature(flowers[k % flowers.length]), 'deep', 'water', 'light', true), X, Y, false);
      else if (r < 0.56 && dry(X, Y, 10)) put(tone(nature(rocks[k % rocks.length]), 'water', 'light', 'cream'), X, Y, false);
    }
    items.sort((a, c) => a.Y - c.Y);
    for (const it of items) it.draw();
    // Reeds on the bank where it meets the water.
    for (let k = 0; k < 400; k++) {
      const X = Math.floor(hash(k, 33) * W), Y = Math.floor(hash(33, k) * H);
      const e = edgeAt(X, Y), x = L.wx(X), zz = L.wz(Y);
      if (e < 0.97 || e > 1.04 || nearDock(x, zz) || hash(k, 34) > (id === 'river' ? 0.25 : 0.4)) continue;
      const s = tone(nature(hash(k, 35) < 0.6 ? 'reeds' : 'tallGrass'), 'water', 'leaf', 'light');
      o.drawImage(s, Math.round(X - s.width / 2), Math.round(Y - s.height + 3));
    }
  }

  // The dock or the boat.
  const hull: ZoneArt['hull'] = [];
  if (!boat) drawDock(b, o, L);
  else {
    drawBoat(b, o, L, hull);
    if (id === 'sea') for (const [bx, bz, k] of [[-10.5, -17.5, 0], [9.5, -12.5, 1], [-12.5, -6.5, 1]] as const) blit(o, k ? SPR.buoyY : SPR.buoyR, L.X(bx), L.Y(bz));
  }

  // Ripple spots across the open water (animated pack ripples), and wave crests on the open sea.
  const sparkles: ZoneArt['sparkles'] = [];
  for (let k = 0; k < 800 && sparkles.length < (boat ? 40 : 26); k++) {
    const X = Math.floor(hash(k, 51) * (W - 16)) + 8, Y = Math.floor(hash(51, k) * (H - 16)) + 8;
    if (hasLand && edgeAt(X, Y) > 0.82) continue;
    if (boat && Math.abs(L.wx(X)) < 6.5 && L.wz(Y) > -4) continue;
    sparkles.push({ x: X, y: Y, ph: hash(k, 52) * 40, len: 2 + Math.floor(hash(k, 53) * 3) });
  }
  const crests: ZoneArt['crests'] = [];
  if (boat) for (let k = 0; k < 60; k++) crests.push({ x: hash(k, 81) * W, y: Math.floor(hash(81, k) * H * 0.92), ph: hash(k, 82) * 20, w: 3 + Math.floor(hash(k, 83) * 4) });

  const sh = hexRgb(shade(deep, -0.5));
  return {
    id, base, over, sparkles, shore, hull, crests, dark, boat,
    col: {
      foam: pal?.cream ?? '#ffffff', shallow, deep,
      shadow: pal ? pal.ink : dark ? 'rgba(0,0,0,0.55)' : `rgba(${sh[0]},${sh[1]},${sh[2]},0.5)`,
      spark: dark ? shade(deep, 0.1) : '#ffffff',
      line: pal ? pal.light : dark ? '#9ab0c8' : '#f4f4f0',
      crest: pal ? pal.leaf : mix(shallow, '#ffffff', 0.45),
    },
  };
  void foam;
}

/** The wooden pier: the pack's plank tile (TilesetWater 1,13) with a dark outline and posts at the far end. */
function drawDock(b: Ctx, o: Ctx, L: Layout) {
  const tilesW = Math.max(3, Math.round((L.X(DOCK.x1) - L.X(DOCK.x0)) / 16));
  const X0 = Math.round(L.cx - (tilesW * 16) / 2), Y0 = Math.round(L.Y(DOCK.z0)), Y1 = Math.round(L.Y(DOCK.z1));
  const tilesH = Math.max(2, Math.ceil((Y1 - Y0) / 16));
  const w = tilesW * 16, h = tilesH * 16, ink = '#2b1d1d';
  // Shadow on the water, down and to the right.
  b.globalAlpha = 0.3; b.fillStyle = '#0a2a3a'; b.fillRect(X0 + 3, Y0 + 3, w, h); b.globalAlpha = 1;
  // Posts standing in the water at the far end.
  for (const px of [X0 + 2, X0 + w - 6]) { o.fillStyle = ink; o.fillRect(px - 1, Y0 - 5, 6, 8); o.fillStyle = '#8a4a2a'; o.fillRect(px, Y0 - 4, 4, 6); o.fillStyle = '#c8784a'; o.fillRect(px, Y0 - 4, 4, 1); }
  for (let j = 0; j < tilesH; j++) for (let i = 0; i < tilesW; i++) o.drawImage(tone(crop('water', 16, 13 * 16, 16, 16), 'leaf', 'light', 'light'), X0 + i * 16, Y0 + j * 16);
  o.fillStyle = ink;
  o.fillRect(X0 - 1, Y0 - 1, w + 2, 1); o.fillRect(X0 - 1, Y0, 1, h); o.fillRect(X0 + w, Y0, 1, h);
  // A cross beam under the far edge.
  o.fillStyle = 'rgba(43,29,29,0.45)'; o.fillRect(X0, Y0, w, 1);
  blit(o, SPR.crate, X0 + w - 9, Y0 + h - 12);
  blit(o, SPR.bucket, X0 + 9, Y0 + h - 11);
}

/** The pack's rowing boat (80 × 32, bow to the right), centred under the rods, and its hull outline. */
function drawBoat(b: Ctx, o: Ctx, L: Layout, hull: ZoneArt['hull']) {
  const s = sheet('boat');
  const X0 = Math.round(L.cx - s.width / 2), Y0 = Math.round(L.Y(-0.3) - s.height / 2);
  b.globalAlpha = 0.35; b.fillStyle = '#000a1e';
  const m = ctx2d(canvas(s.width, s.height)); m.drawImage(s, 0, 0);
  const d = m.getImageData(0, 0, s.width, s.height).data;
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (d[(y * s.width + x) * 4 + 3] > 8) b.fillRect(X0 + x + 2, Y0 + y + 3, 1, 1);
  b.globalAlpha = 1;
  o.drawImage(tone(crop('boat', 0, 0, s.width, s.height), 'leaf', 'light', 'cream'), X0, Y0);
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) {
    const a = d[(y * s.width + x) * 4 + 3] > 8;
    if (a) continue;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < s.width && ny < s.height && d[(ny * s.width + nx) * 4 + 3] > 8; });
    if (nb) hull.push({ x: X0 + x, y: Y0 + y, ph: (x + y) * 0.35 });
  }
}
