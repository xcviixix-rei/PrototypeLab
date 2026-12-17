// The HUD's other looks. "Limited palette" (GDD §11.6): the wood theme's sprites are repainted in the zone's
// palette and handed to CSS through the same custom properties the theme already uses; the flat colours
// follow in styles.css (body.limited).
import type { ArtStyle, Palette } from '../data/palettes';

const BASE = import.meta.env.BASE_URL + 'art/na/ui/';

/** CSS custom property, sprite file, and what follows the image in the property's value. */
const PARTS: [string, string, string][] = [
  ['--frame', 'nine_path_panel', ' 5 / 15px stretch'],
  ['--frame-s', 'nine_path_panel', ' 5 / 10px stretch'],
  ['--btn', 'button_normal', ' 2 fill / 6px stretch'],
  ['--btn-h', 'button_hover', ' 2 fill / 6px stretch'],
  ['--btn-p', 'button_pressed', ' 2 fill / 6px stretch'],
  ['--btn-d', 'button_disabled', ' 2 fill / 6px stretch'],
  ['--grab', 'h_slidder_grabber', ''],
  ['--grab-h', 'h_slidder_grabber_hover', ''],
  ['--check', 'checked', ''],
  ['--uncheck', 'unchecked', ''],
  ['--arrow', 'arrow_down', ''],
];

/** The theme's colours and their role in a palette. */
const ROLE: Record<string, keyof Palette> = {
  ffad55: 'gold', f06733: 'red', f38c4c: 'red', '9b513c': 'ink', '131b1b': 'ink', '141b1b': 'ink', '46402e': 'deep',
  a3754e: 'water', '755b3e': 'deep', ffd09e: 'light', eecf9b: 'gold', c69f72: 'gold', '8d977f': 'water', '56634d': 'deep',
  ffffff: 'cream', f2eaf1: 'cream', '79b8ce': 'gold',
};

const sheets = new Map<string, Promise<HTMLImageElement>>();
const load = (f: string) => {
  let p = sheets.get(f);
  if (!p) { const im = new Image(); im.src = `${BASE}${f}.png`; sheets.set(f, p = im.decode().then(() => im)); }
  return p;
};

function repaint(im: HTMLImageElement, pal: Palette): string {
  const c = document.createElement('canvas');
  c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext('2d')!;
  x.drawImage(im, 0, 0);
  const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const role = ROLE[((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]).toString(16).padStart(6, '0')];
    if (!role || !d[i + 3]) continue;
    const n = parseInt(pal[role].slice(1), 16);
    d[i] = n >> 16; d[i + 1] = (n >> 8) & 255; d[i + 2] = n & 255;
  }
  x.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

/** The styles whose menus are painted slabs (body.clay and one class each), and the frames each one paints. */
const SLABS: Partial<Record<ArtStyle, () => [string, string][]>> = { clay: clayParts, toon: toonParts, felt: feltParts, brick: brickParts };
const painted = new Map<ArtStyle, [string, string][]>();
/** Retro 3D: the navy message boxes of old console games, through the palette skin. */
const RETRO: Palette = { ink: '#0a1030', deep: '#1a2766', water: '#3c519f', leaf: '#93a7e2', light: '#c9d5fa', cream: '#ffffff', red: '#e04a30', gold: '#ffd84a' };

let want: Palette | null = null, slabs: ArtStyle | null = null;
/** Dresses the HUD to match the art style: a palette, painted slabs, or the wood theme. */
export async function skinUi(pal: Palette | null, art: ArtStyle) {
  if (art === 'retro') pal = RETRO;
  const next = SLABS[art] ? art : null;
  if (next !== slabs) {
    const css = document.body.style;
    if (slabs) { document.body.classList.remove('clay', slabs); for (const [v] of painted.get(slabs)!) css.removeProperty(v); }
    slabs = next;
    if (next) {
      let p = painted.get(next); if (!p) painted.set(next, p = SLABS[next]!());
      document.body.classList.add('clay', next); for (const [v, img] of p) css.setProperty(v, img);
    }
    want = null;
  }
  if (pal === want) return;
  want = pal;
  const css = document.body.style;
  if (!pal) {
    document.body.classList.remove('limited');
    for (const [v] of PARTS) css.removeProperty(v);
    return;
  }
  const ims = await Promise.all(PARTS.map(([, f]) => load(f)));
  if (want !== pal) return; // changed again while the sprites loaded
  for (const [k, c] of Object.entries(pal)) css.setProperty(`--p-${k}`, c);
  PARTS.forEach(([v, , rest], i) => css.setProperty(v, `url("${repaint(ims[i], pal)}")${rest}`));
  document.body.classList.add('limited');
}

// ------------------------------------------------------------------ Claymation: slabs of clay instead of planks

function clayParts(): [string, string][] {
  return [
    ['--frame', `url("${slab('#f3e6c6', '#8a5230')}") 34 fill / 17px stretch`], ['--frame-s', `url("${slab('#f7ecd2', '#8a5230')}") 34 fill / 12px stretch`],
    ['--btn', `url("${slab('#f7ecd2', '#8a5230')}") 34 fill / 12px stretch`], ['--btn-h', `url("${slab('#ffcb3a', '#8a5230')}") 34 fill / 12px stretch`],
    ['--btn-p', `url("${slab('#e8ac24', '#74421f')}") 34 fill / 12px stretch`], ['--btn-d', `url("${slab('#cdbf9f', '#9c8566')}") 34 fill / 12px stretch`],
  ];
}

/** A hand-cut slab with a darker rim, its thickness lit from the upper left, as a nine-patch picture. */
function slab(face: string, rim: string): string {
  const n = 120, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d')!;
  const shape = (m: number, r: number, seed: number) => {
    x.beginPath();
    for (let i = 0; i <= 120; i++) {
      // A rounded square walked by angle, its edge a little uneven.
      const a = (i / 120) * Math.PI * 2, k = 10 - r, u = Math.cos(a), v = Math.sin(a), d = Math.pow(Math.pow(Math.abs(u), k) + Math.pow(Math.abs(v), k), -1 / k);
      const w = (n / 2 - m) * d + Math.sin(a * 7 + seed) * 0.7 + Math.sin(a * 12 + seed * 2) * 0.5;
      x.lineTo(n / 2 + u * w, n / 2 + v * w);
    }
    x.closePath();
  };
  const lay = (m: number, r: number, col: string, seed: number) => {
    x.save(); shape(m, r, seed); x.fillStyle = col; x.fill(); x.clip();
    for (const [o, s, b] of [[3, 'rgba(255,255,255,.5)', 4], [-4, 'rgba(60,25,5,.38)', 5]] as const) { x.save(); x.shadowColor = s; x.shadowBlur = b; x.shadowOffsetX = x.shadowOffsetY = o; shape(m - 1, r, seed); x.lineWidth = 2; x.strokeStyle = s; x.stroke(); x.restore(); }
    x.restore();
  };
  lay(4, 3, rim, 1);
  x.save(); x.shadowColor = 'rgba(40,15,0,.55)'; x.shadowBlur = 5; x.shadowOffsetY = 2; shape(14, 3.4, 4); x.fillStyle = face; x.fill(); x.restore();
  lay(14, 3.4, face, 4);
  return c.toDataURL('image/png');
}

// ------------------------------------------------------------------ Cartoon sea, Felt and wool, Toy bricks

type Draw = (x: CanvasRenderingContext2D, face: string, n: number) => void;
/** A nine-patch set: one painter, a face colour for each part. The middle repeats, so a pattern with a 26-unit step stays whole. */
function parts(draw: Draw, c: { panel: string; small: string; btn: string; hot: string; down: string; off: string }, fit = 'stretch'): [string, string][] {
  const pic = (face: string) => { const n = 120, q = document.createElement('canvas'); q.width = q.height = n; draw(q.getContext('2d')!, face, n); return `url("${q.toDataURL('image/png')}") 34 fill`; };
  return [['--frame', `${pic(c.panel)} / 17px ${fit}`], ['--frame-s', `${pic(c.small)} / 12px ${fit}`], ['--btn', `${pic(c.btn)} / 12px ${fit}`], ['--btn-h', `${pic(c.hot)} / 12px ${fit}`], ['--btn-p', `${pic(c.down)} / 12px ${fit}`], ['--btn-d', `${pic(c.off)} / 12px ${fit}`]];
}
const box = (x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number, col: string) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fillStyle = col; x.fill(); };

/** Ink outline, thicker at the foot, and a shine along the top. */
function toonParts() {
  return parts((x, face, n) => { box(x, 3, 3, n - 6, n - 6, 30, '#122148'); box(x, 11, 11, n - 22, n - 30, 23, face); box(x, 20, 15, n - 40, 6, 3, 'rgba(255,255,255,.85)'); },
    { panel: '#fff6df', small: '#fff6df', btn: '#fff6df', hot: '#ffc91f', down: '#eda90c', off: '#cfd3dc' });
}
/** Oatmeal felt on a brown backing, sewn on with red thread. */
function feltParts() {
  return parts((x, face, n) => {
    let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const fur = (m: number, col: string) => { x.strokeStyle = col; x.lineWidth = 1.2; for (let i = 0; i < 520; i++) { const t = rnd() * 4, e = Math.floor(t), u = m + (t - e) * (n - m * 2), a = rnd() * 6.28, p = e === 0 ? [u, m] : e === 1 ? [n - m, u] : e === 2 ? [u, n - m] : [m, u]; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + Math.cos(a) * 4, p[1] + Math.sin(a) * 4); x.stroke(); } };
    box(x, 5, 5, n - 10, n - 10, 12, '#5a3420'); fur(6, '#5a3420'); box(x, 12, 12, n - 24, n - 24, 8, face); fur(13, face);
    for (let i = 0; i < 1500; i++) { const a = rnd() * 6.28, p = 14 + rnd() * (n - 28), q = 14 + rnd() * (n - 28); x.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,.2)' : 'rgba(90,60,30,.12)'; x.beginPath(); x.moveTo(p, q); x.lineTo(p + Math.cos(a) * 6, q + Math.sin(a) * 6); x.stroke(); }
    x.strokeStyle = '#c4472f'; x.lineWidth = 4.5; x.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const c = 21 + i * 26; for (const k of [21, n - 21]) { x.beginPath(); x.moveTo(c - 6.5 + 0, k); x.lineTo(c + 6.5, k); x.stroke(); x.beginPath(); x.moveTo(k, c - 6.5); x.lineTo(k, c + 6.5); x.stroke(); } }
  }, { panel: '#eee2c8', small: '#f1e7d0', btn: '#f1e7d0', hot: '#f2bd3c', down: '#d99f24', off: '#c9bda4' }, 'round');
}
/** A plate with a row of studs round a smooth tile. */
function brickParts() {
  const plate = (base: string): Draw => (x, face, n) => {
    box(x, 2, 2, n - 4, n - 4, 5, 'rgba(0,0,0,.45)'); box(x, 2, 2, n - 4, n - 8, 5, base); box(x, 2, 2, n - 4, 3, 2, 'rgba(255,255,255,.4)');
    for (let i = 0; i < 4; i++) for (const [a, b] of [[21 + i * 26, 15], [21 + i * 26, n - 19], [15, 21 + i * 26], [n - 15, 21 + i * 26]]) { x.beginPath(); x.arc(a + 1.5, b + 2.5, 8, 0, 7); x.fillStyle = 'rgba(0,0,0,.3)'; x.fill(); x.beginPath(); x.arc(a, b, 8, 0, 7); x.fillStyle = base; x.fill(); x.beginPath(); x.arc(a, b, 7, 3.3, 5.2); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 2; x.stroke(); }
    box(x, 26, 26, n - 52, n - 54, 3, face);
  };
  const big = parts(plate('#d42a1e'), { panel: '#f4f2ec', small: '#f4f2ec', btn: '#f4f2ec', hot: '#ffcf1c', down: '#e8ae10', off: '#c8c8c4' }, 'round');
  return big;
}
