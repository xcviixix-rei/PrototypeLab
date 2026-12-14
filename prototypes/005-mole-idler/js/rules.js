/* =====================================================================
   Molehill Millionaire: the whole rules engine. No DOM, no Math.random.
   Plain script (no modules): loads from file:// and runs in the browser,
   in a worker, and in macOS `jsc`. Needs js/data.js loaded first.

   -------------------------------------------------------------------
   RULES API  (globalThis.Rules)
   -------------------------------------------------------------------
   Lifecycle
     Rules.create(saved|null, {seed})  -> game      saved = {meta, run, rng} (from serialize)
     Rules.serialize(game)             -> {meta, run, rng}   (moles/gnomes are not saved)
     Rules.step(game, dt)              advance dt seconds; call with dt = TUNING.dt (0.05)
     Rules.drain(game)                 -> events[] (and empties the queue); call once per frame
     Rules.run(game, seconds, fn?)     fixed-step helper: steps in 0.05 s ticks, fn(game) after each tick
   Input
     Rules.tap(game, cell)             hand tap on a lawn cell -> {hit, ...} | false. Never misses.
     Rules.thunderClap(game)           -> bool      (Workshop node, 45 s cooldown)
     Rules.buy(game, id, count)        id = a line id ('hammer'...), 'smarts1..3' or 'lure:zippy'..;
                                       count = 1 | 10 | 'max' (max needs Buy Max). Buys up to count.
                                       -> {ok, bought, spent, reason}
     Rules.setLure(game, lureId, on)   on/off switch of an owned lure
     Rules.setAuto(game, key, on)      keys: 'lure','digger','all', or a crew line id (gnomes, crewPower,
                                       crewSpeed, crewAcc, fert)
     Rules.summonKing(game)            dev panel: the King arrives now (no cost) -> {ok, reason}
     Rules.kingInfo(game)              -> {unlocked, active, nextAt (run earnings that bring him), earned, togo, warn, level, defeats, visits, bestTime, nextHp, reward}
     Rules.cashOut(game)               the prestige: grant the pending Tokens, reset the run and start the next one AT ONCE (no pause, no screen)
                                       -> {ok, grant, shovelsTotal, repBefore, repAfter, cheapest[], run, ...}.  Rules.endSeason is the same function.
     Rules.newRun(game)                dev / sim: restart the run from the nodes owned now (no Tokens granted)
     Rules.buyNode(game, id)           any time; run-start nodes apply to the running run at once -> {ok, reason}
     Rules.swapFork(game, 'A'|'B'|'C', sideNodeId)   free, any time; effects apply at once (caps clamp, a bigger/smaller board is rebuilt)
     Rules.isIdle(game)                true after idle.after seconds without a hand hit (Break Room bonuses)
     Rules.markTip(game, id)           page-side tips ('shedVisit','forkSeen'): emits a tip once
     Rules.cheat(game, name, arg)      dev panel: cash, shovels, maxLines, lures, nodes, preset, golden, frenzy
     Rules.spawn(game, cell, typeId)   dev panel / tests: put a mole of any type into a dug hole
     Rules.preset(game, name)          own a Workshop preset (none, tier1, tier2, tier3, kingReady, full) without paying
   Read-only helpers for cards and screens
     Rules.derived(game)               hand damage, gnome damage/accuracy/swing, respawn, multipliers...
     Rules.preview(game, id, count)    -> {id,name,tab,level,max,shown,available,reason,count,price,afford,
                                           togo ($ still missing), before, after, text}   id also 'val:<type>' (a mole type's Value upgrade)
     Rules.goalInfo(game)              -> {index, at, label, unlocks[], endless, progress 0..1, togo, lifetime, bonus, bonusPct}   the next money goal (lifetime cash)
     Rules.bestValue(game)             -> value of your best owned mole type with its upgrades (a Golden Mole pays 30x this)
     Rules.cards(game, tab)            previews for every card of a tab, in order (lines, smarts, lures)
     Rules.nodeInfo(game, id)          -> {id,cost,owned,visible,fog,canBuy,reason,fork,forkLocked}
     Rules.nodes(game)                 -> nodeInfo for all 39 nodes; Rules.pathToKing(game) -> {have, need} (the two Workshop nodes that unlock his visits)
     Rules.shovelInfo(game)            -> {earned, pending, unspent, nextAt, rep, repNext, glow, canEnd, why}
     Rules.endPreview(game)            -> shovelInfo + {cheapest[] (3 node ids), seasonCash, seasonTime} for the cash-out confirm sheet (seasonCash/seasonTime = this run's)
     Rules.hitChance(game, gnomeIdx, cell)  -> 0..1 (gnomeIdx -1 = an average gnome)
     Rules.moneyMult(game)             -> current cash multiplier M (with Frenzy etc.)
     Rules.estimate(game)              -> live active/idle estimate (see sim.js for the real measurement)
     Rules.scores(game)                -> stats + HIGH SCORES for the HIGH SCORES sheet (no ending)
     Rules.node(game, id)              -> bool, owns a Workshop node
     Rules.fmtTime(seconds)            'm:ss'

   Render contract (read, never write)
     game.cols, game.rows              lawn grid; cell index = row * cols + col
     game.holes[i]   {cell,r,c,dug,king,timer, mole}   timer = s until the next mole (empty holes)
       hole.mole     {id,type,hp,maxHp,armor,eva,upLeft,age,rise(0..1),golden,shiny,gold,frozen,mark,
                      bomb,hurt,missed}   or null
     game.gnomes[i]  {i,state:'idle'|'swing'|'dazed', p (0..1 swing progress), target (cell|-1), outcome:
                      null|'hit'|'roll'|'late', gag (0..2), vet, pose: 'sit'|'paper'|'windup'|'hit'|'miss0'|
                      'miss1'|'miss2'|'late'|'return'|'dazed'|'dance', dazeLeft}
     game.king       null | {phase:'crown'|'rumble', time, crownHits, crownNeed, hp, maxHp, cells[], guard, level}
     game.run        (the current run: since the last cash out)  cash, seasonCash (= cash earned this run), seasonTime (= run clock), levels{}, lures{}, frenzy{meter,left}, luckyLeft,
                     goldRushLeft, coffeeLeft, freeze, clapCd, handDaze, kingWarn (s until he arrives once his earnings mark is crossed, -1 = not yet), crewIncome, income30
     game.meta       lifetimeCash, goals {reached, bonus}, shovelsEarned, shovels, nodes, forks, season (= the run number, 1 + cash outs), discovered, tipsSeen,
                     settings, king {defeats, visits, bestTime, lastPayout}, stats, firstSeasonDone (= has cashed out once)
     There are no Seasons and no 'between' phase: the game is one non-stop run; a cash out just starts the next run.
     game.live       readouts, refreshed once per second: {molesPerSec, caught, busy, escapes:{fast,missed,
                     armor} (per s), handShare, ratio, chip:'NEED MOLES'|'NEED CREW'|'BALANCED', income,
                     crewIncome, handIncome, supply, crewCap, chipFlips}

   Events (game.events, drained by Rules.drain). Every event has {type, t}:
     spawn{hole,mole,id,golden,shiny,gold}   goal{index,at,label,unlocks,endless}  hit{by:'hand'|'gnome',hole,mole,id,dmg,cash,crit,clank,ko,wide,
     gnome,king,clang,golden,hp}   ko{hole,mole,id,by,cash,gnome,golden}   escape{hole,mole,cause}
     whiff{kind:'late'|'roll',reason:'escaped'|'ko'|'jumped'|'gone'|'missed'|'frozen',gag,gnome,hole,mole}
     jump{from,to,mole}  babies{from,holes[]}  bomb{hole,by,gnome}  bombFizzle{hole}  golden{hole}
     goldenEscape{hole}  goldRush{on}  lucky{secs}  frenzy{on}  clap{}  dig{cell}  dirt{cell}
     handDazed{}  hired{index}  discover{kind:'card'|'tab'|'mole',id}  tip{id}  milestone{id,level,what}
     buy{id,count,level,spent}  lure{id,on}  node{id}  swap{fork,side}  chip{from,to}
     endUnlocked{} (cash out possible)  endGlows{} (a good time)  cashOut{result}  runStart{run}  board{} (the board was rebuilt: Big Board / Rich Board swap)
     kingPhase{phase:'warn'|'arrive'|'crown'|'rumble'|'guard'|'defeat'|'leave'}  (defeat: {time,payout,level,first,best}; leave = he despawned)
   ===================================================================== */
(function () {
  'use strict';

  var T = TUNING;
  var DT = T.dt;

  /* ---------- small helpers ---------- */
  // Reputation: +repPerShovel per Shovel ever earned up to repCap Shovels, then +repAfter each (keeps late runs from running away)
  function repFor(n) { var M = T.money, a = Math.min(n, M.repCap); return 1 + M.repPerShovel * a + M.repAfter * Math.max(0, n - M.repCap); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function rnd(g) {
    var a = (g.rng.s = (g.rng.s + 0x6D2B79F5) | 0);
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function rrange(g, a, b) { return a + (b - a) * rnd(g); }
  function deepCopy(o) { return JSON.parse(JSON.stringify(o)); }
  var OPEN = { tabs: 1, cards: 1, moles: 1, nodes: 1, tipsSeen: 1, kosByType: 1 };   // maps that grow with play
  function merge(dst, src, open) {                // fill dst with src values, keeping dst's shape
    if (!src) return dst;
    var k;
    if (open) { for (k in src) dst[k] = src[k]; return dst; }
    for (k in dst) {
      if (!(k in src)) continue;
      var a = dst[k], b = src[k];
      if (a && typeof a === 'object' && !Array.isArray(a)) { if (b && typeof b === 'object' && !Array.isArray(b)) merge(a, b, OPEN[k]); }   // a broken sub-object keeps the default
      else if (Array.isArray(a)) { if (Array.isArray(b)) dst[k] = b; }
      else dst[k] = b;
    }
    return dst;
  }
  function ev(g, type, data) {
    var e = data || {};
    e.type = type; e.t = g.t;
    var q = g.events;
    q.push(e);
    if (q.length > T.eventCap) q.splice(0, q.length - T.eventCap);
    return e;
  }
  function fmtTime(s) {
    s = Math.max(0, Math.floor(s));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }
  function has(g, id) { return !!g.meta.nodes[id]; }
  function hitPct(acc, eva) { return clamp(acc - eva, T.crew.hitMin, T.crew.hitMax) / 100; }

  /* ---------- money goals ---------- */
  var GOAL_FEATURE = {};                       // feature name -> index of the goal that turns it on
  for (var gfi = 0; gfi < GOALS.length; gfi++) if (GOALS[gfi].feature) GOAL_FEATURE[GOALS[gfi].feature] = gfi;
  function goalAt(i) { return i < GOALS.length ? GOALS[i].at : GOALS[GOALS.length - 1].at * Math.pow(GOAL_ENDLESS.step, i - GOALS.length + 1); }
  function featureOn(g, name) { return g.meta.goals.reached > GOAL_FEATURE[name]; }
  function goalInfo(g) {
    var G = g.meta.goals, i = G.reached, at = goalAt(i), life = g.meta.lifetimeCash, def = i < GOALS.length ? GOALS[i] : null;
    return { index: i, at: at, label: def ? def.label : 'MOLE VALUE +' + Math.round(GOAL_ENDLESS.bonus * 100) + '%', unlocks: def ? def.unlocks.slice() : [], endless: !def,
             progress: clamp(life / at, 0, 1), togo: Math.max(0, at - life), lifetime: life, bonus: G.bonus, bonusPct: Math.round(GOAL_ENDLESS.bonus * G.bonus * 100) };
  }
  // value of the best mole type you own (with its upgrades): what a Golden Mole is worth x30
  function valueOwned(g, t) {
    if (t === 'mole') return true;
    var lu = g.run.lures[t === 'baby' ? 'mama' : t];
    return !!(lu && lu.owned);
  }
  function bestValue(g) {
    var best = 0;
    for (var i = 0; i < VALUE_UP.order.length; i++) { var t = VALUE_UP.order[i]; if (valueOwned(g, t) && g.d.val[t] > best) best = g.d.val[t]; }
    return best;
  }
  function valuePrice(t, level) { return Math.ceil(VALUE_UP.base[t] * Math.pow(VALUE_UP.growth, level)); }

  /* ---------- new state ---------- */
  function newMeta() {
    var nodes = {};
    return {
      lifetimeCash: 0, shovelsEarned: 0, shovels: 0,
      nodes: nodes, forks: { A: null, B: null, C: null },
      season: 1,                       // the run number (1 + cash outs); internal name kept so saves load
      discovered: { tabs: { moles: true }, cards: {}, moles: { mole: true } },
      goals: { reached: 0, bonus: 0 },   // money goals reached (lifetime cash ladder) and endless goals reached (+5% all mole value each)
      tipsSeen: {},
      settings: { sound: 0.7, music: 0.5, shake: true, numbers: 'all', tips: 'on', reduceMotion: false },
      king: { defeats: 0, visits: 0, bestTime: 0, lastPayout: 0, markIdx: 0 },   // markIdx: how many earnings marks he has been through (the next one is firstMark x markStep^markIdx)
      stats: { taps: 0, handHits: 0, crewSwings: 0, crewWhiffs: 0, whiffsLate: 0, whiffsRoll: 0,
               kosByType: {}, goldenCaught: 0, bestRate: 0, fastestSeason: 0, playTime: 0, seasonsEnded: 0,
               bestSeasonCash: 0, seasonScores: [] },   // HI-SCORE: best Season cash, and the top 5 Seasons {season, cash, time}
      firstSeasonDone: false
    };
  }

  function freshRun(g) {
    var n = g.meta.nodes;
    var lures = {};
    for (var i = 0; i < LURES.length; i++) lures[LURES[i].id] = { owned: false, on: true };
    if (n.zippySeason) lures.zippy.owned = true;
    if (n.hardHatSeason) lures.hardhat.owned = true;
    return {
      cash: n.seedMoney ? T.startCashSeed : 0, seasonCash: 0, seasonTime: 0,
      levels: {
        hammer: 0, foreman: 0, drum: 0,
        gnomes: n.starterCrew ? T.crew.startNodeGnomes : 0,
        crewPower: 0, crewSpeed: 0, crewAcc: 0,
        smarts: n.smartStart ? 2 : 0,
        holes: n.preDug ? 5 : T.lawn.startHoles,
        bait: n.baitBucket ? 5 : 0, soil: 0, fert: 0,
        val_mole: 0, val_zippy: 0, val_hardhat: 0, val_piggy: 0, val_mama: 0, val_baby: 0, val_jumpy: 0, val_lucky: 0, val_ghost: 0, val_iron: 0   // per-type value upgrades
      },
      lures: lures,
      autoBuy: { lure: true, digger: true, all: true, crew: { gnomes: true, crewPower: true, crewSpeed: true, crewAcc: true, fert: true } },
      frenzy: { meter: n.frenzyStarter ? T.hand.frenzyStarterMeter : 0, left: 0, idle: false },   // idle: started by Long Nights, so its extra cash is the crew's
      crewIncome: 0, income30: 0,
      kingWarn: -1,                                // s until he arrives once this run's earnings crossed his mark (-1 = not yet)
      clapCd: 0, luckyLeft: 0, goldRushLeft: 0, coffeeLeft: 0, freeze: 0, handDaze: 0, sinceHand: 99   // sinceHand: seconds since the last hand hit (the one idle clock)
    };
  }

  /* ---------- derived stats ---------- */
  function msCount(level, list) { var c = 0; for (var i = 0; i < list.length; i++) if (level >= list[i]) c++; return c; }

  function holeCap(g) {
    if (has(g, 'richLawn')) return T.lawn.richLawnHoleCap;
    if (has(g, 'bigLawn')) return T.lawn.maxHoles + 4;
    return T.lawn.maxHoles;
  }
  function gnomeCap(g) {
    if (has(g, 'swarm')) return T.crew.swarmCap;
    if (has(g, 'elite')) return T.crew.eliteCap;
    return T.crew.gnomeCap;
  }
  function maxLevel(g, id) {
    if (id === 'gnomes') return gnomeCap(g);
    if (id === 'holes') return holeCap(g);
    if (id === 'crewSpeed') return T.crew.swingMaxLevels;
    var l = SHOP_LINES[id];
    return l && l.max ? l.max : 0;           // 0 = no cap
  }

  function derive(g, ov) {
    var L = g.run.levels, k, lv = {};
    for (k in L) lv[k] = L[k];
    if (ov) for (k in ov) lv[k] = ov[k];
    var n = g.meta.nodes;
    var d = {};
    d.levels = lv;
    d.cols = g.cols; d.rows = g.rows;
    // hand
    d.handDmg = (1 + lv.hammer) * Math.pow(2, msCount(lv.hammer, SHOP_LINES.hammer.ms)) *
      (n.gripTape ? T.hand.gripMult : 1) * (n.heavy ? T.hand.heavyMult : 1);
    d.handIgnoreArmor = !!n.heavy;
    d.foreman = lv.foreman * T.hand.foremanPerLevel;
    d.frenzyDur = T.hand.frenzyBase + lv.drum * T.hand.frenzyPerDrum;
    // crew
    d.gnomes = lv.gnomes;
    d.gnomeDmg = (1 + lv.crewPower) * Math.pow(2, msCount(lv.crewPower, SHOP_LINES.crewPower.ms)) *
      (n.elite ? T.crew.eliteDmg : n.swarm ? T.crew.swarmDmg : 1);
    var acc = (n.gnomeSchool ? T.crew.schoolAcc : T.crew.startAcc) + lv.crewAcc * T.crew.accPerLevel;
    for (var i = 0; i < T.crew.accBonusAt.length; i++) if (lv.gnomes >= T.crew.accBonusAt[i][0]) acc += T.crew.accBonusAt[i][1];
    d.gnomeAcc = acc + (n.elite ? T.crew.eliteAcc : 0);
    d.swing = Math.max(T.crew.swingMin, T.crew.swingStart * Math.pow(T.crew.swingMult, Math.min(lv.crewSpeed, T.crew.swingMaxLevels)));
    d.smarts = lv.smarts;
    // lawn
    d.holes = lv.holes;
    var delay = Math.max(T.respawn.min, T.respawn.base * Math.pow(T.respawn.baitMult, lv.bait));
    if (n.fertileGround) delay = Math.max(T.respawn.fertileFloor, delay * Math.max(0.2, 1 - T.respawn.fertilePerLevel * lv.fert));
    d.respawn = delay;
    d.upMult = 1 + 0.1 * lv.soil;
    d.fert = (1 + T.money.fertPerLevel * lv.fert) * Math.pow(2, msCount(lv.fert, SHOP_LINES.fert.ms));
    d.rep = repFor(g.meta.shovelsEarned);
    d.rich = n.richLawn ? T.money.richLawn : 1;
    d.goalMult = 1 + GOAL_ENDLESS.bonus * g.meta.goals.bonus;      // endless goals: +5% of all mole value each
    d.mBase = d.fert * d.rep * d.rich * d.goalMult;
    // what each mole type pays when knocked out (before the global multiplier d.mBase)
    d.val = {};
    for (var vi = 0; vi < VALUE_UP.order.length; vi++) {
      var vt = VALUE_UP.order[vi], vl = lv['val_' + vt] || 0;
      d.val[vt] = MOLE_TYPES[vt].value * (1 + VALUE_UP.per * vl) * Math.pow(2, msCount(vl, VALUE_UP.ms));
    }
    return d;
  }

  function recompute(g) {
    g.d = derive(g);
    // spawn pool
    var mix = [], tot = 0, rich = !!g.meta.nodes.richLawn;
    for (var i = 0; i < MOLE_ORDER.length; i++) {
      var mt = MOLE_TYPES[MOLE_ORDER[i]], w = 0;
      if (mt.id === 'mole') w = mt.w;
      else if (mt.bomb) w = featureOn(g, 'bombs') ? mt.w : 0;
      else if (mt.lure) {
        var lu = g.run.lures[mt.lure];
        if (lu && lu.owned && lu.on) w = mt.w;
      }
      if (w && rich && RICH_LAWN_WEIGHT_TYPES.indexOf(mt.id) >= 0) w *= 2;
      if (w) { mix.push({ t: mt, w: w }); tot += w; }
    }
    g.mix = mix; g.mixTotal = tot;
    // gnomes array
    var want = g.run.levels.gnomes, gs = g.gnomes;
    while (gs.length < want) {
      var idx = gs.length;
      gs.push({ i: idx, id: idx, state: 'idle', p: 0, t: 0, dur: 0, target: -1, th: null, tid: 0, outcome: null, gag: 0, vet: false,
                dazeLeft: 0, landed: false, twinDone: true, markBonus: false, pose: 'sit', fresh: true });
    }
    if (gs.length > want) gs.length = want;
    var guild = !!g.meta.nodes.gnomeGuild;
    for (var j = 0; j < gs.length; j++) gs[j].vet = guild && ((j + 1) % T.crew.vetEvery === 0);
  }

  /* ---------- lawn ---------- */
  function buildLawn(g, noRng) {
    var big = !!g.meta.nodes.bigLawn;
    g.cols = big ? T.lawn.bigLawnCols : T.lawn.cols; g.rows = T.lawn.rows;
    var holes = [], r, c, order = [];
    for (r = 0; r < g.rows; r++) for (c = 0; c < g.cols; c++) holes.push({ cell: r * g.cols + c, r: r, c: c, dug: false, king: false, timer: 99, mole: null, lastExit: null, order: -1 });
    for (var i = 0; i < T.lawn.order4.length; i++) order.push(T.lawn.order4[i][0] * g.cols + T.lawn.order4[i][1]);
    if (big) for (var j = 0; j < T.lawn.bigColOrder.length; j++) order.push(T.lawn.bigColOrder[j] * g.cols + 4);
    for (var k = 0; k < order.length; k++) holes[order[k]].order = k;
    g.holes = holes; g.holeOrder = order;
    syncHoles(g, noRng);
  }
  function syncHoles(g, noRng) {
    var n = g.run.levels.holes;
    for (var i = 0; i < g.holes.length; i++) {
      var h = g.holes[i], dug = h.order >= 0 && h.order < n;
      if (dug && !h.dug) h.timer = noRng ? T.respawn.firstSpawn[0] + 0.1 * h.order : g._fresh ? Infinity : rrange(g, T.respawn.firstSpawn[0], T.respawn.firstSpawn[1]);   // a run that has not ticked yet rolls all its first spawns together on its first step (so buying head-start nodes right after a cash out costs no extra rolls)
      h.dug = dug;
    }
  }
  function nextRespawn(g) {
    var d = g.d.respawn * rrange(g, T.respawn.jitter[0], T.respawn.jitter[1]);
    return g.king ? d * T.king.spawnDelayMult : d;
  }

  /* ---------- create / serialize ---------- */
  function create(saved, opts) {
    opts = opts || {};
    var g = { v: 1, t: 0, tick: 0, events: [], cum: { all: 0, hand: 0, crew: 0, golden: 0, foreman: 0, frzCrew: 0, tap: 0, king: 0 }, gnomes: [], holes: [], king: null, nextId: 1, d: null, mix: [], mixTotal: 0 };
    var seed = (opts.seed != null ? opts.seed : 12345) | 0;
    g.meta = newMeta();
    if (saved && saved.meta) {
      var s = deepCopy(saved);
      merge(g.meta, s.meta);
      g.rng = { s: (s.rng && s.rng.s != null && !opts.reseed) ? s.rng.s | 0 : seed };
      g.run = null;
      // a save made on the removed Workshop screen (phase 'between') starts a fresh run with the nodes it owns; any other save resumes
      if (s.run && !(s.meta && s.meta.phase === 'between')) { g.run = freshRun(g); merge(g.run, s.run); }
    } else {
      g.rng = { s: seed };
    }
    if (!g.run) g.run = freshRun(g);
    if (saved && saved.meta && !saved.meta.goals) checkGoals(g, true);          // a save from before money goals: it keeps every goal its lifetime cash already reached (silently)
    buildLawn(g, !!saved);
    recompute(g);
    initLive(g);
    // crew/hand income averages restore: fill the 30 s window with the saved crew income
    if (saved && saved.run) seedRing(g, g.run.crewIncome, g.run.income30);
    checkDisclosure(g);
    return g;
  }

  function serialize(g) {
    var out = deepCopy({ meta: g.meta, run: g.run, rng: { s: g.rng.s } });
    // The King fight itself is not saved: a reload mid-fight just sends him away (the next-visit timer, rolled when he arrived, stays).
    return out;
  }

  /* ---------- 30 s statistics ring ---------- */
  var RING_KEYS = ['total', 'crew', 'hand', 'spawned', 'ko', 'escFast', 'escMissed', 'escArmor', 'busy', 'gsec'];
  var RING_N = T.stats30.window;
  function initLive(g) {
    var ring = { n: 0, i: 0, a: {}, acc: {}, chip: null, pend: null, hold: 0, flips: 0 };
    for (var k = 0; k < RING_KEYS.length; k++) { ring.a[RING_KEYS[k]] = new Array(RING_N); ring.acc[RING_KEYS[k]] = 0; for (var j = 0; j < RING_N; j++) ring.a[RING_KEYS[k]][j] = 0; }
    g.ring = ring;
    g._sec = 0; g._autoT = 0; g._discT = 0; g.accHits = [];
    g.live = { molesPerSec: 0, caught: 1, busy: 0, escapes: { fast: 0, missed: 0, armor: 0 }, handShare: 0, ratio: 1,
               chip: 'NEED MOLES', income: 0, crewIncome: 0, handIncome: 0, supply: 0, crewCap: 0, chipFlips: 0 };
  }
  function seedRing(g, crewIncome, income30) {     // refill the 30 s window with the saved averages
    var r = g.ring, j;
    crewIncome = crewIncome || 0; income30 = income30 || 0;
    for (j = 0; j < RING_N; j++) { r.a.crew[j] = crewIncome; r.a.total[j] = income30; r.a.hand[j] = Math.max(0, income30 - crewIncome); }
    r.n = RING_N;
    g.run.crewIncome = crewIncome; g.run.income30 = income30;
  }
  function flushSecond(g) {
    var r = g.ring, i = r.i, k, key;
    for (k = 0; k < RING_KEYS.length; k++) { key = RING_KEYS[k]; r.a[key][i] = r.acc[key]; r.acc[key] = 0; }
    r.i = (i + 1) % RING_N;
    if (r.n < RING_N) r.n++;
    var sum = {}, n = r.n;
    for (k = 0; k < RING_KEYS.length; k++) { key = RING_KEYS[k]; var s = 0, arr = r.a[key]; for (var j = 0; j < RING_N; j++) s += arr[j]; sum[key] = s; }
    var lv = g.live;
    lv.income = sum.total / n; lv.crewIncome = sum.crew / n; lv.handIncome = sum.hand / n;
    g.run.income30 = lv.income;
    g.run.crewIncome = lv.crewIncome;
    if (lv.income > g.meta.stats.bestRate) g.meta.stats.bestRate = lv.income;
    lv.molesPerSec = sum.spawned / n;
    var done = sum.ko + sum.escFast + sum.escMissed + sum.escArmor;
    lv.caught = done < 3 ? 1 : sum.ko / done;
    lv.busy = sum.gsec > 0 ? sum.busy / sum.gsec : 0;
    lv.escapes.fast = sum.escFast / n; lv.escapes.missed = sum.escMissed / n; lv.escapes.armor = sum.escArmor / n;
    var tot = sum.total;
    lv.handShare = tot > 0 ? clamp(sum.hand / tot, 0, 1) : 0;
    lv.ratio = sum.crew > 0 ? Math.min(99, tot / sum.crew) : (tot > 0 ? 99 : 1);
    // supply / capacity (live estimate for the dev panel)
    var d = g.d, dug = 0; for (var h = 0; h < g.holes.length; h++) if (g.holes[h].dug) dug++;
    lv.supply = dug / (d.respawn + 0.6);
    lv.crewCap = d.gnomes / d.swing * hitPct(d.gnomeAcc, 15);
    // chip
    if (n >= T.stats30.minWindow) {
      var cand = (lv.caught >= T.stats30.caughtHigh && lv.busy < T.stats30.busyLow) ? 'NEED MOLES' : (lv.caught < T.stats30.caughtLow ? 'NEED CREW' : 'BALANCED');
      if (r.chip === null) { r.chip = cand; lv.chip = cand; ev(g, 'chip', { from: null, to: cand }); }
      else if (cand !== r.chip) {
        if (cand === r.pend) r.hold++; else { r.pend = cand; r.hold = 1; }
        if (r.hold >= T.stats30.chipHold) {
          ev(g, 'chip', { from: r.chip, to: cand });
          r.chip = cand; lv.chip = cand; r.flips++; lv.chipFlips = r.flips; r.pend = null; r.hold = 0;
          tip(g, 'chipChange');
        }
      } else { r.pend = null; r.hold = 0; }
    }
  }

  /* ---------- money ---------- */
  function payBase(g) {                      // everything but Frenzy (and Morning Coffee, which is hand-only: see coffeeMult)
    var r = g.run, m = g.d.mBase;
    if (r.luckyLeft > 0) m *= T.money.luckyBreakMult;
    return m;
  }
  function coffeeMult(g, src) { return src === 'hand' && g.run.coffeeLeft > 0 ? T.idle.coffeeMult : 1; }
  function moneyMult(g) { return payBase(g) * (g.run.frenzy.left > 0 ? T.money.frenzyMult : 1); }

  // src: 'hand' | 'crew' | 'golden' | 'foreman'.  raw = amount before Frenzy (frenzy factor fz applied here)
  function addCash(g, raw, src) {
    var fz = (g.run.frenzy.left > 0 && src !== 'golden') ? T.money.frenzyMult : 1;
    if (src === 'king') {                      // the Mole King's payout: real cash, but outside the income averages and the sim's shares
      g.run.cash += raw; g.run.seasonCash += raw; g.meta.lifetimeCash += raw; g.cum.king += raw; return raw;
    }
    var amt = raw * fz, a = g.ring.acc, cum = g.cum;
    g.run.cash += amt; g.run.seasonCash += amt; g.meta.lifetimeCash += amt;
    cum.all += amt;
    if (src === 'golden') { a.hand += amt; cum.hand += amt; cum.golden += amt; return amt; }   // not counted in income averages
    a.total += amt;
    if (src === 'crew' && g.run.frenzy.idle) { a.crew += amt; cum.crew += amt; }                  // a Long Nights Frenzy (filled without taps) is the crew's
    else if (src === 'crew') { a.crew += raw; a.hand += amt - raw; cum.crew += raw; cum.hand += amt - raw; cum.frzCrew += amt - raw; }   // Frenzy's extra on crew cash is the hand's doing
    else { a.hand += amt; cum.hand += amt; if (src === 'foreman') cum.foreman += amt; else cum.tap += amt; }
    return amt;
  }

  /* ---------- discovery / tips ---------- */
  function tip(g, id) {
    if (g.meta.tipsSeen[id]) return;
    g.meta.tipsSeen[id] = true;
    ev(g, 'tip', { id: id });
  }
  function discoverCard(g, id, tab, silent) {
    var D = g.meta.discovered;
    if (silent) { D.cards[id] = true; if (tab) D.tabs[tab] = true; return; }
    if (!D.cards[id]) {
      D.cards[id] = true; ev(g, 'discover', { kind: 'card', id: id });
      if (id === 'gnomes') tip(g, 'gnomeShown');
      else if (id === 'drum') tip(g, 'frenzyShown');
      else if (id === 'foreman') tip(g, 'foremanShown');
      else if (id === 'lure:zippy') tip(g, 'zippyShown');
      else if (id === 'bait' || id === 'holes') tip(g, 'lawnTab');
    }
    if (tab && !D.tabs[tab]) { D.tabs[tab] = true; ev(g, 'discover', { kind: 'tab', id: tab }); if (tab === 'lawn') tip(g, 'lawnTab'); }
  }
  function cardTab(id) { return id.indexOf('lure:') === 0 ? 'moles' : id.indexOf('smarts') === 0 ? 'crew' : SHOP_LINES[id].tab; }
  // Money goals: reaching one (lifetime cash) unlocks its cards and tab for good. silent = old save / load: no events.
  function checkGoals(g, silent) {
    var G = g.meta.goals, did = false;
    while (g.meta.lifetimeCash >= goalAt(G.reached)) {
      var i = G.reached, def = i < GOALS.length ? GOALS[i] : null;
      G.reached++; did = true;
      if (def) { for (var k = 0; k < def.unlocks.length; k++) discoverCard(g, def.unlocks[k], cardTab(def.unlocks[k]), silent); }
      else G.bonus++;
      if (!silent) ev(g, 'goal', { index: i, at: goalAt(i), label: def ? def.label : 'MOLE VALUE +' + Math.round(GOAL_ENDLESS.bonus * 100) + '%', unlocks: def ? def.unlocks.slice() : [], endless: !def, feature: def && def.feature || '' });
    }
    if (did) { recompute(g); if (g.d) g.d = derive(g); }
  }
  function checkDisclosure(g) {
    checkGoals(g, false);
    // first card affordable
    if (!g.meta.tipsSeen.firstCard && g.run.cash >= VALUE_UP.base.mole) tip(g, 'firstCard');
    // Cash out unlock / glow
    var si = shovelInfo(g);
    if (si.canEnd && !g._endUnlocked) { g._endUnlocked = true; ev(g, 'endUnlocked', {}); tip(g, 'endUnlocked'); if (!g.meta.discovered.tabs.shed) { g.meta.discovered.tabs.shed = true; ev(g, 'discover', { kind: 'tab', id: 'shed' }); } }
    if (si.glow && !g._endGlow) { g._endGlow = true; ev(g, 'endGlows', {}); tip(g, 'endGlows'); }
    if (!si.glow) g._endGlow = false;
  }

  /* ---------- Gold Tokens / Cash Out ---------- */
  function shovelsFor(life) { return Math.floor(Math.sqrt(life / T.shovel.per)); }
  function shovelInfo(g) {
    var m = g.meta, total = shovelsFor(m.lifetimeCash), pending = Math.max(0, total - m.shovelsEarned);
    var out = { earned: m.shovelsEarned, pending: pending, unspent: m.shovels, total: total,
                nextAt: T.shovel.per * (total + 1) * (total + 1), rep: repFor(m.shovelsEarned),
                repNext: repFor(m.shovelsEarned + pending), glow: false, canEnd: true, why: '' };
    if (!m.firstSeasonDone && g.run.seasonCash < T.shovel.firstUnlockCash) { out.canEnd = false; out.why = 'You can cash out for the first time at ' + '$' + String(T.shovel.firstUnlockCash).replace(/\B(?=(\d{3})+$)/g, ','); }
    out.glow = out.canEnd && (m.firstSeasonDone ? (pending >= T.shovel.glow * Math.max(1, m.shovelsEarned) && pending > 0) : pending >= T.shovel.glowFirst);
    return out;
  }
  // numbers for the cash-out confirm sheet
  function endPreview(g) {
    var si = shovelInfo(g);
    return { canEnd: si.canEnd, why: si.why, glow: si.glow, pending: si.pending, total: si.total, earned: si.earned, nextAt: si.nextAt,
             rep: si.rep, repNext: si.repNext, cheapest: cheapestNodes(g, 3), seasonCash: g.run.seasonCash, seasonTime: g.run.seasonTime };
  }
  function cheapestNodes(g, count) {
    var out = [], all = NODES.slice();
    all.sort(function (a, b) { return a.cost - b.cost; });
    for (var i = 0; i < all.length && out.length < count; i++) { var inf = nodeInfo(g, all[i].id); if (!inf.owned && inf.visible) out.push(all[i].id); }
    return out;
  }
  // CASH OUT: grant the pending Tokens, reset the run and start the next one at once. No pause, no screen: the Workshop
  // (buyable any time) is where the new Tokens go. The run resets with the nodes owned right now; nodes bought after it apply at once (applyNodeBought).
  function cashOut(g) {
    var si = shovelInfo(g);
    if (!si.canEnd) return { ok: false, reason: si.why };
    var m = g.meta, r = g.run, repBefore = si.rep, first = !m.firstSeasonDone;
    m.shovelsEarned += si.pending; m.shovels += si.pending;
    var stats = m.stats;
    if (!stats.fastestSeason || r.seasonTime < stats.fastestSeason) stats.fastestSeason = r.seasonTime;
    stats.seasonsEnded++;
    if (r.seasonCash > (stats.bestSeasonCash || 0)) stats.bestSeasonCash = r.seasonCash;   // arcade HI-SCORE = best run cash (display only, no balance effect)
    stats.seasonScores = (stats.seasonScores || []).concat([{ season: m.season, cash: r.seasonCash, time: r.seasonTime }]).sort(function (a, b) { return b.cash - a.cash; }).slice(0, 5);   // the best 5 runs: { run number, cash, time }
    var res = { ok: true, grant: si.pending, shovelsTotal: m.shovelsEarned, unspent: m.shovels, repBefore: repBefore,
                repAfter: repFor(m.shovelsEarned), endedSeason: m.season, endedRun: m.season, seasonCash: r.seasonCash,
                seasonTime: r.seasonTime, lifetimeCash: m.lifetimeCash, cheapest: cheapestNodes(g, 3), first: first };
    m.firstSeasonDone = true;
    m.season++;
    g.king = null;
    startRun(g);
    res.run = m.season;
    ev(g, 'cashOut', { result: res });
    if (first) tip(g, 'firstCashOut');
    return res;
  }
  function clearLawn(g) {
    for (var i = 0; i < g.holes.length; i++) { g.holes[i].mole = null; g.holes[i].king = false; }
    g.gnomes.length = 0;
  }
  // a fresh run from the nodes owned right now (also what a loaded old save from the removed Workshop screen starts with)
  function startRun(g) {
    g.run = freshRun(g);
    g.king = null;
    g.gnomes.length = 0;
    g._fresh = true;
    buildLawn(g);
    recompute(g);
    initLive(g);
    g._endUnlocked = false; g._endGlow = false; g._kingWarned = false;
    for (var i = 0; i < LURES.length; i++) if (g.run.lures[LURES[i].id].owned) g.meta.discovered.moles[LURES[i].type] = true;
    checkDisclosure(g);
    ev(g, 'runStart', { run: g.meta.season });
  }

  /* ---------- Workshop (the permanent tree, buyable any time) ---------- */
  var NODE_BY_ID = {};
  for (var ni = 0; ni < NODES.length; ni++) NODE_BY_ID[NODES[ni].id] = NODES[ni];
  function ownedCount(g) { var c = 0; for (var k in g.meta.nodes) if (g.meta.nodes[k]) c++; return c; }
  function parentOwned(g, p) {
    if (FORKS[p]) return !!(g.meta.nodes[FORKS[p].sides[0]] || g.meta.nodes[FORKS[p].sides[1]]);
    return !!g.meta.nodes[p];
  }
  function nodeInfo(g, id) {
    var n = NODE_BY_ID[id];
    if (!n) return null;
    var owned = !!g.meta.nodes[id], okP = true, i;
    for (i = 0; i < n.parents.length; i++) if (!parentOwned(g, n.parents[i])) okP = false;
    var anyOk = !n.anyNodes || ownedCount(g) >= n.anyNodes;
    var forkLocked = false;
    if (n.fork) { var sides = FORKS[n.fork].sides; for (i = 0; i < 2; i++) if (sides[i] !== id && g.meta.nodes[sides[i]]) forkLocked = true; }
    var out = { id: id, cost: n.cost, owned: owned, visible: okP || owned, fog: false, fork: n.fork || null, forkLocked: forkLocked,
                canBuy: false, reason: '', anyNeed: n.anyNodes || 0 };
    // fog: shown as "?" when the parent is owned but this node's own parents (all) are not: visible = parents owned
    out.fog = !out.visible;
    if (owned) out.reason = 'owned';
    else if (!okP) out.reason = 'Locked: buy the node before it first';
    else if (!anyOk) out.reason = 'Needs any ' + n.anyNodes + ' nodes (you have ' + ownedCount(g) + ')';
    else if (forkLocked) out.reason = 'The other side of the fork is owned (swap for free)';
    else if (g.meta.shovels < n.cost) out.reason = 'Needs ' + n.cost + ' Tokens';
    else out.canBuy = true;
    return out;
  }
  // The run-start nodes also apply to the run in progress, so a node bought mid-run does what it would have done at the start of the run.
  function applyNodeBought(g, id) {
    var r = g.run, L = r.levels, n = g.meta.nodes, i;
    if (id === 'kingsBurrow') { tip(g, 'kingBurrow'); }
    if (id === 'seedMoney') r.cash += T.startCashSeed;                                     // a gift, not earned cash
    if (id === 'starterCrew') L.gnomes = Math.max(L.gnomes, T.crew.startNodeGnomes);
    if (id === 'preDug') L.holes = Math.max(L.holes, 5);
    if (id === 'baitBucket') L.bait = Math.max(L.bait, 5);
    if (id === 'smartStart') L.smarts = Math.max(L.smarts, 2);
    if (id === 'zippySeason') r.lures.zippy.owned = true;
    if (id === 'hardHatSeason') r.lures.hardhat.owned = true;
    if (id === 'frenzyStarter' && r.frenzy.left <= 0) r.frenzy.meter = Math.max(r.frenzy.meter, T.hand.frenzyStarterMeter);
    for (i = 0; i < LURES.length; i++) if (r.lures[LURES[i].id].owned) g.meta.discovered.moles[LURES[i].type] = true;
    settleBoard(g);
  }
  // after any node change: caps may have moved (Rich Board 12 holes, Elite 15 bots, Big Board 5 columns), so clamp the levels and rebuild a board whose shape changed
  function settleBoard(g) {
    var L = g.run.levels, cols = g.cols;
    if (L.holes > holeCap(g)) L.holes = holeCap(g);
    if (L.gnomes > gnomeCap(g)) L.gnomes = gnomeCap(g);
    var wantCols = has(g, 'bigLawn') ? T.lawn.bigLawnCols : T.lawn.cols;
    if (wantCols !== cols) {                                  // a different board: his visit ends, moles clear, the dug holes carry over
      if (g.king) kingLeave(g);
      buildLawn(g);
      g._kingWarned = false;
      ev(g, 'board', {});
    }
    recompute(g); syncHoles(g); checkDisclosure(g);
  }
  function buyNode(g, id) {
    var inf = nodeInfo(g, id);
    if (!inf) return { ok: false, reason: 'Unknown node' };
    if (!inf.canBuy) return { ok: false, reason: inf.reason };
    g.meta.shovels -= inf.cost;
    g.meta.nodes[id] = true;
    var n = NODE_BY_ID[id];
    if (n.fork) g.meta.forks[n.fork] = id;
    applyNodeBought(g, id);
    ev(g, 'node', { id: id });
    return { ok: true, cost: inf.cost };
  }
  function swapFork(g, fork, side) {
    var F = FORKS[fork];
    if (!F || F.sides.indexOf(side) < 0) return { ok: false, reason: 'Bad fork' };
    var cur = g.meta.forks[fork];
    if (!cur) return { ok: false, reason: 'Buy a side first' };
    if (cur === side) return { ok: true };
    // children of the old side (Thunder Clap etc.) depend on the fork id, not the side, so nothing breaks
    g.meta.nodes[cur] = false; delete g.meta.nodes[cur];
    g.meta.nodes[side] = true; g.meta.forks[fork] = side;
    settleBoard(g);
    ev(g, 'swap', { fork: fork, side: side });
    return { ok: true };
  }
  function pathToKing(g) { return { have: (has(g, 'royalRumours') ? 1 : 0) + (has(g, 'kingsBurrow') ? 1 : 0), need: 2 }; }

  /* ---------- shop ---------- */
  function linePrice(g, id, level) {
    if (id.indexOf('val:') === 0) return valuePrice(id.slice(4), level);
    if (id === 'holes') {
      var i = level - T.lawn.startHoles;
      return i < DIG_PRICES.length ? DIG_PRICES[i] : BIG_LAWN_PRICES[Math.min(BIG_LAWN_PRICES.length - 1, level - T.lawn.maxHoles)];
    }
    var l = SHOP_LINES[id];
    return Math.ceil(l.base * Math.pow(l.growth, level));
  }
  function lurePrice(g, lure) { return Math.ceil(lure.price * (has(g, 'hardHatSeason') ? T.lureDiscount : 1)); }
  var LURE_BY_ID = {};
  for (var li = 0; li < LURES.length; li++) LURE_BY_ID[LURES[li].id] = LURES[li];
  var SMARTS_BY_ID = {};
  for (var si0 = 0; si0 < SMARTS.length; si0++) SMARTS_BY_ID[SMARTS[si0].id] = SMARTS[si0];

  function isShown(g, id) { return id.indexOf('val:') === 0 ? valueOwned(g, id.slice(4)) : !!g.meta.discovered.cards[id]; }
  function lvKey(id) { return id.indexOf('val:') === 0 ? 'val_' + id.slice(4) : id; }   // run.levels key of a line
  function money(x) { var r = Math.round(x * 100) / 100; return '$' + String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  // describes the effect of a line at a level (used for before -> after)
  function describe(g, id, level) {
    var ov = {}; ov[lvKey(id)] = level;
    var d = derive(g, ov);
    if (id.indexOf('val:') === 0) return 'Pays ' + money(d.val[id.slice(4)]);
    switch (id) {
      case 'hammer': return 'Hand damage ' + Math.round(d.handDmg * 100) / 100;
      case 'foreman': return '+' + Math.round(d.foreman * 100) + '% of crew income per tap';
      case 'drum': return 'Fever lasts ' + d.frenzyDur + ' s';
      case 'gnomes': return d.gnomes + ' bot' + (d.gnomes === 1 ? '' : 's');
      case 'crewPower': return 'Bot damage ' + Math.round(d.gnomeDmg * 100) / 100;
      case 'crewSpeed': return 'Swing ' + d.swing.toFixed(2) + ' s';
      case 'crewAcc': return 'Accuracy ' + d.gnomeAcc + ' (Zippy hit ' + Math.round(hitPct(d.gnomeAcc, 25) * 100) + '%)';
      case 'holes': return d.holes + ' holes';
      case 'bait': return 'Respawn ' + d.respawn.toFixed(2) + ' s';
      case 'fert': return 'Mole cash x' + d.fert.toFixed(1);
      case 'soil': return 'Moles stay up x' + d.upMult.toFixed(1);
    }
    return '';
  }

  function preview(g, id, count) {
    count = count || 1;
    var out = { id: id, name: '', tab: '', level: 0, max: 0, shown: false, available: false, reason: '', count: 0,
                price: 0, afford: false, togo: 0, before: '', after: '', text: '' };
    var cash = g.run.cash, i, lv, price, n, tot;
    if (id.indexOf('lure:') === 0) {
      var lu = LURE_BY_ID[id.slice(5)]; if (!lu) return out;
      var st = g.run.lures[lu.id], mt = MOLE_TYPES[lu.type];
      out.name = mt.name + ' Pack'; out.tab = 'moles'; out.shown = isShown(g, id); out.level = st.owned ? 1 : 0; out.max = 1;
      out.price = lurePrice(g, lu); out.count = st.owned ? 0 : 1; out.afford = cash >= out.price && !st.owned;
      out.available = !st.owned && (!lu.needs || has(g, lu.needs));
      out.reason = st.owned ? 'owned' : (lu.needs && !has(g, lu.needs) ? 'Needs the ' + NODE_BY_ID[lu.needs].name + ' node' : '');
      out.togo = out.afford ? 0 : Math.max(0, out.price - cash); out.on = st.on;
      out.text = 'HP ' + mt.hp + ', armor ' + mt.armor + ', evasion ' + mt.eva + '%, up ' + mt.up + ' s';
      return out;
    }
    if (SMARTS_BY_ID[id]) {
      var sm = SMARTS_BY_ID[id];
      out.name = 'Smarts ' + ['', 'I', 'II', 'III'][sm.level] + ': ' + sm.name; out.tab = 'crew'; out.shown = isShown(g, id);
      out.level = g.run.levels.smarts >= sm.level ? 1 : 0; out.max = 1; out.price = sm.price; out.count = out.level ? 0 : 1;
      out.available = !out.level && g.run.levels.smarts === sm.level - 1;
      out.reason = out.level ? 'owned' : (out.available ? '' : 'Needs Smarts ' + ['', '', 'I', 'II'][sm.level]);
      out.afford = out.available && cash >= sm.price; out.togo = out.afford ? 0 : Math.max(0, sm.price - cash); out.text = sm.text;
      return out;
    }
    var isVal = id.indexOf('val:') === 0;
    var line = isVal ? (MOLE_TYPES[id.slice(4)] ? { name: MOLE_TYPES[id.slice(4)].name + ' Value', tab: 'moles' } : null) : SHOP_LINES[id]; if (!line) return out;
    lv = g.run.levels[lvKey(id)] || 0; var mx = isVal ? 0 : maxLevel(g, id);
    out.name = line.name; out.tab = line.tab; out.level = lv; out.max = mx; out.shown = isShown(g, id);
    if (mx && lv >= mx) { out.reason = 'max'; out.before = describe(g, id, lv); out.after = out.before; return out; }
    out.available = true;
    var cap = (count === 'max') ? 9999 : count;
    n = 0; tot = 0; var c = cash;
    for (i = 0; i < cap; i++) {
      if (mx && lv + i >= mx) break;
      price = linePrice(g, id, lv + i);
      if (cap > 1 && c < price) break;
      c -= price; tot += price; n++;
    }
    if (n === 0) { n = 1; tot = linePrice(g, id, lv); }
    out.count = n; out.price = tot; out.afford = cash >= tot;
    out.togo = out.afford ? 0 : Math.max(0, tot - cash);
    out.before = describe(g, id, lv); out.after = describe(g, id, lv + n);
    return out;
  }

  // Moles tab order: each Mole Pack, then its Value upgrade (the plain Mole's Value card first)
  var MOLE_CARD_ORDER = ['val:mole'];
  (function () { for (var i = 0; i < LURES.length; i++) { MOLE_CARD_ORDER.push('lure:' + LURES[i].id); MOLE_CARD_ORDER.push('val:' + LURES[i].type); if (LURES[i].type === 'mama') MOLE_CARD_ORDER.push('val:baby'); } })();
  function cards(g, tab) {
    var out = [], i;
    if (tab === 'moles') {
      for (i = 0; i < MOLE_CARD_ORDER.length; i++) out.push(preview(g, MOLE_CARD_ORDER[i], 1));
      return out;
    }
    for (i = 0; i < SHOP_LINE_ORDER.length; i++) if (SHOP_LINES[SHOP_LINE_ORDER[i]].tab === tab) out.push(preview(g, SHOP_LINE_ORDER[i], 1));
    if (tab === 'crew') for (i = 0; i < SMARTS.length; i++) out.push(preview(g, SMARTS[i].id));
    return out;
  }

  function afterBuy(g, id) {
    recompute(g);
    syncHoles(g);
    checkDisclosure(g);
  }

  function buyLine(g, id, count) {
    var isVal = id.indexOf('val:') === 0, key = lvKey(id);
    var line = isVal ? { ms: VALUE_UP.ms } : SHOP_LINES[id];
    var lv = g.run.levels[key] || 0, mx = isVal ? 0 : maxLevel(g, id), bought = 0, spent = 0;
    var want = (count === 'max') ? 9999 : count;
    if (count === 'max' && !has(g, 'buyMax')) return { ok: false, reason: 'Buy Max is a Workshop node' };
    while (bought < want) {
      if (mx && lv >= mx) break;
      var p = linePrice(g, id, lv);
      if (g.run.cash < p) break;
      g.run.cash -= p; spent += p; lv++; bought++;
      g.run.levels[key] = lv;
      if (id === 'holes') { var cell = g.holeOrder[lv - 1]; ev(g, 'dig', { cell: cell }); }
      if (id === 'gnomes') ev(g, 'hired', { index: lv - 1 });
      if (line.ms && line.ms.indexOf(lv) >= 0) ev(g, 'milestone', { id: id, level: lv, what: 'x2' });
      if (id === 'gnomes' && (lv === 10 || lv === 20)) ev(g, 'milestone', { id: id, level: lv, what: '+10 accuracy' });
      if (id === 'holes' || id === 'gnomes') { syncHoles(g); }
    }
    if (!bought) return { ok: false, reason: (mx && lv >= mx) ? 'max' : 'Not enough cash' };
    afterBuy(g, id);
    ev(g, 'buy', { id: id, count: bought, level: g.run.levels[key], spent: spent });
    return { ok: true, bought: bought, spent: spent };
  }

  function buy(g, id, count) {
    count = count || 1;
    if (id.indexOf('lure:') === 0) {
      var lu = LURE_BY_ID[id.slice(5)];
      if (!lu) return { ok: false, reason: 'Unknown Mole Pack' };
      var st = g.run.lures[lu.id];
      if (!isShown(g, id)) return { ok: false, reason: 'Not discovered yet' };
      if (st.owned) return { ok: false, reason: 'owned' };
      if (lu.needs && !has(g, lu.needs)) return { ok: false, reason: 'Needs the ' + NODE_BY_ID[lu.needs].name + ' node' };
      var p = lurePrice(g, lu);
      if (g.run.cash < p) return { ok: false, reason: 'Not enough cash' };
      g.run.cash -= p; st.owned = true; st.on = true;
      g.meta.discovered.moles[lu.type] = true;
      if (lu.id === 'hardhat') tip(g, 'hardHatBought');
      afterBuy(g, id);
      ev(g, 'buy', { id: id, count: 1, level: 1, spent: p });
      ev(g, 'lure', { id: lu.id, on: true, bought: true });
      return { ok: true, bought: 1, spent: p };
    }
    if (SMARTS_BY_ID[id]) {
      var sm = SMARTS_BY_ID[id];
      if (!isShown(g, id)) return { ok: false, reason: 'Not discovered yet' };
      if (g.run.levels.smarts !== sm.level - 1) return { ok: false, reason: 'Buy the level before it first' };
      if (g.run.cash < sm.price) return { ok: false, reason: 'Not enough cash' };
      g.run.cash -= sm.price; g.run.levels.smarts = sm.level;
      afterBuy(g, id);
      ev(g, 'buy', { id: id, count: 1, level: sm.level, spent: sm.price });
      return { ok: true, bought: 1, spent: sm.price };
    }
    if (!SHOP_LINES[id] && !(id.indexOf('val:') === 0 && VALUE_UP.base[id.slice(4)])) return { ok: false, reason: 'Unknown item' };
    if (!isShown(g, id)) return { ok: false, reason: 'Not discovered yet' };
    return buyLine(g, id, count);
  }
  function setLure(g, id, on) {
    var st = g.run.lures[id]; if (!st || !st.owned) return false;
    st.on = !!on; recompute(g); ev(g, 'lure', { id: id, on: st.on });
    return true;
  }
  function setAuto(g, key, on) {
    var a = g.run.autoBuy;
    if (key in a && typeof a[key] === 'boolean') a[key] = !!on;
    else if (key in a.crew) a.crew[key] = !!on;
  }

  function autoBuyTick(g) {
    var n = g.meta.nodes, a = g.run.autoBuy, r = g.run, i, id, p, lim, cash = r.cash;
    if (!n.autoLure) return;
    if (a.lure || n.autopilot) {
      for (i = 0; i < LURES.length; i++) {
        var lu = LURES[i], st = r.lures[lu.id];
        if (st.owned || !isShown(g, 'lure:' + lu.id) || (lu.needs && !has(g, lu.needs))) continue;
        if (r.cash >= lurePrice(g, lu)) buy(g, 'lure:' + lu.id);
      }
    }
    var f = T.auto.fraction;
    function tryLine(lid) {
      if (!isShown(g, lid)) return;
      var mx = lid.indexOf('val:') === 0 ? 0 : maxLevel(g, lid), lv = r.levels[lvKey(lid)];
      if (mx && lv >= mx) return;
      if (linePrice(g, lid, lv) <= r.cash * f) buyLine(g, lid, 1);
    }
    if (n.autoDigger && a.digger) { tryLine('holes'); tryLine('bait'); }
    if (n.crewManager) {
      var cl = ['gnomes', 'crewPower', 'crewSpeed', 'crewAcc', 'fert'];
      for (i = 0; i < cl.length; i++) if (a.crew[cl[i]]) tryLine(cl[i]);
    }
    if (n.autopilot && a.all) {
      var al = ['hammer', 'foreman', 'drum', 'gnomes', 'crewPower', 'crewSpeed', 'crewAcc', 'holes', 'bait', 'fert', 'soil'];
      for (i = 0; i < al.length; i++) tryLine(al[i]);
      for (i = 0; i < VALUE_UP.order.length; i++) tryLine('val:' + VALUE_UP.order[i]);
      for (i = 0; i < SMARTS.length; i++) {
        var sm = SMARTS[i];
        if (r.levels.smarts === sm.level - 1 && isShown(g, sm.id) && sm.price <= r.cash * f) buy(g, sm.id);
      }
    }
  }

  /* ---------- moles ---------- */
  function newMole(g, tid, hole, o) {
    var mt = MOLE_TYPES[tid], up = mt.up * g.d.upMult;
    var m = { id: g.nextId++, type: tid, hole: hole.cell, hp: mt.hp, maxHp: mt.hp, armor: mt.armor, eva: mt.eva,
              upLeft: up, age: 0, rise: 0, mult: 1, golden: false, shiny: false, gold: false, frozen: false, mark: 0,
              bomb: !!mt.bomb, hurt: false, missed: false, claim: 0 };
    if (o) for (var k in o) m[k] = o[k];
    return m;
  }
  function pickType(g) {
    var x = rnd(g) * g.mixTotal, mix = g.mix;
    for (var i = 0; i < mix.length; i++) { x -= mix[i].w; if (x < 0) return mix[i].t.id; }
    return 'mole';
  }
  function placeMole(g, hole, m) {
    hole.mole = m;
    if (!m.bomb && !m.golden) g.ring.acc.spawned++;
    var D = g.meta.discovered.moles;
    if (!D[m.type]) { D[m.type] = true; ev(g, 'discover', { kind: 'mole', id: m.type }); }
    ev(g, 'spawn', { hole: hole.cell, mole: m.type, id: m.id, golden: m.golden, shiny: m.shiny, gold: m.gold });
    if (m.bomb) tip(g, 'firstBomb');
    else if (!g.meta.tipsSeen.firstMole) tip(g, 'firstMole');
  }
  // a normal spawn can be Golden once the Golden Moles goal is reached: a small chance, no timer
  function spawnGolden(g, hole) {
    var eye = g.meta.nodes.goldenEye;
    var m = newMole(g, 'golden', hole, { golden: true, upLeft: eye ? T.golden.upEye : T.golden.up });
    placeMole(g, hole, m);
    ev(g, 'golden', { hole: hole.cell });
    tip(g, 'firstGolden');
  }
  function spawnNormal(g, hole) {
    if (featureOn(g, 'golden') && rnd(g) < (g.meta.nodes.goldenEye ? T.golden.chanceEye : T.golden.chance)) { spawnGolden(g, hole); return; }
    var tid = pickType(g), o = null;
    var n = g.meta.nodes;
    var shiny = n.shinyMoles && tid !== 'bomb' && rnd(g) < T.shiny.chance;
    var m = newMole(g, tid, hole);
    if (shiny) { m.shiny = true; m.mult *= T.money.shinyMult; m.eva += T.shiny.evaBonus; }
    if (g.run.goldRushLeft > 0 && !m.bomb) { m.gold = true; m.mult *= T.money.goldRushMult; }
    placeMole(g, hole, m);
  }
  function removeMole(g, hole, reason) {
    var m = hole.mole;
    hole.mole = null;
    hole.timer = nextRespawn(g);
    hole.lastExit = { id: m.id, reason: reason };
    return m;
  }
  function emptyHoles(g, except) {
    var out = [];
    for (var i = 0; i < g.holes.length; i++) { var h = g.holes[i]; if (h.dug && !h.mole && !h.king && h !== except) out.push(h); }
    return out;
  }

  /* ---------- damage ---------- */
  // src 'hand' | 'crew'. o = {gnome, crit, wide, factor (damage factor), ignoreArmor}
  function hitMole(g, hole, m, rawDmg, src, o) {
    o = o || {};
    var res = { dealt: 0, cash: 0, ko: false, clank: false };
    var tp = MOLE_TYPES[m.type], run = g.run;
    if (m.bomb) return res;                                  // handled by the callers
    var dmg = rawDmg * (o.factor || 1);
    if (o.crit) dmg *= T.hand.critMult;
    var dealt;
    if (m.golden) dealt = Math.max(1, dmg);
    else if (o.ignoreArmor) dealt = Math.max(1, dmg);
    else { dealt = Math.max(1, dmg - m.armor); if (m.armor > 0 && dmg - m.armor < dmg) res.clank = true; }
    var removed = Math.min(dealt, Math.max(0, m.hp));          // HP actually taken off: overkill pays nothing extra
    m.hp -= dealt; m.hurt = true;
    res.dealt = dealt;
    var base = payBase(g) * coffeeMult(g, src), cash;
    var ko = m.hp <= 0;
    res.ko = ko;
    var frac = removed / m.maxHp, critPay = o.crit ? T.hand.critCash : 1;
    if (m.golden) {                                           // pays 30x your best mole's value, split over its HP like any mole
      cash = bestValue(g) * T.golden.bestMult * frac * base * critPay;
      res.cash = addCash(g, cash, 'golden');
    } else {
      var mm = m.mult * (m.type === 'baby' && g.meta.nodes.moleFamilies ? T.money.babyMultFamilies : 1);
      cash = g.d.val[m.type] * frac * base * mm * critPay;     // value x (HP removed / max HP): a whole mole always pays exactly its value
      res.cash = addCash(g, cash, src);
      res.hitCash = cash; res.koCash = 0;
    }
    ev(g, 'hit', { by: src, hole: hole.cell, mole: m.type, id: m.id, dmg: dealt, cash: res.cash, crit: !!o.crit, clank: res.clank,
                   ko: ko, wide: !!o.wide, gnome: o.gnome != null ? o.gnome : -1, golden: m.golden, hp: Math.max(0, m.hp), maxHp: m.maxHp,
                   gold: m.gold, shiny: m.shiny });
    return res;
  }

  function killMole(g, hole, m, by, gnomeIdx, cash) {
    var stats = g.meta.stats;
    removeMole(g, hole, 'ko');
    stats.kosByType[m.type] = (stats.kosByType[m.type] || 0) + 1;
    if (!m.golden) g.ring.acc.ko++;
    ev(g, 'ko', { hole: hole.cell, mole: m.type, id: m.id, by: by, cash: cash, gnome: gnomeIdx, golden: m.golden });
    var r = g.run;
    if (m.golden) {
      stats.goldenCaught++;
      r.frenzy.meter = Math.min(1, r.frenzy.meter + T.golden.meterOnKo);
      if (g.meta.nodes.frenzyStarter) r.frenzy.meter = 1;
      if (g.meta.nodes.goldRush) { r.goldRushLeft = T.golden.rushTime; ev(g, 'goldRush', { on: true }); }
      checkFrenzyFull(g);
    }
    if (m.type === 'mama') {
      var empties = emptyHoles(g, hole), nb = g.meta.nodes.moleFamilies ? 3 : 2, used = [];
      for (var i = 0; i < nb && empties.length; i++) {
        var idx = Math.floor(rnd(g) * empties.length), eh = empties.splice(idx, 1)[0];
        var bb = newMole(g, 'baby', eh); eh.mole = bb; used.push(eh.cell);
        if (g.run.goldRushLeft > 0) { bb.gold = true; bb.mult *= T.money.goldRushMult; }
        ev(g, 'spawn', { hole: eh.cell, mole: 'baby', id: bb.id, golden: false, shiny: false, gold: bb.gold, from: hole.cell });
        g.ring.acc.spawned++;
        if (!g.meta.discovered.moles.baby) { g.meta.discovered.moles.baby = true; ev(g, 'discover', { kind: 'mole', id: 'baby' }); }
      }
      if (used.length) ev(g, 'babies', { from: hole.cell, holes: used });
    }
    if (m.type === 'lucky') {
      r.luckyLeft = Math.min(T.lucky.cap, r.luckyLeft + T.lucky.time);
      ev(g, 'lucky', { secs: r.luckyLeft });
    }
  }

  function jumpMole(g, hole, m) {
    var tid = MOLE_TYPES[m.type];
    if (!tid.jumpUp) return false;
    var empties = emptyHoles(g, hole);
    if (!empties.length) return false;
    var to = empties[Math.floor(rnd(g) * empties.length)];
    hole.mole = null; hole.timer = nextRespawn(g); hole.lastExit = { id: m.id, reason: 'jumped' };
    to.mole = m; m.hole = to.cell; m.upLeft = tid.jumpUp * g.d.upMult; m.age = 0; m.rise = 0; m.mark = 0; m.jumped = true;
    ev(g, 'jump', { from: hole.cell, to: to.cell, mole: m.type, id: m.id });
    return true;
  }

  /* ---------- hand ---------- */
  function checkFrenzyFull(g, byIdle) {
    var f = g.run.frenzy;
    if (f.left <= 0 && f.meter >= 1 && g.meta.discovered.cards.drum) {
      f.meter = 0; f.left = g.d.frenzyDur; f.idle = !!byIdle;
      ev(g, 'frenzy', { on: true, dur: f.left });
    }
  }

  function bombExplode(g, hole, by, gnomeIdx) {
    var m = hole.mole;
    removeMole(g, hole, 'bomb');
    ev(g, 'bomb', { hole: hole.cell, by: by, gnome: gnomeIdx });
    if (by === 'hand') {
      g.run.handDaze = T.hand.bombDaze;
      g.run.frenzy.meter = Math.max(0, g.run.frenzy.meter - T.hand.bombMeterLoss);
      ev(g, 'handDazed', {});
    } else if (gnomeIdx >= 0) {
      var gn = g.gnomes[gnomeIdx];
      gn.state = 'dazed'; gn.dazeLeft = T.crew.bombDaze; gn.pose = 'dazed'; gn.target = -1; gn.th = null; gn.outcome = null;
    }
  }

  function tap(g, cell) {
    var r = g.run, stats = g.meta.stats;
    stats.taps++;
    if (r.handDaze > 0) return false;
    var hole = g.holes[cell];
    if (!hole || !hole.dug) { ev(g, 'dirt', { cell: cell }); return false; }
    // fair tapping: at most 12 counted hits per second
    var hits = g.accHits;
    while (hits.length && g.t - hits[0] > 1) hits.shift();
    if (hole.king && g.king) {
      if (hits.length >= T.hand.maxHitsPerSec) return false;
      hits.push(g.t);
      return handHitKing(g, hole);
    }
    var m = hole.mole;
    if (!m) { ev(g, 'dirt', { cell: cell }); return false; }
    if (hits.length >= T.hand.maxHitsPerSec) return false;
    hits.push(g.t);
    if (m.bomb) { bombExplode(g, hole, 'hand', -1); return { hit: true, bomb: true }; }
    return handHit(g, hole, m);
  }

  function handBonuses(g, m) {
    var r = g.run, d = g.d, stats = g.meta.stats;
    stats.handHits++;
    r.sinceHand = 0;
    if (r.frenzy.left <= 0 && g.meta.discovered.cards.drum) {
      r.frenzy.meter = Math.min(1, r.frenzy.meter + T.hand.frenzyPerHit * (r.coffeeLeft > 0 ? T.idle.coffeeFrenzy : 1));
      checkFrenzyFull(g);
    }
    if (r.coffeeLeft > 0) r.coffeeLeft--;                       // this hit already paid x3
    if (d.foreman > 0 && r.crewIncome > 0) addCash(g, d.foreman * r.crewIncome, 'foreman');
    if (g.meta.nodes.pointBonk && m) m.mark = T.crew.markTime;
  }

  // Morning Coffee: the first hand hit after a long break arms a run of coffeeHits boosted hits (armed before the hit pays)
  function armCoffee(g) {
    var r = g.run;
    if (g.meta.nodes.morningRush && r.coffeeLeft <= 0 && r.sinceHand >= T.idle.coffeeAfter) r.coffeeLeft = T.idle.coffeeHits;
  }
  function handHit(g, hole, m) {
    armCoffee(g);
    var d = g.d, crit = !!(g.meta.nodes.luckyStrike && rnd(g) < T.hand.critChance);
    var res = hitMole(g, hole, m, d.handDmg, 'hand', { crit: crit, ignoreArmor: d.handIgnoreArmor });
    var wasKo = res.ko, type = m.type;
    handBonuses(g, m);
    if (wasKo) killMole(g, hole, m, 'hand', -1, res.cash);
    else if (type === 'jumpy') jumpMole(g, hole, m);
    // Wide Swing
    if (g.meta.nodes.wide) {
      var nb = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (var i = 0; i < 4; i++) {
        var rr = hole.r + nb[i][0], cc = hole.c + nb[i][1];
        if (rr < 0 || cc < 0 || rr >= g.rows || cc >= g.cols) continue;
        var h2 = g.holes[rr * g.cols + cc], m2 = h2.mole;
        if (!h2.dug || !m2 || m2.bomb) continue;
        var r2 = hitMole(g, h2, m2, d.handDmg, 'hand', { wide: true, factor: T.hand.wideFactor, ignoreArmor: d.handIgnoreArmor });
        if (r2.ko) killMole(g, h2, m2, 'hand', -1, r2.cash);
        else if (m2.type === 'jumpy') jumpMole(g, h2, m2);
      }
    }
    return { hit: true, cash: res.cash, ko: wasKo, crit: crit };
  }

  /* ---------- the King: a recurring boss event ---------- */
  // His own random stream, so a visit's timing rolls never shift the rest of a seeded game.
  function krnd(g) {
    var a = (g.kr = ((g.kr == null ? (g.rng.s ^ 0x5bd1e995) : g.kr) + 0x6D2B79F5) | 0);
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  // Expected damage per second he takes from a decent crew (against his armor and evasion) plus an active hand.
  function kingExpectedDps(g) {
    var d = g.d, K = T.king, gs = gnomeStats(g, { vet: false }, false);
    var crew = d.gnomes * (1 / swingDur(g)) * hitPct(gs.acc, K.evasion) * Math.max(1, gs.dmg - K.armor) * K.crewShare;
    var hand = K.handTps * (d.handIgnoreArmor ? d.handDmg : Math.max(1, d.handDmg - K.armor));
    return crew + hand;
  }
  function kingVisitHp(g) {
    var K = T.king;
    return Math.round(Math.max(K.hpMin, K.hpSecs * kingExpectedDps(g)) * (1 + K.hpStep * g.meta.king.defeats));
  }
  function kingReward(g) {
    var K = T.king, r = g.run;
    return Math.max(K.koCash * payBase(g), K.rewardSecs * r.income30) * (1 + K.rewardStep * g.meta.king.defeats);
  }
  // the run earnings that bring the next visit: firstMark, then x markStep after each visit (the mark never resets, a Cash Out only restarts the earnings)
  function kingMark(g) { return T.king.firstMark * Math.pow(T.king.markStep, g.meta.king.markIdx); }
  function kingInfo(g) {
    var K = g.meta.king, un = has(g, 'kingsBurrow'), mark = kingMark(g);
    return { unlocked: un, active: !!g.king, nextAt: mark, earned: g.run.seasonCash, togo: Math.max(0, mark - g.run.seasonCash), warn: !!g._kingWarned && !g.king,
             level: K.defeats + 1, defeats: K.defeats, visits: K.visits, bestTime: K.bestTime, nextHp: un ? kingVisitHp(g) : 0, reward: un ? kingReward(g) : 0 };
  }
  // He arrives: takes the middle 2x2 (the first four holes), hand-only crown first
  function kingArrive(g) {
    var cells = [], i, hole;
    for (i = 0; i < 4; i++) cells.push(g.holeOrder[i]);
    for (i = 0; i < cells.length; i++) { hole = g.holes[cells[i]]; hole.mole = null; hole.king = true; }
    var kingHp = kingVisitHp(g), level = g.meta.king.defeats + 1;
    var km = { id: g.nextId++, type: 'king', hole: cells[0], hp: kingHp, maxHp: kingHp, armor: T.king.armor, eva: T.king.evasion,
               upLeft: 999, age: 0, rise: 1, mult: 1, golden: false, bomb: false, king: true, hurt: false, missed: false, claim: 0, mark: 0 };
    g.king = { phase: 'crown', time: T.king.time, elapsed: 0, crownHits: 0, crownNeed: T.king.crownHits, hp: kingHp, maxHp: kingHp, level: level,
               armor: T.king.armor, eva: T.king.evasion, cells: cells, guard: false, mole: km,
               hole: { cell: cells[0], r: g.holes[cells[0]].r, c: g.holes[cells[0]].c, king: true, dug: true, mole: km, timer: 0 } };
    g.meta.king.visits++;
    g.run.kingWarn = -1;                          // the next mark: x5 the last one, and past everything this run has already earned
    g.meta.king.markIdx++;
    while (kingMark(g) <= g.run.seasonCash) g.meta.king.markIdx++;
    g._kingWarned = false;
    ev(g, 'kingPhase', { phase: 'arrive', cells: cells, level: level, hp: kingHp });
    ev(g, 'kingPhase', { phase: 'crown' });
  }
  // dev panel: he arrives now (no cost, ignores the timer)
  function summonKing(g) {
    if (g.king) return { ok: false, reason: 'The King is already here' };
    if (g.run.levels.holes < 4) return { ok: false, reason: 'Needs 4 holes' };
    kingArrive(g);
    return { ok: true };
  }
  function endKingFight(g) {
    if (!g.king) return;
    var cells = g.king.cells;
    g.king = null;
    for (var i = 0; i < cells.length; i++) { var h = g.holes[cells[i]]; h.king = false; h.timer = nextRespawn(g) * 0.5; }
  }
  function kingGuard(g) {
    var king = g.king; king.guard = true;
    var empties = emptyHoles(g, null), n = 0, used = [];
    // fill empty holes first; if short, evict ordinary moles
    var others = [];
    for (var i = 0; i < g.holes.length; i++) { var h = g.holes[i]; if (h.dug && !h.king && h.mole && h.mole.type !== 'iron') others.push(h); }
    while (n < T.king.guardIron) {
      var hole = empties.length ? empties.splice(Math.floor(rnd(g) * empties.length), 1)[0] : (others.length ? others.splice(Math.floor(rnd(g) * others.length), 1)[0] : null);
      if (!hole) break;
      if (hole.mole) { hole.mole = null; }
      var m = newMole(g, 'iron', hole);
      hole.mole = m; used.push(hole.cell); n++;
      ev(g, 'spawn', { hole: hole.cell, mole: 'iron', id: m.id, golden: false, shiny: false, gold: false, guard: true });
    }
    ev(g, 'kingPhase', { phase: 'guard', holes: used });
  }
  // a hit on the King: crown phase counts hand hits only; rumble deals damage
  function kingHit(g, src, rawDmg, o) {
    o = o || {};
    var king = g.king, m = king.mole, run = g.run;
    if (king.phase === 'crown') {
      if (src === 'hand') {
        king.crownHits++;
        ev(g, 'hit', { by: 'hand', hole: king.cells[0], mole: 'king', id: m.id, dmg: 0, cash: 0, crit: false, clank: true, ko: false, wide: false,
                       gnome: -1, king: true, crown: true, golden: false, hp: king.hp, maxHp: king.maxHp, crownHits: king.crownHits });
        if (king.crownHits >= king.crownNeed) {
          king.phase = 'rumble';
          ev(g, 'kingPhase', { phase: 'rumble' });
        }
      } else {
        ev(g, 'hit', { by: 'gnome', hole: king.cells[0], mole: 'king', id: m.id, dmg: 0, cash: 0, crit: false, clank: true, ko: false, wide: false,
                       gnome: o.gnome != null ? o.gnome : -1, king: true, clang: true, crown: true, golden: false, hp: king.hp, maxHp: king.maxHp });
      }
      return { dealt: 0, cash: 0, ko: false };
    }
    var dmg = rawDmg * (o.factor || 1);
    if (o.crit) dmg *= T.hand.critMult;
    var dealt = o.ignoreArmor ? Math.max(1, dmg) : Math.max(1, dmg - king.armor);
    king.hp -= dealt; m.hp = king.hp;
    var ko = king.hp <= 0;
    var paid = 0;                                              // his hits pay nothing: the defeat pays the lump sum (kingWin)
    ev(g, 'hit', { by: src, hole: king.cells[0], mole: 'king', id: m.id, dmg: dealt, cash: paid, crit: !!o.crit, clank: !o.ignoreArmor && king.armor > 0,
                   ko: ko, wide: false, gnome: o.gnome != null ? o.gnome : -1, king: true, golden: false, hp: Math.max(0, king.hp), maxHp: king.maxHp });
    if (!king.guard && king.hp <= king.maxHp * T.king.guardAt && !ko) kingGuard(g);
    if (ko) kingWin(g);
    return { dealt: dealt, cash: paid, ko: ko };
  }
  function handHitKing(g, hole) {
    armCoffee(g);
    var d = g.d, crit = !!(g.meta.nodes.luckyStrike && g.king.phase === 'rumble' && rnd(g) < T.hand.critChance);
    var res = kingHit(g, 'hand', d.handDmg, { crit: crit, ignoreArmor: d.handIgnoreArmor });
    handBonuses(g, null);
    return { hit: true, cash: res.cash, ko: res.ko, king: true };
  }
  function kingWin(g) {
    var king = g.king, used = king.elapsed, K = g.meta.king;
    var first = K.defeats === 0, payout = kingReward(g);
    addCash(g, payout, 'king');
    K.defeats++; K.lastPayout = payout;
    if (!K.bestTime || used < K.bestTime) K.bestTime = used;
    ev(g, 'kingPhase', { phase: 'defeat', time: used, first: first, best: K.bestTime, payout: payout, level: king.level, defeats: K.defeats });
    endKingFight(g);
  }
  // time is up: he slips away, nothing is lost
  function kingLeave(g) {
    ev(g, 'kingPhase', { phase: 'leave', hp: g.king.hp, maxHp: g.king.maxHp, crown: g.king.phase === 'crown', level: g.king.level });
    endKingFight(g);
  }

  /* ---------- Thunder Clap ---------- */
  function thunderClap(g) {
    if (!has(g, 'thunderClap') || g.run.clapCd > 0) return false;
    g.run.clapCd = T.hand.clapCooldown; g.run.freeze = T.hand.clapTime;
    ev(g, 'clap', {});
    return true;
  }

  /* ---------- gnomes ---------- */
  function gnomeStats(g, gn, marked) {
    var d = g.d, n = g.meta.nodes;
    var idle = isIdle(g);
    var dmg = d.gnomeDmg * (gn.vet ? T.crew.vetDmg : 1) * (idle && n.sleepwalkers ? T.idle.dmgMult : 1);
    var acc = d.gnomeAcc + (idle && n.nightShift ? T.idle.accBonus : 0) + (gn.vet ? T.crew.vetAcc : 0) + (g.run.luckyLeft > 0 ? T.crew.luckyAcc : 0) + (marked ? T.crew.markAcc : 0);
    return { dmg: dmg, acc: acc };
  }
  // The one idle clock: seconds since the last hand hit (run.sinceHand) >= idle.after
  function isIdle(g) { return g.run.sinceHand >= T.idle.after; }
  function effEva(g, m) { return g.run.freeze > 0 ? m.eva * T.hand.clapEvaMult : m.eva; }
  function swingDur(g) {
    var s = g.d.swing;
    if (g.meta.nodes.overtime && isIdle(g)) s /= T.idle.swingSpeed;
    return s;
  }
  function moleValue(g, m, dmg) {
    if (m.king) return g.king && g.king.phase === 'crown' ? 0 : 2 * bestValue(g);   // the boss is worth chasing: about twice your best mole
    var dealt = Math.max(1, dmg - m.armor);
    return g.d.val[m.type] * Math.min(dealt, m.hp) / m.maxHp * m.mult;                 // cash per landed swing
  }

  function pickTarget(g, gn, cands, land) {
    var sm = g.d.smarts, i, h, m, live = g._live || (g._live = []);
    live.length = 0;
    for (i = 0; i < cands.length; i++) if (cands[i].mole && (!cands[i].king || g.king)) live.push(cands[i]);   // an earlier gnome may have KO'd one this tick
    cands = live;
    var n = cands.length;
    if (!n) return null;
    // Point & Bonk: idle gnomes go for marked moles
    if (g.meta.nodes.pointBonk) {
      var marked = null, cnt = 0;
      for (i = 0; i < n; i++) { m = cands[i].mole; if (m.mark > 0 && !m.bomb && !m.king && !m.claimN && m.hp - m.claim > 0) { cnt++; if (rnd(g) * cnt < 1) marked = cands[i]; } }
      if (marked) { gn.markBonus = true; return marked; }
    }
    gn.markBonus = false;
    var pool = [], unclaimed = [];
    for (i = 0; i < n; i++) {
      m = cands[i].mole;
      if (m.bomb && sm >= 1) continue;                                         // Smarts I: never swing at bombs
      if (m.king && g.king.phase === 'crown' && sm >= 2) continue;             // nothing to gain from the crown
      pool.push(cands[i]);
      if (!m.claimN) unclaimed.push(cands[i]);
    }
    if (!pool.length) return null;
    // Everyone: a mole nobody has claimed comes first. Doubling up only when every mole is claimed.
    var from = unclaimed.length ? unclaimed : (sm >= 3 ? pool : []);
    if (sm < 2) {
      if (unclaimed.length) {                                                  // a gnome can see a mole is about to duck: skip those if others exist
        var stay = [];
        for (i = 0; i < unclaimed.length; i++) if (unclaimed[i].mole.upLeft > land + 0.05 || g.run.freeze > 0) stay.push(unclaimed[i]);
        if (stay.length) return stay[Math.floor(rnd(g) * stay.length)];
        return unclaimed[Math.floor(rnd(g) * unclaimed.length)];
      }
      var tough = null, th0 = 0;                                               // all claimed: the mole with the most HP left, but only if the swings on their way would not finish it
      for (i = 0; i < pool.length; i++) { var left0 = pool[i].mole.hp - pool[i].mole.claim; if (left0 > th0) { th0 = left0; tough = pool[i]; } }
      return tough;                                                            // none: the gnome reads its newspaper
    }
    var gs = gnomeStats(g, gn, false), bestV = 0, bestH = null;
    var toughest = null, toughHp = 0;
    for (i = 0; i < from.length; i++) {
      h = from[i]; m = h.mole;
      if (m.upLeft <= land + 0.02 && g.run.freeze <= 0) continue;             // will be gone before the hammer lands
      if (sm >= 3 && m.hp - m.claim <= 0) continue;                            // a landed hit would already finish it
      var v = moleValue(g, m, gs.dmg) * hitPct(gs.acc, effEva(g, m));
      if (v > bestV) { bestV = v; bestH = h; }
    }
    if (bestH) return bestH;
    if (unclaimed.length && sm < 3) {                                          // nothing good among the free moles: take any free one
      return unclaimed[Math.floor(rnd(g) * unclaimed.length)];
    }
    for (i = 0; i < pool.length; i++) {                                        // gang up on the toughest mole that will still be up
      h = pool[i]; m = h.mole;
      if (m.upLeft <= land + 0.02 && g.run.freeze <= 0) continue;
      var left = m.hp - m.claim;
      if (left > toughHp) { toughHp = left; toughest = h; }
    }
    return toughest;
  }

  function whiffEvent(g, gn, kind, reason, hole, mole, gag) {
    g.meta.stats.crewWhiffs++;
    if (kind === 'late') g.meta.stats.whiffsLate++; else g.meta.stats.whiffsRoll++;
    ev(g, 'whiff', { kind: kind, reason: reason, gag: gag, gnome: gn.i, hole: hole, mole: mole });
    tip(g, 'firstWhiff');
  }

  // the hammer comes down. factor = 1 for the main bonk, 0.5 for Twin Hammers' second
  function gnomeLand(g, gn, factor, second) {
    var h = gn.th, tid = gn.tid, gs = gnomeStats(g, gn, gn.markBonus), stats = g.meta.stats;
    if (!second) stats.crewSwings++;
    if (gn.kingTarget) {
      if (!g.king) { gn.outcome = 'late'; whiffEvent(g, gn, 'late', 'gone', gn.target, 'king', 0); return; }
      var km = g.king.mole;
      if (g.king.phase === 'rumble' && rnd(g) >= hitPct(gs.acc, effEva(g, km))) {
        gn.outcome = 'roll'; gn.gag = Math.floor(rnd(g) * 3); whiffEvent(g, gn, 'roll', 'missed', g.king.cells[0], 'king', gn.gag); return;
      }
      gn.outcome = 'hit';
      kingHit(g, 'gnome', gs.dmg, { gnome: gn.i, factor: factor });
      return;
    }
    var m = h.mole;
    if (!m || m.id !== tid) {
      var reason = 'gone';
      if (h.lastExit && h.lastExit.id === tid) reason = h.lastExit.reason === 'escape' ? 'escaped' : h.lastExit.reason;
      gn.outcome = 'late';
      whiffEvent(g, gn, 'late', reason, h.cell, '', 0);
      return;
    }
    if (rnd(g) >= hitPct(gs.acc, effEva(g, m))) {
      gn.outcome = 'roll'; gn.gag = Math.floor(rnd(g) * 3); m.missed = true;
      whiffEvent(g, gn, 'roll', 'missed', h.cell, m.type, gn.gag);
      return;
    }
    gn.outcome = 'hit';
    if (m.bomb) { bombExplode(g, h, 'gnome', gn.i); return; }
    var res = hitMole(g, h, m, gs.dmg, 'crew', { gnome: gn.i, factor: factor });
    if (res.ko) killMole(g, h, m, 'gnome', gn.i, res.cash);
    else if (m.type === 'jumpy') jumpMole(g, h, m);
  }

  function updateGnomes(g, dt) {
    var gs = g.gnomes, n = gs.length, i, gn, r = g.run;
    if (!n) return;
    var idleCount = 0;
    for (i = 0; i < n; i++) if (gs[i].state === 'idle') idleCount++;
    var cands = null, land = 0;
    var dur = swingDur(g), sm = g.d.smarts;
    if (idleCount) {
      cands = g._cands || (g._cands = []);
      cands.length = 0;
      for (var hI = 0; hI < g.holes.length; hI++) { var ho = g.holes[hI]; if (ho.dug && ho.mole && !ho.mole.golden) cands.push(ho); }
      if (g.king) cands.push(g.king.hole);
      for (i = 0; i < cands.length; i++) { cands[i].mole.claimN = 0; cands[i].mole.claim = 0; }
      for (i = 0; i < n; i++) {                           // claims: who is already swinging at what, and the damage on its way
        var o = gs[i];
        if (o.state === 'swing' && !o.landed && o.th && o.th.mole && o.th.mole.id === o.tid) {
          o.th.mole.claimN++;
          var gst = gnomeStats(g, o, o.markBonus); o.th.mole.claim += Math.max(1, gst.dmg - o.th.mole.armor);
        }
      }
      land = T.crew.landAt * dur;
    }
    var busySecs = 0;
    for (i = 0; i < n; i++) {
      gn = gs[i];
      if (gn.state === 'dazed') {
        gn.dazeLeft -= dt; busySecs += dt;
        if (gn.dazeLeft <= 0) { gn.state = 'idle'; gn.pose = 'paper'; gn.dazeLeft = 0; }
        continue;
      }
      if (gn.state === 'idle') {
        gn.pose = r.frenzy.left > 0 ? 'dance' : 'paper';
        gn.p = 0;
        var pick = (cands && cands.length) ? pickTarget(g, gn, cands, land) : null;
        if (pick) {
          gn.state = 'swing'; gn.t = 0; gn.dur = dur; gn.p = 0; gn.th = pick; gn.tid = pick.mole.id; gn.target = pick.cell;
          gn.kingTarget = !!pick.king; gn.landed = false; gn.twinDone = !g.meta.nodes.twinHammers; gn.outcome = null; gn.pose = 'windup';
          pick.mole.claimN = (pick.mole.claimN || 0) + 1;   // visible to the next gnome this tick
          var gst2 = gnomeStats(g, gn, gn.markBonus); pick.mole.claim += Math.max(1, gst2.dmg - pick.mole.armor);
        } else { continue; }
      }
      // swinging (a swing counts as "busy" only if it was aimed at a live mole: a "too late" swing is time spent waiting)
      gn.t += dt;
      gn.p = gn.t / gn.dur;
      if (!gn.landed && gn.p >= T.crew.landAt) {
        gn.landed = true;
        gnomeLand(g, gn, 1, false);
        gn.landT = gn.t;
      }
      if (gn.landed && !gn.twinDone && gn.t >= gn.landT + T.crew.twinDelay) {
        gn.twinDone = true;
        gnomeLand(g, gn, T.crew.twinFactor, true);
      }
      if (gn.landed) gn.pose = gn.p < 0.45 ? (gn.outcome === 'hit' ? 'hit' : gn.outcome === 'roll' ? 'miss' + gn.gag : 'late') : 'return';
      if (gn.p >= 1) { if (gn.outcome !== 'late') busySecs += gn.dur; gn.state = 'idle'; gn.p = 0; gn.pose = 'paper'; gn.th = null; gn.target = -1; gn.outcome = null; }
    }
    g.ring.acc.busy += busySecs;
    g.ring.acc.gsec += n * dt;
  }

  /* ---------- the tick ---------- */
  function classifyEscape(g, m) {
    var a = g.ring.acc;
    if (m.hurt) { a.escArmor++; return 'armor'; }
    if (m.missed) { a.escMissed++; return 'missed'; }
    a.escFast++; return 'fast';
  }

  function step(g, dt) {
    if (g._fresh) {                                           // the first step of a new run: roll the first spawns of every dug hole, in board order
      g._fresh = false;
      for (var fi = 0; fi < g.holes.length; fi++) { var fh = g.holes[fi]; if (fh.dug && !fh.mole && fh.timer === Infinity) fh.timer = rrange(g, T.respawn.firstSpawn[0], T.respawn.firstSpawn[1]); }
    }
    var r = g.run, i, h, m;
    g.t += dt; g.tick++;
    r.seasonTime += dt;
    g.meta.stats.playTime += dt;
    // timers
    if (r.luckyLeft > 0) r.luckyLeft = Math.max(0, r.luckyLeft - dt);
    if (r.goldRushLeft > 0) { r.goldRushLeft -= dt; if (r.goldRushLeft <= 0) { r.goldRushLeft = 0; ev(g, 'goldRush', { on: false }); } }
    if (r.clapCd > 0) r.clapCd = Math.max(0, r.clapCd - dt);
    if (r.freeze > 0) r.freeze = Math.max(0, r.freeze - dt);
    if (r.handDaze > 0) r.handDaze = Math.max(0, r.handDaze - dt);
    r.sinceHand += dt;
    // Frenzy
    var f = r.frenzy;
    if (f.left > 0) {
      f.left -= dt;
      if (f.left <= 0) { f.left = 0; ev(g, 'frenzy', { on: false }); }
    } else if (g.meta.nodes.longNights && isIdle(g) && g.meta.discovered.cards.drum) {
      f.meter = Math.min(1, f.meter + T.idle.frenzyPerSec * dt);       // Long Nights: the meter fills by itself while you are not tapping
      checkFrenzyFull(g, true);
    } else if (f.meter > 0 && r.sinceHand > T.hand.frenzyDrainDelay) {
      f.meter = Math.max(0, f.meter - T.hand.frenzyDrain * dt);
    }
    // lawn
    var frozen = r.freeze > 0;
    for (i = 0; i < g.holes.length; i++) {
      h = g.holes[i];
      if (!h.dug || h.king) continue;
      m = h.mole;
      if (m) {
        m.age += dt;
        m.rise = m.age >= T.respawn.riseTime ? 1 : m.age / T.respawn.riseTime;
        if (m.mark > 0) m.mark -= dt;
        m.frozen = frozen;
        if (!frozen) {
          m.upLeft -= dt;
          if (m.upLeft <= 0) {
            removeMole(g, h, 'escape');
            if (m.bomb) ev(g, 'bombFizzle', { hole: h.cell });
            else if (m.golden) ev(g, 'goldenEscape', { hole: h.cell });
            else { var cause = classifyEscape(g, m); ev(g, 'escape', { hole: h.cell, mole: m.type, cause: cause, id: m.id }); }
          }
        }
      } else {
        h.timer -= dt;
        if (h.timer <= 0) spawnNormal(g, h);
      }
    }
    updateGnomes(g, dt);
    // the King
    if (g.king) {
      g.king.time -= dt; g.king.elapsed += dt;
      if (g.king.time <= 0) kingLeave(g);
    } else if (has(g, 'kingsBurrow')) {
      if (r.kingWarn < 0) {
        if (r.seasonCash >= kingMark(g)) { r.kingWarn = T.king.warnTime; g._kingWarned = true; ev(g, 'kingPhase', { phase: 'warn', in: T.king.warnTime }); }   // this run's earnings crossed his mark
      } else {
        r.kingWarn -= dt;
        if (r.kingWarn <= 0) { if (r.levels.holes >= 4) kingArrive(g); else r.kingWarn = 5; }   // the 2x2 must be dug
      }
    }
    if (g.meta.lifetimeCash >= goalAt(g.meta.goals.reached)) checkGoals(g, false);
    // once per 0.5 s: auto-buy and disclosure
    g._autoT += dt;
    if (g._autoT >= T.auto.every) { g._autoT -= T.auto.every; autoBuyTick(g); checkDisclosure(g); }
    // once per second: statistics
    g._sec += dt;
    if (g._sec >= 1) { g._sec -= 1; flushSecond(g); }
  }

  function runFor(g, seconds, fn) {
    var n = Math.round(seconds / DT);
    for (var i = 0; i < n; i++) { step(g, DT); if (fn) fn(g); }
  }

  /* ---------- live estimate, hit chance, misc readouts ---------- */
  function hitChance(g, gnomeIdx, cell) {
    var h = g.holes[cell]; if (!h || !h.mole) return 0;
    var gn = gnomeIdx >= 0 ? g.gnomes[gnomeIdx] : { vet: false };
    var gs = gnomeStats(g, gn, false);
    return hitPct(gs.acc, effEva(g, h.mole));
  }
  function estimate(g) { return { ratio: g.live.ratio, handShare: g.live.handShare, income: g.live.income, crewIncome: g.live.crewIncome }; }

  function scores(g) {
    var m = g.meta, s = m.stats;
    return { playTime: s.playTime, seasons: m.season, seasonsEnded: s.seasonsEnded, shovels: m.shovelsEarned, taps: s.taps, handHits: s.handHits,
             crewSwings: s.crewSwings, crewWhiffs: s.crewWhiffs, whiffsLate: s.whiffsLate, whiffsRoll: s.whiffsRoll,
             kosByType: s.kosByType, goldenCaught: s.goldenCaught, bestRate: s.bestRate, fastestSeason: s.fastestSeason,
             kingLevel: m.king.defeats + 1, goalsReached: m.goals.reached, goalBonusPct: Math.round(GOAL_ENDLESS.bonus * m.goals.bonus * 100), kingDefeats: m.king.defeats, kingVisits: m.king.visits, kingBest: m.king.bestTime, kingLastPayout: m.king.lastPayout,
             bestSeasonCash: s.bestSeasonCash || 0, seasonScores: (s.seasonScores || []).slice(), liveSeason: { season: m.season, cash: g.run.seasonCash, time: g.run.seasonTime } };
  }

  function markTip(g, id) { tip(g, id); }

  /* ---------- toolshed presets / cheats ---------- */
  function ownNodes(g, list, forks) {
    forks = forks || SIM_FORK_PICKS;
    var ids = list;
    if (!ids) { ids = []; for (var i = 0; i < NODES.length; i++) ids.push(NODES[i].id); }
    var done = {};
    function own(id) {
      if (FORKS[id]) id = forks[id] || FORKS[id].sides[0];
      var n = NODE_BY_ID[id]; if (!n || g.meta.nodes[id]) return;
      g.meta.nodes[id] = true; if (n.fork) g.meta.forks[n.fork] = id;
    }
    for (var j = 0; j < ids.length; j++) own(ids[j]);
    if (!list) for (var q = 0; q < NODES.length; q++) if (NODES[q].fork && !g.meta.forks[NODES[q].fork]) own(NODES[q].id);
  }
  function preset(g, name, forks) {
    var list = TOOLSHED_PRESETS[name];
    ownNodes(g, name === 'full' ? null : list, forks);
  }

  function cheat(g, name, arg) {
    var r = g.run, i;
    switch (name) {
      case 'cash': r.cash += arg; r.seasonCash += arg; g.meta.lifetimeCash += arg; break;
      case 'shovels': g.meta.shovels += arg; g.meta.shovelsEarned += arg; g.meta.lifetimeCash = Math.max(g.meta.lifetimeCash, T.shovel.per * g.meta.shovelsEarned * g.meta.shovelsEarned); break;
      case 'maxLines':
        for (i = 0; i < SHOP_LINE_ORDER.length; i++) { var id = SHOP_LINE_ORDER[i], mx = maxLevel(g, id); if (!mx && id === 'hammer') mx = 50;   // Hammer Power has no cap: dev max = Lv 50
          if (mx) r.levels[id] = mx; }
        r.levels.smarts = 3; break;
      case 'lures': for (i = 0; i < LURES.length; i++) { r.lures[LURES[i].id].owned = true; g.meta.discovered.moles[LURES[i].type] = true; } break;
      case 'nodes': ownNodes(g, null); settleBoard(g); break;
      case 'preset': preset(g, arg); settleBoard(g); break;
      case 'goals': checkGoals(g, true); break;           // dev / capture: take every goal the lifetime cash already reached, silently
      case 'golden': { var ge = emptyHoles(g, null); if (ge.length) spawnGolden(g, ge[Math.floor(rnd(g) * ge.length)]); break; }
      case 'frenzy': r.frenzy.meter = 1; checkFrenzyFull(g); break;
    }
    recompute(g); syncHoles(g); checkDisclosure(g);
  }

  // dev helper: put a mole of a given type into a dug hole (replaces whatever is there)
  function spawn(g, cell, typeId, opts) {
    var h = g.holes[cell];
    if (!h || !h.dug || h.king || !MOLE_TYPES[typeId]) return null;
    var m = newMole(g, typeId, h, opts);
    if (typeId === 'golden') { m.golden = true; m.upLeft = g.meta.nodes.goldenEye ? T.golden.upEye : T.golden.up; }
    h.mole = m;
    placeMole(g, h, m);
    return m;
  }

  /* ---------- export ---------- */
  var Rules = {
    create: create, serialize: serialize, step: step, run: runFor,
    drain: function (g) { var e = g.events; g.events = []; return e; },
    tap: tap, thunderClap: thunderClap, buy: buy, setLure: setLure, setAuto: setAuto,
    summonKing: summonKing, cashOut: cashOut, endSeason: cashOut, newRun: startRun,
    buyNode: buyNode, swapFork: swapFork, isIdle: isIdle,
    markTip: markTip, cheat: cheat, preset: preset, ownNodes: ownNodes, spawn: spawn,
    derived: function (g) { return g.d; }, derive: derive,
    preview: preview, cards: cards, nodeInfo: nodeInfo,
    nodes: function (g) { var o = []; for (var i = 0; i < NODES.length; i++) o.push(nodeInfo(g, NODES[i].id)); return o; },
    pathToKing: pathToKing, shovelInfo: shovelInfo, hitChance: hitChance, moneyMult: moneyMult, estimate: estimate,
    scores: scores, kingInfo: kingInfo, node: has, fmtTime: fmtTime, hitPct: hitPct, linePrice: linePrice, lurePrice: lurePrice,
    maxLevel: maxLevel, shovelsFor: shovelsFor, gnomeStats: gnomeStats, recompute: recompute,
    goalInfo: goalInfo, goalAt: goalAt, bestValue: bestValue, valuePrice: valuePrice, valueOwned: valueOwned, featureOn: featureOn, moleCardIds: MOLE_CARD_ORDER,
    endPreview: endPreview, repFor: repFor, isShown: isShown, ownedNodeCount: ownedCount
  };
  globalThis.Rules = Rules;
})();
