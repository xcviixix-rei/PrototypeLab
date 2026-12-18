import { H, W } from '../data/tuning';
import type { Level } from '../data/types';
import type { Ctx } from './theme';

/**
 * Light and air for every district, drawn the same way in every art theme (it only tints and adds a few dark or soft shapes):
 * a cached colour wash with a vignette, a handful of drifting specks, and foreground silhouettes that slide past faster than the
 * scenery. Nothing here touches the sim; with Reduce motion the specks and silhouettes hold still.
 */

interface Look { top: string; mid: string; glow: string | null; glowAt: [number, number, number]; speck: string; kind: 'mote' | 'wind' | 'spark' | 'petal' | 'ember' }

const LOOKS: Record<string, Look> = {
  D1: { top: 'rgba(255,150,70,0.10)', mid: 'rgba(40,10,50,0.10)', glow: 'rgba(255,190,110,0.20)', glowAt: [150, 70, 330], speck: 'rgba(255,230,190,0.55)', kind: 'mote' },
  D2: { top: 'rgba(110,130,255,0.13)', mid: 'rgba(30,20,70,0.08)', glow: 'rgba(255,170,150,0.14)', glowAt: [800, 90, 360], speck: 'rgba(220,230,255,0.45)', kind: 'wind' },
  D3: { top: 'rgba(60,200,190,0.10)', mid: 'rgba(0,30,40,0.12)', glow: 'rgba(190,255,230,0.12)', glowAt: [480, 40, 420], speck: 'rgba(255,190,90,0.85)', kind: 'spark' },
  D4: { top: 'rgba(255,170,60,0.12)', mid: 'rgba(60,20,10,0.12)', glow: 'rgba(255,200,110,0.22)', glowAt: [480, 60, 380], speck: 'rgba(255,170,190,0.85)', kind: 'petal' },
  D5: { top: 'rgba(90,200,255,0.12)', mid: 'rgba(10,20,50,0.16)', glow: 'rgba(170,230,255,0.16)', glowAt: [480, 30, 440], speck: 'rgba(255,160,90,0.8)', kind: 'ember' },
};

const washes = new Map<string, HTMLCanvasElement>();
/** The colour wash of one district: light from above, a soft pool of light, a darker floor edge and side vignette. Built once. */
function wash(d: string): HTMLCanvasElement {
  let cv = washes.get(d);
  if (cv) return cv;
  const lk = LOOKS[d] ?? LOOKS.D1;
  cv = document.createElement('canvas'); cv.width = 480; cv.height = 270; // half size: it is soft anyway
  const c = cv.getContext('2d')!;
  c.scale(0.5, 0.5);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, lk.top); g.addColorStop(0.55, lk.mid); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (lk.glow) {
    const [gx, gy, gr] = lk.glowAt;
    const r = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    r.addColorStop(0, lk.glow); r.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = r; c.fillRect(0, 0, W, H);
  }
  const v = c.createRadialGradient(W / 2, H * 0.5, H * 0.45, W / 2, H * 0.5, W * 0.62);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(4,2,10,0.38)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  const f = c.createLinearGradient(0, H - 120, 0, H);
  f.addColorStop(0, 'rgba(4,2,10,0)'); f.addColorStop(1, 'rgba(4,2,10,0.4)');
  c.fillStyle = f; c.fillRect(0, H - 120, W, 120);
  washes.set(d, cv);
  return cv;
}

/** A cheap deterministic number in 0..1 for the n-th speck. */
const rnd = (n: number, salt: number): number => { const v = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453; return v - Math.floor(v); };

const N_SPECKS = 16;

/** Behind the fighters: the colour wash and the drifting specks. */
export function drawAtmosphere(c: Ctx, lv: Level, cam: number, clock: number, motion: number): void {
  const lk = LOOKS[lv.district] ?? LOOKS.D1;
  c.drawImage(wash(lv.district), 0, 0, W, H);
  const t = clock * motion;
  c.fillStyle = lk.speck; c.strokeStyle = lk.speck;
  for (let i = 0; i < N_SPECKS; i++) {
    const a = rnd(i, 1), b = rnd(i, 2), s = rnd(i, 3);
    switch (lk.kind) {
      case 'mote': { // dust in the lamp light
        const x = ((a * W + t * (6 + 10 * s) - cam * 0.5) % W + W) % W, y = 60 + b * 330 + Math.sin(t * 0.6 + i) * 8;
        c.globalAlpha = 0.25 + 0.3 * s; c.fillRect(Math.round(x), Math.round(y), 2, 2); break;
      }
      case 'wind': { // streaks of wind across the roofs
        const x = (((a * W - t * (90 + 140 * s) - cam * 0.8) % (W + 160)) + (W + 160)) % (W + 160) - 80, y = 40 + b * 360;
        c.globalAlpha = 0.18 + 0.2 * s; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40 + 50 * s, y + 2); c.stroke(); break;
      }
      case 'spark': { // sparks off the wheels, blown back along the train
        const x = (((a * W - t * (260 + 200 * s) - cam * 1.1) % W) + W) % W, y = 250 + b * 190 - ((t * 40 * s) % 40);
        c.globalAlpha = 0.5 * s + 0.2; c.fillRect(Math.round(x), Math.round(y), 3, 2); break;
      }
      case 'petal': { // petals that sway as they fall
        const fall = (t * (22 + 30 * s) + b * H) % (H + 40), x = ((a * W + Math.sin(t * 1.3 + i) * 26 - cam * 0.6) % W + W) % W;
        c.globalAlpha = 0.5 + 0.3 * s; c.beginPath(); c.ellipse(x, fall - 20, 3.4, 2, t * 2 + i, 0, 7); c.fill(); break;
      }
      case 'ember': { // embers rising
        const rise = H - ((t * (18 + 30 * s) + b * H) % (H + 30)), x = ((a * W + Math.sin(t * 0.9 + i * 2) * 14 - cam * 0.5) % W + W) % W;
        c.globalAlpha = 0.45 + 0.4 * s; c.fillRect(Math.round(x), Math.round(rise), 2, 2); break;
      }
    }
  }
  c.globalAlpha = 1;
}

const INK = 'rgba(6,4,12,0.88)';
/**
 * In front of the fighters: dark shapes along the very top and bottom of the picture (never over the fighting space) that
 * slide past 40% faster than the scenery, so the room has depth. Each district has its own props.
 */
export function drawForeground(c: Ctx, lv: Level, cam: number, clock: number, motion: number): void {
  const par = 1.4, span = 520, t = clock * motion;
  const first = Math.floor((cam * par) / span) - 1;
  c.fillStyle = INK; c.strokeStyle = INK;
  for (let k = first; k <= first + Math.ceil(W / span) + 2; k++) {
    const wx = k * span + rnd(k, 5) * 240, x = wx - cam * par;
    if (x < -120 || x > W + 120) continue;
    const v = rnd(k, 6);
    switch (lv.district) {
      case 'D1': // crates and bags on the near kerb, a pipe hanging from the top
        if (v < 0.55) { c.fillRect(x, H - 34, 46, 34); c.fillRect(x + 50, H - 22, 30, 22); c.beginPath(); c.arc(x + 20, H - 36, 14, Math.PI, 0); c.fill(); }
        else { c.fillRect(x, 0, 7, 26 + 14 * rnd(k, 7)); c.fillRect(x - 10, 0, 28, 8); }
        break;
      case 'D2': // aerials and a washing line
        if (v < 0.5) { c.fillRect(x, H - 60, 4, 60); c.fillRect(x - 14, H - 50, 32, 3); c.fillRect(x - 9, H - 42, 22, 3); c.fillRect(x - 5, H - 58, 14, 3); }
        else { c.lineWidth = 2; c.beginPath(); c.moveTo(x - 60, 0); c.quadraticCurveTo(x + 40, 30 + Math.sin(t * 0.8 + k) * 2, x + 140, 0); c.stroke(); }
        break;
      case 'D3': // window posts and hanging straps
        if (v < 0.5) { c.fillRect(x, 0, 12, 22); c.fillRect(x - 4, 22, 20, 5); }
        else { c.lineWidth = 3; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + Math.sin(t * 1.4 + k) * 4, 34); c.stroke(); c.beginPath(); c.arc(x + Math.sin(t * 1.4 + k) * 4, 40, 8, 0, 7); c.lineWidth = 3; c.stroke(); }
        break;
      case 'D4': { // paper lanterns from the beams, each with a warm glow
        const sw = Math.sin(t * 0.9 + k) * 3, lx = x + sw, ly = 34;
        c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.lineTo(lx, ly - 14); c.stroke();
        const g = c.createRadialGradient(lx, ly, 2, lx, ly, 46); g.addColorStop(0, 'rgba(255,190,90,0.38)'); g.addColorStop(1, 'rgba(255,190,90,0)');
        c.save(); c.fillStyle = g; c.fillRect(lx - 46, ly - 46, 92, 92); c.restore();
        c.beginPath(); c.ellipse(lx, ly, 10, 14, 0, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,170,70,0.55)'; c.beginPath(); c.ellipse(lx, ly, 6.5, 10, 0, 0, 7); c.fill(); c.fillStyle = INK;
        break;
      }
      default: // D5: stone pillars and a hanging chain
        if (v < 0.5) { c.fillRect(x, H - 80, 22, 80); c.fillRect(x - 6, H - 80, 34, 8); }
        else { c.lineWidth = 3; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + Math.sin(t * 0.7 + k) * 3, 56); c.stroke(); c.setLineDash([]); }
    }
  }
}
