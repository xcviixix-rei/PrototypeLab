import { MOVES } from '../data/moves';
import type { MoveId } from '../data/types';
import type { BoostId } from '../data/boosts';
import { drawFlame, drawHeart, drawHitIcon } from '../render/icons';

type Ctx = CanvasRenderingContext2D;

function badge(c: Ctx, text: string, x: number, y: number, bg: string, fg: string): void {
  c.font = '900 15px ui-monospace, Consolas, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = Math.max(20, c.measureText(text).width + 8);
  c.fillStyle = bg; c.beginPath(); c.roundRect(x - w / 2, y - 10, w, 20, 6); c.fill();
  c.fillStyle = fg; c.fillText(text, x, y + 1);
}

/** A 64 x 64 picture for a boost. Colours come from the DOM theme (`--card-bg`, `--accent`, `--fg`) so it sits in every theme's style. */
export function boostIcon(id: BoostId, host: Element): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const c = cv.getContext('2d')!;
  const cs = getComputedStyle(host);
  const bg = cs.getPropertyValue('--bg').trim() || '#14101f', ring = cs.getPropertyValue('--accent').trim() || '#ffb25a', fg = cs.getPropertyValue('--fg').trim() || '#ffffff';
  void bg;
  c.fillStyle = 'rgba(8,8,16,0.82)'; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill();
  c.lineWidth = 3; c.strokeStyle = ring; c.stroke();
  c.lineJoin = 'round'; c.lineCap = 'round';
  if (id.startsWith('use-')) {
    const m = id.slice(4) as MoveId;
    drawHitIcon(c, m, 30, 31, 17, MOVES[m].color);
    badge(c, '+1', 46, 50, '#ffe14a', '#14101f');
  } else if (id === 'heart') {
    drawHeart(c, 32, 32, 18, true);
    badge(c, '+1', 46, 50, '#ffe14a', '#14101f');
  } else if (id === 'startJab') {
    drawHitIcon(c, 'jab', 30, 32, 17, MOVES.jab.color);
    c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.moveTo(14, 50); c.lineTo(22, 50); c.moveTo(18, 46); c.lineTo(22, 50); c.lineTo(18, 54); c.stroke();
  } else if (id === 'third') {
    for (let i = 0; i < 3; i++) { c.fillStyle = i < 2 ? '#3a3350' : ring; c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.roundRect(10 + i * 15, 22, 13, 20, 3); c.fill(); c.stroke(); }
    badge(c, '3', 32, 52, '#ffe14a', '#14101f');
  } else if (id === 'burnKeep') {
    drawFlame(c, 32, 30, 16);
    badge(c, '1 use', 32, 52, '#ffe14a', '#14101f');
  } else if (id === 'stealHeal') {
    c.fillStyle = MOVES.knife.color; c.beginPath(); c.arc(22, 26, 8, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    drawHeart(c, 40, 30, 11, true);
    badge(c, 'x12', 32, 52, '#ffe14a', '#14101f');
  } else if (id === 'throwBounce') {
    drawHitIcon(c, 'throw', 30, 28, 14, MOVES.throw.color);
    c.strokeStyle = fg; c.lineWidth = 3; c.beginPath(); c.moveTo(10, 54); c.quadraticCurveTo(20, 40, 30, 54); c.quadraticCurveTo(38, 44, 46, 54); c.stroke();
  } else {
    // stunLong: stars
    c.fillStyle = '#e8f1ff';
    for (const [x, y, r] of [[26, 28, 10], [42, 36, 7]] as const) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.4 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); }
    badge(c, 'x2', 32, 52, '#ffe14a', '#14101f');
  }
  cvLabel(cv, id);
  return cv;
}
function cvLabel(cv: HTMLCanvasElement, id: string): void { cv.setAttribute('role', 'presentation'); cv.dataset.boost = id; }
