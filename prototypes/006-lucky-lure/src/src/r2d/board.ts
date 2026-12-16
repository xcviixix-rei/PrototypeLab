// The board (GDD §11.2): a top-down view of the zone at about 180 art pixels tall. Layout maps world
// metres (the sim's x, z plane) to art pixels; buildZone() paints each zone's static layers once:
//   base  - ground and water (fish shadows, ripples and foam draw on top of it)
//   over  - things standing over the water or ground: lily pads, reeds, trees, the dock or the boat
import { canvas, ctx2d, disc, hash, mix, shade, blit, type Ctx } from './pix';
import { SPR } from './sprites';
import { tile, sheet, crop, nature, keyedTile, type NatureId } from './pack';
import { COLUMNS, SHORE_OF, TERRACES, groundTile, lit, placeEdge, prop, shoreTile, type PropId } from './places';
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
  return placeEdge(zone, x, z);
}

/** Smooth value noise in [0, 1], for organic depth and texture. */
function vnoise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy);
}

/** The dock (Pond, River) or the boat (Sea) outline, in metres; ice and stone reach as far in the zones below. */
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
  river: ['#2a6a9a', 0.12], deep: ['#0a1a4a', 0.5], abyss: ['#3a0a5a', 0.7],
};

export function buildZone(L: Layout, id: ZoneId): ZoneArt {
  const z = ZONE_BY_ID[id];
  const boat = id === 'sea';
  const dark = z.index >= 3;
  const W = L.vw, H = L.vh;
  const base = canvas(W, H), b = ctx2d(base);
  const over = canvas(W, H), o = ctx2d(over);
  const shallow = z.water.shallow, deep = z.water.deep, foam = z.water.foam;
  const kind = SHORE_OF[id], stone = id === 'abyss';
  const edgeAt = (X: number, Y: number) => waterEdge(id, L.wx(X + 0.5), L.wz(Y + 0.5));

  // A 16 px tile grid aligned so the pier's centre line falls on a tile edge.
  const gx0 = (Math.round(L.cx) % 16) - 16, gy0 = (Math.round(L.oy) % 16) - 16;
  const cols = Math.ceil((W - gx0) / 16) + 1, rows = Math.ceil((H - gy0) / 16) + 1;
  // Water at each tile corner; diagonal-only cells are filled in so every cell has a shore tile.
  const wv = new Uint8Array((cols + 1) * (rows + 1));
  const V = (i: number, j: number) => wv[j * (cols + 1) + i];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    wv[j * (cols + 1) + i] = stone || edgeAt(gx0 + i * 16, gy0 + j * 16) < 1 ? 1 : 0;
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
    if (m === 0 && kind !== 'grass') { const g = groundTile(kind!, i, j); tile(b, g[0], g[1], g[2], X, Y); continue; }
    if (m === 0) { const g = GRASS_TILES[Math.floor(hash(i, j * 3 + 1) * GRASS_TILES.length)]; tile(b, 'floor', g[0], g[1], X, Y); continue; }
    if (m === 15) {
      // Open water: the plain water tile, with lily pads well inside the pond's rim.
      const rim = mask(i - 1, j) !== 15 || mask(i + 1, j) !== 15 || mask(i, j - 1) !== 15 || mask(i, j + 1) !== 15;
      tile(b, 'water', 1, 7, X, Y);
      if (rim && isLily(i, j) && L.wz(Y + 8) < -3.5) lilies.push([X, Y]);
      continue;
    }
    // A shore tile has grass in it: lay grass first so its transparent corners show ground.
    const t = SHORE[m];
    if (kind === 'grass') tile(b, 'floor', 0, 12, X, Y);
    b.drawImage(shoreTile(kind!, t[0], t[1]), X, Y);
  }
  // Zone tint over the open water, so the Sea reads deeper than the Pond and the Abyss nearly black.
  const tint = WATER_TINT[id];
  const land = new Uint8Array(W * H);
  if (stone) terraces(b, L, land);
  else {
    const d = b.getImageData(0, 0, W, H).data;
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
      // Water pixels are the blue ones; everything else (grass, banks, foam) counts as land for effects.
      const k = (Y * W + X) * 4, r = d[k], g = d[k + 1], bl = d[k + 2];
      land[Y * W + X] = bl > r + 40 && bl > g - 10 ? 0 : 1;
    }
  }
  const depthAt = (X: number, Y: number) => {
    const n = (vnoise(X * 0.09, Y * 0.09) - 0.5) * 0.12;
    const e = 1 - edgeAt(X, Y);
    // The lagoon drops off in steps from the sand; the fjord and the temple are deep up to the edge.
    return kind === 'grass' ? e + n : id === 'sea' ? e * 1.5 + n : 0.2 + e * 1.2 + n;
  };
  // Depth: pixels far from the shore darken in two soft-edged steps.
  const pal = palette();
  if (pal) repaintGround(b, W, H, (X, Y) => (land[Y * W + X] ? null : depthAt(X, Y)));
  b.save();
  if (!pal) for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    if (land[Y * W + X]) continue;
    const depth = depthAt(X, Y);
    const a = id === 'sea' ? (depth > 0.8 ? 0.42 : depth > 0.52 ? 0.3 : depth > 0.28 ? 0.16 : 0) : depth > 0.62 ? 0.2 : depth > 0.36 ? 0.1 : 0;
    if (!a) continue;
    b.fillStyle = id === 'sea' ? `rgba(8,96,178,${a})` : `rgba(20,70,110,${a})`;
    b.fillRect(X, Y, 1, 1);
  }
  if (tint && !pal) { b.globalAlpha = tint[1]; b.fillStyle = tint[0]; for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) if (!land[Y * W + X]) b.fillRect(X, Y, 1, 1); }
  b.restore();

  for (const [X, Y] of lilies) b.drawImage(tone(keyedTile('water', 11, 3), 'leaf', 'leaf', 'light'), X, Y);

  // Shore foam pixels: water pixels next to the bank.
  const shore: ZoneArt['shore'] = [];
  for (let Y = 1; Y < H - 1; Y++) for (let X = 1; X < W - 1; X++) {
    if (land[Y * W + X]) continue;
    if (land[Y * W + X - 1] || land[Y * W + X + 1] || land[(Y - 1) * W + X] || land[(Y + 1) * W + X]) {
      const wx = L.wx(X), wz = L.wz(Y);
      shore.push({ x: X, y: Y, ph: id === 'pond' ? Math.atan2(wz + 10.1, wx) * 9 : wx * 0.9 });
    }
  }

  // Scenery on land, sorted by height on screen so nearer things overlap farther ones.
  if (kind === 'grass') {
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

  if (kind !== 'grass') {
    const cover = furnish(id, b, o, L, base, land, edgeAt);
    // No foam over a palm that leans across the water.
    for (let i = shore.length; i-- > 0;) if (cover[(shore[i].y * W + shore[i].x) * 4 + 3] > 8) shore.splice(i, 1);
  }

  // The dock or the boat.
  const hull: ZoneArt['hull'] = [];
  if (kind === 'grass') drawDock(b, o, L);
  else if (boat) {
    drawBoat(b, o, L, hull);
    for (const [bx, bz, k] of [[-9.5, -20.6, 0], [8.5, -21, 1], [-15.4, -9.5, 1]] as const) blit(o, k ? SPR.buoyY : SPR.buoyR, L.X(bx), L.Y(bz));
  }

  // Ripple spots across the open water (animated pack ripples), and wave crests on the open sea.
  const sparkles: ZoneArt['sparkles'] = [];
  for (let k = 0; k < 800 && sparkles.length < (dark ? 40 : 26); k++) {
    const X = Math.floor(hash(k, 51) * (W - 16)) + 8, Y = Math.floor(hash(51, k) * (H - 16)) + 8;
    if (edgeAt(X, Y) > 0.9) continue;
    if (kind !== 'grass' && Math.abs(L.wx(X)) < 6.5 && L.wz(Y) > -4) continue;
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

// ------------------------------------------------------------------ the lagoon, the ice and the temple

/** Temple terraces in pale stone, cut square: pavers, a lit rim and a brick face toward the player. Marks them as land. */
function terraces(b: Ctx, L: Layout, land: Uint8Array) {
  const W = L.vw, H = L.vh, pave = tone(prop('paver'), 'light', 'cream', 'cream'), brick = tone(prop('brick'), 'deep', 'water', 'leaf'), ink = '#1c1226';
  TERRACES.forEach(([x0, x1, z0, z1], i) => {
    const X0 = Math.max(-8, Math.round(L.X(x0))), X1 = Math.min(W + 8, Math.round(L.X(x1))), Y0 = Math.max(-8, Math.round(L.Y(z0))), Y1 = Math.min(H + 8, Math.round(L.Y(z1))), face = 7;
    b.save(); b.beginPath(); b.rect(X0, Y0, X1 - X0, Y1 - Y0 + face); b.clip();
    for (let Y = Y0; Y < Y1; Y += 32) for (let X = X0; X < X1; X += 32) b.drawImage(pave, X, Y);
    for (let X = X0; X < X1; X += 32) b.drawImage(brick, 0, 0, 32, face, X, Y1, 32, face);
    b.restore();
    const r = (X: number, Y: number, w: number, h: number, c: string) => { b.fillStyle = c; b.fillRect(X, Y, w, h); };
    r(X0, Y0 + 1, X1 - X0, 2, '#fffaf0'); r(X0 + 1, Y0, 1, Y1 - Y0, '#fffaf0'); r(X0, Y1 - 2, X1 - X0, 1, '#b8a0a0');
    r(X0 - 1, Y0 - 1, X1 - X0 + 2, 1, ink); r(X0 - 1, Y0, 1, Y1 - Y0 + face, ink); r(X1, Y0, 1, Y1 - Y0 + face, ink); r(X0 - 1, Y1 + face, X1 - X0 + 2, 1, ink);
    if (!i) { const m = tone(prop('medalDark'), 'leaf', 'light', 'cream'); b.drawImage(m, Math.round(L.cx - m.width / 2), Math.round(L.Y(-0.1) - m.height / 2 + 6)); }
    for (let Y = Math.max(0, Y0 - 1); Y < Math.min(H, Y1 + face + 1); Y++) for (let X = Math.max(0, X0 - 1); X < Math.min(W, X1 + 1); X++) land[Y * W + X] = 1;
  });
}

/** Moonlight on the ice, violet light in the temple: the colour daylight art is multiplied by. */
const NIGHT: Partial<Record<ZoneId, [string, string]>> = { deep: ['#86a6dc', '#dcdcf4'], abyss: ['#8a6cc8', '#d0b4ee'] };

/** Everything that stands around the open-water zones. In the dark ones the land itself moves to the upper layer, in night
 *  colours, so the darkness covers only the water. */
function furnish(id: ZoneId, b: Ctx, o: Ctx, L: Layout, base: HTMLCanvasElement, land: Uint8Array, edgeAt: (X: number, Y: number) => number): Uint8ClampedArray {
  const W = L.vw, H = L.vh, night = NIGHT[id], items: { Y: number; s: HTMLCanvasElement; X: number; wet?: boolean }[] = [], glow: typeof items = [];
  const shown = canvas(W, H), x = night ? ctx2d(shown) : b;
  const free: { X: number; Y: number; r: number }[] = [];
  /** Stands a sprite on its feet at metres x, z, unless it would hide water the player can fish. */
  const put = (s: HTMLCanvasElement, mx: number, mz: number, apart = true, to = items, wet = false, always = false) => {
    const X = L.X(mx), Y = L.Y(mz), r = s.width * 0.42;
    if (!always && Math.abs(mx) - s.width / 2 / L.u < 13.2 && L.wz(Y - s.height) < -1.2 && mz > -19.4) return;
    if (apart && free.some(p => Math.hypot(p.X - X, (p.Y - Y) * 1.4) < p.r + r)) return;
    free.push({ X, Y, r }); to.push({ X: Math.round(X - s.width / 2), Y: Math.round(Y), s, wet });
  };
  const leaf = (n: NatureId) => tone(nature(n), 'deep', 'water', 'leaf'), rock = (n: NatureId) => tone(nature(n), 'water', 'leaf', 'cream'), stone = (n: PropId) => tone(prop(n), 'leaf', 'light', 'cream');
  if (night) {
    const g = ctx2d(base).getImageData(0, 0, W, H), d = g.data;
    for (let i = 0; i < land.length; i++) if (!land[i]) d[i * 4 + 3] = 0;
    x.putImageData(g, 0, 0);
  }

  if (id === 'sea') {
    // Coral heads glowing up through the shallows.
    for (let k = 0; k < 900; k++) {
      const X = Math.floor(hash(k, 91) * W), Y = Math.floor(hash(91, k) * H), e = edgeAt(X, Y), c = ['#ff7a9a', '#ffb45a', '#c070e0', '#ff5a7a'][k % 4];
      if (e < 0.82 || e > 0.95 || land[Y * W + X] || hash(k, 92) > 0.4) continue;
      b.globalAlpha = 0.55; disc(b, X, Y, 1.5 + hash(k, 93) * 1.5, c, 1.2); b.globalAlpha = 0.8; b.fillStyle = '#fff0d8'; b.fillRect(X - 1, Y - 1, 1, 1); b.globalAlpha = 1;
    }
    const palm = (n: PropId) => tone(prop(n), 'deep', 'water', 'leaf');
    for (const [n, px, pz] of [['palms2', -19.6, -21.4], ['palm', -15.9, -20.3], ['palms', 20, -21.2], ['palm2', 16.6, -20.6], ['palms2', -20.6, 1.6], ['palms', 21.4, -0.6], ['palm', 18.6, 2.6], ['palm2', 1.6, -27.6]] as const) put(palm(n), px, pz, false);
    put(tone(prop('awning'), 'water', 'leaf', 'cream'), -16.8, 3.3, false); put(prop('chest'), 17.6, -0.6, false); put(tone(prop('keg'), 'water', 'leaf', 'light'), -18.2, -18.9, false);
    for (let k = 0; k < 500; k++) {
      const X = Math.floor(hash(k, 21) * W), Y = Math.floor(hash(21, k) * (H + 10)), e = edgeAt(X, Y), r = hash(k, 27);
      if (e < 1.06 || edgeAt(X, Y - 6) < 1.04) continue;
      put(r < 0.5 ? leaf((['fern', 'fern2', 'bushLeafy', 'tallGrass', 'bush'] as const)[k % 5]) : r < 0.75 ? tone(nature((['redFlower', 'sunflower', 'daisy'] as const)[k % 3]), 'deep', 'water', 'light', true) : rock((['rockBrown', 'pebbles', 'rockOrange'] as const)[k % 3]), L.wx(X), L.wz(Y));
    }
  } else if (id === 'deep') {
    put(prop('tent'), 18.2, 2.4); put(prop('barrel'), -16.6, 2.6); put(prop('rack'), 14.6, 3); put(tone(prop('keg'), 'water', 'leaf', 'light'), -5, 1.6); put(prop('lampPost'), 5, -0.6, false, glow, false, true);
    for (let k = 0; k < 700; k++) {
      const X = Math.floor(hash(k, 21) * W), Y = Math.floor(hash(21, k) * (H + 26)), e = edgeAt(X, Y), r = hash(k, 27), mx = L.wx(X), mz = L.wz(Y);
      if (e < 1.07 || edgeAt(X - 8, Y) < 1.03 || edgeAt(X + 8, Y) < 1.03 || (Math.abs(mx) < 7.5 && mz > -4)) continue;
      put(r < 0.14 && e > 1.2 ? leaf('bigSnowPine') : r < 0.42 ? leaf(k % 4 ? 'snowPine' : 'snowPineGreen') : r < 0.5 ? rock('snowBoulder') : r < 0.62 ? rock((['snowRock', 'iceRock', 'snowBall', 'snowPile'] as const)[k % 4]) : rock(k % 2 ? 'snowPile' : 'snowRock'), mx, mz);
    }
    // Loose floes along the edge of the ice.
    for (const [fx, fz, w] of [[-14.2, -16.2, 8], [14.3, -11.4, 9], [-14.4, -4.8, 7], [13.9, -2, 6], [3.4, -22.6, 8], [-1.4, -24.4, 5], [-13.9, -10.2, 5], [14.6, -18.6, 6]]) {
      const X = Math.round(L.X(fx)), Y = Math.round(L.Y(fz));
      for (const [dy, c, k] of [[2, '#16365c', 1.12], [2, '#6ab0d8', 1], [0, '#f4f8ff', 1], [0, '#ffffff', 0.6]] as const) for (let q = -w; q <= w; q++) { const h = Math.round((w * 0.48) * k * Math.sqrt(Math.max(0, 1 - (q / w) ** 2)) * (0.85 + 0.3 * hash(q >> 2, w))); if (Math.abs(q) <= w * k) { x.fillStyle = c; x.fillRect(X + q, Y + dy - h, 1, h * 2); } }
    }
  } else {
    put(stone('stairs'), 0, -19.9, false); put(stone('statue'), -18.6, -21.9, false); put(stone('statue'), 18.8, -21, false); put(stone('statue'), -19.4, -10.4, false); put(stone('arch'), 22.4, -7, false);
    for (const [cx, cz, s] of COLUMNS) put(stone(s === 0 ? 'column' : s === 1 ? 'snapped' : 'stump'), cx, cz, false, items, true);
    for (const [gx, gz, n] of [[-13.6, -20.6, 'gemPink'], [13.8, -20.9, 'gemPink'], [-17, 0.2, 'orePink'], [18.4, 2.8, 'orePink'], [-5.2, 1.8, 'gemPink'], [-12, 2.7, 'gemPink'], [12.6, 2.6, 'gemPink'], [-15.6, -5.4, 'gemPink'], [15.6, -4.6, 'gemPink'], [15.6, -15.6, 'gemPink'], [4.4, -21.2, 'gemPink'], [-4.4, -21.2, 'gemPink']] as const) put(nature(n), gx, gz, false, glow);
    put(prop('lampPost'), 5, -0.6, false, glow, false, true);
    for (let k = 0; k < 260; k++) { const X = Math.floor(hash(k, 21) * W), Y = Math.floor(hash(21, k) * H), mx = L.wx(X), mz = L.wz(Y); if (!land[Y * W + X] || !land[Math.max(0, Y - 10) * W + X] || (Math.abs(mx) < 7 && mz > -4)) continue; put(stone((['rubble', 'rubble2', 'rubble3', 'stump2'] as const)[k % 4]), mx, mz); }
  }

  const draw = (c: Ctx, list: typeof items) => {
    for (const q of list.sort((a, z) => a.Y - z.Y)) {
      // Feet in the water get a dark pool and a thin line of foam.
      if (q.wet) { disc(c, q.X + q.s.width / 2, q.Y - 2, q.s.width * 0.8, '#1a0a30', 4); disc(c, q.X + q.s.width / 2, q.Y - 2, q.s.width * 0.66, '#b070e0', 3); }
      c.drawImage(q.s, q.X, q.Y - q.s.height);
    }
  };
  const things = canvas(W, H), tx = ctx2d(things);
  draw(tx, items);
  x.drawImage(things, 0, 0);
  const cover = tx.getImageData(0, 0, W, H).data;
  if (!night) return cover;
  // Night colours, warmer in steps toward the lamp.
  const far = lit(shown, night[0]), near = lit(shown, night[1]), mid = lit(shown, mix(night[0], night[1], 0.5));
  o.drawImage(far, 0, 0);
  for (const [img, r] of [[mid, 10.5], [near, 7.5]] as const) {
    const c = canvas(W, H), g = ctx2d(c); disc(g, L.X(0), L.Y(-1), r * L.u, '#000000', r * L.u * 0.8);
    g.globalCompositeOperation = 'source-in'; g.drawImage(img, 0, 0); o.drawImage(c, 0, 0);
  }
  for (const q of glow) if (q.s.width > 12 || id === 'abyss') for (const [r, a] of [[1.15, 0.07], [0.8, 0.09]] as const) { o.globalAlpha = a; disc(o, q.X + q.s.width / 2, q.Y - q.s.height * 0.5, q.s.width * r, id === 'abyss' ? '#ff6ae8' : '#ffc860', q.s.width * r * 0.8); }
  o.globalAlpha = 1;
  draw(o, glow);
  return cover;
}
