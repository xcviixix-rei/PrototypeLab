// The 3D art styles' shared world (GDD §11.6). It draws the sim's state with three.js: the camera that
// always keeps the whole fishing water in view, the water, fish shadows, rings, rods and lines, leaping
// catches, particles, weather and lights. A style (diorama.ts, lowpoly.ts) supplies the scenery and the models.
import * as T from 'three';
import { Chips, FishMarks, Marks, NET, Post, SQUARE, Tube, col, type Look } from './batch';
import { ROD_SPOTS, waterEdge } from '../r2d/board';
import { CATCH_FX, ROD_COLORS, SHADOW_SCALE } from '../r2d/view';
import { TRAP_SPOTS, TRAP_ZONE } from '../data/zones';
import { figurePose, moodFor, type FigurePose, type Mood } from '../r2d/pose';
import { hash } from '../r2d/pix';
import { RARITIES } from '../data/rarity';
import { TUNING } from '../data/tuning';
import { SPECIES, type ZoneId } from '../data/species';
import type { Light, Renderer } from '../render/stage';
import type { CatchResult, Game, Rod, Shadow } from '../sim/game';

const W = TUNING.world;
/** A ring's resting radius in metres, and its line thickness. */
const RING = 0.42, LINE = 0.13;
const RODS = ['#a0703a', '#e0e0e8', '#ffd040', '#5ab0ff', '#ff6ad0', '#c0f0ff'];

export interface Env {
  bg: string; fog: [number, number];
  /** Sky light, ground light and strength; sun colour and strength. */
  hemi: [string, string, number]; sun: [string, number];
  /** Shallow to deep, and the glint on top. */
  water: [string, string, string, string]; glint: string; alpha: number; bed: string;
  foam: string; shadow: string; shadowA: number; line: string;
}
/** How a style looks at the world. `look` picks what marks are made of, `rows` a low picture height (Retro 3D),
 *  `flat` shows colours as painted (no tone curve, no vignette). */
export interface ViewOpts { fov: number; pitch: number; yaw: number; tilt: number; wave: number; top: number; look?: Look; rows?: number; flat?: boolean }
/** A style's own water: its material, GLSL helpers, and the code that sets `wc` (colour), `nC` (normal) and `aur` from `vW`. */
export interface OwnWater { mat: T.Material; head: string; body: string; lit?: string; uniforms?: Record<string, T.IUniform> }
export interface Figure { obj: T.Object3D; update(p: FigurePose, dx: number, dz: number, time: number, busy: boolean): void }
/** A fish lies along +x, nose first, centred, seen from +z. */
export interface FishModel { obj: T.Object3D; tick(time: number, flash: boolean): void }
interface Leap { r: CatchResult; x0: number; z0: number; x1: number; z1: number; t: number; dur: number; top: number; hold: number; held: boolean; fish: FishModel }
interface Part { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; col: string; size: number; g: number }
interface Rig { holder: T.Object3D; rod: Tube; line: Tube; bob: T.Object3D; rodMat: T.MeshLambertMaterial; fig: Figure | null; look: string | null }

const v = () => new T.Vector3();
const A = v(), B = v(), C = v(), D = v();

export abstract class World3D implements Renderer {
  shakeScale = 1; rise = 0; rain = 0; glow = 0;
  netPreview: { x: number; z: number; r: number } | null = null;
  time = 0;
  zone: ZoneId = 'pond';
  protected r: T.WebGLRenderer;
  protected scene = new T.Scene();
  protected cam: T.PerspectiveCamera;
  protected set = new T.Group();
  protected env!: Env;
  private built: ZoneId | null = null;
  private post: Post;
  private hemi = new T.HemisphereLight(); private sun = new T.DirectionalLight(); private lamp = new T.PointLight('#ffc060', 0, 16, 1.2);
  private at = v(); private from = v();
  /** The ending's dawn: from the zone's own haze at the horizon's first light to a blue morning. */
  private sky = new T.Mesh(new T.SphereGeometry(200, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { bg: { value: new T.Color() }, k: { value: 0 }, bands: { value: 0 }, c: { value: ['#ffe0b0', '#ffc8a0', '#b0d8ff', '#8ac0ff', '#6aa0f0'].map(q => new T.Color(q)) } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 d; uniform vec3 bg,c[5]; uniform float k,bands; void main(){ float t=clamp(normalize(d).y/.75,0.,.999)*4.; if(bands>0.) t=floor(t*3.+.5)/3.; vec3 q=mix(c[0],c[1],clamp(t,0.,1.)); q=mix(q,c[2],clamp(t-1.,0.,1.)); q=mix(q,c[3],clamp(t-2.,0.,1.)); q=mix(q,c[4],clamp(t-3.,0.,1.)); gl_FragColor=vec4(mix(bg,q,k),1.); }',
  }));
  private u = {
    uT: { value: 0 }, uZone: { value: 0 }, uPx: { value: 0 }, uC: { value: [new T.Color(), new T.Color(), new T.Color(), new T.Color()] }, uGlint: { value: new T.Color() }, uFoam: { value: new T.Color() },
    uDark: { value: 0 }, uLift: { value: 0 }, uPool: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 0.01, 0)) }, uGlow: { value: 0 }, uAur: { value: 0 }, uShore: { value: null as T.Texture | null }, uEdge: { value: null as T.Texture | null }, uBox: { value: new T.Vector4() }, uWave: { value: 0 },
  };
  private low: Marks; private top: Marks; private fish: FishMarks; private chips: Chips;
  private rigs: Rig[] = [];
  private crates = new Map<number, T.Object3D>();
  private ripples: { x: number; z: number; t: number; s: number }[] = [];
  private parts: Part[] = [];
  private leaps: Leap[] = [];
  private bursts: { x: number; y: number; z: number; t: number; dur: number; col: string; kind: 'rays' | 'impact'; size: number; m?: T.Mesh }[] = [];
  private nets: { x: number; z: number; r: number; t: number }[] = [];
  private jumps: { fish: FishModel; x: number; z: number; t: number; dir: number }[] = [];
  private nextJump = 4;
  private flies: { hx: number; hz: number; x: number; z: number; tx: number; tz: number; wait: number }[] = [];
  private leaves: { x: number; z: number; col: string; spin: number }[] = [];
  private snow: { x: number; y: number; z: number; k: number }[] = [];
  private drops: T.LineSegments;
  private tank: T.Object3D | null = null;
  private flash = [0, 0, 0, 0];
  private trapPulse: ({ t: number; col: string } | null)[] = [];
  private mood: Mood = { name: 'idle', until: 0, hop: 0 };
  private shake = 0; private punch = 0; private sonarT = 99;
  private lights: { radius: number; extra: Light[]; lift: number } = { radius: 6, extra: [], lift: 0 };
  private phase = new Map<number, number>();
  private rayTex: T.Texture;

  /** Pixels per metre for marks and water (0 = smooth). */
  protected abstract px: number;
  /** Top of the pier or boat floor, metres above the water. */
  protected abstract deck(): number;
  /** Fills this.set with the zone's scenery and returns its light and colours. */
  protected abstract build(id: ZoneId): Env;
  protected abstract makeFigure(look: string): Figure;
  protected abstract makeFish(id: string, big: boolean): FishModel;
  protected abstract makeAura(m: FishModel, c: string): void;
  protected abstract makeHolder(): T.Object3D;
  protected abstract makeBobber(): T.Object3D;
  protected abstract makeCrate(): T.Object3D;
  /** A wind-blown or flickering bit of scenery, each frame. */
  protected animate(_dt: number) {}

  constructor(public canvas: HTMLCanvasElement, private view: ViewOpts, px: number, chip: T.BufferGeometry) {
    this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: location.search.includes('capture') });
    this.r.info.autoReset = false; this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
    this.r.toneMapping = view.flat ? T.NoToneMapping : T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12;
    this.cam = new T.PerspectiveCamera(view.fov, 1, 1, 220);
    this.post = new Post(this.r, view.tilt, view.rows ?? 0, !!view.flat);
    const s = this.sun;
    s.castShadow = true; s.shadow.mapSize.set(2048, 2048); Object.assign(s.shadow.camera, { left: -27, right: 27, top: 24, bottom: -24, near: 1, far: 90 });
    s.shadow.bias = -0.0006; s.shadow.normalBias = 0.09; s.position.set(-20, 27, -15); s.target.position.set(0, 0, -8);
    const look = view.look, solid = look === 'clay' || look === 'felt' || look === 'brick';
    this.low = new Marks(160, px, false, 5, look); this.top = new Marks(96, px, true, 20, look); this.fish = new FishMarks(64, px, look); this.chips = new Chips(1200, chip, solid ? new T.MeshLambertMaterial() : undefined);
    this.u.uPx.value = px; this.u.uWave.value = view.wave;
    this.drops = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(320 * 6), 3)), new T.LineBasicMaterial({ color: '#dcebff', transparent: true, opacity: 0.6 }));
    this.drops.frustumCulled = false; this.drops.visible = false;
    const p = this.drops.geometry.attributes.position as T.BufferAttribute;
    for (let i = 0; i < 320; i++) { const x = (Math.random() - 0.5) * 50, y = Math.random() * 16, z = -30 + Math.random() * 36; p.setXYZ(i * 2, x, y, z); p.setXYZ(i * 2 + 1, x - 0.12, y + 0.7, z); }
    (this.sky.material as T.ShaderMaterial).uniforms.bands.value = px ? 1 : 0; this.sky.frustumCulled = false; this.sky.renderOrder = -1;
    this.scene.add(this.sky, this.set, this.hemi, s, s.target, this.lamp, this.low.mesh, this.top.mesh, this.fish.mesh, this.chips.mesh, this.drops);
    this.rayTex = look === 'clay' || look === 'felt' ? clayRays() : rays(px > 0 || look === 'retro');
    this.resize();
  }

  // ------------------------------------------------------------------ the camera and the window

  resize() {
    const w = window.innerWidth, h = window.innerHeight, d = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(3.2e6 / (w * h)));
    this.r.setPixelRatio(d); this.r.setSize(w, h, false);
    this.post.size(Math.round(w * d), Math.round(h * d));
    this.cam.aspect = w / h;
    this.frame();
  }

  /** Backs the camera off until the fishing water and the angler fit between the HUD's edges, whatever the window. */
  private frame() {
    const { pitch, yaw, top } = this.view, bottom = -0.8, side = 0.95;
    const dir = this.from.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const pts = [[-13.6, -19.2], [13.6, -19.2], [-13.4, -2], [13.4, -2], [-4, 1.6], [4, 1.6]];
    let dist = 40; const at = this.at.set(0, 0, -8);
    for (let k = 0; k < 40; k++) {
      this.cam.position.copy(dir).multiplyScalar(dist).add(at); this.cam.lookAt(at); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const [x, z] of pts) { A.set(x, 0, z).project(this.cam); x0 = Math.min(x0, A.x); x1 = Math.max(x1, A.x); y0 = Math.min(y0, A.y); y1 = Math.max(y1, A.y); }
      const tan = Math.tan(this.cam.fov * Math.PI / 360);
      at.z -= ((y0 + y1) / 2 - (top + bottom) / 2) * dist * tan / Math.sin(pitch) * 0.7;
      at.x += ((x0 + x1) / 2) * dist * tan * this.cam.aspect * 0.7;
      dist *= 1 + (Math.max((x1 - x0) / (side * 2), (y1 - y0) / (top - bottom)) - 1) * 0.7;
    }
    this.from.multiplyScalar(dist).add(at);
    this.haze(dist);
  }

  /** Fog starts past the fishing water, so it moves with the camera. */
  private haze(dist: number) { const f = this.scene.fog as T.Fog | null; if (f) { f.near = dist + this.env.fog[0]; f.far = dist + this.env.fog[1]; } }

  private aim() {
    const s = this.shake * this.shakeScale * 0.35, up = this.rise, dawn = Math.min(1, up * 3);
    this.sky.visible = up > 0;
    if (this.scene.fog) {
      const m = (this.sky.material as T.ShaderMaterial).uniforms;
      m.bg.value.set(this.env.bg); m.k.value = dawn; this.scene.fog.color.set(this.env.bg).lerp(m.c.value[0], dawn); this.sky.position.copy(this.from);
    }
    this.cam.position.copy(this.from).addScaledVector(A.copy(this.at).sub(this.from), this.punch * 0.05);
    this.cam.position.x += (Math.random() - 0.5) * s; this.cam.position.y += (Math.random() - 0.5) * s;
    // The ending looks up from the water into the sky.
    this.cam.lookAt(B.copy(this.at).add(C.set(0, up * up * 60, -up * 30)));
    this.cam.updateMatrixWorld();
  }

  toScreen(x: number, h: number, z: number) {
    A.set(x, h, z).project(this.cam);
    return { x: (A.x + 1) / 2 * window.innerWidth, y: (1 - A.y) / 2 * window.innerHeight };
  }
  pick(cx: number, cy: number) {
    A.set(cx / window.innerWidth * 2 - 1, 1 - cy / window.innerHeight * 2, 0.5).unproject(this.cam).sub(this.cam.position);
    if (A.y > -0.001) return null;
    const t = -this.cam.position.y / A.y;
    return { x: this.cam.position.x + A.x * t, z: this.cam.position.z + A.z * t };
  }

  // ------------------------------------------------------------------ zones

  setZone(id: ZoneId) {
    this.zone = id;
    if (this.built === id) return;
    this.built = id;
    this.set.traverse(o => { const m = o as T.Mesh; if (m.isMesh) m.geometry.dispose(); });
    this.set.clear();
    for (const l of this.leaps) this.scene.remove(l.fish.obj);
    for (const j of this.jumps) this.scene.remove(j.fish.obj);
    for (const b of this.bursts) if (b.m) this.scene.remove(b.m);
    for (const c of this.crates.values()) this.scene.remove(c);
    this.crates.clear(); this.leaps = []; this.jumps = []; this.bursts = []; this.parts = []; this.ripples = []; this.nextJump = 3 + Math.random() * 5;
    this.u.uShore.value = null;
    const e = this.env = this.build(id), dark = this.dark;
    this.scene.background = new T.Color(e.bg); this.scene.fog = new T.Fog(e.bg); this.haze(this.from.distanceTo(this.at));
    this.hemi.color.set(e.hemi[0]); this.hemi.groundColor.set(e.hemi[1]); this.hemi.intensity = e.hemi[2];
    this.sun.color.set(e.sun[0]); this.sun.intensity = e.sun[1];
    this.lamp.color.set(id === 'abyss' ? '#b080ff' : '#ffc060'); this.lamp.intensity = dark ? 26 : 0; this.lamp.position.set(0, this.deck() + 2.6, -2.4);
    this.u.uZone.value = id === 'pond' ? 0 : id === 'river' ? 1 : 2; this.u.uDark.value = dark ? 1 : 0; this.u.uAur.value = id === 'deep' ? 1 : 0;
    e.water.forEach((c, i) => this.u.uC.value[i].set(c)); this.u.uGlint.value.set(e.glint); this.u.uFoam.value.set(e.foam);
    this.makeWater(id);
    for (const r of this.rigs) (r.line.mat as T.MeshBasicMaterial).color.set(e.line);
    this.flies = id === 'pond' ? [[-11, -15], [9, -17], [-12, -5], [12, -6]].map(([hx, hz]) => ({ hx, hz, x: hx, z: hz, tx: hx, tz: hz, wait: Math.random() * 2 })) : [];
    this.leaves = id === 'river' ? Array.from({ length: 22 }, () => ({ x: (Math.random() - 0.5) * 44, z: -17 + Math.random() * 14, col: ['#f09a2a', '#ffd04a', '#e0502a', '#c83a2a'][Math.floor(Math.random() * 4)], spin: Math.random() * 6 })) : [];
    this.snow = Array.from({ length: 60 }, () => ({ x: (Math.random() - 0.5) * 40, y: Math.random() * 5, z: -24 + Math.random() * 28, k: Math.random() * 9 }));
  }
  protected get dark() { return this.zone === 'deep' || this.zone === 'abyss'; }

  /** The outline of the zones past the Pond as a picture the water can read: 1 at the shore, over 130 x 90 m. */
  private outline(id: ZoneId) {
    const w = 260, h = 180, a = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = Math.round(Math.max(0, Math.min(2, waterEdge(id, (i + 0.5) / 2 - 65, (j + 0.5) / 2 - 67))) * 127.5);
    const t = new T.DataTexture(a, w, h, T.RedFormat); t.magFilter = t.minFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    this.u.uEdge.value?.dispose(); this.u.uEdge.value = t;
  }

  /** The style's own map of metres to shore (diorama: its banks follow tiles, not the smooth outline). */
  protected shoreMap(t: T.Texture, x0: number, z0: number, w: number, d: number) { this.u.uShore.value = t; this.u.uBox.value.set(x0, z0, w, d); }

  /** Water made of something else (clay, wool, bricks, paint), or null for real water. */
  protected ownWater(): OwnWater | null { return null; }
  /** Things fixed to the water's surface that share its material (the studs of brick water). */
  protected onWater(_m: T.Material, _id: ZoneId) {}

  private makeWater(id: ZoneId) {
    if (id !== 'pond') this.outline(id);
    const [w, d, cz, seg] = id === 'pond' ? [34, 24, -10, 1.15] : [130, 90, -22, 1.7];
    let g: T.BufferGeometry = new T.PlaneGeometry(w, d, this.px ? 1 : Math.round(w / seg), this.px ? 1 : Math.round(d / seg)).rotateX(-Math.PI / 2);
    if (!this.px) {
      // Uneven triangles, so the glare never lines up in squares.
      const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setXYZ(i, q.getX(i) + (hash(i, 1) - 0.5) * seg * 0.6, 0, q.getZ(i) + (hash(1, i) - 0.5) * seg * 0.6);
      g = g.toNonIndexed();
    }
    const own = this.ownWater();
    const m = own ? own.mat : this.px ? new T.MeshLambertMaterial() : new T.MeshPhongMaterial({ flatShading: true, shininess: 60, specular: '#26343a' });
    m.transparent = true; m.opacity = own ? 1 : this.env.alpha;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u, own?.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vNw; uniform float uT,uWave;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 w0=position;\n#ifdef USE_INSTANCING\nw0=(instanceMatrix*vec4(w0,1.)).xyz;\n#endif\nw0=(modelMatrix*vec4(w0,1.)).xyz; if(uWave>0.){ float n=fract(sin(dot(floor(w0.xz*3.),vec2(12.9,78.2)))*43758.5)*6.28; transformed.y+=uWave*(sin(uT*1.1+n)+.6*sin(w0.x*.7+uT*.9)+.6*sin(w0.z*.9-uT*.7)); } vW=w0; vNw=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW,vNw; uniform float uT,uPx,uZone,uDark,uLift,uGlow,uAur; uniform vec3 uC[4],uGlint,uFoam; uniform vec4 uPool[4],uBox; uniform sampler2D uShore,uEdge;
        float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float edgeAt(vec2 p){ float r=.5;
          if(uZone<.5){ float a=atan(p.y+10.1,p.x),w=1.+.028*sin(a*5.+.7)+.016*sin(a*9.+2.1); r=pow(pow(abs(p.x)/15.4,5.)+pow(abs(p.y+10.1)/9.95,5.),.2)/w; }
          else r=texture2D(uEdge,vec2((p.x+65.)/130.,(p.y+67.)/90.)).r*2.;
          return r; }
        float depAt(vec2 p){ float e=edgeAt(p); return (uZone<1.5?1.-e:min(.36+clamp(-p.y/60.,-.1,.5),(1.-e)*(uDark>.5?3.:1.7)))+.05*sin(p.x*.65+p.y*.5)+.04*sin(p.y*1.05-p.x*.5)+.015*sin(p.x*2.3+p.y*1.7); }
        float poolAt(vec4 q,vec2 p){ float d=distance(q.xy,p)/q.z; return q.w*(uPx>0.?(d<.64?1.:d<.82?.6:d<1.?.3:0.):1.-smoothstep(.5,1.,d)); }`)
        .replace(own ? '#include <none>' : '#include <map_fragment>', `
        vec2 p=uPx>0.?(floor(vW.xz*uPx)+.5)/uPx:vW.xz; vec2 c8=floor(vW.xz*uPx); float e=edgeAt(p);
        float dep=uZone<1.5?1.-e:min(.36+clamp(-p.y/60.,-.1,.5),(1.-e)*(uDark>.5?3.:1.7)); dep+=.05*sin(p.x*.65+p.y*.5+uT*.15)+.04*sin(p.y*1.05-p.x*.5-uT*.1);
        vec3 gold=vec3(1.,.68,.16),gli=mix(uGlint,gold,uGlow*.8); vec3 wc; float flow=uZone>.5&&uZone<1.5?uT*1.1:uT*.12;
        if(uPx>0.){ float t=dep+mod(c8.x+c8.y,2.)*.05; wc=t>.5?uC[3]:t>.3?uC[2]:t>.12?uC[1]:uC[0];
          bool run=uZone>.5&&uZone<1.5; float row=c8.y,seg=floor((vW.x-flow*(run?1.+h2(vec2(row,5.)):1.))*uPx/(7.+floor(h2(vec2(row,3.))*(run?16.:7.)))),k=h2(vec2(seg,row)); if(k>(run?.955:.982)&&sin(uT*1.3+k*900.)>.1) wc=mix(wc,gli,.75); }
        else { wc=dep<.3?mix(uC[0],uC[1],smoothstep(0.,.3,dep)):mix(uC[1],mix(uC[2],uC[3],smoothstep(.5,.8,dep)),smoothstep(.3,.55,dep));
          float gl=sin(p.x*1.7-flow*1.7+sin(p.y*2.3+uT*.5))*sin(p.y*3.1+uT*.4+sin((p.x-flow)*.9)); wc=mix(wc,gli,smoothstep(.8,.9,gl*smoothstep(.1,.7,sin(p.x*.33+p.y*.21+uT*.12)*sin(p.y*.47-p.x*.15+1.3)+.35))*.5);
          // White water: long streaks carried down the River.
          if(uZone>.5&&uZone<1.5){ float s=sin(p.y*5.3+sin(p.x*.35-flow*.35)*1.6)*sin((p.x-flow*1.6)*.55+sin(p.y*1.9)*2.); wc=mix(wc,gli,smoothstep(.92,.98,s)*.42); } }
        // The aurora mirrored in the fjord: three slow ribbons.
        vec3 aur=vec3(0.); if(uAur>.5) for(int i=0;i<3;i++){ float f=float(i),y=-16.5+f*3.6+1.3*sin(p.x*.22+uT*.25+f*2.)+.5*sin(p.x*.7-uT*.4),w=1.+.6*sin(p.x*.4+uT*.6+f),b=1.-abs(p.y-y)/w; b=uPx>0.?(b>.5?1.:b>0.?.5:0.):smoothstep(0.,1.,b); aur+=b*(i==0?vec3(.1,.75,.45):i==1?vec3(.1,.5,.7):vec3(.4,.2,.75)); }
        float fo=0.,al=1.;
        if(uBox.z>0.){ float ds=texture2D(uShore,vec2((p.x-uBox.x)/uBox.z,(p.y-uBox.y)/uBox.w)).r*8.; fo=step(ds,1.6+.9*sin(uT*1.7+p.x*1.1+p.y*.8)); }
        else { float q=(1.-e)*12.; fo=smoothstep(.34,.26,abs(q-.12-.1*sin(uT*1.6+p.x*.9+p.y*.7))); al=mix(.55,1.,smoothstep(0.,1.6,q)); }
        wc=mix(wc,mix(uFoam,gold,uGlow*.55),fo); diffuseColor.rgb=wc; diffuseColor.a=max(opacity*al,fo*.95);`)
        .replace('#include <opaque_fragment>', `
        if(uDark>.5){ float l=0.; for(int i=0;i<4;i++) l=max(l,poolAt(uPool[i],p)); outgoingLight*=mix(.36+uLift*.5,1.25,l); }
        outgoingLight+=aur*.22;
        #include <opaque_fragment>`.replace('', own?.lit ?? ''))
        .replace(own ? '#include <normal_fragment_maps>' : '#include <none>', 'normal=normalize((viewMatrix*vec4(nC,0.)).xyz);');
      if (own) s.fragmentShader = own.head + s.fragmentShader.replace('#include <map_fragment>', own.body);
    };
    const q = new T.Mesh(g, m);
    q.position.set(0, 0, cz); q.receiveShadow = true; q.renderOrder = 2;
    this.set.add(q); if (own) this.onWater(m, id);
    const bed = new T.Mesh(new T.PlaneGeometry(260, 200).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: this.env.bed }));
    bed.position.set(0, -9, -30); this.set.add(bed);
    if (!this.u.uShore.value) this.u.uBox.value.set(0, 0, 0, 0);
  }

  // ------------------------------------------------------------------ effects (called by the event router)

  addShake(a: number) { this.shake = Math.min(1.5, this.shake + a); }
  punchIn(_x: number, _z: number, a: number) { this.punch = Math.max(this.punch, a); this.addShake(a * 0.4); }
  ripple(x: number, z: number, s: number) { this.ripples.push({ x, z, t: 0, s }); if (this.ripples.length > 60) this.ripples.shift(); }
  emit(x: number, h: number, z: number, n: number, c: string, speed: number, o: { up?: number; life?: number; gravity?: number; size?: number } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = speed * (0.3 + Math.random() * 0.7), life = (o.life ?? 0.7) * (0.6 + Math.random() * 0.6);
      this.parts.push({ x, y: h, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s * 0.8, vy: (o.up ?? 1.5) * (0.6 + Math.random() * 0.8), life, max: life, col: c, size: ((o.size ?? 0.2) > 0.2 ? 0.2 : 0.13) * (0.7 + Math.random() * 0.6), g: o.gravity ?? 4 });
    }
    if (this.parts.length > 700) this.parts.splice(0, this.parts.length - 700);
  }
  splash(x: number, z: number, big = 1) { this.emit(x, 0.05, z, Math.round(8 + big * 12), this.env.foam, 1.6 * big, { up: 2.8 * big, life: 0.6, gravity: 9, size: 0.3 }); }
  tapSplash(x: number, z: number, eff: boolean) { if (eff) this.emit(x, 0.05, z, 5, this.env.foam, 0.9, { up: 1.6, life: 0.4, gravity: 9 }); }
  sonar() { this.sonarT = 0; }
  netThrow(x: number, z: number, r: number) { this.nets.push({ x, z, r, t: 0 }); this.splash(x, z, 1.4); }
  perfectFlash(i: number) { this.flash[i] = 0.45; }
  trapFishIn(i: number, rarity: number) { this.trapPulse[i] = { t: this.time, col: rarity >= 1 ? RARITIES[rarity].color : '#e8f0f4' }; }
  /** A haul: the fish pop out one at a time, best last, and fly to the dock. */
  trapHaul(i: number, fish: CatchResult[]) {
    const sp = TRAP_SPOTS[i];
    this.splash(sp.x, sp.z, 1); this.ripple(sp.x, sp.z, 1.6);
    fish.forEach((r, j) => setTimeout(() => {
      const hold = r.rarity >= 2 ? CATCH_FX.holdBase + r.rarity * CATCH_FX.holdPerRarity * 0.6 : 0;
      const m = this.makeFish(r.speciesId, r.trophy || r.mutation === 'giant');
      if (r.rarity >= 2) this.makeAura(m, RARITIES[r.rarity].color);
      this.scene.add(m.obj);
      this.leaps.push({ r, x0: sp.x, z0: sp.z, x1: -2.6 + (j % 3) * 0.5, z1: 2.2, t: 0, dur: 0.6 + Math.min(0.4, r.rarity * 0.08), top: 2.4 + r.rarity * 0.4, hold, held: false, fish: m });
      this.splash(sp.x, sp.z, 0.5);
    }, j * TUNING.traps.popGap * 1000));
  }
  oneShot(name: string) { this.mood = moodFor(name, this.time) ?? this.mood; }
  setLights(radius: number, extra: Light[], lift: number) { this.lights = { radius, extra, lift }; }
  leap(r: CatchResult, x: number, z: number) {
    const hold = r.rarity >= 2 ? CATCH_FX.holdBase + r.rarity * CATCH_FX.holdPerRarity : 0, big = 1 + Math.min(1.2, r.rarity * 0.25);
    const fish = this.makeFish(r.speciesId, r.trophy || r.mutation === 'giant');
    if (r.rarity >= 2) this.makeAura(fish, RARITIES[r.rarity].color);
    this.scene.add(fish.obj);
    this.leaps.push({ r, x0: x, z0: z, x1: -2.6, z1: 0.6, t: 0, dur: 0.85 + Math.min(0.6, r.rarity * 0.12), top: 3 + r.rarity * 0.5, hold, held: false, fish });
    this.splash(x, z, big * 1.3);
    this.emit(x, 0.1, z, Math.round(26 * big), '#ffffff', 1.3 * big, { up: 5 * big, life: 0.7, gravity: 11, size: 0.3 });
    this.ripple(x, z, 1.4 * big);
    setTimeout(() => this.ripple(x, z, 2 * big), 140);
  }

  // ------------------------------------------------------------------ frame

  render(g: Game, dt: number) {
    if (!this.built) return;
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 2.2); this.punch = Math.max(0, this.punch - dt * 1.2);
    const u = this.u, L = this.lights, e = this.env;
    u.uT.value = this.time; u.uGlow.value = this.glow; u.uLift.value = L.lift;
    u.uPool.value[0].set(W.castOrigin.x, W.castOrigin.z, this.zone === 'deep' ? g.lanternRadius() : L.radius, 1);
    for (let i = 0; i < 3; i++) { const q = L.extra[i]; u.uPool.value[i + 1].set(q?.x ?? 0, q?.z ?? 0, q?.r ?? 0.01, q ? Math.min(1, q.s * 1.6) : 0); }
    this.sun.intensity = e.sun[1] * (1 - this.rain * 0.6); this.hemi.intensity = e.hemi[2] * (1 - this.rain * 0.25);
    this.r.info.reset(); this.aim();
    this.low.begin(); this.top.begin(); this.fish.begin(); this.chips.begin();
    this.drawShadows(g);
    this.drawMarks(g, dt);
    this.drawTraps(g);
    for (const r of g.rods) this.drawRod(g, r);
    for (let i = g.rods.length; i < this.rigs.length; i++) this.show(this.rigs[i], false);
    this.drawThings(g, dt);
    this.drawLeaps(dt);
    this.drawParts(dt);
    this.drawAmbient(dt);
    this.animate(dt);
    this.low.end(); this.top.end(); this.fish.end(); this.chips.end();
    this.post.render(this.scene, this.cam);
  }
  info() { const i = this.r.info.render; return `3D ${this.canvas.width}x${this.canvas.height}  calls ${i.calls}  tris ${i.triangles}`; }
  dispose() { this.post.dispose(); this.r.dispose(); this.r.forceContextLoss(); }

  private drawShadows(g: Game) {
    const alive = new Set<number>();
    for (const s of g.shadows) {
      alive.add(s.id);
      if (!this.phase.has(s.id)) this.phase.set(s.id, Math.random() * 10);
      if (!g.shadowVisible(s)) continue;
      const fade = s.fleeing ? Math.max(0, 1 - s.age / 2.2) : Math.min(1, s.age / 1.2);
      if (fade <= 0.05) continue;
      const inPool = this.zone === 'deep' && Math.hypot(s.x - W.castOrigin.x, s.z - W.castOrigin.z) <= g.lanternRadius() * 0.85;
      const glows = this.dark && s.kind !== 'deepmaw' && (!inPool || s.kind === 'lantern');
      let c = this.env.shadow, al = this.env.shadowA;
      if (glows) [c, al] = s.kind === 'lantern' ? ['#7af0ff', 0.85] : this.zone === 'abyss' ? ['#9a5aff', 0.6] : g.sonarOn() ? ['#4aa8ff', 0.65] : ['#3a80c0', 0.55];
      if (s.kind === 'deepmaw') [c, al] = ['#0c0418', 0.95];
      if (s.kind === 'salmon') [c, al] = ['#5a1e16', 0.65];
      const len = this.len(s), lift = this.view.look === 'brick' ? 0.04 : 0, wig = Math.sin(this.time * (s.rod >= 0 ? 9 : 5) + this.phase.get(s.id)!) * 0.18;
      this.fish.put(s.x, 0.09 + lift, s.z, s.heading, len, len * 0.44, wig, c, al * fade, s.glow ? '#ffd84a' : s.kind === 'deepmaw' ? '#9a4aff' : null, fade * (0.55 + 0.35 * Math.sin(this.time * 4)));
      if (s.kind === 'deepmaw') {
        const k = Math.cos(s.heading), n = Math.sin(s.heading), open = 0.6 + 0.4 * Math.sin(this.time * 2.2);
        for (const [ex, ez] of [[0.38, 0.06], [0.38, -0.06], [0.34, 0.1], [0.34, -0.1], [0.3, 0.05], [0.3, -0.05]]) this.low.disc(s.x + (ex * k - ez * n) * len, 0.12, s.z + (ex * n + ez * k) * len, 0.22, '#ffd040', fade * open, 1.8);
      }
    }
    for (const id of [...this.phase.keys()]) if (!alive.has(id)) this.phase.delete(id);
  }
  private len(s: Shadow) { return s.kind === 'whale' ? 11 : s.kind === 'deepmaw' ? 13 : { S: 1.15, M: 1.6, L: 2.3, XL: 3.6 }[s.size] * SHADOW_SCALE; }

  /** Everything flat: ripples, rings and their pips, decoys, the boss, the net, the sonar wave. */
  private drawMarks(g: Game, dt: number) {
    const low = this.low, top = this.top, foam = this.env.foam, Y = this.view.look === 'brick' ? 0.15 : 0.1; // above the studs
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter(r => r.t < 0.9);
    for (const r of this.ripples) {
      const k = r.t / 0.9, rad = 0.25 + k * 1.1 * r.s;
      low.put(r.x, Y, r.z, rad, 0.1, foam, (1 - k) * 0.85); if (r.s > 1 && k < 0.6) low.put(r.x, Y, r.z, rad * 0.55, 0.1, foam, (1 - k) * 0.85);
    }
    const pips = (x: number, z: number, n: number, on: (i: number) => string) => {
      const w = 0.42;
      for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * w; top.put(X, Y, z, 0.23, 1, '#10202a', 1, SQUARE); top.put(X, Y, z, 0.16, 1, on(i), 1, SQUARE); }
    };
    for (const r of g.rods) {
      const st = r.state, c = ROD_COLORS[r.index] ?? '#ffffff', tight = RING * 2.9;
      if (st === 'waiting' || st === 'landing') {
        const lr = g.lureRadius(), n = Math.max(14, Math.round(lr * 8));
        for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; low.put(r.x + Math.cos(a) * lr, Y, r.z + Math.sin(a) * lr, 0.06, 1, c, 0.6, SQUARE); }
      }
      if (st === 'waiting') { const f = Math.max(0, Math.min(1, r.biteTimer / Math.max(0.01, r.biteStart))); top.put(r.x, Y, r.z, RING * 1.9, LINE, f < 0.25 ? '#ffe36a' : c, 1, f); }
      if (st === 'bite') {
        // The breathing ring: gold while a click would be Perfect, red on the last breath.
        const t = g.now - r.ringT, left = g.breathsLeft(r), gold = g.offBeat(t) <= g.perfectHalf();
        top.put(r.x, Y, r.z, tight, 0.08, gold ? '#ffe36a' : '#dff4ff', 0.6);
        top.put(r.x, Y, r.z, tight * (1 + g.ringOpen(t) * 1.3), gold ? LINE * 1.7 : LINE * 1.2, gold ? '#ffb818' : left <= 1 ? '#ff3a2a' : '#ffffff', 1, 1, gold ? 1.7 : 1.2);
        const n = TUNING.hook.pulses; pips(r.x, r.z + tight + 0.6, n, i => (i >= left ? '#3a5866' : left <= 1 ? '#ff3a2a' : '#ffffff'));
      }
      const pull = (c2: string) => {
        const gold = g.pullGold(r);
        top.put(r.x, Y, r.z, tight, 0.08, gold ? '#ffe36a' : c2, 0.6);
        top.put(r.x, Y, r.z, tight * (1 + g.ringOpen(g.now - r.ringT, g.pullTime()) * 1.1), gold ? LINE * 1.7 : LINE * 1.2, gold ? '#ffb818' : '#ffffff', 1, 1, gold ? 1.7 : 1.2);
      };
      if (st === 'landing' && r.pending) {
        const rar = r.pending.rarity, k = 1 - r.reelLeft / Math.max(1, r.reelTotal), rc = rar === 0 ? '#e8f0f4' : RARITIES[rar].color;
        low.disc(r.x, Y, r.z, RING * (1.6 + k * (1.2 + rar * 0.5)) * (1 + Math.sin(this.time * (8 + rar * 3)) * 0.1 * (1 + rar)), rc, 0.2 + 0.4 * k, 1.3);
        { pull(rc); pips(r.x, r.z + tight + 0.6, r.reelTotal, i => (i < r.reelTotal - r.reelLeft ? '#3a5866' : '#ffd040')); }
      }
      if (st === 'reel' && g.reel?.rod === r.index) pull('#dff4ff');
      if (this.flash[r.index] > 0) { this.flash[r.index] -= dt; const k = 1 - Math.max(0, this.flash[r.index]) / 0.45; top.put(r.x, Y, r.z, RING * (1.3 + k * 4), LINE, '#fff0a0', 1 - k, 1, 1.6); }
    }
    for (const d of g.decoys) {
      top.put(d.x, Y, d.z, RING * 2.9 * (1 + g.ringOpen(g.now - d.t0) * 1.3), LINE * 1.2, '#b0ff8a', 1, 1, 1.2); top.put(d.x, Y, d.z, RING * 2.9, 0.08, '#dff4ff', 0.6);
      this.chips.put(d.x, 0.35 + Math.abs(Math.sin(this.time * 6)) * 0.3, d.z, 0.3, 0.3, 0.3, '#d0ff9a', 1.6);
    }
    const b = g.bossRing();
    if (b && g.boss) {
      const t = g.now - b.t0, base = RING * 1.7 * (g.boss.phase === 3 ? 2.2 : 1), left = Math.max(0, Math.min(1, 1 - t / b.time)), k = 1 - Math.max(0, b.left) / b.taps;
      top.put(b.x, Y, b.z, base * 2.2, 0.22, left < 0.3 ? '#ff4040' : '#ff9a3a', t < 0 ? 0.3 : 1, left, 1.3);
      top.put(b.x, Y, b.z, base * (0.8 + k * 1.2) * (1 + Math.sin(this.time * 14) * 0.08), 0.2, '#ffd040', t < 0 ? 0.3 : 1, 1, 1.5);
    }
    for (const n of this.nets) { n.t += dt; const r = n.r * Math.min(1, n.t * 3); top.put(n.x, Y, n.z, r, 0.05, '#f0e0b0', 1 - n.t / 1.1, NET); }
    this.nets = this.nets.filter(n => n.t < 1.1);
    const p = this.netPreview; if (p) { top.put(p.x, Y, p.z, p.r, 0.05, '#fff2b0', 0.9, NET); top.put(p.x, Y, p.z, p.r, 0.12, '#fff2b0', 1); }
    this.sonarT += dt;
    if (this.sonarT < 1.3) low.put(W.castOrigin.x, Y, W.castOrigin.z, 0.5 + this.sonarT * 23, 0.25, '#6ad0ff', 1 - this.sonarT / 1.3, 1, 1.5);
  }

  // ------------------------------------------------------------------ traps (GDD §4.8)

  /** The six trap spots as flat marks and chips, so every style draws them in its own look: a buoy with a fill arc and a pip per fish while soaking, a bouncing gold one when full. */
  private drawTraps(g: Game) {
    const low = this.low, top = this.top, chips = this.chips, Y = 0.1, tm = this.time;
    const T = g.run.traps, catchT = g.trapCatchTime(), cap = g.trapCapacity();
    const pot = (x: number, y: number, z: number, s = 1) => {
      chips.put(x, y + 0.17 * s, z, 0.56 * s, 0.34 * s, 0.56 * s, '#b88a48');
      chips.put(x, y + 0.36 * s, z, 0.62 * s, 0.07 * s, 0.62 * s, '#d8b070');
    };
    for (let i = 0; i < TRAP_SPOTS.length; i++) {
      const sp = TRAP_SPOTS[i], t = T[i];
      if (!t) {
        if (i === T.length && g.run.seen.includes('trap') && TRAP_ZONE[i] <= g.zoneIndex) {
          for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.2832; low.put(sp.x + Math.cos(a) * 0.6, Y, sp.z + Math.sin(a) * 0.6, 0.05, 1, '#ffffff', 0.4, SQUARE); }
        }
        continue;
      }
      if (t.phase === 'hauling') {
        const k = Math.min(1, t.t / 0.3);
        pot(sp.x, k * 0.9, sp.z);
        continue;
      }
      const full = t.phase === 'full';
      const pulse = this.trapPulse[i], since = pulse ? tm - pulse.t : 9;
      const bob = full ? Math.abs(Math.sin(tm * 7)) * 0.4 : Math.sin(tm * 2.2 + i * 1.7) * 0.05;
      low.put(sp.x, Y, sp.z, 0.8, 0.07, '#ffffff', 0.35);
      if (pulse && since < 0.5) low.put(sp.x, Y, sp.z, 0.5 + since * 2.2, 0.07, pulse.col, 1 - since / 0.5);
      if (full) top.put(sp.x, Y, sp.z, 0.95, 0.12, '#ffd23a', 0.6 + 0.4 * Math.sin(tm * 9), 1, 1.5);
      chips.put(sp.x, 0.28 + bob, sp.z, 0.46, 0.5, 0.46, full ? '#ffd23a' : '#e0463a', full ? 1.3 : 1);
      chips.put(sp.x, 0.62 + bob, sp.z, 0.12, 0.2, 0.12, '#3a3a40');
      if (!full) top.put(sp.x, Y, sp.z, 0.72, 0.07, '#9fe6ff', 1, Math.max(0, Math.min(1, t.fillT / catchT)));
      const w = 0.3, z = sp.z + 0.95, x0 = sp.x - (cap - 1) / 2 * w;
      for (let k = 0; k < cap; k++) {
        const f = t.fish[k];
        top.put(x0 + k * w, Y, z, 0.15, 1, '#10202a', 1, SQUARE);
        top.put(x0 + k * w, Y, z, 0.1, 1, f ? (f.rarity >= 1 ? RARITIES[f.rarity].color : '#e8f0f4') : '#3a4068', 1, SQUARE);
      }
      if (full) chips.put(sp.x, 1.3 + Math.abs(Math.sin(tm * 7)) * 0.3, sp.z, 0.14, 0.5, 0.14, '#ffd23a', 1.6);
    }
  }

  // ------------------------------------------------------------------ people, rods, lines

  private rig(i: number): Rig {
    let q = this.rigs[i];
    if (!q) {
      const rodMat = new T.MeshLambertMaterial({ color: '#a0703a' });
      q = { holder: this.makeHolder(), rod: new Tube(0.085, 0.04, rodMat, true), line: new Tube(this.view.rows ? 0.05 : this.view.look === 'felt' ? 0.04 : 0.022, this.view.rows ? 0.05 : this.view.look === 'felt' ? 0.04 : 0.022, new T.MeshBasicMaterial({ color: this.env.line }), false), bob: this.makeBobber(), rodMat, fig: null, look: null };
      q.rod.mesh.renderOrder = 6; q.line.mesh.renderOrder = 6;
      this.scene.add(q.holder, q.rod.mesh, q.line.mesh, q.bob);
      this.rigs[i] = q;
    }
    return q;
  }
  private show(q: Rig, on: boolean) { q.rod.mesh.visible = q.line.mesh.visible = q.bob.visible = on; q.holder.visible = on && !q.fig; if (q.fig) q.fig.obj.visible = on; }

  private drawRod(g: Game, r: Rod) {
    const q = this.rig(r.index), sp = ROD_SPOTS[r.index] ?? ROD_SPOTS[0], deck = this.deck(), st = r.state;
    const look = r.index === 0 ? 'angler' : null;
    if (look !== q.look) { if (q.fig) this.scene.remove(q.fig.obj); q.fig = look ? this.makeFigure(look) : null; q.look = look; if (q.fig) this.scene.add(q.fig.obj); }
    this.show(q, true);
    const idle = st === 'ready' || st === 'reveal' || st === 'recover';
    let dx = 0, dz = -1;
    if (st !== 'ready') { const ax = r.x - sp.x, az = r.z - sp.z, d = Math.hypot(ax, az) || 1; dx = ax / d; dz = az / d; }
    const pose = figurePose(r, this.time, this.mood);
    if (q.fig) { q.fig.obj.position.set(sp.x + pose.jx * 0.06, deck + pose.hop * 0.12, sp.z); q.fig.update(pose, dx, dz, this.time, !idle); }
    else q.holder.position.set(sp.x, deck, sp.z);
    // Rod: from the hands up and out toward the bobber; it bends when a fish is on.
    let reach = 2.3, h = 3.1;
    if (st === 'casting') { const t = Math.min(1, r.stateT / TUNING.cast.flightTime); reach = 2.3 * (t * 2 - 1); h = 3.6; }
    if (st === 'reel' || st === 'landing') { reach = 2.1; h = 2.6 + Math.sin(this.time * 18) * 0.08; }
    if (st === 'bite') h = 2.8;
    const hand = A.set(sp.x + dx * 0.45 - dz * 0.28 + pose.jx * 0.06, deck + (q.fig ? 1.15 : 0.6) + pose.hop * 0.12, sp.z + dz * 0.45 + dx * 0.28);
    const tip = B.set(sp.x + dx * reach, deck + h, sp.z + dz * reach);
    const taut = st === 'reel' || st === 'landing' || st === 'bite';
    q.rod.set(hand, C.copy(hand).lerp(tip, 0.55).add(D.set(0, taut ? 0.55 : 0.18, 0)), tip);
    q.rodMat.color.set(RODS[g.run.rodTier] ?? RODS[0]);
    // Bobber: hanging from the tip, flying out, riding the water, or pulled under.
    const b = D;
    if (idle) b.set(tip.x + Math.sin(this.time * 1.8 + r.index) * 0.12, tip.y - 1.3, tip.z);
    else if (st === 'casting') { const k = Math.min(1, r.stateT / TUNING.cast.flightTime); b.set(tip.x + (r.x - tip.x) * k, (tip.y - 1.2) * (1 - k) + Math.sin(k * Math.PI) * 3, tip.z + (r.z - tip.z) * k); }
    else {
      const jx = st === 'reel' ? Math.sin(this.time * 31) * 0.14 : st === 'landing' ? Math.sin(this.time * 22) * 0.08 : 0;
      b.set(r.x + jx, taut ? 0.02 : 0.12 + Math.sin(this.time * 2.6 + r.index) * 0.06, r.z);
    }
    q.bob.position.copy(b);
    const sag = taut || idle || st === 'casting' ? 0 : Math.min(1.6, Math.hypot(b.x - tip.x, b.z - tip.z) * 0.2);
    C.copy(tip).lerp(b, 0.5); C.y = Math.max(0.15, C.y - sag);
    q.line.set(tip, C, b.setY(b.y + 0.15));
  }

  protected makeTank(): T.Object3D {
    const t = new T.Group();
    const box = (w: number, h: number, z: number, y: number, m: T.Material) => { const k = new T.Mesh(new T.BoxGeometry(w, h, z), m); k.position.y = y; k.castShadow = true; t.add(k); };
    box(1.7, 0.18, 1, 0.09, new T.MeshLambertMaterial({ color: '#6a4a2a' })); box(1.6, 0.12, 0.9, 0.24, new T.MeshLambertMaterial({ color: '#e0c890' }));
    box(1.6, 0.8, 0.9, 0.68, new T.MeshLambertMaterial({ color: '#6ac8e8', transparent: true, opacity: 0.45, depthWrite: false }));
    return t;
  }

  /** Crates, gulls and the aquarium. */
  private drawThings(g: Game, dt: number) {
    const seen = new Set<number>();
    for (const f of g.flotsam) {
      seen.add(f.id);
      let o = this.crates.get(f.id);
      if (!o) { o = this.makeCrate(); this.crates.set(f.id, o); this.scene.add(o); }
      o.position.set(f.x, 0.12 + Math.sin(this.time * 2.4 + f.id) * 0.08, f.z); o.rotation.set(Math.sin(this.time * 1.7 + f.id) * 0.1, 0.5 + f.id, Math.sin(this.time * 2.1) * 0.1);
      o.scale.setScalar(Math.min(1, f.t / 0.8));
      this.low.put(f.x, 0.1, f.z, 0.95 + Math.sin(this.time * 2.4) * 0.08, 0.1, this.env.foam, 0.6);
      const ph = (this.time + f.id * 0.37) % 1.1; if (ph < 0.35) { const s = Math.sin(ph / 0.35 * Math.PI) * 0.5; this.chips.put(f.x + 0.4, 1.4, f.z, 0.08, s * 2, 0.08, '#fff6c0', 1.8); this.chips.put(f.x + 0.4, 1.4, f.z, s * 2, 0.08, 0.08, '#fff6c0', 1.8); }
    }
    for (const [id, o] of this.crates) if (!seen.has(id)) { this.scene.remove(o); this.crates.delete(id); }
    for (const b of g.gulls) {
      const s = Math.sign(b.vx) || 1, f = Math.sin(this.time * 7 + b.id) * 0.55;
      this.chips.put(b.x, b.y, b.z, 1.1, 0.3, 0.34, '#ffffff'); this.chips.put(b.x + s * 0.62, b.y + 0.08, b.z, 0.34, 0.28, 0.28, '#ffffff'); this.chips.put(b.x + s * 0.88, b.y + 0.04, b.z, 0.24, 0.1, 0.12, '#ffb030'); this.chips.put(b.x - s * 0.7, b.y, b.z, 0.4, 0.08, 0.26, '#8a98a8');
      for (const w of [-1, 1]) { this.chips.put(b.x, b.y + 0.1 + f * 0.35, b.z + w * 0.62, 0.5, 0.08, 1, '#e8eef4', 1, -f * w); this.chips.put(b.x - s * 0.08, b.y + 0.1 + f * 0.95, b.z + w * 1.35, 0.36, 0.08, 0.6, '#6a7888', 1, -f * w * 1.4); }
      this.low.disc(b.x, 0.1, b.z, 0.6, '#0a2030', 0.25);
    }
    if (g.has('aquarium')) {
      const d = this.deck();
      if (!this.tank) {
        this.tank = this.makeTank();
        this.scene.add(this.tank);
      }
      this.tank.position.set(-3, d, 1.1);
      g.run.aquarium.forEach((f, i) => this.chips.put(-3 + Math.sin(this.time * (0.6 + i * 0.17) + i * 2) * 0.6, d + 0.5 + (i % 3) * 0.16, 1.1 + (i % 2) * 0.2, 0.24, 0.12, 0.08, RARITIES[f.rarity].color, 1.2));
    }
    if (this.tank) this.tank.visible = g.has('aquarium');
    void dt;
  }

  // ------------------------------------------------------------------ catches

  private drawLeaps(dt: number) {
    for (const lp of this.leaps) {
      if (!lp.held && lp.hold > 0 && lp.t / lp.dur >= 0.45) {
        lp.held = true;
        if (lp.r.rarity >= 3) {
          const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: this.rayTex, color: col(RARITIES[lp.r.rarity].color).clone().multiplyScalar(1.4), transparent: true, depthWrite: false }));
          m.renderOrder = 8; this.scene.add(m);
          this.bursts.push({ x: 0, y: 0, z: 0, t: 0, dur: lp.hold + 0.5, col: '', kind: 'rays', size: 2.6 + lp.r.rarity * 0.7, m });
        }
      }
      if (lp.held && lp.hold > 0) lp.hold -= dt; else lp.t += dt;
    }
    for (const lp of this.leaps) {
      if (lp.t < lp.dur) continue;
      const c = lp.r.rarity >= 1 ? RARITIES[lp.r.rarity].color : '#ffe36a', d = this.deck(), n = lp.r.rarity;
      this.bursts.push({ x: lp.x1, y: d + 0.08, z: lp.z1, t: 0, dur: 0.4, col: c, kind: 'impact', size: 1 + n * 0.35 });
      this.emit(lp.x1, d + 0.8, lp.z1, 10 + n * 6, c, 1.8, { up: 2, life: 0.6, gravity: 6 });
      this.emit(lp.x1, d + 0.4, lp.z1, 6 + n * 4, '#ffc82a', 1.2, { up: 5 + n * 0.6, life: 0.9, gravity: 12, size: 0.3 });
      this.addShake(0.05 + n * 0.04);
      this.scene.remove(lp.fish.obj);
    }
    this.leaps = this.leaps.filter(l => l.t < l.dur);
    const path = (lp: Leap, k: number, o: T.Vector3) => {
      const e = k < 0.25 ? (k / 0.25) * 0.18 : 0.18 + ((k - 0.25) / 0.75) * 0.82;
      return o.set(lp.x0 + (lp.x1 - lp.x0) * e, Math.sin(k * Math.PI) * lp.top + k * (this.deck() + 0.9), lp.z0 + (lp.z1 - lp.z0) * e);
    };
    for (const lp of this.leaps) {
      const k = lp.t / lp.dur, p = path(lp, k, A), q = path(lp, Math.min(1, k + 0.03), B).sub(p);
      const held = lp.held && lp.hold > 0, st = k < 0.18 ? 1 + (0.18 - k) * 1.2 : k > 0.86 ? 1 - (k - 0.86) * 1.4 : 1;
      this.pose(lp.fish, p, q, lp.x1 < lp.x0 ? -1 : 1, st);
      lp.fish.tick(held ? 0 : lp.t * 14, lp.t < 0.07 || (held && Math.floor(this.time * 18) % 3 === 0));
      const n = lp.r.rarity;
      if (k < 0.5 && Math.random() < 0.6) this.emit(p.x, p.y - 0.4, p.z, 1, this.env.foam, 0.3, { up: -0.5, life: 0.5, gravity: 8 });
      if (n >= 1 && Math.random() < 0.35 + n * 0.12) this.emit(p.x, p.y, p.z, 1, RARITIES[n].color, 0.6, { up: 0.2, life: 0.5, gravity: 0.5 });
      if (lp.r.mutation === 'golden' && Math.random() < 0.5) this.emit(p.x, p.y, p.z, 1, '#ffe04a', 0.5, { up: 0.3, life: 0.4, gravity: 1 });
      const ray = this.bursts.find(b => b.kind === 'rays' && b.t === 0); if (ray && held) { ray.x = p.x; ray.y = p.y; ray.z = p.z; }
    }
    for (const b of this.bursts) {
      b.t += dt; const k = b.t / b.dur;
      if (b.m) { b.m.position.set(b.x, b.y, b.z).addScaledVector(C.copy(b.m.position).sub(this.cam.position).normalize(), 1.4); b.m.quaternion.copy(this.cam.quaternion); b.m.rotateZ(this.time * 1.2); b.m.scale.setScalar(b.size * Math.min(1, 0.2 + k * 5)); (b.m.material as T.MeshBasicMaterial).opacity = Math.min(1, (1 - k) * 3) * 0.85; if (k >= 1) this.scene.remove(b.m); }
      else this.low.put(b.x, b.y, b.z, 0.6 + k * 1.6 * b.size, 0.16, b.col, 1 - k, 1, 1.4);
    }
    this.bursts = this.bursts.filter(b => b.t < b.dur);
  }

  /** Puts a fish side-on to the camera, nose along its path. */
  private pose(f: FishModel, p: T.Vector3, vel: T.Vector3, dir: number, stretch: number) {
    const q = this.cam.quaternion, o = f.obj;
    const r = C.set(1, 0, 0).applyQuaternion(q).dot(vel), u = D.set(0, 1, 0).applyQuaternion(q).dot(vel);
    o.position.copy(p); o.quaternion.copy(q);
    o.rotateZ(dir * Math.max(-0.8, Math.min(0.8, Math.atan2(u, Math.max(0.02, Math.abs(r))))));
    o.scale.set(dir * stretch, 1 / Math.sqrt(stretch), 1);
  }

  private drawParts(dt: number) {
    for (const p of this.parts) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= p.g * dt;
      if (p.y < 0.02 && p.vy < 0) { p.y = 0.02; p.life = Math.min(p.life, 0.05); }
    }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const p of this.parts) { const s = p.size * Math.min(1, (p.life / p.max) * 2); this.chips.put(p.x, p.y, p.z, s, s, s, p.col, 1.1, 0, p.x * 3); }
  }

  private drawAmbient(dt: number) {
    for (const l of this.leaves) {
      l.x += TUNING.river.drift * 0.8 * dt; l.spin += dt; if (l.x > 22) { l.x = -22; l.z = -17 + Math.random() * 14; }
      if (waterEdge('river', l.x, l.z) > 0.96) continue;
      this.chips.put(l.x, 0.12, l.z + Math.sin(l.spin) * 0.15, 0.42, 0.05, 0.24, l.col, 1, 0, l.spin * 0.6);
    }
    for (const f of this.flies) {
      f.wait -= dt; if (f.wait <= 0) { f.tx = f.hx + (Math.random() - 0.5) * 5; f.tz = f.hz + (Math.random() - 0.5) * 3; f.wait = 1 + Math.random() * 2.5; }
      const a = Math.atan2(f.tx - f.x, f.tz - f.z);
      f.x += (f.tx - f.x) * Math.min(1, dt * 4); f.z += (f.tz - f.z) * Math.min(1, dt * 4);
      const w = Math.floor(this.time * 30) % 2 ? 0.25 : -0.1;
      this.chips.put(f.x, 1.1, f.z, 0.1, 0.1, 0.8, '#2a8ad8', 1.2, 0, a);
      for (const s of [-1, 1]) this.chips.put(f.x + s * 0.38 * Math.cos(a), 1.18, f.z - s * 0.38 * Math.sin(a), 0.7, 0.03, 0.18, '#e8f4ff', 1, 0, a, w * s);
    }
    if (!this.dark) {
      this.nextJump -= dt;
      if (this.nextJump <= 0) {
        this.nextJump = 5 + Math.random() * 7;
        const pool = SPECIES.filter(s => s.zone === this.zone && !s.junk && s.shadow !== 'XL' && !s.boss), sp = pool[Math.floor(Math.random() * pool.length)];
        const x = (Math.random() - 0.5) * 22, z = -16 + Math.random() * 10;
        if (sp && waterEdge(this.zone, x, z) < 0.8) { const fish = this.makeFish(sp.id, false); this.scene.add(fish.obj); this.jumps.push({ fish, x, z, t: 0, dir: Math.random() < 0.5 ? 1 : -1 }); this.splash(x, z, 0.6); this.ripple(x, z, 1); }
      }
    } else for (const s of this.snow) {
      // Specks drifting through the dark, some faintly lit.
      const y = 5 - ((this.time * 0.25 + s.k) % 5), lit = s.k > 7.5;
      this.chips.put(s.x + Math.sin(this.time * 0.5 + s.k) * 0.4, y, s.z, 0.07, 0.07, 0.07, lit ? this.env.foam : '#50688a', lit ? 1 + Math.sin(this.time * 2 + s.k) * 0.6 : 0.7);
    }
    for (const j of this.jumps) {
      j.t += dt; const k = j.t / 0.7;
      if (k >= 1) { this.scene.remove(j.fish.obj); this.splash(j.x + j.dir * 1.8, j.z, 0.5); this.ripple(j.x + j.dir * 1.8, j.z, 1); continue; }
      this.pose(j.fish, A.set(j.x + j.dir * k * 1.8, Math.sin(k * Math.PI) * 1.7, j.z), B.set(j.dir, Math.cos(k * Math.PI) * 2, 0), j.dir, 1);
      j.fish.tick(j.t * 12, false);
    }
    this.jumps = this.jumps.filter(j => j.t < 0.7);
    this.drops.visible = this.rain > 0;
    if (this.rain > 0) {
      const p = this.drops.geometry.attributes.position as T.BufferAttribute;
      for (let i = 0; i < 320; i++) {
        let y = p.getY(i * 2) - 22 * dt, x = p.getX(i * 2) + 3.6 * dt; const z = p.getZ(i * 2);
        if (y < 0) { if (Math.random() < 0.25 && waterEdge(this.zone, x, z) < 0.95) this.ripple(x, z, 0.3); y = 16; x = (Math.random() - 0.5) * 50; }
        p.setXYZ(i * 2, x, y, z); p.setXYZ(i * 2 + 1, x - 0.12, y + 0.7, z);
      }
      p.needsUpdate = true; this.drops.geometry.setDrawRange(0, Math.round(320 * this.rain) * 2);
    }
  }
}

/** Ten rays in alternating lengths, white, for the burst behind an Epic or better catch. */
function rays(pixel: boolean): T.Texture {
  const n = pixel ? 64 : 256, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d')!, h = n / 2; x.fillStyle = '#fff';
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832, l = h * (i % 2 ? 0.62 : 0.98), w = 0.06; x.beginPath(); x.moveTo(h, h); x.lineTo(h + Math.cos(a - w) * l, h + Math.sin(a - w) * l); x.lineTo(h + Math.cos(a + w) * l, h + Math.sin(a + w) * l); x.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; if (pixel) t.magFilter = T.NearestFilter;
  return t;
}

/** The same burst as strips of clay: round ends, one side lit. */
function clayRays(): T.Texture {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d')!, h = n / 2; x.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832, l = h * (i % 2 ? 0.66 : 0.93), w = 26, px = -Math.sin(a), py = Math.cos(a), s = -px * 0.8 - py * 0.6 > 0 ? 1 : -1;
    for (const [o, k, g] of [[0, 1, 0.62], [s * 3, 0.72, 0.8], [s * 6, 0.36, 1]] as const) {
      x.fillStyle = `rgb(${g * 255},${g * 255},${g * 255})`; const r1 = w * k * 0.5, r0 = r1 * 0.35, ox = h + px * o, oy = h + py * o, ex = ox + Math.cos(a) * (l - w), ey = oy + Math.sin(a) * (l - w);
      x.beginPath(); x.moveTo(ox + px * r0, oy + py * r0); x.lineTo(ex + px * r1, ey + py * r1); x.arc(ex, ey, r1, a + Math.PI / 2, a - Math.PI / 2, true); x.lineTo(ox - px * r0, oy - py * r0); x.fill();
    }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
