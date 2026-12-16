// The "Pixel diorama (2.5D)" art style (GDD §11.6): the same pack art as full colour, stood up in a lit 3D
// scene. Ground tiles are cut out along the shore and stacked into banks, trees and people are standing
// cards that cast shadows and reflect in the water, and the edges of the picture fall out of focus.
import * as T from 'three';
import { World3D, type Env, type Figure, type FishModel } from './world';
import { Kit } from './kit';
import { col } from './batch';
import { GRASS_TILES, SHORE, waterEdge } from '../r2d/board';
import { canvas, ctx2d, hash, outline, silhouette } from '../r2d/pix';
import { charFrame, crop, keyedTile, nature, sheet, tile, type NatureId } from '../r2d/pack';
import { BOULDERS, COLUMNS, CRAGS, FALLS, SHORE_OF, TERRACES, autumn, falls, layGround, millWheel, prop, shoreTile, type PropId } from '../r2d/places';
import { SPR } from '../r2d/sprites';
import { fishFrames } from '../r2d/fishart';
import type { ZoneId } from '../data/species';

/** Art pixels per metre, the land's height over the water, and how far standing cards lean back to face the camera. */
const PX = 8, LAND = 0.8, LEAN = 0.3;
/** The tile grid: 2 m tiles from X0, Z0. */
const GW = 58, GH = 38, X0 = -58, Z0 = -60;

const ENV: Record<ZoneId, Env> = {
  pond: { bg: '#f0cf9c', fog: [8, 48], hemi: ['#b8d4ff', '#7a8a5a', 1.9], sun: ['#ffdcb0', 3.1], water: ['#5cc8cc', '#34a6bc', '#2088a8', '#176f94'], glint: '#fff0c8', alpha: 0.8, bed: '#1a6a88', foam: '#f2fbfa', shadow: '#052c44', shadowA: 0.6, line: '#fff8e8' },
  river: { bg: '#f2d4b0', fog: [10, 56], hemi: ['#c8d8ff', '#a07850', 1.9], sun: ['#ffd8a4', 3.2], water: ['#7cd4dc', '#3ca4c0', '#26809c', '#1c6484'], glint: '#f4ffff', alpha: 0.82, bed: '#164a64', foam: '#f8ffff', shadow: '#06283c', shadowA: 0.62, line: '#fff8e8' },
  sea: { bg: '#b8ecf0', fog: [10, 66], hemi: ['#d8ecff', '#a8a880', 2], sun: ['#ffecc4', 3.2], water: ['#78e4e4', '#34bcd8', '#1c90c4', '#1470ac'], glint: '#e8ffff', alpha: 0.84, bed: '#1a7a9c', foam: '#f6fdff', shadow: '#04304e', shadowA: 0.6, line: '#fff8e8' },
  deep: { bg: '#142850', fog: [8, 60], hemi: ['#86a8f0', '#4a6490', 1.8], sun: ['#a0c0ff', 1.7], water: ['#2c78a8', '#205c90', '#184676', '#12345e'], glint: '#7ac8f0', alpha: 0.94, bed: '#040a18', foam: '#8ad4f8', shadow: '#02081a', shadowA: 0.7, line: '#b8d0e8' },
  abyss: { bg: '#1a0c36', fog: [6, 50], hemi: ['#b898ff', '#4a2868', 1.8], sun: ['#c8a8ff', 1.7], water: ['#6c40b8', '#502e92', '#3a2070', '#281450'], glint: '#f08ae8', alpha: 0.94, bed: '#05020c', foam: '#f09aec', shadow: '#04010c', shadowA: 0.75, line: '#d8c0f0' },
};

function pixelTex(c: HTMLCanvasElement): T.CanvasTexture {
  const t = new T.CanvasTexture(c);
  t.magFilter = T.NearestFilter; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace;
  return t;
}

/** Packs sprites into one sheet, so all standing scenery is one draw call. */
class Atlas {
  c = canvas(1024, 1024); tex = pixelTex(this.c);
  private g = ctx2d(this.c); private x = 1; private y = 1; private row = 0;
  private at = new Map<HTMLCanvasElement, [number, number]>();
  uv(s: HTMLCanvasElement): [number, number, number, number] {
    let p = this.at.get(s);
    if (!p) {
      if (this.x + s.width + 2 > this.c.width) { this.x = 1; this.y += this.row + 2; this.row = 0; }
      p = [this.x, this.y]; this.at.set(s, p); this.g.drawImage(s, p[0], p[1]);
      this.x += s.width + 2; this.row = Math.max(this.row, s.height); this.tex.needsUpdate = true;
    }
    const { width: W, height: H } = this.c;
    return [p[0] / W, 1 - (p[1] + s.height) / H, (p[0] + s.width) / W, 1 - p[1] / H];
  }
}
class Cards {
  private p: number[] = []; private t: number[] = []; private c: number[] = []; private n: number[] = [];
  constructor(private atlas: Atlas) {}
  private quad(a: number[], b: number[], c: number[], d: number[], uv: [number, number, number, number], tint: T.Color, nor: [number, number, number]) {
    const [u0, v0, u1, v1] = uv;
    this.p.push(...a, ...b, ...c, ...a, ...c, ...d); this.t.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    for (let i = 0; i < 6; i++) { this.c.push(tint.r, tint.g, tint.b); this.n.push(...nor); }
  }
  stand(s: HTMLCanvasElement, x: number, y: number, z: number, k: number, tint: T.Color, mirror = false) {
    const w = s.width / PX * k / 2, h = s.height / PX * k, dy = h * Math.cos(LEAN), dz = -h * Math.sin(LEAN), m = mirror ? -1 : 1;
    this.quad([x - w, y * m, z], [x + w, y * m, z], [x + w, (y + dy) * m, z + dz], [x - w, (y + dy) * m, z + dz], this.atlas.uv(s), tint, [-0.25, 0.75, 0.6]);
  }
  lie(s: HTMLCanvasElement, x: number, y: number, z: number, k: number) {
    const w = s.width / PX * k / 2, h = s.height / PX * k / 2;
    this.quad([x - w, y, z + h], [x + w, y, z + h], [x + w, y, z - h], [x - w, y, z - h], this.atlas.uv(s), col('#ffffff'), [0, 1, 0]);
  }
  mesh(m: T.Material, shadow: boolean) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.t, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = shadow; return q;
  }
}

export class Diorama extends World3D {
  protected px = PX;
  private atlas = new Atlas();
  private cardMat = new T.MeshLambertMaterial({ map: this.atlas.tex, vertexColors: true, alphaTest: 0.5, side: T.DoubleSide });
  private glowMat = new T.MeshBasicMaterial({ map: this.atlas.tex, vertexColors: true, alphaTest: 0.5, side: T.DoubleSide });
  private solid = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private texs = new Map<HTMLCanvasElement, T.CanvasTexture>();
  private zoneTex: T.Texture[] = [];
  private bobs: T.Object3D[] = [];
  /** Scenery that plays frames: the waterfall and the mill wheel. */
  private reels: { m: T.MeshLambertMaterial | T.MeshBasicMaterial; f: T.CanvasTexture[]; fps: number }[] = [];

  constructor(c: HTMLCanvasElement) { super(c, { fov: 28, pitch: 0.72, yaw: 0, tilt: 0.6, wave: 0, top: 0.7 }, PX, new T.BoxGeometry(1, 1, 1)); }

  protected deck() { return { pond: 1, river: 1, sea: 0.55, deep: LAND, abyss: LAND }[this.zone]; }
  private tex(c: HTMLCanvasElement) { let t = this.texs.get(c); if (!t) { t = pixelTex(c); this.texs.set(c, t); } return t; }
  private own<X extends T.Texture>(t: X): X { this.zoneTex.push(t); return t; }

  protected build(id: ZoneId): Env {
    for (const t of this.zoneTex) t.dispose();
    this.zoneTex = []; this.bobs = []; this.reels = [];
    this.land(id);
    if (id === 'pond') this.pier(); else if (id === 'river') { this.raft(); this.gorge(); } else if (id === 'sea') this.boat(); else this.lampPost(id);
    return ENV[id];
  }

  private land(id: ZoneId) {
    // Shore tiles by marching squares on the tile corners, as on the flat board.
    const wv: number[][] = [];
    for (let j = 0; j <= GH; j++) { wv[j] = []; for (let i = 0; i <= GW; i++) wv[j][i] = id === 'abyss' || waterEdge(id, X0 + i * 2, Z0 + j * 2) < 1 ? 1 : 0; }
    const mask = (i: number, j: number) => (wv[j][i] << 3) | (wv[j][i + 1] << 2) | (wv[j + 1][i + 1] << 1) | wv[j + 1][i];
    for (let p = 0; p < 3; p++) for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const m = mask(i, j); if (m === 5) wv[j][i] = 1; if (m === 10) wv[j][i + 1] = 1; }
    const W = GW * 16, H = GH * 16, top = canvas(W, H), g = ctx2d(top);
    const kind = SHORE_OF[id];
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      if (kind !== 'grass') {
        const m = mask(i, j); if (m === 15 || !kind) continue;
        if (m) g.drawImage(shoreTile(kind, SHORE[m][0], SHORE[m][1], true), i * 16, j * 16); else layGround(g, kind, i, j, i * 16, j * 16);
        continue;
      }
      const m = mask(i, j), q = m ? [0, 12] : GRASS_TILES[Math.floor(hash(i, j * 3 + 1) * GRASS_TILES.length)];
      if (m !== 15) tile(g, 'floor', q[0], q[1], i * 16, j * 16);
      if (m) tile(g, 'water', SHORE[m][0], SHORE[m][1], i * 16, j * 16);
    }
    // Cut the water out; what is left is the top of the land. Count each water pixel's steps to the shore.
    const img = g.getImageData(0, 0, W, H), a = img.data, far = new Uint8Array(W * H), earth = canvas(W, H), eg = ctx2d(earth), ed = eg.createImageData(W, H);
    for (let k = 0; k < W * H; k++) {
      const q = k * 4, r = a[q], gr = a[q + 1], b = a[q + 2], wet = kind !== 'grass' ? a[q + 3] < 100 : (b > r + 40 && b > gr - 10) || (r > 225 && gr > 225 && b > 225);
      if (wet) { a[q + 3] = 0; far[k] = 255; continue; }
      if (gr > r && gr > b + 30) { a[q] = r * 0.82; a[q + 1] = gr * 0.95; a[q + 2] = b * 0.9 + 14; }
      const n = 205 + Math.floor(hash(k % W, Math.floor(k / W)) * 3) * 25; ed.data[q] = ed.data[q + 1] = ed.data[q + 2] = n; ed.data[q + 3] = 255;
    }
    g.putImageData(img, 0, 0); eg.putImageData(ed, 0, 0);
    // The terraces are solid blocks, not tiles, but the foam still needs to know where they are.
    if (!kind) for (let k = 0; k < W * H; k++) if (waterEdge(id, X0 + (k % W + 0.5) / PX, Z0 + (Math.floor(k / W) + 0.5) / PX) >= 1) far[k] = 0;
    for (let d = 1; d <= 7; d++) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x, p = (d - 1) * 32; if (far[k] === 255 && (far[k - 1] === p || far[k + 1] === p || far[k - W] === p || far[k + W] === p)) far[k] = d * 32; }
    const sm = this.own(new T.DataTexture(far, W, H, T.RedFormat)); sm.needsUpdate = true;
    this.shoreMap(sm, X0, Z0, GW * 2, GH * 2);

    const tint = id === 'deep' ? '#a8c0ec' : id === 'abyss' ? '#b090e0' : id === 'sea' ? '#fff4e0' : id === 'river' ? '#e6d0c0' : '#e2f4da', dirt = id === 'deep' ? ['#86b8e8', '#5c90cc'] : id === 'sea' ? ['#e4ae70', '#c88c54'] : id === 'river' ? ['#8c7058', '#74604e'] : ['#b88458', '#a06e48'];
    const flat = new T.PlaneGeometry(GW * 2, GH * 2).rotateX(-Math.PI / 2).translate(X0 + GW, 0, Z0 + GH);
    const ground = new T.Mesh(flat, new T.MeshLambertMaterial({ map: this.own(pixelTex(top)), alphaTest: 0.5, color: tint })); ground.position.y = LAND; ground.receiveShadow = true; this.set.add(ground);
    const et = this.own(pixelTex(earth)), mats = [...dirt, id === 'deep' ? '#d4e6fc' : id === 'sea' ? '#f0c48c' : id === 'river' ? '#c07c34' : '#7c9a3c'].map(c => new T.MeshLambertMaterial({ map: et, alphaTest: 0.5, color: c }));
    if (!kind) this.terraces(tint);
    for (let k = 1; kind && k <= 14; k++) { const m = new T.Mesh(flat, mats[k < 3 ? 2 : Math.floor(k / 2) % 2]); m.position.y = LAND - k * 0.09; m.receiveShadow = true; this.set.add(m); }

    // Scenery. The near bank gets only low things, so nothing hides the water.
    const cards = new Cards(this.atlas), glass = new Cards(this.atlas), lit = new Cards(this.atlas), flatCards = new Cards(this.atlas), white = col('#ffffff'), dim = col(this.dark ? tint : '#9cb4b0');
    const put: [number, number, number][] = [];
    const place = (n: NatureId | HTMLCanvasElement, x: number, z: number, k: number, c = this.dark ? col(tint) : white) => {
      const s = typeof n === 'string' ? nature(n) : n, r = s.width / PX * k * 0.4;
      if (put.some(p => Math.hypot(p[0] - x, (p[1] - z) * 1.3) < p[2] + r)) return;
      put.push([x, z, r]); cards.stand(s, x, LAND, z, k, c);
      if (z < -10) glass.stand(s, x, LAND, z, k, dim, true);
    };
    const bigs: NatureId[] = ['bigGreen', 'bigLime', 'bigLime2', 'bigPine', 'bigPink', 'bigLime'];
    const mids: NatureId[] = ['treeGreen', 'treeRound', 'treeGreen2', 'pine', 'treePink', 'treeLeafy'];
    const low: NatureId[] = ['bush', 'bushRound', 'bushLeafy', 'fern', 'tallGrass', 'bushSmall', 'stoneRound', 'rockGrey'], flowers: NatureId[] = ['daisy', 'redFlower', 'clover', 'sunflower', 'daisy'];
    // Set pieces first, so the scattered things keep off them.
    const fix = (n: PropId, x: number, z: number, k = 1, y = LAND) => { const s = prop(n); put.push([x, z, s.width / PX * k * 0.42]); cards.stand(s, x, y, z, k, this.dark ? col(tint) : white); glass.stand(s, x, y, z, k, dim, true); };
    if (id === 'sea') { fix('palms2', -20, -21.6); fix('palm', -15.8, -20.6); fix('palms', 20.6, -21.4); fix('palm2', 16.8, -20.2); fix('palms', 1.6, -29); fix('palm', -20.4, 1.4); fix('palms2', 24, -1.4); fix('awning', -18.4, 3.4); fix('chest', 19.2, 0.6); fix('skull', -18.2, -19.6); }
    if (id === 'river') {
      // Crags shoulder to shoulder behind the far bank, a second row above them, open where the fall comes down.
      const rock = (n: NatureId, x: number, y: number, z: number, k: number, c = white) => { cards.stand(nature(n), x, y, z, k, c); glass.stand(nature(n), x, y, z, k, dim, true); };
      for (const [row, z, y, k] of [[0, -18.9, -0.3, 0.78]] as const) for (const [from, dir] of [[FALLS.x0 - 0.2, -1], [FALLS.x1 + 0.2, 1]] as const) for (let i: number = row, x: number = from; Math.abs(x) < 46; i++) {
        const [n, step] = CRAGS[i % CRAGS.length], w = nature(n).width / PX * k; rock(n, x + dir * w / 2, y, z - (i % 2) * 0.4, k, white); x += dir * step / PX * k;
      }
      put.push([FALLS.x0 + 3.6, -21, 5]);
      rock('rockGreyBig', FALLS.x0 - 0.5, -0.25, -18.2, 0.7); rock('rockGreySmall2', FALLS.x1 + 0.3, -0.25, -18.1, 1.1); rock('rockGreySmall', FALLS.x1 + 1.6, -0.25, -18.3, 1);
      for (const [x, z, q] of BOULDERS) rock(q > 1.25 ? 'rockGreyBig' : q > 1.1 ? 'rockGreySmall2' : 'rockGreySmall', x, -0.25, z, q > 1.1 ? 0.9 : 1.1);
      const maple = (x: number, z: number, h: 'red' | 'orange' | 'gold', k = 1) => { const m = autumn('maple', h); put.push([x, z, 2]); cards.stand(m, x, LAND, z, k, white); glass.stand(m, x, LAND, z, k, dim, true); };
      fix('millHouse', 19.8, -17.2, 0.85); fix('torii', -16.6, -18.2, 0.95); maple(-20.2, -17, 'red', 0.8); maple(24.6, -15.6, 'red', 0.9); maple(-25.4, -15.4, 'gold', 0.9); maple(30, -12, 'orange'); maple(3.4, -18.5, 'red', 0.62); maple(9.8, -18.5, 'orange', 0.55);
    }
    if (id === 'deep') { fix('tent', 18.4, 1.2); fix('barrel', -17.4, 1.6, 0.8); fix('keg', -5, 1.4); fix('rack', 13.6, 3); }
    if (id === 'abyss') {
      for (const [x, z, s] of COLUMNS) fix(s === 0 ? 'column' : s === 1 ? 'snapped' : 'stump', x, z, 1, -0.3);
      for (const x of [-9, -5.4, 5.4, 9]) fix('column', x, -27); fix('roof', 0, -27.6, 1.2, 6.4); fix('door', 0, -28, 1.2);
      fix('statue', -19.6, -13.6); fix('statue', 19.8, -9.4); fix('statue', -18.6, -24.4); fix('arch', 22.6, -24); fix('column', -26, -24); fix('snapped', 28, -8); fix('column', -27, -14);
      for (let i = 0; i < 40; i++) { const t = TERRACES[1 + Math.floor(hash(i, 4) * 7)], x = t[0] + hash(i, 1) * (t[1] - t[0]), z = t[2] + (0.3 + hash(1, i) * 0.7) * (t[3] - t[2]); if (Math.abs(x) < 32 && !(Math.abs(x) < 9 && z < -20)) place(prop((['rubble', 'rubble2', 'rubble3'] as const)[i % 3]), x, z, 1); }
    }
    for (let i = 0; i < 2600 && kind; i++) {
      const x = (hash(i, 21) - 0.5) * 96, z = -54 + hash(21, i) * 62, e = waterEdge(id, x, z), r = hash(i * 3, 27);
      if (e < 1.1 || (z > -4 && Math.abs(x) < 7)) continue;
      const near = z > -3 && Math.abs(x) < 24;
      if (id === 'deep') { if (r < 0.16 && e > 1.2 && !near) place('bigSnowPine', x, z, 1); else if (r < 0.46 && !near) place(i % 4 ? 'snowPine' : 'snowPineGreen', x, z, 1.1); else if (r < 0.56 && !near) place('snowBoulder', x, z, 0.9); else if (r < 0.8) place((['snowRock', 'snowBall', 'iceRock', 'snowPile'] as const)[i % 4], x, z, 1); continue; }
      if (id === 'sea') { if (r < 0.2 && !near) place(prop(i % 2 ? 'palm' : 'palm2'), x, z, 1.1); else if (r < 0.5) place((['fern', 'fern2', 'bushLeafy', 'tallGrass'] as const)[i % 4], x, z, 0.95); else if (r < 0.66) place((['redFlower', 'sunflower', 'daisy'] as const)[i % 3], x, z, 0.8); else if (r < 0.74) place((['rockBrown', 'rockOrange'] as const)[i % 2], x, z, 1); continue; }
      if (id === 'river') {
        // Trees crowd the top of the gorge; only bushes and stones near the water.
        const h = (['red', 'orange', 'gold', 'orange', 'red'] as const)[Math.floor(hash(i, 67) * 5)], up = z < -19.6;
        if (z < -17.6 && !up && x < 15) continue;
        if (up) { if (r < 0.5) { const n = r < 0.12 ? nature('bigPine') : autumn((['bigGreen', 'treeRound', 'treeGreen', 'maple'] as const)[i % 4], h), w = n.width / PX * 0.4; if (!put.some(p => Math.hypot(p[0] - x, (p[1] - z) * 1.3) < p[2] + w) && !(x > FALLS.x0 - 1 && x < FALLS.x1 + 1 && z > -32)) { put.push([x, z, w]); cards.stand(n, x, 2.3 + Math.min(1.6, (-19.6 - z) * 0.3), z, 0.95, white); } } continue; }
        if (r < 0.3 && e > 1.14 && !near) place(r < 0.06 ? 'pine' : autumn((['treeRound', 'treeGreen', 'treeGreen2'] as const)[i % 3], h), x, z, 1.05);
        else if (r < 0.6) place(autumn((['bush', 'bushRound', 'fern', 'tallGrass', 'bushSmall'] as const)[i % 5], h), x, z, 0.95);
        else if (r < 0.72) place((['rockGreySmall', 'rockGreySmall2', 'stump'] as const)[i % 3], x, z, 0.9);
        continue;
      }
      if (r < 0.16 && e > 1.3 && !near) place(bigs[i % bigs.length], x, z, 0.95);
      else if (r < 0.42 && e > 1.17 && !near) place(mids[i % mids.length], x, z, 1.05);
      else if (r < 0.62) place(low[i % low.length], x, z, 0.95);
      else if (r < 0.85) place(flowers[i % flowers.length], x, z, 0.8);
    }
    if (id === 'river') { /* No reeds: the current keeps the banks bare. */ } else if (id === 'pond') {
      for (let i = 0; i < 1500; i++) {
        const x = (hash(i, 33) - 0.5) * 34, z = -21 + hash(33, i) * 20, e = waterEdge(id, x, z);
        if (e < 1.0 || e > 1.05 || (z > -5 && Math.abs(x) < 7) || put.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.9)) continue;
        put.push([x, z, 0]);
        cards.stand(nature(hash(i, 35) < 0.6 ? 'reeds' : 'tallGrass'), x, LAND - 0.15, z, 0.95, white);
      }
      for (let i = 0; i < 12; i++) { const q = (i / 12) * 6.283 + 0.3, x = Math.cos(q) * 12, z = -10 + Math.sin(q) * 7; if (z > -4.8 && Math.abs(x) < 8) continue; flatCards.lie(keyedTile('water', 11, 3), x, 0.14, z, 0.95); }
    } else if (this.dark) {
      // Crystals that light themselves.
      const hue = id === 'abyss' ? new T.Color(1.9, 1.1, 2.1) : new T.Color(1, 1.6, 2), n = nature(id === 'abyss' ? 'gemPink' : 'gemBlue');
      for (const [x, z, y, k] of id === 'abyss' ? [[-13.8, -20.8, 0, 1.4], [13.8, -20.8, 0, 1.4], [-15.4, -5.2, 0, 1.2], [15.6, -4.8, 0, 1.2], [15.4, -15.6, 0, 1.2], [-17.8, -16, LAND, 1.3], [18, -12, LAND, 1.3], [-4, -22.4, LAND, 1.2], [4, -22.4, LAND, 1.2], [-12, 2.2, LAND, 1.2], [12, 2.2, LAND, 1.2], [-5.4, 1.8, LAND, 1]] : [[-17.4, -12, LAND, 1.1], [17.8, -15, LAND, 1.1], [-12, -23, LAND, 1.2], [12.6, -23.4, LAND, 1.2]]) { lit.stand(n, x, y, z, k, hue); glass.stand(n, x, y, z, k, hue, true); }
      if (id === 'deep') for (const [x, z, w] of [[-14.2, -16.2, 2], [14.4, -11.4, 2.4], [-14.4, -4.8, 1.8], [14.2, -3.4, 1.6], [3.4, -23, 2.4], [-1.6, -26, 1.6]]) {
        const f = new Kit(); f.box(w, 0.3, w * 0.7, '#9cc8f0', [0, 0.02, 0]).box(w, 0.14, w * 0.7, '#f0f6ff', [0, 0.24, 0]).box(w * 0.5, 0.14, w * 0.4, '#ffffff', [0.1, 0.38, -0.1]); const m = f.mesh(this.solid); m.position.set(x, 0, z); this.set.add(m); this.bobs.push(m);
      }
    } else for (const [x, z, y] of [[-11, -20.5, 0], [10.5, -20, 1], [-15.5, -9, 1]] as const) {
      const c = new Cards(this.atlas); c.stand(y ? SPR.buoyY : SPR.buoyR, 0, 0, 0, 1.3, white);
      const m = c.mesh(this.cardMat, true); m.position.set(x, 0, z); this.set.add(m); this.bobs.push(m);
    }
    this.set.add(cards.mesh(this.cardMat, true), glass.mesh(this.glowMat, false), lit.mesh(this.glowMat, false));
    const pads = flatCards.mesh(this.cardMat, false); pads.receiveShadow = true; this.set.add(pads);
  }

  private pier() {
    const t = this.own(pixelTex(crop('water', 16, 13 * 16, 16, 16))); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(5, 10);
    const side = new T.MeshLambertMaterial({ color: '#8a4a2c' }), d = this.deck();
    const p = new T.Mesh(new T.BoxGeometry(10, 0.25, 20), [side, side, new T.MeshLambertMaterial({ map: t }), side, side, new T.MeshLambertMaterial({ color: '#a35c36' })]);
    p.position.set(0, d - 0.125, 7.2); p.castShadow = p.receiveShadow = true; this.set.add(p);
    const k = new Kit();
    for (const x of [-4.8, 4.8]) for (const z of [-2.7, 2.6]) k.box(0.5, 4, 0.5, '#9a5433', [x, d - 1.3, z]).box(0.62, 0.14, 0.62, '#e09a5c', [x, d + 0.76, z]);
    this.set.add(k.mesh(this.solid));
    const c = this.makeCrate(); c.position.set(3.6, d + 0.55, 2.3); c.rotation.y = 0.3; this.set.add(c);
    const b = new Cards(this.atlas); b.stand(SPR.bucket, -3, d, 1.2, 1, col('#ffffff')); this.set.add(b.mesh(this.cardMat, true));
  }

  /** The River's fall, a tall card of the pack's animated water between the crags, and the turning mill wheel. */
  private gorge() {
    const w = FALLS.x1 - FALLS.x0 + 0.6, tiles = Math.round(w / 2), h = 4.6, x = (FALLS.x0 + FALLS.x1) / 2;
    const f = falls(tiles, 3).map(c => this.own(pixelTex(c))), m = new T.MeshBasicMaterial({ map: f[0], side: T.DoubleSide });
    const q = new T.Mesh(new T.PlaneGeometry(w, h), m); q.position.set(x, h / 2 - 0.3, -18.75); q.rotation.x = -0.12; q.receiveShadow = true; this.set.add(q); this.reels.push({ m, f, fps: 9 });
    // The stream above it.
    const t = this.own(pixelTex(crop('water', 16, 7 * 16, 16, 16))); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(tiles, 8);
    const s = new T.Mesh(new T.PlaneGeometry(w, 16).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: t, color: '#b8dce8' })); s.position.set(x, h - 0.4, -27); this.set.add(s);
    const g = millWheel().map(c => this.own(pixelTex(c))), wm = new T.MeshBasicMaterial({ map: g[0], alphaTest: 0.5, side: T.DoubleSide }), r = 33 / PX;
    for (const dz of [0, -0.25, -0.5]) { const p = new T.Mesh(new T.PlaneGeometry(r, r), wm); p.position.set(16.2, r / 2 - 1, -15.6 + dz); p.rotation.x = -LEAN / 2; p.castShadow = true; this.set.add(p); }
    this.reels.push({ m: wm, f: g, fps: 7 });
  }

  /** The River's raft: five logs with cut ends, lashed together. */
  private raft() {
    const d = this.deck(), k = new Kit();
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 2.06, z0 = -3.1 + [0.35, 0, 0.25, 0, 0.45][i], l = 14, z = z0 + l / 2;
      for (const [w, h, c] of [[2, 1, '#a45a34'], [1.7, 1.3, '#c4743e'], [1.1, 1.5, '#e09a5c']] as const) k.box(w, h, l, c, [x, d - 0.75, z]);
      for (const [w, c] of [[1.5, '#f0b878'], [1.05, '#d08c50'], [0.6, '#f4c48a']] as const) k.box(w, w * 0.72, 0.1, c, [x, d - 0.75, z0 - 0.04 - (1.6 - w) * 0.06]);
      for (let q = 0; q < 4; q++) k.box(0.12, 0.03, 0.8 + hash(i, q), '#a86438', [x + (hash(q, i) - 0.5) * 0.9, d + 0.005, z0 + 1 + q * 1.9 + hash(i, q + 5)]);
    }
    for (const z of [-0.2, 2.6]) { k.box(10.5, 0.16, 0.42, '#e8d0a0', [0, d + 0.06, z]); for (let i = 0; i < 20; i++) k.box(0.14, 0.17, 0.44, '#c0a070', [-5 + i * 0.53, d + 0.065, z]); }
    this.set.add(k.mesh(this.solid));
    const c = this.makeCrate(); c.position.set(4, d + 0.55, 1.2); c.rotation.y = 0.3; this.set.add(c);
    const b = new Cards(this.atlas); b.stand(SPR.bucket, -3.6, d, 1.3, 1, col('#ffffff')); this.set.add(b.mesh(this.cardMat, true));
  }

  /** Temple terraces: solid blocks with the pack's pavers on top and its brick down the sides. */
  private terraces(tint: string) {
    const wrap = (p: PropId, u: number, v: number) => { const t = this.own(pixelTex(prop(p))); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(u, v); return t; };
    TERRACES.forEach(([x0, x1, z0, z1], i) => {
      const w = x1 - x0, l = z1 - z0, H = 2.4, brick = (n: number) => new T.MeshLambertMaterial({ map: wrap('brick', n / 4, H / 2), color: tint }), sx = brick(l), sz = brick(w);
      const m = new T.Mesh(new T.BoxGeometry(w, H, l), [sx, sx, new T.MeshLambertMaterial({ map: wrap('paver', w / 4, l / 4), color: tint }), sx, sz, sz]);
      m.position.set((x0 + x1) / 2, LAND - H / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; this.set.add(m);
      const k = new Kit(), e = 0.3; k.box(w + e, 0.2, e, '#e8d4f8', [0, 0, -l / 2]).box(w + e, 0.2, e, '#e8d4f8', [0, 0, l / 2]).box(e, 0.2, l, '#e8d4f8', [-w / 2, 0, 0]).box(e, 0.2, l, '#e8d4f8', [w / 2, 0, 0]);
      const r = k.mesh(this.solid); r.position.set((x0 + x1) / 2, LAND - 0.02, (z0 + z1) / 2); this.set.add(r);
      if (!i) { const q = new T.Mesh(new T.PlaneGeometry(7.4, 7.4).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: this.own(pixelTex(prop('medalDark'))), color: tint })); q.position.set(0, LAND + 0.02, 1.9); q.receiveShadow = true; this.set.add(q); }
    });
  }

  /** The lamp the crew fish by in the dark zones. */
  private lampPost(id: ZoneId) {
    const D = this.deck(), k = new Kit(); k.box(0.16, 2.6, 0.16, '#7a5238', [5.2, D + 1.3, -0.4]).box(0.9, 0.14, 0.14, '#7a5238', [4.8, D + 2.5, -0.4]); this.set.add(k.mesh(this.solid));
    const l = new T.Mesh(new T.BoxGeometry(0.42, 0.54, 0.42), new T.MeshBasicMaterial({ color: id === 'abyss' ? new T.Color(1.8, 1, 2.2) : new T.Color(2.2, 1.5, 0.6) })); l.position.set(4.45, D + 2.1, -0.4); this.set.add(l);
  }

  /** The pack's rowing boat, given depth by stacking copies of it: a hull, the floor, then the raised rim. */
  private boat() {
    const s = sheet('boat'), W = s.width, H = s.height, full = canvas(W, H), g = ctx2d(full); g.drawImage(s, 0, 0);
    const img = g.getImageData(0, 0, W, H), d = img.data, on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 8;
    const rim = canvas(W, H), r = ctx2d(rim), hull = canvas(W, H), h = ctx2d(hull);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!on(x, y)) continue;
      h.fillStyle = (x >> 1) % 5 ? '#ffffff' : '#e4d8d0'; h.fillRect(x, y, 1, 1);
      let e = false; for (let j = -3; j <= 3 && !e; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j <= 9 && !on(x + i, y + j)) { e = true; break; }
      if (e) r.drawImage(s, x, y, 1, 1, x, y, 1, 1);
    }
    const plane = new T.PlaneGeometry(W / PX * 1.08, H / PX * 1.08).rotateX(-Math.PI / 2), ht = this.own(pixelTex(hull)), rt = this.own(pixelTex(rim)), D = this.deck();
    const layer = (map: T.Texture, y: number, color: string, k = 1) => { const m = new T.Mesh(plane, new T.MeshLambertMaterial({ map, alphaTest: 0.5, color })); m.position.set(0, y, -0.3); m.scale.set(k, 1, k); m.castShadow = m.receiveShadow = true; this.set.add(m); };
    for (let i = 0; i < 9; i++) layer(ht, -0.2 + i * 0.085, i === 5 ? '#f0c08a' : i % 3 ? '#9a5433' : '#7e4228', 0.9 + i * 0.011);
    layer(this.own(pixelTex(full)), D, '#ffffff');
    for (let i = 1; i <= 5; i++) layer(rt, D + i * 0.085, i === 5 ? '#ffffff' : '#b87850');
  }

  protected override animate() { for (const r of this.reels) r.m.map = r.f[Math.floor(this.time * r.fps) % r.f.length];  this.bobs.forEach((b, i) => { b.position.y = Math.round(Math.sin(this.time * 1.4 + i * 2) * 1.4) / PX; b.rotation.z = Math.sin(this.time * 1.1 + i) * 0.06; }); }

  // ------------------------------------------------------------------ models

  protected makeCrate() {
    const c = canvas(16, 16), x = ctx2d(c);
    x.fillStyle = '#5a3018'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#d08c4c'; x.fillRect(1, 1, 14, 14); x.fillStyle = '#8f5630'; for (let i = 0; i < 14; i++) x.fillRect(1 + i, 1 + i, 2, 1); x.fillRect(1, 5, 14, 1); x.fillRect(1, 10, 14, 1);
    const o = new T.Group(), m = new T.Mesh(new T.BoxGeometry(1.1, 1.1, 1.1), new T.MeshLambertMaterial({ map: this.crateTex ??= pixelTex(c) })); m.castShadow = m.receiveShadow = true; o.add(m); return o;
  }
  private crateTex: T.Texture | null = null;
  protected makeHolder() { const k = new Kit(); k.box(0.36, 0.7, 0.36, '#8a5a30', [0, 0.35, 0]).box(0.48, 0.14, 0.48, '#5a3a1a', [0, 0.66, 0]); return k.mesh(this.solid); }
  protected makeBobber() { const k = new Kit(); k.box(0.5, 0.25, 0.5, '#fff8ec', [0, -0.1, 0]).box(0.5, 0.18, 0.5, '#f03c24', [0, 0.1, 0]).box(0.26, 0.14, 0.26, '#ff6a4a', [0, 0.25, 0]).box(0.1, 0.2, 0.1, '#3a3030', [0, 0.4, 0]); return k.mesh(this.solid); }

  private card(w: number, h: number, m: T.Material) { const q = new T.Mesh<T.PlaneGeometry, T.Material>(new T.PlaneGeometry(w, h), m); q.castShadow = true; return q; }
  protected makeFigure(look: string): Figure {
    const s = 2.25, m = new T.MeshLambertMaterial({ map: this.tex(charFrame(look, 1, 0)), alphaTest: 0.5, side: T.DoubleSide }), q = this.card(s, s, m), o = new T.Group();
    q.geometry.translate(0, s / 2, 0); const n = q.geometry.attributes.normal; for (let i = 0; i < 4; i++) n.setXYZ(i, -0.25, 0.75, 0.6);
    q.rotation.x = -LEAN; o.add(q);
    return { obj: o, update: p => { m.map = this.tex(charFrame(look, p.col, p.row)); } };
  }

  protected makeFish(id: string, big: boolean): FishModel {
    const frames = fishFrames(id, big ? 1.5 : 1), k = 1.1 / PX, m = new T.MeshBasicMaterial({ map: this.tex(frames[0]), alphaTest: 0.5, side: T.DoubleSide });
    const q = this.card(frames[0].width * k, frames[0].height * k, m), o = new T.Group(); o.add(q);
    o.userData = { w: q.geometry.parameters.width, h: q.geometry.parameters.height, frame: frames[0] };
    return { obj: o, tick: (t, flash) => { const f = frames[Math.floor(t) % frames.length]; m.map = this.tex(flash ? this.white(f) : f); } };
  }
  private whites = new Map<HTMLCanvasElement, HTMLCanvasElement>();
  private white(f: HTMLCanvasElement) { let w = this.whites.get(f); if (!w) { w = silhouette(f, '#ffffff'); this.whites.set(f, w); } return w; }
  /** A thick glowing outline in the rarity's colour. */
  protected makeAura(m: FishModel, c: string) {
    const { w, h, frame } = m.obj.userData as { w: number; h: number; frame: HTMLCanvasElement };
    const s = this.white(outline(this.white(frame), '#ffffff', true)), k = w / frame.width;
    const q = this.card(s.width * k, s.height * k, new T.MeshBasicMaterial({ map: this.tex(s), color: col(c).clone().multiplyScalar(1.6), alphaTest: 0.5, side: T.DoubleSide }));
    q.position.z = -0.06; q.castShadow = false; m.obj.add(q); void h;
  }
}
