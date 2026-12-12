'use strict';
/* =====================================================================
   SCREENS — title, hammer select, match intro, results, buffs,
             Prize Counter (shop), game over, Workshop (meta tree)
   ===================================================================== */

let OVERLAY_LOCK = 0;
let CURRENT_REFRESH = null;

function showOverlay(html, cls = '', keepInput = false) {
  const o = $('#overlay');
  o.className = cls;
  o.innerHTML = html;
  o.scrollTop = 0;
  hideHammer(); hideTip();
  if (!keepInput) OVERLAY_LOCK = performance.now() + 220; // stops double-clicks leaking into the next screen
}
function hideOverlay() { const o = $('#overlay'); o.className = 'hidden'; o.innerHTML = ''; hideTip(); CURRENT_REFRESH = null; }
function setGameVisible(v) { $('#game-screen').style.display = v ? 'block' : 'none'; }
function toast(html, cls = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + cls; t.innerHTML = html;
  const stage = $('#stage');
  stage.appendChild(t);
  // several toasts at once (achievements + bounty) stack downward instead of overlapping
  const others = $$('.toast', stage).filter(x => x !== t);
  if (others.length) t.style.top = Math.max(...others.map(o => o.offsetTop + o.offsetHeight)) + 10 + 'px';
  setTimeout(() => t.remove(), 2600);
}
function countUp() {
  $$('[data-count]').forEach(el => {
    const to = +el.dataset.count, t0 = performance.now(), dur = 650;
    const step = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
function animateBars() {
  $$('.anim[data-to]').forEach(el => {
    el.style.width = el.dataset.from + '%';
    setTimeout(() => { el.style.width = el.dataset.to + '%'; }, 150);
  });
}

/* ---------- cards ---------- */
function relicCard(d, footer = '', cls = '') {
  const rar = RARITY[d.rarity];
  return `<div class="card relic-card r-${d.rarity} ${cls}"><div class="card-rarity" style="color:${rar.color}">${rar.label} relic</div><div class="card-icon">${d.icon}</div><div class="card-name">${d.name}</div><div class="card-desc">${d.desc}</div>${fusionHint(d.id)}${footer}</div>`;
}
// "⚗️ + Partner": relics that fuse show their partner; the result stays ??? until you've made it once
function fusionHint(id) {
  const f = FUSIONS.find(x => x.fusion.includes(id)); if (!f) return '';
  const other = RELIC_BY_ID[f.fusion.find(x => x !== id)];
  const ready = RUN && has(other.id), known = META.fusions[f.id];
  const res = known ? `<b>${f.icon} ${f.name}</b><br>${f.desc}` : '<b>???</b> (fuse them to find out)';
  return `<div class="fuse-hint ${ready ? 'ready' : ''}" ${tip('<b>Fusion</b>: ' + RELIC_BY_ID[f.fusion[0]].name + ' + ' + RELIC_BY_ID[f.fusion[1]].name + ' → ' + res)}>⚗️ ${ready ? 'Fuses with your' : 'Fuses with'} ${other.icon} ${other.name}</div>`;
}
function availableFusions() { return RUN ? FUSIONS.filter(f => f.fusion.every(id => has(id))) : []; }
function fuseRelics(fid) {
  const f = RELIC_BY_ID[fid];
  if (!f || !f.fusion || !f.fusion.every(id => has(id))) { SFX.error(); return; }
  RUN.relics = RUN.relics.filter(r => !f.fusion.includes(r.id));
  addRelic(fid);
  if (!SIM_RUNNING) { META.fusions[fid] = 1; META.stats.fusionsMade++; }
  SFX.fanfare();
  toast(`<div class="toast-cap">⚗️ FUSION!</div><div class="toast-big">${f.icon}</div><b style="color:${RARITY.fused.color}">${f.name}</b><br><small>${f.desc}</small>`, 'capsule-toast');
  checkAchievements();
  if (RUN.shop) renderShop();
}
function consCard(c, footer = '') {
  return `<div class="card cons-card"><div class="card-rarity">Consumable${c.anytime ? ' · use anytime' : ''}</div><div class="card-icon">${c.icon}</div><div class="card-name">${c.name}</div><div class="card-desc">${c.desc}</div>${footer}</div>`;
}
function buffCard(b) {
  return `<div class="card buff-card ${b.major ? 'major' : ''}" data-act="pick-buff" data-id="${b.id}"><div class="card-rarity">${b.major ? '★ MAJOR BUFF' : 'BUFF'}${b.stack ? ' · stackable' : ''}</div><div class="card-icon">${b.icon}</div><div class="card-name">${b.name}</div><div class="card-desc">${b.desc}</div><div class="btn primary">TAKE</div></div>`;
}

/* =====================================================================
   TITLE / HAMMER SELECT / HOW TO PLAY
   ===================================================================== */
function showTitle() {
  RUN = null; R = null; PAUSED = false;
  setGameVisible(false);
  SFX.music('menu');
  const st = META.stats, saved = peekRunSave();
  const cont = saved && HAMMERS[saved.hammer]
    ? `<button class="btn big primary" data-act="title-continue">⏵ CONTINUE RUN<small>${HAMMERS[saved.hammer].name} · Match ${saved.matchIdx + 1}${saved.heat ? ' · 🔥 Heat ' + saved.heat : ''}</small></button>` : '';
  showOverlay(`
  <div class="title-screen">
    <div class="marquee">
      <div class="bulbs"></div>
      <div class="logo-top">MOLE</div><div class="logo-mid">WHACKER</div><div class="logo-sub">— ROGUELITE —</div>
    </div>
    <div class="title-moles">${['speedy', 'common', 'golden', 'hardhat', 'jumper'].map((t, i) =>
      `<div class="tm-hole"><div class="tm" style="animation-delay:${i * 0.45}s">${moleSVG(t)}</div></div>`).join('')}</div>
    <div class="title-buttons">
      ${cont}
      <button class="btn big ${cont ? '' : 'primary'}" data-act="title-new">▶ NEW RUN</button>
      <button class="btn big" data-act="title-workshop">🌳 SKILL TREE <span class="star-pill">★ ${META.stars}</span></button>
      <div class="title-row">
        <button class="btn ghost" data-act="title-collection">🏆 COLLECTION <span class="star-pill">${Object.keys(META.ach).length}/${ACHIEVEMENTS.length}</span></button>
        <button class="btn ghost" data-act="title-howto">📖 HOW TO PLAY</button>
        <button class="btn ghost" data-act="title-settings">⚙ SETTINGS</button>
      </div>
    </div>
    <div class="title-stats">Runs <b>${st.runs}</b> · Wins <b>${st.wins}</b> · Furthest match <b>${st.bestMatch || '-'}</b> · Best run score <b>${fmt(st.bestScore)}</b></div>
    <div class="title-foot">HTML prototype v0.3 · M mute · \` dev panel</div>
  </div>`, 'solid title');
  CURRENT_REFRESH = showTitle;
  SCENE.setBest(st.bestScore);
  SCENE.bulbRing($('.marquee'), 26, 9);
}

// Sound / music sliders and feel toggles (Settings screen and pause menu)
function volumeControl() {
  const v = Math.round(META.volume * 100), mv = Math.round(META.musicVol * 100);
  const tg = (key, label) => `<button class="btn tiny toggle ${META[key] !== false ? 'on' : ''}" data-act="set-toggle" data-key="${key}">${label}: <b>${META[key] !== false ? 'ON' : 'OFF'}</b></button>`;
  return `<div class="settings-box">
    <div class="vol-row"><span>🔊 Sound</span><input type="range" min="0" max="100" step="5" value="${v}" data-vol="sfx"><b data-vol-label="sfx">${v}%</b></div>
    <div class="vol-row"><span>🎵 Music</span><input type="range" min="0" max="100" step="5" value="${mv}" data-vol="music"><b data-vol-label="music">${mv}%</b></div>
    <div class="toggle-row">${tg('shake', 'Screen shake')}${tg('hitstop', 'Hit-stop')}${tg('tips', 'Coach tips')}${tg('roomfx', 'Room animation')}</div>
    <div class="toggle-row"><button class="btn tiny ghost" data-act="tips-reset">show all tips again</button></div>
  </div>`;
}
function showSettings() {
  showOverlay(`<div class="panel settings">
    <h1>SETTINGS</h1>
    ${volumeControl()}
    <p class="muted small">Sound and music are separate. M mutes everything. Hit-stop is the tiny freeze on big hits.</p>
    <div class="btn-row"><button class="btn big" data-act="back-title">◀ BACK</button></div>
  </div>`, 'solid', true);
  CURRENT_REFRESH = showSettings;
}

function workshopSummary() {
  const owned = SKILLS.filter(s => s.id !== 'root' && !s.id.startsWith('h_') && skillLevel(s.id) > 0);
  if (!owned.length) return '<span class="muted">No skills yet. Earn ★ Stars by playing, win or lose, and spend them on the Skill Tree.</span>';
  const rel = SHOP_RELICS.filter(relicUnlocked).length, con = consumablePool().length;
  return `<b>Skill Tree: ${owned.length} skills</b> · ${rel}/${SHOP_RELICS.length} relics · ${con}/${CONSUMABLES.length} consumables in the Prize Counter<br>` + owned.map(s =>
    `<span class="buff-ico" ${tip('<b>' + s.name + '</b>' + (s.max > 1 ? ' Lv ' + skillLevel(s.id) : '') + '<br>' + s.desc)}>${s.icon}${s.max > 1 ? '<sub>' + skillLevel(s.id) + '</sub>' : ''}</span>`).join(' ');
}

let SEL_HEAT = null;
function showHammerSelect() {
  if (SEL_HEAT === null) SEL_HEAT = META.lastHeat || 0;
  SEL_HEAT = clamp(SEL_HEAT, 0, META.maxHeat || 0);
  const cards = Object.entries(HAMMERS).map(([id, h]) => {
    const ok = hammerUnlocked(id);
    const sk = h.unlock ? SKILL_BY_ID[h.unlock] : null;
    const best = META.hammerHeat[id];
    const sticker = best !== undefined ? `<div class="win-sticker" ${tip('Won with this hammer' + (best ? ' up to <b>Heat ' + best + '</b>' : ''))}>🏆${best ? '<b>' + best + '</b>' : ''}</div>` : '';
    return `<div class="card hammer-card ${ok ? '' : 'locked'}" ${ok ? `data-act="pick-hammer" data-id="${id}"` : ''}>${sticker}
      <div class="hammer-art">${hammerSVG(id, 104)}</div>
      <div class="card-name">${h.name}</div>
      <div class="card-desc">${h.desc}</div>
      <ul class="perks">${h.perks.map(p => `<li>${p}</li>`).join('')}</ul>
      ${ok ? '<div class="btn primary">CHOOSE</div>' : `<div class="lock">🔒 Skill Tree · Arsenal<br><small>${sk.name} · ★ ${sk.cost[0]}</small></div>`}
    </div>`;
  }).join('');
  const heat = META.maxHeat > 0
    ? `<div class="heat-select"><button class="btn tiny" data-act="heat" data-d="-1">◀</button>
        <div class="heat-cur"><b>🔥 ARCADE HEAT ${SEL_HEAT}</b><span>${SEL_HEAT ? '+' + Math.round(SEL_HEAT * TUNING.heatStarBonus * 100) + '% Stars' : 'normal difficulty'}</span></div>
        <button class="btn tiny" data-act="heat" data-d="1">▶</button>
        <div class="heat-rules">${SEL_HEAT ? `<span>🎯 Match targets <b>x${Math.pow(TUNING.heatTargetMult, SEL_HEAT).toFixed(1)}</b></span>` + HEAT.slice(0, SEL_HEAT).map(x => `<span>${x.icon} ${x.desc}</span>`).join('') : `Up to Heat ${META.maxHeat} unlocked. Each level multiplies targets by x${TUNING.heatTargetMult}, stacks a new rule and pays +20% Stars.`}</div></div>`
    : '<div class="heat-select locked">🔒 <b>Arcade Heat</b>: win a run to unlock harder difficulty levels that pay more Stars.</div>';
  showOverlay(`
    <div class="screen-head"><h1>CHOOSE YOUR HAMMER</h1><p>Your starting loadout for this run.</p></div>
    <div class="hammer-row">${cards}</div>
    ${heat}
    <div class="ws-summary">${workshopSummary()}</div>
    <div class="btn-row"><button class="btn" data-act="back-title">◀ BACK</button><button class="btn" data-act="challenges">🎯 CHALLENGES</button></div>`, 'solid');
}

/* ---------- Challenges: curated runs with fixed rules (Balatro challenge decks) ---------- */
function challengesUnlocked() { return (META.stats.bestMatch || 0) >= CHALLENGE_UNLOCK_MATCH; }
function showChallenges() {
  const open = challengesUnlocked();
  const cards = CHALLENGES.map(c => {
    const done = META.challenges[c.id], h = HAMMERS[c.hammer];
    return `<div class="card chal-card ${open ? '' : 'locked'} ${done ? 'done' : ''}" ${open ? `data-act="start-challenge" data-id="${c.id}"` : ''}>
      ${done ? '<div class="win-sticker">🏅</div>' : ''}
      <div class="card-icon">${c.icon}</div><div class="card-name">${c.name}</div>
      <div class="chal-hammer">${hammerSVG(c.hammer, 34)} ${h.name}</div>
      <div class="card-desc">${c.desc}</div>
      <div class="chal-reward">${done ? '✔ Beaten' : `Beat it: <b>+${c.stars} ★</b> (once)`}</div>
    </div>`;
  }).join('');
  showOverlay(`
    <div class="screen-head"><h1>CHALLENGES</h1><p>${open ? 'Fixed rules, fixed hammer, Heat 0. Your Skill Tree still applies. Beat the Mole King to earn the 🏅.' : `🔒 Reach <b>match ${CHALLENGE_UNLOCK_MATCH}</b> in a normal run to unlock challenges.`}</p></div>
    <div class="chal-grid">${cards}</div>
    <div class="btn-row"><button class="btn" data-act="title-new">◀ BACK</button></div>`, 'solid');
}

function showHowTo() {
  showOverlay(`<div class="howto-wrap">
    <div class="screen-head"><h1>HOW TO PLAY</h1></div>
    <div class="howto-grid">
      <div class="howto-box"><h3>🎯 The goal</h3><p>Each <b>match</b> has a <b>target score</b>. A match is <b>3 rounds</b> and round scores add up. Reach the target by the end of the last round or the run ends. Every match is <b>much harder</b> than the last, with a <b>boss</b> now and then. Nobody knows how deep the arcade goes...</p></div>
      <div class="howto-box"><h3>⚡ Stamina</h3><p>A round lasts until your <b>stamina</b> runs out. It drains <b>1 every second</b>, every whack costs <b>1</b>, a whiff costs <b>2</b>, and every mole that <b>escapes</b> costs <b>1</b>. More moles on the board means more whacks before you tire: relics and skills that <b>spawn more moles</b> are worth a lot.</p></div>
      <div class="howto-box"><h3>🔨 Whacking</h3><p>Click a hole, or press <b>Q W E / A S D / Z X C</b> (or the numpad). Hitting an empty hole is a <b>whiff</b> and breaks your combo. Never whack the <b>Bomb in Disguise</b>. A round with <b>100% accuracy</b> (no whiffs, no bombs, 10+ whacks) pays <b>+25% round score</b> and <b>+3 🎟</b>.</p></div>
      <div class="howto-box"><h3>✖️ Scoring</h3><p><b>Points = (mole value + bonus points) × Mult × multipliers</b><br>Mult starts at x1.00 and grows <b>+0.25 every 5 combo</b> (cap x3). Crits double a whack.</p></div>
      <div class="howto-box"><h3>🎟 Tickets & the Prize Counter</h3><p>Every round pays tickets: a base payout that grows each round, Golden Moles, a par bonus and <b>interest</b> (+1 per 5 held). Spend them on <b>Relics</b> (the big purchase: 10-22 🎟, passive, 5 slots, sell for half) and cheap <b>Consumables</b> (1-3 🎟, one use, keys 1-3).</p></div>
      <div class="howto-box"><h3>✨ Buffs & the Mole Radar</h3><p>Clear a match and pick <b>1 of 3 Buffs</b>: big permanent upgrades. Bosses offer <b>major</b> ones. The <b>Mole Radar</b> fills at the end of <b>every round</b> (bigger rounds fill it faster). At 100% a new, more valuable mole joins from the next round.</p></div>
      <div class="howto-box wide"><h3>★ Stars & the Skill Tree</h3><p>You <b>will</b> lose early at first. Every run earns <b>Stars</b> (more the deeper you get). Spend them on the <b>Skill Tree</b>: six branches of permanent upgrades, new hammers, and catalogs that add relics and consumables to the Prize Counter.</p></div>
    </div>
    <div class="howto-moles">${Object.keys(MOLES).map(t => `<div class="hm" ${tip(moleTip(t))}>${miniMole(t)}<span>${MOLES[t].name}</span></div>`).join('')}</div>
    <div class="btn-row"><button class="btn big primary" data-act="back-title">GOT IT</button></div>
  </div>`, 'solid howto');
}

/* =====================================================================
   MATCH INTRO
   ===================================================================== */
function showMatchIntro() {
  R = null;
  setGameVisible(false);
  const S = RUN.S, boss = RUN.boss ? BOSSES[RUN.boss] : null;
  // Track shows the road behind you and the current match, then fog. Never the total.
  let track = '';
  const from = Math.max(0, RUN.matchIdx - 5);
  if (from > 0) track += '<div class="tsep"></div>';
  for (let i = from; i <= RUN.matchIdx; i++) {
    const b = isBossMatch(i), cls = i < RUN.matchIdx ? 'done' : 'current';
    track += `<div class="tdot ${b ? 'boss' : ''} ${cls}" ${tip('Match ' + (i + 1) + (b ? ' · BOSS' : '') + '<br>Target ' + fmt(matchTarget(i)))}>${b ? '💀' : i + 1}</div>`;
  }
  track += '<div class="tdot fog">?</div><div class="tdot fog f2">?</div><div class="tdot fog f3">?</div>';
  const best = META.stats.bestMatch;
  const record = best > RUN.matchIdx + 1 ? `Your record: match ${best}` : best && best === RUN.matchIdx + 1 ? 'Your record: this match' : best ? '<b>Uncharted territory!</b> Past your record.' : 'First run. See how far you get!';
  const nxt = nextUndiscovered();
  const pool = RUN.unlocked.filter(t => t !== 'baby').map(t => `<span ${tip(moleTip(t))}>${miniMole(t)}</span>`).join('') +
    (nxt ? `<span ${tip('Undiscovered mole<br>Mole Radar: ' + Math.floor(RUN.discovery * 100) + '%')}>${miniMole(nxt, 'silhouette')}</span>` : '');
  showOverlay(`
  <div class="intro ${boss ? 'boss' : ''}">
    <div class="intro-floor">${areaName().toUpperCase()}</div>
    <div class="floor-track">${track}</div>
    <div class="intro-match">MATCH ${RUN.matchIdx + 1}${boss ? ' · BOSS' : ''}</div>
    <div class="intro-record">${record}</div>
    <div class="intro-target"><span>TARGET SCORE</span><b>${fmt(RUN.target)}</b></div>
    <div class="intro-rules">${S.rounds} rounds × ⚡${S.stamina} stamina · par ${fmt(roundPar())} per round${RUN.heat ? ` · <span class="heat-chip" ${tip(heatTip(RUN.heat))}>🔥 Heat ${RUN.heat}</span>` : ''}${challenge() ? ` · <span class="heat-chip chal" ${tip(challenge().desc)}>${challenge().icon} ${challenge().name}</span>` : ''}</div>
    ${boss ? `<div class="boss-card"><div class="bc-icon">${boss.icon}</div><div><div class="bc-name">${boss.name}</div><div class="bc-desc">${boss.desc}</div><div class="bc-reward">Reward: a <b>MAJOR</b> buff</div></div></div>` : ''}
    ${RUN.bounty ? `<div class="intro-bounty"><span class="ib-tag">📜 BOUNTY</span><span>${bountyText()}</span><span class="ib-rw">→ ${rewardText(RUN.bounty.reward)}</span></div>` : ''}
    <div class="intro-pool"><div class="lbl">MOLES IN THE POOL</div><div class="pool-row">${pool}</div></div>
    <div class="intro-tip">💡 ${pick(TIPS)}</div>
    <button class="btn big primary pulse-btn" data-act="start-round">START ROUND 1 ▶</button>
    <div class="intro-wallet">🎟 ${RUN.tickets} tickets · Relics ${RUN.relics.length}/${S.relicSlots} · Consumables ${RUN.consumables.length}/${S.consSlots}${RUN.extraCredit ? ' · ❤️ Extra Credit x' + RUN.extraCredit : ''}</div>
  </div>`, 'solid');
  saveRun('intro');
  if (RUN.bounty) hint('bounty');
}

/* =====================================================================
   ROUND RESULTS
   ===================================================================== */
function payTickets(n) { RUN.tickets += n; }

function showRoundResults() {
  if (!R || !RUN) return;
  const S = RUN.S, p = R.payout, tgt = RUN.target;
  const last = RUN.roundIdx >= S.rounds - 1, met = RUN.matchScore >= tgt;
  const unused = S.rounds - 1 - RUN.roundIdx, early = unused * TUNING.earlyClearPerRound;
  const remaining = Math.max(0, tgt - RUN.matchScore);
  let status;
  if (met) status = `<div class="status ok">✔ TARGET REACHED${!last ? ': you can clear the match early!' : ''}</div>`;
  else if (last) status = `<div class="status bad">✖ SHORT BY ${fmt(remaining)}</div>`;
  else status = `<div class="status">Need <b>${fmt(remaining)}</b> more in ${unused} round${unused > 1 ? 's' : ''} (≈${fmt(Math.ceil(remaining / unused))} per round)</div>`;

  const lines = p.lines.map((l, i) =>
    `<div class="pay-line ${l[1] === 0 ? 'note' : l[1] < 0 ? 'neg' : ''}" style="animation-delay:${0.25 + i * 0.12}s"><span>${l[0]}</span><b>${l[1] ? (l[1] > 0 ? '+' : '') + l[1] + ' 🎟' : ''}</b></div>`).join('');

  let segs = '', acc = 0;
  RUN.roundScores.forEach((sc, i) => {
    const w = clamp(sc / tgt * 100, 0, 100 - clamp(acc / tgt * 100, 0, 100));
    segs += `<div class="seg s${i % 4}" style="width:${w}%"></div>`;
    acc += sc;
  });

  // Mole Radar progress from this round: something to look forward to every round
  const rd = R.radar, pct = v => Math.round(v * 100) + '%';
  let radar = '';
  if (rd && rd.newMole) {
    const m = MOLES[rd.newMole];
    radar = `<div class="res-radar found"><div class="nm-art">${moleSVG(rd.newMole)}</div><div class="nm-info">
      <div class="nm-kicker">📡 NEW MOLE DISCOVERED!</div><div class="nm-name">${m.name}</div>
      <div class="nm-stats">${m.bomb ? 'Do NOT whack!' : 'HP ' + m.hp + ' · ' + m.pts + ' pts'}${m.tickets ? ' · +' + m.tickets + ' 🎟' : ''}</div>
      <div class="nm-desc">${m.desc}</div>
      <div class="nm-note">Joins the pool <b>from the next round</b>.${rd.next ? ` Radar already at <b>${pct(rd.after)}</b> toward the next one.` : ' That was the last one!'}</div></div></div>`;
  } else if (rd && rd.next) {
    radar = `<div class="res-radar"><div class="lbl"><span>📡 MOLE RADAR · NEXT DISCOVERY</span><span>${pct(rd.before)} → <b>${pct(rd.after)}</b> <small>(+${pct(rd.gain)})</small></span></div>
      <div class="radar-row">${miniMole(rd.next, 'silhouette')}<div class="radar-bar big"><div class="anim" data-from="${rd.before * 100}" data-to="${rd.after * 100}"></div></div></div>
      <div class="radar-hint">${rd.capped ? 'Radar maxed out for this match. It fills again next match.' : `${pct(1 - rd.after)} to go. Every round fills it; bigger rounds fill it faster.`}</div></div>`;
  } else if (rd) {
    radar = '<div class="res-radar"><div class="lbl"><span>📡 MOLE RADAR</span><span>ALL MOLES DISCOVERED</span></div></div>';
  }

  let buttons;
  if (last) {
    buttons = met ? '<button class="btn big primary" data-act="results-continue">COLLECT & FINISH MATCH ▶</button>'
      : RUN.extraCredit > 0 && !isBossMatch() ? '<button class="btn big primary" data-act="results-continue">❤️ USE EXTRA CREDIT ▶</button>'
        : '<button class="btn big danger" data-act="results-continue">GAME OVER…</button>';
  } else if (met) {
    buttons = `<button class="btn big primary" data-act="early-clear">✔ CLEAR MATCH NOW<small>+${early} 🎟 early bonus</small></button>
               <button class="btn big" data-act="to-shop">KEEP PLAYING ▶<small>more score = more Radar & Stars</small></button>`;
  } else {
    buttons = '<button class="btn big primary" data-act="to-shop">TO THE PRIZE COUNTER ▶</button>';
  }

  showOverlay(`<div class="panel results">
    <div class="panel-kicker">${RUN.boss ? BOSSES[RUN.boss].icon + ' BOSS · ' : ''}MATCH ${RUN.matchIdx + 1} · ROUND ${RUN.roundIdx + 1} / ${S.rounds}</div>
    <h1>ROUND COMPLETE</h1>
    <div class="res-top">
      <div class="res-score"><span class="lbl">ROUND SCORE</span><span class="big" data-count="${R.score}">0</span><span class="par-tag ${p.beatPar ? 'ok' : ''}">${p.beatPar ? '✔ beat par' : 'par'} ${fmt(p.par)}</span>${R.perfect ? `<span class="acc-tag">🎯 PERFECT ACCURACY +${fmt(R.perfectBonus)}</span>` : ''}</div>
      <div class="res-stats"><span>Accuracy <b>${R.whacks + R.misses ? Math.floor(R.whacks / (R.whacks + R.misses) * 100) : 100}%</b></span><span>Whacks <b>${R.whacks}</b></span><span>Whiffs <b>${R.whiffs}</b></span><span>Best combo <b>${R.bestCombo}</b></span><span>Escaped <b>${R.escaped}</b></span>${R.bombsHit ? `<span>Bombs hit <b>${R.bombsHit}</b></span>` : ''}</div>
    </div>
    <div class="res-match">
      <div class="lbl"><span>MATCH SCORE</span><span>${fmt(RUN.matchScore)} / ${fmt(tgt)}</span></div>
      <div class="progress big ${met ? 'met' : ''}">${segs}</div>
      ${status}
    </div>
    ${radar}
    <div class="payout"><div class="pay-title">TICKET PAYOUT</div>${lines}<div class="pay-total" style="animation-delay:${0.3 + p.lines.length * 0.12}s"><span>Total</span><b>+${p.total} 🎟</b></div></div>
    <div class="btn-row">${buttons}</div>
  </div>`, 'dim');
  countUp();
  animateBars();
  SFX.coin();
  if (rd && rd.newMole) setTimeout(() => SFX.unlock(), 650);
}

/* =====================================================================
   MATCH END → MOLE RADAR → BUFF
   ===================================================================== */
function matchEnd(win, early = false) {
  if (win) {
    if (RUN.matchScore >= RUN.target * 1.5) bountyProgress('overkill');
    if (RUN.bounty && RUN.bounty.id === 'nobomb' && !RUN.bounty.failed) bountyProgress('nobomb');
  }
  let usedCredit = false;
  if (!win && RUN.extraCredit > 0 && !isBossMatch()) { RUN.extraCredit--; usedCredit = true; win = true; } // bosses can't be skipped
  if (!win) { RUN.lastFail = { score: RUN.matchScore, target: RUN.target }; gameOver(); return; }
  const boss = isBossMatch();
  RUN.stats.matchesCleared++;
  if (boss) RUN.stats.bossesBeaten++;
  checkAchievements();
  const ratio = RUN.matchScore / RUN.target;
  showMatchClear({ ratio, usedCredit, early, boss });
}

function showMatchClear(o) {
  SFX.fanfare();
  const final = isFinalMatch() && !RUN.endless;
  const nxt = nextUndiscovered();
  // Radar summary for the match (it was filled round by round)
  const found = RUN.matchNewMoles || [], gained = RUN.matchRadarGain || 0;
  const foundTxt = found.length ? `<div class="radar-found">Discovered this match: ${found.map(t => `<span class="rf">${miniMole(t)} ${MOLES[t].name}</span>`).join(' ')}</div>` : '';
  let radar;
  if (nxt) {
    const from = found.length ? 0 : (RUN.matchRadarStart || 0) * 100;
    radar = `<div class="radar-big"><div class="lbl"><span>MOLE RADAR · NEXT DISCOVERY</span><span><b>${Math.round(RUN.discovery * 100)}%</b></span></div>
      <div class="radar-row">${miniMole(nxt, 'silhouette big')}<div class="radar-bar big"><div class="anim" data-from="${from}" data-to="${RUN.discovery * 100}"></div></div></div>
      ${foundTxt}<div class="radar-hint">+${Math.round(gained * 100)}% this match. The radar fills at the end of every round; bigger rounds fill it faster.</div></div>`;
  } else {
    radar = `<div class="radar-big"><div class="lbl"><span>MOLE RADAR</span><span>ALL MOLES DISCOVERED</span></div>${foundTxt}</div>`;
  }
  const title = o.usedCredit ? '❤️ EXTRA CREDIT USED' : o.boss ? 'BOSS DEFEATED!' : 'MATCH CLEARED!';
  const btn = final ? '<button class="btn big primary" data-act="to-victory">CLAIM VICTORY ▶</button>'
    : `<button class="btn big primary" data-act="to-buff">CHOOSE ${o.boss ? 'A MAJOR' : 'A'} BUFF ▶</button>`;
  showOverlay(`<div class="panel clear ${o.boss ? 'boss' : ''}">
    <div class="panel-kicker">${areaName().toUpperCase()} · MATCH ${RUN.matchIdx + 1}</div>
    <h1>${title}</h1>
    <div class="clear-score"><b>${fmt(RUN.matchScore)}</b> / ${fmt(RUN.target)} <span class="pct">${Math.round(o.ratio * 100)}%</span>${o.early ? '<span class="chip ok">cleared early</span>' : ''}</div>
    ${radar}
    <div class="btn-row">${btn}</div>
  </div>`, 'dim');
  animateBars();
}

function rollBuffs(boss, n) {
  const owned = new Set(RUN.buffs);
  const ok = b => (b.stack || !owned.has(b.id)) && !(b.id === 'insurance' && heatOn(8));
  let res = shuffle(BUFFS.filter(b => ok(b) && (boss ? b.major : !b.major))).slice(0, n);
  if (res.length < n) res = res.concat(shuffle(BUFFS.filter(b => ok(b) && !res.includes(b))).slice(0, n - res.length));
  return res.map(b => b.id);
}

// Called once per cleared match. Boss matches offer MAJOR buffs (+ a normal one with Second Helping).
function startBuffPick() {
  const ch = challenge();
  if (ch && ch.noBuffs) { RUN.tickets += 15; toast(`🧱 <b>Self-Made:</b> no buff, <b>+15 🎟</b> instead`); openShop('match'); return; }
  RUN.buffMajor = isBossMatch();
  RUN.extraBuff = RUN.buffMajor && skillLevel('second_helping') > 0;
  RUN.buffOffer = null;
  showBuffSelect();
}
function showBuffSelect() {
  const major = !!RUN.buffMajor;
  if (!RUN.buffOffer) RUN.buffOffer = rollBuffs(major, RUN.S.buffChoices);
  RUN.buffOffer.forEach(id => markSeen('b', id));
  hint('buff');
  const reroll = RUN.buffRerolls > 0 ? `<button class="btn" data-act="buff-reroll">🎲 REROLL (${RUN.buffRerolls} left)</button>` : '';
  showOverlay(`
    <div class="screen-head"><h1>${major ? 'BOSS REWARD: CHOOSE A MAJOR BUFF' : 'CHOOSE A BUFF'}</h1><p>Buffs are free, permanent for this run, and don't take a relic slot.${RUN.extraBuff ? ' <b>Second Helping:</b> a normal buff comes next.' : ''}</p></div>
    <div class="buff-row">${RUN.buffOffer.map(id => buffCard(BUFF_BY_ID[id])).join('')}</div>
    <div class="btn-row">${reroll}<button class="btn" data-act="skip-buff">SKIP (+${TUNING.buffSkipTickets} 🎟)</button></div>`, 'solid');
  saveRun('buff');
}
function afterBuff() {
  RUN.buffOffer = null;
  if (RUN.extraBuff) { RUN.extraBuff = false; RUN.buffMajor = false; showBuffSelect(); toast('🍽️ <b>Second Helping!</b> Pick a normal buff too.'); return; }
  openShop('match');
}

function takeBuff(id) {
  const d = BUFF_BY_ID[id];
  RUN.buffs.push(id);
  if (d.onTake) d.onTake();
  refreshStats();
  SFX.unlock();
  toast(`${d.icon} <b>${d.name}</b> acquired!`);
  afterBuff();
}

/* =====================================================================
   PRIZE COUNTER (SHOP)
   ===================================================================== */
const RARITIES = ['common', 'uncommon', 'rare'];
function rarityWeights() {
  const W = TUNING.rarityWeights, w = W[Math.min(areaIdx(), W.length - 1)].slice();
  const boost = RUN.S.rarityBoost || 0; // Workshop "Rare Finds"
  return [Math.max(5, w[0] - 10 * boost), w[1] + 4 * boost, w[2] + 6 * boost];
}
function relicPool(exclude = []) {
  const owned = new Set(RUN.relics.map(r => r.id));
  return SHOP_RELICS.filter(r => relicUnlocked(r) && !owned.has(r.id) && !exclude.includes(r.id) && (!r.requires || RUN.unlocked.includes(r.requires)));
}
function capsuleWeights() {
  const cw = TUNING.capsuleWeights, b = RUN.S.rarityBoost;
  const w = [Math.max(5, cw[0] - 10 * b), cw[1] + 4 * b, cw[2] + 6 * b];
  if (RUN.S.treasureMap) w[0] = 0; // Skill Tree: Treasure Map
  const t = w[0] + w[1] + w[2];
  return w.map(v => Math.round(v / t * 100));
}
function rollRelic(weights, exclude = []) {
  const pool = relicPool(exclude);
  if (!pool.length) return null;
  const rar = weightedPick(RARITIES, r => weights[RARITIES.indexOf(r)]);
  const c = pool.filter(r => r.rarity === rar);
  return (c.length ? pick(c) : pick(pool)).id;
}
function rollShopRelics(n) {
  const res = [];
  for (let i = 0; i < n; i++) { const id = rollRelic(rarityWeights(), res); if (id) res.push(id); }
  return res.map(id => ({ id, sold: false }));
}
function rollShopCons(n) { return shuffle(consumablePool()).slice(0, n).map(c => ({ id: c.id, sold: false })); }
const HEAT_PRICE = () => (heatOn(5) ? 1 : 0); // Heat 5: Price Hike (+3 on relics)
function relicPrice(d) { return Math.max(1, Math.round(RARITY[d.rarity].price * (1 - RUN.S.discount))) + 3 * HEAT_PRICE(); }
function consPrice(c) {
  if (RUN.shop && RUN.shop.freeCons > 0) return 0; // Skill Tree: Clearance Sale
  return Math.max(1, Math.round(c.price * (1 - RUN.S.discount)) - RUN.S.consFlat) + HEAT_PRICE();
}
function sellValue(d) { return RUN.S.sellFull ? RARITY[d.rarity].price : Math.max(1, Math.floor(RARITY[d.rarity].price / 2)); }
function rerollCost() { return RUN.shop.freeLeft > 0 ? 0 : Math.max(0, TUNING.rerollBase + RUN.shop.rerolls - RUN.S.rerollDiscount) + HEAT_PRICE(); }
function capsulePrice() { return Math.max(1, Math.round((TUNING.capsuleBase + TUNING.capsuleStep * RUN.shop.capsules) * (1 - RUN.S.discount))) + HEAT_PRICE(); }

function openShop(ctx) {
  R = null;
  RUN.shopCtx = ctx;
  refreshStats();
  RUN.shop = { relics: rollShopRelics(RUN.S.shopRelics), cons: rollShopCons(RUN.S.shopCons), rerolls: 0, freeLeft: RUN.S.freeRerolls, capsules: 0, freeCons: RUN.S.clearance ? 1 : 0 };
  setGameVisible(false);
  renderShop(true);
}

function renderShop(first = false) {
  const S = RUN.S, sh = RUN.shop, T = RUN.tickets;
  sh.relics.forEach(it => markSeen('r', it.id)); sh.cons.forEach(it => markSeen('c', it.id));
  hint('shop'); if (availableFusions().length) hint('fusion');
  const fuseBox = availableFusions().map(f => `<div class="fuse-box"><div class="fuse-title">⚗️ FUSION READY</div>
    <div class="fuse-recipe">${RELIC_BY_ID[f.fusion[0]].icon} + ${RELIC_BY_ID[f.fusion[1]].icon} → <b>${META.fusions[f.id] ? f.icon + ' ' + f.name : '???'}</b></div>
    <div class="fuse-desc">${META.fusions[f.id] ? f.desc : 'Combine both relics into one stronger relic and free a slot.'}</div>
    <button class="btn primary tiny" data-act="fuse" data-id="${f.id}">FUSE!</button></div>`).join('');
  const relicFull = RUN.relics.length >= S.relicSlots, consFull = RUN.consumables.length >= S.consSlots;

  const relCards = sh.relics.map((it, i) => {
    if (it.sold) return '<div class="card sold"><span>SOLD</span></div>';
    const d = RELIC_BY_ID[it.id], pr = relicPrice(d);
    const why = relicFull ? 'Relic slots full: sell one first' : T < pr ? 'Not enough tickets' : '';
    return relicCard(d, `<button class="btn buy ${why ? 'disabled' : ''}" data-act="buy-relic" data-i="${i}" ${why ? tip(why) : ''}>${pr} 🎟</button>`);
  }).join('') || '<div class="muted">Sold out: you own every relic!</div>';

  const consCards = sh.cons.map((it, i) => {
    if (it.sold) return '<div class="card sold"><span>SOLD</span></div>';
    const c = CONS_BY_ID[it.id], pr = consPrice(c);
    const why = consFull ? 'Consumable slots full' : T < pr ? 'Not enough tickets' : '';
    return consCard(c, `<button class="btn buy ${why ? 'disabled' : ''}" data-act="buy-cons" data-i="${i}" ${why ? tip(why) : ''}>${pr ? pr + ' 🎟' : 'FREE'}</button>`);
  }).join('');

  const cp = capsulePrice(), cw = capsuleWeights();
  const capWhy = relicFull ? 'Relic slots full: sell one first' : T < cp ? 'Not enough tickets' : !relicPool().length ? 'No relics left' : '';
  const capsule = `<div class="card capsule-card"><div class="card-rarity">Gacha</div><div class="card-icon"><div class="capsule"><i></i></div></div>
    <div class="card-name">Capsule Machine</div><div class="card-desc">A random relic of <b>any rarity</b> (${cw[0]}/${cw[1]}/${cw[2]}%). Price rises with each pull.</div>
    <button class="btn buy ${capWhy ? 'disabled' : ''}" data-act="buy-capsule" ${capWhy ? tip(capWhy) : ''}>${cp} 🎟</button></div>`;

  const own = RUN.relics.map((r, i) => {
    const d = RELIC_BY_ID[r.id], c = d.counter ? ` <span class="ctr">${d.counter(r)}</span>` : '';
    return `<div class="own-row r-${d.rarity}" ${tip('<b>' + d.name + '</b> <i>' + RARITY[d.rarity].label + '</i><br>' + d.desc)}><span class="ico">${d.icon}</span><span class="nm">${d.name}${c}</span><button class="btn tiny" data-act="sell-relic" data-i="${i}">Sell +${sellValue(d)}</button></div>`;
  }).join('') || '<div class="muted small">No relics yet.</div>';
  const ownCons = RUN.consumables.map((id, i) => {
    const c = CONS_BY_ID[id];
    return `<div class="own-row" ${tip('<b>' + c.name + '</b><br>' + c.desc)}><span class="ico">${c.icon}</span><span class="nm">${c.name}</span>${c.anytime ? `<button class="btn tiny primary" data-act="use-cons" data-i="${i}">Use</button>` : ''}<button class="btn tiny" data-act="sell-cons" data-i="${i}">Sell +1</button></div>`;
  }).join('') || '<div class="muted small">No consumables.</div>';
  const counts = {}; RUN.buffs.forEach(b => { counts[b] = (counts[b] || 0) + 1; });
  const buffs = Object.keys(counts).map(b => { const d = BUFF_BY_ID[b]; return `<span class="buff-ico" ${tip('<b>' + d.name + '</b><br>' + d.desc)}>${d.icon}${counts[b] > 1 ? '<sub>' + counts[b] + '</sub>' : ''}</span>`; }).join('') || '<span class="muted small">None yet.</span>';

  let nextLbl, nextInfo;
  if (RUN.shopCtx === 'round') {
    const rem = Math.max(0, RUN.target - RUN.matchScore), left = S.rounds - RUN.roundIdx;
    nextLbl = `START ROUND ${RUN.roundIdx + 1} ▶`;
    nextInfo = rem > 0 ? `Match ${fmt(RUN.matchScore)} / ${fmt(RUN.target)} · need <b>${fmt(rem)}</b> in ${left} round${left > 1 ? 's' : ''}` : `Target already reached · ${left} round${left > 1 ? 's' : ''} left`;
  } else {
    const ni = RUN.matchIdx + 1;
    nextLbl = 'NEXT MATCH ▶';
    nextInfo = `Match ${ni + 1}${isBossMatch(ni) ? ' · <b>BOSS</b>' : ''} · target <b>${fmt(matchTarget(ni))}</b>`;
  }
  const rc = rerollCost();
  const interestNow = Math.min(S.interestCap, Math.floor(T / S.interestPer));

  showOverlay(`<div class="shop">
    <div class="shop-head">
      <div><h1>PRIZE COUNTER</h1><div class="sub">${areaName()} · Match ${RUN.matchIdx + 1}${RUN.shopCtx === 'round' ? ' · between rounds' : ' · match cleared'}</div></div>
      <div class="wallet"><span class="wallet-amt">🎟 ${T}</span><span class="wallet-sub">interest next round: +${interestNow} (max ${S.interestCap})</span></div>
    </div>
    <div class="shop-body">
      <div class="shop-main">
        <div class="section-title">RELICS <small>passive · last all run · ${RUN.relics.length}/${S.relicSlots} slots</small></div>
        <div class="cards">${relCards}</div>
        <div class="section-title">CONSUMABLES <small>one use · keys 1-${S.consSlots} in a round · ${RUN.consumables.length}/${S.consSlots} slots</small></div>
        <div class="cards">${consCards}${capsule}</div>
      </div>
      <div class="shop-side">
        <div class="section-title">YOUR RELICS <small>${RUN.relics.length}/${S.relicSlots}</small></div>
        ${fuseBox}
        <div class="own-list">${own}</div>
        <div class="section-title">YOUR CONSUMABLES <small>${RUN.consumables.length}/${S.consSlots}</small></div>
        <div class="own-list">${ownCons}</div>
        <div class="section-title">BUFFS</div>
        <div class="buff-icons">${buffs}</div>
        <div class="shop-actions">
          <button class="btn ${T < rc ? 'disabled' : ''}" data-act="reroll">🎲 REROLL ${rc === 0 ? '<b>FREE</b>' : rc + ' 🎟'}</button>
          <div class="next-info">${nextInfo}</div>
          <button class="btn big primary" data-act="shop-next">${nextLbl}</button>
        </div>
      </div>
    </div>
  </div>`, 'solid shop-ov', !first);
  CURRENT_REFRESH = () => renderShop();
  saveRun('shop');
}

/* =====================================================================
   EVENTS — a "?" stop between some matches (Slay the Spire event rooms)
   ===================================================================== */
function eventCost(c) { return c + HEAT_PRICE(); }
function nextMatch() { RUN.matchIdx++; startMatch(); }
function startEvent() {
  const ev = pick(EVENTS.filter(e => e.id !== RUN.lastEventId));
  RUN.lastEventId = ev.id;
  RUN.event = { id: ev.id, data: ev.setup ? ev.setup() : {}, tries: 0, log: [], done: false };
  if (!SIM_RUNNING) META.stats.events++;
  showEvent();
}
function eventOptionState(o, e) {
  const cost = o.cost ? eventCost(o.cost) : 0;
  const why = (o.can && !o.can(e.data)) ? 'Not possible right now' : RUN.tickets < cost ? 'Not enough tickets' : '';
  return { cost, why };
}
function showEvent() {
  const e = RUN.event, ev = EVENTS.find(x => x.id === e.id);
  refreshStats();
  const opts = ev.options.map((o, i) => {
    const { cost, why } = eventOptionState(o, e);
    const desc = typeof o.desc === 'function' ? o.desc(e.data) : o.desc;
    return `<button class="ev-opt ${why ? 'disabled' : ''} ${o.leave ? 'leave' : ''}" data-act="ev-opt" data-i="${i}" ${why ? tip(why) : ''}><b>${o.label}${cost ? ` · ${cost} 🎟` : ''}</b><span>${desc}</span></button>`;
  }).join('');
  const log = e.log.map(l => `<div class="ev-log">${l}</div>`).join('');
  showOverlay(`<div class="panel event">
    <div class="panel-kicker">❓ BETWEEN MATCHES</div>
    <div class="ev-icon">${ev.icon}</div>
    <h1>${ev.name.toUpperCase()}</h1>
    <p class="ev-text">${ev.text}</p>
    ${log}
    ${e.done ? '' : `<div class="ev-opts">${opts}</div>`}
    <div class="ev-wallet">🎟 ${RUN.tickets} · Relics ${RUN.relics.length}/${RUN.S.relicSlots} · Consumables ${RUN.consumables.length}/${RUN.S.consSlots}</div>
    ${e.done ? '<div class="btn-row"><button class="btn big primary" data-act="ev-continue">ON TO THE NEXT MATCH ▶</button></div>' : ''}
  </div>`, 'solid');
  saveRun('event');
  hint('event');
}

/* =====================================================================
   VICTORY / GAME OVER
   ===================================================================== */
function showVictory() {
  RUN.won = true;
  const chv = challenge();
  if (chv && !SIM_RUNNING && !META.challenges[chv.id]) { META.challenges[chv.id] = 1; RUN.challengeFirst = true; }
  const newHeat = RUN.heat + 1 <= HEAT.length && RUN.heat + 1 > (META.maxHeat || 0);
  if (!SIM_RUNNING) {
    META.maxHeat = Math.max(META.maxHeat || 0, Math.min(HEAT.length, RUN.heat + 1));
    META.hammerHeat[RUN.hammer] = Math.max(META.hammerHeat[RUN.hammer] ?? -1, RUN.heat);
    saveMeta();
  }
  checkAchievements();
  SFX.fanfare();
  showOverlay(`<div class="panel victory">
    <div class="trophy">🏆</div>
    <h1>YOU BEAT THE ARCADE!</h1>
    <p>The Mole King has been dethroned after <b>${RUN.matchIdx + 1} matches</b>. Total score <b>${fmt(RUN.totalScore)}</b>.</p>
    ${newHeat ? `<p class="heat-unlock">🔥 <b>Arcade Heat ${RUN.heat + 1} unlocked!</b> ${HEAT[RUN.heat].icon} ${HEAT[RUN.heat].desc} Pick it on the hammer screen.</p>` : ''}
    <p class="muted">Keep going in <b>Endless Mode</b> (targets grow ×${TUNING.endlessGrowth} per match) or cash out now. The victory bonus of ★${TUNING.starsVictory} is yours either way.</p>
    <div class="btn-row"><button class="btn big primary" data-act="victory-endless">ENDLESS MODE ▶</button><button class="btn big" data-act="victory-cashout">CASH OUT & END RUN</button></div>
  </div>`, 'solid');
}

function gameOver() {
  RUN.over = true;
  if (R) R.running = false;
  PAUSED = false;
  const st = RUN.stats, mc = st.matchesCleared;
  const reached = RUN.matchIdx + 1, prevBest = META.stats.bestMatch;
  const lines = [
    // clearing match N pays N stars, so deeper runs pay much more
    ['Matches cleared', mc ? `1+…+${mc}` : '0', mc * (mc + 1) / 2],
    ['Bosses beaten', st.bossesBeaten, st.bossesBeaten * TUNING.starsBossBonus],
    ['Showed up', '', TUNING.starsParticipation],
  ];
  if (prevBest && reached > prevBest) lines.push(['New record!', `match ${reached}`, TUNING.starsRecord]);
  if (RUN.won) lines.push(['Beat the Arcade!', '', TUNING.starsVictory]);
  if (RUN.challengeFirst) { const ch = challenge(); lines.push([`Challenge: ${ch.name}`, '🏅 first clear', ch.stars]); }
  let total = lines.reduce((a, l) => a + l[2], 0);
  if (RUN.heat) { const hb = Math.round(total * RUN.heat * TUNING.heatStarBonus); lines.push([`Arcade Heat ${RUN.heat}`, `+${Math.round(RUN.heat * TUNING.heatStarBonus * 100)}%`, hb]); total += hb; }
  const sp = skillLevel('star_power'); // Skill Tree: Star Collector
  if (sp) { const bonus = Math.round(total * 0.15 * sp); lines.push(['Star Collector', `+${15 * sp}%`, bonus]); total += bonus; }
  META.stars += total;
  META.stats.runs++;
  META.stats.starsEarned += total;
  if (RUN.won) META.stats.wins++;
  META.stats.bestMatch = Math.max(META.stats.bestMatch, RUN.matchIdx + 1);
  META.stats.bestScore = Math.max(META.stats.bestScore, RUN.totalScore);
  META.history = [{ hammer: RUN.hammer, heat: RUN.heat || 0, match: reached, score: RUN.totalScore, won: RUN.won, stars: total, t: Date.now() }, ...(META.history || [])].slice(0, 10);
  saveMeta();
  clearRunSave();
  checkAchievements();
  SFX.music('menu');
  hint('gameover');
  RUN.won ? SFX.fanfare() : SFX.lose();
  setGameVisible(false);

  const fail = RUN.lastFail ? `Fell short on match ${RUN.matchIdx + 1}: <b>${fmt(RUN.lastFail.score)}</b> / ${fmt(RUN.lastFail.target)}` : RUN.won ? 'Cashed out a winner.' : 'Run abandoned.';
  const relics = RUN.relics.map(r => { const d = RELIC_BY_ID[r.id]; return `<span class="buff-ico" ${tip('<b>' + d.name + '</b><br>' + d.desc)}>${d.icon}</span>`; }).join('') || '<span class="muted small">none</span>';
  const buffs = RUN.buffs.map(b => { const d = BUFF_BY_ID[b]; return `<span class="buff-ico" ${tip('<b>' + d.name + '</b><br>' + d.desc)}>${d.icon}</span>`; }).join('') || '<span class="muted small">none</span>';
  const starLines = lines.map((l, i) => `<div class="pay-line" style="animation-delay:${0.3 + i * 0.15}s"><span>${l[0]} <i>${l[1]}</i></span><b>+${l[2]} ★</b></div>`).join('');

  showOverlay(`<div class="panel gameover ${RUN.won ? 'won' : ''}">
    <h1>${RUN.won ? 'RUN COMPLETE' : 'GAME OVER'}</h1>
    <p class="go-sub">${fail}</p>
    <div class="go-grid">
      <div class="go-box">
        <div class="pay-title">THIS RUN</div>
        <div class="kv"><span>Hammer</span><b>${HAMMERS[RUN.hammer].name}${RUN.heat ? ' · 🔥 Heat ' + RUN.heat : ''}</b></div>
        <div class="kv"><span>Bounties</span><b>${st.bounties}</b></div>
        <div class="kv"><span>Reached</span><b>Match ${RUN.matchIdx + 1} · ${areaName()}</b></div>
        <div class="kv"><span>Total score</span><b>${fmt(RUN.totalScore)}</b></div>
        <div class="kv"><span>Best round</span><b>${fmt(st.bestRound)}</b></div>
        <div class="kv"><span>Best combo</span><b>${st.bestCombo}</b></div>
        <div class="kv"><span>Moles whacked</span><b>${st.kills}</b></div>
        <div class="kv"><span>Accuracy</span><b>${st.whacks + st.whiffs ? Math.round(st.whacks / (st.whacks + st.whiffs) * 100) : 0}%</b></div>
        <div class="kv"><span>Relics</span><span>${relics}</span></div>
        <div class="kv"><span>Buffs</span><span>${buffs}</span></div>
      </div>
      <div class="go-box">
        <div class="pay-title">STARS EARNED</div>
        ${starLines}
        <div class="pay-total" style="animation-delay:${0.4 + lines.length * 0.15}s"><span>Total</span><b>+${total} ★</b></div>
        <div class="star-balance">Balance: <b>★ ${META.stars}</b></div>
      </div>
    </div>
    <div class="btn-row"><button class="btn big primary" data-act="title-workshop">🌳 SKILL TREE</button><button class="btn big" data-act="title-new">▶ NEW RUN</button><button class="btn big ghost" data-act="back-title">MAIN MENU</button></div>
  </div>`, 'solid');
  RUN = null; R = null;
}

/* =====================================================================
   SKILL TREE (meta progression, bought with Stars)
   A big radial tree: six branches grow out of the Arcade Card in the
   middle. Owned nodes reveal their children; one step further is fog (?).
   Drag to pan, mouse wheel to zoom.
   ===================================================================== */
let WS_SEL = 'root';
const WS_VIEW = { x: 0, y: 0, z: 1 };
const WS_DRAG = { on: false, sx: 0, sy: 0, ox: 0, oy: 0, moved: false, until: 0 };
const WS_HALF = 980; // canvas half-size
const SKILL_POS = {};
(function layoutSkills() {
  for (const sk of SKILLS) {
    if (sk.id === 'root') { SKILL_POS.root = { x: 0, y: 0 }; continue; }
    const rad = 70 + sk.ring * 130;
    const ang = sk.bridge
      ? (BRANCHES[sk.bridge[0]].angle + 30) * Math.PI / 180
      : BRANCHES[sk.b].angle * Math.PI / 180 + (sk.lane || 0) * 118 / rad;
    SKILL_POS[sk.id] = { x: Math.round(Math.cos(ang) * rad), y: Math.round(Math.sin(ang) * rad) };
  }
})();
function skillReqs(sk) { return sk.id === 'root' ? [] : [].concat(sk.req || 'root'); }
function skillColor(sk) { return sk.bridge ? '#fff3c4' : sk.b >= 0 ? BRANCHES[sk.b].color : '#ffffff'; }
function skillBranchName(sk) { return sk.bridge ? `${BRANCHES[sk.bridge[0]].name} + ${BRANCHES[sk.bridge[1]].name} bridge` : sk.b >= 0 ? BRANCHES[sk.b].name : 'Root'; }
// maxed / owned / available (can buy) / fog (shown as ?) / hidden
function nodeState(sk) {
  const l = skillLevel(sk.id);
  if (l >= sk.max) return 'maxed';
  if (l > 0) return 'owned';
  const reqs = skillReqs(sk).map(id => SKILL_BY_ID[id]);
  if (reqs.some(r => skillLevel(r.id) > 0)) return 'available';
  if (reqs.some(r => nodeState(r) === 'available')) return 'fog';
  return 'hidden';
}
function canBuySkill(sk) { const st = nodeState(sk); return st === 'available' || st === 'owned'; }
function skillTip(sk) {
  const l = skillLevel(sk.id), cost = l < sk.max ? sk.cost[l] : null;
  return `<b>${sk.name}</b>${sk.max > 1 ? ' <i>Lv ' + l + '/' + sk.max + '</i>' : ''}<br>${sk.desc}${cost !== null ? '<br><i>Cost</i> ★' + cost : ''}`;
}

function applyWsView() {
  const c = $('#ws-canvas');
  if (c) c.style.transform = `translate(${WS_VIEW.x}px, ${WS_VIEW.y}px) scale(${WS_VIEW.z})`;
}
function wsZoomAt(mx, my, k) {
  const nz = clamp(WS_VIEW.z * k, 0.3, 1.3);
  WS_VIEW.x = mx - (mx - WS_VIEW.x) * nz / WS_VIEW.z;
  WS_VIEW.y = my - (my - WS_VIEW.y) * nz / WS_VIEW.z;
  WS_VIEW.z = nz;
  applyWsView();
}
// Frame every node you own or can buy.
function wsFit() {
  const v = $('#ws-view'); if (!v) return;
  const pts = SKILLS.filter(sk => ['maxed', 'owned', 'available'].includes(nodeState(sk))).map(sk => SKILL_POS[sk.id]);
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const vw = v.offsetWidth, vh = v.offsetHeight;
  WS_VIEW.z = clamp(Math.min(vw / (x1 - x0 + 220), vh / (y1 - y0 + 220)), 0.3, 1);
  WS_VIEW.x = vw / 2 - (x0 + x1) / 2 * WS_VIEW.z;
  WS_VIEW.y = vh / 2 - (y0 + y1) / 2 * WS_VIEW.z;
  applyWsView();
}

function showWorkshop(sel = WS_SEL, fit = false) {
  WS_SEL = sel;
  const states = {};
  for (const sk of SKILLS) states[sk.id] = nodeState(sk);
  let paths = '', nodes = '', labels = '';
  // branch signposts
  BRANCHES.forEach(b => {
    const a = b.angle * Math.PI / 180;
    labels += `<div class="ws-branch" style="left:${Math.round(Math.cos(a) * 112)}px;top:${Math.round(Math.sin(a) * 112)}px;--c:${b.color}">${b.name.toUpperCase()}</div>`;
  });
  // connections
  for (const sk of SKILLS) {
    if (sk.id === 'root' || states[sk.id] === 'hidden') continue;
    const p = SKILL_POS[sk.id], lit = skillLevel(sk.id) > 0;
    for (const rid of skillReqs(sk)) {
      if (states[rid] === 'hidden') continue;
      const pp = SKILL_POS[rid], on = lit && skillLevel(rid) > 0;
      const cls = on ? 'lit' : states[sk.id] === 'fog' ? 'fog' : '';
      paths += `<line x1="${pp.x}" y1="${pp.y}" x2="${p.x}" y2="${p.y}" class="${cls}" ${on ? `style="stroke:${skillColor(sk)}"` : ''}/>`;
    }
  }
  // nodes
  for (const sk of SKILLS) {
    const st = states[sk.id];
    if (st === 'hidden') continue;
    const p = SKILL_POS[sk.id], l = skillLevel(sk.id), col = skillColor(sk);
    const big = sk.id === 'root' ? ' root' : sk.ring >= 6 ? ' capstone' : sk.bridge ? ' bridge' : '';
    if (st === 'fog') {
      nodes += `<div class="ws-node fog${big} ${sel === sk.id ? 'sel' : ''}" style="left:${p.x}px;top:${p.y}px;--c:${col}" data-act="ws-select" data-id="${sk.id}"><div class="ico">?</div></div>`;
      continue;
    }
    const cost = l < sk.max ? sk.cost[l] : null;
    const afford = cost !== null && META.stars >= cost;
    const pips = sk.max > 1 ? `<div class="lv">${'●'.repeat(l)}${'○'.repeat(sk.max - l)}</div>` : '';
    nodes += `<div class="ws-node ${st}${big} ${afford ? 'afford' : ''} ${sel === sk.id ? 'sel' : ''}" style="left:${p.x}px;top:${p.y}px;--c:${col}" data-act="ws-select" data-id="${sk.id}" ${tip(skillTip(sk))}>
      <div class="ico">${sk.icon}</div>${pips}<div class="nm">${sk.name}${cost !== null && sk.id !== 'root' ? `<i>★${cost}</i>` : ''}</div></div>`;
  }
  const real = SKILLS.filter(s => s.id !== 'root');
  const ownedN = real.filter(s => skillLevel(s.id) > 0).length;
  const spent = real.reduce((a, s) => a + s.cost.slice(0, skillLevel(s.id)).reduce((x, y) => x + y, 0), 0);

  showOverlay(`<div class="workshop">
    <div class="ws-head">
      <div><h1>SKILL TREE</h1><div class="sub">Permanent upgrades bought with ★ Stars. Every run earns Stars, win or lose.</div></div>
      <div class="wallet"><span class="wallet-amt">★ ${META.stars}</span><span class="wallet-sub">earned all-time: ★ ${META.stats.starsEarned}</span></div>
    </div>
    <div id="ws-view">
      <div id="ws-canvas">
        <svg class="ws-lines" width="${WS_HALF * 2}" height="${WS_HALF * 2}" viewBox="${-WS_HALF} ${-WS_HALF} ${WS_HALF * 2} ${WS_HALF * 2}" style="left:${-WS_HALF}px;top:${-WS_HALF}px">${paths}</svg>
        ${labels}${nodes}
      </div>
      <div class="ws-progress">Skills <b>${ownedN}</b> / ${real.length} · ★ spent <b>${spent}</b> · Relics in shop <b>${SHOP_RELICS.filter(relicUnlocked).length}</b>/${SHOP_RELICS.length} · Consumables <b>${consumablePool().length}</b>/${CONSUMABLES.length}</div>
      <div class="ws-help">drag to move · scroll to zoom</div>
      <div class="ws-zoom"><button class="btn tiny" data-act="ws-zoom" data-dir="in">＋</button><button class="btn tiny" data-act="ws-zoom" data-dir="out">－</button><button class="btn tiny" data-act="ws-zoom" data-dir="fit">⌂</button></div>
    </div>
    <div class="ws-detail" id="ws-detail"></div>
  </div>`, 'solid', true);
  if (fit) wsFit(); else applyWsView();
  renderWsDetail();
  CURRENT_REFRESH = () => showWorkshop();
  hint('tree');
}

function renderWsDetail() {
  const el = $('#ws-detail'); if (!el) return;
  const sk = SKILL_BY_ID[WS_SEL], st = nodeState(sk), l = skillLevel(sk.id), col = skillColor(sk);
  const foot = `<div class="ws-foot">
      <button class="btn big" data-act="back-title">◀ MAIN MENU</button>
      <button class="btn big primary" data-act="title-new">▶ NEW RUN</button>
      <button class="btn tiny ghost" data-act="ws-reset">reset all progress</button>
    </div>`;
  if (st === 'fog' || st === 'hidden') {
    el.innerHTML = `<div class="ws-ico" style="--c:${col}">?</div><h2>???</h2>
      <div class="ws-branch-name" style="color:${col}">${skillBranchName(sk)}</div>
      <p>Unlock a connected skill to reveal this one.</p>${foot}`;
    return;
  }
  const cost = l < sk.max ? sk.cost[l] : null;
  let action;
  if (st === 'maxed') action = `<div class="ws-status ok">${sk.id === 'root' ? 'OWNED' : 'MAXED'}</div>`;
  else action = `<button class="btn big primary ${META.stars >= cost ? '' : 'disabled'}" data-act="ws-buy" data-id="${sk.id}">${l > 0 ? 'UPGRADE' : 'UNLOCK'} · ★ ${cost}</button>
    ${META.stars < cost ? `<div class="ws-status">Need ★ ${cost - META.stars} more</div>` : ''}`;
  const reqs = skillReqs(sk).filter(r => r !== 'root').map(r => SKILL_BY_ID[r].name);
  el.innerHTML = `<div class="ws-ico" style="--c:${col}">${sk.icon}</div>
    <h2>${sk.name}</h2>
    <div class="ws-branch-name" style="color:${col}">${skillBranchName(sk)}</div>
    ${sk.max > 1 ? `<div class="ws-level">Level ${l} / ${sk.max}</div>` : ''}
    <p>${sk.desc}</p>
    ${reqs.length > 1 ? `<div class="ws-costs">Reached from <b>${reqs.join('</b> or <b>')}</b></div>` : ''}
    ${sk.max > 1 && l < sk.max ? `<div class="ws-costs">Costs: ${sk.cost.map((c, i) => `<span class="${i < l ? 'paid' : ''}">★${c}</span>`).join(' → ')}</div>` : ''}
    ${action}${foot}`;
}

/* =====================================================================
   COLLECTION (Balatro collection / StS compendium) + achievements + stats
   ===================================================================== */
let COL_TAB = 'relics';
function colItem(seen, icon, name, tipHtml, cls = '') {
  return seen
    ? `<div class="col-item ${cls}" ${tip(tipHtml)}><div class="ci-ico">${icon}</div><div class="ci-nm">${name}</div></div>`
    : `<div class="col-item unknown" ${tip(tipHtml)}><div class="ci-ico">?</div><div class="ci-nm">???</div></div>`;
}
function showCollection(tab = COL_TAB) {
  COL_TAB = tab;
  const sn = META.seen;
  const lockName = id => (SKILL_BY_ID[id] ? SKILL_BY_ID[id].name : id);
  let body = '', found = 0, total = 0;
  if (tab === 'relics') {
    total = SHOP_RELICS.length;
    body = ['common', 'uncommon', 'rare'].map(rar => `<div class="col-sub" style="color:${RARITY[rar].color}">${RARITY[rar].label.toUpperCase()}</div><div class="col-grid">` +
      SHOP_RELICS.filter(r => r.rarity === rar).map(r => { if (sn.r[r.id]) found++;
        return colItem(sn.r[r.id], r.icon, r.name, sn.r[r.id] ? `<b>${r.name}</b> <i>${RARITY[r.rarity].label}</i><br>${r.desc}` : (r.lock && !relicUnlocked(r) ? `Not in the Prize Counter yet.<br>Unlock: <b>${lockName(r.lock)}</b> (Skill Tree)` : 'Not found yet.'), 'r-' + r.rarity); }).join('') + '</div>').join('');
  } else if (tab === 'fusions') {
    total = FUSIONS.length;
    body = '<p class="muted small">Own both relics, then fuse them at the Prize Counter.</p><div class="col-list">' + FUSIONS.map(f => {
      const known = META.fusions[f.id]; if (known) found++;
      const a = RELIC_BY_ID[f.fusion[0]], b = RELIC_BY_ID[f.fusion[1]];
      const ing = x => (sn.r[x.id] ? `${x.icon} ${x.name}` : '❔ ???');
      return `<div class="col-row ${known ? '' : 'dim'}"><span class="cr-ico">${known ? f.icon : '⚗️'}</span><span class="cr-main"><b>${known ? f.name : '???'}</b><small>${ing(a)} + ${ing(b)}</small></span><span class="cr-desc">${known ? f.desc : ''}</span></div>`;
    }).join('') + '</div>';
  } else if (tab === 'cons') {
    total = CONSUMABLES.length;
    body = '<div class="col-grid">' + CONSUMABLES.map(c => { if (sn.c[c.id]) found++;
      return colItem(sn.c[c.id], c.icon, c.name, sn.c[c.id] ? `<b>${c.name}</b><br>${c.desc}` : (c.lock && !consumablePool().includes(c) ? `Unlock: <b>${lockName(c.lock)}</b> (Skill Tree)` : 'Not found yet.')); }).join('') + '</div>';
  } else if (tab === 'buffs') {
    total = BUFFS.length;
    body = ['normal', 'major'].map(k => `<div class="col-sub">${k === 'major' ? '★ MAJOR (boss rewards)' : 'NORMAL'}</div><div class="col-grid">` +
      BUFFS.filter(b => !!b.major === (k === 'major')).map(b => { if (sn.b[b.id]) found++;
        return colItem(sn.b[b.id], b.icon, b.name, sn.b[b.id] ? `<b>${b.name}</b><br>${b.desc}` : 'Not offered yet.'); }).join('') + '</div>').join('');
  } else if (tab === 'moles') {
    const list = Object.keys(MOLES);
    total = list.length;
    body = '<div class="col-grid moles">' + list.map(t => { const seen = t === 'common' || sn.m[t] || (t === 'king' && META.stats.wins > 0); if (seen) found++;
      return seen ? `<div class="col-item" ${tip(moleTip(t))}><div class="ci-ico">${miniMole(t)}</div><div class="ci-nm">${MOLES[t].name}</div></div>`
        : `<div class="col-item unknown" ${tip('Not discovered yet.')}><div class="ci-ico">${miniMole(t, 'silhouette')}</div><div class="ci-nm">???</div></div>`; }).join('') + '</div>';
  } else if (tab === 'ach') {
    total = ACHIEVEMENTS.length;
    body = '<div class="col-list">' + ACHIEVEMENTS.map(a => { const got = META.ach[a.id]; if (got) found++;
      return `<div class="col-row ${got ? 'got' : 'dim'}"><span class="cr-ico">${got ? a.icon : '🔒'}</span><span class="cr-main"><b>${a.name}</b><small>${a.desc}</small></span><span class="cr-stars">${got ? '✔ ' : ''}+${a.stars} ★</span></div>`; }).join('') + '</div>';
  } else {
    const st = META.stats;
    const rows = [['Runs', st.runs], ['Wins', st.wins], ['Furthest match', st.bestMatch || '-'], ['Highest Heat unlocked', META.maxHeat || 0],
      ['Best run score', fmt(st.bestScore)], ['Best round', fmt(st.bestRound || 0)], ['Best combo', st.bestCombo || 0], ['Moles whacked', fmt(st.kills || 0)],
      ['Golden Moles whacked', st.goldenKills || 0], ['Bounties completed', st.bounties || 0], ['Events visited', st.events || 0], ['Fusions made', st.fusionsMade || 0],
      ['Stars earned', st.starsEarned], ['Achievements', `${Object.keys(META.ach).length} / ${ACHIEVEMENTS.length}`]];
    const hist = (META.history || []).map(h => `<div class="hist-row ${h.won ? 'won' : ''}"><span>${h.won ? '🏆' : '💀'} ${HAMMERS[h.hammer] ? HAMMERS[h.hammer].name : h.hammer}${h.heat ? ' · 🔥' + h.heat : ''}</span><span>match ${h.match}</span><span>${fmt(h.score)}</span><span>+${h.stars} ★</span></div>`).join('') || '<div class="muted small">No runs yet.</div>';
    body = `<div class="stats-wrap"><div class="stats-grid">${rows.map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="hist"><div class="col-sub">RECENT RUNS</div>${hist}</div></div>`;
  }
  const tabs = [['relics', '🏺 Relics'], ['fusions', '⚗️ Fusions'], ['cons', '🧪 Consumables'], ['buffs', '✨ Buffs'], ['moles', '🐹 Moles'], ['ach', '🏆 Achievements'], ['stats', '📊 Stats']]
    .map(([id, nm]) => `<button class="btn tiny tab ${id === tab ? 'on' : ''}" data-act="col-tab" data-tab="${id}">${nm}</button>`).join('');
  showOverlay(`<div class="collection">
    <div class="screen-head"><h1>COLLECTION</h1>${tab !== 'stats' ? `<p>Found <b>${found}</b> / ${total}</p>` : '<p>Lifetime stats</p>'}</div>
    <div class="col-tabs">${tabs}</div>
    <div class="col-body">${body}</div>
    <div class="btn-row"><button class="btn big" data-act="back-title">◀ MAIN MENU</button></div>
  </div>`, 'solid', true);
  CURRENT_REFRESH = () => showCollection();
}

function resumeRun() {
  const r = peekRunSave();
  if (!r || !HAMMERS[r.hammer]) { clearRunSave(); showTitle(); return; }
  RUN = r; R = null; PAUSED = false;
  RNG_STATE = RNG_COMMIT; // same generator state as at the checkpoint: a reload can't reroll anything
  refreshStats();
  SFX.music('game');
  if (r.screen === 'shop' && RUN.shop) renderShop(true);
  else if (r.screen === 'buff' && RUN.buffOffer) showBuffSelect();
  else if (r.screen === 'event' && RUN.event) showEvent();
  else showMatchIntro();
}

/* =====================================================================
   PAUSE
   ===================================================================== */
function showPause() {
  showOverlay(`<div class="panel pause">
    <h1>PAUSED</h1>
    <p>${areaName()} · Match ${RUN.matchIdx + 1} · Round ${RUN.roundIdx + 1}/${RUN.S.rounds}</p>
    <div class="btn-col">
      <button class="btn big primary" data-act="resume">RESUME (Esc)</button>
      ${volumeControl()}
      <button class="btn big" data-act="pause-mute">${META.muted ? '🔇 SOUND OFF' : '🔊 SOUND ON'}</button>
      <button class="btn big danger" data-act="abandon">ABANDON RUN</button>
    </div>
    <div class="pause-help">Whack: click, or Q W E / A S D / Z X C, or the numpad · Consumables: 1-${RUN.S.consSlots} · Mute: M</div>
  </div>`, 'dim');
}

/* =====================================================================
   ACTIONS (all overlay buttons route through here)
   ===================================================================== */
const ACTIONS = {
  'title-new': (d, el) => {
    if (el && el.closest('.title-screen') && peekRunSave() && !el.dataset.armed) {
      el.dataset.armed = '1'; el.innerHTML = '⚠ ABANDON SAVED RUN?<small>click again to start a new run</small>'; return;
    }
    showHammerSelect();
  },
  'title-continue': () => resumeRun(),
  'title-collection': () => showCollection('relics'),
  'title-settings': () => showSettings(),
  'col-tab': d => showCollection(d.tab),
  'set-toggle': d => { META[d.key] = META[d.key] === false; saveMeta(); SCENE.setAnimated(META.roomfx !== false); if (PAUSED) showPause(); else if (CURRENT_REFRESH) CURRENT_REFRESH(); },
  'challenges': () => showChallenges(),
  'start-challenge': d => { const c = CHALLENGES.find(x => x.id === d.id); if (!c || !challengesUnlocked()) { SFX.error(); return; } newRun(c.hammer, 0, c.id); },
  'tips-reset': () => { META.hints = {}; META.tips = true; saveMeta(); toast('💡 Coach tips will show again.'); if (CURRENT_REFRESH) CURRENT_REFRESH(); else if (PAUSED) showPause(); },
  'heat': d => { SEL_HEAT = clamp(SEL_HEAT + +d.d, 0, META.maxHeat || 0); showHammerSelect(); },
  'fuse': d => fuseRelics(d.id),
  'ev-opt': d => {
    const e = RUN.event, ev = EVENTS.find(x => x.id === e.id), o = ev.options[+d.i];
    if (!o || e.done) return;
    if (o.leave) { e.done = true; e.log.push('You move on.'); showEvent(); return; }
    const { cost, why } = eventOptionState(o, e);
    if (why) { SFX.error(); return; }
    RUN.tickets -= cost;
    e.log.push(o.run(e.data));
    e.tries++;
    if (!ev.repeat || e.tries >= ev.repeat) e.done = true;
    refreshStats(); SFX.buy(); checkAchievements(); showEvent();
  },
  'ev-continue': () => { RUN.event = null; nextMatch(); },
  'title-workshop': () => showWorkshop('root', true),
  'title-howto': () => showHowTo(),
  'back-title': () => showTitle(),
  'pick-hammer': d => { if (!hammerUnlocked(d.id)) { SFX.error(); return; } META.lastHeat = SEL_HEAT; newRun(d.id, SEL_HEAT); },
  'start-round': () => startRound(),

  'to-shop': () => { payTickets(R.payout.total); RUN.roundIdx++; openShop('round'); },
  'early-clear': () => {
    const early = (RUN.S.rounds - 1 - RUN.roundIdx) * TUNING.earlyClearPerRound;
    payTickets(R.payout.total + early); matchEnd(true, true);
  },
  'results-continue': () => { payTickets(R.payout.total); matchEnd(RUN.matchScore >= RUN.target); },
  'to-buff': () => startBuffPick(),
  'to-victory': () => showVictory(),
  'pick-buff': d => takeBuff(d.id),
  'skip-buff': () => { RUN.tickets += TUNING.buffSkipTickets; afterBuff(); },
  'buff-reroll': () => {
    if (RUN.buffRerolls <= 0) return;
    RUN.buffRerolls--; RUN.buffOffer = rollBuffs(!!RUN.buffMajor, RUN.S.buffChoices); SFX.buy(); showBuffSelect();
  },
  'victory-endless': () => { RUN.endless = true; startBuffPick(); },
  'victory-cashout': () => gameOver(),

  'buy-relic': d => {
    const it = RUN.shop.relics[+d.i]; if (!it || it.sold) return;
    const def = RELIC_BY_ID[it.id], pr = relicPrice(def);
    if (RUN.tickets < pr || RUN.relics.length >= RUN.S.relicSlots) { SFX.error(); return; }
    RUN.tickets -= pr; addRelic(it.id); it.sold = true; SFX.buy(); renderShop();
  },
  'buy-cons': d => {
    const it = RUN.shop.cons[+d.i]; if (!it || it.sold) return;
    const c = CONS_BY_ID[it.id], pr = consPrice(c);
    if (RUN.tickets < pr || RUN.consumables.length >= RUN.S.consSlots) { SFX.error(); return; }
    if (RUN.shop.freeCons > 0) RUN.shop.freeCons--;
    RUN.tickets -= pr; RUN.consumables.push(it.id); it.sold = true; SFX.buy(); renderShop();
  },
  'buy-capsule': () => {
    const pr = capsulePrice();
    if (RUN.tickets < pr || RUN.relics.length >= RUN.S.relicSlots) { SFX.error(); return; }
    const id = rollRelic(capsuleWeights()); if (!id) { SFX.error(); return; }
    RUN.tickets -= pr; RUN.shop.capsules++; addRelic(id);
    const def = RELIC_BY_ID[id];
    SFX.unlock(); renderShop();
    toast(`<div class="toast-cap">CAPSULE!</div><div class="toast-big">${def.icon}</div><b style="color:${RARITY[def.rarity].color}">${def.name}</b><br><small>${RARITY[def.rarity].label} relic</small>`, 'capsule-toast');
  },
  'reroll': () => {
    const c = rerollCost();
    if (RUN.tickets < c) { SFX.error(); return; }
    if (RUN.shop.freeLeft > 0) RUN.shop.freeLeft--; else { RUN.tickets -= c; RUN.shop.rerolls++; }
    RUN.shop.relics = rollShopRelics(RUN.S.shopRelics);
    RUN.shop.cons = rollShopCons(RUN.S.shopCons);
    SFX.buy(); renderShop();
  },
  'sell-relic': d => {
    const r = RUN.relics[+d.i]; if (!r) return;
    RUN.tickets += sellValue(RELIC_BY_ID[r.id]);
    RUN.relics.splice(+d.i, 1); refreshStats(); SFX.sell();
    if (RUN.S.spareParts) { const c = giveRandomConsumable(); if (c) toast(`🔩 Spare Parts: got a <b>${c.icon} ${c.name}</b>`); }
    renderShop();
  },
  'sell-cons': d => { if (!RUN.consumables[+d.i]) return; RUN.consumables.splice(+d.i, 1); RUN.tickets += 1; SFX.sell(); renderShop(); },
  'use-cons': d => {
    const id = RUN.consumables[+d.i];
    const res = useConsumable(+d.i);
    if (id === 'scratch' && res) toast(`<div class="toast-big">🎫</div>Scratch Card: <b>+${res} 🎟</b>`);
    renderShop();
  },
  'shop-next': () => {
    if (RUN.shopCtx === 'round') { startRound(); return; }
    // after a match: sometimes a "?" event before the next one (never twice in a row)
    if (!RUN.eventLast && rng() < EVENT_CHANCE) { RUN.eventLast = true; startEvent(); return; }
    RUN.eventLast = false; nextMatch();
  },

  'ws-select': d => {
    WS_SEL = d.id;
    $$('.ws-node.sel').forEach(n => n.classList.remove('sel'));
    const n = $(`.ws-node[data-id="${d.id}"]`); if (n) n.classList.add('sel');
    renderWsDetail();
  },
  'ws-zoom': d => {
    const v = $('#ws-view'); if (!v) return;
    if (d.dir === 'fit') wsFit(); else wsZoomAt(v.offsetWidth / 2, v.offsetHeight / 2, d.dir === 'in' ? 1.25 : 0.8);
  },
  'ws-buy': d => {
    const sk = SKILL_BY_ID[d.id], l = skillLevel(sk.id);
    if (!canBuySkill(sk) || l >= sk.max) return;
    const cost = sk.cost[l];
    if (META.stars < cost) { SFX.error(); return; }
    META.stars -= cost; META.skills[sk.id] = l + 1; saveMeta(); SFX.unlock();
    showWorkshop(sk.id);
    checkAchievements();
  },
  'ws-reset': (d, el) => {
    if (!el.dataset.armed) { el.dataset.armed = '1'; el.textContent = 'click again to wipe all progress'; return; }
    META = defaultMeta(); clearRunSave(); SFX.lose(); showWorkshop('root', true);
  },

  'resume': () => resumeGame(),
  'pause-mute': () => { toggleMute(); showPause(); },
  'abandon': () => { R.running = false; PAUSED = false; RUN.lastFail = null; gameOver(); },
};

/* =====================================================================
   TOOLTIPS, DEV PANEL, INIT
   ===================================================================== */
let TIP_EL = null;
function hideTip() { const t = $('#tooltip'); if (t) t.style.display = 'none'; TIP_EL = null; }
function initTooltips() {
  document.addEventListener('mouseover', e => {
    const t = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (t === TIP_EL) return;
    if (!t) { hideTip(); return; }
    TIP_EL = t;
    const tipEl = $('#tooltip');
    tipEl.innerHTML = t.dataset.tip;
    tipEl.style.display = 'block';
    const r = t.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    let x = r.right + 10, y = r.top;
    if (x + tw > innerWidth - 8) x = r.left - tw - 10;
    if (x < 8) x = 8;
    if (y + th > innerHeight - 8) y = innerHeight - th - 8;
    tipEl.style.left = x + 'px'; tipEl.style.top = Math.max(8, y) + 'px';
  });
}

function toggleDev() {
  const d = $('#dev-panel');
  d.classList.toggle('hidden');
  if (!d.classList.contains('hidden')) renderDev();
}
function renderDev() {
  $('#dev-panel').innerHTML = `<b>DEV PANEL</b> <small>(\` to close)</small>
    <button data-dev="stars">+50 ★</button><button data-dev="tix">+25 🎟</button>
    <button data-dev="score">+500 round score</button><button data-dev="end">End round now</button>
    <button data-dev="moles">Discover all moles</button><button data-dev="relic">Random relic</button>
    <button data-dev="cons">Random consumable</button><button data-dev="buff">Random buff</button>
    <button data-dev="skills">Max Skill Tree</button><button data-dev="reset">Reset save</button>
    <button data-dev="heat">Unlock all Heat</button><button data-dev="bounty">Complete bounty</button>
    <button data-dev="fuse">Give a fusion pair</button><button data-dev="event">Event now (from shop)</button>
    <b style="margin-top:6px">BALANCE SIM</b> <small>(ends the current run)</small>
    <button data-dev="sim-casual-none">casual · empty tree</button>
    <button data-dev="sim-good-none">good · empty tree</button>
    <button data-dev="sim-good-none-noshop">good · empty tree · never shops</button>
    <button data-dev="sim-good-early">good · early tree</button>
    <button data-dev="sim-good-half">good · half tree</button>
    <button data-dev="sim-good-full">good · full tree</button>
    <button data-dev="sim-expert-none">expert · empty tree</button>
    <button data-dev="sim-pro-none">pro (fast keyboard) · empty tree</button>
    <small>5 runs each, ~10-30s, the page freezes meanwhile</small>`;
}
function initDev() {
  $('#dev-panel').addEventListener('click', e => {
    const b = e.target.closest('[data-dev]'); if (!b) return;
    const a = b.dataset.dev;
    if (a === 'stars') { META.stars += 50; saveMeta(); }
    if (a === 'heat') { META.maxHeat = HEAT.length; saveMeta(); }
    if (a === 'event' && RUN && RUN.shop && !(R && !R.ended)) { startEvent(); return; }
    if (a === 'skills') { SKILLS.forEach(s => { META.skills[s.id] = s.max; }); saveMeta(); }
    if (a === 'reset') { META = defaultMeta(); save.clear(); RUN_SNAPSHOT = null; showTitle(); return; }
    if (a.startsWith('sim-')) {
      b.textContent = 'running…';
      setTimeout(() => { RUN = null; R = null; const [, prof, preset, mode] = a.split('-'); const res = runBalanceSim(prof, 5, 'classic', preset, 0, mode !== 'noshop'); renderDev(); showSimResults(res); }, 30);
      return;
    }
    if (RUN) {
      if (a === 'tix') RUN.tickets += 25;
      if (a === 'score' && R && R.running) R.score += 500;
      if (a === 'end' && R && R.running) R.stamina = 0;
      if (a === 'moles') { DISCOVERY_ORDER.forEach(unlockMole); RUN.discovery = 1; }
      if (a === 'relic' && RUN.relics.length < RUN.S.relicSlots) { const id = rollRelic([1, 1, 1]); if (id) addRelic(id); }
      if (a === 'cons') giveRandomConsumable();
      if (a === 'bounty' && RUN.bounty && !RUN.bounty.done) completeBounty();
      if (a === 'fuse') { const f = pick(FUSIONS); f.fusion.forEach(id => { if (!has(id)) addRelic(id); }); }
      if (a === 'buff') { const b = pick(BUFFS.filter(x => x.stack || !RUN.buffs.includes(x.id))); RUN.buffs.push(b.id); if (b.onTake) b.onTake(); refreshStats(); toast(`${b.icon} ${b.name}`); }
      refreshStats();
      if (R && !R.ended) renderHUDStatic();
    }
    if (CURRENT_REFRESH && !(R && !R.ended)) CURRENT_REFRESH();
  });
}

function initOverlayClicks() {
  $('#overlay').addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    if (performance.now() < OVERLAY_LOCK || performance.now() < WS_DRAG.until) return;
    if (a.classList.contains('disabled')) { SFX.error(); return; }
    const fn = ACTIONS[a.dataset.act];
    if (fn) { SFX.click(); fn(a.dataset, a); }
  });
  $('#mute-btn').addEventListener('click', toggleMute);
  // volume slider (title screen + pause menu)
  $('#overlay').addEventListener('input', e => {
    const k = e.target.dataset && e.target.dataset.vol; if (!k) return;
    const v = +e.target.value / 100;
    if (k === 'music') { META.musicVol = v; SFX.setMusicVolume(v); } else { META.volume = v; SFX.setVolume(v); }
    if (META.muted && v > 0) toggleMute();
    const lbl = $(`[data-vol-label="${k}"]`); if (lbl) lbl.textContent = e.target.value + '%';
  });
  $('#overlay').addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.vol; if (!k) return;
    saveMeta();
    if (k === 'sfx') SFX.hit(); // preview the most common sound at the new level
  });
  // Skill Tree: drag to pan, wheel to zoom
  $('#overlay').addEventListener('mousedown', e => {
    const v = e.target.closest('#ws-view');
    if (!v || e.button !== 0 || e.target.closest('.ws-zoom')) return;
    Object.assign(WS_DRAG, { on: true, sx: e.clientX, sy: e.clientY, ox: WS_VIEW.x, oy: WS_VIEW.y, moved: false });
    e.preventDefault();
  });
  document.addEventListener('mousemove', e => {
    if (!WS_DRAG.on) return;
    const dx = (e.clientX - WS_DRAG.sx) / SCALE, dy = (e.clientY - WS_DRAG.sy) / SCALE;
    if (!WS_DRAG.moved && Math.abs(dx) + Math.abs(dy) > 5) { WS_DRAG.moved = true; const v = $('#ws-view'); if (v) v.classList.add('dragging'); hideTip(); }
    if (WS_DRAG.moved) { WS_VIEW.x = WS_DRAG.ox + dx; WS_VIEW.y = WS_DRAG.oy + dy; applyWsView(); }
  });
  document.addEventListener('mouseup', () => {
    if (!WS_DRAG.on) return;
    WS_DRAG.on = false;
    const v = $('#ws-view'); if (v) v.classList.remove('dragging');
    if (WS_DRAG.moved) WS_DRAG.until = performance.now() + 60; // swallow the click that ends a drag
  });
  $('#overlay').addEventListener('wheel', e => {
    const v = e.target.closest('#ws-view'); if (!v) return;
    e.preventDefault();
    const r = v.getBoundingClientRect();
    wsZoomAt((e.clientX - r.left) / SCALE, (e.clientY - r.top) / SCALE, e.deltaY < 0 ? 1.12 : 1 / 1.12);
  }, { passive: false });
}

function init() {
  SCENE.build();
  SCENE.setAnimated(META.roomfx !== false);
  // the marquee changes size once the web font arrives: re-place its bulbs
  if (document.fonts) document.fonts.ready.then(() => { const m = $('.marquee'); if (m) SCENE.bulbRing(m, 26, 9); });
  fit();
  initInput();
  initOverlayClicks();
  initTooltips();
  initDev();
  $('#mute-btn').textContent = META.muted ? '🔇' : '🔊';
  SFX.preload();
  requestAnimationFrame(loop);
  showTitle();
}
init();

/* =====================================================================
   PROTOTYPE LAB THUMBNAIL (assets/lab-capture.js, only with ?capture)
   Saving is off in capture mode, so this never touches a real save.
   The shot: a round in full swing in the High-Score Hall.
   ===================================================================== */
window.labCapture = {
  async prepare() {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    if (document.fonts) await document.fonts.ready;
    fit();                                   // the lab bar is hidden for the shot
    SFX.setMuted(true); SFX.music(null);
    META.tips = false;
    RNG_STATE = 20261211;                    // same shot every time
    newRun('classic');
    ['speedy', 'golden', 'hardhat', 'snack', 'bomb'].forEach(unlockMole);
    ['double_down', 'clover', 'water_bottle', 'warm_up'].forEach(addRelic);
    RUN.buffs.push('combo_theory', 'heavy_head');
    RUN.matchIdx = 3; RUN.target = matchTarget(3); RUN.boss = null;
    RUN.roundIdx = 1; RUN.matchScore = 1240; RUN.roundScores = [1240]; RUN.tickets = 23; RUN.discovery = 0.62;
    RUN.bounty = { id: 'combo', goal: 38, prog: 31, done: false, failed: false, reward: { type: 'relic', rarity: 'uncommon' } };
    refreshStats();
    startRound();
    await wait(1600);                        // past the READY / WHACK! banners
    R.running = false;                       // freeze the round for the picture
    R.score = 1385; R.combo = 31; R.bestCombo = 31; R.whacks = 29; R.stamina = 34;
    [['golden', 1], ['hardhat', 3], ['speedy', 5], ['common', 7]].forEach(([t, i]) => spawnMole(t, R.holes[i]));
    renderHUDStatic(); updateHUD();
    const p = holeStagePos(R.holes[5]);
    showHammer(); placeHammer(p.x + 26, p.y - 34);
    await wait(400);                         // moles finish popping up
  },
};
