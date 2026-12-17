// The zones past the Pond in clay (GDD §11.6): the River's gorge, the Sea's lagoon, the Deep Sea's fjord and
// the Abyss's temple, each modelled by hand on the outlines in places.ts that every art style shares.
import * as T from 'three';
import { ENV, LowPoly } from './lowpoly';
import type { Env } from './world';
import type { Kit, V3 } from './kit';
import { ClayKit, clayMaterial } from './claykit';
import { waterEdge } from '../r2d/board';
import { hash } from '../r2d/pix';
import { BOULDERS, COLUMNS, FALLS, TERRACES } from '../r2d/places';
import type { ZoneId } from '../data/species';

const CLAY_ENV: Partial<Record<ZoneId, Partial<Env>>> = {
  river: { bg: '#dba868', fog: [26, 90], hemi: ['#e8ecff', '#c09060', 1.95], sun: ['#ffd8a0', 3.5], water: ['#7fd4d0', '#3fb0bc', '#1f8a9e', '#126c88'], shadow: '#0b3f55', foam: '#f6fbf8' },
  sea: { fog: [26, 90], sun: ['#ffefc8', 3.5], water: ['#86e6d6', '#36c2d0', '#1696c4', '#0c6cac'], shadow: '#07406e' },
  deep: { fog: [22, 84], water: ['#4a9cc4', '#24669a', '#173f74', '#102c5a'] },
  abyss: { fog: [20, 70], water: ['#7a4ac8', '#5a34a4', '#42267e', '#2e1a5e'] },
};
/** Height of the ground by outline value: a slab of clay with a rolled lip, lowest over the water. */
const RISE: Partial<Record<ZoneId, [number, number][]>> = {
  river: [[0.86, -1.3], [0.975, -0.15], [1.005, 0.3], [1.04, 0.5], [1.09, 0.58], [9, 0.6]],
  sea: [[0.86, -1.3], [0.975, -0.1], [1.04, 0.22], [1.12, 0.36], [1.2, 0.62], [1.28, 0.95], [1.6, 1.25], [9, 1.4]],
  deep: [[0.86, -1.5], [0.97, -0.35], [1, 0.3], [1.035, 0.54], [1.08, 0.6], [9, 0.62]],
};
/** Where the ground changes colour, and the colours. Vertices move onto these lines, so each reads as a sheet laid on the last. */
export const COATS: Partial<Record<ZoneId, [number, string][]>> = {
  river: [[0, '#8f9a94'], [1.045, '#b9b6a4'], [1.1, '#dc8f36'], [1.42, '#c97a2c']],
  sea: [[0, '#d9b274'], [1.045, '#f4dba4'], [1.2, '#a3c750'], [1.32, '#8db941']],
  deep: [[0, '#6cacdc'], [1.03, '#eef4fc'], [1.2, '#dde9f8']],
};
const MAPLE = [['#b8391f', '#d9502a', '#f0743a'], ['#cf6a1e', '#ea8a2e', '#f8ad4c'], ['#c9951f', '#e6b530', '#f8d35a'], ['#b04a1c', '#cf6428', '#e98a3c']];
const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const TAU = 6.28319;

export abstract class ClayZones extends LowPoly {
  protected override solid: T.Material = clayMaterial();
  protected override lit: T.Material = clayMaterial(1.3, 0.7, 0.85);
  protected small = clayMaterial(1.9, 0.75);
  /** White coils on the water, and things that sway where they stand. */
  protected waves: T.Object3D[] = [];
  protected sway: T.Object3D[] = [];
  protected fall: T.InstancedMesh | null = null;

  /** Makes a modelling kit: how far the surface is pushed about, and the size of the bumps. Other materials swap it. */
  protected mk(lump?: number, size?: number): ClayKit { return new ClayKit(lump, size); }
  protected override kit(): ClayKit { return this.mk(); }
  protected override mood3d(id: ZoneId): Env { return { ...ENV[id], alpha: 1, shadowA: 0.92, ...CLAY_ENV[id] }; }
  protected override build(id: ZoneId) { this.waves = []; this.sway = []; this.fall = null; return super.build(id); }

  // ------------------------------------------------------------------ shared shapes

  /** A tree or bush: a big ball with smaller ones pressed on, on a rolled trunk. */
  protected lump(k: ClayKit, x: number, y: number, z: number, r: number, c: string[], i: number, n = 3, trunk = 1) {
    const h = y + 0.5 * trunk + r * 0.72, q = Math.max(2, n - 1); k.at();
    k.coil([[x, y, z], [x + 0.05, y + 0.6 * trunk, z], [x, h, z]], r * 0.24, '#8a5430', t => 1.25 - t * 0.35);
    k.ball(r, c[0], [x, h, z], [1, 0.8, 1], n);
    for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + hash(i, j) * 0.7; k.ball(r * 0.52, c[1], [x + Math.cos(a) * r * 0.56, h + r * 0.28, z + Math.sin(a) * r * 0.56], 1, q); }
    k.ball(r * 0.5, c[2], [x, h + r * 0.66, z], 1, q);
  }
  protected stone(k: ClayKit, x: number, y: number, z: number, s: number, c: string) { k.at(); k.ball(s, c, [x, y + s * 0.25, z], [1.25, 0.75, 1], s > 0.8 ? 4 : 3); }
  protected tuft(k: ClayKit, x: number, y: number, z: number, a: string, b: string, s = 1) {
    k.at();
    for (let j = 0; j < 5; j++) { const q = (j - 2) * 0.16 * s; k.coil([[x + q * 0.6, y - 0.05, z], [x + q * 1.3, y + 0.4 * s, z], [x + q * 3, y + (0.85 - Math.abs(j - 2) * 0.11) * s, z]], 0.085 * s, j % 2 ? a : b, t => 1.2 - t * 0.85); }
  }
  /** A flattened petal from the origin along x, bent down by `bend` at its tip. */
  protected leaf(k: ClayKit, l: number, w: number, bend: number, c: string, p: V3, ry: number, tilt = 0.3) {
    const g = new T.IcosahedronGeometry(1, 3).scale(l / 2, 0.06 + l * 0.012, w / 2).translate(l / 2, 0, 0), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const t = a.getX(i) / l; a.setY(i, a.getY(i) - bend * t * t * l - Math.abs(a.getZ(i)) * 0.25); }
    k.add(g.rotateZ(tilt).rotateY(ry), c, p);
  }
  /** Stands a finished piece on the water, in the list that moves it. */
  protected place(k: ClayKit, x: number, z: number, to: T.Object3D[], m: T.Material = this.solid) { const o = k.mesh(m); o.position.set(x, 0, z); this.set.add(o); to.push(o); return o; }

  /** White coils rolled onto the water. */
  protected ripplets(id: ZoneId, c = '#dff3f4', n = 17) {
    for (let i = 0; i < n; i++) {
      const x = -11 + hash(i, 61) * 22, z = -17.6 + i * 15.8 / n, l = 0.6 + hash(i, 63) * 1.1; if (waterEdge(id, x, z) > 0.86 || (Math.abs(x) < (id === 'pond' ? 5 : 7) && z > -5)) continue;
      const k = this.mk(0.05); k.coil([[-l, 0, 0.05], [-l * 0.4, 0, -0.1], [l * 0.3, 0, 0.1], [l, 0, -0.04]], 0.085, c, t => 0.35 + 1.1 * Math.sin(Math.PI * t));
      this.place(k, x, z, this.waves, this.small).position.y = 0.02;
    }
  }
  /** The bait bucket and the spare tackle box. */
  protected kitbag(k: ClayKit, x: number, z: number) {
    const d = this.deck();
    k.at(-x, d, z + 1.4); k.cyl(0.46, 0.34, 0.66, '#3d83a6', [0, 0.36, 0]).ring(0, 0.7, 0, 0.44, 0.44, 0.08, '#2c6685').ball(0.3, '#f4a24a', [0, 0.68, 0], [1.2, 0.5, 0.7]);
    k.at(x, d, z, 0.3); k.box(1.15, 0.6, 0.75, '#c8452c', [0, 0.32, 0]).box(1.2, 0.2, 0.8, '#e0603c', [0, 0.68, 0]).coil([[-0.25, 0.78, 0], [-0.2, 0.98, 0], [0.2, 0.98, 0], [0.25, 0.78, 0]], 0.06, '#f0d8a0').ball(0.09, '#ffd04a', [0, 0.5, 0.4]); k.at();
  }

  // ------------------------------------------------------------------ the ground

  protected override ground(id: ZoneId, x: number, z: number) {
    const R = RISE[id]; if (!R) return super.ground(id, x, z);
    const e = waterEdge(id, x, z); let i = 1; while (i < R.length - 1 && e > R[i][0]) i++;
    const [a, y0] = R[i - 1], [b, y1] = R[i]; let y = y0 + (y1 - y0) * Math.max(0, Math.min(1, (e - a) / (b - a)));
    if (id === 'river') y += smooth((-21 - z) / 1.4) * (3.1 - (x > FALLS.x0 && x < FALLS.x1 ? 0.7 : 0) + Math.sin(x * 0.4) * 0.4 + Math.max(0, -26 - z) * 0.3) + (z > -21 && z < -4 ? smooth((e - 1.15) / 0.9) * 1.6 : 0);
    if (id === 'deep' && z < 2) y += Math.min(11, Math.max(0, e - 1.22) * 8) * (0.45 + 0.35 * Math.sin(x * 0.42 + z * 0.2) + 0.3 * Math.sin(z * 0.5 - x * 0.2)) * smooth((2 - z) / 4);
    return y;
  }

  /** One smooth sheet over the whole zone, its vertices pulled onto the shore and colour lines. */
  protected sheet(id: ZoneId) {
    const g = this.mk(0.22, 1.9), C = 0.72, nx = 140, nz = 78, X0 = -nx * C / 2, Z0 = -46, coats = COATS[id]!, lines = [0.975, ...coats.slice(1).map(q => q[0])], P: V3[][] = [];
    const E = (x: number, z: number) => waterEdge(id, x, z);
    for (let j = 0; j <= nz; j++) {
      P[j] = [];
      for (let i = 0; i <= nx; i++) {
        const ox = X0 + i * C, oz = Z0 + j * C, e = E(ox, oz), L = lines.reduce((a, b) => (Math.abs(b - e) < Math.abs(a - e) ? b : a)); let x = ox, z = oz;
        if (Math.abs(L - e) < 0.07) for (let t = 0; t < 2; t++) {
          const q = E(x, z), dx = (E(x + 0.1, z) - q) / 0.1, dz = (E(x, z + 0.1) - q) / 0.1, m = dx * dx + dz * dz; if (m < 1e-5) break;
          x += (L - q) / m * dx; z += (L - q) / m * dz;
          const d = Math.hypot(x - ox, z - oz), lim = C * 0.48; if (d > lim) { x = ox + (x - ox) * lim / d; z = oz + (z - oz) * lim / d; }
        }
        P[j][i] = [x, this.ground(id, x, z), z];
      }
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = P[j][i], b = P[j][i + 1], c = P[j + 1][i + 1], d = P[j + 1][i], top = Math.max(a[1], b[1], c[1], d[1]), steep = top - Math.min(a[1], b[1], c[1], d[1]); if (top < -1.2) continue;
      const x = (a[0] + c[0]) / 2, z = (a[2] + c[2]) / 2, e = E(x, z);
      let col = coats[0][1]; for (const [t, q] of coats) if (e > t) col = q;
      if (id === 'river' && z < -20.6 && steep > 0.7) col = '#a3aaa2'; else if (id === 'deep' && e > 1.3 && steep > 1.05) col = '#7f9cc6';
      // Split along the diagonal that follows the shore, so the colour lines stay clean.
      if (Math.abs(E(a[0], a[2]) - E(c[0], c[2])) < Math.abs(E(b[0], b[2]) - E(d[0], d[2]))) g.quad(a, d, c, b, col); else g.quad(d, c, b, a, col);
    }
    this.set.add(g.mesh(this.solid));
  }

  protected override land(id: ZoneId, k0: Kit) {
    const k = k0 as ClayKit; this.sheet(id);
    if (id === 'river') this.autumn(k); else if (id === 'sea') this.ripplets(id, '#eefcfa', 20);
  }

  // ------------------------------------------------------------------ the River

  protected autumn(k: ClayKit) {
    const put: [number, number, number][] = [[20, -18, 4.2]], free = (x: number, z: number, r: number) => { if (put.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + r) * 0.93)) return false; put.push([x, z, r]); return true; };
    for (let i = 0, n = 0; i < 2600 && n < 74; i++) {
      const x = (hash(i, 21) - 0.5) * 72, z = -36 + hash(21, i) * 45, e = waterEdge('river', x, z), near = z > -4, r = near ? 0.95 + hash(i, 5) * 0.5 : 1.4 + hash(i, 5) * 0.8;
      // The cliff face and the fall stay bare; near the raft only bushes grow, back from the water.
      if (e < 1.08 + r * 0.06 || (z > -23.4 && z < -18.6 && x < 15) || (z < -19 && x > FALLS.x0 - 2.6 && x < FALLS.x1 + 2.6) || (near && Math.abs(x) < 20 && (Math.abs(x) < 6.6 || z < 2 + r * 0.7)) || !free(x, z, r)) continue;
      n++; this.lump(k, x, this.ground('river', x, z) - 0.08, z, r, MAPLE[Math.floor(hash(i, 9) * 4)], i, near ? 4 : 3, near ? 0.35 : 1);
    }
    for (let i = 0; i < 800; i++) {
      const x = (hash(i, 41) - 0.5) * 48, z = -18 + hash(41, i) * 26, e = waterEdge('river', x, z), q = i % 5;
      if (e < 1.09 || (z > -4 && Math.abs(x) < 6.2) || !free(x, z, 0.62)) continue;
      const y = this.ground('river', x, z); k.at();
      if (q === 0) this.stone(k, x, y - 0.05, z, 0.42 + hash(i, 3) * 0.3, '#a4aaa4');
      else if (q === 1) {
        // Two red toadstools, dotted white.
        for (const [dx, dz, s] of [[0, 0, 1], [0.42, 0.18, 0.66]]) {
          const X = x + dx, Z = z + dz; k.coil([[X, y - 0.05, Z], [X + 0.03, y + 0.4 * s, Z]], 0.13 * s, '#f6e8cc'); k.ball(0.36 * s, '#d8402a', [X + 0.03, y + 0.48 * s, Z], [1, 0.62, 1], 3);
          for (let j = 0; j < 5; j++) k.ball(0.065 * s, '#fff4e0', [X + 0.03 + Math.cos(j * 1.256) * 0.2 * s, y + 0.65 * s, Z + Math.sin(j * 1.256) * 0.2 * s]);
        }
      } else if (q === 2) this.tuft(k, x, y, z, '#b98a2c', '#d0a23a');
      else for (let j = 0; j < 3; j++) this.leaf(k, 0.34, 0.2, 0.1, ['#e8582c', '#f7b23a', '#c83c24'][(i + j) % 3], [x + (hash(i, j) - 0.5) * 0.9, y + 0.06, z + (hash(j, i) - 0.5) * 0.7], i + j * 2, 0.1);
    }
    k.at();
  }

  protected override gorge(k0: Kit) {
    const k = k0 as ClayKit, grey = ['#a9b2ac', '#97a19c', '#bcc3bb', '#8b9691']; k.at();
    for (let i = 0; i < 50; i++) {
      const x = -38 + i * 1.56 + (hash(i, 1) - 0.5), s = 1.15 + hash(i, 2) * 0.8; if (x > FALLS.x0 - 1.7 && x < FALLS.x1 + 1.7) continue;
      k.ball(s, grey[i % 4], [x, 0.3 + hash(i, 3) * 1.1, -21 - hash(i, 4) * 0.5], [0.98, 1.15 + hash(i, 5) * 0.4, 0.8], 3).ball(s * 0.8, grey[(i + 2) % 4], [x + 0.6, 2.2 + hash(i, 6), -21.5], [1.05, 1, 0.8], 3);
    }
    for (const [x, s] of [[FALLS.x0 - 0.7, 1.7], [FALLS.x1 + 0.7, 1.85]]) for (const y of [0, 1.7, 3]) k.ball(s * (1 - y * 0.04), grey[Math.round(y) % 4], [x, y, -20.8], [0.8, 0.85, 0.8], 4);
    BOULDERS.forEach(([x, z, s], i) => {
      k.ball(s, grey[i % 4], [x, 0.12, z], [1.15, 0.85, 1], 4).ball(s * 0.5, '#8da04a', [x - s * 0.15, s * 0.64, z - 0.1], [1.2, 0.32, 1], 3);
      if (s > 1.1) k.ball(s * 0.42, grey[(i + 1) % 4], [x + s * 1.15, 0.05, z + 0.5], [1.2, 0.8, 1], 3);
    });
    // The fall: ropes of blue and white clay hung over the edge, with lumps of foam sliding down them.
    const w = FALLS.x1 - FALLS.x0, n = 17;
    for (let i = 0; i < n; i++) { const x = FALLS.x0 + (i + 0.5) * w / n; k.coil([[x, 3.5, -23.4], [x, 3.6, -21.9], [x, 2.9, -21], [x, 1.4, -20.5], [x, -0.3, -20.2]], 0.3 + hash(i, 3) * 0.06, ['#5fc0cc', '#e6f6f4', '#8ad8da', '#45a8bc', '#c4ecea'][(i * 3 + Math.floor(hash(i, 5) * 2)) % 5]); }
    const b = this.mk(0.05, 0.4); b.ball(0.2, '#ffffff', [0, 0, 0], [0.85, 2.1, 0.8], 3);
    this.fall = new T.InstancedMesh(b.geometry(), this.small, 34); this.fall.frustumCulled = false; this.fall.castShadow = true; this.set.add(this.fall);
    for (let i = 0; i < 13; i++) { const f = this.mk(0.08, 0.6), s = 0.42 + hash(i, 6) * 0.32; f.ball(s, '#f8fdfb', [0, 0, 0], [1.2, 0.75, 0.95], 3).ball(s * 0.6, '#e2f4f2', [s * 0.8, 0, 0.35], 1, 3); this.place(f, FALLS.x0 + 0.2 + i * w / 13, -19.5 + hash(i, 7) * 0.7, this.buoys); }
    // The red gate stands in the shallows, clear of the fishing water.
    const red = '#d63c26', dark = '#3d363a'; k.at(-15.7, 0, -10.6, 0.3, 1.02);
    for (const x of [-1.25, 1.25]) k.coil([[x * 1.06, -0.6, 0], [x, 1.5, 0], [x * 0.97, 3.1, 0]], 0.2, red, t => 1.15 - t * 0.2).cyl(0.34, 0.38, 0.5, dark, [x * 1.04, 0.12, 0]);
    k.box(3.2, 0.26, 0.26, red, [0, 2.45, 0]).box(0.3, 0.5, 0.2, '#f2d48a', [0, 2.82, 0]);
    k.coil([[-2.1, 3.42, 0], [-1.1, 3.2, 0], [0, 3.14, 0], [1.1, 3.2, 0], [2.1, 3.42, 0]], 0.2, '#e04a30').coil([[-2.3, 3.74, 0], [-1.15, 3.48, 0], [0, 3.42, 0], [1.15, 3.48, 0], [2.3, 3.74, 0]], 0.19, dark);
    // The mill: cream walls, dark beams and a roof of rolled tiles.
    k.at(20, this.ground('river', 20, -18) - 0.2, -18.4, -0.16, 0.95);
    k.box(5, 3.2, 3.8, '#efdab2', [0, 1.6, 0]).box(5.3, 0.6, 4.1, '#98a09a', [0, 0.25, 0]).box(5.1, 0.26, 0.22, '#7a4a2c', [0, 3, 1.9]).box(1.05, 1.8, 0.2, '#5c3622', [0.05, 1, 1.94]).box(0.75, 1.7, 0.75, '#98a09a', [1.6, 5.2, -0.5]);
    for (const x of [-2.4, -0.8, 0.9, 2.4]) k.box(0.26, 3, 0.22, '#7a4a2c', [x, 1.6, 1.9]);
    for (const x of [-1.6, 1.65]) k.box(0.85, 0.75, 0.2, '#ffdf86', [x, 1.9, 1.92]);
    for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const y = 4.95 - i * 0.3, z = s * (0.2 + i * 0.37); k.coil([[-2.95, y, z], [0, y - 0.02, z], [2.95, y, z]], 0.25, i % 2 ? '#a8482e' : '#8f3c28'); }
    k.at();
    const h = this.mk(0.06), R = 2.3; h.cyl(0.26, 0.26, 2.4, '#5c3622', [0, 0, -0.4], [Math.PI / 2, 0, 0]);
    for (const z of [-0.45, 0.45]) h.coil(Array.from({ length: 16 }, (_, i): V3 => [Math.cos(i / 16 * TAU) * R, Math.sin(i / 16 * TAU) * R, z]), 0.15, '#a5622f', () => 1, true);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); for (const z of [-0.45, 0.45]) h.bar([0, 0, z], [c * R, s * R, z], 0.1, 0.1, '#c68242'); h.box(0.66, 0.16, 1.15, '#e0a25a', [c * (R + 0.12), s * (R + 0.12), 0], [0, 0, a]); }
    const o = h.mesh(this.solid); o.position.set(16.3, 1.3, -16.4); this.set.add(o); this.wheel = o;
  }

  protected override raft(k0: Kit) {
    const k = k0 as ClayKit, d = this.deck(); k.at();
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 1.98, z0 = -3.1 + [0.35, 0, 0.25, 0, 0.45][i], l = 14, r = 1.02, y = d - 0.92, c = ['#b5713c', '#a46232', '#c27e46'][i % 3];
      k.coil([[x, y, z0 + 0.9], [x, y + 0.03, z0 + l / 3], [x, y, z0 + l]], r, c, t => 1 + 0.03 * Math.sin(t * 20 + i * 2));
      // Bark scored with a tool, and a knot or two.
      for (let q = 0; q < 4; q++) { const a = -0.75 + q * 0.5, zz = z0 + 1.2 + hash(i, q) * 4, at = (v: number, dz: number): V3 => [x + Math.sin(v) * r, y + Math.cos(v) * r, zz + dz]; k.coil([at(a, 0), at(a + 0.04, 1.5), at(a, 3)], 0.045, '#8a4f28'); }
      if (i % 2 === 0) k.add(new T.TorusGeometry(0.16, 0.05, 6, 14).rotateX(Math.PI / 2), '#8a4f28', [x + 0.3, y + r * 0.96, z0 + 5.2 + i * 0.5]);
      for (const z of [-0.7, -0.44, 2.9, 3.16]) k.add(new T.TorusGeometry(r + 0.04, 0.13, 8, 26), z === -0.44 || z === 3.16 ? '#dcc48a' : '#efdcae', [x, y, z]);
    }
    this.kitbag(k, 4, 1.6);
  }

  // ------------------------------------------------------------------ the Sea

  protected override lagoon(k0: Kit) {
    const k = k0 as ClayKit, id: ZoneId = 'sea', put: [number, number, number][] = [[-18.2, -18.6, 1.4], [17.9, -18.6, 1.8]], free = (x: number, z: number, r: number) => { if (put.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + r)) return false; put.push([x, z, r]); return true; };
    for (let i = 0, palms = 0; i < 1500; i++) {
      const x = (hash(i, 21) - 0.5) * 92, z = -38 + hash(21, i) * 46, e = waterEdge(id, x, z), r = hash(i, 27);
      if (e > 0.87 && e < 0.94 && r < 0.4 && free(x, z, 0.75)) {
        // Coral heads that just break the surface.
        const c = ['#f0607e', '#f7984a', '#b46ade', '#f7c84a'][i % 4]; k.at(x, -0.15, z, i);
        for (let q = 0; q < 6; q++) { const a = q * 1.05, l = 0.35 + hash(i, q) * 0.3; k.coil([[0, 0, 0], [Math.cos(a) * 0.2, 0.3, Math.sin(a) * 0.2], [Math.cos(a) * l, 0.5 + hash(q, i) * 0.3, Math.sin(a) * l]], 0.1, c, t => 1 + t * 0.35); }
        continue;
      }
      if (e < 1.06 || (z > -4 && Math.abs(x) < 16)) continue;
      const y = this.ground(id, x, z) - 0.05;
      if (r < 0.45 && e > 1.12 && palms < 34) { if (free(x, z, 1.35)) { palms++; this.palm(k, x, y, z, i); } }
      else if (r < 0.6 && e > 1.18) { if (free(x, z, 0.8)) { k.at(x, y, z, i); for (let q = 0; q < 7; q++) this.leaf(k, 0.95, 0.3, 0.5, q % 2 ? '#5fa83c' : '#7cc04c', [0, 0.1, 0], q * 0.9, 0.8); } }
      else if (r < 0.75) { if (free(x, z, 0.6)) this.stone(k, x, y, z, 0.4 + hash(i, 4) * 0.25, '#cdb48c'); }
      else if (e < 1.18 && free(x, z, 0.55)) {
        // Starfish and shells on the beach.
        k.at(x, y + 0.1, z, i);
        if (i % 2) for (let q = 0; q < 5; q++) k.coil([[0, 0.03, 0], [Math.cos(q * 1.256) * 0.4, 0, Math.sin(q * 1.256) * 0.4]], 0.12, '#f0704a', t => 1.2 - t * 0.6);
        else { k.ball(0.26, '#f9c8b4', [0, 0.1, 0], [1, 0.7, 1.15], 3); for (let q = -2; q <= 2; q++) k.coil([[0, 0.15, 0.25], [q * 0.06, 0.3, 0], [q * 0.1, 0.12, -0.25]], 0.035, '#f09a86'); }
      }
    }
    // A sandcastle with a flag on the left island, a parasol and a towel on the right one.
    k.at(-18.2, this.ground(id, -18.2, -18.6) - 0.05, -18.6, 0.2, 1.1); k.box(1.5, 0.6, 1.1, '#e9c684', [0, 0.3, 0]);
    for (const [x, z, h] of [[-0.75, -0.5, 0.9], [0.75, -0.5, 0.9], [-0.75, 0.5, 0.8], [0.75, 0.5, 0.8], [0, 0, 1.35]]) k.cyl(0.24, 0.32, h, '#f2d598', [x, h / 2, z]).cyl(0.04, 0.3, 0.4, '#d8a860', [x, h + 0.18, z]);
    k.bar([0, 1.6, 0], [0, 2.3, 0], 0.04, 0.04, '#8a5430').flat([[0, 0], [0.6, 0.16], [0, 0.34]], '#e8452f', 0.07, [0.02, 1.92, 0]);
    k.at(17.9, this.ground(id, 17.9, -18.6), -18.6, 0.3); k.bar([0, 0, 0], [0.25, 2.2, 0], 0.08, 0.08, '#f6ecd8');
    for (let i = 0; i < 8; i++) this.leaf(k, 1.55, 1.15, 0.28, i % 2 ? '#fff4e2' : '#ee4f3a', [0.25, 2.25, 0], i * TAU / 8, 0.02);
    k.ball(0.14, '#ffd04a', [0.25, 2.36, 0]).box(1.9, 0.12, 0.9, '#3fa8c8', [0.5, 0.08, 1]).box(0.5, 0.2, 0.7, '#fff4e2', [-0.2, 0.2, 1]); k.at();
    // A lighthouse on its rock at the right, a crab on another nearer by.
    for (const [x, z, s, c] of [[16.4, -12.5, 1.5, '#b39c7c'], [17.8, -11.8, 0.9, '#c4ad8a'], [15.3, -11.6, 0.6, '#a38d70'], [15.6, -4.6, 1.2, '#b9a27e'], [16.9, -5.4, 0.8, '#a8916e'], [14.5, -3.9, 0.45, '#c4ad8a'], [-16.4, -5.6, 1.1, '#b9a27e'], [-17.6, -6.5, 0.8, '#a8916e']] as const) k.ball(s, c, [x, 0.02, z], [1.15, 0.65, 1], 4);
    k.at(16.5, 0.75, -12.6); for (let i = 0; i < 5; i++) k.cyl(0.66 - i * 0.07, 0.72 - i * 0.07, 0.6, i % 2 ? '#fff4e2' : '#e0432e', [0, 0.28 + i * 0.56, 0]);
    k.cyl(0.5, 0.5, 0.16, '#5a4a48', [0, 2.94, 0]).cyl(0.26, 0.28, 0.5, '#ffe27a', [0, 3.22, 0]).cyl(0.06, 0.42, 0.42, '#e0432e', [0, 3.62, 0]).ball(0.09, '#ffd04a', [0, 3.88, 0]);
    k.at(15.6, 0.8, -4.3, -0.2, 1.25); k.ball(0.36, '#e5472e', [0, 0.14, 0], [1.25, 0.65, 0.9], 4);
    for (const s of [-1, 1]) {
      k.coil([[s * 0.3, 0.12, 0.1], [s * 0.62, 0.2, 0.28], [s * 0.56, 0.36, 0.46]], 0.07, '#e5472e').ball(0.16, '#f0603c', [s * 0.52, 0.42, 0.5], [0.8, 1, 1.1], 3);
      k.coil([[s * 0.1, 0.3, 0.2], [s * 0.12, 0.5, 0.24]], 0.035, '#e5472e').ball(0.075, '#fff8ea', [s * 0.12, 0.54, 0.24]).ball(0.04, '#1c1712', [s * 0.12, 0.56, 0.3]);
      for (let q = 0; q < 3; q++) k.coil([[s * 0.3, 0.1, -0.1 - q * 0.08], [s * 0.6, 0.16, -0.12 - q * 0.14], [s * 0.68, -0.06, -0.14 - q * 0.17]], 0.045, '#c93a24');
    }
    k.at();
    for (const [x, z, c] of [[-10.5, -20.5, '#e84a34'], [9.5, -21, '#ffc73a'], [-15.5, -12, '#ffc73a']] as const) {
      const b = this.mk(0.06); b.cyl(0.62, 0.8, 0.5, c, [0, 0.1, 0]).cyl(0.48, 0.62, 0.46, '#fff4e2', [0, 0.52, 0]).cyl(0.34, 0.48, 0.46, c, [0, 0.94, 0]).cyl(0.22, 0.34, 0.4, '#fff4e2', [0, 1.32, 0]).ball(0.2, '#ffe27a', [0, 1.62, 0]).ring(0, 0, 0, 0.95, 0.95, 0.13, '#eefcfa');
      this.place(b, x, z, this.buoys);
    }
  }
  protected palm(k: ClayKit, x: number, y: number, z: number, i: number) {
    const top: V3 = [0.75, 3.1, 0]; k.at(x, y, z, i * 2.2, 1 + hash(i, 4) * 0.35); k.coil([[0, -0.1, 0], [0.12, 1.2, 0], top], 0.2, '#a9743f', t => 1.25 - t * 0.4 + 0.09 * Math.sin(t * 44));
    for (let q = 0; q < 8; q++) this.leaf(k, 1.75, 0.56, 0.62, ['#3f8f3c', '#58a844', '#74bf50'][q % 3], top, q * TAU / 8 + hash(i, q) * 0.3, 0.42);
    for (const [dx, dz] of [[0.18, 0.14], [-0.14, 0.16], [0.02, -0.2]]) k.ball(0.17, '#7a4628', [top[0] + dx, 2.98, dz], 1, 3);
  }

  /** The rowing boat: planks rolled as long coils and stacked from keel to rim. */
  protected override boat(k0: Kit) {
    const k = k0 as ClayKit, N = 18, R = 6.4, cz = -0.3, half = (t: number) => 2.5 * (1 - Math.pow(Math.abs(t), 2.7)); k.at();
    const rows: [number, number, number, number, string][] = [[0.62, -0.28, 0.3, 0.9, '#8f5228'], [0.82, 0.02, 0.28, 0.75, '#a9652f'], [0.93, 0.32, 0.26, 0.6, '#bf7a3e'], [0.99, 0.6, 0.25, 0.5, '#a9652f'], [1.02, 0.86, 0.24, 0.45, '#c9864a'], [1.03, 1.1, 0.23, 0.42, '#f0c484']];
    for (const [w, y, r, u, c] of rows) for (const s of [1, -1]) k.coil(Array.from({ length: N + 1 }, (_, i): V3 => { const t = i / N * 2 - 1; return [t * (R - 0.2 + y * 0.2), y + u * t ** 4, cz + s * (half(t) * w + 0.04)]; }), r, c);
    for (const s of [-1, 1]) k.coil([[s * (R - 0.5), -0.3, cz], [s * (R + 0.02), 0.7, cz], [s * (R + 0.1), 1.8, cz]], 0.25, '#f0c484');
    // Floor boards run across, so each is cut to the hull.
    for (let i = 0; i < 12; i++) { const x = -5.2 + i * 0.945; k.box(0.92, 0.3, Math.max(0.6, half(Math.min(1, (Math.abs(x) + 0.35) / R)) * 1.86), ['#cf8f4e', '#bd7c40', '#da9d5c'][i % 3], [x, 0.36, cz]); }
    for (let i = 0; i < 9; i++) { const x = -4.4 + i * 1.1; k.box(1.3, 0.3, half(Math.min(1, (Math.abs(x) + 0.65) / R)) * 1.8, '#7a4624', [x, 0.2, cz]); }
    for (const x of [-4.5, 4.5]) k.box(0.8, 0.24, half(x / R) * 1.9, '#ecb873', [x, 0.92, cz]);
    for (const s of [1, -1]) k.bar([-3.1, 1.36, cz + 2.45 * s], [1.6, 1.4, cz + 2.6 * s], 0.09, 0.09, '#8f5228').ball(0.5, '#d89a58', [2.1, 1.38, cz + 2.6 * s], [1.2, 0.24, 0.5], 3);
    k.at(3.1, 0.5, 1); for (let i = 0; i < 3; i++) k.ring(0, 0.1 + i * 0.14, 0, 0.42 - i * 0.05, 0.42 - i * 0.05, 0.09, i % 2 ? '#dcc48a' : '#efdcae'); k.at();
  }

  // ------------------------------------------------------------------ the Deep Sea

  protected override fjord(k0: Kit) {
    const k = k0 as ClayKit, id: ZoneId = 'deep', d = this.deck(), snow = '#f4f9ff', put: [number, number, number][] = [[11.6, 2.7, 2.4], [-8.3, 2, 2.2], [8.2, 2.4, 1.2]], free = (x: number, z: number, r: number) => { if (put.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + r)) return false; put.push([x, z, r]); return true; };
    for (let i = 0, n = 0; i < 1800; i++) {
      const x = (hash(i, 21) - 0.5) * 78, z = -42 + hash(21, i) * 50, e = waterEdge(id, x, z), r = hash(i, 27), s = 0.9 + hash(i, 5) * 0.5;
      if (e < 1.07 || (z > -3 && Math.abs(x) < (r < 0.45 ? 15.5 : 7))) continue;
      const y = this.ground(id, x, z) - 0.06;
      if (r < 0.45) {
        if (n >= 62 || !free(x, z, 1.2 * s)) continue;
        n++; k.at(x, y, z, i, s * 1.7); k.coil([[0, -0.1, 0], [0, 0.5, 0]], 0.14, '#6a4a3c').ball(0.16, snow, [0, 1.94, 0]);
        for (const [q, h, yy] of [[0.74, 0.7, 0.72], [0.58, 0.64, 1.16], [0.4, 0.62, 1.58]]) { k.cyl(q * 0.2, q, h, '#2f6f7c', [0, yy, 0]); for (let j = 0; j < 4; j++) k.ball(q * 0.36, snow, [Math.cos(j * 1.571 + yy * 3) * q * 0.5, yy + h * 0.12, Math.sin(j * 1.571 + yy * 3) * q * 0.5], [1.15, 0.6, 1.15], 2); }
      } else if (r < 0.6) { if (free(x, z, 0.8)) { this.stone(k, x, y, z, 0.6 * s, '#7c92b6'); k.ball(0.5 * s, snow, [x, y + 0.48 * s, z], [1.2, 0.45, 1], 3); } }
      else if (r < 0.72) { if (free(x, z, 0.7)) { k.at(x, y, z, r * 90, s); for (let q = 0; q < 4; q++) k.add(new T.CylinderGeometry(0.07, 0.3 - q * 0.03, 1.6 - q * 0.3, 6, 3), q % 2 ? '#9ad4f4' : '#c6ebff', [(q - 1.5) * 0.4, 0.6 - q * 0.1, (q % 2) * 0.35], [(q - 1) * 0.2, q, (1.5 - q) * 0.28]); } }
      else if (free(x, z, 1)) { k.at(); k.ball(0.8 * s, snow, [x, y, z], [1.4, 0.35, 1], 3); }
    }
    // An igloo of clay blocks on the right, its door toward the camera.
    k.at(11.6, d - 0.1, 2.7, -0.3); k.ball(1.75, '#6f9fd0', [0, 0, 0], [1, 0.95, 1], 4).ball(0.5, '#cfe2f6', [0, 1.68, 0], [1, 0.4, 1], 3);
    for (let r = 0; r < 5; r++) { const a = 0.14 + r * 0.29, R = 1.74 * Math.cos(a), n = Math.max(4, Math.round(R * 6.28 / 0.78)); for (let i = 0; i < n; i++) { const q = (i + (r % 2) / 2) / n * TAU; k.box(R * 5.45 / n, 0.41, 0.36, ['#cfe2f6', '#b9d3ee', '#dcebfa'][(i + r) % 3], [Math.cos(q) * R, 1.7 * Math.sin(a), Math.sin(q) * R], [0, Math.PI / 2 - q, 0]); } }
    for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI; k.box(0.42, 0.36, 1.1, i % 2 ? '#cfe2f6' : '#a9c8e8', [-0.3 + Math.cos(a) * 0.72, 0.12 + Math.sin(a) * 0.86, 1.9], [0, 0, a - Math.PI / 2]); } k.ball(0.62, '#2c3f66', [-0.3, 0.2, 1.75], [1, 1.1, 0.9], 3);
    // A snowman, and the camp: a fire in a ring of stones under a rack of drying fish.
    const m = this.mk(0.08); m.at(8.2, d - 0.1, 2.4, -0.3, 0.95); m.ball(0.8, snow, [0, 0.55, 0], [1, 0.9, 1], 4).ball(0.58, snow, [0, 1.5, 0], 1, 4).ball(0.42, snow, [0, 2.22, 0], 1, 4).coil([[0, 2.2, 0.36], [0.04, 2.18, 0.86]], 0.09, '#f5852c', t => 1.2 - t * 0.9);
    m.ring(0, 1.92, 0, 0.42, 0.42, 0.12, '#d63c32').coil([[0.28, 1.9, 0.34], [0.34, 1.6, 0.56], [0.3, 1.3, 0.58]], 0.11, '#d63c32').cyl(0.34, 0.36, 0.5, '#33405e', [0, 2.78, 0]).cyl(0.54, 0.54, 0.1, '#33405e', [0, 2.54, 0]);
    for (const s of [-1, 1]) m.ball(0.06, '#1c1c28', [s * 0.15, 2.32, 0.37]).coil([[s * 0.5, 1.55, 0], [s * 1, 1.85, 0.1], [s * 1.25, 2.15, 0.1]], 0.06, '#7a5030'); for (const y of [1.35, 1.6]) m.ball(0.06, '#1c1c28', [0, y, 0.58]); this.set.add(m.mesh(this.solid));
    k.at(-8.3, d, 2); for (let i = 0; i < 9; i++) k.ball(0.24, i % 2 ? '#7c92b6' : '#93a8c8', [Math.cos(i * 0.698) * 0.85, 0.06, Math.sin(i * 0.698) * 0.85], [1, 0.8, 1], 3);
    for (let i = 0; i < 4; i++) { const c = Math.cos(i * 0.785) * 0.65, s = Math.sin(i * 0.785) * 0.65; k.bar([c, 0.12, s], [-c, 0.22, -s], 0.12, 0.12, '#7a4a2c'); }
    for (const s of [-1, 1]) k.bar([s * 1.5, -0.1, -0.2], [s * 1.5, 1.7, -0.2], 0.1, 0.09, '#8a5a3c'); k.bar([-1.75, 1.62, -0.2], [1.75, 1.62, -0.2], 0.08, 0.08, '#8a5a3c');
    for (const x of [-0.8, 0, 0.8]) k.ball(0.2, '#9fc0dc', [x, 1.14, -0.2], [0.7, 1.7, 0.45], 3).ball(0.15, '#86a9c9', [x, 0.76, -0.2], [1, 0.5, 0.35]); k.at();
    const f = this.mk(0.04, 0.4); f.coil([[0, 0, 0], [0.05, 0.5, 0], [0, 1.1, 0]], 0.22, '#ffd24a', t => 1.2 - t);
    for (let i = 0; i < 6; i++) { const c = Math.cos(i * 1.047), s = Math.sin(i * 1.047); f.coil([[c * 0.3, 0, s * 0.3], [c * 0.34, 0.35, s * 0.34], [c * 0.08, 0.7 + hash(i, 2) * 0.2, s * 0.08]], 0.17, i % 2 ? '#ff7a1e' : '#ff9c2e', t => 1.2 - t * 0.95); }
    this.place(f, -8.3, 2, this.sway, this.lit).position.y = d + 0.1;
    this.kitbag(k, 4.5, 1.5);
    for (const [x, z, s, birds] of [[-14.2, -16.2, 1, 0], [14.6, -13.6, 1.2, 2], [-14.4, -4.8, 1.15, 1], [14.6, -3.6, 0.9, 1], [3.4, -23, 1.2, 0], [-1.6, -26, 0.8, 0]]) {
      const b = this.mk(0.12, 0.8); b.cyl(s * 1.1, s * 1.16, 0.4, '#8cc4ec', [0, 0, 0]).cyl(s * 1.04, s * 1.1, 0.26, snow, [0, 0.22, 0]); if (!birds) b.ball(s * 0.5, '#e6f0fc', [s * 0.2, 0.42, 0], [1.1, 0.7, 1], 3);
      for (let q = 0; q < birds; q++) this.penguin(b, (q - (birds - 1) / 2) * 0.95, 0.32, q * 0.25, x > 0 ? -1.1 + q * 0.5 : 1.1, q ? 0.8 : 1);
      this.place(b, x, z, this.buoys);
    }
  }
  protected penguin(k: ClayKit, x: number, y: number, z: number, ry: number, s: number) {
    k.at(x, y, z, ry, s * 1.15); k.ball(0.4, '#2a3550', [0, 0.46, 0], [0.95, 1.2, 0.9], 4).ball(0.34, '#f8f6ee', [0, 0.42, 0.14], [0.85, 1.12, 0.76], 4).ball(0.29, '#2a3550', [0, 1.02, 0], 1, 4).coil([[0, 0.98, 0.24], [0, 0.95, 0.48]], 0.08, '#f59a2c', t => 1.2 - t * 0.8);
    for (const q of [-1, 1]) k.ball(0.11, '#f8f6ee', [q * 0.12, 1.06, 0.21], [1, 1.2, 0.6]).ball(0.045, '#14141c', [q * 0.12, 1.07, 0.28]).ball(0.16, '#222c44', [q * 0.4, 0.5, 0.02], [0.45, 1.7, 0.9], 3).ball(0.13, '#f59a2c', [q * 0.16, 0.02, 0.18], [1, 0.45, 1.5]);
    k.at();
  }

  // ------------------------------------------------------------------ the Abyss

  protected override temple(k0: Kit, glow0: Kit) {
    const k = k0 as ClayKit, glow = glow0 as ClayKit, d = this.deck(), pale = ['#b79fd2', '#a78ec6', '#c6b0de'];
    TERRACES.forEach(([x0, x1, z0, z1], i) => {
      const a0 = Math.max(x0, -34), a1 = Math.min(x1, 34), w = a1 - a0, l = z1 - z0, top = i ? 0.6 : d, nx = Math.max(1, Math.round(w / 2)), nz = Math.max(1, Math.round(l / 2));
      k.box(w, top + 2.2, l, '#6c5296', [(a0 + a1) / 2, (top - 2.2) / 2 - 0.14, (z0 + z1) / 2]);
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
        const h = hash(a + i * 7, b); if (i && h < 0.05) continue;
        k.box(w / nx - 0.05, 0.36, l / nz - 0.05, pale[Math.floor(h * 3)], [a0 + (a + 0.5) * w / nx, top - 0.18 - (i && h > 0.86 ? 0.12 : 0), z0 + (b + 0.5) * l / nz], [(hash(a, b + 3) - 0.5) * (i ? 0.05 : 0), (hash(b, a) - 0.5) * 0.04, 0]);
      }
    });
    // A seal of rolled clay glows under the crew.
    glow.ring(0, d + 0.02, 0.5, 2.5, 2.5, 0.07, '#b45cf0').ring(0, d + 0.02, 0.5, 1.5, 1.5, 0.055, '#e07af0');
    for (let i = 0; i < 8; i++) { const c = Math.cos(i * TAU / 8), s = Math.sin(i * TAU / 8); glow.coil([[c * 1.6, d + 0.03, 0.5 + s * 1.6], [c * 2.4, d + 0.03, 0.5 + s * 2.4]], 0.05, '#b45cf0'); }
    const column = (x: number, z: number, h: number, y: number, whole: boolean) => {
      k.at(x, y, z, hash(x, z)); k.box(1.6, 0.5, 1.6, '#8f76b4', [0, 0.1, 0]).ring(0, 0.48, 0, 0.56, 0.56, 0.2, '#c6b0de').cyl(0.44, 0.48, h, '#8f76b4', [0, 0.5 + h / 2, 0]);
      for (let i = 0; i < 8; i++) { const c = Math.cos(i * TAU / 8), s = Math.sin(i * TAU / 8), hh = whole ? h : h - hash(i, x) * 0.8; k.coil([[c * 0.46, 0.55, s * 0.46], [c * 0.41, 0.5 + Math.max(0.3, hh), s * 0.41]], 0.175, i % 2 ? '#b79fd2' : '#c6b0de'); }
      if (whole) k.ring(0, h + 0.6, 0, 0.56, 0.56, 0.2, '#c6b0de').box(1.6, 0.42, 1.6, '#d2bee8', [0, h + 0.98, 0]);
      k.at();
    };
    for (const [x, z, s] of COLUMNS) if (z > -21.3) column(x, z, [4.2, 2.4, 0.9][s], 0, s === 0);
    for (const x of [-7.6, -4.6, 4.6, 7.6]) column(x, -24, 5.2, 0.6, true);
    k.box(18.4, 1, 2.4, '#c6b0de', [0, 7.5, -24]).box(17.4, 6.4, 0.8, '#57407e', [0, 3.6, -27]).flat([[-9.6, 0], [9.6, 0], [0, 3.6]], '#b79fd2', 1.4, [0, 8.1, -24]);
    glow.box(3.4, 4.8, 0.4, '#c060ff', [0, 3, -26.6]).ball(0.7, '#ff9af0', [0, 9.3, -22.6], [1, 1, 0.4], 3);
    for (let i = 0; i < 4; i++) k.box(5 + i * 0.5, 0.4, 0.75, pale[i % 3], [0, 0.45 - i * 0.22, -21.4 + i * 0.55]);
    // Stone heads with lit eyes.
    for (const [x, z, ry] of [[-18.3, -13.6, 0.5], [18.4, -10.4, -0.5], [-18.4, -24.6, 0.4], [18.6, -23.4, -0.4]]) {
      k.at(x, 0.5, z, ry, 1.2); k.box(2, 0.5, 1.8, '#8f76b4', [0, 0.2, 0]).box(1.5, 2.5, 1.3, '#a78ec6', [0, 1.6, 0]).box(1.65, 0.5, 0.6, '#c6b0de', [0, 2.25, 0.5]).box(0.4, 1, 0.5, '#c6b0de', [0, 1.75, 0.75]).coil([[-0.42, 0.95, 0.68], [0, 1.02, 0.78], [0.42, 0.95, 0.68]], 0.13, '#8f76b4');
      for (let i = -2; i <= 2; i++) k.coil([[i * 0.28, 2.7, 0.1], [i * 0.36, 3.2 - Math.abs(i) * 0.12, 0], [i * 0.46, 3.5 - Math.abs(i) * 0.2, -0.2]], 0.16, '#8f6cc4', t => 1.2 - t * 0.6);
      k.at(); glow.at(x, 0.5, z, ry, 1.2); for (const q of [-0.42, 0.42]) glow.ball(0.17, '#7ff0ff', [q, 1.9, 0.68], 1, 3); glow.at();
    }
    const gem = (x: number, z: number, y: number, s: number, i: number) => { for (let q = 0; q < 5; q++) glow.add(new T.CylinderGeometry(0.05 * s, (0.26 - q * 0.02) * s, (1.6 - q * 0.22) * s, 6, 3), [['#f07ae0', '#ff9af0'], ['#9a5cf0', '#b98aff'], ['#48b4f0', '#86d8ff']][i % 3][q % 2], [x + (hash(q, i) - 0.5) * 1.1 * s, y + 0.5 * s, z + (hash(i, q) - 0.5) * 0.9 * s], [(hash(q, 2) - 0.5) * 0.9, q, (hash(2, q) - 0.5) * 0.9]); };
    ([[-16.6, -16.4, 0.3, 1.2], [17.8, -12, 0.5, 1.3], [-5.2, 2.6, d, 0.6], [-13, 2.4, 0.5, 1], [13, 2, 0.5, 1.1], [3.2, -22.4, 0.6, 1], [-3.2, -22.4, 0.6, 1], [-21, -10.4, 0.6, 1.5], [22, -6.4, 0.6, 1.6]] as const).forEach(([x, z, y, s], i) => gem(x, z, y, s, i));
    // Glowing mushrooms, sea anemones and rubble on the terraces.
    for (let i = 0; i < 110; i++) {
      const t = TERRACES[1 + Math.floor(hash(i, 4) * 7)], x = t[0] + hash(i, 1) * (t[1] - t[0]), z = t[2] + hash(1, i) * (t[3] - t[2]), q = i % 4; if (Math.abs(x) > 26 || z < -24 || (Math.abs(x) < 8 && z < -20)) continue;
      if (q === 0) for (const [dx, s] of [[0, 1], [0.45, 0.7], [-0.36, 0.55]]) { k.coil([[x + dx, 0.5, z], [x + dx + 0.04, 0.6 + 0.5 * s, z]], 0.1 * s, '#e0d0f0'); glow.ball(0.36 * s, i % 8 ? '#54d8e8' : '#f07ad8', [x + dx + 0.04, 0.66 + 0.5 * s, z], [1, 0.6, 1], 3); }
      else if (q === 1) { k.ball(0.34, '#7a3f9c', [x, 0.7, z], [1.1, 0.8, 1.1], 3); for (let j = 0; j < 9; j++) { const c = Math.cos(j * 0.698), s = Math.sin(j * 0.698); k.coil([[x + c * 0.15, 0.85, z + s * 0.15], [x + c * 0.4, 1.15, z + s * 0.4], [x + c * 0.55, 1.35, z + s * 0.55]], 0.075, j % 2 ? '#f08ac8' : '#e070b8'); } }
      else k.ball(0.25 + hash(i, 2) * 0.35, pale[i % 3], [x, 0.68, z], [1.1, 0.75, 1], 3);
    }
    // Something large lives below: tentacles curl up at the edges of the fishing water.
    for (const [x, z, s, f] of [[-14.7, -10.5, 1.15, 1], [15, -15.8, 1.2, -1], [14.7, -4.9, 0.95, -1], [-14.6, -5, 0.8, 1]]) {
      const b = this.mk(0.06), P = [[0, -0.9, 0], [f * -0.25, 0.6, 0], [f * -0.5, 1.9, 0.05], [f * -0.1, 2.9, 0.1], [f * 0.65, 2.95, 0.15], [f * 0.8, 2.35, 0.2], [f * 0.35, 2.15, 0.24]].map(p => p.map(v => v * s) as V3), cur = new T.CatmullRomCurve3(P.map(p => new T.Vector3(...p)));
      b.coil(P, 0.46 * s, '#8a3fb4', t => 1.15 - t * 0.85).ring(0, 0.03, 0, 0.75 * s, 0.75 * s, 0.1, '#c79cf0');
      // Suckers run up the inside of the curl.
      for (let i = 0; i < 11; i++) { const t = 0.24 + i * 0.065, p = cur.getPoint(t), n = cur.getTangent(t), r = 0.46 * s * (1.15 - t * 0.85); b.ball(r * 0.4, '#f2a2dc', [p.x + n.y * f * r * 0.7, p.y - n.x * f * r * 0.7, p.z + r * 0.6], [1, 1, 0.8], 2); }
      this.place(b, x, z, this.sway);
    }
  }

  protected override lamps(id: ZoneId, k0: Kit) {
    const k = k0 as ClayKit, ab = id === 'abyss', d = this.deck(), c = ab ? ['#f07ad8', '#ffb0ee'] : ['#54c4f0', '#a4e6ff'];
    for (let i = 0; i < (ab ? 5 : 3); i++) {
      const x = (i % 2 ? -1 : 1) * (13.9 + hash(i, 62) * 0.8), z = -18.2 + i * (ab ? 3.4 : 4.4), b = this.mk(0.05, 0.5);
      b.add(new T.SphereGeometry(0.5, 18, 10, 0, TAU, 0, 1.75), c[0], [0, 0.42, 0]).ring(0, 0.36, 0, 0.48, 0.48, 0.09, c[1]);
      for (let q = 0; q < 6; q++) { const u = Math.cos(q * 1.05), v = Math.sin(q * 1.05); b.coil([[u * 0.3, 0.36, v * 0.3], [u * 0.42, 0.08, v * 0.42], [u * 0.3, -0.25, v * 0.3]], 0.065, c[1]); }
      this.place(b, x, z, this.buoys, this.lit);
    }
    k.at(); k.coil([[5.3, d - 0.1, -0.6], [5.35, d + 1.4, -0.6], [5.2, d + 2.5, -0.6], [4.75, d + 2.85, -0.6], [4.4, d + 2.7, -0.6]], 0.11, '#7a4e34', t => 1.3 - t * 0.5).ball(0.3, '#7a4e34', [5.3, d + 0.05, -0.6], [1.2, 0.6, 1.2], 3).cyl(0.1, 0.26, 0.2, '#5a3a2c', [4.4, d + 2.55, -0.6]);
    const lamp = this.mk(0.03); lamp.ball(0.3, ab ? '#e0b8ff' : '#ffd88a', [4.4, d + 2.25, -0.6], [1, 1.1, 1], 3); this.set.add(lamp.mesh(this.lit, false));
  }

  // ------------------------------------------------------------------ the aquarium, and movement

  /** A low clay basin of water instead of a glass box. */
  protected override makeTank(): T.Object3D {
    const k = this.mk(0.05, 0.6), w = 0.95, l = 0.52;
    for (let i = 0; i < 3; i++) { const y = 0.13 + i * 0.18; k.coil([[-w, y, -l], [0, y, -l * 1.06], [w, y, -l], [w * 1.05, y, 0], [w, y, l], [0, y, l * 1.06], [-w, y, l], [-w * 1.05, y, 0]], 0.13, ['#d2694a', '#e2805a', '#efa07a'][i], () => 1, true); }
    k.box(1.9, 0.34, 1.02, '#4fb4d4', [0, 0.2, 0]).ball(0.14, '#f2d48a', [-0.62, 0.4, -0.25], [1.2, 0.6, 1]);
    k.coil([[0.6, 0.34, -0.24], [0.64, 0.6, -0.22], [0.56, 0.82, -0.24]], 0.06, '#5fae4a', t => 1.2 - t * 0.6).coil([[0.72, 0.34, -0.2], [0.78, 0.52, -0.2], [0.76, 0.66, -0.2]], 0.05, '#4c9a3e');
    return k.mesh(this.small);
  }

  protected override animate() {
    super.animate(); const t = this.time;
    this.sway.forEach((o, i) => { o.rotation.z = Math.sin(t * 1.1 + i * 1.7) * 0.09; o.rotation.y = Math.sin(t * 0.7 + i * 2.3) * 0.14; o.scale.y = 1 + Math.sin(t * 1.6 + i) * 0.035; });
    if (!this.fall) return;
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), v = new T.Vector3(), w = FALLS.x1 - FALLS.x0;
    for (let i = 0; i < this.fall.count; i++) {
      const k = (t * (0.55 + hash(i, 2) * 0.25) + hash(i, 4)) % 1;
      this.fall.setMatrixAt(i, m.compose(p.set(FALLS.x0 + 0.3 + hash(i, 8) * (w - 0.6), 3.5 - k * 3.6, -21.35 + Math.sqrt(k) * 1.35), q.setFromEuler(e.set(0.35 - k * 0.2, 0, 0)), v.setScalar(0.7 + hash(i, 6) * 0.6)));
    }
    this.fall.instanceMatrix.needsUpdate = true;
  }
}
