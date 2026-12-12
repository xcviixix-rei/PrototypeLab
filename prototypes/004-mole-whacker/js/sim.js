'use strict';
/* =====================================================================
   BALANCE SIMULATOR (dev tool)
   Plays whole runs headlessly with a bot of a given skill, using the real
   game code, so you can tweak TUNING in data.js and check the difficulty curve.
   Dev panel (`) → "Balance sim", or in the console: runBalanceSim('good', 10)
   Your save (Stars, Skill Tree) and the random generator are restored afterwards; the sim never writes the save.
   ===================================================================== */

const BOT_PROFILES = {
  //            reaction(s)  mouse travel between holes(s)  whiff%  chance to hit a visible bomb
  casual: { react: 0.45, travel: [0.42, 0.75], whiffP: 0.12, bombP: 0.15 },
  good:   { react: 0.32, travel: [0.28, 0.50], whiffP: 0.07, bombP: 0.08 },
  expert: { react: 0.25, travel: [0.20, 0.38], whiffP: 0.04, bombP: 0.03 },
  pro:    { react: 0.20, travel: [0.16, 0.30], whiffP: 0.03, bombP: 0.02 }, // a fast keyboard player
};

// shop = false: the bot skips the Prize Counter (it still takes free buffs and plays events), to check that ignoring it loses.
function simOneRun(profile, hammer = 'classic', heat = 0, shop = true) {
  const P = BOT_PROFILES[profile];
  const matches = [];
  let cur = null;
  newRun(hammer, heat);
  hideOverlay();
  let guard = 0;
  while (RUN && !RUN.over && guard++ < 300) {
    if (RUN.roundIdx === 0) { cur = { idx: RUN.matchIdx, target: RUN.target, score: 0, cleared: false, secs: [] }; matches.push(cur); }
    startRound();
    PAUSED = true; R.running = true;
    let f = 0, busy = 0, lastHole = null;
    const bombSeen = new Set();
    while (!R.ended && f++ < 30 * 300) {
      tick(1 / 30);
      if (R.ended || R.elapsed < busy) continue;
      const cands = R.moles.filter(m => m.alive && m.t > P.react);
      for (const b of cands) {
        if (!b.def.bomb || bombSeen.has(b)) continue;
        bombSeen.add(b);
        if (rng() < P.bombP) { hitMole(b, { direct: true }); busy = R.elapsed + 0.3; }
      }
      const tgts = cands.filter(m => m.alive && !m.def.bomb);
      if (!tgts.length) continue;
      tgts.sort((a, b) => (b.hole === lastHole) - (a.hole === lastHole) || b.def.pts - a.def.pts);
      const m = tgts[0];
      if (rng() < P.whiffP) whiff({ x: 0, y: 0 });
      const same = m.hole === lastHole;
      lastHole = m.hole;
      hitMole(m, { direct: true });
      busy = R.elapsed + Math.max(RUN.S.swingCD, same ? 0.14 : rand(P.travel[0], P.travel[1]));
    }
    cur.score = RUN.matchScore;
    cur.secs.push(R.elapsed);
    matches.build = RUN.relics.map(r => RELIC_BY_ID[r.id].name).join(', ') + ' | buffs: ' + RUN.buffs.map(b => BUFF_BY_ID[b].name).join(', ');
    const S = RUN.S, last = RUN.roundIdx >= S.rounds - 1, met = RUN.matchScore >= RUN.target;
    if (last) ACTIONS['results-continue']();
    else if (met && RUN.roundIdx >= 1) ACTIONS['early-clear']();
    else ACTIONS['to-shop']();
    if (!RUN || RUN.over) break;
    if (RUN.matchScore >= RUN.target && (last || met)) cur.cleared = true;
    if ($('[data-act="to-victory"]')) { cur.cleared = true; ACTIONS['to-victory'](); ACTIONS['victory-cashout'](); break; }
    if ($('[data-act="to-buff"]')) {
      cur.cleared = true; ACTIONS['to-buff']();
      while (RUN.buffOffer) ACTIONS['pick-buff']({ id: pick(RUN.buffOffer) }); // Second Helping can offer two
    }
    if (RUN.shop && shop) {
      for (const f of availableFusions()) fuseRelics(f.id);
      for (let k = 0; k < 4; k++) {
        const aff = RUN.shop.relics.map((it, i) => ({ it, i })).filter(({ it }) => !it.sold && relicPrice(RELIC_BY_ID[it.id]) <= RUN.tickets);
        if (!aff.length || RUN.relics.length >= RUN.S.relicSlots) break;
        aff.sort((a, b) => relicPrice(RELIC_BY_ID[b.it.id]) - relicPrice(RELIC_BY_ID[a.it.id]));
        ACTIONS['buy-relic']({ i: aff[0].i });
      }
    }
    ACTIONS['shop-next']();
    // "?" events: take the first option the bot can afford, otherwise leave
    let g2 = 0;
    while (RUN && RUN.event && g2++ < 10) {
      const e = RUN.event, ev = EVENTS.find(x => x.id === e.id);
      if (e.done) { ACTIONS['ev-continue'](); break; }
      const i = ev.options.findIndex(o => !o.leave && !eventOptionState(o, e).why);
      ACTIONS['ev-opt']({ i: i >= 0 ? i : ev.options.findIndex(o => o.leave) });
    }
  }
  return matches;
}

// Skill Tree presets: which nodes the bot owns.
//   none = first run · early = ring 1 maxed · ring2 = rings 1-2 · half = rings 1-3 maxed · full = everything
const META_PRESETS = {
  none:  () => 0,
  early: sk => (sk.ring <= 1 ? sk.max : 0),
  ring2: sk => (sk.ring <= 2 ? sk.max : 0),
  half:  sk => (sk.ring <= 3 ? sk.max : 0),
  full:  sk => sk.max,
};
function metaPresetSkills(preset) {
  const skills = { root: 1 };
  let cost = 0;
  for (const sk of SKILLS) {
    if (sk.id === 'root' || sk.id.startsWith('h_')) continue; // hammer unlocks don't change Classic Mallet runs
    const l = META_PRESETS[preset](sk);
    if (l > 0) { skills[sk.id] = l; cost += sk.cost.slice(0, l).reduce((a, b) => a + b, 0); }
  }
  return { skills, cost };
}

function runBalanceSim(profile = 'good', runs = 8, hammer = 'classic', preset = 'none', heat = 0, shop = true) {
  const metaBackup = JSON.stringify(META);
  const rngBackup = RNG_STATE; // the sim draws from the game's generator: put it back afterwards
  const wasMuted = SFX.muted;
  const origResults = showRoundResults;
  SFX.setMuted(true);
  showRoundResults = () => {};
  // visual effects are pure cosmetics: skip them so the headless sim runs fast
  const fxBackup = { floatText, particles, ring, shake, banner, updateHUD, hammerSwing, toast, saveMeta, scorePop, hitStop };
  // saveMeta is stubbed too, so an interrupted sim can never overwrite the real save
  floatText = particles = ring = shake = banner = updateHUD = hammerSwing = toast = saveMeta = scorePop = hitStop = () => {};
  SIM_RUNNING = true;
  const rows = [];
  const t0 = performance.now();
  const ps = metaPresetSkills(preset);
  let starsTotal = 0, wins = 0;
  const builds = [];
  try {
    for (let r = 0; r < runs; r++) {
      META = { ...defaultMeta(), skills: { ...ps.skills } };
      const ms = simOneRun(profile, hammer, heat, shop);
      starsTotal += META.stars;
      if (META.stats.wins) { wins++; builds.push(ms.build); }
      ms.forEach(m => {
        const row = rows[m.idx] || (rows[m.idx] = { reached: 0, cleared: 0, ratios: [], secs: [], target: m.target });
        row.secs.push(...m.secs);
        row.reached++;
        if (m.cleared) row.cleared++;
        row.ratios.push(m.score / m.target);
      });
    }
  } finally {
    ({ floatText, particles, ring, shake, banner, updateHUD, hammerSwing, toast, saveMeta, scorePop, hitStop } = fxBackup);
    SIM_RUNNING = false;
    showRoundResults = origResults;
    PAUSED = false;
    META = JSON.parse(metaBackup);
    RNG_STATE = rngBackup;
    SFX.setMuted(wasMuted);
  }
  const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const table = rows.map((r, i) => ({
    match: i + 1 + (isBossMatch(i) ? ' (boss)' : ''),
    target: r.target,
    reached: Math.round(r.reached / runs * 100) + '%',
    cleared: Math.round(r.cleared / runs * 100) + '%',
    'median score/target': med(r.ratios).toFixed(2),
    'round secs': Math.round(r.secs.reduce((a, b) => a + b, 0) / r.secs.length),
  }));
  console.table(table);
  return { profile, runs, preset, shop, presetCost: ps.cost, wins, builds, avgStars: (starsTotal / runs).toFixed(1), seconds: ((performance.now() - t0) / 1000).toFixed(1), table };
}

function showSimResults(res) {
  showOverlay(`<div class="panel sim">
    <h1>BALANCE SIM</h1>
    <p class="muted">${res.runs} runs · bot skill <b>${res.profile}</b> · Skill Tree <b>${res.preset}</b> (≈★${res.presetCost}) · ${res.seconds}s<br>
    Wins <b>${res.wins}/${res.runs}</b> · avg <b>★${res.avgStars}</b> earned per run · Classic Mallet, ${res.shop ? 'buys the priciest relics' : '<b>skips the Prize Counter</b>'}, random buffs, no consumables</p>
    <table class="sim-table"><tr><th>Match</th><th>Target</th><th>Reached</th><th>Cleared</th><th>Median score / target</th><th>Avg round</th></tr>
    ${res.table.map(r => `<tr><td>${r.match}</td><td>${fmt(r.target)}</td><td>${r.reached}</td><td>${r.cleared}</td><td class="${+r['median score/target'] < 1 ? 'bad' : ''}">${r['median score/target']}</td><td>${r['round secs']}s</td></tr>`).join('')}
    </table>
    ${res.builds.length ? `<p class="small" style="text-align:left"><b>Winning builds:</b><br>${res.builds.join('<br>')}</p>` : ''}
    <p class="muted small">Tweak TUNING / content in js/data.js, reload, and run again. Your Stars and Skill Tree were restored.</p>
    <div class="btn-row"><button class="btn big" data-act="back-title">MAIN MENU</button></div>
  </div>`, 'solid');
}
