/* art-scene.js (the arcade cabinet, neon holes, control panel, ambient) - part of the Molehill Millionaire art (see art-core.js for the API). Plain script. */
(function (global) {
  'use strict';
  var ART = global.ART;
  if (!global.ART || !global.ART._) { console.error('art-scene.js: art-core.js is missing or stale (ART._ undefined). Hard-reload the page (Ctrl/Cmd+Shift+R) to clear the cache.'); return; }
  var K = ART._, C = K.C, mk = K.mk, mixc = K.mixc, G = K.G, RG = K.RG, LG = K.LG, ell = K.ell, circ = K.circ, rr = K.rr, EMPTY = K.EMPTY, NEON = K.NEON;
  var TAU = Math.PI * 2, PI = Math.PI;
  var fontReady = K.fontReady, geom = K.geom;

  /* ------------------------------------------------------------------ HOLES (neon rings on the dark screen) */
  var HR = 64, HW = 3.0, HH = 2.3, HAX = 1.5, HAY = 1.0;   // sprite size in units of R, anchor
  var RINGS = [['#20e3ff', 'rgba(32,227,255,'], ['#ff2bd6', 'rgba(255,43,214,'], ['#ffe14a', 'rgba(255,225,74,'], ['#ff3b4f', 'rgba(255,59,79,']];
  function ringStroke(c, col, lw, a0, a1) {
    c.save(); c.lineCap = 'round';
    c.beginPath(); c.ellipse(0, 0.1, 1.1, 0.66, 0, a0, a1); c.strokeStyle = col; c.globalAlpha = 0.2; c.lineWidth = lw * 3.4; c.stroke();
    c.globalAlpha = 0.45; c.lineWidth = lw * 1.9; c.stroke(); c.globalAlpha = 1; c.lineWidth = lw; c.stroke();
    c.beginPath(); c.ellipse(0, 0.1, 1.1, 0.66, 0, a0, a1); c.strokeStyle = '#f2fbff'; c.globalAlpha = 0.85; c.lineWidth = lw * 0.34; c.stroke(); c.restore();
  }
  function buildHole(ci) {
    var col = RINGS[ci][0], ra = RINGS[ci][1];
    var c = mk(HW * HR, HH * HR), i;
    c.translate(HAX * HR, HAY * HR); c.scale(HR, HR);
    // soft halo on the screen under the ring
    ell(c, 0, 0.12, 1.5, 0.95); c.fillStyle = RG(c, 0, 0.12, 0.5, 1.5, [0, ra + '.0)', 0.62, ra + '.16)', 1, ra + '0)']); c.fill();
    // dark glass rim and the pit
    ell(c, 0, 0.1, 1.16, 0.71); c.fillStyle = '#05030e'; c.fill();
    ell(c, 0, 0.01, 0.94, 0.44); c.fillStyle = LG(c, 0, -0.45, 0, 0.45, [0, '#000000', 0.55, '#07041a', 1, '#160c3a']); c.fill();
    ell(c, 0, 0.05, 0.9, 0.36); c.strokeStyle = ra + '.28)'; c.lineWidth = 0.025; c.stroke();
    // pixel dashes inside the pit (a tiny grid look)
    c.fillStyle = ra + '.22)'; for (i = 0; i < 5; i++) c.fillRect(-0.5 + i * 0.25, 0.2, 0.1, 0.035);
    ringStroke(c, col, 0.07, 0, TAU);
    // bright pixel studs on the ring
    c.fillStyle = '#f2fbff'; for (i = 0; i < 8; i++) { var a = i / 8 * TAU + 0.2; c.fillRect(Math.cos(a) * 1.1 - 0.026, 0.1 + Math.sin(a) * 0.66 - 0.026, 0.052, 0.052); }
    C['holeBack' + ci] = c.canvas;
    // front lip: the lower crescent covers the base of the mole, then the near half of the ring on top of it
    c = mk(HW * HR, HH * HR);
    c.translate(HAX * HR, HAY * HR); c.scale(HR, HR);
    c.save();
    c.beginPath(); c.ellipse(0, 0.01, 0.94, 0.44, 0, 0, PI, false);
    c.lineTo(-1.16, 0.1); c.ellipse(0, 0.1, 1.16, 0.71, 0, PI, 0, true); c.closePath(); c.clip();
    c.fillStyle = LG(c, 0, 0.0, 0, 0.85, [0, '#07041a', 1, '#05030e']); c.fillRect(-1.3, -0.1, 2.6, 1.1);
    c.restore();
    c.beginPath(); c.ellipse(0, 0.01, 0.94, 0.44, 0, 0.04, PI - 0.04); c.strokeStyle = '#000'; c.lineWidth = 0.06; c.lineCap = 'round'; c.stroke();
    ringStroke(c, col, 0.07, 0.02, PI - 0.02);
    c.fillStyle = '#f2fbff'; for (i = 1; i < 4; i++) { var a2 = i / 4 * PI; c.fillRect(Math.cos(a2) * 1.1 - 0.026, 0.1 + Math.sin(a2) * 0.66 - 0.026, 0.052, 0.052); }
    C['holeFront' + ci] = c.canvas;
  }
  function holeBuild() { for (var i = 0; i < 4; i++) buildHole(i); C.holeBack = C.holeBack0; C.holeFront = C.holeFront0; }
  var HGLOW = ['glowC', 'glowM', 'glowY', 'glowRed'];
  ART.drawHoleBack = function (ctx, x, y, r, o) {
    var k = r / HR, ci = 0;
    if (o && (o.glow > 0 || o.rage > 0)) {
      var gs = r * 3.6, gi = o.rage > 0.02 ? 3 : o.glow > 0.5 ? 2 : 1, ga = o.rage > 0.02 ? Math.min(1, o.rage + 0.3) : Math.min(1, o.glow);
      ci = gi; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * 0.75;
      ctx.drawImage(C[HGLOW[gi]], x - gs / 2, y - gs * 0.38, gs, gs * 0.8); ctx.restore();
    }
    ctx.drawImage(C['holeBack' + ci], x - HAX * HR * k, y - HAY * HR * k, HW * HR * k, HH * HR * k);
    return ci;
  };
  ART.drawHoleFront = function (ctx, x, y, r, o) {
    var k = r / HR, ci = o && o.ring ? o.ring : 0;
    ctx.drawImage(C['holeFront' + ci], x - HAX * HR * k, y - HAY * HR * k, HW * HR * k, HH * HR * k);
  };
  ART.drawDigMarker = function (ctx, x, y, r, t) {
    var pulse = 0.5 + 0.5 * Math.sin((t || 0) * 3);
    ctx.save(); ctx.globalAlpha = 0.5 + 0.3 * pulse;
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.1, r * 0.95, r * 0.55, 0, 0, TAU); ctx.fillStyle = 'rgba(32,227,255,.08)'; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#ffe14a'; ctx.setLineDash(DASH); ctx.lineDashOffset = -(t || 0) * 8; ctx.stroke(); ctx.setLineDash(NODASH);
    ctx.globalAlpha = 0.95; var s = r * 0.9, ic = ART.icon('token', Math.round(s)); ctx.drawImage(ic, x - s / 2, y - s * 0.62 - pulse * 2, s, s);
    ctx.restore();
  };
  var DASH = [6, 5], NODASH = [];

  /* ------------------------------------------------------------------ THE CABINET (cached static layers) */
  function neon(c, col, lw, fn) {
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = col;
    c.globalAlpha = 0.16; c.lineWidth = lw * 3.6; fn(); c.stroke();
    c.globalAlpha = 0.4; c.lineWidth = lw * 1.9; fn(); c.stroke();
    c.globalAlpha = 1; c.lineWidth = lw; fn(); c.stroke();
    c.strokeStyle = '#f2fbff'; c.globalAlpha = 0.75; c.lineWidth = Math.max(0.6, lw * 0.34); fn(); c.stroke(); c.restore();
  }
  var BTN = [['#ff2bd6', '#ffb0f0'], ['#20e3ff', '#c8f8ff'], ['#ffe14a', '#fff6b0'], ['#7dff4a', '#d4ffb8']];
  function button(c, x, y, rad, ci, lit) {
    var col = BTN[ci];
    circ(c, x, y + rad * 0.18, rad * 1.22); c.fillStyle = '#05030c'; c.fill();
    circ(c, x, y, rad * 1.18); c.fillStyle = '#251650'; c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,.18)'; c.stroke();
    circ(c, x, y, rad); c.fillStyle = lit ? RG(c, x - rad * 0.3, y - rad * 0.35, rad * 0.1, rad * 1.1, [0, '#ffffff', 0.35, col[1], 1, col[0]]) : RG(c, x - rad * 0.3, y - rad * 0.35, rad * 0.1, rad * 1.1, [0, mixc(col[0], '#000000', 0.15), 1, mixc(col[0], '#000000', 0.6)]); c.fill();
    c.lineWidth = Math.max(1, rad * 0.14); c.strokeStyle = lit ? '#fff' : mixc(col[0], '#000000', 0.75); c.stroke();
    if (!lit) { c.fillStyle = 'rgba(255,255,255,.28)'; ell(c, x - rad * 0.3, y - rad * 0.42, rad * 0.36, rad * 0.2, -0.5); c.fill(); }
  }
  function buildScene(w, h) {
    var Gm = geom(w, h), cab = Gm.cab, M = Gm.M, Pn = Gm.Pn, sd = Gm.sideW, bz = Gm.bezel, SC = Gm.screen, rnd = U.rng((w * 7 + h * 3 + 1) | 0), i, j, x, y;
    var S = { fo: fontReady(), bulbs: [], G: Gm }, c;
    var u = U.clamp(Pn / 48, 0.62, 1.15);
    // ===================== BASE (opaque, whole canvas)
    c = mk(w, h, K.dpr); c.lineJoin = 'round'; c.lineCap = 'round';
    // --- the dark arcade room
    c.fillStyle = LG(c, 0, 0, 0, h, [0, '#0a0618', 0.6, '#0e0724', 1, '#140a2e']); c.fillRect(0, 0, w, h);
    if (cab.x > 6) {
      var gl = RG(c, cab.x * 0.3, h * 0.45, 0, h * 0.8, [0, 'rgba(255,43,214,.22)', 1, 'rgba(255,43,214,0)']); c.fillStyle = gl; c.fillRect(0, 0, cab.x + 20, h);
      gl = RG(c, w - cab.x * 0.3, h * 0.45, 0, h * 0.8, [0, 'rgba(32,227,255,.2)', 1, 'rgba(32,227,255,0)']); c.fillStyle = gl; c.fillRect(w - cab.x - 20, 0, cab.x + 20, h);
    }
    // neighbouring cabinets at the edges: dark bodies with their own screen light
    var nb = [[0, '#ff8a1f', '#7dff4a'], [1, '#7dff4a', '#ff2bd6']];
    if (cab.x > 26) for (i = 0; i < 2; i++) {
      var nw = Math.min(cab.x - 8, 170), nx = i ? w - nw + 14 : -14, ny = h * 0.14, ncol = nb[i][1];
      c.fillStyle = '#0c061c'; c.fillRect(nx, ny, nw, h - ny);
      c.fillStyle = LG(c, 0, ny, 0, ny + 18, [0, nb[i][2], 1, '#2a0f58']); c.globalAlpha = 0.55; c.fillRect(nx + 6, ny + 4, nw - 12, 12); c.globalAlpha = 1;
      var nsy = ny + 26, nsh = Math.min(h * 0.42, 150);
      c.fillStyle = RG(c, nx + nw / 2, nsy + nsh / 2, 4, nsh, [0, ncol, 0.5, mixc(ncol, '#000000', 0.7), 1, '#06030f']); c.globalAlpha = 0.6; rr(c, nx + 10, nsy, nw - 20, nsh, 8); c.fill(); c.globalAlpha = 1;
      c.fillStyle = RG(c, nx + nw / 2, nsy + nsh / 2, 0, nw, [0, 'rgba(255,255,255,.07)', 1, 'rgba(255,255,255,0)']); c.fillRect(nx, nsy - 20, nw, nsh + 40);
      c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1; for (y = nsy + 6; y < nsy + nsh; y += 4) { c.beginPath(); c.moveTo(nx + 10, y); c.lineTo(nx + nw - 10, y); c.stroke(); }
    }
    // --- cabinet body (black with a violet sheen) and its side art
    var cx0 = cab.x, cw = cab.w;
    rr(c, cx0, -10, cw, h + 20, 9); c.fillStyle = LG(c, cx0, 0, cx0 + cw, 0, [0, '#07030f', 0.5, '#120a2c', 1, '#07030f']); c.fill();
    c.lineWidth = 2; c.strokeStyle = '#000'; c.stroke();
    for (i = 0; i < 2; i++) {
      var sx0 = i ? cx0 + cw - sd : cx0;
      c.save(); c.beginPath(); c.rect(sx0, 0, sd, h); c.clip();
      c.fillStyle = LG(c, sx0, 0, sx0 + sd, 0, i ? [0, '#1a0f3d', 1, '#0a0618'] : [0, '#0a0618', 1, '#1a0f3d']); c.fillRect(sx0, 0, sd, h);
      var bw3 = sd * 0.26;
      c.fillStyle = NEON.magenta; c.fillRect(i ? sx0 + sd - bw3 : sx0, 0, bw3, h);
      c.fillStyle = NEON.cyan; c.fillRect(i ? sx0 : sx0 + sd - bw3, 0, bw3, h);
      c.fillStyle = NEON.yellow; c.fillRect(sx0 + sd * 0.5 - 0.8, 0, 1.6, h);
      // chevrons down the middle strip
      c.lineWidth = Math.max(1.4, sd * 0.1); c.lineJoin = 'miter';
      for (y = M; y < h; y += sd * 0.9) {
        c.beginPath(); c.moveTo(sx0 + bw3, y); c.lineTo(sx0 + sd / 2, y + sd * 0.36); c.lineTo(sx0 + sd - bw3, y); c.strokeStyle = (((y / (sd * 0.9)) | 0) % 2) ? NEON.yellow : '#f2fbff'; c.globalAlpha = 0.8; c.stroke(); c.globalAlpha = 1;
      }
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(i ? sx0 : sx0 + sd - 2, 0, 2, h);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(i ? sx0 + sd - 1.2 : sx0, 0, 1.2, h);
      c.restore();
    }
    // --- marquee (backlit panel with the title and mole mascots)
    var mx0 = cx0 + 3, mw = cw - 6, my0 = 3, mh = Math.max(14, M - 5);
    rr(c, mx0, my0, mw, mh, 5); c.fillStyle = LG(c, 0, my0, 0, my0 + mh, [0, '#2f1470', 0.5, '#1d0b46', 1, '#12062f']); c.fill();
    c.save(); rr(c, mx0, my0, mw, mh, 5); c.clip();
    c.fillStyle = RG(c, cx0 + cw / 2, my0 + mh / 2, 0, mw * 0.5, [0, 'rgba(255,43,214,.34)', 1, 'rgba(255,43,214,0)']); c.fillRect(mx0, my0, mw, mh);
    c.fillStyle = 'rgba(32,227,255,.1)'; for (x = mx0 - mh; x < mx0 + mw; x += 14) { c.beginPath(); c.moveTo(x, my0 + mh); c.lineTo(x + 7, my0 + mh); c.lineTo(x + 7 + mh, my0); c.lineTo(x + mh, my0); c.closePath(); c.fill(); }
    c.restore();
    neon(c, NEON.magenta, Math.max(1.4, mh * 0.05), function () { rr(c, mx0 + 1, my0 + 1, mw - 2, mh - 2, 5); });
    // chasing bulbs on the marquee rim (drawn by drawAmbient; here only the unlit sockets)
    var per = [], sp = 12, bi = 4.5;
    for (x = mx0 + 10; x < mx0 + mw - 8; x += sp) per.push([x, my0 + bi]);
    for (y = my0 + bi + sp; y < my0 + mh - bi - 4; y += sp) per.push([mx0 + mw - bi, y]);
    for (x = mx0 + mw - 10; x > mx0 + 8; x -= sp) per.push([x, my0 + mh - bi]);
    for (y = my0 + mh - bi - sp; y > my0 + bi + 4; y -= sp) per.push([mx0 + bi, y]);
    for (i = 0; i < per.length; i++) { S.bulbs.push({ x: per[i][0], y: per[i][1], k: [3, 1, 2][i % 3], r: 2.6 }); circ(c, per[i][0], per[i][1], 1.5); c.fillStyle = '#3d2a78'; c.fill(); }
    // mascots + title
    var mas = Math.min(mh * 1.05, 60), txt = 'MOLEHILL MILLIONAIRE', fam = K.MONOFONT, avail = mw - 2 * (mas + 22);
    try {
      var sm = K.moleSprite('mole', 'idle', true), sg = K.moleSprite('golden', 'idle', true), sw0 = sm.width;
      c.imageSmoothingEnabled = false;
      c.drawImage(sm, sw0 * 5 / 128, sw0 * 6 / 128, sw0 * 118 / 128, sw0 * 118 / 128, mx0 + 10, my0 + mh / 2 - mas / 2, mas, mas);
      c.drawImage(sg, sw0 * 5 / 128, sw0 * 6 / 128, sw0 * 118 / 128, sw0 * 118 / 128, mx0 + mw - 10 - mas, my0 + mh / 2 - mas / 2, mas, mas);
      c.imageSmoothingEnabled = true;
    } catch (e) {}
    c.font = '100px ' + fam; var tw = c.measureText(txt).width || 3000, fsz = Math.min(mh * 0.7, avail / tw * 100);
    c.font = fsz + 'px ' + fam; c.textAlign = 'center'; c.textBaseline = 'middle'; var tcy = my0 + mh / 2 + fsz * 0.04;
    c.save(); c.shadowColor = NEON.magenta; c.shadowBlur = Math.max(6, fsz * 0.5) * K.dpr; c.fillStyle = NEON.magenta; c.fillText(txt, cx0 + cw / 2, tcy); c.fillText(txt, cx0 + cw / 2, tcy); c.restore();
    c.fillStyle = LG(c, 0, tcy - fsz / 2, 0, tcy + fsz / 2, [0, '#ffffff', 0.5, '#ffe9fb', 1, '#ffb0f0']); c.fillText(txt, cx0 + cw / 2, tcy);
    S.marq = { x: mx0, y: my0, w: mw, h: mh };
    // --- bezel
    var br = SC.r + Gm.bez;
    rr(c, bz.x, bz.y, bz.w, bz.h, br); c.fillStyle = LG(c, 0, bz.y, 0, bz.y + bz.h, [0, '#1a1236', 0.5, '#0a0618', 1, '#150d30']); c.fill();
    c.lineWidth = 1.6; c.strokeStyle = '#000'; c.stroke();
    c.save(); rr(c, bz.x + 0.8, bz.y + 0.8, bz.w - 1.6, bz.h - 1.6, br); c.lineWidth = 1.4; c.strokeStyle = LG(c, bz.x, bz.y, bz.x + bz.w, bz.y + bz.h, [0, 'rgba(255,255,255,.45)', 0.4, 'rgba(255,255,255,0)', 1, 'rgba(32,227,255,.35)']); c.stroke(); c.restore();
    // --- the screen (playfield): deep indigo, starfield, score line
    c.save(); rr(c, SC.x, SC.y, SC.w, SC.h, SC.r); c.clip();
    c.fillStyle = LG(c, 0, SC.y, 0, SC.y + SC.h, [0, '#1c0f46', 0.45, '#10082a', 1, '#080414']); c.fillRect(SC.x, SC.y, SC.w, SC.h);
    c.fillStyle = RG(c, SC.x + SC.w / 2, SC.y + SC.h * 0.45, 0, Math.max(SC.w, SC.h) * 0.62, [0, 'rgba(90,60,200,.28)', 1, 'rgba(90,60,200,0)']); c.fillRect(SC.x, SC.y, SC.w, SC.h);
    var nst = Math.round(SC.w * SC.h / 900), sc2 = ['rgba(242,251,255,.75)', 'rgba(32,227,255,.7)', 'rgba(255,43,214,.6)', 'rgba(255,225,74,.7)'];
    for (i = 0; i < nst; i++) { var sz2 = rnd() < 0.18 ? 2 : 1; c.fillStyle = sc2[(rnd() * 4) | 0]; c.fillRect(Math.round(SC.x + rnd() * SC.w), Math.round(SC.y + rnd() * SC.h), sz2, sz2); }
    // score line border + corner brackets + ship rail
    c.lineWidth = 1; c.strokeStyle = 'rgba(255,43,214,.5)'; c.strokeRect(SC.x + 3.5, SC.y + 3.5, SC.w - 7, SC.h - 7);
    c.strokeStyle = NEON.cyan; c.globalAlpha = 0.9; c.lineWidth = 2; var bl = Math.min(14, SC.w * 0.04), bx0 = SC.x + 3.5, by0 = SC.y + 3.5, bx1 = SC.x + SC.w - 3.5, by1 = SC.y + SC.h - 3.5;
    c.beginPath(); c.moveTo(bx0, by0 + bl); c.lineTo(bx0, by0); c.lineTo(bx0 + bl, by0); c.moveTo(bx1 - bl, by0); c.lineTo(bx1, by0); c.lineTo(bx1, by0 + bl);
    c.moveTo(bx0, by1 - bl); c.lineTo(bx0, by1); c.lineTo(bx0 + bl, by1); c.moveTo(bx1 - bl, by1); c.lineTo(bx1, by1); c.lineTo(bx1, by1 - bl); c.stroke(); c.globalAlpha = 1;
    var ry = Gm.railY + 12; c.fillStyle = 'rgba(32,227,255,.5)'; for (x = SC.x + 10; x < SC.x + SC.w - 8; x += 6) c.fillRect(Math.round(x), Math.round(ry), 3, 2);
    c.fillStyle = 'rgba(255,43,214,.35)'; for (x = SC.x + 13; x < SC.x + SC.w - 8; x += 6) c.fillRect(Math.round(x), Math.round(ry + 3), 3, 1);
    c.fillStyle = 'rgba(255,225,74,.28)'; for (x = SC.x + 8; x < SC.x + SC.w - 8; x += 12) c.fillRect(Math.round(x), Math.round(Gm.fenceY - 3), 6, 1);
    c.restore();
    // --- control panel
    var py0 = h - Pn, px0 = cx0 + sd - 2, pw = cw - 2 * sd + 4;
    rr(c, px0, py0 + 1, pw, Pn + 8, 6); c.fillStyle = LG(c, 0, py0, 0, h, [0, '#2a1760', 0.2, '#1a0e3e', 1, '#0a0618']); c.fill();
    c.save(); rr(c, px0, py0 + 1, pw, Pn + 8, 6); c.clip();
    c.fillStyle = 'rgba(255,43,214,.9)'; c.fillRect(px0, py0 + 1, pw, 2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(px0, py0 + 3, pw, 1);
    c.fillStyle = 'rgba(32,227,255,.18)'; for (x = px0; x < px0 + pw; x += 8) c.fillRect(x, py0 + Pn * 0.2, 1, Pn);
    c.restore();
    var pcy = py0 + Pn * 0.56, S2 = { y: pcy, u: u };
    // 1P label
    var lx = cx0 + sd + 10 * u; S2.lx = lx;
    if (Pn >= 30) { c.font = Math.round(7 * Math.max(1, u * 1.05)) + 'px ' + K.PIXFONT; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = NEON.yellow; c.fillText('1P', lx, pcy - 9 * u); c.fillStyle = 'rgba(255,225,74,.35)'; c.fillRect(lx, pcy - 3 * u, 14 * u, 1.5); }
    // joystick base
    var jx = lx + 40 * u; S2.jx = jx; ell(c, jx, pcy + 7 * u, 12 * u, 4.4 * u); c.fillStyle = '#05030c'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#4a3a8a'; c.stroke();
    ell(c, jx, pcy + 6 * u, 8 * u, 3 * u); c.fillStyle = '#0f0826'; c.fill();
    // buttons
    var bx = cx0 + cw * 0.46, bstep = 22 * u; S2.btn = [];
    for (i = 0; i < 4; i++) { var bxx = bx + (i - 1.5) * bstep, byy = pcy + (i % 2 ? 3 : -2) * u; S2.btn.push([bxx, byy]); button(c, bxx, byy, 7.2 * u, i, false); }
    // coin door
    var dw = Math.max(46, 52 * u), dh = Pn * 0.82, dx = cx0 + cw - sd - dw - 8 * u, dy = py0 + Pn * 0.14 + 3;
    rr(c, dx, dy, dw, dh, 4); c.fillStyle = LG(c, 0, dy, 0, dy + dh, [0, '#3a2a78', 1, '#150c34']); c.fill(); c.lineWidth = 1.4; c.strokeStyle = NEON.yellow; c.stroke();
    rr(c, dx + dw * 0.18, dy + dh * 0.5, dw * 0.64, Math.max(3, dh * 0.14), 2); c.fillStyle = '#000'; c.fill();
    if (Pn >= 36) { c.font = Math.round(6.4 * Math.max(1, u)) + 'px ' + K.PIXFONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,225,74,.45)'; c.fillText('INSERT', dx + dw / 2, dy + dh * 0.2); c.fillText('COIN', dx + dw / 2, dy + dh * 0.36); }
    circ(c, dx + dw * 0.5, dy + dh * 0.82, Math.max(1.8, 2.4 * u)); c.fillStyle = '#ff3b4f'; c.fill();
    S2.door = { x: dx, y: dy, w: dw, h: dh }; S.p = S2;
    S.base = c.canvas;
    // ===================== NEON glow layer (additive)
    c = mk(w, h, K.dpr);
    c.save(); c.shadowColor = NEON.magenta; c.shadowBlur = 16 * K.dpr; c.strokeStyle = NEON.magenta; c.lineWidth = 2; rr(c, mx0 + 1, my0 + 1, mw - 2, mh - 2, 5); c.stroke(); c.restore();
    c.save(); c.shadowColor = NEON.cyan; c.shadowBlur = 14 * K.dpr; c.strokeStyle = NEON.cyan; c.lineWidth = 1.5; rr(c, bz.x + 0.5, bz.y + 0.5, bz.w - 1, bz.h - 1, br); c.stroke(); c.restore();
    c.save(); c.shadowColor = NEON.magenta; c.shadowBlur = 10 * K.dpr; c.strokeStyle = NEON.magenta; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px0 + 4, py0 + 2); c.lineTo(px0 + pw - 4, py0 + 2); c.stroke(); c.restore();
    for (i = 0; i < 2; i++) { var sx1 = i ? cx0 + cw - sd * 0.26 : cx0; c.fillStyle = 'rgba(255,43,214,.5)'; c.fillRect(sx1, M, sd * 0.26, h - M); c.fillStyle = 'rgba(32,227,255,.5)'; c.fillRect(i ? cx0 + cw - sd : cx0 + sd * 0.74, M, sd * 0.26, h - M); }
    S.neon = c.canvas;
    // ===================== scrolling grid (screen, period P)
    var P = Math.max(16, Math.round(SC.w / 18));
    c = mk(SC.w, SC.h + P * 2, K.dpr); c.strokeStyle = 'rgba(32,227,255,.12)'; c.lineWidth = 1;
    for (x = 0; x <= SC.w; x += P) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, SC.h + P * 2); c.stroke(); }
    for (y = 0; y <= SC.h + P * 2; y += P) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(SC.w, y + 0.5); c.strokeStyle = y % (P * 4) ? 'rgba(32,227,255,.12)' : 'rgba(255,43,214,.16)'; c.stroke(); }
    S.grid = { c: c.canvas, P: P };
    // ===================== lit buttons (one sprite each) + joystick ball + coin text glow
    S.lit = [];
    var br2 = 7.2 * u, bs = Math.ceil(br2 * 6); S.litS = bs;
    for (i = 0; i < 4; i++) { c = mk(bs, bs); button(c, bs / 2, bs / 2, br2, i, true); S.lit.push(c.canvas); }
    c = mk(bs, bs); c.translate(bs / 2, bs / 2); circ(c, 0, 0, br2 * 0.95); c.fillStyle = RG(c, -br2 * 0.3, -br2 * 0.35, 0.5, br2 * 1.2, [0, '#ffd0d8', 0.4, '#ff3b4f', 1, '#8c0f22']); c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#0b0516'; c.stroke(); C.joyBall = c.canvas; S.ballS = bs;
    var dd = S2.door; c = mk(Math.ceil(dd.w + 24), Math.ceil(dd.h + 24)); c.translate(12 - dd.x, 12 - dd.y);
    c.save(); c.shadowColor = NEON.yellow; c.shadowBlur = 10 * K.res; c.fillStyle = NEON.yellow; rr(c, dd.x + dd.w * 0.18, dd.y + dd.h * 0.5, dd.w * 0.64, Math.max(3, dd.h * 0.14), 2); c.fill(); c.restore();
    if (Pn >= 36) { c.font = Math.round(6.4 * Math.max(1, u)) + 'px ' + K.PIXFONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = NEON.yellow; c.shadowBlur = 6 * K.res; c.fillStyle = '#fff6b0'; c.fillText('INSERT', dd.x + dd.w / 2, dd.y + dd.h * 0.2); c.fillText('COIN', dd.x + dd.w / 2, dd.y + dd.h * 0.36); }
    S.coinLit = { c: c.canvas, x: dd.x - 12, y: dd.y - 12, w: Math.ceil(dd.w + 24), h: Math.ceil(dd.h + 24) };
    return S;
  }
  var sceneKey = '', sceneObj = null;
  function scene(w, h) {
    w = Math.round(w); h = Math.round(h);
    var key = 'scene|' + w + 'x' + h + '|' + K.res;
    if (sceneKey !== key) { sceneObj = buildScene(w, h); sceneKey = key; }
    return sceneObj;
  }
  var lastTod = 0.2, lastT = 0, lastReduce = false;
  ART.drawBackdrop = function (ctx, w, h, o) {
    o = o || EMPTY;
    var tod = U.clamp(o.timeOfDay || 0, 0, 1), t = o.t != null ? o.t : lastT, reduce = o.reduceMotion != null ? o.reduceMotion : lastReduce;
    var S = scene(w, h), SC = S.G.screen, st = ART.fxState, cl = st.closing || 0;
    lastTod = tod;
    ctx.drawImage(S.base, 0, 0, w, h);
    // the scrolling neon grid inside the screen
    var gr = S.grid, off = reduce ? 0 : (t * 7) % gr.P, ga = 0.55 + 0.25 * tod;
    ctx.save(); rr(ctx, SC.x, SC.y, SC.w, SC.h, SC.r); ctx.clip(); ctx.globalAlpha = ga * (1 - 0.85 * U.smoothstep(0.3, 0.55, cl)); ctx.drawImage(gr.c, SC.x, SC.y - gr.P + off, SC.w, SC.h + gr.P * 2);
    // screen colour temperature: cool cyan early in the season, warm magenta later
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(' + (tod < 0.5 ? '32,227,255' : '255,43,214') + ',' + (0.05 * Math.abs(tod - 0.5) * 2 + 0.01) + ')'; ctx.fillRect(SC.x, SC.y, SC.w, SC.h);
    ctx.restore();
    var on = 1 - U.smoothstep(0.3, 0.6, cl);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (0.5 + 0.35 * tod) * on * (reduce ? 1 : 0.92 + 0.08 * Math.sin(t * 2.1)); ctx.drawImage(S.neon, 0, 0, w, h); ctx.restore();
  };

  var BA = 1;
  ART.drawAmbient = function (ctx, w, h, t, o) {
    lastT = t; var reduce = !!(o && o.reduceMotion); lastReduce = reduce;
    var S = scene(w, h), B = S.bulbs, n = B.length, i, st = ART.fxState, fr = st.frenzy || 0, cl = st.closing || 0, P = S.p, Pr = K.press;
    var on = 1 - U.smoothstep(0.3, 0.6, cl), inten = (0.6 + 0.4 * lastTod) * on;
    var phase = reduce ? 0 : Math.floor(t * (4.5 + 12 * fr));
    if (inten > 0.02) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < n; i++) {
        var bu = B[i], a = inten * ((i + phase) % 3 ? 1 : 0.3);
        if (fr > 0.05 && !reduce) a = Math.min(1.2, a * (1 + 0.3 * fr));
        ctx.globalAlpha = Math.min(1, a * 0.9);
        var sz = bu.r * 4.6, kk = fr > 0.5 ? (i + phase) % 6 : bu.k;
        ctx.drawImage(C.bulbGlow[kk], bu.x - sz, bu.y - sz, sz * 2, sz * 2);
      }
      ctx.restore();
    }
    // control panel: lit button + joystick tilt on a hand tap, attract pulse, blinking INSERT COIN
    var pr = U.clamp(1 - (K.nowS() - Pr.t) / 0.26, 0, 1), blink = reduce ? 1 : (Math.floor(t * 1.6) % 2 ? 0.25 : 1);
    st.press = pr;
    var bs = S.litS, lx, ly;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < 4; i++) {
      var a2 = (i === Pr.idx ? pr : 0) + (reduce ? 0.06 : 0.07 + 0.07 * Math.sin(t * 2.2 + i * 1.6)) * on;
      if (fr > 0.2 && !reduce) a2 = Math.max(a2, fr * (0.35 + 0.5 * (((i + phase) % 4) === 0 ? 1 : 0)));
      if (a2 < 0.02) continue;
      ctx.globalAlpha = Math.min(1, a2); lx = P.btn[i][0]; ly = P.btn[i][1];
      ctx.drawImage(S.lit[i], lx - bs / 2, ly - bs / 2, bs, bs);
    }
    ctx.globalAlpha = (0.35 + 0.65 * blink) * on * 0.9; var cc = S.coinLit; ctx.drawImage(cc.c, cc.x, cc.y, cc.w, cc.h);
    ctx.restore();
    // joystick: shaft + red ball, tilted toward the pressed side
    var tilt = Pr.dir * 5.5 * P.u * pr, jx = P.jx, jy = P.y + 7 * P.u, bsz = S.ballS * 1;
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#0b0516'; ctx.lineWidth = 4 * P.u; ctx.beginPath(); ctx.moveTo(jx, jy); ctx.lineTo(jx + tilt, jy - 15 * P.u); ctx.stroke();
    ctx.strokeStyle = '#b4c2d4'; ctx.lineWidth = 2.2 * P.u; ctx.stroke();
    ctx.drawImage(C.joyBall, jx + tilt - bsz / 2, jy - 15 * P.u - bsz / 2 - 2 * P.u, bsz, bsz); ctx.restore();
  };

  K.HOLE = { HR: HR, W: HW, H: HH, AX: HAX, AY: HAY };
  K.fontHooks.push(function () { sceneKey = ''; });
  K.builders.push(function () { sceneKey = ''; sceneObj = null; holeBuild(); });
})(typeof window !== 'undefined' ? window : this);
