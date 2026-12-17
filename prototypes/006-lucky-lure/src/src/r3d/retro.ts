// The "Retro 3D" art style (GDD §11.6): a fishing game from the first 3D consoles. Coarse shapes with grainy
// textures, corners that snap to the picture's grid, thick haze, and a low picture dithered to five bits a channel.
import * as T from 'three';
import { Clay } from './clay';
import { ClayKit } from './claykit';
import { rough, type Tint, type V3 } from './kit';
import type { Env, OwnWater } from './world';
import type { ZoneId } from '../data/species';

/** Lines in the picture before it is blown up by a whole number. */
const ROWS = 270;
/** Texture grains per metre. */
const GRAIN = 9;
const uGrid = { value: new T.Vector2(480, 270) };

/** Snaps a corner to the picture's grid, as the old hardware did. */
const SNAP = '\ngl_Position.xy=floor(gl_Position.xy/gl_Position.w*uGrid*.5+.5)/(uGrid*.5)*gl_Position.w;';
const NOISE = 'float gr(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }\n';

function grainy(glow = false): T.Material {
  const m = glow ? new T.MeshBasicMaterial({ vertexColors: true }) : new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uGrid = uGrid;
    s.vertexShader = 'uniform vec2 uGrid; varying vec3 vRp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRp=position+normal*.013;').replace('#include <project_vertex>', '#include <project_vertex>' + SNAP);
    s.fragmentShader = 'varying vec3 vRp;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 gq=floor(vRp*${GRAIN.toFixed(1)}+100.); float gn=gr(gq),gb=gr(floor(gq/3.)); diffuseColor.rgb*=${glow ? '1.25+.2*gn' : '.74+.34*gn+.2*gb'};`);
  };
  m.customProgramCacheKey = () => `retro${glow}`;
  return m;
}

/** Few sides, hard edges. */
class RetroKit extends ClayKit {
  constructor() { super(0, 1); }
  override box(w: number, h: number, d: number, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) { return this.add(new T.BoxGeometry(w, h, d), c, p, r); }
  override cyl(r1: number, r0: number, h: number, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) { return this.add(new T.CylinderGeometry(r1, r0, h, Math.max(r0, r1) > 0.5 ? 9 : 6), c, p, r); }
  override ball(r: number, c: Tint, p: V3 = [0, 0, 0], s: V3 | number = 1) {
    const g = new T.IcosahedronGeometry(r, r < 0.25 ? 0 : 1);
    return this.add(r > 0.6 ? rough(g, r * 0.05, this.pos.length % 97) : g, c, p, [0, 0, 0], s);
  }
  override flat(pts: [number, number][], c: Tint, t = 0.06, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) { return this.add(new T.ExtrudeGeometry(new T.Shape(pts.map(q => new T.Vector2(...q))), { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2), c, p, r); }
  override coil(pts: V3[], r: number, c: Tint, taper: (t: number) => number = () => 1, closed = false) {
    const L = pts.map(q => new T.Vector3(...q)), cur = L.length > 2 ? new T.CatmullRomCurve3(L, closed) : null, n = L.length > 2 ? (closed ? 10 : Math.min(8, L.length * 2 - 1)) : 1, k = r > 0.5 ? 8 : r > 0.15 ? 5 : 4;
    const at = (t: number) => (cur ? cur.getPoint(t) : L[0].clone().lerp(L[1], t));
    for (let i = 0; i < n; i++) {
      const a = at(i / n), b = at((i + 1) / n), d = b.clone().sub(a), l = d.length(); if (l < 1e-4) continue;
      const g = new T.CylinderGeometry(r * taper((i + 1) / n), r * taper(i / n), l * (n > 1 ? 1.06 : 1), k).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
      const m = a.add(b).multiplyScalar(0.5); this.add(g, c, [m.x, m.y, m.z]);
    }
    return this;
  }
}

const ENV: Record<ZoneId, Env> = {
  pond: { bg: '#a39aa8', fog: [-6, 27], hemi: ['#c8d4f0', '#7c6e50', 1.75], sun: ['#ffd098', 3.6], water: ['#4f9a98', '#2f7c8c', '#1c5c78', '#134766'], glint: '#dceef0', alpha: 1, bed: '#123', foam: '#e8f4f0', shadow: '#0a2238', shadowA: 0.8, line: '#f4f0e8' },
  river: { bg: '#b08c78', fog: [-5, 30], hemi: ['#d8d0e0', '#80583c', 1.7], sun: ['#ffc084', 3.7], water: ['#62a89c', '#34848a', '#1c6274', '#124a60'], glint: '#e8f4f0', alpha: 1, bed: '#123', foam: '#f0f8f4', shadow: '#082634', shadowA: 0.82, line: '#f4f0e8' },
  sea: { bg: '#8cb4c0', fog: [-3, 38], hemi: ['#d0e4f8', '#6c8c84', 1.8], sun: ['#ffe0ac', 3.7], water: ['#58c0b4', '#2496ac', '#146c98', '#0e507e'], glint: '#e4fcf8', alpha: 1, bed: '#123', foam: '#f0fcf8', shadow: '#062844', shadowA: 0.82, line: '#f4f0e8' },
  deep: { bg: '#1a2c50', fog: [-4, 34], hemi: ['#90b0f0', '#384c78', 1.7], sun: ['#a8c4f8', 2], water: ['#3a88a8', '#205880', '#143c60', '#0c284a'], glint: '#8ad0f0', alpha: 1, bed: '#040a18', foam: '#8ad0f0', shadow: '#040c1c', shadowA: 0.85, line: '#b8d0e8' },
  abyss: { bg: '#2c1448', fog: [-5, 30], hemi: ['#b890f0', '#482860', 1.7], sun: ['#d0b0f8', 2], water: ['#7448b0', '#54308c', '#3a2068', '#26144c'], glint: '#f090e0', alpha: 1, bed: '#05020c', foam: '#f090e0', shadow: '#06020e', shadowA: 0.85, line: '#d8c0f0' },
};

export class Retro extends Clay {
  protected override solid: T.Material = grainy();
  protected override lit: T.Material = grainy(true);
  protected override small = this.solid as T.MeshStandardMaterial;
  protected override fps = 15;
  protected override make = 'retro';
  constructor(c: HTMLCanvasElement) { super(c, { tilt: 0, look: 'retro', rows: ROWS }, new T.TetrahedronGeometry(0.85)); }
  protected override mk(): ClayKit { return new RetroKit(); }
  /** The coarse fish of the low-poly world: ten sides, one colour a face. */
  protected override fine = false;
  protected override mood3d(id: ZoneId): Env { return ENV[id]; }
  override resize() { super.resize(); const k = Math.max(1, Math.round(this.canvas.height / ROWS)); uGrid.value.set(Math.ceil(this.canvas.width / k), Math.ceil(this.canvas.height / k)); }

  /** A scrolling water texture: four blues in coarse grains, with a few glints that blink. */
  protected override ownWater(): OwnWater {
    return {
      mat: new T.MeshLambertMaterial(), head: NOISE,
      body: `
        vec2 p=(floor(vW.xz*5.)+.5)/5.; bool run=uZone>.5&&uZone<1.5; float e=edgeAt(p),flow=floor(uT*(run?6.:1.6))/5.; vec3 nC=vec3(0.,1.,0.),gold=vec3(1.,.68,.16),aur=vec3(0.);
        vec2 c=floor(vec2(p.x-flow,p.y)*5.); float n=gr(vec3(c,3.)),b=gr(vec3(floor(c/vec2(5.,2.)),9.)),dep=depAt(p)+(n-.5)*.07;
        vec3 wc=dep<.3?mix(uC[0],uC[1],smoothstep(0.,.3,dep)):mix(uC[1],mix(uC[2],uC[3],smoothstep(.5,.8,dep)),smoothstep(.3,.55,dep)); wc*=.86+.16*n+.14*b;
        // Wavelets: short bent strokes that slide along and wink out.
        vec2 w=vec2(vW.x-flow*1.3,vW.z); float row=floor(w.y/1.3),rx=w.x+h2(vec2(row,1.))*23.,seg=run?5.5:7.5,id=floor(rx/seg),u=fract(rx/seg)*seg-1.6,l=.6+h2(vec2(id,row))*.9; if(h2(vec2(row*3.,id))>.5&&sin(uT*.9+h2(vec2(id,row))*40.)>-.2&&abs(u)<l&&abs(fract(w.y/1.3)*1.3-.6-.14*floor(.5+sin(rx*3.4)))<.055) wc=mix(wc,uGlint,.85);
        float q=(1.-e)*12.; if(q<.5+.25*sin(floor(uT*3.)*.7+p.x*.9+p.y*.7)) wc=mix(wc,uFoam,.55+.3*n);
        wc=mix(wc,wc*gold*1.5,uGlow*.35);
        if(uAur>.5) for(int i=0;i<3;i++){ float f=float(i),y=-16.5+f*3.6+1.3*sin(p.x*.22+uT*.25+f*2.)+.5*sin(p.x*.7-uT*.4),a=1.+.6*sin(p.x*.4+uT*.6+f),k=1.-abs(p.y-y)/a; aur+=max(0.,k)*(.6+.5*n)*(i==0?vec3(.1,.75,.45):i==1?vec3(.1,.5,.7):vec3(.4,.2,.75)); }
        diffuseColor.rgb=wc;`,
    };
  }
}
