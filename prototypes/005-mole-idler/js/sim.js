/* =====================================================================
   Molehill Millionaire: balance simulator (dev tool, no DOM).
   Plays whole arcs headlessly with the real rules (js/rules.js) in fixed 0.05 s ticks.
   Never touches localStorage or the save.

     runBalanceSim('active', { preset: 'none', seasons: 6, seed: 1 })  -> report object   ("seasons" = runs: the game has no Seasons, a cash out starts the next run)
     printReport(report)                                               -> tables via print()/console.log

   Profiles:  idle    taps until its first gnome, then never again
              casual  1 hit/s in bursts with breaks, catches 30% of Golden Moles, rarely fills Frenzy
              active  2.5 hits/s on the best mole, catches 80% of Golden Moles
   Presets (Toolshed to start with): none, tier1, tier2, tier3, kingReady, full
   The sim stops after `seasons` cash outs or `maxMinutes`, never at a King defeat (he is a recurring boss; the game has no end).
   Options:   seed, seasons (max runs to cash out), maxMinutes, endGain (cash out at +N% Tokens), probes (bool),
              forks {A,B,C}, burrowSeason / burrowMin (the bot buys King's Burrow from that run and minute on; the scorecard uses 8 and 50)
   Needs data.js and rules.js loaded first (plain scripts).
   ===================================================================== */
(function () {
  'use strict';
  var T = TUNING;
  var DT = T.dt;

  var BOT_PROFILES = {
    idle:   { rate: 2.5, tapUntilGnome: true, react: 0.15, golden: 0, bombMistake: 0.0, burst: null,           h: 0 },
    casual: { rate: 1.1, react: 0.35, golden: 0.30, bombMistake: 0.04, burst: { hits: [5, 12], pause: [4, 9] }, h: 0.7 },
    active: { rate: 2.5, react: 0.12, golden: 0.80, bombMistake: 0.0,  burst: null,                             h: 2.5 }
  };

  function mulberry(seed) {
    var a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // jsc has print(); in a browser print() would open the print dialog, so use the console there
  function say(s) { if (typeof globalThis.document === 'undefined' && typeof print === 'function') print(s); else console.log(s); }

  /* ---------- the buying model: a fluid estimate of income ---------- */
  // opt: {h: hand hits/s, lure: extra lure id, drum: bool}
  function model(g, ov, opt) {
    var d = Rules.derive(g, ov), n = g.meta.nodes, i, k;
    var sm = d.smarts, h = opt.h;
    var holes = d.holes, rich = !!n.richLawn;
    var ghostW = 0;
    var tot = 0, nb = 0, items = [], mamaW = 0;
    for (i = 0; i < MOLE_ORDER.length; i++) {
      var mt = MOLE_TYPES[MOLE_ORDER[i]], w = 0;
      if (mt.id === 'mole') w = mt.w;
      else if (mt.bomb) w = Rules.featureOn(g, 'bombs') ? mt.w : 0;
      else if (mt.lure) {
        var lu = g.run.lures[mt.lure];
        if ((lu && lu.owned && lu.on) || opt.lure === mt.lure) w = mt.w;
      }
      if (w && rich && RICH_LAWN_WEIGHT_TYPES.indexOf(mt.id) >= 0) w *= 2;
      if (w) { items.push({ t: mt, w: w }); tot += w; }
    }
    var hd = d.handDmg, gd = d.gnomeDmg, acc = d.gnomeAcc;
    var sw = 0, sCashH = 0, sCashC = 0, sNH = 0, sNC = 0, sP = 0, sPW = 0, sUp = 0, bombW = 0;
    for (i = 0; i < items.length; i++) {
      var it = items[i], t = it.t, pw = it.w / tot;
      sUp += pw * t.up * d.upMult;
      if (t.bomb) { bombW += pw; continue; }
      if (t.id === 'mama') mamaW = pw;
      var mult = 1;
      var dh = d.handIgnoreArmor ? hd : Math.max(1, hd - t.armor), nh = Math.ceil(t.hp / dh);
      var dc = Math.max(1, gd - t.armor), nc = Math.ceil(t.hp / dc);
      var pc = Rules.hitPct(acc, t.eva);
      var cH = d.val[t.id], cC = cH;               // a knocked-out mole pays its value, whatever the damage
      sw += pw; sCashH += pw * cH; sCashC += pw * cC; sNH += pw * nh; sNC += pw * nc;
      sP += pw * cC * pc; sPW += pw * cC;
    }
    if (sw <= 0) return 0;
    var nbf = 1 - bombW;                       // share of spawns that are not bombs
    var nH = sNH / sw, nC = sNC / sw, pbar = sPW > 0 ? sP / sPW : 0.5;
    var cashH = sCashH / sw, cashC = sCashC / sw;
    var effSm = [0.8, 0.85, 0.92, 0.95][sm];
    var effBomb = sm >= 1 ? 1 : Math.max(0.2, 1 - 1.6 * bombW);
    var swings = d.gnomes / d.swing;
    var crewHits = swings * effSm * effBomb * pbar;
    var crewKills = crewHits / Math.max(1, nC);
    var handKills = h > 0 ? h / Math.max(1, nH) : 0;
    var baby = mamaW * (n.moleFamilies ? 3 : 2) * 0.6;
    var stay = 0.8, S = 0, K = 0, hK = 0, cK = 0;
    for (k = 0; k < 4; k++) {
      S = holes / (d.respawn + stay) * (1 + baby);
      var Snb = S * nbf;
      hK = Math.min(handKills, Snb);                       // the hand always gets its taps in
      cK = Math.min(crewKills, Snb - hK);                  // the crew takes what is left
      K = hK + cK;
      var miss = Snb > 0 ? 1 - K / Snb : 0;
      stay = 0.5 + miss * Math.max(0, sUp - 0.5);
    }
    var cashHbest = cashH * 1.2;                           // the hand picks the juicy moles
    var cash = K > 0 ? (hK * cashHbest + cK * cashC) / K : 0;
    var shareH = K > 0 ? hK / K : 0;
    var fz = 1;
    if (opt.drum && h >= 1.5) { var dur = d.frenzyDur, fill = 60 / h + 2; fz = 1 + dur / (dur + fill); }
    var M = d.mBase * (g.run.luckyLeft > 0 ? 1.5 : 1);
    var inc = K * cash * M * fz;
    var crewInc = (1 - shareH) * K * cashC * M;
    inc += h * d.foreman * crewInc * fz;
    return inc;
  }

    function candidates(g, P, hNow) {
    var r = g.run, L = r.levels, out = [], i, id, k;
    var opt = { h: hNow, drum: !!g.meta.discovered.cards.drum };
    var base = model(g, null, opt);
    // Supply and crew only pay off together (a gnome with 1 damage, or a 6th hole nobody can reach, is worth little by
    // itself). So each item is valued as if the OTHER side were "grown up" a little: planned levels, real prices.
    var holesP = Math.min(Rules.maxLevel(g, 'holes'), L.holes + 2), baitP = Math.min(15, L.bait + 2);
    var crewP = {
      gnomes: Math.min(Rules.maxLevel(g, 'gnomes'), Math.max(L.gnomes, Math.ceil(0.7 * holesP))),
      crewPower: Math.max(L.crewPower, Math.ceil(L.hammer * 0.45)),
      crewAcc: Math.max(L.crewAcc, 4 + Math.floor(holesP / 2)),
      crewSpeed: Math.max(L.crewSpeed, Math.min(8, Math.floor(holesP / 1.5)))
    };
    var suppP = { holes: holesP, bait: baitP };
    var CREW = { gnomes: 1, crewPower: 1, crewSpeed: 1, crewAcc: 1 }, SUPP = { holes: 1, bait: 1 };
    function mk(parts, own, level) {                 // planned levels, with `own` at its real level (or level + 1)
      var o = {};
      for (var j = 0; j < parts.length; j++) for (var q in parts[j]) o[q] = parts[j][q];
      if (own) o[own] = level;
      return o;
    }
    function levelFor(key, need) {           // the smallest level of a damage line whose damage reaches `need` (capped a few dozen levels up)
      var lv = L[key], q = {};
      for (var n = 0; n < 40; n++, lv++) { q[key] = lv; var dd = Rules.derive(g, q); if ((key === 'hammer' ? dd.handDmg : dd.gnomeDmg) >= need) return lv; }
      return lv;
    }
    function addLine(id) {
      if (!Rules.isShown(g, id)) return;
      var mx = id.indexOf('val:') === 0 ? 0 : Rules.maxLevel(g, id);
      if (mx && L[id] >= mx) return;
      var key = id.indexOf('val:') === 0 ? 'val_' + id.slice(4) : id;
      var price = Rules.linePrice(g, id, L[key]), gain;
      if (CREW[id]) gain = model(g, mk([crewP, suppP], id, L[id] + 1), opt) - model(g, mk([crewP, suppP], id, L[id]), opt);
      else if (SUPP[id]) gain = model(g, mk([crewP, suppP], id, L[id] + 1), opt) - model(g, mk([crewP, suppP], id, L[id]), opt);
      else if (id === 'drum') {
        var o2 = { h: hNow, drum: true }, ovd = {}; ovd[id] = L[id] + 1;
        gain = model(g, ovd, o2) - model(g, null, o2);
      } else {
        var ov = {}; ov[key] = L[key] + 1;
        gain = model(g, ov, opt) - base;
      }
      out.push({ id: id, price: price, gain: gain });
    }
    for (i = 0; i < SHOP_LINE_ORDER.length; i++) addLine(SHOP_LINE_ORDER[i]);
    for (i = 0; i < VALUE_UP.order.length; i++) addLine('val:' + VALUE_UP.order[i]);       // the per-type value upgrades (the Moles tab)
    for (i = 0; i < SMARTS.length; i++) {
      var sm = SMARTS[i];
      if (L.smarts === sm.level - 1 && Rules.isShown(g, sm.id)) {
        out.push({ id: sm.id, price: sm.price, gain: model(g, mk([crewP, suppP], 'smarts', sm.level), opt) - model(g, mk([crewP, suppP], 'smarts', L.smarts), opt) });
      }
    }
    for (i = 0; i < LURES.length; i++) {
      var lu = LURES[i], st = r.lures[lu.id];
      if (st.owned || !Rules.isShown(g, 'lure:' + lu.id) || (lu.needs && !Rules.node(g, lu.needs))) continue;
      var o3 = { h: hNow, drum: opt.drum, lure: lu.id };
      var pl = mk([crewP, suppP]);
      // a tough mole only pays once hammers and bots can take it down: value the pack with the damage a player would plan for it
      var tm = MOLE_TYPES[lu.type], need = tm.hp / 2 + tm.armor;
      pl.hammer = Math.max(L.hammer, levelFor('hammer', need)); pl.crewPower = Math.max(pl.crewPower, levelFor('crewPower', need));
      // ... and with the value upgrades a player would buy for it so it is not worse than the Mole they have been upgrading (their price counts too)
      var vkey = 'val_' + lu.type, extra = 0, lvl = L[vkey], moleNow = Rules.derive(g, null).val.mole;
      while (lvl < 30 && tm.value * (1 + VALUE_UP.per * lvl) * Math.pow(2, VALUE_UP.ms.filter(function (m) { return lvl >= m; }).length) < moleNow) { extra += Rules.linePrice(g, 'val:' + lu.type, lvl); lvl++; }
      pl[vkey] = lvl;
      out.push({ id: 'lure:' + lu.id, price: Rules.lurePrice(g, lu) + extra, gain: model(g, pl, o3) - model(g, pl, opt), buyPrice: Rules.lurePrice(g, lu) });
    }
    return { list: out, base: base };
  }

  /* ---------- the hand ---------- */
  function Bot(profile, seed) {
    this.P = BOT_PROFILES[profile];
    this.rng = mulberry(seed * 7919 + 13);
    this.tokens = 0; this.pause = 0; this.burstLeft = 0; this.goldDecision = {}; this.kingTap = 0;
    this.profile = profile;
  }
  Bot.prototype.rate = function (g) {
    var P = this.P;
    if (P.tapUntilGnome && g.run.levels.gnomes >= 1) return 0;
    return P.rate;
  };
  Bot.prototype.hNow = function (g) {
    var P = this.P;
    if (P.tapUntilGnome) return g.run.levels.gnomes >= 1 ? 0 : P.rate;
    return P.h;
  };
  Bot.prototype.pickCell = function (g) {
    var P = this.P, i, h, m, best = -1, bestV = -1;
    if (g.king) { this.kingTap = (this.kingTap + 1) % 4; return g.king.cells[this.kingTap]; }
    var claimed = this.claimed || (this.claimed = {}), gi;
    for (var ck in claimed) delete claimed[ck];
    for (gi = 0; gi < g.gnomes.length; gi++) { var gn = g.gnomes[gi]; if (gn.state === 'swing' && !gn.landed && gn.th) claimed[gn.th.cell] = (claimed[gn.th.cell] || 0) + 1; }
    for (i = 0; i < g.holes.length; i++) {
      h = g.holes[i]; m = h.mole;
      if (!h.dug || !m || h.king) continue;
      if (m.age < P.react) continue;
      if (m.golden) {
        var dec = this.goldDecision[m.id];
        if (dec === undefined) { dec = this.rng() < P.golden; this.goldDecision[m.id] = dec; }
        if (dec) return h.cell;
        continue;
      }
      if (m.bomb) { if (this.rng() < P.bombMistake) return h.cell; continue; }
      var tp = MOLE_TYPES[m.type];
      var d = g.d, dealt = d.handIgnoreArmor ? d.handDmg : Math.max(1, d.handDmg - m.armor);
      var nh = Math.ceil(m.hp / dealt);
      var v = (d.val[m.type] * m.mult / nh) / (1 + 0.2 * Math.max(0, m.upLeft)) * (m.mark > 0 ? 0.7 : 1);       // cash per tap
      if (claimed[h.cell] && !P.steal && m.upLeft > 0.35 && m.hp <= d.handDmg) continue;   // leave a mole a gnome is already swinging at, unless it is about to leave
      if (v > bestV) { bestV = v; best = h.cell; }
    }
    return best;
  };
  Bot.prototype.play = function (g, dt) {
    var P = this.P, rate = this.rate(g);
    if (rate <= 0) { this.tokens = 0; return; }
    if (this.pause > 0) { this.pause -= dt; return; }
    this.tokens += rate * dt;
    if (this.tokens > 1) this.tokens = 1;
    var guard = 0;
    while (this.tokens >= 1 && guard++ < 3) {
      var cell = this.pickCell(g);
      if (cell < 0) break;
      this.tokens -= 1;
      Rules.tap(g, cell);
      if (P.burst) {
        if (this.burstLeft <= 0) this.burstLeft = P.burst.hits[0] + Math.floor(this.rng() * (P.burst.hits[1] - P.burst.hits[0]));
        if (--this.burstLeft <= 0) this.pause = P.burst.pause[0] + this.rng() * (P.burst.pause[1] - P.burst.pause[0]);
      }
    }
    // Thunder Clap when the lawn is busy
    if (g.meta.nodes.thunderClap && g.run.clapCd <= 0 && P.rate >= 1.5) {
      var up = 0; for (var i = 0; i < g.holes.length; i++) if (g.holes[i].mole && !g.holes[i].mole.bomb) up++;
      if (up >= 5 || g.king) Rules.thunderClap(g);
    }
  };

  /* ---------- shopping ---------- */
  var NOFLOOR = { gnomes: 1, crewSpeed: 1, crewAcc: 1 };   // spare change never buys more bodies than the lawn can use
  var GROUP = { holes: 'supply', bait: 'supply', gnomes: 'crew', crewPower: 'crew', crewSpeed: 'crew', crewAcc: 'crew',
                smarts1: 'crew', smarts2: 'crew', smarts3: 'crew' };
  // Greedy by payback (price / predicted income gain), steered by the bottleneck chip the way the HUD teaches a player:
  // NEED MOLES makes supply items attractive, NEED CREW makes crew items attractive.
  function shop(g, bot, ctl) {
    var r = g.run, guard = 0, P = bot.P;
    var hNow = bot.hNow(g);
    while (guard++ < 12) {
      var cs = candidates(g, P, hNow), list = cs.list, i;
      var chip = g.live.chip, base = Math.max(1, r.income30 > 0 ? r.income30 : cs.base);
      var want = chip === 'NEED MOLES' ? 'supply' : chip === 'NEED CREW' ? 'crew' : '';
      for (i = 0; i < list.length; i++) {
        var c = list[i], grp = GROUP[c.id] || (c.id.indexOf('lure:') === 0 ? 'supply' : 'power');
        var gain = c.gain;
        if (c.price <= 0.02 * r.cash && !NOFLOOR[c.id]) gain = Math.max(gain, ctl.minGain * base);   // small change buys cheap things even when the model sees no gain
        if (want && grp === want && gain < ctl.floor * base) gain = ctl.floor * base;
        var ratio = gain > 0 ? c.price / gain : Infinity;
        if (want && grp === want) ratio *= ctl.steer;
        else if (want && (grp === 'supply' || grp === 'crew') && grp !== want) ratio *= 1.6;
        c.ratio = ratio;
      }
      list.sort(function (a, b) { return a.ratio - b.ratio; });
      var bestAny = null;
      for (i = 0; i < list.length; i++) if (list[i].ratio < Infinity) { bestAny = list[i]; break; }
      if (!bestAny) return;
      var pick = null;
      // the first gnome is always worth it: it starts Golden Moles and the idle income
      if (r.levels.gnomes === 0 && Rules.isShown(g, 'gnomes') && r.cash >= Rules.linePrice(g, 'gnomes', 0)) {
        for (i = 0; i < list.length; i++) if (list[i].id === 'gnomes') pick = list[i];
      }
      if (!pick && want) {                                         // follow the chip: buy what fixes the bottleneck
        var top = null;
        for (i = 0; i < list.length; i++) {
          var cg = GROUP[list[i].id] || (list[i].id.indexOf('lure:') === 0 ? 'supply' : 'power');
          if (cg === want && list[i].ratio < Infinity) { top = list[i]; break; }
        }
        if (top) {
          if (top.price <= r.cash) pick = top;
          else if ((top.price - r.cash) / base < ctl.waitEta) return;      // saving up for it (short waits only)
        }
      }
      for (i = 0; !pick && i < list.length; i++) {
        var a = list[i];
        if (a.ratio === Infinity) break;
        if (a.price > r.cash) continue;
        if (a !== bestAny) {
          var etaB = Math.max(0, (bestAny.price - r.cash) / base);
          if (etaB < 10 && bestAny.ratio < a.ratio * 0.5 && a.price > 0.15 * bestAny.price) continue;   // wait for the much better item
        }
        pick = a;
      }
      if (!pick) return;
      var res = Rules.buy(g, pick.id, 1);
      if (!res.ok) return;
      ctl.purchases.push(g.run.seasonTime);
    }
  }

  function shopToolshed(g, ctl) {
    var bought = true;
    while (bought) {
      bought = false;
      for (var i = 0; i < SIM_TOOLSHED_PLAN.length; i++) {
        var id = SIM_TOOLSHED_PLAN[i];
        if (FORKS[id]) {
          var cur = g.meta.forks[id];
          if (cur) continue;
          id = (ctl.forks || SIM_FORK_PICKS)[id];
        }
        if (id === 'kingsBurrow' && (g.meta.season < ctl.burrowSeason || ctl.now < ctl.burrowMin * 60)) continue;     // build the economy first, bring the King in later
        var inf = Rules.nodeInfo(g, id);
        if (inf && inf.canBuy) { Rules.buyNode(g, id); bought = true; ctl.nodesBought.push(id); }
      }
    }
  }

  /* ---------- active / idle probe (clone the state, play 40 s both ways) ---------- */
  function probe(g, profile, seed) {
    var saved = Rules.serialize(g), out = {};
    function runClone(prof) {
      var c = Rules.create(saved, { seed: seed });
      var b = new Bot(prof, seed + 5);
      var warm = 10, meas = 40, i, n0, c0;
      for (i = 0; i < warm / DT; i++) { b.play(c, DT); Rules.step(c, DT); c.events.length = 0; }
      n0 = c.cum.all; c0 = c.cum.hand;
      for (i = 0; i < meas / DT; i++) { b.play(c, DT); Rules.step(c, DT); c.events.length = 0; }
      return { inc: (c.cum.all - n0) / meas, hand: c.cum.hand - c0, tot: c.cum.all - n0 };
    }
    var a = runClone(profile), idle = runClone('idle');
    // an idle clone never taps: force it
    return { ratio: idle.inc > 0 ? a.inc / idle.inc : 99, share: a.tot > 0 ? a.hand / a.tot : 0, active: a.inc, idle: idle.inc };
  }

  /* ---------- the main run ---------- */
  function runBalanceSim(profile, opts) {
    opts = opts || {};
    var seed = opts.seed != null ? opts.seed : 1;
    var g = Rules.create(null, { seed: seed });
    var bot = new Bot(profile, seed);
    var maxSeasons = opts.seasons || 6, maxSec = (opts.maxMinutes || 130) * 60;
    var ctl = { purchases: [], nodesBought: [], forks: opts.forks || SIM_FORK_PICKS, burrowSeason: opts.burrowSeason != null ? opts.burrowSeason : 6, burrowMin: opts.burrowMin != null ? opts.burrowMin : 0, now: 0,
                steer: opts.steer != null ? opts.steer : 0.6, floor: opts.floor != null ? opts.floor : 0.04, waitEta: opts.waitEta != null ? opts.waitEta : 4, minGain: opts.minGain != null ? opts.minGain : 0.002 };
    var endGain = opts.endGain != null ? opts.endGain : 1.6, stallEta = opts.stallEta != null ? opts.stallEta : 0;
    if (opts.preset && opts.preset !== 'none') {
      Rules.preset(g, opts.preset, ctl.forks);
      var cost = 0;
      for (var nk in g.meta.nodes) if (g.meta.nodes[nk]) { for (var q = 0; q < NODES.length; q++) if (NODES[q].id === nk) cost += NODES[q].cost; }
      g.meta.shovelsEarned = cost; g.meta.lifetimeCash = T.shovel.per * cost * cost; g.meta.firstSeasonDone = true;
      Rules.newRun(g);
    }
    var report = { profile: profile, seed: seed, preset: opts.preset || 'none', seasons: [], king: null, minutes: 0, shovelsAtKing: 0, firstSeasonPurchases: [], endedBy: '' };
    var S = null, tNow = 0, sec = 0, nextShop = 0, nextProbe = 0, probeIdx = 0, prevCum = null, firstTotal = 0;
    var PROBE_AT = [150, 300, 480, 660];

    function newSeasonRecord() {
      S = { n: g.meta.season, start: tNow, len: 0, firstUpgrade: 0, firstShovel: 0, firstGnome: 0, firstLure: 0, frenzy: 0, d1k: 0, unlock: 0, glow: 0,
            kingVisits: 0, kingDefeats: 0, goals: [], half: 0, passPrev: 0, cash: 0, shovels: 0, shovelsTotal: 0, handShare: 0, ratios: [], shares: [], flips: 0, endReason: '', gnomes: 0, holes: 0,
            st0: { sw: g.meta.stats.crewSwings, late: g.meta.stats.whiffsLate, roll: g.meta.stats.whiffsRoll }, cum0: { all: g.cum.all, hand: g.cum.hand, crew: g.cum.crew, golden: g.cum.golden }, startCash: g.run.cash, lifeStart: g.meta.lifetimeCash };
      probeIdx = 0;
    }
    newSeasonRecord();
    var kingFights = [];
    while (tNow < maxSec) {
      bot.play(g, DT);
      Rules.step(g, DT);
      tNow += DT; sec += DT;
      var r = g.run, st = r.seasonTime;
      // events we care about
      var evs = g.events;
      for (var e = 0; e < evs.length; e++) {
        var E = evs[e];
        if (E.type === 'buy') {
          if (!S.firstUpgrade && E.id === 'hammer') S.firstUpgrade = st;
          if (!S.firstGnome && E.id === 'gnomes') S.firstGnome = st;
          if (!S.firstLure && E.id.indexOf('lure:') === 0) S.firstLure = st;
          if (S.n === 1 && st < 190) report.firstSeasonPurchases.push(+st.toFixed(2));
        } else if (E.type === 'goal') {
          S.goals.push({ at: E.at, label: E.label, t: st });
        } else if (E.type === 'kingPhase') {
          if (E.phase === 'arrive') { kingFights.push({ at: tNow / 60, start: tNow, season: S.n, level: E.level, hp: E.hp }); S.kingVisits++; if (!report.shovelsAtKing) report.shovelsAtKing = g.meta.shovelsEarned; }
          else if (E.phase === 'defeat') { var kw = kingFights[kingFights.length - 1]; kw.win = true; kw.len = E.time; kw.payout = E.payout; kw.payoutSecs = E.payout / Math.max(1, r.income30); kw.doneAt = tNow / 60; S.kingDefeats++; }
          else if (E.phase === 'leave') { var kf = kingFights[kingFights.length - 1]; kf.leave = true; kf.len = tNow - kf.start; kf.hpLeft = E.hp / E.maxHp; kf.crown = E.crown; }
        }
      }
      evs.length = 0;
      if (!S.firstShovel && g.meta.lifetimeCash >= 100) S.firstShovel = st;
      if (!S.frenzy && g.meta.discovered.cards.drum && r.seasonCash >= 1000) S.frenzy = st;
      if (!S.d1k && r.seasonCash >= 1000) S.d1k = st;
      if (g.cum.crew - S.cum0.crew >= 0.5 * (g.cum.all - S.cum0.all) && !S.half && st > 60) S.half = st;
      if (S.n > 1 && !S.passPrev && r.seasonCash >= firstTotal) S.passPrev = st;
      var si = null;
      if (sec >= 0.5) {
        sec -= 0.5;
        si = Rules.shovelInfo(g);
        if (si.canEnd && !S.unlock && !g.meta.firstSeasonDone || (si.canEnd && !S.unlock)) S.unlock = st;
        if (si.glow && !S.glow) S.glow = st;
        shop(g, bot, ctl);
        if (opts.probes !== false && probeIdx < PROBE_AT.length && st >= PROBE_AT[probeIdx]) {
          probeIdx++;
          var pr = probe(g, profile, seed + 100 + S.n);
          S.ratios.push(pr.ratio); S.shares.push(pr.share);
        }
        // cash out decision
        if (si.canEnd && !g.king) {
          var want = g.meta.firstSeasonDone ? (si.pending >= endGain * Math.max(1, g.meta.shovelsEarned)) : si.glow;
          if (want && stallEta > 0) {                      // the cards all say "in N s": the run has stalled
            var cs2 = candidates(g, bot.P, bot.hNow(g)), inc2 = Math.max(1, r.income30), minEta = 1e9;
            for (var q2 = 0; q2 < cs2.list.length; q2++) { var c2 = cs2.list[q2]; if (c2.gain > 0) minEta = Math.min(minEta, Math.max(0, (c2.price - r.cash) / inc2)); }
            if (minEta < stallEta && st < 15 * 60) want = false;
          }
          var timeUp = st >= (S.n === 1 ? 40 : 15) * 60;
          if (g.meta.nodes.kingsBurrow && !S.kingVisits && !timeUp) want = false;   // wait for his first visit this run
          if (g.meta.nodes.kingsBurrow && st >= 25 * 60) want = true;
          if (want || (timeUp && !g.meta.nodes.kingsBurrow)) {
            S.endReason = want ? (g.meta.firstSeasonDone ? 'gain' : 'glow') : 'time';
            closeSeason(g, S, tNow);
            if (S.n === 1) firstTotal = S.cash;
            report.seasons.push(S);
            if (report.seasons.length >= maxSeasons) { report.endedBy = 'seasons'; break; }
            var res = Rules.cashOut(g);               // the run restarts inside this call; the bot then buys Workshop nodes into the running run
            S.grant = res.grant; S.shovelsTotal = res.shovelsTotal;
            ctl.nodesBought.length = 0;
            ctl.now = tNow;
            shopToolshed(g, ctl);
            S.nodes = ctl.nodesBought.slice();
            newSeasonRecord();
          }
        }
      }
    }
    if (S && report.seasons[report.seasons.length - 1] !== S) { closeSeason(g, S, tNow); S.endReason = 'open'; report.seasons.push(S); }
    report.minutes = tNow / 60;
    var won = kingFights.filter(function (x) { return x.win; });
    report.king = { fights: kingFights, firstVisitMin: kingFights.length ? kingFights[0].at : null, firstDefeatMin: won.length ? won[0].doneAt : null, defeats: won.length };
    if (!report.endedBy) report.endedBy = 'time';
    report.chipFlipsS1 = report.seasons.length ? report.seasons[0].flips : 0;
    return report;
  }

  function closeSeason(g, S, tNow) {
    S.len = tNow - S.start; S.cash = g.run.seasonCash;
    S.shovels = Rules.shovelInfo(g).pending;
    var all = g.cum.all - S.cum0.all, hand = g.cum.hand - S.cum0.hand;
    S.handShare = all > 0 ? hand / all : 0;
    S.flips = g.ring.flips;
    var st = g.meta.stats, sw = st.crewSwings - S.st0.sw, lt = st.whiffsLate - S.st0.late, rl = st.whiffsRoll - S.st0.roll, tot = Math.max(1, lt + rl + Math.max(0, sw - lt - rl));
    S.mix = { roll: rl / tot, late: lt / tot, hit: Math.max(0, sw - lt - rl) / tot };
    S.gnomes = g.run.levels.gnomes; S.holes = g.run.levels.holes;
    S.shovelsTotal = g.meta.shovelsEarned + S.shovels;
  }

  /* ---------- reporting ---------- */
  function mmss(s) { if (!s) return '-'; s = Math.round(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function money(x) {
    if (x < 1e4) return '$' + Math.round(x);
    var u = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
    for (var i = 0; i < u.length; i++) if (x >= u[i][0]) return '$' + (x / u[i][0]).toFixed(x / u[i][0] < 10 ? 2 : 1) + u[i][1];
    return '$' + Math.round(x);
  }
  function treeTotal() { var t = 0, seen = {}; for (var i = 0; i < NODES.length; i++) { var n = NODES[i]; if (n.fork) { if (seen[n.fork]) continue; seen[n.fork] = 1; } t += n.cost; } return t; }
  function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
  function avg(a) { if (!a.length) return 0; var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }

  function printReport(r) {
    say('== ' + r.profile + '  seed ' + r.seed + '  preset ' + r.preset + '  played ' + r.minutes.toFixed(1) + ' min  (' + r.endedBy + ')');
    say(pad('Run', 7) + pad('length', 8) + pad('cash', 9) + pad('+Tok', 7) + pad('total', 7) + pad('bots', 7) + pad('holes', 6) + pad('hand%', 7) + pad('act/idle', 9) + pad('flips', 6) + pad('ended', 6) + pad('roll/late/hit', 15) + 'new nodes');
    for (var i = 0; i < r.seasons.length; i++) {
      var s = r.seasons[i];
      say(pad(s.n, 7) + pad(mmss(s.len), 8) + pad(money(s.cash), 9) + pad(s.shovels, 7) + pad(s.shovelsTotal, 7) + pad(s.gnomes, 7) + pad(s.holes, 6) +
          pad(Math.round(s.handShare * 100) + '%', 7) + pad(s.ratios.length ? avg(s.ratios.slice(s.n === 1 ? 1 : 0)).toFixed(2) + 'x' : '-', 9) +
          pad(s.flips, 6) + pad(s.endReason, 6) + pad(Math.round(s.mix.roll * 100) + '/' + Math.round(s.mix.late * 100) + '/' + Math.round(s.mix.hit * 100), 15) + (s.nodes ? s.nodes.join(',') : ''));
    }
    var s1 = r.seasons[0];
    if (s1) say('Run 1 milestones: first upgrade ' + mmss(s1.firstUpgrade) + ' | first Token ' + mmss(s1.firstShovel) + ' | first bot ' + mmss(s1.firstGnome) +
                ' | first Mole Pack ' + mmss(s1.firstLure) + ' | $1k ' + mmss(s1.d1k) + ' | Cash out unlocked ' + mmss(s1.unlock) + ' | glow ' + mmss(s1.glow) + ' | crew >= half ' + mmss(s1.half));
    if (s1 && s1.goals.length) say('Run 1 goals: ' + s1.goals.map(function (q) { return money(q.at) + ' ' + mmss(q.t); }).join(' | '));
    if (r.seasons[1]) say('Run 2 passes run 1 total cash at ' + mmss(r.seasons[1].passPrev) + ' into run 2');
    if (r.king && r.king.fights.length) {
      var f = [];
      for (var k = 0; k < r.king.fights.length; k++) { var x = r.king.fights[k]; f.push('run ' + x.season + ' LV' + x.level + ' ' + (x.win ? 'DEFEAT ' + mmss(x.len) + ' +' + money(x.payout) + ' (' + Math.round(x.payoutSecs) + ' s of income)' : 'left ' + mmss(x.len) + ' (' + Math.round(x.hpLeft * 100) + '% hp' + (x.crown ? ', crown on' : '') + ')') + ' @' + x.at.toFixed(1) + ' min'); }
      say('King visits: ' + f.join(' ; '));
    }
    if (r.shovelsAtKing) say('At his first visit: ' + r.shovelsAtKing + ' Tokens earned = ' + Math.round(100 * r.shovelsAtKing / treeTotal()) + '% of the ' + treeTotal() + '-Token Workshop (one side of each fork).');
    var gaps = [], p = r.firstSeasonPurchases;
    for (var j = 1; j < p.length; j++) gaps.push(p[j] - p[j - 1]);
    if (gaps.length) {
      gaps.sort(function (a, b) { return a - b; });
      say('Purchases in first 3 min: ' + p.length + ', gap median ' + gaps[Math.floor(gaps.length / 2)].toFixed(1) + ' s, p10 ' + gaps[Math.floor(gaps.length * 0.1)].toFixed(1) + ' s, p90 ' + gaps[Math.floor(gaps.length * 0.9)].toFixed(1) + ' s, max ' + gaps[gaps.length - 1].toFixed(1) + ' s; first at ' + p[0] + ' s');
    }
  }


  /* ---------- scorecard: the README success criteria against several seeds ---------- */
  function median(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); return b[Math.floor(b.length / 2)]; }
  function mean(a) { var t = 0; for (var i = 0; i < a.length; i++) t += a[i]; return a.length ? t / a.length : 0; }
  function runScorecard(opts) {
    opts = opts || {};
    var seeds = opts.seeds || 3, out = { active: [], casual: [], idle: [] }, p, i, rows = [];
    var profiles = opts.profiles || ['active', 'casual', 'idle'];
    for (p = 0; p < profiles.length; p++) for (i = 1; i <= seeds; i++) {
      var o = { seed: i, seasons: 9, maxMinutes: profiles[p] === 'active' ? 110 : 300, burrowSeason: 8, burrowMin: 50 };
      for (var k in opts.run || {}) o[k] = opts.run[k];
      out[profiles[p]].push(runBalanceSim(profiles[p], o));
    }
    function row(name, value, target, pass) { rows.push({ name: name, value: value, target: target, pass: pass }); }
    var A = out.active, I = out.idle, C = out.casual;
    if (A.length) {
      var gn = A.map(function (r) { return r.seasons[0].firstGnome; }), un = A.map(function (r) { return r.seasons[0].unlock; }), gl = A.map(function (r) { return r.seasons[0].glow; });
      var ps = A.map(function (r) { return r.seasons[1] ? r.seasons[1].passPrev : 0; }), fl = A.map(function (r) { return r.seasons[0].flips; });
      row('Active: first bot (worst seed)', mmss(Math.max.apply(null, gn)), '<= 1:30', Math.max.apply(null, gn) <= 90);
      row('Active: cash out unlocked (worst)', mmss(Math.max.apply(null, un)), '<= 8:00', Math.max.apply(null, un) <= 480);
      row('Active: cash out glows (worst)', mmss(Math.max.apply(null, gl)), '<= 10:00', Math.max.apply(null, gl) <= 600);
      row('Active: run 2 passes run 1 cash (worst)', mmss(Math.max.apply(null, ps)), '<= 3:00', Math.max.apply(null, ps) <= 180 && Math.min.apply(null, ps) > 0);
      row('Active: bottleneck chip flips in run 1 (min / median)', Math.min.apply(null, fl) + ' / ' + median(fl), '>= 4', median(fl) >= 4);
      var ratios = [], shares = [], first = [];
      A.forEach(function (r) {
        if (r.seasons[0].ratios.length) first.push(r.seasons[0].ratios[0]);
        for (var q = 1; q < Math.min(5, r.seasons.length); q++) { ratios = ratios.concat(r.seasons[q].ratios); shares.push(r.seasons[q].handShare); }
      });
      row('Active: first-3-min active/idle (run 1 probe at 2:30)', mean(first).toFixed(1) + 'x', '>= 5x', mean(first) >= 5);
      row('Active: active/idle in runs 2-5 (mean / median)', mean(ratios).toFixed(2) + 'x / ' + median(ratios).toFixed(2) + 'x', '1.7 - 2.2x', mean(ratios) >= 1.7 && mean(ratios) <= 2.2);
      var inband = 0; for (i = 0; i < ratios.length; i++) if (ratios[i] >= 1.7 && ratios[i] <= 2.2) inband++;
      row('Active: share of probes inside 1.7 - 2.2x', Math.round(100 * inband / Math.max(1, ratios.length)) + '%', 'info', true);
      row('Active: hand share of income, runs 2-5 (min / mean)', Math.round(100 * Math.min.apply(null, shares)) + '% / ' + Math.round(100 * mean(shares)) + '%', '>= 30%', Math.min.apply(null, shares) >= 0.30);
      var kv = A.map(function (r) { return r.king.firstVisitMin == null ? 999 : r.king.firstVisitMin; }), kd = A.map(function (r) { return r.king.firstDefeatMin == null ? 999 : r.king.firstDefeatMin; });
      function mm(a2) { return Math.min.apply(null, a2) >= 999 ? 'none' : Math.min.apply(null, a2).toFixed(0) + ' / ' + (Math.max.apply(null, a2) >= 999 ? 'not beaten' : Math.max.apply(null, a2).toFixed(0)); }
      row('Active: first King visit at (min / max minutes)', mm(kv), 'info', true);
      row('Active: first King defeat at (min / max minutes)', mm(kd), '50 - 80 min', Math.min.apply(null, kd) >= 50 && Math.max.apply(null, kd) <= 80);
      var hrs = 0, vis = 0, dfs = 0;     // the bot digs the Burrow from run 8, so the rate is over the last two runs it played with him around
      A.forEach(function (r) { var ks = r.seasons.filter(function (S2) { return S2.kingVisits > 0 || S2.n >= 8; }).slice(-2); ks.forEach(function (S2) { hrs += S2.len / 3600; vis += S2.kingVisits; dfs += S2.kingDefeats; }); });
      row('Active: King visits / defeats per hour, last 2 Burrow runs', (vis / Math.max(1e-9, hrs)).toFixed(1) + ' / ' + (dfs / Math.max(1e-9, hrs)).toFixed(1), 'info', true);
      var ps2 = []; A.forEach(function (r) { r.king.fights.forEach(function (x) { if (x.win) ps2.push(x.payoutSecs); }); });
      row('Active: King payout as seconds of income (median / max)', ps2.length ? Math.round(median(ps2)) + ' s / ' + Math.round(Math.max.apply(null, ps2)) + ' s' : 'none', 'info', true);
      var nvis = 0, nwin = 0; A.forEach(function (r) { r.king.fights.forEach(function (x) { nvis++; if (x.win) nwin++; }); });
      row('Active: King defeats / visits (all seeds)', nwin + ' / ' + nvis, 'most beaten', nvis > 0 && nwin / nvis >= 0.6);
      var shr = A.map(function (r) { return r.seasons[4] ? r.seasons[4].shovelsTotal / treeTotal() : 0; });
      row('Active: Workshop share affordable at the end of run 5 (min / mean)', Math.round(100 * Math.min.apply(null, shr)) + '% / ' + Math.round(100 * mean(shr)) + '%', '55 - 70%', mean(shr) >= 0.55 && mean(shr) <= 0.70);
      var gaps = [];
      A.forEach(function (r) { var q = r.firstSeasonPurchases; for (var j = 1; j < q.length; j++) gaps.push(q[j] - q[j - 1]); });
      var within = 0; for (i = 0; i < gaps.length; i++) if (gaps[i] >= 3 && gaps[i] <= 10) within++;
      gaps.sort(function (a, b) { return a - b; });
      row('Active: purchase gaps, first 3 min (median / p90 / in 3-10 s)', gaps[Math.floor(gaps.length / 2)].toFixed(1) + ' s / ' + gaps[Math.floor(gaps.length * 0.9)].toFixed(1) + ' s / ' + Math.round(100 * within / gaps.length) + '%', 'every 3 - 10 s', gaps[Math.floor(gaps.length / 2)] >= 3 && gaps[Math.floor(gaps.length / 2)] <= 10);
    }
    if (I.length) {
      var iu = I.map(function (r) { return r.seasons[0].unlock; }), ig = I.map(function (r) { return r.seasons[0].glow || 99999; }), ip = I.map(function (r) { return r.seasons[1] ? r.seasons[1].passPrev || 99999 : 99999; });
      row('Idle: cash out unlocked (worst)', mmss(Math.max.apply(null, iu)), '<= 20:00', Math.max.apply(null, iu) <= 1200);
      row('Idle: cash out glows (worst)', Math.max.apply(null, ig) >= 99999 ? 'not reached' : mmss(Math.max.apply(null, ig)), '<= 30:00', Math.max.apply(null, ig) <= 1800);
      row('Idle: run 2 passes run 1 cash (worst)', Math.max.apply(null, ip) >= 99999 ? 'not reached' : mmss(Math.max.apply(null, ip)), '<= 10:00', Math.max.apply(null, ip) <= 600);
    }
    if (C.length) {
      row('Casual: cash out unlocked (median)', mmss(median(C.map(function (r) { return r.seasons[0].unlock; }))), 'info', true);
      row('Casual: first King defeat at (minutes, median)', (function () { var m = C.map(function (r) { return r.king.firstDefeatMin == null ? 999 : r.king.firstDefeatMin; }); return median(m) >= 999 ? 'not within ' + Math.round(C[0].minutes) + ' min' : median(m).toFixed(0); })(), 'info', true);
    }
    return { rows: rows, reports: out };
  }
  function printScorecard(sc) {
    say('Scorecard');
    for (var i = 0; i < sc.rows.length; i++) { var r = sc.rows[i]; say((r.pass ? ' ok   ' : ' MISS ') + pad(r.name, 62) + pad(r.value, 24) + 'target ' + r.target); }
  }
  // Fast-forward a live game with a bot profile playing the hand (dev panel time skip). No shopping.
  var ffBots = {};
  function simFastForward(g, seconds, profile, seed) {
    var key = profile + ':' + (seed || 0);
    var bot = ffBots[key] || (ffBots[key] = new Bot(profile || 'active', seed || 1));
    var n = Math.round(seconds / DT);
    for (var i = 0; i < n; i++) { bot.play(g, DT); Rules.step(g, DT); g.events.length > 2000 && (g.events.length = 0); }
  }

  globalThis.BOT_PROFILES = BOT_PROFILES;
  globalThis.runScorecard = runScorecard;
  globalThis.printScorecard = printScorecard;
  globalThis.simFastForward = simFastForward;
  globalThis.SimBot = Bot;
  globalThis.runBalanceSim = runBalanceSim;
  globalThis.printReport = printReport;
  globalThis.simInternals = { candidates: candidates, model: model, shop: shop };
  globalThis.simFmt = { mmss: mmss, money: money, pad: pad };
})();
