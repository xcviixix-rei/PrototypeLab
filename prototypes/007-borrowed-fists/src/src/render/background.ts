import { GROUND, H, W } from '../data/tuning';
import type { CityImages, StageImages, TrainImages } from './sprites';

/** Back Alleys, drawn in code. Layers are painted once into cached canvases and scrolled with the camera. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export type LayerKind = 'sky' | 'far' | 'mid' | 'near';
/** Optional step run on every cached layer as it is built (the six-colour theme turns it into a small dithered picture, see `blit`). */
export type LayerPost = (cv: HTMLCanvasElement, kind: LayerKind) => HTMLCanvasElement;
let layerPost: LayerPost | null = null;
export function withLayerPost<T>(post: LayerPost | null, fn: () => T): T { const prev = layerPost; layerPost = post; try { return fn(); } finally { layerPost = prev; } }
/** `snap`: put layers on whole pixels of the small picture (2 game units), so a pattern fixed to the picture never swims while the camera moves. */
export const view = { snap: false };
const snapX = (x: number) => (view.snap ? Math.round(x / 2) * 2 : x);

function layer(w: number, kind: LayerKind, draw: (c: CanvasRenderingContext2D, w: number) => void): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = H;
  const c = cv.getContext('2d')!;
  draw(c, cv.width);
  return layerPost ? layerPost(cv, kind) : cv;
}
/** Draw a cached layer; a layer made smaller by the post step is drawn back at game size (`k` = its scale). */
function blit(c: CanvasRenderingContext2D, cv: HTMLCanvasElement, x: number, y = 0) {
  const k = (cv as HTMLCanvasElement & { k?: number }).k ?? 1;
  c.drawImage(cv, snapX(x), y, cv.width * k, cv.height * k);
}

export interface Background { draw(c: CanvasRenderingContext2D, camX: number, time: number): void }

/** Tile boxes in tileset.png (x0, y0, w, h), measured from the CC0 Streets of Fight tileset. The graffiti tile is left out on purpose. */
const WALL: Record<string, [number, number, number, number]> = {
  brick: [64, 112, 48, 96], pipe: [128, 112, 48, 96], win: [192, 112, 48, 96], door: [256, 112, 48, 96], edge: [320, 112, 32, 96], pillar: [368, 112, 32, 96],
  rail: [416, 112, 32, 96], garage: [176, 224, 112, 96], shutter: [304, 224, 112, 96], pizza: [0, 0, 224, 96], neon: [288, 0, 224, 96],
};
export const PAVEMENT: [number, number, number, number] = [48, 224, 112, 144];

export function makeAlley(levelW: number, stage: StageImages | null = null): Background {
  const span = (f: number) => W + (levelW - W) * f;
  const sky = layer(W, 'sky', (c) => {
    const g = c.createLinearGradient(0, 0, 0, GROUND);
    g.addColorStop(0, '#080a18'); g.addColorStop(0.55, '#1f1a3c'); g.addColorStop(1, '#4a2f55');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const r = rng(7);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 70; i++) { c.globalAlpha = 0.25 + r() * 0.6; c.fillRect(r() * W, r() * 230, 1.6, 1.6); }
    c.globalAlpha = 1;
    const mg = c.createRadialGradient(780, 92, 8, 780, 92, 120);
    mg.addColorStop(0, 'rgba(255,240,200,0.5)'); mg.addColorStop(1, 'rgba(255,240,200,0)');
    c.fillStyle = mg; c.fillRect(640, 0, 280, 240);
    c.fillStyle = '#fff2cf'; c.beginPath(); c.arc(780, 92, 26, 0, 7); c.fill();
    c.fillStyle = 'rgba(160,140,170,0.35)'; c.beginPath(); c.arc(772, 86, 7, 0, 7); c.arc(790, 102, 5, 0, 7); c.fill();
  });
  const far = layer(span(0.18), 'far', (c, w) => {
    const r = rng(21); let x = -20;
    while (x < w) {
      const bw = 50 + r() * 80, bh = 120 + r() * 150;
      c.fillStyle = '#17142e'; c.fillRect(x, GROUND - bh, bw, bh);
      c.fillStyle = 'rgba(255,205,120,0.5)';
      for (let k = 0; k < 6; k++) if (r() > 0.55) c.fillRect(x + 6 + r() * (bw - 16), GROUND - bh + 10 + r() * (bh - 30), 4, 5);
      if (r() > 0.7) { c.fillStyle = '#17142e'; c.fillRect(x + bw / 2, GROUND - bh - 24, 2, 24); }
      x += bw + 4 + r() * 10;
    }
  });
  const mid = layer(span(0.42), 'mid', (c, w) => {
    const r = rng(55); let x = -30;
    while (x < w) {
      const bw = 90 + r() * 110, bh = 190 + r() * 120;
      c.fillStyle = '#231e40'; c.fillRect(x, GROUND - bh, bw, bh);
      c.fillStyle = '#2d2750'; c.fillRect(x, GROUND - bh, bw, 5);
      for (let wy = GROUND - bh + 18; wy < GROUND - 24; wy += 30) for (let wx = x + 12; wx < x + bw - 18; wx += 26) {
        const lit = r() > 0.6;
        c.fillStyle = lit ? 'rgba(255,196,110,0.75)' : 'rgba(10,10,24,0.7)'; c.fillRect(wx, wy, 13, 17);
        if (lit && r() > 0.5) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(wx + 6, wy, 1.5, 17); }
      }
      if (r() > 0.55) {
        const col = r() > 0.5 ? '#ff4fa3' : '#37d6ff', sx = x + 10 + r() * (bw - 50), sy = GROUND - bh + 60 + r() * 80;
        const g = c.createRadialGradient(sx + 16, sy + 8, 2, sx + 16, sy + 8, 46); g.addColorStop(0, col + '88'); g.addColorStop(1, col + '00');
        c.fillStyle = g; c.fillRect(sx - 30, sy - 38, 90, 92);
        c.fillStyle = col; c.fillRect(sx, sy, 32, 6); c.fillRect(sx + 24, sy, 6, 20);
      }
      x += bw + 6 + r() * 14;
    }
  });
  const near = layer(levelW, 'near', (c, w) => {
    const r = rng(99);
    if (stage) { tiledWall(c, w, stage, r); return; }
    // brick wall
    c.fillStyle = '#3a2830'; c.fillRect(0, 120, w, GROUND - 120);
    for (let y = 120, row = 0; y < GROUND; y += 14, row++) {
      for (let x = -((row % 2) * 22); x < w; x += 44) {
        const v = r(); c.fillStyle = v > 0.7 ? '#43303a' : v < 0.25 ? '#33232b' : '#3a2830'; c.fillRect(x + 1, y + 1, 42, 12);
      }
    }
    const shade = c.createLinearGradient(0, 120, 0, GROUND); shade.addColorStop(0, 'rgba(8,6,20,0.55)'); shade.addColorStop(0.5, 'rgba(8,6,20,0)'); shade.addColorStop(1, 'rgba(8,6,20,0.25)');
    c.fillStyle = shade; c.fillRect(0, 120, w, GROUND - 120);
    c.fillStyle = '#251a22'; c.fillRect(0, 112, w, 10); // roof edge
    for (let x = 90; x < w - 60; x += 250 + r() * 120) {
      // barred window
      c.fillStyle = '#0c0b16'; c.fillRect(x, 190, 56, 70); c.fillStyle = 'rgba(255,196,110,0.25)'; c.fillRect(x + 2, 192, 52, 66);
      c.fillStyle = '#1a1420'; for (let b = 0; b < 4; b++) c.fillRect(x + 8 + b * 13, 190, 3, 70);
      // pipe
      if (r() > 0.4) { c.fillStyle = '#5a5666'; c.fillRect(x + 90, 118, 9, GROUND - 118); c.fillStyle = '#7b778a'; c.fillRect(x + 92, 118, 2.5, GROUND - 118); }
    }
    for (let x = 220; x < w - 100; x += 380 + r() * 160) {
      // poster
      c.save(); c.translate(x, 250 + r() * 40); c.rotate((r() - 0.5) * 0.12);
      c.fillStyle = r() > 0.5 ? '#e8d9a8' : '#c9e4d6'; c.fillRect(0, 0, 46, 64); c.fillStyle = '#c94b4b'; c.fillRect(6, 8, 34, 14); c.fillStyle = '#2b2b3a'; c.fillRect(8, 30, 30, 3); c.fillRect(8, 38, 24, 3); c.fillRect(8, 46, 28, 3);
      c.restore();
    }
    // lamps with glow
    for (let x = 330; x < w; x += 560) {
      c.fillStyle = '#15121c'; c.fillRect(x - 2, 128, 4, 22); c.fillRect(x - 14, 148, 28, 6);
      const g = c.createRadialGradient(x, 156, 3, x, 230, 150); g.addColorStop(0, 'rgba(255,214,140,0.55)'); g.addColorStop(1, 'rgba(255,214,140,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(x - 10, 154); c.lineTo(x + 10, 154); c.lineTo(x + 130, GROUND); c.lineTo(x - 130, GROUND); c.fill();
      c.fillStyle = '#ffe3a8'; c.fillRect(x - 10, 153, 20, 4);
    }
    // fire escape zigzag
    for (let x = 540; x < w - 200; x += 700) {
      c.strokeStyle = '#161320'; c.lineWidth = 4;
      for (let k = 0; k < 3; k++) { const y = 175 + k * 80; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 120, y); c.stroke(); c.beginPath(); c.moveTo(x + 120, y); c.lineTo(x, y + 80); c.stroke(); }
    }
    // street clutter in front of the wall
    const drawCrate = (x: number, y: number, s: number) => { c.fillStyle = '#1c1520'; c.fillRect(x - 1, y - s - 1, s + 2, s + 2); c.fillStyle = '#6b4a2e'; c.fillRect(x, y - s, s, s); c.strokeStyle = '#4a3220'; c.lineWidth = 2; c.strokeRect(x + 2, y - s + 2, s - 4, s - 4); c.beginPath(); c.moveTo(x + 2, y - s + 2); c.lineTo(x + s - 2, y - 2); c.stroke(); };
    for (let x = 150; x < w - 100; x += 300 + r() * 220) {
      const k = r();
      if (k < 0.4) { c.fillStyle = '#1c1520'; c.fillRect(x - 1, GROUND - 53, 88, 54); c.fillStyle = '#2f5d4a'; c.fillRect(x, GROUND - 52, 86, 52); c.fillStyle = '#244a3a'; c.fillRect(x - 3, GROUND - 58, 92, 8); c.fillStyle = '#1b3a2d'; c.fillRect(x + 6, GROUND - 38, 74, 3); }
      else if (k < 0.75) { drawCrate(x, GROUND, 34); drawCrate(x + 34, GROUND, 28); drawCrate(x + 8, GROUND - 34, 26); }
      else { c.fillStyle = '#1c1520'; c.beginPath(); c.ellipse(x + 20, GROUND - 28, 21, 30, 0, 0, 7); c.fill(); c.fillStyle = '#7a3a2c'; c.fillRect(x + 1, GROUND - 56, 38, 56); c.fillStyle = '#4b261c'; c.fillRect(x + 1, GROUND - 40, 38, 4); c.fillRect(x + 1, GROUND - 18, 38, 4); }
    }
  });

  return {
    draw(c, camX, time) {
      blit(c, sky, 0);
      blit(c, far, -camX * 0.18);
      blit(c, mid, -camX * 0.42);
      blit(c, near, -camX);
      // a little steam from the street
      c.fillStyle = 'rgba(200,190,220,0.05)';
      for (let i = 0; i < 4; i++) { const x = (((i * 337 + time * 8) % (levelW + 200)) - camX) - 100; c.beginPath(); c.ellipse(x, GROUND - 40 - i * 18, 90, 22, 0, 0, 7); c.fill(); }
    },
  };
}

/** The building front: pack tiles at 2x, bottom-aligned just above the pavement, then darkened so the fighters stand out. */
function tiledWall(c: CanvasRenderingContext2D, w: number, st: StageImages, r: () => number) {
  c.imageSmoothingEnabled = false;
  const base = GROUND - 30, S = 2;
  const pick = (): string => {
    const v = r();
    return v < 0.3 ? 'brick' : v < 0.42 ? 'pipe' : v < 0.56 ? 'win' : v < 0.66 ? 'door' : v < 0.76 ? 'garage' : v < 0.84 ? 'shutter' : v < 0.9 ? 'pizza' : v < 0.95 ? 'neon' : 'pillar';
  };
  c.fillStyle = '#1d141c'; c.fillRect(0, base - 96 * S - 6, w, 96 * S + 40);
  let x = -20, prev = '';
  while (x < w) {
    let k = pick(); if (k === prev && k !== 'brick') k = 'brick';
    const [sx, sy, sw, sh] = WALL[k];
    c.drawImage(st.tileset, sx, sy, sw, sh, x, base - sh * S, sw * S, sh * S);
    x += sw * S; prev = k;
  }
  // parapet
  c.fillStyle = '#120d14'; c.fillRect(0, base - 96 * S - 8, w, 8);
  // street furniture in front of the wall
  for (let px = 260; px < w - 80; px += 380 + r() * 260) {
    const img = r() > 0.5 ? st.barrel : st.hydrant;
    c.drawImage(img, px, GROUND - 6 - img.height * S, img.width * S, img.height * S);
  }
  // lamps with a warm glow
  for (let lx = 330; lx < w; lx += 560) {
    c.fillStyle = '#15121c'; c.fillRect(lx - 2, base - 150, 4, 24); c.fillRect(lx - 14, base - 128, 28, 6);
    const g = c.createRadialGradient(lx, base - 120, 3, lx, base - 40, 150); g.addColorStop(0, 'rgba(255,214,140,0.45)'); g.addColorStop(1, 'rgba(255,214,140,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(lx - 10, base - 124); c.lineTo(lx + 10, base - 124); c.lineTo(lx + 130, GROUND); c.lineTo(lx - 130, GROUND); c.fill();
    c.fillStyle = '#ffe3a8'; c.fillRect(lx - 10, base - 127, 20, 4);
  }
  c.fillStyle = 'rgba(8,6,22,0.42)'; c.fillRect(0, 0, w, H); // keep it darker than the fighters
}

/** Rooftops: Warped City 2 (CC0) back, middle and front skylines at three scroll speeds, darkened so fighters stay the brightest thing. Plain gradients if the images are missing. */
export function makeRooftops(levelW: number, city: CityImages | null): Background {
  const span = (f: number) => W + (levelW - W) * f;
  const sky = layer(W, 'sky', (c) => {
    const g = c.createLinearGradient(0, 0, 0, GROUND); g.addColorStop(0, '#12062a'); g.addColorStop(1, '#3a0e44'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (!city) return;
    c.imageSmoothingEnabled = false;
    const sc = 3.2, w = 96 * sc, h = 160 * sc;
    for (let x = 0; x < W; x += w) c.drawImage(city.back2, x, GROUND - h + 90, w, h);
    c.fillStyle = 'rgba(8,2,22,0.34)'; c.fillRect(0, 0, W, H);
  });
  const far = layer(span(0.2), 'far', (c, w) => {
    if (!city) return;
    c.imageSmoothingEnabled = false;
    const sc = 2.6, bw = 144 * sc, bh = 160 * sc;
    for (let x = 0; x < w; x += bw) c.drawImage(city.mid2, x, GROUND + 40 - bh, bw, bh);
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(8,2,22,0.32)'; c.fillRect(0, 0, w, H); c.globalCompositeOperation = 'source-over';
  });
  const near = layer(span(0.45), 'mid', (c, w) => {
    if (!city) return;
    c.imageSmoothingEnabled = false;
    const sc = 2.6, bw = 272 * sc, bh = 160 * sc;
    for (let x = 0; x < w; x += bw) c.drawImage(city.front2, x, GROUND + 90 - bh, bw, bh);
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(6,2,18,0.45)'; c.fillRect(0, 0, w, H); c.globalCompositeOperation = 'source-over';
    // neon signs on poles between the near buildings: still, with a soft glow
    const r = rng(31);
    for (let x = 150, i = 0; x < w - 60; x += 300 + r() * 130, i++) {
      const im = city.signs[i % city.signs.length], s = 1.6, sw = im.width * s, sh = im.height * s, y = 165 + r() * 50;
      c.fillStyle = '#120a20'; c.fillRect(x + sw / 2 - 3, y + sh - 4, 6, GROUND - y);
      const g = c.createRadialGradient(x + sw / 2, y + sh / 2, 6, x + sw / 2, y + sh / 2, 100); g.addColorStop(0, i % 2 ? 'rgba(255,50,90,0.28)' : 'rgba(50,220,255,0.24)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(x + sw / 2 - 100, y + sh / 2 - 100, 200, 200);
      c.globalAlpha = 0.8; c.drawImage(im, x, y, sw, sh); c.globalAlpha = 1;
    }
  });
  return {
    draw(c, camX, time) {
      blit(c, sky, 0);
      blit(c, far, -camX * 0.2);
      blit(c, near, -camX * 0.45);
      c.fillStyle = 'rgba(255,170,190,0.04)';
      for (let i = 0; i < 3; i++) { const x = (((i * 411 + time * 10) % (levelW + 300)) - camX) - 150; c.beginPath(); c.ellipse(x, GROUND - 30 - i * 24, 110, 18, 0, 0, 7); c.fill(); }
    },
  };
}

/**
 * Night Train: the parallax city (recoloured, see sprites.ts) scrolling past fast, on top of the camera's own parallax.
 * `motion` 0 (reduced motion) stops the scenery's own scrolling; the camera still moves it a little.
 * 'inside' puts a carriage wall with windows in front, so the city races past the glass.
 */
export function makeTrain(levelW: number, tr: TrainImages | null, look: 'roof' | 'inside'): Background & { motion: number } {
  const S = 4, tw = 160 * S;
  // [layer index, camera factor, own speed px/s, y of the tile's top]
  const spec: [number, number, number, number][] = [[1, 0.06, 26, -50], [2, 0.12, 80, -50], [3, 0.22, 190, -40], [4, 0.3, 340, -156], [5, 0.4, 620, -150]];
  const wall = look === 'inside' ? layer(levelW, 'near', (c, w) => {
    const g = c.createLinearGradient(0, 0, 0, GROUND); g.addColorStop(0, '#0d1230'); g.addColorStop(1, '#172052');
    c.fillStyle = g; c.fillRect(0, 0, w, H);
    c.fillStyle = 'rgba(120,150,255,0.07)'; for (let y = 70; y < GROUND; y += 38) c.fillRect(0, y, w, 2);
    // windows: transparent holes, one every 380 px
    for (let x = 60; x < w; x += 380) {
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.beginPath(); c.roundRect(x, 96, 290, 190, 18); c.fill();
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = '#0a0d22'; c.lineWidth = 9; c.beginPath(); c.roundRect(x, 96, 290, 190, 18); c.stroke();
      c.strokeStyle = '#5a6cc0'; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 5, 101, 280, 180, 14); c.stroke();
      c.fillStyle = '#0a0d22'; c.fillRect(x + 143, 96, 5, 190);
    }
    // ceiling girder and lamps
    c.fillStyle = '#080b20'; c.fillRect(0, 0, w, 54);
    c.fillStyle = '#2a3a86'; c.fillRect(0, 50, w, 4);
    for (let x = 140; x < w; x += 380) {
      const gl = c.createRadialGradient(x, 58, 3, x, 120, 180); gl.addColorStop(0, 'rgba(160,190,255,0.35)'); gl.addColorStop(1, 'rgba(160,190,255,0)');
      c.fillStyle = gl; c.fillRect(x - 180, 40, 360, 300);
      c.fillStyle = '#dfe9ff'; c.fillRect(x - 28, 54, 56, 5);
    }
    // posts between windows
    for (let x = 390; x < w; x += 380) { c.fillStyle = '#080b20'; c.fillRect(x - 7, 54, 14, GROUND - 54); c.fillStyle = '#2a3a86'; c.fillRect(x - 7, 54, 3, GROUND - 54); }
    if (tr) { // the pack's girder tiles as a beam along the ceiling
      c.imageSmoothingEnabled = false; c.globalAlpha = 0.8;
      for (let x = 0; x < w; x += 160) c.drawImage(tr.tileset, 0, 16, 160, 28, x, 22, 160, 28);
      c.globalAlpha = 1;
    }
  }) : null;
  return {
    motion: 1,
    draw(c, camX, time) {
      const t = time * this.motion;
      const sg = c.createLinearGradient(0, 0, 0, GROUND); sg.addColorStop(0, '#070a1c'); sg.addColorStop(1, '#1a1a46');
      c.fillStyle = sg; c.fillRect(0, 0, W, H);
      if (tr) {
        c.imageSmoothingEnabled = false;
        c.globalAlpha = 0.9; c.drawImage(tr.layers[0], 0, -90, 960, 864); c.globalAlpha = 1;
        for (const [li, f, sp, y0] of spec) {
          const off = snapX(((camX * f + t * sp) % tw + tw) % tw);
          for (let x = -off; x < W; x += tw) c.drawImage(tr.layers[li], 0, 0, 160, 144, x, y0, tw, 144 * S);
        }
      }
      if (wall) blit(c, wall, -camX);
    },
  };
}
