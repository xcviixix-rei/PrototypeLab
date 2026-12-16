// The HUD's other looks. "Limited palette" (GDD §11.6): the wood theme's sprites are repainted in the zone's
// palette and handed to CSS through the same custom properties the theme already uses; the flat colours
// follow in styles.css (body.limited).
import type { Palette } from '../data/palettes';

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

let want: Palette | null = null, clay = false;
/** Dresses the HUD in a palette or in clay, or back in the wood theme with null. */
export async function skinUi(pal: Palette | null, inClay = false) {
  if (inClay !== clay) {
    clay = inClay;
    document.body.classList.toggle('clay', clay);
    for (const [v, img] of clayParts()) { if (clay) document.body.style.setProperty(v, img); else document.body.style.removeProperty(v); }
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

let slabs: [string, string][] | null = null;
function clayParts(): [string, string][] {
  return slabs ??= [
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
