import { ART_FALLBACK, type Anim, type FighterArt, type FighterPose } from './art';

type Ctx = CanvasRenderingContext2D;
type Img = HTMLImageElement | HTMLCanvasElement;

/** Optional conversion applied to every picture as it loads (the six-colour theme). */
export interface SpriteFilter {
  fighter(cv: HTMLCanvasElement, foe: boolean, cellW: number): HTMLCanvasElement;
  scenery(cv: HTMLCanvasElement): HTMLCanvasElement;
  layer(cv: HTMLCanvasElement): HTMLCanvasElement;
}

/** CC0 "Streets of Fight" sheets (ansimuz): 96x63 frames in horizontal strips, feet on the bottom row. See ASSETS.md. */
const FW = 96, FH = 63, FEET = 62;

export interface Sheet { img: CanvasImageSource; n: number; white: HTMLCanvasElement; head: { x: number; y: number }[] }
interface Family { sheets: Record<string, Sheet>; anchorX: number; nativeRight: boolean }

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('failed to load ' + src)); i.src = src; });
}
const toCanvas = (img: CanvasImageSource, w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true })!.drawImage(img, 0, 0); return c; };

function rgb2hsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hsl2rgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360 / 360;
  const f = (p: number, q: number, t: number) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
}

/** Palette swap done once at load: pixels in the red/pink band and the blue band are moved to new hues. Skin and outlines are left alone. */
export interface Swap { red?: { hue: number; s?: number; l?: number }; blue?: { hue: number; s?: number; l?: number } }
export function recolor(img: CanvasImageSource, w: number, h: number, swap: Swap): HTMLCanvasElement {
  const cv = toCanvas(img, w, h), cx = cv.getContext('2d')!;
  const id = cx.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const [hh, ss, ll] = rgb2hsl(d[i], d[i + 1], d[i + 2]);
    if (ss < 0.3) continue;
    const isRed = (hh >= 325 || hh <= 12), isBlue = hh >= 170 && hh <= 270;
    const rule = isRed ? swap.red : isBlue ? swap.blue : undefined;
    if (!rule) continue;
    const [r, g, b] = hsl2rgb(rule.hue + (hh > 300 ? hh - 360 : hh) * 0.15, Math.min(1, ss * (rule.s ?? 1)), Math.min(0.92, ll * (rule.l ?? 1)));
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  cx.putImageData(id, 0, 0);
  return cv;
}

function prep(img: CanvasImageSource, w: number): Sheet {
  const n = Math.floor(w / FW);
  const base = toCanvas(img, w, FH), cx = base.getContext('2d')!;
  const data = cx.getImageData(0, 0, w, FH).data;
  const white = document.createElement('canvas'); white.width = w; white.height = FH;
  const wc = white.getContext('2d')!; wc.drawImage(base, 0, 0); wc.globalCompositeOperation = 'source-in'; wc.fillStyle = '#fff'; wc.fillRect(0, 0, w, FH);
  const head: { x: number; y: number }[] = [];
  for (let f = 0; f < n; f++) {
    let y = 0, xs = 0, cnt = 0;
    for (; y < FH; y++) { for (let x = 0; x < FW; x++) if (data[(y * w + f * FW + x) * 4 + 3] > 20) { xs += x; cnt++; } if (cnt) break; }
    head.push({ x: cnt ? xs / cnt : 45, y });
  }
  return { img: base, n, white, head };
}

async function family(dir: string, files: Record<string, string>, swap: Swap | null, anchorX: number, nativeRight: boolean, filter: SpriteFilter | null, foe: boolean): Promise<Family> {
  const sheets: Record<string, Sheet> = {};
  for (const [k, f] of Object.entries(files)) {
    const img = await loadImg(`art/${dir}/${f}.png`);
    let src: CanvasImageSource = swap ? recolor(img, img.width, img.height, swap) : img;
    if (filter) src = filter.fighter(toCanvas(src, img.width, img.height), foe, FW);
    sheets[k] = prep(src, img.width);
  }
  return { sheets, anchorX, nativeRight };
}

const GIRL_FILES = { idle: 'idle', walk: 'walk', jab: 'jab', punch: 'punch', kick: 'kick', jump: 'jump', hurt: 'hurt', dive: 'dive_kick' };
const PUNK_FILES = { idle: 'idle', walk: 'walk', punch: 'punch', hurt: 'hurt' };

/** Warped City (CC0) rooftop pieces, see ASSETS.md. */
export interface CityImages { sky: Img; far: Img; near: Img; antenna: Img; hotel: Img; box1: Img; box3: Img; back2: Img; mid2: Img; front2: Img; signs: Img[] }
/** Night Train scenery (see ASSETS.md): the parallax layers recoloured to blue and violet, the Warped City 2 tileset, the cop frames and the explosion sheet. */
export interface TrainImages { layers: HTMLCanvasElement[]; tileset: Img; copIdle: Img[]; copRun: Img[]; copIdleW: HTMLCanvasElement[]; copRunW: HTMLCanvasElement[]; boom: Img }
export interface StageImages { tileset: Img; barrel: Img; hydrant: Img; city: CityImages; train: TrainImages }

const NIGHT = ['Sky', 'Far', 'Mid', 'Close', 'CarsFar', 'CarsClose'];
/** The pack's pink and lilac, moved to the game's night blue and violet, then dimmed so fighters stay the brightest thing. */
function nightRecolor(img: Img, layer: string): HTMLCanvasElement {
  const cv = toCanvas(img, img.width, img.height), cx = cv.getContext('2d')!;
  const id = cx.getImageData(0, 0, cv.width, cv.height), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const [h, sat, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]);
    const pink = h >= 300 || h <= 20;
    let nh = h, ns = sat, nl = l;
    if (pink) { nh = 226; ns = Math.min(0.5, sat * 0.6); nl = l * 0.5; }
    else if (sat > 0.12) { nh = 246 + (h - 262) * 0.3; ns = sat * 0.85; nl = layer === 'Sky' ? l * 0.42 : layer === 'Mid' ? l * 0.62 : l * 0.9 + 0.04; }
    const [r, g, b] = hsl2rgb(nh, ns, nl);
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  cx.putImageData(id, 0, 0);
  return cv;
}
const whiteOf = (img: CanvasImageSource, w: number, h: number): HTMLCanvasElement => {
  const c = toCanvas(img, w, h), x = c.getContext('2d')!; x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); return c;
};

export class SpriteArt implements FighterArt {
  readonly stage: StageImages;
  private constructor(private fam: Record<string, Family>, stage: StageImages) { this.stage = stage; }

  /** Rejects if any image fails, so the caller can fall back to the drawn silhouettes. */
  static async load(filter: SpriteFilter | null = null): Promise<SpriteArt> {
    const fam = (dir: string, files: Record<string, string>, swap: Swap | null, ax: number, nr: boolean, foe = true) => family(dir, files, swap, ax, nr, filter, foe);
    const [player, kicker, boxer, wrestler, tuan, chain, knifer, twinc, twink, bomber, conductor, tileset0, barrel, hydrant, ...cityImgs] = await Promise.all([
      fam('girl', GIRL_FILES, null, 45, true, false),
      fam('girl', GIRL_FILES, { red: { hue: 48, s: 1.1, l: 1.12 }, blue: { hue: 28, s: 0.7, l: 0.7 } }, 45, true),
      fam('punk', PUNK_FILES, { blue: { hue: 356, s: 0.95, l: 0.85 } }, 44, false),
      fam('punk', PUNK_FILES, { red: { hue: 214, s: 1, l: 1 }, blue: { hue: 226, s: 1.1, l: 0.78 } }, 44, false),
      fam('punk', PUNK_FILES, { red: { hue: 46, s: 1.1, l: 1.1 }, blue: { hue: 232, s: 1.1, l: 0.55 } }, 44, false),
      // Chain Thug and Knifer: the punk sheets in green and violet, with a hood, a chain, a long coat and a ponytail drawn on top
      fam('punk', PUNK_FILES, { red: { hue: 138, s: 0.95, l: 0.95 }, blue: { hue: 196, s: 0.4, l: 0.55 } }, 44, false),
      fam('punk', PUNK_FILES, { red: { hue: 276, s: 0.95, l: 1.0 }, blue: { hue: 258, s: 0.75, l: 0.62 } }, 44, false),
      // The Twins: the same body and the same cap and scarf, in emerald and violet
      fam('punk', PUNK_FILES, { red: { hue: 152, s: 1.05, l: 1.0 }, blue: { hue: 172, s: 0.7, l: 0.7 } }, 44, false),
      fam('punk', PUNK_FILES, { red: { hue: 288, s: 1.05, l: 1.0 }, blue: { hue: 262, s: 0.7, l: 0.7 } }, 44, false),
      // Bomber: orange; The Conductor: navy and gold
      fam('punk', PUNK_FILES, { red: { hue: 26, s: 1.1, l: 1.0 }, blue: { hue: 32, s: 0.55, l: 0.62 } }, 44, false),
      fam('punk', PUNK_FILES, { red: { hue: 226, s: 0.9, l: 0.78 }, blue: { hue: 236, s: 0.8, l: 0.45 } }, 44, false),
      loadImg('art/stage/tileset.png'), loadImg('art/stage/barrel.png'), loadImg('art/stage/hydrant.png'),
      ...['skyline-a', 'buildings-bg', 'near-buildings-bg', 'antenna', 'hotel-sign', 'control-box-1', 'control-box-3'].map(n => loadImg(`art/city/${n}.png`)),
      ...['back', 'middle', 'front', 'banner-a1', 'banner-b1', 'banner-c1', 'banner-e1'].map(n => loadImg(`art/city2/${n}.png`)),
    ]);
    const [nightImgs, trainTiles, copIdle, copRun, boom] = await Promise.all([
      Promise.all(NIGHT.map(n => loadImg(`art/night/sCity${n}.png`))), loadImg('art/train/tileset.png'),
      Promise.all([1, 2, 3].map(i => loadImg(`art/train/cop-idle-${i}.png`))), Promise.all([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => loadImg(`art/train/cop-run-${i}.png`))),
      loadImg('art/fx/explosion-3.png'),
    ]);
    const cop = (im: Img): Img => (filter ? filter.fighter(toCanvas(im, 61, 64), true, 61) : im);
    const copIdleP = copIdle.map(cop), copRunP = copRun.map(cop);
    const train: TrainImages = { layers: nightImgs.map((im, i) => { const l = nightRecolor(im, NIGHT[i]); return filter ? filter.layer(l) : l; }), tileset: filter ? filter.scenery(toCanvas(trainTiles, trainTiles.width, trainTiles.height)) : trainTiles, copIdle: copIdleP, copRun: copRunP, copIdleW: copIdleP.map(i => whiteOf(i, 61, 64)), copRunW: copRunP.map(i => whiteOf(i, 61, 64)), boom };
    const sc = (im: Img): Img => (filter ? filter.scenery(toCanvas(im, im.width, im.height)) : im);
    const [sky, far, near, antenna0, hotel0, box10, box30, back2, mid2, front2, ...signs] = cityImgs;
    const [antenna, hotel, box1, box3] = [antenna0, hotel0, box10, box30].map(sc);
    const tileset = filter ? filter.scenery(toCanvas(tileset0, tileset0.width, tileset0.height)) : tileset0;
    return new SpriteArt({ player, kicker, boxer, wrestler, tuan, chain, knifer, twinc, twink, bomber, conductor }, { tileset, barrel, hydrant, train, city: { sky, far, near, antenna, hotel, box1, box3, back2, mid2, front2, signs } });
  }

  drawFighter(c: Ctx, p: FighterPose): void {
    const alias = ART_FALLBACK[p.kind as keyof typeof ART_FALLBACK];
    if (alias) p = { ...p, kind: alias };
    if (p.kind === 'shield') { this.drawCop(c, p); return; }
    const fam = this.fam[p.kind];
    const girl = p.kind === 'player' || p.kind === 'kicker';
    const scale = p.kind === 'tuan' ? 3 : p.kind === 'conductor' ? 2.8 : p.kind === 'twinc' || p.kind === 'twink' ? 2.3 : 2;
    const sel = girl ? this.girlFrame(p) : this.punkFrame(p);
    const sh = fam.sheets[sel.sheet];
    const f = Math.max(0, Math.min(sh.n - 1, sel.frame));
    c.save();
    c.imageSmoothingEnabled = false;
    c.globalAlpha = p.alpha * (p.anim === 'dead' ? Math.max(0, 1 - p.t * 1.6) : 1);
    c.fillStyle = 'rgba(0,0,0,0.38)'; c.beginPath(); c.ellipse(p.x, p.y, 17 * scale, 4.5, 0, 0, 7); c.fill();
    c.translate(p.x + (sel.dx ?? 0) * scale * p.facing, p.y);
    if (p.anim === 'warn' && p.kind !== 'player') c.translate(Math.sin(p.t * 55) * 1.5 * p.progress * p.facing, 0);
    if (sel.rot) { c.translate(0, -22 * scale); c.rotate(sel.rot * p.facing); c.translate(0, 22 * scale); }
    c.scale((fam.nativeRight ? 1 : -1) * p.facing * scale, scale);
    c.translate(-fam.anchorX, -FEET - 1);
    const copies: [number, number, number][] = p.kind === 'wrestler' || p.kind === 'tuan' ? [[-3, 0, 1], [3, 0, 1], [0, 0, 1]] : [[0, 0, 1]];
    if (sel.second) copies.push([0, -6, 0.75]);
    const prevA = c.globalAlpha;
    for (const [ox, oy, a] of copies) {
      c.globalAlpha = prevA * a;
      c.drawImage(sh.img, f * FW, 0, FW, FH, ox, oy, FW, FH);
      if (p.flash > 0) { c.globalAlpha = prevA * a * 0.85; c.drawImage(sh.white, f * FW, 0, FW, FH, ox, oy, FW, FH); }
    }
    c.globalAlpha = prevA;
    if (p.kind === 'kicker') this.spikes(c, sh.head[f], '#ffe14a');
    if (p.kind === 'wrestler') this.band(c, sh.head[f], '#cfe0ff');
    if (p.kind === 'tuan') this.crown(c, sh.head[f]);
    if (p.kind === 'boxer') this.band(c, sh.head[f], '#ffffff');
    if (p.kind === 'chain') { this.coat(c, sh.head[f], '#12301f', '#2e8f56', 0); this.hood(c, sh.head[f], '#16402a', '#3fcf6d'); this.chainLoop(c, sh.head[f], p.t); }
    if (p.kind === 'knifer') { this.coat(c, sh.head[f], '#2a1450', '#a45cf5', 1); this.mask(c, sh.head[f], '#e6ceff'); this.ponytail(c, sh.head[f], '#a45cf5', p.t); }
    if (p.kind === 'twinc' || p.kind === 'twink') this.twinKit(c, sh.head[f], p.kind === 'twinc' ? '#2fcf8f' : '#b46cff', p.t);
    if (p.kind === 'bomber') this.bomberKit(c, sh.head[f], p);
    if (p.kind === 'conductor') { this.conductorKit(c, sh.head[f], p); this.signalDisc(c, sh.head[f], p); }
    if (p.anim === 'stun') {
      c.fillStyle = '#ffe14a';
      for (let i = 0; i < 3; i++) { const a = p.t * 6 + i * 2.1, h = sh.head[f]; c.fillRect(h.x - 1 + Math.cos(a) * 9, h.y - 5 + Math.sin(a) * 2.5, 2.5, 2.5); }
    }
    c.restore();
  }

  // accessories in frame pixels (already scaled by the caller's transform) so each enemy has its own silhouette
  private spikes(c: Ctx, h: { x: number; y: number }, col: string) {
    c.fillStyle = '#17141f';
    for (let i = -2; i <= 2; i++) { const bx = h.x + i * 4, tip = h.y - 9 + Math.abs(i) * 2; c.beginPath(); c.moveTo(bx - 3.2, h.y + 3); c.lineTo(bx, tip - 1.4); c.lineTo(bx + 3.2, h.y + 3); c.fill(); }
    c.fillStyle = col;
    for (let i = -2; i <= 2; i++) { const bx = h.x + i * 4, tip = h.y - 9 + Math.abs(i) * 2; c.beginPath(); c.moveTo(bx - 2.2, h.y + 3); c.lineTo(bx, tip); c.lineTo(bx + 2.2, h.y + 3); c.fill(); }
  }
  private band(c: Ctx, h: { x: number; y: number }, col: string) {
    c.fillStyle = '#10121a'; c.fillRect(h.x - 8, h.y + 5, 16, 4);
    c.fillStyle = col; c.fillRect(h.x - 7, h.y + 6, 14, 2);
  }
  private crown(c: Ctx, h: { x: number; y: number }) {
    c.fillStyle = '#10121a'; c.fillRect(h.x - 9, h.y - 6, 18, 8);
    c.fillStyle = '#ffd25a';
    c.beginPath(); c.moveTo(h.x - 8, h.y + 1); c.lineTo(h.x - 8, h.y - 7); c.lineTo(h.x - 4, h.y - 3); c.lineTo(h.x, h.y - 9); c.lineTo(h.x + 4, h.y - 3); c.lineTo(h.x + 8, h.y - 7); c.lineTo(h.x + 8, h.y + 1); c.fill();
  }

  /** Cowl over the hair, with a bright rim. */
  private hood(c: Ctx, h: { x: number; y: number }, dark: string, rim: string) {
    c.fillStyle = '#0c1410'; c.beginPath(); c.moveTo(h.x - 9, h.y + 9); c.lineTo(h.x - 9, h.y + 1); c.quadraticCurveTo(h.x, h.y - 11, h.x + 9, h.y + 1); c.lineTo(h.x + 9, h.y + 9); c.fill();
    c.fillStyle = dark; c.beginPath(); c.moveTo(h.x - 8, h.y + 8); c.lineTo(h.x - 8, h.y + 1.5); c.quadraticCurveTo(h.x, h.y - 9.5, h.x + 8, h.y + 1.5); c.lineTo(h.x + 8, h.y + 8); c.fill();
    c.fillStyle = rim; c.fillRect(h.x - 8, h.y + 6, 16, 1.5);
  }
  /** A coil of chain hanging at the belt. */
  private chainLoop(c: Ctx, h: { x: number; y: number }, t: number) {
    c.strokeStyle = '#0c1410'; c.lineWidth = 3.2;
    c.beginPath(); c.arc(h.x + 8, h.y + 27 + Math.sin(t * 3) * 0.4, 4, 0.4, Math.PI * 1.8); c.stroke();
    c.strokeStyle = '#c8ffd9'; c.lineWidth = 1.4; c.setLineDash([1.6, 1.4]);
    c.beginPath(); c.arc(h.x + 8, h.y + 27 + Math.sin(t * 3) * 0.4, 4, 0.4, Math.PI * 1.8); c.stroke(); c.setLineDash([]);
  }
  /** Long coat: tails behind the legs. `lean` mirrors which side is "behind" for the sheet's native direction. */
  private coat(c: Ctx, h: { x: number; y: number }, dark: string, rim: string, _v: number) {
    c.fillStyle = '#0b0a14'; c.beginPath(); c.moveTo(h.x + 2, h.y + 14); c.lineTo(h.x + 15, h.y + 41); c.lineTo(h.x + 3, h.y + 40); c.lineTo(h.x - 4, h.y + 20); c.fill();
    c.fillStyle = dark; c.beginPath(); c.moveTo(h.x + 3, h.y + 15); c.lineTo(h.x + 13, h.y + 39); c.lineTo(h.x + 4, h.y + 38.5); c.lineTo(h.x - 3, h.y + 20); c.fill();
    c.fillStyle = rim; c.fillRect(h.x + 3, h.y + 38.5, 10, 1.2);
  }
  private mask(c: Ctx, h: { x: number; y: number }, col: string) {
    c.fillStyle = '#0b0a14'; c.fillRect(h.x - 7, h.y + 6, 14, 5);
    c.fillStyle = col; c.fillRect(h.x - 6, h.y + 7, 12, 1.6);
  }
  private ponytail(c: Ctx, h: { x: number; y: number }, col: string, t: number) {
    const w = Math.sin(t * 5) * 1.2;
    c.fillStyle = '#0b0a14'; c.beginPath(); c.moveTo(h.x + 4, h.y + 1); c.quadraticCurveTo(h.x + 15 + w, h.y + 2, h.x + 14 + w, h.y + 14); c.lineTo(h.x + 10 + w, h.y + 9); c.quadraticCurveTo(h.x + 8, h.y + 5, h.x + 3, h.y + 5); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(h.x + 4.5, h.y + 2); c.quadraticCurveTo(h.x + 13 + w, h.y + 3, h.x + 12.5 + w, h.y + 11); c.lineTo(h.x + 10 + w, h.y + 8); c.quadraticCurveTo(h.x + 8, h.y + 5.5, h.x + 4, h.y + 5.5); c.fill();
  }
  /** The matched pair: same black cap, same long scarf, only the colour differs. */
  private twinKit(c: Ctx, h: { x: number; y: number }, col: string, t: number) {
    c.fillStyle = '#0b0a14'; c.beginPath(); c.moveTo(h.x - 9, h.y + 6); c.lineTo(h.x - 9, h.y + 1); c.quadraticCurveTo(h.x, h.y - 10, h.x + 9, h.y + 1); c.lineTo(h.x + 9, h.y + 6); c.fill();
    c.fillStyle = col; c.fillRect(h.x - 9, h.y + 4.5, 18, 2);
    const w = Math.sin(t * 6) * 1.6;
    c.fillStyle = '#0b0a14'; c.beginPath(); c.moveTo(h.x + 2, h.y + 11); c.lineTo(h.x + 20 + w, h.y + 14); c.lineTo(h.x + 17 + w, h.y + 21); c.lineTo(h.x + 1, h.y + 17); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(h.x + 3, h.y + 12); c.lineTo(h.x + 18.5 + w, h.y + 14.5); c.lineTo(h.x + 16 + w, h.y + 19.5); c.lineTo(h.x + 2.5, h.y + 16); c.fill();
    c.fillStyle = '#fff'; c.fillRect(h.x + 9, h.y + 13.5, 2, 4);
  }

  /** Bomber: goggles, a helmet, a bandolier of bombs, a sack on the back and, while winding up, a lit bomb held high. */
  private bomberKit(c: Ctx, h: { x: number; y: number }, p: FighterPose) {
    c.fillStyle = '#1a1008'; c.beginPath(); c.moveTo(h.x - 9, h.y + 8); c.lineTo(h.x - 9, h.y + 1); c.quadraticCurveTo(h.x, h.y - 11, h.x + 9, h.y + 1); c.lineTo(h.x + 9, h.y + 8); c.fill();
    c.fillStyle = '#ff8a1f'; c.fillRect(h.x - 9, h.y + 3.5, 18, 2);
    c.fillStyle = '#0b0a14'; c.fillRect(h.x - 8, h.y + 6, 12, 5); c.fillStyle = '#ffe6b8'; c.beginPath(); c.arc(h.x - 4, h.y + 8.5, 2.2, 0, 7); c.arc(h.x + 1, h.y + 8.5, 2.2, 0, 7); c.fill();
    // sack of bombs behind
    c.fillStyle = '#0b0a14'; c.beginPath(); c.ellipse(h.x + 13, h.y + 25, 8.5, 10, 0.2, 0, 7); c.fill();
    c.fillStyle = '#5a3412'; c.beginPath(); c.ellipse(h.x + 13, h.y + 25, 7, 8.5, 0.2, 0, 7); c.fill();
    c.fillStyle = '#ff8a1f'; c.fillRect(h.x + 9, h.y + 16, 8, 2.4);
    // bandolier
    c.strokeStyle = '#0b0a14'; c.lineWidth = 4.2; c.beginPath(); c.moveTo(h.x - 7, h.y + 14); c.lineTo(h.x + 8, h.y + 32); c.stroke();
    c.strokeStyle = '#8a5a2a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(h.x - 7, h.y + 14); c.lineTo(h.x + 8, h.y + 32); c.stroke();
    for (let i = 0; i < 3; i++) { const bx = h.x - 3 + i * 4.6, by = h.y + 19 + i * 5.6; c.fillStyle = '#0b0a14'; c.beginPath(); c.arc(bx, by, 3.4, 0, 7); c.fill(); c.fillStyle = '#ff8a1f'; c.fillRect(bx - 1, by - 5, 2, 2.4); }
    if (p.anim === 'warn' || p.anim === 'strike') {
      const up = p.anim === 'warn' ? p.progress : 1, bx = h.x - 12 - 3 * up, by = h.y - 9 - 6 * up;
      c.fillStyle = '#0b0a14'; c.beginPath(); c.arc(bx, by, 7.4, 0, 7); c.fill(); c.fillStyle = '#30283a'; c.beginPath(); c.arc(bx, by, 5.8, 0, 7); c.fill();
      c.fillStyle = '#ffd25a'; c.fillRect(bx - 1.4, by - 10, 2.8, 4);
      c.fillStyle = '#fff'; const fl = Math.floor(p.t * 12) % 2; c.fillRect(bx - 2 - fl, by - 13, 4 + fl * 2, 3);
    }
  }

  /** The Conductor: a peaked cap with a gold badge, a long navy coat with brass buttons, and a whistle. */
  private conductorKit(c: Ctx, h: { x: number; y: number }, p: FighterPose) {
    c.fillStyle = '#0b0d1e'; c.beginPath(); c.moveTo(h.x - 8, h.y + 6); c.lineTo(h.x - 8, h.y - 1); c.quadraticCurveTo(h.x, h.y - 9, h.x + 8, h.y - 1); c.lineTo(h.x + 8, h.y + 6); c.fill();
    c.fillStyle = '#1c2a6a'; c.fillRect(h.x - 7, h.y - 3, 14, 7);
    c.fillStyle = '#0b0d1e'; c.fillRect(h.x - 15, h.y + 3, 10, 3.2); // peak at the front
    c.fillStyle = '#ffd25a'; c.fillRect(h.x - 7, h.y + 2.5, 14, 1.8); c.beginPath(); c.arc(h.x - 1, h.y - 0.5, 2.2, 0, 7); c.fill();
    c.fillStyle = '#0b0d1e'; c.beginPath(); c.moveTo(h.x + 1, h.y + 14); c.lineTo(h.x + 17, h.y + 44); c.lineTo(h.x + 2, h.y + 43); c.lineTo(h.x - 6, h.y + 22); c.fill();
    c.fillStyle = '#243a9a'; c.beginPath(); c.moveTo(h.x + 2, h.y + 15); c.lineTo(h.x + 15, h.y + 42); c.lineTo(h.x + 3.5, h.y + 41.5); c.lineTo(h.x - 4.5, h.y + 22); c.fill();
    c.fillStyle = '#ffd25a'; c.fillRect(h.x + 3, h.y + 41, 12, 1.4);
    c.fillRect(h.x - 8, h.y + 11, 5, 2.4); // epaulette
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(h.x - 3, h.y + 17 + i * 5.5, 1.5, 0, 7); c.fill(); }
    void p;
  }

  /** The Conductor's shield: a big signal disc, red ring and white face. */
  private signalDisc(c: Ctx, h: { x: number; y: number }, p: FighterPose) {
    const off = p.shield === 'off', cx = h.x - (off ? 20 : 22), cy = h.y + (off ? 40 : 26), r = 17;
    c.save(); c.translate(cx, cy); if (off) c.rotate(-1.0);
    c.fillStyle = '#0b0d1e'; c.fillRect(-1.6, 6, 3.2, 26); // pole
    c.beginPath(); c.arc(0, 0, r + 1.8, 0, 7); c.fill();
    c.fillStyle = off ? '#6b2a30' : '#e03a46'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
    c.fillStyle = off ? '#8a8fa8' : '#f5f7ff'; c.beginPath(); c.arc(0, 0, r - 4.2, 0, 7); c.fill();
    c.fillStyle = '#0b0d1e'; c.fillRect(-r + 6, -1.6, 2 * r - 12, 3.2);
    if (p.shield === 'block') { c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.beginPath(); c.arc(0, 0, r + 4, 0, 7); c.stroke(); }
    c.restore();
  }

  /**
   * Shield Cop: the armoured robot from Warped City 2 (idle and run frames), with its gun hidden behind a drawn riot shield and a helmet light.
   * It has no attack frames, so warn, strike, hurt and the rest are the idle and run frames leaned, shaken or tilted.
   */
  private drawCop(c: Ctx, p: FighterPose) {
    const tr = this.stage.train, scale = 1.9;
    const run = p.anim === 'run' || p.anim === 'strike';
    const frames = run ? tr.copRun : tr.copIdle, whites = run ? tr.copRunW : tr.copIdleW;
    const f = run ? Math.floor(p.t / (p.anim === 'strike' ? 0.04 : 0.07)) % frames.length : Math.floor(p.t / 0.25) % frames.length;
    c.save(); c.imageSmoothingEnabled = false;
    c.globalAlpha = p.alpha * (p.anim === 'dead' ? Math.max(0, 1 - p.t * 1.6) : 1);
    c.fillStyle = 'rgba(0,0,0,0.38)'; c.beginPath(); c.ellipse(p.x, p.y, 34, 4.5, 0, 0, 7); c.fill();
    let lean = 0, dx = 0;
    if (p.anim === 'warn') { lean = -0.12 * Math.min(1, p.progress * 2); dx = Math.sin(p.t * 55) * 1.5 * p.progress; }
    else if (p.anim === 'strike') lean = 0.2;
    else if (p.anim === 'hurt') lean = -0.25;
    else if (p.anim === 'stun') dx = Math.sin(p.t * 8) * 1.5;
    else if (p.anim === 'air') lean = -p.t * 9 * p.facing;
    else if (p.anim === 'dead') lean = Math.PI / 2 * Math.min(1, p.t * 5);
    c.translate(p.x + dx, p.y);
    if (lean) { c.translate(0, -50); c.rotate(lean * p.facing); c.translate(0, 50); }
    c.scale(-p.facing * scale, scale); // the sheet faces left
    c.translate(-30, -63);
    c.drawImage(frames[f], 0, 0);
    if (p.flash > 0) { c.globalAlpha *= 0.85; c.drawImage(whites[f], 0, 0); c.globalAlpha = p.alpha; }
    // riot shield over the gun side
    const off = p.shield === 'off';
    c.save(); c.translate(13, 36);
    if (off) { c.translate(-1, 22); c.rotate(-1.15); c.translate(1, -22); }
    c.fillStyle = '#0b0d16'; c.beginPath(); c.roundRect(-9, -26, 17, 54, 4); c.fill();
    c.fillStyle = p.shield === 'block' ? '#e8f4ff' : off ? '#56627a' : '#8fb4e0'; c.beginPath(); c.roundRect(-7.5, -24.5, 14, 51, 3); c.fill();
    c.fillStyle = off ? '#38425a' : '#4d6f9c'; c.fillRect(-7.5, -24.5, 5, 51);
    c.fillStyle = '#0b0d16'; c.fillRect(-4, -16, 9, 5); c.fillStyle = off ? '#7a8aa6' : '#bfe3ff'; c.fillRect(-3, -15, 7, 3);
    c.fillStyle = '#ffd25a'; c.fillRect(-7.5, 4, 14, 2.4); c.fillRect(-7.5, 12, 14, 2.4);
    if (p.shield === 'block') { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.roundRect(-10.5, -28, 23, 60, 6); c.stroke(); }
    c.restore();
    // a red light on the helmet marks it as the one with the shield
    c.fillStyle = '#ff4a5a'; c.fillRect(27, 0, 6, 3);
    if (p.anim === 'stun') { c.fillStyle = '#ffe14a'; for (let i = 0; i < 3; i++) { const a = p.t * 6 + i * 2.1; c.fillRect(30 + Math.cos(a) * 9, -3 + Math.sin(a) * 2.5, 2.5, 2.5); } }
    c.restore();
  }

  private girlFrame(p: FighterPose): Sel {
    const pr = p.progress, t = p.t, A: Anim = p.anim;
    const idx = (n: number) => Math.min(n - 1, Math.floor(pr * n));
    switch (A) {
      case 'idle': return { sheet: 'idle', frame: Math.floor(t / 0.18) % 4 };
      case 'run': return { sheet: 'walk', frame: Math.floor(t / 0.07) % 10 };
      case 'jump': return { sheet: 'jump', frame: 1 };
      case 'fall': return { sheet: 'jump', frame: 2 };
      case 'burn': return { sheet: 'jump', frame: 3 };
      case 'dash': return { sheet: 'dive', frame: 3 };
      case 'slam': return { sheet: 'dive', frame: 4 };
      case 'hurt': return { sheet: 'hurt', frame: 0 };
      case 'stun': return { sheet: 'hurt', frame: 1, dx: Math.sin(t * 8) * 1.5 };
      case 'dead': return { sheet: 'hurt', frame: 1, rot: Math.PI / 2 * Math.min(1, t * 5) };
      case 'air': return { sheet: 'jump', frame: 3, rot: -p.t * 10 };
      case 'recover': return { sheet: 'idle', frame: 0 };
      case 'warn': return { sheet: 'kick', frame: 1 + Math.min(1, Math.floor(pr * 2)) };
      case 'strike': return { sheet: 'kick', frame: 3 + Math.min(1, Math.floor(pr * 2)) };
      case 'attack':
        if (p.move === 'kick') return { sheet: 'kick', frame: idx(5) };
        if (p.move === 'jab') return { sheet: 'jab', frame: idx(3) };
        return { sheet: 'punch', frame: idx(3) };
    }
  }

  private punkFrame(p: FighterPose): Sel {
    const t = p.t, pr = p.progress;
    switch (p.anim) {
      case 'idle': return { sheet: 'idle', frame: Math.floor(t / 0.2) % 4 };
      case 'run': return { sheet: 'walk', frame: Math.floor(t / 0.12) % 4 };
      case 'warn': return { sheet: 'punch', frame: pr < 0.5 ? 0 : 1 };
      case 'strike': return { sheet: 'punch', frame: 2, second: p.kind === 'wrestler' || p.kind === 'tuan' };
      case 'recover': return { sheet: 'idle', frame: 0, dx: -1 };
      case 'hurt': return { sheet: 'hurt', frame: t < 0.12 ? 0 : 1 };
      case 'stun': return { sheet: 'hurt', frame: 1, dx: Math.sin(t * 8) * 1.5 };
      case 'air': return { sheet: 'hurt', frame: 2, rot: -t * 9 };
      case 'dead': return { sheet: 'hurt', frame: 3 };
      default: return { sheet: 'idle', frame: 0 };
    }
  }
}

interface Sel { sheet: string; frame: number; dx?: number; rot?: number; second?: boolean }
