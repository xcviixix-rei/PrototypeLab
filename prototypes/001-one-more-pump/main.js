'use strict';
window.addEventListener('error', e => {   // a failed start should say so instead of loading forever
  const b = document.getElementById('boot'); if (b && !b.classList.contains('done')) b.querySelector('.boot-s').textContent = 'Không tải được trò chơi (' + (e.message || 'lỗi không rõ') + '). Hãy tải lại trang.';
});
// DATA is defined in data/game-data.js
// ============================================================ DATA & HELPERS
const D = DATA, G = D.game;
const byId = arr => Object.fromEntries(arr.map(x => [x.id, x]));
const BT = byId(D.balloons), PU = byId(D.pumps), PA = byId(D.patches), RE = byId(D.relics), BO = byId(D.bosses), WSD = byId(D.workshop);
function parseFx(s) {
  const o = {};
  if (!s) return o;
  s.split(',').forEach(part => {
    const i = part.indexOf(':');
    const k = (i < 0 ? part : part.slice(0, i)).trim();
    if (!k) return;
    if (i < 0) { o[k] = true; return; }
    const raw = part.slice(i + 1).trim(), n = Number(raw);
    o[k] = isNaN(n) ? raw : n;
  });
  return o;
}
const FXB = Object.fromEntries(D.balloons.map(b => [b.id, parseFx(b.effect)]));
const FXR = Object.fromEntries(D.relics.map(r => [r.id, parseFx(r.effect)]));
const FXBO = Object.fromEntries(D.bosses.map(b => [b.id, parseFx(b.effect)]));
const COLOR_B = { B01:'#ff4d6d', B02:'#3456c9', B03:'#b8c4d4', B04:'#a8e6ff', B05:'#3fb6ff', B06:'#ff9ec7', B07:'#f2c14e', B08:'#9b5de5',
  B09:'#ffd166', B10:'#4b3f72', B11:'#9aa0a6', B12:'#6c757d', FINAL:'#2a6fdb' };
const $ = s => document.querySelector(s);
let rnd = Math.random;
function gauss() { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function fmt(n) {
  if (!isFinite(n)) return '∞';
  const a = Math.abs(n);
  if (a < 1000) return (a < 100 && a % 1 > 0.05) ? n.toFixed(1).replace('.', ',') : Math.round(n).toLocaleString('vi-VN');
  const units = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  const i = Math.min(Math.floor(Math.log10(a) / 3), units.length - 1);
  const v = n / Math.pow(1000, i);
  return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace('.', ',') + units[i];
}

// ============================================================ SAVE
const SAVE_KEY = 'prototype-lab:001-one-more-pump:save-v1';
const LEGACY_SAVE_KEY = 'one-more-pump-save-v1';   // key used before the game moved into the Prototype Lab (same origin)
const REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
function defaultSave() { return { stars: 0, ws: {}, worldUnlocked: 1, cleared: {}, best: {}, runs: 0, selWorld: 1,
  settings: { sound: true, motion: !REDUCED, musicVol: 0.55, sfxVol: 0.9, speed: 1, haptics: true, juice: {}, audioPick: {} } }; }
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? localStorage.getItem(LEGACY_SAVE_KEY)); if (s && typeof s === 'object') { const d = defaultSave(); return Object.assign(d, s, { settings: Object.assign(d.settings, s.settings || {}) }); } } catch (e) {}
  return defaultSave();
}
let save = loadSave();
function persist() { if (HEADLESS) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
const J = k => !(save.settings.juice && save.settings.juice[k] === false);   // juice group on/off (A/B in DEV)
const wsLevel = id => save.ws[id] || 0;
function wsCost(id) { const w = WSD[id], L = wsLevel(id) + 1; return L > w.maxLevel ? null : Math.round(w.baseCost * Math.pow(w.costGrowth, L - 1)); }

// ============================================================ AUDIO (recorded CC0 samples; soft synth only as fallback)
// AUDIO_PACK is defined in data/audio-pack.js
const AU = { ctx: null, master: null, sfx: null, echo: null, mIn: null, mFilter: null, mTens: null, mVol: null,
  buf: {}, mbuf: {}, mdec: {}, mlru: [], voices: {}, decoding: null, failed: {} };
function ac() {
  if (HEADLESS) return null;
  if (!AU.ctx) {
    try {
      const C = new (window.AudioContext || window.webkitAudioContext)();
      AU.ctx = C;
      const comp = C.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
      AU.master = C.createGain(); AU.master.connect(comp); comp.connect(C.destination);
      AU.sfx = C.createGain(); AU.sfx.connect(AU.master);
      // short slap-back "room" used by big pops
      AU.echo = C.createGain();
      const dl = C.createDelay(1), fb = C.createGain(), lp = C.createBiquadFilter();
      dl.delayTime.value = 0.085; fb.gain.value = 0.3; lp.type = 'lowpass'; lp.frequency.value = 2600;
      AU.echo.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(AU.sfx);
      // music: tracks -> low-pass (tension) -> tension/duck gain -> user volume -> master
      AU.mIn = C.createGain(); AU.mFilter = C.createBiquadFilter(); AU.mFilter.type = 'lowpass'; AU.mFilter.frequency.value = 18000; AU.mFilter.Q.value = 0.6;
      AU.mTens = C.createGain(); AU.mVol = C.createGain();
      AU.mIn.connect(AU.mFilter); AU.mFilter.connect(AU.mTens); AU.mTens.connect(AU.mVol); AU.mVol.connect(AU.master);
      applyVolumes(true);
      decodeSfx();
    } catch (e) { AU.ctx = null; }
  }
  if (AU.ctx && AU.ctx.state === 'suspended') { try { AU.ctx.resume(); } catch (e) {} }
  return AU.ctx;
}
function applyVolumes(instant) {
  if (!AU.ctx) return;
  const s = save.settings, t = AU.ctx.currentTime, k = instant ? 0.001 : 0.03;
  AU.master.gain.setTargetAtTime(s.sound ? 1 : 0, t, k);
  AU.sfx.gain.setTargetAtTime(s.sfxVol, t, k);
  AU.mVol.gain.setTargetAtTime(s.musicVol, t, k);
}
function b64buf(b64) { const bin = atob(b64), n = bin.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
function decodeB64(b64) {
  return new Promise((res, rej) => { try { const p = AU.ctx.decodeAudioData(b64buf(b64), res, rej); if (p && p.then) p.then(res, rej); } catch (e) { rej(e); } });
}
function trimLead(buf) {   // drop MP3 encoder-delay silence so transients land on time
  const n = Math.min(buf.length, 4096); let lead = n;
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 3e-4) { lead = Math.min(lead, i); break; } }
  if (lead <= 8 || lead >= n) return buf;
  const out = AU.ctx.createBuffer(buf.numberOfChannels, buf.length - lead, buf.sampleRate);
  for (let c = 0; c < buf.numberOfChannels; c++) out.getChannelData(c).set(buf.getChannelData(c).subarray(lead));
  return out;
}
function decodeSfx() {
  if (!AUDIO_PACK || AU.decoding) return AU.decoding;
  const jobs = [];
  for (const [key, e] of Object.entries(AUDIO_PACK.sfx)) {
    AU.buf[key] = e.c.map(() => []);
    e.c.forEach((cand, ci) => cand.v.forEach((b64, vi) => jobs.push(decodeB64(b64).then(b => { AU.buf[key][ci][vi] = trimLead(b); },
      () => { AU.failed[key] = (AU.failed[key] || 0) + 1; }))));
  }
  AU.decoding = Promise.all(jobs).then(() => { AU.sfxDone = true; MUSIC.refresh(); });
  return AU.decoding;
}
function ensureMusic(key, ci) {   // lazy: decoded PCM of a 60 s track is ~20 MB, keep at most 3
  const m = AU.mbuf[key] || (AU.mbuf[key] = []);
  if (m[ci]) return m[ci];
  const id = key + ':' + ci;
  if (AU.mdec[id]) return null;
  AU.mdec[id] = decodeB64(AUDIO_PACK.music[key].c[ci].d).then(b => {
    m[ci] = b; AU.mlru.push(id);
    while (AU.mlru.length > 3) {
      const old = AU.mlru.shift(); if (MUSIC.cur && MUSIC.cur.id.startsWith(old + ':')) { AU.mlru.push(old); break; }
      const [k2, c2] = old.split(':'); AU.mbuf[k2][+c2] = null; delete AU.mdec[old];
    }
    MUSIC.refresh();
  }, () => { AU.failed['m:' + key] = 1; });
  return null;
}
function pickIdx(key) {
  const mus = key.startsWith('m:'), e = AUDIO_PACK && (mus ? AUDIO_PACK.music[key.slice(2)] : AUDIO_PACK.sfx[key]);
  const n = e ? e.c.length : 0, i = ((save.settings.audioPick || {})[key]) | 0;
  return i < n ? i : 0;
}
const SND = {
  play(key, o = {}) {
    if (HEADLESS || !save.settings.sound) return null;
    const C = ac(); if (!C) return null;
    const e = AUDIO_PACK && AUDIO_PACK.sfx[key];
    const list = e && AU.buf[key] && (AU.buf[key][o.cand != null ? o.cand : pickIdx(key)] || []).filter(Boolean);
    if (!list || !list.length) { if (e && !AU.sfxDone) return null; if (SYNTH[key]) SYNTH[key](o); return null; }   // still decoding: stay silent
    const vs = AU.voices[key] || (AU.voices[key] = []);
    while (vs.length >= (e.mv || 4)) { const old = vs.shift(); try { old.stop(); } catch (err) {} }
    const src = C.createBufferSource(); src.buffer = list[(Math.random() * list.length) | 0];
    src.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - 0.5) * 2 * (o.jitter == null ? 0.03 : o.jitter));
    const g = C.createGain(); g.gain.value = (o.vol == null ? 1 : o.vol) * (e.g || 1);
    src.connect(g);
    let out = g;
    if (o.pan && C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); out = p; }
    out.connect(AU.sfx);
    if (o.echo) { const eg = C.createGain(); eg.gain.value = o.echo; out.connect(eg); eg.connect(AU.echo); }
    src.onended = () => { const i = vs.indexOf(src); if (i >= 0) vs.splice(i, 1); };
    vs.push(src);
    src.start(C.currentTime + (o.delay || 0));
    return src;
  },
};
const MUSIC = {
  want: null, cur: null, cue: 0, lastSet: 0, duckT: 0,
  set(key) { this.want = key; this.refresh(); },
  resolve(key) {   // fall back to a sibling track when one is missing or failed
    const has = k => !!(AUDIO_PACK && AUDIO_PACK.music[k] && !AU.failed['m:' + k]);
    if (!key) return null;
    if (key === 'shop') key = 'hub';
    if (has(key)) return { k: key, rate: 1 };
    if (key === 'boss' && has('party')) return { k: 'party', rate: 1.06 };
    if (key === 'lose' && has('hub')) return { k: 'hub', rate: 0.94 };
    return null;
  },
  refresh(force) {
    if (HEADLESS || !AU.ctx || !AUDIO_PACK) return;
    const r = this.resolve(this.want), ci = r ? pickIdx('m:' + r.k) : 0, id = r ? `${r.k}:${ci}:${r.rate}` : null;
    if (!force && (this.cur ? this.cur.id : null) === id) return;
    const buf = r ? ensureMusic(r.k, ci) : null;
    if (r && !buf) return;   // decoding; refresh() runs again when ready
    const C = AU.ctx, t = C.currentTime, fade = 0.8;
    if (this.cur) {
      const old = this.cur; old.g.gain.cancelScheduledValues(t); old.g.gain.setValueAtTime(old.g.gain.value, t); old.g.gain.linearRampToValueAtTime(0, t + fade);
      try { old.src.stop(t + fade + 0.05); } catch (e) {}
      this.cur = null;
    }
    if (!r) return;
    const e = AUDIO_PACK.music[r.k], cand = e.c[ci];
    const src = C.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = r.rate;
    const expected = Math.round(cand.sm * buf.sampleRate / cand.sr), extra = buf.length - expected;
    let lead = 0;   // some browsers keep the MP3 encoder delay: skip it (minus the loop's own quiet lead-in) so the loop is seamless
    if (extra > 64) {
      const d = buf.getChannelData(0), l0 = Math.round((cand.l0 || 0) * buf.sampleRate / cand.sr), n = Math.min(buf.length, extra + l0 + 64, 16384);
      let first = -1; for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 1e-4) { first = i; break; }
      lead = first < 0 ? 0 : clamp(first - l0, 0, extra);
    }
    src.loopStart = lead / buf.sampleRate; src.loopEnd = (lead + Math.min(expected, buf.length - lead)) / buf.sampleRate;
    const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(e.g || 0.5, t + fade);
    src.connect(g); g.connect(AU.mIn); src.start(t, src.loopStart);
    this.cur = { id, src, g };
  },
  tension(cue) {   // ~15 times per second from the loop: muffle and dip the music as the balloon strains
    if (!AU.ctx) return;
    const t = AU.ctx.currentTime, c = J('B') ? cue : 0;
    AU.mFilter.frequency.setTargetAtTime(Math.exp(Math.log(18000) + (Math.log(900) - Math.log(18000)) * Math.pow(c, 1.2)), t, 0.12);
    const duck = now() < this.duckT ? 0.4 : 1;
    AU.mTens.gain.setTargetAtTime((1 - 0.37 * c) * duck, t, duck < 1 ? 0.02 : 0.15);
  },
  duck(ms) { this.duckT = now() + ms; this.tension(this.cue); },
};
// soft synth fallback, used only for keys whose sample failed to decode (or when no pack is embedded)
function tone(freq, dur, type = 'sine', vol = 0.08, slide = 0, delay = 0) {
  if (HEADLESS || !save.settings.sound) return; const c = ac(); if (!c) return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 3200;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); g.connect(AU.sfx); o.start(t); o.stop(t + dur + 0.03);
}
function noise(dur, vol = 0.2, lp = 3000, hp = 200, delay = 0) {
  if (HEADLESS || !save.settings.sound) return; const c = ac(); if (!c) return;
  const len = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const s = c.createBufferSource(); s.buffer = buf;
  const f1 = c.createBiquadFilter(); f1.type = 'lowpass'; f1.frequency.value = lp;
  const f2 = c.createBiquadFilter(); f2.type = 'highpass'; f2.frequency.value = hp;
  const g = c.createGain(); g.gain.value = vol;
  s.connect(f1); f1.connect(f2); f2.connect(g); g.connect(AU.sfx); s.start(c.currentTime + delay);
}
const SYNTH = {
  pump: () => noise(0.07, 0.05, 1200, 250), squeak: o => tone(520 * (o.rate || 1), 0.07, 'sine', 0.018), creak: () => noise(0.14, 0.04, 1500, 600),
  heartbeat: () => { tone(68, 0.12, 'sine', 0.2, 0.7); tone(60, 0.12, 'sine', 0.14, 0.7, 0.2); },
  popS: () => { noise(0.22, 0.35, 4500, 90); tone(100, 0.18, 'sine', 0.2, 0.5); }, popM: () => { noise(0.3, 0.4, 4500, 70); tone(85, 0.25, 'sine', 0.24, 0.5); },
  popL: () => { noise(0.6, 0.45, 3500, 50); tone(60, 0.5, 'sine', 0.3, 0.5); }, thump: () => tone(58, 0.3, 'sine', 0.28, 0.6), hit: () => tone(70, 0.25, 'sine', 0.26, 0.5),
  popper: () => noise(0.3, 0.3, 5000, 200), confetti: () => noise(0.5, 0.04, 6000, 1500),
  tie: () => { tone(520, 0.09, 'triangle', 0.05); tone(780, 0.12, 'triangle', 0.05, 0, 0.08); }, whoosh: () => noise(0.35, 0.05, 1600, 300),
  chip: o => tone(660 * (o.rate || 1), 0.07, 'triangle', 0.05), ting: o => tone(1320 * (o.rate || 1), 0.14, 'sine', 0.05), sparkle: () => tone(1760, 0.08, 'sine', 0.03),
  coin: () => { tone(988, 0.06, 'triangle', 0.05); tone(1319, 0.09, 'triangle', 0.045, 0, 0.06); },
  jWin: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.06, 0, i * 0.11)),
  jLose: () => [440, 349, 262].forEach((f, i) => tone(f, 0.22, 'triangle', 0.05, 0, i * 0.16)), jBoss: () => tone(110, 0.35, 'sine', 0.2, 0.7),
  cheer: () => noise(0.9, 0.05, 3000, 600), horn: () => tone(440, 0.45, 'sawtooth', 0.025, 1.05), hornSad: () => tone(440, 0.7, 'sawtooth', 0.025, 0.7),
  deflate: () => tone(640, 0.9, 'sawtooth', 0.02, 0.4), cards: () => noise(0.14, 0.06, 4000, 900),
  click: () => tone(900, 0.03, 'sine', 0.025), tick: () => tone(1400, 0.03, 'sine', 0.03),
};
const SFX = { buy() { SND.play('coin'); }, win() { SND.play('jWin'); }, lose() { SND.play('jLose'); } };

// ============================================================ ART (Kenney CC0 UI/backgrounds/planets, AJ Ashton + Openclipart + OpenGameArt CC0 sprites,
//                                                              game-icons.net CC BY 3.0 icons, Baloo 2 OFL font; credits in Help)
// ART_PACK is defined in data/art-pack.js
const ART = { on: false, img: {}, icon: {}, bal: {}, thumb: {}, sil: null, pump: null, comp: null, svgImg: {}, bg: { key: '', cv: null }, deco: [], worldThumb: {} };
const BAL_GEO = { cw: 600, ch: 838, cx: 292, cy: 370, bodyH: 716, kx: 360, ky: 832 };   // AJ toy balloon: crop, body centre, knot
const hex2rgb = h => { if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
function rgb2hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; }
  return [h, s, l];
}
function hsl2rgb([h, s, l]) {
  h = ((h % 360) + 360) % 360 / 360; s = clamp(s, 0, 1); l = clamp(l, 0, 1);
  if (!s) return [l, l, l].map(v => Math.round(v * 255));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(v * 255));
}
const rgbHex = a => '#' + a.map(v => v.toString(16).padStart(2, '0')).join('');
const recolorSvg = (svg, fn) => svg.replace(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi, m => rgbHex(hsl2rgb(fn(...rgb2hsl(hex2rgb(m))))));
const BAL_FX = {   // HSL remaps of the AJ balloon SVGs, picked by eye in a side-by-side test
  silver: (h, s, l) => [h, s * 0.08, 0.2 + l * 0.85], cyan: (h, s, l) => [h - 22, s, l + 0.08], pink: (h, s, l) => [h - 16, s * 0.9, l + 0.26],
  gold: (h, s, l) => [h - 7, Math.min(1, s * 1.08), l - 0.05], violet: (h, s, l) => [h - 32, s, l], storm: (h, s, l) => [h + 28, s * 0.55, l * 0.55],
  grey: (h, s, l) => [h, 0, 0.12 + l * 0.9], lead: (h, s, l) => [h - 8, s * 0.2, l * 0.62] };
const BAL_SPEC = { B01: ['Red'], B02: ['Blue'], B03: ['Blue', 'silver'], B05: ['Blue', 'cyan'], B06: ['Red', 'pink'], B07: ['Yellow', 'gold'], B08: ['Purple', 'violet'],
  B09: ['White'], B10: ['Blue', 'storm'], B11: ['Blue', 'grey'], B12: ['Blue', 'lead'], FINAL: ['Blue'], GOLD: ['Yellow', 'gold'] };
const ICON_R = { R01: 'straw', R02: 'cake', R03: 'magnet', R04: 'gloves', R05: 'boxburst', R06: 'magnifier', R07: 'partyhat', R08: 'clover', R09: 'chimes', R10: 'stamp',
  R11: 'stethoscope', R12: 'tube', R13: 'hourglass', R14: 'bow', R15: 'fan', R16: 'firstaid', R17: 'horn', R18: 'balloondog', R19: 'feather', R20: 'candy',
  R21: 'moon', R22: 'goggles', R23: 'flask', R24: 'firework', R25: 'map', R26: 'umbrella', R27: 'gaspump', R28: 'glassheart', R29: 'rocket', R30: 'fallstar' };
const ICON_P = { P01: 'plaster', P02: 'gauge', P03: 'goo', P04: 'balloons', P05: 'valve', P06: 'knot', P07: 'pin', P08: 'aerosol', P09: 'scissors', P10: 'crystal' };
const ICON_U = { U01: 'handpump', U02: 'bellows', U03: 'crosshair', U04: 'bolt', U05: 'generator' };
// DOM helpers (icons are an inline SVG sprite; they inherit the text colour)
const ic = (k, cls) => (ART_PACK && ART_PACK.icons[k]) ? `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${k}"/></svg>` : '';
const kst = () => ART_PACK ? '<i class="kst" aria-hidden="true"></i>' : '*';
const relicIc = id => `<span class="badge bg-${RE[id].rarity}">${ic(ICON_R[id])}</span>`;
const patchIc = id => `<span class="badge bg-P">${ic(ICON_P[id])}${id === 'P04' ? '<i class="btag">+1</i>' : id === 'P06' ? '<i class="btag">×2</i>' : ''}</span>`;
const pumpIc = id => `<span class="badge bg-X">${ic(ICON_U[id])}</span>`;
const balIc = id => ART.thumb[id] ? `<img class="balic" src="${ART.thumb[id]}" alt="">` : `<span class="dot" style="background:${COLOR_B[id] || '#999'}"></span>`;
function loadImg(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; }); }
async function gpuCopy(src) {   // ImageBitmap = GPU-friendly source for per-frame drawImage (canvases read back with getImageData can fall to software)
  if (!src || !window.createImageBitmap) return src;
  try { const bm = await createImageBitmap(src); bm.naturalWidth = bm.width; bm.naturalHeight = bm.height; bm.complete = true; return bm; } catch (e) { return src; }
}
const svgUri = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
function alphaBox(cv) {   // opaque bounding box of a canvas
  const x = cv.getContext('2d'), d = x.getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
  for (let y = 0; y < cv.height; y++) for (let i = 0; i < cv.width; i++) if (d[(y * cv.width + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? [0, 0, cv.width, cv.height] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
function artInit() {
  if (!ART_PACK || HEADLESS) return;
  ART.on = true;
  if (ART_PACK.font) { const st = document.createElement('style'); st.textContent = ART_PACK.font; document.head.appendChild(st); }
  const holder = document.createElement('div'); holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  holder.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg">' + Object.entries(ART_PACK.icons).map(([k, d]) => `<symbol id="i-${k}" viewBox="0 0 512 512"><path d="${d}"/></symbol>`).join('') + '</svg>';
  document.body.prepend(holder);
  const root = document.documentElement.style;
  for (const [k, e] of Object.entries(ART_PACK.img)) {
    root.setProperty('--img-' + k, `url("${e.d}")`);
    const n = ART_PACK.nine[k]; if (n) root.setProperty('--bi-' + k, `url("${e.d}") ${n.join(' ')} fill`);
    const im = new Image(); im.src = e.d; ART.img[k] = im;
  }
  for (const [k, d] of Object.entries(ART_PACK.icons)) ART.icon[k] = new Path2D(d);
  const fav = document.querySelector('link[rel=icon]');
  if (fav && ART_PACK.icons.balloons) fav.href = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#ff4d6d" d="${ART_PACK.icons.balloons}"/></svg>`);
  document.body.classList.add('skinned');
  ART.ready = artBuild().then(() => { buildWorldThumbs(); STAGE.bgWorld = 0; renderAll(); if ($('#ovHub').classList.contains('show')) renderHub(); if (run && run.shop && $('#ovShop').classList.contains('show')) renderShop(); ART.bg.key = ''; })
    .catch(e => console.error('art build failed', e));
}
async function artBuild() {
  try { await document.fonts.load('800 64px "Baloo 2"'); } catch (e) {}
  const S = ART_PACK.svg, base = {};
  for (const c of ['White', 'Red', 'Blue', 'Yellow', 'Purple']) if (S['bal' + c]) base[c] = S['bal' + c];
  // white silhouette (flash / strain overlay): any AJ balloon, alpha -> solid white
  if (base.White) {
    const im = await loadImg(svgUri(base.White)), cv = document.createElement('canvas'); cv.width = BAL_GEO.cw; cv.height = BAL_GEO.ch;
    const x = cv.getContext('2d'); x.drawImage(im, 0, 0, BAL_GEO.cw, BAL_GEO.ch, 0, 0, BAL_GEO.cw, BAL_GEO.ch);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); ART.sil = cv;
  }
  const earth = ART.img.planetEarth;
  for (const [id, [b, fx]] of Object.entries(BAL_SPEC)) {
    if (!base[b]) continue;
    let im; try { im = await loadImg(svgUri(fx ? recolorSvg(base[b], BAL_FX[fx]) : base[b])); } catch (e) { console.warn('art: balloon ' + id); continue; }
    const cv = document.createElement('canvas'); cv.width = BAL_GEO.cw; cv.height = BAL_GEO.ch;
    const x = cv.getContext('2d'); x.drawImage(im, 0, 0, BAL_GEO.cw, BAL_GEO.ch, 0, 0, BAL_GEO.cw, BAL_GEO.ch);
    const R = BAL_GEO.bodyH / 2;
    x.save(); x.globalCompositeOperation = 'source-atop';
    if (id === 'B09') {   // clear balloon full of confetti
      const cs = ['#ef476f', '#06d6a0', '#118ab2', '#ffd166', '#9b5de5'];
      for (let i = 0; i < 70; i++) { const a = i * 2.39996, d = Math.sqrt((i + 0.5) / 70) * R * 0.86; x.save(); x.translate(BAL_GEO.cx + Math.cos(a) * d * 0.78, BAL_GEO.cy + Math.sin(a) * d); x.rotate(a * 3); x.fillStyle = cs[i % cs.length]; x.globalAlpha = 0.85; x.fillRect(-11, -7, 22, 14); x.restore(); }
    } else if (id === 'B10' && ART.icon.electric) {   // storm balloon: lightning
      x.save(); x.translate(BAL_GEO.cx - 150, BAL_GEO.cy - 170); x.scale(300 / 512, 340 / 512); x.fillStyle = 'rgba(255,224,102,.95)'; x.shadowColor = 'rgba(255,230,120,.9)'; x.shadowBlur = 30; x.fill(ART.icon.electric); x.restore();
    } else if (id === 'B11') {   // mystery balloon
      x.fillStyle = 'rgba(255,255,255,.92)'; x.font = '800 380px "Baloo 2", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', BAL_GEO.cx + 10, BAL_GEO.cy + 30);
    } else if (id === 'FINAL' && earth && earth.complete) {   // planet balloon: a globe printed on a balloon
      x.globalAlpha = 1; const d = BAL_GEO.bodyH * 1.02; x.drawImage(earth, BAL_GEO.cx - d * 0.42, BAL_GEO.cy - d * 0.5, d * 0.84, d);
      x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(10,30,90,.18)'; x.fillRect(0, 0, BAL_GEO.cw, BAL_GEO.ch);   // deepen the oceans a little
    }
    x.restore();
    if ((id === 'FINAL' || id === 'B09') && base.White) {   // keep the glossy highlight on top
      const hi = await loadImg(svgUri(base.White)); x.globalAlpha = id === 'FINAL' ? 0.22 : 0.3; x.drawImage(hi, 0, 0, BAL_GEO.cw, BAL_GEO.ch, 0, 0, BAL_GEO.cw, BAL_GEO.ch); x.globalAlpha = 1;
    }
    ART.bal[id] = cv;
  }
  if (ART.img.bubble) ART.bal.B04 = ART.img.bubble;
  // small balloon thumbnails for the DOM (queue, bag, shop)
  for (const id of Object.keys(COLOR_B)) {
    const spr = ART.bal[id]; if (!spr) continue;
    const t = document.createElement('canvas'); t.width = 42; t.height = 56; const x = t.getContext('2d');
    if (id === 'B04') x.drawImage(spr, 1, 8, 40, 40); else x.drawImage(spr, 0, 0, BAL_GEO.cw, BAL_GEO.ch, 1, 0, 40, 56);
    ART.thumb[id] = t.toDataURL('image/png');
  }
  // pump: rasterise, crop to its art, find the barrel top (where the rod goes in) and the hose outlet
  for (const [key, svg] of [['pump', S.pump], ['comp', S.compressor]]) {
    if (!svg) continue;
    let im; try { im = await loadImg(svgUri(svg)); } catch (e) { console.warn('art: could not load ' + key); continue; }
    const sc = key === 'pump' ? 3 : 0.5;
    const w0 = Math.round((im.naturalWidth || im.width) * sc), h0 = Math.round((im.naturalHeight || im.height) * sc);
    const cv = document.createElement('canvas'); cv.width = w0; cv.height = h0; cv.getContext('2d').drawImage(im, 0, 0, w0, h0);
    const [bx, by, bw, bh] = alphaBox(cv), out = document.createElement('canvas'); out.width = bw; out.height = bh; out.getContext('2d').drawImage(cv, bx, by, bw, bh, 0, 0, bw, bh);
    const d = out.getContext('2d').getImageData(0, 0, bw, bh).data, width = y => { let a = -1, b = -1; for (let i = 0; i < bw; i++) if (d[(y * bw + i) * 4 + 3] > 60) { if (a < 0) a = i; b = i; } return a < 0 ? 0 : b - a + 1; };
    let capY = 0;
    if (key === 'pump') {   // the rod is the longest run of very thin rows; the barrel cap starts right below it
      let best = [0, 0], run0 = -1;
      for (let y = 0; y < bh * 0.6; y++) { const thin = width(y) > 0 && width(y) < bw * 0.08; if (thin && run0 < 0) run0 = y; if (!thin && run0 >= 0) { if (y - run0 > best[1] - best[0]) best = [run0, y]; run0 = -1; } }
      capY = best[1] || Math.round(bh * 0.12);
    }
    let outX = 0, outY = bh - 1; for (let y = Math.floor(bh * 0.82); y < bh; y++) { for (let i = bw - 1; i >= 0; i--) if (d[(y * bw + i) * 4 + 3] > 60) { if (i > outX) { outX = i; outY = y; } break; } }
    ART[key] = { cv: await gpuCopy(out), w: bw, h: bh, capY, outX, outY };   // the measured canvas was read back; draw from a clean copy
  }
  for (const id of Object.keys(ART.bal)) ART.bal[id] = await gpuCopy(ART.bal[id]);
  if (ART.sil) ART.sil = await gpuCopy(ART.sil);
  for (const k of ['bunting', 'streamers', 'hotair1', 'hotair2', 'hotair3']) if (S[k]) { try { ART.svgImg[k] = await loadImg(svgUri(S[k])); } catch (e) {} }
}
function drawIcon(k, x, y, size, color) {
  const p = ART.icon[k]; if (!p) return;
  ctx.save(); ctx.translate(x - size / 2, y - size / 2); ctx.scale(size / 512, size / 512); ctx.fillStyle = color; ctx.fill(p); ctx.restore();
}
function drawBadge(k, x, y, size) {   // Kenney round button with a game-icons glyph, for canvas
  const r = ART.img.round; if (r && r.complete) ctx.drawImage(r, x - size / 2, y - size / 2, size, size);
  drawIcon(k, x, y - size * 0.06, size * 0.56, '#4b4f66');
}

// ============================================================ RUN STATE
let HEADLESS = false;
let run = null;
let LOG = [];
const UI = {};
function emit(ev, p) { if (HEADLESS) return; if (UI[ev]) UI[ev](p); }
const hasRelic = id => !!run && run.relics.includes(id);
function relicSum(key) { let s = 0; if (!run) return 0; for (const id of run.relics) { const f = FXR[id]; if (key in f && typeof f[key] === 'number') s += f[key]; } return s; }
const bossFx = () => (run && run.boss) ? FXBO[run.boss] : {};
const windMap = () => hasRelic('R25');
const W = () => D.worlds[run.world - 1];
const worldScale = w => Math.pow(G.worldScaleBase, w - 1);
function capMult() { let m = W().capMult; const b = bossFx(); if (b.capMult) m *= 1 - (1 - b.capMult) * (windMap() ? 0.5 : 1); return m; }
function airMult() { let m = 1 + 0.10 * wsLevel('WS01'); if (hasRelic('R27')) m *= 2; m *= PU[run.pump].mult; return m * worldScale(run.world); }
function patchCap() { return G.patchSlots + wsLevel('WS09'); }
function balloonsFor(bossId) {
  let n = G.balloonsPerParty + wsLevel('WS03') + (hasRelic('R13') ? 1 : 0);
  const b = bossId ? FXBO[bossId] : {};
  if (b.balloonsDelta) n += b.balloonsDelta < 0 ? Math.round(b.balloonsDelta * (windMap() ? 0.5 : 1)) : b.balloonsDelta;
  return Math.max(1, n);
}
function quotaFor(world, party, bossId) {
  let q = G.quotaBase * Math.pow(G.quotaGrowth, party - 1) * D.worlds[world - 1].quotaFactor;
  const f = bossId ? FXBO[bossId] : {};
  if (f.quotaMult) q *= 1 + (f.quotaMult - 1) * (windMap() ? 0.5 : 1);
  return Math.ceil(q - 1e-9) * worldScale(world);
}
function bossMinPumps() { const b = bossFx(); return b.minPumps ? (windMap() ? Math.ceil(b.minPumps / 2) : b.minPumps) : 0; }
function bossMaxPumps() { const b = bossFx(); return b.maxPumps ? b.maxPumps + (windMap() ? 4 : 0) : 0; }
function bossTimer() { const b = bossFx(); return b.timer ? b.timer * (windMap() ? 1.5 : 1) : 0; }
function infoHidden() { return !!bossFx().noInfo && !windMap(); }
function tellsHidden() { return !!bossFx().noInfo; }
function pickBoss(party) {
  if (party === G.partiesPerRun) return W().finalBoss;
  if (party % 3 === 0) { const pool = D.bosses.filter(b => b.id !== 'BSF').map(b => b.id); return pool[Math.floor(rnd() * pool.length)]; }
  return null;
}

function newRun(world) {
  const bag = [];
  for (const [id, c] of Object.entries(G.startingBag)) for (let i = 0; i < c; i++) bag.push(id);
  run = { world, party: 0, tickets: G.startingTickets + 2 * wsLevel('WS04'), bag, relics: [], patches: [], pump: 'U01',
    partyAir: 0, quota: 0, queue: [], cur: null, boss: null, streak: 0, tiesRun: 0, hornReady: false, typesTied: new Set(),
    nextTieMult: 1, afterPopT: 0, gloveUsed: false, failSaveUsed: false, reviveUsed: false, starsEarned: 0, cleared: 0,
    forecastN: 0, revealCount: 0, shop: null, over: false, won: false, stats: { pumps: 0, ties: 0, pops: 0, air: 0, best: 0 } };
  startParty(1);
}
function drawBalloons(n) { const out = []; let pool = []; while (out.length < n) { if (!pool.length) pool = shuffle(run.bag.slice()); out.push(pool.pop()); } return out; }
function startParty(p) {
  run.party = p; run.boss = pickBoss(p); run.partyAir = 0; run.typesTied = new Set(); run.gloveUsed = false; run.revealCount = 0;
  run.quota = quotaFor(run.world, p, run.boss); run.cur = null;
  run.queue = run.boss === 'BSF' ? ['FINAL'] : drawBalloons(balloonsFor(run.boss));
  if (hasRelic('R18')) run.partyAir = run.quota * 0.10;
  if (hasRelic('R16') && run.patches.length < patchCap()) run.patches.push('P01');
  emit('partyStart');
}
function sampleT(cap, s) { const z = clamp(gauss(), -G.zClip, G.zClip); return Math.max(1, Math.round(cap * (1 + s * z))); }
const effT = b => b.T2 == null ? b.T : Math.min(b.T, b.T2);
function makeBalloon(typeId) {
  if (typeId === 'FINAL') return finalBalloon();
  const b = { id: typeId, shownId: typeId, stress: 0, pumps: 0, value: 0, free: 0, T: 0, T2: null, exact: false, window: null,
    golden: false, glue: 0, warned: false, start: now(), done: false, popped: false };
  if (FXB[typeId].mystery) { const pool = D.balloons.filter(x => x.id !== 'B11' && x.id !== 'B12').map(x => x.id); b.id = pool[Math.floor(rnd() * pool.length)]; b.shownId = 'B11'; }
  const bt = BT[b.id], cap = bt.C * capMult();
  b.T = sampleT(cap, bt.s) + run.afterPopT;
  if (FXB[b.id].twin) b.T2 = sampleT(cap, bt.s) + run.afterPopT;
  run.afterPopT = 0;
  b.golden = b.id === 'B07' || (hasRelic('R30') && rnd() < FXR.R30.goldenChance);
  let g = bt.g + relicSum('growthAdd');
  if (hasRelic('R19') && ['B03', 'B04'].includes(b.id)) g += FXR.R19.add;
  b.g = g; b.v = bt.v + relicSum('flatV'); b.nextPump = b.v;
  let w = 0;
  if (hasRelic('R06')) w = FXR.R06.window;
  if (run.pump === 'U03') w = w ? w - 2 : 9;
  if (w) { const T = effT(b), off = Math.floor(rnd() * w), lo = Math.max(1, T - off); b.window = [lo, lo + w - 1]; }
  if (run.forecastN > 0) { run.forecastN--; const T = effT(b); b.window = [Math.max(1, T - 1), T + 1]; }
  if (hasRelic('R22') && run.revealCount < FXR.R22.revealFirst) { b.exact = true; run.revealCount++; }
  return b;
}
function finalBalloon() {
  const cap = 30 * capMult(), g = 1.12, n = 24, Vn = (Math.pow(g, n) - 1) / (g - 1);
  const b = { id: 'FINAL', shownId: 'FINAL', stress: 0, pumps: 0, value: 0, free: 0, T: sampleT(cap, 0.15), T2: null, exact: false, window: null,
    golden: false, glue: 0, warned: false, start: now(), done: false, popped: false, final: true, g };
  b.v = run.quota * 1.05 / (Vn * airMult()); b.nextPump = b.v;
  return b;
}
function nextBalloon() { if (!run.queue.length || run.cur) return; run.cur = makeBalloon(run.queue.shift()); emit('newBalloon', run.cur); }
function warnChance() { const sh = [0, 0, 0.20, 0.35][wsLevel('WS02')] || 0; const st = hasRelic('R11') ? FXR.R11.warn : 0; return 1 - (1 - sh) * (1 - st); }

function pumpAction() {
  const b = run && run.cur; if (!b || b.done) return;
  const k = PU[run.pump].perAction;
  for (let i = 0; i < k; i++) { if (!pumpOnce()) return; }
}
function pumpOnce() {
  const b = run.cur, bf = bossFx();
  if (bf.randomPop && rnd() < bf.randomPop * (windMap() ? 0.5 : 1)) { popBalloon('pin'); return false; }
  let counted = true, lucky = false;
  if (b.free > 0) { b.free--; counted = false; }
  else if (hasRelic('R08') && rnd() < FXR.R08.freeChance) { counted = false; lucky = true; }
  const maxP = bossMaxPumps();
  if ((counted && b.stress + 1 > effT(b)) || (maxP && counted && b.stress + 1 > maxP)) { popBalloon('burst'); return false; }
  if (counted) b.stress++;
  b.pumps++; run.stats.pumps++;
  let add = b.nextPump * airMult();
  if (hasRelic('R09') && b.pumps > FXR.R09.after) add *= FXR.R09.lateMult;
  b.value += add;
  const gNow = (hasRelic('R29') && b.pumps >= FXR.R29.growthBoostAfter) ? 1 + 2 * (b.g - 1) : b.g;
  b.nextPump *= gNow;
  if (b.shownId === 'B11' && b.pumps >= FXB.B11.mystery) { b.shownId = b.id; emit('reveal', b); }
  if (!b.warned && b.stress === effT(b) && rnd() < warnChance()) { b.warned = true; emit('warn', b); }
  emit('pumped', { b, free: !counted, lucky });
  return true;
}
function tieBalloon(opts = {}) {
  const b = run && run.cur; if (!b || b.done) return;
  b.done = true;
  // notes are UI-only payload: {t: label, m: multiplier, r: relic id, pct, bad, zero, tk: tickets}; the math is unchanged
  const notes = []; let mult = 1;
  if (b.golden) { mult *= 3; notes.push({ t: 'Bóng vàng', m: 3, gold: true }); }
  if (run.nextTieMult > 1) { const m = run.nextTieMult; mult *= m; notes.push({ t: 'Nhân đôi', m }); run.nextTieMult = 1; }
  run.tiesRun++;
  if (hasRelic('R02') && run.tiesRun % FXR.R02.everyNthTie === 0) { mult *= FXR.R02.mult; notes.push({ t: 'Bánh sinh nhật', m: FXR.R02.mult, r: 'R02' }); }
  const T = effT(b);
  if (hasRelic('R14') && b.stress > 0 && b.stress >= FXR.R14.closeCall * T) { mult *= FXR.R14.mult; notes.push({ t: 'Suýt nổ!', m: FXR.R14.mult, r: 'R14' }); }
  if (hasRelic('R21') && b.stress === T) { mult *= FXR.R21.perfect; notes.push({ t: 'Hoàn hảo!', m: FXR.R21.perfect, r: 'R21' }); }
  if (hasRelic('R07')) { const bonus = Math.min(FXR.R07.max, FXR.R07.streak * run.streak); if (bonus > 0) { mult *= 1 + bonus; notes.push({ t: `Chuỗi +${Math.round(bonus * 100)}%`, m: 1 + bonus, r: 'R07', pct: true }); } }
  if (run.hornReady) { mult *= FXR.R17.mult; notes.push({ t: 'Kèn tiệc', m: FXR.R17.mult, r: 'R17' }); run.hornReady = false; }
  run.typesTied.add(b.id);
  if (hasRelic('R10')) { const k = run.typesTied.size; mult *= 1 + FXR.R10.variety * k; notes.push({ t: `Tem sưu tầm +${k * 8}%`, m: 1 + FXR.R10.variety * k, r: 'R10', pct: true }); }
  if (opts.timeout) { mult *= 0.5; notes.push({ t: 'Hết giờ', m: 0.5, bad: true }); }
  let bank = b.value * mult;
  const minP = bossMinPumps();
  if (minP && b.pumps < minP) { bank = 0; notes.push({ t: `Khách khó tính: cần ít nhất ${minP} nhát`, zero: true, bad: true }); }
  run.partyAir += bank; run.stats.air += bank; run.stats.ties++; run.stats.best = Math.max(run.stats.best, bank);
  const fx = FXB[b.id] || {};
  if (fx.tieTickets) { run.tickets += fx.tieTickets; notes.push({ t: `+${fx.tieTickets} vé`, tk: fx.tieTickets }); }
  if (hasRelic('R03') && b.pumps >= FXR.R03.minPumps) { run.tickets += FXR.R03.tieTicket; notes.push({ t: '+1 vé (Nam châm)', tk: FXR.R03.tieTicket, r: 'R03' }); }
  run.streak++;
  if (hasRelic('R17') && run.streak % FXR.R17.streakBurst === 0) run.hornReady = true;
  logBalloon(b, opts.glove ? 'găng chặn nổ' : (opts.timeout ? 'hết giờ' : 'buộc'), bank);
  emit('tied', { b, bank, notes, glove: !!opts.glove });
  afterBalloon();
}
function popBalloon(reason) {
  const b = run && run.cur; if (!b || b.done) return;
  if (hasRelic('R04') && !run.gloveUsed && reason !== 'pinPatch' && !b.final) { run.gloveUsed = true; tieBalloon({ glove: true }); return; }
  b.done = true; b.popped = true;
  let keep = relicSum('popKeep') + ((FXB[b.id] || {}).popKeep || 0) + b.glue;
  if (run.boss && hasRelic('R26')) keep += FXR.R26.bossPopKeep;
  if (reason === 'pinPatch') keep = Math.max(keep, 1);
  keep = Math.min(1, keep);
  let bank = b.value * keep; const notes = [];
  if (keep > 0) notes.push({ t: `Giữ lại ${Math.round(keep * 100)}%`, keep });
  const cf = FXB[b.id] || {};
  if (cf.popBonus && b.pumps >= (cf.minPumps || 0)) { const add = b.value * cf.popBonus; bank += add; notes.push({ t: 'Pháo giấy +120%', add }); }
  if (hasRelic('R24')) { const add = FXR.R24.popSquare * b.pumps * b.pumps * airMult(); bank += add; notes.push({ t: 'Pháo hoa mini', add, r: 'R24' }); }
  run.partyAir += bank; run.stats.air += bank; run.stats.pops++;
  run.streak = 0; run.hornReady = false;
  if (hasRelic('R15')) run.afterPopT += FXR.R15.afterPopT;
  logBalloon(b, reason === 'pinPatch' ? 'kim châm' : (reason === 'pin' ? 'kim lạc' : 'nổ'), bank);
  emit('popped', { b, bank, notes, reason });
  afterBalloon();
}
function afterBalloon() {
  const last = run.cur; run.cur = null;
  if (last && last.final && !last.popped && run.partyAir >= run.quota) { partyWon(); return; }
  if (run.partyAir >= run.quota) { partyWon(); return; }
  if (!run.queue.length) {
    if (hasRelic('R28') && !run.failSaveUsed) { run.failSaveUsed = true; run.queue.push(...drawBalloons(FXR.R28.failSave)); emit('rescue', 'Trái tim bóng bay: +2 bóng'); emit('next'); return; }
    if (wsLevel('WS07') && !run.reviveUsed && run.boss !== 'BSF') { run.reviveUsed = true; run.queue.push(...drawBalloons(2)); emit('rescue', 'Hơi thở thứ hai: +2 bóng'); emit('next'); return; }
    partyLost(); return;
  }
  emit('next');
}
function partyWon() {
  const boss = !!run.boss, unused = run.queue.length;
  const reward = G.partyReward + (boss ? G.bossReward : 0) + unused * G.unusedBalloonTicket;
  run.tickets += reward;
  const stars = (boss ? G.starPerBoss : G.starPerParty) * W().starMult;
  run.starsEarned += stars; run.cleared++;
  emit('partyWon', { reward, unused, stars });
  if (run.party >= G.partiesPerRun) endRun(true); else openShop();
}
function partyLost() { emit('partyLost'); endRun(false); }
function endRun(win) {
  run.over = true; run.won = win;
  let stars = run.starsEarned, first = false;
  const key = 'W' + run.world;
  if (win && !save.cleared[key]) { first = true; stars += G.worldFirstClearStars * run.world; save.cleared[key] = true; if (run.world < D.worlds.length) save.worldUnlocked = Math.max(save.worldUnlocked, run.world + 1); }
  stars = Math.round(stars * 10) / 10;
  save.stars = Math.round((save.stars + stars) * 10) / 10; save.runs++;
  save.best[key] = Math.max(save.best[key] || 0, run.cleared);
  run.starsTotal = stars; run.firstClear = first;
  persist();
  emit('runEnd', { win, stars, first });
}

// ============================================================ PATCHES
function usePatch(i) {
  if (!run || run.over) return false;
  const id = run.patches[i]; if (!id) return false;
  const b = run.cur;
  const needBalloon = !['P04', 'P06', 'P10'].includes(id);
  if (needBalloon && (!b || b.done)) return false;
  if (id === 'P09' && b.pumps > 0) { emit('toast', 'Chỉ dùng Kéo khi bóng chưa bơm nhát nào'); return false; }
  run.patches.splice(i, 1);
  switch (id) {
    case 'P01': b.T += 3; if (b.T2 != null) b.T2 += 3; break;
    case 'P02': b.exact = true; break;
    case 'P03': b.glue = Math.max(b.glue, 0.6); break;
    case 'P04': run.queue.push(...drawBalloons(1)); break;
    case 'P05': b.stress = Math.max(0, b.stress - 4); b.warned = false; break;
    case 'P06': run.nextTieMult = 2; break;
    case 'P07': emit('patchUsed', id); popBalloon('pinPatch'); return true;
    case 'P08': b.free += 3; break;
    case 'P09': run.cur = makeBalloon(drawBalloons(1)[0]); emit('newBalloon', run.cur); break;
    case 'P10': run.forecastN = 3; break;
  }
  emit('patchUsed', id);
  return true;
}

// ============================================================ SHOP
function relicPool() {
  const tiers = ['C', 'U']; if (wsLevel('WS06') >= 1) tiers.push('R'); if (wsLevel('WS06') >= 2) tiers.push('L');
  return D.relics.filter(r => tiers.includes(r.rarity) && !run.relics.includes(r.id));
}
function weightedPick(list) {
  const w = list.map(r => G.rarityWeight[r.rarity]); let t = w.reduce((a, b) => a + b, 0) * rnd();
  for (let i = 0; i < list.length; i++) { t -= w[i]; if (t <= 0) return list[i]; }
  return list[list.length - 1];
}
function balloonUnlocked(b) {
  const lv = wsLevel('WS05');
  return b.unlock === 'Có sẵn' || (b.unlock === 'Danh mục bóng 1' && lv >= 1) || (b.unlock === 'Danh mục bóng 2' && lv >= 2) || (b.unlock === 'Danh mục bóng 3' && lv >= 3);
}
const pumpUnlocked = p => p.unlock === 'Có sẵn' || (p.unlock === 'Thế giới 2' && save.worldUnlocked >= 2);
const discount = base => Math.max(1, base - (hasRelic('R20') ? FXR.R20.discount : 0));
const relicPrice = id => discount(G.relicPrice[RE[id].rarity]);
const relicSell = id => Math.floor(G.relicPrice[RE[id].rarity] * G.sellRatio);
function rollShop(s) {
  s.relics = []; s.patches = []; s.pack = null; s.pump = null; s.sold = {};
  let pool = relicPool();
  const nRel = G.shopRelicSlots + (wsLevel('WS08') >= 1 ? 1 : 0);
  for (let i = 0; i < nRel && pool.length; i++) { const r = weightedPick(pool); s.relics.push(r.id); pool = pool.filter(x => x.id !== r.id); }
  for (let i = 0; i < G.shopPatchSlots; i++) s.patches.push(D.patches[Math.floor(rnd() * D.patches.length)].id);
  const packs = D.balloons.filter(b => b.rarity !== 'Starter' && balloonUnlocked(b));
  s.pack = packs[Math.floor(rnd() * packs.length)].id;
  if (run.party >= 1 && rnd() < G.shopPumpChance) {
    const pl = D.pumps.filter(p => p.id !== 'U01' && p.id !== run.pump && pumpUnlocked(p));
    if (pl.length) s.pump = pl[Math.floor(rnd() * pl.length)].id;
  }
}
function openShop() { run.shop = { rerolls: 0, removed: false }; rollShop(run.shop); emit('shop'); }
function rerollCost() { return Math.max(0, G.rerollBase - (wsLevel('WS08') >= 2 ? 1 : 0)) + run.shop.rerolls * G.rerollStep; }
function shopReroll() { const c = rerollCost(); if (run.tickets < c) return false; run.tickets -= c; run.shop.rerolls++; rollShop(run.shop); return true; }
function buy(kind, idx) {
  const s = run.shop; let cost = 0, id = null;
  if (s.sold[kind + idx]) return false;
  if (kind === 'relic') { id = s.relics[idx]; cost = relicPrice(id); if (run.relics.length >= G.relicSlots) return false; }
  else if (kind === 'patch') { id = s.patches[idx]; cost = discount(PA[id].price); if (run.patches.length >= patchCap()) return false; }
  else if (kind === 'pack') { id = s.pack; cost = discount(BT[id].price); }
  else if (kind === 'pump') { id = s.pump; cost = discount(PU[id].price); }
  if (!id || run.tickets < cost) return false;
  run.tickets -= cost; s.sold[kind + idx] = true;
  if (kind === 'relic') run.relics.push(id);
  if (kind === 'patch') run.patches.push(id);
  if (kind === 'pack') run.bag.push(id, id);
  if (kind === 'pump') run.pump = id;
  return true;
}
function sellRelic(i) { const id = run.relics[i]; if (!id) return false; run.tickets += relicSell(id); run.relics.splice(i, 1); return true; }
function removeFromBag(typeId) {
  if (run.shop.removed || run.tickets < G.removeBalloonPrice) return false;
  const i = run.bag.indexOf(typeId); if (i < 0 || run.bag.length <= G.balloonsPerParty) return false;
  run.tickets -= G.removeBalloonPrice; run.bag.splice(i, 1); run.shop.removed = true; return true;
}
function leaveShop() { run.shop = null; startParty(run.party + 1); }

// ============================================================ PLAYTEST LOG
function now() { return (typeof performance !== 'undefined') ? performance.now() : Date.now(); }
function logBalloon(b, result, bank) {
  if (HEADLESS) return;
  LOG.push({ t: new Date().toISOString(), world: run.world, party: run.party, boss: run.boss || '', type: b.id, pumps: b.pumps, stress: b.stress,
    T: effT(b), result, bank: Math.round(bank * 100) / 100, info: b.exact ? 'exact' : (b.window ? `window ${b.window[0]}-${b.window[1]}` : ''),
    relics: run.relics.join('|'), pump: run.pump });
}
function exportCSV() {
  const cols = ['t', 'world', 'party', 'boss', 'type', 'pumps', 'stress', 'T', 'result', 'bank', 'info', 'relics', 'pump'];
  const lines = [cols.join(',')].concat(LOG.map(r => cols.map(c => `"${String(r[c]).replace(/"/g, '""')}"`).join(',')));
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `one-more-pump-playtest-${Date.now()}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
// ============================================================ MATH FOR TIPS & BOT
function erf(x) { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; }
const Phi = x => 0.5 * (1 + erf(x / Math.SQRT2));
function pSafe(C, s, n) { if (n <= 1) return 1; const x = ((n - 0.5) / C - 1) / s; if (x <= -G.zClip) return 1; if (x > G.zClip) return 0; return 1 - Phi(x); }
function evOptimal(bt, capm = 1) {
  let best = { n: 1, ev: 0, p: 1 };
  for (let n = 1; n <= 45; n++) {
    let p = pSafe(bt.C * capm, bt.s, n); if (FXB[bt.id].twin) p *= p;
    const ev = bt.v * (Math.pow(bt.g, n) - 1) / (bt.g - 1) * p;
    if (ev > best.ev) best = { n, ev, p };
  }
  return best;
}

// ============================================================ UI HELPERS
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const show = id => $(id).classList.add('show');
const hide = id => $(id).classList.remove('show');
const anyOverlay = () => !!document.querySelector('.overlay.show');
const RARLBL = { C: 'Thường', U: 'Khá hiếm', R: 'Hiếm', L: 'Huyền thoại' };
const DEV = { showT: false };
const DEVMODE = location.protocol === 'file:' || new URLSearchParams(location.search).has('dev');
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast._t); toast._t = setTimeout(() => t.style.display = 'none', 1900); }
UI.toast = toast;
function setHTML(el, h) { if (!el || el._h === h) return false; el._h = h; el.innerHTML = h; return true; }   // skip identical re-renders (keeps hover state, less DOM churn)
// ------------------------------------------------------------ STAGE: one fixed logical canvas (1280x720, or 720x1280 on tall screens), scaled to the window
const STAGE = {
  el: $('#stage'), w: 1280, h: 720, s: 1, port: false,
  fit() {
    const vw = window.innerWidth || 1280, vh = window.innerHeight || 720, port = vw / vh < 0.8;
    this.port = port; this.w = port ? 480 : 1280; this.h = port ? Math.round(clamp(480 * vh / vw, 900, 1100)) : 720;   // phones: narrow stage, height follows the screen
    this.el.style.width = this.w + 'px'; this.el.style.height = this.h + 'px';
    this.s = Math.max(0.1, Math.min(vw / this.w, vh / this.h));
    this.el.classList.toggle('port', port); document.body.classList.toggle('lab-port', port);   // Prototype Lab chip layout
    this.el.style.transform = `translate(-50%, -50%) scale(${this.s})`;
  },
  center(el) {   // element centre in stage (logical) pixels
    const r = el.getBoundingClientRect(), s = this.el.getBoundingClientRect();
    return { x: (r.left + r.width / 2 - s.left) / this.s, y: (r.top + r.height / 2 - s.top) / this.s, w: r.width / this.s, h: r.height / this.s };
  },
};
function setBackdrop(w) { const t = ART.worldThumb && ART.worldThumb[w]; $('#viewport').style.setProperty('--vp-bg', t ? `url(${t})` : 'none'); }
// ------------------------------------------------------------ tooltips for the HUD icons (relics, patches, pump, balloons, resources)
const TIP = { el: $('#tip'), cur: null };
const TIPS = {
  party: () => run && `<div class="tt-h"><div><b>Bữa tiệc ${run.party}/${G.partiesPerRun}</b><span class="tt-s">${esc(W().vi)} · ${esc(W().size)}</span></div></div>
    <div class="tt-d">Đạt chỉ tiêu Air trước khi hết bóng. Tiệc ${G.bossParties.join(', ')} là tiệc boss với luật riêng.</div>`,
  quota: () => run && `<b>Chỉ tiêu: ${fmt(run.quota)} Air</b><div class="tt-d">Đã có ${fmt(run.partyAir)} Air (${Math.min(999, Math.floor(run.partyAir / run.quota * 100))}%). Buộc bóng để cộng Air; bóng nổ thì mất giá trị của quả đó.</div>`,
  tickets: () => `<b>Vé</b><div class="tt-d">Tiêu ở cửa hàng sau mỗi bữa tiệc. Thắng tiệc được thêm vé; mỗi quả bóng chưa dùng đổi thêm ${G.unusedBalloonTicket} vé.</div>`,
  balloons: () => `<b>Bóng còn lại</b><div class="tt-d">Số bóng còn bơm được trong bữa tiệc này, tính cả quả đang bơm. Hết bóng mà chưa đạt chỉ tiêu là thua lượt.</div>`,
  stars: () => `<b>Sao</b><div class="tt-d">Nhận khi kết thúc lượt, theo số bữa tiệc và boss đã thắng. Dùng sao để nâng cấp vĩnh viễn ở Xưởng.</div>`,
  emptyRelic: () => `<b>Ô bảo vật trống</b><div class="tt-d">Mua bảo vật ở cửa hàng sau mỗi bữa tiệc. Bảo vật tự kích hoạt, không cần bấm.</div>`,
  emptyPatch: () => `<b>Ô miếng vá trống</b><div class="tt-d">Mua miếng vá ở cửa hàng. Dùng bằng phím 1–${run ? patchCap() : G.patchSlots} hoặc bấm vào ô.</div>`,
  queueMore: () => run && `<b>Còn nhiều bóng nữa</b><div class="tt-d">Bấm nút Túi để xem cả túi bóng và nhật ký.</div>`,
};
function tipHtml(el) {
  const d = el.dataset;
  if (d.relic) { const r = RE[d.relic]; return `<div class="tt-h">${relicIc(d.relic)}<div><b>${esc(r.vi)}</b><span class="rar ${r.rarity}">${RARLBL[r.rarity]}</span></div></div><div class="tt-d">${esc(r.desc)}</div>`; }
  if (d.patch != null) { const id = run && run.patches[+d.patch]; return id ? `<div class="tt-h">${patchIc(id)}<div><b>${esc(PA[id].vi)}</b><span class="tt-s">Miếng vá · phím ${+d.patch + 1} hoặc bấm để dùng</span></div></div><div class="tt-d">${esc(PA[id].desc)}</div>` : ''; }
  if (d.pump) { const p = PU[d.pump]; return `<div class="tt-h">${pumpIc(p.id)}<div><b>${esc(p.vi)}</b><span class="tt-s">Dụng cụ bơm đang dùng</span></div></div><div class="tt-d">${esc(p.desc)}</div>`; }
  if (d.bal) { const b = bInfo(d.bal); return `<div class="tt-h">${balIc(d.bal)}<div><b>${esc(b.vi)}</b><span class="tt-s">Dung lượng TB ${b.C} · độ lệch ${Math.round(b.s * 100)}%</span></div></div><div class="tt-d">${esc(b.desc)}</div>`; }
  return (d.tip && TIPS[d.tip] && TIPS[d.tip]()) || '';
}
function showTip(el) {
  const h = tipHtml(el); if (!h) { hideTip(); return; }
  TIP.cur = el; const t = TIP.el; t.innerHTML = h; t.classList.add('show');
  const c = STAGE.center(el), tw = t.offsetWidth, th = t.offsetHeight;
  let y = c.y + c.h / 2 + 10;
  if (y + th > STAGE.h - 8 || c.y > STAGE.h * 0.62) y = c.y - c.h / 2 - 10 - th;
  t.style.left = clamp(c.x - tw / 2, 8, STAGE.w - tw - 8) + 'px'; t.style.top = clamp(y, 8, STAGE.h - th - 8) + 'px';
}
function hideTip() { TIP.cur = null; TIP.el.classList.remove('show'); }
STAGE.el.addEventListener('pointerover', e => {
  const el = e.target.closest && e.target.closest('[data-relic],[data-patch],[data-pump],[data-bal],[data-tip]');
  if (el) { if (el !== TIP.cur) showTip(el); } else if (TIP.cur) hideTip();
});
STAGE.el.addEventListener('pointerleave', hideTip);
function bInfo(id) { return id === 'FINAL' ? { vi: 'Quả bóng hành tinh', desc: 'Trùm cuối: đạt chỉ tiêu bằng đúng quả này.', C: 30, s: 0.15 } : BT[id]; }
function bagCounts() { const c = {}; for (const id of run.bag) c[id] = (c[id] || 0) + 1; return c; }
let nextTimer = null;
function schedule(fn, ms) { clearTimeout(nextTimer); nextTimer = setTimeout(fn, ms); }
function resume() { if (SEQ.busy()) return; if (run && !run.over && !run.shop && !run.cur && run.queue.length && !anyOverlay()) { nextBalloon(); renderAll(); } }

// ============================================================ RENDER DOM
function renderTop() {
  const on = !!run;
  STAGE.el.classList.toggle('norun', !on);
  document.body.classList.toggle('lab-in-run', on);   // Prototype Lab chip hides during a run
  if (!on) { $('#tbBoss').classList.remove('show'); return; }
  const bo = run.boss ? BO[run.boss] : null;
  setHTML($('#pbIc'), ART_PACK ? `<span class="badge bg-${bo ? 'X' : 'R'}">${ic(bo ? 'crown' : 'popper')}</span>` : '');
  setHTML($('#tbParty'), `Tiệc ${run.party}<small>/${G.partiesPerRun}</small>`);
  setHTML($('#tbWorld'), `${run.world}. ${esc(W().vi)}`);
  const bb = $('#tbBoss');
  if (bo) { setHTML(bb, `${ic('crown')} <b>${esc(bo.vi)}</b>: ${esc(bo.desc)}`); bb.classList.add('show'); } else bb.classList.remove('show');
  paintQuota();
  const left = run.queue.length + (run.cur && !run.cur.done ? 1 : 0);
  setHTML($('#tbBalloons'), `<span class="ci">${ic('balloons')}</span><b>${left}</b><small>quả</small>`);
  setHTML($('#tbTickets'), `<span class="ci blue">${ic('ticket')}</span><b>${run.tickets}</b><small>vé</small>`);
}
function setBox(el, on, left, width) { el.style.display = on ? 'block' : 'none'; if (on) { el.style.left = left + '%'; if (width != null) el.style.width = width + '%'; } }
function gaugeScale(info) { const Cexp = info.C * capMult(), s = info.s, top = Cexp * (1 + 2 * s) + 1; return { Cexp, s, pct: x => clamp(x / top * 100, 0, 100) }; }
function setValueText(v, sub) { $('#bNum').textContent = fmt(v); $('#bSub').textContent = sub; }
function renderResultHud(R) {   // between balloons: keep the result on screen and reveal the hidden threshold
  const b = R.b, g = gaugeScale(bInfo(b.shownId));
  setHTML($('#bName'), `${balIc(b.id)}${esc(bInfo(b.id).vi)} <span style="color:${R.kind === 'tie' ? 'var(--good)' : 'var(--bad)'}">· ${R.kind === 'tie' ? 'đã buộc' : 'nổ!'}</span>`);
  $('#bDesc').textContent = '';
  if (R.kind === 'tie') { setValueText(R.revealed ? R.bank : b.value, `Air · ${R.pumps} nhát`); $('#bValue').classList.remove('lost'); }   // don't spoil the cascade
  else setValueText(R.lost, R.bank > 0 ? `Air mất · giữ lại +${fmt(R.bank)}` : 'Air mất');
  $('#gFill').style.width = g.pct(R.stress) + '%';
  ['#gBand', '#gWin', '#gExact'].forEach(s => $(s).style.display = 'none');
  const rv = $('#gReveal');
  if (R.revealed) { rv.style.left = g.pct(R.T) + '%'; const cls = 'show' + (R.kind === 'pop' ? ' pop' : ''); if (rv.className !== cls) rv.className = cls; } else rv.className = '';
  setHTML($('#gInfo'), R.text || (R.kind === 'tie' ? 'Đang tính điểm…' : ''));
}
function renderHud() {
  const b = run && run.cur;
  $('#pumpBtn').disabled = !b || b.done;
  $('#tieBtn').disabled = !b || b.done || b.pumps === 0;
  const tm = $('#timer');
  if (!b) {
    tm.style.display = 'none'; tm.classList.remove('hot');
    const R = VIS.result;
    if (R && run && J(R.kind === 'tie' ? 'C' : 'D')) { renderResultHud(R); return; }
    setHTML($('#bName'), run ? (run.over ? 'Lượt chơi đã kết thúc' : 'Chuẩn bị quả tiếp theo…') : 'Xưởng');
    $('#bDesc').textContent = run ? '' : 'Chọn thế giới và nâng cấp trước khi bắt đầu.';
    setValueText(0, 'Air'); $('#bValue').classList.remove('lost'); $('#gFill').style.width = '0'; $('#gReveal').className = '';
    ['#gBand', '#gWin', '#gExact'].forEach(s => $(s).style.display = 'none'); setHTML($('#gInfo'), '');
    return;
  }
  const info = bInfo(b.shownId), hidden = infoHidden();
  setHTML($('#bName'), `${balIc(b.shownId)}${esc(info.vi)}${b.golden && b.shownId !== 'B07' ? ` <span title="Bóng vàng">${ic('sparkles', 'gold')}</span>` : ''}`);
  $('#bDesc').textContent = info.desc;
  setValueText(J('A') ? DISP.val : b.value, `Air · ${b.pumps} nhát`);
  const { Cexp, s, pct } = gaugeScale(info);
  $('#gFill').style.width = hidden ? '0' : pct(b.stress) + '%';
  setBox($('#gBand'), !hidden && wsLevel('WS02') >= 1, pct(Cexp * (1 - s)), pct(Cexp * (1 + s)) - pct(Cexp * (1 - s)));
  setBox($('#gWin'), !hidden && !!b.window && !b.exact, b.window ? pct(b.window[0] - 0.5) : 0, b.window ? pct(b.window[1] + 0.5) - pct(b.window[0] - 0.5) : 0);
  setBox($('#gExact'), !hidden && b.exact, pct(effT(b)));
  const parts = [];
  if (hidden) parts.push(`${ic('unplugged')} <b>Mất điện</b>: không có thông tin áp suất`);
  else {
    parts.push(`Áp suất <b>${b.stress}</b> · loại này trung bình ~${Math.round(Cexp)}`);
    if (b.exact) parts.push(`Còn an toàn: <b>${effT(b) - b.stress}</b> nhát`);
    else if (b.window) parts.push(`Ngưỡng nổ trong khoảng <b>${b.window[0]}–${b.window[1]}</b>`);
  }
  if (b.warned) parts.push(`${ic('heartbeat', 'red')} <b>Căng lắm rồi!</b>`);
  if (b.free > 0) parts.push(`${ic('aerosol', 'blue')} ${b.free} nhát không tính áp suất`);
  if (b.glue) parts.push(`${ic('goo', 'green')} Keo dán: nổ vẫn giữ 60%`);
  if (run.nextTieMult > 1) parts.push(`${ic('knot', 'gold')} Lần buộc tới ×2`);
  const minP = bossMinPumps(), maxP = bossMaxPumps();
  if (minP) parts.push(`Cần ít nhất <b>${minP}</b> nhát`);
  if (maxP) parts.push(`Trần: nhát ${maxP + 1} chắc chắn nổ`);
  if (DEV.showT) parts.push(`<span style="color:#a1122d">DEV: T=${effT(b)}</span>`);
  setHTML($('#gInfo'), parts.join(' · '));
  const bt = bossTimer();
  if (bt && !b.done) { const rem = Math.max(0, bt - (now() - b.start) / 1000); tm.style.display = 'block'; setHTML(tm, `${ic('stopwatch')} ${rem.toFixed(1)}s`); }
  else { tm.style.display = 'none'; tm.classList.remove('hot'); }
}
function renderSide() {
  if (!run) { ['#relicBar', '#pumpInfo', '#queue', '#bagInfo'].forEach(s => setHTML($(s), '')); renderLog(); return; }
  let h = '';
  for (let i = 0; i < G.relicSlots; i++) {
    const id = run.relics[i];
    h += id ? `<div class="rslot" data-relic="${id}">${relicIc(id)}</div>` : `<div class="rslot empty" data-tip="emptyRelic"></div>`;
  }
  setHTML($('#relicBar'), h);
  const p = PU[run.pump];
  setHTML($('#pumpInfo'), `<div class="pinfo" data-pump="${p.id}">${pumpIc(p.id)}<span>${esc(p.vi)}</span></div>`);
  const cur = !!(run.cur && !run.cur.done), items = [];
  if (cur) items.push(`<div class="qb cur" data-bal="${run.cur.shownId}">${balIc(run.cur.shownId)}</div>`);
  const room = (STAGE.port ? 7 : 6) - items.length, n = run.queue.length > room ? room - 1 : room;
  run.queue.slice(0, n).forEach((id, i) => items.push(`<div class="qb" data-bal="${id}">${balIc(id)}${i < run.forecastN ? `<span class="fc">${ic('crystal')}</span>` : ''}</div>`));
  if (run.queue.length > n) items.push(`<div class="qmore" data-tip="queueMore">+${run.queue.length - n}</div>`);
  setHTML($('#queue'), items.join('') || '<div class="qmore">—</div>');
  setHTML($('#bagInfo'), Object.entries(bagCounts()).map(([id, c]) => `<span class="bagit" data-bal="${id}">${balIc(id)} ${esc(BT[id].vi)} ×${c}</span>`).join(''));
  renderLog();
  if (TIP.cur && !document.body.contains(TIP.cur)) hideTip();
}
function renderLog() {
  const last = LOG.slice(-7).reverse();
  setHTML($('#log'), last.map(r => `<div>${esc(bInfo(r.type).vi)}: <b>${esc(r.result)}</b> ở ${r.pumps} nhát (ngưỡng ${r.T}) → +${fmt(r.bank)}</div>`).join('') || '<span class="sub">Chưa có quả nào.</span>');
}
function renderPatches() {
  const cap = run ? patchCap() : G.patchSlots; let h = '';
  for (let i = 0; i < cap; i++) {
    const id = run && run.patches[i];
    h += id ? `<div class="pslot" data-patch="${i}">${patchIc(id)}<span class="pn">${esc(PA[id].vi)}</span><span class="kbd">${i + 1}</span></div>`
      : `<div class="pslot empty" data-tip="emptyPatch"><span class="pe">+</span></div>`;
  }
  if (setHTML($('#patchBar'), h)) document.querySelectorAll('#patchBar [data-patch]').forEach(el => el.onclick = () => { if (usePatch(+el.dataset.patch)) { hideTip(); renderAll(); } });
}
function renderAll() {
  renderTop(); renderHud(); renderSide(); renderPatches();
  if (ART_PACK) {
    setHTML($('#btnSound'), ic(save.settings.sound ? 'speaker' : 'speakeroff'));
    if (!renderAll._icons) {
      renderAll._icons = true;
      $('#btnHub').innerHTML = ic('home'); $('#btnSet').innerHTML = ic('cog'); $('#btnHelp').innerHTML = ic('help'); $('#btnDev').innerHTML = ic('spanner');
      $('#pumpBtn').innerHTML = `<span class="bl">${ic('handpump')}Bơm</span><small>giữ chuột / Space</small>`;
      $('#tieBtn').innerHTML = `<span class="bl">${ic('knot')}Buộc lại</span><small>Enter</small>`;
      $('#bagBtn').innerHTML = `${ic('balloons')} Túi`;
    }
  } else $('#btnSound').textContent = save.settings.sound ? 'Âm: bật' : 'Âm: tắt';
}

// ============================================================ JUICE CORE (cosmetic sequencing only; never touches game state)
const SEQ = {   // timed UI steps; skippable. block=false steps (flights) do not hold back the next balloon
  q: [], nBlock: 0, idle: [], empty: [], skippedAt: -1e9,
  add(ms, fn, block = true) { this.q.push({ at: now() + ms, fn, block }); if (block) this.nBlock++; },
  busy() { return this.nBlock > 0; },
  run1(s, fast) { if (s.block) this.nBlock--; try { s.fn(fast); } catch (e) { console.error(e); } },
  tick(t) {
    if (this.q.length) { this.q.sort((a, b) => a.at - b.at); while (this.q.length && this.q[0].at <= t) this.run1(this.q.shift(), false); }
    this.flush();
  },
  finish() {
    this.skippedAt = now();
    let guard = 0;
    while (this.q.length && guard++ < 300) { this.q.sort((a, b) => a.at - b.at); this.run1(this.q.shift(), true); }
    this.flush();
  },
  flush() {
    if (!this.nBlock && this.idle.length) { const f = this.idle; this.idle = []; f.forEach(fn => fn()); }
    if (!this.q.length && this.empty.length) { const f = this.empty; this.empty = []; f.forEach(fn => fn()); }
  },
  whenIdle(fn) { if (!this.nBlock) fn(); else this.idle.push(fn); },
  whenEmpty(fn) { if (!this.q.length) fn(); else this.empty.push(fn); },
  clear() { this.q = []; this.nBlock = 0; this.idle = []; this.empty = []; },
};
const DISP = { air: 0, airFrom: 0, airGoal: 0, airT0: 0, airDur: 0, val: 0, valFrom: 0, valGoal: 0, valT0: 0, deltaSum: 0, deltaT: 0, lastPumpT: 0 };
function paintQuota() {
  if (!run) return;
  const txt = `${fmt(DISP.air)} / ${fmt(run.quota)} Air`, w = clamp(DISP.air / run.quota * 100, 0, 100).toFixed(2) + '%';
  const qt = $('#qText'), qf = $('#qFill');
  if (qt.textContent !== txt) qt.textContent = txt;
  if (qf.style.width !== w) qf.style.width = w;
}
function setQuotaGoal(v, dur = 400, instant = false) {
  if (instant || !dur) { DISP.air = DISP.airGoal = v; DISP.airT0 = 0; paintQuota(); return; }
  DISP.airFrom = DISP.air; DISP.airGoal = v; DISP.airT0 = now(); DISP.airDur = dur;
}
function tweenDisplays(t) {
  if (!run) return;
  if (DISP.airT0) { const k = clamp((t - DISP.airT0) / DISP.airDur, 0, 1), e = 1 - Math.pow(1 - k, 3); DISP.air = DISP.airFrom + (DISP.airGoal - DISP.airFrom) * e; paintQuota(); if (k >= 1) DISP.airT0 = 0; }
  else if (!SEQ.q.length && DISP.air !== run.partyAir) setQuotaGoal(run.partyAir, 0, true);   // safety net
  const b = run.cur;
  if (b && !b.done && DISP.valT0) { const k = clamp((t - DISP.valT0) / 90, 0, 1); DISP.val = DISP.valFrom + (DISP.valGoal - DISP.valFrom) * k; $('#bNum').textContent = fmt(DISP.val); if (k >= 1) DISP.valT0 = 0; }
}
const speedMul = () => { const s = save.settings.speed || 1; return s >= 9 ? 40 : s; };
const fmtMult = m => String(Math.round(m * 100) / 100).replace('.', ',');
const PENT = [0, 2, 4, 7, 9, 12].map(s => Math.pow(2, s / 12));   // pentatonic ladder for the scoring chips, capped at one octave
const JUICE_GROUPS = [['A', 'A · Nhát bơm'], ['B', 'B · Căng thẳng & nhạc nghẹt'], ['C', 'C · Buộc & tính điểm'], ['D', 'D · Nổ'], ['E', 'E · Mốc bữa tiệc'], ['F', 'F · Cửa hàng, nền, phụ']];
const SB_LABEL = { pump: 'Bơm', squeak: 'Rít cao su (căng)', creak: 'Kẽo kẹt', heartbeat: 'Tim đập', popS: 'Nổ nhỏ', popM: 'Nổ vừa', popL: 'Nổ lớn', thump: 'Thụp (lớp trầm)',
  hit: 'Đập (boss)', popper: 'Pháo giấy', confetti: 'Giấy rơi (lớp)', tie: 'Buộc nút', whoosh: 'Bay đi', chip: 'Chip tính điểm', ting: 'Ting (về chỉ tiêu)', coin: 'Vé / mua',
  jWin: 'Jingle thắng', jLose: 'Jingle thua', jBoss: 'Jingle boss', cheer: 'Reo hò', horn: 'Kèn tiệc', hornSad: 'Kèn buồn', deflate: 'Xì hơi', cards: 'Đổi hàng',
  click: 'Click', tick: 'Tích tắc', sparkle: 'Bảo vật kích hoạt' };
function soundboardHtml() {
  if (!AUDIO_PACK) return '<p class="sub">Bản build này không nhúng âm thanh.</p>';
  const row = (key, label, cands, mus) => `<tr><td><b>${esc(label)}</b><br><span class="sub">${key}</span></td><td>${cands.map((c, ci) =>
    `<button class="btn small ${ci === pickIdx(mus ? 'm:' + key : key) ? 'on' : ''}" data-sb="${mus ? 'm:' : ''}${key}|${ci}">${ic('play')} ${esc(c.n)}${c.v && c.v.length > 1 ? ` (${c.v.length})` : ''}</button>`).join('')}</td></tr>`;
  return `<table class="sb">${Object.entries(AUDIO_PACK.sfx).map(([k, e]) => row(k, SB_LABEL[k] || k, e.c, false)).join('')}
    ${Object.entries(AUDIO_PACK.music).map(([k, e]) => row(k, 'Nhạc: ' + k, e.c, true)).join('')}</table>
    <div class="row" style="margin-top:6px"><button class="btn small" id="sbStop">${ic('cycle')} Trả nhạc của màn hiện tại</button></div>`;
}
const RARCOL = { C: 'rgba(107,114,128,.55)', U: 'rgba(47,125,50,.55)', R: 'rgba(30,91,214,.55)', L: 'rgba(184,87,11,.6)' };
function bump(sel) { const el = typeof sel === 'string' ? $(sel) : sel; if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
const TOUCH = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
function vibrate(p) {   // phones only, and only after the player has interacted (browsers block it otherwise)
  if (HEADLESS || !TOUCH || !save.settings.haptics || !save.settings.motion || !navigator.vibrate) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { navigator.vibrate(p); } catch (e) {}
}
function procRelic(id) {
  if (HEADLESS || !id || !(J('C') || J('F'))) return;
  const el = document.querySelector(`#relicBar [data-relic="${id}"]`); if (!el) return;
  el.style.setProperty('--pc', RARCOL[RE[id].rarity] || RARCOL.C);
  el.classList.remove('proc'); void el.offsetWidth; el.classList.add('proc');
  SND.play('sparkle', { vol: 0.55 });
}
function banner(text, sub, kind, ms, icon) {
  const el = $('#banner'); el.className = ''; void el.offsetWidth;
  el.innerHTML = `<div class="bt">${icon ? ic(icon) : ''}${esc(text)}</div>${sub ? `<div class="bs">${esc(sub)}</div>` : ''}`;
  el.className = 'show ' + (kind || 'win');
  clearTimeout(banner._t); banner._t = setTimeout(() => { el.className = ''; }, ms || 1300);
}
function quotaPoint(air) { const q = $('.qbar'), c = STAGE.center(q); return { x: c.x + c.w * (clamp(air / run.quota, 0.03, 1) - 0.5), y: c.y }; }
function stagePoint(x, y) { return { x, y }; }   // the canvas and the HUD share the stage's logical pixels
function fly(from, to, html, dur, cls, onArrive) {   // DOM chip flying to a HUD target (stage coords); arrival is a non-blocking SEQ step
  if (to && to.getBoundingClientRect) to = to.offsetParent ? STAGE.center(to) : null;   // hidden target: arrive at once
  if (!to || dur <= 1 || HEADLESS) { if (onArrive) onArrive(true); return; }
  const el = document.createElement('div'); el.className = 'flychip ' + (cls || ''); el.innerHTML = html;
  el.style.left = from.x + 'px'; el.style.top = from.y + 'px'; STAGE.el.appendChild(el);
  const dx = to.x - from.x, dy = to.y - from.y;
  let anim = null;
  try {
    anim = el.animate([
      { transform: 'translate(-50%, -50%) scale(.7)', opacity: 0.2 },
      { transform: `translate(calc(-50% + ${dx * 0.18}px), calc(-50% + ${dy * 0.18 - 36}px)) scale(1.12)`, opacity: 1, offset: 0.25 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.5)`, opacity: 0.85 }],
      { duration: dur, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' });
  } catch (e) {}
  SEQ.add(dur, fast => { try { if (anim) anim.cancel(); } catch (e) {} el.remove(); if (onArrive) onArrive(fast); }, false);
}
const SS = {   // Balatro-style score stack above the balloon
  el: null, lines: null, val: null,
  open(b) {
    const ss = $('#scoreStack'); this.el = ss; this.lines = ss.querySelector('.ss-lines'); this.val = ss.querySelector('.ss-val');
    this.lines.innerHTML = ''; ss.className = 'show';
    const a = anchor(), r = J('A') ? VIS.bal.r : balloonRadius(b), L = playArea();
    ss.style.left = a.x + 'px'; ss.style.top = Math.max(L.top + 70, a.y - r - 16) + 'px';
    return this;
  },
  set(v, pulse, zero) {
    this.val.textContent = fmt(v) + ' Air'; this.val.classList.toggle('zero', !!zero);
    if (pulse) { this.val.classList.remove('pulse'); void this.val.offsetWidth; this.val.classList.add('pulse'); }
  },
  line(n, fast) {
    const d = document.createElement('div');
    d.className = 'ss-line' + (n.bad ? ' bad' : '') + (n.gold ? ' gold' : '');
    d.innerHTML = (n.m != null && !n.pct ? `<span class="m">×${fmtMult(n.m)}</span>` : '') + (n.r ? ic(ICON_R[n.r]) + ' ' : n.gold ? ic('sparkles', 'gold') + ' ' : '') + esc(n.t);
    if (fast) d.style.animation = 'none';
    this.lines.appendChild(d);
    const minTop = playArea().top + this.el.offsetHeight - 8;   // a long cascade grows down over the balloon instead of up into the quota bar
    if (parseFloat(this.el.style.top) < minTop) this.el.style.top = minTop + 'px';
  },
  point() { return STAGE.center(this.val); },
  close(fast) {
    const ss = this.el; if (!ss) return;
    if (fast) { ss.className = ''; return; }
    ss.className = 'out'; setTimeout(() => { if (ss.className === 'out') ss.className = ''; }, 260);
  },
};
function tieCascade(b, bank, notes) {
  const sp = speedMul(), steps = notes.filter(n => n.m != null || n.zero), tks = notes.filter(n => n.tk);
  SS.open(b).set(b.value, false);
  let t = 150 / sp, val = b.value;
  steps.forEach((n, k) => {
    t += Math.max(80, 190 * Math.pow(0.86, k)) / sp;
    val = n.zero ? 0 : val * n.m;
    const v = val;
    SEQ.add(t, fast => {
      SS.line(n, fast); SS.set(v, !fast, n.zero); if (n.r) procRelic(n.r);
      if (!fast) SND.play(n.bad ? 'click' : 'chip', n.bad ? { vol: 0.9, rate: 0.75 } : { rate: PENT[Math.min(k, PENT.length - 1)], vol: 0.85, jitter: 0.004 });
    });
  });
  t += (steps.length ? 170 : 40) / sp;
  SEQ.add(t, fast => {
    SS.set(bank, false, bank === 0);
    const from = SS.point(); SS.close(fast);
    revealThreshold(VIS.result);
    if (bank > 0) fly(from, quotaPoint(run.partyAir), '+' + fmt(bank) + ' Air', fast ? 1 : 420 / Math.min(sp, 2), 'air',
      f => { setQuotaGoal(run.partyAir, f ? 0 : 380, f); bump('.qbar'); if (!f) SND.play('ting', { vol: 0.8 }); });
    else setQuotaGoal(run.partyAir, 0, true);
    tks.forEach((n, j) => fly(from, $('#tbTickets'), ic('ticket') + ' ' + esc(n.t), fast ? 1 : 480 + 70 * j, 'tk',
      f => { bump('#tbTickets'); if (!f) SND.play('coin', { vol: 0.7 }); if (n.r) procRelic(n.r); }));
  });
}
function revealThreshold(R) {   // post-hoc: how close was it? (the playtest log already shows T)
  if (!R || R.revealed) return;
  R.revealed = true;
  if (R.kind === 'tie') {
    const L = R.left;
    R.text = L <= 0 ? `${ic('bullseye', 'gold')} <b>Hoàn hảo!</b> Buộc đúng ngưỡng ${R.T}: nhát nữa là nổ.`
      : L === 1 ? `${ic('hazard', 'gold')} <b>Suýt nổ!</b> Ngưỡng là ${R.T}, chỉ còn đúng 1 nhát an toàn.`
      : `Ngưỡng là <b>${R.T}</b> · còn an toàn thêm <b>${L}</b> nhát.`;
    if (L <= 1 && J('C')) {
      const a = anchor(); VIS.ring = { x: a.x, y: a.y - 20, r0: 26, t0: now(), big: false, gold: true }; SND.play('ting', { rate: 1.5, vol: 0.6, delay: 0.05 });
      if (ART.on) for (let i = 0; i < 9; i++) { const g = i / 9 * Math.PI * 2; VIS.particles.push({ kind: 'star', x: a.x, y: a.y - 20, vx: Math.cos(g) * 170, vy: Math.sin(g) * 170 - 60, g: 260, drag: 1.5, sz: 20, life: 0.9, t: 0, rot: 0, vr: 5 }); }
    }
  } else {
    R.text = R.reason === 'pin' ? `${ic('pin', 'red')} Kim lạc chọc nổ ở nhát ${R.pumps} (ngưỡng thật là ${R.T}).`
      : R.reason === 'pinPatch' ? `${ic('pin', 'blue')} Chủ động châm kim: giữ lại toàn bộ Air.`
      : R.capped ? `${ic('brickwall', 'red')} Chạm trần của boss ở nhát ${R.stress + 1} (ngưỡng thật là ${R.T}).`
      : `${ic('boom', 'red')} Nổ ở nhát thứ <b>${R.stress + 1}</b> · ngưỡng là <b>${R.T}</b>.`;
  }
  renderHud();
}
function keepRelics() { const out = run.relics.filter(id => FXR[id] && FXR[id].popKeep); if (run.boss && hasRelic('R26')) out.push('R26'); return out; }
function capParticles() { if (VIS.particles.length > 700) VIS.particles.splice(0, VIS.particles.length - 700); }
function confettiRain(n) {
  if (HEADLESS) return;
  const pal = ['#ff4d6d', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5', '#ffffff'];
  for (let i = 0; i < n; i++) VIS.particles.push({ fl: true, ph: Math.random() * 6, x: Math.random() * VW, y: -20 - Math.random() * VH * 0.5, vx: (Math.random() - 0.5) * 40,
    vy: 40 + Math.random() * 60, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8, w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, c: pal[i % pal.length], life: 2.6 + Math.random() * 1.4, t: 0 });
  capParticles();
}
function clearJuice() {
  SEQ.clear(); document.querySelectorAll('.flychip').forEach(e => e.remove());
  const ss = $('#scoreStack'); ss.className = ''; ss.querySelector('.ss-lines').innerHTML = '';
  $('#banner').className = ''; $('#cv').classList.remove('grey');
  Object.assign(VIS, { freeze: null, result: null, tie: null, ring: null, flash: null, trauma: 0, punch: 0, shake: 0, particles: [], texts: [], pulses: [], flip: null });
  $('#bValue').classList.remove('lost'); $('#gReveal').className = '';
}
function contextMusic() { if (!run) return 'hub'; if (run.shop) return 'shop'; if (run.over) return run.won ? 'hub' : 'lose'; return run.boss ? 'boss' : 'party'; }

// ============================================================ EVENTS FROM LOGIC
UI.partyStart = () => {
  VIS.result = null; setQuotaGoal(run.partyAir, 0, true);
  renderAll();
  const bo = run.boss ? BO[run.boss] : null;
  const ico = ART_PACK ? `<div class="party-ico" style="background-image:var(--img-${bo ? 'sqX' : 'sqR'})">${ic(bo ? 'crown' : 'popper')}</div>` : '';
  $('#partyCard').innerHTML = `${ico}<div><span class="hud-label" style="background:${bo ? '#d63a4a' : '#ff4d6d'}">${bo ? 'Tiệc boss' : 'Bữa tiệc mới'}</span></div>
    <h2>Bữa tiệc ${run.party}/${G.partiesPerRun}${bo ? ': ' + esc(bo.vi) : ''}</h2>
    <p class="sub">${esc(W().vi)} · ${esc(W().size)}</p>
    ${bo ? `<p class="note boss-rule">${ic('crown', 'red')} <b>Luật boss:</b> ${esc(bo.desc)}${windMap() ? ' <i>(Bản đồ gió: giảm một nửa)</i>' : ''}</p>` : ''}
    <div class="tiles"><div class="tile"><div class="t-l">Chỉ tiêu</div><div class="t-v">${fmt(run.quota)} <small>Air</small></div></div>
      <div class="tile"><div class="t-l">Số bóng</div><div class="t-v">${ic('balloons', 'pink')} ${run.queue.length}</div></div>
      <div class="tile"><div class="t-l">Vé</div><div class="t-v">${ic('ticket', 'blue')} ${run.tickets}</div></div>
      ${run.partyAir > 0 ? `<div class="tile"><div class="t-l">Có sẵn</div><div class="t-v">${fmt(run.partyAir)} <small>Air</small></div></div>` : ''}</div>
    <button class="btn primary big wide" id="partyGo">Bắt đầu ${ic('play')}<small>Space</small></button>`;
  $('#partyCard').classList.toggle('boss', !!bo);
  show('#ovParty');
  $('#partyGo').onclick = beginParty;
  MUSIC.set(bo ? 'boss' : 'party');
  if (bo && J('E')) { SND.play('jBoss', { vol: 0.9 }); SND.play('hit', { vol: 0.8 }); }
  if (hasRelic('R18') && run.partyAir > 0) setTimeout(() => procRelic('R18'), 300);
  if (hasRelic('R16')) setTimeout(() => procRelic('R16'), 420);
};
function beginParty() { hide('#ovParty'); ac(); resume(); }
UI.newBalloon = b => {
  const t = now();
  VIS.appear = t; VIS.result = null; VIS.armAt = (J('C') || J('D')) ? t + 150 : 0; VIS.flip = null; VIS.lastTickS = 0;
  if (b && b.tellNoise == null) b.tellNoise = 0.8 + Math.random() * 0.4;   // per-balloon noise on every tension cue (cosmetic RNG)
  Object.assign(VIS.bal, { r: 0, v: 0, k: 0, kv: 0 }); VIS.cue = 0;
  Object.assign(DISP, { val: 0, valFrom: 0, valGoal: 0, valT0: 0, deltaSum: 0, lastPumpT: 0 });
  $('#bValue').classList.remove('lost'); $('#gReveal').className = '';
  renderAll();
};
function showDelta(add, t) {
  const el = $('#bDelta');
  if (t - DISP.deltaT > 250) DISP.deltaSum = 0;
  DISP.deltaSum += add; DISP.deltaT = t;
  el.textContent = '+' + fmt(DISP.deltaSum); el.className = 'show';
  clearTimeout(showDelta._t); showDelta._t = setTimeout(() => { el.className = ''; }, 380);
}
UI.pumped = ({ b, free, lucky }) => {
  const t = now(), cue = stressCue(b);
  VIS.puff = t;
  if (J('A')) {
    VIS.bal.kv += free ? 5 : 9; VIS.pulses.push(t);
    const add = b.value - DISP.valGoal; DISP.valFrom = DISP.val; DISP.valGoal = b.value; DISP.valT0 = t;
    showDelta(add, t); bump('#bValue');
  }
  SND.play('pump', free ? { rate: 1.15, vol: 0.6 } : { vol: 0.9 });
  if (J('B') && cue > 0.25) { const c = clamp(cue + (Math.random() - 0.5) * 0.12, 0, 1); SND.play('squeak', { rate: 0.92 + 0.35 * c, vol: 0.25 + 0.6 * c, jitter: 0.02 }); }
  else if (!J('B') && !tellsHidden()) { const tell = clamp(b.stress / effT(b), 0, 1); if (tell > 0.5) SND.play('squeak', { rate: 0.9 + 0.3 * tell, vol: 0.4 * tell }); }
  if (J('B') && cue > 0.45 && Math.random() < (cue - 0.45) * 1.2 && t - VIS.lastCreak > 350) { VIS.lastCreak = t; SND.play('creak', { vol: 0.35 + 0.5 * cue }); VIS.bal.kv += 3; }
  if (free) { floatText('miễn phí', '#1e5bd6', 14); if (lucky) procRelic('R08'); }
  DISP.lastPumpT = t;
  vibrate(5);
  renderHud(); renderTop();
};
UI.warn = () => { SND.play('heartbeat', { vol: 1 }); VIS.beatT = now(); VIS.nextBeat = now() + 850; floatText('Căng lắm rồi!', '#a1122d', 18, 'heartbeat'); };
UI.reveal = b => { floatText('Lộ diện: ' + BT[b.id].vi, '#5a5470', 16); if (J('F')) { VIS.flip = { t0: now(), from: 'B11' }; SND.play('sparkle', { vol: 0.7 }); } };
UI.tied = ({ b, bank, notes, glove }) => {
  const T = effT(b);
  VIS.result = { kind: 'tie', b, bank, T, left: T - b.stress, pumps: b.pumps, stress: b.stress, revealed: false, text: '' };
  startTieAnim(b);
  SND.play('tie', { vol: 0.9 });
  if (glove) { floatText('Găng tay chặn cú nổ!', '#17985a', 18, 'gloves'); procRelic('R04'); }
  if ((hasRelic('R07') || hasRelic('R17')) && run.streak >= 2) floatText('Chuỗi ×' + run.streak, '#c98200', 16, 'flame');
  VIS.lastStreak = run.streak;
  vibrate(12);
  if (!J('C')) {   // A/B: previous behaviour
    floatText('+' + fmt(bank) + ' Air', '#17985a', 26);
    notes.forEach((n, i) => setTimeout(() => floatText(n.t + (n.m != null && !n.pct ? ' ×' + fmtMult(n.m) : ''), '#5a5470', 15), 120 * (i + 1)));
    setQuotaGoal(run.partyAir, 0, true); renderAll(); return;
  }
  SND.play('whoosh', { vol: 0.5, delay: 0.12 });
  tieCascade(b, bank, notes);
  renderAll();
};
UI.popped = ({ b, bank, notes, reason }) => {
  const T = effT(b), maxP = bossMaxPumps(), big = !!b.final || b.pumps >= 15;
  VIS.result = { kind: 'pop', b, bank, T, pumps: b.pumps, stress: b.stress, lost: b.value, reason, revealed: false, text: '',
    capped: !!(maxP && b.stress + 1 > maxP && b.stress + 1 <= T) };
  if (reason === 'pinPatch') SND.play('popS', { vol: 0.8 });
  else if (b.id === 'B09') { SND.play('popper'); SND.play('confetti', { delay: 0.03 }); }
  else SND.play(b.final ? 'popL' : big ? 'popM' : 'popS', { echo: big ? 0.35 : 0 });
  if (big) SND.play('thump', { vol: b.final ? 1 : 0.7 });
  MUSIC.duck(380);
  startPopAnim(b);
  floatText(reason === 'pin' ? 'Kim lạc! BÙM!' : 'BÙM!', '#d63a4a', 30);
  if (!J('D')) {   // A/B: previous behaviour
    if (bank > 0) floatText('+' + fmt(bank) + ' Air', '#17985a', 22);
    notes.forEach((n, i) => setTimeout(() => floatText(n.t, '#5a5470', 15), 120 * (i + 1)));
    setQuotaGoal(run.partyAir, 0, true); renderAll(); return;
  }
  if (VIS.lastStreak >= 2 && (hasRelic('R07') || hasRelic('R17'))) floatText('mất chuỗi', '#8b86a0', 14, 'flame');
  VIS.lastStreak = 0;
  VIS.trauma = Math.min(1, VIS.trauma + (save.settings.motion ? (b.final ? 1 : 0.35 + 0.35 * Math.min(1, b.pumps / 25)) : 0));
  vibrate([25, 30, 60]);
  const bv = $('#bValue'); bv.classList.remove('lost'); void bv.offsetWidth; bv.classList.add('lost');
  const sp = speedMul();
  if (bank > 0) SEQ.add(350 / sp, fast => {
    const a = anchor(), from = stagePoint(a.x, a.y);
    notes.forEach(n => { if (n.r) procRelic(n.r); }); keepRelics().forEach(procRelic);
    fly(from, quotaPoint(run.partyAir), '+' + fmt(bank) + ' giữ lại', fast ? 1 : 420, 'keep',
      f => { setQuotaGoal(run.partyAir, f ? 0 : 320, f); bump('.qbar'); if (!f) SND.play('ting', { vol: 0.5, rate: 0.85 }); });
  }, false);
  SEQ.add(300 / sp, () => revealThreshold(VIS.result), false);
  SEQ.add(620 / sp, () => {});   // a short breath so the loss lands before the next balloon
  renderAll();
};
UI.rescue = msg => { toast(msg); if (/Trái tim/.test(msg)) procRelic('R28'); SND.play('sparkle', { vol: 0.7 }); renderAll(); };
UI.next = () => { renderAll(); SEQ.whenIdle(() => schedule(resume, (J('C') || J('D')) ? (now() - SEQ.skippedAt < 80 ? 110 : 200) : 650)); };
UI.patchUsed = id => { floatText(PA[id].vi, '#1e5bd6', 16, ICON_P[id]); SND.play('sparkle', { vol: 0.6, rate: 0.9 }); renderAll(); };
UI.partyWon = p => {
  UI._lastWin = p;
  if (run.party >= G.partiesPerRun) return;   // the run-end celebration covers the final party
  SEQ.whenEmpty(() => {
    setQuotaGoal(run.partyAir, 0, true);
    if (J('E')) {
      const over = run.partyAir / run.quota - 1;
      banner('ĐẠT CHỈ TIÊU!', `+${p.reward} vé · +${fmt(p.stars)} sao${over >= 0.05 ? ` · vượt ${Math.round(over * 100)}%` : ''}`, 'win', 1600, 'popper');
      confettiRain(120); bump('.qbar'); vibrate([20, 40, 20]);
      SND.play('jWin'); SND.play('cheer', { vol: 0.7, delay: 0.12 }); SND.play('horn', { vol: 0.5, delay: 0.3 });
    } else SND.play('jWin');
    renderAll();
  });
};
UI.shop = () => { SEQ.whenEmpty(() => SEQ.add(J('E') ? 1350 / speedMul() : 800, () => { renderShop('fresh'); show('#ovShop'); MUSIC.set('shop'); })); };
UI.partyLost = () => { renderAll(); };
UI.runEnd = p => {
  SEQ.whenEmpty(() => {
    const fin = p.win && run.world === D.worlds.length;
    if (J('E')) {
      if (p.win) { banner(fin ? 'VỤ NỔ LỚN!' : `THẮNG THẾ GIỚI ${run.world}!`, `+${fmt(p.stars)} sao`, 'win', 1700, fin ? 'boom' : 'trophy'); confettiRain(fin ? 260 : 160); SND.play('jWin'); SND.play('cheer', { vol: 0.8, delay: 0.1 }); }
      else { banner('HẾT BÓNG', `Mới có ${fmt(run.partyAir)} / ${fmt(run.quota)} Air`, 'lose', 1600, 'balloons'); $('#cv').classList.add('grey'); SND.play('deflate'); SND.play('hornSad', { vol: 0.8, delay: 0.9 }); MUSIC.set('lose'); }
    }
    SEQ.add(J('E') ? 1600 / speedMul() : 900, () => { if (!J('E')) (p.win ? SFX.win : SFX.lose)(); renderEnd(p); show('#ovEnd'); if (p.win) MUSIC.set('hub'); });
  });
};

// ============================================================ HUB / WORKSHOP
const WS_IC = { WS01: 'aerosol', WS02: 'gauge', WS03: 'balloons', WS04: 'ticket', WS05: 'balloondog', WS06: 'gift', WS07: 'heart', WS08: 'shop', WS09: 'plaster' };
function worldImg(n) { const t = ART.worldThumb && ART.worldThumb[n]; return t ? `background-image:url(${t})` : `background:${D.worlds[n - 1].palette}`; }
function toggleSound() { save.settings.sound = !save.settings.sound; persist(); ac(); applyVolumes(); MUSIC.refresh(); renderAll(); }
function renderHub() {
  const sel = Math.min(save.selWorld || 1, save.worldUnlocked), w = D.worlds[sel - 1], best = save.best['W' + sel] || 0;
  const icb = (k, t, fb) => ART_PACK ? ic(k) : fb;
  let h = `<div class="hub-top"><div class="logo">${ic('balloons')}<span>One More</span><span class="l2">Pump</span></div><span class="spacer"></span>
    <div class="chip" data-tip="stars"><span class="ci gold">${ic('star')}</span><b>${fmt(save.stars)}</b><small>sao</small></div>
    <div id="hubBtns"><button class="btn small icon" data-hb="sound" title="Bật/tắt âm thanh">${icb(save.settings.sound ? 'speaker' : 'speakeroff', '', 'Âm')}</button>
      <button class="btn small icon" data-hb="set" title="Cài đặt">${icb('cog', '', 'Cài đặt')}</button><button class="btn small icon" data-hb="help" title="Cách chơi">${icb('help', '', '?')}</button>
      ${DEVMODE ? `<button class="btn small icon" data-hb="dev" title="Công cụ cho dev (phím \`)">${icb('spanner', '', 'DEV')}</button>` : ''}</div></div>
  <div class="hub-grid">
    <section class="hudp"><span class="hud-label">Chọn thế giới</span>
      <div class="hub-prev" style="${worldImg(sel)}">
        <div class="hp-tags">${save.cleared['W' + sel] ? `<span class="tag good">${ic('check')} Đã thắng</span>` : ''}<span class="tag">${ic('trophy', 'gold')} Kỷ lục ${best}/${G.partiesPerRun} tiệc</span></div>
        <div class="hp-t"><div class="hp-n">${sel}. ${esc(w.vi)}</div><div class="hp-s">${esc(w.size)} · quy mô ×${fmt(worldScale(sel))}</div></div>
      </div>
      <div class="hub-worlds">${D.worlds.map((x, i) => { const n = i + 1, locked = n > save.worldUnlocked;
        return `<button class="wtab ${n === sel ? 'sel' : ''}" data-world="${n}" ${locked ? 'disabled' : ''} style="${worldImg(n)}" title="${esc(x.vi + (locked ? ' · ' + x.unlock : ''))}"><span class="wnum">${n}</span>${save.cleared['W' + n] ? `<span class="wok">${ic('check')}</span>` : ''}${locked ? `<span class="lockic">${ic('padlock')}</span>` : ''}</button>`; }).join('')}</div>
      <p class="hub-tag">Bơm thêm một nhát nữa… hay dừng lại? Buộc bóng trước khi nó nổ để lấy Air. Đạt chỉ tiêu ${G.partiesPerRun} bữa tiệc để thắng một thế giới; mỗi thế giới lớn hơn ${G.worldScaleBase.toLocaleString('vi-VN')} lần.</p>
      <div class="hub-actions"><button class="btn primary big" id="hubStart">Bắt đầu lượt ${ic('play')}<small>Thế giới ${sel} · ${esc(w.vi)} · Enter</small></button></div>
    </section>
    <section class="hudp"><span class="hud-label">Xưởng · nâng cấp vĩnh viễn</span>
      <div class="ws-head"><span class="sub">Tiêu sao để nâng cấp; nâng cấp giữ qua mọi lượt. Tiến trình lưu trong trình duyệt này.</span><span class="spacer"></span><span class="sub">Đã chơi <b>${save.runs}</b> lượt</span></div>
      <div class="ws-grid">${D.workshop.map(x => { const lv = wsLevel(x.id), cost = wsCost(x.id), maxed = cost === null;
        return `<div class="ws-card ${maxed ? 'maxed' : ''}"><div class="ws-t"><span class="badge bg-${maxed ? 'U' : 'L'}">${ic(WS_IC[x.id])}</span><div><div class="nm">${esc(x.vi)}</div>
          <span class="lvl">${Array.from({ length: x.maxLevel }, (_, k) => `<i class="${k < lv ? 'on' : ''}"></i>`).join('')}</span></div></div>
          <div class="ds">${esc(x.desc)}</div>
          <div class="buy"><span>${maxed ? 'Đã tối đa' : kst() + ' ' + cost}</span><button class="btn small ${maxed ? '' : 'primary'}" data-ws="${x.id}" ${maxed || save.stars < cost ? 'disabled' : ''}>${maxed ? 'Max' : 'Nâng cấp'}</button></div></div>`; }).join('')}</div>
    </section>
  </div>`;
  $('#hubCard').innerHTML = h;
  document.querySelectorAll('#hubCard [data-world]').forEach(el => el.onclick = () => { save.selWorld = +el.dataset.world; persist(); renderHub(); });
  document.querySelectorAll('#hubCard [data-ws]').forEach(el => el.onclick = () => buyWs(el.dataset.ws));
  const hb = { sound: () => { toggleSound(); renderHub(); }, set: openSettings, help: openHelp, dev: openDev };
  document.querySelectorAll('#hubCard [data-hb]').forEach(el => el.onclick = () => hb[el.dataset.hb]());
  $('#hubStart').onclick = () => startGame(sel);
}
function buyWs(id) { const c = wsCost(id); if (c === null || save.stars < c) return; save.stars = Math.round((save.stars - c) * 10) / 10; save.ws[id] = wsLevel(id) + 1; persist(); SFX.buy(); renderHub(); renderTop(); }
function hideAll() { document.querySelectorAll('.overlay').forEach(o => o.classList.remove('show')); }
function openHub() { clearTimeout(nextTimer); clearJuice(); run = null; hideAll(); hideTip(); $('#bagPanel').classList.remove('show'); renderAll(); renderHub(); show('#ovHub'); MUSIC.set('hub'); }
function startGame(world) { hide('#ovHub'); ac(); clearJuice(); LOG = LOG.slice(-500); newRun(world); }

// ============================================================ SHOP UI
let ITEM_ORD = 0;
function itemCard(kind, idx, ico, nm, ds, price, rar, sold, full) {
  return `<div class="item h ${sold ? 'sold' : ''}" style="--i:${ITEM_ORD++}"><span class="ico">${ico}</span>
    <div class="it-main"><div class="nm">${esc(nm)}${rar ? ` <span class="rar ${rar}">${RARLBL[rar]}</span>` : ''}</div><div class="ds">${esc(ds)}</div></div>${sold && J('F') ? '<span class="stamp">ĐÃ MUA</span>' : ''}
    <div class="buy"><span>${ic('ticket', 'blue')} ${price}</span><button class="btn small primary" data-buy="${kind}:${idx}" ${sold || full || run.tickets < price ? 'disabled' : ''}>${sold ? 'Đã mua' : (full ? 'Hết ô' : 'Mua')}</button></div></div>`;
}
function shopTarget(kind, id) {
  if (kind === 'relic') return document.querySelector(`#relicBar [data-relic="${id}"]`) || $('#relicBar');
  return kind === 'patch' ? $('#patchBar') : kind === 'pump' ? $('#pumpInfo') : $('#bagBtn');
}
function shopSpent(n) {   // "-N" badge on the ticket stat
  const st = $('#shopTk'); if (!st || !n || !J('F')) return;
  bump(st); const d = document.createElement('span'); d.className = 'dneg'; d.textContent = '−' + n; st.querySelector('b').appendChild(d);
}
function renderShop(mode) {
  const s = run.shop, pw = UI._lastWin; if (!s) return;
  const nxt = run.party + 1, bossNext = G.bossParties.includes(nxt), pb = BT[s.pack];
  ITEM_ORD = 0;
  let h = `<div class="shop-head"><h2>${ic('shop', 'pink')} Cửa hàng hội chợ</h2><div class="chip" id="shopTk"><span class="ci blue">${ic('ticket')}</span><b>${run.tickets}</b><small>vé</small></div>
    <span class="spacer"></span><div class="nextp">Tiếp theo: <b>bữa tiệc ${nxt}/${G.partiesPerRun}</b>${bossNext ? ` · ${ic('crown', 'red')} <b style="color:var(--bad)">tiệc boss</b>` : ''} · chỉ tiêu dự kiến ~<b>${fmt(quotaFor(run.world, nxt, null))} Air</b></div></div>`;
  if (pw) h += `<p class="note win">${ic('popper', 'pink')} Thắng bữa tiệc ${run.party}! +${pw.reward} vé${pw.unused ? ` (gồm ${pw.unused} vé cho bóng chưa dùng)` : ''} · +${fmt(pw.stars)} sao (nhận khi kết thúc lượt)</p>`;
  h += `<div class="shop-cols">
    <div class="col"><h3>Bảo vật <span class="sub">· ${run.relics.length}/${G.relicSlots} ô</span></h3>${s.relics.map((id, i) => itemCard('relic', i, relicIc(id), RE[id].vi, RE[id].desc, relicPrice(id), RE[id].rarity, s.sold['relic' + i], run.relics.length >= G.relicSlots)).join('')}</div>
    <div class="col"><h3>Miếng vá <span class="sub">· ${run.patches.length}/${patchCap()} ô</span></h3>${s.patches.map((id, i) => itemCard('patch', i, patchIc(id), PA[id].vi, PA[id].desc, discount(PA[id].price), null, s.sold['patch' + i], run.patches.length >= patchCap())).join('')}</div>
    <div class="col"><h3>Bóng và dụng cụ</h3>${itemCard('pack', 0, `<span class="badge bg-C">${balIc(s.pack)}</span>`, pb.vi + ' ×2', `${pb.desc} Dung lượng TB ${pb.C}, độ lệch ${Math.round(pb.s * 100)}%.`, discount(pb.price), null, s.sold.pack0, false)}${s.pump ? itemCard('pump', 0, pumpIc(s.pump), PU[s.pump].vi, PU[s.pump].desc + ' Thay dụng cụ hiện tại.', discount(PU[s.pump].price), null, s.sold.pump0, false) : ''}</div>
  </div>`;
  const dis = s.removed || run.tickets < G.removeBalloonPrice || run.bag.length <= G.balloonsPerParty;
  h += `<div class="shop-foot">
    <div class="grp"><h3>Bán bảo vật <span class="sub">· nhận lại vé</span></h3><div class="row">${run.relics.length ? run.relics.map((id, i) => `<button class="btn small" data-sell="${i}">${ic(ICON_R[id])} ${esc(RE[id].vi)} +${relicSell(id)} ${ic('ticket')}</button>`).join('') : '<span class="sub">Chưa có bảo vật nào.</span>'}</div></div>
    <div class="grp"><h3>Túi bóng · ${run.bag.length} quả <span class="sub">· bỏ bớt 1 quả: ${G.removeBalloonPrice} vé${s.removed ? ' (đã dùng)' : ''}</span></h3><div class="row">${Object.entries(bagCounts()).map(([id, c]) => `<button class="btn small" data-rm="${id}" ${dis ? 'disabled' : ''} title="Bỏ 1 quả ${esc(BT[id].vi)}">${balIc(id)} ${esc(BT[id].vi)} ×${c}</button>`).join('')}</div></div>
    <div class="shop-go"><button class="btn" id="shopReroll" ${run.tickets < rerollCost() ? 'disabled' : ''}>${ic('cycle')} Đổi hàng · ${rerollCost()} vé</button><button class="btn primary big" id="shopGo">Tiệc tiếp theo ${ic('play')}</button></div>
  </div>`;
  const card = $('#shopCard');
  card.innerHTML = h;
  card.classList.remove('fresh', 'reroll');
  if (mode && J('F')) { void card.offsetWidth; card.classList.add(mode); clearTimeout(renderShop._t); renderShop._t = setTimeout(() => card.classList.remove('fresh', 'reroll'), 900); }
  document.querySelectorAll('#shopCard [data-buy]').forEach(el => el.onclick = () => {
    const [k, i] = el.dataset.buy.split(':'), it = el.closest('.item'), icoEl = it.querySelector('.ico'), from = STAGE.center(icoEl || it), ico = icoEl ? icoEl.innerHTML : '', tk0 = run.tickets;
    const id = k === 'relic' ? run.shop.relics[+i] : null;
    if (!buy(k, +i)) return;
    SND.play('coin'); renderShop(); renderAll(); shopSpent(tk0 - run.tickets);
    if (J('F')) fly(from, shopTarget(k, id), ico, 480, 'buy', f => { if (id) procRelic(id); else bump(shopTarget(k)); if (!f) SND.play('sparkle', { vol: 0.5 }); });
  });
  document.querySelectorAll('[data-sell]').forEach(el => el.onclick = () => { if (sellRelic(+el.dataset.sell)) { SND.play('coin', { rate: 0.85 }); renderShop(); renderAll(); bump('#shopTk'); } });
  document.querySelectorAll('[data-rm]').forEach(el => el.onclick = () => { const tk0 = run.tickets; if (removeFromBag(el.dataset.rm)) { SND.play('popS', { vol: 0.45, rate: 1.35 }); renderShop(); renderAll(); shopSpent(tk0 - run.tickets); } });
  $('#shopReroll').onclick = () => { const tk0 = run.tickets; if (shopReroll()) { SND.play('cards'); renderShop('reroll'); renderAll(); shopSpent(tk0 - run.tickets); } };
  $('#shopGo').onclick = () => { hide('#ovShop'); UI._lastWin = null; leaveShop(); };
}

// ============================================================ RUN END / HELP / DEV
function renderEnd(p) {
  const s = run.stats, final = p.win && run.world === D.worlds.length;
  const [ik, ibg] = final ? ['boom', 'sqL'] : p.win ? ['trophy', 'sqL'] : ['balloons', 'sqC'];
  let h = ART_PACK ? `<div class="party-ico${ibg === 'sqC' ? ' grey' : ''}" style="background-image:var(--img-${ibg})">${ic(ik)}</div>` : '';
  h += final ? `<h2>Vụ nổ lớn!</h2><p>Quả bóng lớn tới mức nó nổ tung thành một vũ trụ mới. Bạn đã hoàn thành One More Pump (bản chơi thử).</p>`
    : p.win ? `<h2>Thắng thế giới ${run.world}: ${esc(W().vi)}!</h2>`
    : `<h2>Hết bóng ở bữa tiệc ${run.party}</h2><p class="sub">Chưa đạt chỉ tiêu ${fmt(run.quota)} Air (mới có ${fmt(run.partyAir)}).</p>`;
  h += `<div class="tiles"><div class="tile"><div class="t-l">Tiệc đã thắng</div><div class="t-v">${run.cleared}<small>/${G.partiesPerRun}</small></div></div>
    <div class="tile"><div class="t-l">Sao nhận được</div><div class="t-v">${kst()} ${fmt(p.stars)}</div></div>
    <div class="tile"><div class="t-l">Nhát bơm</div><div class="t-v">${s.pumps}</div></div>
    <div class="tile"><div class="t-l">Buộc / nổ</div><div class="t-v">${s.ties} / ${s.pops}</div></div>
    <div class="tile"><div class="t-l">Quả giá trị nhất</div><div class="t-v">${fmt(s.best)}</div></div></div>`;
  if (p.first) h += `<p class="note win">${ic('gift', 'pink')} Lần đầu thắng thế giới này: +${G.worldFirstClearStars * run.world} sao.${run.world < D.worlds.length ? ` Đã mở thế giới ${run.world + 1}!` : ''}</p>`;
  h += `<div class="row" style="margin-top:16px"><button class="btn primary big" id="endHub">${ic('home')} Về xưởng</button><button class="btn" id="endAgain">${ic('cycle')} Chơi lại thế giới ${run.world}</button><button class="btn" id="endCsv">Xuất nhật ký CSV</button></div>`;
  $('#endCard').innerHTML = h;
  const w = run.world;
  $('#endHub').onclick = openHub;
  $('#endAgain').onclick = () => { hideAll(); startGame(Math.min(w, save.worldUnlocked)); };
  $('#endCsv').onclick = exportCSV;
}
function openHelp() {
  const rows = D.balloons.map(b => { const o = evOptimal(b); return `<tr><td><span class="dot" style="background:${COLOR_B[b.id]}"></span> ${esc(b.vi)}</td><td>${b.C}</td><td>${Math.round(b.s * 100)}%</td><td>${o.n}</td><td>${Math.round(o.p * 100)}%</td><td>${esc(b.desc)}</td></tr>`; }).join('');
  $('#helpCard').innerHTML = `<h2>Cách chơi</h2>
    <p><b>Mục tiêu:</b> mỗi bữa tiệc có một chỉ tiêu Air và số bóng có hạn. Thắng đủ 9 bữa tiệc để thắng thế giới. Có 5 thế giới, mỗi thế giới lớn hơn 1.000 lần.</p>
    <p><b>Bơm</b> (giữ nút Bơm, giữ <span class="kbd">Space</span> hoặc bấm vào quả bóng): mỗi nhát thêm Air, nhát sau đáng giá hơn nhát trước, nhưng áp suất tăng.</p>
    <p><b>Buộc lại</b> (<span class="kbd">Enter</span>): chốt giá trị quả bóng vào tổng. Nếu bóng <b>nổ</b>, bạn mất giá trị quả đó (trừ phần được giữ lại).</p>
    <p>Mỗi quả có <b>ngưỡng nổ ẩn</b>. Loại bóng quyết định dung lượng trung bình và độ khó đoán. Khi gần ngưỡng, bóng rung mạnh hơn và tiếng rít cao dần. Bảo vật, miếng vá và Xưởng cho thêm thông tin.</p>
    <p><b>Miếng vá</b>: phím <span class="kbd">1</span>–<span class="kbd">4</span>. <b>Bảo vật</b> tự kích hoạt. Sau mỗi bữa tiệc có <b>cửa hàng</b>. Tiệc 3, 6, 9 là <b>boss</b> với luật riêng. Thua thì dùng <b>sao</b> để nâng cấp ở <b>Xưởng</b>.</p>
    <h3>Các loại bóng</h3><table class="mini"><tr><th>Loại</th><th>Dung lượng TB</th><th>Độ lệch</th><th>Nhát tối ưu*</th><th>P(an toàn)</th><th>Ghi chú</th></tr>${rows}</table>
    <p class="sub">* Số nhát cho giá trị kỳ vọng cao nhất khi chưa có bảo vật, ở thế giới 1.</p>
    <p class="sub">Mẹo: bấm <span class="kbd">Space</span>, <span class="kbd">Enter</span> hoặc chạm màn hình để bỏ qua hoạt ảnh tính điểm. Âm lượng, tốc độ tính điểm và chuyển động chỉnh ở nút ${ic('cog')} Cài đặt.</p>
    <h3>Nguồn âm thanh</h3>
    <p class="sub">Toàn bộ âm thanh và nhạc là CC0 (miền công cộng), dùng được cho mục đích thương mại. Vẫn ghi công để cảm ơn tác giả.</p>
    <div class="credits">${(AUDIO_PACK ? AUDIO_PACK.credits : []).map(c => `<div>${esc(c.t)} · <b>${esc(c.a)}</b> · ${esc(c.l)}<br><span class="sub">${esc(c.u)}</span></div>`).join('') || '<div>Bản build này không nhúng âm thanh.</div>'}</div>
    <h3>Nguồn đồ hoạ và phông chữ</h3>
    <p class="sub">Đồ hoạ CC0 (Kenney, AJ Ashton, Openclipart, OpenGameArt), biểu tượng game-icons.net theo giấy phép CC BY 3.0 (bắt buộc ghi công, dùng thương mại được), phông Baloo 2 theo SIL OFL 1.1.</p>
    <div class="credits">${(ART_PACK ? ART_PACK.credits : []).map(c => `<div>${esc(c.t)} · <b>${esc(c.a)}</b> · ${esc(c.l)}<br><span class="sub">${esc(c.u)}</span></div>`).join('') || '<div>Bản build này không nhúng đồ hoạ.</div>'}</div>
    <div class="row" style="margin-top:12px"><button class="btn primary" id="helpClose">Đóng</button></div>`;
  show('#ovHelp');
  $('#helpClose').onclick = () => { hide('#ovHelp'); resume(); };
}
function openSettings() {
  const s = save.settings;
  const seg = (name, opts, cur) => `<span class="seg">${opts.map(([v, l]) => `<button data-set="${name}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</span>`;
  $('#setCard').innerHTML = `<h2>${ic('cog')} Cài đặt</h2>
    <div class="set-row"><label>Âm thanh</label>${seg('sound', [[1, 'Bật'], [0, 'Tắt']], s.sound ? 1 : 0)}</div>
    <div class="set-row"><label>Nhạc nền</label><input type="range" min="0" max="100" value="${Math.round(s.musicVol * 100)}" id="setMusic"></div>
    <div class="set-row"><label>Hiệu ứng âm thanh</label><input type="range" min="0" max="100" value="${Math.round(s.sfxVol * 100)}" id="setSfx"></div>
    <div class="set-row"><label>Chuyển động<div class="sub">Rung màn hình, zoom, loá, khựng hình khi nổ</div></label>${seg('motion', [[1, 'Đầy đủ'], [0, 'Giảm']], s.motion ? 1 : 0)}</div>
    <div class="set-row"><label>Tốc độ tính điểm</label>${seg('speed', [[1, '1×'], [2, '2×'], [9, 'Tức thì']], s.speed || 1)}</div>
    <div class="set-row"><label>Rung điện thoại</label>${seg('haptics', [[1, 'Bật'], [0, 'Tắt']], s.haptics ? 1 : 0)}</div>
    <p class="sub">"Chuyển động" mặc định theo cài đặt giảm chuyển động của hệ điều hành.</p>
    <div class="row" style="margin-top:12px"><button class="btn primary" id="setClose">Đóng</button></div>`;
  show('#ovSet');
  document.querySelectorAll('[data-set]').forEach(el => el.onclick = () => {
    const k = el.dataset.set, v = +el.dataset.v; s[k] = k === 'speed' ? v : !!v; persist(); applySettings(); if (k === 'sound' && v) { ac(); MUSIC.refresh(); } openSettings();
  });
  $('#setMusic').oninput = e => { s.musicVol = e.target.value / 100; applyVolumes(); };
  $('#setMusic').onchange = persist;
  $('#setSfx').oninput = e => { s.sfxVol = e.target.value / 100; applyVolumes(); };
  $('#setSfx').onchange = () => { persist(); SND.play('ting'); };
  $('#setClose').onclick = () => { hide('#ovSet'); resume(); };
}
function applySettings() { document.body.classList.toggle('calm', !save.settings.motion); applyVolumes(); renderAll(); }
function openDev() {
  $('#devCard').innerHTML = `<h2>${ic('spanner')} Công cụ dev</h2>
    <div class="row"><button class="btn" id="dvT">${DEV.showT ? 'Ẩn' : 'Hiện'} ngưỡng nổ T</button><button class="btn" id="dvTk">+20 vé</button><button class="btn" id="dvSt">+50 sao</button>
    <button class="btn" id="dvWin">Thắng tiệc hiện tại</button><button class="btn" id="dvW">Mở mọi thế giới</button><button class="btn" id="dvCsv">Xuất nhật ký CSV</button><button class="btn" id="dvReset">Xoá dữ liệu lưu</button></div>
    <h3>Bot mô phỏng</h3>
    <p class="sub">Bot dừng ở ~90% số nhát tối ưu, dùng thông tin từ bảo vật và miếng vá, mua đồ hiếm nhất mua được. Chạy trên bản sao dữ liệu, không ảnh hưởng save.</p>
    <div class="row"><button class="btn" id="dvA1">200 lượt W1, chưa nâng cấp</button><button class="btn" id="dvA2">200 lượt W1 với Xưởng hiện tại</button><button class="btn" id="dvA3">Chiến dịch: từ đầu tới W5</button></div>
    <div id="dvOut" class="note" style="margin-top:10px">Chưa chạy.</div>
    <h3>Juice: bật/tắt từng nhóm để so sánh A/B</h3>
    <div class="row">${JUICE_GROUPS.map(([k, l]) => `<label class="qitem"><input type="checkbox" data-juice="${k}" ${J(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <h3>Soundboard: nghe thử và chọn âm</h3>
    <p class="sub">Bấm để nghe; ô có viền là âm đang dùng (lưu trong trình duyệt). Nhạc: bấm để chuyển bài, "Trả nhạc" để về nhạc của màn hiện tại.</p>
    ${soundboardHtml()}
    <div class="row" style="margin-top:12px"><button class="btn primary" id="dvClose">Đóng</button></div>`;
  show('#ovDev');
  const out = $('#dvOut');
  document.querySelectorAll('[data-juice]').forEach(el => el.onchange = () => { save.settings.juice = Object.assign({}, save.settings.juice, { [el.dataset.juice]: el.checked }); persist(); renderAll(); });
  document.querySelectorAll('[data-sb]').forEach(el => el.onclick = () => {
    const [key, ci] = el.dataset.sb.split('|'), mus = key.startsWith('m:');
    save.settings.audioPick = Object.assign({}, save.settings.audioPick, { [key]: +ci }); persist(); ac();
    el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el));
    if (mus) { MUSIC.set(key.slice(2)); } else SND.play(key, { cand: +ci });
  });
  const sbStop = $('#sbStop'); if (sbStop) sbStop.onclick = () => MUSIC.set(contextMusic());
  $('#dvT').onclick = () => { DEV.showT = !DEV.showT; openDev(); renderHud(); };
  $('#dvTk').onclick = () => { if (run) { run.tickets += 20; renderAll(); if (run.shop) renderShop(); } };
  $('#dvSt').onclick = () => { save.stars += 50; persist(); renderAll(); if ($('#ovHub').classList.contains('show')) renderHub(); };
  $('#dvWin').onclick = () => { if (run && !run.over && !run.shop) { run.partyAir = run.quota; hide('#ovDev'); if (run.cur) run.cur.done = true; run.cur = null; partyWon(); } };
  $('#dvW').onclick = () => { save.worldUnlocked = D.worlds.length; persist(); if ($('#ovHub').classList.contains('show')) renderHub(); };
  $('#dvCsv').onclick = exportCSV;
  $('#dvReset').onclick = () => { if (confirm('Xoá toàn bộ tiến trình đã lưu?')) { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(LEGACY_SAVE_KEY); } catch (e) {} save = defaultSave(); openHub(); } };
  const report = r => `Lượt: <b>${r.runs}</b> · thắng trọn: <b>${Math.round(r.winRate * 100)}%</b> · TB tiệc thắng: <b>${r.avgCleared.toFixed(2)}</b><br>Tỷ lệ thắng tới tiệc 1..9: ${r.reach.map(x => Math.round(x * 100) + '%').join(' · ')}`;
  $('#dvA1').onclick = () => { out.innerHTML = report(autoplay({ world: 1, runs: 200, ws: {} })); };
  $('#dvA2').onclick = () => { out.innerHTML = report(autoplay({ world: 1, runs: 200, ws: save.ws })); };
  $('#dvA3').onclick = () => { const r = autoplay({ campaign: true, runs: 400, ws: {} }); out.innerHTML = `Chiến dịch từ số 0 (${r.runs} lượt): số lượt cần để thắng lần đầu mỗi thế giới: ` +
    Object.entries(r.firstClear).map(([k, v]) => `${k}: <b>${v}</b>`).join(' · ') + `<br>Xưởng cuối: ${Object.entries(r.finalWs).map(([k, v]) => `${WSD[k].vi} ${v}`).join(', ')}`; };
  $('#dvClose').onclick = () => { hide('#ovDev'); resume(); };
}

// ============================================================ BOT (headless balance check)
function botPlayBalloon(factor) {
  let b = run.cur;
  const pi = run.patches.findIndex(id => ['P01', 'P03', 'P08', 'P02'].includes(id));
  if (pi >= 0 && b.pumps === 0) usePatch(pi);
  b = run.cur; if (!b || b.done) return;
  const bt = BT[b.id];
  let target = b.final ? 999 : Math.max(1, Math.round(evOptimal(bt, capMult()).n * factor));
  if ((FXB[b.id] || {}).popBonus) target = 999;
  const minP = bossMinPumps(), maxP = bossMaxPumps();
  if (minP) target = Math.max(target, minP);
  if (maxP) target = Math.min(target, maxP);
  let guard = 0;
  while (run.cur === b && !b.done && guard++ < 600) {
    if (b.final) { if (run.partyAir + b.value >= run.quota) { tieBalloon(); break; } pumpAction(); continue; }
    let stopAt = target;
    if (b.exact) stopAt = effT(b); else if (b.window) stopAt = Math.max(1, Math.min(stopAt, b.window[0]));
    if (b.pumps > 0 && (b.warned || b.stress >= stopAt || run.partyAir + b.value * (b.golden ? 3 : 1) >= run.quota)) { tieBalloon(); break; }
    pumpAction();
  }
}
function botShop() {
  const s = run.shop;
  const order = s.relics.map((id, i) => ({ id, i, r: 'LRUC'.indexOf(RE[id].rarity) })).sort((a, b) => a.r - b.r);
  for (const o of order) if (run.relics.length < G.relicSlots && run.tickets >= relicPrice(o.id)) buy('relic', o.i);
  if (s.pump && ['U05', 'U04', 'U02'].includes(s.pump) && run.tickets >= discount(PU[s.pump].price)) buy('pump', 0);
  if (BT[s.pack].rarity !== 'Common' && run.tickets >= discount(BT[s.pack].price) + 2) buy('pack', 0);
  s.patches.forEach((id, i) => { if (run.patches.length < patchCap() && run.tickets >= discount(PA[id].price)) buy('patch', i); });
  leaveShop();
}
function spendStarsGreedy() {
  const pri = ['WS01', 'WS03', 'WS04', 'WS06', 'WS05', 'WS02', 'WS07', 'WS08', 'WS09'];
  let bought = true;
  while (bought) {
    bought = false;
    const opts = pri.map(id => ({ id, c: wsCost(id) })).filter(o => o.c !== null && o.c <= save.stars).sort((a, b) => a.c - b.c);
    if (opts.length) { save.stars -= opts[0].c; save.ws[opts[0].id] = wsLevel(opts[0].id) + 1; bought = true; }
  }
}
function autoplay(opts) {
  const keep = { H: HEADLESS, run, save }; HEADLESS = true;
  save = defaultSave(); save.ws = Object.assign({}, opts.ws || {}); save.worldUnlocked = opts.campaign ? 1 : D.worlds.length;
  const res = { runs: 0, wins: 0, cleared: [], reachCount: Array(9).fill(0), firstClear: {}, finalWs: {} };
  try {
    for (let k = 0; k < opts.runs; k++) {
      const world = opts.campaign ? save.worldUnlocked : opts.world;
      newRun(world);
      let guard = 0;
      while (!run.over && guard++ < 10000) {
        if (run.shop) { botShop(); continue; }
        if (!run.cur) { if (run.queue.length) nextBalloon(); else break; }
        botPlayBalloon(opts.factor || 0.9);
      }
      res.runs++; if (run.won) res.wins++; res.cleared.push(run.cleared);
      for (let p = 0; p < run.cleared; p++) res.reachCount[p]++;
      if (opts.campaign) {
        if (run.won && !res.firstClear['W' + world]) res.firstClear['W' + world] = k + 1;
        spendStarsGreedy();
        if (save.cleared['W' + D.worlds.length]) break;
      }
    }
    res.finalWs = Object.assign({}, save.ws);
  } finally { HEADLESS = keep.H; run = keep.run; save = keep.save; }
  res.winRate = res.wins / Math.max(1, res.runs);
  res.avgCleared = res.cleared.reduce((a, b) => a + b, 0) / Math.max(1, res.runs);
  res.reach = res.reachCount.map(c => c / Math.max(1, res.runs));
  return res;
}
// ============================================================ CANVAS RENDER
const cv = $('#cv'), ctx = cv.getContext('2d');
let VW = 800, VH = 600;
let LAYOUT = null, CANVAS_K = 1;   // play area (fixed per orientation); canvas pixels per logical pixel
function resize() {
  STAGE.fit(); hideTip();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  VW = STAGE.w; VH = STAGE.h;
  CANVAS_K = Math.min(STAGE.s * dpr, 2);   // cap the backing store at 2560 px on the long side
  cv.width = Math.max(1, Math.round(VW * CANVAS_K)); cv.height = Math.max(1, Math.round(VH * CANVAS_K));
  ctx.setTransform(CANVAS_K, 0, 0, CANVAS_K, 0, 0);
  LAYOUT = null;
}
window.addEventListener('resize', resize);
const VIS = { appear: 0, puff: 0, tie: null, ring: null, particles: [], texts: [], shake: 0, stars: null,
  bal: { r: 0, v: 0, k: 0, kv: 0 }, pulses: [], cue: 0, trauma: 0, punch: 0, flash: null, freeze: null, result: null,
  armAt: 0, lastCreak: 0, beatT: 0, nextBeat: 0, flip: null, bokeh: null, lastTickS: 0, lastStreak: 0 };
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(h, to, w) { const a = hexToRgb(h), b = to === 'w' ? [255, 255, 255] : [0, 0, 0]; return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * w)).join(',')})`; }
function playArea() {   // the open middle of the stage between the HUD columns (see the #stage CSS)
  return LAYOUT || (LAYOUT = STAGE.port ? { top: 432, bottom: STAGE.h - 262 } : { top: 104, bottom: 604 });
}
// One tension signal for every cue (wobble, squeak, creak, strain, vignette, zoom, music filter): flat early, noisy per balloon,
// so no effect gives a sharper read of the hidden threshold than the designed tell.
function stressCue(b) {
  if (!b || b.done || tellsHidden()) return 0;
  const T = effT(b); if (!T) return 0;
  return clamp(Math.pow(clamp(b.stress / T, 0, 1.2), 2.5) * (b.tellNoise || 1), 0, 1);
}
function anchor() { const L = playArea(); return { x: VW / 2, y: (L.top + L.bottom) / 2 }; }
function balloonRadius(b) {
  const L = playArea(), R0 = Math.min(VW, VH) * 0.06, maxR = Math.max(28, Math.min(VW * 0.36, (L.bottom - L.top) / 2 - 14));
  const base = b && b.final ? R0 * 1.8 : R0;
  return Math.min(maxR, base * (1 + 0.075 * Math.min(b ? b.pumps : 0, 40)));
}
function floatText(text, color, size, icon) {
  if (HEADLESS) return;
  const a = anchor(), lane = VIS.texts.length % 4;
  VIS.texts.push({ text, color, icon, size: size || 18, x: a.x + (lane % 2 ? 1 : -1) * (6 + lane * 8), y: a.y - 40 - lane * 24, vy: -38, life: 1.6, t: 0 });
}
const FONT_UI = '"Baloo 2", system-ui, sans-serif';
function knotOffset(r, id, sx, sy, rot) {   // where the string meets the balloon, in the balloon's local frame
  if (!ART.on || !ART.bal[id] || id === 'B04') return { x: 0, y: r * (id === 'B04' ? 1.04 : 1.08) };
  const s = 2.2 * r / BAL_GEO.bodyH, lx = (BAL_GEO.kx - BAL_GEO.cx) * s * (sx || 1), ly = (BAL_GEO.ky - BAL_GEO.cy) * s * (sy || 1), c = Math.cos(rot || 0), n = Math.sin(rot || 0);
  return { x: lx * c - ly * n, y: lx * n + ly * c };
}
function startTieAnim(b) {
  const a = anchor();
  VIS.tie = { t0: now(), id: b.id, shown: b.shownId, twin: b.T2 != null, r: J('A') ? Math.max(8, VIS.bal.r) : balloonRadius(b), x: a.x, y: a.y, golden: b.golden };
}
function confettiBurst(x, y, r, n, col) {
  const pal = [col, '#ffd166', '#06d6a0', '#118ab2', '#ef476f', '#ffffff'], big = n > 150;
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2, sp = (big ? 260 : 160) + Math.random() * (big ? 520 : 260);
    VIS.particles.push({ x: x + Math.cos(ang) * r * 0.6, y: y + Math.sin(ang) * r * 0.6, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 60,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, w: 4 + Math.random() * 6, h: 3 + Math.random() * 4, c: pal[i % pal.length], life: 1.3 + Math.random() * 0.7, t: 0 });
  }
}
function startPopAnim(b) {
  const a = anchor(), r = J('A') ? Math.max(10, VIS.bal.r) : balloonRadius(b), col = COLOR_B[b.id] || '#ff4d6d';
  if (!J('D')) {   // A/B: previous behaviour (rainbow confetti for every balloon)
    confettiBurst(a.x, a.y, r, b.final ? 260 : 80, col);
    VIS.ring = { x: a.x, y: a.y, r0: r, t0: now(), big: !!b.final };
    if (save.settings.motion) VIS.shake = b.final ? 22 : 10;
    return;
  }
  const snap = { x: a.x, y: a.y, r, id: b.id, shown: b.shownId === 'B11' ? 'B11' : b.id, golden: b.golden, twin: b.T2 != null, final: !!b.final, pumps: b.pumps };
  if (save.settings.motion) VIS.freeze = { until: now() + 70, snap };   // hit-stop: hold the over-stretched frame
  else spawnPopFx(snap);
}
function spawnPopFx(s) {
  const col = s.golden ? '#f2c14e' : (COLOR_B[s.id] || '#ff4d6d'), dark = mix(s.golden ? '#f2c14e' : (COLOR_B[s.id] || '#ff4d6d'), 'b', 0.3), t0 = now();
  const n = (10 + Math.min(6, Math.round(s.pumps / 4))) * (s.twin ? 2 : 1);
  for (let i = 0; i < n; i++) {   // rubber shreds in the balloon's own colour
    const ang = Math.random() * Math.PI * 2, sp = 140 + Math.random() * 220 + s.r * 1.2, sz = (8 + Math.random() * 10) * (1 + s.r / 160);
    const k = Math.random() < 0.5 ? 3 : 4, pts = [];
    for (let j = 0; j < k; j++) { const a2 = j / k * Math.PI * 2 + Math.random() * 0.8, rr = sz * (0.5 + Math.random() * 0.6); pts.push([Math.cos(a2) * rr, Math.sin(a2) * rr]); }
    const ox = s.twin ? (i % 2 ? 0.55 : -0.55) * s.r : 0;
    VIS.particles.push({ kind: 'shred', x: s.x + ox + Math.cos(ang) * s.r * 0.7, y: s.y + Math.sin(ang) * s.r * 0.7, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 80,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16, pts, c: col, c2: dark, life: 1.1 + Math.random() * 0.7, t: 0, g: 380, drag: 2.2 });
  }
  for (let i = 0; i < 10; i++) {   // puff of released air
    const ang = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 90;
    VIS.particles.push({ kind: 'puff', x: s.x + Math.cos(ang) * s.r * 0.5, y: s.y + Math.sin(ang) * s.r * 0.5, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      r0: 4 + Math.random() * 6, r1: 18 + s.r * 0.35, life: 0.5 + Math.random() * 0.3, t: 0, g: 0, drag: 3 });
  }
  if (s.id === 'B09' || s.final) confettiBurst(s.x, s.y, s.r, s.final ? 260 : 90, col);
  VIS.ring = { x: s.x, y: s.y, r0: s.r, t0, big: !!s.final };
  VIS.flash = { t0, a: save.settings.motion ? 0.35 : 0.15 };
  VIS.punch = save.settings.motion ? 0.05 : 0;
  capParticles();
}
function cloud(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.arc(x + r * 0.9, y + 6, r * 0.8, 0, Math.PI * 2); ctx.arc(x - r * 0.9, y + 8, r * 0.7, 0, Math.PI * 2); ctx.fill(); }
function artReady(...ks) { return ks.every(k => ART.img[k] && ART.img[k].complete && ART.img[k].naturalWidth); }
function paintWorld(x, W, H, w) {   // static world art into a context of logical size W x H
  const cover = im => { const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w2 = im.naturalWidth * s, h2 = im.naturalHeight * s; x.drawImage(im, (W - w2) / 2, H - h2, w2, h2); };
  if (w === 1 || w === 2 || w === 3) {
    cover(ART.img['bgW' + w]);
    if (w === 1) {
      const bt = ART.svgImg.bunting, st = ART.svgImg.streamers;
      if (bt) { const bw = Math.max(240, W / 3.2), bh = bw * bt.naturalHeight / bt.naturalWidth; for (let i = 0; i * bw * 0.92 < W + bw; i++) x.drawImage(bt, i * bw * 0.92 - bw * 0.1, -bh * 0.2, bw, bh); }
      if (st) { const sw = Math.min(170, W * 0.16), sh = sw * st.naturalHeight / st.naturalWidth; x.drawImage(st, -sw * 0.12, bt ? 16 : -sh * 0.05, sw, sh); x.save(); x.translate(W, 0); x.scale(-1, 1); x.drawImage(st, -sw * 0.12, bt ? 16 : -sh * 0.05, sw, sh); x.restore(); }
    }
  } else if (w === 4) {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d1238'); g.addColorStop(0.55, '#343a8c'); g.addColorStop(1, '#a592e4'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const cl = ART.img.cloudLayer; if (cl && cl.complete) { const s = W / cl.naturalWidth; x.globalAlpha = 0.85; x.drawImage(cl, 0, H - cl.naturalHeight * s * 0.8, W, cl.naturalHeight * s); x.globalAlpha = 1; }
  } else {
    const st = ART.img.stars; if (st && st.complete) { x.fillStyle = x.createPattern(st, 'repeat'); x.fillRect(0, 0, W, H); } else { x.fillStyle = '#1b1238'; x.fillRect(0, 0, W, H); }
    const pa = ART.img.planetA, pb = ART.img.planetB, u = Math.min(W, H);
    if (pa && pa.complete) x.drawImage(pa, W * 0.8 - u * 0.12, H * 0.08, u * 0.24, u * 0.24);
    if (pb && pb.complete) x.drawImage(pb, W * 0.07, H * 0.52, u * 0.13, u * 0.13);
  }
}
function worldBgCanvas(w) {   // static world art, rendered once per world/size into an offscreen canvas
  const k = CANVAS_K, key = `${w}:${VW}x${VH}:${k.toFixed(3)}:${Object.keys(ART.svgImg).length}`;
  if (ART.bg.key === key && ART.bg.cv) return ART.bg.cv;
  const cv = ART.bg.cv || document.createElement('canvas'); cv.width = Math.max(1, Math.round(VW * k)); cv.height = Math.max(1, Math.round(VH * k));
  const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, VW, VH);
  paintWorld(x, VW, VH, w);
  ART.bg.key = key; ART.bg.cv = cv; ART.bg.bmp = null; ART.deco = []; ART.decoWorld = w;
  if (window.createImageBitmap) createImageBitmap(cv).then(bm => { if (ART.bg.key === key) ART.bg.bmp = bm; }).catch(() => {});
  return cv;
}
function balloonAt(x, id, cx, cy, r) {   // a balloon sprite with body radius r centred at (cx, cy); returns the knot
  const spr = ART.bal[id]; if (!spr) return null;
  if (id === 'B04') { x.drawImage(spr, cx - r * 1.06, cy - r * 1.06, r * 2.12, r * 2.12); return { x: cx, y: cy + r * 1.04 }; }
  const s = 2.2 * r / BAL_GEO.bodyH; x.drawImage(spr, cx - BAL_GEO.cx * s, cy - BAL_GEO.cy * s, BAL_GEO.cw * s, BAL_GEO.ch * s);
  return { x: cx + (BAL_GEO.kx - BAL_GEO.cx) * s, y: cy + (BAL_GEO.ky - BAL_GEO.cy) * s };
}
function buildWorldThumbs() {   // 16:9 posters of each world for the hub, the world tabs and the blurred window backdrop
  ART.worldThumb = {};
  const W = 1280, H = 720, c = document.createElement('canvas'); c.width = 640; c.height = 360;
  const x = c.getContext('2d'), img = k => (ART.img[k] && ART.img[k].complete && ART.img[k].naturalWidth) ? ART.img[k] : null;
  const put = (im, u, v, h) => { if (im) x.drawImage(im, u * W, v * H, h * im.naturalWidth / im.naturalHeight, h); };
  let seed = 7; const r01 = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // fixed layout, independent of the game RNG
  for (let w = 1; w <= D.worlds.length; w++) {
    x.setTransform(0.5, 0, 0, 0.5, 0, 0); x.clearRect(0, 0, W, H);
    if (w <= 3 && !img('bgW' + w)) continue;
    paintWorld(x, W, H, w);
    if (w === 1) { put(img('cloud1'), 0.12, 0.26, 90); put(img('cloud3'), 0.7, 0.32, 80); }
    if (w === 2) { put(img('cloud2'), 0.04, 0.1, 120); put(img('cloud4'), 0.7, 0.2, 110); put(img('cloud1'), 0.34, 0.66, 80);
      [['B02', 0.2, 0.5, 34], ['B07', 0.8, 0.62, 30], ['B08', 0.9, 0.3, 24]].forEach(([id, u, v, r]) => balloonAt(x, id, u * W, v * H, r)); }
    if (w === 3) { put(img('hotairP'), 0.08, 0.14, 230); put(ART.svgImg.hotair1, 0.74, 0.08, 250); put(ART.svgImg.hotair2, 0.32, 0.05, 120); }
    if (w === 4) { x.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { x.globalAlpha = 0.3 + r01() * 0.6; const z = 1 + r01() * 2.5; x.fillRect(r01() * W, r01() * H * 0.6, z, z); } x.globalAlpha = 1; }
    const hero = { 1: 'B01', 2: 'B06', 3: 'B07', 4: 'B03', 5: 'FINAL' }[w], kn = balloonAt(x, hero, W * 0.5, H * 0.42, w === 5 ? 170 : 140);
    if (kn) { x.strokeStyle = w >= 4 ? 'rgba(255,255,255,.7)' : 'rgba(40,36,56,.75)'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.moveTo(kn.x, kn.y); x.bezierCurveTo(kn.x + 26, kn.y + 70, kn.x - 26, kn.y + 130, kn.x + 8, H + 10); x.stroke(); }
    try { ART.worldThumb[w] = c.toDataURL('image/jpeg', 0.86); } catch (e) {}
  }
}
function drawWorldDeco(w, t) {   // moving decorations over the static art
  if (!ART.deco.length) {
    const rndr = (a, b) => a + Math.random() * (b - a);
    if (w === 2) {
      for (let i = 0; i < 5; i++) ART.deco.push({ k: 'cloud' + (1 + i % 4), x: rndr(0, 1), y: rndr(0.08, 0.5), s: rndr(0.004, 0.012), sc: rndr(0.55, 1.1) });
      for (const id of ['B01', 'B02', 'B07', 'B06', 'B08', 'B05']) ART.deco.push({ bal: id, x: rndr(0.05, 0.95), y: rndr(0.2, 1.1), s: rndr(0.012, 0.03), sc: rndr(9, 16), ph: rndr(0, 6) });
    } else if (w === 3) {
      const ks = ['hotairP', 'hotair1', 'hotairP', 'hotair2', 'hotair3'].filter(k => k === 'hotairP' ? ART.img.hotairP : ART.svgImg[k]);
      ks.slice(0, 4).forEach((k, i) => ART.deco.push({ hot: k, x: rndr(0, 1), y: rndr(0.05, 0.3), s: rndr(0.003, 0.008) * (i % 2 ? -1 : 1), sc: rndr(0.3, 0.55), ph: rndr(0, 6) }));
    } else if (w === 1) {
      for (let i = 0; i < 2; i++) ART.deco.push({ k: 'cloud' + (1 + i * 2), x: rndr(0, 1), y: rndr(0.14, 0.3), s: rndr(0.003, 0.006), sc: rndr(0.6, 0.9) });
    }
    if (w >= 4) { if (!VIS.stars) VIS.stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 1.6 + 0.3 })); }
    if (!ART.deco.length) ART.deco.push({ none: true });
  }
  const live = J('F'), tt = t / 1000;
  for (const d of ART.deco) {
    if (d.none) continue;
    if (d.k) { const im = ART.img[d.k]; if (!im || !im.complete) continue; const wv = im.naturalWidth * d.sc, x = ((d.x + (live ? tt * d.s : 0)) % 1.3) * (VW + wv) - wv; ctx.globalAlpha = 0.95; ctx.drawImage(im, x, d.y * VH, wv, im.naturalHeight * d.sc); ctx.globalAlpha = 1; }
    else if (d.bal) { const spr = ART.bal[d.bal]; if (!spr) continue; const y = (((d.y - (live ? tt * d.s : 0)) % 1.3) + 1.3) % 1.3 * VH - 60, x = d.x * VW + Math.sin(tt * 0.8 + d.ph) * 10; ctx.globalAlpha = 0.85; drawBalloonBody(x, y, d.sc, d.bal, { alpha: 0.85, rot: Math.sin(tt + d.ph) * 0.08 }); ctx.globalAlpha = 1; }
    else if (d.hot) { const im = d.hot === 'hotairP' ? ART.img.hotairP : ART.svgImg[d.hot]; if (!im || !im.complete) continue; const h = Math.min(VH * 0.26, 170) * d.sc, wv = h * im.naturalWidth / im.naturalHeight; const x = ((((d.x + (live ? tt * d.s : 0)) % 1.2) + 1.2) % 1.2) * (VW + wv) - wv, y = d.y * VH + Math.sin(tt * 0.9 + d.ph) * 6; ctx.globalAlpha = 0.88; ctx.drawImage(im, x, y, wv, h); ctx.globalAlpha = 1; }
  }
  if (w >= 4 && VIS.stars) {
    ctx.fillStyle = '#ffffff';
    VIS.stars.forEach((s, i) => { ctx.globalAlpha = (w === 4 ? 0.5 : 0.8) * (live ? 0.55 + 0.45 * Math.sin(t / 600 + i * 1.7) : 0.8); ctx.fillRect(s.x * VW, s.y * VH * (w === 4 ? 0.6 : 1), s.s, s.s); });
    ctx.globalAlpha = 1;
  }
}
function drawBackground(t) {
  const w = run ? run.world : Math.min(save.selWorld || 1, save.worldUnlocked);
  if (STAGE.bgWorld !== w) { STAGE.bgWorld = w; setBackdrop(w); }
  if (ART.on && (w >= 4 || artReady('bgW' + w))) {
    if (ART.decoWorld !== w) { ART.deco = []; ART.decoWorld = w; }
    const bgc = worldBgCanvas(w); ctx.drawImage(ART.bg.bmp || bgc, 0, 0, VW, VH);
    drawWorldDeco(w, t);
    return;
  }
  const pals = { 1: ['#fff4ea', '#ffd9e3'], 2: ['#eef7ff', '#bcdcff'], 3: ['#fff0d9', '#ffb88c'], 4: ['#dfe3ff', '#7a6fc4'], 5: ['#0e0b26', '#2b2466'] };
  const [c1, c2] = pals[w] || pals[1];
  const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  const live = J('F');
  if (w === 1) {
    const n = Math.ceil(VW / 46) + 1, cols = ['#ff4d6d', '#ffd166', '#06d6a0', '#4d7cff', '#9b5de5'];
    for (let i = 0; i < n; i++) {
      const x = i * 46 + 6, y = 20 + (i % 2 ? 5 : 0) + (live ? Math.sin(t / 700 + i * 0.7) * 2 : 0), tip = live ? Math.sin(t / 900 + i) * 3 : 0;
      ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 32, y); ctx.lineTo(x + 16 + tip, y + 30); ctx.closePath(); ctx.fill();
    }
  } else if (w === 2 || w === 4) {
    ctx.fillStyle = w === 2 ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.25)';
    for (let i = 0; i < 5; i++) { const x = ((i * 260 + t * 0.012 * (i + 1)) % (VW + 300)) - 150, y = 70 + (i * 53) % Math.max(60, VH * 0.4); cloud(x, y, 40 + (i % 3) * 14); }
  } else if (w === 3) {
    ctx.fillStyle = 'rgba(120,70,40,.18)'; ctx.beginPath(); ctx.moveTo(0, VH);
    for (let x = 0; x <= VW + 20; x += 20) ctx.lineTo(x, VH - 130 - Math.sin(x / 140) * 30); ctx.lineTo(VW, VH); ctx.fill();
  } else if (w === 5) {
    if (!VIS.stars) VIS.stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 1.6 + 0.3 }));
    ctx.fillStyle = '#ffffff';
    VIS.stars.forEach((s, i) => { ctx.globalAlpha = live ? 0.5 + 0.4 * Math.sin(t / 600 + i * 1.7) : 0.8; ctx.fillRect(s.x * VW, s.y * VH, s.s, s.s); });
    ctx.globalAlpha = 1;
  }
  if (live) {   // soft bokeh drifting up
    if (!VIS.bokeh) VIS.bokeh = Array.from({ length: 12 }, () => ({ x: Math.random(), y: Math.random(), r: 10 + Math.random() * 26, s: 0.006 + Math.random() * 0.016 }));
    ctx.fillStyle = w >= 4 ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.22)';
    for (const k of VIS.bokeh) { ctx.beginPath(); ctx.arc(k.x * VW, k.y * VH, k.r, 0, Math.PI * 2); ctx.fill(); }
  }
}
function drawBalloonBody(x, y, r, id, o) {
  o = o || {};
  const spr = ART.on ? ((o.golden && id !== 'B04' && id !== 'FINAL' && ART.bal.GOLD) ? ART.bal.GOLD : ART.bal[id]) : null;
  if (spr) {   // real art: AJ Ashton balloon (recoloured per type) or the OpenGameArt soap bubble
    const al = o.alpha == null ? 1 : o.alpha;
    ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); ctx.scale(o.sx || 1, o.sy || 1); ctx.globalAlpha = al;
    if (id === 'B04') {
      const d = 2.12 * r; ctx.drawImage(spr, -d / 2, -d / 2, d, d);
      if (o.flashW) { ctx.globalAlpha = al * o.flashW; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); }
    } else {
      const s = 2.2 * r / BAL_GEO.bodyH, dx = -BAL_GEO.cx * s, dy = -BAL_GEO.cy * s, dw = BAL_GEO.cw * s, dh = BAL_GEO.ch * s;
      ctx.drawImage(spr, dx, dy, dw, dh);
      if (ART.sil && o.strain > 0.01) { ctx.globalAlpha = al * 0.3 * o.strain; ctx.drawImage(ART.sil, dx, dy, dw, dh); }
      if (ART.sil && o.flashW) { ctx.globalAlpha = al * o.flashW; ctx.drawImage(ART.sil, dx, dy, dw, dh); }
    }
    ctx.restore();
    return;
  }
  const col = COLOR_B[id] || '#ff4d6d';
  ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); ctx.scale(o.sx || 1, o.sy || 1); ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
  if (id === 'B04') {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(0.8, 'rgba(173,216,255,0.25)'); g.addColorStop(1, 'rgba(255,170,230,0.6)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(140,120,255,.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.4, r * 0.14, r * 0.24, -0.5, 0, Math.PI * 2); ctx.fill();
  } else {
    let c1 = mix(col, 'w', 0.45), c2 = col, c3 = mix(col, 'b', 0.3);
    if (id === 'B03') { c1 = '#f7f9fc'; c2 = '#c5cfdc'; c3 = '#7d8ea3'; }
    if (id === 'B07' || o.golden) { c1 = '#fff4c2'; c2 = '#f2c14e'; c3 = '#b8860b'; }
    if (id === 'FINAL') { c1 = '#7fb3ff'; c2 = '#2a6fdb'; c3 = '#0b2d6b'; }
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.15); g.addColorStop(0, c1); g.addColorStop(0.55, c2); g.addColorStop(1, c3);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.93, r, 0, 0, Math.PI * 2); ctx.fill();
    if (id === 'B05') { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(0, r * 0.35, r * 0.7, r * 0.3, 0, 0, Math.PI * 2); ctx.fill(); }
    if (id === 'B09') { const cs = ['#ef476f', '#06d6a0', '#118ab2', '#9b5de5']; for (let i = 0; i < 14; i++) { const a = i * 2.4, d = r * 0.25 + (i % 4) * r * 0.15; ctx.fillStyle = cs[i % 4]; ctx.fillRect(Math.cos(a) * d - 3, Math.sin(a) * d - 3, 6, 6); } }
    if (id === 'B10') { ctx.strokeStyle = 'rgba(255,230,120,.9)'; ctx.lineWidth = Math.max(2, r * 0.04); ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 0.5); ctx.lineTo(r * 0.12, -r * 0.1); ctx.lineTo(-r * 0.05, -r * 0.05); ctx.lineTo(r * 0.15, r * 0.45); ctx.stroke(); }
    if (id === 'B11') { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = `800 ${Math.round(r * 0.9)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, r * 0.05); }
    if (id === 'B12') { ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-r * 0.6, i * r * 0.25); ctx.lineTo(r * 0.6, i * r * 0.25 + r * 0.05); ctx.stroke(); } }
    if (id === 'FINAL') { ctx.fillStyle = 'rgba(46,160,90,.85)'; [[-0.3, -0.2, 0.35, 0.22], [0.25, 0.15, 0.3, 0.2], [-0.1, 0.45, 0.25, 0.12], [0.35, -0.45, 0.18, 0.12]].forEach(([a, b, c, d]) => { ctx.beginPath(); ctx.ellipse(a * r, b * r, c * r, d * r, 0.4, 0, Math.PI * 2); ctx.fill(); }); }
    ctx.fillStyle = 'rgba(255,255,255,.42)'; ctx.beginPath(); ctx.ellipse(-r * 0.36, -r * 0.46, r * 0.16, r * 0.28, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c3; ctx.beginPath(); ctx.moveTo(-r * 0.09, r * 0.97); ctx.lineTo(r * 0.09, r * 0.97); ctx.lineTo(0, r * 1.1); ctx.closePath(); ctx.fill();
  }
  if (o.strain) { ctx.fillStyle = `rgba(255,255,255,${0.35 * o.strain})`; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.93, r, 0, 0, Math.PI * 2); ctx.fill(); }
  if (o.flashW) { ctx.fillStyle = `rgba(255,255,255,${o.flashW})`; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.93, r, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
const easeIO = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
function drawPump() {
  const a = anchor(), px = a.x - 165, py = playArea().bottom + 14, dt = now() - VIS.puff;
  const p01 = J('A') ? (dt < 50 ? 1 - Math.pow(1 - dt / 50, 2) : dt < 180 ? 1 - easeIO((dt - 50) / 130) : 0) : (dt < 110 ? 0.45 : 0);
  const pumpId = run ? run.pump : 'U01', P = ART.on ? (pumpId === 'U05' && ART.comp ? ART.comp : ART.pump) : null;
  if (P) {   // Openclipart floor pump (handle + rod slide into the barrel) or the air compressor
    const floor = playArea().bottom + 34, comp = P === ART.comp, H = 116 * (comp ? 0.62 : 1), sc = H / P.h, W = P.w * sc;
    const x0 = a.x - (comp ? 190 : 165) - W / 2, y0 = floor - H, world = run ? run.world : Math.min(save.selWorld || 1, save.worldUnlocked);
    ctx.save();
    if (world === 2 && ART.img.cloud3 && ART.img.cloud3.complete) {   // no ground in the sky: stand on a cloud
      const cw = Math.max(W * 3.2, 120), ch = cw * ART.img.cloud3.naturalHeight / ART.img.cloud3.naturalWidth; ctx.drawImage(ART.img.cloud3, x0 + W / 2 - cw / 2, floor - ch * 0.42, cw, ch);
    } else if (world === 5 && ART.img.planetA && ART.img.planetA.complete) {   // in space: a tiny moon
      const d = Math.max(W * 3, 110); ctx.drawImage(ART.img.planetA, x0 + W / 2 - d / 2, floor - d * 0.12, d, d);
    } else { ctx.fillStyle = 'rgba(34,29,51,.12)'; ctx.beginPath(); ctx.ellipse(x0 + W / 2, floor + 2, W * 0.7, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    if (!comp) {
      const travel = p01 * P.capY * sc * 0.55;
      ctx.drawImage(P.cv, 0, P.capY, P.w, P.h - P.capY, x0, y0 + P.capY * sc, W, (P.h - P.capY) * sc);
      ctx.beginPath(); ctx.rect(x0 - 60, y0 - 80, W + 120, P.capY * sc + 80); ctx.clip();
      ctx.drawImage(P.cv, 0, 0, P.w, P.capY, x0, y0 + travel, W, P.capY * sc);
    } else { const j = p01 * 2.5; ctx.drawImage(P.cv, x0 + (Math.random() - 0.5) * j, y0 + (Math.random() - 0.5) * j, W, H); }
    ctx.restore();
    return { x: x0 + P.outX * sc, y: y0 + P.outY * sc };
  }
  const press = p01 * 14;
  ctx.save();
  ctx.fillStyle = '#5a5470'; ctx.fillRect(px - 28, py, 56, 16);
  ctx.fillStyle = '#8b86a0'; ctx.fillRect(px - 6, py - 24 + press, 12, 26);
  ctx.fillStyle = '#221d33'; ctx.fillRect(px - 22, py - 30 + press, 44, 7);
  ctx.restore();
  return { x: px, y: py - 30 + press };
}
function drawLiveBalloon(b, t, a, nozzle, mo) {
  const jA = J('A'), jB = J('B'), tt = t / 1000;
  let rr;
  if (jA) rr = Math.max(0, VIS.bal.r);
  else { const appear = clamp((t - VIS.appear) / 220, 0, 1); rr = balloonRadius(b) * (1 - Math.pow(1 - appear, 3)); }
  if (b.tellNoise == null) b.tellNoise = 0.8 + Math.random() * 0.4;
  let wob, strain, rot = 0;
  if (jB) {   // organic wobble driven by the noisy cue
    const c = VIS.cue, amp = (0.006 + 0.08 * Math.pow(c, 1.1)) * (mo ? 1 : 0.3);
    wob = amp * (0.55 * Math.sin(tt * 19) + 0.3 * Math.sin(tt * 27.3 + 1.1) + 0.15 * Math.sin(tt * 11.7 + 2.3)) + (mo ? (Math.random() - 0.5) * 0.03 * c * c * c : 0);
    rot = mo ? 0.035 * Math.sin(tt * 1.3) + 0.02 * c * Math.sin(tt * 23) : 0;
    strain = Math.pow(c, 1.5);
  } else {   // A/B: previous periodic tell
    const tell = tellsHidden() ? 0 : clamp(b.stress / effT(b), 0, 1), amp = (0.006 + 0.075 * Math.pow(tell, 3) * b.tellNoise) * (mo ? 1 : 0.3);
    wob = Math.sin(tt * 19) * amp; strain = Math.pow(tell, 4);
  }
  const k = jA ? VIS.bal.k : 0, cx = a.x, cy = a.y + Math.sin(tt * 2) * 3;
  if (J('F')) {   // soft floor shadow
    const fy = playArea().bottom + 34;
    ctx.fillStyle = `rgba(34,29,51,${(0.07 + 0.06 * clamp(rr / 120, 0, 1)).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(cx, fy, Math.max(4, rr * 0.75), Math.max(3, rr * 0.12), 0, 0, Math.PI * 2); ctx.fill();
  }
  let shown = b.shownId === 'B11' ? 'B11' : b.id, fx = 1;
  if (VIS.flip) { const kf = (t - VIS.flip.t0) / 240; if (kf >= 1) VIS.flip = null; else { fx = Math.max(0.06, Math.abs(Math.cos(kf * Math.PI))); if (kf < 0.5) shown = VIS.flip.from; } }
  const sxA = (1 + wob - 0.06 * k) * fx, syA = 1 - wob + 0.08 * k, sxB = (1 - wob - 0.06 * k) * fx, syB = 1 + wob + 0.08 * k;
  const twin = b.T2 != null, spr = shown;
  let kn;
  if (twin) {   // two knots meet at a small junction below the pair
    const k1 = knotOffset(rr * 0.78, spr, sxA, syA, rot), k2 = knotOffset(rr * 0.78, spr, sxB, syB, -rot);
    const j = { x: cx, y: cy + rr * 1.55 };
    ctx.strokeStyle = 'rgba(34,29,51,.45)'; ctx.lineWidth = 1.3; ctx.beginPath();
    ctx.moveTo(cx - rr * 0.55 + k1.x, cy + k1.y); ctx.lineTo(j.x, j.y); ctx.moveTo(cx + rr * 0.55 + k2.x, cy + 6 + k2.y); ctx.lineTo(j.x, j.y); ctx.stroke();
    kn = j;
  } else { const o = knotOffset(rr, spr, sxA, syA, rot); kn = { x: cx + o.x, y: cy + o.y }; }
  const sx0 = kn.x, sy0 = kn.y, cxp = (kn.x + nozzle.x) / 2 + 30 + (J('F') ? Math.sin(tt * 1.4) * 6 : 0), cyp = Math.max(kn.y, nozzle.y) + 30;
  ctx.strokeStyle = ART.on ? 'rgba(40,36,56,.75)' : 'rgba(34,29,51,.45)'; ctx.lineWidth = ART.on ? 3 : 1.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.quadraticCurveTo(cxp, cyp, nozzle.x, nozzle.y); ctx.stroke(); ctx.lineCap = 'butt';
  if (jA) for (const p0 of VIS.pulses) {   // puff of air travelling up the hose
    const u = clamp((t - p0) / 120, 0, 1), px = u * u * sx0 + 2 * u * (1 - u) * cxp + (1 - u) * (1 - u) * nozzle.x, py = u * u * sy0 + 2 * u * (1 - u) * cyp + (1 - u) * (1 - u) * nozzle.y;
    ctx.fillStyle = `rgba(255,255,255,${(0.9 - 0.4 * u).toFixed(3)})`; ctx.beginPath(); ctx.arc(px, py, 3 + 2 * u, 0, Math.PI * 2); ctx.fill();
  }
  if (b.golden && ART.on && Math.random() < 0.18 && !HEADLESS) {   // twinkles around a golden balloon
    const ang = Math.random() * Math.PI * 2, d = rr * (0.5 + Math.random() * 0.55);
    VIS.particles.push({ kind: 'spark', x: cx + Math.cos(ang) * d * 0.8, y: cy + Math.sin(ang) * d, vx: 0, vy: -12, g: 0, drag: 0, sz: 10 + Math.random() * 14, life: 0.55 + Math.random() * 0.3, t: 0, rot: 0, vr: 2 });
  }
  if (b.T2 != null) {
    drawBalloonBody(cx - rr * 0.55, cy, rr * 0.78, shown, { sx: sxA, sy: syA, golden: b.golden, strain, rot });
    drawBalloonBody(cx + rr * 0.55, cy + 6, rr * 0.78, shown, { sx: sxB, sy: syB, golden: b.golden, strain, rot: -rot });
  } else drawBalloonBody(cx, cy, rr, shown, { sx: sxA, sy: syA, golden: b.golden, strain, rot });
  if (b.warned) {
    const kk = jB ? clamp((t - VIS.beatT) / 850, 0, 1) : (t % 600) / 600;
    ctx.strokeStyle = `rgba(214,58,74,${(1 - kk).toFixed(3)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, rr * (1.05 + 0.15 * kk), 0, Math.PI * 2); ctx.stroke();
  }
}
function drawTieAnim(t) {
  const T0 = VIS.tie; if (!T0) return;
  const k = (t - T0.t0) / 1000, id = T0.shown === 'B11' ? 'B11' : T0.id;
  let x, y, sx = 1, sy = 1, al;
  if (J('C')) {   // knot twist, small dip (anticipation), then float away trailing its ribbon
    if (k > 1.25) { VIS.tie = null; return; }
    if (k < 0.09) { const q = Math.sin(k / 0.09 * Math.PI); sx = 1 + 0.08 * q; sy = 1 - 0.1 * q; }
    const k2 = Math.max(0, k - 0.09);
    y = T0.y + (k2 < 0.11 ? 6 * Math.sin(k2 / 0.11 * Math.PI / 2) : 6 - Math.pow(k2 - 0.11, 2) * VH * 1.1);
    x = T0.x + Math.sin(k2 * 5) * 12 * Math.min(1, k2 * 3);
    al = k < 0.55 ? 1 : clamp(1 - (k - 0.55) / 0.7, 0, 1);
    const ko = T0.twin ? { x: 0, y: T0.r * 1.3 } : knotOffset(T0.r, id, sx, sy, 0), kx0 = x + ko.x, ky = y + ko.y;
    ctx.strokeStyle = `rgba(34,29,51,${(0.5 * al).toFixed(3)})`; ctx.lineWidth = ART.on ? 2 : 1.5; ctx.beginPath(); ctx.moveTo(kx0, ky);
    for (let i = 1; i <= 10; i++) ctx.lineTo(kx0 + Math.sin(k * 14 + i * 0.9) * 5, ky + i * 7);
    ctx.stroke();
  } else {
    if (k > 1.2) { VIS.tie = null; return; }
    y = T0.y - k * k * VH * 0.9; x = T0.x + Math.sin(k * 6) * 14; al = 1 - k / 1.2;
  }
  if (T0.twin) { drawBalloonBody(x - T0.r * 0.55, y, T0.r * 0.78, id, { alpha: al, sx, sy }); drawBalloonBody(x + T0.r * 0.55, y + 6, T0.r * 0.78, id, { alpha: al, sx, sy }); }
  else drawBalloonBody(x, y, T0.r, id, { alpha: al, golden: T0.golden, sx, sy });
}
function drawParticles() {
  for (const p of VIS.particles) {
    const al = clamp(1 - p.t / p.life, 0, 1);
    ctx.save(); ctx.translate(p.x, p.y); ctx.globalAlpha = al;
    if (p.kind === 'shred') {
      ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(p.pts[0][0], p.pts[0][1]);
      for (let i = 1; i < p.pts.length; i++) ctx.lineTo(p.pts[i][0], p.pts[i][1]);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = al * 0.55; ctx.fillStyle = p.c2; ctx.beginPath(); ctx.moveTo(p.pts[0][0] * 0.55, p.pts[0][1] * 0.55); ctx.lineTo(p.pts[1][0] * 0.55, p.pts[1][1] * 0.55); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    } else if (p.kind === 'puff') {
      const q = clamp(p.t / p.life, 0, 1), rr = p.r0 + (p.r1 - p.r0) * (1 - Math.pow(1 - q, 2)), pf = ART.img.puff;
      if (ART.on && pf && pf.complete) { ctx.globalAlpha = 0.75 * (1 - q); ctx.rotate(p.rot || 0); ctx.drawImage(pf, -rr, -rr * 0.83, rr * 2, rr * 1.66); }
      else { ctx.globalAlpha = 0.35 * (1 - q); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.fill(); }
    } else if (p.kind === 'spark' || p.kind === 'star') {
      const q = clamp(p.t / p.life, 0, 1), im = ART.img[p.kind === 'star' ? 'starGold' : 'spark'], sz = p.sz * (p.kind === 'spark' ? Math.sin(q * Math.PI) : 1);
      ctx.rotate(p.rot || 0);
      if (im && im.complete) { if (p.kind === 'spark') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.95; } ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz); }
      else { ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, 0, sz / 4, 0, Math.PI * 2); ctx.fill(); }
    } else {
      ctx.rotate(p.rot); if (p.fl) ctx.scale(1, Math.abs(Math.sin(p.t * 6 + p.ph)) + 0.15);
      ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    }
    ctx.restore();
  }
}
function drawOverlays(t, b, a) {   // screen space: tension vignette + pop flash
  if (J('B')) {
    let al = 0.22 * Math.pow(VIS.cue, 1.5), col = '60,20,40';
    if (b && !b.done && b.warned) { al += 0.1 * (1 - clamp((t - VIS.beatT) / 850, 0, 1)); col = '120,10,30'; }
    if (al > 0.004) {
      const R = Math.max(VW, VH), g = ctx.createRadialGradient(a.x, a.y, R * 0.28, a.x, a.y, R * 0.8);
      g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${al.toFixed(3)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    }
  }
  if (VIS.flash) { const k = (t - VIS.flash.t0) / 150; if (k >= 1) VIS.flash = null; else { ctx.fillStyle = `rgba(255,255,255,${(VIS.flash.a * (1 - k)).toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); } }
}
function drawTexts() {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of VIS.texts) {
    const x = Math.min(1, f.t / 0.18), sc = 0.6 + 0.4 * (1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2));   // ease-out-back pop-in
    ctx.save(); ctx.translate(f.x, f.y); ctx.scale(sc, sc);
    ctx.globalAlpha = clamp(1 - f.t / f.life, 0, 1); ctx.font = `800 ${f.size}px ${FONT_UI}`;
    const hasIc = f.icon && ART.icon[f.icon], isz = f.size * 1.1, tw = ctx.measureText(f.text).width, off = hasIc ? (isz + 4) / 2 : 0;
    if (hasIc) { ctx.save(); ctx.translate(-tw / 2 - off - 1, 0); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(0, 0, isz * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.restore(); drawIcon(f.icon, -tw / 2 - off - 1, 0, isz * 0.86, f.color); }
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.strokeText(f.text, off, 0); ctx.fillStyle = f.color; ctx.fillText(f.text, off, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
function draw() {
  const t = now(), mo = save.settings.motion, b = run && run.cur, a = anchor();
  ctx.save();
  const tr = VIS.trauma * VIS.trauma;   // smooth trauma shake (Eiserloh) instead of per-frame random jitter
  if (tr > 0.0005) { const m = 16 * tr; ctx.translate(m * (0.6 * Math.sin(t * 0.047) + 0.4 * Math.sin(t * 0.093 + 1.3)), m * (0.6 * Math.sin(t * 0.053 + 2.1) + 0.4 * Math.sin(t * 0.081 + 0.4))); }
  if (VIS.shake > 0) ctx.translate((Math.random() - 0.5) * VIS.shake, (Math.random() - 0.5) * VIS.shake);   // legacy (juice D off)
  const z = 1 + (mo && J('B') ? 0.035 * VIS.cue : 0) + VIS.punch;
  if (z !== 1) { ctx.translate(a.x, a.y); ctx.scale(z, z); ctx.translate(-a.x, -a.y); }
  drawBackground(t);
  const nozzle = run ? drawPump() : null;
  if (b && !b.done) drawLiveBalloon(b, t, a, nozzle, mo);
  if (VIS.freeze) {   // hit-stop frame: over-stretched, blown-out balloon
    const s = VIS.freeze.snap;
    if (s.twin) { drawBalloonBody(s.x - s.r * 0.58, s.y, s.r * 0.82, s.shown, { golden: s.golden, flashW: 0.8 }); drawBalloonBody(s.x + s.r * 0.58, s.y + 6, s.r * 0.82, s.shown, { golden: s.golden, flashW: 0.8 }); }
    else drawBalloonBody(s.x, s.y, s.r * 1.06, s.shown, { golden: s.golden, flashW: 0.8, sx: 1.03, sy: 0.98 });
  }
  drawTieAnim(t);
  if (VIS.ring) {
    const R = VIS.ring, k = (t - R.t0) / 400;
    if (k > 1) VIS.ring = null;
    else {
      ctx.strokeStyle = R.gold ? `rgba(242,193,78,${(1 - k).toFixed(3)})` : `rgba(255,255,255,${(1 - k).toFixed(3)})`;
      ctx.lineWidth = 6 * (1 - k) + 1; ctx.beginPath(); ctx.arc(R.x, R.y, R.r0 * (1 + k * (R.big ? 2.5 : R.gold ? 1.6 : 0.8)), 0, Math.PI * 2); ctx.stroke();
    }
  }
  drawParticles();
  ctx.restore();
  drawOverlays(t, b, a);
  drawTexts();
}
function update(dt) {
  const b = run && run.cur;
  if (b && !b.done && J('A')) {   // rubbery radius spring + per-pump squash oscillator
    const target = balloonRadius(b), B = VIS.bal, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let i = 0; i < n; i++) { B.v += (380 * (target - B.r) - 16 * B.v) * h; B.r += B.v * h; B.kv += (-600 * B.k - 18 * B.kv) * h; B.k += B.kv * h; }
    B.k = clamp(B.k, -1.5, 1.5);
  }
  VIS.cue += ((b && !b.done ? stressCue(b) : 0) - VIS.cue) * Math.min(1, dt * 8);
  for (const p of VIS.particles) {
    p.t += dt;
    if (p.fl) { p.vx += Math.sin(p.t * 4 + p.ph) * 60 * dt; p.vx *= 1 - 0.5 * dt; p.vy = Math.min(p.vy + 90 * dt, 110); }
    else { p.vy += (p.g == null ? 520 : p.g) * dt; const d = p.drag == null ? 0.8 : p.drag; p.vx *= Math.max(0, 1 - d * dt); if (p.kind === 'puff') p.vy *= Math.max(0, 1 - d * dt); }
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot = (p.rot || 0) + (p.vr || 0) * dt;
  }
  VIS.particles = VIS.particles.filter(p => p.t < p.life);
  for (const f of VIS.texts) { f.t += dt; f.y += f.vy * dt; }
  VIS.texts = VIS.texts.filter(f => f.t < f.life);
  VIS.shake = Math.max(0, VIS.shake - 40 * dt);
  VIS.trauma = Math.max(0, VIS.trauma - 1.6 * dt);
  VIS.punch *= Math.max(0, 1 - 9 * dt);
  const t = now(); VIS.pulses = VIS.pulses.filter(p0 => t - p0 < 130);
  if (VIS.bokeh) for (const k of VIS.bokeh) { k.y -= k.s * dt; if (k.y < -0.08) { k.y = 1.08; k.x = Math.random(); } }
}

// ============================================================ INPUT
const HOLD = { on: false, next: 0, pumped: false };
const canAct = () => !!(run && run.cur && !run.cur.done && !anyOverlay());
function doPump() { if (!canAct() || now() < VIS.armAt) return; pumpAction(); HOLD.pumped = true; }
function startHold() { if (!canAct()) return; ac(); HOLD.on = true; HOLD.pumped = false; $('#pumpBtn').classList.add('held'); doPump(); HOLD.next = now() + G.holdRepeatDelay * 1000; }
function endHold() {
  $('#pumpBtn').classList.remove('held');
  if (!HOLD.on) return; HOLD.on = false;
  if (HOLD.pumped && run && run.pump === 'U04' && canAct() && rnd() < 0.25) { floatText('Bơm quá tay!', '#c98200', 16, 'electric'); pumpAction(); }
}
function doTie() { if (!canAct() || run.cur.pumps === 0) return; HOLD.on = false; tieBalloon(); }
// a fresh press while a scoring / pop / celebration sequence plays fast-forwards it (only when no balloon is in hand)
function skipSeq() { if (canAct() || anyOverlay() || !SEQ.q.length) return false; SEQ.finish(); return true; }
$('#pumpBtn').addEventListener('pointerdown', e => { e.preventDefault(); startHold(); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => $('#pumpBtn').addEventListener(ev, endHold));
cv.addEventListener('pointerdown', e => { e.preventDefault(); if (skipSeq()) return; startHold(); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => cv.addEventListener(ev, endHold));
$('#tieBtn').addEventListener('click', doTie);
window.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('.lab-chip')) return;   // Prototype Lab back link: let Enter follow the link
  if (e.key === '`') { if (!DEVMODE) return; e.preventDefault(); if ($('#ovDev').classList.contains('show')) { hide('#ovDev'); resume(); } else openDev(); return; }
  if (e.key === 'Escape') { ['#ovHelp', '#ovDev', '#ovSet'].forEach(s => { if ($(s).classList.contains('show')) { hide(s); resume(); } }); return; }
  if (e.code === 'Space') { e.preventDefault(); if (e.repeat) return; if ($('#ovParty').classList.contains('show')) { beginParty(); return; } if (skipSeq()) return; startHold(); return; }
  if (e.key === 'Enter') {
    const top = [...document.querySelectorAll('.overlay.show')].pop();
    if (top && top.id === 'ovHub' && !e.repeat) { e.preventDefault(); $('#hubStart').click(); return; }
    if (anyOverlay()) return; e.preventDefault(); if (skipSeq()) return; doTie(); return;
  }
  if ((e.key === 'b' || e.key === 'B') && run && !anyOverlay()) { $('#bagPanel').classList.toggle('show'); return; }
  if (/^[1-4]$/.test(e.key) && run && !anyOverlay()) { if (usePatch(+e.key - 1)) renderAll(); }
});
window.addEventListener('keyup', e => { if (e.code === 'Space') { e.preventDefault(); endHold(); } });
window.addEventListener('blur', endHold);
// browsers only start audio after a gesture: first interaction unlocks sound and starts the hub music
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => { ac(); MUSIC.refresh(); }, { once: true, capture: true }));
document.addEventListener('click', e => {   // soft UI click on buttons (gameplay buttons have their own sounds)
  const bt = e.target.closest && e.target.closest('button');
  if (bt && !bt.disabled && !['pumpBtn', 'tieBtn', 'partyGo'].includes(bt.id) && !bt.dataset.buy && !bt.dataset.sb) SND.play('click', { vol: 0.7 });
}, true);
$('#btnSound').onclick = toggleSound;
$('#bagBtn').onclick = () => { $('#bagPanel').classList.toggle('show'); hideTip(); };
$('#bagClose').onclick = () => $('#bagPanel').classList.remove('show');
$('#btnSet').onclick = openSettings;
$('#btnHelp').onclick = openHelp;
$('#btnDev').onclick = openDev;
if (!DEVMODE) $('#btnDev').style.display = 'none';
$('#btnHub').onclick = () => { if (run && !run.over && !confirm('Bỏ lượt hiện tại và về xưởng? Sao của các bữa tiệc đã thắng trong lượt này sẽ mất.')) return; openHub(); };

// ============================================================ LOOP
let lastT = now();
function timerTick(rem) {
  const s = Math.ceil(rem), tm = $('#timer');
  tm.classList.toggle('hot', rem <= 3);
  if (rem <= 3 && s !== VIS.lastTickS) { VIS.lastTickS = s; SND.play('tick', { rate: s <= 1 ? 1.25 : 1, vol: 0.8 }); }
}
function loop() {
  const t = now(), dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  SEQ.tick(t);
  if (HOLD.on) {
    if (!canAct()) { HOLD.on = false; $('#pumpBtn').classList.remove('held'); }
    else { const rate = PU[run.pump].rate; let guard = 0; while (HOLD.on && t >= HOLD.next && guard++ < 20) { doPump(); HOLD.next += 1000 / rate; } }
  }
  const b = run && run.cur;
  if (b && !b.done && bossTimer()) {
    if (anyOverlay()) b.start += dt * 1000;
    else { const rem = bossTimer() - (t - b.start) / 1000; if (rem <= 0) { HOLD.on = false; tieBalloon({ timeout: true }); } else if (J('F')) timerTick(rem); }
    renderHud();
  }
  if (b && !b.done && J('B')) {
    if (b.warned && t >= VIS.nextBeat) { VIS.beatT = t; VIS.nextBeat = t + 850; SND.play('heartbeat', { vol: 0.85 }); }
    if (VIS.cue > 0.5 && t - DISP.lastPumpT > 400 && t - VIS.lastCreak > 600 && Math.random() < dt * 1.6 * (VIS.cue - 0.5)) {   // idle creaks while you hesitate
      VIS.lastCreak = t; SND.play('creak', { vol: 0.25 + 0.4 * VIS.cue }); VIS.bal.kv += 2.5;
    }
  }
  if (t - MUSIC.lastSet > 66) { MUSIC.lastSet = t; MUSIC.cue = VIS.cue; MUSIC.tension(VIS.cue); }
  tweenDisplays(t);
  if (VIS.freeze && t >= VIS.freeze.until) { const s = VIS.freeze.snap; VIS.freeze = null; spawnPopFx(s); }
  if (!VIS.freeze) update(dt);
  draw();
  requestAnimationFrame(loop);
}
resize(); artInit(); applySettings(); openHub(); requestAnimationFrame(loop);
Promise.race([ART.ready || Promise.resolve(), new Promise(r => setTimeout(r, 3000))]).then(() => {   // lift the loading screen once the art (font, previews) is ready
  const boot = $('#boot'); if (boot) { boot.classList.add('done'); setTimeout(() => boot.remove(), 450); }
});
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
window.OMP = { get run() { return run; }, get save() { return save; }, autoplay, evOptimal, data: D, newRun, nextBalloon, pumpAction, tieBalloon, usePatch, buy, leaveShop, openHub,
  seed(n) { rnd = n == null ? Math.random : mulberry32(n); },
  // debug / test hooks for the juice layer
  get audio() { return { state: AU.ctx && AU.ctx.state, sfxDone: !!AU.sfxDone, keys: Object.keys(AU.buf).length, buffers: Object.values(AU.buf).flat(2).filter(Boolean).length,
    failed: AU.failed, music: MUSIC.cur && MUSIC.cur.id, want: MUSIC.want, filterHz: AU.mFilter && Math.round(AU.mFilter.frequency.value) }; },
  get seq() { return { steps: SEQ.q.length, blocking: SEQ.nBlock }; }, get vis() { return VIS; }, get disp() { return DISP; },
  skip: () => skipSeq(), stressCue, SND, MUSIC, get art() { return ART; },
  bench(n = 120, dt = 1 / 60, flush = false) { const ts = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); update(dt); draw(); if (flush) ctx.getImageData(0, 0, 1, 1); ts.push(performance.now() - t0); } ts.sort((a, b) => a - b); return { p50: +ts[n >> 1].toFixed(2), p95: +ts[Math.floor(n * 0.95)].toFixed(2), max: +ts[n - 1].toFixed(2), particles: VIS.particles.length }; },
  fx: { confettiRain, spawnPopFx } };

// ============================================================ PROTOTYPE LAB THUMBNAIL (?capture)
// The thumbnail shows the first balloon of a run pumped to one step before it pops: biggest and tensest.
// Seeded, so every capture shows the same run.
window.labCapture = {
  async prepare() {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const until = async (ok, ms = 6000) => { for (let t = 0; t < ms && !ok(); t += 100) { skipSeq(); await wait(100); } return ok(); };
    rnd = mulberry32(20260925);
    if (!run) $('#hubStart').click();
    await until(() => run && ($('#ovParty').classList.contains('show') || canAct()));
    if ($('#ovParty').classList.contains('show')) beginParty();
    if (!await until(() => run && run.cur && canAct())) throw new Error('run did not start');
    const b = run.cur, target = Math.max(1, effT(b) - 1);
    while (b.stress < target && !b.done) { pumpAction(); await wait(70); }
    await wait(900);   // let the balloon's growth animation settle
  }
};
