// The "Claymation" art style (GDD §11.6): everything modelled from coloured clay, moving at twelve poses a
// second like stop motion. It takes the low-poly world and builds it with ClayKit, so every zone, person and
// fish comes out as clay; the Pond, its pier and the crew are modelled here, the other zones in clayzones.ts.
import * as T from 'three';
import { ClayZones } from './clayzones';
import type { Person } from './lowpoly';
import type { Env, Figure, FishModel, OwnWater, ViewOpts } from './world';
import type { Kit, V3 } from './kit';
import { ClayKit, clayGlsl } from './claykit';
import { fishGeo } from './fish3d';
import { waterEdge } from '../r2d/board';
import { hash } from '../r2d/pix';
import type { ZoneId } from '../data/species';

const POND: Env = { bg: '#a9c77a', fog: [26, 90], hemi: ['#e6eeff', '#c0b288', 2.05], sun: ['#ffe2b4', 3.5], water: ['#55bfd8', '#2f9fce', '#1f84bf', '#176aa6'], glint: '#d8f2f4', alpha: 1, bed: '#17607c', foam: '#f2faf8', shadow: '#0d3f6c', shadowA: 0.94, line: '#fffaf0' };
const LEAVES = [['#357f36', '#4b9c3b', '#6fb848'], ['#27704a', '#378a56', '#55a562'], ['#d2561f', '#ea7c30', '#f59c48'], ['#4f9636', '#69b040', '#93c850']];

/** Lily pads: place, size, and whether it flowers. */
export const LILIES = [[-12.2, -12.4, 1.05, 1], [-10.7, -14.2, 0.72, 0], [12.4, -11.6, 1.1, 1], [11.4, -13.6, 0.78, 0], [11.2, -5.4, 0.85, 0], [-11.6, -5, 0.9, 0], [-12.9, -8.4, 0.62, 0], [5.6, -17.9, 0.7, 0], [-4.6, -18, 0.82, 1]] as const;

export class Clay extends ClayZones {

  /** Poses per second (0 = smooth). Rings, hooks and fish shadows stay smooth: the player has to time them. */
  protected fps = 12;
  protected beat(t: number) { return this.fps ? Math.floor(t * this.fps) / this.fps : t; }

  constructor(c: HTMLCanvasElement, view: Partial<ViewOpts> = {}, chip: T.BufferGeometry = new T.IcosahedronGeometry(0.62, 1)) {
    super(c, { fov: 30, pitch: 0.78, yaw: 0.05, tilt: 0.45, wave: 0, top: 0.72, look: 'clay', ...view }, chip);
  }
  /** Names this style's fish models in the cache. */
  protected make = 'clay';
  /** Fish with many sides and smooth markings. */
  protected fine = true;
  protected override fishGeo(id: string) { return fishGeo(id, this.fine, () => this.mk(0.05, 0.5), this.make); }
  /** Sheets of blue clay laid on each other: each depth has a pressed edge that catches the light. */
  protected override ownWater(): OwnWater {
    const u = { uniforms: {} as Record<string, T.IUniform> }, head = clayGlsl(u, 0.7);
    return { mat: new T.MeshStandardMaterial({ roughness: 0.6 }), head, uniforms: u.uniforms, body: `
      vec2 p=vW.xz; float e=edgeAt(p),flow=uZone>.5&&uZone<1.5?uT*1.1:0.; vec3 gold=vec3(1.,.68,.16),nC=vec3(0.,1.,0.);
      float dep=depAt(p),q0=.2; vec2 g=vec2(depAt(p+vec2(q0,0.))-dep,depAt(p+vec2(0.,q0))-dep)/q0; float gl=max(length(g),.02); g/=gl;
      vec3 wc=uC[0]; float lip=0.,drop=0.; for(int i=0;i<3;i++){ float m=(dep-(i==0?.13:i==1?.3:.52))/gl; wc=mix(wc,uC[i+1],smoothstep(-.02,.02,m)); lip+=smoothstep(-.02,.0,m)*smoothstep(.2,.02,m); drop+=smoothstep(-.2,0.,m)*step(m,0.); }
      float lit=dot(-g,vec2(-.8,-.6)); wc*=1.+lip*(lit*.3+.06)-drop*(.16-lit*.14);
      vec4 cl=clayAt(vW,vec3(0.,1.,0.)); wc*=.9+.2*cl.w; nC=normalize(vec3(0.,1.,0.)-vec3(cl.x,0.,cl.z)-vec3(g.x,0.,g.y)*lip*.35);
      if(uZone>.5&&uZone<1.5){ float s=sin(p.y*5.3+sin(p.x*.35-flow*.35)*1.6)*sin((p.x-flow*1.6)*.55+sin(p.y*1.9)*2.); wc=mix(wc,uGlint,smoothstep(.9,.95,s)*.75); }
      wc=mix(wc,wc*gold*1.5,uGlow*.35);
      vec3 aur=vec3(0.); if(uAur>.5) for(int i=0;i<3;i++){ float f=float(i),y=-16.5+f*3.6+1.3*sin(p.x*.22+uT*.25+f*2.)+.5*sin(p.x*.7-uT*.4),w=1.+.6*sin(p.x*.4+uT*.6+f),b=1.-abs(p.y-y)/w; aur+=smoothstep(0.,.3,b)*(i==0?vec3(.1,.75,.45):i==1?vec3(.1,.5,.7):vec3(.4,.2,.75)); }
      diffuseColor.rgb=wc;` };
  }
  protected override mood3d(id: ZoneId): Env { return id === 'pond' ? POND : super.mood3d(id); }


  // ------------------------------------------------------------------ the Pond

  protected override land(id: ZoneId, k0: Kit) {
    if (id !== 'pond') { super.land(id, k0); return; }
    const k = k0 as ClayKit;
    this.banks();
    this.woods(k);
    this.lilies();
    this.ripplets(id);
  }

  /** The distance from the pond's middle to a given outline value, so the bank follows the shore exactly. */
  protected reach(a: number, e: number) { let lo = 0, hi = 140; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (waterEdge('pond', Math.cos(a) * m, -10.1 + Math.sin(a) * m) < e) lo = m; else hi = m; } return lo; }

  /** A thick slab of green with the pond pressed out of it, and a rolled lip of sand. */
  protected banks() {
    const g = this.mk(0.3, 2.2), N = 200, SAND = 6;
    const rows: [number, number][] = [[0.9, -0.9], [0.945, -0.3], [0.965, 0.02], [0.985, 0.22], [1.005, 0.32], [1.03, 0.34], [1.05, 0.26], [1.056, 0.42], [1.075, 0.62], [1.11, 0.7]];
    for (let e = 1.2; e < 7; e *= 1.09) rows.push([e, 0.7]);
    const P = rows.map(([e, y]) => Array.from({ length: N }, (_, i): V3 => { const a = i / N * 6.28319, r = this.reach(a, e), x = Math.cos(a) * r, z = -10.1 + Math.sin(a) * r; return [x, y + (e > 1.15 ? this.rise2(x, z, e) : 0), z]; }));
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) { const m = (i + 1) % N; g.quad(P[j][m], P[j + 1][m], P[j + 1][i], P[j][i], j < SAND ? '#e6c48c' : '#7fb53a'); }
    this.set.add(g.mesh(this.solid));
  }
  protected rise2(x: number, z: number, e: number) { const far = Math.max(0, Math.min(1, (e - 1.15) / 1.2)); return far * (0.5 + 0.5 * Math.sin(x * 0.21 + z * 0.13)) * (z < -10 ? 2.2 : 0.3); }
  protected bank(x: number, z: number) { const e = waterEdge('pond', x, z); return 0.66 + (e > 1.15 ? this.rise2(x, z, e) : 0); }

  protected woods(k: ClayKit) {
    const put: [number, number, number][] = [], free = (x: number, z: number, r: number) => { if (put.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + r) * 0.93)) return false; put.push([x, z, r]); return true; };
    for (let i = 0; i < 4200 && put.length < 88; i++) {
      // First a belt of trees round the pond, then the woods behind it.
      const belt = i < 500, t = hash(i, 23) * 6.2832, d = belt ? this.reach(t, 1.17 + hash(i, 24) * 0.12) : 0;
      const x = belt ? Math.cos(t) * d : (hash(i, 21) - 0.5) * 74, z = belt ? -10.1 + Math.sin(t) * d : -34 + hash(21, i) * 44, e = waterEdge('pond', x, z), near = z > -4, r = near ? 1.25 + hash(i, 5) * 0.55 : 1.5 + hash(i, 5) * 0.9;
      // Near trees stand back from the water, so they never cover it.
      if (e < 1.07 + r * 0.06 || (near && (Math.abs(x) < 7.4 || z < 0.9 + r * 0.7)) || !free(x, z, r)) continue;
      const c = LEAVES[hash(i, 8) < 0.16 ? 2 : Math.floor(hash(i, 9) * 4) % 4 === 2 ? 0 : Math.floor(hash(i, 9) * 4)], y = this.bank(x, z) - 0.08;
      this.lump(k, x, y, z, r, c, i, near ? 4 : 3);
    }
    for (let i = 0; i < 900; i++) {
      const x = (hash(i, 41) - 0.5) * 50, z = -27 + hash(41, i) * 34, e = waterEdge('pond', x, z), q = i % 4;
      if (e < 1.12 || (z > -4 && Math.abs(x) < 6.6) || !free(x, z, 0.75)) continue;
      const y = this.bank(x, z);
      if (q === 0) { k.ball(0.42 + hash(i, 3) * 0.3, '#9ba2a6', [x, y + 0.12, z], [1.25, 0.75, 1]); if (i % 8 === 0) k.ball(0.3, '#b2b8ba', [x + 0.65, y + 0.05, z + 0.2], [1.2, 0.75, 1]); }
      else if (q === 1) { const c = ['#f7f0e2', '#ef6f8c', '#b48ae0', '#ffd04a'][i % 16 >> 2]; for (let j = 0; j < 6; j++) { const a = j / 6 * 6.283; k.ball(0.17, c, [x + Math.cos(a) * 0.24, y + 0.16, z + Math.sin(a) * 0.24], [1.1, 0.6, 1.1]); } k.ball(0.15, c === '#ffd04a' ? '#e8742c' : '#f7c22e', [x, y + 0.24, z]); }
      else for (let j = 0; j < 5; j++) { const b = (j - 2) * 0.16; k.coil([[x + b * 0.6, y - 0.05, z], [x + b * 1.3, y + 0.4, z], [x + b * 3, y + 0.85 - Math.abs(b) * 0.7, z]], 0.085, j % 2 ? '#5c9c34' : '#6cae3c', t => 1.2 - t * 0.85); }
    }
  }

  protected lilies() {
    for (const [x, z, s, f] of LILIES) {
      const k = this.mk(0.07, 0.6), a0 = hash(x, z) * 6, n = 26, gap = 0.55, R = (i: number): V3 => { const a = a0 + gap / 2 + i / n * (6.2832 - gap); return [Math.cos(a) * s, 0, Math.sin(a) * s]; };
      // A disc with a wedge pulled out: top, rim and underside.
      for (let i = 0; i < n; i++) { const a = R(i), b = R(i + 1), u = (v: V3, m: number, y: number): V3 => [v[0] * m, y, v[2] * m]; k.tri([0, 0.12, 0], u(b, 0.92, 0.13), u(a, 0.92, 0.13), '#4f9c3c'); k.quad(u(a, 0.92, 0.13), u(b, 0.92, 0.13), u(b, 1, 0.05), u(a, 1, 0.05), '#4f9c3c'); k.quad(u(a, 1, 0.05), u(b, 1, 0.05), u(b, 0.95, -0.05), u(a, 0.95, -0.05), '#3f8432'); }
      for (let i = 2; i < n; i += 5) { const v = R(i); k.coil([[v[0] * 0.12, 0.13, v[2] * 0.12], [v[0] * 0.5, 0.15, v[2] * 0.5], [v[0] * 0.84, 0.14, v[2] * 0.84]], 0.035, '#79bd55'); }
      if (f) { const p = (m: number, r: number, y: number, t: number, w: number, c: string) => { for (let i = 0; i < m; i++) { const a = i / m * 6.283 + r; const q = new T.IcosahedronGeometry(1, 2).scale(0.34 * w, 0.1, 0.17 * w).rotateZ(t).translate(r * 0.9, y, 0).rotateY(a); k.add(q, c); } }; p(8, 0.48, 0.24, 0.45, 1, '#f08aa8'); p(6, 0.26, 0.36, 0.95, 0.95, '#f7adc0'); k.ball(0.15, '#f7c22e', [0, 0.42, 0]); }
      const m = k.mesh(this.small); m.position.set(x, 0.02, z); this.set.add(m); this.pads.push(m);
    }
  }

  protected override pier(k0: Kit) {
    const k = k0 as ClayKit, d = this.deck(), wood = ['#c98846', '#b97a3d', '#d69a58']; k.at(); k.box(8.5, 0.3, 14.6, '#7d4c28', [0, d - 0.2, 5.6]);
    for (let i = 0; i < 15; i++) k.box(9 + hash(i, 2) * 0.5, 0.4, 1.07, wood[i % 3], [(hash(i, 3) - 0.5) * 0.2, d - 0.18 + (hash(i, 6) - 0.5) * 0.05, -1.75 + i * 1.01], [0, (hash(i, 4) - 0.5) * 0.03, 0]);
    for (const x of [-4.6, 4.6]) { k.coil([[x, -0.6, -2.1], [x + 0.05, 0.4, -2.1], [x, d + 0.72, -2.1]], 0.4, '#8a562e', t => 1.1 - t * 0.12); k.ball(0.42, '#e8c080', [x, d + 1.08, -2.1], [1.05, 0.34, 1.05]); }
    // A bucket of bait and the spare tackle box.
    k.at(-3.9, d, 3.3); k.cyl(0.46, 0.34, 0.66, '#3d83a6', [0, 0.36, 0]); k.ring(0, 0.7, 0, 0.44, 0.44, 0.08, '#2c6685'); k.ball(0.3, '#f4a24a', [0, 0.68, 0], [1.2, 0.5, 0.7]);
    k.at(3.95, d, 1.7, 0.3); k.box(1.15, 0.6, 0.75, '#c8452c', [0, 0.32, 0]); k.box(1.2, 0.2, 0.8, '#e0603c', [0, 0.68, 0]); k.coil([[-0.25, 0.78, 0], [-0.2, 0.98, 0], [0.2, 0.98, 0], [0.25, 0.78, 0]], 0.06, '#f0d8a0'); k.ball(0.09, '#ffd04a', [0, 0.5, 0.4]);
    k.at();
  }

  protected override animate() {
    const t = this.time; this.time = this.beat(t); super.animate(); this.time = t;
    this.waves.forEach((w, i) => { const q = this.beat(t * 0.5); w.rotation.y = Math.sin(q * 0.8 + i) * 0.06; w.scale.x = 1 + Math.sin(q * 1.3 + i * 2) * 0.09; w.position.y = 0.03 + Math.sin(q + i) * 0.015; });
  }

  // ------------------------------------------------------------------ people, fish and tackle

  protected override dress(look: string, p: Person, body0: Kit, head0: Kit) {
    const b = body0 as ClayKit, h = head0 as ClayKit;
    for (const x of [-0.14, 0.14]) b.ball(0.14, p.pants, [x, 0.24, 0], [1, 1.4, 1]).ball(0.14, '#59392a', [x, 0.08, -0.04], [1, 0.6, 1.3]);
    b.ball(0.32, look === 'angler' ? '#2f6db0' : p.shirt, [0, 0.58, 0], [1, 1.12, 0.85], 4); b.ball(0.3, p.pants, [0, 0.42, 0], [1.02, 0.62, 0.9]);
    h.ball(0.24, p.skin, [0, 0, 0], 1, 4).ball(0.055, p.skin, [0, -0.02, -0.25]); for (const x of [-0.09, 0.09]) h.ball(0.034, '#1c1712', [x, 0.03, -0.22]);
    if (p.beard) { h.ball(0.2, p.beard, [0, -0.1, -0.08], [1, 0.8, 0.95]); for (const x of [-0.12, 0, 0.12]) h.ball(0.09, p.beard, [x, -0.17, -0.18]); }
    if (p.hat === 'straw') {
      b.box(0.42, 0.42, 0.14, '#e8a23c', [0, 0.58, 0.3]).ball(0.04, '#7a4a24', [0, 0.6, 0.38]); h.ball(0.235, '#6b3d22', [0, -0.02, 0.06]);
      for (let i = 0; i < 8; i++) h.ring(0, 0.06 + i * 0.022, 0, 0.5 - i * 0.048, 0.5 - i * 0.048, 0.043, i % 2 ? '#dfb34a' : '#ecc661');
      [[0.22, 0.24, '#d9402c'], [0.205, 0.3, '#ecc661'], [0.15, 0.345, '#dfb34a'], [0.08, 0.37, '#ecc661']].forEach(([r, y, c]) => h.ring(0, y as number, 0, r as number, r as number, 0.044, c as string)); h.ball(0.16, '#e6bd58', [0, 0.3, 0], [1.2, 0.6, 1.2]);
    } else if (p.hat === 'cap') {
      h.ball(0.265, p.hatC, [0, 0.08, 0.01], [1, 0.85, 1], 4).ball(0.17, p.hatC, [0, 0.07, -0.3], [1.1, 0.22, 1]).ball(0.05, p.band, [0, 0.31, 0]); for (const x of [-1, 1]) h.ball(0.07, '#7a4424', [x * 0.21, -0.05, 0.08]);
      b.ball(0.19, '#4f8f5a', [0, 0.6, 0.24], [1.1, 1.2, 0.7]);
    } else if (p.hat === 'captain') h.ball(0.33, p.hatC, [0, 0.26, 0], [1, 0.42, 1], 4).cyl(0.265, 0.265, 0.12, p.band, [0, 0.14, 0]).ball(0.17, '#1a2030', [0, 0.1, -0.28], [1.1, 0.2, 0.8]).ball(0.05, '#ffd040', [0, 0.19, -0.27]);
    else { h.ball(0.31, p.hatC, [0, 0.03, 0.05], 1, 4).ball(0.1, p.hatC, [0, 0.34, 0.02]); h.coil(Array.from({ length: 10 }, (_, i): V3 => [Math.cos(i * 0.6283) * 0.21, Math.sin(i * 0.6283) * 0.21 + 0.01, -0.2]), 0.055, p.band, () => 1, true); b.cyl(0.11, 0.11, 0.42, '#ffd04a', [0, 0.62, 0.3]).ball(0.05, '#8a949c', [0, 0.86, 0.3]); }
  }
  protected override armShape(p: Person, x: number, k: Kit) { (k as ClayKit).coil([[0, 0, 0], [x * 0.06, -0.12, -0.16], [x * -0.16, -0.05, -0.36]], 0.1, p.hat === 'straw' ? '#3a7cc2' : p.shirt).ball(0.105, p.skin, [x * -0.18, -0.03, -0.42]); }

  protected override makeFigure(look: string): Figure {
    const keep = this.solid; this.solid = this.small; const f = super.makeFigure(look); this.solid = keep;
    let t0 = -1;
    return { obj: f.obj, update: (p, dx, dz, time, busy) => { const t = this.beat(time); if (this.fps && t === t0) return; t0 = t; f.update(p, dx, dz, t, busy); } };
  }
  protected override makeFish(id: string, big: boolean): FishModel {
    const keep = this.solid; this.solid = this.small; const f = super.makeFish(id, big); this.solid = keep;
    const tick = f.tick;
    return { obj: f.obj, tick: (t, flash) => { const s = this.solid; this.solid = this.small; tick(this.fps ? Math.floor(t * 1.2) / 1.2 : t, flash); this.solid = s; } };
  }
  /** Rare and better catches hang inside a halo of clay beads in their colour. */
  protected override makeAura(m: FishModel, c: string) {
    const b = new T.Box3().setFromObject(m.obj).getSize(new T.Vector3()), k = this.mk(0.05, 0.6), rx = Math.max(1.5, b.x * 0.66), ry = Math.max(1.2, b.y * 0.85);
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832; k.ball(i % 2 ? 0.11 : 0.19, i % 2 ? '#fff6e0' : c, [Math.cos(a) * rx, Math.sin(a) * ry, 0]); }
    const q = k.mesh(this.small, false); q.position.z = -0.9; m.obj.add(q);
  }
  protected override makeBobber() {
    const k = this.mk(0.02); k.ball(0.33, (_x, y) => (y > 0.02 ? '#e23d28' : '#f6f0e2'), [0, 0, 0], 1, 5).coil([[0, 0.28, 0], [0.01, 0.45, 0], [0, 0.6, 0]], 0.055, '#e23d28');
    return k.mesh(this.small);
  }
}
