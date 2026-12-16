// The HUD in the "Limited palette" art style (GDD §11.6): the wood theme's sprites are repainted in the zone's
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

let want: Palette | null = null;
/** Dresses the HUD in a palette, or back in the wood theme with null. */
export async function skinUi(pal: Palette | null) {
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
