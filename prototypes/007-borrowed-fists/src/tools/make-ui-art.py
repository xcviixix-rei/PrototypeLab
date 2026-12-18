"""Cuts the interface pieces out of the CC0 packs in assets/incoming/ui. Usage: python tools/make-ui-art.py <incoming/ui> <out dir>"""
import sys, os, site
sys.path.append(site.getusersitepackages())
from PIL import Image, ImageEnhance
inc, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
neon = Image.open(inc + '/neon-ui/neon_ui_basic.png').convert('RGBA')
BG = (31, 31, 31, 255)
TEAL, DARK, MID, INK = (28, 184, 157, 255), (15, 38, 37, 255), (26, 55, 53, 255), (6, 17, 16, 255)
# line, fill, deep: the game's own navy and violet replace the pack's green-black fills
SKINS = {
  'teal': ((46, 214, 196, 255), (22, 20, 46, 255), (12, 10, 28, 255)),
  'gold': ((255, 210, 90, 255), (74, 46, 40, 255), (40, 22, 30, 255)),
  'red': ((255, 92, 116, 255), (58, 18, 42, 255), (32, 10, 28, 255)),
  'grey': ((92, 92, 122, 255), (24, 23, 38, 255), (14, 13, 24, 255)),
}
def skin(im, s):
    line, fill, deep = SKINS[s]; o = im.copy(); p = o.load()
    for y in range(o.height):
        for x in range(o.width):
            c = p[x, y]
            p[x, y] = {BG: (0, 0, 0, 0), (26, 26, 26, 255): (0, 0, 0, 90), (20, 20, 20, 255): (0, 0, 0, 120), TEAL: line, DARK: fill, MID: fill, INK: deep}.get(c, c)
    return o
def nine(box, cut, clean):
    """Shrinks a panel to its four corners plus one stretchable middle row and column (taken at `clean`)."""
    x0, y0, x1, y1 = box; l, t, r, b = cut; cx, cy = clean
    xs = [*range(x0, x0 + l), cx, *range(x1 - r, x1)]; ys = [*range(y0, y0 + t), cy, *range(y1 - b, y1)]
    o = Image.new('RGBA', (len(xs), len(ys)))
    for j, y in enumerate(ys):
        for i, x in enumerate(xs): o.putpixel((i, j), neon.getpixel((x, y)))
    return o
button = nine((74, 102, 122, 114), (5, 5, 5, 4), (80, 111))
panel = nine((14, 47, 75, 101), (4, 8, 3, 4), (30, 60))
for y in range(0, 5): panel.putpixel((3, y), panel.getpixel((2 if y in (0,) else 3, y)))
for n in SKINS:
    skin(button, n).save(f'{out}/btn-{n}.png'); skin(panel, n).save(f'{out}/panel-{n}.png')
med = Image.open(inc + '/medals/achievements_2.png').convert('RGBA')
for n, x, b, c in [('bronze', 240, 1.75, 1.35), ('silver', 296, 1.9, 0.5), ('gold', 352, 1.75, 1.35)]:
    m = med.crop((x, 120, x + 48, 168)); a = m.split()[3]
    m = ImageEnhance.Color(ImageEnhance.Brightness(m.convert('RGB')).enhance(b)).enhance(c).convert('RGBA'); m.putalpha(a)
    m.save(f'{out}/medal-{n}.png')
print(button.size, panel.size)
