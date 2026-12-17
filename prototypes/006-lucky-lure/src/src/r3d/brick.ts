// The "Toy bricks" art style (GDD §11.6): every zone built from studded bricks, with minifigures for a crew.
// The layouts are the clay world's; brickkit.ts turns each shape into bricks, and what needs a brick-built
// version of its own (ground, lilies, people, water) is here.
import * as T from 'three';
import { Clay, LILIES } from './clay';
import { COATS } from './clayzones';
import { BrickKit, PLATE, UNIT, plastic, studGeo } from './brickkit';
import type { ClayKit } from './claykit';
import type { Kit, Tint, V3 } from './kit';
import type { Person } from './lowpoly';
import type { Env, OwnWater } from './world';
import { fishGeo } from './fish3d';
import { waterEdge } from '../r2d/board';
import { hash } from '../r2d/pix';
import type { ZoneId } from '../data/species';

/** A stud's width on a fish, in metres: fish are built finer than the land, so each kind keeps its shape. */
const FISH_UNIT = 0.2;

/** Eyes and spots are round tiles on a fish's side. */
class FishKit extends BrickKit {
  constructor() { super(FISH_UNIT); }
  override ball(r: number, c: Tint, p: V3 = [0, 0, 0], s: V3 | number = 1) {
    if (r > 0.24) return super.ball(r, c, p, s);
    const z = Math.sign(p[2]) || 1; this.piece(new T.CylinderGeometry(r, r, 0.12, 14).rotateX(Math.PI / 2), c, [p[0], p[1], p[2] + z * 0.1]); return this;
  }
}

const ENV: Record<ZoneId, Env> = {
  pond: { bg: '#4f9a3c', fog: [26, 90], hemi: ['#eef2ff', '#a8b090', 1.9], sun: ['#fff0d4', 3.4], water: ['#7fd0f0', '#3aa4e4', '#1f7cd0', '#1a5fb4'], glint: '#ffffff', alpha: 1, bed: '#1a5fb4', foam: '#ffffff', shadow: '#0c2a64', shadowA: 1, line: '#ffffff' },
  river: { bg: '#d08a34', fog: [26, 90], hemi: ['#f0ecff', '#b89870', 1.9], sun: ['#ffe4bc', 3.5], water: ['#8ce0d8', '#3cb8c0', '#1c8ea6', '#12708e'], glint: '#ffffff', alpha: 1, bed: '#12708e', foam: '#ffffff', shadow: '#08384e', shadowA: 1, line: '#ffffff' },
  sea: { bg: '#6ccce8', fog: [26, 90], hemi: ['#eef6ff', '#a0b8b0', 1.9], sun: ['#fff4d8', 3.5], water: ['#8cecdc', '#34c4d8', '#1498d8', '#1274c0'], glint: '#ffffff', alpha: 1, bed: '#1274c0', foam: '#ffffff', shadow: '#083a78', shadowA: 1, line: '#ffffff' },
  deep: { bg: '#16305a', fog: [22, 84], hemi: ['#a8c8ff', '#4a6490', 1.8], sun: ['#c8dcff', 1.8], water: ['#4ca4d4', '#2468a8', '#183f7c', '#122c60'], glint: '#a8e0ff', alpha: 1, bed: '#040a18', foam: '#a8e0ff', shadow: '#050d24', shadowA: 1, line: '#d0e4f8' },
  abyss: { bg: '#1c0c38', fog: [20, 70], hemi: ['#c8a8ff', '#4a2868', 1.8], sun: ['#dcc0ff', 1.8], water: ['#8450d8', '#6038b4', '#46288c', '#311c68'], glint: '#ff9af0', alpha: 1, bed: '#05020c', foam: '#ff9af0', shadow: '#0c0420', shadowA: 1, line: '#e4ccf8' },
};

export class Brick extends Clay {
  protected override solid: T.Material = plastic();
  protected override lit: T.Material = plastic(0.8);
  protected override small = this.solid as T.MeshStandardMaterial;
  protected override make = 'brick';
  constructor(c: HTMLCanvasElement) { super(c, { look: 'brick' }, new T.BoxGeometry(0.95, 0.95, 0.95)); }
  /** Small models (a low `lump`) are built finer, so penguins and tentacles keep their shape. */
  protected override mk(lump = 1): ClayKit { return lump < 0.13 ? new BrickKit(0.25, 0.9) : new BrickKit(); }
  protected override fishGeo(id: string) { return fishGeo(id, true, () => new FishKit(), 'brick'); }
  protected override mood3d(id: ZoneId): Env { return ENV[id]; }

  // ------------------------------------------------------------------ the land

  protected override banks() { this.plates('pond'); }
  protected override sheet(id: ZoneId) { this.plates(id); }
  /** The ground as columns of plates, one a stud; only what can be seen is built. */
  private plates(id: ZoneId) {
    const g = new BrickKit(), u = UNIT, h = u * PLATE, nx = 64, z0 = -80, z1 = 22, W = nx * 2 + 3, pond = id === 'pond', top = new Map<number, number>(), key = (i: number, k: number) => (k - z0 + 1) * W + i + nx + 1;
    const coats = pond ? [[0, '#e8cc94'], [1.056, '#58b03c']] as [number, string][] : COATS[id]!;
    for (let k = z0 - 1; k <= z1 + 1; k++) for (let i = -nx - 1; i <= nx + 1; i++) {
      const x = (i + 0.5) * u, z = (k + 0.5) * u, e = waterEdge(id, x, z); let y = pond ? (e < 1.056 ? 0.4 : this.bank(x, z)) : this.ground(id, x, z);
      if (pond && z > -2.5 && Math.abs(x) < 4.5) y = 0.4; // under the pier
      if (e < 0.985) y = -1; else y = Math.max(h, y);
      top.set(key(i, k), y < 0 ? -2 : Math.round(y / h));
    }
    for (let k = z0; k <= z1; k++) for (let i = -nx; i <= nx; i++) {
      const t = top.get(key(i, k))!; if (t < 0) continue;
      const low = Math.max(-1, Math.min(top.get(key(i - 1, k))!, top.get(key(i + 1, k))!, top.get(key(i, k - 1))!, top.get(key(i, k + 1))!)), x = (i + 0.5) * u, z = (k + 0.5) * u, e = waterEdge(id, x, z) + (hash(i, k) - 0.5) * 0.012;
      let c = coats[0][1]; for (const [q, v] of coats) if (e > q) c = v;
      if (t - low > 4) c = id === 'river' ? ['#a3aaa2', '#8f9791', '#b4bab2'][Math.floor(hash(i >> 2, k >> 2) * 3)] : id === 'deep' ? '#7f9cc6' : c;
      // A few plates in another shade of grass.
      else if (e > 1.1 && pond && hash(i >> 2, k >> 1) < 0.2) c = '#6cbc44';
      for (let y = Math.min(low, t - 1); y < t; y++) g.put(i, y, k, c);
    }
    this.set.add(g.mesh(this.solid));
  }

  protected override tuft(k: ClayKit, x: number, y: number, z: number, a: string, b: string, s = 1) {
    k.at(x, y, z, x * 3, s); k.cyl(0.14, 0.14, 0.2, a, [0, 0.1, 0]); for (let j = 0; j < 5; j++) k.add(new T.ConeGeometry(0.09, 0.75, 4).translate(0, 0.38, 0), j % 2 ? a : b, [0, 0.15, 0], [Math.sin(j * 1.256) * 0.55, 0, Math.cos(j * 1.256) * 0.55]); k.at();
  }

  /** Round green plates with studs; the flowers are little pink cones. */
  protected override lilies() {
    for (const [x, z, s, f] of LILIES) {
      const k = new BrickKit(), st = studGeo(8); k.add(new T.CylinderGeometry(s, s, 0.16, 22), '#4fa83c', [0, 0.06, 0]);
      for (const [a, b] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) if (Math.hypot(a, b) < s - 0.2) k.add(st.clone(), '#4fa83c', [a, 0.14, b], [0, 0, 0], UNIT);
      if (f) { for (const [n, r, y, c] of [[8, 0.42, 0.26, '#f08ab4'], [5, 0.2, 0.42, '#f8b0cc']] as const) for (let i = 0; i < n; i++) { const a = i / n * 6.2832; k.add(new T.CylinderGeometry(0.07, 0.13, 0.3, 10), c, [Math.cos(a) * r, y, Math.sin(a) * r], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]); } k.ball(0.12, '#ffd02c', [0, 0.6, 0]); }
      const m = k.mesh(this.small); m.position.set(x, 0.08, z); this.set.add(m); this.pads.push(m);
    }
  }
  /** White 1 x 4 tiles for wavelets. */
  protected override ripplets(id: ZoneId, c = '#ffffff', n = 17) {
    for (let i = 0; i < n; i++) {
      const x = -11 + hash(i, 61) * 22, z = -17.6 + i * 15.8 / n; if (waterEdge(id, x, z) > 0.86 || (Math.abs(x) < (id === 'pond' ? 5 : 7) && z > -5)) continue;
      const k = new BrickKit(); for (let q = 0; q < 1 + i % 2; q++) k.add(new T.BoxGeometry(1 + (i % 3) * 0.5, 0.1, 0.24), c, [q * 0.5, 0, q * 0.26]);
      const m = k.mesh(this.small, false); m.position.set(Math.round(x * 2) / 2, 0.14, Math.round(z * 2) / 2 + 0.25); this.set.add(m);
    }
  }

  // ------------------------------------------------------------------ the crew: minifigures

  protected override dress(look: string, p: Person, b: Kit, h: Kit) {
    const skin = '#ffcc33', shirt = look === 'angler' ? '#2f6db0' : p.shirt, trap = (a: number, c: number, y: number, d: number) => new T.CylinderGeometry(a, c, y, 4).rotateY(Math.PI / 4).scale(1, 1, d);
    for (const x of [-0.115, 0.115]) b.add(new T.BoxGeometry(0.215, 0.34, 0.22), p.pants, [x, 0.17, 0]).add(new T.BoxGeometry(0.215, 0.1, 0.3), p.pants, [x, 0.05, -0.04]);
    b.add(new T.BoxGeometry(0.45, 0.09, 0.22), p.pants, [0, 0.385, 0]).add(trap(0.245, 0.315, 0.4, 0.62), shirt, [0, 0.63, 0]).add(new T.CylinderGeometry(0.08, 0.08, 0.08, 12), skin, [0, 0.86, 0]);
    // Head: a yellow barrel with a printed face on the side that looks at the water.
    h.add(new T.CylinderGeometry(0.15, 0.15, 0.26, 18), skin, [0, 0.02, 0]).add(new T.CylinderGeometry(0.12, 0.15, 0.04, 18), skin, [0, 0.17, 0]).add(new T.CylinderGeometry(0.15, 0.12, 0.04, 18), skin, [0, -0.13, 0]);
    for (const x of [-0.055, 0.055]) h.add(new T.CylinderGeometry(0.022, 0.022, 0.02, 8).rotateX(Math.PI / 2), '#1a1410', [x, 0.05, -0.145]);
    if (p.beard) h.add(new T.CylinderGeometry(0.165, 0.12, 0.17, 14), p.beard, [0, -0.09, -0.03]); else h.add(new T.BoxGeometry(0.09, 0.018, 0.02), '#1a1410', [0, -0.04, -0.145]);
    const disc = (r1: number, r0: number, t: number, y: number, c: string, z = 0) => h.add(new T.CylinderGeometry(r1, r0, t, 28), c, [0, y, z]), stud = (x: number, y: number, z: number, c: string) => h.add(studGeo(8), c, [x, y, z], [0, 0, 0], 0.17);
    if (p.hat === 'straw') {
      const c = '#e8c860'; disc(0.5, 0.48, 0.06, 0.12, c); disc(0.265, 0.275, 0.08, 0.185, '#d8382c'); disc(0.25, 0.265, 0.07, 0.255, c); disc(0.17, 0.2, 0.06, 0.315, c);
      for (let i = 0; i < 8; i++) stud(Math.cos(i * 0.785 + 0.39) * 0.4, 0.15, Math.sin(i * 0.785 + 0.39) * 0.4, c); for (const [x, z] of [[0, 0], [0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) stud(x, 0.345, z, c);
      b.add(new T.BoxGeometry(0.36, 0.32, 0.12), '#f0a02c', [0, 0.62, 0.2]).add(new T.CylinderGeometry(0.035, 0.035, 0.03, 10).rotateX(Math.PI / 2), '#7a3c14', [0, 0.64, 0.27]);
    } else if (p.hat === 'cap') {
      h.add(new T.SphereGeometry(0.2, 16, 8, 0, 6.2832, 0, 1.571), p.hatC, [0, 0.08, 0.01]).add(new T.BoxGeometry(0.26, 0.04, 0.2), p.hatC, [0, 0.1, -0.23]); stud(0, 0.275, 0.01, p.hatC);
      b.add(new T.BoxGeometry(0.3, 0.32, 0.14), '#3c9a4c', [0, 0.64, 0.2]);
    } else if (p.hat === 'captain') { disc(0.18, 0.17, 0.08, 0.16, p.band); disc(0.28, 0.2, 0.09, 0.245, p.hatC); disc(0.22, 0.26, 0.03, 0.3, p.hatC); h.add(new T.BoxGeometry(0.26, 0.03, 0.13), '#14141c', [0, 0.12, -0.19]).add(new T.CylinderGeometry(0.04, 0.04, 0.02, 10).rotateX(Math.PI / 2), '#ffd02c', [0, 0.2, -0.22]); }
    else { disc(0.21, 0.21, 0.3, 0.06, p.hatC); disc(0.14, 0.21, 0.07, 0.245, p.hatC); h.add(new T.TorusGeometry(0.13, 0.035, 6, 16), p.band, [0, 0.03, -0.2]); b.add(new T.CylinderGeometry(0.09, 0.09, 0.38, 14), '#ffd02c', [0, 0.66, 0.24]).add(new T.CylinderGeometry(0.04, 0.04, 0.08, 10), '#8a949c', [0, 0.89, 0.24]); }
  }
  protected override armShape(p: Person, x: number, k: Kit) {
    const c = p.hat === 'straw' ? '#2f6db0' : p.shirt;
    k.add(new T.CapsuleGeometry(0.075, 0.1, 3, 10), c, [x * 0.02, -0.06, -0.03], [0.4, 0, 0]).add(new T.CapsuleGeometry(0.07, 0.16, 3, 10), c, [x * -0.02, -0.11, -0.2], [1.35, 0, 0]);
    k.add(new T.TorusGeometry(0.055, 0.028, 8, 12, 4.7).rotateX(Math.PI / 2), '#ffcc33', [x * -0.02, -0.08, -0.4]);
  }
  protected override makeBobber() {
    const k = new BrickKit(), c = '#e2301e'; k.add(new T.CylinderGeometry(0.26, 0.26, 0.2, 18), '#ffffff', [0, -0.1, 0]).add(new T.CylinderGeometry(0.3, 0.3, 0.2, 18), c, [0, 0.1, 0]).add(studGeo(12), c, [0, 0.2, 0], [0, 0, 0], 0.62).add(new T.CylinderGeometry(0.04, 0.04, 0.26, 8), '#ffffff', [0, 0.42, 0]);
    return k.mesh(this.small);
  }

  // ------------------------------------------------------------------ the water

  /** Blue 2 x 4 plates, each stud its own depth of blue; the same paint covers the plates and the studs. */
  protected override ownWater(): OwnWater {
    return {
      mat: new T.MeshStandardMaterial({ roughness: 0.3 }), head: '',
      body: `
        bool run=uZone>.5&&uZone<1.5; vec2 g=vW.xz/${UNIT.toFixed(2)},c=floor(g),p=(c+.5)*${UNIT.toFixed(2)}; vec3 nC=normalize(vNw),gold=vec3(1.,.68,.16),aur=vec3(0.);
        float e=edgeAt(p),row=floor(c.y*.5),off=floor(h2(vec2(row,1.))*4.),bx=floor((c.x+off)/4.),dep=depAt(p)+(h2(vec2(bx,row))-.5)*.03; vec3 wc=dep<.13?uC[0]:dep<.3?uC[1]:dep<.52?uC[2]:uC[3]; wc*=.94+.12*h2(vec2(bx+3.,row));
        // White plates that jump along a stud at a time, more of them on the River.
        float st=floor(uT*(run?2.2:.45)+h2(vec2(c.y,4.))*3.),x=c.x-st,n=run?11.:19.,seg=floor(x/n),in0=x-seg*n; if(h2(vec2(seg,c.y))>(run?.8:.9)&&in0<2.+floor(3.*h2(vec2(c.y,seg)))) wc=mix(wc,uGlint,.82);
        if((1.-e)*12.<.5+.3*sin(floor(uT*1.4)+c.x*1.7+c.y)) wc=mix(wc,uFoam,.8);
        wc=mix(wc,wc*gold*1.6,uGlow*.35);
        if(vW.y<.02){ vec2 q=vec2(g.x+off-bx*4.,g.y-row*2.); vec2 m=min(q,vec2(4.,2.)-q); float d=min(m.x,m.y)*${UNIT.toFixed(2)},w=fwidth(d)+.008; wc*=mix(.5,1.,smoothstep(0.,w*1.3,d)); wc*=.72+.28*smoothstep(.3,.42,length(fract(g)-.5)); }
        if(uAur>.5) for(int i=0;i<3;i++){ float f=float(i),y=-16.5+f*3.6+1.3*sin(p.x*.22+uT*.25+f*2.)+.5*sin(p.x*.7-uT*.4),w=1.+.6*sin(p.x*.4+uT*.6+f),b=1.-abs(p.y-y)/w; aur+=step(0.,b)*(.5+.5*step(.5,b))*(i==0?vec3(.1,.75,.45):i==1?vec3(.1,.5,.7):vec3(.4,.2,.75)); }
        diffuseColor.rgb=wc;`,
    };
  }
  protected override onWater(m: T.Material, id: ZoneId) {
    const at: [number, number][] = [], u = UNIT; for (let k = -76; k < 18; k++) for (let i = -64; i < 64; i++) { const x = (i + 0.5) * u, z = (k + 0.5) * u; if (waterEdge(id, x, z) < 0.985) at.push([x, z]); }
    const s = new T.InstancedMesh(studGeo(8), m, at.length), M = new T.Matrix4(); at.forEach(([x, z], i) => s.setMatrixAt(i, M.makeScale(u, u, u).setPosition(x, 0, z)));
    s.receiveShadow = true; s.frustumCulled = false; s.renderOrder = 2; this.set.add(s);
  }
}
