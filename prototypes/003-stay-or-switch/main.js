// 003 · Stay or Switch
// Do charms and a host that bend the odds in visible ways give readable, tense Stay/Switch calls?
(function () {
  "use strict";

  const STORAGE_PREFIX = "prototype-lab:003-stay-or-switch:";
  const BEST_KEY = STORAGE_PREFIX + "best";
  const params = new URLSearchParams(location.search);
  const DEV = params.has("dev");

  // ---------------------------------------------------------------- data (first-pass balance)
  const DATA = {
    rounds: 8,
    celesteBluff: 0.25,   // chance Celeste teases when your door has a goat
    dotAccuracy: 0.75,    // chance Dot shows the winning choice
    goldMult: 3,
    zooFraction: 0.25,
    streakMult: [1, 1.5, 2],
    hosts: {
      buddy: {
        name: "Buddy Brightwell",
        rule: "Buddy knows where the prize is. He always opens a goat door you didn't pick. Sometimes he'll pay you extra to stay put.",
      },
      celeste: {
        name: "Celeste Vane",
        rule: "Celeste knows where the prize is and always opens a goat. She can't resist teasing a contestant who is standing on the prize... but she sometimes bluffs.",
      },
    },
    episodes: [
      { host: "buddy", prize: 10, target: 40, sweets: [1.5, 4] },
      { host: "buddy", prize: 20, target: 100, sweets: [1.5, 4] },
      { host: "celeste", prize: 50, target: 300, sweets: [] },
    ],
    doors: [
      { name: "Red", color: "#9c4a3f" },
      { name: "Gold", color: "#b8923a" },
      { name: "Teal", color: "#4a8a86" },
      { name: "Violet", color: "#7a5a96" },
    ],
    charms: {
      peephole: { name: "Peephole", price: 45, text: "A peephole in the Red door. If you didn't pick it, you get a look inside." },
      extradoor: { name: "Extra Door", price: 35, text: "A fourth door. Still one prize, and the host opens two goats." },
      hotstreak: { name: "Hot Streak", price: 30, text: "Win with a Switch and your next Switch win pays ×1.5. Keep winning to climb to ×2. A losing Switch resets it. Staying doesn't." },
      pettingzoo: { name: "Petting Zoo", price: 20, text: "Goats pay too: a quarter of the prize." },
      plant: { name: "Plant in the Audience", price: 35, text: "Cousin Dot sits in the front row with a sign. She's usually right." },
      goldstar: { name: "Gold Star", price: 25, text: "Before you pick, one door gets a gold star. A prize behind it pays ×3." },
    },
  };
  const CHARM_IDS = Object.keys(DATA.charms);

  // ---------------------------------------------------------------- helpers
  const $ = (id) => document.getElementById(id);
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  // SVG art: the markup passed in is always a constant built from numbers and colours, never user text.
  function svg(vb, inner, cls) {
    const t = document.createElement("template");
    t.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb + '" aria-hidden="true" focusable="false"' +
      (cls ? ' class="' + cls + '"' : "") + ">" + inner + "</svg>";
    return t.content.firstChild;
  }
  function money(v) { return "$" + (Number.isInteger(v) ? v : v.toFixed(2)); }
  function mult(m) { return "×" + m; }
  const sleepRaw = (ms) => new Promise((r) => setTimeout(r, ms));

  function makeRng(seed) {
    let a = seed >>> 0;
    const f = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.get = () => a;          // the whole PRNG state is one 32-bit number (saved with the run)
    f.set = (v) => { a = v >>> 0; };
    return f;
  }
  const seedParam = params.get("seed");
  let rng = makeRng(seedParam != null && seedParam !== "" ? Number(seedParam) || 1 : Math.floor(Math.random() * 4294967296));

  function shuffled(arr, r) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---------------------------------------------------------------- rules (shared by the game and the simulator)
  function makeCtx(hostId, owned, prize) {
    const has = (id) => owned.indexOf(id) >= 0;
    return {
      host: hostId, prize, n: has("extradoor") ? 4 : 3,
      peep: has("peephole"), hot: has("hotstreak"), zoo: has("pettingzoo"), dot: has("plant"), star: has("goldstar"),
    };
  }
  function makeSchedule(r, sweets) {
    const map = {};
    if (!sweets.length) return map;
    const rounds = shuffled([2, 3, 4, 5, 6, 7, 8], r).slice(0, sweets.length);
    const vals = shuffled(sweets, r);
    rounds.forEach((rd, i) => { map[rd] = vals[i]; });
    return map;
  }
  // Round start: the prize and the star are separate uniform rolls.
  function newRound(ctx, r, force) {
    const prize = force && force.prize != null && force.prize < ctx.n ? force.prize : Math.floor(r() * ctx.n);
    const star = ctx.star ? Math.floor(r() * ctx.n) : -1;
    return { prize, star, pick: -1, opened: [], other: -1, tease: false, sign: null, peek: null, sweet: 1 };
  }
  // After the pick: the host's door choice, tease, sign and peek are all resolved here, once.
  function resolvePick(ctx, rd, pick, r, opts) {
    opts = opts || {};
    rd.pick = pick;
    const cands = [];
    for (let i = 0; i < ctx.n; i++) if (i !== pick && i !== rd.prize) cands.push(i);
    rd.opened = shuffled(cands, r).slice(0, ctx.n - 2);
    for (let i = 0; i < ctx.n; i++) if (i !== pick && rd.opened.indexOf(i) < 0) rd.other = i;
    const onPrize = pick === rd.prize;
    const teaseRoll = r() < (onPrize ? 1 : DATA.celesteBluff);
    rd.tease = ctx.host === "celeste" ? teaseRoll : false;
    if (opts.tease === "on") rd.tease = true;
    if (opts.tease === "off") rd.tease = false;
    const winner = onPrize ? "stay" : "switch";
    const signRoll = r() < DATA.dotAccuracy;
    rd.sign = ctx.dot ? (signRoll ? winner : winner === "stay" ? "switch" : "stay") : null;
    if (opts.sign === "stay" || opts.sign === "switch") rd.sign = ctx.dot ? opts.sign : null;
    if (opts.sign === "none") rd.sign = null;
    rd.peek = null;
    if (ctx.peep && pick !== 0) {
      rd.peek = rd.prize === 0 ? "prize" : rd.opened.indexOf(0) >= 0 ? "goat-open" : "goat-shut";
    }
    rd.sweet = opts.sweet != null ? opts.sweet : 1;
    return rd;
  }
  function payout(ctx, rd, choice, streak) {
    const fin = choice === "stay" ? rd.pick : rd.other;
    const win = fin === rd.prize;
    let m = 1;
    let amount;
    if (win) {
      if (choice === "stay") m *= rd.sweet;
      else if (ctx.hot) m *= DATA.streakMult[streak];
      if (ctx.star && fin === rd.star) m *= DATA.goldMult;
      amount = ctx.prize * m;
    } else {
      amount = ctx.zoo ? ctx.prize * DATA.zooFraction : 0;
    }
    return { fin, win, amount, mult: m };
  }
  function nextStreak(ctx, choice, win, streak) {
    if (!ctx.hot || choice !== "switch") return streak;
    return win ? Math.min(streak + 1, DATA.streakMult.length - 1) : 0;
  }

  // ---------------------------------------------------------------- simulator (?dev)
  function simulate(hostId, charms, N, seed) {
    const r = makeRng(seed);
    const ctx = makeCtx(hostId, charms, 10);
    const ep = hostId === "celeste" ? DATA.episodes[2] : DATA.episodes[0];
    const buckets = {};
    const add = (label, rd, sPay, wPay) => {
      const b = buckets[label] || (buckets[label] = { n: 0, stayWin: 0, swWin: 0, stayPay: 0, swPay: 0 });
      b.n++;
      if (sPay.win) b.stayWin++;
      if (wPay.win) b.swWin++;
      b.stayPay += sPay.amount / ctx.prize;
      b.swPay += wPay.amount / ctx.prize;
    };
    let stStay = 0, stSw = 0, sched = {};
    for (let i = 0; i < N; i++) {
      const rdNo = (i % DATA.rounds) + 1;
      if (rdNo === 1) sched = makeSchedule(r, ep.sweets);
      const rd = newRound(ctx, r, null);
      const pick = Math.floor(r() * ctx.n);
      resolvePick(ctx, rd, pick, r, { sweet: sched[rdNo] || 1 });
      const sPay = payout(ctx, rd, "stay", stStay);
      const wPay = payout(ctx, rd, "switch", stSw);
      stStay = nextStreak(ctx, "stay", sPay.win, stStay);
      stSw = nextStreak(ctx, "switch", wPay.win, stSw);
      const labels = ["All rounds"];
      const tz = ctx.host === "celeste" ? (rd.tease ? "tease" : "no tease") : null;
      const sg = rd.sign ? "sign " + rd.sign.toUpperCase() : null;
      const sw = ctx.host === "buddy" ? (rd.sweet > 1 ? "sweetener " + mult(rd.sweet) : "no sweetener") : null;
      if (tz) labels.push(tz);
      if (sg) labels.push(sg);
      if (sw) labels.push(sw);
      if (tz && sg) labels.push(tz + " + " + sg);
      if (sw && sg) labels.push(sw + " + " + sg);
      if (ctx.peep) labels.push(rd.peek === null ? "peek: picked Red (no look)" : rd.peek === "prize" ? "peek: prize seen" : rd.peek === "goat-open" ? "peek: goat, host opened Red" : "peek: goat, Red stayed shut");
      if (ctx.star) {
        labels.push(rd.star === rd.pick ? "star: on your door" : rd.star === rd.other ? "star: on the other closed door" : "star: opened by host");
      }
      labels.forEach((l) => add(l, rd, sPay, wPay));
    }
    return Object.keys(buckets).sort().map((label) => {
      const b = buckets[label];
      return {
        label, n: b.n,
        stay: (100 * b.stayWin) / b.n, sw: (100 * b.swWin) / b.n,
        stayPay: b.stayPay / b.n, swPay: b.swPay / b.n,
      };
    });
  }

  // ---------------------------------------------------------------- art (constant SVG)
  const GOAT = '<rect x="30" y="58" width="40" height="26" rx="12" fill="#e9e2d0"/>' +
    '<rect x="34" y="80" width="7" height="14" rx="2" fill="#cfc4aa"/><rect x="59" y="80" width="7" height="14" rx="2" fill="#cfc4aa"/>' +
    '<path d="M35 42 Q50 22 65 42 L62 62 Q50 72 38 62 Z" fill="#f3eddc"/>' +
    '<path d="M38 34 Q28 14 41 10 Q38 22 45 31 Z" fill="#8a6a3b"/><path d="M62 34 Q72 14 59 10 Q62 22 55 31 Z" fill="#8a6a3b"/>' +
    '<ellipse cx="29" cy="44" rx="10" ry="4" transform="rotate(-20 29 44)" fill="#d9cfb8"/><ellipse cx="71" cy="44" rx="10" ry="4" transform="rotate(20 71 44)" fill="#d9cfb8"/>' +
    '<ellipse cx="43" cy="47" rx="4" ry="3.2" fill="#fff8d0"/><ellipse cx="57" cy="47" rx="4" ry="3.2" fill="#fff8d0"/>' +
    '<rect x="41" y="45.5" width="4" height="3" rx="1" fill="#1b1b19"/><rect x="55" y="45.5" width="4" height="3" rx="1" fill="#1b1b19"/>' +
    '<ellipse cx="50" cy="61" rx="7" ry="5" fill="#e0a9a0"/><path d="M46 66 L50 82 L54 66 Z" fill="#cfc4aa"/>';
  const TROPHY = '<path d="M29 22 Q10 22 15 40 Q20 50 31 48" fill="none" stroke="#f0b92b" stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M71 22 Q90 22 85 40 Q80 50 69 48" fill="none" stroke="#f0b92b" stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M28 18 H72 V42 Q72 64 50 66 Q28 64 28 42 Z" fill="#ffd34d"/>' +
    '<path d="M36 22 H44 V44 Q40 52 36 44 Z" fill="#fff3b0" opacity="0.7"/>' +
    '<rect x="45" y="66" width="10" height="14" fill="#e3a712"/><rect x="30" y="80" width="40" height="12" rx="3" fill="#b9791a"/>' +
    '<polygon points="50,28 53,37 62,37 55,43 58,52 50,46 42,52 45,43 38,37 47,37" fill="#e3a712"/>';
  const STAR = '<polygon points="50,6 61,36 93,37 67,57 77,89 50,70 23,89 33,57 7,37 39,36" fill="#ffd34d" stroke="#b9791a" stroke-width="4" stroke-linejoin="round"/>';
  const FLAME = '<path d="M50 6 Q70 30 66 48 Q80 38 78 62 Q76 92 50 94 Q24 92 22 62 Q22 40 38 34 Q36 48 46 50 Q40 28 50 6 Z" fill="#ff8a1f"/><path d="M50 50 Q64 62 60 76 Q56 88 50 88 Q42 86 40 74 Q40 62 50 50 Z" fill="#ffd34d"/>';
  const COIN = '<circle cx="50" cy="50" r="38" fill="#ffd34d" stroke="#b9791a" stroke-width="6"/><circle cx="50" cy="50" r="24" fill="none" stroke="#b9791a" stroke-width="4"/>';

  function goatArt() { return svg("0 0 100 100", GOAT, "prize-art"); }
  function trophyArt() { return svg("0 0 100 100", TROPHY, "prize-art"); }
  function flameArt() { return svg("0 0 100 100", FLAME, "mini"); }
  function coinArt() { return svg("0 0 100 100", COIN, "mini"); }
  const BULLSEYE = '<circle cx="50" cy="50" r="44" fill="#f4efe2"/><circle cx="50" cy="50" r="34" fill="#c0392b"/><circle cx="50" cy="50" r="23" fill="#f4efe2"/><circle cx="50" cy="50" r="12" fill="#c0392b"/>';
  // Stay and Switch keep one glyph each (inline <symbol>s in index.html): buttons, Dot's sign, tally, help.
  function glyph(name, cls) { return svg("0 0 48 48", '<use href="#g-' + name + '" width="48" height="48"/>', "glyph" + (cls ? " " + cls : "")); }
  const glyphOf = (choice) => (choice === "stay" ? "stay" : "swap");
  // The show emblem: a goat head inside a star of 12 bulbs. No words.
  const GOAT_HEAD = GOAT.slice(GOAT.indexOf('<path d="M35 42'));
  function emblemArt() {
    const pts = [];
    for (let i = 0; i < 24; i++) {
      const a = ((i * 15 - 90) * Math.PI) / 180, r = i % 2 === 0 ? 57 : 46;
      pts.push((60 + r * Math.cos(a)).toFixed(1) + "," + (60 + r * Math.sin(a)).toFixed(1));
    }
    let bulbs = "";
    for (let i = 0; i < 12; i++) {
      const a = ((i * 30 - 90) * Math.PI) / 180;
      bulbs += '<circle class="bulb" style="--i:' + i + '" cx="' + (60 + 51 * Math.cos(a)).toFixed(1) + '" cy="' + (60 + 51 * Math.sin(a)).toFixed(1) + '" r="5.2"/>';
    }
    return svg("0 0 120 120",
      '<polygon class="em-star" points="' + pts.join(" ") + '"/><circle class="em-disc" cx="60" cy="60" r="36"/>' +
      '<g class="eg" transform="translate(24 27) scale(.72)">' + GOAT_HEAD + "</g>" + bulbs, "emblem");
  }
  $("marquee").appendChild(emblemArt());

  function hostArt(id) {
    if (id === "celeste") {
      return svg("0 0 100 160",
        '<path d="M34 62 H66 L82 154 H18 Z" fill="#0e8a5f"/>' +
        '<g fill="#8ff2c6"><circle cx="34" cy="96" r="2"/><circle cx="50" cy="108" r="2"/><circle cx="66" cy="94" r="2"/><circle cx="42" cy="124" r="2"/><circle cx="60" cy="130" r="2"/><circle cx="28" cy="140" r="2"/><circle cx="72" cy="142" r="2"/><circle cx="50" cy="84" r="2"/></g>' +
        '<path d="M70 72 L88 94" stroke="#0e8a5f" stroke-width="9" stroke-linecap="round"/><circle cx="89" cy="97" r="5" fill="#f0c9a0"/>' +
        '<path d="M26 64 Q50 80 74 64 Q82 76 70 84 Q50 92 30 84 Q18 76 26 64 Z" fill="#d9792b"/><circle cx="29" cy="88" r="6" fill="#fff4e0"/><circle cx="71" cy="86" r="5" fill="#fff4e0"/>' +
        '<circle cx="50" cy="38" r="16" fill="#f0c9a0"/>' +
        '<path d="M31 42 Q28 12 50 12 Q72 12 69 42 L65 54 L63 36 Q50 28 37 36 L35 54 Z" fill="#c9ccd6"/>' +
        '<path d="M37 39 Q42 34 48 38 Q46 45 40 45 Z M52 38 Q58 34 63 39 Q60 45 54 45 Z" fill="#fff" fill-opacity=".5" stroke="#222" stroke-width="2"/><path d="M48 38 H52" stroke="#222" stroke-width="2"/>' +
        '<path d="M44 50 Q50 55 56 50" fill="none" stroke="#c4142b" stroke-width="3" stroke-linecap="round"/>',
        "host-art");
    }
    return svg("0 0 100 160",
      '<rect x="38" y="112" width="9" height="40" fill="#3b2a4a"/><rect x="53" y="112" width="9" height="40" fill="#3b2a4a"/>' +
      '<rect x="34" y="148" width="15" height="9" rx="3" fill="#1c1420"/><rect x="51" y="148" width="15" height="9" rx="3" fill="#1c1420"/>' +
      '<path d="M28 76 L16 104" stroke="#d9a21b" stroke-width="9" stroke-linecap="round"/><circle cx="15" cy="107" r="5" fill="#f0c9a0"/>' +
      '<rect x="28" y="62" width="44" height="56" rx="8" fill="#d9a21b"/>' +
      '<path d="M28 82H72M28 100H72M40 62V118M60 62V118" stroke="#a9760f" stroke-width="3"/><path d="M28 91H72M50 62V118" stroke="#f0c85a" stroke-width="1.5"/>' +
      '<path d="M43 62 L50 86 L57 62 Z" fill="#fff"/>' +
      '<path d="M50 67 L35 58 V76 Z M50 67 L65 58 V76 Z" fill="#d0222b"/><circle cx="50" cy="67" r="4.5" fill="#a31219"/>' +
      '<path d="M72 70 L88 56" stroke="#d9a21b" stroke-width="9" stroke-linecap="round"/><circle cx="89" cy="54" r="5" fill="#f0c9a0"/>' +
      '<rect x="88" y="16" width="3.5" height="40" fill="#555"/><circle cx="89.7" cy="13" r="6" fill="#9aa"/>' +
      '<circle cx="50" cy="40" r="17" fill="#f0c9a0"/>' +
      '<path d="M32 38 Q28 14 50 12 Q64 4 72 20 Q74 30 68 38 Q64 24 52 24 Q40 24 36 40 Z" fill="#c9a66b"/>' +
      '<circle cx="44" cy="41" r="2" fill="#2a1233"/><circle cx="57" cy="41" r="2" fill="#2a1233"/>' +
      '<path d="M43 49 Q50 56 58 49" fill="none" stroke="#7a2a2a" stroke-width="2.5" stroke-linecap="round"/>',
      "host-art");
  }
  function audienceArt(hair) {
    const head = hair
      ? '<ellipse cx="30" cy="12" rx="12" ry="10" fill="#7a4bc2"/><ellipse cx="30" cy="8" rx="9" ry="8" fill="#8f5fd8"/><ellipse cx="30" cy="3" rx="6" ry="5" fill="#a173ea"/><circle cx="30" cy="25" r="11" fill="#f0c9a0"/>'
      : '<circle cx="30" cy="22" r="11" fill="#7a4a90"/>';
    const body = hair ? '<path d="M6 70 Q6 42 30 42 Q54 42 54 70 Z" fill="#e07aa8"/>' : '<path d="M6 70 Q6 40 30 40 Q54 40 54 70 Z" fill="#6a3f80"/>';
    return svg("0 0 60 70", head + body, "aud");
  }

  // ---------------------------------------------------------------- sound (optional, off by default)
  let soundOn = false;
  let actx = null;
  function beep(freq, dur, type, vol, slide) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type || "square";
      o.frequency.setValueAtTime(freq, actx.currentTime);
      if (slide) o.frequency.linearRampToValueAtTime(slide, actx.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.04, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(); o.stop(actx.currentTime + dur);
    } catch (e) { /* sound is optional */ }
  }
  const sfx = {
    creak: () => beep(180, 0.5, "sawtooth", 0.03, 90),
    tick: () => beep(120, 0.08, "square", 0.05),
    ding: () => { beep(880, 0.25, "sine", 0.06); setTimeout(() => beep(1320, 0.35, "sine", 0.05), 120); },
    bleat: () => beep(300, 0.4, "sawtooth", 0.04, 200),
  };


  // ---------------------------------------------------------------- podium objects (constant SVG)
  function charmObj(id) {
    const o = {
      peephole: '<rect x="14" y="6" width="36" height="52" rx="6" fill="#b9791a" stroke="#ffd34d" stroke-width="3"/><circle cx="32" cy="24" r="8" fill="#2a1233"/><path d="M29 28 H35 L38 46 H26 Z" fill="#2a1233"/><circle cx="19" cy="11" r="1.8" fill="#ffd34d"/><circle cx="45" cy="11" r="1.8" fill="#ffd34d"/><circle cx="19" cy="53" r="1.8" fill="#ffd34d"/><circle cx="45" cy="53" r="1.8" fill="#ffd34d"/>',
      extradoor: '<rect x="15" y="6" width="34" height="52" rx="3" fill="#7a5a96" stroke="#3a2a52" stroke-width="3"/><rect x="21" y="12" width="22" height="16" rx="2" fill="#5f4380"/><rect x="21" y="33" width="22" height="19" rx="2" fill="#5f4380"/><circle cx="43" cy="32" r="2.6" fill="#ffd34d"/><rect x="10" y="58" width="44" height="4" fill="#2a1a2c"/>',
      hotstreak: '<rect x="10" y="30" width="44" height="28" rx="3" fill="#c0392b" stroke="#6b1c14" stroke-width="2"/><rect x="10" y="42" width="44" height="7" fill="#3a1a14"/><path d="M32 4 Q42 14 40 22 Q46 18 46 28 L18 28 Q18 18 24 16 Q24 22 28 22 Q24 12 32 4 Z" fill="#ff8a1f"/><path d="M32 14 Q38 20 36 26 L28 26 Q27 20 32 14 Z" fill="#ffd34d"/>',
      pettingzoo: '<path d="M32 6 Q16 8 16 30 L12 46 H52 L48 30 Q48 8 32 6 Z" fill="#d9a21b" stroke="#7a5410" stroke-width="2.5"/><rect x="10" y="46" width="44" height="6" rx="3" fill="#b9791a"/><circle cx="32" cy="58" r="5" fill="#7a5410"/><circle cx="32" cy="5" r="3" fill="#7a5410"/>',
      plant: '<path d="M6 14 H58 V26 A6 6 0 0 0 58 38 V50 H6 V38 A6 6 0 0 0 6 26 Z" fill="#f2e3b3" stroke="#a88a40" stroke-width="2.5"/><path d="M42 14 V50" stroke="#a88a40" stroke-width="2" stroke-dasharray="3 3"/><path d="M12 24 H34 M12 32 H30 M12 40 H34" stroke="#7a4a2a" stroke-width="3"/>',
      goldstar: '<circle cx="32" cy="32" r="27" fill="#2a1233" stroke="#b9791a" stroke-width="3"/><polygon points="32,10 38,26 55,27 41,38 46,54 32,44 18,54 23,38 9,27 26,26" fill="#ffd34d" stroke="#b9791a" stroke-width="2" stroke-linejoin="round"/>',
    };
    return svg("0 0 64 64", o[id], "obj");
  }
  function hostLean(id) {
    // Second version of the existing figure: the same art, tilted in, with a glint.
    const base = hostArt(id);
    const t = document.createElement("template");
    t.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 160" aria-hidden="true" focusable="false" class="host-art"><g transform="rotate(13 50 150)">' + base.innerHTML +
      '</g><path d="M80 18 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 z" fill="#fff"/></svg>';
    return t.content.firstChild;
  }

  // ---------------------------------------------------------------- stage geometry (CSS 3D)
  // Everything lives in one fixed 1280x720 stage. perspective = 1100 px, origin 50% 35%.
  const PERSP = 1100, ORX = 640, ORY = 252;
  const kOf = (z) => PERSP / (PERSP - z);
  // Place an element so that it appears at screen centre-x sx, bottom y sy, size w x h, when pushed to depth z.
  function put(e, sx, sy, w, h, z, x0) {
    const k = kOf(z), W = w / k, H = h / k;
    e.style.left = (ORX + (sx - ORX) / k - W / 2 + (x0 || 0)).toFixed(1) + "px";
    e.style.top = (ORY + (sy - ORY) / k - H).toFixed(1) + "px";
    e.style.width = W.toFixed(1) + "px";
    e.style.height = H.toFixed(1) + "px";
    return k;
  }
  const DOOR_W = 150, DOOR_H = 290, DOOR_BASE = 455, DOOR_Z = -100, HOST_FEET = 509, AUD_Z = 100, X0 = 1280;
  const doorCx = (i, n) => (n === 3 ? 640 + (i - 1) * 260 : 640 + (i - 1.5) * 215);

  const stageEl = $("stage"), worldEl = $("world"), overlayEl = $("overlay"), dollyEl = $("dolly"), tipEl = $("tip");
  const view = { s: 1 };
  function fit() {
    const vw = window.innerWidth || 1280, vh = window.innerHeight || 720;
    view.s = Math.min(vw / 1280, vh / 720);
    stageEl.style.transform = "translate(-50%, -50%) scale(" + view.s + ")";
    const small = vw < 1024 || vh > vw;
    const show = small && !pcDismissed;
    const was = !$("pcnote").hidden;
    $("pcnote").hidden = !show;
    worldEl.inert = show || !!card;
    overlayEl.inert = show;
    if (show && !was) { hideTip(); $("pcplay").focus({ preventScroll: true }); }
  }
  let pcDismissed = false;
  $("pcplay").addEventListener("click", () => { pcDismissed = true; $("pcnote").hidden = true; worldEl.inert = !!card; overlayEl.inert = false; if (card) { const pb = overlayEl.querySelector("[data-primary], .cbtn--primary"); if (pb) pb.focus({ preventScroll: true }); } else neutralFocus(); });
  window.addEventListener("resize", () => { fit(); hideTip(); });

  // scene layers
  function layer(cls) { const e = el("div", cls); dollyEl.appendChild(e); return e; }
  const wallEl = layer("wall");
  wallEl.appendChild(el("div", "cone cone--a"));
  wallEl.appendChild(el("div", "cone cone--b"));
  const floorEl = layer("floor");
  const doorsEl = layer("doors");
  const tallyEl = el("button", "tally"); tallyEl.type = "button"; dollyEl.appendChild(tallyEl);
  const hostEl = el("div", "host"); dollyEl.appendChild(hostEl);
  hostEl.appendChild(el("div", "host-shadow"));
  const hostArtEl = el("div", "host-fig"); hostEl.appendChild(hostArtEl);
  const audEl = layer("audience");
  const shopEl = layer("shop");
  const propsEl = layer("props");
  put(tallyEl, 94, 440, 128, 240, DOOR_Z);
  tallyEl.style.transform = "translateZ(" + DOOR_Z + "px) rotateY(16deg)";
  tallyEl.setAttribute("aria-label", "Tally board");
  wallEl.style.transform = "translateZ(-260px)";
  floorEl.style.transform = "translateZ(" + DOOR_Z + "px) rotateX(70deg)";
  floorEl.style.top = (ORY + (DOOR_BASE - ORY) / kOf(DOOR_Z)).toFixed(1) + "px";

  // ---------------------------------------------------------------- game state
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const S = {
    phase: "title", ep: 0, rd: 0, win: 0, total: 0, cash: 0, owned: [], streak: 0,
    sweetMap: {}, chips: [], tStay: 0, tSwitch: 0, ctx: null, round: null,
    log: [], offer: [], passed: 0, busy: false, token: 0, fast: false, nextAt: 0,
    gateAt: 0, gateMs: 250, save: null, snapStr: null, restoring: false, last: null, best: null, epOk: false, champion: false,
  };
  { let ph = S.phase; Object.defineProperty(S, "phase", { get() { return ph; }, set(v) { ph = v; stageEl.dataset.phase = v; }, enumerable: true }); stageEl.dataset.phase = ph; }
  const forces = { prize: null, sweet: "", tease: "", sign: "" };
  const CANCEL = { cancelled: true };
  let instant = false;
  let hintUsed = false; // the one-time hover hint belongs to round 1 of the first run
  let hintTimer = 0;

  function wait(ms) {
    const tok = S.token;
    const t = instant || S.fast ? 0 : reducedMotion ? Math.min(ms, 200) : ms;
    return sleepRaw(t).then(() => { if (tok !== S.token) throw CANCEL; });
  }
  function loadBest() {
    try {
      const v = JSON.parse(localStorage.getItem(BEST_KEY));
      if (v && typeof v.episodes === "number" && typeof v.total === "number") return v;
    } catch (e) { /* ignore */ }
    return null;
  }
  function saveBest(v) { try { localStorage.setItem(BEST_KEY, JSON.stringify(v)); } catch (e) { /* ignore */ } }

  // ---------------------------------------------------------------- auto-save (lab pattern)
  // One key, { v, savedAt, state }. Written only at stable points (never mid-animation) and never in
  // ?dev, ?seed= or ?capture modes, so tests and thumbnails cannot touch a player's run. The prize door
  // lives in storage only; the DOM is rebuilt from public state.
  const SAVE_KEY = STORAGE_PREFIX + "save-v1";
  const SAVE_V = 1;
  const SAVE_ON = !DEV && !params.has("seed") && params.get("capture") === null;
  const SAVE_PHASES = ["pick", "decide", "next", "ending", "shop"];
  function writeSaveRaw(str) { try { localStorage.setItem(SAVE_KEY, str); } catch (e) { /* private mode or full quota */ } }
  function clearSave() {
    S.save = null; S.snapStr = null;
    if (!SAVE_ON) return;
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  }
  // `over` carries values that are committed to storage before the live game applies them (the reveal outcome).
  function persist(ph, over) {
    if (!SAVE_ON || S.restoring) return;
    try {
      const st = {
        phase: ph || S.phase, ep: S.ep, rd: S.rd, win: S.win, total: S.total, cash: S.cash, owned: S.owned.slice(),
        streak: S.streak, sweetMap: S.sweetMap, chips: S.chips, tStay: S.tStay, tSwitch: S.tSwitch, log: S.log,
        offer: S.offer, passed: S.passed, last: S.last, round: S.round, rng: rng.get(),
      };
      if (over) Object.assign(st, over);
      S.snapStr = JSON.stringify({ v: SAVE_V, savedAt: Date.now(), state: st });
      writeSaveRaw(S.snapStr);
    } catch (e) { /* ignore */ }
  }
  function validSave(s) {
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
    const num = (x) => typeof x === "number" && isFinite(x) && x >= 0 && x < 1e9;
    const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
    const charmOk = (id) => typeof id === "string" && has(DATA.charms, id);
    if (!isObj(s) || SAVE_PHASES.indexOf(s.phase) < 0) return false;
    if (!int(s.ep, 1, 3) || !int(s.rd, 0, DATA.rounds) || !int(s.streak, 0, DATA.streakMult.length - 1) || !int(s.passed, 0, 3)) return false;
    if (![s.win, s.total, s.cash].every(num) || !int(s.tStay, 0, DATA.rounds) || !int(s.tSwitch, 0, DATA.rounds) || !int(s.rng, 0, 4294967295)) return false;
    if (!Array.isArray(s.owned) || s.owned.length > 6 || s.owned.some((id, i) => !charmOk(id) || s.owned.indexOf(id) !== i)) return false;
    if (!Array.isArray(s.chips) || s.chips.length > DATA.rounds || s.chips.some((c) => !isObj(c) || (c.would !== "stay" && c.would !== "switch") || typeof c.won !== "boolean" || typeof c.tease !== "boolean")) return false;
    if (s.tStay + s.tSwitch !== s.chips.length && s.phase !== "decide" && s.phase !== "pick") return false;
    if (!isObj(s.sweetMap) || Object.keys(s.sweetMap).some((k) => !/^[2-8]$/.test(k) || (s.sweetMap[k] !== 1.5 && s.sweetMap[k] !== 4))) return false;
    if (!Array.isArray(s.log) || s.log.length > 24 || s.log.some((l) => !isObj(l) || !int(l.ep, 1, 3) || !int(l.rd, 1, DATA.rounds) ||
      !Array.isArray(l.signals) || l.signals.some((x) => typeof x !== "string" || x.length > 60) ||
      (l.choice !== "stay" && l.choice !== "switch") || (l.result !== "won" && l.result !== "goat") || !num(l.amount))) return false;
    const n = s.owned.indexOf("extradoor") >= 0 ? 4 : 3;
    const r = s.round;
    const needsRound = s.phase === "pick" || s.phase === "decide" || s.phase === "next";
    if (needsRound) {
      if (!isObj(r) || s.rd < 1 || !int(r.prize, 0, n - 1) || !int(r.star, -1, n - 1) || !Array.isArray(r.opened)) return false;
      if (s.owned.indexOf("goldstar") < 0 && r.star !== -1) return false;
      if (s.phase === "pick") {
        if (r.pick !== -1 || r.opened.length) return false;
      } else {
        if (!int(r.pick, 0, n - 1) || !int(r.other, 0, n - 1) || r.other === r.pick) return false;
        if (r.opened.length !== n - 2 || r.opened.some((x, i) => !int(x, 0, n - 1) || x === r.pick || x === r.prize || x === r.other || r.opened.indexOf(x) !== i)) return false;
        if (r.sweet !== 1 && r.sweet !== 1.5 && r.sweet !== 4) return false;
        if (typeof r.tease !== "boolean" || (r.sign !== null && r.sign !== "stay" && r.sign !== "switch")) return false;
        if (r.peek !== null && ["prize", "goat-open", "goat-shut"].indexOf(r.peek) < 0) return false;
      }
    }
    if (s.phase === "next") {
      const L = s.last;
      if (!isObj(L) || (L.choice !== "stay" && L.choice !== "switch") || typeof L.win !== "boolean" || !num(L.amount)) return false;
      if (L.fin !== (L.choice === "stay" ? r.pick : r.other) || L.win !== (L.fin === r.prize)) return false;
    }
    if (s.phase === "shop") {
      if (s.ep > 2 || !Array.isArray(s.offer) || s.offer.length > 3) return false;
      const ids = s.offer.map((o) => o && o.id);
      if (s.offer.some((o, i) => !isObj(o) || !charmOk(o.id) || typeof o.bought !== "boolean" || ids.indexOf(o.id) !== i)) return false;
      if (s.offer.some((o) => o.bought !== (s.owned.indexOf(o.id) >= 0))) return false;
    }
    return true;
  }
  function loadSave() {
    if (!SAVE_ON) return null;
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return null; }
    if (!raw) return null;
    try {
      const d = JSON.parse(raw);
      if (d && d.v === SAVE_V && validSave(d.state)) return d.state;
    } catch (e) { /* corrupt */ }
    clearSave();   // wrong version or corrupt: discard
    return null;
  }
  // The last stable snapshot is written again when the page is hidden or closed (never half-animated state).
  function flushSave() { if (SAVE_ON && S.snapStr) writeSaveRaw(S.snapStr); }
  window.addEventListener("pagehide", flushSave);
  // The save was deleted in another tab: drop this tab's snapshot, so closing it cannot write the old run back.
  window.addEventListener("storage", (e) => {
    if (!SAVE_ON || e.newValue !== null || (e.key !== null && e.key.indexOf(STORAGE_PREFIX) !== 0)) return;
    if (e.key === SAVE_KEY || e.key === null) S.snapStr = null;
    if (S.phase === "title" && (S.save || S.best)) showTitle();   // no stale Continue or best result
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushSave(); });
  function neutralFocus() {
    if (card || !$("pcnote").hidden) return;
    if (document.activeElement && document.activeElement !== document.body && document.activeElement !== stageEl) document.activeElement.blur();
    stageEl.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- tooltips
  const tipState = { el: null, src: "", timer: 0, key: -1 };
  function hostName() { return S.ctx ? DATA.hosts[S.ctx.host].name : DATA.hosts.buddy.name; }
  function pickName() { return S.round && S.round.pick >= 0 ? DATA.doors[S.round.pick].name : ""; }
  function calcText(base, factors) {
    const f = factors.filter((m) => m !== 1);
    if (!f.length) return "A win pays " + money(base) + ".";
    const total = f.reduce((a, b) => a * b, base);
    return "A win pays " + money(base) + " " + f.map((m) => "× " + m).join(" ") + " = " + money(total) + ".";
  }
  function doorTip(i) {
    const b = doorEls[i];
    const out = [DATA.doors[i].name + " door · key " + (i + 1)];
    if (!b) return out;
    if (S.phase === "pick") out.push("Click it, or press " + (i + 1) + ", to pick it.");
    if (b.classList.contains("is-pick")) out.push("Your pick.");
    const tag = b.querySelector(".d-tag");
    if (tag && S.round) out.push("Sweetener: if you stay and win, the prize pays ×" + S.round.sweet + " (" + money(S.ctx.prize * S.round.sweet) + ").");
    if (b.querySelector(".d-star") && S.ctx) out.push("Gold Star: a prize behind this door pays ×" + DATA.goldMult + ".");
    const pk = b.querySelector(".d-peek.is-peeked");
    if (pk && S.round && S.round.peek) out.push("Peephole: you saw " + (S.round.peek === "prize" ? "the prize" : "a goat") + " in here.");
    if (b.classList.contains("is-open")) out.push(b.classList.contains("has-prize") ? "Open: the prize." : "Open: a goat.");
    return out;
  }
  function charmTip(id) {
    const d = DATA.charms[id];
    const out = [d.name, d.text];
    const r = S.round;
    if (id === "hotstreak") out.push(S.streak > 0 ? "Streak: your next Switch win pays ×" + DATA.streakMult[S.streak] + "." : "No streak yet: win with a Switch to start one.");
    if (id === "pettingzoo" && S.ctx) out.push("Each goat pays " + money(S.ctx.prize * DATA.zooFraction) + " tonight.");
    if (id === "extradoor") out.push("Four doors on the set.");
    if (id === "goldstar" && r && r.star >= 0 && S.phase !== "shop") out.push("The star is on the " + DATA.doors[r.star].name + " door.");
    if (id === "plant" && r && r.sign && S.phase === "decide") out.push("Dot is holding up " + r.sign.toUpperCase() + ".");
    if (id === "peephole" && r && r.peek && doorEls[0] && doorEls[0].querySelector(".d-peek.is-peeked")) out.push("This round you saw " + (r.peek === "prize" ? "the prize" : "a goat") + " in the Red door.");
    return out;
  }
  function buttonTip(which) {
    const lit = S.phase === "decide";
    const r = S.round, name = which === "stay" ? "Stay" : "Switch";
    if (!lit || !r) return [name, which === "stay" ? "Keep your door. Lit once the host has opened a door." : "Take the other closed door. Lit once the host has opened a door."];
    const P = S.ctx.prize;
    if (which === "stay") {
      const f = [r.sweet, S.ctx.star && r.star === r.pick ? DATA.goldMult : 1];
      return [name, "Keep the " + DATA.doors[r.pick].name + " door. " + calcText(P, f)];
    }
    const f = [S.ctx.hot ? DATA.streakMult[S.streak] : 1, S.ctx.star && r.star === r.other ? DATA.goldMult : 1];
    return [name, "Take the " + DATA.doors[r.other].name + " door. " + calcText(P, f)];
  }
  function displayTip() {
    if (S.phase === "title") return ["Scoreboard", S.best ? "Best run: " + bestText(S.best) + "." : "Win money to climb the ladder."];
    if (S.phase === "end") return ["Scoreboard", "Run total: " + money(S.total) + "."];
    const e = S.ep >= 1 ? DATA.episodes[S.ep - 1] : null;
    return ["Scoreboard", e ? "This episode: " + money(S.win) + " of " + money(e.target) + ". Cash to spend: " + money(S.cash) + ". Run total: " + money(S.total) + "." : "Win money to climb the ladder."];
  }
  function signTip() {
    if (S.phase === "shop") return ["Backstage", "Spend your cash on charms, then leave by the stage door. Episode " + (S.ep + 1) + " of 3 is next."];
    if (S.ep < 1) return S.best ? ["Best run", bestText(S.best) + "."] : ["Goat or Glory!", "A new contestant is on the way."];
    const e = DATA.episodes[S.ep - 1];
    return ["Tonight", "Episode " + S.ep + " of 3 · Round " + Math.max(S.rd, 1) + " of " + DATA.rounds + " · Host: " + DATA.hosts[e.host].name + " · Prize " + money(e.prize) + " a round · Target " + money(e.target)];
  }
  function tallyTip() {
    const won = S.chips.filter((c) => c.won).length;
    const teased = S.chips.some((c) => c.tease);
    return ["Tally board", "This episode: Stay would have won " + S.tStay + ", Switch " + S.tSwitch + ". You won " + won + " of " + S.chips.length + "." + (teased ? " A chalk ? marks a round where Celeste teased." : "")];
  }
  function hostTip() {
    const h = DATA.hosts[S.ctx ? S.ctx.host : "buddy"];
    const out = [h.name, h.rule];
    if (S.phase === "decide" && S.ctx && S.ctx.host === "celeste" && S.round && S.round.tease) out.push("She is teasing you this round.");
    return out;
  }
  function dotSignText(sign) { return "Her sign says " + sign.toUpperCase() + ": " + (sign === "stay" ? "keep your door." : "take the other closed door."); }
  function dotTip() {
    const out = ["Cousin Dot", "She's usually right."];
    if (S.phase === "decide" && S.round && S.round.sign) out.push(dotSignText(S.round.sign));
    return out;
  }

  function reg(e, fn, label) {
    e._tip = fn;
    if (label) e.setAttribute("aria-label", label);
    e.addEventListener("pointerenter", () => {
      clearTimeout(tipState.timer);
      tipState.timer = setTimeout(() => showTip(e, "hover"), 150);
    });
    e.addEventListener("pointerleave", () => {
      clearTimeout(tipState.timer);
      if (tipState.el === e && tipState.src === "hover") hideTip();
    });
    e.addEventListener("focus", () => { if (e.matches(":focus-visible")) showTip(e, "focus"); });
    e.addEventListener("blur", () => { if (tipState.el === e && tipState.src === "focus") hideTip(); });
  }
  function overlap(a, b) { return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t; }
  function stageRectOf(e) {
    const sr = stageEl.getBoundingClientRect(), r = e.getBoundingClientRect(), s = view.s;
    return { l: (r.left - sr.left) / s, t: (r.top - sr.top) / s, r: (r.right - sr.left) / s, b: (r.bottom - sr.top) / s };
  }
  function showTip(e, src) {
    if (card || !e || !e._tip || !e.isConnected) return;
    const lines = e._tip();
    tipEl.textContent = "";
    lines.forEach((l, i) => tipEl.appendChild(el("div", i === 0 ? "tip__title" : "tip__line", l)));
    tipEl.hidden = false;
    tipEl.style.visibility = "hidden";
    tipEl.style.left = "0px"; tipEl.style.top = "0px";
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    const t = stageRectOf(e);
    const prot = [];
    const addProt = (s, always) => {
      if (!always && (s === e || s.contains(e) || e.contains(s))) return;
      const cs = getComputedStyle(s);
      if (cs.visibility === "hidden" || cs.display === "none") return;
      const r = stageRectOf(s);
      if (r.r - r.l > 1) prot.push(r);
    };
    document.querySelectorAll(".sig, #bubble, .dot-sign.is-up").forEach((x) => addProt(x, false));
    if (!$("btn-stay").hidden) { addProt($("btn-stay"), false); addProt($("btn-switch"), false); }
    document.querySelectorAll(".d-key, .offer__tag, .offer__key").forEach((x) => addProt(x, true));
    const cx = (t.l + t.r) / 2, cy = (t.t + t.b) / 2, G = 14;
    const aboveY = (t.t > 540 ? 556 : t.t - G) - h; // above the podium buttons when the target sits on the podium
    const cands = [
      [t.r + G, cy - h / 2], [t.l - G - w, cy - h / 2], [cx - w / 2, aboveY], [cx - w / 2, t.b + G],
      [t.r + G, t.t - h], [t.l - G - w, t.t - h], [t.r + G, t.b], [t.l - G - w, t.b],
      [cx - w / 2, aboveY - 40], [t.r + G, 90], [t.l - G - w, 90],
    ];
    const area = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
    const inb = (x, y) => x >= 8 && y >= 8 && x + w <= 1272 && y + h <= 712;
    const cost = (x, y) => {
      const r = { l: x, t: y, r: x + w, b: y + h };
      if (!inb(x, y) || overlap(r, t)) return Infinity;
      let c = 0;
      prot.forEach((p) => { c += area(r, p); });
      return c;
    };
    let best = null;
    for (const [x, y] of cands) if (cost(x, y) === 0) { best = [x, y]; break; }
    if (!best) {
      // No clean preferred spot: search a grid for the position that covers the least protected area.
      let bc = Infinity, bd = Infinity;
      const all = cands.concat([]);
      for (let gx = 8; gx + w <= 1272; gx += 24) for (let gy = 8; gy + h <= 712; gy += 20) all.push([gx, gy]);
      for (const [x, y] of all) {
        const c = cost(x, y);
        if (c === Infinity) continue;
        const d = Math.abs(x + w / 2 - cx) + Math.abs(y + h / 2 - cy);
        if (c < bc || (c === bc && d < bd)) { bc = c; bd = d; best = [x, y]; }
      }
    }
    if (!best) best = [Math.max(8, Math.min(1272 - w, cands[0][0])), Math.max(8, Math.min(712 - h, cands[0][1]))];
    tipEl.style.left = best[0].toFixed(0) + "px";
    tipEl.style.top = best[1].toFixed(0) + "px";
    tipEl.style.visibility = "visible";
    if (tipState.el && tipState.el !== e) { tipState.el.removeAttribute("aria-describedby"); tipState.el.classList.remove("tip-on"); }
    tipState.el = e; tipState.src = src;
    e.setAttribute("aria-describedby", "tip");
    if (src === "key") e.classList.add("tip-on");
    $("hint").hidden = true;
    hintUsed = true;
  }
  function hideTip() {
    clearTimeout(tipState.timer);
    tipEl.hidden = true;
    if (tipState.el) { tipState.el.removeAttribute("aria-describedby"); tipState.el.classList.remove("tip-on"); }
    tipState.el = null; tipState.src = "";
  }
  function refreshTip() { if (tipState.el) { if (tipState.el.isConnected && !tipEl.hidden) showTip(tipState.el, tipState.src); else hideTip(); } }

  function listTargets() {
    const out = [];
    const shop = S.phase === "shop";
    if (shop) { offerEls.forEach((e) => out.push(e)); out.push(posterEl, exitEl); }
    else {
      doorEls.forEach((e) => out.push(e));
      if (S.phase === "decide") out.push($("btn-stay"), $("btn-switch"));
    }
    $("podCharms").querySelectorAll(".pcharm").forEach((e) => out.push(e));
    if (!shop) { out.push(hostEl); const dot = audEl.querySelector(".is-dot"); if (dot) out.push(dot); out.push(tallyEl); }
    out.push($("roundSign"), $("display"), $("marquee"), $("best"), $("btn-go"), $("btn-again"), $("btn-log"), $("btn-settings"), $("btn-help"));
    return out.filter((e) => e && e.isConnected && !e.hidden);
  }
  function stepTip(dir) {
    const list = listTargets();
    if (!list.length) return;
    let i = tipState.el ? list.indexOf(tipState.el) : -1;
    i = i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length;
    showTip(list[i], "key");
  }

  // ---------------------------------------------------------------- overlay cards
  let card = null;
  function openCard(opts) {
    closeCard();
    hideTip();
    const back = el("div", "ov");
    const c = el("div", "card" + (opts.cls ? " " + opts.cls : ""));
    c.setAttribute("role", "dialog");
    c.setAttribute("aria-modal", "true");
    c.tabIndex = -1;
    opts.build(c);
    back.appendChild(c);
    // The 500 ms guard stops a double click on an icon from opening and closing its panel.
    back.addEventListener("mousedown", (e) => { if (e.target === back) e.preventDefault(); });   // keep focus in the panel
    if (opts.dismissable) back.addEventListener("click", (e) => { if (e.target === back && card && performance.now() - card.t >= 500) closeCard(true); });
    overlayEl.appendChild(back);
    worldEl.inert = true;
    card = { dismissable: !!opts.dismissable, esc: opts.esc, ret: opts.ret || document.activeElement, t: performance.now() };
    const prim = c.querySelector("[data-primary]") || c;
    prim.focus({ preventScroll: true });
    c.scrollTop = 0;
  }
  function closeCard(restore) {
    if (!card) return;
    const c = card;
    card = null;
    overlayEl.textContent = "";
    worldEl.inert = false;
    if (restore && c.ret && c.ret.isConnected && c.ret.focus) c.ret.focus({ preventScroll: true });
    else neutralFocus();
  }
  function cardButton(label, onClick, primary, cls) {
    const b = el("button", "cbtn" + (primary ? " cbtn--primary" : "") + (cls ? " " + cls : ""), label);
    b.type = "button";
    if (primary) b.setAttribute("data-primary", "");
    // Ignore clicks in the first 250 ms after a card opens, so a held or mashed key can't skip it.
    b.addEventListener("click", () => { if (card && performance.now() - card.t < 250) return; onClick(); });
    return b;
  }

  // ---------------------------------------------------------------- HUD pieces
  // v3: no caption on screen. The full sentence goes to the screen-reader live line only.
  function setCaption(t, full) { $("sr").textContent = full || t; }
  function wordFloat(text, x, y, cls) {
    const f = el("div", "word" + (cls ? " " + cls : ""), text);
    f.style.left = x + "px"; f.style.top = y + "px";
    worldEl.appendChild(f);
    setTimeout(() => f.remove(), 1800);
  }
  function setGo(on) { $("btn-go").hidden = !on; }
  function setDark(on) { $("dark").classList.toggle("on", !!on); }
  function setFx(name) { $("marquee").dataset.fx = name || ""; }
  function setEndUi(on) {
    $("btn-stay").hidden = on; $("btn-switch").hidden = on;
    $("btn-again").hidden = !on; $("btn-log").hidden = !on;
    if (!on) $("best").hidden = true;
  }
  function bestText(b) { return (b.episodes >= 3 ? "Champion" : b.episodes + " of 3 episodes") + " · " + money(b.total) + " won"; }
  function digits(parent, text) {
    parent.textContent = "";
    for (const ch of text) parent.appendChild(el("span", /\d/.test(ch) ? "dg" : "dg dg--sym", ch));
  }
  function renderDisplay() {
    const d = $("display");
    d.textContent = "";
    const row = el("span", "display__digits");
    if (S.phase === "title") digits(row, S.best ? "★ " + money(S.best.total) : money(0));
    else if (S.phase === "shop") digits(row, money(S.cash));
    else if (S.phase === "end") digits(row, money(S.total));
    else {
      const target = S.ep >= 1 ? DATA.episodes[S.ep - 1].target : 0;
      digits(row, money(S.win) + " / " + money(target));
    }
    d.appendChild(row);
    d.classList.toggle("is-long", row.children.length > 12);
    d.dataset.res = S.phase === "ending" ? (S.epOk ? "ok" : "miss") : "";
    d.setAttribute("aria-label", displayTip().join(": "));
  }
  function renderSign() {
    const s = $("roundSign");
    const title = S.phase === "title";
    s.hidden = S.ep < 1 && !(title && S.best);
    s.textContent = "";
    const inPlay = S.ep >= 1 && S.phase !== "shop" && S.phase !== "end";
    if (inPlay) s.appendChild(el("span", "rs__n", Math.max(S.rd, 1) + "/" + DATA.rounds));
    const passed = title ? (S.best ? S.best.episodes : 0) : S.passed;
    const bulbs = el("span", "rs__bulbs" + (inPlay ? "" : " rs__bulbs--solo"));
    for (let k = 1; k <= 3; k++) {
      let cls = "";
      if (k <= passed || (S.phase === "ending" && S.epOk && k === S.ep)) cls = "on";
      else if (S.phase === "ending" && k === S.ep) cls = "miss";
      else if (S.phase === "end" && !S.champion && k === S.ep) cls = "miss";
      else if (inPlay && k === S.ep) cls = "now";
      bulbs.appendChild(el("i", cls));
    }
    s.appendChild(bulbs);
    s.setAttribute("aria-label", signTip().join(": "));
  }
  const SLOTS = [[150, 604], [215, 604], [280, 604], [925, 604], [990, 604], [1055, 604]];
  function renderCharms(newId) {
    const c = $("podCharms");
    c.textContent = "";
    S.owned.forEach((id, i) => {
      const b = el("button", "pcharm" + (id === newId ? " is-new" : ""));
      b.type = "button";
      b.style.left = SLOTS[i][0] + "px";
      b.style.top = SLOTS[i][1] + "px";
      b.appendChild(charmObj(id));
      reg(b, () => charmTip(id), DATA.charms[id].name + ": " + DATA.charms[id].text);
      c.appendChild(b);
    });
  }
  function renderTally(drawLast) {
    const t = tallyEl;
    t.textContent = "";
    const h1 = el("span", "tally__head"); h1.appendChild(glyph("stay", "chalk chalk--stay"));
    const h2 = el("span", "tally__head tally__head--r"); h2.appendChild(glyph("swap", "chalk chalk--swap"));
    t.append(h1, h2);
    const col = { stay: 0, switch: 0 };
    S.chips.forEach((c, ci) => {
      const row = col[c.would]++;
      // Centre each tick (40 px wide, stroke at 20) under its glyph header (32 px, 12 px from the edge).
      const x = c.would === "stay" ? 8 : (t.clientWidth || 112) - 48, y = 46 + row * 22;
      // Episode 3: a small chalk "?" beside the tick of a round where Celeste teased (display only).
      const mark = svg("0 0 40 24", '<path d="M20 3 V21" stroke="#f4efe2" stroke-width="3.2" stroke-linecap="round"/>' +
        (c.won ? '<circle cx="20" cy="12" r="10.5" fill="none" stroke="#f4efe2" stroke-width="2"/>' : "") +
        (c.tease ? '<text x="34" y="16" font-size="14" font-weight="700" fill="#f4efe2" text-anchor="middle" font-family="Segoe Print, Comic Sans MS, sans-serif">?</text>' : ""),
        "tick" + (drawLast && ci === S.chips.length - 1 ? " tick--new" : ""));
      mark.style.left = x + "px"; mark.style.top = y + "px";
      t.appendChild(mark);
    });
    t.appendChild(el("span", "tally__line"));
    t.setAttribute("aria-label", tallyTip().join(": "));
  }
  reg(tallyEl, tallyTip);
  reg($("roundSign"), signTip);
  reg($("display"), displayTip);
  reg($("marquee"), () => ["Goat or Glory!", "A made-up Saturday-night game show. You are tonight's contestant."]);
  reg($("btn-go"), () => S.phase === "title"
    ? (S.save ? ["Continue", "Resume your saved run: episode " + S.save.ep + " of 3, round " + S.save.rd + " of " + DATA.rounds + ". Click, or press Enter or Space."] : ["Start", "Start the show. Click, or press Enter or Space."])
    : ["Continue", "Click, or press Enter or Space."]);
  reg($("btn-again"), () => S.phase === "title" ? ["New run", "Discard the saved run and start over."] : ["Play again", "Start a new run. Press Enter."]);
  reg($("btn-log"), () => ["Round log", "Every call you made this run."]);
  reg($("best"), () => ["Best run", S.best ? bestText(S.best) + "." : ""]);
  reg($("btn-settings"), () => ["Settings", "Sound, and deleting your saved run."]);
  reg($("btn-help"), () => ["How to play", "Press H or ? at any time."]);
  reg($("btn-stay"), () => buttonTip("stay"));
  reg($("btn-switch"), () => buttonTip("switch"));
  reg(hostEl, hostTip);
  hostEl.tabIndex = 0;
  tallyEl.tabIndex = 0;

  // ---------------------------------------------------------------- the set: doors, host, audience
  let doorEls = [];
  let hostX = 1040, hostPick = -1;
  let aimed = -1;
  function aimDoor(i) {
    if (aimed >= 0 && doorEls[aimed]) doorEls[aimed].classList.remove("is-aim");
    aimed = i;
    if (i >= 0 && doorEls[i]) doorEls[i].classList.add("is-aim");
  }
  function buildDoors(n) {
    doorsEl.textContent = "";
    doorEls = [];
    aimed = -1;
    for (let i = 0; i < n; i++) {
      const b = el("button", "door");
      b.type = "button";
      b.style.setProperty("--dc", DATA.doors[i].color);
      put(b, doorCx(i, n), DOOR_BASE, DOOR_W, DOOR_H, DOOR_Z);
      b.style.transform = "translateZ(" + DOOR_Z + "px)";
      b.appendChild(el("div", "d-pool"));
      const room = el("div", "d-room");
      b.appendChild(room);
      ["d-wl", "d-wr", "d-wt", "d-wb"].forEach((c) => b.appendChild(el("div", "d-wall " + c)));
      const leaf = el("div", "d-leaf");
      const front = el("div", "d-front");
      front.append(el("i", "d-panel d-panel--a"), el("i", "d-panel d-panel--b"), el("i", "d-knob"));
      leaf.append(front, el("div", "d-back"), el("div", "d-edge"));
      b.appendChild(leaf);
      const frame = el("div", "d-frame");
      frame.appendChild(el("span", "d-key", String(i + 1)));
      b.appendChild(frame);
      reg(b, () => doorTip(i));
      b.addEventListener("click", () => onDoorClick(i));
      doorsEl.appendChild(b);
      doorEls.push(b);
    }
    doorsEl.classList.remove("pickable");
    updateDoorLabels();
  }
  function onDoorClick(i) {
    if (S.phase === "pick") pickDoor(i);
    else if (S.phase === "next") afterRound();
  }
  function setPickable(on) { doorsEl.classList.toggle("pickable", on); }
  function openDoor(i, content) {
    const b = doorEls[i];
    const r = b.querySelector(".d-room");
    r.textContent = "";
    r.appendChild(content === "prize" ? trophyArt() : goatArt());
    b.classList.add("is-open", content === "prize" ? "has-prize" : "has-goat");
    updateDoorLabels();
  }
  function addOverlay(i, cls, text, child) {
    const e = el("span", cls, text || "");
    if (child) e.appendChild(child);
    doorEls[i].querySelector(".d-front").appendChild(e);
    updateDoorLabels();
    return e;
  }
  function updateDoorLabels() {
    const r = S.round;
    doorEls.forEach((b, i) => {
      const parts = [DATA.doors[i].name + " door, key " + (i + 1)];
      if (b.classList.contains("is-open")) parts.push(b.classList.contains("has-prize") ? "open, the prize" : "open, a goat");
      if (b.classList.contains("is-pick")) parts.push("your pick");
      if (r && S.ctx && S.ctx.star && r.star === i) parts.push("gold star, a prize here pays " + mult(DATA.goldMult));
      const tag = b.querySelector(".d-tag");
      if (tag) parts.push("sweetener tag: " + tag.textContent);
      const pk = b.querySelector(".d-peek");
      if (pk && pk.classList.contains("is-peeked") && r && r.peek) parts.push("peephole showed " + (r.peek === "prize" ? "the prize" : "a goat"));
      b.setAttribute("aria-label", parts.join(", "));
    });
  }
  // Keep-out line for the host and bubble: the chalkboard (put at x=94, 128 wide) ends near x=158;
  // 254 is a conservative margin (the board used to be wider); it keeps the host well clear.
  const TALLY_R = 254;
  function homeX() { const n = S.ctx ? S.ctx.n : 3; return doorCx(n - 1, n) + 135; }
  // The host stands beside the opened door, on the side away from your pick, so he never hides your door's signals.
  function setHostPos(i, pick) {
    const n = doorEls.length || 3;
    hostPick = pick == null ? -1 : pick;
    if (i < 0) hostX = homeX();
    else {
      // Beside the opened door. Scan for the x that keeps his body clear of the tally board and of your door
      // (public state only), then of the opened door's goat, then of other doors; closest to the door wins.
      const tallyR = TALLY_R + 4;
      const co = doorCx(i, n), cp = hostPick >= 0 ? doorCx(hostPick, n) : -9999;
      const ov = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
      let bestC = Infinity;
      for (let x = 100; x <= 1200; x += 2) {
        const l = x - 52, r = x + 52;
        let c = 1e6 * ov(l, r, 0, tallyR) + 1e6 * ov(l, r, cp - 79, cp + 79) + 3 * ov(l, r, co - 75, co + 75);
        for (let k = 0; k < n; k++) if (k !== i && k !== hostPick) c += ov(l, r, doorCx(k, n) - 75, doorCx(k, n) + 75);
        c += 0.02 * Math.min(Math.abs(x - (co + 128)), Math.abs(x - (co - 128)));
        if (c < bestC) { bestC = c; hostX = x; }
      }
    }
    put(hostEl, hostX, HOST_FEET, 104, 168, 0);
    hostEl.style.transform = "translateZ(0px)";
    placeBubble();
  }
  // The bubble keeps clear of the tally board and of your door; its tail still points at the host.
  function placeBubble() {
    const b = $("bubble"), w = b.offsetWidth || 200;
    const n = doorEls.length || 3;
    const tallyR = TALLY_R + 4;
    const cp = hostPick >= 0 ? doorCx(hostPick, n) : null;
    const okTally = (c) => c - w / 2 >= tallyR && c + w / 2 <= 1268;
    const okPick = (c) => cp === null || c + w / 2 <= cp - 79 || c - w / 2 >= cp + 79;
    const cands = [hostX, tallyR + w / 2, 1268 - w / 2];
    if (cp !== null) cands.push(cp - 79 - w / 2, cp + 79 + w / 2);
    cands.sort((p, q) => Math.abs(p - hostX) - Math.abs(q - hostX));
    let c = cands.find((x) => okTally(x) && okPick(x));
    if (c === undefined) c = cands.find(okTally);
    if (c === undefined) c = Math.max(tallyR + w / 2, Math.min(1268 - w / 2, hostX));
    b.style.left = c.toFixed(0) + "px";
    const tail = Math.max(-(w / 2 - 26), Math.min(w / 2 - 26, hostX - c));
    b.style.setProperty("--tail", tail.toFixed(0) + "px");
  }
  function renderHost(lean) {
    hostArtEl.textContent = "";
    const id = S.ctx ? S.ctx.host : "buddy";
    hostArtEl.appendChild(lean && id === "celeste" ? hostLean(id) : hostArt(id));
    hostEl.classList.toggle("is-leaning", !!lean);
    hostEl.setAttribute("aria-label", hostName() + (lean ? ": teasing you this round" : ""));
  }
  function setBubble(text, tease) {
    const b = $("bubble");
    b.textContent = text;
    b.classList.toggle("is-tease", !!tease);
    b.style.visibility = text ? "visible" : "hidden";
    if (text) placeBubble();
  }
  function renderAudience() {
    audEl.textContent = "";
    const hasDot = S.owned.indexOf("plant") >= 0;
    for (let i = 0; i < 8; i++) {
      const dot = hasDot && i === 5;
      const slot = el(dot ? "button" : "div", "aud-slot" + (dot ? " is-dot" : ""));
      if (dot) {
        slot.type = "button";
        slot.appendChild(el("div", "dot-sign sig", ""));
        slot.appendChild(audienceArt(true));
        reg(slot, dotTip, "Cousin Dot");
      } else slot.appendChild(audienceArt(false));
      put(slot, 120 + i * 148.6, 575, dot ? 74 : 64, dot ? 86 : 74, AUD_Z);
      slot.style.transform = "translateZ(" + AUD_Z + "px)";
      audEl.appendChild(slot);
    }
  }

  // podium buttons
  function setButtons(lit) {
    const st = $("btn-stay"), sw = $("btn-switch");
    [st, sw].forEach((b) => { b.classList.toggle("lit", lit); b.classList.toggle("sig", lit); b.setAttribute("aria-disabled", String(!lit)); });
    const r = S.round;
    const sWin = st.querySelector(".pbtn__win"), wWin = sw.querySelector(".pbtn__win");
    sWin.textContent = ""; wWin.textContent = "";
    if (lit && r) {
      if (r.sweet > 1) sWin.textContent = mult(r.sweet);
      if (S.ctx.hot && S.streak > 0) {
        wWin.appendChild(flameArt());
        wWin.appendChild(document.createTextNode(mult(DATA.streakMult[S.streak])));
      }
    }
    // Rim colour = the door each button would give you (public state only).
    st.style.setProperty("--rim", lit && r ? DATA.doors[r.pick].color : "");
    sw.style.setProperty("--rim", lit && r ? DATA.doors[r.other].color : "");
    if (!lit) aimDoor(-1);
    sWin.classList.toggle("on", !!sWin.textContent);
    wWin.classList.toggle("on", !!wWin.textContent);
    st.setAttribute("aria-label", "Stay" + (lit && r ? ": " + buttonTip("stay")[1] : ""));
    sw.setAttribute("aria-label", "Switch" + (lit && r ? ": " + buttonTip("switch")[1] : ""));
  }

  // Hover or focus on a lit button outlines the door it gives you. Nothing is outlined otherwise.
  function aimFor(which) {
    const r = S.round;
    if (S.phase !== "decide" || !r) return;
    aimDoor(which === "stay" ? r.pick : r.other);
  }
  $("btn-stay").setAttribute("aria-keyshortcuts", "A ArrowLeft");
  $("btn-switch").setAttribute("aria-keyshortcuts", "D ArrowRight");
  ["stay", "switch"].forEach((w) => {
    const b = $("btn-" + w);
    b.addEventListener("pointerenter", () => aimFor(w));
    b.addEventListener("pointerleave", () => aimDoor(-1));
    b.addEventListener("focus", () => aimFor(w));
    b.addEventListener("blur", () => aimDoor(-1));
  });

  // ---------------------------------------------------------------- run flow
  function newEpisodeCtx() {
    const e = DATA.episodes[S.ep - 1];
    S.ctx = makeCtx(e.host, S.owned, e.prize);
  }
  function resetSet() {
    const n = S.ctx ? S.ctx.n : 3;
    buildDoors(n);
    setPickable(false);
    renderHost(false);
    setHostPos(-1);
    setBubble("", false);
    renderAudience();
    setButtons(false);
    dollyEl.classList.remove("push");
    // end-of-run and opening props
    hostEl.classList.remove("walking");
    worldEl.querySelectorAll(".word").forEach((w) => w.remove());
    propsEl.textContent = "";
    $("confetti").textContent = "";
    setEndUi(false);
    setGo(false);
    setFx("");
    $("btn-go").setAttribute("aria-label", "Continue");
    $("btn-again").setAttribute("aria-label", "Play again");
  }
  function renderAll() { renderSign(); renderDisplay(); renderTally(); renderCharms(); }

  // The anti-skip gate for the title, the episode opening and ending, and the run end: the first
  // 250 ms (700 ms for the episode ending and the run end) ignore Continue, so a mashed or held key cannot skip them.
  function gate(ms) { S.gateAt = performance.now(); S.gateMs = ms || 250; }
  function advance() {
    if (card) return;
    if (S.phase === "next") { afterRound(); return; }
    if (performance.now() - S.gateAt < S.gateMs) return;
    if (S.phase === "title") { if (S.save) continueRun(); else startRun(1); }
    else if (S.phase === "intro") skipIntro();
    else if (S.phase === "ending") afterEnding();
    else if (S.phase === "end") startRun(1);
  }
  function buildPlinth(price) {
    const p = el("div", "plinth");
    p.appendChild(trophyArt());
    const base = el("div", "plinth__base");
    if (price) base.appendChild(el("span", "plinth__tag", price));
    p.appendChild(base);
    put(p, 640, 548, 150, 250, 20);
    p.style.transform = "translateZ(20px)";
    propsEl.appendChild(p);
    return p;
  }
  function confetti() {
    if (reducedMotion) return;
    const box = $("confetti");
    const cols = ["#ffd34d", "#ff3fa8", "#5ad1d1", "#f2b35a", "#b57cf0", "#ff6a5a"];
    for (let i = 0; i < 44; i++) {
      const c = el("i", "conf");
      c.style.left = ((i * 97) % 1240 + 20) + "px";
      c.style.setProperty("--d", (1.8 + (i % 7) * 0.25).toFixed(2) + "s");
      c.style.setProperty("--w", (((i * 53) % 90) - 45) + "px");
      c.style.animationDelay = ((i % 11) * 0.12).toFixed(2) + "s";
      c.style.background = cols[i % cols.length];
      box.appendChild(c);
    }
    setTimeout(() => { box.textContent = ""; }, 4200);
  }

  function showTitle() {
    S.phase = "title";
    S.token++;
    closeCard();
    hideTip();
    S.ep = 0; S.ctx = null; S.round = null;
    S.best = loadBest();
    S.save = loadSave();
    resetSet();
    renderAll();
    setDark(true);
    setFx("off");
    setGo(true);
    if (S.save) {
      // Continue (the lamp) plus a New run icon in place of Stay and Switch. No words.
      $("btn-stay").hidden = true; $("btn-switch").hidden = true; $("btn-again").hidden = false;
      $("btn-go").setAttribute("aria-label", "Continue the saved run");
      $("btn-again").setAttribute("aria-label", "New run");
    } else $("btn-go").setAttribute("aria-label", "Start the show");
    gate(250);
    setCaption(S.save
      ? "Saved run found: episode " + S.save.ep + ", round " + S.save.rd + ". Press Enter, Space or the lit play lamp to continue it, or use the New run button."
      : "Goat or Glory! Press Enter, Space or the lit play lamp to start the show. Press H for how to play.");
    neutralFocus();
  }
  function helpIcon(name, cls) { return glyph(name, "help__ico" + (cls ? " " + cls : "")); }
  function showHelp() {
    openCard({
      dismissable: true,
      cls: "card--wide card--help",
      build(c) {
        c.setAttribute("aria-label", "How to play. Pick a door. The host opens a door with a goat. Then press Stay to keep your door, or Switch to take the other closed door. Hover anything for details.");
        const head = el("div", "card__head");
        head.appendChild(el("span", "help__mark", "?"));
        const x = cardButton("✕", () => closeCard(true), true, "cbtn--x");
        x.setAttribute("aria-label", "Close");
        head.appendChild(x);
        c.appendChild(head);
        // three pictures: pick a door, the host opens a goat, press a lit button
        const strip = el("div", "help__strip");
        const door = (i, open) => { const d = el("span", "hp__door" + (open ? " is-open" : "")); d.style.setProperty("--dc", DATA.doors[i].color); if (open) d.appendChild(goatArt()); return d; };
        const p1 = el("div", "hp");
        p1.append(door(0), door(1), door(2));
        p1.appendChild(helpIcon("ptr", "hp__ptr"));
        const p2 = el("div", "hp");
        const hostWrap = el("span", "hp__host"); hostWrap.appendChild(hostArt("buddy"));
        p2.append(door(0), door(1), door(2, true), hostWrap);
        const p3 = el("div", "hp hp--btns");
        const b1 = el("span", "hp__btn hp__btn--stay"); b1.style.setProperty("--rim", DATA.doors[1].color); b1.appendChild(helpIcon("stay"));
        const b2 = el("span", "hp__btn hp__btn--swap"); b2.style.setProperty("--rim", DATA.doors[0].color); b2.appendChild(helpIcon("swap"));
        p3.append(b1, b2);
        strip.append(p1, helpIcon("go", "hp__arrow"), p2, helpIcon("go", "hp__arrow"), p3);
        c.appendChild(strip);
        // key legend: keycaps next to icons
        const legend = el("div", "help__keys");
        const keyRow = (caps, ico) => {
          const r = el("div", "hk");
          const k = el("span", "hk__caps");
          caps.forEach((t) => k.appendChild(el("kbd", "keycap", t)));
          r.append(k, ico);
          legend.appendChild(r);
        };
        keyRow(["1", "2", "3", "4"], helpIcon("door"));
        keyRow(["A", "←"], helpIcon("stay", "hk__stay"));
        keyRow(["D", "→"], helpIcon("swap", "hk__swap"));
        keyRow(["Enter"], helpIcon("go"));
        keyRow(["Tab", "I"], helpIcon("ptr"));
        c.appendChild(legend);
        c.appendChild(el("p", "help__line", "Hover anything for details."));
      },
    });
  }
  // ---------------------------------------------------------------- settings: sound and Delete save
  let settingsConfirm = false;
  function setSound(on) {
    soundOn = on;
    if (on) sfx.tick();
  }
  // Removes every key of this prototype (run save and best). Keys are collected first, then removed.
  // Does nothing in dev, seed and capture modes (the same switch as the save itself).
  function deleteAllSaves() {
    if (!SAVE_ON) return;
    S.token++;                       // cancels every pending wait and animation step
    S.busy = false;
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(STORAGE_PREFIX) === 0) keys.push(k); }
      keys.forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* keep removing the rest */ } });
    } catch (e) { /* ignore */ }
    S.snapStr = null; S.save = null; S.best = null;   // so no pagehide flush can bring the old snapshot back
    S.rd = 0; S.win = 0; S.total = 0; S.cash = 0; S.owned = []; S.streak = 0; S.sweetMap = {}; S.chips = [];
    S.tStay = 0; S.tSwitch = 0; S.log = []; S.offer = []; S.passed = 0; S.last = null; S.epOk = false; S.champion = false;
    hintUsed = false;
    clearTimeout(hintTimer);
    $("hint").hidden = true;
    closeCard();
    hideTip();
    hostEl.classList.remove("walking");
    worldEl.querySelectorAll(".fly, .word").forEach((x) => x.remove());
    shopEl.textContent = "";
    dollyEl.classList.remove("pan-shop", "push");
    showTitle();
    gate(700);   // a double click on Delete must not start a new run
  }
  function showSettings() {
    settingsConfirm = false;
    openCard({
      dismissable: true,
      cls: "card--settings",
      ret: $("btn-settings"),
      esc() { if (settingsConfirm && card) { fillSettings(overlayEl.querySelector(".card"), false, true); return true; } return false; },
      build(c) { fillSettings(c, false, false); },
    });
  }
  function fillSettings(c, confirming, refocus) {
    settingsConfirm = confirming;
    c.textContent = "";
    c.setAttribute("aria-label", confirming ? "Delete save?" : "Settings");
    const head = el("div", "card__head");
    const mark = el("span", "help__mark");
    mark.appendChild(glyph("gear", "set__gear"));
    head.appendChild(mark);
    const x = cardButton("✕", () => closeCard(true), !confirming, "cbtn--x");
    x.setAttribute("aria-label", "Close");
    head.appendChild(x);
    c.appendChild(head);
    if (!confirming) {
      const row = el("div", "set__row");
      row.appendChild(el("span", "set__lbl", "Sound"));
      const tog = el("button", "cbtn set__tog" + (soundOn ? " is-on" : ""), soundOn ? "On" : "Off");
      tog.type = "button";
      tog.setAttribute("aria-label", "Sound");
      tog.setAttribute("aria-pressed", String(soundOn));
      tog.addEventListener("click", () => {
        setSound(!soundOn);
        tog.textContent = soundOn ? "On" : "Off";
        tog.classList.toggle("is-on", soundOn);
        tog.setAttribute("aria-pressed", String(soundOn));
      });
      row.appendChild(tog);
      c.appendChild(row);
      const del = el("button", "cbtn cbtn--danger set__del", "Delete save");
      del.type = "button";
      if (!SAVE_ON) {
        del.setAttribute("aria-disabled", "true");
        del.setAttribute("aria-label", "Delete save (off in test mode)");
        del.title = "Off in test mode (?dev, ?seed or ?capture): nothing is saved.";
        c.appendChild(del);
        c.appendChild(el("p", "set__note", "Saving is off in test mode, so there is nothing to delete."));
      } else {
        del.addEventListener("click", () => fillSettings(c, true, true));
        c.appendChild(del);
      }
      if (refocus) del.focus({ preventScroll: true });
    } else {
      const askedAt = card.t = performance.now();   // restart the 250 ms guard; Delete itself waits 700 ms (below)
      const q = el("h2", "card__title", "Delete save?"); q.id = "del-q";
      const note = el("p", "set__note", "This removes your saved run and your best score. It cannot be undone."); note.id = "del-note";
      c.append(q, note);
      const row = el("div", "card__btns");
      const cancel = cardButton("Cancel", () => fillSettings(c, false, true), true);
      // A double click on Delete save must not confirm: Delete sits elsewhere (style.css) and ignores the first 700 ms.
      const yes = cardButton("Delete", () => { if (performance.now() - askedAt >= 700) deleteAllSaves(); }, false, "cbtn--danger");
      // Focus jumps to Cancel, so both buttons carry the question for screen readers.
      [cancel, yes].forEach((b) => b.setAttribute("aria-describedby", "del-q del-note"));
      row.append(cancel, yes);
      c.appendChild(row);
      cancel.focus({ preventScroll: true });   // Enter can never delete by accident
    }
  }
  function showLog() {
    openCard({
      dismissable: true,
      cls: "card--wide",
      build(c) {
        const head = el("div", "card__head");
        head.appendChild(el("h2", "card__title", "Round log"));
        const x = cardButton("✕", () => closeCard(true), true, "cbtn--x");
        x.setAttribute("aria-label", "Close");
        head.appendChild(x);
        c.appendChild(head);
        const pre = el("div", "roundlog__list");
        S.log.forEach((l) => {
          pre.appendChild(el("div", "roundlog__line",
            "Ep" + l.ep + " R" + l.rd + " | " + (l.signals.length ? l.signals.join(", ") : "no signals") + " | " +
            (l.choice === "stay" ? "Stay" : "Switch") + " | " + l.result + " " + money(l.amount)));
        });
        if (!S.log.length) pre.appendChild(el("div", "roundlog__line", "No rounds played."));
        c.appendChild(pre);
      },
    });
  }

  function startRun(ep) {
    clearSave();
    S.token++;
    S.busy = false;
    S.ep = ep; S.rd = 0; S.win = 0; S.total = 0; S.cash = 0; S.owned = [];
    S.streak = 0; S.chips = []; S.tStay = 0; S.tSwitch = 0; S.log = []; S.passed = ep - 1;
    S.champion = false;
    shopEl.textContent = "";
    dollyEl.classList.remove("pan-shop");
    showEpisodeIntro();
  }
  // Episode opening (about 3 s): lights come up, the host walks on beside a trophy with a price tag, the
  // display shows the target, the plinth sinks straight down at centre stage, the host goes to his mark.
  // A click or Enter skips it (after the 250 ms gate). Nothing here depends on the prize position.
  async function showEpisodeIntro() {
    S.phase = "intro";
    S.token++;
    const tok = S.token;
    gate(250);
    S.busy = false;
    closeCard();
    hideTip();
    newEpisodeCtx();
    S.rd = 0; S.win = 0; S.chips = []; S.tStay = 0; S.tSwitch = 0; S.round = null; S.epOk = false;
    resetSet();
    renderAll();
    setDark(true);
    setFx("off");
    const e = DATA.episodes[S.ep - 1];
    setCaption("Episode " + S.ep + " of 3. Host: " + DATA.hosts[e.host].name + ". Prize " + money(e.prize) + " a round. Target " + money(e.target) + ".");
    neutralFocus();
    const plinth = buildPlinth(money(e.prize));
    // the host starts off stage on the right
    hostEl.style.transition = "none";
    put(hostEl, 1420, HOST_FEET, 104, 168, 0);
    void hostEl.offsetWidth;
    hostEl.style.transition = "";
    const disp = $("display");
    disp.classList.remove("is-flip");
    void disp.offsetWidth;
    disp.classList.add("is-flip");
    try {
      await wait(150);
      setDark(false);
      setFx("");
      await wait(300);
      hostX = 800;
      hostEl.classList.add("walking");
      put(hostEl, hostX, HOST_FEET, 104, 168, 0);
      await wait(850);
      hostEl.classList.remove("walking");
      await wait(900);
      plinth.classList.add("is-sinking");
      hostEl.classList.add("walking");
      setHostPos(-1);
      await wait(750);
      hostEl.classList.remove("walking");
      if (tok === S.token) finishIntro();
    } catch (err) { if (err !== CANCEL) throw err; }
  }
  function finishIntro() { setDark(false); beginEpisode(); }
  function skipIntro() { if (S.phase !== "intro") return; S.token++; hostEl.classList.remove("walking"); finishIntro(); }
  function beginEpisode() {
    const e = DATA.episodes[S.ep - 1];
    S.rd = 0; S.win = 0; S.chips = []; S.tStay = 0; S.tSwitch = 0;
    S.sweetMap = makeSchedule(rng, e.sweets);
    nextRound();
  }
  function nextRound(resume) {
    if (!resume) S.rd++;
    S.token++;
    S.busy = false;
    hideTip();
    newEpisodeCtx();
    if (!resume) S.round = newRound(S.ctx, rng, { prize: forces.prize });
    const rdn = S.round;
    shopEl.textContent = "";
    dollyEl.classList.remove("pan-shop");
    resetSet();
    renderAll();
    if (S.ctx.star) {
      const st = addOverlay(rdn.star, "d-star sig", "", svg("0 0 100 100", STAR, "star-art"));
      st.appendChild(el("b", "", mult(DATA.goldMult)));
    }
    if (S.ctx.peep) {
      addOverlay(0, "d-peek", "", svg("0 0 40 40", '<circle cx="20" cy="20" r="17" fill="#1b0e22" stroke="#e8c26a" stroke-width="3"/><circle cx="20" cy="16" r="4" fill="#e8c26a"/><path d="M17 18 H23 L25 30 H15 Z" fill="#e8c26a"/>'));
    }
    S.phase = "pick";
    neutralFocus();
    setPickable(true);
    setCaption("Pick a door.");
    const hint = $("hint");
    hint.hidden = resume || !(S.rd === 1 && !hintUsed && S.passed === 0 && S.ep === 1);
    clearTimeout(hintTimer);
    if (!hint.hidden) hintTimer = setTimeout(() => { hint.hidden = true; hintUsed = true; }, 10000);
    neutralFocus();
    if (DEV) devRefresh();
    persist();
  }

  async function pickDoor(i) {
    if (S.phase !== "pick" || S.busy || i >= S.ctx.n) return;
    S.busy = true;
    S.phase = "opening";
    const tok = S.token;
    setPickable(false);
    hideTip();
    const ctx = S.ctx, rd = S.round;
    // Resolve everything first. Animation below only reads this public state.
    let sweet = S.sweetMap[S.rd] || 1;
    if (forces.sweet === "none") sweet = 1;
    else if (forces.sweet) sweet = Number(forces.sweet);
    resolvePick(ctx, rd, i, rng, { sweet, tease: forces.tease, sign: forces.sign });
    persist("decide");   // resolved state: a reload resumes at the decision with the same doors open
    try {
      doorEls[i].classList.add("is-pick");
      addOverlay(i, "d-mark sig", "");
      setCaption("Your pick is the " + DATA.doors[i].name + " door.");
      sfx.tick();
      await wait(350);
      if (rd.peek) await peekAnim(rd);
      else if (ctx.peep && i === 0) doorEls[0].querySelector(".d-peek").classList.add("is-off");
      setCaption(DATA.hosts[ctx.host].name.split(" ")[0] + " opens a door...");
      for (let k = 0; k < rd.opened.length; k++) {
        setHostPos(rd.opened[k], rd.pick);
        hostEl.classList.add("walking");
        await wait(750);
        hostEl.classList.remove("walking");
        sfx.creak();
        openDoor(rd.opened[k], "goat");
        await wait(1000);
      }
      enterDecide(rd);
      await wait(0);
    } catch (e) { if (e !== CANCEL) throw e; }
    if (tok === S.token) S.busy = false;
  }
  async function peekAnim(rd) {
    const p = doorEls[0].querySelector(".d-peek");
    setCaption("A look through the peephole... " + (rd.peek === "prize" ? "The prize is behind the Red door." : "A goat is behind the Red door."));
    p.textContent = "";
    p.appendChild(rd.peek === "prize" ? trophyArt() : goatArt());
    p.classList.add("is-peeking");
    await wait(1000);
    p.classList.remove("is-peeking");
    p.classList.add("is-peeked");
    updateDoorLabels();
    await wait(250);
  }
  function enterDecide(rd) {
    const ctx = S.ctx;
    const last = rd.opened[rd.opened.length - 1];
    setHostPos(last, rd.pick);
    const teasing = ctx.host === "celeste" && rd.tease;
    renderHost(teasing);
    hostEl.style.setProperty("--dir", doorCx(rd.pick, doorEls.length) > hostX ? 1 : -1);
    // v3: Celeste's tease is a "?" bubble plus her lean-in pose. No bubble at all otherwise.
    setBubble(teasing ? "?" : "", teasing);
    if (teasing) sfx.ding();
    if (rd.sweet > 1) addOverlay(rd.pick, "d-tag sig", mult(rd.sweet));
    if (rd.sign) {
      const slot = audEl.querySelector(".is-dot");
      if (slot) {
        const s = slot.querySelector(".dot-sign");
        s.textContent = "";
        s.appendChild(glyph(glyphOf(rd.sign)));
        slot.setAttribute("aria-label", "Cousin Dot. " + dotSignText(rd.sign));
        s.classList.add("is-up", "dot-sign--" + rd.sign);
      }
    }
    S.phase = "decide";
    setButtons(true);
    updateDoorLabels();
    const dotLine = rd.sign && ctx.dot ? " Cousin Dot holds up " + rd.sign.toUpperCase() + "." : "";
    setCaption((teasing ? "She leans in. " : "") + "Stay or Switch?", (teasing ? "She leans in. " : "") + "Stay or Switch?" + dotLine);
    // Do not focus or highlight either button: the choice must not be nudged.
    neutralFocus();
    refreshTip();
    persist();
  }

  function pushIn(doorIdx) {
    if (reducedMotion) return;
    const n = doorEls.length;
    const k = kOf(DOOR_Z);
    const lx = ORX + (doorCx(doorIdx, n) - ORX) / k;
    dollyEl.style.transformOrigin = lx.toFixed(0) + "px 330px";
    dollyEl.classList.add("push");
  }
  function toStagePoint(e) { const r = stageRectOf(e); return { x: (r.l + r.r) / 2, y: (r.t + r.b) / 2 }; }
  function fly(textOrNode, fromEl, win) {
    if (instant || S.fast || reducedMotion) return Promise.resolve();
    const a = toStagePoint(fromEl), b = toStagePoint($("display"));
    const f = el("div", "fly" + (win ? "" : " fly--coin"));
    if (typeof textOrNode === "string") f.textContent = textOrNode; else f.appendChild(textOrNode);
    f.style.left = a.x + "px"; f.style.top = a.y + "px";
    worldEl.appendChild(f);
    const anim = f.animate([
      { transform: "translate(-50%,-50%) scale(.6)", opacity: 0 },
      { transform: "translate(-50%,-90%) scale(1.2)", opacity: 1, offset: 0.25 },
      { transform: "translate(calc(-50% + " + (b.x - a.x) + "px), calc(-50% + " + (b.y - a.y) + "px)) scale(.6)", opacity: 0.9 },
    ], { duration: 900, easing: "ease-in" });
    return anim.finished.then(() => f.remove(), () => f.remove());
  }

  async function choose(choice) {
    if (S.phase !== "decide" || S.busy) return;
    S.busy = true;
    S.phase = "reveal";
    const tok = S.token;
    hideTip();
    setButtons(false);
    const ctx = S.ctx, rd = S.round;
    const res = payout(ctx, rd, choice, S.streak);
    const otherDoor = choice === "stay" ? rd.other : rd.pick;
    // The press is the commit point: the whole outcome goes into the snapshot now, as phase "next".
    // The live game applies the same values later, when the reveal reaches the result, so the display
    // and tally never show it early. A reload after this line resumes at the result.
    const would = rd.pick === rd.prize ? "stay" : "switch";
    const chip = { would, won: res.win, tease: ctx.host === "celeste" && rd.tease };
    const last = { choice, fin: res.fin, win: res.win, amount: res.amount };
    persist("next", {
      win: S.win + res.amount, total: S.total + res.amount, cash: S.cash + res.amount,
      streak: nextStreak(ctx, choice, res.win, S.streak),
      chips: S.chips.concat([chip]),
      tStay: S.tStay + (would === "stay" ? 1 : 0), tSwitch: S.tSwitch + (would === "switch" ? 1 : 0),
      log: S.log.concat([makeLog(rd, choice, res, S.streak)]), last,
    });
    try {
      if (choice === "switch") {
        doorEls[rd.pick].classList.remove("is-pick");
        const m = doorEls[rd.pick].querySelector(".d-mark");
        if (m) m.remove();
        const tag = doorEls[rd.pick].querySelector(".d-tag");
        if (tag) tag.remove();
        doorEls[rd.other].classList.add("is-pick");
        addOverlay(rd.other, "d-mark sig", "");
      }
      setBubble("", false);
      hostEl.classList.remove("is-leaning");
      renderHost(false);
      { const ds = audEl.querySelector(".dot-sign"); if (ds) ds.classList.add("is-down"); }
      setCaption("You chose " + (choice === "stay" ? "Stay" : "Switch") + ". Opening your door...");
      pushIn(res.fin);
      for (let k = 0; k < 3; k++) { sfx.tick(); await wait(200); }
      openDoor(res.fin, res.win ? "prize" : "goat");
      await wait(900);
      openDoor(otherDoor, res.win ? "goat" : "prize");
      await wait(500);
      // result: the state is updated now; only the display waits for the money to arrive
      if (res.win) sfx.ding(); else sfx.bleat();
      const gain = res.amount;
      S.win += gain; S.total += gain; S.cash += gain;
      if (would === "stay") S.tStay++; else S.tSwitch++;
      S.chips.push(chip);
      const prevStreak = S.streak;
      S.streak = nextStreak(ctx, choice, res.win, S.streak);
      logRound(rd, choice, res, prevStreak);
      renderTally(true);
      renderCharms();
      setCaption((res.win ? "You win " + money(res.amount) + ". " : "A goat. ") + (would === "stay" ? "Stay would have won." : "Switch would have won."));
      S.phase = "next";
      S.last = last;
      S.busy = false;
      S.nextAt = performance.now();
      neutralFocus();
      if (gain > 0) {
        const fromEl = doorEls[res.fin];
        let node = (res.win ? "+" : "+") + money(gain);
        if (!res.win) { node = el("span", "", "+" + money(gain)); node.appendChild(coinArt()); }
        await fly(node, fromEl, res.win);
        if (tok !== S.token) throw CANCEL;   // the player moved on (or deleted the save) during the flight
      }
      renderDisplay();
      refreshTip();
      await wait(gain > 0 ? 700 : 1500);
      setCaption("Click or press Enter to continue.");
      if (S.phase === "next") setGo(true);
    } catch (e) { if (e !== CANCEL) throw e; }
    if (tok === S.token) S.busy = false;
  }
  function logRound(rd, choice, res, streakBefore) { S.log.push(makeLog(rd, choice, res, streakBefore)); }
  function makeLog(rd, choice, res, streakBefore) {
    const sig = [];
    if (S.ctx.host === "celeste") sig.push(rd.tease ? "tease" : "no tease");
    if (rd.sweet > 1) sig.push("sweetener " + mult(rd.sweet));
    if (rd.sign) sig.push("sign " + rd.sign.toUpperCase());
    if (rd.peek) sig.push("peek: " + (rd.peek === "prize" ? "prize" : rd.peek === "goat-open" ? "goat, Red opened" : "goat, Red shut"));
    if (S.ctx.star) sig.push("star " + (rd.star === rd.pick ? "on your door" : rd.star === rd.other ? "on other door" : "opened"));
    if (S.ctx.hot && streakBefore > 0) sig.push("streak " + mult(DATA.streakMult[streakBefore]));
    if (S.ctx.n === 4) sig.push("4 doors");
    return { ep: S.ep, rd: S.rd, signals: sig, choice, result: res.win ? "won" : "goat", amount: res.amount };
  }

  function afterRound() {
    if (S.phase !== "next" || performance.now() - S.nextAt < 250) return;
    if (S.rd >= DATA.rounds) { showEnding(); return; }
    nextRound();
  }

  // Episode ending: the doors close and the display holds the result. Passed: green digits, chasing bulbs,
  // "Renewed!". Missed: red digits, the bulbs go out one by one, "Cancelled". Then the play lamp.
  async function showEnding(resume) {
    S.phase = "ending";
    S.token++;
    const tok = S.token;
    gate(700);
    hideTip();
    setButtons(false);
    setBubble("", false);
    setGo(false);
    const e = DATA.episodes[S.ep - 1];
    const ok = S.win >= e.target;
    S.epOk = ok;
    renderSign();
    renderDisplay();
    doorEls.forEach((b) => {
      b.classList.remove("is-open", "is-pick", "is-aim");
      b.querySelectorAll(".d-mark, .d-tag").forEach((x) => x.remove());
    });
    updateDoorLabels();
    hostEl.classList.remove("is-leaning");
    dollyEl.classList.remove("push");
    renderHost(false);
    setFx(ok ? "chase" : "out");
    if (!resume) {
      if (ok) sfx.ding(); else sfx.bleat();
      wordFloat(ok ? "Renewed!" : "Cancelled", 640, 270, ok ? "word--ok" : "word--miss");
    }
    setCaption((ok ? "Renewed! " : "Cancelled. ") + "You won " + money(S.win) + " of the " + money(e.target) + " target. Switch would have won " + S.tSwitch + " of " + DATA.rounds + ", Stay " + S.tStay + ". Press Enter to continue.");
    neutralFocus();
    persist();
    if (resume) { setGo(true); return; }
    try {
      await wait(1700);
      if (tok === S.token) setGo(true);
    } catch (err) { if (err !== CANCEL) throw err; }
  }
  function afterEnding() {
    if (S.phase !== "ending") return;
    setGo(false);
    if (!S.epOk) { endRun(false); return; }
    S.passed = S.ep;
    if (S.ep >= 3) endRun(true); else showShop();
  }

  // ---------------------------------------------------------------- shop: the backstage prop table
  let offerEls = [], posterEl = null, exitEl = null;
  function showShop(resume) {
    S.phase = "shop";
    S.shopAt = performance.now();
    S.token++;
    hideTip();
    setButtons(false);
    setBubble("", false);
    setGo(false);
    setFx("");
    worldEl.querySelectorAll(".word").forEach((w) => w.remove());
    if (!resume) {
      const left = CHARM_IDS.filter((id) => S.owned.indexOf(id) < 0);
      S.offer = shuffled(left, rng).slice(0, 3).map((id) => ({ id, bought: false }));
    }
    buildShop();
    dollyEl.classList.add("pan-shop");
    renderAll();
    setCaption("Click a charm to buy it, or the stage door to leave.");
    neutralFocus();
    persist();
  }
  function buildShop() {
    shopEl.textContent = "";
    offerEls = [];
    // wall poster for the next episode
    const e = DATA.episodes[S.ep];
    const h = DATA.hosts[e.host];
    posterEl = el("button", "poster");
    posterEl.type = "button";
    put(posterEl, 190, 400, 230, 310, -260, X0);
    posterEl.style.transform = "translateZ(-260px)";
    // v3: host portrait, trophy and prize, bullseye and target, three episode bulbs. Words live in the tooltip.
    const art = el("span", "poster__art");
    art.appendChild(hostArt(e.host));
    posterEl.appendChild(art);
    const row1 = el("span", "poster__row");
    row1.appendChild(trophyArt()); row1.lastChild.setAttribute("class", "poster__ico");
    row1.appendChild(el("span", "poster__amt", money(e.prize)));
    const row2 = el("span", "poster__row");
    row2.appendChild(svg("0 0 100 100", BULLSEYE, "poster__ico"));
    row2.appendChild(el("span", "poster__amt", money(e.target)));
    const bulbs = el("span", "poster__bulbs");
    for (let k = 1; k <= 3; k++) bulbs.appendChild(el("i", k <= S.ep ? "on" : k === S.ep + 1 ? "now" : ""));
    posterEl.append(row1, row2, bulbs);
    reg(posterEl, () => [h.name, h.rule, "Episode " + (S.ep + 1) + " of 3: " + money(e.prize) + " a round, target " + money(e.target) + "."], "Poster for the next episode: " + h.name + ", episode " + (S.ep + 1) + ", " + money(e.prize) + " a round, target " + money(e.target));
    shopEl.appendChild(posterEl);
    // the table
    const top = el("div", "table-top"); put(top, 640, 440, 760, 70, -60, X0); top.style.transform = "translateZ(-60px)";
    const front = el("div", "table-front"); put(front, 640, 530, 780, 92, -30, X0); front.style.transform = "translateZ(-30px)";
    shopEl.append(top, front);
    // offers
    S.offer.forEach((o, i) => {
      const d = DATA.charms[o.id];
      const b = el("button", "offer");
      b.type = "button";
      put(b, 420 + i * 220, 440, 150, 210, -60, X0);
      b.style.transform = "translateZ(-60px)";
      b.appendChild(el("span", "offer__key", String(i + 1)));
      const obj = el("span", "offer__obj"); obj.appendChild(charmObj(o.id)); b.appendChild(obj);
      b.appendChild(el("span", "offer__stand"));
      b.appendChild(el("span", "offer__tag"));
      b.addEventListener("click", () => buy(i));
      reg(b, () => {
        const afford = S.cash >= d.price;
        return [d.name, d.text, o.bought ? "Bought." : afford ? "Click to buy for " + money(d.price) + "." : "Need " + money(d.price - S.cash) + " more."];
      });
      shopEl.appendChild(b);
      offerEls.push(b);
    });
    refreshOffers();
    // ON AIR exit
    exitEl = el("button", "exit");
    exitEl.type = "button";
    put(exitEl, 1120, 470, 150, 290, DOOR_Z, X0);
    exitEl.style.transform = "translateZ(" + DOOR_Z + "px)";
    exitEl.appendChild(el("span", "exit__lamp"));
    const exDoor = el("span", "exit__door");
    exDoor.appendChild(glyph("go", "exit__go"));
    exitEl.appendChild(exDoor);
    reg(exitEl, () => ["Stage door", "Leave the shop and start episode " + (S.ep + 1) + "."], "Leave the shop (stage door, red lamp)");
    exitEl.addEventListener("click", leaveShop);
    shopEl.appendChild(exitEl);
  }
  function refreshOffers() {
    S.offer.forEach((o, i) => {
      const d = DATA.charms[o.id], b = offerEls[i];
      const afford = S.cash >= d.price;
      b.classList.toggle("is-poor", !o.bought && !afford);
      b.classList.toggle("is-gone", o.bought);
      // v3: the price only. Unaffordable = dimmed object and a dim red tag; sold = empty stand (tag gone).
      b.querySelector(".offer__tag").textContent = o.bought ? "" : money(d.price);
      b.setAttribute("aria-label", d.name + ", " + (o.bought ? "bought" : afford ? "price " + money(d.price) + ", key " + (i + 1) : "need " + money(d.price - S.cash) + " more"));
      b.setAttribute("aria-disabled", String(o.bought || !afford));
    });
  }
  function buy(i) {
    if (S.phase !== "shop") return;
    const o = S.offer[i];
    if (!o || o.bought) return;
    const d = DATA.charms[o.id];
    if (S.cash < d.price) return;
    S.cash -= d.price;
    o.bought = true;
    S.owned.push(o.id);
    sfx.ding();
    renderCharms(o.id);
    renderDisplay();
    refreshOffers();
    refreshTip();
    persist();
    fly("−" + money(d.price), offerEls[i], true);
  }
  function leaveShop() {
    if (S.phase !== "shop" || performance.now() - (S.shopAt || 0) < 1200) return;
    hideTip();
    S.ep++;
    showEpisodeIntro();
    dollyEl.classList.remove("pan-shop");
  }

  function endRun(champion) {
    S.phase = "end";
    S.token++;
    clearSave();
    const prev = loadBest();
    const cur = { episodes: S.passed, total: S.total };
    let newBest = false;
    const empty = cur.episodes === 0 && cur.total === 0;
    if (!DEV && !empty && (!prev || cur.episodes > prev.episodes || (cur.episodes === prev.episodes && cur.total > prev.total))) { saveBest(cur); newBest = true; }
    S.best = loadBest();
    S.champion = champion;
    gate(700);
    hideTip();
    setButtons(false);
    setBubble("", false);
    setGo(false);
    setEndUi(true);
    renderAll();
    const b = $("best");
    if (S.best) {
      b.hidden = false;
      b.textContent = "";
      b.appendChild(svg("0 0 100 100", STAR, "best__star"));
      b.appendChild(el("span", "best__amt", money(S.best.total)));
      b.setAttribute("aria-label", "Best run: " + bestText(S.best));
    } else b.hidden = true;
    if (champion) {
      setDark(false);
      setFx("gold");
      const p = buildPlinth("");
      p.classList.add("is-rising");
      confetti();
      sfx.ding();
      worldEl.querySelectorAll(".word").forEach((w) => w.remove()); // the ending's "Renewed!" would overlap
      wordFloat("Champion!", 640, 270, "word--ok");
    } else {
      setDark(true);
      setFx("off");
    }
    if (newBest) wordFloat("Best!", 640, 590, "word--best");
    setCaption((champion ? "Champion! Three episodes, three targets. " : "The show is cancelled after episode " + S.ep + ". ") +
      "Total winnings " + money(S.total) + ". " + (S.best ? (newBest ? "New best. " : "Best: ") + bestText(S.best) + ". " : "") +
      "Press Enter to play again, or use the round log button.");
    neutralFocus();
  }

  // ---------------------------------------------------------------- resume a saved run
  // Rebuilds the scene from public state only, with no opening and no animation (no-anim for a moment).
  function restorePicked() {
    const ctx = S.ctx, rd = S.round, i = rd.pick;
    setPickable(false);
    S.phase = "opening";
    doorEls[i].classList.add("is-pick");
    addOverlay(i, "d-mark sig", "");
    if (rd.peek) {
      const p = doorEls[0].querySelector(".d-peek");
      p.textContent = "";
      p.appendChild(rd.peek === "prize" ? trophyArt() : goatArt());
      p.classList.add("is-peeked");
    } else if (ctx.peep && i === 0) doorEls[0].querySelector(".d-peek").classList.add("is-off");
    rd.opened.forEach((k) => openDoor(k, "goat"));
    updateDoorLabels();
    enterDecide(rd);
  }
  function restoreRevealed() {
    restorePicked();
    const rd = S.round, L = S.last;
    setButtons(false);
    setBubble("", false);
    hostEl.classList.remove("is-leaning");
    renderHost(false);
    { const ds = audEl.querySelector(".dot-sign"); if (ds) ds.classList.add("is-down"); }
    if (L.choice === "switch") {
      doorEls[rd.pick].classList.remove("is-pick");
      doorEls[rd.pick].querySelectorAll(".d-mark, .d-tag").forEach((x) => x.remove());
      doorEls[rd.other].classList.add("is-pick");
      addOverlay(rd.other, "d-mark sig", "");
    }
    openDoor(L.fin, L.win ? "prize" : "goat");
    openDoor(L.choice === "stay" ? rd.other : rd.pick, L.win ? "goat" : "prize");
    S.phase = "next";
    S.nextAt = performance.now() + 450;   // resumed result: Continue is ignored for 700 ms in total
    renderTally();
    renderDisplay();
    renderCharms();
    setCaption((L.win ? "You win " + money(L.amount) + ". " : "A goat. ") + "Click or press Enter to continue.");
    setGo(true);
    neutralFocus();
  }
  function continueRun() {
    const s = S.save;
    S.save = null;
    if (!s) { startRun(1); return; }
    S.token++;
    rng.set(s.rng);
    S.ep = s.ep; S.rd = s.rd; S.win = s.win; S.total = s.total; S.cash = s.cash; S.owned = s.owned.slice();
    S.streak = s.streak; S.sweetMap = s.sweetMap; S.chips = s.chips; S.tStay = s.tStay; S.tSwitch = s.tSwitch;
    S.log = s.log; S.offer = s.offer || []; S.passed = s.passed; S.last = s.last || null; S.round = s.round || null;
    S.epOk = false; S.champion = false; S.busy = false;
    hintUsed = true;
    S.restoring = true;
    S.phase = "opening";   // leave "title" so the HUD renders as in play
    stageEl.classList.add("no-anim");
    try {
      closeCard(); hideTip();
      setDark(false);
      shopEl.textContent = "";
      dollyEl.classList.remove("pan-shop");
      newEpisodeCtx();
      if (s.phase === "pick") nextRound(true);
      else if (s.phase === "decide") { nextRound(true); restorePicked(); }
      else if (s.phase === "next") { nextRound(true); restoreRevealed(); }
      else if (s.phase === "ending") { resetSet(); renderAll(); showEnding(true); }
      else { resetSet(); renderAll(); showShop(true); }
    } catch (e) {
      S.restoring = false;
      stageEl.classList.remove("no-anim");
      clearSave();
      showTitle();
      return;
    }
    S.restoring = false;
    requestAnimationFrame(() => requestAnimationFrame(() => stageEl.classList.remove("no-anim")));
    persist();
  }

  // ---------------------------------------------------------------- input
  $("btn-stay").addEventListener("click", () => choose("stay"));
  $("btn-switch").addEventListener("click", () => choose("switch"));
  $("btn-help").addEventListener("click", showHelp);
  $("btn-again").addEventListener("click", () => { if ((S.phase === "end" || (S.phase === "title" && S.save)) && performance.now() - S.gateAt >= S.gateMs) startRun(1); });
  $("btn-log").addEventListener("click", () => { if (S.phase === "end") showLog(); });
  $("btn-settings").addEventListener("click", showSettings);
  // Click anywhere on the stage to continue: title, episode opening and ending, after a reveal.
  // (The run end continues only with the play-again button or Enter.)
  stageEl.addEventListener("click", (e) => {
    if (!(S.phase === "next" || S.phase === "title" || S.phase === "intro" || S.phase === "ending") || card || !e.target.isConnected || (e.target.closest && e.target.closest("#overlay"))) return;
    if (e.target.closest && e.target.closest("#menu, #podium .pcharm, #display, #roundSign, #marquee, .tally, .host, .is-dot, .endbtn")) return;
    advance();
  });

  // A held Enter or Space must never auto-repeat into a click (it would skip cards and rounds).
  document.addEventListener("keydown", (e) => {
    if (e.repeat && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || tag === "SUMMARY") return;
    if (!$("pcnote").hidden) return;
    if (card) {
      if (e.key === "Escape") {
        if (card.esc && card.esc()) { e.preventDefault(); return; }   // e.g. close the delete confirmation first
        if (card.dismissable) { closeCard(true); e.preventDefault(); }
      }
      return;
    }
    const k = e.key;
    if (k === "Escape") { if (!tipEl.hidden) { hideTip(); e.preventDefault(); } return; }
    if (k === "Tab") {
      if (e.target && e.target.closest && e.target.closest("#dev")) return;
      const list = listTargets();
      const idx = list.indexOf(document.activeElement);
      let next = null;
      if (idx < 0) next = e.shiftKey ? (document.activeElement && document.activeElement.closest && document.activeElement.closest(".lab-chip") ? null : list[list.length - 1]) : list[0];
      else next = list[idx + (e.shiftKey ? -1 : 1)];
      if (next) { e.preventDefault(); next.focus({ preventScroll: true }); }
      return;
    }
    if (e.target.closest && e.target.closest(".lab-chip, #dev")) return;
    if (k === "i" || k === "I") { stepTip(e.shiftKey ? -1 : 1); e.preventDefault(); return; }
    if (k === "h" || k === "H" || k === "?") { showHelp(); e.preventDefault(); return; }
    if (S.phase === "pick" && /^[1-4]$/.test(k)) { pickDoor(Number(k) - 1); e.preventDefault(); return; }
    if (S.phase === "decide") {
      if (k === "ArrowLeft" || k === "a" || k === "A") { choose("stay"); e.preventDefault(); }
      else if (k === "ArrowRight" || k === "d" || k === "D") { choose("switch"); e.preventDefault(); }
      return;
    }
    if (S.phase === "shop") {
      if (/^[1-3]$/.test(k)) { buy(Number(k) - 1); e.preventDefault(); }
      else if (k === "l" || k === "L" || (k === "Enter" && tag !== "BUTTON")) { leaveShop(); e.preventDefault(); }
      return;
    }
    if ((k === "Enter" || k === " ") && (S.phase === "next" || S.phase === "title" || S.phase === "intro" || S.phase === "ending" || S.phase === "end") &&
        !(e.target.closest && e.target.closest(".door, .pbtn, #menu, #marquee, #best, #display, #roundSign"))) { advance(); e.preventDefault(); }
  });
  // ---------------------------------------------------------------- dev panel (?dev)
  let devRefresh = function () {};
  if (DEV) {
    const dev = $("dev");
    const box = el("details", "dev");
    box.open = false;
    box.appendChild(el("summary", "", "Dev panel"));
    const body = el("div", "dev__body");
    box.appendChild(body);
    dev.appendChild(box);
    const row = (label, ...kids) => {
      const r = el("div", "dev__row");
      r.appendChild(el("span", "dev__lbl", label));
      kids.forEach((k) => r.appendChild(k));
      body.appendChild(r);
      return r;
    };
    const btn = (t, fn) => { const b = el("button", "dev__btn", t); b.type = "button"; b.addEventListener("click", fn); return b; };
    const sel = (opts, onChange) => {
      const s = document.createElement("select");
      opts.forEach(([v, t]) => { const o = el("option", "", t); o.value = v; s.appendChild(o); });
      s.addEventListener("change", () => onChange(s.value));
      return s;
    };
    row("Jump to episode", btn("Ep 1", () => { closeCard(); startRun(1); }), btn("Ep 2", () => { closeCard(); startRun(2); }), btn("Ep 3", () => { closeCard(); startRun(3); }));
    row("Round log", btn("Open", () => { if (!card) showLog(); }));
    row("Cash", btn("+$100", () => { S.cash += 100; if (S.phase === "shop") { renderDisplay(); refreshOffers(); } }), el("span", "dev__val", ""));
    const grant = el("span", "dev__checks");
    CHARM_IDS.forEach((id) => {
      const l = el("label", "dev__chk");
      const c = document.createElement("input");
      c.type = "checkbox";
      c.addEventListener("change", () => {
        const idx = S.owned.indexOf(id);
        if (c.checked && idx < 0) S.owned.push(id);
        if (!c.checked && idx >= 0) S.owned.splice(idx, 1);
        renderCharms(); renderAudience();
      });
      l.appendChild(c);
      l.appendChild(document.createTextNode(" " + DATA.charms[id].name));
      grant.appendChild(l);
    });
    row("Grant charms (next round)", grant);
    row("Force prize door", sel([["", "auto"], ["0", "Red"], ["1", "Gold"], ["2", "Teal"], ["3", "Violet"]], (v) => { forces.prize = v === "" ? null : Number(v); }));
    row("Force sweetener", sel([["", "auto"], ["none", "none"], ["1.5", "×1.5"], ["4", "×4"]], (v) => { forces.sweet = v; }));
    row("Force tease", sel([["", "auto"], ["on", "tease"], ["off", "no tease"]], (v) => { forces.tease = v; }));
    row("Force Dot's sign", sel([["", "auto"], ["stay", "STAY"], ["switch", "SWITCH"], ["none", "none"]], (v) => { forces.sign = v; }));
    const fast = document.createElement("input");
    fast.type = "checkbox";
    fast.addEventListener("change", () => { S.fast = fast.checked; });
    const fl = el("label", "dev__chk");
    fl.append(fast, document.createTextNode(" Fast animations"));
    row("Speed", fl);

    const simHost = sel([["buddy", "Buddy"], ["celeste", "Celeste"]], () => {});
    const simN = document.createElement("input");
    simN.type = "number"; simN.value = "3000"; simN.min = "100"; simN.className = "dev__num";
    const simSeed = document.createElement("input");
    simSeed.type = "number"; simSeed.value = "1"; simSeed.className = "dev__num";
    const simChecks = el("span", "dev__checks");
    const simBoxes = {};
    CHARM_IDS.forEach((id) => {
      const l = el("label", "dev__chk");
      const c = document.createElement("input");
      c.type = "checkbox";
      simBoxes[id] = c;
      l.appendChild(c);
      l.appendChild(document.createTextNode(" " + DATA.charms[id].name));
      simChecks.appendChild(l);
    });
    const out = el("div", "dev__out");
    row("Simulate: host", simHost, el("span", "dev__lbl", "rounds"), simN, el("span", "dev__lbl", "seed"), simSeed);
    row("Simulate: charms", simChecks);
    row("", btn("Run simulation", () => {
      const charms = CHARM_IDS.filter((id) => simBoxes[id].checked);
      const rows = simulate(simHost.value, charms, Number(simN.value) || 3000, Number(simSeed.value) || 1);
      out.textContent = "";
      const t = document.createElement("table");
      t.className = "dev__table";
      const h = t.createTHead().insertRow();
      ["bucket", "n", "Stay win %", "Switch win %", "Stay avg pay (xP)", "Switch avg pay (xP)"].forEach((x) => h.appendChild(el("th", "", x)));
      const tb = t.createTBody();
      rows.forEach((r) => {
        const tr = tb.insertRow();
        [r.label, r.n, r.stay.toFixed(1), r.sw.toFixed(1), r.stayPay.toFixed(2), r.swPay.toFixed(2)].forEach((x) => tr.insertCell().textContent = String(x));
      });
      out.appendChild(t);
    }));
    body.appendChild(out);
    devRefresh = function () {
      CHARM_IDS.forEach((id, i) => { grant.children[i].firstChild.checked = S.owned.indexOf(id) >= 0; });
    };
    window.labDev = { simulate, DATA, state: S, forces };
  }

  // ---------------------------------------------------------------- thumbnail scene
  // Episode 2, round 5/8, Buddy hosting. Gold door picked with a x4 tag, Teal opened by the host, Red shut.
  // Fixed state, no randomness, no tooltip, no animation in flight.
  function thumbnailScene() {
    instant = true;
    stageEl.classList.add("no-anim");
    S.token++;
    closeCard();
    hideTip();
    $("hint").hidden = true;
    S.ep = 2; S.rd = 5; S.win = 60; S.total = 70; S.cash = 20; S.owned = ["hotstreak", "pettingzoo"];
    S.streak = 1; S.passed = 1;
    S.chips = [
      { would: "switch", won: true }, { would: "stay", won: false }, { would: "switch", won: true }, { would: "switch", won: false },
    ];
    S.tStay = 1; S.tSwitch = 3;
    newEpisodeCtx();
    S.phase = "opening";
    S.best = null;
    S.round = { prize: 0, star: -1, pick: 1, opened: [2], other: 0, tease: false, sign: null, peek: null, sweet: 4 };
    resetSet();
    renderAll();
    doorEls[1].classList.add("is-pick");
    addOverlay(1, "d-mark sig", "");
    openDoor(2, "goat");
    enterDecide(S.round);
    S.busy = false;
    instant = false;
  }
  window.labCapture = {
    async prepare() {
      thumbnailScene();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      stageEl.blur();
    },
  };

  // ---------------------------------------------------------------- boot
  fit();
  resetSet();
  renderAll();
  if (params.get("capture") === null) showTitle();
})();
