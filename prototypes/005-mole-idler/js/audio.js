/* audio.js - Molehill Millionaire sound (video-arcade whack-a-mole cabinet). Global `SFX`. Plain script (works from file://).
 * Mapping: hand mallet = wood bonk + a high bell ding; Whack-Bot swings = small metal clinks; Add Hole = a metal panel clunk;
 * Gold Token clinks = glass + a tiny metal tick; Workshop build = a bolt thunk; winning = chimes plus a gong.
 * Adapted from 004's audio: <audio> element pools (no fetch, so file:// works), a loudness table that scales every
 * file toward one target, and cross-fading music.  Crew sounds are capped at 8 per second.
 *
 *   SFX.hit(p)  hand bonk (p = Frenzy pitch factor)   SFX.crewHit()  small quiet bonk   SFX.whiff()  SFX.clank()
 *   SFX.ko(big) SFX.coins()  SFX.golden()  SFX.frenzy()  SFX.lucky()  SFX.bomb()  SFX.buy()  SFX.season()  SFX.king()
 *   SFX.click() SFX.error() SFX.unlock() SFX.tick() SFX.clap() SFX.dig() SFX.crown() SFX.win() SFX.lose()
 *   SFX.music('game' | 'menu' | null)   SFX.setVolume(v)  SFX.setMusicVolume(v)  SFX.setMuted(b)  SFX.unlock()
 */
var SFX = (function () {
  'use strict';
  var DIR = 'audio/';
  // Loudness of each file (RMS of its loudest 50 ms, measured once in the browser).
  var LOUD = {
    bfh1_wood_hit_01: 0.179, bfh1_wood_hit_02: 0.190, bfh1_wood_hit_03: 0.138, bfh1_wood_breaking_02: 0.072,
    bfh1_metal_hit_04: 0.176, bfh1_metal_hit_05: 0.142, bfh1_rock_falling_01: 0.127,
    drop_002: 0.199, drop_004: 0.220, pluck_001: 0.134, pluck_002: 0.146,
    cloth2: 0.081, cloth3: 0.060, explosion: 0.346, handleCoins: 0.150,
    glass_001: 0.221, glass_002: 0.177, glass_003: 0.238, glass_005: 0.152,
    bong_001: 0.239, select_004: 0.270, confirmation_001: 0.482,
    error_008: 0.143, click_001: 0.067
  };
  var TARGET = 0.12;
  var VOICES = { bfh1_wood_hit_01: 3, bfh1_wood_hit_02: 3, bfh1_wood_hit_03: 3, drop_002: 4, pluck_001: 5, glass_002: 4, cloth2: 2, cloth3: 2, click_001: 3 };

  var volume = 0.7, muted = false, unlocked = false;
  var pools = {}, lastPlay = {};

  function pool(file) {
    var p = pools[file];
    if (!p) {
      p = pools[file] = { els: [], i: 0 };
      for (var k = 0; k < (VOICES[file] || 2); k++) {
        var a = new Audio(DIR + file + '.ogg');
        a.preload = 'auto';
        p.els.push(a);
      }
    }
    return p;
  }

  // vol: 0..1 mix level, rate: pitch (1 = original), delay: seconds, fadeAt: start fading after N seconds
  function play(file, vol, rate, delay, fadeAt) {
    vol = vol == null ? 1 : vol; rate = rate || 1;
    if (muted || volume <= 0 || !unlocked) return;
    if (delay > 0) { setTimeout(function () { play(file, vol, rate, 0, fadeAt); }, delay * 1000); return; }
    var now = performance.now();
    if (now - (lastPlay[file] || 0) < 35) return;     // identical sounds in one frame play once
    lastPlay[file] = now;
    var p = pool(file), a = p.els[p.i++ % p.els.length];
    try {
      a.pause();
      a.currentTime = 0;
      a.preservesPitch = false; a.mozPreservesPitch = false; a.webkitPreservesPitch = false;
      a.playbackRate = Math.max(0.25, Math.min(4, rate));
      var norm = Math.min(1, TARGET / (LOUD[file] || TARGET));
      a.volume = Math.max(0, Math.min(1, vol * norm * volume));
      var tok = a._tok = (a._tok || 0) + 1;
      var pr = a.play();
      if (pr && pr.catch) pr.catch(function () {});
      if (fadeAt) fadeOut(a, tok, fadeAt);
    } catch (e) { /* audio unavailable */ }
  }
  function fadeOut(a, tok, after) {
    setTimeout(function () {
      var v0 = a.volume, t0 = performance.now();
      var iv = setInterval(function () {
        if (a._tok !== tok) { clearInterval(iv); return; }
        var k = (performance.now() - t0) / 700;
        if (k >= 1) { a.pause(); clearInterval(iv); return; }
        a.volume = v0 * (1 - k);
      }, 30);
    }, after * 1000);
  }

  // crew sounds: at most 8 per second, hand sounds always play
  var crewTokens = 8, crewT = 0;
  function crewOk() {
    var now = performance.now();
    crewTokens = Math.min(8, crewTokens + (now - crewT) / 125); crewT = now;
    if (crewTokens < 1) return false;
    crewTokens -= 1; return true;
  }

  // ---- music: two CC0 loops that cross-fade (board / Workshop + credits) ----
  var TRACKS = { game: 'music_game.ogg', menu: 'music_menu.mp3' };
  var MUSIC_LOUD = { menu: 0.151, game: 0.126 };
  var MUSIC_TARGET = 0.07;
  var musicVol = 0.5, want = null, mEls = {};
  function mEl(name) {
    if (!mEls[name]) { var a = new Audio(DIR + TRACKS[name]); a.loop = true; a.preload = 'auto'; a.volume = 0; mEls[name] = a; }
    return mEls[name];
  }
  function musicLevel(name) { return muted ? 0 : Math.min(1, musicVol * Math.min(2, MUSIC_TARGET / MUSIC_LOUD[name])); }
  function startWanted() {
    if (!want || muted || musicVol <= 0 || !unlocked) return;
    var a = mEl(want);
    if (a.paused) { var pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); }
  }
  setInterval(function () {      // about 1 s fades
    for (var name in mEls) {
      var a = mEls[name], target = name === want ? musicLevel(name) : 0, d = target - a.volume;
      a.volume = Math.max(0, Math.min(1, a.volume + (d > 0 ? 1 : -1) * Math.min(Math.abs(d), 0.02)));
      if (a.volume <= 0.001 && name !== want && !a.paused) a.pause();
    }
  }, 50);
  function unlockAudio() { if (unlocked) return; unlocked = true; startWanted(); }
  ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlockAudio, true); });

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function any(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function semis(s) { return Math.pow(2, s / 12); }

  return {
    get muted() { return muted; },
    setMuted: function (m) { muted = !!m; if (!m) startWanted(); },
    setVolume: function (v) { volume = Math.max(0, Math.min(1, v)); },
    setMusicVolume: function (v) { musicVol = Math.max(0, Math.min(1, v)); startWanted(); },
    music: function (name) { want = name; startWanted(); },
    unlock: unlockAudio,
    preload: function () { Object.keys(LOUD).forEach(pool); },

    // ---- whacking ----
    hit: function (p) { var up = p || 1; play(any(['bfh1_wood_hit_01', 'bfh1_wood_hit_02', 'bfh1_wood_hit_03']), 0.9, rnd(0.95, 1.05) * up); play('drop_002', 0.3, 1.15 * up); play('glass_005', 0.12, 1.9 * up, 0.02); },
    crewHit: function () { if (!crewOk()) return; play(any(['bfh1_metal_hit_04', 'bfh1_wood_hit_02']), 0.3, rnd(1.5, 1.8)); },
    bigHit: function () { play('bfh1_wood_hit_01', 0.9, 0.7); play('bfh1_wood_breaking_02', 0.7, 0.8); },
    ko: function (big) { if (big) { play('bfh1_wood_breaking_02', 0.7, rnd(0.9, 1.1)); } else play('drop_002', 0.35, rnd(1.0, 1.3)); },
    clank: function (crew) { if (crew && !crewOk()) return; play(any(['bfh1_metal_hit_04', 'bfh1_metal_hit_05']), crew ? 0.35 : 0.6, rnd(1.0, 1.15)); },
    crown: function () { play('bfh1_metal_hit_05', 0.8, 0.7); play('bfh1_metal_hit_04', 0.5, 0.55, 0.05); },
    boing: function () { play('pluck_002', 0.4, 0.7); play('pluck_002', 0.4, 1.4, 0.07); },
    whiff: function () { if (!crewOk()) return; play(any(['cloth2', 'cloth3']), 0.3, rnd(1.1, 1.3)); },
    bomb: function () { play('explosion', 0.8, 1, 0, 0.9); },
    coins: function () { play('glass_002', 0.4, 1.25); play('glass_005', 0.4, 1.5, 0.06); play('bfh1_metal_hit_05', 0.12, 2.2, 0.03); },
    coinFountain: function () { play('handleCoins', 0.55, 1); play('glass_002', 0.4, 1.4, 0.05); play('glass_005', 0.4, 1.7, 0.12); },
    pluck: function (n) { play('pluck_001', 0.45, semis([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, n | 0)])); },
    golden: function () { [0, 7, 12, 16].forEach(function (s, i) { play('glass_002', 0.4, semis(s) * 1.1, i * 0.06); }); },
    crit: function () { play('glass_003', 0.35, 1.6); },
    lucky: function () { [0, 4, 7].forEach(function (s, i) { play('pluck_001', 0.4, semis(s + 5), i * 0.08); }); },
    clap: function () { play('glass_003', 0.5, 0.6); play('bfh1_rock_falling_01', 0.4, 1.2, 0.04); },
    dig: function () { play('bfh1_metal_hit_05', 0.45, 0.8); play('drop_002', 0.4, 0.8, 0.05); },
    frenzy: function () { [0, 4, 7, 12].forEach(function (s, i) { play('pluck_001', 0.5, semis(s), i * 0.1); }); play('glass_001', 0.35, 1, 0.42); },
    king: function () { play('bfh1_rock_falling_01', 0.8, 0.6); play('bong_001', 0.6, 0.6, 0.1); play('explosion', 0.5, 1.2, 0.2, 0.7); },
    win: function () { [0, 4, 7, 12, 16, 19].forEach(function (s, i) { play('pluck_001', 0.5, semis(s), i * 0.12); }); play('glass_001', 0.4, 1, 0.8); play('confirmation_001', 0.5, 1, 0.5); play('bong_001', 0.35, 0.9, 0.1); },
    lose: function () { [7, 3, 0, -5].forEach(function (s, i) { play('pluck_001', 0.4, semis(s) * 0.85, i * 0.17); }); },
    season: function () { [0, 4, 7, 12].forEach(function (s, i) { play('glass_002', 0.35, semis(s) * 0.9, i * 0.15); }); play('confirmation_001', 0.4, 0.8, 0.5); },
    thunk: function () { play('bfh1_metal_hit_04', 0.6, 0.85); play('drop_004', 0.35, 1.1, 0.04); },

    // ---- menus & shop ----
    click: function () { play('click_001', 0.35); },
    buy: function () { play('handleCoins', 0.45); },
    tick: function () { play('select_004', 0.25, 1.4); },
    error: function () { play('error_008', 0.45); },
    reveal: function () { [0, 4, 7, 12].forEach(function (s, i) { play('glass_002', 0.3, semis(s), i * 0.07); }); },
    tipPing: function () { play('select_004', 0.3, 1.2); }
  };
})();
