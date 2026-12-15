// Pixel-art toolkit for the 2D renderer (GDD §11.1): sprites from character grids, automatic dark
// outlines, colour ramps, and pixel-exact lines, circles and ellipses drawn with fillRect so nothing is
// ever anti-aliased.

export type Ctx = CanvasRenderingContext2D;

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}
export function ctx2d(c: HTMLCanvasElement): Ctx {
  const x = c.getContext('2d', { willReadFrequently: false })!;
  x.imageSmoothingEnabled = false;
  return x;
}

// ------------------------------------------------------------------ colour

export function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgb(r: number, g: number, b: number): string {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${f(r)}${f(g)}${f(b)}`;
}
/** Shade a colour: k < 0 darkens toward a cool navy (pixel-art style shadows), k > 0 lightens toward a warm white. */
export function shade(c: string, k: number): string {
  const [r, g, b] = hex(c);
  if (k < 0) { const t = -k; return rgb(r + (22 - r) * t, g + (26 - g) * t, b + (52 - b) * t); }
  return rgb(r + (255 - r) * k, g + (250 - g) * k, b + (235 - b) * k);
}
export function mix(a: string, b: string, t: number): string {
  const A = hex(a), B = hex(b);
  return rgb(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
/** The outline colour of a sprite: a very dark version of its main colour. */
export const INK = '#1b1a2e';

// ------------------------------------------------------------------ sprites

/** A sprite from rows of characters; '.' or ' ' is transparent, every other character maps through pal. */
export function grid(rows: string[], pal: Record<string, string>): HTMLCanvasElement {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const c = canvas(w, h), x = ctx2d(c);
  rows.forEach((r, y) => {
    for (let i = 0; i < r.length; i++) {
      const ch = r[i];
      if (ch === '.' || ch === ' ') continue;
      const col = pal[ch];
      if (!col) continue;
      x.fillStyle = col;
      x.fillRect(i, y, 1, 1);
    }
  });
  return c;
}

/** Adds a 1-pixel outline around every opaque pixel (the sprite grows by 1 on each side). */
export function outline(src: HTMLCanvasElement, color = INK, diagonal = false): HTMLCanvasElement {
  const w = src.width + 2, h = src.height + 2;
  const c = canvas(w, h), x = ctx2d(c);
  const s = ctx2d(src).getImageData(0, 0, src.width, src.height).data;
  const solid = (i: number, j: number) => i >= 0 && j >= 0 && i < src.width && j < src.height && s[(j * src.width + i) * 4 + 3] > 0;
  x.fillStyle = color;
  for (let j = -1; j <= src.height; j++) for (let i = -1; i <= src.width; i++) {
    if (solid(i, j)) continue;
    const n = solid(i - 1, j) || solid(i + 1, j) || solid(i, j - 1) || solid(i, j + 1) ||
      (diagonal && (solid(i - 1, j - 1) || solid(i + 1, j - 1) || solid(i - 1, j + 1) || solid(i + 1, j + 1)));
    if (n) x.fillRect(i + 1, j + 1, 1, 1);
  }
  x.drawImage(src, 1, 1);
  return c;
}

/** Recolours a sprite: every pixel whose colour is a key in map becomes the value. */
export function recolor(src: HTMLCanvasElement, map: Record<string, string>): HTMLCanvasElement {
  const c = canvas(src.width, src.height), x = ctx2d(c);
  x.drawImage(src, 0, 0);
  const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  const m = new Map(Object.entries(map).map(([k, v]) => [hex(k).join(','), hex(v)]));
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const to = m.get(`${d[i]},${d[i + 1]},${d[i + 2]}`);
    if (to) { d[i] = to[0]; d[i + 1] = to[1]; d[i + 2] = to[2]; }
  }
  x.putImageData(img, 0, 0);
  return c;
}

export function flipX(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = canvas(src.width, src.height), x = ctx2d(c);
  x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
  return c;
}

/** A silhouette of the sprite in one colour (shadows, flashes). */
export function silhouette(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const c = canvas(src.width, src.height), x = ctx2d(c);
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

// ------------------------------------------------------------------ primitives (integer pixels)

export function px(x: Ctx, X: number, Y: number, col: string) { x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), 1, 1); }

/** Bresenham line. */
export function line(x: Ctx, x0: number, y0: number, x1: number, y1: number, col: string) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  x.fillStyle = col;
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, n = 0;
  for (;;) {
    x.fillRect(x0, y0, 1, 1);
    if ((x0 === x1 && y0 === y1) || ++n > 2000) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/** Quadratic curve as connected pixel segments (fishing lines with sag). */
export function curve(x: Ctx, ax: number, ay: number, cx: number, cy: number, bx: number, by: number, col: string) {
  const n = Math.max(4, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
  let px0 = ax, py0 = ay;
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const X = u * u * ax + 2 * u * t * cx + t * t * bx, Y = u * u * ay + 2 * u * t * cy + t * t * by;
    line(x, px0, py0, X, Y, col);
    px0 = X; py0 = Y;
  }
}

/** Midpoint ellipse outline; ry defaults to rx (a circle). thickness grows inward. */
export function ring(x: Ctx, cx: number, cy: number, rx: number, col: string, ry = rx, thick = 1) {
  cx = Math.round(cx); cy = Math.round(cy);
  x.fillStyle = col;
  for (let k = 0; k < thick; k++) {
    const a = Math.max(0, Math.round(rx) - k), b = Math.max(0, Math.round(ry) - k);
    if (a === 0 && b === 0) { x.fillRect(cx, cy, 1, 1); continue; }
    const steps = Math.max(8, Math.ceil((a + b) * 3.2));
    let lx = NaN, ly = NaN;
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const X = Math.round(cx + Math.cos(t) * a), Y = Math.round(cy + Math.sin(t) * b);
      if (X === lx && Y === ly) continue;
      x.fillRect(X, Y, 1, 1);
      lx = X; ly = Y;
    }
  }
}

/** Filled ellipse by horizontal spans. */
export function disc(x: Ctx, cx: number, cy: number, rx: number, col: string, ry = rx) {
  x.fillStyle = col;
  const b = Math.max(0.5, ry);
  for (let j = -Math.ceil(b); j <= Math.ceil(b); j++) {
    const t = 1 - (j * j) / (b * b);
    if (t < 0) continue;
    const w = Math.round(rx * Math.sqrt(t));
    x.fillRect(Math.round(cx) - w, Math.round(cy) + j, w * 2 + 1, 1);
  }
}

/** Draws a sprite centred on (x, y), snapped to whole pixels. */
export function blit(x: Ctx, s: HTMLCanvasElement, X: number, Y: number, flip = false) {
  const dx = Math.round(X - s.width / 2), dy = Math.round(Y - s.height / 2);
  if (!flip) { x.drawImage(s, dx, dy); return; }
  x.save(); x.translate(dx + s.width, dy); x.scale(-1, 1); x.drawImage(s, 0, 0); x.restore();
}

/** Deterministic hash for scenery placement. */
export function hash(i: number, j = 0): number {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
