/* art-core.js (with art-scene.js, art-moles.js, art-bots.js) - all Molehill Millionaire art, drawn with Canvas 2D in code (no image files). Global `ART`.
 * Needs util.js first (global `U`). Plain script, works from file://.
 * Look: a VIDEO ARCADE. The canvas is an upright arcade cabinet seen from the front: neon marquee on top, the CRT screen
 * (the playfield) in a dark glass bezel, a control panel with joystick + buttons + coin door below, in a dark arcade.
 * Moles, the King and the Whack-Bots are PIXEL-ART sprites (small logical grids, dark pixel outline, neon rim pixels,
 * scaled up with nearest-neighbour into cached canvases). Holes are glowing neon rings on the screen.
 * Fonts (loaded by the page from Google Fonts, optional): "Press Start 2P" (all in-canvas text), Monoton (marquee only).
 *
 * ===== API (unchanged names) =====
 *  ART.init({ dpr, holeR })     build/refresh sprite caches. dpr = devicePixelRatio. holeR (extra, default 56) = the
 *                               hole radius in CSS px you expect, so sprites are rendered at about 1:1 pixels.
 *                               Safe to call again on resize / DPR change (drops and rebuilds every cache).
 *  ART.MOLE_TYPES               12 type ids.
 *  ART.drawBackdrop(ctx,w,h,{timeOfDay, t?, reduceMotion?})
 *                               the whole arcade: dark room with neon wall glow and neighbouring cabinets' screen light,
 *                               the cabinet (side art, bevels), the Monoton marquee, the CRT bezel, the dark playfield
 *                               (grid, stars, score-line border, ship rail) and the control panel. Static part cached per
 *                               (w,h,dpr). timeOfDay (0..1, the run clock) only warms/intensifies the neon a little.
 *  ART.drawAmbient(ctx,w,h,t,{reduceMotion})   chasing marquee lights, the neon glow layer, the scrolling grid, the lit
 *                               panel buttons / joystick (see panelPress) and the blinking INSERT COIN slot.
 *                               Reads ART.fxState = { frenzy, closing, lucky, press } (0..1) which FX keeps up to date:
 *                               frenzy makes the lights chase fast, closing (game over) switches the neon off.
 *  ART.panelPress()             (NEW) call on every hand tap: lights one control-panel button + tilts the joystick for ~0.25 s.
 *  ART.layoutLawn(w,h,cols,rows,{gnomes?})  -> { holes:[{i,col,row,x,y}], r, cell, king:{x,y,r}, fenceY (top of the playfield),
 *                               railY (ship rail), gnomeSize (= botSize), seats(n):[{x,y,size,row}] (slots fill from the
 *                               middle outwards; call seats(cap) once and use the first k; draw in ascending y),
 *                               lawn:{x,y,w,h} (= the hole grid), screen:{x,y,w,h,r} (NEW: the CRT screen rect; every hole, the
 *                               King and every bot sit inside it), cab:{x,w} (NEW) }
 *  ART.drawHoleBack(ctx,x,y,r,{glow, rage})   ART.drawHoleFront(ctx,x,y,r)   (draw: back, mole, front). Neon rings; glow 0..1
 *                               adds a magenta (<=0.5) or gold (>0.5) halo, rage 0..1 (the King) a red one.
 *  ART.drawMole(ctx,type,x,y,r,s)       s = { rise, squash, flash, pose, t, armor, hpFrac, shiny, alpha }
 *        extras: armor=false removes the Hard Hat / Iron helmet (default true); hpFrac < 1 shows a small bar;
 *        pose 'ko' spins on its own from `t`; 'idle' bobs (2-frame) and blinks from `t` (pass the game clock, any seconds).
 *  ART.drawKing(ctx,x,y,r,s)            x,y = centre of the middle 2x2 (layoutLawn().king), r = ONE hole's radius.
 *        Draws its own crater, back, king (crown + red ringmaster coat, pixel-art) and front lip. s adds { crown, rage }.
 *  ART.drawGnome(ctx,x,y,size,g)        (alias ART.drawBot) draws a Whack-Bot. x,y = feet (seat) point, size = figure
 *        height px. g = { pose, p, t, veteran, flip }. Poses: sit read hop swing whiffToe whiffFace dizzy dazed dance.
 *        'swing': p 0..1, mallet lands exactly at p = ART.SWING_IMPACT (0.2). 'hop': p 0..1, ART adds the spring hop
 *        arc and squash itself, so move x,y linearly. 'whiffToe' = short circuit, 'whiffFace' = mallet bonks its own
 *        dome, 'dizzy' = "?" bubble (all p 0..1). 'sit'/'read'/'dazed'/'dance': use t. veteran = gold chrome + star.
 *  ART.drawHandHammer(ctx,x,y,size,p)   the big red-and-yellow mallet. x,y = where the head lands, size =
 *        head width px, p 0..1
 *  ART.icon(name,px)                    cached canvas. Names: every mole type, 'token' (alias 'shovel', the gold mole
 *        token), 'bot' (alias 'gnome'), 'payout' (alias 'fertilizer'), 'spring' (alias 'bait'), 'hole' (machine hole),
 *        'board' (the whole cabinet), 'coin','hammer','frenzy','clover','king','lock','question' and ART.TOOL_ICONS (rake,
 *        bucket, wrench, saw, can, lantern, clock, moon, book, bolt, gear, key, eye, star, boot, scissors). Unknown
 *        names give a gear.
 *
 * ===== Extras =====
 *  ART.drawDigMarker(ctx,x,y,r,t)       the "next hole to dig" marker (a token on a dashed neon ring)
 *  ART.drawBot = ART.drawGnome, ART.BOT_POSES = ART.GNOME_POSES
 *  ART.SWING_IMPACT, ART.TOOL_ICONS, ART.POSES (mole poses), ART.GNOME_POSES, ART.dpr, ART.fxState
 *  ART._.Grid (pixel grid engine: ell/rect/line/poly on a temp layer, commit() adds the dark outline, rim() adds the neon rim
 *        pixels, toCanvas(pal, scale)), ART._.geom(w,h) (all cabinet / screen rectangles), ART._.NEON (palette)
 *
 * ===== Caching =====
 *  Every mole / King / bot part is a small pixel grid (32x32 moles, 20x20 baby, 64x64 King) turned once into an offscreen
 *  canvas at an integer scale per logical pixel, per type x face (idle/blink/hit/ko/taunt) x armor, lazily on first use
 *  and warmed in init(). Frozen (blue palette), white-flash and gold-glow versions are derived lazily. Holes, mallets,
 *  glows, icons, the cabinet are cached the same way. Per frame the game only blits them with transforms
 *  (imageSmoothingEnabled=false for the pixel sprites, no shadows, no filters).
 */
(function (global) {
  'use strict';
  var TAU = Math.PI * 2, PI = Math.PI;
  var ART = {};
  var K = ART._ = { C: {}, res: 2, dpr: 2, SZ: 128, BASE: 112, EMPTY: {}, INK: '#0b0516', builders: [], fontHooks: [], fontsLoaded: false, pxS: 8 };
  var NEON = K.NEON = { black: '#0a0618', indigo: '#140a2e', magenta: '#ff2bd6', cyan: '#20e3ff', yellow: '#ffe14a', lime: '#7dff4a', orange: '#ff8a1f', white: '#f2fbff' };
  K.PIXFONT = '"Press Start 2P","Courier New",monospace'; K.MONOFONT = 'Monoton,"Arial Black",Impact,sans-serif';
  var C = K.C, E = U.ease;
  ART.MOLE_TYPES = ['mole', 'zippy', 'hardhat', 'piggy', 'mama', 'baby', 'jumpy', 'lucky', 'ghost', 'iron', 'golden', 'bomb'];
  ART.TOOL_ICONS = ['rake', 'bucket', 'wrench', 'saw', 'can', 'lantern', 'clock', 'moon', 'book', 'bolt', 'gear', 'key', 'eye', 'star', 'boot', 'scissors'];
  ART.POSES = ['idle', 'hit', 'ko', 'taunt', 'frozen'];
  ART.GNOME_POSES = ['sit', 'read', 'hop', 'swing', 'whiffToe', 'whiffFace', 'dizzy', 'dazed', 'dance'];
  ART.BOT_POSES = ART.GNOME_POSES;
  ART.SWING_IMPACT = 0.2;
  ART.fxState = { frenzy: 0, closing: 0, lucky: 0, press: 0 };
  function mk(w, h, res) {
    res = res || K.res;  // res: pixels per CSS px (default K.res; full-board layers pass K.dpr, they are drawn 1:1)
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * res));
    c.height = Math.max(1, Math.ceil(h * res));
    var x = c.getContext('2d');
    x.scale(res, res);
    return x;
  }
  var _rgb = {};
  function rgb(hex) {
    var v = _rgb[hex];
    if (v) return v;
    var h = hex.charAt(0) === '#' ? hex.slice(1) : hex;
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    v = _rgb[hex] = [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
    return v;
  }
  function mixc(a, b, t) {
    var A = rgb(a), B = rgb(b);
    return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' + Math.round(A[1] + (B[1] - A[1]) * t) + ',' + Math.round(A[2] + (B[2] - A[2]) * t) + ')';
  }
  function lit(h, t) { return mixc(h, '#ffffff', t); }
  function drk(h, t) { return mixc(h, '#000000', t); }
  function G(g, st) { for (var i = 0; i < st.length; i += 2) g.addColorStop(st[i], st[i + 1]); return g; }
  function RG(c, x, y, r0, r1, st) { return G(c.createRadialGradient(x, y, r0, x, y, r1), st); }
  function RG2(c, x0, y0, r0, x1, y1, r1, st) { return G(c.createRadialGradient(x0, y0, r0, x1, y1, r1), st); }
  function LG(c, x0, y0, x1, y1, st) { return G(c.createLinearGradient(x0, y0, x1, y1), st); }
  function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function starPath(c, x, y, ro, ri, n, rot) {
    c.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = rot + i * PI / n - PI / 2, r = i % 2 ? ri : ro;
      if (i) c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath();
  }
  function fs(c, f, line, lw) { c.fillStyle = f; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = lw || 2; c.lineJoin = 'round'; c.stroke(); } }
  var INK = K.INK, BINK = K.INK;
  K.mk = mk; K.rgb = rgb; K.mixc = mixc; K.lit = lit; K.drk = drk; K.G = G; K.RG = RG; K.RG2 = RG2; K.LG = LG; K.ell = ell; K.circ = circ; K.rr = rr; K.starPath = starPath; K.fs = fs;
  function fontReady() { try { return !(typeof document !== 'undefined' && document.fonts && document.fonts.check) || (document.fonts.check('16px "Press Start 2P"') && document.fonts.check('16px Monoton')); } catch (e) { return true; } }
  K.fontReady = fontReady;
  /* ------------------------------------------------------------------ pixel helpers */
  // bitmap from strings: rows[] of equal length, pal[char] = css colour; returns a canvas of w x h CSS px (nearest neighbour)
  function pix(rows, pal, w, h) {
    var gw = rows[0].length, gh = rows.length, t = document.createElement('canvas'), x, y, tc;
    t.width = gw; t.height = gh; tc = t.getContext('2d');
    for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) { var col = pal[rows[y].charAt(x)]; if (col) { tc.fillStyle = col; tc.fillRect(x, y, 1, 1); } }
    var c = mk(w, h); c.imageSmoothingEnabled = false; c.drawImage(t, 0, 0, w, h); return c.canvas;
  }
  K.pix = pix;
  /* Pixel grid engine. Slots: 0 empty, 1 dark outline, 2/3/4 light/mid/dark (type), 5/6/7 accents (type), then fixed colours. */
  var SL = K.SL = { O: 1, L: 2, M: 3, D: 4, A: 5, B: 6, C: 7, W: 8, K: 9, PK: 10, RD: 11, YL: 12, OR: 13, RC: 14, RM: 15, TG: 16, ST: 17, SD: 18, GR: 19, DG: 20, BL: 21, CY: 22, GD: 23, BR: 24, CR: 25, DR: 26, HL: 27, MG: 28 };
  K.BASEPAL = ['rgba(0,0,0,0)', '#0b0516', '#ffffff', '#cccccc', '#888888', '#ffffff', '#cccccc', '#888888', '#f4fbff', '#140a24', '#ff8fb5', '#ff3b4f', '#ffe14a', '#ff8a1f', 'rgba(32,227,255,.8)', 'rgba(255,43,214,.72)',
    '#ff4f7a', '#b4c2d4', '#5b6a82', '#4ade6a', '#1f8a3d', '#3b8bff', '#20e3ff', '#b87a00', '#6f4420', '#fff3d6', '#a8142a', '#ffffff', '#ff2bd6'];
  function Grid(w, h) { this.w = w; this.h = h; this.g = new Uint8Array(w * h); this.t = new Uint8Array(w * h); }
  var GP = Grid.prototype;
  GP.p = function (x, y, i) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.t[y * this.w + x] = i; };
  GP.put = function (x, y, i) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.g[y * this.w + x] = i; };
  GP.get = function (x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.g[y * this.w + x]; };
  GP.rect = function (x, y, w, h, i) { for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) this.p(x + xx, y + yy, i); };
  GP.drect = function (x, y, w, h, i) { for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) this.put(x + xx, y + yy, i); };
  // ellipse; fill = slot or [light, mid, dark] (3 band pixel shading, light from the top left); maxY clips (exclusive row)
  GP.ell = function (cx, cy, rx, ry, fill, maxY, minY) {
    var y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry), x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx), x, y;
    for (y = y0; y <= y1; y++) {
      if (maxY != null && y >= maxY) break; if (minY != null && y < minY) continue;
      for (x = x0; x <= x1; x++) {
        var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
        if (d > 1) continue;
        var i = fill;
        if (typeof fill !== 'number') {
          var u = -dx * 0.5 - dy * 0.86;
          i = (u > 0.45 && d < 0.92) ? fill[0] : ((d > 0.45 && u < -0.1) || u < -0.62) ? fill[2] : fill[1];
        }
        this.p(x, y, i);
      }
    }
  };
  GP.line = function (x0, y0, x1, y1, i) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, er = dx + dy, e2, n = 0;
    for (;;) { this.p(x0, y0, i); if ((x0 === x1 && y0 === y1) || n++ > 400) break; e2 = 2 * er; if (e2 >= dy) { er += dy; x0 += sx; } if (e2 <= dx) { er += dx; y0 += sy; } }
  };
  GP.poly = function (pts, i) {
    var minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, k, n = pts.length;
    for (k = 0; k < n; k++) { minx = Math.min(minx, pts[k][0]); maxx = Math.max(maxx, pts[k][0]); miny = Math.min(miny, pts[k][1]); maxy = Math.max(maxy, pts[k][1]); }
    for (var y = Math.floor(miny); y <= Math.ceil(maxy); y++) for (var x = Math.floor(minx); x <= Math.ceil(maxx); x++) {
      var px = x + 0.5, py = y + 0.5, inside = false;
      for (var a = 0, b = n - 1; a < n; b = a++) { var xi = pts[a][0], yi = pts[a][1], xj = pts[b][0], yj = pts[b][1]; if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) inside = !inside; }
      if (inside) this.p(x, y, i);
    }
  };
  // temp layer -> grid; outline adds the dark outline slot around the part (4-neighbour, over whatever is there)
  GP.commit = function (outline) {
    var W = this.w, H = this.h, t = this.t, g = this.g, x, y, k;
    for (k = 0; k < t.length; k++) if (t[k]) g[k] = t[k];
    if (outline !== false) for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (t[y * W + x]) continue;
      if ((x > 0 && t[y * W + x - 1]) || (x < W - 1 && t[y * W + x + 1]) || (y > 0 && t[(y - 1) * W + x]) || (y < H - 1 && t[(y + 1) * W + x])) g[y * W + x] = 1;
    }
    t.fill(0);
  };
  // neon rim: one pixel outside the dark outline, cyan on the top/left side, magenta on the bottom/right
  GP.rim = function () {
    var W = this.w, H = this.h, g = this.g, add = [], x, y, o = 1;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (g[y * W + x]) continue;
      var r = x < W - 1 && g[y * W + x + 1] === o, b = y < H - 1 && g[(y + 1) * W + x] === o, l = x > 0 && g[y * W + x - 1] === o, u = y > 0 && g[(y - 1) * W + x] === o;
      if (r || b) add.push(y * W + x, 14); else if (l || u) add.push(y * W + x, 15);
    }
    for (x = 0; x < add.length; x += 2) g[add[x]] = add[x + 1];
  };
  GP.blit = function (src, ox, oy) { for (var y = 0; y < src.h; y++) for (var x = 0; x < src.w; x++) { var v = src.g[y * src.w + x]; if (v) this.put(x + ox, y + oy, v); } };
  var _prgb = {};
  function parseCol(c) {
    var v = _prgb[c]; if (v) return v;
    var m = /^rgba?\(([^)]+)\)$/.exec(c);
    if (m) { var q = m[1].split(','); v = [+q[0], +q[1], +q[2], q.length > 3 ? Math.round(255 * +q[3]) : 255]; }
    else { var h = rgb(c); v = [h[0], h[1], h[2], 255]; }
    return (_prgb[c] = v);
  }
  // grid + palette -> canvas of (w*S) x (h*S) device px, nearest neighbour
  GP.toCanvas = function (pal, S) {
    var t = document.createElement('canvas'); t.width = this.w; t.height = this.h; var tc = t.getContext('2d'), id = tc.createImageData(this.w, this.h), d = id.data, k, v, col;
    for (k = 0; k < this.g.length; k++) { v = this.g[k]; if (!v) continue; col = parseCol(pal[v] || '#f0f'); d[k * 4] = col[0]; d[k * 4 + 1] = col[1]; d[k * 4 + 2] = col[2]; d[k * 4 + 3] = col[3]; }
    tc.putImageData(id, 0, 0);
    var o = document.createElement('canvas'); o.width = this.w * S; o.height = this.h * S; var oc = o.getContext('2d'); oc.imageSmoothingEnabled = false; oc.drawImage(t, 0, 0, o.width, o.height);
    return o;
  };
  K.Grid = Grid; K.parseCol = parseCol;
  /* ------------------------------------------------------------------ small shared sprites */
  function buildSmall() {
    var c, i;
    // pixel star with dark outline (hit star, KO stars)
    C.star = pix(['...oo...', '..oYYo..', 'ooYWYYoo', 'oYYYYYYo', '.oYYYYo.', '.oYYYYo.', 'oYYooYYo', 'ooo..ooo'], { o: '#0b0516', Y: '#ffe14a', W: '#fffbd0' }, 32, 32);
    // pixel glint (plus shaped)
    C.sparkle = pix(['...Y...', '...W...', '..YWY..', 'YWWWWWY', '..YWY..', '...W...', '...Y...'], { Y: 'rgba(255,225,74,.85)', W: '#ffffff' }, 32, 32);
    // soft glows: gold, white-cyan, magenta
    function glow(col, a1, a2) { var g = mk(64, 64); g.fillStyle = RG(g, 32, 32, 0, 32, [0, 'rgba(' + col + ',.95)', 0.45, 'rgba(' + col + ',' + a1 + ')', 1, 'rgba(' + col + ',0)']); g.fillRect(0, 0, 64, 64); return g.canvas; }
    C.glow = glow('255,225,110', 0.45); C.glowC = glow('32,227,255', 0.4); C.glowM = glow('255,43,214', 0.4); C.glowY = glow('255,225,74', 0.5);
    // light beam for golden moles (tall, soft)
    c = mk(64, 256); c.fillStyle = LG(c, 0, 256, 0, 0, [0, 'rgba(255,240,150,.75)', 0.6, 'rgba(255,230,120,.25)', 1, 'rgba(255,230,120,0)']);
    c.beginPath(); c.moveTo(18, 256); c.lineTo(46, 256); c.lineTo(64, 0); c.lineTo(0, 0); c.closePath(); c.fill(); C.beam = c.canvas;
    // impact burst: pixel squares in a ring
    c = mk(64, 64); c.fillStyle = '#f2fbff';
    for (i = 0; i < 8; i++) { var a = i * TAU / 8; for (var q = 0; q < 3; q++) { var rr0 = 14 + q * 6; c.fillRect(Math.round((32 + Math.cos(a) * rr0) / 3) * 3 - 2, Math.round((32 + Math.sin(a) * rr0) / 3) * 3 - 2, 4 - q, 4 - q); } }
    C.impact = c.canvas;
    // glows: white, magenta, cyan, yellow, lime, orange (marquee lights, bot antenna lamps, fireworks of old)
    var bg = ['242,251,255', '255,43,214', '32,227,255', '255,225,74', '125,255,74', '255,138,31'];
    C.bulbGlow = [];
    for (i = 0; i < bg.length; i++) {
      c = mk(32, 32); c.fillStyle = RG(c, 16, 16, 0, 16, [0, 'rgba(' + bg[i] + ',1)', 0.22, 'rgba(' + bg[i] + ',.75)', 0.55, 'rgba(' + bg[i] + ',.22)', 1, 'rgba(' + bg[i] + ',0)']);
      c.fillRect(0, 0, 32, 32); C.bulbGlow.push(c.canvas);
    }
  }

  /* ------------------------------------------------------------------ ICONS (64 unit space) */
  function wood(c, x0, x1) { return LG(c, x0, 0, x1, 0, [0, '#e8b070', 0.5, '#c58a4c', 1, '#8f5a28']); }
  var IC = {
    coin: function (c) {
      circ(c, 32, 32, 26); c.fillStyle = RG(c, 26, 24, 2, 34, [0, '#fff3a6', 0.5, '#ffcb2e', 1, '#d88e0a']); c.fill(); c.lineWidth = 3; c.strokeStyle = '#9a5f00'; c.stroke();
      circ(c, 32, 32, 19.5); c.strokeStyle = 'rgba(150,90,0,.5)'; c.lineWidth = 2.2; c.stroke(); starPath(c, 32, 33, 11, 5, 5, 0); fs(c, '#ffe27a', '#c98a10', 1.6);
      c.beginPath(); c.arc(32, 32, 22.5, PI * 1.08, PI * 1.42); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; c.lineCap = 'round'; c.stroke();
    },
    hole: function (c) {
      var H = K.HOLE, R = 22; c.drawImage(C.holeBack, 32 - H.AX * R, 34 - H.AY * R, H.W * R, H.H * R); c.drawImage(C.holeFront, 32 - H.AX * R, 34 - H.AY * R, H.W * R, H.H * R);
    },
    frenzy: function (c) {
      c.lineJoin = 'round'; c.beginPath(); c.moveTo(32, 4); c.bezierCurveTo(38, 16, 55, 24, 51, 42); c.bezierCurveTo(49, 55, 39, 61, 32, 61); c.bezierCurveTo(24, 61, 13, 55, 13, 43); c.bezierCurveTo(13, 33, 21, 28, 23, 17); c.bezierCurveTo(28, 22, 30, 14, 32, 4); c.closePath();
      c.fillStyle = LG(c, 0, 4, 0, 61, [0, '#ffd23a', 0.5, '#ff8a1f', 1, '#e03a14']); c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#a82a14'; c.stroke();
      c.beginPath(); c.moveTo(32, 26); c.bezierCurveTo(36, 34, 45, 38, 42, 48); c.bezierCurveTo(40, 55, 35, 57, 32, 57); c.bezierCurveTo(28, 57, 22, 54, 22, 47); c.bezierCurveTo(22, 41, 28, 38, 28, 33); c.bezierCurveTo(30, 35, 31, 31, 32, 26); c.closePath();
      c.fillStyle = LG(c, 0, 26, 0, 57, [0, '#fffbd0', 1, '#ffd23a']); c.fill();
    },
    clover: function (c) { c.strokeStyle = '#2f9a45'; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(32, 36); c.quadraticCurveTo(34, 52, 44, 60); c.stroke(); K.clover(c, 32, 28, 25, 0); },
    king: function (c) {
      c.lineJoin = 'round'; c.beginPath(); c.moveTo(8, 50); c.lineTo(6, 16); c.lineTo(21, 31); c.lineTo(32, 8); c.lineTo(43, 31); c.lineTo(58, 16); c.lineTo(56, 50); c.closePath();
      c.fillStyle = LG(c, 0, 8, 0, 50, [0, '#fff4a8', 0.5, '#ffcb3a', 1, '#c98a10']); c.fill(); c.lineWidth = 3; c.strokeStyle = '#7a4f00'; c.stroke();
      rr(c, 7, 44, 50, 12, 3); c.fillStyle = LG(c, 0, 44, 0, 56, [0, '#ffe27a', 1, '#c98a10']); c.fill(); c.lineWidth = 2.6; c.stroke();
      var j = [[6, 15, '#e0364b'], [32, 8, '#3b8bff'], [58, 15, '#e0364b']]; for (var i = 0; i < 3; i++) { circ(c, j[i][0], j[i][1], 5); c.fillStyle = j[i][2]; c.fill(); c.lineWidth = 1.8; c.stroke(); }
      for (i = 0; i < 4; i++) { circ(c, 15 + i * 11, 50, 2.6); c.fillStyle = i % 2 ? '#3b8bff' : '#e0364b'; c.fill(); }
    },
    lock: function (c) {
      c.lineWidth = 6; c.strokeStyle = '#8c98a6'; c.beginPath(); c.arc(32, 26, 11, PI, 0); c.lineTo(43, 32); c.moveTo(21, 26); c.lineTo(21, 32); c.stroke();
      rr(c, 14, 30, 36, 28, 7); c.fillStyle = LG(c, 0, 30, 0, 58, [0, '#ffe27a', 1, '#d99a10']); c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#7a4f00'; c.stroke();
      circ(c, 32, 41, 4.4); c.fillStyle = '#5a3a00'; c.fill(); rr(c, 30, 42, 4, 9, 2); c.fill();
    },
    rake: function (c) {
      c.lineJoin = 'round'; rr(c, 29.5, 4, 5.4, 40, 2.7); c.fillStyle = wood(c, 29, 35); c.fill(); c.lineWidth = 2; c.strokeStyle = '#5a3414'; c.stroke();
      rr(c, 8, 42, 48, 7, 3); c.fillStyle = '#8c98a6'; c.fill(); c.strokeStyle = '#3d4756'; c.stroke();
      for (var i = 0; i < 7; i++) { c.beginPath(); c.moveTo(11 + i * 7, 48); c.lineTo(11 + i * 7, 58); c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = '#3d4756'; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = '#c3cfdc'; c.stroke(); }
    },
    bucket: function (c) {
      c.lineWidth = 3; c.strokeStyle = '#5a6a7e'; c.lineCap = 'round'; c.beginPath(); c.arc(32, 22, 18, PI * 1.05, PI * 1.95); c.stroke();
      c.beginPath(); c.moveTo(11, 20); c.lineTo(53, 20); c.lineTo(47, 56); c.quadraticCurveTo(32, 60, 17, 56); c.closePath();
      c.fillStyle = LG(c, 11, 0, 53, 0, [0, '#a7c4e0', 0.5, '#d4e4f4', 1, '#6c8cb0']); c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#3d5878'; c.lineJoin = 'round'; c.stroke();
      ell(c, 32, 20, 21, 5.5); c.fillStyle = '#3d5878'; c.fill(); ell(c, 32, 21, 17, 3.4); c.fillStyle = '#7ec0f0'; c.fill();
      c.strokeStyle = 'rgba(61,88,120,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(14, 32); c.quadraticCurveTo(32, 37, 50, 32); c.moveTo(16, 45); c.quadraticCurveTo(32, 50, 48, 45); c.stroke();
    },
    wrench: function (c) {
      c.save(); c.translate(32, 32); c.rotate(0.78); c.lineJoin = 'round';
      rr(c, -5.5, -6, 11, 40, 5); c.fillStyle = LG(c, -6, 0, 6, 0, [0, '#c3cfdc', 0.5, '#f1f5f9', 1, '#8c98a6']); c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#3d4756'; c.stroke();
      circ(c, 0, -15, 13); c.fill(); c.stroke(); c.globalCompositeOperation = 'destination-out'; rr(c, -5.5, -32, 11, 17, 2); c.fill(); c.globalCompositeOperation = 'source-over';
      c.beginPath(); c.moveTo(-5.5, -28); c.lineTo(-5.5, -15); c.lineTo(5.5, -15); c.lineTo(5.5, -28); c.strokeStyle = '#3d4756'; c.lineWidth = 2.4; c.stroke(); c.restore();
    },
    saw: function (c) {
      c.lineJoin = 'round'; c.beginPath(); c.moveTo(4, 30); c.lineTo(58, 12);
      c.lineTo(58, 28); for (var i = 0; i < 9; i++) c.lineTo(58 - i * 6 - 3, 28 + 5 - (i % 2 ? 0 : -1) + i * -0.2 + 6); c.lineTo(4, 44); c.closePath();
      c.fillStyle = LG(c, 0, 12, 0, 46, [0, '#eef2f6', 1, '#9aa7b6']); c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#3d4756'; c.stroke();
      rr(c, 2, 28, 16, 22, 6); c.fillStyle = wood(c, 2, 18); c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#5a3414'; c.stroke(); circ(c, 10, 39, 3.2); c.fillStyle = '#5a3414'; c.fill();
    },
    can: function (c) {
      c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = '#2f6f9a'; c.lineWidth = 5; c.beginPath(); c.moveTo(43, 38); c.lineTo(58, 20); c.stroke(); c.strokeStyle = '#6cb8e6'; c.lineWidth = 2.6; c.stroke();
      rr(c, 52, 11, 11, 9, 3); fs(c, '#6cb8e6', '#2f6f9a', 2);
      c.beginPath(); c.arc(17, 36, 12, PI * 0.5, PI * 1.5); c.strokeStyle = '#2f6f9a'; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#6cb8e6'; c.lineWidth = 2.6; c.stroke();
      rr(c, 14, 24, 32, 30, 7); c.fillStyle = LG(c, 14, 0, 46, 0, [0, '#86caf2', 0.5, '#b8e2fa', 1, '#4f9ac8']); c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#2f6f9a'; c.stroke();
      ell(c, 30, 24, 15, 4); c.fillStyle = '#2f6f9a'; c.fill();
      for (var i = 0; i < 3; i++) { ell(c, 54 + i * 3, 30 + i * 8, 1.8, 2.8); c.fillStyle = '#7ec0f0'; c.fill(); }
    },
    lantern: function (c) {
      c.fillStyle = RG(c, 32, 36, 2, 30, [0, 'rgba(255,230,120,.8)', 1, 'rgba(255,230,120,0)']); c.fillRect(0, 6, 64, 60);
      c.lineWidth = 3; c.strokeStyle = '#3d4756'; c.beginPath(); c.arc(32, 10, 7, PI, 0); c.stroke();
      rr(c, 18, 12, 28, 7, 3); fs(c, '#6c7a8c', '#2a3442', 2); rr(c, 20, 19, 24, 31, 6); c.fillStyle = 'rgba(255,240,170,.85)'; c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#2a3442'; c.stroke();
      c.beginPath(); c.moveTo(32, 28); c.bezierCurveTo(37, 34, 40, 38, 36, 44); c.quadraticCurveTo(32, 48, 28, 44); c.bezierCurveTo(24, 38, 30, 34, 32, 28); c.closePath(); c.fillStyle = LG(c, 0, 28, 0, 48, [0, '#ffd23a', 1, '#ff7a1f']); c.fill();
      c.beginPath(); c.moveTo(32, 19); c.lineTo(32, 50); c.moveTo(20, 34); c.lineTo(44, 34); c.strokeStyle = 'rgba(42,52,66,.55)'; c.lineWidth = 1.6; c.stroke();
      rr(c, 16, 50, 32, 8, 3); fs(c, '#6c7a8c', '#2a3442', 2);
    },
    clock: function (c) {
      circ(c, 32, 34, 25); c.fillStyle = RG(c, 26, 26, 2, 30, [0, '#ffffff', 1, '#e4ecf4']); c.fill(); c.lineWidth = 4; c.strokeStyle = '#c0513a'; c.stroke();
      c.lineCap = 'round'; c.strokeStyle = '#3a2a22'; c.lineWidth = 1.8; for (var i = 0; i < 12; i++) { var a = i * PI / 6; c.beginPath(); c.moveTo(32 + Math.cos(a) * 19, 34 + Math.sin(a) * 19); c.lineTo(32 + Math.cos(a) * 22, 34 + Math.sin(a) * 22); c.stroke(); }
      c.lineWidth = 3.4; c.beginPath(); c.moveTo(32, 34); c.lineTo(32, 20); c.moveTo(32, 34); c.lineTo(42, 40); c.stroke(); circ(c, 32, 34, 2.6); c.fillStyle = '#c0513a'; c.fill();
      circ(c, 14, 10, 6); circ(c, 50, 10, 6); c.fillStyle = '#c0513a'; c.fill();
    },
    moon: function (c) {
      c.beginPath(); c.arc(30, 32, 22, 0, TAU); c.fillStyle = RG(c, 22, 24, 2, 30, [0, '#fff8c8', 1, '#f2c84a']); c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#a8801a'; c.stroke();
      c.globalCompositeOperation = 'destination-out'; circ(c, 42, 25, 18); c.fill(); c.globalCompositeOperation = 'source-over';
      starPath(c, 46, 40, 6, 2.6, 5, 0); fs(c, '#fff3a6', '#c98a10', 1.4); starPath(c, 54, 18, 4, 1.8, 5, 0); c.fill();
    },
    book: function (c) {
      c.lineJoin = 'round'; rr(c, 12, 8, 40, 50, 4); c.fillStyle = LG(c, 12, 0, 52, 0, [0, '#e0634a', 1, '#a8402d']); c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#5a1d12'; c.stroke();
      rr(c, 16, 12, 33, 42, 2); c.fillStyle = '#fff4d8'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#b8a070'; c.stroke();
      rr(c, 12, 8, 7, 50, 3); c.fillStyle = '#8a2f1e'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#5a1d12'; c.stroke();
      starPath(c, 34, 30, 8, 3.4, 5, 0); fs(c, '#ffd23a', '#9a6500', 1.4); c.fillStyle = 'rgba(70,50,30,.45)'; c.fillRect(24, 43, 20, 2); c.fillRect(24, 48, 14, 2);
    },
    bolt: function (c) {
      c.lineJoin = 'round'; c.beginPath(); c.moveTo(38, 4); c.lineTo(14, 36); c.lineTo(28, 36); c.lineTo(22, 60); c.lineTo(50, 24); c.lineTo(35, 24); c.closePath();
      c.fillStyle = LG(c, 0, 4, 0, 60, [0, '#fff6a0', 1, '#ffb21a']); c.fill(); c.lineWidth = 3; c.strokeStyle = '#a8600a'; c.stroke();
    },
    gear: function (c) {
      c.lineJoin = 'round'; c.beginPath();
      for (var i = 0; i < 16; i++) { var a = i * PI / 8, r = i % 2 ? 20 : 27, a2 = a - PI / 16; c.lineTo(32 + Math.cos(a2 - 0.07) * r, 32 + Math.sin(a2 - 0.07) * r); c.lineTo(32 + Math.cos(a2 + 0.07) * r, 32 + Math.sin(a2 + 0.07) * r); }
      c.closePath(); c.fillStyle = LG(c, 0, 5, 0, 59, [0, '#e3eaf1', 1, '#8c98a6']); c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#3d4756'; c.stroke();
      circ(c, 32, 32, 8.5); c.globalCompositeOperation = 'destination-out'; c.fill(); c.globalCompositeOperation = 'source-over'; c.stroke();
    },
    key: function (c) {
      c.lineJoin = 'round'; c.lineCap = 'round'; c.save(); c.translate(32, 32); c.rotate(-0.78);
      rr(c, -4, -2, 8, 38, 3); c.fillStyle = LG(c, -4, 0, 4, 0, [0, '#fff0a0', 1, '#d99a10']); c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#7a4f00'; c.stroke();
      rr(c, 4, 22, 9, 5, 2); c.fill(); c.stroke(); rr(c, 4, 30, 7, 5, 2); c.fill(); c.stroke();
      circ(c, 0, -12, 13); c.fillStyle = LG(c, -13, 0, 13, 0, [0, '#fff0a0', 1, '#d99a10']); c.fill(); c.stroke(); circ(c, 0, -12, 5.2); c.globalCompositeOperation = 'destination-out'; c.fill(); c.globalCompositeOperation = 'source-over'; c.stroke(); c.restore();
    },
    eye: function (c) {
      c.beginPath(); c.moveTo(4, 32); c.quadraticCurveTo(32, 2, 60, 32); c.quadraticCurveTo(32, 62, 4, 32); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#5a3a22'; c.lineJoin = 'round'; c.stroke();
      circ(c, 32, 32, 13); c.fillStyle = RG(c, 30, 30, 1, 14, [0, '#ffe27a', 1, '#c98a10']); c.fill(); c.lineWidth = 2; c.stroke(); circ(c, 32, 32, 6.4); c.fillStyle = '#2a1b1d'; c.fill(); circ(c, 28.5, 28, 3); c.fillStyle = '#fff'; c.fill();
    },
    star: function (c) { starPath(c, 32, 34, 28, 12, 5, 0); c.fillStyle = RG(c, 26, 24, 2, 32, [0, '#fff8b8', 0.55, '#ffd23a', 1, '#f0a014']); c.fill(); c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = '#a65f00'; c.stroke(); },
    boot: function (c) {
      c.lineJoin = 'round'; c.beginPath(); c.moveTo(20, 6); c.lineTo(40, 6); c.lineTo(40, 34); c.quadraticCurveTo(58, 36, 58, 50); c.lineTo(58, 56); c.lineTo(14, 56); c.lineTo(14, 36); c.closePath();
      c.fillStyle = LG(c, 14, 0, 58, 0, [0, '#c68b4e', 0.5, '#9a6232', 1, '#6a3d1a']); c.fill(); c.lineWidth = 2.8; c.strokeStyle = '#34190a'; c.stroke();
      rr(c, 12, 51, 48, 8, 3); c.fillStyle = '#34190a'; c.fill(); rr(c, 18, 6, 22, 7, 3); c.fillStyle = '#e8d2a8'; c.fill(); c.lineWidth = 1.6; c.stroke();
      c.strokeStyle = '#f4e2bc'; c.lineWidth = 2; c.lineCap = 'round'; for (var i = 0; i < 3; i++) { c.beginPath(); c.moveTo(22, 20 + i * 8); c.lineTo(36, 20 + i * 8); c.stroke(); }
    },
    scissors: function (c) {
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(30, 34); c.lineTo(52, 6); c.lineTo(56, 10); c.lineTo(36, 38); c.closePath(); fs(c, '#e3eaf1', '#3d4756', 2.4);
      c.beginPath(); c.moveTo(34, 34); c.lineTo(12, 6); c.lineTo(8, 10); c.lineTo(28, 38); c.closePath(); fs(c, '#c3cfdc', '#3d4756', 2.4);
      circ(c, 20, 50, 9); c.lineWidth = 5; c.strokeStyle = '#c0513a'; c.stroke(); circ(c, 44, 50, 9); c.stroke(); circ(c, 32, 36, 2.6); c.fillStyle = '#3d4756'; c.fill();
      c.beginPath(); c.moveTo(26, 42); c.lineTo(32, 36); c.lineTo(38, 42); c.strokeStyle = '#3d4756'; c.lineWidth = 3; c.stroke();
    }
  };
  /* ---- carnival icon overrides and new icons (64 unit space) */
  IC.token = function (c) {
    c.lineJoin = 'round'; c.lineCap = 'round';
    circ(c, 32, 32, 27.5); c.fillStyle = RG(c, 24, 22, 2, 38, [0, '#fff6b8', 0.45, '#ffcb2e', 1, '#c8860a']); c.fill(); c.lineWidth = 3.2; c.strokeStyle = '#4a2400'; c.stroke();
    c.strokeStyle = 'rgba(110,60,0,.65)'; c.lineWidth = 1.6;
    for (var i = 0; i < 30; i++) { var a = i / 30 * TAU; c.beginPath(); c.moveTo(32 + Math.cos(a) * 24.6, 32 + Math.sin(a) * 24.6); c.lineTo(32 + Math.cos(a) * 27, 32 + Math.sin(a) * 27); c.stroke(); }
    circ(c, 32, 32, 21); c.fillStyle = LG(c, 0, 11, 0, 53, [0, '#ffe27a', 1, '#e8a812']); c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(110,60,0,.8)'; c.stroke();
    // embossed mole
    c.save(); c.translate(0.9, 1.1); c.fillStyle = 'rgba(255,246,190,.9)';
    circ(c, 24, 28, 4.2); c.fill(); circ(c, 40, 28, 4.2); c.fill(); ell(c, 32, 36, 12, 11); c.fill(); c.restore();
    circ(c, 24, 28, 4.2); circ(c, 40, 28, 4.2); ell(c, 32, 36, 12, 11);
    circ(c, 24, 28, 4.2); c.fillStyle = '#c98410'; c.fill(); c.strokeStyle = '#6a3a00'; c.lineWidth = 1.6; c.stroke();
    circ(c, 40, 28, 4.2); c.fill(); c.stroke(); ell(c, 32, 36, 12, 11); c.fill(); c.stroke();
    ell(c, 32, 40, 6, 4.2); c.fillStyle = '#f6c552'; c.fill(); c.stroke();
    circ(c, 27.4, 33.5, 1.7); c.fillStyle = '#4a2400'; c.fill(); circ(c, 36.6, 33.5, 1.7); c.fill(); ell(c, 32, 38.4, 2.2, 1.6); c.fill();
    starPath(c, 14.5, 32, 3.4, 1.5, 5, 0); c.fillStyle = 'rgba(110,60,0,.7)'; c.fill(); starPath(c, 49.5, 32, 3.4, 1.5, 5, 0); c.fill();
    c.beginPath(); c.arc(32, 32, 24, PI * 1.08, PI * 1.4); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3; c.stroke();
  };
  IC.shovel = IC.token;
  IC.bot = function (c) {
    c.save(); c.translate(32, 33); c.scale(0.9, 0.9); c.translate(-48, -34); K.headFig(c, 'on', K.PAL.n, false); c.restore();
  };
  IC.gnome = IC.bot;
  IC.hammer = function (c) {
    c.save(); c.translate(32, 33); c.rotate(0.72); c.lineJoin = 'round';
    rr(c, -3.4, -4, 6.8, 34, 3); c.fillStyle = LG(c, -3, 0, 3, 0, [0, '#fff3d6', 1, '#e8b030']); c.fill(); c.lineWidth = 2.2; c.strokeStyle = K.INK; c.stroke();
    rr(c, -17, -25, 34, 23, 7); c.fillStyle = LG(c, 0, -25, 0, -2, [0, '#ff7a86', 0.5, '#d62839', 1, '#8c1020']); c.fill(); c.lineWidth = 2.6; c.stroke();
    rr(c, -17, -25, 8, 23, 4); c.fillStyle = LG(c, 0, -25, 0, -2, [0, '#fff0a0', 0.5, '#f5b82e', 1, '#a8700c']); c.fill(); c.stroke(); rr(c, 9, -25, 8, 23, 4); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-5, -21); c.lineTo(6, -21); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.2; c.lineCap = 'round'; c.stroke(); c.restore();
  };
  IC.spring = function (c) {
    c.lineJoin = 'round'; c.lineCap = 'round';
    rr(c, 12, 52, 40, 8, 3); c.fillStyle = LG(c, 0, 52, 0, 60, [0, '#ffe9a8', 0.5, '#c8902b', 1, '#7a5410']); c.fill(); c.lineWidth = 2.4; c.strokeStyle = K.INK; c.stroke();
    for (var pass = 0; pass < 2; pass++) {
      c.strokeStyle = pass ? '#e8eff6' : K.INK; c.lineWidth = pass ? 3 : 6.2;
      for (var i = 0; i < 5; i++) { var y = 47 - i * 8.4; c.beginPath(); c.ellipse(32, y, 15, 4.6, 0, 0.05, PI - 0.05); c.stroke(); }
      c.beginPath(); for (i = 0; i < 4; i++) { var y2 = 47 - i * 8.4; c.moveTo(47, y2); c.lineTo(17, y2 - 8.4); } c.stroke();
    }
    ell(c, 32, 10, 18, 5.5); c.fillStyle = LG(c, 0, 5, 0, 15, [0, '#ffe9a8', 1, '#c8902b']); c.fill(); c.lineWidth = 2.4; c.strokeStyle = K.INK; c.stroke();
    starPath(c, 32, 9.6, 5, 2.3, 5, 0); fs(c, '#d62839', K.INK, 1.2);
  };
  IC.bait = IC.spring;
  IC.payout = function (c) {
    c.lineJoin = 'round'; c.lineCap = 'round';
    function ticket(x, y, rot, col) {
      c.save(); c.translate(x, y); c.rotate(rot);
      rr(c, -19, -11.5, 38, 23, 3.5); c.fillStyle = LG(c, 0, -11, 0, 11, [0, '#ffffff', 1, col]); c.fill(); c.lineWidth = 2.5; c.strokeStyle = K.INK; c.stroke();
      c.setLineDash([2.4, 2.4]); c.beginPath(); c.moveTo(-12, -9); c.lineTo(-12, 9); c.moveTo(12, -9); c.lineTo(12, 9); c.strokeStyle = 'rgba(160,40,50,.75)'; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
      starPath(c, 0, 0.5, 6.4, 2.8, 5, 0); fs(c, '#d62839', K.INK, 1.3); c.restore();
    }
    ticket(25, 26, -0.38, '#ffe9a8'); ticket(36, 31, 0.26, '#fff3d6');
    circ(c, 24, 46, 13); c.fillStyle = RG(c, 19, 41, 1, 18, [0, '#fff6b8', 0.5, '#ffcb2e', 1, '#c8860a']); c.fill(); c.lineWidth = 2.6; c.strokeStyle = K.INK; c.stroke();
    circ(c, 24, 46, 8.6); c.strokeStyle = 'rgba(110,60,0,.7)'; c.lineWidth = 1.6; c.stroke(); starPath(c, 24, 46.5, 5.4, 2.4, 5, 0); fs(c, '#ffe9a8', 'rgba(110,60,0,.8)', 1.2);
    c.drawImage(C.sparkle, 42, 6, 16, 16); c.drawImage(C.sparkle, 46, 40, 11, 11);
  };
  IC.fertilizer = IC.payout;
  IC.board = function (c) {
    // the whole cabinet: marquee, CRT screen with a mole, control panel
    c.lineJoin = 'round'; c.lineCap = 'round';
    rr(c, 8, 3, 48, 58, 4); c.fillStyle = LG(c, 0, 3, 0, 61, [0, '#2a1458', 1, '#0a0618']); c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#ff2bd6'; c.stroke();
    rr(c, 12, 7, 40, 10, 2); c.fillStyle = LG(c, 0, 7, 0, 17, [0, '#ff2bd6', 1, '#7a0f78']); c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#0a0618'; c.stroke();
    c.fillStyle = '#fff3a8'; c.fillRect(17, 11, 6, 2); c.fillRect(26, 11, 4, 2); c.fillRect(34, 11, 6, 2); c.fillRect(43, 11, 5, 2);
    rr(c, 13, 20, 38, 22, 4); c.fillStyle = '#04030c'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#20e3ff'; c.stroke();
    c.fillStyle = '#6a3515'; c.fillRect(25, 29, 14, 8); c.fillRect(23, 31, 18, 4); c.fillStyle = '#e0a45e'; c.fillRect(26, 28, 12, 5); c.fillStyle = '#0b0516'; c.fillRect(28, 30, 2, 2); c.fillRect(34, 30, 2, 2); c.fillStyle = '#ff8fb5'; c.fillRect(31, 33, 2, 2);
    c.fillStyle = '#20e3ff'; c.fillRect(16, 38, 32, 1.6);
    rr(c, 12, 45, 40, 12, 3); c.fillStyle = '#1a0e3a'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#ff2bd6'; c.stroke();
    circ(c, 20, 51, 3); c.fillStyle = '#ff3b4f'; c.fill(); circ(c, 32, 51, 2.6); c.fillStyle = '#ffe14a'; c.fill(); circ(c, 40, 51, 2.6); c.fillStyle = '#20e3ff'; c.fill(); circ(c, 47, 51, 2.6); c.fillStyle = '#7dff4a'; c.fill();
  };
  IC.question = function (c) {
    c.font = '400 40px ' + K.PIXFONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 9; c.lineJoin = 'round';
    c.strokeStyle = '#0b0516'; c.strokeText('?', 32, 35); c.fillStyle = '#ffe14a'; c.fillText('?', 32, 35);
  };
  var ICON_ALIAS = { shovel: 'token', gnome: 'bot', fertilizer: 'payout', bait: 'spring' };
  ART.ICON_NAMES = ['token', 'bot', 'payout', 'spring', 'board'];
  ART.icon = function (name, px) {
    px = Math.max(8, Math.round(px || 48));
    var nm = ICON_ALIAS[name] || name, key = 'icon|' + nm + '|' + px, s = C[key];
    if (s) return s;
    var cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(px * K.dpr);
    var c = cv.getContext('2d'); c.imageSmoothingQuality = 'high';
    if (K.SPECS[nm]) {
      var spr = K.moleSprite(nm, 'idle', true), sw = spr.width;
      c.imageSmoothingEnabled = false; c.drawImage(spr, sw * 4 / 128, sw * 4 / 128, sw * 120 / 128, sw * 120 / 128, 0, 0, cv.width, cv.height);
    } else {
      c.scale(cv.width / 64, cv.height / 64);
      (IC[nm] || IC.gear)(c);
    }
    return (C[key] = cv);
  };


  /* ---- layout: the arcade cabinet. All rectangles for the scene and the playfield come from here (cached per size). */
  var _g = null;
  function geom(w, h) {
    w = Math.round(w); h = Math.round(h);
    if (_g && _g.w === w && _g.h === h) return _g;
    var cabW = Math.min(w, Math.max(320, Math.round(h * 1.75))), cx0 = Math.round((w - cabW) / 2);
    var M = U.clamp(Math.round(h * 0.12), 24, 58), Pn = U.clamp(Math.round(h * 0.115), 24, 54);
    var sideW = U.clamp(Math.round(cabW * 0.04), 8, 28), bez = U.clamp(Math.round(cabW * 0.012), 4, 9);
    var bx = cx0 + sideW, by = M, bw = cabW - 2 * sideW, bh = h - M - Pn;
    var sx = bx + bez, sy = by + bez, sw = bw - 2 * bez, sh = bh - 2 * bez, sr = U.clamp(Math.round(sw * 0.035), 6, 16);
    var gs = U.clamp(sw * 0.11, 34, 50), top = U.clamp(Math.round(sh * 0.05), 8, 14);
    _g = { w: w, h: h, cab: { x: cx0, w: cabW }, M: M, Pn: Pn, sideW: sideW, bez: bez, bezel: { x: bx, y: by, w: bw, h: bh }, screen: { x: sx, y: sy, w: sw, h: sh, r: sr }, gs: gs, top: top,
      fenceY: sy + top, railY: sy + sh - 16 };
    return _g;
  }
  K.geom = geom;
  ART.layoutLawn = function (w, h, cols, rows) {
    cols = cols || 4; rows = rows || 4;
    var Gm = geom(w, h), S = Gm.screen, F = Gm.fenceY, railY = Gm.railY, gs = Gm.gs, padX = Math.max(6, S.w * 0.02), lawnH = railY - F - 4;
    var cell = Math.min((S.w - 2 * padX) / cols, lawnH / (rows + 0.28)), r = cell * 0.42, mx = S.x + S.w / 2, gx0 = mx - cols * cell / 2;
    var gy0 = F + (lawnH - rows * cell) * 0.5 + cell * 0.16, holes = [], rw, cl;
    for (rw = 0; rw < rows; rw++) for (cl = 0; cl < cols; cl++) holes.push({ i: rw * cols + cl, col: cl, row: rw, x: gx0 + cell * (cl + 0.5), y: gy0 + cell * (rw + 0.5) });
    return {
      holes: holes, r: r, cell: cell, cols: cols, rows: rows, w: w, h: h, fenceY: F, railY: railY, gnomeSize: gs, botSize: gs,
      king: { x: mx, y: gy0 + rows * cell / 2, r: r },
      lawn: { x: gx0, y: gy0, w: cols * cell, h: rows * cell },
      screen: { x: S.x, y: S.y, w: S.w, h: S.h, r: S.r }, cab: { x: Gm.cab.x, w: Gm.cab.w },
      seats: function (n) {
        var pad = Math.max(10, S.w * 0.03), usable = S.w - 2 * pad, perRow = Math.max(1, Math.floor(usable / (gs * 0.74)));
        var rowsN = Math.ceil(n / perRow), base = Math.ceil(n / rowsN), out = [], idx = 0, row, j;
        for (row = 0; row < rowsN; row++) {
          var cnt = Math.min(base, n - idx), size = gs * (1 - 0.1 * row), spc = Math.min(usable / Math.max(cnt, 1), size * 0.98);
          for (j = 0; j < cnt; j++) out.push({ x: mx + (j - (cnt - 1) / 2) * spc + (row % 2 ? spc * 0.3 : 0), y: railY + 8 - row * gs * 0.38, size: size, row: row, _o: Math.abs(j - (cnt - 1) / 2) });
          idx += cnt;
        }
        out.sort(function (a, b) { return a.row - b.row || a._o - b._o; });
        return out;
      }
    };
  };
  // hand taps light a control-panel button (art-scene.js reads K.press)
  K.press = { t: -9, idx: 0, dir: 0 };
  function nowS() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; }
  K.nowS = nowS;
  ART.panelPress = function () { var P = K.press; P.t = nowS(); P.idx = (P.idx + 1) % 4; P.dir = [-1, 1, 0, 0.5, -0.5][(P.idx * 3 + (P.t * 7 | 0)) % 5]; ART.fxState.press = 1; };

  /* ------------------------------------------------------------------ INIT */
  ART.init = function (o) {
    o = o || {};
    K.dpr = U.clamp(o.dpr || (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1) || 1, 1, 3);
    K.holeRef = o.holeR || 56;
    K.res = U.clamp(K.dpr * Math.max(1, K.holeRef / 56), 1, 3.5);
    K.pxS = Math.max(2, Math.round(128 * K.res / 32));   // device px per logical sprite pixel (32 grid -> ~128 units * res)
    for (var k in C) delete C[k];
    ART.dpr = K.dpr;
    buildSmall();
    var c = mk(64, 64); c.fillStyle = RG(c, 32, 32, 0, 32, [0, 'rgba(255,60,90,.9)', 0.5, 'rgba(255,30,70,.35)', 1, 'rgba(255,20,40,0)']); c.fillRect(0, 0, 64, 64); C.glowRed = c.canvas;
    for (var i = 0; i < K.builders.length; i++) K.builders[i]();
    try {
      // fonts: one promise sets K.fontsLoaded and re-runs the font hooks once (nobody polls fontReady() per frame)
      if (!K.fontsLoaded && typeof document !== 'undefined' && document.fonts && document.fonts.load) {
        Promise.all([document.fonts.load('20px "Press Start 2P"'), document.fonts.load('20px Monoton')]).then(function () { K.fontsLoaded = true; for (var j = 0; j < K.fontHooks.length; j++) K.fontHooks[j](); }, function () { K.fontsLoaded = true; });
      }
    } catch (e) {}
    return ART;
  };
  ART.dpr = K.dpr;
  global.ART = ART;
})(typeof window !== 'undefined' ? window : this);
