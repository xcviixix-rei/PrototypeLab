import { ENEMIES } from '../data/enemies';
import { MEDALS } from '../data/medals';
import { MOVES } from '../data/moves';
import { H, W } from '../data/tuning';
import type { Sim } from '../sim/sim';
import { drawBurnIcon, drawHeart, drawHitIcon } from './icons';
import type { Ctx, HudStyle } from './theme';

const SLOT_W = 196, SLOT_H = 78;
export const slotRect = (i: number) => ({ x: 14 + i * (SLOT_W + 10), y: H - SLOT_H - 14, w: i === 2 ? 158 : SLOT_W, h: SLOT_H });

export function fmtTime(s: number): string {
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r.toFixed(2).padStart(5, '0')}`;
}

/** What the key chips and prompts say: the current binding (or pad button) of each action. */
export interface HudKeys { hit: string; burn: string; swap: string }
/** Look-only animation state for the HUD: a card that pulses when a move lands in it, hearts just lost, the enemy counter's pop. */
export interface HudFx { pulse: number[]; heartT: number[]; popT: number; clock: number; /** Reduce motion: no pulsing or popping */ still: boolean }
export interface HudOpts { prompt: string | null; levelName: string; ghostTime: number | null; keys: HudKeys; /** extra lines under the hearts: Gauntlet progress, the Assist tag */ tags: string[]; fx?: HudFx }
export interface Orb { x: number; y: number; t: number; life: number; color: string; slot?: number; move?: string }

/** Text in the theme's font, shrunk to fit `maxW` (fonts differ a lot in width, nothing may overflow its box). */
function text(c: Ctx, st: HudStyle, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', maxW = 0): void {
  if (st.upper) s = s.toUpperCase();
  let sz = size * st.k;
  c.font = `${st.weight} ${sz.toFixed(1)}px ${st.family}`;
  if (maxW) { const w = c.measureText(s).width; if (w > maxW) { sz *= maxW / w; c.font = `${st.weight} ${sz.toFixed(1)}px ${st.family}`; } }
  c.textAlign = align; c.textBaseline = 'middle';
  if (st.stroke) { c.lineWidth = st.stroke.w; c.strokeStyle = st.stroke.color; c.lineJoin = 'round'; c.strokeText(s, x, y); }
  c.fillStyle = color; c.fillText(s, x, y);
}

function keyChip(c: Ctx, st: HudStyle, x: number, y: number, r: number, label: string): void {
  const long = label.length > 1, w = long ? Math.max(r * 2, label.length * r * 0.95 + 6) : r * 2;
  c.fillStyle = st.key;
  if (st.keyRound) {
    c.beginPath(); if (long) c.roundRect(x - w / 2, y - r, w, r * 2, r); else c.arc(x, y, r, 0, 7); c.fill();
    if (st.keyLine) { c.lineWidth = 2; c.strokeStyle = st.keyLine; c.stroke(); }
  } else {
    c.fillRect(Math.round(x - w / 2), Math.round(y - r), Math.round(w), Math.round(r * 2));
    if (st.keyLine) { c.lineWidth = 2; c.strokeStyle = st.keyLine; c.strokeRect(Math.round(x - w / 2) + 1, Math.round(y - r) + 1, Math.round(w) - 2, Math.round(r * 2) - 2); }
  }
  text(c, st, label, x, y + 0.5, long ? r * 1.15 : r * 1.45, st.keyText, 'center', w - 3);
}

/** The third card (Gauntlet boost): smaller, no keys. */
function drawThird(c: Ctx, st: HudStyle, sim: Sim, o: HudOpts): void {
  void o;
  const r = slotRect(2), s = sim.p.third, mv = s ? MOVES[s.move] : null;
  st.box(c, r.x, r.y, r.w, r.h, 'h');
  text(c, st, 'THIRD', r.x + 12, r.y + 15, 10, st.dim);
  if (s && mv) {
    drawHitIcon(c, s.move, r.x + 28, r.y + 42, 14, st.dim);
    text(c, st, mv.name, r.x + 54, r.y + 36, 12, st.dim, 'left', r.w - 62);
    const np = Math.max(3, s.uses), step = np > 4 ? 12 : 15;
    for (let k = 0; k < np; k++) {
      const px = r.x + 58 + k * step, py = r.y + 60;
      c.beginPath(); c.arc(px, py, 4, 0, 7);
      if (k < s.uses) { c.fillStyle = st.dim; c.fill(); } else { c.strokeStyle = st.dim; c.lineWidth = 1.5; c.stroke(); }
    }
  } else text(c, st, 'empty', r.x + r.w / 2, r.y + 48, 12, st.dim, 'center');
}

/** The canvas HUD: same information and places in every theme; boxes, fonts and colours come from the theme. */
export function drawHud(c: Ctx, scale: number, sim: Sim, o: HudOpts, st: HudStyle, orbs: Orb[], cam: number): void {
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.imageSmoothingEnabled = true;
  const heart = { fill: st.heart, line: st.heartLine, empty: st.heartEmpty };
  // hearts and the room's name
  c.font = `${st.weight} ${(11 * st.k).toFixed(1)}px ${st.family}`;
  const hn = Math.max(3, sim.p.maxHp ?? 3);
  const nw = Math.min(330, Math.max(hn > 3 ? 168 : 134, Math.ceil(c.measureText(st.upper ? o.levelName.toUpperCase() : o.levelName).width) + 26));
  st.box(c, 10, 8, nw, 62, 's');
  const fx = o.fx, calm = !fx || fx.still;
  for (let i = 0; i < hn; i++) {
    const lost = fx && !calm ? fx.heartT[i] ?? -1 : -1;
    // the last heart beats; a heart just lost bursts outwards while the empty one settles in
    const beat = !calm && sim.p.hp === 1 && i === 0 ? 1 + 0.14 * Math.max(0, Math.sin(fx!.clock * 7)) : 1;
    drawHeart(c, 31 + i * 34, 30, 11 * beat, i < sim.p.hp, heart);
    if (lost >= 0) { const k = lost / 0.7; c.save(); c.globalAlpha = 1 - k; drawHeart(c, 31 + i * 34 + Math.sin(lost * 60) * 3 * (1 - k), 30 - 14 * k, 11 * (1 + 0.9 * k), true, heart); c.restore(); }
  }
  text(c, st, o.levelName, 19, 56, 11, st.text, 'left', nw - 18);
  // timer, gold time and the ghost's time
  const med = MEDALS[sim.level.id];
  const rows = 1 + (med ? 1 : 0) + (o.ghostTime !== null ? 1 : 0), th = 24 + 34 + (rows - 1) * 18;
  st.box(c, W / 2 - 92, 8, 184, th, 'm');
  // the clock shifts colour as gold gets close and once it has gone: amber inside the last 15%, red after
  const late = med ? sim.time - med.gold : -1, near = med ? sim.time > med.gold * 0.85 : false;
  const tcol = med && late > 0 ? st.heart : near ? st.gold : st.text;
  text(c, st, fmtTime(sim.time), W / 2, 36, 30, tcol, 'center', 160);
  let ry = 60;
  if (med) {
    text(c, st, late > 0 ? `gold ${fmtTime(med.gold)} (+${late.toFixed(1)})` : `gold ${fmtTime(med.gold)}`, W / 2, ry, 12, late > 0 ? st.heart : st.gold, 'center', 160); ry += 18;
    // a thin bar: how much of the gold time is used
    const bw = 160, bx = W / 2 - bw / 2, by2 = 51;
    c.fillStyle = st.barBack; c.fillRect(bx, by2, bw, 2);
    c.fillStyle = tcol; c.fillRect(bx, by2, bw * Math.min(1, sim.time / med.gold), 2);
  }
  if (o.ghostTime !== null) text(c, st, `ghost ${fmtTime(o.ghostTime)}`, W / 2, ry, 12, st.ghost, 'center', 160);
  // bosses, or the enemy count
  const bosses = sim.enemies.filter(e => ENEMIES[e.kind].boss && e.state !== 'dead');
  const fill = (b: { kind: keyof typeof ENEMIES }) => (st.moveColors ? ENEMIES[b.kind].color : st.bar);
  const bar = (bx: number, by: number, bw: number, bh: number, frac: number, color: string) => {
    c.fillStyle = st.barBack; c.fillRect(bx, by, bw, bh);
    c.fillStyle = color; c.fillRect(bx, by, bw * Math.max(0, frac), bh);
    c.fillStyle = 'rgba(0,0,0,0.5)'; for (const t of [1 / 3, 2 / 3]) c.fillRect(Math.round(bx + bw * t) - 1, by, 2, bh);
    c.strokeStyle = st.ink; c.lineWidth = 2; c.strokeRect(bx, by, bw, bh);
  };
  if (bosses.length > 1) {
    const bw = 190, bx = W - 26 - bw, n = bosses.length;
    st.box(c, bx - 112, 8, bw + 124, 14 + n * 22, 's');
    bosses.forEach((b, i) => {
      const by = 18 + i * 22;
      text(c, st, ENEMIES[b.kind].name, bx - 8, by + 6, 11, st.text, 'right', 96);
      bar(bx, by, bw, 11, b.hp / b.maxHp, fill(b));
    });
  } else if (bosses.length === 1) {
    const b = bosses[0], bw = 250, bx = W - 26 - bw;
    st.box(c, bx - 12, 8, bw + 24, 60, 's');
    text(c, st, ENEMIES[b.kind].name, bx, 27, 13, st.gold === st.text ? st.hl : st.gold, 'left', bw);
    bar(bx, 40, bw, 13, b.hp / b.maxHp, st.bar);
  } else {
    const label = `Enemies left: ${Math.max(0, sim.required)}`;
    c.font = `${st.weight} ${(15 * st.k).toFixed(1)}px ${st.family}`;
    const w = Math.min(300, Math.ceil(c.measureText(st.upper ? label.toUpperCase() : label).width) + 28);
    st.box(c, W - 14 - w, 8, w, 40, 's');
    const pk = fx && !calm ? Math.max(0, 1 - fx.popT / 0.35) : 0, ps = 1 + 0.32 * pk * pk;
    c.save(); c.translate(W - 14 - w / 2, 29); c.scale(ps, ps);
    text(c, st, label, 0, 0, 15, pk > 0.2 ? st.hl : st.text, 'center', w - 20);
    c.restore();
  }
  // Gauntlet progress and the Assist tag
  if (o.tags.length) {
    c.font = `${st.weight} ${(12 * st.k).toFixed(1)}px ${st.family}`;
    const tw = Math.min(330, Math.max(...o.tags.map(t => Math.ceil(c.measureText(st.upper ? t.toUpperCase() : t).width))) + 22), th = 10 + o.tags.length * 17;
    st.box(c, 10, 76, tw, th, 's');
    o.tags.forEach((t, i) => text(c, st, t, 19, 76 + 14 + i * 17, 12, i === 0 ? st.gold : st.text, 'left', tw - 18));
  }
  // the move cards (a third one with the Third slot boost)
  const nCards = sim.opts.third ? 3 : 2;
  for (let i = 0; i < nCards; i++) {
    const pl = fx && !calm ? fx.pulse[i] ?? 0 : 0, rr0 = slotRect(i);
    c.save();
    if (pl > 0) { const sc = 1 + 0.09 * pl; c.translate(rr0.x + rr0.w / 2, rr0.y + rr0.h / 2); c.scale(sc, sc); c.translate(-rr0.x - rr0.w / 2, -rr0.y - rr0.h / 2); }
    if (i === 2) { drawThird(c, st, sim, o); c.restore(); continue; }
    const r = rr0, s = sim.p.slots[i], mv = s ? MOVES[s.move] : null;
    st.box(c, r.x, r.y, r.w, r.h, i === 0 ? 'a' : 'h');
    const fg = i === 0 ? st.atext : st.dim, hl = i === 0 ? st.hl : st.dim;
    text(c, st, i === 0 ? 'ACTIVE' : 'HELD', r.x + 12, r.y + 15, 10, fg);
    if (i === 1) text(c, st, `${o.keys.swap} swap`, r.x + r.w - 12, r.y + 15, 10, fg, 'right');
    if (s && mv) {
      drawHitIcon(c, s.move, r.x + 34, r.y + 40, 17, hl);
      drawBurnIcon(c, s.move, r.x + 92, r.y + 40, 15, fg);
      if (i === 0) { keyChip(c, st, r.x + 34, r.y + r.h - 12, 8, o.keys.hit); keyChip(c, st, r.x + 92, r.y + r.h - 12, 8, o.keys.burn); }
      let nx = r.x + 118;
      if (st.moveColors) { c.fillStyle = mv.color; c.beginPath(); c.arc(nx + 4, r.y + 31, 4.5, 0, 7); c.fill(); c.strokeStyle = st.ink; c.lineWidth = 1.5; c.stroke(); nx += 14; }
      text(c, st, mv.name, nx, r.y + 31, 13, hl, 'left', r.x + r.w - 10 - nx);
      text(c, st, `${o.keys.burn}: ` + mv.burnName, r.x + 118, r.y + 48, 11, fg, 'left', r.w - 128);
      const np = Math.max(3, s.uses), step = np > 4 ? 12 : 16, pr = np > 4 ? 4.2 : 5;
      for (let k = 0; k < np; k++) {
        const px = r.x + 124 + k * step, py = r.y + 64;
        c.beginPath(); c.arc(px, py, pr, 0, 7);
        if (k < s.uses) { c.fillStyle = hl; c.fill(); } else { c.strokeStyle = hl; c.lineWidth = 1.6; c.stroke(); }
      }
    } else if (i === 0) {
      drawHitIcon(c, 'shove', r.x + 34, r.y + 40, 17, hl);
      keyChip(c, st, r.x + 34, r.y + r.h - 12, 8, o.keys.hit);
      text(c, st, 'Shove', r.x + 66, r.y + 36, 13, hl, 'left', r.w - 76);
      text(c, st, 'empty hands', r.x + 66, r.y + 54, 11, fg, 'left', r.w - 76);
    } else {
      text(c, st, 'empty', r.x + r.w / 2, r.y + 46, 12, fg, 'center');
    }
    if (pl > 0) { c.globalAlpha = 0.6 * pl; c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.strokeRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4); c.globalAlpha = 1; }
    c.restore();
  }
  // key prompt
  if (o.prompt) {
    c.font = `${st.weight} ${(15 * st.k).toFixed(1)}px ${st.family}`;
    const w = Math.min(560, Math.ceil(c.measureText(st.upper ? o.prompt.toUpperCase() : o.prompt).width) + 36);
    const lastSlot = slotRect(sim.opts.third ? 2 : 1), px = Math.min(W - w / 2 - 10, Math.max(W / 2 + 120, lastSlot.x + lastSlot.w + 10 + w / 2));
    st.box(c, px - w / 2, H - 70, w, 40, 'm');
    text(c, st, o.prompt, px, H - 49, 15, st.text, 'center', w - 24);
  }
  // steal orbs fly to their slot
  for (const f of orbs) {
    const k = f.t / f.life, r = slotRect(f.slot ?? 0);
    const sx = f.x - cam, sy = f.y, tx = r.x + 34, ty = r.y + 40;
    // the move's icon in a ball of its colour, with a short tail, eased so it lingers at the enemy and snaps into the card
    const at = (kk: number) => { const e = kk * kk * (3 - 2 * kk); return { x: sx + (tx - sx) * e, y: sy + (ty - sy) * e - Math.sin(e * Math.PI) * 60 }; };
    for (let j = 4; j >= 1; j--) { const q = at(Math.max(0, k - j * 0.045)); c.globalAlpha = 0.5 * (1 - j / 5); c.fillStyle = f.color; c.beginPath(); c.arc(q.x, q.y, 9 * (1 - j * 0.12), 0, 7); c.fill(); }
    const q = at(k), rad = 13 * (1 - k * 0.25);
    c.globalAlpha = 1; c.fillStyle = f.color; c.beginPath(); c.arc(q.x, q.y, rad, 0, 7); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke();
    if (f.move && f.move in MOVES) drawHitIcon(c, f.move as keyof typeof MOVES, q.x, q.y, rad * 0.62, '#14101f');
    c.globalAlpha = 1;
  }
}
