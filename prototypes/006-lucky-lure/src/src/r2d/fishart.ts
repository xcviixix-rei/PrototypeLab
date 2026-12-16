// Hand-pixelled fish (GDD §11.1): every species is drawn by one generator from a short description
// (body shape, colours, pattern, fins, tail, snout), so the whole roster shares one style: a 1-pixel dark
// outline, a light back highlight, a pale belly, and a tail that wags over 4 frames. Odd shapes
// (octopus, jelly, turtle, ray, junk) are drawn from character grids.
import { palette, snapped } from './limited';
import { canvas, ctx2d, grid, outline, shade, mix, INK, type Ctx } from './pix';

type Tail = 'fork' | 'round' | 'fan' | 'point' | 'none' | 'moon';
type Pattern = 'none' | 'stripes' | 'spots' | 'band' | 'rainbow' | 'blotch' | 'line' | 'koi' | 'glow';
export interface FishDef {
  /** Length in pixels (nose to tail tip) and the deepest body height. */
  len: number; h: number;
  back: string; side: string; belly: string; fin?: string; accent?: string;
  pattern?: Pattern;
  tail?: Tail;
  /** Where the body is deepest, 0 = tail end, 1 = nose. */
  peak?: number;
  /** 'long' = beak (gar, pike), 'sword' = bill, 'flat' = blunt big head. */
  snout?: 'round' | 'long' | 'sword' | 'flat' | 'shark';
  dorsal?: number; anal?: number;
  whiskers?: boolean; teeth?: boolean; lure?: boolean; bigEye?: boolean;
  spikes?: boolean; eyes?: number;
}

const D = (o: FishDef) => o;

// The roster. Colours lean saturated and warm like the rest of the board.
export const FISH: Record<string, FishDef> = {
  // Pond
  mudminnow: D({ len: 14, h: 5, back: '#6e5a3a', side: '#a8946a', belly: '#e0d2a8', pattern: 'line', tail: 'round' }),
  bluegill: D({ len: 14, h: 8, back: '#2f5fa8', side: '#6f9fe8', belly: '#ffd27a', pattern: 'stripes', tail: 'fan', peak: 0.55, accent: '#24407a' }),
  perch: D({ len: 18, h: 7, back: '#5a6a20', side: '#c7d36a', belly: '#f4f0c0', pattern: 'stripes', accent: '#3e4a18', fin: '#ff7a3a', dorsal: 4, tail: 'fork' }),
  lilycarp: D({ len: 20, h: 8, back: '#d0601a', side: '#ff9a3a', belly: '#ffe0a0', pattern: 'none', tail: 'fan', fin: '#ffb060', dorsal: 3 }),
  catfish: D({ len: 24, h: 7, back: '#3a3a40', side: '#6a6a70', belly: '#c8c0b0', tail: 'round', snout: 'flat', whiskers: true, peak: 0.75 }),
  koi: D({ len: 22, h: 8, back: '#f4f0e8', side: '#fffaf2', belly: '#ffffff', accent: '#ff4a2a', pattern: 'koi', tail: 'fan', fin: '#ffe0d0', whiskers: true }),
  pondking: D({ len: 30, h: 13, back: '#c08a10', side: '#ffd062', belly: '#fff2b0', accent: '#ff9a2a', pattern: 'band', tail: 'fan', dorsal: 5, peak: 0.6, snout: 'flat' }),
  // River
  dace: D({ len: 15, h: 5, back: '#7a8a9a', side: '#d8e2ea', belly: '#ffffff', pattern: 'line', tail: 'fork' }),
  trout: D({ len: 18, h: 6, back: '#5a7a4a', side: '#c8d8a8', belly: '#fff0e0', accent: '#ff6a8a', pattern: 'rainbow', tail: 'fork' }),
  char: D({ len: 20, h: 7, back: '#3a5a3a', side: '#8fb07a', belly: '#ffb070', accent: '#ffe08a', pattern: 'spots', tail: 'fork', fin: '#ff8a4a' }),
  pike: D({ len: 26, h: 6, back: '#4a5a20', side: '#9aa860', belly: '#e8e8c0', accent: '#d8e090', pattern: 'blotch', tail: 'fork', snout: 'long', teeth: true, peak: 0.4 }),
  eel: D({ len: 30, h: 4, back: '#3a3a1a', side: '#6b6a3a', belly: '#c8c080', fin: '#5a5a2a', tail: 'point', peak: 0.7, dorsal: 1, anal: 1 }),
  salmon: D({ len: 26, h: 8, back: '#8a3a2a', side: '#ff9c74', belly: '#ffe0d0', accent: '#5a2a20', pattern: 'spots', tail: 'fork', snout: 'round' }),
  gar: D({ len: 32, h: 5, back: '#5a6a40', side: '#a4b090', belly: '#e8ecd8', accent: '#3a4a2a', pattern: 'spots', tail: 'round', snout: 'sword', peak: 0.4 }),
  sturgeon: D({ len: 36, h: 9, back: '#5a4a38', side: '#9c8a70', belly: '#e0d4c0', accent: '#e8dcc0', pattern: 'line', tail: 'point', snout: 'shark', whiskers: true, dorsal: 3 }),
  mahseer: D({ len: 34, h: 11, back: '#c07a10', side: '#ffc94a', belly: '#fff0b0', accent: '#ffe080', pattern: 'band', tail: 'fork', fin: '#ff8a3a', dorsal: 5 }),
  // Sea
  sardine: D({ len: 14, h: 5, back: '#3a6a9a', side: '#b8d4e8', belly: '#ffffff', accent: '#2a4a6a', pattern: 'spots', tail: 'fork' }),
  mackerel: D({ len: 18, h: 5, back: '#2a5a6a', side: '#5fa0a8', belly: '#e8f4f0', accent: '#1a3a4a', pattern: 'stripes', tail: 'fork' }),
  seabass: D({ len: 22, h: 8, back: '#4a5260', side: '#a0a8b0', belly: '#f0f0f0', pattern: 'line', tail: 'fork', dorsal: 4 }),
  flounder: D({ len: 20, h: 11, back: '#8a6a4a', side: '#b89a70', belly: '#d8c0a0', accent: '#6a4a30', pattern: 'spots', tail: 'round', peak: 0.5, dorsal: 2, anal: 2 }),
  puffer: D({ len: 18, h: 13, back: '#b0a040', side: '#e8d870', belly: '#fffbe0', accent: '#5a5020', pattern: 'spots', tail: 'fan', spikes: true, peak: 0.55, bigEye: true }),
  mahi: D({ len: 28, h: 10, back: '#2a8a4a', side: '#9fd04a', belly: '#ffe85a', accent: '#3aa0ff', pattern: 'spots', tail: 'fork', snout: 'flat', peak: 0.8, dorsal: 3 }),
  swordfish: D({ len: 36, h: 8, back: '#2a3a6a', side: '#6a80b0', belly: '#e0e8f4', tail: 'moon', snout: 'sword', dorsal: 6 }),
  tuna: D({ len: 34, h: 11, back: '#1a2a5a', side: '#4a6aa8', belly: '#e8eef8', accent: '#ffd84a', pattern: 'line', tail: 'moon', dorsal: 4 }),
  sunfish: D({ len: 26, h: 18, back: '#6a7a8a', side: '#a8b4c0', belly: '#e0e8ee', tail: 'none', peak: 0.45, dorsal: 9, anal: 9, bigEye: true }),
  // Deep
  lanternfish: D({ len: 14, h: 5, back: '#1a3a5a', side: '#3a6a9a', belly: '#6ad0ff', accent: '#9af8ff', pattern: 'glow', tail: 'fork', bigEye: true }),
  hatchetfish: D({ len: 13, h: 10, back: '#7080a0', side: '#c0c8d8', belly: '#ffffff', accent: '#8ae8ff', pattern: 'glow', tail: 'fork', peak: 0.7, bigEye: true }),
  viperfish: D({ len: 22, h: 6, back: '#1a2a3a', side: '#3a5a70', belly: '#6a8aa0', accent: '#6af0ff', pattern: 'glow', tail: 'fork', teeth: true, bigEye: true, snout: 'flat' }),
  anglerfish: D({ len: 22, h: 14, back: '#3a2a2a', side: '#6a4a40', belly: '#8a6a58', tail: 'round', snout: 'flat', teeth: true, lure: true, peak: 0.7 }),
  gulper: D({ len: 34, h: 6, back: '#141420', side: '#2a2a3a', belly: '#4a4a5a', accent: '#ff5aa0', pattern: 'glow', tail: 'point', snout: 'flat', teeth: true, peak: 0.85 }),
  frilledshark: D({ len: 34, h: 7, back: '#4a3a34', side: '#7a6a60', belly: '#b0a090', tail: 'point', snout: 'shark', teeth: true, dorsal: 3 }),
  coelacanth: D({ len: 30, h: 11, back: '#1a2a5a', side: '#3a5a9a', belly: '#7a9ad0', accent: '#e8f0ff', pattern: 'spots', tail: 'round', fin: '#2a4a8a', dorsal: 4, anal: 3 }),
  oarfish: D({ len: 44, h: 6, back: '#a0a8c0', side: '#d8dce8', belly: '#ffffff', fin: '#ff4a4a', tail: 'point', dorsal: 3, peak: 0.85 }),
  // Abyss
  ghostshark: D({ len: 30, h: 9, back: '#a8b0c8', side: '#e8eef8', belly: '#ffffff', accent: '#c0f0ff', pattern: 'glow', tail: 'point', snout: 'shark', bigEye: true, dorsal: 5 }),
  boneeater: D({ len: 32, h: 6, back: '#a89070', side: '#e0d0b0', belly: '#fff4e0', accent: '#8a6a4a', pattern: 'stripes', tail: 'point', teeth: true }),
  stareater: D({ len: 32, h: 18, back: '#3a1a7a', side: '#8a4aff', belly: '#c0a0ff', accent: '#fff07a', pattern: 'glow', tail: 'round', snout: 'flat', teeth: true, lure: true, peak: 0.7, bigEye: true }),
  deepmaw: D({ len: 64, h: 26, back: '#0a0614', side: '#241640', belly: '#4a2a6a', accent: '#ffe04a', pattern: 'glow', tail: 'moon', snout: 'flat', teeth: true, peak: 0.72, eyes: 6, dorsal: 6 }),
};

// ------------------------------------------------------------------ generator

function drawFish(f: FishDef, phase: number): HTMLCanvasElement {
  const pad = 2 + (f.dorsal ?? 2) + (f.spikes ? 2 : 0) + (f.lure ? 5 : 0);
  const snoutLen = f.snout === 'sword' ? Math.round(f.len * 0.28) : f.snout === 'long' ? Math.round(f.len * 0.12) : 0;
  const tailLen = f.tail === 'none' ? 1 : Math.max(3, Math.round(f.len * 0.2));
  const W = f.len + 2, H = f.h + pad * 2 + 2;
  const c = canvas(W, H), x = ctx2d(c);
  const y0 = Math.floor(H / 2);
  const bodyStart = tailLen;                     // tail fin occupies [0, tailLen)
  const bodyEnd = f.len - snoutLen;              // body occupies [bodyStart, bodyEnd)
  const bodyLen = Math.max(4, bodyEnd - bodyStart);
  const peak = f.peak ?? 0.6;
  const fin = f.fin ?? shade(f.side, -0.15);
  // Tail wag: the rear of the body and the tail bend with the phase.
  const bend = (X: number) => {
    const k = Math.max(0, 1 - (X - bodyStart) / (bodyLen * 0.55));
    return Math.round(Math.sin(phase) * k * k * Math.max(1, f.h * 0.22));
  };
  const half = (t: number) => {
    const tt = t < peak ? 0.5 * t / peak : 0.5 + 0.5 * (t - peak) / (1 - peak);
    let s = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, tt))), 0.62);
    if (f.snout === 'flat' && t > peak) s = Math.max(s, 0.55 * (1 - (t - 1) * 0));
    if (f.snout === 'shark' && t > 0.85) s *= 1 - (t - 0.85) * 2.4;
    return Math.max(0.5, (f.h / 2) * s);
  };
  const put = (X: number, Y: number, col: string) => { x.fillStyle = col; x.fillRect(X, Y, 1, 1); };

  // Fins behind the body: dorsal, anal, tail.
  const dH = f.dorsal ?? 2;
  for (let X = bodyStart; X < bodyEnd; X++) {
    const t = (X - bodyStart) / bodyLen;
    const hh = half(t), yc = y0 + bend(X);
    const dt = (t - 0.32) / 0.38;
    if (dt > 0 && dt < 1 && dH > 0) {
      const fh = Math.round(dH * Math.sin(Math.PI * Math.pow(dt, 0.7)));
      for (let k = 1; k <= fh; k++) put(X, Math.round(yc - hh) - k, k === fh ? shade(fin, 0.15) : fin);
    }
    const aH = f.anal ?? 2;
    const at = (t - 0.22) / 0.3;
    if (at > 0 && at < 1 && aH > 0) {
      const fh = Math.round(aH * Math.sin(Math.PI * at) * 0.8);
      for (let k = 1; k <= fh; k++) put(X, Math.round(yc + hh) + k - 1, fin);
    }
  }
  if (f.tail !== 'none') {
    for (let X = 0; X < tailLen; X++) {
      const u = 1 - X / tailLen;                       // 1 at the tail tip, 0 at the body
      const yc = y0 + bend(bodyStart) + Math.round(Math.sin(phase) * u * Math.max(1, f.h * 0.15));
      let spread = 0, notch = 0;
      const base = Math.max(1, f.h * 0.18);
      if (f.tail === 'fork') { spread = base + u * f.h * 0.36; notch = u > 0.35 ? (u - 0.35) * f.h * 0.5 : 0; }
      else if (f.tail === 'moon') { spread = base + Math.pow(u, 0.6) * f.h * 0.55; notch = u > 0.2 ? (u - 0.1) * f.h * 0.55 : 0; }
      else if (f.tail === 'fan') spread = base + Math.sin(Math.PI * Math.min(1, u * 1.1) * 0.5) * f.h * 0.3;
      else if (f.tail === 'round') spread = base + Math.sin(Math.PI * u) * f.h * 0.28 + u * f.h * 0.1;
      else spread = Math.max(0.5, base * (1 - u * 0.8));
      for (let Y = Math.round(yc - spread); Y <= Math.round(yc + spread); Y++) {
        if (notch > 0 && Math.abs(Y - yc) < notch) continue;
        put(X, Y, Math.abs(Y - yc) > spread - 1.2 ? shade(fin, 0.12) : fin);
      }
    }
  }

  // Body.
  for (let X = bodyStart; X < bodyEnd; X++) {
    const t = (X - bodyStart) / bodyLen;
    const hh = half(t), yc = y0 + bend(X);
    const top = Math.round(yc - hh), bot = Math.round(yc + hh * (f.snout === 'flat' ? 1.05 : 0.95));
    for (let Y = top; Y <= bot; Y++) {
      const v = (Y - top) / Math.max(1, bot - top);
      let col = v < 0.3 ? f.back : v < 0.72 ? f.side : f.belly;
      if (Y === top) col = shade(f.back, 0.28);
      if (v > 0.3 && v < 0.42 && t > 0.15 && t < 0.85) col = mix(f.back, f.side, 0.5);
      const a = f.accent ?? shade(f.back, -0.3);
      switch (f.pattern) {
        case 'stripes': if (Math.floor(X / 3) % 2 === 0 && v < 0.7 && t > 0.12 && t < 0.78) col = a; break;
        case 'spots': if (((X * 7 + Y * 13) % 11 === 0) && v < 0.75) col = a; break;
        case 'band': if (v > 0.42 && v < 0.58) col = a; break;
        case 'rainbow': if (v > 0.4 && v < 0.6) col = a; else if (((X * 5 + Y * 3) % 9 === 0) && v < 0.4) col = shade(f.back, -0.4); break;
        case 'blotch': if (((Math.floor(X / 2) * 3 + Math.floor(Y / 2) * 5) % 7 === 0) && v < 0.72) col = a; break;
        case 'line': if (Math.round(yc) === Y && t > 0.1 && t < 0.85) col = a; break;
        case 'koi': if ((Math.sin(X * 0.7) + Math.cos(Y * 0.9 + X * 0.3) > 0.6) && v < 0.8) col = a; break;
        case 'glow': if (((X * 3 + Y * 7) % 10 === 0) && v > 0.55) col = a; break;
      }
      put(X, Y, col);
    }
    if (f.spikes && X % 3 === 0 && t > 0.15 && t < 0.9) { put(X, top - 1, shade(f.back, 0.3)); put(X, bot + 1, shade(f.belly, -0.2)); }
  }
  // Snout extensions.
  const noseY = y0 + bend(bodyEnd - 1);
  if (f.snout === 'sword') for (let X = bodyEnd; X < f.len; X++) put(X, noseY - 1, X === f.len - 1 ? shade(f.back, 0.3) : shade(f.back, 0.15));
  if (f.snout === 'long') for (let X = bodyEnd; X < f.len; X++) { put(X, noseY - 1, f.back); put(X, noseY, f.belly); }

  // Pectoral fin, eye, mouth, whiskers, teeth, lure.
  const ex = bodyEnd - Math.max(2, Math.round(bodyLen * 0.14)) - (f.snout === 'flat' ? 1 : 0);
  const ey = Math.round(y0 + bend(ex) - half((ex - bodyStart) / bodyLen) * 0.35);
  const px0 = ex - Math.max(3, Math.round(bodyLen * 0.12));
  for (let k = 0; k < Math.max(2, Math.round(f.h * 0.3)); k++) put(px0 - k, ey + 2 + Math.floor(k / 2), shade(fin, -0.1));
  const eyes = f.eyes ?? 1;
  for (let i = 0; i < eyes; i++) {
    const exi = ex - i * 3, eyi = ey + (i % 2 ? 2 : 0);
    if (f.bigEye || f.h >= 9 || eyes > 1) {
      put(exi, eyi, eyes > 1 ? f.accent! : '#ffffff'); put(exi + 1, eyi, eyes > 1 ? f.accent! : '#ffffff');
      put(exi, eyi + 1, eyes > 1 ? shade(f.accent!, -0.3) : '#ffffff'); put(exi + 1, eyi + 1, INK);
    } else { put(exi, eyi, '#ffffff'); put(exi + 1, eyi, INK); }
  }
  const mx = bodyEnd - 1, my = Math.round(y0 + bend(mx) + Math.max(1, half(1) * 0.3));
  put(mx, my, shade(f.belly, -0.5));
  if (f.teeth) for (let k = 0; k < Math.max(2, Math.round(f.h * 0.25)); k += 2) put(mx - k, my - 1, '#ffffff');
  if (f.whiskers) { for (let k = 1; k <= 3; k++) { put(mx + Math.min(k, 1), my + k, INK); put(mx - k + 1, my + k, shade(f.back, -0.2)); } }
  if (f.lure) {
    const lx = bodyEnd - 2, ly = Math.round(y0 + bend(lx) - half(0.9) - 1);
    for (let k = 0; k < 4; k++) put(lx + Math.floor(k / 2), ly - k, shade(f.back, 0.1));
    put(lx + 3, ly - 4, '#fff8a0'); put(lx + 2, ly - 4, f.accent ?? '#8af0ff'); put(lx + 3, ly - 5, f.accent ?? '#8af0ff');
  }
  return outline(c, shade(f.back, -0.78));
}

// ------------------------------------------------------------------ hand-drawn specials

const SPECIAL: Record<string, (phase: number) => HTMLCanvasElement> = {
  octopus: p => outline(grid(p < Math.PI ? [
    '....oooooo....',
    '...oOOOOOOo...',
    '..oOOwkOwkOo..',
    '..oOOwwOwwOo..',
    '..oOOOOOOOOo..',
    '...oOOddOOo...',
    '..oOoOoOoOo...',
    '.oO.oO.oO.oO..',
    '.o..o...o..o..',
  ] : [
    '....oooooo....',
    '...oOOOOOOo...',
    '..oOOwkOwkOo..',
    '..oOOwwOwwOo..',
    '..oOOOOOOOOo..',
    '...oOOddOOo...',
    '...oOoOoOoOo..',
    '..oO.oO.oO.oO.',
    '...o..o..o..o.',
  ], { o: '#a84a3a', O: '#e07a6a', d: '#c05a4a', w: '#ffffff', k: INK }), '#3a1410'),
  squid: p => outline(grid([
    '.....oo.......',
    '....oOOo......',
    '...oOOOOo.....',
    '..oOOOOOOo....',
    '..oOOOOOOo....',
    '..oOwkOwkO....',
    '..oOOOOOOo....',
    p < Math.PI ? '.oOoOoOoO.....' : '..oOoOoOoO....',
    p < Math.PI ? '.o.o.o.o.o....' : '..o.o.o.o.o...',
  ], { o: '#9a2a2a', O: '#d04a4a', w: '#ffffff', k: INK }), '#3a0a0a'),
  jelly: p => outline(grid([
    '...oooooo...',
    '..oPPPPPPo..',
    '.oPwPPPPPPo.',
    '.oPPPPPPPPo.',
    '.oooooooooo.',
    p < Math.PI ? '..p.p..p.p..' : '.p..p.p..p..',
    p < Math.PI ? '.p..p..p..p.' : '..p.p..p.p..',
    p < Math.PI ? '..p.p.p..p..' : '.p..p..p..p.',
  ], { o: '#c040b0', P: '#ff70e0', w: '#ffffff', p: '#ff9af0' }), '#4a0a40'),
  turtle: p => outline(grid([
    '......ooooo......',
    '....oGgGgGgGo....',
    p < Math.PI ? '.ss.oGgGgGgGgo.ss' : 'ss..oGgGgGgGgo..s',
    '...oGgGgGgGgGgoHH',
    '...oGgGgGgGgGgoHk',
    p < Math.PI ? '.ss.oGgGgGgGgo.ss' : '..ss.oGgGgGgo.ss.',
    '....oooooooooo...',
  ], { o: '#3a5a20', G: '#6a8a30', g: '#a0b84a', s: '#8ab060', H: '#8ab060', k: INK }), '#1a2a0a'),
  manta: p => outline(grid(p < Math.PI ? [
    'o.................o',
    'oo..............ooo',
    '.oVVV........VVVo..',
    '..oVVVVVVVVVVVVo...',
    '...oVVwVVVVwVVo....',
    '....oVVVVVVVVo.....',
    '......oVVVVo.......',
    '........oo.........',
    '........o..........',
  ] : [
    '...................',
    'oo..............oo.',
    'ooVVV........VVVoo.',
    '.ooVVVVVVVVVVVVoo..',
    '...oVVwVVVVwVVo....',
    '....oVVVVVVVVo.....',
    '......oVVVVo.......',
    '........oo.........',
    '.........o.........',
  ], { o: '#2a1a5a', V: '#5a3aa0', w: '#c0a8ff' }), '#120a2a'),
  boot: () => outline(grid([
    '..oooo.......',
    '..oBBo.......',
    '..oBBo.......',
    '..oBBo.......',
    '..oBBBooooo..',
    '.oBBBBBBBBBo.',
    '.oSSSSSSSSSo.',
  ], { o: '#3a2a1a', B: '#7a5a3a', S: '#4a3a2a' }), INK),
  can: () => outline(grid([
    '.oooo.',
    'oSSSSo',
    'oRRRRo',
    'oRwwRo',
    'oRRRRo',
    'oSSSSo',
    '.oooo.',
  ], { o: '#5a5a60', S: '#c0c4cc', R: '#d84a3a', w: '#ffffff' }), INK),
  duck: () => outline(grid([
    '...YYY...',
    '..YYkYOO.',
    '..YYYY...',
    'Y.YYYYY..',
    'YYYYYYYY.',
    '.YYYYYY..',
  ], { Y: '#ffd83a', O: '#ff8a2a', k: INK }), '#8a5a00'),
  bottle: () => outline(grid([
    '...oo.....',
    '..oCCo....',
    '..oGGo....',
    '.oGGGGo...',
    '.oGwPGo...',
    '.oGPPGo...',
    '.oGGGGo...',
    '..oooo....',
  ], { o: '#2a6a4a', C: '#a07a4a', G: '#7ad0a0', w: '#ffffff', P: '#f0e0b0' }), INK),
  chest: () => outline(grid([
    '.oooooooooo.',
    'oBBBBBBBBBBo',
    'oYYYYYYYYYYo',
    'oBBBBYYBBBBo',
    'oBBBBYkBBBBo',
    'oBBBBBBBBBBo',
    '.oooooooooo.',
  ], { o: '#4a2a10', B: '#a0602a', Y: '#ffd040', k: INK }), INK),
};
export const SPECIAL_OF: Record<string, string> = {
  octopus: 'octopus', giantsquid: 'squid', glasssquid: 'squid', abyssjelly: 'jelly', turtle: 'turtle', voidray: 'manta',
  boot: 'boot', can: 'can', duck: 'duck', bottle: 'bottle', chest: 'chest',
};
const SPECIAL_TINT: Record<string, Record<string, string>> = {
  glasssquid: { '#9a2a2a': '#7ac0d8', '#d04a4a': '#bfefff' },
};

// ------------------------------------------------------------------ public API

const cache = new Map<string, HTMLCanvasElement[]>();

/** Four swim frames of a species, facing right. */
/**
 * The 4 swim frames of a species. `size` redraws a built fish larger at the same pixel size (more
 * pixels, not bigger ones); hand-grid creatures are doubled from 1.5 up so they keep pace.
 */
export function fishFrames(id: string, size = 1): HTMLCanvasElement[] {
  const key = id + '@' + size;
  let f = cache.get(key);
  if (f) return f;
  const sp = SPECIAL_OF[id];
  if (sp) {
    f = [0, 1, 2, 3].map(i => SPECIAL[sp](i < 2 ? 1 : 4));
    const tint = SPECIAL_TINT[id];
    if (tint) f = f.map(c => recolorLoose(c, tint));
    if (size >= 1.5) f = f.map(c => { const d = canvas(c.width * 2, c.height * 2), x = ctx2d(d); x.drawImage(c, 0, 0, d.width, d.height); return d; });
  } else {
    const def = FISH[id] ?? FISH.mudminnow;
    const k = (n: number | undefined) => (n === undefined ? undefined : Math.max(1, Math.round(n * size)));
    const d = size === 1 ? def : { ...def, len: k(def.len)!, h: k(def.h)!, dorsal: k(def.dorsal), anal: k(def.anal) };
    f = [0, 1, 2, 3].map(i => drawFish(d, (i / 4) * Math.PI * 2));
  }
  cache.set(key, f);
  return f;
}

function recolorLoose(src: HTMLCanvasElement, map: Record<string, string>): HTMLCanvasElement {
  const c = canvas(src.width, src.height), x = ctx2d(c);
  x.drawImage(src, 0, 0);
  const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  const pairs = Object.entries(map).map(([k, v]) => [parseInt(k.slice(1), 16), parseInt(v.slice(1), 16)]);
  for (let i = 0; i < d.length; i += 4) {
    const n = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    for (const [a, b] of pairs) if (n === a) { d[i] = b >> 16; d[i + 1] = (b >> 8) & 255; d[i + 2] = b & 255; }
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** A portrait image for the UI (the first frame on a transparent card, pixel size 1). */
const portraits = new Map<string, string>();
export function fishPortrait(id: string): Promise<string> {
  // One set of portraits per palette (the Limited palette style recolours them by zone).
  const key = `${palette()?.ink ?? ''}:${id}`;
  let p = portraits.get(key);
  if (!p) {
    const s = fishFrames(id)[0];
    const W = 72, H = 42;
    const c = canvas(W, H), x = ctx2d(c);
    // Crop the frame's padding (kept for the tail wag) so small fish get the bigger whole-number scale.
    const d = ctx2d(s).getImageData(0, 0, s.width, s.height).data;
    let x0 = s.width, y0 = s.height, x1 = -1, y1 = -1;
    for (let j = 0; j < s.height; j++) for (let i = 0; i < s.width; i++) if (d[(j * s.width + i) * 4 + 3]) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = s.width - 1; y1 = s.height - 1; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const k = Math.max(1, Math.min(Math.floor((W - 4) / bw), Math.floor((H - 4) / bh)));
    x.drawImage(s, x0, y0, bw, bh, Math.round((W - bw * k) / 2), Math.round((H - bh * k) / 2), bw * k, bh * k);
    p = snapped(c).toDataURL('image/png');
    portraits.set(key, p);
  }
  return Promise.resolve(p);
}

export function drawFishAt(x: Ctx, id: string, X: number, Y: number, frame: number, flip: boolean, scale = 1, size = 1) {
  const s = fishFrames(id, size)[((frame % 4) + 4) % 4];
  const w = s.width * scale, h = s.height * scale;
  const dx = Math.round(X - w / 2), dy = Math.round(Y - h / 2);
  if (!flip) { x.drawImage(s, dx, dy, w, h); return; }
  x.save(); x.translate(dx + w, dy); x.scale(-1, 1); x.drawImage(s, 0, 0, w, h); x.restore();
}
