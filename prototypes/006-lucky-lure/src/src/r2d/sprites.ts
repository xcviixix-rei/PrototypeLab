// Hand-pixelled props (GDD §11.1): bobber, gull, crate, bucket, buoys and other small things the
// Ninja Adventure pack (pack.ts) does not have. People now come from the pack.
// Grids are drawn without outlines; outline() adds the dark 1-pixel border afterwards.
import { grid, outline, shade, INK } from './pix';

/** Animation poses of the angler and crew; view.ts maps them onto the pack's character frames. */
export type Pose = 'idle' | 'hold' | 'hold2' | 'up' | 'up2' | 'slump' | 'wind' | 'scratch';

/** Crew ids that have their own pack character (see pack.ts CHAR_OF); others fall back to the nephew. */
const LOOKS = new Set(['angler', 'nephew', 'oldsalt', 'diver']);

// ------------------------------------------------------------------ small props

const mk = (rows: string[], pal: Record<string, string>, ol: string | null = INK) => {
  const g = grid(rows, pal);
  return ol ? outline(g, ol) : g;
};

export const SPR = {
  bobber: mk([
    '..k..',
    '.RRR.',
    'RRwRR',
    'WWWWW',
    '.WWW.',
  ], { k: '#2a2a2a', R: '#ff4a3a', w: '#ffb0a0', W: '#ffffff' }),
  bobberDip: mk([
    '..k..',
    '.RRR.',
    'RRwRR',
  ], { k: '#2a2a2a', R: '#ff4a3a', w: '#ffb0a0' }),
  gull: [
    mk([
      'WW.......WW',
      '.WWW...WWW.',
      '..WWWkWWW..',
      '....WOW....',
      '.....W.....',
    ], { W: '#ffffff', k: '#2a2a2a', O: '#ffb030' }, '#4a5a6a'),
    mk([
      '...........',
      '...........',
      'WWWWWkWWWWW',
      '.WW.WOW.WW.',
      '.....W.....',
    ], { W: '#ffffff', k: '#2a2a2a', O: '#ffb030' }, '#4a5a6a'),
  ],
  holder: mk([
    '.BB.',
    'BbbB',
    '.BB.',
    '.BB.',
  ], { B: '#8a5a30', b: '#5a3a1a' }),
  bucket: mk([
    'oooooo',
    'WWWWWW',
    'BWWWWB',
    'BBBBBB',
    '.BBBB.',
  ], { o: '#6a6a70', W: '#cfe8ff', B: '#4a90d0' }),
  tank: mk([
    'GGGGGGGGGGGG',
    'GwwwwwwwwwwG',
    'GwwwwwwwwwwG',
    'GwwwwwwwwwwG',
    'GwwwwwwwwwwG',
    'GssssssssssG',
    'BBBBBBBBBBBB',
  ], { G: '#bfe8f0', w: '#5ab8d8', s: '#e0c890', B: '#6a4a2a' }),
  lantern: mk([
    '.kk.',
    'kYYk',
    'YyyY',
    'kYYk',
  ], { k: '#3a3a40', Y: '#ffd040', y: '#fff8c0' }),
  buoyR: mk([
    '..k..',
    '.RRR.',
    'RWWWR',
    'RRRRR',
    '.RRR.',
  ], { k: '#3a3a3a', R: '#e8402a', W: '#ffffff' }),
  buoyY: mk([
    '..k..',
    '.YYY.',
    'YWWWY',
    'YYYYY',
    '.YYY.',
  ], { k: '#3a3a3a', Y: '#ffd23a', W: '#ffffff' }),
  lily: mk([
    '..GGGG..',
    '.GGgGGG.',
    'GGgGG...',
    'GGGgGGGG',
    '.GGGGGG.',
    '..GGGG..',
  ], { G: '#4aa84a', g: '#7ad06a' }, '#1e5a2a'),
  lilyFlower: mk([
    '.p.p.',
    'pPyPp',
    '.pPp.',
  ], { p: '#ffb0d0', P: '#ff7ab0', y: '#ffe060' }, '#8a3a5a'),
  reeds: mk([
    'B...B..',
    'B..BG.B',
    'G..G..G',
    'G.GG.GG',
    'GGG.GG.',
    'GGGGGG.',
  ], { G: '#5a9a3a', B: '#7a4a2a' }, '#24502a'),
  rock: mk([
    '..RRRR..',
    '.RrrRRRR',
    'RrRRRRRR',
    'RRRRRRRd',
    '.dddddd.',
  ], { R: '#9aa0a8', r: '#c8ccd2', d: '#6a7078' }),
  rockSmall: mk([
    '.RRR.',
    'RrRRR',
    '.ddd.',
  ], { R: '#9aa0a8', r: '#c8ccd2', d: '#6a7078' }),
  bush: mk([
    '..GGGG...',
    '.GgGGGGG.',
    'GgGGGGgGG',
    'GGGGGGGGG',
    '.dGGdGGd.',
  ], { G: '#4a9a3a', g: '#7ac85a', d: '#2e6a2a' }),
  flowers: mk([
    'r.y..',
    '.G.w.',
    'y.G.r',
  ], { r: '#ff5a6a', y: '#ffe04a', w: '#ffffff', G: '#3a8a3a' }, null),
  tuft: mk([
    'g.g',
    'ggg',
  ], { g: '#5aa840' }, null),
  tree: mk([
    '....GGGGG....',
    '..GGgGGGGGG..',
    '.GgggGGGGGGG.',
    'GGggGGGGGGdGG',
    'GGGGGGGGGGdGG',
    'GGGGGGGGGddGG',
    '.GGdGGGGdGGG.',
    '..GGGddGGGG..',
    '....GGGGG....',
    '.....TTT.....',
    '.....TTT.....',
  ], { G: '#3a8a3a', g: '#6ac04a', d: '#2a6a2a', T: '#7a4a2a' }),
  pine: mk([
    '....G....',
    '...GgG...',
    '..GgGGG..',
    '...GGG...',
    '..GgGGG..',
    '.GgGGGGG.',
    '..GGGGG..',
    '.GgGGGGG.',
    'GGGGGGGGG',
    '....T....',
    '....T....',
  ], { G: '#2a7a4a', g: '#4aa86a', T: '#6a4020' }),
  crate: mk([
    'BBBBBB',
    'BbBBbB',
    'BBbbBB',
    'BbBBbB',
    'BBBBBB',
  ], { B: '#b07a40', b: '#7a5028' }),
  coral: mk([
    'p.p..p',
    'pp.pp.',
    '.ppp.p',
    '..ppp.',
  ], { p: '#ff7a9a' }, '#8a2a4a'),
};

/** The wooden boat for the Sea and below (top view, bow up). */
export const BOAT = outline(grid([
  '.......WW.......',
  '......WBBW......',
  '.....WBbbBW.....',
  '....WBbbbbBW....',
  '...WBbbbbbbBW...',
  '..WBbbbbbbbbBW..',
  '..WBbbbbbbbbBW..',
  '.WBbbbbbbbbbbBW.',
  '.WBPPPPPPPPPPBW.',
  '.WBbbbbbbbbbbBW.',
  '.WBbbbbbbbbbbBW.',
  '.WBbbbbbbbbbbBW.',
  '.WBbbbbbbbbbbBW.',
  '.WBbbbbbbbbbbBW.',
  '.WBPPPPPPPPPPBW.',
  '.WBbbbbbbbbbbBW.',
  '..WBbbbbbbbbBW..',
  '..WBBBBBBBBBBW..',
  '...WWWWWWWWWW...',
], { W: '#d8a060', B: '#a0602a', b: '#c8854a', P: '#8a5228' }), '#3a1e0a');

export function crewLook(id: string): string { return LOOKS.has(id) ? id : 'nephew'; }
export { shade };
