// Hand-pixelled UI sprites (GDD §10.4): tiny bitmaps drawn from character grids and exposed to CSS as
// custom properties (--px-coin, --px-pearl), used by the pixel-art UI theme.

const COLORS: Record<string, string> = {
  o: '#12303a', // outline (ink)
  d: '#c07a10', g: '#ffc23a', l: '#fff3b0', // gold
  w: '#ffffff', p: '#e6dcff', v: '#b9a8e8', // pearl
  k: '#0d0f22',                               // tab icon outline
  r: '#e8483a', R: '#a82a24', y: '#ffd23a', Y: '#c8900e', b: '#5ab0ff', B: '#2a6ac8',
  n: '#b8844e', N: '#7a4a24', t: '#8ad46a', T: '#3a9a46', s: '#f0e0c0', S: '#c8a878', m: '#ff9ac0', M: '#c85a8a',
};

const SPRITES: Record<string, string[]> = {
  coin: [
    '..oooooo..',
    '.olllgggo.',
    'olggggggdo',
    'olgddddgdo',
    'oggdggdgdo',
    'oggdggdgdo',
    'oggddddgdo',
    'ogggggggdo',
    '.oddddddo.',
    '..oooooo..',
  ],
  pearl: [
    '..oooo..',
    '.owwwpo.',
    'owwwwppo',
    'owwwpppo',
    'owwppppo',
    'opppppvo',
    '.opppvo.',
    '..oooo..',
  ],
  // Bottom tab icons, 12 × 12.
  tab_shop: [
    '...kkkkkk...',
    '..kk....kk..',
    '..k......k..',
    'kkkkkkkkkkkk',
    'kyyyyyyyyyYk',
    'kyyyYYyyyyYk',
    'kyyYyyYyyyYk',
    'kyyyYyyyyyYk',
    'kyyyyYYyyyYk',
    'kyyyyyyyyyYk',
    'kYYYYYYYYYYk',
    'kkkkkkkkkkkk',
  ],
  tab_bait: [
    '............',
    '.......kkk..',
    '......kmmMk.',
    '.....kmmkMk.',
    '....kmmk.kk.',
    '...kmMk.....',
    '..kmmk......',
    '.kmMk..kkk..',
    '.kmmkkkmmMk.',
    '.kMmmmmmMk..',
    '..kkMMMMk...',
    '....kkkk....',
  ],
  tab_gear: [
    '..........kk',
    '.........knk',
    '........knk.',
    '.......knk..',
    '......knk...',
    '.....knk....',
    '..kkknk.....',
    '.kssknk.....',
    'ksSskk......',
    'kssSk.......',
    '.kkk........',
    '............',
  ],
  tab_log: [
    '.kkkkk.kkkk.',
    'kbbbbbkbbbbk',
    'kbwwwbkbwwbk',
    'kbbbbbkbbbbk',
    'kbwwbbkbwwbk',
    'kbbbbbkbbbbk',
    'kbwwwbkbbbbk',
    'kbbbbbkbwwbk',
    'kBbbbbkbbbBk',
    'kBBBBBkBBBBk',
    '.kkkkkkkkkk.',
    '............',
  ],
  tab_travel: [
    'kkkkkkkkkkkk',
    'ksssSssssssk',
    'ksbbSsrrrssk',
    'ksbbSsssrssk',
    'ksssSsssrssk',
    'kstsSsrrrssk',
    'kttsSsrsssSk',
    'ksttSsrsrsSk',
    'ksssSsssssSk',
    'kSSSSSSSSSSk',
    'kkkkkkkkkkkk',
    '............',
  ],
  tab_tree: [
    '.....kk.....',
    '....kmmk....',
    '...kmwmMk...',
    '..kmwmmmMk..',
    '..kmmmmmMk..',
    '.kmwmmmmmMk.',
    '.kmmmmmmmMk.',
    '.kmmmmmmMMk.',
    '..kMmmmMMk..',
    '...kMMMMk...',
    '....kkkk....',
    '............',
  ],
};

function draw(rows: string[]): string {
  const h = rows.length, w = rows[0].length;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === '.') return;
    ctx.fillStyle = COLORS[ch];
    ctx.fillRect(x, y, 1, 1);
  }));
  return cv.toDataURL('image/png');
}

export function installPixelSprites() {
  const root = document.documentElement.style;
  for (const [name, rows] of Object.entries(SPRITES)) root.setProperty(`--px-${name}`, `url("${draw(rows)}")`);
}
