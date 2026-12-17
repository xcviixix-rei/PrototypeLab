// Small line icons for shop rows: a glyph on a coloured badge per category.

const P = (d: string) => `<path d="${d}"/>`;
const C = (cx: number, cy: number, r: number) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;

const GLYPH: Record<string, string> = {
  spool: C(12, 12, 7) + C(12, 12, 2.5) + P('M5 9h14M5 15h14'),
  bucket: P('M5 8h14l-2 11H7z') + P('M7 8a5 4 0 0 1 10 0') + P('M9 13h6'),
  hook: P('M14 3v10a4 4 0 0 1-8 0v-2') + P('M6 11l-2 2') + C(14, 3, 1),
  ripple: C(12, 12, 2) + C(12, 12, 5.5) + C(12, 12, 9),
  cast: P('M4 19C6 9 13 5 20 5') + P('M16 3l4 2-2 4'),
  clover: C(9, 9, 3.2) + C(15, 9, 3.2) + C(9, 15, 3.2) + C(15, 15, 3.2) + P('M15 15l5 5'),
  flame: P('M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 3 3 3-1-3 0-6 0-8z'),
  lantern: P('M8 7h8v11H8z') + P('M10 4h4v3h-4z') + P('M8 21h8') + C(12, 12.5, 1.8),
  gauge: P('M4 16a8 8 0 0 1 16 0') + P('M12 16l4-5') + C(12, 16, 1.2),
  rod: P('M4 20L19 5') + P('M19 5v9') + C(19, 16, 1.6) + C(7, 17, 1.8),
  rodplus: P('M4 20L16 8') + P('M16 8v7') + P('M17 3v6M14 6h6'),
  worm: P('M5 16c2-4 4-4 6 0s4 4 6 0 3-5 3-5') + C(20, 11, 0.6),
  lure: P('M6 12c3-5 9-5 12 0-3 5-9 5-12 0z') + C(14, 12, 1.2) + P('M6 12l-3-2v4z'),
  compass: C(12, 12, 8.5) + P('M12 5v2M12 17v2M5 12h2M17 12h2') + P('M14.5 9.5L13 13l-3.5 1.5L11 11z'),
  book: P('M5 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H5z') + P('M19 5h-6v14h6z'),
  net: C(12, 12, 8) + P('M6 7l12 10M6 17L18 7M4 12h16M12 4v16'),
  bowl: P('M5 9h14a8 7 0 0 1-14 0z') + P('M9 13c2-2 4-2 6 0-2 2-4 2-6 0z') + P('M15 13l2-1v2z'),
  person: C(12, 7.5, 3) + P('M6 20c0-5 3-7 6-7s6 2 6 7') + P('M9 5h6'),
  stopwatch: C(12, 13.5, 7.5) + P('M12 13.5V9.5') + P('M10 3h4M12 3v3') + P('M18 6.5l1.5-1.5'),
  crank: C(12, 12, 6) + C(12, 12, 1.5) + P('M12 12l5 5') + C(18, 18, 1.8) + P('M12 6V3'),
  pot: P('M6 9h12l-1.5 10h-9z') + P('M7 9a5 3 0 0 1 10 0') + P('M8 13h8M8 16h8') + P('M12 3v3') + C(12, 3, 1),
  latch: P('M7 11V8a5 5 0 0 1 10 0v3') + P('M5 11h14v9H5z') + C(12, 15.5, 1.3),
  winch: C(12, 10, 5) + C(12, 10, 1.5) + P('M12 15v6') + P('M8 21h8') + P('M17 7l3-2'),
  star: P('M12 3l2.6 5.6 6 .7-4.5 4 1.3 6L12 16.4 6.6 19.3l1.3-6-4.5-4 6-.7z'),
};

const CAT: Record<string, { bg: string; glyph: string }> = {
  strongline: { bg: '#ffd27a', glyph: 'spool' },
  bitetime: { bg: '#ffb3a6', glyph: 'stopwatch' },
  reelstrength: { bg: '#d6c2ff', glyph: 'crank' },
  chum: { bg: '#c9e7a0', glyph: 'bucket' },
  sharphook: { bg: '#b9d8ff', glyph: 'hook' },
  wideripple: { bg: '#a6ece3', glyph: 'ripple' },
  longcast: { bg: '#ffc2a8', glyph: 'cast' },
  luckycharm: { bg: '#b8f0b0', glyph: 'clover' },
  streakcap: { bg: '#ffb08a', glyph: 'flame' },
  lantern: { bg: '#ffe48a', glyph: 'lantern' },
  pressurereel: { bg: '#c8b8ff', glyph: 'gauge' },
  trap: { bg: '#ffd27a', glyph: 'pot' },
  soaktime: { bg: '#ffb3a6', glyph: 'stopwatch' },
  biggerpots: { bg: '#c9e7a0', glyph: 'pot' },
  scentedpots: { bg: '#b8f0b0', glyph: 'clover' },
  winch: { bg: '#b9d8ff', glyph: 'winch' },
  almanac: { bg: '#e8c8ff', glyph: 'book' },
  net: { bg: '#a6ece3', glyph: 'net' },
  aquarium: { bg: '#a8dcff', glyph: 'bowl' },
};

/** Pixel-art icons: each glyph rasterized once to a 16×16 bitmap with hard edges (GDD §11.1). */
let pixel = false;
export function setIconPixel(on: boolean) { pixel = on; }
const pxCache = new Map<string, string>();
function pixelGlyph(name: string): string {
  let url = pxCache.get(name);
  if (url) return url;
  const N = 16;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const ctx = cv.getContext('2d')!;
  ctx.scale(N / 24, N / 24);
  ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ffffff';
  const src = GLYPH[name];
  for (const m of src.matchAll(/<path d="([^"]+)"\/>/g)) ctx.stroke(new Path2D(m[1]));
  for (const m of src.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"\/>/g)) {
    ctx.beginPath(); ctx.arc(+m[1], +m[2], +m[3], 0, Math.PI * 2); ctx.stroke();
  }
  const img = ctx.getImageData(0, 0, N, N);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > 90 ? 255 : 0;
  ctx.putImageData(img, 0, 0);
  // A sticker: the white glyph with a one-pixel dark outline, on an 18 × 18 canvas.
  const out = document.createElement('canvas');
  out.width = out.height = N + 2;
  const o = out.getContext('2d')!;
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2], [0, 0], [2, 2], [0, 2], [2, 0]]) o.drawImage(cv, dx, dy);
  o.globalCompositeOperation = 'source-in'; o.fillStyle = '#0d0f22'; o.fillRect(0, 0, N + 2, N + 2);
  o.globalCompositeOperation = 'source-over'; o.drawImage(cv, 1, 1);
  url = out.toDataURL('image/png');
  pxCache.set(name, url);
  return url;
}

/** Badge HTML for a shop entry id (upgrade, bait:x, rod:x, travel:x, trap, specials). */
export function itemIcon(id: string): string {
  const [kind] = id.split(':');
  const c = CAT[id] ?? (kind === 'bait' ? { bg: id === 'bait:worm' || id === 'bait:cricket' ? '#e8d0a8' : '#ffc6e0', glyph: id === 'bait:worm' || id === 'bait:cricket' ? 'worm' : 'lure' }
    : kind === 'rod' ? { bg: '#ffd9a0', glyph: 'rod' }
    : kind === 'travel' ? { bg: '#9fd0ff', glyph: 'compass' }
    : { bg: '#eee4c8', glyph: 'star' });
  if (pixel) return `<span class="ic" style="background:${c.bg}"><img class="pxi" src="${pixelGlyph(c.glyph)}" alt=""></span>`;
  return `<span class="ic" style="background:${c.bg}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${GLYPH[c.glyph]}</svg></span>`;
}
