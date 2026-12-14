/* art-moles.js (pixel-art moles and the Mole King) - part of the Molehill Millionaire art (see art-core.js for the API). Plain script.
 * Every mole is drawn procedurally on a small logical grid (32x32, Baby 20x20, King 64x64) with a limited palette (3 shades + 3
 * accents per type), a pixel-perfect dark outline and 1px neon rim pixels (cyan top/left, magenta bottom/right), then scaled
 * up with nearest neighbour into a cached canvas. Faces: idle, blink, hit, ko, taunt (+ frozen palette swap, white flash). */
(function (global) {
  'use strict';
  var ART = global.ART;
  if (!global.ART || !global.ART._) { console.error('art-moles.js: art-core.js is missing or stale (ART._ undefined). Hard-reload the page (Ctrl/Cmd+Shift+R) to clear the cache.'); return; }
  var K = ART._, C = K.C, mk = K.mk, mixc = K.mixc, lit = K.lit, drk = K.drk, RG = K.RG, LG = K.LG, circ = K.circ, rr = K.rr, starPath = K.starPath, BASE = K.BASE, SZ = K.SZ, EMPTY = K.EMPTY, E = U.ease;
  var TAU = Math.PI * 2, PI = Math.PI, Grid = K.Grid, SL = K.SL;
  var O = SL.O, L = SL.L, M = SL.M, D = SL.D, A = SL.A, B = SL.B, CC = SL.C, W = SL.W, KK = SL.K, PK = SL.PK, RD = SL.RD, YL = SL.YL, OR = SL.OR, TG = SL.TG, ST = SL.ST, SD = SL.SD, GR = SL.GR, DG = SL.DG, BL = SL.BL, CY = SL.CY, GD = SL.GD, BR = SL.BR, CR = SL.CR, DR = SL.DR;

  /* ------------------------------------------------------------------ pixel parts */
  function eyes(g, f, ex, ey, o) {
    o = o || {}; var ew = o.w || 3, eh = o.h || 4, col = o.col || KK, s, x0, pts, i;
    for (s = 0; s < 2; s++) {
      x0 = s ? g.w - ex - ew : ex;
      if (f === 'hit') { pts = s ? [[2, 0], [1, 1], [0, 1], [2, 2]] : [[0, 0], [1, 1], [2, 1], [0, 2]]; for (i = 0; i < pts.length; i++) g.put(x0 + pts[i][0], ey + 1 + pts[i][1], col); }
      else if (f === 'ko') { pts = [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]; for (i = 0; i < pts.length; i++) g.put(x0 + pts[i][0], ey + 1 + pts[i][1], col); }
      else if (f === 'taunt') { pts = [[0, 2], [0, 1], [1, 0], [2, 1], [2, 2]]; for (i = 0; i < pts.length; i++) g.put(x0 + pts[i][0], ey + pts[i][1], col); }
      else if (f === 'blink') g.drect(x0, ey + eh - 2, ew, 1, col);
      else { g.drect(x0, ey, ew, eh, col); g.put(x0, ey, W); if (eh >= 4 && ew >= 3) g.put(x0 + 1, ey + eh - 1, o.hi || KK); }
    }
  }
  function nose(g, ny, col) { var cx = g.w / 2; g.drect(cx - 2, ny, 4, 2, col || PK); g.put(cx - 1, ny, W); }
  function mouth(g, f, my) {
    var cx = g.w / 2, i, pts;
    if (f === 'hit') { g.drect(cx - 2, my, 4, 3, KK); g.put(cx - 1, my + 2, TG); g.put(cx, my + 2, TG); }
    else if (f === 'ko') { pts = [[-3, 1], [-2, 0], [-1, 1], [0, 0], [1, 1], [2, 0]]; for (i = 0; i < pts.length; i++) g.put(cx + pts[i][0], my + pts[i][1], KK); g.drect(cx + 1, my + 2, 2, 3, TG); }
    else if (f === 'taunt') { g.drect(cx - 3, my, 6, 2, KK); g.drect(cx - 2, my + 2, 4, 3, TG); g.put(cx - 1, my + 3, DR); g.put(cx, my + 3, DR); }
    else { pts = [[-3, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 0]]; for (i = 0; i < pts.length; i++) g.put(cx + pts[i][0], my + pts[i][1], KK); }
  }
  function cheeks(g, y, dx, col) { g.drect(dx, y, 2, 1, col || PK); g.drect(g.w - dx - 2, y, 2, 1, col || PK); }
  function paws(g, y, dx, fill, claw) {
    var cx = g.w / 2;
    g.ell(cx - dx, y, 3.2, 2.3, fill); g.ell(cx + dx, y, 3.2, 2.3, fill); g.commit(true);
    g.put(cx - dx - 1, y - 2, claw || W); g.put(cx - dx + 1, y - 2, claw || W); g.put(cx + dx - 2, y - 2, claw || W); g.put(cx + dx, y - 2, claw || W);
  }
  function roundEars(g, ex, ey, r, fill, inner) {
    g.ell(ex, ey, r, r, fill); g.ell(g.w - ex, ey, r, r, fill); g.commit(true);
    if (inner != null) { g.drect(ex - 1, ey - 1, 2, 2, inner); g.drect(g.w - ex - 1, ey - 1, 2, 2, inner); }
  }
  function tuft(g, cx, ty, col) { g.drect(cx - 3, ty, 2, 3, col); g.drect(cx - 1, ty - 2, 2, 5, col); g.drect(cx + 1, ty - 1, 2, 4, col); g.drect(cx + 3, ty + 1, 1, 2, col); }
  var F3 = [L, M, D];

  /* ------------------------------------------------------------------ type drawings (each returns a Grid) */
  var DRAW = {
    mole: function (f) {
      var g = new Grid(32, 32);
      roundEars(g, 8.5, 11.5, 3.4, F3, PK);
      g.ell(16, 20, 11, 9.5, F3); g.commit(true);
      g.ell(16, 24.2, 6.2, 3.6, A); g.commit(false);
      cheeks(g, 21, 6); eyes(g, f, 10, 16); nose(g, 21); mouth(g, f, 24); paws(g, 27, 8, F3);
      // cowlick and a gold star sticker
      g.drect(13, 9, 1, 3, BR); g.drect(14, 8, 1, 2, BR); g.drect(16, 8, 1, 3, BR); g.drect(17, 7, 1, 2, BR); g.drect(19, 9, 1, 3, BR); g.drect(18, 8, 1, 2, BR);
      g.put(17, 12, YL); g.put(16, 13, YL); g.put(17, 13, W); g.put(18, 13, YL); g.put(17, 14, YL);
      return g;
    },
    zippy: function (f) {
      var g = new Grid(32, 32);
      roundEars(g, 9, 10, 2.8, F3, null);
      g.ell(16, 20, 9.6, 10.4, F3); g.commit(true);
      g.ell(16, 25, 5.2, 3, A); g.commit(false);
      // goggles: strap, two lenses, bolt on the forehead
      g.drect(6, 16, 20, 3, SD); g.ell(11.5, 17.5, 4.4, 4, B); g.ell(20.5, 17.5, 4.4, 4, B); g.commit(true);
      g.ell(11.5, 17.5, 3.1, 2.7, CC); g.ell(20.5, 17.5, 3.1, 2.7, CC); g.commit(false);
      g.drect(9, 15, 2, 1, W); g.drect(18, 15, 2, 1, W);
      eyes(g, f, 10, 16.5 | 0, { w: 2, h: 3 }); g.drect(15, 17, 2, 1, B);
      nose(g, 22); mouth(g, f, 25); cheeks(g, 22, 8); paws(g, 28, 8, F3);
      g.put(16, 10, YL); g.put(15, 11, YL); g.put(16, 11, W); g.put(17, 12, YL); g.put(16, 12, YL); g.put(16, 13, YL);
      return g;
    },
    hardhat: function (f, armor) {
      var g = new Grid(32, 32);
      g.ell(16, 20, 12.4, 9.5, F3); g.commit(true);
      g.ell(16, 24.5, 6.4, 3.6, A); g.commit(false);
      cheeks(g, 22, 5); eyes(g, f, 9, 17); nose(g, 22); mouth(g, f, 25); paws(g, 28, 9, F3);
      if (armor) {
        g.ell(16, 13.5, 11.8, 7.4, [CC, B, GD], 14); g.commit(true);
        g.drect(15, 7, 2, 7, CC); g.drect(14, 9, 1, 4, B); g.drect(17, 9, 1, 4, B);
        g.rect(3, 14, 26, 2, SL.OR); g.commit(true); g.drect(5, 14, 6, 1, YL); g.drect(4, 15, 24, 1, GD);
        g.ell(16, 10.5, 2.4, 2.4, W); g.commit(true); g.put(16, 10, YL); g.put(15, 10, YL);
      } else tuft(g, 16, 9, M);
      return g;
    },
    piggy: function (f) {
      var g = new Grid(32, 32);
      g.poly([[5, 14], [5, 6], [13, 10]], M); g.poly([[27, 14], [27, 6], [19, 10]], M); g.commit(true);
      g.poly([[7, 12], [7, 9], [10, 11]], D); g.poly([[25, 12], [25, 9], [22, 11]], D); g.commit(false);
      g.ell(16, 20.5, 11, 9, F3); g.commit(true);
      cheeks(g, 20, 6, TG); eyes(g, f, 10, 15, { w: 2, h: 3 });
      g.ell(16, 23, 5, 3.4, [W, PK, SL.RD]); g.commit(true);
      g.drect(14, 22, 1, 2, KK); g.drect(17, 22, 1, 2, KK);
      if (f === 'taunt') { g.drect(14, 26, 4, 3, TG); } else if (f === 'ko') { g.drect(18, 26, 2, 3, TG); } else if (f === 'hit') g.drect(14, 26, 4, 2, KK);
      paws(g, 28, 8, F3, PK);
      // coin going into the slot on top
      g.ell(16, 8.5, 4.4, 4.6, [W, YL, GD]); g.commit(true); g.drect(15, 6, 2, 1, W);
      g.drect(11, 10, 10, 2, DR); g.drect(12, 11, 8, 1, KK);
      g.drect(26, 17, 2, 1, PK); g.put(28, 18, PK); g.put(27, 19, PK);
      return g;
    },
    mama: function (f) {
      var g = new Grid(32, 32);
      g.ell(16, 20.8, 11.6, 9.4, F3); g.commit(true);
      g.ell(16, 25, 6.2, 3.4, A); g.commit(false);
      cheeks(g, 22, 6); eyes(g, f, 10, 18);
      // lashes
      g.put(9, 17, KK); g.put(8, 16, KK); g.put(22, 17, KK); g.put(23, 16, KK);
      nose(g, 22); mouth(g, f, 25); paws(g, 28, 9, F3);
      // chin ties
      for (var i = 0; i < 8; i++) { g.put(5 + (i > 4 ? 1 : 0), 14 + i, PK); g.put(26 - (i > 4 ? 1 : 0), 14 + i, PK); }
      // bonnet: brim, crown, ribbon, flowers
      g.ell(16, 14.2, 14.6, 3.6, [A, B, CC], 18); g.commit(true);
      g.ell(16, 11.6, 8.6, 6, [A, B, CC], 14); g.commit(true);
      g.drect(8, 12, 16, 2, PK); g.drect(8, 13, 16, 1, SL.RD);
      g.drect(9, 8, 2, 2, RD); g.drect(15, 5, 2, 2, W); g.drect(21, 8, 2, 2, OR); g.put(10, 8, YL); g.put(16, 5, YL); g.put(22, 8, YL); g.put(12, 11, SL.BL); g.put(20, 11, SL.CY);
      return g;
    },
    baby: function (f) {
      var g = new Grid(20, 20);
      g.ell(10, 12, 7.8, 6.8, F3); g.commit(true);
      g.ell(10, 15.2, 4, 2.4, A); g.commit(false);
      eyes(g, f, 5, 9, { w: 3, h: 4 }); g.drect(9, 12, 2, 1, PK); cheeks(g, 13, 3);
      // curl and pacifier
      g.put(10, 5, BR); g.put(11, 4, BR); g.put(12, 4, BR); g.put(12, 5, BR); g.put(11, 6, BR);
      g.ell(10, 15.8, 2.6, 1.7, [SL.CY, BL, SL.BL]); g.commit(true); g.put(10, 15, W); g.put(10, 18, BL); g.put(9, 18, BL); g.put(11, 18, BL);
      if (f === 'taunt') g.drect(9, 17, 2, 2, TG);
      g.ell(4, 17, 2.2, 1.6, F3); g.ell(16, 17, 2.2, 1.6, F3); g.commit(true);
      return g;
    },
    jumpy: function (f) {
      var g = new Grid(32, 32), i;
      // springs and shoes under the body
      for (i = 0; i < 2; i++) {
        var fx = i ? 21 : 10, zz = [1, -1, 1, -1, 1];
        for (var k = 0; k < 5; k++) { g.put(fx + zz[k], 22 + k, ST); g.put(fx + zz[k] + 1, 22 + k, SD); g.put(fx, 22 + k, ST); }
        g.drect(fx - 3, 27, 8, 2, RD); g.drect(fx - 3, 29, 8, 1, W); g.drect(fx - 3, 27, 8, 1, SL.PK);
      }
      // tall ears
      g.ell(10, 8, 2.5, 6, F3); g.ell(22, 8, 2.5, 6, F3); g.commit(true); g.drect(10, 6, 1, 5, PK); g.drect(22, 6, 1, 5, PK);
      g.ell(16, 16, 10.6, 8.2, F3); g.commit(true);
      g.ell(16, 19.4, 5.4, 3, A); g.commit(false);
      // red headband with a star
      for (var x = 6; x < 26; x++) { if (g.get(x, 10) >= L && g.get(x, 10) <= D) g.put(x, 10, RD); if (g.get(x, 11) >= L && g.get(x, 11) <= D) g.put(x, 11, SL.DR); }
      g.put(16, 10, YL); g.put(15, 10, YL); g.put(16, 11, YL); g.put(17, 10, YL);
      eyes(g, f, 9, 12, { w: 3, h: 4 }); nose(g, 17); mouth(g, f, 19); cheeks(g, 17, 6);
      return g;
    },
    lucky: function (f) {
      var g = new Grid(32, 32);
      roundEars(g, 8.5, 11.5, 3.4, F3, PK);
      g.ell(16, 20.4, 11, 9.4, F3); g.commit(true);
      g.ell(16, 24.4, 6, 3.4, A); g.commit(false);
      cheeks(g, 21, 6, OR); eyes(g, f, 10, 16.5 | 0); nose(g, 21); mouth(g, f, 24); paws(g, 28, 8, F3);
      // stem + clover
      g.line(17, 11, 18, 7, DG); g.commit(false);
      g.ell(16.5, 3.6, 1.9, 1.9, [GR, GR, DG]); g.ell(19.6, 3.6, 1.9, 1.9, [GR, GR, DG]); g.ell(16.5, 6.4, 1.9, 1.9, [GR, GR, DG]); g.ell(19.6, 6.4, 1.9, 1.9, [GR, GR, DG]); g.commit(true);
      g.put(17, 4, W); g.put(18, 5, DG); g.put(18, 4, DG);
      g.put(7, 24, YL); g.put(6, 25, YL); g.put(8, 25, YL); g.put(7, 26, YL); g.put(24, 24, YL); g.put(23, 25, YL); g.put(25, 25, YL); g.put(24, 26, YL);
      return g;
    },
    ghost: function (f) {
      var g = new Grid(32, 32), x, y;
      // arms
      g.ell(4.6, 19, 2.2, 3.4, M); g.ell(27.4, 19, 2.2, 3.4, M); g.commit(true);
      // body: dome + sheet with a wavy hem
      for (y = 4; y < 31; y++) for (x = 5; x < 27; x++) {
        var hem = 25 + 3 * Math.abs(((x - 5) % 7) - 3.5) / 3.5 * 1.0;
        var dx = (x + 0.5 - 16) / 11, dy = (y + 0.5 - 14) / 10, inDome = dx * dx + dy * dy <= 1 && y <= 14, inSheet = y > 14 && Math.abs(x + 0.5 - 16) <= 11 && y <= hem + 1.4;
        if (!inDome && !inSheet) continue;
        var u = -dx * 0.5 - (y - 14) / 12 * 0.86, v = (x < 11 && y < 20) ? L : (x > 22 || y > 24) ? D : M;
        g.p(x, y, u > 0.5 ? L : v);
      }
      g.commit(true);
      // face
      eyes(g, f, 10, 12, { w: 3, h: 5, hi: KK });
      if (f === 'hit') g.drect(14, 18, 4, 3, KK); else if (f === 'ko') { g.put(14, 18, KK); g.put(15, 19, KK); g.put(16, 18, KK); g.put(17, 19, KK); } else if (f === 'taunt') { g.drect(13, 18, 6, 2, KK); g.drect(14, 20, 4, 3, TG); } else { g.drect(15, 18, 2, 3, KK); g.put(14, 19, KK); g.put(17, 19, KK); }
      cheeks(g, 16, 6, PK);
      return g;
    },
    iron: function (f, armor) {
      var g = new Grid(32, 32);
      if (armor) { g.poly([[14, 7], [11, 3], [18, 0], [25, 3], [22, 8], [18, 8]], RD); g.commit(true); g.drect(14, 4, 6, 1, PK); g.drect(18, 6, 5, 1, DR); }
      g.ell(16, 20, 12, 9.5, F3); g.commit(true);
      if (armor) {
        g.ell(16, 15, 12.2, 9.6, F3, 27); g.commit(true);
        g.drect(15, 6, 2, 21, L); g.drect(14, 8, 1, 17, M);
        g.drect(7, 16, 18, 3, KK);
        var i; var ex = f === 'ko' ? 0 : 1;
        if (f === 'hit') { g.put(10, 16, YL); g.put(11, 17, YL); g.put(10, 18, YL); g.put(22, 16, YL); g.put(21, 17, YL); g.put(22, 18, YL); }
        else if (f === 'ko') { g.put(10, 16, YL); g.put(12, 18, YL); g.put(12, 16, YL); g.put(10, 18, YL); g.put(11, 17, YL); g.put(20, 16, YL); g.put(22, 18, YL); g.put(22, 16, YL); g.put(20, 18, YL); g.put(21, 17, YL); }
        else if (f === 'blink') { g.drect(9, 17, 4, 1, CY); g.drect(19, 17, 4, 1, CY); }
        else { g.drect(9, 16, 4, 3, CY); g.drect(19, 16, 4, 3, CY); g.put(9, 16, W); g.put(19, 16, W); }
        g.put(8, 12, W); g.put(24, 12, W); g.put(8, 22, W); g.put(24, 22, W); g.put(11, 24, KK); g.put(13, 24, KK); g.put(19, 24, KK); g.put(21, 24, KK);
        if (f === 'taunt') { g.drect(14, 25, 4, 3, TG); }
      } else {
        tuft(g, 16, 10, M);
        g.ell(16, 24.4, 6, 3.4, L); g.commit(false);
        cheeks(g, 21, 6); eyes(g, f, 10, 16); nose(g, 21); mouth(g, f, 24);
      }
      paws(g, 28, 9, F3, SD);
      return g;
    },
    golden: function (f) {
      var g = new Grid(32, 32);
      roundEars(g, 8.5, 11.5, 3.4, F3, OR);
      g.ell(16, 20, 11, 9.5, F3); g.commit(true);
      g.ell(16, 24.2, 6.2, 3.6, A); g.commit(false);
      cheeks(g, 21, 6, OR); eyes(g, f, 10, 16); nose(g, 21, OR); mouth(g, f, 24); paws(g, 27, 8, F3, W);
      // shine stripes and sparkle crosses
      g.drect(8, 14, 1, 2, W); g.drect(9, 12, 1, 2, W); g.drect(10, 11, 2, 1, W);
      g.put(23, 13, W); g.put(22, 14, W); g.put(24, 14, W); g.put(23, 15, W); g.put(5, 22, W); g.put(4, 23, W); g.put(6, 23, W); g.put(5, 24, W);
      return g;
    },
    bomb: function (f) {
      var g = new Grid(32, 32), i;
      g.ell(16, 19.8, 11.6, 10, F3); g.commit(true);
      g.drect(13, 7, 6, 3, ST); g.drect(13, 9, 6, 1, SD); g.commit(false);
      g.rect(13, 7, 6, 3, ST); g.commit(true);
      g.drect(13, 7, 6, 1, W); g.drect(13, 9, 6, 1, SD);
      // fuse curling up and right
      var fz = [[16, 6], [17, 5], [18, 4], [19, 4], [20, 3], [21, 3], [22, 2]];
      for (i = 0; i < fz.length; i++) g.put(fz[i][0], fz[i][1], O);
      for (i = 0; i < fz.length; i++) g.put(fz[i][0], fz[i][1] - (i > 1 ? 0 : 0), CC);
      g.put(22, 2, RD); g.put(22, 1, YL);
      // disguise: glasses, nose, moustache
      g.ell(11.4, 17.4, 4.4, 4.2, W); g.ell(20.6, 17.4, 4.4, 4.2, W); g.commit(true); g.drect(15, 16, 2, 1, BR);
      for (i = 0; i < 2; i++) { var gx = i ? 20 : 11; g.put(gx - 4, 17, BR); g.put(gx + 4, 17, BR); }
      eyes(g, f, 10, 16, { w: 2, h: 3 });
      g.ell(16, 22.2, 2.9, 2.5, [W, SL.CR, SL.OR]); g.commit(true); g.put(15, 21, W);
      g.poly([[16, 25], [11, 24], [8, 26], [10, 28], [14, 27], [16, 28]], BR); g.poly([[16, 25], [21, 24], [24, 26], [22, 28], [18, 27], [16, 28]], BR); g.commit(true);
      g.put(12, 25, SL.CR); g.put(20, 25, SL.CR);
      if (f === 'taunt' || f === 'hit') g.drect(15, 29, 2, 2, TG);
      return g;
    }
  };
  var PALS = {
    mole: { L: '#f0b878', M: '#b8742f', D: '#6e3818', A: '#f6dfbe' },
    zippy: { L: '#a9f2ff', M: '#27b0ff', D: '#0f5fd0', A: '#e6fbff', B: '#ffb02e', C: '#9ff0ff' },
    hardhat: { L: '#d9c8b4', M: '#a08a74', D: '#6a5340', A: '#ecdfcf', B: '#ff9b1f', C: '#ffd070' },
    piggy: { L: '#ffc9dc', M: '#ff6fa2', D: '#d22a68', A: '#ffe0ec' },
    mama: { L: '#ecd6ff', M: '#b47af2', D: '#7a38c6', A: '#fff3b4', B: '#f2cf62', C: '#c9a232' },
    baby: { L: '#fff2e0', M: '#ffc690', D: '#ec8a50', A: '#fff8ec' },
    jumpy: { L: '#9affee', M: '#12d4bb', D: '#07877b', A: '#d5fff8' },
    lucky: { L: '#e4ff9a', M: '#7cdc34', D: '#2f9a1c', A: '#f6ffd2' },
    ghost: { L: '#ffffff', M: '#dcefff', D: '#a2c8f0' },
    iron: { L: '#e6edf5', M: '#a5b3c3', D: '#677789', A: '#cfd9e4' },
    golden: { L: '#fffbc4', M: '#ffd83d', D: '#d8940f', A: '#fff6b8' },
    bomb: { L: '#8a93a8', M: '#343946', D: '#0f1016', A: '#cfd6e2' }
  };
  var SPECS = {}; ART.MOLE_TYPES.forEach(function (k) { SPECS[k] = { type: k, gw: DRAW[k] ? (k === 'baby' ? 20 : 32) : 32 }; });
  K.SPECS = SPECS;
  function palFor(type, frozen) {
    var base = K.BASEPAL.slice(), p = PALS[type], k;
    var map = { L: 2, M: 3, D: 4, A: 5, B: 6, C: 7 };
    for (k in map) base[map[k]] = p[k] || (k === 'A' ? p.L : k === 'B' ? p.M : p.D);
    if (type === 'iron') { base[SL.CY] = '#20e3ff'; }
    if (type === 'ghost') { base[3] = 'rgba(220,239,255,.9)'; base[2] = '#ffffff'; base[4] = 'rgba(162,200,240,.92)'; }
    if (frozen) {
      for (var i = 2; i < base.length; i++) {
        if (i === 14 || i === 15) continue;
        var col = K.parseCol(base[i]), lum = (col[0] * 0.3 + col[1] * 0.59 + col[2] * 0.11) / 255;
        var lo = lum < 0.5, tt = lo ? lum * 2 : (lum - 0.5) * 2, c0 = lo ? [18, 40, 170] : [60, 140, 255], c1 = lo ? [60, 140, 255] : [205, 245, 255];
        base[i] = 'rgb(' + Math.round(c0[0] + (c1[0] - c0[0]) * tt) + ',' + Math.round(c0[1] + (c1[1] - c0[1]) * tt) + ',' + Math.round(c0[2] + (c1[2] - c0[2]) * tt) + ')';
      }
    }
    return base;
  }
  var cvKey = 0;
  // build a type's grid (any size) composited onto its sprite grid (32 or the King's 64) and turn it into a canvas
  function moleSprite(type, face, armor) {
    var fz = face === 'frozen', f0 = fz ? 'idle' : face, key = type + '|' + face + '|' + (armor ? 1 : 0), s = C[key];
    if (s) return s;
    var g = DRAW[type](f0, armor), big = g;
    if (g.w !== 32) { big = new Grid(32, 32); big.blit(g, (32 - g.w) / 2, 11); }
    big.rim();
    if (fz) { big.put(9, 12, W); big.put(10, 12, W); big.put(9, 13, W); big.put(22, 10, W); big.put(23, 10, W); big.put(21, 25, W); big.put(22, 25, W); }
    return (C[key] = big.toCanvas(palFor(type, fz), K.pxS));
  }
  K.moleSprite = moleSprite;

  function variant(spr, kind, key) {
    var k = key + '|' + kind, s = C[k];
    if (s) return s;
    var cv = document.createElement('canvas'); cv.width = spr.width; cv.height = spr.height; var c = cv.getContext('2d');
    c.imageSmoothingEnabled = false; c.drawImage(spr, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = kind === 'white' ? '#ffffff' : '#ffe27a'; c.fillRect(0, 0, cv.width, cv.height);
    return (C[k] = cv);
  }

  /* ------------------------------------------------------------------ DRAW MOLE */
  var FACE = { idle: 'idle', hit: 'hit', ko: 'ko', taunt: 'taunt', frozen: 'frozen' };
  var TIP = { bomb: [22.5, 1.5] };     // sprite-grid fuse tip
  function sprite(c, spr, kk, szu) { szu = szu || SZ; c.drawImage(spr, -szu / 2 * kk, -BASE * kk, szu * kk, szu * kk); }

  ART.drawMole = function (ctx, type, x, y, r, s) {
    s = s || EMPTY;
    var rise = s.rise == null ? 1 : s.rise;
    if (rise <= 0.003) return;
    var pose = s.pose || 'idle', t = s.t || 0, k = r / 50, armor = s.armor !== false, dpr = K.dpr;
    var q = Math.max(1, Math.round(4 * k * dpr)) / dpr, kk = q / 4;     // css px per logical pixel (integer device px), kk = scale in the old 128-unit space
    var ph = x * 0.013 + y * 0.007, face = FACE[pose] || 'idle';
    if (pose === 'idle') { var cyc = (t * 0.8 + ph * 3) % 3.4; if (cyc > 3.22) face = 'blink'; }
    var spr = moleSprite(type, face, armor);
    var al = s.alpha == null ? 1 : s.alpha, sq = s.squash || 0;
    var sx = 1 + 0.3 * sq, sy = 1 - 0.38 * sq, dx = 0, dy = 0, skew = 0;
    var lift = (1 - rise) * 128 * kk, baseY = y + r * 0.4;
    if (pose === 'idle') { if (((t * 2.6 + ph * 5) % 2) < 1) dy -= q; }
    else if (pose === 'taunt') { dx = (Math.floor(t * 12) % 2 ? 1 : -1) * q * 0.5; dy = -(Math.floor(t * 12) % 2) * q; }
    else if (pose === 'hit') { dx = (Math.floor(t * 40) % 2 ? 1 : -1) * q * 0.5 * sq; }
    else if (pose === 'ko') { sx *= Math.cos(t * 13); if (Math.abs(sx) < 0.12) sx = sx < 0 ? -0.12 : 0.12; }
    if (type === 'jumpy' && pose !== 'ko') dy -= Math.round((r * 0.34 + Math.abs(Math.sin(t * 5 + ph)) * r * 0.2) / q) * q;
    if (type === 'ghost') { al *= 0.78 + 0.1 * Math.sin(t * 8.3 + ph) + 0.05 * Math.sin(t * 21 + ph); dy -= Math.round((r * 0.22 + (3 + 3 * Math.sin(t * 3 + ph)) * k) / q) * q; skew = Math.sin(t * 4.6 + ph) * 0.09; }
    if (pose === 'frozen') { sy = 1; sx = 1; dx = 0; dy = 0; }
    ctx.imageSmoothingEnabled = false;
    // neon halo behind the sprite
    if (rise > 0.2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.2 * Math.min(1, rise); var hs = r * 2.7; ctx.drawImage(type === 'golden' ? C.glowY : C.glowC, x - hs / 2, baseY + lift - hs * 0.78, hs, hs); ctx.restore(); }
    // golden beam (before the clip, so it reaches the sky)
    if (type === 'golden' && rise > 0.05) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * Math.min(1, rise * 1.5) * (0.6 + 0.2 * Math.sin(t * 3));
      var bw = r * 1.5, bh = r * 7; ctx.drawImage(C.beam, x - bw / 2, y - bh + r * 0.4, bw, bh); ctx.restore();
    }
    // zippy afterimages and speed streaks
    if (type === 'zippy' && pose === 'idle') {
      ctx.save(); ctx.beginPath(); ctx.rect(x - r * 3.2, y - r * 7, r * 6.4, r * 7.8); ctx.clip();
      for (var i = 1; i <= 2; i++) {
        ctx.globalAlpha = al * 0.26 / i; ctx.save(); ctx.translate(x - Math.round(i * r * 0.34 / q) * q, baseY + lift); ctx.scale(sx, sy); sprite(ctx, spr, kk); ctx.restore();
      }
      ctx.globalAlpha = al * 0.9; ctx.fillStyle = '#f2fbff';
      for (i = 0; i < 3; i++) { var ly = Math.round((baseY + lift - r * (0.5 + i * 0.35)) / q) * q, lx = x - r * (0.95 + ((t * 5 + i * 0.37) % 1) * 0.6); ctx.fillRect(lx - r * 0.5, ly, r * 0.5, q * 0.7); }
      ctx.restore();
    }
    // shiny / gold glow behind
    if (s.shiny) {
      var gl = variant(spr, 'gold', type + '|' + face + '|gl|' + (armor ? 1 : 0));
      ctx.save(); ctx.beginPath(); ctx.rect(x - r * 3, y - r * 7, r * 6, r * 7.8); ctx.clip();
      ctx.globalAlpha = al * (0.5 + 0.25 * Math.sin(t * 5)); ctx.translate(x, baseY + lift); ctx.scale(1.12 * sx, 1.1 * sy); ctx.translate(0, -r * 0.05); sprite(ctx, gl, kk); ctx.restore();
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(x - r * 3.2, y - r * 7, r * 6.4, r * 7.8); ctx.clip();
    ctx.globalAlpha = al;
    ctx.translate(Math.round((x + dx) * dpr) / dpr, Math.round((baseY + lift + dy) * dpr) / dpr);
    if (skew) ctx.transform(1, 0, skew, 1, 0, 0);
    ctx.scale(sx, sy);
    sprite(ctx, spr, kk);
    if (s.flash > 0.01) { ctx.globalAlpha = al * Math.min(1, s.flash) * 0.9; sprite(ctx, variant(spr, 'white', type + '|' + face + '|' + (armor ? 1 : 0) + '|wh'), kk); }
    ctx.restore();
    ctx.imageSmoothingEnabled = true;
    var topY = baseY + lift + dy - 96 * kk * Math.abs(sy);
    // bomb fuse spark
    if (type === 'bomb' && rise > 0.5) {
      var fx = x + (TIP.bomb[0] - 16) * q * sx, fy = baseY + lift + dy - (28 - TIP.bomb[1]) * q * sy, fl = 0.7 + 0.3 * Math.sin(t * 30);
      ctx.save(); ctx.globalAlpha = al; ctx.translate(fx, fy); ctx.rotate(t * 8);
      var ss = r * 0.42 * fl; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(C.glow, -ss * 1.4, -ss * 1.4, ss * 2.8, ss * 2.8);
      ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(C.sparkle, -ss / 2, -ss / 2, ss, ss); ctx.restore();
    }
    // glints (golden / lucky / shiny)
    if (type === 'golden' || type === 'lucky' || s.shiny) {
      var n = type === 'golden' ? 4 : 3;
      for (i = 0; i < n; i++) {
        var gp = (t * 1.3 + i * 0.37 + ph) % 1, gs = Math.sin(gp * PI) * r * 0.36;
        if (gs < 1) continue;
        ctx.save(); ctx.globalAlpha = al * rise; ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(C.sparkle, x + Math.cos(i * 2.4 + 0.7) * r * 0.78 - gs / 2, topY + r * (0.35 + 0.5 * U.hash(i + 3)) * 1.2 - gs / 2 + r * 0.3, gs, gs); ctx.restore();
      }
    }
    // pose decorations
    if (pose === 'hit' && sq > 0.05) {
      var sz = r * (0.5 + 0.35 * sq);
      ctx.save(); ctx.translate(x + r * 0.55, topY - r * 0.05); ctx.rotate(Math.floor(t * 6) * 0.5); ctx.drawImage(C.star, -sz / 2, -sz / 2, sz, sz); ctx.restore();
    } else if (pose === 'ko') {
      for (i = 0; i < 3; i++) {
        var a = t * 5 + i * TAU / 3, ss2 = r * 0.34;
        ctx.save(); ctx.translate(x + Math.cos(a) * r * 0.62, topY + r * 0.1 + Math.sin(a) * r * 0.16); ctx.globalAlpha = al; ctx.drawImage(C.star, -ss2 / 2, -ss2 / 2, ss2, ss2); ctx.restore();
      }
    } else if (pose === 'frozen') {
      var fz = r * 0.3 * (0.6 + 0.4 * Math.sin(t * 6)); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.9;
      ctx.drawImage(C.sparkle, x - r * 0.5 - fz / 2, topY + r * 0.6, fz, fz); ctx.drawImage(C.sparkle, x + r * 0.45 - fz / 2, topY + r * 0.9, fz * 0.8, fz * 0.8); ctx.restore();
    }
    if (s.hpFrac != null && s.hpFrac < 1 && s.hpFrac >= 0) {
      var bw2 = Math.round(r * 1.15), bh2 = Math.max(4, Math.round(r * 0.16)), bx = Math.round(x - bw2 / 2), by = Math.round(topY - r * 0.34);
      ctx.fillStyle = '#0b0516'; ctx.fillRect(bx - 2, by - 2, bw2 + 4, bh2 + 4);
      ctx.fillStyle = '#2a1a5a'; ctx.fillRect(bx, by, bw2, bh2);
      ctx.fillStyle = s.hpFrac > 0.5 ? '#7dff4a' : s.hpFrac > 0.25 ? '#ffe14a' : '#ff3b4f'; ctx.fillRect(bx, by, Math.max(2, Math.round(bw2 * s.hpFrac)), bh2);
      ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(bx, by, Math.max(2, Math.round(bw2 * s.hpFrac)), 1);
    }
  };

  /* ------------------------------------------------------------------ THE KING (64x64 pixel boss) */
  var KPAL = null;
  function kingPal() {
    if (KPAL) return KPAL;
    var p = K.BASEPAL.slice();
    p[2] = '#d6c8e6'; p[3] = '#9a84b0'; p[4] = '#5a456f'; p[5] = '#f4effa'; p[6] = '#d62839'; p[7] = '#ffcb3a';
    return (KPAL = p);
  }
  function kingGrid(face, crown) {
    var g = new Grid(64, 64), i, pts;
    var ang = face === 'angry';
    // scepter
    g.rect(51, 12, 3, 49, CC); g.commit(true); g.drect(51, 12, 1, 49, W); g.drect(53, 12, 1, 49, GD);
    g.ell(52.5, 9, 4.4, 4.4, [PK, RD, DR]); g.commit(true); g.put(51, 7, W); g.put(52, 7, W);
    // robe
    g.poly([[7, 63], [5, 50], [11, 41], [21, 37], [43, 37], [53, 41], [59, 50], [57, 63]], RD);
    g.poly([[40, 39], [53, 41], [59, 50], [57, 63], [42, 63]], DR);
    g.poly([[7, 63], [5, 50], [11, 41], [16, 40], [14, 63]], PK);
    g.commit(true);
    g.drect(27, 40, 10, 23, DR); g.drect(26, 40, 1, 23, CC); g.drect(37, 40, 1, 23, CC); g.drect(6, 59, 52, 3, CC); g.drect(6, 61, 52, 1, GD);
    for (i = 0; i < 3; i++) { g.drect(30, 44 + i * 6, 2, 2, CC); g.drect(33, 44 + i * 6, 2, 2, CC); }
    // ears
    g.ell(16, 16, 4.8, 4.8, [L, M, D]); g.ell(48, 16, 4.8, 4.8, [L, M, D]); g.commit(true); g.drect(15, 15, 3, 3, PK); g.drect(46, 15, 3, 3, PK);
    // ermine collar
    g.ell(32, 40, 22.5, 6, [W, A, L]); g.commit(true);
    for (i = 0; i < 8; i++) { g.drect(14 + i * 5 + (i > 3 ? 1 : 0), 39 + (i % 2) * 2, 1, 2, KK); }
    // head
    g.ell(32, 25, 17.6, 15.6, [L, M, D]); g.commit(true);
    g.ell(32, 31.5, 9.8, 6.4, A); g.commit(false);
    g.drect(17, 29, 3, 2, PK); g.drect(44, 29, 3, 2, PK);
    // eyes (5x5) with brows
    var ex = 20, ey = 21, s, x0;
    for (s = 0; s < 2; s++) {
      x0 = s ? 64 - ex - 5 : ex;
      if (face === 'hit') { pts = s ? [[4, 0], [3, 1], [2, 2], [1, 3], [0, 3], [3, 3], [4, 4]] : [[0, 0], [1, 1], [2, 2], [3, 3], [4, 3], [1, 3], [0, 4]]; pts = s ? [[4, 0], [3, 1], [2, 2], [3, 3], [4, 4]] : [[0, 0], [1, 1], [2, 2], [1, 3], [0, 4]]; for (i = 0; i < pts.length; i++) { g.put(x0 + pts[i][0], ey + pts[i][1], KK); g.put(x0 + pts[i][0] + (s ? -1 : 1), ey + pts[i][1], KK); } }
      else if (face === 'ko') { pts = [[0, 0], [4, 0], [1, 1], [3, 1], [2, 2], [1, 3], [3, 3], [0, 4], [4, 4]]; for (i = 0; i < pts.length; i++) g.put(x0 + pts[i][0], ey + pts[i][1], KK); }
      else if (face === 'taunt') { pts = [[0, 3], [0, 2], [1, 1], [2, 0], [3, 0], [4, 1], [4, 2], [4, 3]]; for (i = 0; i < pts.length; i++) g.put(x0 + pts[i][0], ey + pts[i][1], KK); }
      else { g.drect(x0, ey, 5, 5, ang ? RD : KK); g.put(x0, ey, W); g.put(x0 + 1, ey, W); g.put(x0, ey + 1, W); g.put(x0 + (s ? 3 : 2), ey + 4, ang ? DR : D); }
      if (face !== 'hit' && face !== 'taunt') {
        for (i = 0; i < 6; i++) { var bxx = s ? x0 + 5 - i : x0 - 1 + i, byy = ey - 3 - (ang ? (5 - i) * 0.55 | 0 : 0) + (ang ? 0 : (i > 3 ? 1 : 0)); g.put(bxx, byy, D); g.put(bxx, byy - 1, D); }
      }
    }
    // nose and mouth
    g.ell(32, 28, 3.6, 2.6, [W, PK, SL.CR]); g.commit(true); g.put(31, 27, W);
    if (face === 'taunt') { g.drect(28, 34, 8, 2, KK); g.drect(29, 36, 6, 4, TG); g.drect(32, 37, 1, 2, DR); }
    else if (face === 'hit') g.drect(30, 34, 4, 3, KK); else if (face === 'ko') { g.drect(36, 34, 3, 4, TG); g.drect(28, 34, 6, 1, KK); }
    // moustache
    for (s = 0; s < 2; s++) {
      var m = s ? -1 : 1, cx = 32;
      g.poly([[cx, 30], [cx - m * 8, 29], [cx - m * 15, 31], [cx - m * 17, 35], [cx - m * 15, 39], [cx - m * 12, 37], [cx - m * 14, 34], [cx - m * 9, 35], [cx - m * 4, 36], [cx, 34]], W);
      g.commit(true);
      g.drect(cx - m * 8 - (s ? 0 : 0), 31, 1, 1, L); g.drect(cx - m * 12, 33, 1, 1, L);
    }
    // paws: right on the staff, left resting
    g.ell(52.5, 49, 5, 4.4, [L, M, D]); g.ell(13, 53, 5.4, 4.4, [L, M, D]); g.commit(true);
    g.drect(50, 45, 1, 2, W); g.drect(52, 45, 1, 2, W); g.drect(54, 45, 1, 2, W); g.drect(10, 56, 1, 2, W); g.drect(13, 56, 1, 2, W); g.drect(16, 56, 1, 2, W);
    // crown or bump
    if (crown) {
      g.poly([[19, 16], [19, 4], [26, 10], [32, 1], [38, 10], [45, 4], [45, 16]], CC); g.rect(18, 13, 28, 5, CC); g.commit(true);
      g.drect(19, 14, 26, 1, W); g.drect(19, 17, 26, 1, GD); g.drect(20, 5, 1, 8, W);
      g.drect(19, 4, 2, 2, RD); g.drect(31, 2, 2, 3, SL.BL); g.drect(44, 4, 2, 2, RD);
      for (i = 0; i < 6; i++) g.drect(22 + i * 4, 15, 2, 2, i % 2 ? SL.BL : RD);
    } else {
      for (i = 0; i < 5; i++) { var tx = 20 + i * 6; g.poly([[tx - 3, 14], [tx + (i - 2), 7 + (i % 2) * 3], [tx + 3, 14]], M); }
      g.commit(true);
      g.ell(41, 11, 4.2, 4.2, [W, PK, SL.CR]); g.commit(true); g.put(39, 9, W);
      g.rect(20, 9, 8, 4, SL.CR); g.commit(true); g.drect(22, 10, 1, 2, BR); g.drect(25, 10, 1, 2, BR);
    }
    return g;
  }
  function kingSprite(face, crown) {
    var key = 'king|' + face + '|' + (crown ? 1 : 0), s = C[key];
    if (s) return s;
    var g = kingGrid(face, crown); g.rim();
    return (C[key] = g.toCanvas(kingPal(), K.pxS));
  }
  K.kingSprite = kingSprite;
  ART.drawKing = function (ctx, x, y, r, s) {
    s = s || EMPTY;
    var rise = s.rise == null ? 1 : s.rise, pose = s.pose || 'idle', t = s.t || 0, rage = s.rage || 0, crown = s.crown !== false, sq = s.squash || 0;
    var cy = y + r * 0.38, R = r * 2.2, dpr = K.dpr;
    ART.drawHoleBack(ctx, x, cy, R, { rage: rage });
    if (rise > 0.003) {
      var face = pose === 'hit' ? 'hit' : pose === 'ko' ? 'ko' : pose === 'taunt' ? 'taunt' : rage > 0.5 ? 'angry' : 'idle';
      var spr = kingSprite(face, crown), q = Math.max(1, Math.round(r * 0.0195 * 4 * dpr)) / dpr, kk = q / 4, baseY = cy + R * 0.4, lift = (1 - rise) * 262 * kk;
      var sx = 1 + 0.18 * sq, sy = 1 - 0.28 * sq, dx = 0;
      if (pose === 'idle') { if (((t * 2.2) % 2) < 1) baseY -= q; dx = (Math.floor(t * 38) % 2 ? 1 : -1) * rage * q * 0.6; }
      else if (pose === 'taunt') dx = (Math.floor(t * 10) % 2 ? 1 : -1) * q * 0.5;
      var al = s.alpha == null ? 1 : s.alpha;
      if (rage > 0.05) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = rage * (0.3 + 0.1 * Math.sin(t * 9)); var gs = r * 7; ctx.drawImage(C.glowRed, x - gs / 2, baseY - gs * 0.8, gs, gs); ctx.restore(); }
      ctx.save(); ctx.beginPath(); ctx.rect(x - r * 5, y - r * 9, r * 10, (cy + R * 0.8) - (y - r * 9)); ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = al; ctx.translate(Math.round((x + dx) * dpr) / dpr, Math.round((baseY + lift) * dpr) / dpr); ctx.scale(sx, sy);
      ctx.drawImage(spr, -128 * kk, -240 * kk, 256 * kk, 256 * kk);
      if (s.flash > 0.01) { ctx.globalAlpha = al * Math.min(1, s.flash) * 0.85; ctx.drawImage(variant(spr, 'white', 'king|' + face + '|' + (crown ? 1 : 0) + '|wh'), -128 * kk, -240 * kk, 256 * kk, 256 * kk); }
      ctx.restore(); ctx.imageSmoothingEnabled = true;
      var topY = baseY + lift - 232 * kk * sy;
      if (pose === 'hit' && sq > 0.05) { var sz = r * (0.9 + 0.5 * sq); ctx.save(); ctx.translate(x + r * 1.5, topY + r * 0.4); ctx.rotate(Math.floor(t * 6) * 0.5); ctx.drawImage(C.star, -sz / 2, -sz / 2, sz, sz); ctx.restore(); }
      else if (pose === 'ko') { for (var i = 0; i < 4; i++) { var a = t * 4 + i * TAU / 4, s2 = r * 0.6; ctx.save(); ctx.translate(x + Math.cos(a) * r * 1.5, topY + r * 0.9 + Math.sin(a) * r * 0.3); ctx.drawImage(C.star, -s2 / 2, -s2 / 2, s2, s2); ctx.restore(); } }
    }
    ART.drawHoleFront(ctx, x, cy, R, { ring: rage > 0.02 ? 3 : 0 });
  };

  K.clover = function (c, x, y, r) {   // vector clover for the 'clover' icon
    var cols = ['#7bf08a', '#35c45c'];
    for (var i = 0; i < 4; i++) {
      var a = i * PI / 2 + PI / 4, lx = x + Math.cos(a) * r * 0.62, ly = y + Math.sin(a) * r * 0.62;
      c.save(); c.translate(lx, ly); c.rotate(a + PI / 2);
      c.beginPath(); c.moveTo(0, r * 0.55); c.bezierCurveTo(-r * 0.95, r * 0.1, -r * 0.6, -r * 0.75, 0, -r * 0.28); c.bezierCurveTo(r * 0.6, -r * 0.75, r * 0.95, r * 0.1, 0, r * 0.55); c.closePath();
      c.fillStyle = RG(c, -r * 0.2, -r * 0.1, 1, r * 1.1, [0, cols[0], 1, cols[1]]); c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#17803a'; c.lineJoin = 'round'; c.stroke();
      c.restore();
    }
    circ(c, x, y, r * 0.16); c.fillStyle = '#17803a'; c.fill();
  };
  K.builders.push(function () {
    ART.MOLE_TYPES.forEach(function (t) {
      ['idle', 'blink', 'hit', 'ko', 'taunt', 'frozen'].forEach(function (f) { moleSprite(t, f, true); });
      if (t === 'hardhat' || t === 'iron') ['idle', 'blink', 'hit', 'ko'].forEach(function (f) { moleSprite(t, f, false); });
    });
  });
})(typeof window !== 'undefined' ? window : this);
