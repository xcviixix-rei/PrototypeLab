import { ENEMIES } from '../data/enemies';
import type { EnemyId, MoveId } from '../data/types';

type Ctx = CanvasRenderingContext2D;

export type Anim = 'idle' | 'run' | 'jump' | 'fall' | 'attack' | 'warn' | 'strike' | 'recover' | 'hurt' | 'stun' | 'air' | 'dash' | 'slam' | 'dead' | 'burn';

/** Until a theme has art for a Phase 3 fighter, it is drawn as this one (DESIGN.md, "New art for Phase 3"). */
export const ART_FALLBACK: Partial<Record<EnemyId, 'player' | EnemyId>> = { monk: 'boxer', mimic: 'player', elite: 'kicker', master: 'conductor', collector: 'tuan' };

export interface FighterPose {
  kind: 'player' | EnemyId;
  x: number; y: number;
  facing: 1 | -1;
  anim: Anim;
  /** Seconds since this animation began (loops for idle and run). */
  t: number;
  /** 0..1 through a timed animation (attack, warn, strike). */
  progress: number;
  move?: MoveId | 'shove' | null;
  /** White flash after a hit, 0..1. */
  flash: number;
  /** Colour of the player's fists (the active move). */
  fist: string;
  alpha: number;
  /** Shield Cop and The Conductor: the shield is up, knocked aside, or just stopped a hit. */
  shield?: 'up' | 'off' | 'block';
}

/** The only thing the game asks of the art. A sprite pack can replace SilhouetteArt without touching sim or game code. */
export interface FighterArt {
  drawFighter(ctx: Ctx, pose: FighterPose): void;
}

interface Rig {
  lean: number;
  legF: [number, number]; legB: [number, number];
  armF: [number, number]; armB: [number, number];
  spin?: number; crouch?: number; dx?: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

function rigFor(p: FighterPose): Rig {
  const t = p.t, pr = p.progress;
  const base: Rig = { lean: 0, legF: [0.22, 0.05], legB: [-0.22, -0.1], armF: [1.0, 2.4], armB: [0.7, 2.2] };
  switch (p.anim) {
    case 'idle': { const b = Math.sin(t * 3.2) * 0.04; return { ...base, lean: b, armF: [1.0 + b, 2.4], armB: [0.7 - b, 2.2] }; }
    case 'run': {
      const ph = t * 14, s = Math.sin(ph), c = Math.cos(ph);
      return { lean: 0.18, legF: [s * 0.95, s * 0.95 - Math.max(0, -c) * 0.9], legB: [-s * 0.95, -s * 0.95 - Math.max(0, c) * 0.9], armF: [-s * 0.9 + 0.4, 1.9], armB: [s * 0.9 + 0.2, 1.9] };
    }
    case 'jump': return { lean: 0.1, legF: [0.9, -0.2], legB: [-0.3, -0.9], armF: [2.3, 2.6], armB: [2.0, 2.3] };
    case 'fall': return { lean: 0.05, legF: [0.45, 0.3], legB: [-0.45, -0.3], armF: [1.7, 1.8], armB: [-1.2, -1.0] };
    case 'burn': return { lean: 0, legF: [0.6, -0.4], legB: [-0.2, -0.9], armF: [3.0, 3.0], armB: [2.8, 2.8] };
    case 'dash': return { lean: 0.95, legF: [1.35, 1.3], legB: [-1.0, -1.2], armF: [-1.3, -1.3], armB: [-1.1, -1.1] };
    case 'slam': return { lean: 0, legF: [0.15, 0.1], legB: [-0.15, -0.1], armF: [3.14, 3.14], armB: [3.0, 3.0], crouch: 0 };
    case 'hurt': return { lean: -0.4, legF: [0.5, 0.4], legB: [-0.5, -0.4], armF: [2.6, 2.4], armB: [2.2, 2.0], dx: -3 };
    case 'stun': { const sw = Math.sin(t * 8) * 0.16; return { lean: sw, legF: [0.2, 0.1], legB: [-0.2, -0.1], armF: [0.35, 0.2], armB: [0.2, 0.1] }; }
    case 'air': { const a = (p.kind === 'player' ? 0 : -p.facing * t * 12); return { lean: 0, legF: [0.7, 0.3], legB: [-0.7, -0.3], armF: [2.4, 2.4], armB: [2.0, 2.0], spin: a }; }
    case 'dead': return { lean: 0, legF: [0.4, 0.3], legB: [-0.4, -0.3], armF: [2.5, 2.5], armB: [2.0, 2.0], spin: -p.facing * Math.PI / 2 * Math.min(1, t * 5) };
    case 'recover': return { lean: 0.22, legF: [0.2, 0.1], legB: [-0.2, -0.1], armF: [0.5, 0.3], armB: [0.3, 0.2] };
    case 'attack': {
      const e = ease(pr * 2.2), back = ease(pr * 6);
      switch (p.move) {
        case 'kick': return { lean: -0.25 * e, legF: [lerp(0.2, 1.5, e), lerp(-0.4, 1.5, e)], legB: [-0.25, -0.15], armF: [-0.3, 0.2], armB: [1.9, 1.9] };
        case 'throw': {
          const sw = ease((pr - 0.3) * 2);
          return { lean: lerp(0.1, 0.4, back) - sw * 0.7, legF: [0.45, 0.4], legB: [-0.4, -0.3], armF: [lerp(1.2, 1.5, back) + sw * 1.5, lerp(1.4, 1.5, back) + sw * 1.5], armB: [lerp(1.0, 1.4, back) + sw * 1.6, lerp(1.2, 1.4, back) + sw * 1.6] };
        }
        case 'shove': return { lean: 0.25 * e, legF: [0.5, 0.3], legB: [-0.4, -0.2], armF: [lerp(0.8, 1.5, e), 1.55], armB: [lerp(0.8, 1.5, e), 1.55] };
        default: return { lean: 0.22 * e, legF: [0.4, 0.2], legB: [-0.3, -0.1], armF: [lerp(-0.6, 1.57, e), lerp(0.4, 1.57, e)], armB: [0.7, 2.3] };
      }
    }
    case 'warn': {
      const sh = Math.sin(t * 50) * 0.04 * pr;
      switch (p.kind) {
        case 'boxer': return { lean: -0.2 * pr, legF: [0.3, 0.2], legB: [-0.3, -0.2], armF: [lerp(1.0, -1.0, ease(pr * 2)) + sh, lerp(2.4, -0.7, ease(pr * 2))], armB: [0.7, 2.2] };
        case 'kicker': return { lean: -0.3 * pr, legF: [lerp(0.2, 1.1, ease(pr * 2)), lerp(0.1, -0.5, ease(pr * 2))], legB: [-0.2, -0.2], armF: [1.0, 2.4], armB: [-0.5, 0.2] };
        default: return { lean: 0.25 * pr + sh, legF: [0.5, 0.3], legB: [-0.5, -0.3], armF: [lerp(1.0, 1.9, ease(pr * 2)), 1.9], armB: [lerp(0.7, 1.7, ease(pr * 2)), 1.7] };
      }
    }
    case 'strike':
      if (p.move && p.kind !== 'boxer') return rigFor({ ...p, anim: 'attack' }); // copying fighters strike the way their copied move does
      switch (p.kind) {
        case 'boxer': return { lean: 0.5, legF: [0.7, 0.5], legB: [-0.6, -0.4], armF: [1.57, 1.57], armB: [0.7, 2.2] };
        case 'kicker': return { lean: -0.4, legF: [1.9, 1.9], legB: [-0.1, -0.1], armF: [-0.5, 0.1], armB: [1.6, 1.6] };
        default: return { lean: 0.45, legF: [0.6, 0.5], legB: [-0.5, -0.4], armF: [1.5, 1.5], armB: [1.4, 1.4] };
      }
  }
  return base;
}

interface Look { shirt: string; pants: string; skin: string; hair: string; glove: string; torsoW: number; legLen: number; scale: number }

function lookFor(p: FighterPose): Look {
  if (p.kind === 'player') return { shirt: '#ece9e1', pants: '#2c3b57', skin: '#e9b98f', hair: '#2a2321', glove: p.fist, torsoW: 12, legLen: 15, scale: 1 };
  const d = ENEMIES[p.kind];
  const skin = p.kind === 'tuan' ? '#d79f78' : '#d9aa82';
  switch (p.kind) {
    case 'boxer': return { shirt: d.color, pants: '#3a1418', skin, hair: '#1b1414', glove: d.color, torsoW: 13, legLen: 15, scale: d.scale };
    case 'kicker': return { shirt: '#fff4c2', pants: d.color, skin, hair: '#2b2412', glove: d.trim, torsoW: 9, legLen: 17, scale: d.scale };
    case 'wrestler': return { shirt: d.color, pants: '#1a2b66', skin, hair: '#120f0d', glove: skin, torsoW: 19, legLen: 14, scale: d.scale };
    case 'chain': return { shirt: d.color, pants: '#1b2a30', skin, hair: '#12301f', glove: d.trim, torsoW: 13, legLen: 15, scale: d.scale };
    case 'knifer': return { shirt: '#2a1450', pants: '#1a1030', skin, hair: d.color, glove: d.trim, torsoW: 10, legLen: 16, scale: d.scale };
    case 'twinc': case 'twink': return { shirt: '#14141c', pants: d.color, skin, hair: '#0b0a14', glove: d.trim, torsoW: 12, legLen: 16, scale: d.scale };
    case 'shield': return { shirt: '#8fa3b8', pants: '#3a4658', skin: '#c9ced6', hair: '#222a3a', glove: '#e3edf7', torsoW: 16, legLen: 15, scale: d.scale };
    case 'bomber': return { shirt: d.color, pants: '#3a1c08', skin, hair: '#1a1008', glove: d.trim, torsoW: 14, legLen: 15, scale: d.scale };
    case 'conductor': return { shirt: '#243a9a', pants: '#0f1a4a', skin, hair: '#0b0d1e', glove: '#ffd25a', torsoW: 20, legLen: 15, scale: d.scale };
    case 'shield': return { shirt: '#8fa3b8', pants: '#3a4658', skin: '#c9ced6', hair: '#222a3a', glove: '#e3edf7', torsoW: 16, legLen: 15, scale: d.scale };
    case 'bomber': return { shirt: d.color, pants: '#3a1c08', skin, hair: '#1a1008', glove: d.trim, torsoW: 14, legLen: 15, scale: d.scale };
    case 'conductor': return { shirt: '#243a9a', pants: '#0f1a4a', skin, hair: '#0b0d1e', glove: '#ffd25a', torsoW: 20, legLen: 15, scale: d.scale };
    case 'monk': return { shirt: d.color, pants: d.trim, skin, hair: skin, glove: skin, torsoW: 14, legLen: 15, scale: d.scale };
    case 'mimic': return { shirt: '#aab7cc', pants: '#56627a', skin: '#c9d3e4', hair: '#e6edf8', glove: '#e6edf8', torsoW: 12, legLen: 15, scale: d.scale };
    case 'elite': return { shirt: '#5b5b6e', pants: '#25252f', skin, hair: '#14141c', glove: d.trim, torsoW: 15, legLen: 16, scale: d.scale };
    case 'collector': return { shirt: '#3a2a4a', pants: '#171021', skin, hair: '#d8d8e6', glove: d.trim, torsoW: 21, legLen: 14, scale: d.scale };
    case 'master': return { shirt: d.color, pants: '#2a1410', skin, hair: '#f1efe6', glove: skin, torsoW: 17, legLen: 15, scale: d.scale };
    default: return { shirt: d.color, pants: '#17234f', skin, hair: '#120f0d', glove: skin, torsoW: 20, legLen: 14, scale: d.scale };
  }
}

const OUT = '#0b0d16';

export class SilhouetteArt implements FighterArt {
  drawFighter(c: Ctx, p: FighterPose): void {
    const look = lookFor(p), rig = rigFor(p);
    const s = look.scale;
    c.save();
    c.globalAlpha = p.alpha * (p.anim === 'dead' ? Math.max(0, 1 - p.t * 2.2) : 1);
    c.translate(p.x + (rig.dx ?? 0) * p.facing, p.y);
    if (p.kind !== 'player' && p.anim === 'warn') c.translate(Math.sin(p.t * 55) * 1.2 * p.progress * p.facing, 0);
    // ground shadow
    if (p.anim !== 'dead') { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(0, 0, 18 * s, 4.5, 0, 0, 7); c.fill(); }
    c.scale(s, s);
    const legL = look.legLen, hipY = -(legL * 2 + 1);
    if (rig.spin) { c.translate(0, hipY / 2 - 8); c.rotate(rig.spin * p.facing); c.translate(0, -hipY / 2 + 8); }
    const f = p.facing;
    const hip = { x: 0, y: hipY };
    const tl = 24;
    const sh = { x: hip.x + Math.sin(rig.lean) * tl * f, y: hip.y - Math.cos(rig.lean) * tl };
    const flash = p.flash > 0;
    const col = (v: string) => (flash ? '#ffffff' : v);

    const limb = (x: number, y: number, a: number, len: number, w: number, color: string) => {
      const ex = x + Math.sin(a) * len * f, ey = y + Math.cos(a) * len;
      c.lineCap = 'round';
      c.strokeStyle = OUT; c.lineWidth = w + 3.4; c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      c.strokeStyle = col(color); c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      return { x: ex, y: ey };
    };
    const leg = (a: [number, number], color: string, shoe: string) => {
      const k = limb(hip.x, hip.y, a[0], legL, 8.5, color);
      const e = limb(k.x, k.y, a[1], legL, 7.5, color);
      c.fillStyle = OUT; c.beginPath(); c.ellipse(e.x + f * 3, e.y, 7.4, 4.6, 0, 0, 7); c.fill();
      c.fillStyle = col(shoe); c.beginPath(); c.ellipse(e.x + f * 3, e.y, 5.4, 3.0, 0, 0, 7); c.fill();
    };
    const arm = (a: [number, number], w: number, fistR: number, sleeve: string) => {
      const sx = sh.x, sy = sh.y + 2;
      const e = limb(sx, sy, a[0], 12, w, sleeve);
      const h = limb(e.x, e.y, a[1], 12, w - 1.2, look.skin);
      c.fillStyle = OUT; c.beginPath(); c.arc(h.x, h.y, fistR + 1.7, 0, 7); c.fill();
      c.fillStyle = col(look.glove); c.beginPath(); c.arc(h.x, h.y, fistR, 0, 7); c.fill();
    };

    const shoe = p.kind === 'player' ? '#d7332b' : '#15161d';
    const aw = p.kind === 'tuan' || p.kind === 'wrestler' ? 7.5 : 6;
    const fr = p.kind === 'boxer' ? 7.4 : p.kind === 'player' ? 5.6 : p.kind === 'wrestler' || p.kind === 'tuan' ? 6.2 : 5.2;
    arm(rig.armB, aw, fr, look.shirt === '#ece9e1' ? '#c9c5ba' : look.skin);
    leg(rig.legB, look.pants, shoe);
    // torso
    c.lineCap = 'round';
    c.strokeStyle = OUT; c.lineWidth = look.torsoW + 3.4; c.beginPath(); c.moveTo(hip.x, hip.y); c.lineTo(sh.x, sh.y); c.stroke();
    c.strokeStyle = col(look.shirt); c.lineWidth = look.torsoW; c.beginPath(); c.moveTo(hip.x, hip.y); c.lineTo(sh.x, sh.y); c.stroke();
    // belt / trim
    c.strokeStyle = col(p.kind === 'tuan' ? '#ffd25a' : p.kind === 'player' ? '#8a5a2b' : look.pants); c.lineWidth = look.torsoW * 0.9;
    c.beginPath(); c.moveTo(hip.x - Math.sin(rig.lean) * 2 * f, hip.y + 3); c.lineTo(hip.x + Math.sin(rig.lean) * 4 * f, hip.y - 2.2); c.stroke();
    if (p.kind === 'player') { // parcel on the back
      c.save(); c.translate(sh.x - f * 8.5, sh.y + 11); c.rotate(rig.lean * f);
      c.fillStyle = OUT; c.fillRect(-7.5, -10.5, 15, 21); c.fillStyle = col('#b9824a'); c.fillRect(-6, -9, 12, 18);
      c.fillStyle = col('#8f5d2f'); c.fillRect(-6, -2, 12, 3); c.restore();
    }
    leg(rig.legF, look.pants, shoe);
    // head
    const headR = p.kind === 'kicker' ? 8.4 : p.kind === 'tuan' ? 10 : 9.2;
    const hx = sh.x + Math.sin(rig.lean) * 8 * f, hy = sh.y - Math.cos(rig.lean) * 8 - 3;
    c.fillStyle = OUT; c.beginPath(); c.arc(hx, hy, headR + 1.8, 0, 7); c.fill();
    c.fillStyle = col(look.skin); c.beginPath(); c.arc(hx, hy, headR, 0, 7); c.fill();
    // hair / headgear: the silhouette tells enemies apart
    c.fillStyle = col(look.hair);
    if (p.kind === 'player') {
      c.beginPath(); c.arc(hx, hy - 1, headR + 0.6, Math.PI, 0); c.fill();
      c.fillStyle = col('#d7332b'); c.beginPath(); c.arc(hx, hy - 2, headR + 0.8, Math.PI * 1.02, Math.PI * 1.98); c.fill();
      c.fillRect(hx + (f > 0 ? 3 : -13), hy - 3, 10, 3);
    } else if (p.kind === 'boxer') {
      c.beginPath(); c.arc(hx, hy - 1.5, headR, Math.PI, 0); c.fill();
      c.fillStyle = col('#ffffff'); c.fillRect(hx - headR, hy - 4, headR * 2, 2.6);
    } else if (p.kind === 'kicker') {
      for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(hx + i * 3.6 - 2.4, hy - headR + 1.5); c.lineTo(hx + i * 3.6, hy - headR - 8 + Math.abs(i)); c.lineTo(hx + i * 3.6 + 2.4, hy - headR + 1.5); c.fill(); }
      c.fillStyle = col('#ffffff'); c.fillRect(hx - headR, hy - 3.6, headR * 2, 3);
      c.fillStyle = col('#ef4b52'); c.fillRect(hx - f * headR - (f > 0 ? 6 : 0), hy - 3.6, 6, 3);
    } else if (p.kind === 'wrestler') {
      c.fillStyle = col('#2a1d12'); c.fillRect(hx + f * 1 - 7, hy + 3, 14, 4); // moustache
    } else if (p.kind === 'monk' || p.kind === 'mimic') {
      c.fillStyle = col(p.kind === 'monk' ? '#b8b19a' : '#e6edf8'); c.fillRect(hx - headR, hy - 4, headR * 2, 2.6);
    } else if (p.kind === 'elite') {
      c.fillStyle = col('#ffd25a'); c.fillRect(hx - headR, hy - 4, headR * 2, 3);
    } else if (p.kind === 'master') {
      c.fillStyle = col('#f1efe6'); c.beginPath(); c.arc(hx, hy - 1.5, headR, Math.PI, 0); c.fill(); c.fillRect(hx + f * 1 - 7, hy + 3, 14, 11);
    } else if (p.kind === 'chain' || p.kind === 'knifer' || p.kind === 'twinc' || p.kind === 'twink') {
      c.beginPath(); c.arc(hx, hy - 1.5, headR + 0.6, Math.PI, 0); c.fill();
      c.fillStyle = col(ENEMIES[p.kind].color); c.fillRect(hx - headR, hy - 4, headR * 2, 2.6);
    } else {
      c.fillStyle = col('#2a1d12'); c.fillRect(hx + f * 1 - 8, hy + 3, 16, 4.5);
      c.fillStyle = col('#ffd25a'); c.beginPath();
      c.moveTo(hx - 10, hy - headR + 1); c.lineTo(hx - 10, hy - headR - 9); c.lineTo(hx - 5, hy - headR - 3); c.lineTo(hx, hy - headR - 11);
      c.lineTo(hx + 5, hy - headR - 3); c.lineTo(hx + 10, hy - headR - 9); c.lineTo(hx + 10, hy - headR + 1); c.closePath(); c.fill();
    }
    // eye
    c.fillStyle = OUT; c.beginPath(); c.arc(hx + f * 4, hy - 0.6, 1.5, 0, 7); c.fill();
    if (p.kind === 'wrestler' || p.kind === 'tuan') { c.fillRect(hx + f * 1, hy - 4, 7 * f > 0 ? 7 : -7, 1.6); }
    arm(rig.armF, aw, fr, look.shirt === '#ece9e1' ? '#ece9e1' : look.skin);
    if (p.anim === 'stun') {
      c.fillStyle = '#ffe14a';
      for (let i = 0; i < 3; i++) { const a = p.t * 6 + i * 2.1; c.beginPath(); c.arc(hx + Math.cos(a) * 13, hy - headR - 7 + Math.sin(a) * 3.5, 2.4, 0, 7); c.fill(); }
    }
    c.restore();
  }
}
