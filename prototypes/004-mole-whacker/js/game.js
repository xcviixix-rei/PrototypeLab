'use strict';
/* =====================================================================
   GAME CORE — run state, stats, rounds, whacking, scoring
   ===================================================================== */

/* ---------- seeded random generator ----------
   Every gameplay roll (shops, buffs, capsules, events, bounties, crits, spawns) goes through rng().
   Its state is saved with the run (see SAVE below), so reloading can't reroll an outcome.
   ?seed=123 in the address fixes the seed (handy for testing). Sound effects still use Math.random. */
const SEED_PARAM = new URLSearchParams(location.search).get('seed');
let RNG_STATE = (SEED_PARAM !== null && SEED_PARAM !== '' ? Number(SEED_PARAM) || 1 : Math.random() * 4294967296) >>> 0; // the only Math.random in the game rules: the seed
function rng() { // mulberry32
  RNG_STATE = (RNG_STATE + 0x6D2B79F5) >>> 0;
  let t = RNG_STATE;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const rand = (a, b) => a + rng() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(rng() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = n => Math.round(n).toLocaleString('en-US');
const escAttr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const tip = html => `data-tip="${escAttr(html)}"`;
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function weightedPick(items, wf) {
  let tot = 0; for (const it of items) tot += Math.max(0, wf(it));
  let r = rng() * tot;
  for (const it of items) { r -= Math.max(0, wf(it)); if (r <= 0) return it; }
  return items[items.length - 1];
}
const RELIC_BY_ID = Object.fromEntries(RELICS.map(r => [r.id, r]));
const BUFF_BY_ID = Object.fromEntries(BUFFS.map(b => [b.id, b]));
const CONS_BY_ID = Object.fromEntries(CONSUMABLES.map(c => [c.id, c]));
const SKILL_BY_ID = Object.fromEntries(SKILLS.map(s => [s.id, s]));

/* =====================================================================
   SAVE — the Prototype Lab save helper (templates/prototype-template/main.js):
   one localStorage key holding { v, savedAt, state }, written at stable points
   and when the tab is hidden, never in ?capture mode. Nothing leaves the device.
   state = { meta, run, rng }
     meta  Stars, Skill Tree, settings, achievements, Collection (written whenever it changes)
     run   the run as of its last checkpoint (match intro, Prize Counter, buff pick, event),
           or null. A round in progress is never saved half-way: reloading replays it.
     rng   the random generator's state at that checkpoint
   Bump SAVE_VERSION when the shape of `state` changes; older saves are then dropped.
   ===================================================================== */
const STORAGE_PREFIX = 'prototype-lab:004-mole-whacker:';
const SAVE_KEY = STORAGE_PREFIX + 'save-v1';
const SAVE_VERSION = 1;
const SAVE_ENABLED = !new URLSearchParams(location.search).has('capture');
const save = {
  load() {
    if (!SAVE_ENABLED) return null;
    try {
      const data = JSON.parse(localStorage.getItem(SAVE_KEY));
      return data && data.v === SAVE_VERSION ? data.state : null;
    } catch {
      return null; // missing, unreadable or blocked storage: start fresh
    }
  },
  write(snapshot) {
    if (!SAVE_ENABLED) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION, savedAt: Date.now(), state: snapshot }));
    } catch {
      // private mode or full storage: keep playing without saving
    }
  },
  clear() {
    if (!SAVE_ENABLED) return;
    try { localStorage.removeItem(SAVE_KEY); } catch {}
  },
};

function defaultMeta() {
  return {
    stars: 0, skills: { root: 1 },
    stats: { runs: 0, wins: 0, bestMatch: 0, bestScore: 0, starsEarned: 0, kills: 0, goldenKills: 0, bounties: 0, events: 0, fusionsMade: 0, bestCombo: 0, bestRound: 0 },
    muted: false, volume: 0.5, musicVol: 0.4, shake: true, hitstop: true,
    maxHeat: 0, hammerHeat: {},          // Arcade Heat unlocked / best Heat won per hammer
    ach: {}, fusions: {},                // achievements earned, fusions discovered
    seen: { r: {}, c: {}, b: {}, m: {} }, // Collection: relics, consumables, buffs, moles seen
    history: [],                         // last runs (Collection > Stats)
    tips: true, hints: {},               // coach tips already shown
    challenges: {},                      // challenges beaten
  };
}
const SAVED = save.load();
function loadMeta() {
  const m = SAVED && SAVED.meta, d = defaultMeta();
  if (!m || typeof m !== 'object') return d;
  return { ...d, ...m, skills: { ...d.skills, ...(m.skills || {}) }, stats: { ...d.stats, ...(m.stats || {}) }, seen: { ...d.seen, ...(m.seen || {}) } };
}
let META = loadMeta();
let RUN_SNAPSHOT = (SAVED && SAVED.run) || null;          // the run as of its last checkpoint
if (SAVED && Number.isFinite(SAVED.rng)) RNG_STATE = SAVED.rng >>> 0;
let RNG_COMMIT = RNG_STATE;                                // generator state at that checkpoint
let SIM_RUNNING = false; // the balance sim sets this: no saves, no achievements

function autosave() {
  if (SIM_RUNNING) return;
  save.write({ meta: META, run: RUN_SNAPSHOT, rng: RNG_COMMIT });
}
function saveMeta() { autosave(); }
// Also save when the tab is hidden or closed.
addEventListener('pagehide', autosave);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') autosave(); });

SFX.setMuted(!!META.muted);
SFX.setVolume(META.volume);
SFX.setMusicVolume(META.musicVol);
function markSeen(kind, id) { if (!SIM_RUNNING && META.seen[kind]) META.seen[kind][id] = 1; }
const SHOP_RELICS = RELICS.filter(r => r.rarity !== 'fused');
function challenge() { return RUN && RUN.challenge ? CHALLENGES.find(c => c.id === RUN.challenge) || null : null; }

/* ---------- coach tips: one-time hints the first time something happens ---------- */
const COACH_Q = [];
function hint(id) {
  if (SIM_RUNNING || META.tips === false || !HINTS[id] || META.hints[id]) return;
  META.hints[id] = 1; saveMeta();
  if (!COACH_Q.length) { COACH_Q.push(id); showCoach(); return; }
  // tips are about what is happening now: a newer tip replaces any waiting one and cuts the current one short
  COACH_Q.splice(1, COACH_Q.length, id);
  const el = $('#coach'); if (el) { clearTimeout(el._t); el._t = setTimeout(nextCoach, 2500); }
}
function showCoach() {
  const id = COACH_Q[0]; if (!id) return;
  let el = $('#coach');
  if (!el) { el = document.createElement('div'); el.id = 'coach'; $('#stage').appendChild(el); }
  el.innerHTML = `<div class="coach-ico">💡</div><div class="coach-txt">${HINTS[id]}</div><button class="coach-x" title="Got it">✕</button>`;
  el.className = ''; void el.offsetWidth; el.className = 'show';
  clearTimeout(el._t);
  el._t = setTimeout(nextCoach, 7000);
}
function nextCoach() {
  const el = $('#coach');
  COACH_Q.shift();
  if (COACH_Q.length) showCoach(); else if (el) el.className = '';
}

/* ---------- run checkpoints (match intro, Prize Counter, buff pick, event) ---------- */
function saveRun(screen) {
  if (!RUN || SIM_RUNNING || RUN.over) return;
  RUN.screen = screen;
  RUN_SNAPSHOT = JSON.parse(JSON.stringify(RUN, (k, v) => (k === 'S' ? undefined : v)));
  RNG_COMMIT = RNG_STATE;
  autosave();
}
function clearRunSave() { if (SIM_RUNNING) return; RUN_SNAPSHOT = null; RNG_COMMIT = RNG_STATE; autosave(); }
function peekRunSave() { return RUN_SNAPSHOT ? JSON.parse(JSON.stringify(RUN_SNAPSHOT)) : null; }
function skillLevel(id) { return META.skills[id] || 0; }
function hammerUnlocked(id) { const h = HAMMERS[id]; return !h.unlock || skillLevel(h.unlock) > 0; }
// Content that a Skill Tree node adds to the Prize Counter
function relicUnlocked(r) { return !r.lock || skillLevel(r.lock) > 0; }
function consumablePool() { return CONSUMABLES.filter(c => !c.lock || skillLevel(c.lock) > 0); }

/* ---------- run state ---------- */
let RUN = null;     // whole run
let R = null;       // current round
let PAUSED = false;
let SCALE = 1;
const MOUSE = { x: 0, y: 0, overBoard: false };

// Area = the "zone" of the arcade the match is in. Shown instead of a match count.
function areaIdx(idx = RUN.matchIdx) { return MATCHES[idx] ? MATCHES[idx].area : AREA_NAMES.length - 1; }
function areaName(ai = areaIdx()) { return AREA_NAMES[Math.min(ai, AREA_NAMES.length - 1)]; }
function isBossMatch(idx = RUN.matchIdx) {
  if (MATCHES[idx]) return !!MATCHES[idx].boss;
  return (idx - MATCHES.length) % TUNING.endlessBossEvery === TUNING.endlessBossEvery - 1;
}
function isFinalMatch(idx = RUN.matchIdx) { return idx === MATCHES.length - 1; }
function heatOn(n) { return !!RUN && (RUN.heat || 0) >= n; }
function matchTarget(idx) {
  let t;
  if (MATCHES[idx]) t = MATCHES[idx].target;
  else t = Math.round(MATCHES[MATCHES.length - 1].target * Math.pow(TUNING.endlessGrowth, idx - MATCHES.length + 1) / 100) * 100;
  if (RUN && RUN.heat) t *= Math.pow(TUNING.heatTargetMult, RUN.heat); // every Heat level
  const ch = challenge(); if (ch && ch.targetMult) t *= ch.targetMult;
  if (heatOn(7) && isBossMatch(idx)) t *= 1.25;   // Heat 7: Boss Rush
  return Math.round(t / 50) * 50;
}
function roundPar() { return Math.ceil(RUN.target / RUN.S.rounds / 5) * 5; }
function has(id) { return !!RUN && RUN.relics.some(r => r.id === id); }
function relicDefs() { return RUN.relics.map(r => [r, RELIC_BY_ID[r.id]]); }

function baseStats() {
  return {
    damage: 1, flat: 0, xmult: 1, addMult: 0, crit: 0, critMult: TUNING.critMult,
    rounds: TUNING.baseRounds, upTime: 1, spawnRate: 1,
    // stamina
    stamina: TUNING.baseStamina, staminaPct: 1, drain: TUNING.staminaDrain, whiffCost: TUNING.whiffCost, escapeCost: TUNING.escapeCost,
    bombStamina: TUNING.bombStamina, escapeShields: 0, secondWind: 0, freeSwing: 0, staminaPerTier: 0, proteinShake: false, overdrive: 0,
    comboStep: TUNING.comboStep, comboCap: TUNING.comboCap, comboGain: 1, startCombo: 0, comboFloor: 0,
    whiffShields: 0, whiffHalves: false, relicSlots: TUNING.relicSlots, consSlots: TUNING.consumableSlots,
    interestCap: TUNING.interestCap, interestPer: TUNING.interestPer, ticketBonus: 0, discount: 0, rerollDiscount: 0,
    freeRerolls: 0, goldenMult: 1, goldenExtra: 0, swingCD: TUNING.swingCooldown, cols: 3, buffChoices: 3,
    splash: 0, armorDmg: 0, maxActive: 0, rarityBoost: 0,
    // Skill Tree extras
    shopRelics: TUNING.shopRelics, shopCons: TUNING.shopConsumables, consSave: 0, consFlat: 0, sellFull: false,
    discoveryMult: 1, bombPenaltyMult: 1, typeBonus: 1, bigGame: 1, clutch: 0, curator: 0,
    overtimePay: false, clearance: false, spareParts: false, treasureMap: false, noComboBreak: false,
  };
}
function computeStats() {
  const s = baseStats();
  for (const sk of SKILLS) { const l = skillLevel(sk.id); if (l > 0 && sk.apply) sk.apply(s, l); }
  const h = HAMMERS[RUN.hammer]; if (h.apply) h.apply(s);
  for (const b of RUN.buffs) { const d = BUFF_BY_ID[b]; if (d.apply) d.apply(s); }
  for (const [r, d] of relicDefs()) { if (d.apply) d.apply(s, r); }
  if (RUN.perm) { s.stamina += RUN.perm.stamina; s.flat += RUN.perm.flat; s.crit += RUN.perm.crit; } // events (Arcade Gym)
  const ch = challenge(); if (ch && ch.apply) ch.apply(s);
  if (heatOn(2)) s.interestCap = Math.max(0, s.interestCap - 2);
  if (heatOn(3)) s.stamina -= 6;
  if (heatOn(4)) s.upTime *= 0.88;
  if (heatOn(8)) s.buffChoices = Math.max(2, s.buffChoices - 1);
  if (RUN.boss === 'union') s.staminaPct *= 0.75;
  if (RUN.boss === 'sticky') { s.whiffCost += 2; s.escapeCost += 1; }
  s.discount = Math.min(0.6, s.discount);
  s.stamina = Math.round(s.stamina * s.staminaPct);
  if (s.curator) s.xmult *= 1 + s.curator * RUN.relics.length;
  return s;
}
function refreshStats() { RUN.S = computeStats(); }

function newRun(hammerId, heat = 0, challengeId = null) {
  clearRunSave();
  RUN = {
    hammer: hammerId, heat, challenge: challengeId, matchIdx: 0, roundIdx: 0, matchScore: 0, target: 0, roundScores: [], totalScore: 0,
    tickets: heat >= 2 ? 0 : TUNING.startTickets, relics: [], consumables: [], buffs: [], unlocked: ['common'], discovery: 0,
    boss: null, extraCredit: 0, buffRerolls: 0, endless: false, won: false, over: false, lastFail: null,
    stats: { whacks: 0, whiffs: 0, bestCombo: 0, matchesCleared: 0, bossesBeaten: 0, kills: 0, bestRound: 0, goldenKills: 0, bounties: 0, overdrives: 0, flawless: false },
    shop: null, shopCtx: null, perm: { stamina: 0, flat: 0, crit: 0 }, bounty: null, nextTargetMult: 1, event: null, eventLast: false,
  };
  refreshStats();
  for (const sk of SKILLS) { const l = skillLevel(sk.id); if (l > 0 && sk.start) sk.start(l); }
  if (HAMMERS[hammerId].start) HAMMERS[hammerId].start();
  if (heat >= 1) unlockMole('thief');     // Heat 1: Thieves' Guild
  if (heat >= 6) unlockMole('bomb');      // Heat 6: Bomb Season
  if (heat >= 8) RUN.extraCredit = 0;     // Heat 8: No Mercy
  const ch = challenge(); if (ch && ch.setup) ch.setup();
  SFX.music('game');
  refreshStats();
  const startPool = rar => SHOP_RELICS.filter(r => r.rarity === rar && !r.requires && relicUnlocked(r) && !has(r.id));
  const room = () => RUN.relics.length < RUN.S.relicSlots;
  if (skillLevel('lucky_charm') && room()) addRelic(pick(startPool('common')).id);
  if (skillLevel('heirloom') && room() && startPool('uncommon').length) addRelic(pick(startPool('uncommon')).id);
  refreshStats();
  startMatch();
}
function addRelic(id) {
  const d = RELIC_BY_ID[id];
  RUN.relics.push({ id, data: d.init ? JSON.parse(JSON.stringify(d.init)) : {} });
  markSeen('r', id);
  refreshStats();
}
function unlockMole(t) { if (!RUN.unlocked.includes(t)) RUN.unlocked.push(t); markSeen('m', t); }

/* ---------- Mole Radar: fills a little at the end of every round ----------
   Each round adds discoveryRate x (round score / match target), up to discoveryCap
   per match (before Radar bonuses). At 100% the next mole is found right away
   and joins the pool from the next round. */
function radarRoom() { return Math.max(0, TUNING.discoveryCap - (RUN.matchRadarRaw || 0)); }
function radarPreview(score) { return Math.min(radarRoom(), TUNING.discoveryRate * score / RUN.target) * RUN.S.discoveryMult; }
function radarTick(score) {
  const nxt = nextUndiscovered(), before = RUN.discovery;
  if (!nxt) return { before: 1, after: 1, gain: 0, newMole: null, next: null };
  const raw = Math.min(radarRoom(), TUNING.discoveryRate * score / RUN.target);
  RUN.matchRadarRaw = (RUN.matchRadarRaw || 0) + raw;
  const gain = raw * RUN.S.discoveryMult;
  RUN.matchRadarGain = (RUN.matchRadarGain || 0) + gain;
  let after = before + gain, newMole = null;
  if (after >= 1) {
    newMole = nxt; unlockMole(nxt); after = Math.min(after - 1, 0.95);
    (RUN.matchNewMoles = RUN.matchNewMoles || []).push(nxt);
  }
  RUN.discovery = nextUndiscovered() ? after : 1;
  return { before, after: RUN.discovery, gain, newMole, next: nextUndiscovered(), capped: radarRoom() <= 0 };
}
function nextUndiscovered() { return DISCOVERY_ORDER.find(t => !RUN.unlocked.includes(t)) || null; }
function giveRandomConsumable() {
  refreshStats();
  if (RUN.consumables.length < RUN.S.consSlots) { const c = pick(consumablePool()); RUN.consumables.push(c.id); markSeen('c', c.id); return c; }
  return null;
}

function startMatch() {
  RUN.roundIdx = 0; RUN.matchScore = 0; RUN.roundScores = [];
  RUN.matchRadarRaw = 0; RUN.matchRadarGain = 0; RUN.matchRadarStart = RUN.discovery; RUN.matchNewMoles = [];
  RUN.target = Math.round(matchTarget(RUN.matchIdx) * (RUN.nextTargetMult || 1) / 10) * 10; // Fortune Teller
  RUN.nextTargetMult = 1;
  RUN.boss = null;
  if (isBossMatch()) {
    if (MATCHES[RUN.matchIdx] && MATCHES[RUN.matchIdx].boss === 'king') RUN.boss = 'king';
    else {
      // never repeat a boss rule twice in a row
      const pool = Object.keys(BOSSES).filter(k => (!BOSSES[k].final || RUN.endless) && k !== RUN.lastBoss);
      RUN.boss = pick(pool);
    }
    RUN.lastBoss = RUN.boss;
  }
  refreshStats();
  RUN.bounty = rollBounty();
  showMatchIntro();
}

/* ---------- bounties: one optional challenge per match ---------- */
function isMinefield() { const ch = challenge(); return RUN.boss === 'minefield' || !!(ch && ch.bombs); }
function moleTypesInPlay() {
  const t = RUN.unlocked.slice();
  if (isMinefield() && !t.includes('bomb')) t.push('bomb');
  if (RUN.boss === 'heist' && !t.includes('thief')) t.push('thief');
  return t;
}
function rollBounty() {
  const types = moleTypesInPlay(), m = RUN.matchIdx;
  const pool = BOUNTIES.filter(b => (!b.needs || types.includes(b.needs)) && (!b.needsCrit || RUN.S.crit > 0));
  const b = pick(pool);
  return { id: b.id, goal: b.goal(m), prog: 0, done: false, failed: false, reward: pick(BOUNTY_REWARDS)(m) };
}
function bountyText(bo = RUN.bounty) { const b = BOUNTIES.find(x => x.id === bo.id); return `${b.icon} ${b.text(bo.goal)}`; }
function rewardText(rw) {
  return rw.type === 'tickets' ? `<b>+${rw.n} 🎟</b>` : rw.type === 'cons' ? 'a <b>random consumable</b>' : `a free <b>${RARITY[rw.rarity].label} relic</b>`;
}
function bountyProgress(id, amount = 1, set = false) {
  const bo = RUN && RUN.bounty;
  if (!bo || bo.done || bo.failed || bo.id !== id) return;
  bo.prog = set ? Math.max(bo.prog, amount) : bo.prog + amount;
  if (bo.prog >= bo.goal) completeBounty();
}
function completeBounty() {
  const bo = RUN.bounty, rw = bo.reward;
  bo.done = true; bo.prog = bo.goal;
  RUN.stats.bounties++;
  if (!SIM_RUNNING) META.stats.bounties++;
  let got;
  if (rw.type === 'tickets') { RUN.tickets += rw.n; got = `+${rw.n} 🎟`; }
  else if (rw.type === 'cons') { const c = giveRandomConsumable(); if (c) got = `${c.icon} ${c.name}`; else { RUN.tickets += 5; got = '+5 🎟 (no room)'; } }
  else {
    const id = RUN.relics.length < RUN.S.relicSlots ? rollRelic(rw.rarity === 'rare' ? [0, 0, 1] : [0, 1, 0]) : null;
    if (id) { addRelic(id); got = `${RELIC_BY_ID[id].icon} ${RELIC_BY_ID[id].name}`; } else { RUN.tickets += 8; got = '+8 🎟 (no room)'; }
  }
  toast(`<div class="toast-cap">📜 BOUNTY COMPLETE</div>${bountyText(bo)}<br>Reward: <b>${got}</b>`, 'bounty-toast');
  SFX.unlock();
  if (R && !R.ended) renderHUDStatic();
}

/* =====================================================================
   ROUND
   ===================================================================== */
const KEYMAP = { 3: ['Q', 'W', 'E', 'A', 'S', 'D', 'Z', 'X', 'C'], 4: ['Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Z', 'X', 'C', 'V'] };
const NUMPAD3 = { Numpad7: 0, Numpad8: 1, Numpad9: 2, Numpad4: 3, Numpad5: 4, Numpad6: 5, Numpad1: 6, Numpad2: 7, Numpad3: 8 };

function buildBoard() {
  const cols = RUN.S.cols, n = cols * 3, board = $('#board');
  board.innerHTML = '';
  board.style.setProperty('--cols', cols);
  board.classList.toggle('wide', cols > 3);
  const holes = [];
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    el.className = 'hole'; el.dataset.i = i;
    el.innerHTML = `<div class="pit"></div><div class="clip"></div><div class="keycap">${KEYMAP[cols][i]}</div>`;
    board.appendChild(el);
    holes.push({ i, el, clip: el.querySelector('.clip'), mole: null, col: i % cols, row: Math.floor(i / cols) });
  }
  const fx = document.createElement('div'); fx.id = 'fx-layer'; board.appendChild(fx);
  SCENE.bulbRing($('#board-wrap'), 24, 8); // chasing bulbs around the cabinet
  return holes;
}

function startRound() {
  refreshStats();
  const S = RUN.S;
  hideOverlay();
  setGameVisible(true);
  const holes = buildBoard();
  R = {
    stamina: S.stamina, maxStamina: S.stamina, elapsed: 0, score: 0,
    combo: Math.max(S.startCombo, S.comboFloor), bestCombo: 0, whiffs: 0, misses: 0, whacks: 0, swings: 0, kills: 0, escaped: 0, bombsHit: 0,
    shields: S.whiffShields, escShields: S.escapeShields, secondWind: S.secondWind, typesHit: new Set(), holes, moles: [],
    spawnTimer: 0.35, drainT: 0, freezeT: 0, frenzyT: 0, lureT: 0, hypeT: 0, botT: 0, botCD: 0, goldenQueue: 0, megaHits: 0, critHits: 0,
    overdriveT: 0, overdriveUsed: false,
    tickets: 0, kingTimer: 2.5, swingT: 0, running: false, ended: false,
  };
  R.bestCombo = R.combo;
  $('#blackout').classList.toggle('on', RUN.boss === 'blackout');
  $('#board-wrap').classList.remove('frozen');
  renderHUDStatic();
  updateHUD();
  countdown(() => { R.running = true; hint('first_round'); });
}

function countdown(cb) {
  const token = R;
  banner('READY…', 'ready', 650); SFX.ready();
  setTimeout(() => {
    if (R !== token || R.ended) return;
    banner('WHACK!', 'go', 600); SFX.go(); cb();
  }, 750);
}

// Moles get quicker every match (not per area). They do NOT come more often by
// themselves: spawn rate and board size only grow from relics, buffs, skills and consumables.
function matchUpMult() {
  return Math.max(TUNING.upTimeMin, Math.pow(TUNING.upTimeDecay, RUN.matchIdx));
}
function spawnInterval() {
  return TUNING.spawnInterval / RUN.S.spawnRate * rand(0.7, 1.3);
}
function maxActive() {
  return Math.min(R.holes.length - 1, TUNING.maxActiveBase + RUN.S.maxActive + (R.frenzyT > 0 ? 2 : 0));
}
function aliveCount() { return R.moles.filter(m => m.alive).length; }

function pickMoleType() {
  if (R.goldenQueue > 0) { R.goldenQueue--; return 'golden'; }
  const S = RUN.S;
  const types = RUN.unlocked.filter(t => MOLES[t].weight > 0);
  if (isMinefield() && !types.includes('bomb')) types.push('bomb');
  if (RUN.boss === 'heist' && !types.includes('thief')) types.push('thief');
  return weightedPick(types, t => {
    let w = MOLES[t].weight;
    if (t === 'common') w *= Math.max(0.35, 1 - 0.07 * RUN.matchIdx);
    if (t === 'golden') w *= S.goldenMult;
    if (t === 'bomb' && heatOn(6)) w *= 2;
    if (t === 'thief' && RUN.boss === 'heist') w = 60;
    if (t === 'bomb' && isMinefield()) w = 70;
    return w;
  });
}

function createMoleEl(type) {
  const el = document.createElement('div');
  el.className = `mole m-${type}`;
  el.innerHTML = moleSVG(type) + '<div class="pips"></div>';
  return el;
}

function spawnMole(type, forceHole = null) {
  const empty = R.holes.filter(h => !h.mole);
  if (!empty.length) return null;
  const hole = forceHole && !forceHole.mole ? forceHole : pick(empty);
  const def = MOLES[type];
  const hp = def.hp + (RUN.boss === 'hardhats' && !def.bomb ? 1 : 0);
  const up = def.up * matchUpMult() * RUN.S.upTime * (RUN.boss === 'rush' ? 0.7 : 1) * (RUN.boss === 'king' ? 0.88 : 1) * rand(0.9, 1.1);
  const el = createMoleEl(type);
  hole.clip.appendChild(el);
  const m = { type, def, hole, hp, maxHp: hp, t: 0, upTime: up, el, alive: true };
  hole.mole = m;
  R.moles.push(m);
  renderPips(m);
  void el.offsetWidth;
  el.classList.add('up');
  if (type === 'king') { SFX.king(); banner('THE MOLE KING!', 'bad', 800); }
  if (type === 'bomb' || type === 'golden' || type === 'thief') hint(type);
  return m;
}

function renderPips(m) {
  const p = m.el.querySelector('.pips');
  if (!p) return;
  if (m.maxHp <= 1) { p.innerHTML = ''; return; }
  let h = '';
  for (let i = 0; i < m.maxHp; i++) h += `<i class="${i < m.hp ? '' : 'off'}"></i>`;
  p.innerHTML = h;
}

function retreatMole(m, escaped) {
  if (!m.alive) return;
  m.alive = false;
  if (m.hole.mole === m) m.hole.mole = null;
  m.el.classList.remove('up');
  if (escaped && !m.def.bomb) {
    R.escaped++;
    if (m.def.thief) { R.stolen = (R.stolen || 0) + 1; floatText(holePos(m.hole), '-1 🎟 STOLEN', 'bad small', -22); }
    hint('escape');
    if (R.escShields > 0) R.escShields--;
    else if (RUN.S.escapeCost > 0) { spendStamina(RUN.S.escapeCost); floatText(holePos(m.hole), `-${RUN.S.escapeCost} ⚡`, 'stam-loss'); }
  }
  const el = m.el;
  setTimeout(() => el.remove(), 220);
}

/* ---------- stamina ---------- */
function spendStamina(n) {
  if (n <= 0 || R.ended || R.overdriveT > 0) return; // Overdrive: swings are free
  R.stamina -= n;
  if (R.stamina > 0 && R.stamina <= 5) SFX.tick();
  if (R.stamina <= 10 && R.maxStamina > 25) hint('low');
  if (R.stamina <= 0 && R.secondWind > 0) {          // Skill Tree: Second Wind
    R.secondWind--;
    R.stamina += 8;
    banner('SECOND WIND!', 'go', 700); SFX.ready();
  }
  if (R.stamina <= 0 && RUN.S.overdrive && !R.overdriveUsed) { // Skill Tree: Overdrive
    R.overdriveUsed = true; R.overdriveT = RUN.S.overdrive; R.stamina = 0; RUN.stats.overdrives++;
    banner('OVERDRIVE!', 'go', 800); SFX.go();
  }
}
function gainStamina(n, show = false) {
  if (!R || n <= 0) return;
  R.stamina += n;
  if (show) floatText({ x: $('#board').offsetWidth / 2, y: 40 }, `+${n} ⚡`, 'stam');
}
// A direct whack on a mole costs 1 stamina (some upgrades make it free now and then).
function payForSwing(pt) {
  if (rng() < RUN.S.freeSwing) { floatText(pt, 'FREE ⚡', 'stam small', 30); return; }
  spendStamina(TUNING.swingCost);
}

/* ---------- main tick ---------- */
function tick(dt) {
  R.swingT -= dt;
  const frozen = R.freezeT > 0;
  if (frozen) {
    R.freezeT -= dt;
    if (R.freezeT <= 0) $('#board-wrap').classList.remove('frozen');
  } else {
    R.elapsed += dt;
  }
  if (R.frenzyT > 0) R.frenzyT -= dt;
  if (R.lureT > 0) R.lureT -= dt;
  if (R.hypeT > 0) R.hypeT -= dt;
  if (R.overdriveT > 0) { R.overdriveT -= dt; if (R.overdriveT <= 0) R.overdriveT = -1; }
  if (R.botT > 0) { // Whack-Bot consumable
    R.botT -= dt; R.botCD -= dt;
    if (R.botCD <= 0) {
      R.botCD = 0.4;
      const ts = R.moles.filter(m => m.alive && !m.def.bomb);
      if (ts.length) { const m = pick(ts); floatText(holePos(m.hole), 'BEEP!', 'info', -24); hitMole(m, { direct: false, dmg: RUN.S.damage }); }
    }
  }

  if (!frozen) {
    // Fatigue: stamina also drains every second, so a quiet board means fewer whacks
    R.drainT += dt * RUN.S.drain;
    while (R.drainT >= 1) { R.drainT -= 1; spendStamina(1); }
    R.spawnTimer -= dt * (R.frenzyT > 0 ? 3 : 1);
    if (R.spawnTimer <= 0) {
      R.spawnTimer = spawnInterval();
      if (aliveCount() < maxActive()) spawnMole(pickMoleType());
    }
    if (RUN.boss === 'king') {
      R.kingTimer -= dt;
      if (R.kingTimer <= 0) {
        if (!R.moles.some(m => m.alive && m.type === 'king')) spawnMole('king');
        R.kingTimer = 6;
      }
    }
    const md = dt * (R.lureT > 0 ? 0.5 : 1);
    for (const m of R.moles) {
      if (!m.alive) continue;
      m.t += md;
      if (m.t >= m.upTime) retreatMole(m, true);
    }
  }
  R.moles = R.moles.filter(m => m.alive);

  if (R.stamina <= 0 && !(R.overdriveT > 0)) { R.stamina = 0; endRound(); }
  updateHUD();
}

/* ---------- input → swing ---------- */
function swingAt(i, pt, fromKey) {
  if (!R || !R.running || PAUSED || (R.stamina <= 0 && !(R.overdriveT > 0))) return;
  if (R.swingT > 0) return;
  R.swingT = RUN.S.swingCD;
  const h = i >= 0 ? R.holes[i] : null;
  hammerSwing(fromKey && h ? holeStagePos(h) : null);
  if (h && h.mole && h.mole.alive) { hitMole(h.mole, { direct: true }); return; }
  whiff(pt || (h ? holePos(h) : { x: 0, y: 0 }));
}

function hitMole(m, { direct = true, dmg = null } = {}) {
  if (!m.alive) return;
  const S = RUN.S;
  if (m.def.bomb) { if (direct) hitBomb(m); return; }
  const origin = m.hole;
  const pt = holePos(m.hole);
  let d = dmg;
  if (d === null) {
    d = S.damage + (m.maxHp >= 2 ? S.armorDmg : 0);
    if (R.megaHits > 0) { R.megaHits--; d += 2; m.mega = true; }
  }
  m.hp -= d;
  if (direct) {
    R.whacks++; R.swings++;
    payForSwing(pt);
    if (S.proteinShake && R.whacks % 6 === 0) { gainStamina(1); floatText(pt, '+1 ⚡', 'stam small', 30); }
    addCombo(S.comboGain);
  }
  if (m.hp <= 0) {
    killMole(m, direct);
  } else {
    m.el.classList.add('hurt');
    const el = m.el; setTimeout(() => el.classList.remove('hurt'), 130);
    renderPips(m);
    if (m.type === 'hardhat' && !m.helmetOff) {
      m.helmetOff = true; m.el.classList.add('no-helmet');
      floatText(pt, 'CLANK!', 'info'); SFX.clank(); particles(pt, '#ffc107', 8);
    } else if (m.type === 'jumper' && !m.jumped) {
      SFX.boing(); jumpMole(m);
    } else {
      SFX.clank(); floatText(pt, 'BONK', 'info');
    }
    m.t = Math.max(0, m.t - 0.15); // a hit mole lingers a bit, so follow-ups are fair
  }
  if (direct && S.splash > 0) {
    const adj = R.holes.filter(h => h.mole && h.mole.alive && h !== origin && h !== m.hole &&
      Math.abs(h.col - origin.col) + Math.abs(h.row - origin.row) === 1);
    ring(holePos(origin));
    for (const h of adj) hitMole(h.mole, { direct: false, dmg: S.splash });
  }
}

function jumpMole(m) {
  const empty = R.holes.filter(h => !h.mole);
  if (!empty.length) return;
  const to = pick(empty);
  const oldEl = m.el;
  oldEl.classList.remove('up');
  setTimeout(() => oldEl.remove(), 200);
  m.hole.mole = null;
  m.hole = to; to.mole = m;
  m.el = createMoleEl(m.type);
  to.clip.appendChild(m.el);
  renderPips(m);
  void m.el.offsetWidth;
  m.el.classList.add('up');
  m.t = 0; m.upTime = Math.max(m.upTime * 0.85, 0.6);
  m.jumped = true;
  floatText(holePos(to), 'BOING!', 'info');
}

function killMole(m, direct = true) {
  const S = RUN.S;
  m.alive = false;
  if (m.hole.mole === m) m.hole.mole = null;
  R.typesHit.add(m.type);
  R.kills++;
  const pt = holePos(m.hole);
  const ctx = { R, mole: m, pt };

  let base = m.def.pts + S.flat;
  let typeX = 1, mult = comboMult() + S.addMult, x = S.xmult;
  for (const [r, d] of relicDefs()) {
    if (d.flat) base += d.flat(r, ctx);
    if (d.typeX) typeX *= d.typeX(r, m);
    if (d.addMult) mult += d.addMult(r, ctx);
    if (d.xmult) x *= d.xmult(r, ctx);
  }
  if (m.type !== 'common') typeX *= S.typeBonus;   // Skill Tree: Mole Expert
  if (m.maxHp >= 2) typeX *= S.bigGame;             // Skill Tree: Big Game Hunter
  const clutch = S.clutch && m.t > m.upTime * 2 / 3; // Skill Tree: Clutch Whack
  if (clutch) x *= S.clutch;
  if (R.hypeT > 0) x *= 2;                          // Hype Horn
  if (R.overdriveT > 0) x *= 2;                     // Skill Tree: Overdrive
  if (m.mega) x *= 3;
  let crit = rng() < S.crit;
  if (direct && R.critHits > 0) { R.critHits--; crit = true; }               // Lucky Coin
  if (direct && has('lucky_seven') && R.whacks % 7 === 0) crit = true;      // Lucky Seven
  if (crit) x *= S.critMult;
  const pts = Math.max(1, Math.round(base * typeX * mult * x));
  R.score += pts;
  ctx.crit = crit;
  scorePop(pts);
  if (m.type === 'king' || m.maxHp >= 4) hitStop(80); else if (crit && pts >= 100) hitStop(40);
  // stats & bounties
  if (m.type === 'golden') { RUN.stats.goldenKills++; bountyProgress('golden'); }
  if (m.maxHp >= 2) bountyProgress('tough');
  if (crit) bountyProgress('crits');
  bountyProgress('kills');
  if (!SIM_RUNNING) { META.stats.kills++; if (m.type === 'golden') META.stats.goldenKills++; }
  if (m.def.stamina) { gainStamina(m.def.stamina); floatText(pt, `+${m.def.stamina} ⚡`, 'stam', 30, 80); }

  // juice
  const cls = crit ? 'crit' : pts >= 400 ? 'huge' : pts >= 100 ? 'big' : '';
  floatText(pt, '+' + fmt(pts), cls);
  if (crit) { floatText(pt, 'CRIT!', 'crit-label', -34); SFX.crit(); }
  else if (clutch) floatText(pt, 'CLUTCH!', 'crit-label', -34);
  particles(pt, m.type === 'golden' ? '#ffd23f' : m.type === 'ghost' ? '#d8d2ff' : '#c89a6b', m.type === 'king' ? 26 : 10);
  m.el.classList.remove('up');
  m.el.classList.add('whacked');
  const el = m.el; setTimeout(() => el.remove(), 280);
  SFX.hit(1 + Math.min(R.combo, 40) * 0.015);

  if (m.def.tickets) {
    const t = m.def.tickets + S.goldenExtra;
    R.tickets += t;
    floatText(pt, `+${t} 🎟`, 'tix', 22, 120);
    SFX.coin();
  }
  for (const [r, d] of relicDefs()) if (d.onKill) d.onKill(r, ctx);

  if (m.type === 'mama') { spawnMole('baby'); spawnMole('baby'); }
  if (m.type === 'king') { shake(); SFX.bigHit(); banner('KING WHACKED!', 'go', 800); }
  if ((has('hydra') && rng() < 0.25) || (has('kraken') && rng() < 0.35)) {
    setTimeout(() => { if (R && R.running && !R.ended) { const nm = spawnMole(pickMoleType()); if (nm) floatText(holePos(nm.hole), 'HYDRA!', 'info'); } }, 140);
  }
}

function hitBomb(m) {
  const pt = holePos(m.hole);
  m.alive = false;
  if (m.hole.mole === m) m.hole.mole = null;
  const el = m.el;
  R.swings++;
  if (has('bomb_squad')) {
    payForSwing(pt);
    const pts = Math.round(30 * RUN.S.xmult * comboMult());
    R.score += pts;
    floatText(pt, '+' + fmt(pts) + ' DEFUSED', 'tix');
    SFX.coin();
    el.classList.remove('up'); el.classList.add('whacked');
    setTimeout(() => el.remove(), 280);
    return;
  }
  spendStamina(TUNING.swingCost + RUN.S.bombStamina);
  R.misses++; // whacking a bomb counts as a miss for accuracy
  const pen = Math.round(Math.max(TUNING.bombPenaltyMin, R.score * TUNING.bombPenaltyPct) * RUN.S.bombPenaltyMult);
  const lost = Math.min(R.score, pen);
  R.score -= lost;
  R.bombsHit++;
  if (RUN.bounty && RUN.bounty.id === 'nobomb' && !RUN.bounty.done) RUN.bounty.failed = true;
  floatText(pt, '-' + fmt(lost), 'bad big');
  if (RUN.S.bombStamina) floatText(pt, `-${TUNING.swingCost + RUN.S.bombStamina} ⚡`, 'stam-loss', 34);
  banner('KABOOM!', 'bad', 650);
  particles(pt, '#ff7a1a', 22); particles(pt, '#555', 10);
  shake(); SFX.bomb();
  R.combo = RUN.S.comboFloor;
  el.classList.add('exploded');
  setTimeout(() => el.remove(), 320);
}

function whiff(pt) {
  R.whiffs++; R.swings++; R.misses++;
  spendStamina(RUN.S.whiffCost);
  hint('whiff');
  SFX.whiff();
  for (const [r, d] of relicDefs()) if (d.onWhiff) d.onWhiff(r, { R, pt });
  if (RUN.S.noComboBreak) { floatText(pt, 'ZEN', 'info'); return; }
  if (R.shields > 0) { R.shields--; floatText(pt, 'STEADY!', 'info'); return; }
  const before = R.combo;
  breakCombo();
  floatText(pt, before > R.combo ? 'COMBO BREAK' : 'whiff', before > R.combo ? 'bad small' : 'whiff');
}

function breakCombo() {
  const S = RUN.S;
  let c = S.whiffHalves ? Math.floor(R.combo / 2) : 0;
  R.combo = Math.max(c, S.comboFloor);
}

function comboTier(c = R.combo) { return Math.floor(c / TUNING.comboEvery); }
function comboCapNow() { return RUN.boss === 'cap' ? Math.min(RUN.S.comboCap, 1.5) : RUN.S.comboCap; }
function comboMult() { return Math.min(comboCapNow(), 1 + comboTier() * RUN.S.comboStep); }
function addCombo(n) {
  const before = comboMult();
  R.combo += n;
  if (R.combo > R.bestCombo) R.bestCombo = R.combo;
  bountyProgress('combo', R.combo, true);
  if (comboMult() > before) {
    SFX.combo(comboTier());
    if (RUN.S.staminaPerTier) gainStamina(RUN.S.staminaPerTier);
    hint('combo');
    const box = $('#combo-box'); box.classList.remove('pulse'); void box.offsetWidth; box.classList.add('pulse');
  }
}

function earthquake() {
  shake(); SFX.bomb();
  for (const m of [...R.moles]) {
    if (!m.alive) continue;
    if (m.def.bomb) { retreatMole(m, false); continue; }
    hitMole(m, { direct: false, dmg: 3 });
  }
}

function scratchCard() {
  const won = weightedPick([0, 1, 2, 3, 4, 5, 6], v => (v <= 3 ? 3 : v === 4 ? 2 : 1)); // a small gamble: average ~2.3 for a 2 🎟 card
  RUN.tickets += won;
  return won;
}

function useConsumable(idx) {
  const id = RUN.consumables[idx];
  if (!id) return false;
  const c = CONS_BY_ID[id];
  const inRound = R && R.running && !R.ended && !PAUSED;
  if (!inRound && !c.anytime) { SFX.error(); return false; }
  const recycled = rng() < RUN.S.consSave; // Skill Tree: Recycler
  if (!recycled) RUN.consumables.splice(idx, 1);
  const res = c.use();
  SFX.use();
  if (recycled) toast(`♻️ <b>${c.name}</b> recycled! Still in your slot.`);
  if (inRound) {
    if (id === 'freeze') { $('#board-wrap').classList.add('frozen'); SFX.freeze(); }
    banner(c.icon + ' ' + c.name.toUpperCase(), 'info', 700);
    if (id === 'scratch') floatText({ x: $('#board').offsetWidth / 2, y: 60 }, `+${res} 🎟 (next payout)`, 'tix');
    renderHUDStatic();
  }
  return res;
}

/* ---------- end of round ---------- */
// Once the match target is met mid-round you may stop early: leftover stamina becomes tickets.
function canBank() { return R && R.running && !R.ended && !PAUSED && RUN.matchScore + R.score >= RUN.target; }
function bankRound() {
  if (!canBank()) return;
  R.bankTix = Math.min(TUNING.bankTicketCap, Math.floor(Math.max(0, R.stamina) / TUNING.bankStaminaPerTicket));
  R.bankedAt = Math.max(0, Math.ceil(R.stamina));
  endRound(true);
}
function endRound(banked = false) {
  if (R.ended) return;
  R.ended = true; R.running = false;
  $('#bank-btn').classList.add('hidden');
  for (const m of R.moles) if (m.alive) retreatMole(m, false);
  $('#board-wrap').classList.remove('frozen');
  // Perfect accuracy: no whiffs and no bombs, with enough whacks to count
  R.perfect = R.misses === 0 && R.whacks >= TUNING.perfectMinWhacks;
  if (R.perfect) {
    R.perfectBonus = Math.round(R.score * TUNING.perfectScoreBonus);
    R.score += R.perfectBonus;
    RUN.stats.perfectRounds = (RUN.stats.perfectRounds || 0) + 1;
    if (!SIM_RUNNING) META.stats.perfectRounds = (META.stats.perfectRounds || 0) + 1;
  }
  RUN.matchScore += R.score;
  RUN.totalScore += R.score;
  RUN.roundScores.push(R.score);
  R.radar = radarTick(R.score);
  const st = RUN.stats;
  st.whacks += R.whacks; st.whiffs += R.whiffs; st.kills += R.kills;
  st.bestCombo = Math.max(st.bestCombo, R.bestCombo);
  st.bestRound = Math.max(st.bestRound, R.score);
  if (R.whiffs === 0 && R.whacks >= 30) st.flawless = true;
  if (R.whiffs === 0 && R.whacks >= 15) bountyProgress('clean');
  if (R.score >= RUN.target / 2) bountyProgress('big');
  if (banked && R.bankedAt >= 15) bountyProgress('bank');
  if (!SIM_RUNNING) { META.stats.bestCombo = Math.max(META.stats.bestCombo, R.bestCombo); META.stats.bestRound = Math.max(META.stats.bestRound, R.score); }
  checkAchievements();
  R.payout = computePayout();
  hideHammer();
  if (R.perfect) { banner('🎯 PERFECT ACCURACY!', 'go', 1000); SFX.fanfare(); hint('perfect'); }
  else if (banked) { banner('BANKED!', 'go', 900); SFX.coin(); } else { banner('EXHAUSTED!', 'bad', 900); SFX.buzzer(); }
  updateHUD();
  setTimeout(showRoundResults, 1050);
}

function computePayout() {
  const S = RUN.S, par = roundPar();
  const beatPar = R.score >= par;
  const lines = [];
  const ch = challenge(), broke = !!(ch && ch.noIncome);
  if (!broke) lines.push([`Round ${RUN.roundIdx + 1} payout`, TUNING.roundBaseTickets + RUN.roundIdx + Math.floor(RUN.matchIdx / 3)]);
  if (R.tickets > 0) lines.push(['Golden Moles & lucky drops', R.tickets]);
  if (R.bankTix > 0) lines.push([`Ended early with ${R.bankedAt} ⚡ left`, R.bankTix]);
  if (R.perfect) lines.push([`🎯 Perfect accuracy (${R.whacks}/${R.whacks})`, TUNING.perfectTickets]);
  if (beatPar) lines.push([`Beat par (${fmt(par)})`, TUNING.parBonus]);
  const interest = Math.min(S.interestCap, Math.floor(RUN.tickets / S.interestPer));
  if (interest > 0 && !broke) lines.push([`Interest (1 per ${S.interestPer} 🎟 held, max ${S.interestCap})`, interest]);
  if (S.ticketBonus > 0) lines.push(['Payday bonuses', S.ticketBonus]);
  if (S.overtimePay && R.whacks >= 15) lines.push([`Overtime Pay (${R.whacks} whacks)`, Math.floor(R.whacks / 15)]);
  if (R.stolen) lines.push([`Thief Moles stole`, -R.stolen]);
  const info = { beatPar, bestCombo: R.bestCombo, score: R.score };
  for (const [r, d] of relicDefs()) {
    if (d.roundEnd) { const res = d.roundEnd(r, info); if (res) lines.push(...res); }
  }
  const total = Math.max(0, lines.reduce((a, l) => a + l[1], 0));
  return { lines, total, beatPar, par };
}

/* =====================================================================
   FX
   ===================================================================== */
function holePos(h) { return { x: h.el.offsetLeft + h.el.offsetWidth / 2, y: h.el.offsetTop + h.el.offsetHeight * 0.28 }; }
function holeStagePos(h) {
  const st = $('#stage').getBoundingClientRect(), r = h.el.getBoundingClientRect();
  return { x: (r.left + r.width / 2 - st.left) / SCALE, y: (r.top + r.height * 0.35 - st.top) / SCALE };
}
function boardPoint(e) {
  const r = $('#board').getBoundingClientRect();
  return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE };
}
function floatText(pt, text, cls = '', dy = 0, delay = 0) {
  const fx = $('#fx-layer'); if (!fx) return;
  const d = document.createElement('div');
  d.className = 'float ' + cls;
  d.textContent = text;
  d.style.left = pt.x + 'px';
  d.style.top = (pt.y + dy) + 'px';
  if (delay) d.style.animationDelay = delay + 'ms';
  fx.appendChild(d);
  setTimeout(() => d.remove(), 1100 + delay);
}
function particles(pt, color, n = 10) {
  const fx = $('#fx-layer'); if (!fx) return;
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div');
    d.className = 'particle';
    const a = rand(0, Math.PI * 2), s = rand(30, 90);
    d.style.left = pt.x + 'px'; d.style.top = pt.y + 'px';
    d.style.background = color;
    d.style.setProperty('--dx', Math.cos(a) * s + 'px');
    d.style.setProperty('--dy', Math.sin(a) * s - 20 + 'px');
    d.style.setProperty('--rot', rand(-360, 360) + 'deg');
    fx.appendChild(d);
    setTimeout(() => d.remove(), 600);
  }
}
function ring(pt) {
  const fx = $('#fx-layer'); if (!fx) return;
  const d = document.createElement('div');
  d.className = 'ring'; d.style.left = pt.x + 'px'; d.style.top = pt.y + 'px';
  fx.appendChild(d); setTimeout(() => d.remove(), 450);
}
function shake() { if (META.shake === false) return; const w = $('#board-wrap'); w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake'); }
// Hit-stop: freeze the round for a few frames on big hits (crits, the King, Iron Moles)
let HITSTOP = 0;
function hitStop(ms) { if (META.hitstop !== false) HITSTOP = Math.max(HITSTOP, ms / 1000); }
function scorePop(pts) {
  const el = $('#hud-score');
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  if (pts >= 1000) { const w = $('#board-wrap'); w.classList.remove('flash'); void w.offsetWidth; w.classList.add('flash'); }
}

/* ---------- achievements ---------- */
function checkAchievements() {
  if (SIM_RUNNING) return;
  for (const a of ACHIEVEMENTS) {
    if (META.ach[a.id]) continue;
    let ok = false;
    try { ok = a.check(); } catch (e) { ok = false; }
    if (!ok) continue;
    META.ach[a.id] = Date.now();
    META.stars += a.stars; META.stats.starsEarned += a.stars;
    saveMeta();
    toast(`<div class="toast-cap">🏆 ACHIEVEMENT</div><div class="toast-big">${a.icon}</div><b>${a.name}</b><br><small>${a.desc}</small><br><b class="ach-stars">+${a.stars} ★</b>`, 'ach-toast');
    SFX.fanfare();
  }
}
function banner(text, cls = '', dur = 900) {
  const b = $('#banner');
  b.textContent = text;
  b.className = '';
  void b.offsetWidth;
  b.className = 'show ' + cls;
  clearTimeout(b._t);
  b._t = setTimeout(() => { b.className = ''; }, dur);
}

/* ---------- hammer cursor ---------- */
function placeHammer(x, y) { const h = $('#hammer-cursor'); h.style.transform = `translate(${x - 46}px, ${y - 26}px)`; }
function showHammer() { const h = $('#hammer-cursor'); if (h.style.display !== 'block') { h.innerHTML = `<div class="inner">${hammerSVG(RUN ? RUN.hammer : 'classic')}</div>`; h.style.display = 'block'; } }
function hideHammer() { $('#hammer-cursor').style.display = 'none'; }
function hammerSwing(at) {
  const h = $('#hammer-cursor');
  if (at) { placeHammer(at.x, at.y); showHammer(); }
  h.classList.remove('swing'); void h.offsetWidth; h.classList.add('swing');
  clearTimeout(h._t); h._t = setTimeout(() => h.classList.remove('swing'), 90);
}

/* =====================================================================
   HUD
   ===================================================================== */
function renderHUDStatic() {
  if (!RUN) return;
  const S = RUN.S;
  $('#hud-floor').textContent = areaName().toUpperCase();
  const boss = RUN.boss ? BOSSES[RUN.boss] : null;
  const chal = challenge();
  const heatChip = (RUN.heat ? ` <span class="heat-chip" ${tip(heatTip(RUN.heat))}>🔥${RUN.heat}</span>` : '') +
    (chal ? ` <span class="heat-chip chal" ${tip('<b>Challenge: ' + chal.name + '</b><br>' + chal.desc)}>${chal.icon}</span>` : '');
  $('#hud-match').innerHTML = (boss
    ? `<span class="boss-chip" ${tip('<b>' + boss.name + '</b><br>' + boss.desc)}>${boss.icon} MATCH ${RUN.matchIdx + 1} · BOSS</span>`
    : `MATCH ${RUN.matchIdx + 1}`) + heatChip;
  renderBountyHUD();
  $('#hud-round').textContent = `ROUND ${RUN.roundIdx + 1} / ${S.rounds}`;
  $('#hud-par').textContent = `PAR ${fmt(roundPar())}`;
  $('#hud-relic-count').textContent = `${RUN.relics.length}/${S.relicSlots}`;

  let rh = '';
  for (let i = 0; i < S.relicSlots; i++) {
    const r = RUN.relics[i];
    if (!r) { rh += '<div class="relic-row empty">empty slot</div>'; continue; }
    const d = RELIC_BY_ID[r.id];
    const c = d.counter ? `<span class="ctr">${d.counter(r)}</span>` : '';
    rh += `<div class="relic-row r-${d.rarity}" ${tip('<b>' + d.name + '</b> <i>' + RARITY[d.rarity].label + '</i><br>' + d.desc)}><span class="ico">${d.icon}</span><span class="nm">${d.name}</span>${c}</div>`;
  }
  $('#hud-relics').innerHTML = rh;

  const counts = {};
  RUN.buffs.forEach(b => { counts[b] = (counts[b] || 0) + 1; });
  $('#hud-buffs').innerHTML = Object.keys(counts).map(b => {
    const d = BUFF_BY_ID[b];
    return `<span class="buff-ico" ${tip('<b>' + d.name + (counts[b] > 1 ? ' x' + counts[b] : '') + '</b><br>' + d.desc)}>${d.icon}${counts[b] > 1 ? '<sub>' + counts[b] + '</sub>' : ''}</span>`;
  }).join('') || '<span class="muted small">Win a match to pick one.</span>';

  let ch = '';
  for (let i = 0; i < S.consSlots; i++) {
    const id = RUN.consumables[i];
    if (!id) { ch += `<div class="cons-slot empty"><span class="key">${i + 1}</span></div>`; continue; }
    const c = CONS_BY_ID[id];
    ch += `<div class="cons-slot" data-cons="${i}" ${tip('<b>' + c.name + '</b> [' + (i + 1) + ']<br>' + c.desc)}><span class="key">${i + 1}</span>${c.icon}</div>`;
  }
  $('#hud-cons').innerHTML = ch;

  const nxt = nextUndiscovered();
  $('#hud-pool').innerHTML = RUN.unlocked.filter(t => t !== 'baby').map(t =>
    `<span ${tip(moleTip(t))}>${miniMole(t)}</span>`).join('') +
    (RUN.boss === 'minefield' && !RUN.unlocked.includes('bomb') ? `<span ${tip(moleTip('bomb'))}>${miniMole('bomb')}</span>` : '') +
    (RUN.boss === 'king' ? `<span ${tip(moleTip('king'))}>${miniMole('king')}</span>` : '');
  $('#hud-radar').classList.remove('ready');
  $('#hud-radar').innerHTML = nxt
    ? `<div class="radar-lbl"><span>MOLE RADAR</span><span id="hud-radar-pct">${Math.floor(RUN.discovery * 100)}%</span></div><div class="radar-bar"><div id="hud-radar-fill" style="width:${RUN.discovery * 100}%"></div></div><div class="radar-next">${miniMole(nxt, 'silhouette')} next discovery: ???</div>`
    : '<div class="radar-lbl"><span>MOLE RADAR</span><span>ALL FOUND</span></div>';

  const statLine = [
    ['DMG', S.damage], ['CRIT', Math.round(S.crit * 100) + '%'], ['+PTS', S.flat], ['xPTS', S.xmult.toFixed(2)],
    ['⚡MAX', S.stamina], ['WHIFF', '-' + S.whiffCost + '⚡'],
  ];
  $('#hud-stats').innerHTML = statLine.map(([k, v]) => `<span><i>${k}</i>${v}</span>`).join('');
}

function heatTip(h) {
  return `<b>Arcade Heat ${h}</b> (+${Math.round(h * TUNING.heatStarBonus * 100)}% ★)<br>🎯 Targets <b>x${Math.pow(TUNING.heatTargetMult, h).toFixed(1)}</b><br>` + HEAT.slice(0, h).map(x => `${x.icon} ${x.desc}`).join('<br>');
}
function renderBountyHUD() {
  const el = $('#hud-bounty'); if (!el || !RUN || !RUN.bounty) return;
  const bo = RUN.bounty;
  const state = bo.done ? 'done' : bo.failed ? 'failed' : '';
  const prog = bo.goal > 1 ? `<div class="bounty-bar"><div style="width:${Math.min(100, bo.prog / bo.goal * 100)}%"></div></div><div class="bounty-num">${Math.min(bo.prog, bo.goal)} / ${bo.goal}</div>` : '';
  const html = `<div class="bounty ${state}"><div class="bounty-head">📜 BOUNTY ${bo.done ? '✔' : bo.failed ? '✖' : ''}</div><div class="bounty-text">${bountyText(bo)}</div>${prog}<div class="bounty-reward">Reward: ${rewardText(bo.reward)}</div></div>`;
  if (el._last !== html) { el.innerHTML = html; el._last = html; }
}
function moleTip(t) {
  const m = MOLES[t];
  return `<b>${m.name}</b><br>${m.bomb ? 'Do not whack!' : `HP ${m.hp} · ${m.pts} pts${m.tickets ? ' · +' + m.tickets + ' 🎟' : ''}`}<br>${m.desc}`;
}

function updateHUD() {
  if (!R || !RUN) return;
  const S = RUN.S;
  const sEl = $('#hud-stamina'), st = Math.max(0, Math.ceil(R.stamina));
  if (sEl._v !== st) {
    sEl._v = st;
    sEl.textContent = st;
    sEl.classList.toggle('low', R.stamina <= Math.max(5, R.maxStamina * 0.2));
    $('#hud-stamina-max').textContent = '/ ' + R.maxStamina;
    $('#hud-stamina-fill').style.width = clamp(R.stamina / R.maxStamina * 100, 0, 100) + '%';
  }
  $('#hud-score').textContent = fmt(R.score);
  const shots = R.whacks + R.misses, acc = shots ? R.whacks / shots : 1;
  const accHtml = shots ? `🎯 <b>${Math.floor(acc * 100)}%</b> <small>${R.whacks}/${shots}</small>` : '🎯 <b>100%</b>';
  const ae = $('#hud-acc');
  if (ae._last !== accHtml) {
    ae._last = accHtml; ae.innerHTML = accHtml;
    ae.className = R.misses === 0 ? (R.whacks >= TUNING.perfectMinWhacks ? 'perfect' : 'clean') : acc >= 0.9 ? 'ok' : 'bad';
    ae.dataset.tip = R.misses === 0 ? `<b>Accuracy</b><br>No misses so far. Keep it up for the <b>perfect round</b> bonus: <b>+${Math.round(TUNING.perfectScoreBonus * 100)}% round score</b> and <b>+${TUNING.perfectTickets} 🎟</b>${R.whacks < TUNING.perfectMinWhacks ? ` (needs ${TUNING.perfectMinWhacks}+ whacks)` : ''}.` : `<b>Accuracy</b><br>${R.misses} miss${R.misses > 1 ? 'es' : ''} this round (whiffs and bombs). The perfect bonus is gone for this round.`;
  }
  const bb = $('#bank-btn'), showBank = canBank();
  if (bb._on !== showBank) { bb._on = showBank; bb.classList.toggle('hidden', !showBank); if (showBank) hint('bank'); }
  const live = RUN.matchScore + (R.ended ? 0 : R.score);
  $('#hud-matchscore').textContent = `${fmt(live)} / ${fmt(RUN.target)}`;
  $('#hud-bar-banked').style.width = clamp(RUN.matchScore / RUN.target * 100, 0, 100) + '%';
  $('#hud-bar-live').style.width = clamp(live / RUN.target * 100, 0, 100) + '%';
  $('#hud-match-progress').classList.toggle('met', live >= RUN.target);
  $('#hud-tickets').innerHTML = `🎟 ${RUN.tickets}${R.tickets ? ` <small>+${R.tickets}</small>` : ''}`;

  const cm = comboMult();
  let extraAdd = S.addMult;
  const ctx = { R, mole: null };
  for (const [r, d] of relicDefs()) if (d.addMult) extraAdd += d.addMult(r, ctx);
  $('#hud-combo').textContent = R.combo;
  $('#hud-mult').textContent = 'x' + (cm + extraAdd).toFixed(2);
  const capped = cm >= comboCapNow();
  $('#hud-combo-fill').style.width = capped ? '100%' : (R.combo % TUNING.comboEvery) / TUNING.comboEvery * 100 + '%';
  $('#hud-combo-next').textContent = capped ? 'MULT MAXED' : `+${S.comboStep.toFixed(2)} Mult in ${TUNING.comboEvery - (R.combo % TUNING.comboEvery)}`;
  $('#combo-box').classList.toggle('capped', capped);

  const fx = [];
  if (R.freezeT > 0) fx.push(`❄️ Frozen ${R.freezeT.toFixed(1)}s`);
  if (R.frenzyT > 0) fx.push(`🥤 Frenzy ${R.frenzyT.toFixed(1)}s`);
  if (R.lureT > 0) fx.push(`🪱 Lure ${R.lureT.toFixed(1)}s`);
  if (R.hypeT > 0) fx.push(`📯 Hype x2 ${R.hypeT.toFixed(1)}s`);
  if (R.botT > 0) fx.push(`🤖 Whack-Bot ${R.botT.toFixed(1)}s`);
  if (R.megaHits > 0) fx.push(`💪 Mega x${R.megaHits}`);
  if (R.critHits > 0) fx.push(`💫 Lucky crits x${R.critHits}`);
  if (R.goldenQueue > 0) fx.push(`🔔 Golden x${R.goldenQueue}`);
  if (R.shields > 0) fx.push(`🧘 Steady x${R.shields}`);
  if (R.escShields > 0) fx.push(`🙈 Free escapes x${R.escShields}`);
  if (R.secondWind > 0) fx.push('🌬️ Second Wind ready');
  if (R.overdriveT > 0) fx.push(`🔥 OVERDRIVE x2 ${R.overdriveT.toFixed(1)}s`);
  if (RUN.extraCredit > 0) fx.push(`❤️ Extra Credit x${RUN.extraCredit}`);
  const fxs = fx.join('<br>');
  renderBountyHUD();
  $('#board-wrap').classList.toggle('onfire', capped && R.running);
  // the Mole Radar fills live as you score (it is banked at round end)
  const rp = $('#hud-radar-pct');
  if (rp && !R.ended && nextUndiscovered()) {
    const proj = Math.min(1, RUN.discovery + radarPreview(R.score));
    const txt = proj >= 1 ? '100% ✨' : Math.floor(proj * 100) + '%';
    if (rp._t !== txt) { rp._t = txt; rp.textContent = txt; $('#hud-radar-fill').style.width = proj * 100 + '%'; $('#hud-radar').classList.toggle('ready', proj >= 1); }
  }
  const fe = $('#hud-effects');
  if (fe._last !== fxs) { fe.innerHTML = fxs; fe._last = fxs; }
}

/* =====================================================================
   INPUT, LOOP, SCALING
   ===================================================================== */
function fit() {
  // the Prototype Lab bar sits above the stage (it is hidden in ?capture, so this is 0 there)
  const bar = $('.lab-bar'), top = bar ? bar.offsetHeight : 0;
  const vw = window.innerWidth, vh = window.innerHeight - top;
  SCALE = Math.min(vw / 1280, vh / 720);
  const st = $('#stage');
  st.style.transform = `scale(${SCALE})`;
  st.style.left = Math.max(0, (vw - 1280 * SCALE) / 2) + 'px';
  st.style.top = top + Math.max(0, (vh - 720 * SCALE) / 2) + 'px';
}
window.addEventListener('resize', fit);

let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (R && R.running && !PAUSED) { if (HITSTOP > 0) HITSTOP -= dt; else tick(dt); }
  requestAnimationFrame(loop);
}

function overlayOpen() { return !$('#overlay').classList.contains('hidden'); }

function initInput() {
  const board = $('#board');
  board.addEventListener('mousedown', e => {
    if (e.button !== 0 || !R || !R.running || PAUSED) return;
    e.preventDefault();
    const holeEl = e.target.closest('.hole');
    swingAt(holeEl ? +holeEl.dataset.i : -1, boardPoint(e), false);
  });
  $('#bank-btn').addEventListener('click', () => bankRound());
  document.addEventListener('click', e => { if (e.target.closest('.coach-x')) { clearTimeout($('#coach')._t); nextCoach(); } });
  $('#hud-cons').addEventListener('click', e => {
    const s = e.target.closest('[data-cons]');
    if (s) useConsumable(+s.dataset.cons);
  });
  document.addEventListener('mousemove', e => {
    const st = $('#stage').getBoundingClientRect();
    MOUSE.x = (e.clientX - st.left) / SCALE; MOUSE.y = (e.clientY - st.top) / SCALE;
    const bw = $('#board-wrap').getBoundingClientRect();
    const inside = e.clientX >= bw.left && e.clientX <= bw.right && e.clientY >= bw.top && e.clientY <= bw.bottom;
    MOUSE.overBoard = inside;
    if (R && !R.ended && !overlayOpen() && inside) { showHammer(); placeHammer(MOUSE.x, MOUSE.y); }
    else hideHammer();
    if (RUN && RUN.boss === 'blackout') {
      const bo = $('#blackout');
      bo.style.setProperty('--mx', (e.clientX - bw.left) / SCALE + 'px');
      bo.style.setProperty('--my', (e.clientY - bw.top) / SCALE + 'px');
    }
  });
  document.addEventListener('keydown', e => {
    if (e.code === 'Backquote' || e.key === 'F2') { e.preventDefault(); toggleDev(); return; }
    if (e.code === 'KeyM') { toggleMute(); return; }
    if (e.key === 'Escape' || e.code === 'KeyP') {
      if (PAUSED) resumeGame(); else if (R && R.running) pauseGame();
      else if ($('#overlay').classList.contains('howto')) showTitle();
      return;
    }
    if (!R || !R.running || PAUSED || e.repeat) return;
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); bankRound(); return; }
    if (/^Digit[1-9]$/.test(e.code)) { useConsumable(+e.code.slice(5) - 1); return; }
    let idx = -1;
    if (RUN.S.cols === 3 && NUMPAD3[e.code] !== undefined) idx = NUMPAD3[e.code];
    else if (e.code.startsWith('Key')) idx = KEYMAP[RUN.S.cols].indexOf(e.code.slice(3));
    if (idx >= 0) { e.preventDefault(); swingAt(idx, null, true); }
  });
  window.addEventListener('blur', () => { if (R && R.running && !PAUSED) pauseGame(); });
  document.addEventListener('contextmenu', e => { if (e.target.closest('#stage')) e.preventDefault(); });
}

function toggleMute() {
  META.muted = !META.muted; SFX.setMuted(META.muted); saveMeta();
  const b = $('#mute-btn'); if (b) b.textContent = META.muted ? '🔇' : '🔊';
}

function pauseGame() { if (!R || !R.running || PAUSED) return; PAUSED = true; showPause(); }
function resumeGame() { PAUSED = false; hideOverlay(); lastT = performance.now(); }
