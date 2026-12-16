// Batched drawing for the 3D art styles (GDD §11.6): everything that changes every frame goes through one of
// these, so a busy frame stays at a few dozen draw calls. Positions are world metres; the water is y = 0.
import * as T from 'three';

const colours = new Map<string, T.Color>();
/** A parsed colour, cached (never change the result). */
export function col(c: string): T.Color {
  let k = colours.get(c);
  if (!k) { k = new T.Color(c); colours.set(c, k); }
  return k;
}

const QUAD = () => {
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  g.index = q.index; g.setAttribute('position', q.attributes.position);
  return g;
};

/** What a flat mark draws: part of a circle (0..1 of a turn), a square, or a net's mesh. */
export const SQUARE = -2, NET = -1;

/** Flat marks on the water or the deck: rings, arcs, discs, pips. `px` > 0 snaps them to pixels per metre. */
export class Marks {
  mesh: T.Mesh;
  private g = QUAD();
  private a: T.InstancedBufferAttribute; private b: T.InstancedBufferAttribute; private c: T.InstancedBufferAttribute;
  private n = 0;
  private min: number;
  constructor(private max: number, px: number, overAll: boolean, order: number, clay = false) {
    this.a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.c = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.g.setAttribute('a', this.a).setAttribute('b', this.b).setAttribute('c', this.c);
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: !overAll, uniforms: { px: { value: px }, clay: { value: clay ? 1 : 0 } },
      vertexShader: `attribute vec4 a,b,c; varying vec2 p; varying vec4 vb,vc; void main(){ float s=b.x+.3; p=position.xz*s; vb=b; vc=c; gl_Position=projectionMatrix*viewMatrix*vec4(a.xyz+vec3(p.x,0.,p.y),1.); }`,
      fragmentShader: `uniform float px,clay; varying vec2 p; varying vec4 vb,vc;
        // A rolled coil (or a pressed ball, for pips) lit from the upper left, and the shadow it throws.
        float coil(vec2 q){ float r=vb.x,th=vb.y,d=length(q),w=fwidth(d); if(vb.z<-1.5) return smoothstep(r*1.12+w,r*1.12-w,d); float a=smoothstep(r+w,r-w,d)*smoothstep(r-th-w,r-th+w,d);
          if(vb.z<1.){ float t=atan(q.x,-q.y)/6.28318; if(t<0.) t+=1.; if(t>vb.z) a=0.; } return a; }
        void main(){
          if(clay>.5&&!(vb.z<-.5&&vb.z>-1.5)){ const vec2 L=vec2(-.8,-.6); float r=vb.x,d=length(p),ball=vb.z<-1.5?1.:0.,th=ball>.5?r*1.12:min(vb.y,r),A=coil(p),S=coil(p+L*min(.1,th*.6))*.34;
            float t=ball>.5?d/(r*1.12):vb.y>r?smoothstep(r*.7,r,d):(d-(r-th*.5))/(th*.5); float s=dot(p/max(d,.001)*t,L);
            vec3 c=vc.rgb*(.84+.34*s)+vec3(1.,.95,.85)*smoothstep(.45,.85,s)*.22*(1.-smoothstep(.85,1.1,abs(t)));
            float al=A+S*(1.-A); if(al<.01) discard; gl_FragColor=vec4(mix(vec3(.02,.05,.09),c,A/al),al*vc.a); return; }
          vec2 q=px>0.?(floor(p*px)+.5)/px:p; float r=vb.x,th=vb.y,arc=vb.z,d=length(q),al=vc.a;
          float w=px>0.?.0001:fwidth(d);
          if(arc<-1.5){ if(max(abs(q.x),abs(q.y))>r) discard; }
          else if(arc<-.5){ if(d>r) discard; vec2 g=abs(fract(q/vb.w+.5)-.5)*vb.w; if(min(g.x,g.y)>th&&d<r-th*2.) discard; }
          else { al*=smoothstep(r+w,r-w,d)*smoothstep(r-th-w,r-th+w,d); if(al<.01) discard;
            if(arc<1.){ float t=atan(q.x,-q.y)/6.28318; if(t<0.) t+=1.; if(t>arc) discard; } }
          gl_FragColor=vec4(vc.rgb,al); }`,
    });
    this.mesh = new T.Mesh(this.g, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    // Under a pixel and a half, a pixel ring breaks into dashes.
    this.min = px ? 1.45 / px : clay ? 0.15 : 0;
  }
  begin() { this.n = 0; }
  /** `lum` above 1 makes the mark glow. */
  put(x: number, y: number, z: number, r: number, thick: number, c: string, alpha = 1, arc = 1, lum = 1, cell = 0.6) {
    if (this.n >= this.max || alpha <= 0 || r <= 0) return;
    const i = this.n++, k = col(c);
    this.a.setXYZW(i, x, y, z, 0); this.b.setXYZW(i, r, arc < 0 ? thick : Math.min(Math.max(thick, this.min), r), arc, cell); this.c.setXYZW(i, k.r * lum, k.g * lum, k.b * lum, alpha);
  }
  disc(x: number, y: number, z: number, r: number, c: string, alpha = 1, lum = 1) { this.put(x, y, z, r, r + 1, c, alpha, 1, lum); }
  end() { this.g.instanceCount = this.n; this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; }
}

/** Fish shadows on the water: the same egg-and-fan shape the pixel board draws, at any heading. */
export class FishMarks {
  mesh: T.Mesh;
  private g = QUAD();
  private a: T.InstancedBufferAttribute; private b: T.InstancedBufferAttribute; private c: T.InstancedBufferAttribute; private d: T.InstancedBufferAttribute;
  private n = 0;
  constructor(private max: number, px: number, clay = false) {
    const at = () => new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.a = at(); this.b = at(); this.c = at(); this.d = at();
    this.g.setAttribute('a', this.a).setAttribute('b', this.b).setAttribute('c', this.c).setAttribute('d', this.d);
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { px: { value: px }, clay: { value: clay ? 1 : 0 } },
      vertexShader: `attribute vec4 a,b,c,d; varying vec2 p; varying vec4 vb,vc,vd; void main(){ float s=b.y*.62+.2; p=position.xz*s; vb=b; vc=c; vd=d; gl_Position=projectionMatrix*viewMatrix*vec4(a.xyz+vec3(p.x,0.,p.y),1.); }`,
      fragmentShader: `uniform float px,clay; varying vec2 p; varying vec4 vb,vc,vd;
        bool inside(vec2 q){ float c=cos(vb.x),s=sin(vb.x),len=vb.y,wid=vb.z,wig=vb.w; float u=q.x*c+q.y*s,v=-q.x*s+q.y*c;
          float bu=(u-len*.1)/(len*.38),vv=v-wig*min(0.,u)*.5,fat=bu>0.?.5:.5*(1.+bu*.35);
          if(bu*bu+pow(vv/(wid*fat),2.)<=1.) return true;
          if(u<-len*.24&&u>-len*.46){ float t=(-u-len*.24)/(len*.22),vt=abs(v+wig*u*.8); return vt<=wid*(.1+t*.3)&&!(t>.7&&vt<wid*(t-.7)*.6); }
          return false; }
        void main(){
          // Clay: a flat fish pressed onto the water, its rim catching the light.
          if(clay>.5){ const vec2 L=vec2(-.8,-.6); float lo=0.,hi=0.,sh=0.; bool in0=inside(p); for(int i=1;i<=4;i++){ float k=float(i)*.028; if(!inside(p+L*k)) hi+=.25; if(!inside(p-L*k)) lo+=.25; if(inside(p+L*k*1.2)) sh+=.25; }
            if(in0) gl_FragColor=vec4(vc.rgb*(1.+hi*.75-lo*.38)+vec3(.03)*hi,vc.a); else if(vd.a>0.&&(inside(p+vec2(.1,0.))||inside(p-vec2(.1,0.))||inside(p+vec2(0.,.1))||inside(p-vec2(0.,.1)))) gl_FragColor=vd; else if(sh>0.) gl_FragColor=vec4(.0,.03,.08,sh*.34*vc.a); else discard; return; }
          vec2 q=px>0.?(floor(p*px)+.5)/px:p; float e=px>0.?1./px:.09;
          if(inside(q)) gl_FragColor=vc;
          else if(vd.a>0.&&(inside(q+vec2(e,0.))||inside(q-vec2(e,0.))||inside(q+vec2(0.,e))||inside(q-vec2(0.,e)))) gl_FragColor=vd;
          else discard; }`,
    });
    this.mesh = new T.Mesh(this.g, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  begin() { this.n = 0; }
  put(x: number, y: number, z: number, heading: number, len: number, wid: number, wig: number, c: string, alpha: number, rim: string | null, rimA: number) {
    if (this.n >= this.max) return;
    const i = this.n++, k = col(c), r = rim ? col(rim) : k;
    this.a.setXYZW(i, x, y, z, 0); this.b.setXYZW(i, heading, len, wid, wig);
    this.c.setXYZW(i, k.r, k.g, k.b, alpha); this.d.setXYZW(i, r.r, r.g, r.b, rim ? rimA : 0);
  }
  end() { this.g.instanceCount = this.n; for (const q of [this.a, this.b, this.c, this.d]) q.needsUpdate = true; }
}

const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), K = new T.Color();
/** Small solid pieces: water drops, sparks, leaves, birds. */
export class Chips {
  mesh: T.InstancedMesh;
  private n = 0;
  constructor(private max: number, g: T.BufferGeometry, m: T.Material = new T.MeshBasicMaterial()) {
    this.mesh = new T.InstancedMesh(g, m, max);
    this.mesh.setColorAt(0, K.set(1, 1, 1));
    this.mesh.frustumCulled = false;
  }
  begin() { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, lum = 1, rx = 0, ry = 0, rz = 0) {
    if (this.n >= this.max) return;
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
    this.mesh.setMatrixAt(this.n, M);
    this.mesh.setColorAt(this.n, K.copy(col(c)).multiplyScalar(lum));
    this.n++;
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; }
}

/** A bendable tube (a rod or a fishing line) along a quadratic curve, updated in place. */
export class Tube {
  mesh: T.Mesh;
  private pos: T.BufferAttribute; private nor: T.BufferAttribute;
  private static N = 14; private static K = 5;
  constructor(public r0: number, public r1: number, public mat: T.Material, shadow: boolean) {
    const { N, K } = Tube, g = new T.BufferGeometry(), ix: number[] = [];
    this.pos = new T.BufferAttribute(new Float32Array(N * K * 3), 3); this.nor = new T.BufferAttribute(new Float32Array(N * K * 3), 3);
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K; ix.push(a, b, a + K, b, b + K, a + K); }
    g.setIndex(ix); g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor);
    this.mesh = new T.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.castShadow = shadow;
  }
  set(a: T.Vector3, m: T.Vector3, b: T.Vector3) {
    const { N, K } = Tube;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), u = 1 - t, r = this.r0 + (this.r1 - this.r0) * t;
      const x = u * u * a.x + 2 * u * t * m.x + t * t * b.x, y = u * u * a.y + 2 * u * t * m.y + t * t * b.y, z = u * u * a.z + 2 * u * t * m.z + t * t * b.z;
      P.set(u * (m.x - a.x) + t * (b.x - m.x), u * (m.y - a.y) + t * (b.y - m.y), u * (m.z - a.z) + t * (b.z - m.z)).normalize();
      // Two directions across the tube.
      S.set(0, 1, 0); if (Math.abs(P.y) > 0.95) S.set(1, 0, 0);
      S.cross(P).normalize(); const cx = S.x, cy = S.y, cz = S.z; S.cross(P);
      for (let k = 0; k < K; k++) {
        const c = Math.cos((k / K) * 6.2832), s = Math.sin((k / K) * 6.2832), nx = cx * c + S.x * s, ny = cy * c + S.y * s, nz = cz * c + S.z * s;
        this.pos.setXYZ(i * K + k, x + nx * r, y + ny * r, z + nz * r); this.nor.setXYZ(i * K + k, nx, ny, nz);
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}

/** The finished frame: soft focus at the top and bottom (the toy look), a glow around bright things, a vignette. */
export class Post {
  private scene = new T.Scene();
  private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: T.Mesh;
  private full: T.WebGLRenderTarget; private a: T.WebGLRenderTarget; private b: T.WebGLRenderTarget;
  private blur: T.ShaderMaterial; private out: T.ShaderMaterial;
  constructor(private r: T.WebGLRenderer, tilt: number) {
    const o = { type: T.HalfFloatType, depthBuffer: false } as const;
    this.full = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    this.a = new T.WebGLRenderTarget(4, 4, o); this.b = new T.WebGLRenderTarget(4, 4, o);
    const vertexShader = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
    this.blur = new T.ShaderMaterial({
      vertexShader, depthTest: false, uniforms: { t: { value: null }, d: { value: new T.Vector2() } },
      fragmentShader: 'uniform sampler2D t; uniform vec2 d; varying vec2 v; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-5;i<=5;i++){ float g=exp(-float(i*i)/11.); s+=min(texture2D(t,v+d*float(i)).rgb,vec3(4.))*g; w+=g; } gl_FragColor=vec4(s/w,1.); }',
    });
    this.out = new T.ShaderMaterial({
      vertexShader, depthTest: false, uniforms: { t: { value: null }, b: { value: null }, tilt: { value: tilt } },
      fragmentShader: `uniform sampler2D t,b; uniform float tilt; varying vec2 v;
        void main(){ vec3 c=texture2D(t,v).rgb,s=texture2D(b,v).rgb; float f=smoothstep(.27,.5,abs(v.y-.47))*tilt*(v.y>.47?1.:.6);
          c=mix(c,s,clamp(f,0.,1.)); c+=max(s-1.,0.)*.55;
          c*=1.-smoothstep(.45,.95,distance(v,vec2(.5,.48)))*.38;
          gl_FragColor=vec4(max(c,0.),1.);
          #include <tonemapping_fragment>
          float l=dot(gl_FragColor.rgb,vec3(.3,.59,.11)); gl_FragColor.rgb=mix(vec3(l),gl_FragColor.rgb,1.12);
          #include <colorspace_fragment>
        }`,
    });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.blur); this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }
  size(w: number, h: number) { this.full.setSize(w, h); this.a.setSize(w >> 1, h >> 1); this.b.setSize(w >> 1, h >> 1); }
  private pass(m: T.ShaderMaterial, to: T.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene: T.Scene, cam: T.Camera) {
    const u = this.blur.uniforms, { width: w, height: h } = this.full;
    this.r.setRenderTarget(this.full); this.r.render(scene, cam);
    u.t.value = this.full.texture; u.d.value.set(2.2 / w, 0); this.pass(this.blur, this.a);
    u.t.value = this.a.texture; u.d.value.set(0, 2.2 / h); this.pass(this.blur, this.b);
    this.out.uniforms.t.value = this.full.texture; this.out.uniforms.b.value = this.b.texture; this.pass(this.out, null);
  }
  dispose() { this.full.dispose(); this.a.dispose(); this.b.dispose(); }
}
