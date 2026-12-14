/* dev.js - the dev panel (` or F2): cheats, time skip, live readouts, hit-chance overlay, balance sim, reset save.
 * Global `Dev`. Plain script. Uses Rules.cheat / Rules.preset / simFastForward / runBalanceSim.
 */
var Dev = (function () {
  'use strict';
  var api = null, panel = null, open = false, live = null, readTimer = 0, outEl = null, profile = 'active';

  function el(tag, cls, text, attrs) {
    var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text;
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function G() { return api.game(); }
  function section(title) { var s = el('section', 'dev-sec'); s.appendChild(el('h3', null, title)); panel.appendChild(s); return s; }
  function btn(parent, label, fn) {
    var b = el('button', 'dev-btn', label, { type: 'button' });
    b.addEventListener('click', function () { try { fn(); } catch (e) { log('ERROR ' + e.message); console.error(e); } refresh(); });
    parent.appendChild(b); return b;
  }
  function log(s) { if (outEl) { outEl.textContent += s + '\n'; outEl.scrollTop = outEl.scrollHeight; } }
  function refresh() { UI.updateAll(true); api.requestSave(); }
  function capture(fn) {            // sim.js prints through console.log in a browser; collect it for the panel
    var old = console.log, lines = [];
    console.log = function () { lines.push(Array.prototype.join.call(arguments, ' ')); };
    try { fn(); } finally { console.log = old; }
    return lines.join('\n');
  }

  function init(a) {
    api = a;
    panel = document.getElementById('dev'); panel.textContent = '';
    var head = el('div', 'dev-head'); head.appendChild(el('b', null, 'Dev panel'));
    var x = el('button', 'dev-btn', 'Close', { type: 'button' }); x.addEventListener('click', toggle); head.appendChild(x); panel.appendChild(head);
    panel.appendChild(el('p', 'dev-note', 'Cheats act on the live game and are saved. Reset the save to start clean.'));

    var s = section('Cheats'), row = el('div', 'dev-row'); s.appendChild(row);
    btn(row, 'Cash +$1K', function () { Rules.cheat(G(), 'cash', 1000); });
    btn(row, 'Cash ×10', function () { Rules.cheat(G(), 'cash', Math.max(1000, G().run.cash * 9)); });
    btn(row, 'Cash +$1B', function () { Rules.cheat(G(), 'cash', 1e9); });
    btn(row, 'Tokens +10', function () { Rules.cheat(G(), 'shovels', 10); });
    btn(row, 'Tokens +100', function () { Rules.cheat(G(), 'shovels', 100); });
    btn(row, 'Max lines', function () { Rules.cheat(G(), 'maxLines'); });
    btn(row, 'All Mole Packs', function () { Rules.cheat(G(), 'lures'); });
    btn(row, 'Golden Mole', function () { Rules.cheat(G(), 'golden'); });
    btn(row, 'Fill Frenzy', function () { Rules.cheat(G(), 'frenzy'); });
    btn(row, 'Whole Workshop', function () { Rules.cheat(G(), 'nodes'); });
    s.appendChild(el('p', 'dev-sub', 'Workshop presets (own the nodes without paying):'));
    var r2 = el('div', 'dev-row'); s.appendChild(r2);
    ['none', 'tier1', 'tier2', 'tier3', 'kingReady', 'full'].forEach(function (p) { btn(r2, p, function () { var g = G(); if (p === 'none') { g.meta.nodes = {}; g.meta.forks = { A: null, B: null, C: null }; Rules.recompute(g); } else Rules.cheat(g, 'preset', p === 'full' ? 'full' : p); UI.resetShedTab(); }); });
    var r3 = el('div', 'dev-row'); s.appendChild(r3);
    btn(r3, 'Spawn the King now', function () {
      var g = G();
      var r = Rules.summonKing(g); log(r.ok ? 'The King arrives.' : 'Could not spawn him: ' + r.reason);
    });
    btn(r3, 'Own his burrow', function () { var g = G(); Rules.cheat(g, 'preset', 'kingReady'); UI.resetShedTab(); log("King's Burrow owned: his first visit comes 60-90 s into the run."); });
    btn(r3, 'Hit the crown ×25', function () { var g = G(); if (!g.king) return; for (var i = 0; i < 25 && g.king && g.king.phase === 'crown'; i++) { g.accHits.length = 0; Rules.tap(g, g.king.cells[0]); } });
    btn(r3, 'King to 5% HP', function () { var g = G(); if (g.king) { g.king.hp = g.king.maxHp * 0.05; if (g.king.phase === 'crown') g.king.crownHits = g.king.crownNeed - 1; } });
    btn(r3, 'Defeat him', function () { var g = G(); if (!g.king) return; if (g.king.phase === 'crown') g.king.crownHits = g.king.crownNeed - 1; g.accHits.length = 0; Rules.tap(g, g.king.cells[0]); g.king.hp = 1; g.accHits.length = 0; Rules.tap(g, g.king.cells[0]); Rules.cheat(g, 'cash', 0); });
    btn(r3, 'Spawn Bomb', function () { var g = G(); for (var i = 0; i < g.holes.length; i++) if (g.holes[i].dug && !g.holes[i].king) { Rules.spawn(g, i, 'bomb'); break; } });
    btn(r3, 'Fill the board', function () { var g = G(), types = ['mole', 'zippy', 'hardhat', 'piggy', 'mama', 'jumpy', 'lucky', 'ghost', 'iron']; for (var i = 0, k = 0; i < g.holes.length; i++) if (g.holes[i].dug && !g.holes[i].king) Rules.spawn(g, i, types[k++ % types.length]); });

    s = section('Time skip (real simulation, bot plays the hand)');
    row = el('div', 'dev-row'); s.appendChild(row);
    var sel = el('select', 'dev-sel', null, { 'aria-label': 'Bot profile' });
    ['idle', 'casual', 'active'].forEach(function (p) { var o = el('option', null, p, { value: p }); if (p === 'active') o.selected = true; sel.appendChild(o); });
    sel.addEventListener('change', function () { profile = sel.value; });
    row.appendChild(sel);
    function skip(sec) { var g = G(); var t0 = performance.now(); simFastForward(g, sec, profile, 1); Rules.drain(g); Render.reset(); UI.snapCash(); log('Skipped ' + sec + ' s as "' + profile + '" in ' + Math.round(performance.now() - t0) + ' ms'); }
    btn(row, '+1 min', function () { skip(60); });
    btn(row, '+10 min', function () { skip(600); });
    row = el('div', 'dev-row'); s.appendChild(row);
    btn(row, 'Fake 10 min hidden gap', function () { var sec = api.bgStep(600); log('Background catch-up: ' + Math.round(sec) + ' s counted (the gap is capped at ' + TUNING.background.maxCatchUp + ' s)'); });

    s = section('Live readouts'); live = el('pre', 'dev-live'); s.appendChild(live);
    var lab = el('label', 'dev-check'); var cb = el('input', null, null, { type: 'checkbox' });
    cb.addEventListener('change', function () { Render.opt.hitChances = cb.checked; });
    lab.appendChild(cb); lab.appendChild(document.createTextNode(' show hit chances over every mole')); s.appendChild(lab);

    s = section('Balance sim (headless, never touches the save)');
    row = el('div', 'dev-row'); s.appendChild(row);
    var sp = el('select', 'dev-sel', null, { 'aria-label': 'Sim profile' }); ['active', 'casual', 'idle'].forEach(function (p) { sp.appendChild(el('option', null, p, { value: p })); });
    var spre = el('select', 'dev-sel', null, { 'aria-label': 'Sim Workshop preset' }); ['none', 'tier1', 'tier2', 'tier3', 'kingReady'].forEach(function (p) { spre.appendChild(el('option', null, p, { value: p })); });
    var sn = el('input', 'dev-num', null, { type: 'number', min: '1', max: '8', value: '3', 'aria-label': 'Runs' });
    row.appendChild(sp); row.appendChild(spre); row.appendChild(sn);
    row = el('div', 'dev-row'); s.appendChild(row);
    btn(row, 'Run sim', function () {
      log('Running ' + sp.value + ' / ' + spre.value + ' / ' + sn.value + ' runs ...');
      var t0 = performance.now();
      var out = capture(function () { var r = runBalanceSim(sp.value, { preset: spre.value, seasons: +sn.value || 3, seed: 1, maxMinutes: 100, probes: false }); printReport(r); });
      log(out); log('(' + Math.round(performance.now() - t0) + ' ms)');
    });
    btn(row, 'Scorecard (1 seed, active)', function () {
      log('Running scorecard ...'); var t0 = performance.now();
      var out = capture(function () { var sc = runScorecard({ seeds: 1, profiles: ['active'], run: { probes: false } }); printScorecard(sc); });
      log(out); log('(' + Math.round(performance.now() - t0) + ' ms)');
    });
    btn(row, 'Clear', function () { outEl.textContent = ''; });
    outEl = el('pre', 'dev-out'); s.appendChild(outEl);

    s = section('Save');
    row = el('div', 'dev-row'); s.appendChild(row);
    btn(row, 'Save now', function () { api.saveNow(); log('Saved.'); });
    btn(row, 'Reset save and reload', function () { if (window.confirm('Delete the save for this prototype and reload?')) { api.save.clear(); window.__noSaveOnExit = true; location.reload(); } });
  }

  function readouts() {
    if (!open || !live) return;
    var g = G(), l = g.live, r = g.run, f = g.d;
    var lines = [
      'Run ' + g.meta.season + '  run time ' + U.fmtTime(r.seasonTime) + '  Tokens ' + g.meta.shovels + ' (pending ' + Rules.shovelInfo(g).pending + ')',
      'income ' + U.fmtRate(l.income) + '  crew ' + U.fmtRate(l.crewIncome) + '  hand ' + U.fmtRate(l.handIncome),
      'hand share ' + Math.round(l.handShare * 100) + '%   active/idle ' + l.ratio.toFixed(2) + 'x',
      'supply ' + l.supply.toFixed(2) + ' moles/s   moles ' + l.molesPerSec.toFixed(2) + '/s',
      'crew capacity ' + l.crewCap.toFixed(2) + ' swings/s x hit chance',
      'caught ' + Math.round(l.caught * 100) + '%   crew busy ' + Math.round(l.busy * 100) + '%   chip ' + l.chip + ' (' + l.chipFlips + ' flips)',
      'escapes/s  too fast ' + l.escapes.fast.toFixed(2) + '  missed ' + l.escapes.missed.toFixed(2) + '  armor ' + l.escapes.armor.toFixed(2),
      'hand dmg ' + U.num(f.handDmg) + '  bot dmg ' + U.num(f.gnomeDmg) + '  acc ' + f.gnomeAcc + '  swing ' + f.swing.toFixed(2) + ' s',
      'respawn ' + f.respawn.toFixed(2) + ' s   cash x' + Rules.moneyMult(g).toFixed(2),
      'idle ' + (Rules.isIdle(g) ? 'yes' : 'no') + ' (' + Math.floor(r.sinceHand) + ' s since the last hand hit)   coffee hits left ' + r.coffeeLeft,
      'background: ' + Math.round(api.bgStats().seconds) + ' s simulated in ' + api.bgStats().runs + ' catch-ups, ' + Math.round(api.bgStats().dropped) + ' s dropped',
      'FX ' + JSON.stringify(FX.stats()) + '  seed state ' + g.rng.s
    ];
    live.textContent = lines.join('\n');
  }
  function toggle() {
    open = !open; panel.hidden = !open;
    if (open) { readouts(); clearInterval(readTimer); readTimer = setInterval(readouts, 250); }
    else clearInterval(readTimer);
  }
  return { init: init, toggle: toggle, log: log, isOpen: function () { return open; } };
})();
