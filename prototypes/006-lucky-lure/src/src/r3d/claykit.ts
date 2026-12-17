// Clay for the "Claymation" art style (GDD §11.6): a Kit whose every shape comes out rounded, dented and
// smooth, and the material that covers it in finger dents and prints.
import * as T from 'three';
import { Kit, type Tint, type V3 } from './kit';
import { hash } from '../r2d/pix';

// ------------------------------------------------------------------ the surface

const N = 512;
/** One tile of clay: red and green hold the slope, blue the shade, so a lookup costs no extra samples. */
let tile: T.DataTexture | null = null;
function surface(): T.DataTexture {
  if (tile) return tile;
  const H = new Float32Array(N * N), tint = new Float32Array(N * N);
  const fade = (t: number) => t * t * (3 - 2 * t);
  const layer = (out: Float32Array, cells: number, amp: number, seed: number) => {
    for (let y = 0; y < N; y++) {
      const v = y / N * cells, j = Math.floor(v), fy = fade(v - j), j1 = (j + 1) % cells;
      for (let x = 0; x < N; x++) {
        const u = x / N * cells, i = Math.floor(u), fx = fade(u - i), i1 = (i + 1) % cells;
        const a = hash(i + seed, j), b = hash(i1 + seed, j), c = hash(i + seed, j1), d = hash(i1 + seed, j1);
        out[y * N + x] += (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy - 0.5) * amp;
      }
    }
  };
  layer(H, 7, 26, 1); layer(H, 15, 13, 50); layer(H, 34, 4.5, 90); layer(H, 90, 1.1, 200); layer(tint, 5, 0.7, 300); layer(tint, 13, 0.45, 400);
  // Fingerprints: whorled ridges inside soft ovals.
  for (let k = 0; k < 15; k++) {
    const cx = hash(k, 7) * N, cy = hash(7, k) * N, r = 26 + hash(k, 9) * 16, rot = hash(k, 11) * 3.14, c = Math.cos(rot), s = Math.sin(rot);
    for (let y = -r * 1.3 | 0; y < r * 1.3; y++) for (let x = -r * 1.3 | 0; x < r * 1.3; x++) {
      const u = (x * c + y * s) / 0.75, v = (y * c - x * s), d = Math.hypot(u, v) / r; if (d >= 1) continue;
      const i = ((cy + y + N | 0) % N) * N + ((cx + x + N | 0) % N);
      H[i] += Math.sin(Math.hypot(u * 0.9, v + r * 0.35) * 0.95 + Math.sin(u * 0.09) * 1.5) * 1.15 * Math.min(1, (1 - d) * 2.5) - (1 - d * d) * 2;
    }
  }
  const a = new Uint8Array(N * N * 4), b = (v: number) => Math.max(0, Math.min(255, Math.round(128 + v * 46)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, gx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], gy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x];
    a[i * 4] = b(gx); a[i * 4 + 1] = b(gy); a[i * 4 + 2] = Math.max(0, Math.min(255, 128 + tint[i] * 150 + H[i] * 2)); a[i * 4 + 3] = 255;
  }
  tile = new T.DataTexture(a, N, N, T.RGBAFormat);
  tile.wrapS = tile.wrapT = T.RepeatWrapping; tile.magFilter = T.LinearFilter; tile.minFilter = T.LinearMipmapLinearFilter; tile.generateMipmaps = true; tile.anisotropy = 4; tile.needsUpdate = true;
  return tile;
}

/** Adds the surface to a shader; `vec4 clayAt(p, n)` gives the slope (xyz) and shade (w) at a point. */
export function clayGlsl(s: { uniforms: Record<string, T.IUniform> }, strength = 1): string {
  s.uniforms.uClay = { value: surface() };
  return `uniform sampler2D uClay;
    vec4 clayTap(vec3 p,vec3 w){ vec4 x=texture2D(uClay,p.zy),y=texture2D(uClay,p.xz),z=texture2D(uClay,p.xy); vec3 g=w.x*vec3(0.,x.g-.5,x.r-.5)+w.y*vec3(y.r-.5,0.,y.g-.5)+w.z*vec3(z.r-.5,z.g-.5,0.); return vec4(g,w.x*x.b+w.y*y.b+w.z*z.b); }
    vec4 clayAt(vec3 p,vec3 n){ vec3 w=abs(n); w*=w; w*=w; w/=w.x+w.y+w.z; vec4 a=clayTap(p*.21,w),b=clayTap(p.zyx*.083+.37,w.zyx); return vec4((a.xyz+b.zyx*.55)*${(1.5 * strength).toFixed(2)},mix(a.w,b.w,.5)); }
  `;
}

/** Coloured clay. `scale` sizes the dents for small things such as fish; `glow` lights it from inside. */
export function clayMaterial(scale = 1, strength = 1, glow = 0): T.MeshStandardMaterial {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCp,vCn;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvCp=position*${scale.toFixed(2)}; vCn=normal;`);
    s.fragmentShader = clayGlsl(s, strength) + s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCp,vCn; uniform mat3 normalMatrix;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 cN=normalize(vCn); vec4 cl=clayAt(vCp,cN); diffuseColor.rgb*=.86+.28*cl.w;' + (glow ? ` totalEmissiveRadiance+=diffuseColor.rgb*${glow.toFixed(2)};` : ''))
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normalMatrix*(cN-(cl.xyz-dot(cl.xyz,cN)*cN)))*faceDirection;');
  };
  m.customProgramCacheKey = () => `clay${scale}:${strength}:${glow}`;
  return m;
}

// ------------------------------------------------------------------ the shapes

const lerpHash = (x: number, y: number, z: number) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
  const h = (a: number, b: number, c: number) => hash(i + a + (k + c) * 57, j + b + (k + c) * 31), m = (a: number, b: number, t: number) => a + (b - a) * t;
  return m(m(m(h(0, 0, 0), h(1, 0, 0), u), m(h(0, 1, 0), h(1, 1, 0), u), v), m(m(h(0, 0, 1), h(1, 0, 1), u), m(h(0, 1, 1), h(1, 1, 1), u), v), w) - 0.5;
};

/** Shifts every colour of a finished model, in hue, saturation and lightness. */
export function grade(g: T.BufferGeometry, f: (h: T.HSL) => void) {
  const a = g.attributes.color, c = new T.Color(), h = { h: 0, s: 0, l: 0 }; let was = '';
  for (let i = 0; i < a.count; i++) {
    const k = `${a.getX(i)},${a.getY(i)},${a.getZ(i)}`;
    if (k !== was) { was = k; c.setRGB(a.getX(i), a.getY(i), a.getZ(i)).getHSL(h, T.SRGBColorSpace); f(h); c.setHSL(h.h, h.s, h.l, T.SRGBColorSpace); }
    a.setXYZ(i, c.r, c.g, c.b);
  }
  return g;
}

export class ClayKit extends Kit {
  /** How far hands pushed the surface about, in metres, and the size of the bumps. */
  constructor(private lump = 0.09, private size = 0.9) { super(); }

  override box(w: number, h: number, d: number, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    // A block with its corners thumbed round.
    const q = Math.min(w, h, d) * 0.42, seg = (v: number) => Math.max(3, Math.min(14, Math.round(v / 0.35) + 2));
    const g = new T.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)), a = g.attributes.position, lim = [w / 2 - q, h / 2 - q, d / 2 - q], v = new T.Vector3(), i = new T.Vector3();
    // Crowd the vertices toward the edges, where the curve is.
    const push = (t: number, s: number, l: number) => { const k = t / s, e = Math.abs(k) > 0.999 ? s : Math.abs(k) * (l + q * 0.75); return Math.sign(k) * e; };
    for (let n = 0; n < a.count; n++) {
      v.set(push(a.getX(n), w / 2, lim[0]), push(a.getY(n), h / 2, lim[1]), push(a.getZ(n), d / 2, lim[2]));
      i.set(Math.max(-lim[0], Math.min(lim[0], v.x)), Math.max(-lim[1], Math.min(lim[1], v.y)), Math.max(-lim[2], Math.min(lim[2], v.z)));
      v.sub(i); if (v.lengthSq() > 0) v.setLength(q); v.add(i); a.setXYZ(n, v.x, v.y, v.z);
    }
    return this.add(g, c, p, r);
  }
  override cyl(r1: number, r0: number, h: number, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], _n = 7) {
    const b = Math.min(r0, r1, h / 2) * 0.45, pts: T.Vector2[] = [new T.Vector2(0, -h / 2)], R = Math.max(r0, r1);
    for (let i = 0; i <= 3; i++) { const t = i / 3 * Math.PI / 2; pts.push(new T.Vector2(r0 - b + Math.sin(t) * b, -h / 2 + b - Math.cos(t) * b)); }
    for (let i = 1; i < 3 && h > 0.5; i++) pts.push(new T.Vector2(r0 + (r1 - r0) * i / 3, -h / 2 + h * i / 3));
    for (let i = 0; i <= 3; i++) { const t = i / 3 * Math.PI / 2; pts.push(new T.Vector2(r1 - b + Math.cos(t) * b, h / 2 - b + Math.sin(t) * b)); }
    pts.push(new T.Vector2(0, h / 2));
    return this.add(new T.LatheGeometry(pts, R > 0.5 ? 26 : R > 0.15 ? 16 : 9), c, p, r);
  }
  override ball(r: number, c: Tint, p: V3 = [0, 0, 0], s: V3 | number = 1, detail = 1, _jag = 0) {
    return this.add(new T.IcosahedronGeometry(r, r < 0.07 ? 1 : r < 0.2 || detail < 3 ? 2 : detail), c, p, [0, 0, 0], s);
  }
  override flat(pts: [number, number][], c: Tint, t = 0.06, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    const q = new T.CatmullRomCurve3(pts.map(v => new T.Vector3(v[0], v[1], 0)), true, 'catmullrom', 0.35).getPoints(pts.length * 5).map(v => new T.Vector2(v.x, v.y));
    const b = t * 0.8;
    return this.add(new T.ExtrudeGeometry(new T.Shape(q), { depth: t * 0.7, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b * 0.3, bevelSegments: 3 }).translate(0, 0, -t * 0.35), c, p, r);
  }
  override bar(a: V3, b: V3, r0: number, r1: number, c: Tint, _n = 5) { return this.coil([a, b], (r0 + r1) / 2, c, t => 2 * (r0 + (r1 - r0) * t) / (r0 + r1)); }

  /** A rolled sausage through the points, round at both ends; `taper` scales its thickness along the way. */
  coil(pts: V3[], r: number, c: Tint, taper: (t: number) => number = () => 1, closed = false) {
    const L = pts.map(q => new T.Vector3(...q)), cur = L.length > 2 ? new T.CatmullRomCurve3(L, closed) : new T.LineCurve3(L[0], L[1]);
    const len = cur.getLength(), n = Math.max(L.length > 2 ? 8 : 3, Math.min(64, Math.round(len / Math.max(0.12, r * 1.2)))), k = r < 0.05 ? 6 : r < 0.2 ? 9 : 14;
    const fr = cur.computeFrenetFrames(n, closed), pos: number[] = [], lay: number[] = [], ix: number[] = [], rings: [number, number, number][] = [];
    if (closed) for (let i = 0; i <= n; i++) rings.push([i, 1, 0]);
    else { for (const t of [0.02, 0.5, 0.87]) rings.push([0, t, -Math.sqrt(1 - t * t)]); for (let i = 0; i <= n; i++) rings.push([i, 1, 0]); for (const t of [0.87, 0.5, 0.02]) rings.push([n, t, Math.sqrt(1 - t * t)]); }
    const P = new T.Vector3();
    rings.forEach(([i, w, o], j) => {
      const t = i / n, q = cur.getPoint(t), R = r * taper(t);
      for (let m = 0; m < k; m++) {
        const a = m / k * 6.28319;
        P.copy(q).addScaledVector(fr.tangents[i], o * R).addScaledVector(fr.normals[i], Math.cos(a) * R * w).addScaledVector(fr.binormals[i], Math.sin(a) * R * w); pos.push(P.x, P.y, P.z); lay.push((len * t + o * R) / r, m / k);
        if (j < rings.length - 1) { const A = j * k + m, B = j * k + (m + 1) % k; ix.push(A, B, A + k, B, B + k, A + k); }
      }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
    g.setAttribute('lay', new T.Float32BufferAttribute(lay, 2)); // how far along in radii, and round: felt.ts twists yarn with it
    return this.add(g, c);
  }
  /** A coil laid in a circle, flat on the ground. */
  ring(x: number, y: number, z: number, rx: number, rz: number, r: number, c: Tint) { return this.coil(Array.from({ length: 14 }, (_, i): V3 => [x + Math.cos(i / 14 * 6.2832) * rx, y, z + Math.sin(i / 14 * 6.2832) * rz]), r, c, () => 1, true); }

  /** Pushes the surface about, then smooths over every edge that is not sharp. */
  override geometry() {
    const p = this.pos, n = p.length / 3, id = new Int32Array(n), at = new Map<string, number>(), f = 1 / this.size, a = this.lump;
    for (let i = 0; i < n; i++) { const k = `${Math.round(p[i * 3] * 800)},${Math.round(p[i * 3 + 1] * 800)},${Math.round(p[i * 3 + 2] * 800)}`; let q = at.get(k); if (q === undefined) at.set(k, q = at.size); id[i] = q; }
    const moved = new Float32Array(at.size * 3), done = new Uint8Array(at.size), pos = new Float32Array(p.length);
    for (let i = 0; i < n; i++) {
      const q = id[i], x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      if (!done[q]) { done[q] = 1; moved[q * 3] = x + lerpHash(x * f, y * f, z * f) * a; moved[q * 3 + 1] = y + lerpHash(x * f + 31, y * f, z * f) * a; moved[q * 3 + 2] = z + lerpHash(x * f, y * f + 47, z * f) * a; }
      pos.set(moved.subarray(q * 3, q * 3 + 3), i * 3);
    }
    const fn = new Float32Array(n), head = new Int32Array(at.size).fill(-1), next = new Int32Array(n), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
    for (let i = 0; i < n; i += 3) { A.fromArray(pos, i * 3); B.fromArray(pos, i * 3 + 3).sub(A); C.fromArray(pos, i * 3 + 6).sub(A); B.cross(C).toArray(fn, i); for (let k = 0; k < 3; k++) { next[i + k] = head[id[i + k]]; head[id[i + k]] = i + k; } }
    const nor = new Float32Array(p.length);
    for (let i = 0; i < n; i++) {
      const b = i - i % 3; A.fromArray(fn, b); const l = A.length() || 1; C.set(0, 0, 0);
      for (let j = head[id[i]]; j >= 0; j = next[j]) { B.fromArray(fn, j - j % 3); if (B.dot(A) > 0.2 * l * B.length()) C.add(B); }
      C.normalize().toArray(nor, i * 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3));
    return g;
  }
}
