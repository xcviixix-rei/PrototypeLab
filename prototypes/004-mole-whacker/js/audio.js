'use strict';
/* =====================================================================
   AUDIO — soft CC0 samples (see audio/CREDITS.md)
   Plays through <audio> elements, so it also works when index.html is
   opened straight from disk (file://), where fetch-based Web Audio can't load files.
   ===================================================================== */
const SFX = (() => {
  const DIR = 'audio/';

  // Loudness of each file (RMS of its loudest 50 ms, measured once in the browser).
  // Every sound is scaled toward TARGET so nothing jumps out louder than the rest.
  const LOUD = {
    bfh1_wood_hit_01: 0.179, bfh1_wood_hit_02: 0.190, bfh1_wood_hit_03: 0.138, bfh1_wood_breaking_02: 0.072,
    bfh1_metal_hit_04: 0.176, bfh1_metal_hit_05: 0.142, bfh1_rock_falling_01: 0.127,
    drop_002: 0.199, drop_004: 0.220, pluck_001: 0.134, pluck_002: 0.146,
    cloth2: 0.081, cloth3: 0.060, explosion: 0.346, handleCoins: 0.150,
    glass_001: 0.221, glass_002: 0.177, glass_003: 0.238, glass_004: 0.397, glass_005: 0.152,
    tick_004: 0.164, bong_001: 0.239, select_004: 0.270, confirmation_001: 0.482,
    error_008: 0.143, click_001: 0.067, maximize_001: 0.329,
  };
  const TARGET = 0.12;
  // files that can overlap a lot get more voices
  const VOICES = { bfh1_wood_hit_01: 3, bfh1_wood_hit_02: 3, bfh1_wood_hit_03: 3, drop_002: 4, pluck_001: 5, glass_002: 4, cloth2: 2, cloth3: 2 };

  let volume = 0.5, muted = false;
  const pools = {}, lastPlay = {};

  function pool(file) {
    let p = pools[file];
    if (!p) {
      p = pools[file] = { els: [], i: 0 };
      for (let k = 0; k < (VOICES[file] || 2); k++) {
        const a = new Audio(DIR + file + '.ogg');
        a.preload = 'auto';
        p.els.push(a);
      }
    }
    return p;
  }

  // vol: 0..1 relative mix level · rate: pitch/speed (1 = original) · delay: seconds · fadeAt: start fading after N seconds
  function play(file, vol = 1, rate = 1, delay = 0, fadeAt = 0) {
    if (muted || volume <= 0) return;
    if (delay > 0) { setTimeout(() => play(file, vol, rate, 0, fadeAt), delay * 1000); return; }
    const now = performance.now();
    if (now - (lastPlay[file] || 0) < 35) return; // several identical hits in one frame (splash, earthquake) play once
    lastPlay[file] = now;
    const p = pool(file), a = p.els[p.i++ % p.els.length];
    try {
      a.pause();
      a.currentTime = 0;
      a.preservesPitch = false; a.mozPreservesPitch = false; a.webkitPreservesPitch = false;
      a.playbackRate = Math.max(0.25, Math.min(4, rate));
      const norm = Math.min(1, TARGET / (LOUD[file] || TARGET));
      a.volume = Math.max(0, Math.min(1, vol * norm * volume));
      const tok = a._tok = (a._tok || 0) + 1;
      const pr = a.play();
      if (pr) pr.catch(() => {}); // autoplay is blocked until the first click; that's fine
      if (fadeAt) fadeOut(a, tok, fadeAt);
    } catch (e) { /* audio unavailable */ }
  }

  function fadeOut(a, tok, after, dur = 0.7) {
    setTimeout(() => {
      const v0 = a.volume, t0 = performance.now();
      const iv = setInterval(() => {
        if (a._tok !== tok) { clearInterval(iv); return; }
        const k = (performance.now() - t0) / (dur * 1000);
        if (k >= 1) { a.pause(); clearInterval(iv); return; }
        a.volume = v0 * (1 - k);
      }, 30);
    }, after * 1000);
  }

  // ---- music: two CC0 loops that cross-fade (menus / in a run) ----
  const TRACKS = { menu: 'music_menu.mp3', game: 'music_game.ogg' };
  const MUSIC_LOUD = { menu: 0.151, game: 0.126 }; // RMS of the whole track, measured in the browser
  const MUSIC_TARGET = 0.07;                   // music sits well under the sound effects
  let musicVol = 0.4, want = null;
  const mEls = {};
  function mEl(name) {
    if (!mEls[name]) { const a = new Audio(DIR + TRACKS[name]); a.loop = true; a.preload = 'auto'; a.volume = 0; mEls[name] = a; }
    return mEls[name];
  }
  function musicLevel(name) { return muted ? 0 : Math.min(1, musicVol * Math.min(2, MUSIC_TARGET / MUSIC_LOUD[name])); }
  function startWanted() {
    if (!want || muted || musicVol <= 0) return;
    const a = mEl(want);
    if (a.paused) { const pr = a.play(); if (pr) pr.catch(() => {}); }
  }
  setInterval(() => { // ~1s fades
    for (const [name, a] of Object.entries(mEls)) {
      const target = name === want ? musicLevel(name) : 0;
      const d = target - a.volume;
      a.volume = Math.max(0, Math.min(1, a.volume + Math.sign(d) * Math.min(Math.abs(d), 0.02)));
      if (a.volume <= 0.001 && name !== want && !a.paused) a.pause();
    }
  }, 50);
  // browsers block audio until the first click or key press
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, startWanted));

  const rnd = (a, b) => a + Math.random() * (b - a);
  const any = arr => arr[Math.floor(Math.random() * arr.length)];
  const semis = s => Math.pow(2, s / 12);
  const PENTA = [-5, -3, 0, 2, 4, 7, 9, 12, 14, 16]; // combo tiers climb a pentatonic scale

  return {
    get muted() { return muted; },
    setMuted(m) { muted = m; if (!m) startWanted(); },
    get musicVolume() { return musicVol; },
    setMusicVolume(v) { musicVol = Math.max(0, Math.min(1, v)); startWanted(); },
    music(name) { want = name; startWanted(); },
    musicState() { return Object.fromEntries(Object.entries(mEls).map(([k, a]) => [k, { playing: !a.paused, volume: +a.volume.toFixed(3) }])); },
    get volume() { return volume; },
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); },
    preload() { Object.keys(LOUD).forEach(pool); },

    // ---- whacking ----
    hit(p = 1) { // p rises with combo: the bonk gets a little brighter
      const up = 1 + (Math.min(p, 1.6) - 1) * 0.4;
      play(any(['bfh1_wood_hit_01', 'bfh1_wood_hit_02', 'bfh1_wood_hit_03']), 0.9, rnd(0.95, 1.05) * up);
      play('drop_002', 0.3, 1.15 * up);
    },
    bigHit() { play('bfh1_wood_hit_01', 0.9, 0.7); play('bfh1_wood_breaking_02', 0.7, 0.8); },
    clank()  { play(any(['bfh1_metal_hit_04', 'bfh1_metal_hit_05']), 0.55, rnd(1.0, 1.15)); },
    boing()  { play('pluck_002', 0.45, 0.7); play('pluck_002', 0.45, 1.4, 0.07); },
    whiff()  { play(any(['cloth2', 'cloth3']), 0.3, rnd(1.1, 1.3)); },
    bomb()   { play('explosion', 0.8, 1, 0, 0.9); },
    coin()   { play('glass_002', 0.4, 1.25); play('glass_005', 0.4, 1.5, 0.06); },
    combo(n) { play('pluck_001', 0.45, semis(PENTA[Math.min(n, PENTA.length - 1)])); },
    crit()   { play('glass_003', 0.35, 1.6); },
    king()   { play('bfh1_rock_falling_01', 0.6, 0.7); },
    freeze() { play('glass_004', 0.45, 0.75); },
    use()    { play('maximize_001', 0.6); },

    // ---- round flow ----
    tick()   { play('tick_004', 0.3); },
    ready()  { play('select_004', 0.5, 0.9); },
    go()     { play('confirmation_001', 0.65); },
    buzzer() { play('bong_001', 0.55, 0.85); play('bong_001', 0.4, 0.7, 0.18); },

    // ---- menus & shop ----
    click()  { play('click_001', 0.35); },
    buy()    { play('handleCoins', 0.45); },
    sell()   { play('drop_004', 0.4); },
    error()  { play('error_008', 0.45); },

    // ---- jingles: little melodies played on a pluck / glass sample ----
    fanfare() { [0, 4, 7, 12].forEach((s, i) => play('pluck_001', 0.5, semis(s), i * 0.1)); play('glass_001', 0.35, 1, 0.42); },
    unlock()  { [0, 4, 7, 12].forEach((s, i) => play('glass_002', 0.35, semis(s), i * 0.07)); },
    lose()    { [7, 3, 0, -5].forEach((s, i) => play('pluck_001', 0.4, semis(s) * 0.85, i * 0.17)); },
  };
})();
