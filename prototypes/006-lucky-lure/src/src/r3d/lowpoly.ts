// The "Low-poly 3D" art style (GDD §11.6): a faceted toy world that runs past every edge of the screen.
// Scenery, people and fish are modelled in code (kit.ts, fish3d.ts).
import * as T from 'three';
import { World3D, type Env, type Figure, type FishModel, type ViewOpts } from './world';
import { Kit, type V3 } from './kit';
import { fishGeo, type FishGeo } from './fish3d';
import { col } from './batch';
import { waterEdge } from '../r2d/board';
import { hash } from '../r2d/pix';
import { BOULDERS, COLUMNS, FALLS, TERRACES } from '../r2d/places';
import type { ZoneId } from '../data/species';

export const ENV: Record<ZoneId, Env> = {
  pond: { bg: '#bfe3d8', fog: [14, 70], hemi: ['#dcecff', '#a8a070', 2], sun: ['#ffe6bc', 3.1], water: ['#6fdcd4', '#35a8c4', '#1f80b0', '#17649a'], glint: '#d8fcff', alpha: 0.86, bed: '#17607c', foam: '#f6ffff', shadow: '#0a3a58', shadowA: 0.6, line: '#fffaf0' },
  river: { bg: '#f6d8b4', fog: [14, 74], hemi: ['#e4ecff', '#b88858', 1.9], sun: ['#ffd49c', 3.3], water: ['#8ce8e0', '#3cacc0', '#1f809c', '#176480'], glint: '#f0ffff', alpha: 0.88, bed: '#154c64', foam: '#ffffff', shadow: '#0c384c', shadowA: 0.62, line: '#fffaf0' },
  sea: { bg: '#a4e4f0', fog: [14, 80], hemi: ['#e0f2ff', '#8ab8a8', 2], sun: ['#fff0cc', 3.3], water: ['#6ce8dc', '#1cb4d0', '#0c86bc', '#0a60a0'], glint: '#e4ffff', alpha: 0.93, bed: '#0a3c68', foam: '#ffffff', shadow: '#06345c', shadowA: 0.62, line: '#fffaf0' },
  deep: { bg: '#16305a', fog: [10, 70], hemi: ['#a8c8ff', '#4a6490', 1.7], sun: ['#c0d8ff', 1.7], water: ['#3c94b8', '#1c5c8c', '#123e6c', '#0c2c54'], glint: '#8ad8ff', alpha: 1, bed: '#040a18', foam: '#8adcff', shadow: '#020812', shadowA: 0.7, line: '#b8d0e8' },
  abyss: { bg: '#1c0c38', fog: [6, 52], hemi: ['#c8a8ff', '#4a2868', 1.7], sun: ['#dcc0ff', 1.7], water: ['#7a48c8', '#5c34a0', '#42247c', '#2c1658'], glint: '#ff9af0', alpha: 1, bed: '#05020c', foam: '#ff9af0', shadow: '#04010a', shadowA: 0.75, line: '#d8c0f0' },
};
const GREENS: Record<string, string[][]> = {
  pond: [['#6fb04a', '#82c255', '#5fa144'], ['#9cc84a', '#b2d95c', '#86b640'], ['#f5a3b8', '#fbc0cc', '#ee8aa6'], ['#58a04c', '#6ab45a', '#4a8e42']],
  river: [['#ee8430', '#ffa840', '#d06424'], ['#ecbc38', '#ffd850', '#cc9a2c'], ['#dc4a2c', '#f46c40', '#b83226'], ['#e06a2c', '#f48c3c', '#c04c24']],
};
const step = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (x: number, z: number) => 0.5 + 0.25 * Math.sin(x * 0.31 + z * 0.17) + 0.25 * Math.sin(z * 0.37 - x * 0.13 + 1);

export interface Person { shirt: string; pants: string; hat: 'straw' | 'cap' | 'captain' | 'hood'; hatC: string; band: string; beard: string | null; skin: string; k: number }
export const PEOPLE: Record<string, Person> = {
  angler: { shirt: '#f4ecd8', pants: '#3f78a8', hat: 'straw', hatC: '#eec46a', band: '#d8503a', beard: '#e8e4dc', skin: '#f0b890', k: 1 },
  nephew: { shirt: '#ffd04a', pants: '#4a7a50', hat: 'cap', hatC: '#e0523c', band: '#fff6e0', beard: null, skin: '#f4c09a', k: 0.84 },
  oldsalt: { shirt: '#2f4468', pants: '#39404e', hat: 'captain', hatC: '#f4f4f0', band: '#1f2c48', beard: '#f4f4f0', skin: '#e0a07a', k: 1.04 },
  diver: { shirt: '#e8843a', pants: '#8a5030', hat: 'hood', hatC: '#f0945a', band: '#fff0dc', beard: null, skin: '#f0b890', k: 0.96 },
};

export class LowPoly extends World3D {
  protected px = 0;
  protected solid: T.Material = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide });
  protected lit: T.Material = new T.MeshBasicMaterial({ vertexColors: true });
  protected white = new T.MeshBasicMaterial({ color: '#ffffff' });
  protected halo: T.Texture;
  protected buoys: T.Object3D[] = [];
  protected pads: T.Object3D[] = [];

  constructor(c: HTMLCanvasElement, view: ViewOpts = { fov: 30, pitch: 0.74, yaw: 0.14, tilt: 0.35, wave: 0.07, top: 0.72 }, chip: T.BufferGeometry = new T.OctahedronGeometry(0.75)) {
    super(c, view, 0, chip);
    const h = document.createElement('canvas'); h.width = h.height = 128;
    const x = h.getContext('2d')!, g = x.createRadialGradient(64, 64, 10, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.5, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    this.halo = new T.CanvasTexture(h);
  }

  /** The model builder: clay.ts swaps in one that rounds and dents every shape. */
  protected kit(): Kit { return new Kit(); }
  protected fishGeo(id: string): FishGeo { return fishGeo(id); }

  protected deck() { return { pond: 0.8, river: 0.8, sea: 0.5, deep: 0.62, abyss: 0.9 }[this.zone]; }

  // ------------------------------------------------------------------ scenery

  protected build(id: ZoneId): Env {
    this.buoys = []; this.pads = []; this.wheel = null;
    const k = this.kit(), glow = this.kit();
    if (id === 'abyss') this.temple(k, glow);
    else { this.land(id, k); if (id === 'sea') { this.lagoon(k); this.boat(k); } else if (id === 'deep') this.fjord(k); else if (id === 'river') { this.gorge(k); this.raft(k); } else this.pier(k); }
    if (this.dark) this.lamps(id, k);
    this.set.add(k.mesh(this.solid), glow.mesh(this.lit, false));
    return this.mood3d(id);
  }

  protected mood3d(id: ZoneId): Env { return ENV[id]; }

  protected ground(id: ZoneId, x: number, z: number) {
    const e = waterEdge(id, x, z);
    // Beaches rise slowly, ice stands up straight and climbs into peaks inland.
    if (id === 'sea') return -2 + step(0.8, 1.02, e) * 2.25 + step(1.02, 1.3, e) * 0.9;
    if (id === 'deep') { const m = Math.max(0, e - 1.25); return -1.7 + step(0.955, 1.01, e) * 2.3 + (z < 2 ? Math.min(13, m * 7) * (0.35 + 1.1 * bump(x * 1.5, z * 1.5)) : 0); }
    // The gorge: a low bank, then sheer rock up to the wooded rim, with a notch where the fall comes over.
    if (id === 'river') { const up = z < -21.6 ? 1 : 0, notch = x > FALLS.x0 && x < FALLS.x1 ? 1.2 : 0; return -1.7 + step(0.93, 1.02, e) * 2.3 + up * (2.9 + 0.9 * bump(x * 1.3, z * 1.3) + Math.max(0, -26 - z) * 0.35 - notch * 0.7) + (z > -21.6 && z < -4 ? step(1.25, 2.2, e) * 2 * bump(x, z) : 0); }
    const t = step(0.915, 1.035, e), far = step(1.2, 2.4, e);
    return -1.7 * (1 - t) + t * 0.5 + far * bump(x, z) * (z < -10 ? 2.6 : 0.5);
  }

  protected land(id: ZoneId, k: Kit) {
    const river = id === 'river', sea = id === 'sea', ice = id === 'deep', cell = 1.1, nx = 124, nz = 68, X0 = -nx * cell / 2, Z0 = -58;
    const grass = sea ? ['#fbe6b4', '#f4dca6', '#ffedc0', '#f0d49a'] : ice ? ['#e4eefc', '#d6e4f8', '#f2f8ff', '#cadcf4'] : river ? ['#d89a40', '#cc8a38', '#e4a84c', '#c87c34'] : ['#8fc653', '#86be4d', '#98cd5c', '#7eb548'], sand = sea ? ['#f0d8a0', '#e8cc92'] : ice ? ['#a8d0f0', '#8cbce4'] : river ? ['#b0a898', '#9c9488'] : ['#ecd196', '#e2c488'], under = sea ? ['#e0cc9c', '#d0bc90'] : ice ? ['#5c98cc', '#4c84bc'] : river ? ['#5a9a9c', '#4c8a90'] : ['#4aa4a4', '#3e9498'];
    const P: V3[][] = [];
    for (let j = 0; j <= nz; j++) { P[j] = []; for (let i = 0; i <= nx; i++) { const x = X0 + (i + (hash(i, j) - 0.5) * 0.5) * cell, z = Z0 + (j + (hash(j, i + 9) - 0.5) * 0.5) * cell; P[j][i] = [x, this.ground(id, x, z) + (hash(i + 3, j + 5) - 0.5) * 0.16, z]; } }
    const tri = (a: V3, b: V3, c: V3) => {
      const x = (a[0] + b[0] + c[0]) / 3, z = (a[2] + b[2] + c[2]) / 3, e = waterEdge(id, x, z), h = hash(x * 9, z * 7);
      // Bare rock shows where the peaks are steep.
      if (ice && e > 1.3 && Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]) > 1.15) { k.tri(a, b, c, h > 0.5 ? '#6a84ac' : '#7c96bc'); return; }
      if (river && Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]) > 1.7) { k.tri(a, b, c, ['#b4c0ba', '#a2aea8', '#c2ccc4', '#94a09c'][Math.floor(h * 4)]); return; }
      k.tri(a, b, c, e > 1.07 ? grass[Math.floor(h * 4)] : e > 0.94 ? sand[h > 0.5 ? 1 : 0] : under[h > 0.5 ? 1 : 0]);
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = P[j][i], b = P[j][i + 1], c = P[j + 1][i], d = P[j + 1][i + 1];
      if ((i + j) % 2) { tri(a, c, b); tri(b, c, d); } else { tri(a, c, d); tri(a, d, b); }
    }
    if (sea || ice) return;
    // Trees keep clear of the pier, and only low things grow on the near bank where they would hide water.
    const put: [number, number, number][] = [], free = (x: number, z: number, r: number) => { if (put.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + r)) return false; put.push([x, z, r]); return true; };
    for (let i = 0; i < 1500; i++) {
      const x = (hash(i, 21) - 0.5) * 92, z = -50 + hash(21, i) * 60, e = waterEdge(id, x, z), r = hash(i, 27);
      if (e < 1.12 || (z > -3 && Math.abs(x) < 6.5)) continue;
      if (river && ((z > -22.9 && z < -18.6 && x < 15) || (z < -19 && x > FALLS.x0 - 2.4 && x < FALLS.x1 + 2.4) || Math.hypot(x - 20, z + 18) < 4.6 || Math.hypot(x + 17.8, z + 18.2) < 2.6)) continue;
      const y = this.ground(id, x, z) - 0.06, near = z > -3 && Math.abs(x) < 24, s = 0.85 + hash(i, 5) * 0.5;
      if (r < 0.42 && !near && e > 1.2) { if (free(x, z, 1.55 * s)) (hash(i, 8) < (river ? 0.14 : 0.36) ? this.pine : this.tree).call(this, k, x, y, z, s * 1.75, GREENS[id][Math.floor(hash(i, 9) * 4)], i); }
      else if (r < 0.52) { if (free(x, z, 0.8)) { k.at(x, y, z, r * 50, s * 1.5); k.ball(0.5, GREENS[id][3][1], [0, 0.28, 0], 1, 1, 0.05).ball(0.36, GREENS[id][3][0], [0.45, 0.18, 0.1], 1, 1, 0.04); } }
      else if (r < 0.58) { if (free(x, z, 0.9)) { k.at(x, y, z, r * 70, s * 1.4); k.ball(0.55, '#9aa4ac', [0, 0.18, 0], [1, 0.72, 1], 0, 0.1); if (r < 0.55) k.ball(0.3, '#b4bcc2', [0.6, 0.08, 0.2], [1, 0.8, 1], 0, 0.06); } }
      else if (r < 0.8) { k.at(x, y, z, r * 90, 1.5); for (let q = 0; q < 3; q++) k.add(new T.ConeGeometry(0.045, 0.45, 3), river ? '#a8983c' : '#6fa83e', [(q - 1) * 0.12, 0.2, (q % 2) * 0.1], [0, 0, (q - 1) * -0.3]); }
      else { k.at(x, y, z, 0, 1.5); k.cyl(0.025, 0.025, 0.3, '#5a9a3a', [0, 0.15, 0], [0, 0, 0], 4).cyl(0.13, 0.08, 0.08, ['#fff6e0', '#ffd04a', '#f06a5a', '#d8a0f0'][i % 4], [0, 0.33, 0], [0, 0, 0], 6); }
    }
    // Reeds in clumps along the shore.
    for (let i = 0; i < 1600 && !river; i++) {
      const x = (hash(i, 33) - 0.5) * 36, z = -22 + hash(33, i) * 24, e = waterEdge(id, x, z);
      if (e < 0.965 || e > 1.04 || (z > -6 && Math.abs(x) < 6.5) || Math.sin(x * 0.9) + Math.sin(z * 0.8 + 2) < 0.5) continue;
      const h = 1 + hash(i, 34) * 1.1; k.at(x, this.ground(id, x, z), z, i); k.bar([0, 0, 0], [(hash(i, 35) - 0.5) * 0.4, h, 0], 0.045, 0.02, '#7aa844', 4); if (i % 3 === 0) k.cyl(0.08, 0.08, 0.36, '#8a5230', [(hash(i, 35) - 0.5) * 0.4, h, 0], [0, 0, 0], 5);
    }
    k.at();
    if (!river) for (let i = 0; i < 12; i++) {
      // Lily pads, a notch cut out, some in flower.
      const a = (i / 12) * 6.283 + 0.3, x = Math.cos(a) * 12.4, z = -10 + Math.sin(a) * 7.2; if (z > -4.5 && Math.abs(x) < 8) continue;
      const p = this.kit(), s = 0.75 + hash(i, 3) * 0.4; p.add(new T.CylinderGeometry(s, s, 0.07, 12, 1, false, i, 5.6), '#6cb850');
      if (i % 3 === 0) for (let r = 0; r < 2; r++) for (let q = 0; q < 6; q++) { const b = q * 1.047 + r * 0.5; p.add(new T.ConeGeometry(0.12, 0.42, 4).translate(0, 0.2, 0), r ? '#ffd9e6' : '#ff9cc0', [Math.cos(b) * (0.18 - r * 0.1), 0.05 + r * 0.06, Math.sin(b) * (0.18 - r * 0.1)], [Math.sin(b) * (0.8 - r * 0.5), 0, -Math.cos(b) * (0.8 - r * 0.5)]); }
      const m = p.mesh(this.solid); m.position.set(x, 0.1, z); this.set.add(m); this.pads.push(m);
    }
  }

  protected wheel: T.Object3D | null = null;
  /** The River: crags and a waterfall behind the far bank, boulders in the current, a gate and a water mill. */
  protected gorge(k: Kit) {
    k.at();
    const grey = ['#b4c0b8', '#a0aca6', '#c4cec6', '#94a09c'];
    // Crags lean on the cliff so its face is never a straight wall.
    for (let i = 0; i < 64; i++) {
      const x = -46 + i * 1.46 + (hash(i, 1) - 0.5), s = 1.1 + hash(i, 2) * 0.9; if (x > FALLS.x0 - 1.6 && x < FALLS.x1 + 1.6) continue;
      k.ball(s, grey[i % 4], [x, 0.4 + hash(i, 3) * 1.6, -21.2 - hash(i, 4) * 0.6], [0.95, 1.2 + hash(i, 5) * 0.5, 0.8], 1, s * 0.16);
    }
    for (const [x, s] of [[FALLS.x0 - 0.6, 1.7], [FALLS.x1 + 0.6, 1.9]]) for (const y of [0, 1.7, 3]) k.ball(s * (1 - y * 0.04), grey[Math.round(y) % 4], [x, y, -20.9], [0.8, 0.85, 0.8], 1, 0.26);
    for (const [x, z, s] of [...BOULDERS, [FALLS.x0 + 0.4, -18.9, 0.9], [FALLS.x1 - 0.2, -18.8, 1.1], [FALLS.x0 + 3.4, -19.2, 0.6]] as [number, number, number][]) k.ball(s, grey[Math.round(s * 10) % 4], [x, 0.1, z], [1.1, 0.95, 1], 1, 0.16);
    // The fall: a bent sheet with streaks that run down it and a froth of foam at the foot.
    const w = FALLS.x1 - FALLS.x0 + 0.4, g = new T.PlaneGeometry(w, 1, 12, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i); p.setXYZ(i, p.getX(i) * (1 + t * 0.1), t < 0.22 ? 3.75 - t * 1.2 : 3.48 - (t - 0.22) * 4.8, t < 0.22 ? -23 + t * 8 : -21.24 + (t - 0.22) * 2.4); }
    const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: this.auroraT }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; uniform float t; float h(float x){ return fract(sin(x*91.7)*437.5); } void main(){ float c=floor(q.x*26.),s=h(c),y=fract(q.y*(1.2+s)+t*(.9+s*.6)+s*7.); float a=smoothstep(.45,.5,y)*(.35+.65*h(c+9.)); a=max(a,smoothstep(.16,.02,q.y+.05*sin(q.x*40.+t*6.))); vec3 w=mix(vec3(.24,.62,.74),vec3(.5,.84,.9),s); gl_FragColor=vec4(mix(w,vec3(1.),a*.85),1.); }' });
    const f = new T.Mesh(g, m); f.position.set((FALLS.x0 + FALLS.x1) / 2, 0, 0); this.set.add(f);
    for (let i = 0; i < 11; i++) { const b = this.kit(); b.ball(0.55 + hash(i, 6) * 0.4, '#ffffff', [0, 0, 0], [1.2, 0.6, 0.9], 1, 0.08); this.floats(b, FALLS.x0 + 0.4 + i * 0.68, -19.4 + hash(i, 7) * 0.6, true); }
    // Red maples by the gate and the mill.
    for (const [x, z, c, s] of [[-21.4, -16.6, 2, 2.6], [-15.2, -20.2, 0, 1.9], [13.6, -20.8, 2, 2.1], [25, -16.6, 2, 2.6], [-24.6, -19, 1, 2.4]] as const) this.tree(k, x, this.ground('river', x, z) - 0.1, z, s, GREENS.river[c], Math.round(x));
    // A red gate on the left bank.
    const y0 = this.ground('river', -17.8, -18.2); k.at(-17.8, y0, -18.2, 0.3, 1.05);
    for (const x of [-1.2, 1.2]) k.cyl(0.15, 0.18, 3.2, '#d8402c', [x, 1.6, 0], [0, 0, 0], 8).cyl(0.22, 0.24, 0.3, '#3a3438', [x, 0.12, 0], [0, 0, 0], 8);
    k.box(3.1, 0.2, 0.24, '#d8402c', [0, 2.5, 0]).box(3.9, 0.22, 0.36, '#e04a34', [0, 3.2, 0]).box(4.2, 0.14, 0.46, '#3a3438', [0, 3.38, 0]);
    // The mill: plaster and beams under a shingled roof, its wheel in the river.
    const y1 = this.ground('river', 20, -18) - 0.1; k.at(20, y1, -18.4, -0.16, 0.95);
    k.box(5, 3, 3.8, '#f0dcb8', [0, 1.5, 0]).box(5.2, 0.5, 4, '#8f9a98', [0, 0.2, 0]); for (const x of [-2.5, -0.8, 0.9, 2.5]) k.box(0.2, 3, 0.12, '#7a4a30', [x, 1.5, 1.94]); k.box(5.1, 0.2, 0.12, '#7a4a30', [0, 2.9, 1.94]).box(1, 1.8, 0.1, '#5a3424', [0.05, 0.9, 1.96]).box(0.8, 0.7, 0.1, '#ffe08a', [-1.65, 1.8, 1.96]).box(0.8, 0.7, 0.1, '#ffe08a', [1.7, 1.8, 1.96]);
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) k.box(5.8, 0.16, 0.86, i % 2 ? '#a4523a' : '#8f4432', [0, 4.75 - i * 0.5, s * (0.36 + i * 0.64)], [s * 0.66, 0, 0]);
    for (const x of [-2.45, 2.45]) k.tri([x, 3, -1.9], [x, 3, 1.9], [x, 4.8, 0], '#e4cca4'); k.box(0.7, 1.6, 0.7, '#8f9a98', [1.6, 5, -0.5]); k.at();
    const h = this.kit(), R = 2.3; for (const z of [-0.45, 0.45]) h.add(new T.TorusGeometry(R, 0.13, 5, 16), '#a4643c', [0, 0, z]); h.cyl(0.2, 0.2, 2.4, '#5a3424', [0, 0, -0.4], [Math.PI / 2, 0, 0], 8);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); for (const z of [-0.45, 0.45]) h.bar([0, 0, z], [c * R, s * R, z], 0.08, 0.08, '#c8844c'); h.box(0.62, 0.1, 1.1, '#e0a060', [c * (R + 0.12), s * (R + 0.12), 0], [0, 0, a]); }
    const o = h.mesh(this.solid); o.position.set(16.3, 1.3, -16.4); this.set.add(o); this.wheel = o;
  }

  /** Five logs lashed into a raft, cut ends to the water. */
  protected raft(k: Kit) {
    const d = this.deck();
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 1.98, z0 = -3.1 + [0.35, 0, 0.25, 0, 0.45][i], l = 14, r = 1.02, y = d - 0.92;
      k.cyl(r, r, l, ['#b87444', '#a8663a', '#c07c4a'][i % 3], [x, y, z0 + l / 2], [Math.PI / 2, 0, 0], 12);
      k.cyl(0.86, 0.86, 0.06, '#f0c088', [x, y, z0 - 0.02], [Math.PI / 2, 0, 0], 12).cyl(0.56, 0.56, 0.06, '#d89a5c', [x, y, z0 - 0.05], [Math.PI / 2, 0, 0], 12).cyl(0.26, 0.26, 0.06, '#f4cc98', [x, y, z0 - 0.08], [Math.PI / 2, 0, 0], 10);
      for (const z of [-0.4, 2.8]) k.add(new T.TorusGeometry(r + 0.03, 0.1, 5, 14), '#ecd8a8', [x, y, z]).add(new T.TorusGeometry(r + 0.03, 0.1, 5, 14), '#dcc490', [x, y, z + 0.2]);
    }
    const c = this.crateKit(); k.at(3.96, d, 1.6, 0.35, 0.9); k.add(c.geometry(), '#c08348', [0, 0.5, 0]); k.at();
    k.at(-3.9, d, 1.2); k.add(new T.CylinderGeometry(0.42, 0.32, 0.7, 12, 1, true), '#8fb4c4', [0, 0.35, 0]).cyl(0.37, 0.37, 0.04, '#3f9ac0', [0, 0.55, 0], [0, 0, 0], 12); k.at();
  }

  protected tree(k: Kit, x: number, y: number, z: number, s: number, c: string[], i: number) {
    k.at(x, y, z, i, s); k.cyl(0.1, 0.17, 1, '#8a5a3c', [0, 0.45, 0], [0, 0, 0], 6);
    k.ball(0.66, c[0], [0, 1.3, 0], 1, 1, 0.07).ball(0.46, c[1], [0.4, 1.05, 0.2], 1, 1, 0.05).ball(0.44, c[2], [-0.38, 1.1, 0.14], 1, 1, 0.05).ball(0.42, c[1], [0.06, 1.8, -0.04], 1, 1, 0.05);
  }
  protected pine(k: Kit, x: number, y: number, z: number, s: number, _c: string[], i: number) {
    k.at(x, y, z, i, s); k.cyl(0.1, 0.14, 0.5, '#7a4e34', [0, 0.25, 0], [0, 0, 0], 6);
    for (const [c, r, h, yy] of [['#2f7d56', 0.74, 0.9, 0.78], ['#37895c', 0.58, 0.8, 1.28], ['#439a66', 0.4, 0.75, 1.78]] as const) k.add(new T.ConeGeometry(r, h, 8), c, [0, yy, 0], [0, i * r, 0]);
  }

  protected pier(k: Kit) {
    const d = this.deck(), wood = ['#d8975c', '#c98449', '#e2a76c'];
    for (let i = 0; i < 20; i++) k.box(9.2 + (hash(i, 2) - 0.5) * 0.3, 0.2, 0.74, wood[i % 3], [(hash(i, 3) - 0.5) * 0.14, d - 0.1, -1.9 + i * 0.8], [0, (hash(i, 4) - 0.5) * 0.02, 0]);
    for (const x of [-1, 1]) {
      k.box(0.3, 0.34, 15.6, '#9a6238', [x * 3.6, d - 0.36, 5.5]);
      for (const z of [-2, 2.4]) { k.cyl(0.26, 0.3, 4, '#9a6238', [x * 4.75, d - 1.2, z], [0, 0, 0], 8); k.cyl(0.32, 0.32, 0.14, '#f0c08a', [x * 4.75, d + 0.86, z], [0, 0, 0], 8); }
    }
    const c = this.crateKit(); k.at(3.5, d, 2.2, 0.35); k.add(c.geometry(), '#c08348', [0, 0.5, 0]); k.at();
    k.at(-2.6, d, 0.6); k.add(new T.CylinderGeometry(0.42, 0.32, 0.7, 12, 1, true), '#8fb4c4', [0, 0.35, 0]).cyl(0.37, 0.37, 0.04, '#3f9ac0', [0, 0.55, 0], [0, 0, 0], 12); k.at();
  }

  /** A clinker rowing boat, bow to the right: rim, two strakes, keel, floor and benches. */
  protected boat(k: Kit) {
    const N = 16, R = 6.4, cz = -0.3, half = (t: number) => 2.5 * (1 - Math.pow(Math.abs(t), 2.7));
    const line = (t: number): [number, number][] => { const w = half(t), u = 0.45 * t * t * t * t; return [[w * 0.84, 0.48], [w * 0.92, 1.05 + u], [w + 0.1, 1.08 + u], [w * 0.97, 0.55 + u * 0.8], [w * 0.8, 0.05 + u * 0.6], [w * 0.4, -0.5 + u]]; };
    const c = ['#b8743e', '#f0c08a', '#d8975c', '#b86e3c', '#8a4e2c'];
    for (let i = 0; i < N; i++) {
      const t0 = (i / N) * 2 - 1, t1 = ((i + 1) / N) * 2 - 1, a = line(t0), b = line(t1), x0 = t0 * R, x1 = t1 * R;
      for (const s of [1, -1]) for (let q = 0; q < 5; q++) k.quad([x0, a[q][1], cz + a[q][0] * s], [x1, b[q][1], cz + b[q][0] * s], [x1, b[q + 1][1], cz + b[q + 1][0] * s], [x0, a[q + 1][1], cz + a[q + 1][0] * s], c[q], 0.95 + (i % 2) * 0.08);
      k.quad([x0, 0.48, cz - a[0][0]], [x0, 0.48, cz + a[0][0]], [x1, 0.48, cz + b[0][0]], [x1, 0.48, cz - b[0][0]], i % 2 ? '#c98449' : '#d8975c');
    }
    for (const x of [-4.6, 4.6]) k.box(0.7, 0.12, half(x / R) * 1.8, '#e2a76c', [x, 0.86, cz]);
    for (const s of [1, -1]) k.bar([-2.5, 1.2, cz + 2.4 * s], [2.2, 1.25, cz + 2.5 * s], 0.07, 0.07, '#8a5a3c');
  }

  protected rocks(k: Kit, x: number, z: number, s: number, c: string, n: number) { for (let i = 0; i < n; i++) k.ball(s * (1 - i * 0.22), c, [x + (hash(i, x) - 0.5) * s * 2, s * 0.1, z + (hash(x, i) - 0.5) * s * 1.6], [1, 0.75 + hash(i, z) * 0.6, 1], 1, s * 0.13); }
  protected floats(b: Kit, x: number, z: number, glow = false) { const m = b.mesh(glow ? this.lit : this.solid, !glow); m.position.set(x, 0, z); this.set.add(m); this.buoys.push(m); }

  /** The Sea: palms and ferns on the islands, coral in the shallows, a beach hut and buoys. */
  protected lagoon(k: Kit) {
    const id: ZoneId = 'sea', put: [number, number][] = [];
    for (let i = 0; i < 900; i++) {
      const x = (hash(i, 21) - 0.5) * 100, z = -42 + hash(21, i) * 50, e = waterEdge(id, x, z), r = hash(i, 27), y = this.ground(id, x, z) - 0.05;
      if (e > 0.86 && e < 0.96 && r < 0.6) { const c = ['#ff6a8a', '#ffa050', '#c070e8', '#ffd060'][i % 4]; k.at(x, y + 0.1, z, i); for (let q = 0; q < 5; q++) k.bar([0, 0, 0], [(hash(q, i) - 0.5) * 0.9, 0.5 + hash(i, q) * 0.5, (hash(q + 4, i) - 0.5) * 0.9], 0.12, 0.07, c, 5); continue; }
      if (e < 1.08 || put.some(p => Math.hypot(p[0] - x, p[1] - z) < (r < 0.4 ? 1.9 : 1.1))) continue;
      // Near palms keep to the far side of their island, so they never hide the fishing water.
      if (z > -4 && Math.abs(x) < 17) continue;
      put.push([x, z]);
      if (r < 0.4) {
        const top: V3 = [0.7, 3.4, 0]; k.at(x, y, z, i * 2.2, 0.95 + hash(i, 4) * 0.4); k.bar([0, 0, 0], [0.25, 1.8, 0], 0.2, 0.15, '#a8764a', 6).bar([0.25, 1.8, 0], top, 0.15, 0.11, '#b8865a', 6);
        for (let q = 0; q < 7; q++) { const b = (q / 7) * 6.283, c = Math.cos(b), s = Math.sin(b), m: V3 = [top[0] + c * 1, 3.75, s * 1], t: V3 = [top[0] + c * 1.9, 3, s * 1.9], w = 0.34; k.tri(top, [m[0] - s * w, 3.65, m[2] + c * w], [m[0] + s * w, 3.65, m[2] - c * w], '#4fa850').tri([m[0] - s * w, 3.65, m[2] + c * w], t, [m[0] + s * w, 3.65, m[2] - c * w], '#5fba58'); }
        k.ball(0.16, '#8a5230', [0.85, 3.3, 0.15]).ball(0.15, '#7a4628', [0.6, 3.28, -0.15]);
      } else if (r < 0.7) { k.at(x, y, z, i, 1.1); for (let q = 0; q < 6; q++) k.add(new T.ConeGeometry(0.13, 0.9, 3).translate(0, 0.45, 0), q % 2 ? '#5fba58' : '#82c84e', [0, 0, 0], [Math.cos(q * 1.05) * 0.8, 0, Math.sin(q * 1.05) * 0.8]); }
      else if (r < 0.85) { k.at(x, y, z, i, 1.2); k.ball(0.4, '#c8b490', [0, 0.1, 0], [1, 0.7, 1], 0, 0.08); }
      else { k.at(x, y, z, i, 1.4); k.cyl(0.03, 0.03, 0.4, '#5a9a3a', [0, 0.2, 0], [0, 0, 0], 4).ball(0.17, ['#ff6a5a', '#ffd04a', '#ff9ac8'][i % 3], [0, 0.45, 0], [1, 0.6, 1], 0); }
    }
    k.at(-20.4, this.ground(id, -20.4, -20.6), -20.6, 0.5);
    for (const [x, z] of [[-1.3, -1], [1.3, -1], [-1.3, 1], [1.3, 1]]) k.bar([x, 0, z], [x, 2.2, z], 0.08, 0.07, '#b07a48');
    for (let i = 0; i < 4; i++) k.quad([-1.7 + i * 0.85, 2.15, 1.5], [-0.85 + i * 0.85, 2.15, 1.5], [-0.85 + i * 0.85, 2.9, 0], [-1.7 + i * 0.85, 2.9, 0], i % 2 ? '#fff6e8' : '#f0503c').quad([-1.7 + i * 0.85, 2.9, 0], [-0.85 + i * 0.85, 2.9, 0], [-0.85 + i * 0.85, 2.15, -1.5], [-1.7 + i * 0.85, 2.15, -1.5], i % 2 ? '#f4e8d4' : '#d84030');
    k.at();
    this.rocks(k, -16.6, -6, 0.9, '#c8ad88', 3); this.rocks(k, 16.4, -12.5, 0.9, '#d4ba94', 3);
    for (const [x, z, c] of [[-10.5, -20.5, '#e84a34'], [9.5, -21, '#ffcc3a'], [-15.5, -12, '#ffcc3a']] as const) {
      const b = this.kit(); b.cyl(0.5, 0.75, 0.6, c, [0, 0.1, 0], [0, 0, 0], 9).cyl(0.3, 0.48, 0.9, '#fff6e8', [0, 0.8, 0], [0, 0, 0], 9).cyl(0.16, 0.28, 0.6, c, [0, 1.5, 0], [0, 0, 0], 9).ball(0.18, '#fff2a0', [0, 1.95, 0]);
      this.floats(b, x, z);
    }
  }

  /** The Deep Sea: snowy pines and a tent on the ice, floes, and an aurora over the peaks. */
  protected fjord(k: Kit) {
    const id: ZoneId = 'deep', put: [number, number, number][] = [[18, 0.6, 3]];
    for (let i = 0; i < 1300; i++) {
      const x = (hash(i, 21) - 0.5) * 92, z = -50 + hash(21, i) * 60, e = waterEdge(id, x, z), r = hash(i, 27), s = 0.85 + hash(i, 5) * 0.5;
      if (e < 1.07 || (z > -3 && Math.abs(x) < (r < 0.4 ? 16 : 7))) continue;
      const y = this.ground(id, x, z) - 0.06, w = r < 0.4 ? 1.5 * s : 0.9;
      if (put.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + w)) continue;
      if (r < 0.4) { put.push([x, z, w]); k.at(x, y, z, i, s * 1.75); k.cyl(0.1, 0.14, 0.5, '#6a5048', [0, 0.25, 0], [0, 0, 0], 6); for (const [q, h, yy] of [[0.74, 0.9, 0.78], [0.58, 0.8, 1.28], [0.4, 0.75, 1.78]]) k.add(new T.ConeGeometry(q, h, 8), '#3c6c80', [0, yy - 0.09, 0], [0, i * q, 0]).add(new T.ConeGeometry(q * 0.9, h * 0.9, 8), '#eef6ff', [0, yy + 0.06, 0], [0, i * q + 0.3, 0]); }
      else if (r < 0.5) { put.push([x, z, w]); k.at(x, y, z, r * 70, s * 1.5); k.ball(0.55, '#7088ac', [0, 0.14, 0], [1, 0.8, 1], 0, 0.1).ball(0.46, '#f2f8ff', [0, 0.36, 0], [1.05, 0.5, 1.05], 0, 0.06); }
      else if (r < 0.56) { put.push([x, z, w]); k.at(x, y, z, r * 90, s); for (let q = 0; q < 3; q++) k.add(new T.ConeGeometry(0.34, 1.9 - q * 0.45, 5), q ? '#a8dcf8' : '#c8ecff', [(q - 1) * 0.5, 0.7 - q * 0.15, (q % 2) * 0.4], [(q - 1) * 0.2, 0, (1 - q) * 0.3]); }
    }
    // The camp: a tent with its door to the water, a sledge of fish and a drying rack.
    k.at(18, this.ground(id, 18, 0.6), 0.6, -0.5);
    const A: V3 = [-1.5, 0, 1.6], B: V3 = [1.5, 0, 1.6], C: V3 = [0, 2.6, 1.6], D: V3 = [-1.5, 0, -1.8], E: V3 = [1.5, 0, -1.8], F: V3 = [0, 2.6, -1.8];
    k.quad(A, C, F, D, '#f0b060').quad(B, E, F, C, '#dc9448').tri(D, F, E, '#c88440').tri(A, [-0.5, 0, 1.6], C, '#e8a452').tri([0.5, 0, 1.6], B, C, '#e8a452').tri([-0.5, 0, 1.5], [0.5, 0, 1.5], [0, 1.9, 1.5], '#5a3424'); k.bar([0, 2.3, 1.7], [0, 3, 1.7], 0.06, 0.05, '#7a5030');
    const c = this.crateKit(); k.at(-4.6, this.deck(), 1.8, 0.35); k.add(c.geometry(), '#c08348', [0, 0.5, 0]); k.at(-15.6, 0.6, 1.4, 0.3); k.bar([-1, 0, 0], [-1, 1.7, 0], 0.07, 0.06, '#8a5a3c').bar([1, 0, 0], [1, 1.7, 0], 0.07, 0.06, '#8a5a3c').bar([-1.2, 1.6, 0], [1.2, 1.6, 0], 0.05, 0.05, '#8a5a3c'); for (const x of [-0.6, 0, 0.6]) k.ball(0.18, '#a8c4dc', [x, 1.2, 0], [0.7, 1.9, 0.4], 1); k.at();
    for (const [x, z, s] of [[-14.2, -16.2, 1], [14.4, -11.4, 1.2], [-14.4, -4.8, 0.9], [14.2, -3.4, 0.8], [3.4, -23, 1.2], [-1.6, -26, 0.8], [0.5, -31, 1.4]]) {
      const b = this.kit(); b.add(new T.CylinderGeometry(s, s * 1.06, 0.3, 7), (_x, y) => (y > 0.1 ? '#f4f9ff' : '#8cc4ec'), [0, 0.1, 0], [0, x, 0]); if (s > 0.95) b.ball(s * 0.5, '#dceafc', [s * 0.2, 0.4, 0], [1, 0.8, 1], 0, 0.08); this.floats(b, x, z);
    }
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: this.auroraT }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; uniform float t; void main(){ float w=.5+.5*sin(q.x*26.+t*.5+sin(q.x*9.-t*.3)*2.); float a=smoothstep(0.,.08,q.y)*pow(1.-q.y,1.6)*(.35+.65*w)*smoothstep(0.,.15,q.x)*smoothstep(1.,.85,q.x); gl_FragColor=vec4(mix(vec3(.15,1.,.6),vec3(.55,.3,1.),q.y*1.2)*a*.75,1.); }' });
    for (let i = 0; i < 3; i++) {
      const g = new T.PlaneGeometry(64, 9, 48, 1), p = g.attributes.position; for (let q = 0; q < p.count; q++) p.setZ(q, Math.sin(p.getX(q) * 0.16 + i * 2) * 3);
      const r = new T.Mesh(g, m); r.position.set(i * 7 - 7, 12.5 + i * 2, -34 - i * 5); r.renderOrder = 3; this.set.add(r);
    }
  }
  protected auroraT = { value: 0 };

  /** The Abyss: terraces, colonnades, statues and the temple front, lit by crystals. */
  protected temple(k: Kit, glow: Kit) {
    const d = this.deck(), pale = ['#c8b4dc', '#bca6d4', '#d4c2e6'], dark = '#7a60a4';
    TERRACES.forEach(([x0, x1, z0, z1], i) => {
      const w = x1 - x0, l = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, top = i ? 0.6 : d;
      k.box(w, top + 2.4, l, dark, [cx, (top - 2.4) / 2 - 0.12, cz]);
      const nx = Math.max(1, Math.round(w / 2)), nz = Math.max(1, Math.round(l / 2));
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const h = hash(a + i * 7, b); k.box(w / nx - 0.08, 0.24, l / nz - 0.08, pale[Math.floor(h * 3)], [x0 + (a + 0.5) * w / nx, top - 0.12 - (i && h > 0.86 ? 0.12 : 0), z0 + (b + 0.5) * l / nz]); }
    });
    k.add(new T.TorusGeometry(2.1, 0.09, 4, 24).rotateX(Math.PI / 2), '#8a68c0', [0, d, 0.4]).add(new T.TorusGeometry(1.2, 0.07, 4, 8).rotateX(Math.PI / 2), '#a884d8', [0, d, 0.4]);
    const column = (x: number, z: number, h: number, y = 0, whole = true) => {
      k.at(x, y, z); k.box(1.5, 0.5, 1.5, '#a890c8', [0, 0.1, 0]).cyl(0.62, 0.68, 0.3, '#c8b4dc', [0, 0.5, 0], [0, 0, 0], 10).add(new T.CylinderGeometry(0.46, 0.54, h, 8), '#bca6d4', [0, 0.6 + h / 2, 0]);
      if (whole) k.cyl(0.74, 0.5, 0.4, '#d4c2e6', [0, h + 0.8, 0], [0, 0, 0], 10).box(1.5, 0.35, 1.5, '#c8b4dc', [0, h + 1.16, 0]); else k.add(new T.ConeGeometry(0.5, 0.6, 5), '#a890c8', [0.08, h + 0.75, 0], [0.3, 0, 0.5]);
      k.at();
    };
    for (const [x, z, s] of COLUMNS) if (z > -21.3) column(x, z, s === 0 ? 4.4 : s === 1 ? 2.6 : 0.8, 0, s === 0);
    // The front: six columns, a beam, a gable, and a doorway with light inside.
    for (const x of [-7.6, -4.6, 4.6, 7.6]) column(x, -24, 5.2, 0.6);
    k.box(18.4, 0.9, 2.4, '#c8b4dc', [0, 7.4, -24]).box(17.4, 6.4, 0.6, '#5c4484', [0, 3.6, -27]); k.flat([[-9.6, 0], [9.6, 0], [0, 3.6]], '#bca6d4', 2.4, [0, 7.9, -24]); k.flat([[-7, 0.5], [7, 0.5], [0, 2.9]], '#7a60a4', 2.6, [0, 7.9, -24]);
    glow.box(3.4, 4.8, 0.2, '#c060ff', [0, 3, -26.6]).ball(0.6, '#ff9af0', [0, 9.2, -22.6], [1, 1, 0.3], 1);
    for (let i = 0; i < 4; i++) k.box(5 + i * 0.5, 0.3, 0.6, pale[i % 3], [0, 0.45 - i * 0.22, -21.4 + i * 0.55]);
    const statue = (x: number, z: number) => { k.at(x, 0.6, z, x > 0 ? -0.5 : 0.5, 1.5); k.box(1.5, 0.7, 1.5, '#8a70b0', [0, 0.35, 0]).cyl(0.42, 0.62, 1.2, '#bca6d4', [0, 1.2, 0], [0, 0, 0], 6).ball(0.4, '#d4c2e6', [0, 2.1, 0], 1, 1).cyl(0.02, 0.34, 0.5, '#d4c2e6', [0, 2.55, 0], [0, 0, 0], 5); for (const s of [-1, 1]) k.bar([s * 0.4, 1.6, 0], [s * 0.5, 1, 0.5], 0.14, 0.12, '#bca6d4').add(new T.ConeGeometry(0.4, 1.5, 4), '#a890c8', [s * 0.72, 1.9, -0.3], [0, 0, s * -0.35], [1, 1, 0.3]); k.at(); };
    statue(-19.4, -13.4); statue(19.6, -9.4); statue(-18.6, -25); statue(18.8, -24);
    for (const [x, z, w] of [[-26, -21, 5], [27, -18, 4], [30, -30, 7], [-32, -33, 6]]) { column(x, z, w); column(x + 4, z - 1, w, 0, false); }
    const gem = (x: number, z: number, y: number, s: number, i: number) => { for (let q = 0; q < 4; q++) glow.add(new T.ConeGeometry(0.2 * s, (1.5 - q * 0.25) * s, 5), (_x, yy) => (yy > 0 ? ['#ff9af0', '#c080ff', '#80d0ff'][i % 3] : ['#b040b0', '#6a38c0', '#3478b8'][i % 3]), [x + (hash(q, i) - 0.5) * 0.9 * s, y + 0.5 * s, z + (hash(i, q) - 0.5) * 0.8 * s], [(hash(q, 2) - 0.5) * 0.9, 0, (hash(2, q) - 0.5) * 0.9]); };
    ([[-16.6, -16.4, 0.5, 1.3], [17.8, -12, 0.5, 1.4], [-5.2, 1.6, d, 0.7], [-13, 2.4, 0.5, 1], [13, 2, 0.5, 1.1], [-15.4, -5, 0, 1.2], [15.6, -4.6, 0, 1], [3.2, -22.6, 0.6, 1], [-3.2, -22.6, 0.6, 1], [12.4, -21.6, 0, 1.4], [-12.6, -21.4, 0, 1.5], [-21, -10.4, 0.6, 1.6], [22, -6.4, 0.6, 1.7]] as const).forEach(([x, z, y, s], i) => gem(x, z, y, s, i));
    for (let i = 0; i < 60; i++) { const t = TERRACES[1 + Math.floor(hash(i, 4) * 7)], x = t[0] + hash(i, 1) * (t[1] - t[0]), z = t[2] + hash(1, i) * (t[3] - t[2]); if (Math.abs(x) > 34 || (Math.abs(x) < 8 && z < -20)) continue; k.ball(0.25 + hash(i, 2) * 0.35, pale[i % 3], [x, 0.7, z], [1, 0.7, 1], 0, 0.08); }
  }

  /** The lamp the crew fish by, and jellyfish lights drifting past the edges. */
  protected lamps(id: ZoneId, k: Kit) {
    const ab = id === 'abyss', d = this.deck();
    for (let i = 0; i < 5; i++) { const x = (i % 2 ? -1 : 1) * (14 + hash(i, 62) * 1), z = -19 + i * 3.6, b = this.kit(), c = ab ? '#ff80e8' : '#70d8ff'; if (!ab && i > 2) break; b.add(new T.SphereGeometry(0.42, 8, 4, 0, 6.283, 0, 1.6), c, [0, 0.4, 0]); for (let q = 0; q < 5; q++) b.bar([Math.cos(q * 1.25) * 0.25, 0.4, Math.sin(q * 1.25) * 0.25], [Math.cos(q * 1.25) * 0.3, -0.2, Math.sin(q * 1.25) * 0.3], 0.05, 0.02, c, 3); this.floats(b, x, z, true); }
    k.bar([5.2, d - 0.1, -0.6], [5.2, d + 2.6, -0.6], 0.09, 0.07, '#7a5a48').bar([5.2, d + 2.5, -0.6], [4.4, d + 2.6, -0.6], 0.06, 0.05, '#7a5a48');
    const lamp = this.kit(); lamp.box(0.36, 0.46, 0.36, ab ? '#d8b0ff' : '#ffe0a0', [4.4, d + 2.25, -0.6]); this.set.add(lamp.mesh(new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(1.8, 1.6, 1.4) }), false));
  }

  protected override animate() {
    this.auroraT.value = this.time; if (this.wheel) this.wheel.rotation.z = this.time * -0.8;
    this.buoys.forEach((b, i) => { b.position.y = Math.sin(this.time * 1.3 + i * 2) * 0.12; b.rotation.set(Math.sin(this.time * 1.1 + i) * 0.1, 0, Math.cos(this.time * 0.9 + i * 3) * 0.1); });
    this.pads.forEach((b, i) => { b.position.y = 0.12 + Math.sin(this.time * 1.1 + b.position.x) * 0.05; b.rotation.y = i + Math.sin(this.time * 0.3 + i) * 0.1; });
  }

  // ------------------------------------------------------------------ models

  protected crateKit() { const c = this.kit(); c.box(0.96, 0.9, 0.96, '#c08348'); for (const y of [-0.38, 0.38]) c.box(1.04, 0.14, 1.04, '#8f5a30', [0, y, 0]); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) c.box(0.14, 0.9, 0.14, '#8f5a30', [x * 0.46, 0, z * 0.46]); return c; }
  protected makeCrate() { const g = new T.Group(); g.add(this.crateKit().mesh(this.solid)); return g; }
  protected makeHolder() { const k = this.kit(); k.cyl(0.14, 0.2, 0.7, '#8a5a30', [0, 0.35, 0]).cyl(0.22, 0.22, 0.12, '#5a3a1a', [0, 0.66, 0]); return k.mesh(this.solid); }
  protected makeBobber() {
    const k = this.kit(); k.add(new T.SphereGeometry(0.3, 12, 6, 0, 6.284, Math.PI / 2, Math.PI / 2), '#fff8ec').add(new T.SphereGeometry(0.31, 12, 6, 0, 6.284, 0, Math.PI / 2), '#f03c24').cyl(0.03, 0.03, 0.3, '#3a3030', [0, 0.4, 0]);
    return k.mesh(new T.MeshLambertMaterial({ vertexColors: true }));
  }

  protected makeFish(id: string, big: boolean): FishModel {
    const g = this.fishGeo(id), o = new T.Group(), inner = new T.Group(), body = new T.Mesh<T.BufferGeometry, T.Material>(g.body, this.solid), tail = new T.Group();
    body.castShadow = true; inner.add(body); if (big) inner.scale.setScalar(1.5);
    inner.rotation.set(0.28, -0.25, 0); // a little of the back and the face
    let fin: T.Mesh<T.BufferGeometry, T.Material> | null = null;
    if (g.tail) { fin = new T.Mesh<T.BufferGeometry, T.Material>(g.tail, this.solid); fin.castShadow = true; tail.position.x = g.hinge; tail.add(fin); inner.add(tail); }
    o.add(inner);
    return { obj: o, tick: (t, flash) => { tail.rotation.y = Math.sin(t * 1.6) * 0.5; inner.rotation.y = -0.25 + Math.sin(t * 1.6 + 1) * 0.1; body.material = flash ? this.white : this.solid; if (fin) fin.material = body.material; } };
  }
  protected makeAura(m: FishModel, c: string) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: this.halo, color: col(c).clone().multiplyScalar(1.5), transparent: true, depthWrite: false, opacity: 0.5 }));
    const b = new T.Box3().setFromObject(m.obj), z = b.getSize(new T.Vector3()); s.scale.set(Math.max(3, z.x * 1.7), Math.max(2.6, z.y * 2.1), 1); s.position.z = -0.8; s.renderOrder = 7; m.obj.add(s);
  }

  /** Body and head of a person, facing away from the camera (-z), 1.4 units tall. */
  protected dress(look: string, p: Person, body: Kit, head: Kit) {
    for (const x of [-0.13, 0.13]) body.add(new T.CapsuleGeometry(0.1, 0.16, 2, 8), p.pants, [x, 0.22, 0]).box(0.2, 0.13, 0.3, '#4a3a34', [x, 0.065, -0.03]);
    body.add(new T.CapsuleGeometry(0.235, 0.2, 3, 10), p.shirt, [0, 0.58, 0]).cyl(0.25, 0.23, 0.26, p.pants, [0, 0.46, 0], [0, 0, 0], 10);
    if (look === 'angler') for (const x of [-0.11, 0.11]) body.box(0.055, 0.34, 0.5, p.pants, [x, 0.66, 0]);
    head.ball(0.24, p.skin, [0, 0, 0], 1, 2);
    for (const x of [-0.085, 0.085]) head.ball(0.03, '#1a1a26', [x, 0.03, -0.225]); head.ball(0.045, p.skin, [0, -0.03, -0.25]);
    if (p.beard) head.ball(0.2, p.beard, [0, -0.1, -0.08], [0.95, 0.75, 0.9]);
    if (p.hat === 'straw') head.add(new T.LatheGeometry([[0, 0.36], [0.1, 0.34], [0.2, 0.22], [0.25, 0.12], [0.27, 0.09], [0.44, -0.02], [0.45, -0.04], [0.26, 0.05]].map(q => new T.Vector2(...(q as [number, number]))), 12), (x, _y, z) => (hash(Math.round(Math.atan2(z, x) * 2), 1) < 0.5 ? '#eec46a' : '#e4b85c'), [0, 0.07, 0]).cyl(0.262, 0.28, 0.075, p.band, [0, 0.2, 0], [0, 0, 0], 12);
    else if (p.hat === 'cap') head.add(new T.SphereGeometry(0.26, 10, 5, 0, 6.284, 0, 1.5), p.hatC, [0, 0.06, 0]).box(0.3, 0.04, 0.24, p.hatC, [0, 0.09, -0.32]).ball(0.04, p.band, [0, 0.33, 0]);
    else if (p.hat === 'captain') head.cyl(0.34, 0.25, 0.16, p.hatC, [0, 0.27, 0], [0, 0, 0], 12).cyl(0.26, 0.26, 0.1, p.band, [0, 0.16, 0], [0, 0, 0], 12).box(0.32, 0.04, 0.18, '#1a2030', [0, 0.12, -0.27]).ball(0.05, '#ffd040', [0, 0.2, -0.27]);
    else head.ball(0.31, p.hatC, [0, 0.03, 0.06], 1, 1).add(new T.TorusGeometry(0.22, 0.06, 5, 10), p.band, [0, 0.01, -0.2]);
  }
  protected armShape(p: Person, x: number, k: Kit) { k.bar([0, 0, 0], [x * -0.2, -0.04, -0.34], 0.085, 0.075, p.shirt, 7).ball(0.09, p.skin, [x * -0.2, -0.03, -0.4]); }
  protected makeFigure(look: string): Figure {
    const p = PEOPLE[look] ?? PEOPLE.nephew, o = new T.Group(), smooth = this.solid;
    const body = this.kit(), head = this.kit();
    this.dress(look, p, body, head);
    const bm = body.mesh(smooth), hm = head.mesh(smooth); hm.position.y = 1.0;
    const arm = (x: number) => { const k = this.kit(); this.armShape(p, x, k); const m = k.mesh(smooth); m.position.set(x * 0.24, 0.74, -0.02); return m; };
    const L = arm(-1), R = arm(1), all = new T.Group(); all.add(bm, hm, L, R); all.scale.setScalar(2 * p.k); o.add(all);
    let turn = 0;
    return {
      obj: o,
      update: (q, dx, dz, time) => {
        const cheer = q.hop > 0 || q.pose === 'up2', want = cheer ? Math.PI : Math.atan2(-dx, -dz);
        turn += Math.atan2(Math.sin(want - turn), Math.cos(want - turn)) * 0.25; all.rotation.y = turn;
        hm.rotation.set(q.pose === 'slump' ? -0.45 : 0, -q.head * 0.7, 0); all.rotation.x = q.pose === 'slump' ? -0.12 : q.wind ? 0.16 : 0;
        const up = cheer ? 1.9 + (q.pose === 'up2' ? 0.5 : 0) : q.pose === 'up' || q.wind ? 1.1 : q.pose === 'slump' ? -0.6 : 0.12;
        L.rotation.x = up + (q.pose === 'hold2' ? 0.12 : 0); R.rotation.x = up + (q.pose === 'hold' || q.pose === 'hold2' ? Math.sin(time * (q.dip ? 26 : 2.6)) * 0.08 : 0); if (q.pose === 'scratch') L.rotation.x = 2.1 + Math.sin(time * 20) * 0.1;
        bm.scale.y = 1 + Math.sin(time * 2.6) * 0.012;
      },
    };
  }
}
