/* main.js - Molehill Millionaire page: save, game loop, input, Cash Out flow, thumbnail.
 * 005 · Molehill Millionaire. Question: can whack-a-mole carry an idle incremental where a crew of fallible helpers swings
 * for you, without making your own taps pointless?   Plain script, works from file://.
 */
(function () {
  'use strict';

  var STORAGE_PREFIX = 'prototype-lab:005-mole-idler:';

  /* ---------------------------------------------------------------------------
     Local auto-save (the lab's save helper): { v, savedAt, state } under one key. savedAt is informational only:
     there is no offline progress, so nothing is ever paid for the time the page was closed.
     Bump SAVE_VERSION when the shape of `state` changes. Off in ?capture mode.
     --------------------------------------------------------------------------- */
  var SAVE_KEY = STORAGE_PREFIX + 'save-v1';
  var SAVE_VERSION = 1;
  var params = new URLSearchParams(location.search);
  var CAPTURE = params.has('capture');
  var SAVE_ENABLED = !CAPTURE;
  var save = {
    load: function () {
      if (!SAVE_ENABLED) return null;
      try {
        var data = JSON.parse(localStorage.getItem(SAVE_KEY));
        return data && data.v === SAVE_VERSION && data.state && data.state.meta ? { state: data.state } : null;
      } catch (e) { return null; }
    },
    write: function (snapshot) {
      if (!SAVE_ENABLED) return;
      try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION, savedAt: Date.now(), state: snapshot })); } catch (e) { /* private mode or full storage */ }
    },
    clear: function () { if (!SAVE_ENABLED) return; try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
  };
  function getLocal(k) { try { return localStorage.getItem(STORAGE_PREFIX + k); } catch (e) { return null; } }
  function setLocal(k, v) { try { localStorage.setItem(STORAGE_PREFIX + k, v); } catch (e) {} }

  /* ---------------------------------------------------------------------------
     Start up
     --------------------------------------------------------------------------- */
  var $ = function (id) { return document.getElementById(id); };
  var seedParam = params.get('seed');
  var fixedSeed = seedParam != null && seedParam !== '' && !isNaN(+seedParam) ? (+seedParam | 0) : null;
  var loaded = save.load();
  var gameOpts = { seed: fixedSeed != null ? fixedSeed : (CAPTURE ? 7 : (Date.now() & 0x7fffffff)), reseed: fixedSeed != null };
  var game;
  try {
    game = Rules.create(loaded ? loaded.state : null, gameOpts);
    Rules.drain(game);
  } catch (err) {                       // a malformed save must not brick the page: keep a copy and start fresh
    if (window.console) console.warn('[005] could not load the save, starting fresh:', err && err.message);
    try { var raw = localStorage.getItem(SAVE_KEY); if (raw != null) localStorage.setItem(STORAGE_PREFIX + 'save-broken', raw); } catch (e2) {}
    save.clear(); loaded = null;
    game = Rules.create(null, gameOpts);
    Rules.drain(game);
  }
  if (!loaded && window.matchMedia) {   // a new game follows the system's reduced-motion preference
    try { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) game.meta.settings.reduceMotion = true; } catch (e3) {}
  }
  ART.init({ dpr: Math.min(2, window.devicePixelRatio || 1), holeR: 56 });
  var canvas = $('lawn'), wrap = $('lawnWrap');
  Render.init(canvas, wrap, game);
  Render.coinTarget = function () {
    var c = $('cash').getBoundingClientRect(), w = canvas.getBoundingClientRect();
    return { x: Math.max(14, Math.min(w.width - 14, c.left + c.width / 2 - w.left)), y: Math.max(-30, c.top + c.height / 2 - w.top) };
  };
  var bumpAt = 0;
  FX.coinArrive = function () {
    var now = performance.now(); if (now - bumpAt < 90) return; bumpAt = now;
    var b = $('cashBox'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  };

  var captureFrozen = false, slowmo = 1, last = 0, acc = 0;
  var saveDirty = false, saveIn = 0, savePeriodic = 0, simAt = performance.now(), lastSaveAt = performance.now(), muted = getLocal('muted') === '1';

  function saveNow() { lastSaveAt = performance.now(); if (!SAVE_ENABLED || window.__noSaveOnExit) return; save.write(Rules.serialize(game)); saveDirty = false; saveIn = 0; }
  function requestSave(immediate) { if (immediate) { saveNow(); return; } saveDirty = true; if (saveIn <= 0) saveIn = 2; }

  function setMuted(m) {
    muted = !!m; SFX.setMuted(muted); setLocal('muted', muted ? '1' : '0');
    var b = $('btnMute'); b.classList.toggle('muted', muted); b.setAttribute('aria-pressed', String(muted));
  }
  setMuted(muted);

  var hooks = {
    requestSave: requestSave, saveNow: saveNow,
    toggleMute: function () { setMuted(!muted); if (!muted) SFX.click(); },
    beginEnd: beginEnd,
    clap: function () { if (!Rules.thunderClap(game)) SFX.error(); }
  };
  UI.init(game, hooks);
  Dev.init({
    game: function () { return game; }, setGame: setGame, save: save, saveNow: saveNow, requestSave: requestSave, setFrozen: function (b) { captureFrozen = b; },
    bgStep: function (gapSeconds) { return bgStep(gapSeconds); },
    bgStats: function () { return bgStats; }
  });

  function setGame(g) {
    game = g; Render.setGame(g); UI.setGame(g); UI.resetShedTab(); Render.resize(true);
  }

  // music: one track, the board's. The Workshop is an overlay on a running game, so nothing changes.
  SFX.music('game');

  /* ---------------------------------------------------------------------------
     The loop: fixed 0.05 s rules step, canvas every frame, DOM at most 10 times a second
     --------------------------------------------------------------------------- */
  function running() {
    var scr = document.getElementById('app').getAttribute('data-screen');       // the game runs under the Workshop overlay too
    return !captureFrozen && (scr === 'lawn' || scr === 'shed');
  }
  function frame(now) {
    requestAnimationFrame(frame);
    tick(Math.min(0.1, Math.max(0, (now - last) / 1000))); last = now;
  }
  function tick(real) {
    var dt = real * FX.timeScale() * slowmo;
    simAt = performance.now();                       // the visible loop owns the clock: the background timer must not add time on top
    if (running()) {
      acc += dt;
      var n = 0;
      while (acc >= TUNING.dt && n < 6) { Rules.step(game, TUNING.dt); acc -= TUNING.dt; n++; }
      if (n === 6) acc = 0;
      savePeriodic += real; if (savePeriodic >= 15) { savePeriodic = 0; saveNow(); }
    }
    pump();
    Render.update(dt, real);
    FX.update(real * slowmo);
    Render.draw();
    UI.update(real);
    if (saveDirty) { saveIn -= real; if (saveIn <= 0) saveNow(); }
  }
  function pump() {
    var ev = Rules.drain(game);
    if (!ev.length) return;
    Render.onEvents(ev); UI.onEvents(ev); mainEvents(ev);
  }
  function mainEvents(ev) {
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      switch (e.type) {
        case 'buy': case 'dig': case 'node': case 'swap': case 'lure': requestSave(); break;
        case 'board': Render.reset(); Render.resize(true); break;         // Big Board / Rich Board swapped: new grid
        case 'kingPhase':
          if (e.phase === 'defeat') requestSave(true);   // a payout: the game goes straight on, there is no ending
          break;
      }
    }
  }

  /* ---------------------------------------------------------------------------
     Cash Out: confirm sheet (UI) -> the new run starts in the same instant (nothing waits for a click).
     A short CRT power-cycle and a "+N CREDITS" callout play over the live board (about 1.1 s, never blocking).
     --------------------------------------------------------------------------- */
  function beginEnd() {
    var res = Rules.cashOut(game);
    if (!res.ok) { SFX.error(); UI.toast(res.reason || 'You cannot cash out yet', 'shovel', 'bad'); return; }
    saveNow();
    Render.reset(); UI.snapCash(); pump();
    SFX.season();
    FX.cycle(); FX.callout('CASHOUT');
    var w = canvas.getBoundingClientRect();
    if (res.grant > 0) FX.number(w.width / 2, w.height * 0.3, '+' + U.num(res.grant) + ' CREDITS', { kind: 'crit', key: 'cashout' });
    acc = 0; UI.updateAll(true);
  }

  /* ---------------------------------------------------------------------------
     Input: pointer (multi-touch), keyboard
     --------------------------------------------------------------------------- */
  function tapAt(cell, x, y) {
    if (document.getElementById('app').getAttribute('data-screen') !== 'lawn') return;
    if (cell < 0) { FX.burst('dust', x, y, { n: 3, scale: 0.8 }); Render.addHammer(x, y); game.meta.stats.taps++; return; }
    var hole = game.holes[cell], had = !!(hole && hole.mole) || !!game.king;
    var res = Rules.tap(game, cell);
    Render.hammerAtCell(cell, x, y);
    if (!res && !had) { var p = Render.cellPos(cell); if (p) FX.burst('dust', p.x, p.y + p.r * 0.2, { n: 3, scale: 0.8 }); }
  }
  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); SFX.unlock();
    var r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    tapAt(Render.hitTest(x, y), x, y);
  });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  var ROWS = ['1234', 'qwer', 'asdf', 'zxcv'], FIFTH = ['5', 't', 'g', 'b'];
  function keyCell(k) {
    for (var r = 0; r < 4; r++) {
      var c = ROWS[r].indexOf(k);
      if (c >= 0) return r * game.cols + c;
      if (game.cols === 5 && FIFTH[r] === k) return r * 5 + 4;
    }
    return -1;
  }
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === '`' || k === 'F2') { e.preventDefault(); Dev.toggle(); return; }
    if (k === 'm') { hooks.toggleMute(); return; }
    if (UI.modalOpen()) return;
    if (k === ' ' || k === 'Spacebar') { if (tag === 'BUTTON' || tag === 'A') return; if (Rules.node(game, 'thunderClap')) { e.preventDefault(); hooks.clap(); } return; }
    var cell = keyCell(k);
    if (cell >= 0 && !e.repeat) { e.preventDefault(); SFX.unlock(); var p = Render.cellPos(cell); tapAt(cell, p ? p.x : 0, p ? p.y : 0); }
  });

  /* ---------------------------------------------------------------------------
     Background play. There is NO offline progress: closing the page or reloading pays nothing for the time it was
     closed. But a page that is still open keeps running when it is hidden or unfocused:
       - an unfocused but visible window keeps drawing, so the normal rAF loop above runs it;
       - a hidden tab gets no rAF and its timers are throttled (Chrome: about 1 per second, about 1 per minute after
         ~5 min hidden), so a ~1 s timer catches up by the real time elapsed (performance.now()) in the normal fixed
         0.05 s rules steps. Silent: no FX, numbers, particles, sound, tips or popups, and no DOM work in the loop.
       - back in view: one last silent catch-up, then the rAF loop resumes and the UI refreshes once. No summary.
     Time when the page was not really running does not count: one catch-up is capped at TUNING.background.maxCatchUp
     (120 s of game time, enough for Chrome's once-a-minute throttling). A longer gap means the computer slept or the
     browser froze the page (mobile browsers freeze background tabs), which is "offline", so the excess is dropped.
     The Workshop is an overlay on a game that keeps running, so nothing pauses it. A cash out is never automatic. A Mole King visit while hidden just runs and ends
     (defeat or despawn) with no sound, banner or toast; the crown needs hand hits, so a hidden visit nearly always despawns.
     --------------------------------------------------------------------------- */
  var bgAcc = 0, bgStats = { seconds: 0, dropped: 0, steps: 0, runs: 0 };
  function bgDrain() {       // keep only what a hidden tab still needs: a save after a King payout and new-tab marks. No sound, no sheets, no toasts.
    var ev = Rules.drain(game);
    if (!ev.length) return;
    var disc = [], paid = false;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.type === 'kingPhase') { if (e.phase === 'defeat') paid = true; }   // silent: a despawn or a defeat shows nothing while hidden
      else if (e.type === 'discover') disc.push(e);
      else if (e.type === 'tip' && e.id) delete game.meta.tipsSeen[e.id];   // not shown while hidden: let it show the next time it triggers
    }
    if (disc.length) UI.onEvents(disc);
    if (paid) requestSave(true);
  }
  // Advance the rules to now. gap (s, debug only) pretends that much real time has passed since the last step.
  function bgStep(gap) {
    var now = performance.now();
    if (gap > 0) simAt = now - gap * 1000;
    var real = (now - simAt) / 1000; simAt = now;
    if (!(real > 0)) return 0;
    var sec = Math.min(real, TUNING.background.maxCatchUp);
    bgStats.dropped += real - sec;
    if (!running()) return 0;
    bgAcc += sec; bgStats.seconds += sec; bgStats.runs++;
    var n = 0;
    while (bgAcc >= TUNING.dt) {
      Rules.step(game, TUNING.dt); bgAcc -= TUNING.dt; n++;
      if ((n & 31) === 0) bgDrain();                  // the event list is capped: empty it now and then
      if (!running()) break;
    }
    if (!running()) bgAcc = 0;                        // paused mid catch-up (the capture freeze): never carry the rest over
    bgDrain();
    bgStats.steps += n;
    return sec;
  }
  setInterval(function () {
    if (!document.hidden) return;
    bgStep();
    if (performance.now() - lastSaveAt >= TUNING.background.saveEvery * 1000) saveNow();
  }, 1000);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { simAt = performance.now(); saveNow(); return; }
    bgStep();                                         // the rest of the time spent hidden, silently
    last = performance.now(); acc = 0;
    UI.snapCash(); UI.updateAll(true);                // one UI refresh, no summary
  });
  window.addEventListener('pagehide', saveNow);

  /* ---------------------------------------------------------------------------
     Layout: the canvas follows its box (phone sheet height, desktop column)
     --------------------------------------------------------------------------- */
  var rzT = 0;
  function onResize() { if (rzT) return; rzT = requestAnimationFrame(function () { rzT = 0; Render.resize(false); }); }
  if (window.ResizeObserver) new ResizeObserver(onResize).observe(wrap);
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  last = performance.now();
  requestAnimationFrame(function (n) { last = n; requestAnimationFrame(frame); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { Render.resize(true); });

  /* ---------------------------------------------------------------------------
     Debug handle (dev panel and browser checks)
     --------------------------------------------------------------------------- */
  window.MM = { game: function () { return game; }, Render: Render, UI: UI, save: save, saveNow: saveNow, tick: tick, frame: pump, tapAt: tapAt, bgStep: bgStep, bgStats: function () { return bgStats; }, setSlow: function (s) { slowmo = s; } };

  /* ---------------------------------------------------------------------------
     Thumbnail: a busy run-4 board with a bot mid-whiff, a Golden Mole and Frenzy on.
     Runs only with ?capture. Fixed seed, rules frozen afterwards so the shot is deterministic.
     --------------------------------------------------------------------------- */
  window.labCapture = {
    prepare: async function () {
      var g = Rules.create(null, { seed: 7 });
      setGame(g);
      Rules.cheat(g, 'preset', 'tier3');
      var m = g.meta; m.season = 4; m.shovelsEarned = 440; m.shovels = 0; m.lifetimeCash = 100 * 440 * 440; m.firstSeasonDone = true; Rules.cheat(g, 'goals');
      var L = g.run.levels; L.holes = 16; L.gnomes = 15; L.hammer = 18; L.crewPower = 9; L.crewSpeed = 8; L.crewAcc = 10; L.bait = 9; L.fert = 12; L.drum = 4; L.foreman = 3; L.smarts = 2; L.soil = 2; L.val_mole = 14; L.val_zippy = 11; L.val_hardhat = 8; L.val_piggy = 3;
      Rules.cheat(g, 'lures');
      g.run.seasonTime = 8 * 60 + 12;
      for (var i = 0; i < g.holes.length; i++) if (g.holes[i].dug) g.holes[i].timer = 0.1 + i * 0.07;
      simFastForward(g, 22, 'active', 3);
      Rules.drain(g);
      Rules.cheat(g, 'frenzy');
      g.run.cash = 4560000 + (g.run.cash % 1000) * 0.1;
      Render.reset(); UI.snapCash(); UI.updateAll(true);
      captureFrozen = true;
      window.__captureChip = 'NEED CREW';
      var gotRoll = false, gotHit = false, golden = null;
      for (var t = 0; t < 1400; t++) {
        g.run.frenzy.left = 8; g.run.frenzy.meter = 0;
        Rules.step(g, TUNING.dt);
        var ev = Rules.drain(g); if (ev.length) { Render.onEvents(ev); UI.onEvents(ev); }
        Render.update(TUNING.dt, TUNING.dt); FX.update(TUNING.dt);
        golden = null;
        var cells = [];
        for (var h = 0; h < g.holes.length; h++) { if (g.holes[h].mole && g.holes[h].mole.golden) golden = g.holes[h].mole; if (g.holes[h].dug && !g.holes[h].mole) cells.push(h); }
        if (!golden && t > 30 && cells.length) { golden = Rules.spawn(g, cells[(t * 7) % cells.length], 'golden'); }
        if (golden) golden.upLeft = Math.max(golden.upLeft, 1.2);
        gotRoll = false; gotHit = false;
        for (var q = 0; q < g.gnomes.length; q++) { var gn = g.gnomes[q]; if (gn.state === 'swing' && gn.outcome === 'roll' && gn.p > 0.3 && gn.p < 0.6) gotRoll = true; if (gn.state === 'swing' && gn.outcome === 'hit' && gn.p > 0.22 && gn.p < 0.34) gotHit = true; }
        if (t > 160 && gotRoll && gotHit && golden) break;
      }
      for (var s = 0; s < 6; s++) { Render.update(0.001, 0.001); FX.update(0.001); }
      UI.updateAll(true); Render.draw();
      document.querySelectorAll('.tab.new').forEach(function (t) { t.classList.remove('new'); });
      // a clean shot: no banners, toasts or tips, and no card/tab entrance animation caught half-way
      document.querySelectorAll('.banner, .toast, .tip').forEach(function (n) { n.classList.remove('show', 'in'); if (n.classList.contains('toast')) n.remove(); else n.hidden = true; });
      document.querySelectorAll('.slidein, .reveal, .pop').forEach(function (n) { n.classList.remove('slidein', 'reveal', 'pop'); });
    }
  };
  window.addEventListener('error', function (e) { if (window.console) console.error('[005]', e.message, 'at', e.filename + ':' + e.lineno); });
})();
