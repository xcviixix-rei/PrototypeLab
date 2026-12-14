/* render.js - the lawn canvas for Molehill Millionaire. Global `Render`. Plain script.
 * Reads the Rules state (never writes it), draws it with ART, and turns Rules events into FX and sound.
 * Arcade look: the board is the CRT screen of a cabinet (layout.screen is handed to FX.setScreen); events also drive the
 * big pixel callouts (GREAT / JACKPOT / BONUS / PERFECT / LUCKY / GOLD RUSH / CROWN BREAK / KING DOWN; FEVER comes from FX.setFrenzy),
 * the hand COMBO counter (visual only: hand hits within 1.2 s of each other; milestones x10 x25 x50 x100) and the control-panel lights
 * (ART.panelPress on every hand tap, through addHammer).
 *
 *   Render.init(canvasEl, wrapEl, game)   Render.setGame(game)   Render.resize(force)
 *   Render.update(dtScaled, dtReal)       visual timers (call once per frame)
 *   Render.draw()                         one frame
 *   Render.onEvents(list)                 map Rules events to FX / audio / mole + gnome visuals
 *   Render.hitTest(x, y) -> cell | -1     Render.addHammer(x, y)   Render.cellPos(cell) -> {x, y, r}
 *   Render.opt                            { hitChances, reduceMotion, tod }
 *   Render.coinTarget = function () { return {x, y}; }   where flying coins land (canvas CSS px)
 *   Render.reset()                        forget visuals (new run)
 */
var Render = (function () {
  'use strict';
  var TAU = Math.PI * 2, E = U.ease;
  var canvas, ctx, wrap, game;
  var W = 0, H = 0, dpr = 1, lay = null, seats = [], seatCap = 0;
  var artR = 0, artDpr = 0;
  var vt = 0;                       // visual clock (s)
  var vm = [];                      // per-cell mole visuals
  var hammers = [];                 // {x, y, t}
  var items = [];                   // scratch: gnome draw order
  var kv = { active: false, rise: 0, hitT: 0, crown: true, rage: 0, end: '', dieT: 0, cells: [], flash: 0 };
  var opt = { hitChances: false, reduceMotion: false, tod: null };
  var handHits = 0;
var comboN = 0, comboLast = -9;   // visual hand combo (no rules change)

  /* ---- token buckets: merge and cap repetitive effects ---- */
  function Bucket(rate, burst) { this.rate = rate; this.max = burst; this.tok = burst; }
  Bucket.prototype.tick = function (dt) { this.tok = Math.min(this.max, this.tok + this.rate * dt); };
  Bucket.prototype.take = function () { if (this.tok >= 1) { this.tok -= 1; return true; } return false; };
  var B = {
    crewFx: new Bucket(10, 5), dust: new Bucket(6, 4), whiffTxt: new Bucket(4, 3), spawn: new Bucket(14, 6),
    coinFly: new Bucket(3, 3), crewNum: new Bucket(40, 14)
  };

  var out = { opt: opt };
  out.coinTarget = function () { return { x: Math.max(20, W - 60), y: 6 }; };

  /* ---------------------------------------------------------------- setup */
  out.init = function (canvasEl, wrapEl, g) {
    canvas = canvasEl; wrap = wrapEl; ctx = canvas.getContext('2d'); game = g;
    FX.init({ maxParticles: 60, maxNumbers: 12, dpr: Math.min(2, window.devicePixelRatio || 1) });
    for (var i = 0; i < 25; i++) vm[i] = newV();
    out.resize(true);
  };
  out.setGame = function (g) { game = g; out.reset(); relayout(); };
  function newV() { return { id: 0, type: '', m: null, hitT: 0, sq: 0, tauntT: 0, leave: null, exit: null, off: 0, dig: 1, hp: 1 }; }
  out.reset = function () {
    for (var i = 0; i < vm.length; i++) vm[i] = newV();
    hammers.length = 0; kv.active = false; kv.rise = 0; kv.end = ''; kv.dieT = 0; handHits = 0; comboN = 0; comboLast = -9; FX.combo(0);
    FX.clear(); FX.rumble(false); FX.setFrenzy(false); FX.setLucky(false); FX.sunset(0);
  };

  out.resize = function (force) {
    if (!wrap) return;
    var w = Math.round(wrap.clientWidth), h = Math.round(wrap.clientHeight);
    if (w < 60 || h < 60) return;
    var nd = Math.min(2, window.devicePixelRatio || 1);
    if (!force && w === W && h === H && nd === dpr) return;
    W = w; H = h; dpr = nd;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var L = ART.layoutLawn(W, H, game.cols, game.rows), hr = Math.max(20, Math.round(L.r));
    if (!artR || Math.abs(hr - artR) / artR > 0.12 || nd !== artDpr) { ART.init({ dpr: dpr, holeR: hr }); artR = hr; artDpr = nd; }
    FX.resize(W, H);
    relayout();
  };
  function relayout() {
    if (!W) return;
    lay = ART.layoutLawn(W, H, game.cols, game.rows);
    seatCap = Math.max(1, Rules.maxLevel(game, 'gnomes') || 25);
    seats = lay.seats(seatCap);
    FX.setScreen(lay.screen.x, lay.screen.y, lay.screen.w, lay.screen.h, lay.screen.r);
  }
  function kingCenter() {
    if (!lay) return { x: 0, y: 0, r: 40 };           // no layout yet (page opened in a background tab): effects land nowhere, nothing throws
    var cells = kv.cells.length ? kv.cells : [0], x = 0, y = 0;
    for (var i = 0; i < cells.length; i++) { var h = lay.holes[cells[i]]; x += h.x; y += h.y; }
    return { x: x / cells.length, y: y / cells.length, r: lay.r };
  }
  out.cellPos = function (cell) { var h = lay && lay.holes[cell]; return h ? { x: h.x, y: h.y, r: lay.r } : null; };
  out.layout = function () { return lay; };
  out.seatPos = function (i) { return seats[i] || null; };
  out.size = function () { return { w: W, h: H }; };

  out.hitTest = function (px, py) {
    if (!lay) return -1;
    var r = lay.r, best = -1, bd = 1e9, i, h, lh, d;
    if (game.king) {
      var kc = kingCenter();
      if (Math.hypot(px - kc.x, py - (kc.y - r * 0.6)) < r * 2.5) {
        var cells = game.king.cells; best = cells[0];
        for (i = 0; i < cells.length; i++) { lh = lay.holes[cells[i]]; d = Math.hypot(px - lh.x, py - lh.y); if (d < bd) { bd = d; best = cells[i]; } }
        return best;
      }
    }
    for (i = 0; i < game.holes.length; i++) {
      h = game.holes[i]; if (!h.dug || h.king) continue;
      lh = lay.holes[i]; d = Math.hypot(px - lh.x, py - (lh.y - r * 0.35));
      if (d < (h.mole ? r * 1.55 : r * 1.2) && d < bd) { bd = d; best = i; }
    }
    return best;
  };
  out.addHammer = function (x, y) { if (hammers.length > 6) hammers.shift(); hammers.push({ x: x, y: y, t: 0 }); ART.panelPress(); };
  out.hammerAtCell = function (cell, px, py) {
    var h = lay && lay.holes[cell];
    if (h && game.holes[cell] && (game.holes[cell].dug || game.holes[cell].king)) {
      if (game.holes[cell].king) { var kc = kingCenter(); out.addHammer(kc.x, kc.y - lay.r * 1.4); } else out.addHammer(h.x, h.y - lay.r * 0.7);
    } else out.addHammer(px, py);
  };

  /* ---------------------------------------------------------------- per-frame state */
  out.update = function (dt, real) {
    vt += dt;
    for (var k in B) B[k].tick(real);
    var i, v, m;
    for (i = 0; i < game.holes.length; i++) {
      var h = game.holes[i]; v = vm[i] || (vm[i] = newV());
      if (v.hitT > 0) v.hitT -= dt;
      if (v.tauntT > 0) v.tauntT -= dt;
      if (v.dig < 1) v.dig = Math.min(1, v.dig + dt / 0.35);
      m = h.mole;
      if (m) {
        if (v.id !== m.id) { v.id = m.id; v.type = m.type; v.hitT = 0; v.tauntT = 0; v.leave = null; v.exit = null; v.off = (i * 0.37 + m.id * 0.11) % 6; }
        v.m = m;
      } else if (v.id) {
        if (v.exit === 'ko' && v.m) v.leave = { kind: 'ko', t: 0, type: v.type, shiny: v.m.shiny || v.m.gold, armor: false };
        else if (v.exit === 'jump' && v.m) v.leave = { kind: 'jump', t: 0, type: v.type, shiny: v.m.shiny || v.m.gold, armor: true };
        v.id = 0; v.m = null; v.exit = null;
      }
      if (v.leave) { v.leave.t += dt; if (v.leave.t > (v.leave.kind === 'ko' ? 0.62 : 0.16)) v.leave = null; }
    }
    // hand mallets
    for (i = hammers.length - 1; i >= 0; i--) { hammers[i].t += dt; if (hammers[i].t > 0.4) hammers.splice(i, 1); }
    // the King
    if (comboN > 0 && vt - comboLast > 1.2) { comboN = 0; FX.combo(0); }
    var k = game.king;
    if (k) {
      if (!kv.active) { kv.active = true; kv.rise = 0; kv.end = ''; kv.dieT = 0; }
      kv.cells = k.cells; kv.rise = Math.min(1, kv.rise + dt / 0.9);
      kv.crown = k.phase === 'crown'; kv.rage = k.phase === 'rumble' ? 1 - k.hp / k.maxHp : 0;
    } else if (kv.active) {
      kv.dieT += dt; kv.crown = kv.end !== 'ko' ? kv.crown : false;
      var hold = kv.end === 'ko' ? 3.4 : 1.1;
      if (kv.dieT > hold) { kv.rise -= dt / 0.9; if (kv.rise <= 0) { kv.rise = 0; kv.active = false; } }
    }
    if (kv.hitT > 0) kv.hitT -= dt;
    // ambient effect state follows the rules state
    var run = game.run;
    FX.setFrenzy(run.frenzy.left > 0);
    FX.setLucky(run.luckyLeft > 0);
    if (!k && !kv.active) FX.rumble(false);
  };

  /* ---------------------------------------------------------------- drawing */
  function glowOf(m) { return m && m.golden ? 0.85 : 0; }
  function drawLiveMole(ctx, h, v, lh, r) {
    var m = h.mole, pose = 'idle', sq = 0, fl = 0;
    var rise = E.outBack(Math.min(1, m.rise));
    if (m.upLeft < 0.16 && !m.frozen) rise *= Math.max(0, m.upLeft / 0.16);
    if (v.hitT > 0) { pose = 'hit'; sq = v.sq * Math.min(1, v.hitT / 0.2); fl = sq; }
    else if (m.frozen) pose = 'frozen';
    else if (v.tauntT > 0 || (m.upLeft < 0.6 && !m.golden && !m.bomb && m.upLeft > 0.16)) pose = 'taunt';
    ART.drawMole(ctx, m.type, lh.x, lh.y, r, { rise: rise, squash: sq, flash: fl, pose: pose, t: vt + v.off, armor: true,
      hpFrac: m.maxHp > 1 && m.hp < m.maxHp ? Math.max(0.05, m.hp / m.maxHp) : undefined, shiny: m.shiny || m.gold });
    if (m.mark > 0) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,233,168,.9)'; ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -vt * 20;
      ctx.beginPath(); ctx.arc(lh.x, lh.y - r * 0.8, r * 0.78, 0, TAU); ctx.stroke(); ctx.restore();
    }
    if (opt.hitChances && !m.golden) {
      var p = Math.round(Rules.hitChance(game, -1, h.cell) * 100);
      ctx.save(); ctx.font = '400 ' + Math.max(9, Math.round(r * 0.28)) + 'px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#0b0516'; ctx.fillStyle = '#20e3ff';
      ctx.strokeText(p + '%', lh.x, lh.y - r * 1.9); ctx.fillText(p + '%', lh.x, lh.y - r * 1.9); ctx.restore();
    }
  }
  function drawLeaving(ctx, v, lh, r) {
    var L = v.leave, rise = 1, pose = 'idle';
    if (L.kind === 'ko') { pose = 'ko'; rise = L.t < 0.2 ? 1 : Math.max(0, 1 - (L.t - 0.2) / 0.4); }
    else { rise = Math.max(0, 1 - L.t / 0.16); }
    ART.drawMole(ctx, L.type, lh.x, lh.y, r, { rise: rise, pose: pose, t: L.t + v.off, armor: L.armor, shiny: L.shiny });
  }

  var crowdK = 1;   // bots are drawn a little smaller when the crew is big, so the front row hides fewer moles
  function gnomeDraw(i) {
    var gn = game.gnomes[i], seat = seats[i]; if (!seat) return null;
    var run = game.run, frenzy = run.frenzy.left > 0, r = lay.r;
    var pose = 'sit', p = 0, x = seat.x, y = seat.y, size = seat.size * crowdK, flip = false, tgt = -1;
    if (gn.state === 'swing' && gn.target >= 0 && lay.holes[gn.target]) {
      var lh = lay.holes[gn.target], side = seat.x >= lh.x ? 1 : -1; tgt = gn.target;
      var tx = lh.x + side * r * 0.95, ty = lh.y + r * 0.95, gp = gn.p, u;
      flip = side > 0; var big = size * 1.12;
      if (gp < 0.12) { u = E.inOutQuad(gp / 0.12); pose = 'hop'; p = gp / 0.12; x = U.lerp(seat.x, tx, u); y = U.lerp(seat.y, ty, u); size = U.lerp(size, big, u); }
      else if (gp < 0.82) {
        x = tx; y = ty; size = big;
        if (gn.outcome === 'roll' && gp >= 0.2) { pose = ['whiffToe', 'whiffFace', 'dizzy'][gn.gag] || 'dizzy'; p = (gp - 0.2) / 0.62; }
        else { pose = 'swing'; p = gp < 0.2 ? (gp - 0.12) / 0.08 * 0.2 : gp; }
      } else { u = E.inOutQuad((gp - 0.82) / 0.18); pose = 'hop'; p = (gp - 0.82) / 0.18; x = U.lerp(tx, seat.x, u); y = U.lerp(ty, seat.y, u); size = U.lerp(big, size, u); }
    } else if (gn.state === 'dazed') pose = 'dazed';
    else if (frenzy) pose = 'dance';
    else pose = gn.pose === 'paper' ? 'read' : 'sit';
    return { y: y, x: x, size: size, pose: pose, p: p, flip: flip, vet: gn.vet, tgt: tgt };
  }

  // 0.35 when a bot stands over the head of a mole that is up (any hole except the one it is swinging at), else 1
  function coverFade(it) {
    var r = lay.r, gx = it.x, gy = it.y - it.size * 0.45;
    for (var i = 0; i < game.holes.length; i++) {
      var h = game.holes[i]; if (i === it.tgt || !h.dug || !h.mole || h.mole.rise < 0.3 && !h.mole.golden) continue;
      var lh = lay.holes[i];
      if (Math.hypot(gx - lh.x, gy - (lh.y - r * 0.9)) < r * 0.95 + it.size * 0.4) return 0.35;
    }
    return 1;
  }

  out.draw = function () {
    if (!lay) return;
    if (lay.cols !== game.cols || seatCap !== Math.max(1, Rules.maxLevel(game, 'gnomes') || 25)) { relayout(); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var so = FX.shakeOffset(), run = game.run, r = lay.r, i;
    ctx.save(); ctx.translate(so.x, so.y);
    var tod = opt.tod != null ? opt.tod : Math.min(1, run.seasonTime / 720) * 0.92;
    ART.drawBackdrop(ctx, W, H, { timeOfDay: tod, t: vt, reduceMotion: opt.reduceMotion });
    ART.drawAmbient(ctx, W, H, vt, { reduceMotion: opt.reduceMotion });
    FX.drawGround(ctx);
    // the next hole to dig
    if (game.meta.discovered.cards.holes && !game.king) {
      var nextI = run.levels.holes, mx = Rules.maxLevel(game, 'holes');
      if ((!mx || nextI < mx) && game.holeOrder[nextI] != null) { var nh = lay.holes[game.holeOrder[nextI]]; if (nh) ART.drawDigMarker(ctx, nh.x, nh.y, r, vt); }
    }
    // holes: back, mole, front (rows top to bottom so near moles cover far holes)
    var skipKing = kv.active;
    for (i = 0; i < game.holes.length; i++) {
      var h = game.holes[i]; if (!h.dug) continue;
      if (skipKing && kv.cells.indexOf(i) >= 0) continue;
      var lh = lay.holes[i], v = vm[i], hr = r * (v.dig < 1 ? E.outBack(v.dig) : 1);
      ART.drawHoleBack(ctx, lh.x, lh.y, hr, { glow: h.mole && v.hitT > 0 ? Math.max(glowOf(h.mole), 0.4) : glowOf(h.mole) });
      if (v.leave) drawLeaving(ctx, v, lh, r);
      if (h.mole) drawLiveMole(ctx, h, v, lh, r);
      ART.drawHoleFront(ctx, lh.x, lh.y, hr);
    }
    // the King
    if (kv.active) {
      var kc = kingCenter(), pose = kv.hitT > 0 ? 'hit' : kv.dieT > 0 ? (kv.end === 'ko' ? 'ko' : 'taunt') : 'idle';
      ART.drawKing(ctx, kc.x, kc.y, r, { rise: E.outCubic(Math.max(0, Math.min(1, kv.rise))), t: vt, crown: kv.crown, rage: kv.rage, pose: pose,
        squash: kv.hitT > 0 ? kv.hitT / 0.2 * 0.7 : 0, flash: kv.hitT > 0 ? kv.hitT / 0.2 * 0.6 : 0 });
    }
    // Whack-Bots, far to near
    items.length = 0;
    var n = Math.min(game.gnomes.length, seats.length), j, it;
    crowdK = n > 12 ? Math.max(0.82, 1 - (n - 12) * 0.014) : 1;
    for (i = 0; i < n; i++) { it = gnomeDraw(i); if (it) { j = items.length; items.push(it); while (j > 0 && items[j - 1].y > it.y) { items[j] = items[j - 1]; j--; } items[j] = it; } }
    for (i = 0; i < items.length; i++) {
      it = items[i];
      var fade = coverFade(it);   // no bot hides a rising mole it is not swinging at
      if (fade < 1) ctx.globalAlpha = fade;
      ART.drawGnome(ctx, it.x, it.y, it.size, { pose: it.pose, p: it.p, t: vt, veteran: it.vet, flip: it.flip });
      if (fade < 1) ctx.globalAlpha = 1;
    }
    // hand mallets
    for (i = 0; i < hammers.length; i++) { var hm = hammers[i]; ART.drawHandHammer(ctx, hm.x, hm.y, r * 1.5, 0.26 + hm.t / 0.4 * 0.74); }
    FX.draw(ctx);
    ctx.restore();
  };

  /* ---------------------------------------------------------------- events -> FX + audio */
  function head(cell) { var p = out.cellPos(cell); return p ? { x: p.x, y: p.y - p.r * 0.95, r: p.r, gy: p.y } : { x: W / 2, y: H / 2, r: 30, gy: H / 2 }; }
  var TOUGH = { hardhat: 1, iron: 1, piggy: 1, ghost: 1 };

  function comboHit(P) {
    comboN = vt - comboLast <= 1.2 && comboN > 0 ? comboN + 1 : 1; comboLast = vt; FX.combo(comboN);
    if (comboN === 10 || comboN === 25 || comboN === 50 || comboN === 100) {
      FX.callout('COMBO' + comboN); FX.borderFlash(comboN >= 50 ? '#ffe14a' : '#20e3ff', 520); FX.jolt(comboN >= 50 ? 0.9 : 0.5); if (comboN >= 50) FX.flash('#ffffff', 90);
    }
  }
  function onHit(e) {
    var hand = e.by === 'hand', P = head(e.hole), v = vm[e.hole], r = P.r, kind;
    if (e.king) {
      var kc = kingCenter(), ky = kc.y - r * 2.7;
      kv.hitT = 0.2;
      if (e.crown || e.clang) {
        if (hand || B.crewFx.take()) { FX.burst('sparks', kc.x + (Math.random() - 0.5) * r, ky + r * 0.3, { n: hand ? 12 : 6 }); }
        if (hand) { FX.number(kc.x, ky - r * 0.4, 'CLANG!', { kind: 'crit' }); FX.shake(5, 180); SFX.crown(); }
        else if (B.whiffTxt.take()) { FX.number(kc.x + (Math.random() - 0.5) * r * 2, ky, 'clang', { kind: 'whiff' }); SFX.clank(true); }
        return;
      }
      if (hand) comboHit();
      kind = e.crit ? 'crit' : hand ? 'hand' : 'crew';
      if (hand || B.crewNum.take()) FX.number(kc.x + (hand ? 0 : (Math.random() - 0.5) * r * 2), ky, e.cash, { kind: kind, key: 'king' + (hand ? 'h' : 'c') });
      if (hand) { FX.shake(2.5, 120); SFX.hit(); } else SFX.crewHit();
      if (e.clank) { if (hand || B.crewFx.take()) FX.burst('sparks', kc.x, ky + r, { n: 4 }); }
      if (e.ko) { FX.hitstop(160); FX.shake(10, 600); FX.burst('stars', kc.x, ky, { n: 8 }); FX.borderFlash('#ffe14a', 600); FX.jolt(1); }
      return;
    }
    if (v) { v.hitT = 0.2; v.sq = hand ? 1 : 0.55; v.hp = e.hp; }
    kind = e.crit ? 'crit' : e.golden ? 'golden' : hand ? 'hand' : 'crew';
    if (hand || e.golden) FX.number(P.x, P.y - r * 0.7, e.cash, { kind: kind, key: 'h' + e.hole });
    else if (B.crewNum.take()) FX.number(P.x, P.y - r * 0.5, e.cash, { kind: 'crew', key: 'h' + e.hole });
    var fx = hand || B.crewFx.take();
    if (fx) {
      FX.burst('dirt', P.x, P.gy, { n: hand ? 4 : 2, scale: hand ? 1 : 0.7 });
      if (!e.wide) FX.burst('coins', P.x, P.y, { n: e.mole === 'piggy' ? 3 : (hand ? 2 : 1), scale: hand ? 1 : 0.8 });
      if (hand && !e.ko && !e.wide) { FX.burst('bonk', P.x + r * 0.55, P.y - r * 0.55, { scale: Math.max(0.6, r / 44) }); FX.burst('confetti', P.x, P.y - r * 0.4, { n: 2, scale: 0.6, life: 0.55 }); }
      if (e.clank) FX.burst('sparks', P.x, P.y - r * 0.1, { n: hand ? 8 : 4 });
      if (e.mole === 'piggy' && !e.ko) FX.burst('coins', P.x, P.y, { n: 2 });
    }
    if (e.wide) return;
    if (hand) {
      handHits++; comboHit();
      var meter = game.run.frenzy.meter;
      SFX.hit(game.run.frenzy.left > 0 ? 1.12 : 1);
      if (handHits % 10 === 0 && game.run.frenzy.left <= 0) SFX.pluck(Math.floor(meter * 8));
      FX.shake(e.ko ? 3 : 1.4, 110);
      if (e.crit) { FX.hitstop(90); FX.shake(7, 260); SFX.crit(); FX.callout('GREAT', { x: P.x, y: P.y - r * 2.1 }); FX.borderFlash('#ff2bd6', 220); }
      else if (e.golden && e.ko) { FX.hitstop(70); FX.flash('#fff2b0', 140); }
    } else SFX.crewHit();
    if (e.clank) SFX.clank(!hand);
  }

  out.onEvents = function (list) {
    for (var q = 0; q < list.length; q++) {
      var e = list[q], P, v, r;
      switch (e.type) {
        case 'spawn':
          P = head(e.hole);
          if (B.spawn.take()) { FX.burst('dirt', P.x, P.gy + P.r * 0.1, { n: 5 }); if (B.dust.take()) FX.burst('dust', P.x, P.gy + P.r * 0.3, {}); }
          if (e.golden) { FX.burst('sparkle', P.x, P.y - P.r * 0.3, { n: 6 }); SFX.golden(); }
          else if (e.guard) FX.burst('sparks', P.x, P.y, { n: 6 });
          break;
        case 'hit': onHit(e); break;
        case 'ko':
          P = head(e.hole); v = vm[e.hole]; if (v) v.exit = 'ko';
          if (e.by === 'hand' || B.coinFly.take()) { var ct = out.coinTarget(); FX.coinsTo(P.x, P.y, ct.x, ct.y, e.by === 'hand' ? 4 : 2); }
          if (e.mole === 'piggy') { FX.burst('coinFountain', P.x, P.y, { n: 12 }); SFX.coinFountain(); FX.callout('BONUS'); FX.borderFlash('#ff2bd6', 420); FX.jolt(0.8); }
          else if (e.mole === 'golden') { FX.callout('JACKPOT'); FX.borderFlash('#ffe14a', 520); FX.jolt(1); }
          else if (e.mole === 'hardhat' || e.mole === 'iron') { FX.burst('sparks', P.x, P.y - P.r * 0.5, { n: 8 }); if (e.by === 'hand' || B.crewFx.take()) SFX.ko(true); if (e.by === 'hand') FX.callout('PERFECT', { x: P.x, y: P.y - P.r * 2 }); }
          else if (e.by === 'hand') SFX.ko(false);
          if (e.mole === 'mama' && (e.by === 'hand' || B.crewFx.take())) FX.burst('dust', P.x, P.y, { n: 3 });
          if (e.by === 'hand' && !TOUGH[e.mole] && e.mole !== 'piggy') SFX.coins();
          break;
        case 'whiff':
          P = head(e.hole);
          if (e.kind === 'late') {
            if (B.dust.take()) FX.burst('dust', P.x, P.gy + P.r * 0.35, { n: 2, scale: 0.8 });
            if (B.whiffTxt.take()) FX.number(P.x, P.y - P.r * 0.4, '?!', { kind: 'whiff', key: 'w' + e.hole });
          } else {
            v = vm[e.hole]; if (v) v.tauntT = 0.5;
            if (B.whiffTxt.take()) FX.number(P.x, P.y - P.r * 0.5, 'whiff', { kind: 'whiff', key: 'w' + e.hole });
            SFX.boing();
          }
          SFX.whiff();
          break;
        case 'jump':
          v = vm[e.from]; if (v) v.exit = 'jump';
          P = head(e.to); if (B.dust.take()) FX.burst('dust', P.x, P.gy, {});
          break;
        case 'bomb':
          P = head(e.hole); v = vm[e.hole]; if (v) v.exit = 'bomb';
          FX.burst('smoke', P.x, P.y, { n: 7 }); FX.shake(e.by === 'hand' ? 7 : 4, 280); SFX.bomb();
          if (e.by === 'hand') FX.flash('#ffd2a0', 120);
          break;
        case 'bombFizzle': P = head(e.hole); FX.burst('smoke', P.x, P.y, { n: 3, scale: 0.6 }); break;
        case 'goldenEscape': P = head(e.hole); FX.burst('sparkle', P.x, P.y, { n: 4 }); break;
        case 'dig':
          P = head(e.cell); v = vm[e.cell]; if (v) v.dig = 0;
          FX.burst('dirt', P.x, P.gy, { n: 10, scale: 1.2 }); FX.burst('dust', P.x, P.gy, { n: 4 }); SFX.dig(); break;
        case 'hired':
          var s = seats[e.index]; if (s) { FX.burst('sparkle', s.x, s.y - s.size * 0.6, { n: 5 }); FX.burst('stars', s.x, s.y - s.size * 0.8, { n: 3 }); }
          break;
        case 'frenzy':
          if (e.on) { FX.flash('#ffe27a', 180); SFX.frenzy(); FX.shake(3, 200); }
          break;
        case 'lucky': FX.burst('clover', W / 2, H * 0.4, { n: 22 }); SFX.lucky(); FX.callout('LUCKY'); FX.borderFlash('#7dff4a', 480); break;
        case 'goldRush': if (e.on) { FX.burst('sparkle', W / 2, H * 0.4, { n: 8 }); FX.flash('#ffe27a', 160); FX.callout('GOLDRUSH'); FX.borderFlash('#ffe14a', 520); } break;
        case 'goal': FX.burst('confetti', W / 2, H * 0.4, { n: 18 }); FX.flash('#fff2b0', 140); FX.callout('GOAL'); FX.borderFlash('#20e3ff', 520); break;
        case 'clap':
          FX.flash('#cfeaff', 220); FX.shake(5, 300); SFX.clap();
          for (var hI = 0; hI < game.holes.length; hI++) if (game.holes[hI].dug && game.holes[hI].mole) { P = head(hI); FX.burst('ice', P.x, P.y, { n: 2 }); }
          break;
        case 'handDazed': SFX.error(); break;
        case 'kingPhase':
          r = lay ? lay.r : 40;
          if (e.phase === 'warn') {
            if (!kv.active) kv.cells = game.holeOrder.slice(0, 4); var kcw = kingCenter(); FX.rumble(true, kcw.x, kcw.y); FX.shake(5, 700); SFX.king();      // the WARNING! stripes and rumble start 3 s before he arrives
          } else if (e.phase === 'arrive') {
            kv.cells = e.cells || kv.cells; kv.active = true; kv.rise = 0; kv.dieT = 0; kv.end = '';
            var kc2 = kingCenter(); FX.rumble(true, kc2.x, kc2.y); FX.shake(8, 900); SFX.king();
          } else if (e.phase === 'rumble') {
            var kc3 = kingCenter(); FX.burst('sparks', kc3.x, kc3.y - r * 3, { n: 16 }); FX.burst('confetti', kc3.x, kc3.y - r * 3, { n: 14 }); FX.flash('#ffffff', 200); FX.shake(8, 400); SFX.crown(); FX.callout('CROWN'); FX.borderFlash('#ffe14a', 600); FX.jolt(1);
          } else if (e.phase === 'guard') { SFX.king(); FX.shake(5, 300); }
          else if (e.phase === 'defeat') {
            kv.end = 'ko'; kv.dieT = 0.001; var kc4 = kingCenter();
            FX.rumble(false); FX.burst('confetti', kc4.x, kc4.y - r * 2, { n: 40, scale: 1.3 }); FX.burst('coinFountain', kc4.x, kc4.y - r * 2, { n: 18, scale: 1.2 }); FX.flash('#ffffff', 320); SFX.win(); FX.callout('KINGDOWN'); FX.borderFlash('#ff2bd6', 900); FX.jolt(1);
            FX.number(kc4.x, kc4.y - r * 3.4, e.payout, { kind: 'crit', key: 'kingpay' });
          } else if (e.phase === 'leave') { kv.end = 'taunt'; kv.dieT = 0.001; FX.rumble(false); }
          break;
      }
    }
  };

  /* ---------------------------------------------------------------- hammer marker for dev / capture */
  out.vm = function () { return vm; };
  out.kingVisual = function () { return kv; };
  return out;
})();
