// Toy bricks for the "Toy bricks" art style (GDD §11.6): a Kit that rounds every shape to a grid of plates,
// joins the plates into bricks of real sizes and puts studs on top. Shapes thinner than a stud stay as
// small smooth pieces, like the bars and round plates in a real box of bricks.
import * as T from 'three';
import { ClayKit, grade } from './claykit';
import type { Tint, V3 } from './kit';
import { hash } from '../r2d/pix';

/** A stud's width in metres at full size, and the height of a plate as a share of it (3.2 mm to 8 mm). */
export const UNIT = 0.5, PLATE = 0.4;
/** Stud radius and height as shares of a stud's width. */
const STUD_R = 0.3, STUD_H = 0.2;

/** Moulded plastic: shiny, with a seam round every brick where `edge` (metres to the sides of the face) runs out. */
export function plastic(glow = 0): T.MeshStandardMaterial {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 edge; varying vec4 vE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=edge;');
    s.fragmentShader = 'varying vec4 vE;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if(vE.z>0.){ vec2 q=min(vE.xy,vE.zw-vE.xy); float d=min(q.x,q.y),w=fwidth(d)+.008; diffuseColor.rgb*=mix(.42,1.,smoothstep(0.,w*1.3,d)); }
      ${glow ? `totalEmissiveRadiance+=diffuseColor.rgb*${glow.toFixed(2)};` : ''}`);
  };
  m.customProgramCacheKey = () => `brick${glow}`;
  return m;
}

/** One stud, its foot at the origin, for a stud width of 1. */
export function studGeo(n = 10): T.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], r = STUD_R, h = STUD_H;
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    for (const [c, s, y] of [[ca, sa, 0], [ca, sa, h], [cb, sb, h], [ca, sa, 0], [cb, sb, h], [cb, sb, 0]]) { pos.push(c * r, y, s * r); nor.push(c, 0, s); }
    if (i > 1) { pos.push(r, h, 0, cb * r, h, sb * r, ca * r, h, sa * r); for (let k = 0; k < 3; k++) nor.push(0, 1, 0); } else if (i === 1) { pos.push(r, h, 0, cb * r, h, sb * r, ca * r, h, sa * r); for (let k = 0; k < 3; k++) nor.push(0, 1, 0); }
  }
  const g = new T.BufferGeometry(), c = pos.length / 3;
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(c * 3).fill(1), 3)); g.setAttribute('edge', new T.Float32BufferAttribute(new Float32Array(c * 4), 4));
  return g;
}
const STUD = studGeo(), tmp = new T.Color(), HSL = { h: 0, s: 0, l: 0 };
const M = new T.Matrix4(), I = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3();

/** Real bricks come in few colours: hue, saturation and lightness go to the nearest of a few steps. */
const moulded = new Map<string, number>();
function mould(c: string | T.Color): number {
  const k = typeof c === 'string' ? c : c.getHexString(); let v = moulded.get(k);
  if (v === undefined) {
    tmp.set(c).getHSL(HSL, T.SRGBColorSpace); const s = HSL.s < 0.14 ? HSL.s * 0.6 : Math.min(0.92, HSL.s * 0.96 + 0.02);
    v = tmp.setHSL(Math.round(HSL.h * 36) / 36, Math.round(s * 8) / 8, Math.min(0.94, Math.round(HSL.l * 14) / 14), T.SRGBColorSpace).getHex(T.SRGBColorSpace); moulded.set(k, v);
  }
  return v;
}

export class BrickKit extends ClayKit {
  /** Plates by grid cell: x and z in studs, y in plates. */
  private cells = new Map<number, number>();
  private readonly h: number;
  /** `u` is the width of a stud; `round` the radius under which a cylinder is one round piece. */
  constructor(protected u = UNIT, private round = u * 1.35) { super(0, 1); this.h = u * PLATE; }

  static key(x: number, y: number, z: number) { return ((x + 512) * 1024 + (z + 512)) * 1024 + (y + 512); }
  put(x: number, y: number, z: number, c: string | T.Color) { this.cells.set(BrickKit.key(x, y, z), mould(c)); }
  /** Fills a column from one height to another, in metres. */
  column(i: number, k: number, y0: number, y1: number, c: string) { for (let y = Math.round(y0 / this.h); y < Math.round(y1 / this.h); y++) this.put(i, y, k, c); }

  /** Fills every cell whose middle is inside a shape given in its own space. */
  private fill(m: T.Matrix4, R: V3, c: Tint, inside: (x: number, y: number, z: number) => boolean) {
    const b = new T.Box3(new T.Vector3(-R[0], -R[1], -R[2]), new T.Vector3(...R)).applyMatrix4(m), { u, h } = this; I.copy(m).invert(); let any = false;
    for (let x = Math.floor(b.min.x / u); x <= b.max.x / u; x++) for (let z = Math.floor(b.min.z / u); z <= b.max.z / u; z++) for (let y = Math.floor(b.min.y / h); y <= b.max.y / h; y++) {
      P.set((x + 0.5) * u, (y + 0.5) * h, (z + 0.5) * u).applyMatrix4(I); if (!inside(P.x, P.y, P.z)) continue;
      this.put(x, y, z, typeof c === 'string' ? c : c(P.x, P.y, P.z, 0)); any = true;
    }
    return any;
  }
  private local(p: V3, r: V3, s: V3 = [1, 1, 1]) { return M.compose(P.set(...p), Q.setFromEuler(new T.Euler(...r)), S.set(...s)).premultiply(this.base).clone(); }
  /** The size at() gives to shapes. */
  private get big() { return S.setFromMatrixScale(this.base).x; }

  override box(w: number, h: number, d: number, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    const k = this.big, u = this.u / k * 0.5, y = this.h / k * 0.5;
    if (Math.min(w, d) < u * 1.5 || (h < u && Math.max(Math.abs(r[0]), Math.abs(r[2])) > 0.2)) { this.piece(new T.BoxGeometry(w, h, d), c, p, r); return this; }
    const W = Math.max(w / 2, u * 1.01), H = Math.max(h / 2, y * 1.01), D = Math.max(d / 2, u * 1.01);
    this.fill(this.local(p, r), [W, H, D], c, (a, b, e) => Math.abs(a) <= W && Math.abs(b) <= H && Math.abs(e) <= D); return this;
  }
  override cyl(r1: number, r0: number, h: number, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    const R = Math.max(r0, r1); if (R * this.big < this.round) { this.piece(new T.CylinderGeometry(r1, r0, h, R * this.big < 0.2 ? 8 : 14), c, p, r); if (R * this.big > this.u * 0.5 && !r[0] && !r[2]) this.piece(new T.CylinderGeometry(r1 * 0.5, r1 * 0.5, 0.09, 12), c, [p[0], p[1] + h / 2 + 0.04, p[2]]); return this; }
    this.fill(this.local(p, r), [R, h / 2, R], c, (a, b, e) => Math.abs(b) <= h / 2 && Math.hypot(a, e) <= r0 + (r1 - r0) * (b / h + 0.5)); return this;
  }
  override ball(r: number, c: Tint, p: V3 = [0, 0, 0], s: V3 | number = 1) {
    const q: V3 = typeof s === 'number' ? [s, s, s] : s;
    // A round 1 x 1 piece with a stud, for anything too small to build.
    if (r * Math.min(q[0], q[2]) * this.big < this.u * 0.8) {
      const a = r * q[0], b = r * q[1], e = r * q[2]; this.piece(new T.CylinderGeometry(0.92, 0.92, 1.6, 12).scale(a, b, e), c, p); if (b * this.big > 0.05) this.piece(new T.CylinderGeometry(0.55, 0.55, 0.3, 10).scale(a, Math.min(b, a), e), c, [p[0], p[1] + b * 0.8 + Math.min(b, a) * 0.14, p[2]]); return this;
    }
    this.fill(this.local(p, [0, 0, 0], q), [r, r, r], c, (a, b, e) => a * a + b * b + e * e <= r * r); return this;
  }
  override flat(pts: [number, number][], c: Tint, t = 0.06, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    const D = Math.max(t / 2, this.u * 0.51 / this.big), box = new T.Box2().setFromPoints(pts.map(q => new T.Vector2(...q))), R = Math.max(Math.abs(box.min.x), Math.abs(box.max.x)), H = Math.max(Math.abs(box.min.y), Math.abs(box.max.y));
    const inn = (x: number, y: number) => { let o = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if (pts[i][1] > y !== pts[j][1] > y && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) o = !o; return o; };
    if (!this.fill(this.local(p, r), [R, H, D], c, (x, y, z) => Math.abs(z) <= D && inn(x, y))) this.piece(new T.ExtrudeGeometry(new T.Shape(pts.map(q => new T.Vector2(...q))), { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2), c, p, r);
    return this;
  }
  override coil(pts: V3[], r: number, c: Tint, taper: (t: number) => number = () => 1, closed = false) {
    if (r * this.big < this.u * 0.55) {
      // A bent bar.
      super.coil(pts, r, c, taper, closed); return this;
    }
    const L = pts.map(q => new T.Vector3(...q)), cur = L.length > 2 ? new T.CatmullRomCurve3(L, closed) : new T.LineCurve3(L[0], L[1]), n = Math.max(2, Math.ceil(cur.getLength() * this.big / this.h));
    for (let i = 0; i <= n; i++) { const t = i / n, q = cur.getPoint(t), R = r * taper(t); this.fill(this.local([q.x, q.y, q.z], [0, 0, 0]), [R, R, R], c, (a, b, e) => a * a + b * b + e * e <= R * R); }
    return this;
  }
  override bar(a: V3, b: V3, r0: number, r1: number, c: Tint) { return this.coil([a, b], (r0 + r1) / 2, c); }
  /** Any other closed shape: petals, rings and cut gems stay as one smooth piece. */
  override add(g: T.BufferGeometry, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) { return this.piece(g, c, p, r, s); }
  protected piece(g: T.BufferGeometry, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) { super.add(g, c, p, r, s); return this; }

  /** A surface given as patches (a fish's body): every cell it passes through is a plate. */
  override quad4(p: V3[], c: string[]) {
    const [a, b, e, d] = p.map(q => new T.Vector3(...q).applyMatrix4(this.base)), l = Math.max(a.distanceTo(b), d.distanceTo(e)), w = Math.max(a.distanceTo(d), b.distanceTo(e)), n = Math.max(1, Math.ceil(l / this.h * 1.6)), m = Math.max(1, Math.ceil(w / this.h * 1.6)), q = new T.Vector3(), o = new T.Vector3();
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const s = (i + 0.5) / n, t = (j + 0.5) / m; q.lerpVectors(a, b, s).lerp(o.lerpVectors(d, e, s), t); this.put(Math.floor(q.x / this.u), Math.floor(q.y / this.h), Math.floor(q.z / this.u), c[s < 0.5 ? (t < 0.5 ? 0 : 3) : t < 0.5 ? 1 : 2]); }
    return this;
  }

  // ------------------------------------------------------------------ from plates to bricks

  private studs: { x: number; y: number; z: number; c: number }[] = [];
  private edge: number[] = [];
  private nor: number[] = [];
  private bricks() {
    const { cells } = this, at = (x: number, y: number, z: number) => cells.get(BrickKit.key(x, y, z)), layers = new Map<number, [number, number][]>(), used = new Set<number>();
    for (const k of cells.keys()) { const y = k % 1024 - 512, q = Math.floor(k / 1024), l = layers.get(y); if (l) l.push([Math.floor(q / 1024) - 512, q % 1024 - 512]); else layers.set(y, [[Math.floor(q / 1024) - 512, q % 1024 - 512]]); }
    const tall = (x: number, y: number, z: number, c: number) => ((y % 3) + 3) % 3 === 0 && at(x, y + 1, z) === c && at(x, y + 2, z) === c;
    for (const y of [...layers.keys()].sort((a, b) => a - b)) {
      const L = layers.get(y)!.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      for (const [x, z] of L) {
        if (used.has(BrickKit.key(x, y, z))) continue;
        const c = at(x, y, z)!, H = tall(x, y, z, c) ? 3 : 1, ok = (X: number, Z: number) => at(X, y, Z) === c && !used.has(BrickKit.key(X, y, Z)) && (tall(X, y, Z, c) ? 3 : 1) === H;
        // Bricks run along x on one course and along z on the next, so the joints cross.
        const turn = (Math.floor(y / 3) & 1) === 1, max = [2, 3, 4, 4, 6][Math.floor(hash(x * 3 + y, z * 5 + y) * 5)]; let a = 1, b = 1;
        if (turn) { while (b < max && ok(x, z + b)) b++; let w = true; for (let i = 0; i < b; i++) w &&= ok(x + 1, z + i); if (w) a = 2; }
        else { while (a < max && ok(x + a, z)) a++; let w = true; for (let i = 0; i < a; i++) w &&= ok(x + i, z + 1); if (w) b = 2; }
        for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) for (let q = 0; q < H; q++) used.add(BrickKit.key(x + i, y + q, z + j));
        this.brick(x, y, z, a, b, H, c, at);
      }
    }
  }
  private brick(x: number, y: number, z: number, a: number, b: number, H: number, c: number, at: (x: number, y: number, z: number) => number | undefined) {
    const { u, h } = this, X0 = x * u, X1 = (x + a) * u, Y0 = y * h, Y1 = (y + H) * h, Z0 = z * u, Z1 = (z + b) * u;
    // No two bricks of a colour are quite the same.
    tmp.set(c).multiplyScalar(0.95 + hash(x * 7 + y * 3, z * 11 + y) * 0.1); const { r, g, b: bl } = tmp;
    const face = (A: V3, B: V3, C: V3, D: V3, n: V3, w: number, l: number) => { for (const [p, s, t] of [[A, 0, 0], [B, w, 0], [C, w, l], [A, 0, 0], [C, w, l], [D, 0, l]] as [V3, number, number][]) { this.pos.push(...p); this.rgb.push(r, g, bl); this.nor.push(...n); this.edge.push(s, t, w, l); } };
    const open = (i0: number, i1: number, j0: number, j1: number, f: (i: number, j: number) => number | undefined) => { for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) if (f(i, j) === undefined) return true; return false; };
    let top = false;
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) if (at(x + i, y + H, z + j) === undefined) { top = true; this.studs.push({ x: X0 + (i + 0.5) * u, y: Y1, z: Z0 + (j + 0.5) * u, c }); }
    if (top) face([X0, Y1, Z1], [X1, Y1, Z1], [X1, Y1, Z0], [X0, Y1, Z0], [0, 1, 0], X1 - X0, Z1 - Z0);
    if (open(0, a, 0, H, (i, j) => at(x + i, y + j, z + b))) face([X0, Y0, Z1], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z1], [0, 0, 1], X1 - X0, Y1 - Y0);
    if (open(0, a, 0, H, (i, j) => at(x + i, y + j, z - 1))) face([X1, Y0, Z0], [X0, Y0, Z0], [X0, Y1, Z0], [X1, Y1, Z0], [0, 0, -1], X1 - X0, Y1 - Y0);
    if (open(0, b, 0, H, (i, j) => at(x + a, y + j, z + i))) face([X1, Y0, Z1], [X1, Y0, Z0], [X1, Y1, Z0], [X1, Y1, Z1], [1, 0, 0], Z1 - Z0, Y1 - Y0);
    if (open(0, b, 0, H, (i, j) => at(x - 1, y + j, z + i))) face([X0, Y0, Z0], [X0, Y0, Z1], [X0, Y1, Z1], [X0, Y1, Z0], [-1, 0, 0], Z1 - Z0, Y1 - Y0);
    if (open(0, a, 0, b, (i, j) => at(x + i, y - 1, z + j))) face([X0, Y0, Z0], [X1, Y0, Z0], [X1, Y0, Z1], [X0, Y0, Z1], [0, -1, 0], X1 - X0, Z1 - Z0);
  }

  /** The model as one mesh. Without `bare` the studs are part of it (fish, small things). */
  override geometry(bare = false) {
    const pieces = this.pos.length / 3, soft = pieces ? grade(super.geometry(), h => { h.s = h.s < 0.14 ? h.s * 0.6 : Math.min(0.92, h.s * 0.96 + 0.02); }) : null;
    this.studs = []; this.edge = new Array(pieces * 4).fill(0); this.nor = soft ? Array.from(soft.attributes.normal.array) : []; if (soft) this.rgb = Array.from(soft.attributes.color.array);
    this.bricks();
    if (!bare) {
      const a = STUD.attributes.position, n = STUD.attributes.normal, { u } = this;
      for (const s of this.studs) { tmp.set(s.c); for (let i = 0; i < a.count; i++) { this.pos.push(s.x + a.getX(i) * u, s.y + a.getY(i) * u, s.z + a.getZ(i) * u); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.rgb.push(tmp.r, tmp.g, tmp.b); this.edge.push(0, 0, 0, 0); } }
    }
    const g = new T.BufferGeometry();
    for (const [k, v, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.rgb, 3], ['edge', this.edge, 4]] as [string, number[], number][]) g.setAttribute(k, new T.Float32BufferAttribute(v, n));
    return g;
  }
  /** Large models share one stud, drawn once for each place. */
  override mesh(m: T.Material, shadow = true) {
    if (this.cells.size < 400) return super.mesh(m, shadow);
    const q = new T.Mesh(this.geometry(true), m), s = new T.InstancedMesh(STUD.clone(), m, this.studs.length); q.castShadow = q.receiveShadow = s.receiveShadow = shadow;
    this.studs.forEach((d, i) => { s.setMatrixAt(i, M.makeScale(this.u, this.u, this.u).setPosition(d.x, d.y, d.z)); s.setColorAt(i, tmp.set(d.c)); });
    s.frustumCulled = false; q.add(s); return q;
  }
}
