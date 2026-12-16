// Pixel art for the Tide Tree screen (GDD §8.4): one big sea map with the blossom tree's island in the
// middle, small islands under the keystones and gates, the plank bridges and the node badges. Everything is
// painted at one art pixel per map pixel and cached; the screen zooms it by whole numbers.
import { canvas, ctx2d, mix, hash, blit } from '../r2d/pix';
import { tile, nature, keyed, keyedTile, type NatureId } from '../r2d/pack';
import { palette, repaintGround, rippleRings, tone } from '../r2d/limited';
import type { Palette } from '../data/palettes';
import { SHORE, GRASS_TILES } from '../r2d/board';
import { TREE, parseReq, type TreeNode } from '../data/tree';

const DARK = '#131b1b';

// ------------------------------------------------------------------ layout

/** The painted map, in art pixels. The blessing sits in the middle. */
export const MAP_W = 1920, MAP_H = 1088;
/** Art pixels per map cell of data/tree.ts. */
const CELL_X = 76, CELL_Y = 64;

export interface Pt { x: number; y: number }

/** Where a node stands on the map. */
export const nodeAt = (n: TreeNode): Pt => ({ x: Math.round(MAP_W / 2 + n.x * CELL_X), y: Math.round(MAP_H / 2 + n.y * CELL_Y) });

/** How far the camera may look from the middle: just past the outermost nodes. */
export const REACH = {
  x: Math.max(...TREE.map(n => Math.abs(n.x))) * CELL_X,
  y: Math.max(...TREE.map(n => Math.abs(n.y))) * CELL_Y,
};

/** Which nodes hang from which, parent first, with the parent rank that opens the way. */
export const LINKS: { from: string; to: string; rank: number }[] = TREE.flatMap(n => {
  if (n.id === 'blessing') return [];
  return (n.requires.length ? n.requires : ['blessing']).map(q => { const r = parseReq(q); return { from: r.id, to: n.id, rank: r.rank }; });
});

// ------------------------------------------------------------------ the sea and the island

let sea: HTMLCanvasElement | null = null, seaPal: Palette | null = null;

/** The backdrop, painted once per palette. */
export function paintSea(): HTMLCanvasElement {
  const pal = palette();
  if (sea && seaPal === pal) return sea;
  seaPal = pal;
  const W = MAP_W, H = MAP_H, cx = W / 2, cy = H / 2;
  const c = canvas(W, H), b = ctx2d(c);
  // Land: the root island, an islet under every keystone and gate, and empty isles out at the rim.
  const blobs: [number, number, number, number][] = [[cx, cy - 2, 50, 42]];
  const islets = TREE.filter(n => n.id !== 'blessing' && (n.keystone || n.branch === 'gate' && n.costs.length === 1)).map(nodeAt);
  for (const p of islets) blobs.push([p.x, p.y + 4, 34, 27]);
  const rim: [number, number, number, number][] = [
    [60, 70, 150, 90], [W - 70, 60, 160, 84], [50, H - 60, 150, 96], [W - 60, H - 70, 170, 92],
    [470, 60, 70, 34], [1400, 70, 64, 38], [250, 560, 56, 40], [1660, 520, 60, 42], [760, H - 50, 74, 36], [1330, H - 40, 80, 40],
  ];
  blobs.push(...rim);
  /** 0 at a blob's centre, 1 on its shore, growing outwards. */
  const far = (x: number, y: number) => {
    let m = 1e9;
    for (const q of blobs) { const u = (x - q[0]) / q[2], v = (y - q[1]) / q[3], d = u * u + v * v; if (d < m) m = d; }
    return Math.sqrt(m);
  };
  const nx = W / 16, ny = H / 16;
  const wet: number[][] = [];
  for (let j = 0; j <= ny; j++) { wet[j] = []; for (let i = 0; i <= nx; i++) wet[j][i] = far(i * 16, j * 16) > 1 ? 1 : 0; }
  const mask = (i: number, j: number) => wet[j][i] * 8 + wet[j][i + 1] * 4 + wet[j + 1][i + 1] * 2 + wet[j + 1][i];
  // Shore tiles have no diagonal case: flood those corners.
  for (let pass = 0; pass < 3; pass++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const m = mask(i, j);
    if (m === 5 || m === 10) wet[j][i] = wet[j][i + 1] = wet[j + 1][i] = wet[j + 1][i + 1] = 1;
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const m = mask(i, j), X = i * 16, Y = j * 16;
    if (m !== 15) { const t = GRASS_TILES[Math.floor(hash(i + 7, j + 3) * GRASS_TILES.length)]; tile(b, 'floor', t[0], t[1], X, Y); }
    if (m !== 0) tile(b, 'water', SHORE[m][0], SHORE[m][1], X, Y);
  }
  // The sea deepens away from land in flat steps, drawn over water pixels only (worked out per 2 × 2 block).
  const img = b.getImageData(0, 0, W, H), d = img.data;
  if (pal) {
    repaintGround(b, W, H, (x, y) => {
      const k = (y * W + x) * 4;
      if (!(d[k + 2] > d[k] + 40 && d[k + 2] > d[k + 1] - 10)) return null;
      const f = far(x, y) + Math.sin(x * 0.07 + y * 0.03) * 0.08 + Math.sin(y * 0.11 - x * 0.04) * 0.06;
      return f < 1.35 ? 0 : f < 2 ? 0.5 : 1;
    });
  } else for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const f = far(x, y) + Math.sin(x * 0.07 + y * 0.03) * 0.08 + Math.sin(y * 0.11 - x * 0.04) * 0.06;
    const t = f < 1.35 ? 0.12 : f < 2 ? 0.3 : 0.44;
    for (let q = 0; q < 4; q++) {
      const k = ((y + (q >> 1)) * W + x + (q & 1)) * 4;
      if (!(d[k + 2] > d[k] + 40 && d[k + 2] > d[k + 1] - 10)) continue;
      d[k] += (26 - d[k]) * t; d[k + 1] += (74 - d[k + 1]) * t; d[k + 2] += (138 - d[k + 2]) * t;
    }
  }
  if (!pal) b.putImageData(img, 0, 0);
  // Lily pads in the open water, never under a node.
  const spots = TREE.map(nodeAt);
  for (let i = 0; i < 60; i++) {
    const x = Math.round(hash(i, 91) * (W - 40)) + 12, y = Math.round(hash(i, 17) * (H - 40)) + 12;
    if (far(x + 8, y + 8) < 1.5 || spots.some(p => Math.abs(p.x - x - 8) < 34 && Math.abs(p.y - y - 8) < 36)) continue;
    b.drawImage(tone(keyedTile('water', 11, 3), 'leaf', 'leaf', 'light'), x, y);
  }
  // Scenery stands on its feet at (x, y).
  const items: [NatureId, number, number][] = [
    ['treePink', cx, cy - 8], ['redFlower', cx - 17, cy + 22], ['daisy', cx + 19, cy + 23], ['clover', cx + 1, cy + 28], ['tuft', cx - 22, cy - 17], ['grass', cx + 23, cy - 17],
  ];
  const small: NatureId[] = ['tuft', 'daisy', 'clover', 'redFlower', 'grass'];
  islets.forEach((p, i) => { items.push([small[i % 5], p.x - 20, p.y + 18], [small[(i + 2) % 5], p.x + 21, p.y - 4]); });
  const woods: NatureId[] = ['treeGreen', 'treeRound', 'pine', 'treeGreen2', 'bushLeafy', 'bigPine', 'bush', 'bushRound', 'rockGrey', 'sunflower'];
  rim.forEach(([x, y, rx, ry], r) => {
    const n = Math.round(rx * ry / 900);
    const put: Pt[] = [];
    for (let i = 0; i < n * 4 && put.length < n; i++) {
      const a = hash(i, r * 13 + 5) * Math.PI * 2, k = Math.sqrt(hash(i + 40, r * 7 + 2)) * 0.72;
      const px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k + 8;
      if (put.some(q => Math.abs(q.x - px) < 24 && Math.abs(q.y - py) < 16)) continue;
      put.push({ x: px, y: py });
      items.push([woods[Math.floor(hash(i, r + 60) * woods.length)], px, py]);
    }
  });
  for (const [id, x, y] of items.sort((p, q) => p[2] - q[2])) {
    const t = id === 'treePink' ? tone(nature(id), 'red', 'cream', 'cream') : tone(nature(id), 'deep', 'water', 'leaf', /daisy|clover|Flower|sunflower/.test(id));
    blit(b, t, x, y - t.height / 2);
  }
  return sea = c;
}

/** One bridge (owned: planks) or a trail of stepping stones (not yet), between two art-pixel points. */
export function paintLink(b: CanvasRenderingContext2D, p: Pt, q: Pt, state: 'on' | 'next' | 'off', color: string) {
  const len = Math.hypot(q.x - p.x, q.y - p.y), ux = (q.x - p.x) / len, uy = (q.y - p.y) / len;
  const dot = (t: number, o: number, w: number, col: string) => {
    b.fillStyle = col;
    b.fillRect(Math.round(p.x + ux * t - uy * o - w / 2), Math.round(p.y + uy * t + ux * o - w / 2), w, w);
  };
  const pal = palette();
  if (state === 'on') {
    for (let t = 0; t <= len; t++) dot(t, 0, 7, pal?.ink ?? DARK);
    for (let t = 0; t <= len; t++) dot(t, 0, 5, pal?.water ?? '#9b513c');
    for (let t = 0; t <= len; t++) if (t % 4 < 3) dot(t, 0, 3, pal?.light ?? '#ffad55');
    // A painted stripe in the branch colour down the middle.
    for (let t = 0; t <= len; t++) if (t % 4 < 2) dot(t, 0, 1, color);
    return;
  }
  for (let t = 8; t < len - 5; t += 6) {
    dot(t, 0, 4, state === 'next' ? pal?.ink ?? DARK : pal?.ink ?? '#1d4a70');
    dot(t - ux * 0.5, 0, 2, state === 'next' ? pal?.gold ?? '#eecf9b' : pal?.water ?? '#5f93b4');
  }
}

/** The pack's ripple animation with its water keyed out, as a CSS image (4 frames, 64 × 16). */
export const rippleUrl = () => `url("${rippleRings(keyed('ripples')).toDataURL('image/png')}")`;

// ------------------------------------------------------------------ node badges

const badges = new Map<string, HTMLCanvasElement>();

/** A badge: a bevelled tile in the branch colour. Gates are round, keystones larger with a gold rim.
 *  `state` is the node state, or 'part' for a skill with some ranks bought: full colour, no gold yet. */
export function badge(n: TreeNode, color: string, state: string): HTMLCanvasElement {
  const key = `${n.branch}:${n.costs.length === 1 ? 1 : 0}:${n.keystone ? 1 : 0}:${state}`;
  let c = badges.get(key);
  if (c) return c;
  const N = n.keystone || n.id === 'blessing' ? 28 : 24;
  c = canvas(N, N + 2);
  const b = ctx2d(c);
  const slate = '#33475a';
  const base = state === 'locked' ? mix(color, slate, 0.66) : state === 'poor' ? mix(color, slate, 0.35) : mix(color, DARK, 0.08);
  const r = n.branch === 'gate' && n.costs.length === 1 ? 8 : 3;
  /** Inside a square of the given inset whose corners are cut round. */
  const inside = (x: number, y: number, inset: number) => {
    const lo = inset, hi = N - 1 - inset, rr = Math.max(1, r - inset * 0.5);
    if (x < lo || y < lo || x > hi || y > hi) return false;
    const dx = Math.max(lo + rr - x, x - (hi - rr), 0), dy = Math.max(lo + rr - y, y - (hi - rr), 0);
    return dx * dx + dy * dy <= rr * rr + 0.6;
  };
  // Owned nodes and keystones wear a gold rim; the rest a lighter edge of their own colour.
  const gold = state === 'locked' ? mix('#ffd27a', slate, 0.5) : '#ffd27a';
  const rim = state === 'owned' || n.keystone ? gold : mix(base, '#ffffff', 0.4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!inside(x, y, 0)) continue;
    b.fillStyle = DARK; b.fillRect(x, y, 1, 3); // outline, with a two-pixel drop below
    let col = DARK;
    if (inside(x, y, 1)) col = y > N - 4 ? mix(rim, DARK, 0.4) : rim;
    if (inside(x, y, 2)) col = y < 4 ? mix(base, '#ffffff', 0.22) : y > N - 7 ? mix(base, DARK, 0.22) : base;
    b.fillStyle = col; b.fillRect(x, y, 1, 1);
  }
  badges.set(key, c);
  return c;
}

/** The pack item sprite shown on a node: one file per skill (which is which: ASSETS.md). */
export const iconOf = (n: TreeNode) => `${import.meta.env.BASE_URL}art/na/tree/${n.id}.png`;
