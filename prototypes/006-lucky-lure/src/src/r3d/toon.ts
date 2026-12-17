// The "Cartoon sea" art style (GDD §11.6): flat paint in three tones, ink outlines and foam lines on bright
// water. It is the clay world with smooth shapes, its own paint and no stop motion.
import * as T from 'three';
import { Clay } from './clay';
import { ClayKit, grade } from './claykit';
import type { Env, FishModel, OwnWater } from './world';
import type { ZoneId } from '../data/species';

/** Width of the ink line in pixels of a 1080-line picture. */
const INK = 2.3;
/** Shared by every painted thing: the zone's shade and light, and the window's shape for the ink. */
const uShade = { value: new T.Color() }, uLit = { value: new T.Color() }, uLamp = { value: new T.Color() }, uInk = { value: new T.Vector2() };
/** Undoes the sun dimming in the rain, which would break the tones into speckles; the light itself turns grey instead. */
const uSun = { value: 1 };

/** Turns lit colour into three flat tones. `k` is how much light falls on a point; its edge wobbles like a brush. */
const TONES = `
  float k=dot(reflectedLight.directDiffuse,vec3(.3333))/max(dot(diffuseColor.rgb,vec3(.3333)),.0001)*uSun;
  k+=.05*sin(vTp.x*7.1+sin(vTp.z*9.3)*2.)*sin(vTp.y*8.3+sin(vTp.x*6.1)*2.)+.03*sin(vTp.z*19.+vTp.x*13.);
  vec3 tone=mix(uShade,uLit,smoothstep(.27,.3,k)); tone*=1.+.17*smoothstep(.87,.9,k); tone=mix(tone,uLamp,smoothstep(1.2,1.24,k)*.75);
  outgoingLight=diffuseColor.rgb*tone;`;
const HEAD = 'uniform float uSun; uniform vec3 uShade,uLit,uLamp; varying vec3 vTp;\n';

function paint(glow = false): T.Material {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uShade, uLit, uLamp, uSun });
    s.vertexShader = 'varying vec3 vTp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp=position;');
    s.fragmentShader = HEAD + s.fragmentShader.replace('#include <opaque_fragment>', (glow ? 'outgoingLight=diffuseColor.rgb*1.18;' : TONES) + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `toon${glow}`;
  return m;
}

/** The shape again, inside out and a little larger on screen: what shows round the edge is the ink line. */
const ink = new T.MeshBasicMaterial({ color: '#122148', side: T.BackSide });
ink.onBeforeCompile = s => {
  s.uniforms.uInk = uInk;
  s.vertexShader = 'uniform vec2 uInk;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 nq=projectionMatrix*modelViewMatrix*vec4(normal,0.); gl_Position.xy+=normalize(nq.xy+1e-5)*uInk*gl_Position.w; gl_Position.z+=.0006*gl_Position.w;');
};
function outline<M extends T.Mesh>(m: M): M { m.add(new T.Mesh(m.geometry, ink)); return m; }

class ToonKit extends ClayKit {
  constructor() { super(0, 1); }
  override geometry() {
    // Purer, brighter colours than clay.
    return grade(super.geometry(), h => { h.s = Math.min(1, h.s * 1.06 + (h.s > 0.12 ? 0.04 : 0)); h.l = Math.min(0.97, h.l * 1.05 + 0.035); });
  }
  override mesh(m: T.Material, shadow = true) { return outline(super.mesh(m, shadow)); }
}

const SUN = 3.1416;
const ENV: Record<ZoneId, Env & { shade: string; lit: string; lamp: string }> = {
  pond: { bg: '#a6e26a', fog: [60, 190], hemi: ['#ffffff', '#b8d0ff', 1.4], sun: ['#ffffff', SUN], water: ['#86f2ee', '#35c3f2', '#2596ec', '#1f7ddc'], glint: '#ffffff', alpha: 1, bed: '#1f7ddc', foam: '#ffffff', shadow: '#123f8c', shadowA: 1, line: '#ffffff', shade: '#7c9ac4', lit: '#ffffff', lamp: '#fff2c0' },
  river: { bg: '#f7c268', fog: [60, 190], hemi: ['#ffffff', '#ffd8b0', 1.4], sun: ['#ffffff', SUN], water: ['#a2f2ea', '#44ccd8', '#1fa4c4', '#1786b0'], glint: '#ffffff', alpha: 1, bed: '#1786b0', foam: '#ffffff', shadow: '#0a4470', shadowA: 1, line: '#ffffff', shade: '#a796c8', lit: '#fffaf0', lamp: '#fff2c0' },
  sea: { bg: '#8ee8f6', fog: [60, 190], hemi: ['#ffffff', '#c8f0ff', 1.4], sun: ['#ffffff', SUN], water: ['#9ff8e4', '#3fdcde', '#18b0ea', '#1a8ee2'], glint: '#ffffff', alpha: 1, bed: '#1a8ee2', foam: '#ffffff', shadow: '#0c4690', shadowA: 1, line: '#ffffff', shade: '#7f9ccc', lit: '#ffffff', lamp: '#fff2c0' },
  deep: { bg: '#27468c', fog: [30, 120], hemi: ['#b8d0ff', '#6f86c8', 1.2], sun: ['#ffffff', SUN], water: ['#58b4e4', '#2f7cc8', '#1f559e', '#1a3f84'], glint: '#b8ecff', alpha: 1, bed: '#0c1a44', foam: '#b8ecff', shadow: '#0b1c50', shadowA: 0.9, line: '#dcecff', shade: '#4a5ea0', lit: '#a9bdf0', lamp: '#ffe9b0' },
  abyss: { bg: '#3a1a70', fog: [30, 110], hemi: ['#dcc0ff', '#8a60c8', 1.2], sun: ['#ffffff', SUN], water: ['#a86cf0', '#7c48d0', '#5a30a8', '#43228a'], glint: '#ffb8f8', alpha: 1, bed: '#180838', foam: '#ffb8f8', shadow: '#1c0850', shadowA: 0.92, line: '#f0dcff', shade: '#5c3fa0', lit: '#c4a6f2', lamp: '#ffd0f4' },
};

export class Toon extends Clay {
  protected override solid: T.Material = paint();
  protected override lit: T.Material = paint(true);
  protected override small = this.solid as T.MeshStandardMaterial;
  protected override fps = 0;
  protected override make = 'toon';
  constructor(c: HTMLCanvasElement) { super(c, { tilt: 0, look: 'toon', flat: true }); }
  protected override mk(): ClayKit { return new ToonKit(); }
  override resize() { super.resize(); const h = this.canvas.height, w = this.canvas.width, p = INK * Math.max(0.75, h / 1080); uInk.value.set(p * 2 / w, p * 2 / h); }
  protected override mood3d(id: ZoneId): Env { const e = ENV[id]; uShade.value.set(e.shade); uLit.value.set(e.lit); uLamp.value.set(e.lamp); return e; }

  protected override animate() {
    super.animate();
    uSun.value = 1 / (1 - this.rain * 0.6); uLit.value.set(ENV[this.zone].lit).multiplyScalar(1 - this.rain * 0.16);
  }

  /** Flat bands of blue, a drifting web of foam lines, and a thick white line along the shore. */
  protected override ownWater(): OwnWater {
    const m = new T.MeshLambertMaterial();
    return {
      mat: m, uniforms: { uShade, uLit, uLamp, uSun },
      head: HEAD.replace('varying vec3 vTp;', `
        vec2 cellPt(vec2 c){ return fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3))))*43758.5); }
        // Distance to the nearest border between cells whose centres drift about.
        float web(vec2 q,float t){ vec2 c=floor(q),f=q-c,mr=vec2(0.),mo=vec2(0.); float d=8.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(i,j),r=o+.5+.36*sin(t+6.283*cellPt(c+o))-f; float k=dot(r,r); if(k<d){ d=k; mr=r; mo=o; } }
          d=8.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=mo+vec2(i,j),r=o+.5+.36*sin(t+6.283*cellPt(c+o))-f; vec2 e=r-mr; if(dot(e,e)>.001) d=min(d,dot(.5*(mr+r),normalize(e))); } return d; }
        #define vTp vW
      `),
      body: `
        vec2 p=vW.xz; bool run=uZone>.5&&uZone<1.5; float e=edgeAt(p),dep=depAt(p)+.02*sin(uT*.6+p.x*.8),flow=run?uT*1.1:uT*.1; vec3 nC=vec3(0.,1.,0.),gold=vec3(1.,.72,.2),aur=vec3(0.);
        vec3 wc=dep<.12?uC[0]:dep<.29?uC[1]:dep<.52?uC[2]:uC[3];
        vec2 wp=vec2((p.x-flow)*(run?.26:.34),p.y*.52)+.16*sin(p.yx*1.9+uT*.3); float wb=web(wp,uT*.45),wd=.016+.02*sin(p.x*.7+p.y*.5+uT*.2); wc=mix(wc,mix(wc,uGlint,.36),smoothstep(wd+.012,wd,wb));
        // Dashes of white where the wind catches the water, longer on the River.
        float row=floor(p.y/1.15),rx=p.x-flow*(run?2.4:1.6)-h2(vec2(row,2.))*31.,seg=run?8.5:11.,id=floor(rx/seg),u=fract(rx/seg)*seg-2.2,l=.9+h2(vec2(id,row))*1.2,v=fract(p.y/1.15)*1.15-.55-.07*sin(rx*2.2); if(h2(vec2(row,id+7.))>.45) wc=mix(wc,uGlint,smoothstep(.015,-.015,abs(v)-.065*(1.-u*u/(l*l)))*step(abs(u),l)*.95);
        float q=(1.-e)*12.,a=.2+.1*sin(uT*1.5+p.x*.9+p.y*.7); wc=mix(wc,uFoam,smoothstep(a+.22,a+.18,q)); float b=a+.62+.16*sin(uT*.9+p.x*.6); wc=mix(wc,mix(wc,uFoam,.8),smoothstep(.07,.04,abs(q-b))*smoothstep(-.2,.1,sin(p.x*1.3+p.y*1.7)));
        wc=mix(wc,wc*gold*1.6,uGlow*.35);
        if(uAur>.5) for(int i=0;i<3;i++){ float f=float(i),y=-16.5+f*3.6+1.3*sin(p.x*.22+uT*.25+f*2.)+.5*sin(p.x*.7-uT*.4),w=1.+.6*sin(p.x*.4+uT*.6+f),b2=1.-abs(p.y-y)/w; aur+=(step(0.,b2)*.5+step(.5,b2)*.5)*(i==0?vec3(.1,.75,.45):i==1?vec3(.1,.5,.7):vec3(.4,.2,.75)); }
        diffuseColor.rgb=wc;`,
      lit: 'float k=dot(reflectedLight.directDiffuse,vec3(.3333))/max(dot(diffuseColor.rgb,vec3(.3333)),.0001)*uSun; outgoingLight=diffuseColor.rgb*mix(vec3(.62,.74,.9),vec3(1.),smoothstep(.27,.3,k));',
    };
  }

  protected override makeFish(id: string, big: boolean): FishModel {
    const f = super.makeFish(id, big), all: T.Mesh[] = []; f.obj.traverse(o => { if ((o as T.Mesh).isMesh) all.push(o as T.Mesh); });
    all.forEach(outline); return f;
  }
}
