import type { EnemyId, MoveId } from '../data/types';
import { ENEMIES } from '../data/enemies';

type Ctx = CanvasRenderingContext2D;
export type HitIcon = MoveId | 'shove';

function stroke(c: Ctx, r: number, col: string, w = 0.2) { c.strokeStyle = col; c.lineWidth = w * r; c.lineCap = 'round'; c.lineJoin = 'round'; }

/** Icon of the hit a move does. Drawn in a box of roughly 2r x 2r around (x, y). */
export function drawHitIcon(c: Ctx, id: HitIcon, x: number, y: number, r: number, col: string): void {
  c.save(); c.translate(x, y); c.scale(r, r);
  c.fillStyle = col; stroke(c, 1, col, 0.14);
  if (id === 'jab') {
    c.beginPath(); c.roundRect(-0.5, -0.38, 0.95, 0.76, 0.22); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.35)';
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0.12 + i * 0.0, -0.2 + i * 0.2, 0.0, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 0.07;
    for (const k of [-0.13, 0.13]) { c.beginPath(); c.moveTo(0.1, k); c.lineTo(0.45, k); c.stroke(); }
    stroke(c, 1, col, 0.12);
    for (const k of [-0.28, 0, 0.28]) { c.beginPath(); c.moveTo(-0.62, k); c.lineTo(-0.95, k); c.stroke(); }
  } else if (id === 'kick') {
    c.beginPath(); c.moveTo(-0.55, -0.85); c.lineTo(-0.12, -0.85); c.lineTo(-0.05, 0.08); c.lineTo(0.72, 0.14); c.lineTo(0.82, 0.55); c.lineTo(-0.55, 0.55); c.closePath(); c.fill();
    stroke(c, 1, col, 0.1); c.beginPath(); c.arc(-0.2, 0.0, 1.05, -0.9, 0.35); c.stroke();
  } else if (id === 'throw') {
    c.beginPath(); c.arc(0.5, -0.5, 0.3, 0, 7); c.fill();
    stroke(c, 1, col, 0.16); c.beginPath(); c.moveTo(-0.8, 0.65); c.quadraticCurveTo(-0.2, -0.75, 0.12, -0.5); c.stroke();
    c.beginPath(); c.moveTo(-0.02, -0.66); c.lineTo(0.14, -0.46); c.lineTo(-0.08, -0.36); c.stroke();
    c.fillStyle = col; c.beginPath(); c.roundRect(-0.9, 0.55, 1.0, 0.2, 0.1); c.fill();
  } else if (id === 'whip') {
    stroke(c, 1, col, 0.16);
    c.beginPath(); c.moveTo(-0.85, 0.55); c.bezierCurveTo(-0.3, -1.0, 0.45, 1.0, 0.9, -0.45); c.stroke();
    c.beginPath(); c.arc(0.9, -0.45, 0.13, 0, 7); c.fill();
    c.beginPath(); c.roundRect(-0.98, 0.42, 0.36, 0.3, 0.08); c.fill();
  } else if (id === 'knife') {
    c.beginPath(); c.moveTo(-0.5, 0.55); c.lineTo(0.9, -0.75); c.lineTo(0.5, 0.0); c.lineTo(-0.1, 0.2); c.closePath(); c.fill();
    stroke(c, 1, col, 0.2); c.beginPath(); c.moveTo(-0.95, 0.9); c.lineTo(-0.25, 0.3); c.stroke();
    c.beginPath(); c.moveTo(-0.55, 0.1); c.lineTo(0.05, 0.75); c.stroke();
  } else if (id === 'bash') {
    // a shield with a shove behind it
    c.beginPath(); c.moveTo(-0.15, -0.85); c.lineTo(0.6, -0.85); c.lineTo(0.6, 0.15); c.quadraticCurveTo(0.6, 0.75, 0.22, 0.95); c.quadraticCurveTo(-0.15, 0.75, -0.15, 0.15); c.closePath(); c.fill();
    stroke(c, 1, col, 0.14); for (const k of [-0.45, 0.05, 0.55]) { c.beginPath(); c.moveTo(-0.55, k); c.lineTo(-0.95, k); c.stroke(); }
  } else if (id === 'palm') {
    // an open hand with the wave leaving it
    c.beginPath(); c.roundRect(-0.75, -0.05, 0.7, 0.62, 0.18); c.fill();
    for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-0.75 + i * 0.17, -0.62 + (i === 0 || i === 3 ? 0.1 : 0), 0.13, 0.7, 0.06); c.fill(); }
    stroke(c, 1, col, 0.13);
    for (const k of [0.2, 0.6, 1.0]) { c.beginPath(); c.arc(0.1, 0.22, k, -0.7, 0.7); c.stroke(); }
  } else if (id === 'bomb') {
    c.beginPath(); c.arc(0, 0.2, 0.62, 0, 7); c.fill();
    stroke(c, 1, col, 0.14); c.beginPath(); c.moveTo(0.3, -0.35); c.quadraticCurveTo(0.55, -0.75, 0.9, -0.7); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0.92, -0.72, 0.13, 0, 7); c.fill();
  } else {
    c.beginPath(); c.roundRect(-0.38, -0.05, 0.76, 0.7, 0.2); c.fill();
    for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-0.38 + i * 0.2, -0.62, 0.16, 0.68, 0.08); c.fill(); }
  }
  c.restore();
}

/** Pale badge colours (Monk, Mimic) take a dark icon. */
function lightColor(css: string): boolean {
  const h = css.slice(1), r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (0.3 * r + 0.59 * g + 0.11 * b) / 255 > 0.62;
}

/** Icon of what burning the move does (dash, high jump, slam). */
export function drawBurnIcon(c: Ctx, id: MoveId, x: number, y: number, r: number, col: string): void {
  c.save(); c.translate(x, y); c.scale(r, r);
  stroke(c, 1, col, 0.22);
  if (id === 'jab') {
    for (const o of [-0.55, -0.05, 0.45]) { c.beginPath(); c.moveTo(o, -0.6); c.lineTo(o + 0.4, 0); c.lineTo(o, 0.6); c.stroke(); }
  } else if (id === 'kick') {
    c.beginPath(); c.moveTo(0, 0.8); c.lineTo(0, -0.6); c.stroke();
    c.beginPath(); c.moveTo(-0.5, -0.1); c.lineTo(0, -0.7); c.lineTo(0.5, -0.1); c.stroke();
    c.beginPath(); c.moveTo(-0.45, 0.85); c.lineTo(0.45, 0.85); c.stroke();
  } else if (id === 'whip') {
    // pull: fly along the line to the target
    c.beginPath(); c.moveTo(-0.95, 0); c.lineTo(0.55, 0); c.stroke();
    c.beginPath(); c.moveTo(0.1, -0.5); c.lineTo(0.75, 0); c.lineTo(0.1, 0.5); c.stroke();
    c.lineWidth = 0.13; c.beginPath(); c.moveTo(-0.9, -0.5); c.lineTo(-0.3, -0.5); c.moveTo(-0.9, 0.5); c.lineTo(-0.3, 0.5); c.stroke();
  } else if (id === 'knife') {
    // swap: two arrows trading places
    c.beginPath(); c.moveTo(-0.8, -0.4); c.lineTo(0.7, -0.4); c.stroke();
    c.beginPath(); c.moveTo(0.3, -0.85); c.lineTo(0.8, -0.4); c.lineTo(0.3, 0.05); c.stroke();
    c.beginPath(); c.moveTo(0.8, 0.45); c.lineTo(-0.7, 0.45); c.stroke();
    c.beginPath(); c.moveTo(-0.3, 0.0); c.lineTo(-0.8, 0.45); c.lineTo(-0.3, 0.9); c.stroke();
  } else if (id === 'bash') {
    // charge: run forward into a row of dots that gets pushed
    for (const o of [-0.75, -0.3]) { c.beginPath(); c.moveTo(o, -0.5); c.lineTo(o + 0.4, 0); c.lineTo(o, 0.5); c.stroke(); }
    c.beginPath(); c.moveTo(0.55, -0.8); c.lineTo(0.55, 0.8); c.stroke(); c.lineWidth = 0.13; c.beginPath(); c.moveTo(0.85, -0.4); c.lineTo(0.85, 0.4); c.stroke();
  } else if (id === 'palm') {
    // stillness: a ring that empties, with the hands of a clock
    c.beginPath(); c.arc(0, 0, 0.8, -Math.PI / 2 + 0.9, Math.PI * 1.5); c.stroke();
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -0.5); c.moveTo(0, 0); c.lineTo(0.34, 0.2); c.stroke();
  } else if (id === 'bomb') {
    // blast jump: up and forward, with a burst underneath
    c.beginPath(); c.moveTo(-0.5, 0.35); c.lineTo(0.55, -0.65); c.stroke();
    c.beginPath(); c.moveTo(0.0, -0.7); c.lineTo(0.6, -0.7); c.lineTo(0.6, -0.1); c.stroke();
    c.lineWidth = 0.13; for (const [x1, y1] of [[-0.9, 0.5], [-0.55, 0.85], [-0.2, 0.9]]) { c.beginPath(); c.moveTo(-0.5, 0.5); c.lineTo(x1, y1); c.stroke(); }
  } else {
    c.beginPath(); c.moveTo(0, -0.85); c.lineTo(0, 0.4); c.stroke();
    c.beginPath(); c.moveTo(-0.5, -0.05); c.lineTo(0, 0.5); c.lineTo(0.5, -0.05); c.stroke();
    c.beginPath(); c.moveTo(-0.85, 0.85); c.lineTo(0.85, 0.85); c.stroke();
    c.lineWidth = 0.13; c.beginPath(); c.moveTo(-0.6, 0.75); c.lineTo(-0.85, 0.4); c.moveTo(0.6, 0.75); c.lineTo(0.85, 0.4); c.stroke();
  }
  c.restore();
}

export function drawFlame(c: Ctx, x: number, y: number, r: number): void {
  c.save(); c.translate(x, y); c.scale(r, r);
  c.fillStyle = '#ff7a1a';
  c.beginPath(); c.moveTo(0, -1); c.bezierCurveTo(0.9, -0.2, 0.8, 0.9, 0, 1); c.bezierCurveTo(-0.8, 0.9, -0.9, -0.1, -0.2, -0.5); c.bezierCurveTo(-0.1, -0.25, 0.1, -0.5, 0, -1); c.fill();
  c.fillStyle = '#ffd24a'; c.beginPath(); c.moveTo(0.05, 0.1); c.bezierCurveTo(0.45, 0.4, 0.3, 0.9, 0, 0.9); c.bezierCurveTo(-0.35, 0.9, -0.4, 0.4, 0.05, 0.1); c.fill();
  c.restore();
}

export interface HeartColors { fill: string; line: string; empty: string }
const HEART_DEFAULT: HeartColors = { fill: '#ff4d5e', line: '#ffd0d4', empty: 'rgba(255,255,255,0.08)' };
export function drawHeart(c: Ctx, x: number, y: number, r: number, full: boolean, col: HeartColors = HEART_DEFAULT): void {
  c.save(); c.translate(x, y); c.scale(r, r);
  c.beginPath(); c.moveTo(0, 0.85); c.bezierCurveTo(-1.3, -0.1, -0.7, -1, 0, -0.35); c.bezierCurveTo(0.7, -1, 1.3, -0.1, 0, 0.85); c.closePath();
  c.fillStyle = full ? col.fill : col.empty; c.fill();
  c.lineWidth = 0.16; c.strokeStyle = full ? col.line : (col === HEART_DEFAULT ? 'rgba(255,255,255,0.35)' : col.line); c.stroke();
  c.restore();
}

/** Round badge for an enemy: its colour with the move it carries. Bosses get a gold ring. */
export function drawEnemyBadge(c: Ctx, kind: EnemyId, x: number, y: number, r: number, show: MoveId | null = null): void {
  const d = ENEMIES[kind];
  const light = lightColor(d.color);
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = d.color; c.fill();
  c.lineWidth = Math.max(1.5, r * 0.16); c.strokeStyle = d.boss ? '#ffd25a' : 'rgba(10,12,20,0.85)'; c.stroke();
  const icon: HitIcon = show ?? d.move ?? (kind === 'twinc' ? 'whip' : kind === 'twink' ? 'knife' : kind === 'master' ? 'palm' : 'throw');
  drawHitIcon(c, icon, x, y, r * 0.62, light ? '#14141f' : '#ffffff');
  c.restore();
}
