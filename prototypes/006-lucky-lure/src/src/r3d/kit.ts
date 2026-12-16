// Low-poly modelling in code: a Kit collects coloured shapes and merges them into one mesh, so a whole
// forest or a fish is a single draw call. Units are metres.
import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from '../r2d/pix';

export type Tint = string | ((x: number, y: number, z: number, face: number) => string);
export type V3 = [number, number, number];
const tmp = new T.Color(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();

/** Nudges every corner a little, so a regular shape looks cut by hand. */
export function rough(g: T.BufferGeometry, a: number, seed = 0): T.BufferGeometry {
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const o = mergeVertices(g, 1e-3), p = o.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + (hash(i, seed) - 0.5) * 2 * a, p.getY(i) + (hash(i, seed + 1) - 0.5) * 2 * a, p.getZ(i) + (hash(i, seed + 2) - 0.5) * 2 * a);
  return o;
}

export class Kit {
  protected pos: number[] = []; protected rgb: number[] = [];
  /** Where the next shapes go: set with at(), in the parent's space. */
  protected base = new T.Matrix4();
  at(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.base.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.setScalar(s)); return this; }

  add(g0: T.BufferGeometry, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) {
    const g = g0.index ? g0.toNonIndexed() : g0, a = g.attributes.position;
    M.compose(P.set(...p), Q.setFromEuler(E.set(...r)), typeof s === 'number' ? S.setScalar(s) : S.set(...s)).premultiply(this.base);
    for (let i = 0; i < a.count; i += 3) {
      let cx = 0, cy = 0, cz = 0;
      for (let k = 0; k < 3; k++) { cx += a.getX(i + k) / 3; cy += a.getY(i + k) / 3; cz += a.getZ(i + k) / 3; P.fromBufferAttribute(a, i + k).applyMatrix4(M); this.pos.push(P.x, P.y, P.z); }
      tmp.set(typeof c === 'string' ? c : c(cx, cy, cz, i / 3));
      for (let k = 0; k < 3; k++) this.rgb.push(tmp.r, tmp.g, tmp.b);
    }
    return this;
  }
  tri(a: V3, b: V3, c: V3, col: string, bright = 1) { for (const q of [a, b, c]) { P.set(...q).applyMatrix4(this.base); this.pos.push(P.x, P.y, P.z); } tmp.set(col).multiplyScalar(bright); for (let k = 0; k < 3; k++) this.rgb.push(tmp.r, tmp.g, tmp.b); return this; }
  quad(a: V3, b: V3, c: V3, d: V3, col: string, bright = 1) { return this.tri(a, b, c, col, bright).tri(a, c, d, col, bright); }
  /** A four-sided patch whose corners have their own colours. */
  quad4(p: V3[], c: string[]) { for (const i of [0, 1, 2, 0, 2, 3]) { P.set(...p[i]).applyMatrix4(this.base); this.pos.push(P.x, P.y, P.z); tmp.set(c[i]); this.rgb.push(tmp.r, tmp.g, tmp.b); } return this; }
  box(w: number, h: number, d: number, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) { return this.add(new T.BoxGeometry(w, h, d), c, p, r); }
  /** Tapered round bar standing on y: top radius, bottom radius, height. */
  cyl(r1: number, r0: number, h: number, c: Tint, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], n = 7) { return this.add(new T.CylinderGeometry(r1, r0, h, n), c, p, r); }
  ball(r: number, c: Tint, p: V3 = [0, 0, 0], s: V3 | number = 1, detail = 1, jag = 0) { const g = new T.IcosahedronGeometry(r, detail); return this.add(jag ? rough(g, jag, this.pos.length % 97) : g, c, p, [0, 0, 0], s); }
  /** A flat outline in the x-y plane with a little thickness. */
  flat(pts: [number, number][], c: Tint, t = 0.06, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    const s = new T.Shape(pts.map(q => new T.Vector2(...q)));
    return this.add(new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2), c, p, r);
  }
  /** A bar from one point to another. */
  bar(a: V3, b: V3, r0: number, r1: number, c: Tint, n = 5) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), g = new T.CylinderGeometry(r1, r0, d.length(), n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
    const m = A.lerp(B, 0.5); return this.add(g, c, [m.x, m.y, m.z]);
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3));
    g.computeVertexNormals();
    return g;
  }
  mesh(m: T.Material, shadow = true) { const q = new T.Mesh(this.geometry(), m); q.castShadow = q.receiveShadow = shadow; return q; }
}
