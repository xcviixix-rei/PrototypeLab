/* ui.js - all DOM for Molehill Millionaire (a video-arcade cabinet): arcade HUD, shop, sheets, Workshop, tips, King bar, HIGH SCORES sheet. Global `UI`.
 * Reads Rules state, never keeps its own copy of it. Dynamic text always goes through textContent.
 *
 *   UI.init(game, hooks)    hooks: { requestSave(), saveNow(), beginEnd(preview) (= cash out), clap(), toggleMute() }
 *   UI.update(realDt)       call every frame; the DOM itself is refreshed at most 10 times a second
 *   UI.onEvents(list)       Rules events -> banners, toasts, tips, card pops
 *   UI.confirmEnd()  (the CASH OUT confirm sheet)  UI.showShed() / hideShed()  (the optional full-size Workshop overlay; the game keeps running; Esc or the cross closes it)
 *   UI.showSettings()  UI.showScores()  (the HIGH SCORES sheet: stats, King, best runs; no ending)
 *   UI.banner(text, kind)  UI.toast(text, iconName)  UI.tip(id)  UI.applySettings()  UI.modalOpen()
 */
var UI = (function () {
  'use strict';
  var D = document, game, hooks = {};
  var els = {};
  var qty = 1, tab = 'moles', tall = false;
  var cards = {}, tabBtns = {}, bodies = {}, board = null, shedBoard = null;
  var acc = 0, shownCash = -1, built = false;
  var newTabs = {};
  var tipTimer = 0, tipShown = '', bannerT = 0;
  var popOpen = false;
  var NODE_BY = {};
  NODES.forEach(function (n) { NODE_BY[n.id] = n; });

  var LINE_ICON = { hammer: 'hammer', foreman: 'coin', drum: 'frenzy', gnomes: 'gnome', crewPower: 'bolt', crewSpeed: 'boot', crewAcc: 'eye',
                    holes: 'hole', bait: 'bait', fert: 'fertilizer', soil: 'rake', smarts1: 'book', smarts2: 'book', smarts3: 'book' };
  var NODE_ICON = { gripTape: 'hammer', goldenEye: 'eye', frenzyStarter: 'frenzy', wide: 'rake', heavy: 'wrench', thunderClap: 'bolt', goldRush: 'coin', luckyStrike: 'clover',
                    starterCrew: 'gnome', gnomeSchool: 'book', pointBonk: 'star', smartStart: 'lantern', gnomeGuild: 'key', swarm: 'boot', elite: 'saw', twinHammers: 'hammer',
                    preDug: 'hole', zippySeason: 'zippy', baitBucket: 'bucket', hardHatSeason: 'hardhat', moleFamilies: 'mama', spookySeason: 'ghost', fertileGround: 'fertilizer',
                    bigLawn: 'scissors', richLawn: 'shovel', shinyMoles: 'star', buyMax: 'key', seedMoney: 'coin', autoLure: 'bait', autoDigger: 'shovel', crewManager: 'wrench',
                    autopilot: 'gear', nightShift: 'moon', overtime: 'clock', longNights: 'lantern', morningRush: 'bolt', sleepwalkers: 'moon', royalRumours: 'book', kingsBurrow: 'king' };
  var BRANCH = { hammer: 'Hammer', crew: 'Crew', lawn: 'Board', office: 'Office', night: 'Break Room', centre: 'Boss unlock' };
  var TAB_LABEL = { hand: 'Hand', crew: 'Crew', lawn: 'Board', moles: 'Moles', shed: 'Workshop' };
  var TAB_ICON = { hand: 'hammer', crew: 'gnome', lawn: 'hole', moles: 'mole', shed: 'wrench' };
  var CREW_AUTO = { gnomes: 1, crewPower: 1, crewSpeed: 1, crewAcc: 1, fert: 1 };

  /* ---------------------------------------------------------------- helpers */
  function $(id) { return D.getElementById(id); }
  function el(tag, cls, text, attrs) {
    var e = D.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function txt(node, s) { s = String(s); if (node._t !== s) { node._t = s; node.textContent = s; } }
  function flag(node, name, on) { on = !!on; if (node['_f' + name] !== on) { node['_f' + name] = on; node.classList.toggle(name, on); } }
  function show(node, on) { on = !!on; if (node._show !== on) { node._show = on; node.hidden = !on; } }
  function iconEl(name, px) {
    var c = D.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = Math.round(px * d); c.style.width = c.style.height = px + 'px'; c.className = 'ico'; c.setAttribute('aria-hidden', 'true');
    c.getContext('2d').drawImage(ART.icon(name, px), 0, 0, c.width, c.height);
    return c;
  }
  function setIcon(holder, name, px) {
    if (holder._ic === name) return;
    holder._ic = name; holder.textContent = ''; holder.appendChild(iconEl(name, px));
  }
  function retrig(node, cls) {
    node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls);
    var done = function () { node.classList.remove(cls); node.removeEventListener('animationend', done); };
    node.addEventListener('animationend', done);
  }
  function nodeName(id) { return NODE_BY[id] ? NODE_BY[id].name : id; }
  function settings() { return game.meta.settings; }
  function sfxClick() { SFX.click(); }

  /* ---------------------------------------------------------------- sheets */
  var curSheet = null, sheetQ = [];
  function openSheet(o) {
    if (curSheet) { sheetQ.push(o); return; }
    var back = el('div', 'sheet-back'), box = el('div', 'sheet ' + (o.cls || ''), null, { role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title || 'Dialog' });
    if (o.title) box.appendChild(el('h2', 'sheet-title', o.title));
    var body = el('div', 'sheet-body'); box.appendChild(body);
    var close = function (result) { if (curSheet && curSheet.back === back) closeSheet(); if (o.onClose) o.onClose(result); };
    if (o.build) o.build(body, close);
    var acts = el('div', 'sheet-acts'), first = null;
    (o.buttons || []).forEach(function (b) {
      var btn = el('button', 'btn ' + (b.kind || 'ghost'), b.label, { type: 'button' });
      if (b.disabled) btn.disabled = true;
      btn.addEventListener('click', function () { sfxClick(); if (b.fn) b.fn(); if (!b.keep) close(b.label); });
      acts.appendChild(btn); if (!first && b.kind === 'primary' && !b.disabled) first = btn; if (!first && !b.disabled) first = btn;
    });
    if (acts.childNodes.length) box.appendChild(acts);
    back.appendChild(box); els.overlay.appendChild(back);
    curSheet = { back: back, box: box, dismiss: o.dismiss !== false, onClose: o.onClose, returnFocus: D.activeElement };
    if (curSheet.dismiss) back.addEventListener('pointerdown', function (e) { if (e.target === back) { sfxClick(); close('dismiss'); } });
    box.addEventListener('keydown', trapTab);
    setTimeout(function () { if (first) first.focus(); else box.focus(); }, 30);
    return close;
  }
  function trapTab(e) {
    if (e.key !== 'Tab') return;
    if (!curSheet) return;
    var f = curSheet.box.querySelectorAll('button:not([disabled]), a[href], input, [tabindex="0"]');
    if (!f.length) return;
    var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); }
  }
  function closeSheet() {
    if (!curSheet) return;
    var s = curSheet; curSheet = null;
    s.back.classList.add('out');
    setTimeout(function () { if (s.back.parentNode) s.back.parentNode.removeChild(s.back); }, 140);
    if (s.returnFocus && s.returnFocus.focus && D.body.contains(s.returnFocus)) { try { s.returnFocus.focus(); } catch (e) {} }
    if (sheetQ.length) setTimeout(function () { if (!curSheet && sheetQ.length) openSheet(sheetQ.shift()); }, 160);
  }
  function sheetRow(parent, label, value, cls) {
    var r = el('div', 'srow ' + (cls || '')); r.appendChild(el('span', 'srow-l', label)); r.appendChild(el('b', 'srow-v', value)); parent.appendChild(r); return r;
  }

  /* ---------------------------------------------------------------- banners, toasts, tips */
  function banner(text, kind) {
    var b = els.banner; b.textContent = text; b.className = 'banner ' + (kind || '');
    void b.offsetWidth; b.classList.add('show');
    clearTimeout(bannerT); bannerT = setTimeout(function () { b.classList.remove('show'); }, 1500);
  }
  function toast(text, iconName, cls) {
    var t = el('div', 'toast ' + (cls || ''));
    if (iconName) t.appendChild(iconEl(iconName, 26));
    t.appendChild(el('span', null, text));
    els.toasts.appendChild(t);
    while (els.toasts.childNodes.length > 3) els.toasts.removeChild(els.toasts.firstChild);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 300); }, 2800);
  }
  function tipText(id) { for (var i = 0; i < TIPS.length; i++) if (TIPS[i].id === id) return TIPS[i].text; return ''; }
  function tip(id) {
    if (settings().tips !== 'on') return;
    var s = tipText(id); if (!s) return;
    tipShown = id; els.tipText.textContent = s;
    els.tip.hidden = false; retrig(els.tip, 'in');
    tipTimer = 9; SFX.tipPing();
  }
  function hideTip() { els.tip.hidden = true; tipShown = ''; tipTimer = 0; }

  /* ---------------------------------------------------------------- init */
  function init(g, h) {
    game = g; hooks = h || {};
    ['cash', 'rate', 'repBig', 'shov', 'shovPend', 'shovNext', 'rep', 'endBtn', 'endSub', 'btnMute', 'btnSettings', 'btnScores', 'lawnWrap', 'boss', 'bossName', 'bossTime', 'bossFill', 'bossLbl', 'bossHint',
     'hi', 'insertCoin', 'pathStages', 'banner', 'toasts', 'tip', 'tipText', 'tipClose', 'frenzy', 'frenzyFill', 'frenzyLbl', 'clapBtn', 'chipRow', 'chip', 'chipTxt', 'chipRead', 'chipPop', 'shop', 'grab', 'tabs', 'qty', 'qmax',
     'goalBar', 'goalText', 'goalPct', 'goalTrack', 'goalFill', 'shopTools', 'shopBody', 'statusbar', 'shed', 'shedClose', 'shedSub', 'shedShov', 'pathLbl', 'pathFill', 'shedBoard', 'startBtn', 'overlay', 'app', 'cashBox', 'shovBox', 'play', 'coffee'
    ].forEach(function (id) { els[id] = $(id); });
    var slots = D.querySelectorAll('.ico-slot');
    for (var i = 0; i < slots.length; i++) setIcon(slots[i], slots[i].getAttribute('data-icon'), +slots[i].getAttribute('data-px') || 28);

    els.endBtn.addEventListener('click', function () { sfxClick(); confirmEnd(); });
    els.btnSettings.addEventListener('click', function () { sfxClick(); showSettings(); });
    els.btnScores.addEventListener('click', function () { sfxClick(); showScores(); });
    els.btnMute.addEventListener('click', function () { if (hooks.toggleMute) hooks.toggleMute(); });
    els.tipClose.addEventListener('click', hideTip);
    els.clapBtn.addEventListener('click', function () { if (hooks.clap) hooks.clap(); });
    els.startBtn.addEventListener('click', function () { sfxClick(); hideShed(); });
    els.shedClose.addEventListener('click', function () { sfxClick(); hideShed(); });
    // bottleneck chip popover
    els.chip.addEventListener('click', function () { popOpen = !popOpen; updateChipPop(true); });
    els.chip.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { popOpen = true; updateChipPop(true); } });
    els.chip.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { popOpen = false; updateChipPop(true); } });
    els.chip.addEventListener('focus', function () { popOpen = true; updateChipPop(true); });
    els.chip.addEventListener('blur', function () { popOpen = false; updateChipPop(true); });
    // qty
    els.qty.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      qty = b.getAttribute('data-q') === 'max' ? 'max' : +b.getAttribute('data-q'); sfxClick(); updateQty(); updateShop(true);
    });
    // shop sheet height (phone): tap or drag the handle
    var gy = null, moved = false;
    els.grab.addEventListener('pointerdown', function (e) { gy = e.clientY; moved = false; try { els.grab.setPointerCapture(e.pointerId); } catch (er) {} });
    els.grab.addEventListener('pointermove', function (e) { if (gy != null && Math.abs(e.clientY - gy) > 8) moved = true; });
    els.grab.addEventListener('pointerup', function (e) {
      if (gy == null) return;
      var dy = e.clientY - gy; gy = null;
      if (moved && dy < -24) setTall(true); else if (moved && dy > 24) setTall(false); else if (!moved) setTall(!tall);
    });
    els.grab.addEventListener('pointercancel', function () { gy = null; });
    els.grab.addEventListener('click', function (e) { if (e.detail === 0) setTall(!tall); });   // keyboard: Enter / Space
    if (window.matchMedia) {                                    // phone <-> desktop: the tall sheet's "fewer numbers" only applies on phones
      var wide = matchMedia('(min-width: 900px)'), onWide = function () { if (game) applySettings(); };
      if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);
    }
    D.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (curSheet) { if (curSheet.dismiss) closeSheet(); } else if (!els.shed.hidden) hideShed(); });

    buildTabs();
    applySettings();
    built = true;
    updateAll(true);
  }
  function setGame(g) {
    game = g; Object.keys(cards).forEach(function (k) { if (cards[k].root.parentNode) cards[k].root.parentNode.removeChild(cards[k].root); delete cards[k]; });
    built = false; shownCash = -1; board = null; shedBoard = null;
    Object.keys(bodies).forEach(function (k) { bodies[k].textContent = ''; });
    updateAll(true); built = true;
  }
  function setTall(t) { tall = !!t; els.shop.classList.toggle('tall', tall); els.grab.setAttribute('aria-expanded', String(tall)); if (game) applySettings(); }

  function applySettings() {
    var s = settings();
    SFX.setVolume(s.sound); SFX.setMusicVolume(s.music);
    var phoneTall = tall && !(window.matchMedia && matchMedia('(min-width: 900px)').matches);
    FX.settings({ reduceMotion: s.reduceMotion, shake: s.shake !== false, numbers: phoneTall && s.numbers === 'all' ? 'fewer' : s.numbers });   // a tall phone sheet leaves a small lawn: fewer numbers
    Render.opt.reduceMotion = !!s.reduceMotion;
    D.body.classList.toggle('reduce-motion', !!s.reduceMotion);
    if (!s.tips || s.tips === 'off') hideTip();
  }

  /* ---------------------------------------------------------------- HUD */
  function updateHud() {
    var run = game.run, meta = game.meta, live = game.live, si = Rules.shovelInfo(game);
    // counting-up cash
    if (shownCash < 0) shownCash = run.cash;
    shownCash += (run.cash - shownCash) * 0.45; if (Math.abs(run.cash - shownCash) < 0.5 + run.cash * 0.0005) shownCash = run.cash;
    txt(els.cash, U.fmt(Math.floor(shownCash)));
    txt(els.rate, '+' + U.fmtRate(live.income) );
    // HI-SCORE: the best run cash so far; the live run counts too if it is higher
    txt(els.hi, U.fmt(Math.floor(Math.max(meta.stats.bestSeasonCash || 0, run.seasonCash))));
    txt(els.shov, U.num(si.earned));                                  // CREDIT = Gold Tokens
    txt(els.shovPend, si.pending > 0 ? ' +' + U.num(si.pending) : '');   // the word "pending" is added in CSS (.pend::after)
    txt(els.shovNext, 'next at ' + U.fmt(si.nextAt));
    if (els.shovBox.title !== 'Next Token at ' + U.fmt(si.nextAt)) els.shovBox.title = 'Next Token at ' + U.fmt(si.nextAt);   // phones hide the "next at" line; the hover / long-press text keeps it
    txt(els.rep, 'REP ×' + si.rep.toFixed(2)); txt(els.repBig, '×' + si.rep.toFixed(2));
    // GOAL bar: the next money goal (lifetime cash) and what it unlocks
    var gi = Rules.goalInfo(game);
    txt(els.goalText, 'EARN ' + U.fmt(gi.at) + ' → ' + gi.label);
    txt(els.goalPct, Math.floor(gi.progress * 100) + '%');
    els.goalFill.style.width = gi.progress * 100 + '%';
    els.goalTrack.setAttribute('aria-valuenow', String(Math.floor(gi.progress * 100)));
    els.goalTrack.setAttribute('aria-valuetext', U.fmt(gi.togo) + ' to go');
    els.goalBar.title = gi.endless ? 'Endless goals: each one makes every mole pay +' + Math.round(GOAL_ENDLESS.bonus * 100) + '% for good (now +' + gi.bonusPct + '%). Goals count all the cash you ever earned.' : 'Goals count all the cash you ever earned, so every unlock stays for good. ' + U.fmt(gi.togo) + ' to go.';
    // CASH OUT button
    var b = els.endBtn;
    flag(b, 'locked', !si.canEnd); flag(b, 'glow', si.glow);
    var endSub = !si.canEnd ? (meta.firstSeasonDone ? '' : 'AT ' + U.fmt(TUNING.shovel.firstUnlockCash).replace('.0K', 'K')) : si.pending > 0 ? '+' + U.num(si.pending) + ' TOKENS' : 'NO TOKENS YET';
    txt(els.endSub, endSub);
    b.setAttribute('aria-label', 'Cash out' + (endSub ? ', ' + endSub : ''));
    b.setAttribute('aria-disabled', String(!si.canEnd));
    b.title = si.canEnd ? 'Cash out: keep Tokens, the Workshop and Reputation; the board resets and runs on' : si.why;
    // Frenzy meter + clap
    var disc = meta.discovered.cards, f = run.frenzy;
    var showF = !!disc.drum;
    show(els.frenzy, showF);
    if (showF) {
      var on = f.left > 0, dur = game.d.frenzyDur;
      els.frenzyFill.style.width = (on ? Math.min(1, f.left / dur) : f.meter) * 100 + '%';
      flag(els.frenzy, 'on', on);
      txt(els.frenzyLbl, on ? 'FEVER ×2  ' + f.left.toFixed(1) + ' s' : 'FEVER ' + Math.floor(f.meter * 100) + '%');
      var hasClap = Rules.node(game, 'thunderClap');
      show(els.clapBtn, hasClap);
      if (hasClap) { els.clapBtn.disabled = run.clapCd > 0; txt(els.clapBtn.firstChild, run.clapCd > 0 ? 'Clap ' + Math.ceil(run.clapCd) + ' s ' : 'Thunder Clap '); }
    }
    // Morning Coffee: the boosted hit run, shown on the lawn
    var cof = run.coffeeLeft > 0; show(els.coffee, cof);
    if (cof) txt(els.coffee, '☕ ×' + TUNING.idle.coffeeMult + ' · ' + run.coffeeLeft);
    // bottleneck chip
    var showChip = !!disc.gnomes && game.gnomes.length > 0;
    show(els.chipRow, showChip);
    show(els.statusbar, showF || showChip);
    if (showChip) {
      var chip = (window.__captureChip || live.chip);
      txt(els.chipTxt, chip);
      flag(els.chip, 'moles', chip === 'NEED MOLES'); flag(els.chip, 'crew', chip === 'NEED CREW'); flag(els.chip, 'bal', chip !== 'NEED MOLES' && chip !== 'NEED CREW');
      txt(els.chipRead, 'Moles ' + live.molesPerSec.toFixed(1) + '/s · caught ' + Math.round(live.caught * 100) + '% · busy ' + Math.round(live.busy * 100) + '%');
      if (popOpen) updateChipPop();
    }
    // blinking INSERT COIN while nothing on this tab is affordable (idle-ish moments only)
    var idleCoin = !game.king && els.tip.hidden && !bodies[tab].querySelector('.card.affordable:not([hidden])') && tab !== 'shed';
    show(els.insertCoin, idleCoin);
    // King boss bar
    var k = game.king;
    show(els.boss, !!k); els.lawnWrap.classList.toggle('kingfight', !!k);
    if (k) {
      txt(els.bossTime, U.fmtTime(k.time)); txt(els.bossName, 'MOLE KING LV ' + k.level);
      if (k.phase === 'crown') {
        els.bossFill.style.width = k.crownHits / k.crownNeed * 100 + '%'; els.bossFill.className = 'boss-fill crown';
        txt(els.bossLbl, 'Crown ' + k.crownHits + ' / ' + k.crownNeed);
        txt(els.bossHint, 'Only your hand can knock off the crown! Tap the King.');
      } else {
        els.bossFill.style.width = Math.max(0, k.hp / k.maxHp) * 100 + '%'; els.bossFill.className = 'boss-fill';
        txt(els.bossLbl, U.num(Math.max(0, Math.ceil(k.hp))) + ' / ' + U.num(k.maxHp));
        txt(els.bossHint, k.guard ? 'The Royal Guard is here!' : 'The Rumble! Beat him before time runs out.');
      }
    }
    // tab dots
    var chipNow = live.chip;
    flag(tabBtns.crew, 'dot', chipNow === 'NEED CREW' && showChip);
    flag(tabBtns.lawn, 'dot', chipNow === 'NEED MOLES' && showChip);
    flag(tabBtns.moles, 'dot', chipNow === 'NEED MOLES' && showChip);
  }
  function updateChipPop(force) {
    var p = els.chipPop; p.hidden = !popOpen; els.chip.setAttribute('aria-expanded', String(popOpen));
    if (!popOpen) return;
    var e = game.live.escapes;
    p.textContent = 'Escapes per second: too fast ' + e.fast.toFixed(1) + '/s · missed ' + e.missed.toFixed(1) + '/s · armor ' + e.armor.toFixed(1) + '/s';
  }

  /* ---------------------------------------------------------------- shop */
  function buildTabs() {
    SHOP_TABS.forEach(function (t) {
      var b = el('button', 'tab', null, { type: 'button', role: 'tab', 'data-tab': t });
      var ic = el('span', 'tab-ic'); setIcon(ic, TAB_ICON[t], 18); b.appendChild(ic);
      b.appendChild(el('span', 'tab-lbl', TAB_LABEL[t])); b.appendChild(el('i', 'tab-dot'));
      b.addEventListener('click', function () { sfxClick(); selectTab(t); });
      b.hidden = true; els.tabs.appendChild(b); tabBtns[t] = b;
      var body = el('div', 'tab-body', null, { role: 'tabpanel' }); body.hidden = true; els.shopBody.appendChild(body); bodies[t] = body;
    });
    tabBtns.moles.hidden = false;      // the Moles tab (the Mole's Value card) is there from the start; every other tab appears with its first goal
    els.tabs.addEventListener('scroll', tabFade, { passive: true });
    window.addEventListener('resize', function () { revealTab(tab); });
    selectTab('moles');
  }
  function selectTab(t) {
    tab = t;
    SHOP_TABS.forEach(function (k) {
      var on = k === t; tabBtns[k].setAttribute('aria-selected', String(on)); tabBtns[k].classList.toggle('on', on); bodies[k].hidden = !on;
    });
    tabBtns[t].classList.remove('new'); delete newTabs[t];
    if (t === 'shed') { buildShedTab(); }
    updateShop(true);
    revealTab(t);
  }
  // keep the active tab fully inside the scrolling strip, and show a fade where more tabs hide off the edge
  function revealTab(t) {
    var sc = els.tabs, b = tabBtns[t]; if (!sc || !b) return;
    var l = b.offsetLeft - sc.offsetLeft, r = l + b.offsetWidth, pad = 14;
    if (l - pad < sc.scrollLeft) sc.scrollLeft = Math.max(0, l - pad);
    else if (r + pad > sc.scrollLeft + sc.clientWidth) sc.scrollLeft = r + pad - sc.clientWidth;
    tabFade();
  }
  function tabFade() {
    var sc = els.tabs; if (!sc) return;
    var max = sc.scrollWidth - sc.clientWidth;
    sc.classList.toggle('fade-r', max > 2 && sc.scrollLeft < max - 2);
    sc.classList.toggle('fade-l', max > 2 && sc.scrollLeft > 2);
  }
  function updateQty() {
    var hasMax = Rules.node(game, 'buyMax');
    els.qmax.hidden = !hasMax;
    if (!hasMax && qty === 'max') qty = 1;
    var bs = els.qty.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', String((bs[i].getAttribute('data-q') === 'max' ? 'max' : +bs[i].getAttribute('data-q')) === qty));
    els.qty.hidden = (tab === 'shed');
  }
  function tabIds(t) {
    if (t === 'moles') return Rules.moleCardIds;
    var ids = SHOP_LINE_ORDER.filter(function (id) { return SHOP_LINES[id].tab === t; });
    if (t === 'crew') ids = ids.concat(SMARTS.map(function (s) { return s.id; }));
    return ids;
  }
  function iconFor(id) {
    if (id.indexOf('lure:') === 0) return MOLE_TYPES[id.slice(5)].id;
    if (id.indexOf('val:') === 0) return id.slice(4);
    return LINE_ICON[id] || 'gear';
  }

  function makeCard(id, tabName) {
    var c = { id: id, tab: tabName };
    var r = c.root = el('article', 'card'); r.setAttribute('data-id', id);
    c.ic = el('div', 'cico'); setIcon(c.ic, iconFor(id), 46); r.appendChild(c.ic);
    var body = el('div', 'cbody'); r.appendChild(body);
    var t = el('h4', 'ctitle'); c.name = el('span', 'cname'); c.lv = el('span', 'clv'); t.appendChild(c.name); t.appendChild(c.lv); body.appendChild(t);
    c.fx = el('p', 'cfx'); c.eta = el('p', 'ceta'); body.appendChild(c.fx); body.appendChild(c.eta);
    c.extra = el('div', 'cextra'); body.appendChild(c.extra);
    c.btn = el('button', 'cbuy', null, { type: 'button' });
    c.price = el('span', 'cprice'); c.lbl = el('span', 'clbl'); c.btn.appendChild(c.price); c.btn.appendChild(c.lbl);
    c.btn.addEventListener('click', function () { onBuy(c); });
    r.appendChild(c.btn);
    c.ms = el('div', 'cms'); r.appendChild(c.ms);
    if (id.indexOf('lure:') === 0) {
      c.sw = el('button', 'switch', 'On', { type: 'button', role: 'switch' });
      c.sw.addEventListener('click', function () { var lid = id.slice(5), st = game.run.lures[lid]; if (st && st.owned) { Rules.setLure(game, lid, !st.on); SFX.click(); updateShop(true); if (hooks.requestSave) hooks.requestSave(); } });
      c.extra.appendChild(c.sw);
    }
    if (CREW_AUTO[id] || id === 'holes' || id === 'bait') {
      c.auto = el('button', 'switch mini', 'Auto', { type: 'button', 'aria-pressed': 'false' });
      c.auto.addEventListener('click', function () {
        var key = CREW_AUTO[id] ? id : 'digger', cur = CREW_AUTO[id] ? game.run.autoBuy.crew[id] : game.run.autoBuy.digger;
        Rules.setAuto(game, key, !cur); SFX.click(); updateShop(true);
      });
      c.extra.appendChild(c.auto);
    }
    return c;
  }
  function onBuy(c) {
    var id = c.id, r;
    r = Rules.buy(game, id, qty);
    if (!r.ok) { SFX.error(); retrig(c.btn, 'nope'); return; }
    SFX.buy(); retrig(c.root, 'pop');
    if (hooks.requestSave) hooks.requestSave();
    updateShop(true); updateHud();
  }

  function beforeAfter(b, a) {      // "Hand damage 2.4 → Hand damage 4.8" -> "Hand damage 2.4 → 4.8"
    var i = b.search(/[0-9]/);
    if (i > 0 && a.slice(0, i) === b.slice(0, i)) a = a.slice(i);
    return b + ' → ' + a;
  }
  function updateCard(c, p) {
    var id = c.id, isLure = id.indexOf('lure:') === 0, isSmarts = id.indexOf('smarts') === 0, run = game.run;
    var owned = (isLure || isSmarts) && p.level >= 1, maxed = p.reason === 'max';
    txt(c.name, p.name);
    if (isLure || isSmarts) txt(c.lv, owned ? 'owned' : '');
    else txt(c.lv, p.max ? 'Lv ' + p.level + '/' + p.max : 'Lv ' + p.level);
    flag(c.root, 'maxed', maxed || owned);
    txt(c.fx, (isLure || isSmarts) ? p.text : (maxed ? p.before + ' (max)' : id.indexOf('val:') === 0 ? p.before + ' → ' + p.after.replace('Pays ', '') : beforeAfter(p.before, p.after)));
    if (owned || maxed) { txt(c.eta, maxed ? 'Maxed out' : (isLure ? (run.lures[id.slice(5)].on ? 'In the spawn mix' : 'Switched off') : 'Owned')); show(c.btn, false); }
    else {
      show(c.btn, true);
      txt(c.eta, !p.available ? p.reason : p.afford ? 'Ready!' : U.fmt(Math.ceil(p.togo)) + ' to go');
      txt(c.price, U.fmt(p.price)); txt(c.lbl, p.count > 1 ? '×' + p.count : (isLure ? 'Add' : 'Buy'));
      var can = p.afford && p.available; c.btn.disabled = !can; flag(c.btn, 'can', can);
      flag(c.root, 'affordable', can);
    }
    if (c.sw) { var st = run.lures[id.slice(5)]; show(c.sw, !!(st && st.owned)); if (st) { c.sw.setAttribute('aria-checked', String(st.on)); txt(c.sw, st.on ? 'On' : 'Off'); flag(c.sw, 'off', !st.on); } }
    if (c.auto) {
      var nodeOk = CREW_AUTO[id] ? (Rules.node(game, 'crewManager') || Rules.node(game, 'autopilot')) : (Rules.node(game, 'autoDigger') || Rules.node(game, 'autopilot'));
      show(c.auto, !!nodeOk);
      var cur = CREW_AUTO[id] ? run.autoBuy.crew[id] : run.autoBuy.digger; c.auto.setAttribute('aria-pressed', String(!!cur)); flag(c.auto, 'on', cur);
    }
  }

  function updateShop(force) {
    updateQty();
    // tabs
    var D_ = game.meta.discovered.tabs;
    SHOP_TABS.forEach(function (t) {
      var vis = !!D_[t];
      if (vis && tabBtns[t].hidden) { tabBtns[t].hidden = false; tabFade(); if (built) { tabBtns[t].classList.add('new'); retrig(tabBtns[t], 'reveal'); newTabs[t] = true; SFX.reveal(); } }
    });
    if (tab === 'shed') { updateShopTools(); buildShedTab(); return; }   // refresh the tools row too, so no Auto-Pack switch lingers on the Workshop tab
    var ids = tabIds(tab), body = bodies[tab], prev = null, i, id, p, c;
    var qv = qty === 'max' ? 'max' : qty;
    for (i = 0; i < ids.length; i++) {
      id = ids[i];
      p = id.indexOf('lure:') === 0 || id.indexOf('smarts') === 0 ? Rules.preview(game, id) : Rules.preview(game, id, qv);
      var vis = p.shown;
      c = cards[id];
      if (!vis) { if (c) show(c.root, false); continue; }
      if (!c) {
        c = cards[id] = makeCard(id, tab);
        if (built) { c.root.classList.add('slidein'); SFX.reveal(); }
      }
      if (c.root.parentNode !== body) body.appendChild(c.root);
      // keep Rules order
      if (prev && c.root.previousSibling !== prev) body.insertBefore(c.root, prev.nextSibling);
      else if (!prev && body.firstChild !== c.root) body.insertBefore(c.root, body.firstChild);
      show(c.root, true); updateCard(c, p); prev = c.root;
    }
    if (tab === 'moles') updateKingLine(body);
    updateShopTools();
  }
  // Moles tab: a read-only line about the Mole King's visits (no card, nothing to buy)
  var kingLine = null;
  function updateKingLine(body) {
    var kg = game.meta, ki = Rules.kingInfo(game), known = kg.firstSeasonDone || ki.unlocked || Rules.node(game, 'royalRumours');
    if (!kingLine) {
      kingLine = el('article', 'card king-line'); kingLine.appendChild(el('div', 'cico')); setIcon(kingLine.firstChild, 'king', 46);
      var cb = el('div', 'cbody'), t = el('h4', 'ctitle'); kingLine._name = el('span', 'cname'); kingLine._lv = el('span', 'clv'); t.appendChild(kingLine._name); t.appendChild(kingLine._lv);
      kingLine._fx = el('p', 'cfx'); kingLine._eta = el('p', 'ceta'); cb.appendChild(t); cb.appendChild(kingLine._fx); cb.appendChild(kingLine._eta); kingLine.appendChild(cb);
    }
    if (kingLine.parentNode !== body || body.lastChild !== kingLine) body.appendChild(kingLine);
    show(kingLine, !!known);
    if (!known) return;
    flag(kingLine, 'silhouette', !ki.unlocked);
    txt(kingLine._name, ki.unlocked ? 'The Mole King' : '???');
    txt(kingLine._lv, ki.unlocked ? 'LV ' + ki.level + (kg.king.bestTime ? ' · best ' + U.fmtTime(kg.king.bestTime) : '') : '');
    if (!ki.unlocked) { txt(kingLine._fx, "He starts visiting once you own King's Burrow in the Workshop (Boss unlock)."); txt(kingLine._eta, ''); return; }
    txt(kingLine._fx, 'Knock off his crown with your hand, then beat him for about ' + U.fmt(ki.reward) + '. If time runs out he just leaves.');
    txt(kingLine._eta, ki.active ? 'The King is here!' : 'Appears at ' + U.fmt(ki.nextAt) + ' earned this run' + (ki.togo > 0 ? ' (' + U.fmt(Math.ceil(ki.togo)) + ' to go)' : ''));
  }
  function updateShopTools() {
    var host = els.shopTools, n = game.meta.nodes, ab = game.run.autoBuy, defs = [];
    if (tab === 'moles' && n.autoLure) defs.push(['lure', 'Auto-Pack', ab.lure]);
    if ((tab === 'lawn') && n.autoDigger) defs.push(['digger', 'Auto-build + springs', ab.digger]);
    if (n.autopilot && tab !== 'shed') defs.push(['all', 'Autopilot', ab.all]);
    var key = defs.map(function (d) { return d[0]; }).join(',') + tab;
    if (host._k !== key) {
      host._k = key; host.textContent = '';
      defs.forEach(function (d) {
        var b = el('button', 'switch tool', d[1], { type: 'button', 'data-k': d[0] });
        b.addEventListener('click', function () { var cur = game.run.autoBuy[d[0]]; Rules.setAuto(game, d[0], !cur); SFX.click(); updateShopTools(); });
        host.appendChild(b);
      });
    }
    var bs = host.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) { var on = !!game.run.autoBuy[bs[i].getAttribute('data-k')]; bs[i].setAttribute('aria-pressed', String(on)); bs[i].classList.toggle('on', on); }
    host.hidden = !defs.length;
  }

  /* ---------------------------------------------------------------- Workshop: UPGRADE select screen + tab + screen */
  function buildPegboard(host, readOnly) {
    host.textContent = ''; host.classList.toggle('ro', !!readOnly);
    var tiles = {};
    function tile(id) {
      var b = el('button', 'node', null, { type: 'button', 'data-id': id }), ic = el('span', 'nico'), nm = el('span', 'nname'), co = el('span', 'ncost');
      b.appendChild(ic); b.appendChild(nm); b.appendChild(co);
      b.addEventListener('click', function () { openNodeSheet(id, readOnly); });
      tiles[id] = { btn: b, ic: ic, nm: nm, co: co };
      return b;
    }
    ['hammer', 'crew', 'lawn', 'office', 'night'].forEach(function (br) {
      var col = el('div', 'pcol'); col.setAttribute('data-branch', br);
      col.appendChild(el('div', 'phead', BRANCH[br]));
      var stack = el('div', 'pstack'), done = {};
      NODES.filter(function (n) { return n.branch === br; }).sort(function (a, b) { return a.tier - b.tier; }).forEach(function (n) {
        if (done[n.id]) return;
        if (n.fork) {
          var box = el('div', 'pfork'); box.appendChild(el('span', 'pfork-lbl', 'Pick one'));
          FORKS[n.fork].sides.forEach(function (s) { box.appendChild(tile(s)); done[s] = 1; });
          stack.appendChild(box);
        } else stack.appendChild(tile(n.id));
      });
      col.appendChild(stack); host.appendChild(col);
    });
    var cen = el('div', 'pcentre'); cen.appendChild(el('div', 'phead', BRANCH.centre));
    var row = el('div', 'pcrow'); row.appendChild(tile('royalRumours')); row.appendChild(el('span', 'pconn')); row.appendChild(tile('kingsBurrow'));
    cen.appendChild(row); host.appendChild(cen);
    var api = { tiles: tiles };
    api.update = function () {
      var infos = {}, list = Rules.nodes(game), i;
      for (i = 0; i < list.length; i++) infos[list[i].id] = list[i];
      for (var id in tiles) {
        var t = tiles[id], inf = infos[id], n = NODE_BY[id], st;
        if (inf.owned) st = 'owned';
        else if (inf.forkLocked && inf.visible) st = 'locked';
        else if (inf.visible) st = inf.canBuy ? 'buy' : 'near';
        else {
          var known = n.parents.every(function (p) { return FORKS[p] ? FORKS[p].sides.some(function (s) { return infos[s].visible; }) : infos[p].visible; });
          st = known ? 'fog' : 'hide';
        }
        t.btn.setAttribute('data-state', st);
        var iconName = st === 'fog' ? 'question' : st === 'hide' ? 'question' : st === 'locked' ? 'lock' : (NODE_ICON[id] || 'gear');
        setIcon(t.ic, iconName, 38);
        txt(t.nm, st === 'fog' ? '???' : st === 'hide' ? '' : n.name);
        txt(t.co, inf.owned ? '' : (st === 'fog' || st === 'hide') ? '' : String(n.cost));
        t.btn.disabled = st === 'hide';
        t.btn.setAttribute('aria-label', st === 'fog' || st === 'hide' ? 'Hidden upgrade' : n.name + ', ' + (inf.owned ? 'owned' : n.cost + ' Tokens'));
        flag(t.btn, 'afford', st === 'buy');
      }
      return infos;
    };
    return api;
  }

  function openNodeSheet(id, readOnly) {
    var n = NODE_BY[id], inf = Rules.nodeInfo(game, id);
    if (!inf.visible && !inf.owned) {
      openSheet({ title: '???', build: function (b) { b.appendChild(el('p', 'sp', 'An upgrade is hidden here, still a mystery. Buy the one before it to reveal it.')); }, buttons: [{ label: 'OK', kind: 'primary' }] });
      return;
    }
    var buttons = [];
    if (inf.owned) buttons.push({ label: 'Owned', kind: 'ghost', disabled: true });
    else if (inf.forkLocked && !readOnly) buttons.push({ label: 'Swap to this side (free)', kind: 'primary', fn: function () {
      var r = Rules.swapFork(game, n.fork, id); if (r.ok) { SFX.thunk(); sparks(id); } else SFX.error(); afterNode();
    } });
    else if (!readOnly) buttons.push({ label: 'Buy for ' + n.cost + ' Tokens', kind: 'primary', disabled: !inf.canBuy, fn: function () {
      var r = Rules.buyNode(game, id); if (r.ok) { SFX.thunk(); sparks(id); } else SFX.error(); afterNode();
    } });
    buttons.push({ label: 'Close', kind: 'ghost' });
    openSheet({
      title: n.name, cls: 'node-sheet',
      build: function (b) {
        var top = el('div', 'nsheet-top'); top.appendChild(iconEl(NODE_ICON[id] || 'gear', 64));
        var meta = el('div'); meta.appendChild(el('span', 'nsheet-branch', BRANCH[n.branch])); meta.appendChild(el('b', 'nsheet-cost', n.cost + ' Tokens')); top.appendChild(meta); b.appendChild(top);
        b.appendChild(el('p', 'sp big', n.text));
        if (n.fork) b.appendChild(el('p', 'sp note', 'A fork: buying this side locks the other. You can swap sides for free, any time.'));
        if (n.parents.length) b.appendChild(el('p', 'sp note', 'Needs: ' + n.parents.map(function (p) { return FORKS[p] ? FORKS[p].name + ' (either side)' : nodeName(p); }).join(', ')));
        if (n.anyNodes) b.appendChild(el('p', 'sp note', 'Needs any ' + n.anyNodes + ' upgrades in your Workshop.'));
        if (!inf.owned && inf.reason) b.appendChild(el('p', 'sp warn', inf.reason));
        if (!inf.owned && !inf.canBuy && game.meta.shovels < n.cost) b.appendChild(el('p', 'sp note', 'Gold Tokens come from cashing out.'));
      },
      buttons: buttons
    });
    if (n.fork) Rules.markTip(game, 'forkSeen');
  }
  function afterNode() { updateShedScreen(); updateShop(true); updateHud(); if (hooks.requestSave) hooks.requestSave(true); }
  function sparks(id) {
    var t = shedBoard && shedBoard.tiles[id]; if (!t) return;
    retrig(t.btn, 'thunk');
    var r = t.btn.getBoundingClientRect(), host = els.shed.getBoundingClientRect();
    for (var i = 0; i < 9; i++) {
      var s = el('i', 'spark'); s.style.left = (r.left - host.left + r.width / 2) + 'px'; s.style.top = (r.top - host.top + r.height * 0.7) + 'px';
      s.style.setProperty('--dx', (Math.random() * 90 - 45) + 'px'); s.style.setProperty('--dy', (-20 - Math.random() * 50) + 'px');
      els.shed.appendChild(s); (function (n) { setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 700); })(s);
    }
  }

  var shedTabBuilt = false, shedTabBoard = null;
  function buildShedTab() {
    var body = bodies.shed;
    if (!shedTabBuilt) {
      shedTabBuilt = true; body.textContent = '';
      body.appendChild(el('p', 'shed-note', 'Tap an upgrade to buy it with Gold Tokens. Upgrades are permanent and apply at once. Tokens come from cashing out.'));
      var open = el('button', 'btn ghost small shed-open', 'Open the big Workshop', { type: 'button' });
      open.addEventListener('click', function () { sfxClick(); showShed(); });
      body.appendChild(open);
      var host = el('div', 'pegboard compact'); body.appendChild(host);
      shedTabBoard = buildPegboard(host, false);
      Rules.markTip(game, 'shedVisit');
    }
    shedTabBoard.update();
  }
  function resetShedTab() { shedTabBuilt = false; shedTabBoard = null; if (bodies.shed) bodies.shed.textContent = ''; }

  // the optional full-size Workshop: an overlay, the game keeps running underneath
  function showShed() {
    if (!els.shed.hidden) return;
    els.shed.hidden = false; els.app.setAttribute('data-screen', 'shed');
    if (!shedBoard) shedBoard = buildPegboard(els.shedBoard, false);
    els.shed.scrollTop = 0;
    updateShedScreen();
    Rules.markTip(game, 'shedVisit');
    Rules.markTip(game, 'forkSeen');
    setTimeout(function () { els.shedClose.focus(); }, 30);
  }
  function hideShed() {
    if (els.shed.hidden) return;
    els.shed.hidden = true; els.app.setAttribute('data-screen', 'lawn'); shedBoard = null; els.shedBoard.textContent = '';
    updateShop(true);
  }
  function updateShedScreen() {
    if (!shedBoard) return;
    var infos = shedBoard.update(), m = game.meta, p = Rules.pathToKing(game);
    txt(els.shedShov, m.shovels);
    txt(els.pathLbl, 'BOSS UNLOCK ' + p.have + '/' + p.need);
    els.pathFill.style.width = p.have / p.need * 100 + '%';
    var stg = els.pathStages.children;                        // START · RUMOURS · KING VISITS: the first lights at once, the second after Royal Rumours, the third once King's Burrow is open
    for (var si_ = 0; si_ < stg.length; si_++) flag(stg[si_], 'on', p.have >= si_);
    var anyBuy = false, allDone = true; for (var id in infos) { if (infos[id].canBuy) anyBuy = true; if (!infos[id].owned && !infos[id].forkLocked) allDone = false; }
    txt(els.shedSub, allDone ? 'Workshop complete: Tokens still raise Reputation'
      : Rules.node(game, 'kingsBurrow') ? 'The Mole King now visits the board now and then. Beat him for a big payout.' : 'The Mole King can visit once you own King\'s Burrow (Boss unlock, below).');
  }

  /* ---------------------------------------------------------------- Cash Out confirm (the prestige; a short sheet, then the next run starts at once) */
  function confirmEnd() {
    var pv = Rules.endPreview(game), m = game.meta;
    openSheet({
      title: pv.canEnd ? 'Cash out?' : 'Not yet', cls: 'end-sheet',
      build: function (b) {
        if (!pv.canEnd) { b.appendChild(el('p', 'sp big', pv.why || 'You cannot cash out yet.')); return; }
        b.appendChild(el('p', 'sp big', 'You keep Tokens, the Workshop and Reputation. Your board resets and keeps running.'));
        var big = el('div', 'end-big'); big.appendChild(iconEl('shovel', 54));
        var bt = el('div'); bt.appendChild(el('b', 'end-n', '+' + U.num(pv.pending) + ' TOKENS')); bt.appendChild(el('span', 'end-t', 'total ' + U.num(pv.earned + pv.pending) + ' · Reputation ×' + pv.rep.toFixed(2) + ' → ×' + pv.repNext.toFixed(2)));
        big.appendChild(bt); b.appendChild(big);
        if (pv.pending <= 0) b.appendChild(el('p', 'sp warn', 'No new Tokens yet. Cashing out now only resets your upgrades.'));
        var two = el('div', 'keeplose');
        var keep = el('div', 'kl keep'), lose = el('div', 'kl lose');
        keep.appendChild(el('h3', null, 'You keep'));
        ['Gold Tokens', 'The Workshop', 'Reputation', 'Discovered tabs', 'Stats and settings'].forEach(function (s) { keep.appendChild(el('p', null, s)); });
        lose.appendChild(el('h3', null, 'You lose'));
        ['Cash', 'Every shop level', 'Mole Packs', 'Bots'].forEach(function (s) { lose.appendChild(el('p', null, s)); });
        two.appendChild(keep); two.appendChild(lose); b.appendChild(two);
        sheetRow(b, 'This run', U.fmt(pv.seasonCash) + ' in ' + U.fmtTime(pv.seasonTime));
        if (pv.cheapest && pv.cheapest.length) {
          var ch = el('p', 'sp note', 'First in the Workshop: ' + pv.cheapest.map(function (id) { return nodeName(id) + ' (' + NODE_BY[id].cost + ')'; }).join(' · '));
          b.appendChild(ch);
        }
        if (!m.firstSeasonDone) b.appendChild(el('p', 'sp king-note', 'Later, King\'s Burrow in the Workshop lets the Mole King visit the board. Beat him for a big cash payout.'));
        if (pv.glow) b.appendChild(el('p', 'sp good', 'Good timing: this adds ' + (m.firstSeasonDone ? '50%+ to' : 'a lot of') + ' your Tokens.'));
      },
      buttons: pv.canEnd ? [{ label: 'Not yet', kind: 'ghost' }, { label: 'Cash out', kind: 'primary', fn: function () { if (hooks.beginEnd) hooks.beginEnd(pv); } }]
                         : [{ label: 'OK', kind: 'primary' }]
    });
  }

  /* ---------------------------------------------------------------- other sheets */
  function showSettings() {
    var s = settings();
    openSheet({
      title: 'Settings', cls: 'settings-sheet',
      build: function (b) {
        function slider(label, key, apply) {
          var row = el('label', 'set-row'); row.appendChild(el('span', null, label));
          var inp = el('input', null, null, { type: 'range', min: '0', max: '1', step: '0.05', 'aria-label': label }); inp.value = s[key];
          inp.addEventListener('input', function () { s[key] = +inp.value; apply(); if (hooks.requestSave) hooks.requestSave(); });
          inp.addEventListener('change', function () { SFX.click(); });
          row.appendChild(inp); b.appendChild(row);
        }
        slider('Sound', 'sound', function () { SFX.setVolume(s.sound); });
        slider('Music', 'music', function () { SFX.setMusicVolume(s.music); });
        var segs = {};
        function syncSeg(key, val) {
          var o = segs[key]; if (!o) return; var bs = o.g.querySelectorAll('button');
          for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', String(o.opts[i][0] === val));
        }
        function seg(label, key, opts, onSet) {
          var row = el('div', 'set-row'); row.appendChild(el('span', null, label));
          var g = el('div', 'seg', null, { role: 'group', 'aria-label': label });
          opts.forEach(function (o) {
            var bt = el('button', null, o[1], { type: 'button', 'aria-pressed': String(s[key] === o[0]) });
            bt.addEventListener('click', function () {
              s[key] = o[0]; SFX.click(); var bs = g.querySelectorAll('button'); for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', String(bs[i] === bt));
              applySettings(); if (onSet) onSet(); if (hooks.requestSave) hooks.requestSave();
            });
            g.appendChild(bt);
          });
          segs[key] = { g: g, opts: opts }; row.appendChild(g); b.appendChild(row);
        }
        seg('Screen shake', 'shake', [[true, 'On'], [false, 'Off']]);
        seg('Floating numbers', 'numbers', [['all', 'All'], ['fewer', 'Fewer'], ['off', 'Off']]);
        seg('Coach tips', 'tips', [['on', 'On'], ['off', 'Off']]);
        seg('Reduce motion', 'reduceMotion', [[false, 'Off'], [true, 'On']]);
        var rr = el('div', 'set-row'); rr.appendChild(el('span', null, 'Show every tip again'));
        var rb = el('button', 'btn ghost small', 'Reset tips', { type: 'button' });
        rb.addEventListener('click', function () { game.meta.tipsSeen = {}; s.tips = 'on'; applySettings(); syncSeg('tips', 'on'); rb.textContent = 'Done'; SFX.click(); if (hooks.requestSave) hooks.requestSave(); });
        rr.appendChild(rb); b.appendChild(rr);
        var hr = el('div', 'set-row'); hr.appendChild(el('span', null, 'Stats and high scores'));
        var hb = el('button', 'btn ghost small', 'Open', { type: 'button' });
        hb.addEventListener('click', function () { SFX.click(); closeSheet(); setTimeout(showScores, 180); });
        hr.appendChild(hb); b.appendChild(hr);
        b.appendChild(el('p', 'sp note', 'Keys: 1234 QWER ASDF ZXCV tap the board (5TGB with the Big Board), Space is Thunder Clap, M mutes, ` or F2 opens the dev panel.'));
      },
      buttons: [{ label: 'Done', kind: 'primary' }]
    });
  }

  // HIGH SCORES sheet: lifetime stats, the Mole King, the best runs. Openable any time (HUD trophy or Settings). The game has no ending.
  function showScores() {
    var st = Rules.scores(game);
    openSheet({
      title: 'HIGH SCORES', cls: 'scores-sheet',
      build: function (card) {
        var ic = el('div', 'cr-ic'); ['gnome', 'king', 'shovel'].forEach(function (n) { ic.appendChild(iconEl(n, 44)); }); card.appendChild(ic);
        var grid = el('div', 'cr-stats');
        function stat(l, v, cls) { var d = el('div', 'cr-stat ' + (cls || '')); d.appendChild(el('b', null, v)); d.appendChild(el('span', null, l)); grid.appendChild(d); }
        stat('Play time', U.fmtTime(st.playTime)); stat('Runs', String(st.seasons)); stat('Gold Tokens', U.num(st.shovels));
        stat('Taps', U.num(st.taps)); stat('Crew swings', U.num(st.crewSwings)); stat('Crew whiffs', U.num(st.crewWhiffs), 'funny');
        stat('Goals reached', U.num(st.goalsReached) + (st.goalBonusPct ? ' (+' + st.goalBonusPct + '% mole value)' : '')); stat('Golden Moles caught', U.num(st.goldenCaught)); stat('Best income', U.fmtRate(st.bestRate)); stat('Fastest run', st.fastestSeason ? U.fmtTime(st.fastestSeason) : '-');
        stat('MOLE KING LV', String(st.kingLevel), 'king'); stat('King defeats', U.num(st.kingDefeats)); stat('King visits', U.num(st.kingVisits));
        stat('King, best time', st.kingBest ? U.fmtTime(st.kingBest) : '-'); stat('King, last payout', st.kingLastPayout ? U.fmt(st.kingLastPayout) : '-');
        card.appendChild(grid);
        if (st.crewWhiffs > 0) card.appendChild(el('p', 'cr-joke', 'Your bots whiffed ' + U.num(st.crewWhiffs) + ' times, and kept beeping.'));
        // HIGH SCORES: the best runs by cash earned, with the running run marked
        var hs = el('div', 'hs'); hs.appendChild(el('h3', null, 'BEST RUNS'));
        var rows = (st.seasonScores || []).map(function (r) { return { season: r.season, cash: r.cash, time: r.time, you: false }; });
        if (st.liveSeason) rows.push({ season: st.liveSeason.season, cash: st.liveSeason.cash, time: st.liveSeason.time, you: true });
        rows.sort(function (a, b) { return b.cash - a.cash; });
        var board = rows.slice(0, 5), youRow = rows.filter(function (r) { return r.you; })[0];
        if (youRow && board.indexOf(youRow) < 0) board.push(youRow);
        var ol = el('ol'), RANK = ['1ST', '2ND', '3RD', '4TH', '5TH'];
        board.forEach(function (r, i) {
          var li = el('li', r.you ? 'you' : '');
          li.appendChild(el('span', 'hs-r', i < 5 ? RANK[i] : '--')); li.appendChild(el('span', 'hs-s', 'RUN ' + r.season));
          li.appendChild(el('span', 'hs-c', U.fmt(r.cash))); li.appendChild(el('span', 'hs-t', U.fmtTime(r.time)));
          ol.appendChild(li);
        });
        if (!board.length) hs.appendChild(el('p', 'hs-empty', 'No scores yet.')); else hs.appendChild(ol);
        card.appendChild(hs);
        var bonked = el('div', 'cr-bonk'); bonked.appendChild(el('h3', null, 'MOLES BONKED'));
        var row = el('div', 'cr-bonk-row'), kos = st.kosByType || {};
        MOLE_ORDER.forEach(function (t) { if (kos[t]) { var d = el('div', 'cr-b'); d.appendChild(iconEl(t, 34)); d.appendChild(el('b', null, U.num(kos[t]))); d.title = MOLE_TYPES[t].name; row.appendChild(d); } });
        if (!row.childNodes.length) row.appendChild(el('p', 'hs-empty', 'None yet.'));
        bonked.appendChild(row); card.appendChild(bonked);
        card.appendChild(el('p', 'cr-fine', 'There is no ending: the Mole King keeps coming back and the runs keep going. Molehill Millionaire is a Nat20 Prototype Lab prototype. Art drawn in code on a canvas. Sounds and music are CC0 from OpenGameArt.org (Kenney, rubberduck, NenadSimic, cosmac, LordZintick).'));
      },
      buttons: [{ label: 'Back to the board', kind: 'primary' }]
    });
  }

  /* ---------------------------------------------------------------- events */
  function onEvents(list) {
    for (var q = 0; q < list.length; q++) {
      var e = list[q], c;
      switch (e.type) {
        case 'tip': tip(e.id); break;
        case 'discover': if (e.kind === 'tab') newTabs[e.id] = true; break;
        case 'milestone':
          c = cards[e.id];
          if (c) { c.ms.textContent = e.what === 'x2' ? '×2!' : e.what === 'bombs' ? 'Bombs!' : e.what; retrig(c.ms, 'show'); }
          if (e.what === 'x2') { banner('×2!', 'ms'); SFX.reveal(); } else if (e.what === 'bombs') toast('Bombs in disguise appear. Do not tap them!', 'bomb'); else toast('Crew accuracy ' + e.what, 'gnome');
          break;
        case 'buy': c = cards[e.id]; if (c) retrig(c.root, 'pop'); break;
        case 'goal':
          banner('GOAL! ' + e.label, 'ms'); SFX.reveal();
          toast(e.endless ? 'Goal reached: all mole value +' + Math.round(GOAL_ENDLESS.bonus * 100) + '%' : 'GOAL! ' + e.label + ' unlocked', 'star', 'good');
          retrig(els.goalBar, 'pulse'); break;
        case 'lure': if (e.bought) { toast('NEW! ' + MOLE_TYPES[e.id].name + ' Pack', e.id, 'new'); SFX.reveal(); } break;
        case 'endUnlocked': if (!game.meta.firstSeasonDone) toast('Cash out is unlocked!', 'shovel', 'good'); retrig(els.endBtn, 'pulse'); break;
        case 'endGlows': toast('Good time to cash out: +50% Tokens', 'shovel', 'good'); break;
        // FEVER, LUCKY BREAK, GOLD RUSH and CROWN BREAK are big pixel callouts on the canvas (render.js / FX.callout), not DOM banners
        case 'handDazed': toast('Your hammer is dazed! Do not tap bombs.', 'bomb', 'bad'); break;
        case 'golden': toast('Golden Mole! Only your hand can catch it.', 'golden', 'good'); break;
        case 'chip': retrig(els.chip, 'pulse'); break;
        case 'node': case 'swap': updateShedScreen(); updateShop(true); break;
        case 'cashOut': if (e.result && e.result.first) selectTab('shed'); break;     // the first time: the shop opens on the Workshop tab (no modal, no click) and a tip says what it is for
        case 'kingPhase':
          if (e.phase === 'warn') banner('WARNING! THE MOLE KING APPROACHES', 'king');
          else if (e.phase === 'arrive') banner('THE MOLE KING! LV ' + e.level, 'king');
          else if (e.phase === 'guard') toast('The Royal Guard arrives!', 'iron', 'bad');
          else if (e.phase === 'defeat') toast('The Mole King pays ' + U.fmt(e.payout) + '!', 'king', 'good');
          else if (e.phase === 'leave') toast('The Mole King slipped away', 'king');
          break;
      }
    }
  }

  /* ---------------------------------------------------------------- per-frame */
  function updateAll(force) { updateHud(); updateShop(force); }
  function update(real) {
    if (tipTimer > 0) { tipTimer -= real; if (tipTimer <= 0) hideTip(); }
    acc += real;
    if (acc < 0.1) return;
    acc = 0;
    updateHud();
    if (els.app.getAttribute('data-screen') === 'lawn') updateShop(false);
    else if (els.app.getAttribute('data-screen') === 'shed') { updateShedScreen(); updateShop(false); }
  }

  return {
    init: init, setGame: setGame, update: update, onEvents: onEvents, updateAll: updateAll,
    confirmEnd: confirmEnd,
    showShed: showShed, hideShed: hideShed, showSettings: showSettings, showScores: showScores,
    banner: banner, toast: toast, tip: tip, applySettings: applySettings, resetShedTab: resetShedTab,
    modalOpen: function () { return !!curSheet || els.app.getAttribute('data-screen') !== 'lawn'; },
    sheetOpen: function () { return !!curSheet; },
    selectTab: selectTab, setTall: setTall, iconEl: iconEl, el: el, openSheet: openSheet, closeSheet: closeSheet, elements: els,
    shownCash: function () { return shownCash; }, snapCash: function () { shownCash = game.run.cash; }
  };
})();
