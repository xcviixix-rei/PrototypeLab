// 002 · Spin the Bottle (v3): the same game as v2, shown as a lamp-lit 3D table with almost no text.
// Can one Spin plus items that visibly reshape each seat's slice of the table stay readable
// with a minimal screen and every detail on hover?
//
// Odds rule: the result of a spin is ONE uniform random angle. Wedge size on screen is the
// exact probability. There is no hidden weighting anywhere in this file.
import { E, hot, initEngine, addHot, hideTip, refreshLabels as refreshSceneLabels, showTip, refreshTip, floaterAt, toScreen, whenReady, nextFrames } from "./engine.js";
import { V } from "./view.js";

(function () {
  "use strict";

  const D = window.SB_DATA, A = window.SB_ART;
  const { DATA, ITEMS, ITEM_IDS, PLAYERS, BOSSES, BOSS_IDS, RARITY } = D;

  const STORAGE_PREFIX = "prototype-lab:002-spin-the-bottle:";
  const params = new URLSearchParams(location.search);
  const DEV = params.has("dev");

  // ---------------------------------------------------------------- tiny helpers
  const $ = (id) => document.getElementById(id);
  let rand = Math.random;
  const mulberry32 = A.mulberry32;
  if (params.has("seed")) rand = mulberry32(parseInt(params.get("seed"), 10) || 1);

  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    if (props) {
      for (const k in props) {
        const v = props[k];
        if (v === false || v == null) continue;
        if (k === "class") e.className = v;
        else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? "" : v);
      }
    }
    for (const c of kids.flat()) if (c != null && c !== false) e.append(c);
    return e;
  }
  const norm = (a) => ((a % 360) + 360) % 360;
  const shortest = (d) => ((d + 540) % 360) - 180;
  const r2 = (x) => Math.round(x * 100) / 100;
  const fmt = (n) => Number(n).toLocaleString("en-US");
  let lockUntil = 0;   // briefly ignore input after the screen changes (double-tap and key-repeat protection)
  let wobTok = 0;      // cancels a running landing wobble

  let gen = 0; // bumps on every new run so stale timers do nothing
  function later(fn, ms) { const g = gen; setTimeout(() => { if (g === gen) { fn(); E.dirty = true; } }, ms); }

  function store(key, val) { try { localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(val)); } catch (e) { /* ignore */ } }
  function load(key) { try { const v = localStorage.getItem(STORAGE_PREFIX + key); return v ? JSON.parse(v) : null; } catch (e) { return null; } }

  // ---------------------------------------------------------------- sound (optional ticks)
  let sound = true;
  let actx = null;
  function blip(freq, dur, vol, type) {
    if (!sound) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; // no sound before the first click or key
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || "square"; o.frequency.value = freq; g.gain.value = vol || 0.025;
      o.connect(g); g.connect(actx.destination);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
      o.start(); o.stop(actx.currentTime + dur);
    } catch (e) { /* no audio, fine */ }
  }

  // ---------------------------------------------------------------- state
  let S = null;       // run state
  let N = null;       // night state (null outside a night)
  let pl = [];        // players
  let chairs = [];    // chairs
  let curW = [1, 1, 1, 1, 1];   // weights currently drawn (tweened)
  let curOff = 0;     // ring rotation currently drawn
  let curLayout = []; // wedge layout currently drawn
  let bottleAngle = 0;
  let dev = { fast: false, force: -1 };
  let closeProceed = null, booted = false;

  const has = (id) => S.shelf.includes(id);
  const bagCount = () => S.bag.filter(Boolean).length;
  const bagFull = () => bagCount() >= DATA.bagSize;
  const shelfFull = () => S.shelf.length >= DATA.shelfSize;
  function bagAdd(id, paid) { const i = S.bag.indexOf(null); if (i >= 0) { S.bag[i] = id; S.bagPaid[i] = paid == null ? ITEMS[id].price : paid; } }
  const price = (id) => ITEMS[id].price * D.tier(S.night);
  const sellPrice = (paid) => Math.max(1, Math.floor(paid / 2));
  const magnetMult = () => (has("lodestone") ? DATA.lodestone : DATA.magnet);

  function bossFor(n) {
    if (S.forceBoss) return S.forceBoss;
    if (!D.isBossNight(n)) return null;
    if (S.bosses[n]) return S.bosses[n];
    let id;
    if (n === 3) id = "silas";
    else if (n < 15) id = S.bossOrder[n / 3 - 2];
    else id = BOSS_IDS[Math.floor(rand() * BOSS_IDS.length)];
    S.bosses[n] = id;
    return id;
  }
  const whoOf = (p) => (p === 3 && pl[3].boss ? BOSSES[pl[3].boss] : PLAYERS[p]);
  const portraitId = (p) => (p === 3 && pl[3].boss ? pl[3].boss : PLAYERS[p].id);
  const colorOf = (p) => whoOf(p).color;
  const isGrimsby = (p) => p === 3 && pl[3].boss === "grimsby";
  const bossActive = (id) => !!N && N.boss === id;

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function newPlayers() {
    return PLAYERS.map((p, i) => ({ wallet: i === 0 ? DATA.startCash : 0, out: false, chair: i, trick: null, respins: 0, respinMax: 0, boss: null }));
  }
  function freshRun() {
    gen++;
    S = { night: 1, phase: "door", shelf: [], paid: {}, bag: [null, null, null, null], bagPaid: [0, 0, 0, 0], offers: [], rerolls: 0,
      nightsDone: 0, closingCash: 0, bossOrder: shuffle(["morrow", "widow", "grimsby"]), bosses: {}, forceBoss: null, flip: null, star: false, spun: false };
    pl = newPlayers();
    N = null;
    V.clearCoins();
  }

  // ---------------------------------------------------------------- table geometry (same angles as v2)
  const chairAngle = (c) => (180 + 72 * c) % 360;

  // ---------------------------------------------------------------- odds
  function leftChair() {
    for (let c = 1; c < 5; c++) if (!chairs[c].closed) return c;
    return 0;
  }
  // Weight of each chair. The wedge on screen is weight / total, which is the exact probability.
  function weights() {
    const w = [0, 0, 0, 0, 0];
    const left = leftChair();
    for (let c = 0; c < 5; c++) {
      const ch = chairs[c];
      if (ch.closed) continue;
      let x = 1;
      if (has("chipped")) { if (ch.occ === 0) x *= 0.5; if (c === left) x *= 1.5; }
      if (has("horseshoe") && ch.occ === 0) x *= 0.75;
      x *= Math.pow(magnetMult(), ch.magnets);
      if (N.tilt === c) x *= 2;
      if (N.spilled === c) x *= 3;
      if (bossActive("morrow") && c === 0) x *= 2;
      if (pl[ch.occ].trick === "coaster") x *= 0.5;
      w[c] = x;
    }
    return w;
  }
  // Unrotated cumulative layout, then rotated so your wedge is centred on your chair.
  function rawLayout(w) {
    const total = w.reduce((a, b) => a + b, 0) || 1;
    const items = [];
    let acc = 0;
    for (let c = 0; c < 5; c++) {
      if (w[c] <= 0.001) continue;
      const span = (w[c] / total) * 360;
      items.push({ c, a0: acc, a1: acc + span });
      acc += span;
    }
    return items;
  }
  function offsetFor(w) {
    const me = rawLayout(w).find((i) => i.c === pl[0].chair);
    return me ? chairAngle(pl[0].chair) - (me.a0 + me.a1) / 2 : 0;
  }
  function layoutOf(w, off) {
    return rawLayout(w).map((i) => ({ c: i.c, a0: i.a0 + off, a1: i.a1 + off }));
  }
  function findWedge(items, ang) {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const span = it.a1 - it.a0;
      const d0 = norm(ang - it.a0);
      if (d0 < span || (items.length === 1)) return { i, it, d0, d1: span - d0 };
    }
    return null;
  }

  // ---------------------------------------------------------------- the ring (3D) and its tween
  function drawRing() {
    curLayout = layoutOf(curW, curOff);
    V.drawRing(curLayout);
  }
  let tw = null, twRaf = 0;
  function retarget(animate) {
    const to = weights();
    const offT = offsetFor(to);
    if (!animate || E.reduce) { tw = null; curW = to.slice(); curOff = offT; drawRing(); return; }
    tw = { t0: performance.now(), dur: 600, from: curW.slice(), to, offFrom: curOff, offDelta: shortest(offT - curOff), offT };
    if (!twRaf) twRaf = requestAnimationFrame(twStep);
    setTimeout(finishTween, 760); // safety if animation frames are throttled
  }
  function twStep(now) {
    if (!tw) { twRaf = 0; return; }
    const t = Math.min(1, (now - tw.t0) / tw.dur);
    const e = 1 - Math.pow(1 - t, 3);
    curW = tw.from.map((f, i) => f + (tw.to[i] - f) * e);
    curOff = tw.offFrom + tw.offDelta * e;
    drawRing();
    if (t < 1) twRaf = requestAnimationFrame(twStep);
    else { finishTween(); }
  }
  function finishTween() {
    if (!tw) return;
    curW = tw.to.slice(); curOff = tw.offT; tw = null; twRaf = 0; drawRing();
  }

  function setBottle(a, vel) {
    bottleAngle = a;
    V.setBottle(a, vel);
  }
  function setLit(c) {
    N.lit = c;
    V.setLit(c);
  }

  // ---------------------------------------------------------------- derived facts (wallets, tricks, modifiers)
  const dueFor = (p) => N.bill * (N.bribed === p ? 2 : 1) * (p === 0 && bossActive("widow") ? 2 : 1);
  function wouldBust(p) {
    if (!N || pl[p].out || isGrimsby(p) || S.phase === "closing" || S.phase === "milestone") return false;
    return pl[p].wallet < dueFor(p);
  }
  function rivalsLeft() { return targetable().length; }
  function targetable() { return [1, 2, 3, 4].filter((p) => !pl[p].out); }

  // ---------------------------------------------------------------- view model (what the 3D scene shows)
  function bandItems(c) {
    const ch = chairs[c], p = ch.occ, q = pl[p], list = [];
    if (ch.closed) return list;
    if (q.boss === "silas") for (let i = 0; i < q.respinMax; i++) list.push({ icon: i < q.respins ? "ace" : "aceback" });
    else if (q.boss === "grimsby") list.push({ icon: "lock" });
    else if (q.trick === "coaster") list.push({ icon: "coaster" });
    else if (q.respinMax > 0) for (let i = 0; i < q.respinMax; i++) list.push({ icon: "bubble", grey: i >= q.respins });
    for (let k = 0; k < Math.min(3, ch.magnets); k++) list.push({ icon: "magnet", glow: has("lodestone") });
    if (N.bribed === p) list.push({ icon: "seal" });
    if (N.spilled === c) list.push({ icon: "puddle" });
    if (has("chipped") && c === leftChair()) list.push({ icon: "chipped" });
    if (p === 0 && bossActive("widow")) list.push({ icon: "seal", boss: "widow" });
    return list.slice(0, 7);
  }
  function trayVM() {
    const flip = S.flip ? [S.flip.startsWith("shelf") ? "shelf" : "bag", parseInt(S.flip.replace(/\D+/, ""), 10)] : null;
    let flipPrice = 0;
    if (flip) flipPrice = flip[0] === "shelf" ? sellPrice(S.paid[S.shelf[flip[1]]] == null ? 0 : S.paid[S.shelf[flip[1]]]) : sellPrice(S.bagPaid[flip[1]]);
    return {
      trinkets: S.shelf.slice(0, 4), mats: S.bag.slice(), rarity: (id) => ITEMS[id].rarity,
      lift: N && S.phase === "turn" && N.targeting >= 0 ? N.targeting : -1, flip, flipPrice,
    };
  }
  function buildVM() {
    const nightTotal = N.data.bills.reduce((a, b) => a + b, 0);
    const vm = {
      chairs: [], pc: pl.map((q) => q.chair), layout: curLayout, bill: N.bill, kittyFrac: N.kitty / (nightTotal * 0.6),
      tilt: N.tilt >= 0 && !chairs[N.tilt].closed ? { c: N.tilt, filings: has("filings") } : null,
      anchor: bossActive("morrow"), tipjar: has("tipjar"), chipped: has("chipped"), tray: trayVM(),
    };
    for (let c = 0; c < 5; c++) {
      const ch = chairs[c], p = ch.occ, q = pl[p];
      vm.chairs.push({ occ: p, closed: ch.closed, boss: !!q.boss, color: colorOf(p), init: whoOf(p).init, portrait: portraitId(p),
        bust: wouldBust(p) && !ch.closed, bandItems: bandItems(c) });
    }
    return vm;
  }

  // ---------------------------------------------------------------- tooltips (all the words live here)
  const kindWord = (it) => (it.kind === "passive" ? "passive" : "one-shot" + (it.reaction ? " · reaction" : it.target ? " · targeted" : ""));
  function itemTip(id, meta, lines) {
    const it = ITEMS[id];
    return { title: it.name, icon: id, meta: RARITY[it.rarity].word + " · " + kindWord(it) + (meta ? " · " + meta : ""), lines: [it.desc].concat(lines || []) };
  }
  function itemBlock(id) {
    const it = ITEMS[id];
    if (S.phase === "landedMe") return it.reaction ? "" : "Only a reaction item now";
    if (S.phase !== "turn") return "";
    if (it.reaction) return "Use it when the bottle lands on you";
    if (N.used) return "One item per round";
    if (it.needBust && !targetable().some((p) => wouldBust(p) && !isGrimsby(p))) return "No rival would bust right now";
    return "";
  }
  function itemUsable(id) {
    const it = ITEMS[id];
    if (S.phase === "landedMe") return !!it.reaction;
    if (S.phase !== "turn" || N.used || it.reaction) return false;
    if (it.needBust) return targetable().some((p) => wouldBust(p) && !isGrimsby(p));
    return true;
  }
  function trickText(q) {
    if (q.boss === "silas") return q.respins > 0 ? "Three Aces: " + q.respins + " of 3 left, he spins again" : "Out of aces: the bottle can stop on him";
    if (q.boss === "morrow") return "Listing Table: your starting chair x2";
    if (q.boss === "widow") return "Double Tab: you pay x2 when it lands on you";
    if (q.boss === "grimsby") return "Iron Chair: never busts, her chair never closes";
    if (q.trick === "coaster") return "Lucky Coaster: wedge x0.5";
    if (q.respinMax > 0) return "Sweet-talker: " + q.respins + " respin" + (q.respins === 1 ? "" : "s") + " left";
    return "";
  }
  function modLine(p) {
    const q = pl[p], c = q.chair, ch = chairs[c], parts = [];
    if (q.trick === "coaster") parts.push("Coaster x0.5");
    if (ch.magnets) parts.push("Magnet x" + r2(Math.pow(magnetMult(), ch.magnets)) + (ch.magnets > 1 ? " (" + ch.magnets + ")" : ""));
    if (N.tilt === c) parts.push("Tilt x2");
    if (N.spilled === c) parts.push("Spill x3");
    if (c === 0 && bossActive("morrow")) parts.push("Listing x2");
    if (p === 0 && has("chipped")) parts.push("Chipped x0.5");
    if (p === 0 && has("horseshoe")) parts.push("Horseshoe x0.75");
    if (has("chipped") && c === leftChair()) parts.push("Drift x1.5");
    if (N.bribed === p) parts.push("Bribed: pays x2");
    if (p === 0 && bossActive("widow")) parts.push("Widow: you pay x2");
    if (!parts.length) return "";
    const w = weights()[c];
    return parts.join(" · ") + (parts.length > 1 && w > 0 ? " = wedge x" + r2(w) : "");
  }
  function eligible(p, it) {
    if (pl[p].out || chairs[pl[p].chair].closed) return false;
    if (it && it.needBust) return wouldBust(p) && !isGrimsby(p);
    return true;
  }
  function rivalTip(p) {
    const q = pl[p], W = whoOf(p);
    if (q.out || chairs[q.chair].closed) return { title: W.name + " left (busted)", swatch: colorOf(p), lines: [] };
    const lines = [];
    const targeting = S.phase === "turn" && N.targeting >= 0 ? ITEMS[S.bag[N.targeting]] : null;
    if (targeting && !eligible(p, targeting)) lines.push({ warn: true, text: targeting.needBust ? (isGrimsby(p) ? "Show the Door can't target her" : "Show the Door: only red-marked rivals") : "Can't pick this seat" });
    if (wouldBust(p)) lines.push({ warn: true, text: "Would bust: bill $" + fmt(dueFor(p)) });
    const t = trickText(q);
    if (t) lines.push(t);
    const m = N ? modLine(p) : "";
    if (m) lines.push(m);
    return { title: W.name + (W.title ? ", " + W.title : "") + " · $" + fmt(q.wallet), swatch: colorOf(p), lines };
  }
  function tip(id) {
    if (!S) return null;
    let m;
    switch (id) {
      case "bottle": {
        const lines = [];
        if (S.phase === "turn" || !N) lines.push("Click it or press Space");
        if (has("chipped")) lines.push("Chipped");
        return { title: "Spin", lines };
      }
      case "slate":
        if (!N) return null;
        return { title: "Bill $" + fmt(N.bill), meta: "round " + Math.min(N.round + 1, DATA.rounds) + " of " + DATA.rounds, lines: N.round + 1 < DATA.rounds ? ["Next round $" + fmt(N.data.bills[N.round + 1])] : ["Last round"] };
      case "kitty": {
        if (!N) return null;
        const seated = [0, 1, 2, 3, 4].filter((p) => !pl[p].out).length;
        const pieces = seated + (has("tipjar") ? 1 : 0);
        return { title: "Kitty $" + fmt(N.kitty), lines: [seated + " seated", "Your share about $" + fmt(Math.floor(N.kitty / pieces) * (has("tipjar") ? 2 : 1))] };
      }
      case "tipjar": return itemTip("tipjar");
      case "plaque": {
        const lines = [];
        if (S.phase === "landedMe") {
          const amt = dueFor(0);
          lines.push(pl[0].wallet >= amt ? "Pay $" + fmt(amt) + " (P)" : "Pay all $" + fmt(pl[0].wallet) + " (you bust)");
        }
        if (N && wouldBust(0)) lines.push({ warn: true, text: "Would bust: bill $" + fmt(dueFor(0)) });
        const mm = N ? modLine(0) : "";
        if (mm) lines.push(mm);
        return { title: "You · $" + fmt(pl[0].wallet), swatch: PLAYERS[0].color, lines };
      }
      case "board": {
        const best = loadBest();
        const lines = ["Next cover $" + fmt(D.coverFor(S.night + (N || S.phase === "closing" || S.phase === "milestone" || S.phase === "shop" ? 1 : 0))), "A boss every 3rd night"];
        lines.push(best ? "Best: night " + best.nights + " · $" + fmt(best.cash) : "No best yet");
        return { title: "Night " + S.night, meta: S.star ? "★ made it home" : "", lines };
      }
      case "snd": return { title: sound ? "Sound on" : "Sound off", lines: [] };
      case "how": return { title: "How to play", lines: [] };
      case "door": return { title: "Pay the $" + fmt(D.coverFor(S.night)) + " cover", meta: "Enter", lines: [pl[0].wallet >= D.coverFor(S.night) ? "The door opens" : "You can't afford it"] };
      case "bell": return { title: "Reroll", meta: "R", lines: ["$" + fmt(rerollCost()) + ": swap all four offers"] };
      case "leave": return { title: "Back to the table", meta: "L", lines: [] };
      case "widow": case "anchor": { const b = N && BOSSES[N.boss]; return b ? { title: b.name + (b.title ? ", " + b.title : ""), lines: [b.line] } : null; }
      case "poster": { const b = BOSSES[bossFor(S.night)]; return b ? { title: b.name + (b.title ? ", " + b.title : ""), lines: [b.line] } : null; }
      default:
    }
    if ((m = /^mat(\d)$/.exec(id)) || (m = /^smat(\d)$/.exec(id))) {
      const i = +m[1], it = S.bag[i];
      if (!it) return null;
      if (id[0] === "s") return itemTip(it, "sell $" + fmt(sellPrice(S.bagPaid[i])));
      const t = itemTip(it, "key " + (i + 1));
      const why = itemBlock(it);
      if (why) t.lines.push({ warn: false, text: why });
      return t;
    }
    if ((m = /^trk(\d)$/.exec(id)) || (m = /^strk(\d)$/.exec(id))) {
      const i = +m[1], it = S.shelf[i];
      if (!it) return null;
      if (id[0] === "s") return itemTip(it, "sell $" + fmt(sellPrice(S.paid[it] == null ? ITEMS[it].price : S.paid[it])));
      return itemTip(it);
    }
    if ((m = /^p(\d)$/.exec(id))) return rivalTip(+m[1]);
    if ((m = /^off(\d)$/.exec(id))) {
      const o = S.offers[+m[1]];
      if (!o) return null;
      const why = offerBlock(o);
      return itemTip(o.id, "key " + (+m[1] + 1), why ? [why] : []);
    }
    return null;
  }
  function clickable(id) {
    if (!S) return false;
    if (/^(bottle|slate)$/.test(id)) return S.phase === "turn";
    if (/^mat\d$/.test(id)) return (S.phase === "turn" || S.phase === "landedMe") && !!S.bag[+id[3]];
    if (/^p\d$/.test(id)) return S.phase === "turn" && N.targeting >= 0;
    if (id === "plaque") return S.phase === "landedMe";
    if (/^(door|bell|leave|snd|how)$/.test(id)) return id !== "door" || S.phase === "door";
    if (/^off\d$/.test(id)) return S.phase === "shop";
    if (/^s(mat|trk)\d$/.test(id)) return S.phase === "shop";
    return false;
  }
  function click(id) {
    if (!S) return;
    let m;
    if (id === "snd") { sound = !sound; updateHud(); if (hot.shown === "snd") showTipAgain("snd"); return; }
    if (id === "how") { openHowto(); return; }
    if (performance.now() < lockUntil && /^(door|off|smat|strk|bell|leave)/.test(id)) return;
    if (id === "bottle" || id === "slate") { onSpin(); return; }
    if ((m = /^mat(\d)$/.exec(id))) { onSlot(+m[1]); return; }
    if ((m = /^p(\d)$/.exec(id))) { if (S.phase === "turn" && N && N.targeting >= 0) applyItem(+m[1]); return; }
    if (id === "plaque") { if (S.phase === "landedMe") settle(0); return; }
    if (id === "door") { payCover(); return; }
    if ((m = /^off(\d)$/.exec(id))) { buy(+m[1]); return; }
    if ((m = /^smat(\d)$/.exec(id))) { trayClick("bag", +m[1]); return; }
    if ((m = /^strk(\d)$/.exec(id))) { trayClick("shelf", +m[1]); return; }
    if (id === "bell") { reroll(); return; }
    if (id === "leave") { if (S.phase === "shop") startNight(); return; }
  }
  function showTipAgain(id) { if (hot.hover === id || hot.focus === id) showTip(id); }
  hot.handlers = {
    tip, click, clickable,
    pointer: (id) => {
      if (!S) return;
      if (S.phase === "shop" && S.flip) { const keep = id && ((/^smat(\d)$/.test(id) && S.flip === "bag" + id.slice(4)) || (/^strk(\d)$/.test(id) && S.flip === "shelf" + id.slice(4))); if (!keep) unflip(); }
      if (S.phase === "turn" && N && N.targeting >= 0 && !id) cancelTarget();
    },
  };

  // ---------------------------------------------------------------- HUD (the only DOM in the scene: numbers, a chalkboard, icons)
  const SVGNS = "http://www.w3.org/2000/svg";
  const sv = (tag, attrs, parent) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  let boardKey = "";
  function updateHud() {
    $("cash").textContent = "$" + fmt(pl[0].wallet);
    const wb = !!N && wouldBust(0);
    $("plaque").classList.toggle("bust", wb);
    $("plaque").classList.toggle("pulse", S.phase === "landedMe" && holdsReaction());
    const round = N && S.phase !== "closing" && S.phase !== "milestone" ? N.round : (N ? DATA.rounds : -1);
    const key = S.night + "|" + round + "|" + S.star + "|" + S.phase;
    if (key !== boardKey) {
      boardKey = key;
      const nb = $("nightnum"); nb.textContent = String(S.night);
      const tally = $("tally"); tally.replaceChildren();
      for (let i = 0; i < DATA.rounds; i++) {
        const x = 8 + i * 15;
        const cls = i < round ? "done" : i === round ? "now" : "todo";
        sv("line", { x1: x, y1: 6, x2: x, y2: 30, class: "tm " + cls }, tally);
        if (i === round) sv("ellipse", { cx: x, cy: 18, rx: 8, ry: 17, class: "tcircle" }, tally);
      }
      $("star").toggleAttribute("hidden", !S.star);
      if (S.star && S.starNew) { $("star").classList.remove("pop"); void $("star").offsetWidth; $("star").classList.add("pop"); S.starNew = false; }
    }
    $("snd").classList.toggle("off", !sound);
    $("snd").setAttribute("aria-pressed", String(sound));
  }
  function holdsReaction() { return S.bag.includes("more") || S.bag.includes("penny"); }
  function promptText() {
    if (!S || !N) return "";
    if (S.phase === "landedMe" && holdsReaction()) return "Use an item or pay";
    if (S.phase === "turn" && N.targeting >= 0) return "Pick a rival · Esc cancels";
    if (S.phase === "turn" && !S.spun) return "Click the bottle to spin";
    return "";
  }
  const labelOf = (t) => (t ? [t.title, t.meta, ...(t.lines || []).map((l) => (typeof l === "string" ? l : l.text))].filter(Boolean).join(". ") : "");
  function refreshLabels() {
    refreshSceneLabels();
    for (const id of ["plaque", "board", "snd", "how"]) { const t = S && tip(id); if (t) $(id).setAttribute("aria-label", labelOf(t)); }
  }
  function say(t) { $("sr").textContent = t; } // visually hidden live region for screen readers (results are shown in the scene)

  function updateHotStates() {
    const hs = {};
    if (S.phase === "shop") {
      S.offers.forEach((o, i) => { if (offerBlock(o)) hs["off" + i] = "dim"; });
    } else if (N) {
      for (let i = 0; i < DATA.bagSize; i++) {
        const id = S.bag[i];
        if (!id) continue;
        const it = ITEMS[id];
        if (S.phase === "landedMe") hs["mat" + i] = it.reaction ? "pulse" : "dim";
        else if (S.phase === "turn") hs["mat" + i] = N.targeting === i ? "glow" : (itemUsable(id) || it.reaction ? "normal" : "dim");
      }
      if (S.phase === "turn" && N.targeting >= 0) {
        const it = ITEMS[S.bag[N.targeting]];
        for (let p = 1; p <= 4; p++) hs["p" + p] = eligible(p, it) ? "pulse" : "dim";
      }
    }
    E.hotState = hs;
  }
  function refreshAll() {
    if (!S) return;
    updateHud();
    if (N) V.syncNight(buildVM());
    $("prompt").textContent = promptText();
    updateHotStates();
    E.tipOn = S.phase !== "spinning" && S.phase !== "over" && !$("howto").open;
    if (!E.tipOn) hideTip();
    refreshLabels();
    E.dirty = true;
    refreshTip();
  }

  // ---------------------------------------------------------------- items
  function onSlot(i) {
    const id = S.bag[i];
    if (!id) return;
    const it = ITEMS[id];
    if (S.phase === "landedMe" && it.reaction) { if (id === "penny") usePenny(); else useMore(); return; }
    if (S.phase !== "turn") return;
    if (!itemUsable(id)) { say(it.name + ": " + it.desc + " " + itemBlock(id)); V.shake("mat" + i); blip(120, 0.12, 0.05, "sine"); refreshAll(); return; }
    N.targeting = N.targeting === i ? -1 : i;
    say(it.name + ": " + it.desc + (N.targeting >= 0 ? " Pick a rival." : ""));
    refreshAll();
  }
  function cancelTarget() {
    if (!N || N.targeting < 0) return;
    N.targeting = -1;
    refreshAll();
  }
  function applyItem(p) {
    if (!N || N.targeting < 0 || pl[p].out || p === 0) return;
    const slot = N.targeting;
    const id = S.bag[slot];
    if (ITEMS[id].needBust && (!wouldBust(p) || isGrimsby(p))) return;
    const name = whoOf(p).name;
    let text = "";
    let swapped = null;
    if (id === "magnet") {
      chairs[pl[p].chair].magnets++;
      text = "You stick a magnet under " + name + "'s chair. Their wedge grows.";
    } else if (id === "swap") {
      const c1 = pl[0].chair, c2 = pl[p].chair;
      pl[0].chair = c2; pl[p].chair = c1;
      chairs[c1].occ = p; chairs[c2].occ = 0;
      swapped = [c1, c2];
      text = "You swap chairs with " + name + ".";
    } else if (id === "bribe") {
      N.bribed = p;
      text = "You slip the bartender a note: if it lands on " + name + ", they pay double.";
    } else if (id === "spilled") {
      N.spilled = pl[p].chair;
      text = "You knock over " + name + "'s drink. Their wedge is x3 this round.";
    } else if (id === "showdoor") {
      const all = pl[p].wallet;
      N.kitty += all; pl[p].wallet = 0; pl[p].out = true;
      chairs[pl[p].chair].closed = true;
      flyCoins(pl[p].chair, 7);
      text = name + " is shown the door and leaves $" + fmt(all) + " in the kitty. Their wedge is shared out.";
    }
    S.bag[slot] = null;
    N.used = true; N.targeting = -1;
    say(text);
    retarget(true);
    if (id === "showdoor" && rivalsLeft() === 0) { // nobody left to spin for: straight to closing
      S.phase = "wait";
      refreshAll();
      later(closing, 1200);
      return;
    }
    refreshAll();
    if (swapped) V.slide(swapped[0], swapped[1]);
  }
  // Wobbly Leg: the table tips again before every respin. Iron Filings aims it at the most magnets.
  function pickTilt() {
    const open = [0, 1, 2, 3, 4].filter((c) => !chairs[c].closed);
    if (has("filings")) {
      const most = Math.max(...open.map((c) => chairs[c].magnets));
      if (most > 0) {
        const pool = open.filter((c) => chairs[c].magnets === most);
        return pool[Math.floor(rand() * pool.length)];
      }
    }
    return open[Math.floor(rand() * open.length)];
  }
  function rerollTilt() {
    if (!has("wobbly")) return "";
    N.tilt = pickTilt();
    retarget(true);
    return " The table tips again, toward " + whoOf(chairs[N.tilt].occ).name + ".";
  }
  function useMore() {
    const i = S.bag.indexOf("more");
    if (i < 0 || S.phase !== "landedMe") return;
    S.bag[i] = null;
    S.phase = "wait";
    say("One More Spin: you spin again. The bill is still $" + fmt(N.bill) + ".");
    pop("Again", -1, "word");
    refreshAll();
    later(() => {
      setLit(-1);
      const t = rerollTilt();
      if (t) { say("One More Spin: you spin again." + t); refreshAll(); }
      later(startSpin, t ? 750 : 150);
    }, 450);
  }
  function usePenny() {
    const i = S.bag.indexOf("penny");
    if (i < 0 || S.phase !== "landedMe") return;
    S.bag[i] = null;
    settle(0, true);
  }

  // ---------------------------------------------------------------- floaters (one word or one amount)
  function plaqueScreen() {
    const b = $("plaque").getBoundingClientRect(), s = $("stage").getBoundingClientRect();
    return { x: b.left - s.left + b.width / 2, y: b.top - s.top - 6 };
  }
  function seatScreen(c) {
    const p = toScreen(V.worldOf(V.seatWorld(c, 7.5)));
    return { x: p.x, y: p.y - 6 };
  }
  // chair c, or -1 for you (the plaque)
  function pop(text, c, cls) {
    floaterAt(text, c < 0 ? plaqueScreen() : seatScreen(c), cls);
  }
  const popFor = (p, text, cls) => pop(text, p === 0 ? -1 : pl[p].chair, cls);

  // ---------------------------------------------------------------- the spin
  function onSpin() {
    if (S.phase !== "turn" || performance.now() < lockUntil) return;
    N.targeting = -1;
    startSpin();
  }
  function startSpin() {
    wobTok++; // a landing wobble in progress must not fight the new spin
    S.phase = "spinning";
    S.spun = true;
    N.close = -1;
    setLit(-1);
    finishTween();
    V.setSpinning(true);
    hideTip();
    const to = weights(), off = offsetFor(to), L = layoutOf(to, off);
    let theta = rand() * 360; // the one and only roll: uniform angle
    if (dev.force >= 0) {
      const it = L.find((i) => i.c === dev.force);
      if (it) theta = norm(it.a0 + (it.a1 - it.a0) * (0.25 + rand() * 0.5));
      dev.force = -1;
    }
    const a0 = norm(bottleAngle);
    const turns = E.reduce ? 1 : 3 + Math.floor(rand() * 3);
    const delta = norm(theta - a0) + 360 * turns;
    let dur = E.reduce ? 900 : 2500 + rand() * 1500;
    if (dev.fast) dur = 350;
    const t0 = performance.now();
    let done = false, pushed = false;
    const g = gen;
    let lastIdx = -2, lastT = t0, lastA = a0;
    blip(300, 0.05, 0.03);
    refreshAll();
    function finish() {
      if (done || g !== gen) return;
      done = true;
      setBottle(a0 + delta, 0);
      land(theta);
    }
    function frame(now) {
      if (done || g !== gen) return;
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 4); // eases out hard: the last second crawls
      const ang = a0 + delta * e;
      const dt = Math.max(1, now - lastT);
      setBottle(ang, (ang - lastA) / dt);
      lastT = now; lastA = ang;
      if (!pushed && (now - t0) > dur - 1000 && !dev.fast) { pushed = true; V.setPushIn(1); } // the camera leans in for the last second
      const w = findWedge(curLayout, bottleAngle);
      const idx = w ? w.it.c : -1;
      if (idx !== lastIdx) {
        lastIdx = idx;
        setLit(idx);
        blip(t > 0.8 ? 520 : 380, 0.04, t > 0.8 ? 0.04 : 0.025);
      }
      if (t < 1) requestAnimationFrame(frame); else finish();
    }
    requestAnimationFrame(frame);
    setTimeout(finish, dur + 400); // safety net if frames are throttled
  }

  // A small damped wobble after landing. The amplitude is clamped to the room left inside the wedge,
  // so the neck never points over a different wedge, and it ends exactly on the rolled angle.
  function wobble(finalAngle, room) {
    const amp = Math.min(4, room - 0.5);
    if (E.reduce || dev.fast || amp < 0.4) { setBottle(finalAngle, 0); return; }
    const g = gen, t0 = performance.now(), tok = ++wobTok;
    (function step(now) {
      if (g !== gen || tok !== wobTok) return;
      const t = Math.min(1, (now - t0) / 400);
      if (t >= 1) { setBottle(finalAngle, 0); return; }
      setBottle(finalAngle + amp * Math.sin(t * Math.PI * 3) * (1 - t), 0);
      requestAnimationFrame(step);
    })(t0);
  }

  function land(theta) {
    const to = weights(), L = layoutOf(to, offsetFor(to));
    const hit = findWedge(L, theta);
    const chair = hit.it.c;
    const p = chairs[chair].occ;
    V.setSpinning(false);
    V.setPushIn(0);
    setLit(chair);
    wobble(bottleAngle, Math.min(hit.d0, hit.d1));
    N.close = -1;
    let closeNote = "";
    if (L.length > 1) {
      let nb = null;
      if (hit.d0 < 5) nb = L[(hit.i - 1 + L.length) % L.length];
      else if (hit.d1 < 5) nb = L[(hit.i + 1) % L.length];
      if (nb) { N.close = nb.c; closeNote = " Close! It nearly stopped on " + whoOf(chairs[nb.c].occ).name + "."; pop("Close!", nb.c, "word"); }
    }
    blip(160, 0.18, 0.05);
    const name = whoOf(p).name;
    const q = pl[p];
    if (p !== 0 && q.respins > 0) {
      q.respins--;
      S.phase = "wait";
      const line = q.boss === "silas" ? name + " plays an ace (" + q.respins + " left): spin again!" : name + " sweet-talks the bottle: spin again!";
      say(line + closeNote);
      popFor(p, "Again", "word");
      refreshAll();
      later(() => { // after the wobble (400 ms), so the re-tilt never moves the ring under a wobbling neck
        setLit(-1);
        const t = rerollTilt();
        if (t) { say(line + t); refreshAll(); }
        later(startSpin, t ? 750 : 400);
      }, 600);
      return;
    }
    if (p === 0) {
      S.phase = "landedMe";
      say("The bottle stops on YOU. The bill is $" + fmt(dueFor(0)) + (bossActive("widow") ? " (Double Tab)" : "") + "." + closeNote);
      refreshAll();
      // no reaction item: you pay automatically; with one, it glows and you choose (click it, or the plaque / P to pay)
      if (!holdsReaction()) later(() => { if (S.phase === "landedMe" && !holdsReaction()) settle(0); }, 900);
    } else {
      S.phase = "wait";
      say("The bottle stops on " + name + "." + closeNote);
      refreshAll();
      later(() => settle(p), 800);
    }
  }

  // ---------------------------------------------------------------- coins
  // chair c, or -1 for you (the plaque)
  function flyCoins(chair, n, freezeAt) {
    V.flyCoinsToJar(chair, n, freezeAt != null ? { freeze: freezeAt } : null);
    if (freezeAt == null && !E.reduce) { blip(1100, 0.07, 0.03, "triangle"); later(() => { V.bumpJar(); blip(1500, 0.06, 0.025, "triangle"); }, 720); }
  }

  // ---------------------------------------------------------------- paying, busting, rounds
  function settle(p, penny) {
    if (S.phase !== "landedMe" && S.phase !== "wait") return;
    if (p === 0 && S.phase !== "landedMe") return;
    S.phase = "wait";
    const q = pl[p], name = whoOf(p).name;
    const dbl = N.bribed === p;
    let amt = dueFor(p);
    if (penny) amt = Math.ceil(amt / 2);
    const who = p === 0 ? "You" : name;
    const grim = isGrimsby(p);
    const srcChair = p === 0 ? -1 : q.chair;
    let text, delay;
    if (q.wallet >= amt) {
      q.wallet -= amt; N.kitty += amt;
      text = who + (p === 0 ? " pay $" : " pays $") + fmt(amt) + (penny ? " (Lucky Penny: half)" : "") + (dbl ? " (bribed: double)" : "") +
        (p === 0 && bossActive("widow") && !penny ? " (Double Tab)" : "") + ".";
      delay = p === 0 ? 1000 : 1200;
      flyCoins(srcChair, Math.min(10, 6 + Math.floor(amt / 25)));
      pop("-$" + fmt(amt), srcChair, "pay");
    } else if (grim) {
      const all = q.wallet;
      N.kitty += all; q.wallet = 0;
      text = name + " can only cover $" + fmt(all) + " of $" + fmt(amt) + ", but the Iron Chair keeps her seated at $0.";
      delay = 1500;
      if (all) { flyCoins(srcChair, 6); pop("-$" + fmt(all), srcChair, "pay"); }
    } else {
      const all = q.wallet;
      N.kitty += all; q.wallet = 0; q.out = true;
      chairs[q.chair].closed = true;
      text = who + " can't cover $" + fmt(amt) + ": " + (p === 0 ? "pay $" : "pays $") + fmt(all) + " (everything). " +
        (p === 0 ? "You are busted." : name + " leaves. Their wedge is shared out.");
      delay = p === 0 ? 1800 : 2200;
      if (all) flyCoins(srcChair, 7);
      pop("Bust", srcChair, "bust");
    }
    say(text);
    setLit(-1);
    retarget(true);
    refreshAll();
    if (p === 0 && q.out) { later(() => endRun("bust"), delay); return; }
    later(nextRound, delay);
  }

  function startRound() {
    N.bill = N.data.bills[N.round];
    N.bribed = -1; N.spilled = -1; N.used = false; N.targeting = -1; N.close = -1;
    N.tilt = -1;
    if (has("wobbly")) N.tilt = pickTilt();
    S.phase = "turn";
    setLit(-1);
    let t = "Round " + (N.round + 1) + ": the bill is $" + fmt(N.bill) + ".";
    if (N.tilt >= 0) t += " The table tips toward " + whoOf(chairs[N.tilt].occ).name + " (wedge x2).";
    say(t);
    retarget(true);
    refreshAll();
  }
  function nextRound() {
    N.round++;
    if (N.round >= DATA.rounds || rivalsLeft() === 0) { closing(); return; }
    startRound();
  }

  // ---------------------------------------------------------------- the door
  function showDoor() {
    S.phase = "door"; N = null;
    const n = S.night;
    const cover = D.coverFor(n);
    V.resetDoor(cover);
    V.setDoorEnabled(true);
    lockUntil = performance.now() + 350;
    updateHud();
    $("prompt").textContent = "";
    updateHotStates();
    E.tipOn = true;
    V.setRoom("door", !booted).then(() => {});
    booted = true;
    if (pl[0].wallet < cover) {
      V.setDoorEnabled(false);
      say("The door stays shut: you can't pay the $" + fmt(cover) + " cover.");
      later(() => V.rattleDoor(), 500);
      later(() => endRun("door"), 1700);
      return;
    }
    say("Night " + n + ". The cover is $" + fmt(cover) + ". Click the door to pay.");
    refreshLabels();
  }
  function payCover() {
    if (S.phase !== "door" || performance.now() < lockUntil) return;
    const cover = D.coverFor(S.night);
    if (pl[0].wallet < cover) return;
    S.phase = "paying";
    V.setDoorEnabled(false);
    pl[0].wallet -= cover;
    updateHud();
    V.coinsFromPlaqueTo(V.doorPoint(), Math.min(9, 5 + Math.floor(cover / 40)), "door");
    blip(1100, 0.07, 0.03, "triangle");
    say("You pay the $" + fmt(cover) + " cover and the door swings open.");
    V.openDoor().then(() => later(() => showShop(true), 150));
  }

  // ---------------------------------------------------------------- shop
  function rollOffers() {
    const w = D.rarityWeights(S.night);
    const names = ["common", "uncommon", "rare"];
    const offers = [];
    for (let k = 0; k < DATA.shopOffers; k++) {
      let r = 0, x = rand() * (w[0] + w[1] + w[2]);
      if (x >= w[0]) r = x >= w[0] + w[1] ? 2 : 1;
      let pick = null;
      for (; r >= 0 && !pick; r--) {
        const pool = ITEM_IDS.filter((id) => ITEMS[id].rarity === names[r] && !offers.some((o) => o.id === id) &&
          !(ITEMS[id].kind === "passive" && has(id)) && !(ITEMS[id].needs && !has(ITEMS[id].needs)));
        if (pool.length) pick = pool[Math.floor(rand() * pool.length)];
      }
      if (pick) offers.push({ id: pick, sold: false });
    }
    return offers;
  }
  function showShop(fresh) {
    S.phase = "shop";
    lockUntil = performance.now() + 350;
    if (fresh) { S.offers = rollOffers(); S.rerolls = 0; S.flip = null; }
    renderShop();
    V.setRoom("shop").then(() => { refreshLabels(); });
  }
  const rerollCost = () => (DATA.reroll.base + DATA.reroll.step * S.rerolls) * D.tier(S.night);
  function offerBlock(o) {
    const it = ITEMS[o.id];
    if (o.sold) return "Sold";
    if (it.kind === "oneshot" && bagFull()) return "Bag full";
    if (it.kind === "passive" && shelfFull()) return "Shelf full";
    if (pl[0].wallet < price(o.id)) return "Can't afford";
    return "";
  }
  function buy(i) {
    if (S.phase !== "shop") return;
    const o = S.offers[i];
    if (!o || o.sold) return;
    if (offerBlock(o)) { V.shake("off" + i); blip(120, 0.12, 0.05, "sine"); return; }
    const it = ITEMS[o.id];
    const pr = price(o.id);
    pl[0].wallet -= pr;
    o.sold = true;
    let dest;
    if (it.kind === "passive") { S.shelf.push(o.id); S.paid[o.id] = pr; dest = "t" + (S.shelf.length - 1); }
    else { dest = "m" + S.bag.indexOf(null); bagAdd(o.id, pr); }
    S.flip = null;
    blip(900, 0.06, 0.03, "triangle");
    V.slideItem(o.id, it.rarity, "off" + i, dest);
    renderShop();
  }
  let rerollLock = 0;
  function reroll() {
    if (S.phase !== "shop") return;
    if (performance.now() < rerollLock) return; // a double tap must not pay for two rerolls
    rerollLock = performance.now() + 350;
    const cost = rerollCost();
    if (pl[0].wallet < cost) return;
    pl[0].wallet -= cost;
    S.rerolls++;
    S.offers = rollOffers();
    S.flip = null;
    V.ringBell();
    blip(1500, 0.1, 0.03, "triangle");
    renderShop();
  }
  function sell(kind, idx) {
    if (S.phase !== "shop") return;
    if (kind === "shelf") {
      const id = S.shelf[idx];
      if (!id) return;
      pl[0].wallet += sellPrice(S.paid[id] == null ? ITEMS[id].price : S.paid[id]);
      S.shelf.splice(idx, 1); delete S.paid[id];
    } else {
      if (!S.bag[idx]) return;
      pl[0].wallet += sellPrice(S.bagPaid[idx]);
      S.bag[idx] = null; S.bagPaid[idx] = 0;
    }
    S.flip = null;
    renderShop();
  }
  function unflip() {
    if (!S.flip) return;
    S.flip = null;
    renderShop();
  }
  // click an owned object once: a small tag flips up with the sell price; click again to sell
  function trayClick(kind, idx) {
    if (S.phase !== "shop") return;
    const key = kind + idx;
    if (S.flip === key) { if (performance.now() - (S.flipAt || 0) < 350) return; sell(kind, idx); return; }
    S.flip = key; S.flipAt = performance.now();
    renderShop();
  }
  function renderShop() {
    const n = S.night;
    updateHud();
    const boss = bossFor(n);
    V.syncShop({
      offers: S.offers.map((o) => (o.sold ? null : { id: o.id, rarity: ITEMS[o.id].rarity, price: price(o.id), cant: pl[0].wallet < price(o.id) })),
      tray: trayVM(), reroll: rerollCost(), boss,
    });
    updateHotStates();
    $("prompt").textContent = "";
    E.tipOn = true;
    refreshLabels();
    E.dirty = true;
    refreshTip();
  }

  // ---------------------------------------------------------------- nights
  function startNight(opts) {
    lockUntil = performance.now() + 350; // a double tap on the leave sign must not reach Spin
    S.flip = null;
    const n = S.night;
    const data = D.night(n);
    const boss = bossFor(n);
    pl[0].out = false; pl[0].chair = 0; pl[0].trick = null; pl[0].respins = 0; pl[0].respinMax = 0; pl[0].boss = null;
    for (let i = 1; i < 5; i++) {
      const p = pl[i];
      p.wallet = data.wallets[i - 1]; p.out = false; p.chair = i; p.boss = null;
      const t = data.tricks[PLAYERS[i].id];
      p.trick = t === "coaster" ? "coaster" : null;
      p.respinMax = typeof t === "number" ? t : 0;
      p.respins = p.respinMax;
    }
    if (boss) {
      pl[3].boss = boss; pl[3].wallet = data.bossWallet; pl[3].trick = null;
      pl[3].respinMax = pl[3].respins = boss === "silas" ? 3 : 0;
    }
    chairs = [0, 1, 2, 3, 4].map((i) => ({ occ: i, closed: false, magnets: 0 }));
    N = { n, data, boss, round: 0, kitty: 0, tilt: -1, bribed: -1, spilled: -1, used: false, targeting: -1, lit: -1, close: -1, bill: data.bills[0] };
    V.resetSeats();
    V.clearCoins();
    S.phase = "wait";
    retarget(false);
    refreshAll();
    if (opts && opts.instant) { V.setRoom("table", true); N.round = opts.round || 0; startRound(); return; }
    const g = gen;
    V.setRoom("table").then(() => { if (g === gen && N && S.phase === "wait") startRound(); });
  }

  function loadBest() {
    const b = load("best");
    return b && typeof b === "object" && Number.isFinite(b.nights) && Number.isFinite(b.cash) && b.nights >= 0 ? b : null;
  }
  function recordBest(nights, cash) {
    const best = loadBest();
    const better = !best || nights > best.nights || (nights === best.nights && cash > best.cash);
    if (better) store("best", { nights, cash });
    return better ? { nights, cash } : best;
  }

  // Closing happens in the scene: the jar tips, coins stream to each seated player, "+$X" floaters rise.
  function closing() {
    S.phase = "closing";
    const survivors = [0, 1, 2, 3, 4].filter((p) => !pl[p].out);
    const tip = has("tipjar");
    const pieces = survivors.length + (tip ? 1 : 0);
    const share = Math.floor(N.kitty / pieces);
    const kitty = N.kitty;
    survivors.forEach((p) => { pl[p].wallet += share; });
    if (tip) pl[0].wallet += share;
    const house = kitty - share * pieces;
    const night = S.night;
    S.forceBoss = null;
    S.nightsDone = night;
    S.closingCash = pl[0].wallet; // this run's score: cash at its last closing
    recordBest(night, pl[0].wallet);
    say("Closing time. The kitty holds $" + fmt(kitty) + "; each share is $" + fmt(share) + (tip ? " and you take two" : "") + (house ? " (the odd $" + fmt(house) + " stays with the house)." : "."));
    lockUntil = performance.now() + 700;
    setLit(-1);
    N.targeting = -1;
    V.setPushIn(0);
    V.tipJar();
    blip(700, 0.12, 0.03, "triangle");
    survivors.forEach((p, i) => {
      if (!share) return;
      const n = Math.min(8, 4 + Math.floor(share / 30));
      V.flyCoinsFromJar(p === 0 ? -1 : pl[p].chair, n + (p === 0 && tip ? 4 : 0));
      later(() => popFor(p, "+$" + fmt(share * (p === 0 && tip ? 2 : 1)), "gain"), 500 + i * 80);
    });
    N.kitty = house;
    refreshAll();
    let went = false;
    closeProceed = () => {
      if (went) return;
      went = true; closeProceed = null;
      N = null;
      if (night === DATA.milestoneNight) milestone(); else { S.night++; showDoor(); }
    };
    later(() => closeProceed && closeProceed(), E.reduce ? 1600 : 3000);
  }
  // The milestone is a gold star chalked next to the night on the chalkboard. No card; the run continues.
  function milestone() {
    S.phase = "milestone";
    S.star = true; S.starNew = true;
    lockUntil = performance.now() + 700;
    say("Night 3 survived: a gold star on the chalkboard. The run continues.");
    boardKey = "";
    updateHud();
    blip(880, 0.12, 0.03, "triangle"); setTimeout(() => blip(1320, 0.18, 0.03, "triangle"), 140);
    later(() => { S.night++; showDoor(); }, E.reduce ? 900 : 1800);
  }

  function endRun(kind) {
    S.phase = "over";
    lockUntil = performance.now() + 500;
    const nights = S.nightsDone;
    const cash = S.closingCash;
    const shown = nights > 0 ? recordBest(nights, cash) : loadBest();
    N = null;
    V.setDoorEnabled(false);
    $("endN").textContent = String(nights);
    $("endCash").textContent = "$" + fmt(cash);
    $("endStar").toggleAttribute("hidden", nights < DATA.milestoneNight);
    $("end").setAttribute("aria-label", "Run over (" + kind + "). Nights survived: " + nights + ". Cash $" + fmt(cash) + (shown ? ". Best: night " + shown.nights + ", $" + fmt(shown.cash) : ""));
    setEnd(true);
    $("prompt").textContent = "";
    say("Run over. You survived " + nights + " night" + (nights === 1 ? "" : "s") + " with $" + fmt(cash) + ".");
    E.tipOn = false; hideTip();
    updateHud();
    setTimeout(() => $("again").focus({ preventScroll: true }), 30);
  }
  function newRun() {
    if (performance.now() < lockUntil) return;
    setEnd(false);
    freshRun();
    boardKey = "";
    if (E.kbd) E.arrive = true; // a door bust leaves the camera at the door: still move keyboard focus to the door
    showDoor();
  }

  // ---------------------------------------------------------------- keyboard
  function primaryAction() {
    if (performance.now() < lockUntil) return;
    switch (S.phase) {
      case "turn": onSpin(); break;
      case "door": payCover(); break;
      case "shop": startNight(); break;
      case "closing": case "milestone": if (closeProceed) closeProceed(); break;
      default:
    }
  }
  function focusOrder() {
    const scene = [...document.querySelectorAll("#layers .focus")].filter((b) => !b.hidden);
    return scene.concat(["plaque", "board", "snd", "how"].map($).filter((b) => b && !b.hidden && !b.disabled));
  }
  function cycleFocus(dir) {
    const list = focusOrder();
    if (!list.length) return;
    const i = list.indexOf(document.activeElement);
    const next = i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length;
    list[next].focus({ preventScroll: true });
  }
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !S) return;
    if ($("howto").open) return;
    if (E.move) { if (e.key !== "Tab") e.preventDefault(); return; } // the camera is turning: no actions
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      if (S.phase === "over") return;
      e.preventDefault();
      cycleFocus(e.key === "ArrowRight" ? 1 : -1);
      return;
    }
    if (e.repeat) { if (e.key === " " || e.key === "Enter") e.preventDefault(); return; } // holding R must not keep rerolling
    if (S.phase === "over") return;
    const onControl = e.target && /^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(e.target.tagName);
    if (e.key === "Escape") {
      if (S.phase === "shop" && S.flip) { unflip(); return; }
      if (N && N.targeting >= 0 && S.phase === "turn") { cancelTarget(); return; }
      if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) { document.activeElement.blur(); hideTip(); }
      return;
    }
    if (S.phase === "landedMe" && N && /^[pPoO]$/.test(e.key)) {
      if (/[pP]/.test(e.key)) settle(0); else useMore();
      return;
    }
    if (S.phase === "shop" && performance.now() < lockUntil && /^[1-9rRlL]$/.test(e.key)) return;
    if (S.phase === "shop" && /^[rRlL]$/.test(e.key)) {
      if (/[rR]/.test(e.key)) reroll(); else startNight();
      return;
    }
    if (/^[1-9]$/.test(e.key)) {
      const d = parseInt(e.key, 10);
      if (S.phase === "shop") { buy(d - 1); return; }
      if (S.phase === "turn" && N) {
        if (N.targeting >= 0) { if (d <= 4 && !pl[d].out) applyItem(d); }
        else if (d <= DATA.bagSize) onSlot(d - 1);
        return;
      }
      if (S.phase === "landedMe" && d <= DATA.bagSize) onSlot(d - 1);
      return;
    }
    if (e.key === " " && S.phase === "turn" && N && !$("howto").open) { e.preventDefault(); onSpin(); return; }
    if (e.key === " " && S.phase === "shop" && !onControl) { e.preventDefault(); return; } // only Enter or L leave the shop
    if ((e.key === " " || e.key === "Enter") && !onControl) {
      if (S.phase === "landedMe" && holdsReaction()) { e.preventDefault(); return; } // must choose Pay or a reaction item on purpose
      e.preventDefault();
      primaryAction();
    }
  });
  window.addEventListener("pointerdown", (e) => { if (e.target === E.renderer.domElement && S && S.phase === "shop" && S.flip) { /* handled in hot.handlers.pointer */ } });

  // ---------------------------------------------------------------- how to play, corner icons, end card
  // the end card is modal: everything behind it is inert so Tab cannot reach invisible controls
  function setEnd(on) {
    $("end").hidden = !on;
    for (const id of ["layers", "plaque", "board"]) $(id).inert = on;
    document.querySelector(".corner").inert = on;
    E.dirty = true;
  }
  function openHowto() {
    const d = $("howto");
    if (d.open) return;
    $("how").classList.remove("hint");
    store("seen", 1);
    hideTip();
    d.showModal();
    const b = d.querySelector("button");
    if (b) b.focus({ preventScroll: true });
    d.scrollTop = 0;
    E.tipOn = false;
  }
  $("howto").addEventListener("close", () => {
    if (S && S.phase === "howto") { freshRun(); showDoor(); return; }
    E.tipOn = S.phase !== "over" && S.phase !== "spinning";
    const opener = $("how");
    if (opener && S.phase !== "over") opener.focus({ preventScroll: true });
  });
  $("again").addEventListener("click", newRun);

  // the two corner icons and the HUD tooltips are DOM hotspots
  function hudHot(id, el, order) { addHot({ id, el, room: null, order, active: () => true }); }

  // ---------------------------------------------------------------- dev helper (?dev)
  function jump(night, round, boss) {
    gen++;
    setEnd(false);
    if (S.phase === "over" || S.phase === "howto") { const keep = S.nightsDone; freshRun(); S.nightsDone = keep; }
    S.night = night; S.forceBoss = boss || null;
    startNight({ instant: true, round: round || 0 });
  }
  function give(id) {
    const it = ITEMS[id];
    if (!it) return;
    if (it.kind === "passive") { if (!has(id)) { S.shelf.push(id); S.paid[id] = it.price; } }
    else if (!bagFull()) bagAdd(id, it.price);
    if (N) { retarget(true); refreshAll(); }
  }
  function setupDev() {
    const sel = h("select", { "aria-label": "give item" }, ...ITEM_IDS.map((id) => h("option", { value: id }, id)));
    const box = h("div", { class: "dev" },
      h("strong", null, "dev "),
      ...[1, 3, 4, 6, 9].map((n) => h("button", { type: "button", onclick: () => jump(n, 0) }, "N" + n)),
      ...BOSS_IDS.map((b, i) => h("button", { type: "button", onclick: () => jump([3, 6, 9, 12][i], 0, b) }, b)),
      h("button", { type: "button", onclick: () => { pl[0].wallet += 100; refreshAll(); } }, "+$100"),
      sel, h("button", { type: "button", onclick: () => give(sel.value) }, "give"),
      h("button", { type: "button", onclick: () => ITEM_IDS.forEach(give) }, "all"),
      h("button", { type: "button", onclick: () => { dev.fast = !dev.fast; } }, "fast"),
      ...[0, 1, 2, 3, 4].map((c) => h("button", { type: "button", onclick: () => { dev.force = c; } }, "->" + c)));
    $("app").before(box);
    window.__sb = { get S() { return S; }, get N() { return N; }, get pl() { return pl; }, get chairs() { return chairs; }, jump, give, weights, dev, showDoor, showShop, closing, get layout() { return curLayout; }, get angle() { return bottleAngle; }, norm, findWedge, layoutOf, E, V, hot, startSpin, settle, buy, applyItem, onSlot, refreshAll };
  }

  // ---------------------------------------------------------------- thumbnail scene
  // Fixed scene: Night 6, round 4, boss night with Mother Grimsby in Lou's chair. Wobbly Leg, Iron Filings and
  // Lodestone as trinkets; Spilled Drink and Lucky Penny on the mats; two glowing magnets in front of Hank with the
  // iron-grey tilt arrow aimed at him; the bottle has just landed on Hank (short of the bill, so his wedge shows the
  // red mark); coins are frozen mid-flight to the kitty jar. HUD only: no tooltip, no card.
  async function captureScene() {
    rand = mulberry32(7);
    $("howto").open && $("howto").close();
    setEnd(false);
    freshRun();
    S.night = 6; S.phase = "wait";
    S.shelf = ["wobbly", "filings", "lodestone"]; S.paid = { wobbly: 6, filings: 14, lodestone: 24 };
    S.bag = ["spilled", "penny", null, null]; S.bagPaid = [8, 6, 0, 0];
    S.forceBoss = "grimsby";
    S.spun = true;
    startNight({ instant: true, round: 3 });
    pl[0].wallet = 83;
    chairs[1].magnets = 2;
    N.kitty = 118; N.tilt = 1; N.used = true;
    retarget(false);
    const to = weights(), L = layoutOf(to, offsetFor(to));
    const hank = L.find((i) => i.c === 1);
    S.phase = "wait";
    pl[1].wallet = Math.max(1, N.bill - 13);
    refreshAll();
    setBottle((hank.a0 + hank.a1) / 2 + (hank.a1 - hank.a0) * 0.12, 0);
    setLit(1);
    V.clearCoins();
    V.flyCoinsToJar(4, 8, { freeze: 0.5 }); // Della paid last round: coins mid-flight over the right side of the table
    refreshAll();
    E.tipOn = false; hideTip();
    $("prompt").textContent = "";
    await whenReady();
    await nextFrames(3);
    refreshAll();
    await nextFrames(3);
  }
  window.labCapture = { prepare() { return captureScene(); } };

  // ---------------------------------------------------------------- boot
  function fit() {
    const game = $("app"), stage = $("stage");
    const gw = game.clientWidth, gh = game.clientHeight;
    const w = Math.max(320, Math.min(gw, (gh * 16) / 9)), hh = (w * 9) / 16;
    stage.style.width = Math.floor(w) + "px"; stage.style.height = Math.floor(hh) + "px";
    stage.style.setProperty("--u", String(w / 1280));
    $("pcnote").hidden = !(w < 1024 || hh < 576);
  }
  new ResizeObserver(fit).observe($("app"));
  window.addEventListener("resize", fit);
  fit();

  if (!initEngine($("stage"))) {
    $("nogl").hidden = false;
    $("plaque").hidden = $("board").hidden = $("snd").hidden = $("how").hidden = true;
    return;
  }
  { // shared gradient defs for the inline icons (tooltips, How to play)
    const defs = A.s("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" });
    A.buildDefs(defs, PLAYERS);
    document.body.append(defs);
    document.querySelectorAll("[data-ic]").forEach((s) => s.appendChild(A.icon(s.dataset.ic, 32)));
  }
  V.init();
  hudHot("plaque", $("plaque"), 20);
  hudHot("board", $("board"), 21);
  hudHot("snd", $("snd"), 22);
  hudHot("how", $("how"), 23);
  if (DEV) setupDev();
  freshRun();
  S.phase = "howto";
  setBottle(20, 0);
  updateHud();
  if (params.has("capture")) {
    if (params.get("capture") !== "auto") { showDoor(); }
  } else {
    freshRun();
    showDoor();
    let seen = false;
    seen = load("seen") === 1;
    if (!seen) $("how").classList.add("hint"); // a gentle pulse on the ? until it is opened once
  }
})();
