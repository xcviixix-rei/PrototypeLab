/* art-bots.js (pixel-art Whack-Bots and the hand mallet) - part of the Molehill Millionaire art (see art-core.js for the API). Plain script.
 * Bot body 32x40 px and head 22x22 px (3 units per pixel), mallets on small grids, all through the same pixel-grid pipeline as the moles
 * (dark pixel outline, neon rim pixels, nearest-neighbour scaling). The spring base, shadow and gag effects are drawn with square pixels. */
(function (global) {
  'use strict';
  var ART = global.ART;
  if (!global.ART || !global.ART._) { console.error('art-bots.js: art-core.js is missing or stale (ART._ undefined). Hard-reload the page (Ctrl/Cmd+Shift+R) to clear the cache.'); return; }
  var K = ART._, C = K.C, mk = K.mk, E = U.ease, Grid = K.Grid, SL = K.SL, EMPTY = K.EMPTY;
  var TAU = Math.PI * 2, PI = Math.PI;
  /* ------------------------------------------------------------------ WHACK-BOTS */
  var GW = 96, GH = 120, GFX = 48, GFY = 116;      // body sprite box (units), feet point
  var PIV = { stand: [70, 82], bonk: [70, 54], limp: [68, 88] };   // right hand (mallet pivot, units) per body pose
  var PAL = {
    n: { body: ['#8ef5ea', '#1fa6a0', '#0b5f5e'], dome: ['#ffffff', '#dfe8f2', '#8c99aa'], trim: '#ff2bd6', plate: ['#fff9e6', '#ffd9a0'], lamp: '#ff2bd6', claw: ['#f4f7fa', '#a7b3c1'], coil: '#d9e2ec', eye: '#7ff8ff', eyeGlow: 'rgba(32,227,255,.38)', face: ['#1c2150', '#0a0f2a'] },
    v: { body: ['#fff6c0', '#f5b82e', '#a9740e'], dome: ['#fffbe0', '#f7d56e', '#b8861c'], trim: '#ff8a1f', plate: ['#fffdf0', '#ffefb8'], lamp: '#20e3ff', claw: ['#fff8d8', '#d9a52a'], coil: '#f5d36a', eye: '#ffe14a', eyeGlow: 'rgba(255,225,74,.4)', face: ['#2a1a50', '#0f0826'] },
    s: { body: ['#7a7a82', '#44444c', '#1c1c22'], dome: ['#8e8e96', '#52525a', '#24242a'], trim: '#5a3a4a', plate: ['#80808a', '#54545c'], lamp: '#2a2a2e', claw: ['#9a9aa2', '#5a5a62'], coil: '#8a8a92', eye: '#9a7a30', eyeGlow: 'rgba(255,200,80,.25)', face: ['#1c1c22', '#0c0c10'] }
  };
  // palette slots (above the shared ones in art-core)
  var bL = 30, bM = 31, bD = 32, dL = 33, dM = 34, dD = 35, TR = 36, pL = 37, pM = 38, LP = 39, cL = 40, cD = 41, CO = 42, EY = 43, EG = 44, FA = 45, FB = 46;
  var W = SL.W, KK = SL.K, RD = SL.RD, YL = SL.YL, CY = SL.CY;
  var _pals = {};
  function botPal(pk) {
    if (_pals[pk]) return _pals[pk];
    var P = PAL[pk], p = K.BASEPAL.slice(); while (p.length < 48) p.push('#f0f');
    p[bL] = P.body[0]; p[bM] = P.body[1]; p[bD] = P.body[2]; p[dL] = P.dome[0]; p[dM] = P.dome[1]; p[dD] = P.dome[2]; p[TR] = P.trim; p[pL] = P.plate[0]; p[pM] = P.plate[1]; p[LP] = P.lamp;
    p[cL] = P.claw[0]; p[cD] = P.claw[1]; p[CO] = P.coil; p[EY] = P.eye; p[EG] = P.eyeGlow; p[FA] = P.face[0]; p[FB] = P.face[1];
    return (_pals[pk] = p);
  }
  function rrect(g, x, y, w, h, fill) {   // rounded-corner rectangle (corners cut one pixel)
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
      if ((xx === 0 || xx === w - 1) && (yy === 0 || yy === h - 1)) continue;
      g.p(x + xx, y + yy, typeof fill === 'function' ? fill(xx, yy, w, h) : fill);
    }
  }
  function tube(g, x0, y0, x1, y1) {
    g.line(x0, y0, x1, y1, cD); g.line(x0 + 1, y0, x1 + 1, y1, cD); g.commit(true);
    g.line(x0, y0, x1, y1, cL); g.put(x0, y0, cL);
  }
  function claw(g, x, y, dir) {   // dir: 0 down, 1 up, 2 left, 3 right
    var o = dir === 1 ? [[0, 0, 1, -1], [2, 0, 1, -1]] : dir === 2 ? [[0, 0, -1, 0], [0, 2, -1, 0]] : dir === 3 ? [[0, 0, 1, 0], [0, 2, 1, 0]] : [[0, 0, 0, 1], [2, 0, 0, 1]];
    g.drect(x, y, 3, 2, cD); g.put(x + 1, y, cL);
    for (var i = 0; i < o.length; i++) { g.put(x + o[i][0] + (dir === 2 ? 0 : 0), y + o[i][1] + (dir === 1 ? -1 : 2), cL); }
  }
  function bodyGrid(v, vet, soot) {
    var g = new Grid(32, 40), i;
    // arms first (torso covers the shoulders)
    if (v === 'stand') { tube(g, 10, 23, 8, 29); claw(g, 7, 30, 0); tube(g, 21, 23, 23, 27); }
    else if (v === 'bonk') { tube(g, 10, 23, 8, 29); claw(g, 7, 30, 0); tube(g, 21, 22, 23, 18); }
    else if (v === 'limp') { tube(g, 10, 23, 9, 31); claw(g, 8, 32, 0); tube(g, 21, 23, 22, 29); }
    else if (v === 'read') { tube(g, 10, 23, 9, 30); claw(g, 8, 31, 0); tube(g, 21, 23, 23, 30); claw(g, 22, 31, 0); }
    else if (v === 'cheer') { tube(g, 10, 22, 6, 15); claw(g, 4, 11, 1); tube(g, 22, 22, 26, 15); claw(g, 25, 11, 1); }
    else if (v === 'short') { tube(g, 10, 22, 5, 24); claw(g, 2, 23, 2); tube(g, 22, 22, 27, 20); claw(g, 28, 19, 3); }
    g.commit(false);
    // torso: left-to-right bands (dark, mid, light, mid, dark)
    rrect(g, 8, 20, 16, 13, function (xx, yy, w) { return xx < 2 ? bD : xx < 4 ? bM : xx < 7 ? bL : xx < w - 3 ? bM : bD; });
    g.commit(true);
    g.drect(9, 30, 14, 2, TR); g.drect(9, 30, 14, 1, W); g.put(11, 31, KK); g.put(14, 31, KK); g.put(17, 31, KK); g.put(20, 31, KK);
    rrect(g, 11, 22, 10, 7, function (xx, yy) { return yy < 3 ? pL : pM; }); g.commit(true);
    if (vet) { g.put(16, 24, RD); g.put(15, 25, RD); g.put(16, 25, W); g.put(17, 25, RD); g.put(14, 26, RD); g.put(18, 26, RD); g.put(15, 27, RD); g.put(17, 27, RD); }
    else { g.drect(15, 24, 2, 3, LP); g.put(15, 24, W); }
    g.put(11, 22, KK); g.put(20, 22, KK); g.put(11, 28, KK); g.put(20, 28, KK);
    g.put(9, 22, cD); g.put(22, 22, cD);
    if (soot) { g.put(12, 24, KK); g.put(13, 25, KK); g.put(19, 28, KK); g.put(20, 29, KK); }
    g.rim();
    return g;
  }
  function headGrid(hv, pk) {
    var g = new Grid(22, 22), soot = pk === 's', vet = pk === 'v', i, ex = [7, 13];
    // antenna + bulb, ear bolts
    g.line(11, 4, 11, 7, cD); g.commit(true);
    g.ell(11, 2, 1.8, 1.8, [W, LP, LP]); g.commit(true); g.put(10, 1, W);
    g.rect(0, 11, 3, 6, TR); g.rect(19, 11, 3, 6, TR); g.commit(true);
    // dome
    g.ell(11, 12.4, 8.8, 7.8, [dL, dM, dD]); g.commit(true);
    g.put(7, 6, W); g.put(8, 5, W); g.put(9, 5, W);
    // face plate
    rrect(g, 4, 10, 14, 9, function (xx, yy) { return yy < 4 ? FA : FB; });
    g.commit(true);
    g.drect(5, 10, 12, 1, TR); g.drect(4, 11, 1, 7, TR); g.drect(17, 11, 1, 7, TR);
    g.drect(6, 11, 4, 1, FA);
    var eg = function (x, y) { g.put(x - 1, y, EG); g.put(x + 2, y, EG); g.put(x - 1, y + 1, EG); g.put(x + 2, y + 1, EG); g.drect(x, y - 1, 2, 1, EG); g.drect(x, y + 2, 2, 1, EG); };
    for (i = 0; i < 2; i++) {
      var x = ex[i], y = 13;
      if (hv === 'on') { eg(x, y); g.drect(x, y, 2, 2, EY); g.put(x, y, W); }
      else if (hv === 'dim') { g.drect(x - 1, y, 4, 1, FB); g.drect(x, y + 1, 2, 1, EY); }
      else if (hv === 'zap') { g.put(x - 1, y - 1, YL); g.put(x, y, YL); g.put(x - 1, y + 1, YL); g.put(x + 1, y + 1, YL); g.put(x + 2, y + 2, YL); g.put(x, y + 2, W); }
      else if (hv === 'x') { g.put(x - 1, y - 1, RD); g.put(x + 1, y - 1, RD); g.put(x, y, RD); g.put(x - 1, y + 1, RD); g.put(x + 1, y + 1, RD); }
      else if (hv === 'swirl') { g.drect(x - 1, y - 1, 3, 3, W); g.put(x, y, RD); g.put(x + 1, y - 1, RD); g.put(x - 1, y + 1, RD); }
      else if (hv === 'happy') { g.put(x - 1, y + 1, EY); g.put(x, y, EY); g.put(x + 1, y, EY); g.put(x + 2, y + 1, EY); g.put(x, y - 1, EG); g.put(x + 1, y - 1, EG); }
      else { g.drect(x, y, 2, 2, hv === 'sootOn' ? SL.GD : SL.SD); if (hv === 'sootOn') { g.put(x - 1, y, EG); g.put(x + 2, y, EG); } g.put(x, y, KK); }
    }
    // mouth
    if (hv === 'happy') { g.put(9, 17, EY); g.put(10, 18, EY); g.put(11, 18, EY); g.put(12, 17, EY); }
    else if (hv === 'x' || hv === 'swirl' || soot) { g.put(8, 17, SL.CR); g.put(9, 16, SL.CR); g.put(10, 17, SL.CR); g.put(11, 16, SL.CR); g.put(12, 17, SL.CR); g.put(13, 16, SL.CR); }
    else { g.put(8, 17, SL.CR); g.put(10, 17, SL.CR); g.put(12, 17, SL.CR); g.put(14, 17, SL.CR); }
    if (hv === 'x') { g.drect(12, 6, 4, 2, dD); g.put(11, 4, KK); g.put(13, 3, KK); g.put(15, 4, KK); }
    if (soot) { g.drect(6, 6, 3, 2, dD); g.drect(14, 8, 2, 2, dD); }
    g.rim();
    return g;
  }
  function botBody(v, pk) {
    var key = 'bb|' + v + '|' + pk, s = C[key];
    if (s) return s;
    return (C[key] = bodyGrid(v, pk === 'v', pk === 's').toCanvas(botPal(pk), K.pxS3 || 3));
  }
  function botHead(hv, pk) {
    var key = 'bh|' + hv + '|' + pk, s = C[key];
    if (s) return s;
    return (C[key] = headGrid(hv, pk).toCanvas(botPal(pk), K.pxS3 || 3));
  }
  // the old vector API used by the 'bot' icon: draw the head (and nothing else) at body coordinates
  K.headFig = function (c, hv, P) { var pk = P === PAL.s ? 's' : P === PAL.v ? 'v' : 'n'; c.imageSmoothingEnabled = false; c.drawImage(botHead(hv, pk), 15, 2, 66, 66); c.imageSmoothingEnabled = true; };
  K.PAL = PAL;
  function malletSprite() {
    if (C.mallet) return C.mallet;
    var g = new Grid(14, 20);
    g.rect(6, 7, 2, 12, SL.CR); g.commit(true); g.put(6, 7, W); g.drect(6, 12, 2, 1, RD); g.drect(6, 15, 2, 1, RD);
    rrect(g, 1, 1, 12, 8, function (xx, yy, w) { return xx < 3 || xx >= w - 3 ? SL.YL : yy < 2 ? SL.PK : SL.RD; }); g.commit(true);
    g.drect(4, 2, 5, 1, W); g.drect(1, 8, 12, 1, SL.DR); g.drect(10, 2, 2, 6, SL.OR); g.drect(2, 2, 1, 6, W);
    g.put(5, 18, cL); g.put(8, 18, cL);
    g.rim();
    var pal = K.BASEPAL.slice(); pal[cL] = '#f4f7fa'; while (pal.length < 48) pal.push('#f0f');
    return (C.mallet = g.toCanvas(pal, K.pxS3 || 3));
  }
  function drawMallet(ctx, k, ang, piv) {
    ctx.save(); ctx.translate((piv[0] - GFX) * k, (piv[1] - GFY) * k); ctx.rotate(ang); ctx.imageSmoothingEnabled = false; ctx.drawImage(malletSprite(), -21 * k, -57 * k, 42 * k, 60 * k); ctx.restore();
  }
  // pixel spring + base, drawn with squares of `p` css px
  function drawSpring(ctx, k, top, foot, pk) {
    var P = PAL[pk], p = Math.max(1, 3 * k), n = 5, zx = 8 * k, i, x0, y0, x1, y1, st;
    ctx.fillStyle = '#0b0516';
    for (i = 0; i <= n; i++) {
      x0 = (i % 2 ? 1 : -1) * zx * (i === 0 ? 0 : 1); y0 = top + (foot - top) * i / (n + 1); x1 = ((i + 1) % 2 ? 1 : -1) * zx * (i + 1 > n ? 0 : 1); y1 = top + (foot - top) * (i + 1) / (n + 1);
      if (i === n) { x1 = 0; y1 = foot - 3 * k; }
      st = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / p));
      for (var j = 0; j <= st; j++) { var xx = x0 + (x1 - x0) * j / st, yy = y0 + (y1 - y0) * j / st; ctx.fillStyle = '#0b0516'; ctx.fillRect(xx - p * 1.1, yy - p * 0.6, p * 2.2, p * 1.4); }
    }
    ctx.fillStyle = P.coil;
    for (i = 0; i <= n; i++) {
      x0 = (i % 2 ? 1 : -1) * zx * (i === 0 ? 0 : 1); y0 = top + (foot - top) * i / (n + 1); x1 = ((i + 1) % 2 ? 1 : -1) * zx * (i + 1 > n ? 0 : 1); y1 = top + (foot - top) * (i + 1) / (n + 1);
      if (i === n) { x1 = 0; y1 = foot - 3 * k; }
      st = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / p));
      for (j = 0; j <= st; j++) { xx = x0 + (x1 - x0) * j / st; yy = y0 + (y1 - y0) * j / st; ctx.fillRect(xx - p * 0.5, yy - p * 0.5, p, p * 0.8); }
    }
    ctx.fillStyle = '#0b0516'; ctx.fillRect(-14 * k, foot - 4 * k, 28 * k, 4 * k); ctx.fillStyle = P.claw[1]; ctx.fillRect(-12 * k, foot - 3.2 * k, 24 * k, 2 * k); ctx.fillStyle = P.claw[0]; ctx.fillRect(-12 * k, foot - 3.2 * k, 24 * k, 0.8 * k);
  }
  ART.drawGnome = function (ctx, x, y, size, g) {
    g = g || EMPTY;
    var pose = g.pose || 'sit', p = U.clamp(g.p || 0, 0, 1), t = g.t || 0, vet = !!g.veteran, k = size / 112, flip = g.flip ? -1 : 1;
    var ph = x * 0.021 + y * 0.013, bv = 'stand', hv = 'on', dy = 0, dx = 0, rot = 0, sx = 1, sy = 1, mal = 0.5, showMal = true, ground = false, soot = false;
    var hRot = 0, hSX = 1, orbit = false, smoke = false, sparks = false, bubble = false, spinner = false, disco = false, hop = 0, piv = PIV.stand, u, w;
    switch (pose) {
      case 'sit': dy = -(Math.floor(t * 2 + ph * 5) % 2) * 1.2 * k; mal = 0.55; break;
      case 'read': bv = 'read'; hv = 'dim'; showMal = false; spinner = true; dy = -(Math.floor(t * 1.2 + ph) % 2) * 1.2 * k; break;
      case 'hop': hop = Math.sin(PI * p); dy = -hop * size * 0.42; if (p < 0.14) sy = 1 - 0.16 * (p / 0.14); else if (p > 0.86) sy = 1 - 0.16 * ((p - 0.86) / 0.14); else sy = 1 + 0.1 * hop; sx = 2 - sy > 1.15 ? 1.15 : 2 - sy; rot = Math.sin(p * PI * 2) * 0.1; mal = 0.7 + hop * 0.6; break;
      case 'swing':
        if (p < ART.SWING_IMPACT) { u = E.inQuad(p / ART.SWING_IMPACT); mal = U.lerp(-2.5, 0.95, u); rot = U.lerp(-0.1, 0.12, u); sy = U.lerp(1.05, 1, u); }
        else { w = (p - ART.SWING_IMPACT) / (1 - ART.SWING_IMPACT); mal = U.lerp(0.95, 0.5, E.inOutQuad(Math.min(1, w * 1.4))) + Math.sin(w * 18) * 0.08 * (1 - w); rot = U.lerp(0.12, 0, E.outCubic(w)); sy = 1 - 0.09 * Math.max(0, 1 - w * 5); sx = 1 + 0.06 * Math.max(0, 1 - w * 5); }
        break;
      case 'whiffToe': bv = 'short'; hv = 'zap'; showMal = false; ground = true; sparks = true; dy = -Math.abs(Math.sin(p * PI * 3)) * size * 0.1; rot = Math.sin(p * PI * 16) * 0.05; hSX = Math.cos(p * PI * 11); if (Math.abs(hSX) < 0.2) hSX = hSX < 0 ? -0.2 : 0.2; break;
      case 'whiffFace':
        if (p < 0.12) { mal = U.lerp(0.95, 0.7, p / 0.12); }
        else if (p < 0.3) { bv = 'bonk'; piv = PIV.bonk; mal = U.lerp(0.7, -1.35, E.outCubic((p - 0.12) / 0.18)); rot = -0.04; }
        else { bv = 'bonk'; piv = PIV.bonk; w = (p - 0.3) / 0.7; hv = 'x'; mal = -0.52 + 0.34 * Math.cos(w * 17) * Math.exp(-w * 4.5); rot = -0.2 * Math.exp(-w * 3) * Math.cos(w * 9); dx = -3 * k * Math.exp(-w * 4); hRot = 0.12 * Math.sin(w * 20) * Math.exp(-w * 3); orbit = w < 0.85; }
        break;
      case 'dizzy': bv = 'limp'; piv = PIV.limp; hv = 'swirl'; bubble = true; mal = 1.3; rot = Math.sin(p * PI * 14) * 0.08 * (1 - p * 0.4); hRot = Math.sin(p * PI * 9) * 0.22; break;
      case 'dazed': bv = 'limp'; piv = PIV.limp; soot = true; hv = Math.sin(t * 23 + ph) > 0.15 ? 'sootOn' : 'soot'; rot = Math.sin(t * 4) * 0.06; mal = 1.3; smoke = true; hRot = Math.sin(t * 3.1) * 0.08; break;
      case 'dance': { bv = 'cheer'; hv = 'happy'; showMal = false; disco = true; var bt = t * 9 + ph * 3; dy = -Math.abs(Math.sin(bt)) * size * 0.12; rot = Math.sin(bt) * 0.13; sx = 1 + 0.05 * Math.cos(bt * 2); sy = 1 - 0.05 * Math.cos(bt * 2); hRot = Math.sin(bt) * 0.16; break; }
    }
    var pk = soot ? 's' : vet ? 'v' : 'n';
    var bodyS = botBody(bv, pk), headS = botHead(hv, pk);
    // pixel shadow on the screen
    ctx.save(); ctx.globalAlpha = 0.4 * (1 - 0.35 * hop); ctx.fillStyle = '#000'; var shw = 30 * k * (1 - 0.3 * hop); ctx.fillRect(x - shw / 2, y - 0.5, shw, Math.max(2, 3 * k)); ctx.restore();
    ctx.save();
    ctx.translate(x + dx, y + dy);
    if (rot) ctx.rotate(rot * flip);
    ctx.scale(flip * sx, sy);
    var top = -(GFY - 97) * k, foot = Math.max(0, -dy * 0.85) + 0.5 * k;
    drawSpring(ctx, k, top, foot, pk);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bodyS, -GFX * k, -GFY * k, GW * k, GH * k);
    if (showMal) drawMallet(ctx, k, mal, piv);
    // head (own transform so it can spin and wobble)
    ctx.save(); ctx.translate(0, (38 - GFY) * k); if (hRot) ctx.rotate(hRot); if (hSX !== 1) ctx.scale(hSX, 1);
    ctx.drawImage(headS, -33 * k, -37.5 * k, 66 * k, 66 * k);
    ctx.imageSmoothingEnabled = true;
    if (!soot) {   // antenna lamp: soft blink, or disco colours while dancing
      ctx.globalCompositeOperation = 'lighter';
      var gi = disco ? ((t * 7 + ph * 2) | 0) % 6 : (vet ? 2 : 1), ga = disco ? 0.95 : 0.3 + 0.3 * Math.sin(t * 3 + ph * 4), gsz = (disco ? 26 : 18) * k;
      ctx.globalAlpha = ga; ctx.drawImage(C.bulbGlow[gi], -gsz, (6 - 38) * k - gsz, gsz * 2, gsz * 2);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    ctx.restore();
    var hx = x + dx, hy = y + dy - 78 * k * sy, i;
    if (ground) {   // dropped mallet lying beside
      ctx.save(); ctx.translate(x + flip * 28 * k, y - 4 * k); ctx.rotate(1.45 * flip); ctx.imageSmoothingEnabled = false; ctx.drawImage(malletSprite(), -21 * k, -45 * k, 42 * k, 60 * k); ctx.restore();
    }
    if (sparks) {
      ctx.save(); var sp = Math.max(1.4, size * 0.03);
      for (i = 0; i < 6; i++) {
        var sa = t * 29 + i * 1.05, r0 = 24 * k, r1 = r0 + (8 + (i % 3) * 5) * k, ca = Math.cos(sa), sn = Math.sin(sa), jx = -sn * 5 * k * (i % 2 ? 1 : -1), jy = ca * 5 * k * (i % 2 ? 1 : -1);
        if (Math.sin(t * 47 + i * 2.3) < -0.4) continue;
        ctx.fillStyle = i % 2 ? '#ffe14a' : '#20e3ff';
        ctx.fillRect(hx + ca * r0 - sp / 2, hy + sn * r0 - sp / 2, sp, sp); ctx.fillRect(hx + ca * (r0 + r1) / 2 + jx - sp / 2, hy + sn * (r0 + r1) / 2 + jy - sp / 2, sp, sp); ctx.fillRect(hx + ca * r1 - sp / 2, hy + sn * r1 - sp / 2, sp, sp);
      }
      ctx.restore();
    }
    if (orbit) {
      for (i = 0; i < 3; i++) { var oa = t * 6 + i * TAU / 3, os = size * 0.2; ctx.save(); ctx.translate(hx + Math.cos(oa) * size * 0.26, hy - size * 0.24 + Math.sin(oa) * size * 0.06); ctx.drawImage(C.star, -os / 2, -os / 2, os, os); ctx.restore(); }
    }
    if (bubble) {
      var bs = size * 0.4, bw = bs * 34 / 38, by = Math.floor(Math.sin(p * 30) * 1.2) * size * 0.015;
      ctx.drawImage(qbubble(), hx + size * 0.12, hy - size * 0.62 + by, bw, bs);
    }
    if (smoke) {
      ctx.fillStyle = '#2c2c32';
      for (i = 0; i < 3; i++) { var sp2 = (t * 0.7 + i * 0.33) % 1, sr = Math.round(size * (0.05 + sp2 * 0.07)); ctx.save(); ctx.globalAlpha = (1 - sp2) * 0.6; ctx.fillRect(hx + Math.sin(sp2 * 6 + i) * size * 0.08 + size * 0.1 - sr, hy - size * (0.28 + sp2 * 0.4) - sr, sr * 2, sr * 2); ctx.restore(); }
    }
    if (spinner) {
      var sa2 = Math.floor((t * 5 + ph) * 1.3) * 0.78, sr2 = size * 0.065, scx = hx + size * 0.27, scy = hy - size * 0.3, sq = Math.max(1.6, size * 0.03);
      ctx.save(); ctx.fillStyle = 'rgba(207,233,255,.3)';
      for (i = 0; i < 8; i++) ctx.fillRect(scx + Math.cos(i * TAU / 8) * sr2 - sq / 2, scy + Math.sin(i * TAU / 8) * sr2 - sq / 2, sq, sq);
      ctx.fillStyle = '#cfe9ff'; for (i = 0; i < 3; i++) ctx.fillRect(scx + Math.cos(sa2 + i * 0.78) * sr2 - sq / 2, scy + Math.sin(sa2 + i * 0.78) * sr2 - sq / 2, sq, sq);
      ctx.restore();
    }
    if (pose === 'swing' && p >= ART.SWING_IMPACT && p < 0.45) {
      var ip = (p - ART.SWING_IMPACT) / 0.25, is = size * (0.5 + ip * 0.5);
      ctx.save(); ctx.globalAlpha = (1 - ip) * 0.8; ctx.drawImage(C.impact, x + flip * 24 * k - is / 2, y - 6 * k - is / 2, is, is); ctx.restore();
    }
  };
  ART.drawBot = ART.drawGnome;

  /* ------------------------------------------------------------------ HAND MALLET (pixel red and yellow mallet) */
  function handSprite() {
    if (C.hand) return C.hand;
    var g = new Grid(25, 48), i;
    g.rect(10, 9, 5, 31, SL.CR); g.commit(true);
    g.drect(10, 9, 1, 31, W); g.drect(14, 9, 1, 31, SL.BR);
    for (i = 0; i < 4; i++) g.drect(10, 18 + i * 3, 5, 1, RD);
    rrect(g, 1, 28, 23, 18, function (xx, yy, w) { return xx < 6 || xx >= w - 6 ? SL.YL : yy < 3 ? SL.PK : yy > 13 ? SL.DR : RD; }); g.commit(true);
    g.drect(7, 29, 11, 1, W); g.drect(2, 30, 1, 12, W); g.drect(5, 30, 1, 14, SL.OR); g.drect(19, 30, 1, 14, SL.OR); g.drect(1, 44, 23, 1, SL.GD);
    g.put(12, 36, YL); g.put(11, 37, YL); g.put(13, 37, YL); g.put(12, 38, YL); g.put(12, 37, W);
    rrect(g, 9, 24, 7, 4, RD); g.commit(true);
    g.ell(12.5, 7, 5.5, 5.5, [W, SL.CR, SL.ST]); g.commit(true); g.put(10, 4, W); g.put(11, 4, W); g.put(10, 5, W);
    g.rim();
    return (C.hand = g.toCanvas(K.BASEPAL, K.pxS));
  }
  ART.drawHandHammer = function (ctx, x, y, size, p) {
    p = U.clamp(p, 0, 1);
    var kk = size / 88, hx, hy, a, al = 1, sq = 1;
    if (p < 0.3) { var u = E.outCubic(p / 0.3); hx = x + size * U.lerp(1.1, 1.0, u); hy = y - size * U.lerp(2.6, 3.0, u); a = U.lerp(0.5, 0.95, u); al = Math.min(1, p / 0.12); }
    else if (p < 0.42) { var u3 = E.inQuad((p - 0.3) / 0.12); hx = U.lerp(x + size, x, u3); hy = U.lerp(y - size * 3.0, y, u3); a = U.lerp(0.95, 0.12, u3); }
    else if (p < 0.62) { hx = x; hy = y; a = 0.12; sq = 1 - 0.1 * Math.sin((p - 0.42) / 0.2 * PI); }
    else { var u4 = (p - 0.62) / 0.38; hx = x + size * 0.5 * u4; hy = y - size * 1.2 * E.outCubic(u4); a = 0.12 + 0.4 * u4; al = 1 - u4; }
    ctx.save(); ctx.globalAlpha = al; ctx.translate(hx, hy); ctx.rotate(a); ctx.scale(1 / sq, sq); ctx.imageSmoothingEnabled = false; ctx.drawImage(handSprite(), -50 * kk, -146 * kk, 100 * kk, 192 * kk); ctx.restore();
    if (p >= 0.4 && p < 0.7) { var ip = (p - 0.4) / 0.3, is = size * (1.4 + ip * 1.4); ctx.save(); ctx.globalAlpha = (1 - ip) * 0.9; ctx.drawImage(C.impact, x - is / 2, y - is / 2, is, is); ctx.restore(); }
  };

  function qbubble() {
    if (C.qbubble) return C.qbubble;
    var rows = ['....oooooo....', '..ooWWWWWWoo..', '.oWWWWWWWWWWo.', '.oWWWWWWWWWWo.', 'oWWWWWWWWWWWWo', 'oWWWWWWWWWWWWo', 'oWWWWWWWWWWWWo', 'oWWWWWWWWWWWWo', '.oWWWWWWWWWWo.', '.oWWWWWWWWWWo.', '..ooWWWWWWoo..', '....ooWWoo....', '......oWo.....', '.......o......'];
    var q = ['.RRR.', 'R...R', '....R', '..RR.', '..R..', '.....', '..R..'], i, j;
    rows = rows.map(function (r) { return r.split(''); });
    for (j = 0; j < 7; j++) for (i = 0; i < 5; i++) if (q[j].charAt(i) === 'R') rows[2 + j][4 + i] = 'R';
    return (C.qbubble = K.pix(rows.map(function (r) { return r.join(''); }), { o: '#0b0516', W: '#fff6d8', R: '#ff2bd6' }, 34, 38));
  }
  K.builders.push(function () {
    K.pxS3 = Math.max(2, Math.round(K.res * 1.33));   // device px per bot pixel (3 units)
    for (var kk in _pals) delete _pals[kk];
    ['stand', 'read', 'cheer', 'short', 'bonk', 'limp'].forEach(function (v) { botBody(v, 'n'); });
    ['on', 'dim', 'zap', 'x', 'swirl', 'happy'].forEach(function (v) { botHead(v, 'n'); });
    botBody('stand', 'v'); botHead('on', 'v'); botHead('happy', 'v');
    malletSprite(); handSprite();
  });
})(typeof window !== 'undefined' ? window : this);
