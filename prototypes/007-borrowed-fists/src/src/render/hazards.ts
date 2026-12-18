import type { Fence, Platform } from '../data/types';
import type { Ctx, WorldStyle } from './theme';

/**
 * Hazards drawn by shared code, so they read the same in every theme and take their colours from its WorldStyle:
 * crumbling floors (D4), and, in Phase 3b, lifts and laser fences.
 */

export interface SlabOpts { dx?: number; dy?: number; rot?: number; alpha?: number; /** 0..1: how broken it looks (cracks widen) */ crack?: number }

const hash = (n: number) => { let h = Math.imul(Math.round(n) ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** One floor slab: planks with a lit top edge and cracks that are always there. */
export function drawSlab(c: Ctx, x0: number, x1: number, y: number, ws: WorldStyle, o: SlabOpts = {}): void {
  const w = x1 - x0, th = 30, [face, top, crack] = ws.plank, k = o.crack ?? 0;
  c.save();
  c.globalAlpha = (o.alpha ?? 1);
  c.translate(x0 + w / 2 + (o.dx ?? 0), y + (o.dy ?? 0));
  if (o.rot) c.rotate(o.rot);
  c.translate(-w / 2, 0);
  c.fillStyle = ws.ink; c.fillRect(-2, -2, w + 4, th + 5);
  c.fillStyle = face; c.fillRect(0, 0, w, th);
  c.fillStyle = top; c.fillRect(0, 0, w, 6);
  // plank joints
  c.fillStyle = crack;
  for (let x = 60; x < w - 10; x += 60) c.fillRect(x, 6, 2, th - 6);
  // cracks: the same ones every time, wider while it shakes
  c.strokeStyle = crack; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 2 + 2.4 * k;
  const n = Math.max(2, Math.round(w / 90));
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.3 + 0.4 * hash(x0 + i * 31)) * (w / n);
    c.beginPath(); c.moveTo(cx, 1); c.lineTo(cx + 7, 9); c.lineTo(cx - 3, 17); c.lineTo(cx + 6, 25 + 5 * k); c.stroke();
  }
  c.restore();
}

/** Crumbling floors in their current state: whole, shaking (it is about to fall), or gone (a dashed outline that fills as it comes back). */
export function drawCrumbles(c: Ctx, plats: Platform[], clock: number, ws: WorldStyle, motion: number): void {
  for (const q of plats) {
    if (!q.crumble) continue;
    if (q.gone) {
      const w = q.x1 - q.x0, back = q.back ?? 0;
      c.save();
      c.strokeStyle = ws.plank[1]; c.globalAlpha = 0.65; c.lineWidth = 2; c.setLineDash([10, 8]); c.strokeRect(q.x0 + 1, q.y + 1, w - 2, 28);
      c.setLineDash([]); c.globalAlpha = 0.3 + 0.3 * back; c.fillStyle = ws.plank[0]; c.fillRect(q.x0 + 2, q.y + 2, (w - 4) * back, 26);
      c.restore();
      continue;
    }
    const k = q.shake ?? 0;
    const sh = k > 0 && motion > 0 ? k : 0;
    drawSlab(c, q.x0, q.x1, q.y, ws, { dx: sh ? Math.sin(clock * 70) * (1 + 2.5 * k) : 0, dy: sh ? Math.abs(Math.sin(clock * 53)) * 2 * k : 0, crack: k });
    if (k > 0) { // a warning bar that fills up to the fall
      c.fillStyle = ws.ink; c.fillRect(q.x0, q.y + 33, q.x1 - q.x0, 5);
      c.fillStyle = ws.plank[1]; c.fillRect(q.x0 + 1, q.y + 34, (q.x1 - q.x0 - 2) * (1 - Math.min(1, k)), 3);
    }
  }
}

/** The look of Stillness: a cool tint at the edges and a ring around the player that empties. No flashing. */
export function drawStillness(c: Ctx, W: number, H: number, ws: WorldStyle, left: number, px: number, py: number): void {
  const g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, `rgba(${ws.cool},0)`); g.addColorStop(1, `rgba(${ws.cool},0.5)`);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = ws.ink; c.lineWidth = 7; c.beginPath(); c.arc(px, py, 34, -Math.PI / 2, Math.PI * 1.5); c.stroke();
  c.strokeStyle = '#e8f1ff'; c.lineWidth = 3.5; c.beginPath(); c.arc(px, py, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, left))); c.stroke();
  c.restore();
}

/**
 * Lifts: two rails that show the whole path, a ribbed deck and chevrons that point the way it is going. Drawn over the theme's own ledge.
 * `base` is the level's own platform list (the lift's rest height).
 */
export function drawLifts(c: Ctx, plats: Platform[], base: Platform[], ws: WorldStyle, clock: number): void {
  plats.forEach((q, i) => {
    if (!q.lift) return;
    const b = base[i], top = b.y - Math.abs(q.lift.amp), bot = b.y + Math.abs(q.lift.amp);
    c.save();
    c.lineCap = 'butt';
    for (const rx of [q.x0 + 5, q.x1 - 5]) {
      c.strokeStyle = ws.ink; c.lineWidth = 6; c.beginPath(); c.moveTo(rx, top); c.lineTo(rx, bot + 30); c.stroke();
      c.strokeStyle = ws.plank[1]; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(rx, top); c.lineTo(rx, bot + 30); c.stroke(); c.setLineDash([]);
    }
    // the deck: a dark slab with a lit edge and ribs, so it is not mistaken for a plain ledge
    const w = q.x1 - q.x0;
    c.fillStyle = ws.ink; c.fillRect(q.x0 - 2, q.y - 2, w + 4, 24);
    c.fillStyle = ws.plank[0]; c.fillRect(q.x0, q.y, w, 20);
    c.fillStyle = ws.plank[1]; c.fillRect(q.x0, q.y, w, 4);
    c.fillStyle = ws.plank[2]; for (let x = q.x0 + 14; x < q.x1 - 8; x += 22) c.fillRect(x, q.y + 6, 10, 3);
    // chevrons that slide the way it moves
    const d = q.dir ?? 0;
    if (d !== 0) {
      c.strokeStyle = ws.plank[1]; c.lineWidth = 3; c.lineJoin = 'miter';
      const n = Math.max(1, Math.floor(w / 60)), ph = (clock * 40) % 12;
      for (let k = 0; k < n; k++) {
        const cx = q.x0 + (k + 0.5) * (w / n), cy = q.y + 13 + (d < 0 ? -1 : 1) * ph * 0.25;
        c.beginPath(); c.moveTo(cx - 7, cy + 3 * d); c.lineTo(cx, cy - 3 * d); c.lineTo(cx + 7, cy + 3 * d); c.stroke();
      }
    }
    c.restore();
  });
}

/**
 * Laser fences: two posts with a warning sign and a beam. The state is told by shape as well as colour:
 * off = posts only (dashed hairline), warning = steady dotted line, on = a thick zigzag beam with a bright core.
 * `level` is 0 off, 1 warning, 2 on.
 */
export function drawFences(c: Ctx, fences: Fence[], levels: number[], ws: WorldStyle, clock: number, motion: number): void {
  fences.forEach((f, i) => {
    const lv = levels[i] ?? 2, col = `rgb(${ws.danger})`;
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (lv === 2) {
      const jit = motion > 0 ? Math.sin(clock * 60) : 0;
      c.strokeStyle = col; c.globalAlpha = 0.35; c.lineWidth = 16; c.beginPath(); c.moveTo(f.x, f.y1); c.lineTo(f.x, f.y0); c.stroke(); c.globalAlpha = 1;
      c.strokeStyle = ws.ink; c.lineWidth = 8; c.beginPath(); c.moveTo(f.x, f.y1); c.lineTo(f.x, f.y0); c.stroke();
      c.strokeStyle = col; c.lineWidth = 5;
      c.beginPath(); c.moveTo(f.x, f.y1);
      for (let y = f.y1 + 10, k = 0; y < f.y0; y += 10, k++) c.lineTo(f.x + ((k % 2) ? 5 : -5) + jit, y);
      c.lineTo(f.x, f.y0); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.moveTo(f.x, f.y1); c.lineTo(f.x, f.y0); c.stroke();
    } else if (lv === 1) {
      c.strokeStyle = ws.ink; c.lineWidth = 6; c.setLineDash([2, 12]); c.beginPath(); c.moveTo(f.x, f.y1); c.lineTo(f.x, f.y0); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.moveTo(f.x, f.y1); c.lineTo(f.x, f.y0); c.stroke(); c.setLineDash([]);
    } else {
      c.strokeStyle = col; c.globalAlpha = 0.55; c.lineWidth = 1.5; c.setLineDash([3, 9]); c.beginPath(); c.moveTo(f.x, f.y1); c.lineTo(f.x, f.y0); c.stroke(); c.setLineDash([]);
    }
    c.globalAlpha = 1;
    // posts and a triangular sign: lit while the beam is on or about to be
    for (const py of [f.y1, f.y0]) {
      c.fillStyle = ws.ink; c.fillRect(f.x - 9, py - (py === f.y1 ? 12 : -2), 18, 14);
      c.fillStyle = lv === 0 ? ws.plank[0] : lv === 1 ? '#ffffff' : col; c.fillRect(f.x - 6, py - (py === f.y1 ? 9 : -5), 12, 8);
    }
    const sy = f.y1 - 28;
    c.fillStyle = ws.ink; c.beginPath(); c.moveTo(f.x, sy - 13); c.lineTo(f.x + 14, sy + 10); c.lineTo(f.x - 14, sy + 10); c.closePath(); c.fill();
    c.fillStyle = lv === 0 ? ws.plank[0] : lv === 1 ? '#ffffff' : col; c.beginPath(); c.moveTo(f.x, sy - 8); c.lineTo(f.x + 9, sy + 6); c.lineTo(f.x - 9, sy + 6); c.closePath(); c.fill();
    c.fillStyle = ws.ink; c.fillRect(f.x - 1, sy - 3, 2, 5); c.fillRect(f.x - 1, sy + 3, 2, 2);
    c.restore();
  });
}
