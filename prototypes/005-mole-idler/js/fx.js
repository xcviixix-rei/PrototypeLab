/* fx.js - pooled visual effects for Molehill Millionaire (VIDEO ARCADE look). Global `FX`. Needs util.js (`U`). Plain script.
 * Everything here is drawn INSIDE the CRT screen rect (set with FX.setScreen; default = the whole canvas) except the flying coins.
 * Arcade reinterpretation, same names: dirt = square pixel bits, dust = blocky puff, coins = arcade coins, coinFountain = coins + tickets,
 * bonk = pixel POW!/BAM!/ZAP!/WHAM! burst, stars = pixel stars, clover = pixel clovers, ice = cyan pixel shards, confetti = neon pixels.
 * setFrenzy = FEVER: neon border chase, colour pulse, glitter + a FEVER! callout. setLucky = green neon wash + pixel clovers.
 * cycle() = CASH OUT: a 1.1 s non-blocking CRT power-cycle (the picture squeezes to a line and opens again). The game keeps running underneath.
 * sunset(p) = GAME OVER: CRT power-off (squeeze to a line, then a dot), then GAME OVER, then a blinking INSERT COIN (unused by the game now; the gallery still shows it).
 * rumble = King alert: shake, red border alerts, WARNING! stripes, converging red scan beams, neon cracks.
 * CRT overlay (drawn last by FX.draw, screen rect only): ONE pre-rendered glass sprite (scanlines + vignette + curved corner
 * darkening + diagonal glare) = one drawImage per frame, a rolling refresh bar (one blit), a brightness flicker (one fillRect) and, only
 * during a jolt (~0.3 s), a chromatic shift (two tinted copies of the screen). Reduce motion: scanlines and glass stay (still), everything else off.
 * Text is Press Start 2P in pre-rendered sprites (callouts) or a lazily built per-glyph cache (numbers): no fillText per frame.
 *
 * ===== API =====
 *  FX.init({ maxParticles: 60, maxNumbers: 12, dpr })     builds the pools and the sprites. dpr is optional.
 *  FX.burst(kind, x, y, opts)   kind: dirt dust coins coinFountain sparks smoke stars sparkle clover ice tokens tickets bonk confetti
 *                               opts (all optional): { n, scale, color, life } (life = lifetime multiplier, confetti only).
 *  FX.number(x, y, value, { kind: 'hand'|'crew'|'crit'|'golden'|'whiff', key })
 *                               value is a cash amount (shown "+$12.3K") or a string (shown as is; 'whiff' with no value
 *                               shows "whiff"). Same key within 300 ms merges into one number (values add up). Gold = hand, cyan = bots.
 *  FX.coinsTo(x, y, tx, ty, n)  up to 6 coins arc to the cash counter (tx,ty in canvas CSS px)
 *  FX.shake(strength, ms)  FX.hitstop(ms)  FX.flash(color, ms)   (flash: screen rect only, alpha and length capped)
 *  FX.setFrenzy(on)  FX.setLucky(on)   neon FEVER / green lucky wash, faded in and out (frenzy start also pops FEVER! and jolts)
 *  FX.cycle()                   Cash Out: a 1.1 s CRT power-cycle flicker (does not pause anything)
 *  FX.sunset(p)                 GAME OVER sweep 0..1 (CRT power-off, GAME OVER, INSERT COIN); 0 = off (no longer used by a Cash Out)
 *  FX.rumble(on)                King arrival: constant shake, alert border, WARNING! stripes, scan beams, cracks
 *  FX.settings({ reduceMotion, shake, numbers: 'all'|'fewer'|'off', crt: bool, callouts: bool })
 *  FX.update(dt)  FX.draw(ctx)  FX.shakeOffset() -> {x,y} (shared object, translate the whole canvas by it)  FX.timeScale()
 *
 * ===== NEW (arcade) =====
 *  FX.setScreen(x, y, w, h, r)  the CRT screen rect (CSS px). Call after every layout (Render does). Rebuilds the glass sprite.
 *  FX.callout(id, { x?, y? })   big pixel pop-up with outline and bounce. ids: GREAT JACKPOT BONUS PERFECT FEVER GOLDRUSH LUCKY GOAL CROWN KINGDOWN
 *                               COMBO10 COMBO25 COMBO50 COMBO100. Max 2 at once; a newer one replaces an older one of lower or equal priority.
 *                               x,y (optional) = where to pop it (clamped into the screen); default = the upper part of the screen.
 *  FX.combo(n)                  hand combo counter "COMBO X<n>" at the top left of the screen (n < 2 hides it). Purely visual; Render computes n.
 *  FX.borderFlash(color, ms)    neon flash of the screen border (off with reduce motion).
 *  FX.jolt(strength 0..1)       1-2 px chromatic shift + brightness flicker for ~0.3 s (off with reduce motion).
 *
 * ===== Extras =====
 *  FX.resize(w, h)              CSS size of the canvas; if you don't call it, the size is read from the ctx.
 *  FX.drawGround(ctx)           optional: draws the things that belong UNDER moles (cracks, lucky wash, FEVER light, scan beams).
 *                               If you call it before the holes, FX.draw skips them. Otherwise FX.draw draws everything on top.
 *  FX.rumble(on, cx, cy)        crack / beam target (default: screen centre)
 *  FX.coinArrive = function(){} optional callback when a flying coin lands (pulse your cash counter)
 *  FX.stats()                   { particles, numbers, callouts } live counts, handy for the dev panel
 *  FX.clear()                   drop everything (new run, tab restore)
 *  Hard caps: 60 particles (flying coins included; the oldest non-flying-coin is recycled when full, and flying
 *  coins are never recycled), 12 numbers, 2 callouts, 6 coins per coinsTo. Pools and sprites are built once; frames
 *  only build short colour strings (alpha fills) and no objects or arrays.
 */
(function (global) {
  'use strict';
  var TAU = Math.PI * 2, PI = Math.PI;
  var FX = {};
  var MAXP = 60, MAXN = 12;
  var P = [], N = [], CO = [{ on: false, id: '', pri: 0, age: 0, life: 1, x: NaN, y: NaN, slot: 0 }, { on: false, id: '', pri: 0, age: 0, life: 1, x: NaN, y: NaN, slot: 1 }];
  var set = { reduceMotion: false, numbers: 'all', shake: true, crt: true, callouts: true };
  var W = 0, H = 0, dpr = 1, sizeSet = false;
  var SR = { x: 0, y: 0, w: 0, h: 0, r: 0, set: false };   // the CRT screen rect
  var rs = U.rng(20241213);
  function rnd() { return rs(); }
  var FONT = '"Press Start 2P","Courier New",monospace';
  var S = {};            // sprites

  var BONK = 13, TICKET = 14;
  var CLOD = 1, PUFF = 2, COIN = 3, SPARK = 4, STAR = 5, SPARKLE = 6, CLOVER = 7, SHARD = 8, CONF = 10, FLY = 11, SOOT = 12;
  var DIRT = ['#ff2bd6', '#20e3ff', '#ffe14a', '#7dff4a', '#f2fbff'];
  var CONF_COLS = ['#ff2bd6', '#20e3ff', '#ffe14a', '#7dff4a', '#f2fbff', '#ff8a1f'];

  var shakeAmp = 0, shakeT = 0, shakeDur = 1, off = { x: 0, y: 0 }, stopT = 0;
  var flashCol = '#fff', flashT = 0, flashDur = 1, bfCol = '#20e3ff', bfT = 0, bfDur = 1, joltT = 0, joltDur = 0.3, joltAmp = 1, joltFlip = 1;
  var frenzyWas = false, bonkN = 0, cmbN = 0, cmbT = 0, cmbPop = 0;
  var cycleT = 0, cycleDur = 1.1, frenzyT = 0, frenzy = 0, luckyT = 0, lucky = 0, sunsetP = 0, rumbleT = 0, rum = 0, rumX = -1, rumY = -1, time = 0, rumAcc = 0, groundDone = false, lastCrewNum = -9;
  var cracks = [], lastCall = {};
  var DASH_A = [10, 24], NODASH = [];

  function mkc(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr)); var x = c.getContext('2d'); x.scale(dpr, dpr); return x; }
  function pixmap(rows, pal, w, h) {
    var gw = rows[0].length, gh = rows.length, t = document.createElement('canvas'), x, y, tc;
    t.width = gw; t.height = gh; tc = t.getContext('2d');
    for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) { var col = pal[rows[y].charAt(x)]; if (col) { tc.fillStyle = col; tc.fillRect(x, y, 1, 1); } }
    var c = mkc(w, h); c.imageSmoothingEnabled = false; c.drawImage(t, 0, 0, w, h); return c.canvas;
  }
  function buildSprites() {
    var c, g, i;
    S.coin = pixmap(['..oooooo..', '.oYYYYYYo.', 'oYWWYYYYGo', 'oYWYYGGYGo', 'oYYYGYYYGo', 'oYYYGYYYGo', 'oYYYYGGYGo', 'oYYYYYYYGo', '.oGGGGGGo.', '..oooooo..'], { o: '#0b0516', Y: '#ffe14a', W: '#fffbd0', G: '#e8a010' }, 20, 20);
    S.pstar = pixmap(['...oo...', '..oYYo..', 'ooYWYYoo', 'oYYYYYYo', '.oYYYYo.', '.oYYYYo.', 'oYYooYYo', 'ooo..ooo'], { o: '#0b0516', Y: '#ffe14a', W: '#fffbd0' }, 24, 24);
    S.dust = pixmap(['..oooo..', '.oooooo.', 'oooooooo', 'oooooooo', 'oooooooo', 'oooooooo', '.oooooo.', '..oooo..'], { o: 'rgba(214,200,255,.9)' }, 32, 32);
    S.smoke = pixmap(['..oooo..', '.oooooo.', 'oooooooo', 'oooooooo', 'oooooooo', 'oooooooo', '.oooooo.', '..oooo..'], { o: 'rgba(70,56,100,.95)' }, 32, 32);
    S.clover = pixmap(['.GG.GG.', 'GGGGGGG', '.GGdGG.', 'GGGGGGG', '.GG.GG.', '...d...', '...d...'], { G: '#7dff4a', d: '#1f8a3d' }, 21, 21);
    S.ticket = pixmap(['oooooooooooo', 'oCCCCCCCCCCo', 'oCRRCCCCRRCo', 'oCCCCCCCCCCo', 'oooooooooooo'], { o: '#0b0516', C: '#fff3d6', R: '#ff2bd6' }, 24, 10);
    S.spkGold = pixmap(['...Y...', '...W...', '..YWY..', 'YWWWWWY', '..YWY..', '...W...', '...Y...'], { Y: 'rgba(255,225,74,.95)', W: '#ffffff' }, 24, 24);
    S.spkGreen = pixmap(['...Y...', '...W...', '..YWY..', 'YWWWWWY', '..YWY..', '...W...', '...Y...'], { Y: 'rgba(125,255,74,.95)', W: '#ffffff' }, 24, 24);
    S.spkWhite = pixmap(['...Y...', '...W...', '..YWY..', 'YWWWWWY', '..YWY..', '...W...', '...Y...'], { Y: 'rgba(32,227,255,.95)', W: '#ffffff' }, 24, 24);
    function glow(col) { var cc = mkc(48, 48); cc.fillStyle = cc.createRadialGradient(24, 24, 0, 24, 24, 24); var gg = cc.createRadialGradient(24, 24, 0, 24, 24, 24); gg.addColorStop(0, 'rgba(' + col + ',.95)'); gg.addColorStop(0.3, 'rgba(' + col + ',.4)'); gg.addColorStop(1, 'rgba(' + col + ',0)'); cc.fillStyle = gg; cc.fillRect(0, 0, 48, 48); return cc.canvas; }
    S.glow = glow('255,225,110'); S.glowM = glow('255,43,214'); S.glowC = glow('32,227,255'); S.glowG = glow('125,255,74');
    var cols = { gold: '255,226,130', green: '125,255,74', white: '242,251,255', red: '255,59,79', mag: '255,43,214' };
    S.cone = {};
    for (var k in cols) {
      c = mkc(128, 320); g = c.createLinearGradient(0, 0, 0, 320); g.addColorStop(0, 'rgba(' + cols[k] + ',.6)'); g.addColorStop(0.5, 'rgba(' + cols[k] + ',.22)'); g.addColorStop(1, 'rgba(' + cols[k] + ',0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(60, 0); c.lineTo(68, 0); c.lineTo(128, 320); c.lineTo(0, 320); c.closePath(); c.fill(); S.cone[k] = c.canvas;
    }
    // hazard stripes (WARNING!): 2 tiles of yellow / dark diagonals, 64 px period
    c = mkc(64, 16); c.fillStyle = '#0b0516'; c.fillRect(0, 0, 64, 16); c.fillStyle = '#ffe14a';
    for (i = -1; i < 5; i++) { c.beginPath(); c.moveTo(i * 16, 16); c.lineTo(i * 16 + 8, 16); c.lineTo(i * 16 + 8 + 16, 0); c.lineTo(i * 16 + 16, 0); c.closePath(); c.fill(); }
    S.hazard = c.canvas;
    // refresh bar
    c = mkc(8, 70); g = c.createLinearGradient(0, 0, 0, 70); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 8, 70); S.roll = c.canvas;
  }
  var TXT = {};
  var fontGood = false, fontNext = 0, fontEpoch = 0;
  function fontOK() {
    if (fontGood) return true;
    if (time < fontNext) return false;
    fontNext = time + 0.5;
    try { fontGood = !(document.fonts && document.fonts.check) || document.fonts.check('16px "Press Start 2P"'); } catch (e) { fontGood = true; }
    if (fontGood) { for (var k in TXT) if (!TXT[k].ok) delete TXT[k]; GLY = {}; }
    return fontGood;
  }
  // text sprite cache: draw(c, w, h) paints into a dpr scaled context. Rebuilt once when the pixel font arrives.
  function spr(key, w, h, draw) {
    var t = TXT[key];
    if (t && (t.ok || !fontOK())) return t;
    var ok = fontOK(), c = mkc(w, h); c.lineJoin = 'round'; draw(c, w, h); return (TXT[key] = { c: c.canvas, ok: ok, w: w, h: h });
  }
  /* ---- callouts: text, size, priority, life, colours (top, bottom), outline */
  var CALL = {
    GREAT: { text: 'GREAT!', size: 15, pri: 2, life: 0.85, top: '#ffffff', bot: '#20e3ff', line: '#ff2bd6', cd: 0.5 },
    PERFECT: { text: 'PERFECT!', size: 15, pri: 3, life: 1.0, top: '#f2fff0', bot: '#7dff4a', line: '#0e7a3a', cd: 0.5 },
    BONUS: { text: 'BONUS!', size: 19, pri: 4, life: 1.25, top: '#ffe6fb', bot: '#ff4fd8', line: '#7a0f78' },
    JACKPOT: { text: 'JACKPOT!', size: 20, pri: 5, life: 1.45, top: '#fffbd0', bot: '#ffe14a', line: '#ff2bd6' },
    FEVER: { text: 'FEVER!', size: 26, pri: 5, life: 1.5, top: '#fff6b0', bot: '#ff8a1f', line: '#ff2bd6' },
    GOLDRUSH: { text: 'GOLD RUSH X5!', size: 14, pri: 5, life: 1.5, top: '#fffbd0', bot: '#ffe14a', line: '#ff8a1f' },
    LUCKY: { text: 'LUCKY BREAK!', size: 15, pri: 4, life: 1.4, top: '#f2fff0', bot: '#7dff4a', line: '#0e7a3a' },
    GOAL: { text: 'GOAL!', size: 24, pri: 6, life: 1.5, top: '#ffffff', bot: '#20e3ff', line: '#ff2bd6' },
    CROWN: { text: 'CROWN BREAK!', size: 17, pri: 6, life: 1.7, top: '#fffbd0', bot: '#ffe14a', line: '#ff2bd6' },
    CASHOUT: { text: 'CASH OUT!', size: 22, pri: 6, life: 1.4, top: '#ffffff', bot: '#7dff4a', line: '#0e7a3a' },
    KINGDOWN: { text: 'KING DOWN!', size: 22, pri: 7, life: 2.8, top: '#ffffff', bot: '#ffe14a', line: '#ff2bd6' },
    COMBO10: { text: 'COMBO X10!', size: 15, pri: 3, life: 1.1, top: '#ffffff', bot: '#20e3ff', line: '#ff2bd6' },
    COMBO25: { text: 'COMBO X25!', size: 17, pri: 4, life: 1.2, top: '#ffe6fb', bot: '#ff2bd6', line: '#20e3ff' },
    COMBO50: { text: 'COMBO X50!', size: 19, pri: 5, life: 1.3, top: '#fffbd0', bot: '#ff8a1f', line: '#20e3ff' },
    COMBO100: { text: 'COMBO X100!', size: 21, pri: 6, life: 1.5, top: '#ffffff', bot: '#ffe14a', line: '#ff2bd6' }
  };
  function callSpr(id) {
    var d = CALL[id];
    return spr('call' + id, Math.ceil(d.text.length * d.size + d.size * 1.3), Math.ceil(d.size * 2.1), function (c, w, h) {
      var cx = w / 2, cy = h / 2 - d.size * 0.1, s = d.size, g, i;
      c.font = '400 ' + s + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'miter';
      for (i = Math.ceil(s * 0.28); i >= 1; i--) { c.fillStyle = '#0b0516'; c.fillText(d.text, cx, cy + i); }
      c.lineJoin = 'round'; c.lineWidth = s * 0.5; c.strokeStyle = d.line; c.strokeText(d.text, cx, cy);
      c.lineWidth = s * 0.28; c.strokeStyle = '#0b0516'; c.strokeText(d.text, cx, cy);
      g = c.createLinearGradient(0, cy - s / 2, 0, cy + s / 2); g.addColorStop(0, d.top); g.addColorStop(0.5, d.top); g.addColorStop(0.55, d.bot); g.addColorStop(1, d.bot); c.fillStyle = g; c.fillText(d.text, cx, cy);
    });
  }
  var BONKS = ['POW!', 'BAM!', 'ZAP!', 'WHAM!'], BCOL = [['#ffe14a', '#ff2bd6'], ['#20e3ff', '#ff2bd6'], ['#ff2bd6', '#ffe14a'], ['#7dff4a', '#ff2bd6']];
  function bonkSpr(i) {
    return spr('bonk' + i, 96, 80, function (c, w, h) {
      var u = 3, j; c.beginPath();
      for (j = 0; j < 16; j++) { var r = j % 2 ? 0.58 : 1, a = j * PI / 8 - PI / 2; c.lineTo(Math.round((w / 2 + Math.cos(a) * w / 2 * 0.94 * r) / u) * u, Math.round((h / 2 + Math.sin(a) * h / 2 * 0.94 * r) / u) * u); }
      c.closePath(); c.lineJoin = 'miter'; c.fillStyle = BCOL[i][0]; c.fill(); c.lineWidth = 4; c.strokeStyle = '#0b0516'; c.stroke();
      c.lineWidth = 1.5; c.strokeStyle = BCOL[i][1]; c.stroke();
      c.font = '400 ' + (BONKS[i].length > 4 ? 12 : 14) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = 6; c.strokeStyle = '#0b0516'; c.strokeText(BONKS[i], w / 2, h / 2 + 1); c.fillStyle = '#0b0516'; c.fillText(BONKS[i], w / 2 + 1.5, h / 2 + 2.5); c.fillStyle = '#ffffff'; c.fillText(BONKS[i], w / 2, h / 2);
    });
  }
  function plateSpr(key, text, size, col, line, pad) {
    return spr(key, Math.ceil(text.length * size + pad * 2 + 4), Math.ceil(size * 1.6 + 4), function (c, w, h) {
      c.font = '400 ' + size + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * 0.4; c.strokeStyle = line; c.strokeText(text, w / 2, h / 2);
      c.lineWidth = size * 0.22; c.strokeStyle = '#0b0516'; c.strokeText(text, w / 2, h / 2); c.fillStyle = col; c.fillText(text, w / 2, h / 2);
    });
  }
  /* ---- glyph cache for the floating numbers */
  var GLY = {};
  var NS = {
    hand: { size: 11, fill: '#ffe14a', line: '#0b0516', lw: 4, rise: 62, life: 0.95 },
    crew: { size: 8, fill: '#20e3ff', line: '#0b0516', lw: 3, rise: 40, life: 0.8 },
    crit: { size: 15, fill: '#ffe14a', line: '#0b0516', lw: 5, rise: 80, life: 1.2, edge: '#ff2bd6' },
    golden: { size: 13, fill: '#f2fbff', line: '#0b0516', lw: 4.5, rise: 70, life: 1.15, edge: '#ffe14a' },
    whiff: { size: 8, fill: '#b8a8e8', line: '#0b0516', lw: 3, rise: 26, life: 0.7 }
  };
  function glyph(kind, ch) {
    var key = kind + ch, gl = GLY[key];
    if (gl) return gl;
    var st = NS[kind] || NS.hand, s = st.size, pad = Math.ceil(st.lw + (st.edge ? 3 : 1)), w = s + pad * 2, h = s + pad * 2, c = mkc(w, h);
    c.font = '400 ' + s + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (st.edge) { c.lineWidth = st.lw + 3; c.strokeStyle = st.edge; c.strokeText(ch, w / 2, h / 2); }
    c.lineWidth = st.lw; c.strokeStyle = st.line; c.strokeText(ch, w / 2, h / 2); c.fillStyle = '#0b0516'; c.fillText(ch, w / 2 + 1, h / 2 + 1.5);
    c.fillStyle = st.fill; c.fillText(ch, w / 2, h / 2);
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(0, 0, w, h * 0.38);
    return (GLY[key] = { c: c.canvas, w: w, h: h });
  }
  function buildCracks() {
    var r = U.rng(99); cracks.length = 0;
    for (var i = 0; i < 9; i++) {
      var a = i / 9 * TAU + (r() - 0.5) * 0.5, pts = [], x = 0, y = 0, len = 0.07 + r() * 0.06;
      pts.push(0, 0);
      for (var j = 0; j < 7; j++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * len * (1 - j * 0.07); y += Math.sin(a) * len * (1 - j * 0.07); pts.push(x, y); }
      cracks.push(pts);
    }
  }
  /* ---- the CRT glass: scanlines + vignette + curved corners + glare, one sprite for the screen rect */
  var GLASS = null, scrA = null, scrB = null;
  function buildGlass() {
    if (!SR.set || SR.w < 20) { GLASS = null; return; }
    var w = SR.w, h = SR.h, r = SR.r, c = mkc(w, h), y, g;
    // scanlines
    c.fillStyle = 'rgba(0,0,12,.2)'; for (y = 1; y < h; y += 3) c.fillRect(0, y, w, 1.1);
    c.fillStyle = 'rgba(255,255,255,.012)'; for (y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
    // vignette
    g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.hypot(w, h) * 0.55); g.addColorStop(0, 'rgba(0,0,10,0)'); g.addColorStop(0.55, 'rgba(0,0,10,.12)'); g.addColorStop(1, 'rgba(0,0,10,.62)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    // curvature: soft dark frame (shadow blur) with rounded inner corners
    c.save(); c.shadowColor = 'rgba(0,0,10,.9)'; c.shadowBlur = Math.max(10, Math.min(w, h) * 0.07) * dpr; c.fillStyle = '#000'; c.beginPath(); c.rect(-40, -40, w + 80, h + 80);
    c.moveTo(r + 3, 3); c.arcTo(w - 3, 3, w - 3, h - 3, r); c.arcTo(w - 3, h - 3, 3, h - 3, r); c.arcTo(3, h - 3, 3, 3, r); c.arcTo(3, 3, w - 3, 3, r); c.closePath(); c.fill('evenodd'); c.restore();
    // glare: diagonal soft sheet + a bright arc in the top left corner
    g = c.createLinearGradient(0, 0, w * 0.5, h * 0.7); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(0.6, 'rgba(255,255,255,.03)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(w * 0.62, 0); c.lineTo(w * 0.18, h * 0.82); c.lineTo(0, h * 0.82); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(7, r + 14); c.quadraticCurveTo(7, 7, r + 14, 7); c.stroke();
    // cut the rounded corners
    c.globalCompositeOperation = 'destination-in'; c.fillStyle = '#000'; c.beginPath(); c.moveTo(r, 0); c.arcTo(w, 0, w, h, r); c.arcTo(w, h, 0, h, r); c.arcTo(0, h, 0, 0, r); c.arcTo(0, 0, w, 0, r); c.closePath(); c.fill();
    GLASS = c.canvas; scrA = scrB = null;
  }
  FX.setScreen = function (x, y, w, h, r) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    if (SR.set && SR.x === x && SR.y === y && SR.w === w && SR.h === h) return;
    SR.x = x; SR.y = y; SR.w = w; SR.h = h; SR.r = r || 10; SR.set = true; buildGlass();
  };

  FX.init = function (o) {
    o = o || {}; MAXP = o.maxParticles || 60; MAXN = o.maxNumbers || 12;
    dpr = Math.min(3, Math.max(1, o.dpr || global.devicePixelRatio || 1));
    P.length = 0; N.length = 0; var i;
    for (i = 0; i < MAXP; i++) P.push({ on: false, k: 0, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, age: 0, life: 1, s: 1, ds: 0, rot: 0, vr: 0, a: 1, col: '#fff', x0: 0, y0: 0, x1: 0, y1: 0, cx: 0, cy: 0, delay: 0, tint: 0 });
    for (i = 0; i < MAXN; i++) N.push({ on: false, x: 0, y: 0, vy: 0, age: 0, life: 1, text: '', kind: 'hand', key: '', val: 0, str: false, pop: 0, rot: 0, dx: 0 });
    buildSprites(); buildCracks(); TXT = {}; GLY = {}; fontGood = false; fontNext = 0; scrA = scrB = null; buildGlass();
    try { if (document.fonts && document.fonts.load) document.fonts.load('20px "Press Start 2P"'); } catch (e) {}
    shakeAmp = shakeT = stopT = flashT = bfT = joltT = frenzy = lucky = sunsetP = rum = 0; frenzyT = luckyT = rumbleT = 0; cmbN = 0; cmbT = 0;
    for (i = 0; i < CO.length; i++) CO[i].on = false;
    return FX;
  };
  FX.resize = function (w, h) { W = w; H = h; sizeSet = true; };
  FX.settings = function (o) {
    if (!o) return;
    if (o.reduceMotion != null) set.reduceMotion = !!o.reduceMotion;
    if (o.numbers) set.numbers = o.numbers;
    if (o.shake != null) set.shake = !!o.shake;
    if (o.crt != null) set.crt = !!o.crt;
    if (o.callouts != null) set.callouts = !!o.callouts;
    if (!set.shake) shakeT = 0;
    if (set.reduceMotion) { stopT = 0; shakeT = 0; flashT = 0; bfT = 0; joltT = 0; }
  };
  FX.clear = function () {
    for (var i = 0; i < P.length; i++) P[i].on = false;
    for (i = 0; i < N.length; i++) N[i].on = false;
    for (i = 0; i < CO.length; i++) CO[i].on = false;
    shakeT = stopT = flashT = bfT = joltT = 0; cmbN = 0; cmbT = 0;
  };
  FX.stats = function () { var a = 0, b = 0, c2 = 0, i; for (i = 0; i < P.length; i++) if (P[i].on) a++; for (i = 0; i < N.length; i++) if (N[i].on) b++; for (i = 0; i < CO.length; i++) if (CO[i].on) c2++; return { particles: a, numbers: b, callouts: c2 }; };

  /* ---------- particles */
  function alloc() {
    var i, best = null, bu = -1;
    for (i = 0; i < P.length; i++) { if (!P[i].on) return P[i]; }
    for (i = 0; i < P.length; i++) { var p = P[i]; if (p.k === FLY) continue; var u = p.age / p.life; if (u > bu) { bu = u; best = p; } }
    return best;
  }
  function emit(k, x, y, vx, vy, g, life, s) {
    var p = alloc(); if (!p) return null;
    p.on = true; p.k = k; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.g = g; p.drag = 0; p.age = 0; p.life = life; p.s = s; p.ds = 0; p.rot = 0; p.vr = 0; p.a = 1; p.col = '#fff'; p.delay = 0; p.tint = 0;
    return p;
  }
  var KINDS = {
    dirt: function (x, y, o) {
      var n = o.n || 7, sc = o.scale || 1;
      for (var i = 0; i < n; i++) { var a = -PI / 2 + (rnd() - 0.5) * 2.3, sp = (95 + rnd() * 150) * sc, p = emit(CLOD, x + (rnd() - 0.5) * 14 * sc, y, Math.cos(a) * sp, Math.sin(a) * sp, 560, 0.5 + rnd() * 0.35, (2 + rnd() * 2.4) * sc); if (p) { p.col = o.color || DIRT[(rnd() * DIRT.length) | 0]; } }
    },
    dust: function (x, y, o) {
      var n = o.n || 4, sc = o.scale || 1;
      for (var i = 0; i < n; i++) { var p = emit(PUFF, x + (rnd() - 0.5) * 22 * sc, y + (rnd() - 0.5) * 6, (rnd() - 0.5) * 70 * sc, -12 - rnd() * 24, 0, 0.5 + rnd() * 0.25, (7 + rnd() * 6) * sc); if (p) { p.ds = 22 * sc; p.tint = 0; p.a = 0.7; p.drag = 2; } }
    },
    coins: function (x, y, o) {
      var n = o.n || 3, sc = o.scale || 1;
      for (var i = 0; i < n; i++) { var a = -PI / 2 + (rnd() - 0.5) * 1.5, sp = (170 + rnd() * 100) * sc, p = emit(COIN, x, y, Math.cos(a) * sp, Math.sin(a) * sp, 820, 0.7 + rnd() * 0.15, (8 + rnd() * 2) * sc); if (p) { p.rot = rnd() * 6; p.vr = 9 + rnd() * 6; } }
    },
    coinFountain: function (x, y, o) {
      var n = o.n || 12, sc = o.scale || 1;
      for (var i = 0; i < n; i++) { var a = -PI / 2 + (rnd() - 0.5) * 1.8, sp = (260 + rnd() * 180) * sc, p = emit(COIN, x, y, Math.cos(a) * sp, Math.sin(a) * sp, 760, 1.0 + rnd() * 0.25, (8.5 + rnd() * 3) * sc); if (p) { p.rot = rnd() * 6; p.vr = 8 + rnd() * 8; } }
      if (!set.reduceMotion) KINDS.sparkle(x, y, { n: 3, scale: 1.2 });
      KINDS.tickets(x, y, { n: 5, scale: sc });
    },
    tokens: function (x, y, o) { KINDS.coins(x, y, o); },
    tickets: function (x, y, o) {
      var n = o.n || 5, sc = o.scale || 1;
      for (var i = 0; i < n; i++) { var a = -PI / 2 + (rnd() - 0.5) * 1.5, sp = (230 + rnd() * 170) * sc, p = emit(TICKET, x, y, Math.cos(a) * sp, Math.sin(a) * sp, 520, 1.1 + rnd() * 0.35, (11 + rnd() * 3) * sc); if (p) { p.rot = rnd() * 6; p.vr = (rnd() - 0.5) * 9; p.drag = 0.9; } }
    },
    bonk: function (x, y, o) {
      var p = emit(BONK, x, y, 0, -26, 0, 0.5, 1); if (!p) return; p.rot = 0; p.vr = 0; p.tint = bonkN++ % 4; p.s = (o && o.scale) || 1;
    },
    sparks: function (x, y, o) {
      var n = o.n || 9, sc = o.scale || 1;
      for (var i = 0; i < n; i++) { var a = rnd() * TAU, sp = (150 + rnd() * 210) * sc, p = emit(SPARK, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 60, 520, 0.28 + rnd() * 0.22, (2 + rnd() * 1.6) * sc); if (p) { p.col = rnd() > 0.4 ? '#f2fbff' : '#ffe14a'; p.drag = 1.5; } }
    },
    smoke: function (x, y, o) {
      var n = o.n || 6, sc = o.scale || 1;
      for (var i = 0; i < n; i++) { var p = emit(PUFF, x + (rnd() - 0.5) * 24 * sc, y + (rnd() - 0.5) * 12, (rnd() - 0.5) * 80 * sc, -40 - rnd() * 70, 0, 0.85 + rnd() * 0.5, (9 + rnd() * 8) * sc); if (p) { p.ds = 18 * sc; p.tint = 1; p.a = 0.85; p.drag = 1.2; } }
      for (i = 0; i < 4; i++) { var a = -PI / 2 + (rnd() - 0.5) * 2.6, sp = (60 + rnd() * 140) * sc, q = emit(SOOT, x, y, Math.cos(a) * sp, Math.sin(a) * sp, 320, 0.7 + rnd() * 0.4, (2 + rnd() * 1.6) * sc); if (q) q.col = '#6a5a9a'; }
    },
    stars: function (x, y, o) {
      var n = o.n || 5, sc = o.scale || 1;
      for (var i = 0; i < n; i++) { var a = i / n * TAU + rnd() * 0.6, sp = (80 + rnd() * 110) * sc, p = emit(STAR, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 70, 260, 0.6 + rnd() * 0.2, (6 + rnd() * 3) * sc); if (p) { p.rot = rnd() * 6; p.vr = (rnd() - 0.5) * 12; p.col = o.color || ''; p.drag = 1; } }
    },
    sparkle: function (x, y, o) {
      var n = o.n || 6, sc = o.scale || 1;
      for (var i = 0; i < n; i++) { var a = rnd() * TAU, d = rnd() * 20 * sc, p = emit(SPARKLE, x + Math.cos(a) * d, y + Math.sin(a) * d, (rnd() - 0.5) * 14, -14 - rnd() * 22, 0, 0.5 + rnd() * 0.45, (7 + rnd() * 8) * sc); if (p) { p.rot = 0; p.col = o.color || (rnd() > 0.5 ? 'g' : 'w'); } }
    },
    clover: function (x, y, o) {
      var n = o.n || 16, sc = o.scale || 1;
      for (var i = 0; i < n; i++) { var a = -PI / 2 + (rnd() - 0.5) * 2.6, sp = (140 + rnd() * 200) * sc, p = emit(CLOVER, x, y, Math.cos(a) * sp, Math.sin(a) * sp, 330, 1.2 + rnd() * 0.5, (7 + rnd() * 5) * sc); if (p) { p.drag = 1.6; } }
    },
    ice: function (x, y, o) {
      var n = o.n || 9, sc = o.scale || 1;
      for (var i = 0; i < n; i++) { var a = rnd() * TAU, sp = (70 + rnd() * 150) * sc, p = emit(SHARD, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 50, 480, 0.55 + rnd() * 0.3, (2.5 + rnd() * 2.5) * sc); if (p) { p.col = rnd() > 0.5 ? '#d6f4ff' : '#20e3ff'; } }
      KINDS.sparkle(x, y, { n: 2, color: 'w' });
    },
    confetti: function (x, y, o) {
      var n = o.n || 26, sc = o.scale || 1, lf = o.life || 1;
      for (var i = 0; i < n; i++) { var a = -PI / 2 + (rnd() - 0.5) * 2.4, sp = (200 + rnd() * 320) * sc, p = emit(CONF, x, y, Math.cos(a) * sp, Math.sin(a) * sp, 430, (1.6 + rnd() * 0.7) * lf, (2.2 + rnd() * 2) * sc); if (p) { p.col = CONF_COLS[(rnd() * CONF_COLS.length) | 0]; p.rot = rnd() * 6; p.vr = (rnd() - 0.5) * 16; p.drag = 1.7; } }
    }
  };
  FX.burst = function (kind, x, y, o) {
    var f = KINDS[kind]; if (!f || !P.length) return;
    if (set.reduceMotion && (kind === 'confetti' || kind === 'clover')) o = { n: Math.ceil(((o && o.n) || 14) / 2), scale: o && o.scale, life: o && o.life };
    f(x, y, o || {});
  };
  FX.coinsTo = function (x, y, tx, ty, n) {
    n = Math.min(6, n || 4);
    for (var i = 0; i < n; i++) {
      var p = emit(FLY, x, y, 0, 0, 0, 0.62 + rnd() * 0.12, 9); if (!p) return;
      p.x0 = x; p.y0 = y; p.x1 = tx; p.y1 = ty; p.delay = i * 0.05; p.cx = (x + tx) / 2 + (rnd() - 0.5) * 120; p.cy = Math.min(y, ty) - 40 - rnd() * 60; p.rot = rnd() * 6; p.vr = 12;
    }
  };
  FX.coinArrive = null;

  /* ---------- floating numbers (Press Start 2P glyphs; gold = hand, cyan = bots) */
  FX.number = function (x, y, value, o) {
    o = o || {}; var kind = o.kind || 'hand', st = NS[kind] || NS.hand, i, n;
    if (!N.length || set.numbers === 'off') return;
    if (set.numbers === 'fewer' && (kind === 'crew' || kind === 'whiff')) { if (time - lastCrewNum < 0.45) return; lastCrewNum = time; }
    var key = o.key;
    if (key != null) {
      for (i = 0; i < N.length; i++) {
        n = N[i];
        if (n.on && n.key === key && n.age < 0.3 && !n.str && typeof value === 'number') { n.val += value; n.text = fmtNum(n.val, kind); n.age = Math.min(n.age, 0.1); n.pop = 1; return; }
      }
    }
    n = null;
    for (i = 0; i < N.length; i++) if (!N[i].on) { n = N[i]; break; }
    if (!n) { var oa = -1; for (i = 0; i < N.length; i++) { var u = N[i].age / N[i].life; if (u > oa) { oa = u; n = N[i]; } } }
    n.on = true; n.x = x; n.y = y; n.vy = -st.rise; n.age = 0; n.life = st.life; n.kind = kind; n.key = key; n.pop = 1; n.dx = (rnd() - 0.5) * 18; n.rot = 0;
    n.str = typeof value === 'string' || value == null; n.val = n.str ? 0 : value;
    n.text = n.str ? (value == null ? (kind === 'whiff' ? 'whiff' : '') : value) : fmtNum(value, kind);
    if (kind === 'golden' && !set.reduceMotion) KINDS.sparkle(x, y - 8, { n: 4 });
    if (kind === 'crit' && !set.reduceMotion) KINDS.stars(x, y, { n: 4 });
  };
  function fmtNum(v, kind) { return '+' + U.fmt(v) + (kind === 'crit' ? '!' : ''); }

  /* ---------- screen effects */
  FX.shake = function (strength, ms) {
    if (set.reduceMotion || !set.shake) return;
    var d = (ms || 150) / 1000, cur = shakeT > 0 ? shakeAmp * (shakeT / shakeDur) : 0;
    if (strength >= cur) { shakeAmp = strength; shakeT = d; shakeDur = d; }
  };
  FX.hitstop = function (ms) { if (set.reduceMotion) return; stopT = Math.max(stopT, Math.min(0.14, (ms || 50) / 1000)); };
  FX.flash = function (color, ms) { if (set.reduceMotion) return; flashCol = color || '#fff'; flashDur = Math.min(0.2, (ms || 120) / 1000); flashT = flashDur; };
  FX.borderFlash = function (color, ms) { if (set.reduceMotion) return; bfCol = color || '#20e3ff'; bfDur = Math.min(0.9, (ms || 380) / 1000); bfT = bfDur; };
  FX.jolt = function (a) { if (set.reduceMotion) return; joltAmp = Math.max(0.3, Math.min(1, a == null ? 1 : a)); joltDur = 0.1 + 0.22 * joltAmp; joltT = joltDur; };
  FX.setFrenzy = function (on) {
    frenzyT = on ? 1 : 0;
    if (on && !frenzyWas) { FX.callout('FEVER'); FX.borderFlash('#ff2bd6', 500); FX.jolt(1); }
    frenzyWas = !!on;
  };
  FX.setLucky = function (on) { luckyT = on ? 1 : 0; };
  FX.cycle = function () { cycleT = cycleDur; };
  FX.sunset = function (p) { sunsetP = Math.max(0, Math.min(1, p || 0)); };
  FX.rumble = function (on, cx, cy) { rumbleT = on ? 1 : 0; if (cx != null) { rumX = cx; rumY = cy; } };
  FX.timeScale = function () { return stopT > 0 ? 0.03 : 1; };
  FX.shakeOffset = function () { return off; };
  FX.combo = function (n) { if (n < 2) { cmbN = 0; if (cmbT > 0.4) cmbT = 0.4; return; } if (n !== cmbN) cmbPop = 1; cmbN = n; cmbT = 1.6; };
  FX.callout = function (id, o) {
    if (!set.callouts) return;
    var d = CALL[id]; if (!d) return;
    if (d.cd && time - (lastCall[id] || -9) < d.cd) return;
    lastCall[id] = time;
    var slot = -1, i;
    for (i = 0; i < CO.length; i++) if (CO[i].on && CO[i].id === id) slot = i;
    if (slot < 0) for (i = 0; i < CO.length; i++) if (!CO[i].on) { slot = i; break; }
    if (slot < 0) { var worst = -1, wp = 99; for (i = 0; i < CO.length; i++) if (CO[i].pri < wp) { wp = CO[i].pri; worst = i; } if (wp <= d.pri) slot = worst; else return; }
    var c = CO[slot]; c.on = true; c.id = id; c.pri = d.pri; c.age = 0; c.life = set.reduceMotion ? Math.min(d.life, 1.1) : d.life; c.x = o && o.x != null ? o.x : NaN; c.y = o && o.y != null ? o.y : NaN; c.slot = slot;
  };

  FX.update = function (dt) {
    if (dt > 0.1) dt = 0.1;
    time += dt;
    if (cycleT > 0) cycleT = Math.max(0, cycleT - dt);
    var real = dt, ts = stopT > 0 ? 0.03 : 1, i, p, n;
    if (stopT > 0) stopT -= real;
    dt *= ts; groundDone = false;
    for (i = 0; i < P.length; i++) {
      p = P[i]; if (!p.on) continue;
      if (p.delay > 0) { p.delay -= dt; if (p.delay > 0) continue; }
      p.age += dt;
      if (p.age >= p.life) { if (p.k === FLY && FX.coinArrive) FX.coinArrive(); p.on = false; continue; }
      if (p.k === FLY) continue;
      if (p.drag) { var d = 1 - p.drag * dt; if (d < 0) d = 0; p.vx *= d; p.vy *= d; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.s += p.ds * dt;
    }
    for (i = 0; i < N.length; i++) {
      n = N[i]; if (!n.on) continue;
      n.age += real;
      if (n.age >= n.life) { n.on = false; continue; }
      var u = n.age / n.life; n.y += n.vy * real * (1 - u) * 1.6 * 0.6; n.pop = Math.max(0, n.pop - real * 7);
    }
    for (i = 0; i < CO.length; i++) { if (!CO[i].on) continue; CO[i].age += real; if (CO[i].age >= CO[i].life) CO[i].on = false; }
    frenzy += (frenzyT - frenzy) * Math.min(1, real * 4); if (Math.abs(frenzyT - frenzy) < 0.004) frenzy = frenzyT;
    lucky += (luckyT - lucky) * Math.min(1, real * 4); if (Math.abs(luckyT - lucky) < 0.004) lucky = luckyT;
    rum += (rumbleT - rum) * Math.min(1, real * 2.2); if (Math.abs(rumbleT - rum) < 0.004) rum = rumbleT;
    if (flashT > 0) flashT -= real;
    if (bfT > 0) bfT -= real;
    if (joltT > 0) { joltT -= real; joltFlip = -joltFlip; }
    if (cmbT > 0) { cmbT -= real; if (cmbT <= 0) cmbN = 0; }
    cmbPop = Math.max(0, cmbPop - real * 6);
    var ax = 0;
    if (shakeT > 0) { shakeT -= real; ax = shakeAmp * Math.max(0, shakeT / shakeDur); }
    if (rum > 0.01 && !set.reduceMotion && set.shake !== false) ax += rum * (0.9 + 2.6 * Math.abs(Math.sin(time * 31)) * (0.6 + 0.4 * Math.sin(time * 7.3)));
    if (global.ART && global.ART.fxState) { var fsx = global.ART.fxState; fsx.frenzy = frenzy; fsx.lucky = lucky; fsx.closing = sunsetP; }
    off.x = ax ? (rnd() * 2 - 1) * ax : 0; off.y = ax ? (rnd() * 2 - 1) * ax : 0;
    if (rum > 0.5 && !set.reduceMotion) {   // pixel debris falling from the top of the screen
      rumAcc += real; if (rumAcc > 0.16) { rumAcc = 0; var w = SR.set ? SR.w : (W || 400), q = emit(CLOD, (SR.set ? SR.x : 0) + rnd() * w, (SR.set ? SR.y : 0) - 6, (rnd() - 0.5) * 30, 40, 700, 0.9 + rnd() * 0.4, 2 + rnd() * 2.4); if (q) q.col = rnd() > 0.5 ? '#ff3b4f' : '#ff2bd6'; }
    }
  };

  /* ---------- drawing */
  function size(ctx) {
    if (sizeSet) return;
    var cv = ctx.canvas, m = ctx.getTransform ? ctx.getTransform().a || 1 : 1;
    W = cv.width / m; H = cv.height / m;
  }
  function screen() { if (!SR.set) { SR.x = 0; SR.y = 0; SR.w = W; SR.h = H; SR.r = 8; } return SR; }
  function rpath(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function borderStroke(ctx, col, a, lw) {   // glowing neon border just inside the screen rect
    var s = SR, i;
    for (i = 0; i < 3; i++) { ctx.globalAlpha = a * (i === 0 ? 0.18 : i === 1 ? 0.4 : 1); ctx.lineWidth = lw * (i === 0 ? 3.4 : i === 1 ? 1.9 : 1); ctx.strokeStyle = i === 2 ? col : col; rpath(ctx, s.x + 2, s.y + 2, s.w - 4, s.h - 4, Math.max(2, s.r - 2)); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  FX.drawGround = function (ctx) {
    size(ctx); groundDone = true;
    var s = screen(), w = s.w, h = s.h, i, rm = set.reduceMotion;
    ctx.save(); rpath(ctx, s.x, s.y, w, h, s.r); ctx.clip(); ctx.translate(s.x, s.y);
    if (rum > 0.01) {
      var cx = rumX >= 0 ? rumX - s.x : w / 2, cy = rumY >= 0 ? rumY - s.y : h * 0.5, m = Math.min(w, h), vis = Math.min(1, rum * 1.25);
      ctx.save(); ctx.translate(cx, cy); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
      for (var pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? 'rgba(255,43,214,.9)' : 'rgba(2,0,12,' + (0.9 * vis) + ')'; ctx.lineWidth = pass ? 1.4 : 5 * Math.max(0.6, m / 400);
        ctx.globalAlpha = pass ? vis * 0.85 : 1;
        for (i = 0; i < cracks.length; i++) {
          var pts = cracks[i], segs = Math.floor(1 + vis * 6.01); ctx.beginPath(); ctx.moveTo(0, 0);
          for (var j = 1; j <= segs && j * 2 < pts.length; j++) ctx.lineTo(Math.round(pts[j * 2] * m / 3) * 3, Math.round(pts[j * 2 + 1] * m / 3) * 3);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    if (lucky > 0.01) {
      ctx.fillStyle = 'rgba(40,255,110,' + (lucky * (rm ? 0.09 : 0.09 + 0.03 * Math.sin(time * 3))) + ')'; ctx.fillRect(0, 0, w, h);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = lucky * 0.7;
      var lh = h * 1.1, lw2 = lh * 0.62; ctx.translate(w / 2, -4); ctx.rotate(rm ? 0 : Math.sin(time * 0.6) * 0.1); ctx.drawImage(S.cone.green, -lw2 / 2, 0, lw2, lh);
      ctx.restore();
      for (i = 0; i < (rm ? 0 : 9); i++) {   // clover drift: skipped under reduce motion
        var hx = U.hash(i * 3.1 + 5), hy = U.hash(i * 7.7 + 1), px = Math.round((hx * w + Math.sin(time * 0.8 + i) * 12) / 3) * 3, py = Math.round(((time * (22 + hy * 24) + hy * h) % (h + 20) - 10) / 3) * 3;
        var sz = 14 + hy * 8; ctx.globalAlpha = lucky * 0.85; ctx.drawImage(S.clover, px - sz / 2, py - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }
    if (frenzy > 0.01) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var bl = Math.max(h * 1.15, 380), bw = bl * 0.5;
      for (i = 0; i < 2; i++) {
        var sw = Math.sin(time * 1.9 + i * 2.6) * 0.6; ctx.save(); ctx.globalAlpha = frenzy * 0.5; ctx.translate(i ? w * 0.85 : w * 0.15, -4); ctx.rotate(rm ? (i ? 0.25 : -0.25) : (i ? -0.1 : 0.1) + (i ? -sw : sw) * 0.8);
        ctx.drawImage(i ? S.cone.mag : S.cone.gold, -bw / 2, 0, bw, bl); ctx.restore();
      }
      ctx.fillStyle = 'rgba(255,43,214,' + (frenzy * (rm ? 0.06 : 0.05 + 0.045 * Math.sin(time * 6))) + ')'; ctx.fillRect(0, 0, w, h);
      for (i = 0; i < (rm ? 0 : 16); i++) {   // pixel glitter rising: skipped under reduce motion
        var fx = U.hash(i * 2.3 + 11), fy = U.hash(i * 5.1 + 3), sx = Math.round((fx * w + Math.sin(time * 1.1 + i * 2) * 14) / 3) * 3, sy = Math.round((h - ((time * (16 + fy * 22) + fy * h) % h)) / 3) * 3;
        var tw = Math.max(0, Math.sin(time * 3.4 + i * 1.3)) * frenzy, s2 = 9 + fy * 8;
        ctx.globalAlpha = tw * 0.9; ctx.drawImage(i % 2 ? S.spkGold : S.spkWhite, sx - s2 / 2, sy - s2 / 2, s2, s2);
      }
      ctx.restore();
    }
    if (rum > 0.01) {
      var rcx = rumX >= 0 ? rumX - s.x : w / 2, rcy = rumY >= 0 ? rumY - s.y : h * 0.5;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < 2; i++) {   // two red scan beams converging on the King
        var ox = i ? w * 0.96 : w * 0.04, ddx = rcx - ox, ddy = rcy + 4, flick = rm ? 0.8 : 0.65 + 0.35 * Math.abs(Math.sin(time * 13 + i * 2));
        ctx.save(); ctx.globalAlpha = Math.min(1, rum) * 0.8 * flick; ctx.translate(ox, -4); ctx.rotate(-Math.atan2(ddx, ddy)); var rwid = Math.max(60, w * 0.16); ctx.drawImage(S.cone.red, -rwid / 2, 0, rwid, Math.hypot(ddx, ddy) * 1.25); ctx.restore();
      }
      ctx.fillStyle = 'rgba(255,20,60,' + (rum * (rm ? 0.05 : 0.04 + 0.04 * Math.sin(time * 8))) + ')'; ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    ctx.restore();
  };
  var tmpDash = [0, 0];
  FX.draw = function (ctx) {
    size(ctx);
    var s = screen(), w = W, h = H, i, p, n, rm = set.reduceMotion;
    if (!groundDone) FX.drawGround(ctx);
    var hide = sunsetP > 0.04;
    // particles (clipped to the screen; the flying coins are not)
    ctx.save(); ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip();
    for (i = 0; i < P.length; i++) {
      p = P[i]; if (!p.on || p.delay > 0 || p.k === FLY) continue;
      var u = p.age / p.life, fade = u > 0.62 ? 1 - (u - 0.62) / 0.38 : 1, k = p.k, px = Math.round(p.x / 2) * 2, py = Math.round(p.y / 2) * 2, q;
      ctx.globalAlpha = Math.max(0, fade * p.a);
      switch (k) {
        case CLOD: ctx.fillStyle = p.col; q = Math.max(2, Math.round(p.s / 2) * 2); ctx.fillRect(px - q / 2, py - q / 2, q, q); break;
        case BONK: {
          var bu = Math.min(1, p.age / 0.09), bsc = (bu < 1 ? 0.4 + 0.75 * bu : 1.15 - 0.15 * Math.min(1, (p.age - 0.09) / 0.12)) * p.s, bs = bonkSpr(p.tint).c;
          ctx.globalAlpha = Math.max(0, Math.min(1, (1 - u) * 3)); ctx.save(); ctx.translate(px, py); ctx.scale(bsc, bsc); ctx.drawImage(bs, -48, -40, 96, 80); ctx.restore(); break; }
        case TICKET: {
          var tcs = Math.cos(p.age * 7 + p.rot); ctx.save(); ctx.translate(px, py); ctx.scale(1, Math.max(0.18, Math.abs(tcs))); var tw2 = p.s * 2.2; ctx.drawImage(S.ticket, -tw2 / 2, -tw2 * 0.23, tw2, tw2 * 0.47); ctx.restore(); break; }
        case PUFF: {
          var pa = (1 - u) * p.a; ctx.globalAlpha = Math.max(0, pa * 0.8); var sz = Math.round(p.s * 2 / 4) * 4; ctx.drawImage(p.tint ? S.smoke : S.dust, px - sz / 2, py - sz / 2, sz, sz); break; }
        case COIN: {
          var sq = Math.max(0.18, Math.abs(Math.cos(p.rot))), cs = p.s * 2; ctx.save(); ctx.translate(px, py); ctx.scale(sq, 1); ctx.drawImage(S.coin, -cs / 2, -cs / 2, cs, cs); ctx.restore(); break; }
        case SPARK: ctx.fillStyle = p.col; q = Math.max(2, Math.round(p.s)); ctx.fillRect(px - q / 2, py - q / 2, q, q); ctx.fillRect(Math.round((p.x - p.vx * 0.03) / 2) * 2 - q / 2, Math.round((p.y - p.vy * 0.03) / 2) * 2 - q / 2, q, q); break;
        case SOOT: ctx.fillStyle = p.col; q = Math.max(2, Math.round(p.s)); ctx.fillRect(px - q / 2, py - q / 2, q, q); break;
        case STAR: { var ss = p.s * 2; ctx.drawImage(S.pstar, px - ss / 2, py - ss / 2, ss, ss); break; }
        case SPARKLE: {
          var sa = Math.sin(u * PI), ss2 = Math.round(p.s * 2 * sa / 2) * 2; ctx.globalAlpha = Math.min(1, sa * 1.3); ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(p.col === 'g' ? S.spkGold : S.spkWhite, px - ss2 / 2, py - ss2 / 2, ss2, ss2); ctx.globalCompositeOperation = 'source-over'; break; }
        case CLOVER: { var cz = Math.round(p.s * 1.6 / 3) * 3; ctx.drawImage(S.clover, px - cz / 2, py - cz / 2, cz, cz); break; }
        case SHARD: ctx.fillStyle = p.col; q = Math.max(2, Math.round(p.s)); ctx.fillRect(px - q / 2, py - q / 2, q, q * 1.6); break;
        case CONF: ctx.fillStyle = p.col; q = Math.max(2, Math.round(p.s)); ctx.fillRect(px - q / 2, py - q / 2 * Math.abs(Math.cos(p.age * 9 + p.rot)) - 0.5, q, Math.max(1, q * Math.abs(Math.cos(p.age * 9 + p.rot)))); break;
      }
    }
    ctx.globalAlpha = 1;
    // numbers
    if (!hide) for (i = 0; i < N.length; i++) {
      n = N[i]; if (!n.on) continue;
      var st = NS[n.kind] || NS.hand, un = n.age / n.life, al = un > 0.62 ? 1 - (un - 0.62) / 0.38 : 1, pop = 1 + 0.4 * n.pop * n.pop, sc2 = (un < 0.08 ? 0.5 + un / 0.08 * 0.5 : 1) * pop;
      var txt = n.text, len = txt.length, adv = st.size, tw3 = len * adv, ng = n.x + n.dx * un, nyy = Math.round(n.y / 2) * 2;
      ctx.save(); ctx.globalAlpha = al * (n.kind === 'crew' ? 0.92 : 1); ctx.translate(Math.round(Math.max(s.x + tw3 * sc2 / 2 + 3, Math.min(s.x + s.w - tw3 * sc2 / 2 - 3, ng))), nyy); ctx.scale(sc2, sc2);
      for (var gi = 0; gi < len; gi++) { var gl = glyph(n.kind, txt.charAt(gi)); ctx.drawImage(gl.c, -tw3 / 2 + gi * adv + adv / 2 - gl.w / 2, -gl.h / 2, gl.w, gl.h); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // combo counter (top left of the screen)
    if (cmbN >= 2 && !hide) {
      var ca = Math.min(1, cmbT / 0.4), cp = 1 + 0.35 * cmbPop * cmbPop, cxx = s.x + 12, cyy = s.y + 18, word = plateSpr('combow', 'COMBO', 8, '#20e3ff', '#ff2bd6', 3), ds = String(cmbN);
      ctx.save(); ctx.globalAlpha = ca; ctx.translate(cxx, cyy); ctx.scale(cp, cp);
      ctx.drawImage(word.c, 0, -word.h / 2, word.w, word.h);
      var gx = word.w - 2; var gx2 = plateSpr('comboX', 'X', 12, '#ffe14a', '#ff8a1f', 2); ctx.drawImage(gx2.c, gx, -gx2.h / 2, gx2.w, gx2.h); gx += 12;
      for (i = 0; i < ds.length; i++) { var gg = glyph('crit', ds.charAt(i)); ctx.drawImage(gg.c, gx + i * 13 - 1, -gg.h / 2, gg.w, gg.h); }
      ctx.restore();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // flying coins (not clipped)
    for (i = 0; i < P.length; i++) {
      p = P[i]; if (!p.on || p.delay > 0 || p.k !== FLY) continue;
      var uu = p.age / p.life, e = uu * uu * (3 - 2 * uu), iu = 1 - e, fx2 = iu * iu * p.x0 + 2 * iu * e * p.cx + e * e * p.x1, fy2 = iu * iu * p.y0 + 2 * iu * e * p.cy + e * e * p.y1, sc = 1 - 0.35 * e, spn = Math.abs(Math.cos(p.rot + p.vr * p.age));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(S.glow, fx2 - 14, fy2 - 14, 28, 28); ctx.restore();
      ctx.save(); ctx.translate(fx2, fy2); ctx.scale(Math.max(0.15, spn) * sc, sc); ctx.drawImage(S.coin, -10, -10, 20, 20); ctx.restore();
    }
    // neon border effects
    ctx.save(); ctx.lineJoin = 'round';
    if (frenzy > 0.01 && !hide) {
      if (rm) borderStroke(ctx, '#ff2bd6', frenzy * 0.6, 2);
      else {
        var cols = ['#ff2bd6', '#20e3ff', '#ffe14a'], per = 2 * (s.w + s.h);
        ctx.lineWidth = 3; ctx.globalAlpha = frenzy;
        for (i = 0; i < 3; i++) { ctx.setLineDash(DASH_A); ctx.lineDashOffset = -(time * 90 + i * 8); ctx.strokeStyle = cols[i]; rpath(ctx, s.x + 2.5, s.y + 2.5, s.w - 5, s.h - 5, Math.max(2, s.r - 2)); ctx.stroke(); }
        ctx.setLineDash(NODASH); ctx.globalAlpha = 1;
      }
    }
    if (lucky > 0.01 && !hide) borderStroke(ctx, '#7dff4a', lucky * (rm ? 0.55 : 0.5 + 0.2 * Math.sin(time * 4)), 2);
    if (rum > 0.01 && !hide) {
      var pulse = rm ? 0.8 : 0.5 + 0.5 * Math.sin(time * 9);
      borderStroke(ctx, '#ff3b4f', Math.min(1, rum) * (0.45 + 0.55 * pulse), 3);
      var bh = Math.max(10, Math.min(20, s.h * 0.055)), sc3 = bh / 16, scrollX = rm ? 0 : (time * 40) % 64 * sc3;
      ctx.save(); ctx.globalAlpha = Math.min(1, rum) * 0.9; ctx.beginPath(); ctx.rect(s.x + 3, s.y + 3, s.w - 6, bh); ctx.rect(s.x + 3, s.y + s.h - 3 - bh, s.w - 6, bh); ctx.clip();
      for (var sx2 = -64 * sc3; sx2 < s.w; sx2 += 64 * sc3) { ctx.drawImage(S.hazard, s.x + 3 + sx2 + scrollX, s.y + 3, 64 * sc3, bh); ctx.drawImage(S.hazard, s.x + 3 + sx2 + 64 * sc3 - scrollX, s.y + s.h - 3 - bh, 64 * sc3, bh); }
      ctx.restore();
      if (rm || Math.floor(time * 3.2) % 2 === 0) { var wsp = plateSpr('warn', 'WARNING!', Math.max(8, Math.round(bh * 0.75)), '#ff3b4f', '#ffe14a', 4); ctx.globalAlpha = Math.min(1, rum); ctx.fillStyle = 'rgba(11,5,22,.85)'; ctx.fillRect(s.x + s.w / 2 - wsp.w / 2 - 4, s.y + 3, wsp.w + 8, bh); ctx.drawImage(wsp.c, s.x + s.w / 2 - wsp.w / 2, s.y + 3 + bh / 2 - wsp.h / 2, wsp.w, wsp.h); }
    }
    if (bfT > 0) borderStroke(ctx, bfCol, Math.min(1, bfT / bfDur) * 0.95, 3.5);
    ctx.restore();
    ctx.globalAlpha = 1;
    // callouts
    if (!hide) for (i = 0; i < CO.length; i++) {
      var c = CO[i]; if (!c.on) continue;
      var cs = callSpr(c.id), un2 = c.age / c.life, bu2 = Math.min(1, c.age / 0.22), scl, alp = 1;
      scl = rm ? 1 : bu2 < 1 ? 0.35 + 1.0 * U.ease.outBack(bu2) * 0.8 + 0.2 * bu2 : 1 + (un2 < 0.5 ? 0.04 * Math.sin(c.age * 14) : 0);
      if (un2 > 0.78) alp = 1 - (un2 - 0.78) / 0.22;
      var fit = Math.min(1, (s.w * 0.94) / cs.w), cxp = isNaN(c.x) ? s.x + s.w / 2 : c.x, cyp = isNaN(c.y) ? s.y + s.h * (0.2 + 0.14 * c.slot) : c.y - (rm ? 0 : un2 * 10);
      var hw = cs.w * fit * scl / 2, hh = cs.h * fit * scl / 2;
      cxp = Math.max(s.x + hw + 2, Math.min(s.x + s.w - hw - 2, cxp)); cyp = Math.max(s.y + hh + 2, Math.min(s.y + s.h - hh - 2, cyp));
      if (c.pri >= 5 && !rm && Math.floor(c.age * 14) % 2 === 1 && un2 < 0.6) alp *= 0.82;
      ctx.save(); ctx.globalAlpha = alp * 0.5; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(S.glowM, cxp - hw * 1.25, cyp - hh * 1.8, hw * 2.5, hh * 3.6); ctx.restore();
      ctx.save(); ctx.globalAlpha = alp; ctx.translate(Math.round(cxp), Math.round(cyp)); ctx.rotate(rm ? 0 : (c.slot ? 0.03 : -0.04) * Math.max(0, 1 - un2 * 2)); ctx.scale(fit * scl, fit * scl); ctx.drawImage(cs.c, -cs.w / 2, -cs.h / 2, cs.w, cs.h); ctx.restore();
    }
    ctx.globalAlpha = 1;
    // GAME OVER: CRT power-off, then the text
    if (sunsetP > 0.001) sunsetDraw(ctx, s);
    if (cycleT > 0) cycleDraw(ctx, s);
    if (flashT > 0) { ctx.save(); rpath(ctx, s.x, s.y, s.w, s.h, s.r); ctx.clip(); ctx.globalAlpha = Math.min(1, flashT / flashDur) * 0.4; ctx.fillStyle = flashCol; ctx.fillRect(s.x, s.y, s.w, s.h); ctx.restore(); ctx.globalAlpha = 1; }
    if (set.crt) crtDraw(ctx, s);
  };

  function scratch(which, w, h) {
    var o = which ? scrB : scrA;
    if (!o || o.canvas.width !== w || o.canvas.height !== h) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; o = cv.getContext('2d'); if (which) scrB = o; else scrA = o; }
    return o;
  }
  // Cash Out: the live picture squeezes to a bright line and opens again (reduced motion: a quick dim)
  function cycleDraw(ctx, s) {
    var p = 1 - cycleT / cycleDur, rm = set.reduceMotion, cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    var a = p < 0.36 ? U.smoothstep(0, 0.36, p) : 1 - U.smoothstep(0.36, 1, p);     // how closed the screen is, 0..1..0
    ctx.save(); rpath(ctx, s.x, s.y, s.w, s.h, s.r); ctx.clip();
    if (rm) { ctx.fillStyle = 'rgba(6,3,16,' + (0.75 * a) + ')'; ctx.fillRect(s.x, s.y, s.w, s.h); }
    else if (a > 0.001) {
      var m = ctx.getTransform(), sw0 = Math.max(1, Math.round(s.w * m.a)), sh0 = Math.max(1, Math.round(s.h * m.d));
      var A = scratch(0, sw0, sh0); A.globalCompositeOperation = 'copy'; A.setTransform(1, 0, 0, 1, 0, 0); A.drawImage(ctx.canvas, Math.round(s.x * m.a + m.e), Math.round(s.y * m.d + m.f), sw0, sh0, 0, 0, sw0, sh0);
      ctx.fillStyle = '#05030c'; ctx.fillRect(s.x, s.y, s.w, s.h);
      var hh = s.h * Math.max(0.012, 1 - a * a * 0.99);
      ctx.globalAlpha = 1 - a * 0.4; ctx.drawImage(A.canvas, 0, 0, sw0, sh0, s.x, cy - hh / 2, s.w, hh); ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(210,245,255,' + (0.25 + 0.75 * a) + ')'; ctx.fillRect(s.x, cy - 1.5, s.w, 3);
      ctx.globalAlpha = a; ctx.drawImage(S.glowC, s.x, cy - 14, s.w, 28); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }
  function sunsetDraw(ctx, s) {
    var p = sunsetP, rm = set.reduceMotion, cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    ctx.save(); rpath(ctx, s.x, s.y, s.w, s.h, s.r); ctx.clip();
    if (rm) { ctx.fillStyle = 'rgba(6,3,16,' + U.smoothstep(0.04, 0.4, p) + ')'; ctx.fillRect(s.x, s.y, s.w, s.h); }
    else if (p < 0.42) {
      var p1 = U.smoothstep(0, 0.3, p), p2 = U.smoothstep(0.3, 0.42, p), m = ctx.getTransform(), sw0 = Math.max(1, Math.round(s.w * m.a)), sh0 = Math.max(1, Math.round(s.h * m.d));
      if (p1 > 0.001) {
        var A = scratch(0, sw0, sh0); A.globalCompositeOperation = 'copy'; A.setTransform(1, 0, 0, 1, 0, 0); A.drawImage(ctx.canvas, Math.round(s.x * m.a + m.e), Math.round(s.y * m.d + m.f), sw0, sh0, 0, 0, sw0, sh0);
        ctx.fillStyle = '#05030c'; ctx.fillRect(s.x, s.y, s.w, s.h);
        var sy = Math.max(0.012, 1 - p1 * p1 * 0.99), hh = s.h * sy, ww = s.w * (1 + 0.05 * p1) * (1 - p2);
        if (p2 < 1) { ctx.globalAlpha = 1 - p2 * 0.5; ctx.drawImage(A.canvas, 0, 0, sw0, sh0, cx - ww / 2, cy - hh / 2, ww, hh); ctx.globalAlpha = 1; }
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(210,245,255,' + (0.2 + 0.8 * p1) + ')'; var lh = Math.max(2, 3 * (1 - p2) + 1.5), lw = s.w * (1 - p2 * 0.96); ctx.fillRect(cx - lw / 2, cy - lh / 2, lw, lh);
        ctx.globalAlpha = p1 * (1 - p2 * 0.6); ctx.drawImage(S.glowC, cx - lw / 2, cy - 14, lw, 28); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        if (p2 > 0.5) { var dz = (1 - U.smoothstep(0.36, 0.42, p)) * 14 + 2; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(S.glow, cx - dz * 1.8, cy - dz * 1.8, dz * 3.6, dz * 3.6); ctx.globalCompositeOperation = 'source-over'; }
      }
    } else { ctx.fillStyle = '#05030c'; ctx.fillRect(s.x, s.y, s.w, s.h); }
    // text, upper third of the screen
    var ta = U.smoothstep(0.5, 0.62, p);
    if (ta > 0.01) {
      var go = plateSpr('gameover', 'GAME OVER', 24, '#ff3b4f', '#ff2bd6', 6), fit = Math.min(1, (s.w * 0.9) / go.w), gw = go.w * fit, gh = go.h * fit, reveal = rm ? 1 : U.clamp((p - 0.5) / 0.14, 0, 1), gy = s.y + s.h * 0.17 - gh / 2;
      ctx.save(); ctx.globalAlpha = ta; var rw = Math.max(1, Math.floor(reveal * 9)) / 9;
      ctx.beginPath(); ctx.rect(cx - gw / 2, gy - 4, gw * rw, gh + 8); ctx.clip();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ta * 0.35; ctx.drawImage(S.glowM, cx - gw * 0.6, gy - gh * 0.9, gw * 1.2, gh * 2.8); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = ta;
      ctx.drawImage(go.c, cx - gw / 2, gy, gw, gh); ctx.restore();
      var ia = U.smoothstep(0.7, 0.78, p);
      if (ia > 0.01 && (rm || Math.floor(time * 2.4) % 2 === 0 || p < 0.74)) {
        var ic = plateSpr('insertcoin', 'INSERT COIN', 12, '#ffe14a', '#ff8a1f', 4), fit2 = Math.min(1, (s.w * 0.8) / ic.w); ctx.globalAlpha = ia; ctx.drawImage(ic.c, cx - ic.w * fit2 / 2, s.y + s.h * 0.31 - ic.h * fit2 / 2, ic.w * fit2, ic.h * fit2); ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }
  function crtDraw(ctx, s) {
    var rm = set.reduceMotion;
    if (!rm && joltT > 0) {   // chromatic shift: two tinted copies of the screen, 1-2 px apart
      var a = joltT / joltDur, d = (1 + joltAmp) * a * joltFlip, m = ctx.getTransform(), sw0 = Math.max(1, Math.round(s.w * m.a)), sh0 = Math.max(1, Math.round(s.h * m.d)), A = scratch(0, sw0, sh0), B = scratch(1, sw0, sh0);
      A.globalCompositeOperation = 'copy'; A.setTransform(1, 0, 0, 1, 0, 0); A.drawImage(ctx.canvas, Math.round(s.x * m.a + m.e), Math.round(s.y * m.d + m.f), sw0, sh0, 0, 0, sw0, sh0);
      ctx.save(); ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
      B.setTransform(1, 0, 0, 1, 0, 0); B.globalCompositeOperation = 'copy'; B.drawImage(A.canvas, 0, 0); B.globalCompositeOperation = 'multiply'; B.fillStyle = '#ff1040'; B.fillRect(0, 0, sw0, sh0); ctx.globalAlpha = 0.6; ctx.drawImage(B.canvas, 0, 0, sw0, sh0, s.x - d, s.y, s.w, s.h);
      B.globalCompositeOperation = 'copy'; B.drawImage(A.canvas, 0, 0); B.globalCompositeOperation = 'multiply'; B.fillStyle = '#00d8ff'; B.fillRect(0, 0, sw0, sh0); ctx.drawImage(B.canvas, 0, 0, sw0, sh0, s.x + d, s.y, s.w, s.h);
      ctx.restore();
    }
    if (GLASS) ctx.drawImage(GLASS, s.x, s.y, s.w, s.h);
    if (!rm) {
      var ry = s.y + ((time * 46) % (s.h + 80)) - 60;
      ctx.save(); ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.07; ctx.drawImage(S.roll, s.x, ry, s.w, 70); ctx.restore();
      var fl = (joltT > 0 ? 0.05 * (joltT / joltDur) * (joltFlip > 0 ? 1 : -1) : 0) + 0.008 * Math.sin(time * 61) + 0.006 * Math.sin(time * 23);
      if (Math.abs(fl) > 0.002) { ctx.fillStyle = fl > 0 ? 'rgba(255,255,255,' + fl + ')' : 'rgba(0,0,0,' + (-fl * 1.6) + ')'; ctx.fillRect(s.x, s.y, s.w, s.h); }
    }
    ctx.globalAlpha = 1;
  }

  global.FX = FX;
})(typeof window !== 'undefined' ? window : this);
