// Low-poly models of every species, built from the same short descriptions that draw the pixel sprites
// (r2d/fishart.ts), so a new fish there gets a model here for free. The odd creatures and the junk are
// put together by hand. All lie along +x, nose first.
import * as T from 'three';
import { Kit, type V3 } from './kit';
import { FISH, SPECIAL_OF, type FishDef } from '../r2d/fishart';
import { hash, mix, shade } from '../r2d/pix';

/** Metres per sprite pixel: the same size the pixel board shows a leaping catch at. */
const PX = 1.3 / 8;

export interface FishGeo { body: T.BufferGeometry; tail: T.BufferGeometry | null; hinge: number; w: number; h: number }
const cache = new Map<string, FishGeo>();
type Make = () => Kit;
/** `clay` gives the finer, rounder model with hand-placed patches; `mk` makes the kit it is built with, `style` names the result in the cache. */
export function fishGeo(id: string, clay = false, mk: Make = () => new Kit(), style = ''): FishGeo {
  const key = `${style}:${id}`;
  let g = cache.get(key);
  if (!g) { g = SPECIAL_OF[id] ? special(SPECIAL_OF[id], id, mk, clay) : built(FISH[id] ?? FISH.mudminnow, clay, mk, !!style); cache.set(key, g); }
  return g;
}

/** Where a clay koi's patches are pressed on: along the body, down the side, size. */
const KOI = [[0.87, 0.02, 0.26], [0.6, 0.14, 0.36], [0.33, 0.24, 0.27], [0.1, 0.1, 0.2]];

function built(f: FishDef, clay: boolean, mk: Make, patches = clay): FishGeo {
  const k = mk(), t = mk(), s = PX;
  const snout = f.snout === 'sword' ? f.len * 0.28 : f.snout === 'long' ? f.len * 0.12 : 0, tailLen = f.tail === 'none' ? 1 : Math.max(3, f.len * 0.2);
  const x0 = (tailLen - f.len / 2) * s, L = (f.len - snout - tailLen) * s, peak = f.peak ?? 0.6, fin = patches && f.pattern === 'koi' ? '#f4824a' : f.fin ?? shade(f.side, -0.15), acc = f.accent ?? shade(f.back, -0.3);
  const half = (q: number) => {
    const tt = q < peak ? 0.5 * q / peak : 0.5 + 0.5 * (q - peak) / (1 - peak);
    let v = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, tt))), 0.62);
    if (f.snout === 'flat' && q > peak) v = Math.max(v, 0.5);
    if (f.snout === 'shark' && q > 0.85) v *= 1 - (q - 0.85) * 2.4;
    return Math.max(0.08 * f.h, (f.h / 2) * v) * s;
  };
  // The body: rings of corners along its length, each face coloured by height, then by pattern.
  const N0 = Math.max(9, Math.min(18, Math.round(f.len / 2.2))), N = clay ? 54 : N0, K = clay ? 32 : 10, ring = (i: number): V3[] => Array.from({ length: K }, (_, j) => {
    const q = i / N, a = (j / K) * 6.2832 + 0.314, h = half(q);
    return [x0 + q * L, Math.cos(a) * h, Math.sin(a) * h * 0.6];
  });
  const face = (i0: number, y: number, h: number, n0: number, j = 0) => {
    let v = (1 - y / h) / 2, q = (i0 + 0.5) / N, i = i0, n = n0;
    if (clay) {
      // The same pattern, with its edges pushed about by hand.
      q += (Math.sin(v * 9 + q * 5) * 0.5 + Math.sin(v * 17) * 0.3) * 0.03; v += Math.sin(q * 21) * 0.02;
      i = Math.max(0, Math.min(N0 - 1, Math.floor(q * N0))); n = i * 10 + Math.floor(j / 3.2);
    }
    let c = v < 0.3 ? f.back : v < 0.68 ? f.side : f.belly;
    if (v > 0.26 && v < 0.4) c = mix(f.back, f.side, 0.5);
    switch (f.pattern) {
      case 'stripes': if (i % 2 && v < 0.7 && q > 0.12 && q < 0.8) c = acc; break;
      case 'spots': if (hash(n, 3) < 0.2 && v < 0.72) c = acc; break;
      case 'band': case 'line': case 'rainbow': if (v > 0.4 && v < 0.6 && q > 0.06 && q < 0.88) c = acc; break;
      case 'blotch': if (hash(Math.floor(i / 2), Math.round(v * 4)) < 0.4 && v < 0.7) c = acc; break;
      case 'koi': if (patches ? KOI.some(([a, b, r]) => Math.hypot((q - a) * 2.6, v - b) < r) : hash(Math.floor(i / 2) + 4, Math.round(v * 2) + 7) < 0.5 && v < 0.75) c = acc; break;
      case 'glow': if (hash(n, 5) < 0.22 && v > 0.5) c = acc; break;
    }
    return c;
  };
  let n = 0;
  if (clay) {
    const C = Array.from({ length: N + 1 }, (_, i) => { const r = ring(i), h = half(i / N); return r.map((p, j) => face(Math.min(i, N - 1), p[1], h, i * K + j, j)); });
    for (let i = 0; i < N; i++) { const a = ring(i), b = ring(i + 1); for (let j = 0; j < K; j++) { const m = (j + 1) % K; k.quad4([a[j], b[j], b[m], a[m]], [C[i][j], C[i + 1][j], C[i + 1][m], C[i][m]]); } }
  } else for (let i = 0; i < N; i++) {
    const a = ring(i), b = ring(i + 1), h = half((i + 0.5) / N);
    for (let j = 0; j < K; j++) { const m = (j + 1) % K, c = face(i, (a[j][1] + a[m][1]) / 2, h, n++, j); k.quad(a[j], b[j], b[m], a[m], c); }
  }
  const cap = (i: number, dir: number, c: string) => { const r = ring(i), o: V3 = [r[0][0] + dir * half(i / N) * 0.35, 0, 0]; for (let j = 0; j < K; j++) { const m = (j + 1) % K; if (dir > 0) k.tri(r[j], o, r[m], c); else k.tri(r[m], o, r[j], c); } };
  cap(N, 1, f.snout === 'flat' ? shade(f.side, -0.2) : f.side); cap(0, -1, f.side);

  // Fins.
  const X = (q: number) => x0 + q * L, dH = (f.dorsal ?? 2) * s * 1.15, aH = (f.anal ?? 2) * s;
  if (dH > 0) k.flat([[X(0.72), half(0.72) * 0.85], [X(0.6), half(0.6) + dH], [X(0.36), half(0.36) + dH * 0.75], [X(0.28), half(0.28) * 0.8]], fin, 0.07);
  if (aH > 0) k.flat([[X(0.5), -half(0.5) * 0.85], [X(0.26), -half(0.26) - aH], [X(0.2), -half(0.2) * 0.8]], fin, 0.07);
  for (const z of [1, -1]) k.flat([[0, 0], [-f.h * 0.42 * s, -f.h * 0.16 * s], [-f.h * 0.46 * s, -f.h * 0.4 * s], [-f.h * 0.1 * s, -f.h * 0.22 * s]], shade(fin, -0.1), 0.06, [X(0.74), -half(0.74) * 0.15, half(0.74) * 0.56 * z], [-0.6 * z, 0, 0]);
  const R = half(0), H = f.h * s, len = tailLen * s;
  if (f.tail !== 'none') {
    const u = f.tail, w = u === 'moon' ? 0.75 : u === 'fork' ? 0.56 : u === 'fan' ? 0.5 : u === 'round' ? 0.36 : 0.1, notch = u === 'moon' ? 0.7 : u === 'fork' ? 0.5 : u === 'fan' ? 0.12 : 0;
    t.flat(u === 'round' ? [[0.1, R], [-len * 0.4, w * H], [-len, w * H * 0.7], [-len * 1.15, 0], [-len, -w * H * 0.7], [-len * 0.4, -w * H], [0.1, -R]]
      : u === 'point' ? [[0.1, R], [-len * 1.2, 0.02], [0.1, -R]]
        : [[0.1, R], [-len * 0.75, w * H], [-len * 1.1, w * H * 0.95], [-len * (1 - notch), 0], [-len * 1.1, -w * H * 0.95], [-len * 0.75, -w * H], [0.1, -R]], fin, 0.08);
  }
  // Nose, eyes and the rest of the face.
  if (snout) k.add(new T.ConeGeometry(half(1) * 0.75, snout * s * 1.25, 5).rotateZ(-Math.PI / 2), shade(f.back, 0.15), [x0 + L + snout * s * 0.55, half(1) * 0.1, 0]);
  const eq = f.snout === 'flat' ? 0.84 : 0.86, er = (f.bigEye ? 0.13 : 0.085) * Math.sqrt(f.h / 8) + 0.02, eyes = f.eyes ?? 1;
  for (const z of [1, -1]) for (let i = 0; i < Math.ceil(eyes / 2); i++) {
    const q = eq - i * 0.07, y = half(q) * 0.3 * (i % 2 ? -0.4 : 1), zz = half(q) * 0.56 * z;
    if (eyes > 1) { k.ball(er * 1.3, '#ffe04a', [X(q), y, zz]); continue; }
    k.ball(er * 1.5, '#ffffff', [X(q), y, zz * 0.92]); k.ball(er, '#14141e', [X(q) + er * 0.35, y, zz * 1.02 + er * 0.7 * z]);
  }
  if (f.teeth) for (const z of [0.5, 0, -0.5]) k.add(new T.ConeGeometry(0.05, 0.16, 4), '#ffffff', [x0 + L + 0.02, -half(1) * 0.1 - 0.05, half(1) * z], [Math.PI, 0, 0]);
  if (f.whiskers) for (const z of [1, -1]) k.bar([x0 + L, -half(1) * 0.4, half(1) * 0.4 * z], [x0 + L + 0.1, -half(1) - 0.35, half(1) * 1.4 * z], 0.025, 0.01, f.back, 4);
  if (f.spikes) for (let i = 0; i < 26; i++) { const q = 0.15 + hash(i, 1) * 0.7, a = hash(1, i) * 6.28, h = half(q); k.add(new T.ConeGeometry(0.05, 0.28, 4).translate(0, 0.1, 0), shade(f.back, 0.2), [X(q), Math.cos(a) * h, Math.sin(a) * h * 0.6], [a, 0, 0]); }
  if (f.lure) { const y = half(0.8); k.bar([X(0.8), y * 0.8, 0], [X(0.98), y + 0.5, 0], 0.035, 0.02, f.back, 4); k.bar([X(0.98), y + 0.5, 0], [X(1.12), y + 0.42, 0], 0.02, 0.015, f.back, 4); k.ball(0.12, acc === f.back ? '#a0fff0' : f.accent ?? '#8af0ff', [X(1.14), y + 0.4, 0]); }
  return { body: k.geometry(), tail: f.tail === 'none' ? null : t.geometry(), hinge: x0, w: f.len * s, h: H };
}

function special(kind: string, id: string, mk: Make, clay: boolean): FishGeo {
  const k = mk(), R = clay ? 24 : 8;
  const eye = (x: number, y: number, z: number, r = 0.1) => { k.ball(r * 1.4, '#ffffff', [x, y, z]); k.ball(r, '#14141e', [x + r * 0.4, y, z + Math.sign(z) * r * 0.6]); };
  const legs = (n: number, r: number, y: number, len: number, c: string, out = 0.35) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r, b: V3 = [x * (1 + out), y - len * 0.55, z * (1 + out)]; k.bar([x, y, z], b, 0.13, 0.09, c); k.bar(b, [x * (1 + out * 2.6), y - len + (i % 2) * 0.15, z * (1 + out * 2.6)], 0.09, 0.03, c); } };
  switch (kind) {
    case 'octopus': k.ball(0.72, (_x, y) => (y > 0.2 ? '#ee8a78' : '#d86a58'), [0, 0.35, 0], [1, 1.1, 0.95], 1, 0.03); legs(8, 0.5, -0.15, 1, '#c85a4a'); eye(0.3, 0.3, 0.62); eye(-0.2, 0.3, 0.66); break;
    case 'squid': {
      const [a, b] = id === 'glasssquid' ? ['#bfefff', '#7ac0d8'] : ['#d04a4a', '#9a2a2a'], g = id === 'giantsquid' ? 1.35 : 1; k.at(0, 0, 0, 0, g);
      k.add(clay ? new T.CylinderGeometry(0.1, 0.52, 1.7, 24, 8) : new T.ConeGeometry(0.5, 1.7, 8), a, [0, 0.75, 0]); k.flat([[0, 1.6], [0.7, 0.95], [0, 0.75], [-0.7, 0.95]], b, 0.1); k.cyl(0.48, 0.36, 0.6, b, [0, -0.35, 0], [0, 0, 0], 8); legs(7, 0.28, -0.6, 1.2, a, 0.3); eye(0.2, -0.3, 0.42); eye(-0.2, -0.3, 0.42); k.at(); break;
    }
    case 'jelly': k.add(new T.SphereGeometry(0.85, R + 1, clay ? 14 : 5, 0, 6.283, 0, 1.6), (_x, y) => (y > 0.5 ? '#ffa0f0' : '#f060d8'), [0, 0.1, 0]); k.ball(0.4, '#ffd0f8', [0, 0.3, 0], [1, 0.8, 1]); legs(9, 0.6, 0.1, 1.5, '#ff9af0', 0.05); break;
    case 'turtle':
      k.add(new T.SphereGeometry(0.95, R, R / 2, 0, 6.283, 0, 1.57), (_x, _y, _z, f) => (clay || f % 3 ? '#6a8a30' : '#a0b84a'), [0, 0, 0], [0, 0, 0], [1.15, 0.75, 1]); k.cyl(1, 0.85, 0.2, '#d8c880', [0, -0.08, 0], [0, 0, 0], 8);
      if (clay) for (let i = 0; i < 7; i++) { const a = i * 1.047, q = i < 6 ? 0.62 : 0; k.ball(0.3, '#a0b84a', [Math.cos(a) * q * 1.15, i < 6 ? 0.5 : 0.68, Math.sin(a) * q], [1, 0.4, 1], 3); }
      for (const [x, z] of [[0.75, 0.85], [0.75, -0.85], [-0.75, 0.8], [-0.75, -0.8]]) k.ball(0.32, '#8ab060', [x, -0.12, z], [1.3, 0.35, 0.9]);
      k.ball(0.34, '#8ab060', [1.35, 0.15, 0], [1.2, 0.9, 0.9]); eye(1.5, 0.25, 0.25, 0.06); eye(1.5, 0.25, -0.25, 0.06); break;
    case 'manta':
      if (clay) {
        // One ball pressed flat and pulled out into wings that sweep back and droop.
        const g = new T.IcosahedronGeometry(1, 12), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), w = p.getZ(i), q = Math.abs(w), c = Math.sqrt(Math.max(0.02, 1 - q * q)); p.setXYZ(i, x / c * (0.07 + 0.9 * (1 - q) ** 1.5) - q * q * 0.55, y / c * (0.05 + 0.27 * (1 - q) ** 1.6) + 0.22 * Math.sin(q * 2.6) - q * q * 0.12, w * 1.95); }
        k.add(g, (_x, y, z) => { const q = Math.abs(z) / 1.95; return y < 0.22 * Math.sin(q * 2.6) - q * q * 0.12 - 0.01 ? '#c8b4ff' : '#6a48b8'; });
        for (const z of [1, -1]) { k.bar([0.75, 0.02, 0.24 * z], [1.2, 0.02, 0.34 * z], 0.12, 0.07, '#5a3aa0'); eye(0.68, 0.16, 0.42 * z, 0.08); for (const [x, w, r] of [[0.1, 0.5, 0.14], [-0.14, 0.85, 0.11], [-0.28, 0.36, 0.1]]) k.ball(r, '#c4acff', [x, 0.06 + 0.27 * (1 - w / 1.95) ** 1.6 + 0.22 * Math.sin(w / 1.95 * 2.6), w * z], [1, 0.4, 1], 2); }
        k.bar([-0.7, 0.02, 0], [-2.1, 0.1, 0], 0.1, 0.03, '#4a2e8c'); break;
      }
      for (const z of [1, -1]) { k.tri([0.9, 0, 0], [-0.1, 0.28, 0], [0.1, 0.1, 1.9 * z], '#6a48b8').tri([-0.1, 0.28, 0], [-0.9, 0, 0], [0.1, 0.1, 1.9 * z], '#5a3aa0').tri([0.9, 0, 0], [0.1, 0.1, 1.9 * z], [-0.1, -0.2, 0], '#c0a8ff').tri([-0.1, -0.2, 0], [0.1, 0.1, 1.9 * z], [-0.9, 0, 0], '#a890f0'); k.bar([0.8, 0, 0.2 * z], [1.2, 0.05, 0.3 * z], 0.07, 0.03, '#5a3aa0'); }
      k.bar([-0.85, 0, 0], [-2.1, 0.1, 0], 0.06, 0.015, '#2a1a5a'); break;
    case 'boot': k.box(0.62, 1.1, 0.6, '#7a5a3a', [-0.3, 0.35, 0]); k.box(0.72, 0.22, 0.7, '#8f6c48', [-0.3, 0.9, 0]); k.box(1.3, 0.45, 0.62, '#7a5a3a', [0.05, -0.3, 0]); k.box(1.4, 0.16, 0.7, '#3a2a1a', [0.05, -0.58, 0]); for (const y of [0.1, 0.35, 0.6]) k.box(0.06, 0.07, 0.4, '#e8d8b0', [0.03, y, 0]); break;
    case 'can': k.cyl(0.5, 0.5, 1.1, '#d84a3a', [0, 0, 0], [0, 0, 0], 10); for (const y of [0.6, -0.6]) k.cyl(0.46, 0.5, 0.14, '#c0c4cc', [0, y, 0], [0, 0, 0], 10); k.cyl(0.52, 0.52, 0.34, '#f8f0e0', [0, 0, 0], [0, 0, 0], 10); break;
    case 'duck': k.ball(0.62, '#ffd83a', [0, -0.1, 0], [1.25, 0.85, 0.95]); k.ball(0.42, '#ffe25a', [0.5, 0.55, 0]); k.add(new T.ConeGeometry(0.17, 0.4, 5).rotateZ(-1.57), '#ff8a2a', [1, 0.5, 0]); k.add(new T.ConeGeometry(0.25, 0.5, 4).rotateZ(0.9), '#ffd83a', [-0.8, 0.2, 0]); eye(0.72, 0.68, 0.3, 0.07); eye(0.72, 0.68, -0.3, 0.07); break;
    case 'bottle': k.cyl(0.4, 0.42, 1, '#7ad0a0', [0, -0.2, 0], [0, 0, 0], 9); k.cyl(0.16, 0.4, 0.3, '#8adcb0', [0, 0.45, 0], [0, 0, 0], 9); k.cyl(0.15, 0.16, 0.35, '#7ad0a0', [0, 0.75, 0]); k.cyl(0.13, 0.12, 0.25, '#a07a4a', [0, 0.98, 0]); k.cyl(0.44, 0.44, 0.5, '#f0e0b0', [0, -0.2, 0], [0, 0, 0], 9); break;
    default: k.box(1.7, 0.8, 1.1, '#a0602a', [0, -0.2, 0]); k.add(new T.CylinderGeometry(0.55, 0.55, 1.7, 8, 1, false, 0, Math.PI).rotateZ(1.57).rotateX(-1.57), '#b8743a', [0, 0.2, 0]); for (const x of [-0.6, 0.6]) k.box(0.16, 0.84, 1.16, '#ffd040', [x, -0.2, 0]); k.box(0.3, 0.34, 0.12, '#ffd040', [0, 0.1, 0.58]); k.box(1.74, 0.1, 1.14, '#ffd040', [0, 0.2, 0]);
  }
  const body = k.geometry();
  // A ray is flat: bank it, so its wings show instead of its edge.
  if (kind === 'manta') body.rotateX(0.95).scale(1.25, 1.25, 1.25);
  return { body, tail: null, hinge: 0, w: 2, h: 1.6 };
}
