// The "Felt and wool" art style (GDD §11.6): the clay world sewn from felt. Every soft shape carries a coat of
// loose fibres (a few see-through shells round it), every rolled coil becomes twisted yarn, and the water is knitted.
import * as T from 'three';
import { Clay } from './clay';
import { ClayKit, grade } from './claykit';
import type { Kit, Tint, V3 } from './kit';
import type { Env, FishModel, OwnWater } from './world';
import { waterEdge } from '../r2d/board';
import type { ZoneId } from '../data/species';

/** Layers of fuzz. Each is one more copy of every model, so this is the style's main cost. */
const SHELLS = 6;
const THREAD = '#f4ead4';

let fibres: T.Texture | null = null;
/** A mat of short fibres pressed flat, as a tile. */
function mat(): T.Texture {
  if (fibres) return fibres;
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d')!; x.fillStyle = '#808080'; x.fillRect(0, 0, n, n); x.lineWidth = 1.5;
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) {
    const a = rnd() * 6.283, l = 10 + rnd() * 22, b = (rnd() - 0.5) * 14, px = rnd() * n, py = rnd() * n, g = Math.round(70 + rnd() * 150);
    x.strokeStyle = `rgba(${g},${g},${g},.42)`;
    for (const ox of px < 40 ? [0, n] : px > n - 40 ? [0, -n] : [0]) for (const oy of py < 40 ? [0, n] : py > n - 40 ? [0, -n] : [0]) {
      const X = px + ox, Y = py + oy, u = Math.cos(a), v = Math.sin(a); x.beginPath(); x.moveTo(X - u * l / 2, Y - v * l / 2); x.quadraticCurveTo(X - v * b, Y + u * b, X + u * l / 2, Y + v * l / 2); x.stroke();
    }
  }
  fibres = new T.CanvasTexture(c); fibres.wrapS = fibres.wrapT = T.RepeatWrapping; fibres.anisotropy = 4; return fibres;
}
const FIBRE = `uniform sampler2D uMat;
  float fibreAt(vec3 p,vec3 n){ vec3 w=abs(n); w*=w; w/=w.x+w.y+w.z; return w.x*texture2D(uMat,p.zy).r+w.y*texture2D(uMat,p.xz).r+w.z*texture2D(uMat,p.xy).r; }\n`;

/** Felt; where a vertex belongs to a coil (`fz.x` >= 0), two-ply yarn. */
function felt(scale: number, glow = 0): T.MeshStandardMaterial {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uMat = { value: mat() };
    s.vertexShader = 'attribute vec3 fz; varying vec3 vFp,vFn,vFz;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvFp=position*${scale.toFixed(2)}; vFn=normal; vFz=fz;`);
    s.fragmentShader = 'varying vec3 vFp,vFn,vFz;\n' + FIBRE + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fb=fibreAt(vFp,vFn); if(vFz.x>=0.){ float ph=fract(vFz.x*.17+vFz.y*2.); diffuseColor.rgb*=(.5+.62*pow(sin(3.1416*ph),.7))*(.8+.4*fract(vFz.x*1.1+vFz.y*9.+fb)); } else diffuseColor.rgb*=.42+1.12*fb;
        ${glow ? `totalEmissiveRadiance+=diffuseColor.rgb*${glow.toFixed(2)};` : ''}`)
      .replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.)*.35;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `felt${scale}:${glow}`;
  return m;
}

/** Loose fibres: each shell sits a little further out and keeps fewer, thinner hairs. */
const fuzz = new T.MeshLambertMaterial({ vertexColors: true });
fuzz.onBeforeCompile = s => {
  s.vertexShader = 'attribute vec3 fz; varying vec3 vFp; varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', `
    float h=(float(gl_InstanceID)+1.)/${SHELLS}.; vH=fz.z<=0.?9.:h; vFp=position;
    vec3 sway=vec3(sin(position.y*31.+position.z*17.),sin(position.z*29.+position.x*13.)-.5,sin(position.x*37.+position.y*11.)); vec3 transformed=position+(normal+sway*.4*h)*fz.z*h;`);
  s.fragmentShader = `varying vec3 vFp; varying float vH; float hr(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }\n` + s.fragmentShader
    .replace('#include <color_fragment>', '#include <color_fragment>\nif(vH>2.||hr(floor(vFp*27.)+60.)<.3+vH*.62) discard; diffuseColor.rgb*=.78+.5*vH;');
};

class FeltKit extends ClayKit {
  /** Per vertex: along and round a coil (or -1), and the length of its fuzz in metres. */
  private fz: number[] = [];
  private len = 0.05;
  private pad(l = 0.05) { const n = this.pos.length; while (this.fz.length < n) this.fz.push(-1, 0, l); }
  override add(g0: T.BufferGeometry, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) {
    this.pad();
    const g = g0.index ? g0.toNonIndexed() : g0, l = g.getAttribute('lay');
    super.add(g, c, p, r, s);
    if (l) for (let i = 0; i < l.count; i += 3) {
      const a = [0, 1, 2].map(k => l.getY(i + k)), top = Math.max(...a);
      for (let k = 0; k < 3; k++) this.fz.push(Math.max(0, l.getX(i + k) + 2), a[k] + (top - a[k] > 0.5 ? 1 : 0), 0);
    }
    this.pad(this.len); this.len = 0.05;
    return this;
  }
  override ball(r: number, c: Tint, p: V3 = [0, 0, 0], s: V3 | number = 1, detail = 1) {
    this.len = r < 0.12 ? 0 : Math.min(0.2, r * 0.15);
    return super.ball(r, c, p, s, Math.min(detail, r > 1 ? 3 : 2));
  }
  override cyl(r1: number, r0: number, h: number, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) { this.len = Math.min(0.05, Math.max(r0, r1) * 0.1); return super.cyl(r1, r0, h, c, p, r); }
  /** Two pieces of felt sewn together: a running stitch along the top edges. */
  override box(w: number, h: number, d: number, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    this.len = 0.035; super.box(w, h, d, c, p, r);
    if (Math.min(w, d) < 0.6 || h < 0.1) return this;
    const inset = Math.min(0.16, Math.min(w, d) * 0.16), X = w / 2 - inset, Z = d / 2 - inset, put = (x: number, z: number, along: boolean) => { this.len = 0; super.add(new T.BoxGeometry(along ? 0.26 : 0.06, 0.05, along ? 0.06 : 0.26).translate(x, h / 2 + 0.005, z), THREAD, p, r); };
    const nx = Math.max(1, Math.round(X * 2 / 0.46)), nz = Math.max(1, Math.round(Z * 2 / 0.46));
    for (let i = 0; i < nx; i++) for (const s of [-1, 1]) put(-X + (i + 0.5) * X * 2 / nx, s * Z, true);
    for (let i = 0; i < nz; i++) for (const s of [-1, 1]) put(s * X, -Z + (i + 0.5) * Z * 2 / nz, false);
    return this;
  }
  override geometry() {
    this.pad();
    const g = grade(super.geometry(), h => { h.s *= 0.8; h.l *= 0.93; }); g.setAttribute('fz', new T.Float32BufferAttribute(this.fz, 3)); return g;
  }
  override mesh(m: T.Material, shadow = true) { const q = super.mesh(m, shadow); coat(q); return q; }
}
/** Puts the shells of fuzz round a model. */
function coat(q: T.Mesh) {
  const g = new T.InstancedBufferGeometry(); for (const n of ['position', 'normal', 'color', 'fz']) g.setAttribute(n, q.geometry.getAttribute(n)); g.instanceCount = SHELLS;
  const o = new T.Mesh(g, fuzz); o.frustumCulled = false; o.receiveShadow = true; q.add(o);
}

const ENV: Record<ZoneId, Env> = {
  pond: { bg: '#7f9c4c', fog: [26, 90], hemi: ['#f0ecff', '#a89880', 2.2], sun: ['#ffe0b8', 3], water: ['#86c4d8', '#4f94c4', '#3a74b0', '#2d5f9c'], glint: '#f4f6f0', alpha: 1, bed: '#234', foam: '#f6f6ee', shadow: '#1c3560', shadowA: 1, line: '#fffaf0' },
  river: { bg: '#b98848', fog: [26, 90], hemi: ['#f0e8ff', '#a88868', 2.2], sun: ['#ffdcb0', 3.1], water: ['#94ccc8', '#5aa4ac', '#3c8496', '#2c6c84'], glint: '#f4f6f0', alpha: 1, bed: '#234', foam: '#f6f6ee', shadow: '#173c50', shadowA: 1, line: '#fffaf0' },
  sea: { bg: '#8cc4cc', fog: [26, 90], hemi: ['#f0f4ff', '#a0a898', 2.2], sun: ['#ffeaca', 3.1], water: ['#9cdcd0', '#58b4c4', '#3a90bc', '#2c74ac'], glint: '#f4f6f0', alpha: 1, bed: '#234', foam: '#f6f6ee', shadow: '#173e70', shadowA: 1, line: '#fffaf0' },
  deep: { bg: '#1c2f58', fog: [22, 84], hemi: ['#a8c4ff', '#4a6490', 2], sun: ['#c8d8ff', 1.9], water: ['#5890bc', '#386498', '#284a7c', '#1f3866'], glint: '#a4d4f4', alpha: 1, bed: '#040a18', foam: '#b4daf4', shadow: '#0a1530', shadowA: 1, line: '#d0e0f4' },
  abyss: { bg: '#26124a', fog: [20, 70], hemi: ['#c8a8ff', '#4a2868', 2], sun: ['#dcc0ff', 1.9], water: ['#8862c0', '#6a479e', '#4f3380', '#3b2566'], glint: '#f0a8ea', alpha: 1, bed: '#05020c', foam: '#eab0ec', shadow: '#12082a', shadowA: 1, line: '#e4d0f8' },
};

export class Felt extends Clay {
  protected override solid: T.Material = felt(0.42);
  protected override lit: T.Material = felt(0.6, 0.9);
  protected override small = felt(0.75);
  protected override make = 'felt';
  constructor(c: HTMLCanvasElement) { super(c, { look: 'felt' }); }
  protected override mk(lump = 0.06, size = 0.9): ClayKit { return new FeltKit(lump * 0.6, size); }
  protected override mood3d(id: ZoneId): Env { return ENV[id]; }

  protected override land(id: ZoneId, k: Kit) { super.land(id, k); this.hem(id); }
  /** A running stitch round the water, where the ground is sewn on. */
  private hem(id: ZoneId) {
    const k = this.mk(0), at = id === 'pond' ? 1.062 : 1.06; let px = 0, pz = 0, on = false;
    for (let i = 0; i < 2600; i++) {
      const a = i / 2600 * 6.2832, c = Math.cos(a), s = Math.sin(a); let r = 5; while (r < 46 && waterEdge(id, c * r, -10 + s * r) < at) r += 0.06;
      const x = c * r, z = -10 + s * r, d = Math.hypot(x - px, z - pz); if (r >= 46) { on = false; continue; }
      if (on && d < 0.78) continue;
      if (on && d < 1.3 && (z < 0 || Math.abs(x) > 5)) { const mx = (x * 2 + px * 2) / 4, mz = (z + pz) / 2, y = (id === 'pond' ? 0.5 : this.ground(id, mx, mz)) + 0.07, u = (x - px) / d * 0.22, v = (z - pz) / d * 0.22; k.coil([[mx - u, y, mz - v], [mx + u, y, mz + v]], 0.055, THREAD); }
      px = x; pz = z; on = true;
    }
    this.set.add(k.mesh(this.small));
  }

  protected override makeFish(id: string, big: boolean): FishModel {
    const f = super.makeFish(id, big), all: T.Mesh[] = []; f.obj.traverse(o => { if ((o as T.Mesh).isMesh) all.push(o as T.Mesh); });
    all.forEach(coat); return f;
  }

  /** Knitting: rows of V stitches, each one colour, so the depths change stitch by stitch. */
  protected override ownWater(): OwnWater {
    return {
      mat: new T.MeshStandardMaterial({ roughness: 1 }), head: FIBRE, uniforms: { uMat: { value: mat() } },
      body: `
        const vec2 K=vec2(.44,.36); bool run=uZone>.5&&uZone<1.5; float flow=run?uT*1.1:0.; vec3 gold=vec3(1.,.68,.16),aur=vec3(0.);
        vec2 q0=vec2(vW.x-flow,vW.z)/K; float u=abs(fract(q0.x)-.5)*2.,y=q0.y+u*.62,f=fract(y); vec2 id=vec2(floor(q0.x),floor(y)); vec2 p=vec2((id.x+.5)*K.x+flow,(id.y+.2)*K.y);
        float e=edgeAt(p),dep=depAt(p)+(h2(id)-.5)*.035; vec3 wc=dep<.13?uC[0]:dep<.3?uC[1]:dep<.52?uC[2]:uC[3]; wc*=.95+.1*h2(id+9.);
        // A few stitches in white wool where the light catches the water.
        float row=id.y,seg=floor((id.x+h2(vec2(row,3.))*40.)/(run?9.:13.)),in0=mod(id.x+floor(h2(vec2(row,3.))*40.),run?9.:13.); if(h2(vec2(seg,row))>(run?.91:.95)&&in0<2.+3.*h2(vec2(row,seg))) wc=uGlint*.94;
        if((1.-e)*12.<.42) wc=uFoam*.95;
        wc=mix(wc,wc*gold*1.6,uGlow*.35);
        float side=fract(q0.x)<.5?-1.:1.,ply=sin(3.1416*f),leg=sin(3.1416*clamp(u*1.02,0.,1.)); float tw=.5+.5*sin((f*1.4+u*2.6)*6.283),fb=texture2D(uMat,vW.xz*.6).r;
        wc*=(.36+.74*pow(ply,.6)*mix(.55,1.,pow(max(leg,0.),.45)))*(.86+.16*tw)*(.6+.8*fb);
        vec3 nC=normalize(vec3(side*.35*(u-.5),1.,-cos(3.1416*f)*.75));
        if(uAur>.5) for(int i=0;i<3;i++){ float g=float(i),yy=-16.5+g*3.6+1.3*sin(p.x*.22+uT*.25+g*2.)+.5*sin(p.x*.7-uT*.4),w=1.+.6*sin(p.x*.4+uT*.6+g),b=1.-abs(p.y-yy)/w; aur+=step(0.,b)*(.5+.5*b)*ply*(i==0?vec3(.1,.75,.45):i==1?vec3(.1,.5,.7):vec3(.4,.2,.75)); }
        diffuseColor.rgb=wc;`,
    };
  }
}
