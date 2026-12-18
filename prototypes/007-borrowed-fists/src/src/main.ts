import './style.css';
import { Sfx, type SoundName } from './audio/audio';
import { DISTRICTS } from './data/campaign';
import { simHash } from './data/hash';
import { LEVELS, levelById } from './data/levels';
import { MOVES } from './data/moves';
import type { TechId } from './data/techniques';
import { HZ } from './data/tuning';
import type { EnemyId, Level } from './data/types';
import { storyFor } from './data/story';
import { HINTS } from './data/hints';
import { MEDALS } from './data/medals';
import { DEFAULT_THEME, THEMES, isThemeId, themeName, type ThemeId } from './data/themes';
import { AtlasTheme } from './render/atlas';
import { Renderer, type ViewOpts } from './render/draw';
import { SixTheme } from './render/six';
import type { Theme } from './render/theme';
import { IN, Sim, replay, rleDecode, rleEncode, type SimOpts } from './sim/sim';
import type { OrderTok, SimEvent } from './sim/types';
import { HINT_AFTER, addDeeds, activeTech, checkUnlocks, districtOpen, hasGold, levelOpen, levelsOf, masterTime } from './ui/progress';
import { hideAll, setUiSound, showBoostPick, showDead, showDistrictIntro, showEnemyIntro, showGauntletMenu, showGauntletOver, showPause, showResults, showEnding, showSelect, showStory, showTechniques, showTitle, wipe } from './ui/screens';
import { ENEMIES } from './data/enemies';
import { ENEMY_INTRO } from './data/intro';
import { ACTIONS, actionOfKey, keyName, keysOf, moveFocus, noteKey, pollPad, promptKey, rebind, resetKeys, usingPad, bindings, type Action, type PadFrame } from './ui/input';
import { clearRoom, endRun, gauntletOpen, makeLap, newRun, roomId, runOpts, takeBoost, type GauntletRun } from './ui/gauntlet';
import type { BoostId } from './data/boosts';
import { SAVE_ENABLED, clearAll, commit, logAttempt, markSeen, medalFor, save, type StageRec } from './ui/save';

type Mode = 'title' | 'select' | 'techniques' | 'play' | 'pause' | 'results' | 'dead' | 'frozen' | 'story' | 'gmenu' | 'pick' | 'gover';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const stage = document.getElementById('stage') as HTMLElement;
const CAPTURING = new URLSearchParams(location.search).has('capture');
/** Until a theme has loaded the six-colour look is shown with drawn silhouettes (no files needed). */
const renderer = new Renderer(canvas, new SixTheme(null));
const sfx = new Sfx();
sfx.enabled = save.settings.sound; sfx.musicOn = save.settings.music && !location.search.includes('capture');
setUiSound(n => sfx.play(n, { gain: 0.8 }));
/** ?speed=0.2 runs the fight in slow motion (a testing aid; the 80% assist is separate). */
const SPEED = Math.min(1, Math.max(0.05, Number(new URLSearchParams(location.search).get('speed')) || 1));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------------------- art themes
const themeCache = new Map<ThemeId, Promise<Theme>>();
function loadTheme(id: ThemeId): Promise<Theme> {
  let p = themeCache.get(id);
  if (!p) { p = id === 'six' ? SixTheme.load() : AtlasTheme.load(id); themeCache.set(id, p); p.catch(() => themeCache.delete(id)); }
  return p;
}
/** The theme on screen (the placeholder before any load counts as six). */
let themeNow: ThemeId = DEFAULT_THEME;
let themeSeq = 0;
const urlTheme = new URLSearchParams(location.search).get('theme');
const optTheme = document.getElementById('opt-theme') as HTMLSelectElement;
const themeMsg = document.getElementById('theme-msg') as HTMLElement;
for (const t of THEMES) { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; optTheme.appendChild(o); }
optTheme.value = themeNow; stage.dataset.theme = themeNow;

/** Switch the look without touching the room. While loading the old theme stays; a failure keeps it and says so. The last request wins. */
async function applyTheme(id: ThemeId, persist: boolean): Promise<boolean> {
  const my = ++themeSeq;
  themeMsg.textContent = id === themeNow ? '' : `Loading ${themeName(id)}…`;
  try {
    const t = await loadTheme(id);
    if (my !== themeSeq) return false;
    renderer.setTheme(t); themeNow = id; stage.dataset.theme = id; optTheme.value = id; themeMsg.textContent = '';
    if (persist) { save.settings.theme = id; commit(); }
    return true;
  } catch (err) {
    if (my !== themeSeq) return false;
    console.warn(`theme ${id} unavailable:`, err);
    optTheme.value = themeNow;
    themeMsg.textContent = `Could not load ${themeName(id)}. Still showing ${themeName(themeNow)}.`;
    return false;
  }
}
/** ?capture always uses six; ?theme=<id> overrides the saved choice for this page load only. */
const bootTheme: ThemeId = CAPTURING ? DEFAULT_THEME : isThemeId(urlTheme) ? urlTheme : save.settings.theme;
const themeReady = applyTheme(bootTheme, false).then(ok => (ok || bootTheme === DEFAULT_THEME ? ok : applyTheme(DEFAULT_THEME, false)));

let mode: Mode = 'title';
let level: Level = LEVELS[0];
let sim = new Sim(level);
let acc = 0;
let last = performance.now();
let endAt = 0; // real-time seconds until the results/dead panel appears
let clock = 0;
let attemptLogged = true;
let settingsPaused = false;
let deedsDone = true;
let attemptTech: TechId[] = [];
let ghost: Ghost | null = null;
let unlockedNow: TechId[] = [];
/** Real-time second until which the "why was that blocked" line is shown. */
let blockHint = 0;
/** Real-time second until which the picture is held after a kill (a trailer-style hit-stop; the sim just is not stepped). */
let hitStopUntil = 0;
/** The current room belongs to a Gauntlet run. */
let gRun: GauntletRun | null = null;
/** Assists were on when this attempt began. */
let attemptAssist = false;
/** The stage whose next attempts show the hint markers (until two kills are made). */
let hintFor: string | null = null;
const assistOn = (): boolean => { const a = save.settings.assist; return a.hearts || a.slow || a.gates; };
const speedNow = (): number => SPEED * (save.settings.assist.slow ? 0.8 : 1);
/** Smoothed cost of drawing one frame (milliseconds), shown under ?debug. */
let frameMs = 0;

// ---------------------------------------------------------------------------- ghosts
interface Ghost { sim: Sim; inputs: number[]; i: number; time: number }
interface GhostSrc { rle: number[]; tech: TechId[]; time: number }
const checked = new Map<string, boolean>();

/** The recording a ghost may replay: the saved best if it was made on this room and tuning (an old save without a hash is replayed once to prove it), else the newest matching spare. */
function ghostSource(l: Level): GhostSrc | null {
  const rec = save.stages[l.id];
  if (!rec || rec.assistOnly) return null;
  const h = simHash(l);
  if (rec.hash === undefined) {
    // saved before ghosts existed: trust it only if replaying it still wins in the same time
    const ok = checked.get(l.id) ?? (() => { const r = replay(l, rleDecode(rec.rle), rec.tech ?? []); return r.status === 'won' && Math.abs(r.time - rec.best) < 0.02; })();
    checked.set(l.id, ok);
    if (ok) { rec.hash = h; commit(); } else rec.hash = 'stale';
  }
  const best: GhostSrc[] = [];
  if (rec.hash === h) best.push({ rle: rec.rle, tech: rec.tech ?? [], time: rec.best });
  if (rec.alt && rec.alt.hash === h) best.push({ rle: rec.alt.rle, tech: rec.alt.tech, time: rec.alt.time });
  best.sort((a, b) => a.time - b.time);
  return best[0] ?? null;
}
const ghostIds = (): Set<string> => new Set(LEVELS.filter(l => ghostSource(l)).map(l => l.id));

function makeGhost(l: Level): Ghost | null {
  if (!save.settings.ghost) return null;
  const src = ghostSource(l);
  if (!src) return null;
  const inputs = rleDecode(src.rle);
  let z = 0; while (z < inputs.length && inputs[z] === 0) z++; // the room waits for the first key: line the timers up
  const gs = new Sim(l, src.tech);
  for (let i = 0; i < z; i++) gs.step(0);
  gs.events.length = 0;
  return { sim: gs, inputs, i: z, time: src.time };
}

const toks = (order: OrderTok[]): string[] => order.map(o => `${o.k}:${o.id}`);

// ---------------------------------------------------------------------------- input
const held = new Set<string>();
/** A tap shorter than a few frames still moves you a little: keys count as held for at least this long. */
const holdUntil = new Map<string, number>();
const MIN_HOLD_MS = 60;
/** Slow-motion testing only (?speed<1): a direction key toggles walking, so a driver without key-hold can play. */
let sticky = 0;
let latch = 0;
/** Gamepad directions held this frame (the stick and the d-pad): they join the same mask as the keys. */
let padL = false, padR = false;
const SEEN_BY_ACTION: Partial<Record<Action, string>> = { left: 'move', right: 'move', jump: 'jump', hit: 'hit', burn: 'burn', swap: 'swap' };
const MASK_OF: Partial<Record<Action, number>> = { jump: IN.JUMP, hit: IN.HIT, burn: IN.BURN, swap: IN.SWAP };

function currentMask(): number {
  let m = latch;
  const now = performance.now();
  const down = (a: Action) => keysOf(a).some(k => held.has(k) || (holdUntil.get(k) ?? 0) > now);
  if (down('left') || padL) m |= IN.L;
  if (down('right') || padR) m |= IN.R;
  if (SPEED < 1) { if (sticky < 0) m |= IN.L; if (sticky > 0) m |= IN.R; }
  latch = 0;
  return m;
}

/** A press of an action in play, from a key or the pad: it goes into the same one-step latch the sim's input buffer reads. */
function pressAction(act: Action): void {
  const bit = MASK_OF[act];
  if (bit) latch |= bit;
  const sk = SEEN_BY_ACTION[act]; if (sk && markSeen(sk)) commit();
}

addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  sfx.unlock(); noteKey();
  const code = e.code;
  const act = actionOfKey(code);
  if (mode !== 'play' && !rebinding) {
    // arrow keys move between buttons on every screen (Tab works too); Enter or Space presses
    const dir = code === 'ArrowLeft' ? [-1, 0] : code === 'ArrowRight' ? [1, 0] : code === 'ArrowUp' ? [0, -1] : code === 'ArrowDown' ? [0, 1] : null;
    if (dir && mode !== 'story' && document.querySelector('#ui .screen:not([hidden])')) { e.preventDefault(); navAt = performance.now(); moveFocus(menuRoot(), dir[0], dir[1], []); return; }
    if (code === 'Tab') navAt = performance.now();
  }
  if (mode === 'play') {
    if (act || code === 'Escape') e.preventDefault();
    if (e.repeat) return;
    if (act === 'restart') { restart(); return; }
    if (code === 'Escape') { pause(); return; }
    if (act) {
      if (SPEED < 1 && (act === 'left' || act === 'right')) { const d = act === 'left' ? -1 : 1; sticky = sticky === d ? 0 : d; }
      held.add(code); holdUntil.set(code, performance.now() + MIN_HOLD_MS / speedNow());
      pressAction(act);
    }
    return;
  }
  if (mode === 'techniques') { if (code === 'Escape') { e.preventDefault(); toSelect(); } return; }
  if (mode === 'pause') { if (code === 'Escape') { e.preventDefault(); resume(); } else if (act === 'restart') { e.preventDefault(); restart(); } return; }
  if (mode === 'results' || mode === 'dead') {
    if (act === 'restart') { e.preventDefault(); startRoom(level.id, true); }
    else if (code === 'KeyN' && mode === 'results') { const n = nextLevel(); if (n) { e.preventDefault(); startRoom(n.id); } }
    else if (code === 'Escape') { e.preventDefault(); leaveResults(); }
    return;
  }
  if (mode === 'gmenu' || mode === 'gover') { if (code === 'Escape') { e.preventDefault(); toSelect(); } return; }
});
addEventListener('keyup', (e) => { held.delete(e.code); });
addEventListener('blur', () => { held.clear(); if (mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && mode === 'play') pause(); });

/** The on-screen line under the game: the current bindings, or the pad's buttons. */
function refreshKeysLine(): void {
  const line = document.getElementById('keys-line');
  if (!line) return;
  const k = (a: Action) => promptKey(a);
  line.textContent = usingPad()
    ? 'Stick or d-pad move · A jump · X hit · B burn · Y swap · Back restart · Start pause'
    : `${k('left')} / ${k('right')} move · ${k('jump')} jump · ${k('hit')} hit · ${k('burn')} burn · ${k('swap')} swap · ${k('restart')} restart · Esc pause`;
}

/** Menus with a gamepad: d-pad or stick moves between buttons, A presses, B goes back (Esc), Start resumes. */
function menuRoot(): ParentNode {
  const open = [...document.querySelectorAll<HTMLElement>('#ui .screen')].filter(x => !x.hidden);
  return open[open.length - 1] ?? document;
}
/** The last time the player moved through a menu (keys or pad): a focus change they did not cause stays silent. */
let navAt = 0;
function padMenu(f: PadFrame): void {
  const dlg = document.querySelector<HTMLDialogElement>('dialog[open]');
  const root: ParentNode = dlg ?? menuRoot();
  if (f.nLeft || f.nRight || f.nUp || f.nDown || f.a) navAt = performance.now();
  const extra = dlg ? [] : [document.getElementById('settings-open')!];
  if (f.nLeft) moveFocus(root, -1, 0, extra); else if (f.nRight) moveFocus(root, 1, 0, extra);
  else if (f.nUp) moveFocus(root, 0, -1, extra); else if (f.nDown) moveFocus(root, 0, 1, extra);
  if (f.a) { const el = document.activeElement as HTMLElement | null; if (el && el !== document.body && (root === document || (root as Node).contains(el) || el === extra[0])) el.click(); }
  if (f.b) { if (dlg) dlg.close(); else window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true })); }
  if (f.back && (mode === 'results' || mode === 'dead' || mode === 'pause')) { if (mode === 'pause') restart(); else startRoom(level.id, true); }
  if (f.start && mode === 'pause' && !dlg) resume();
}

/** One frame of gamepad input. In a room it feeds the same latch and held directions as the keys. */
function pollInput(now: number): void {
  const before = usingPad();
  const f = pollPad(now);
  if (!f) { padL = padR = false; return; }
  if (mode === 'play') {
    padL = f.left; padR = f.right;
    if (f.start) { pause(); return; }
    if (f.back) { restart(); return; }
    for (const [on, a] of [[f.jump, 'jump'], [f.hit, 'hit'], [f.burn, 'burn'], [f.swap, 'swap']] as const) if (on) pressAction(a);
  } else {
    padL = padR = false;
    if (mode !== 'frozen') padMenu(f);
  }
  if (usingPad() !== before) { refreshKeysLine(); document.documentElement.dataset.pad = usingPad() ? '1' : '0'; }
}

// ---------------------------------------------------------------------------- flow
const nextLevel = () => { const n = LEVELS[LEVELS.indexOf(level) + 1]; return n && levelOpen(n) ? n : null; };

/** Adds this attempt's counts to the saved deeds once, and notes any technique they unlock. */
function countDeeds(won: boolean): void {
  if (deedsDone) return;
  deedsDone = true;
  addDeeds(sim, won);
  unlockedNow = checkUnlocks();
  commit();
}

/** Attempts on a stage since its last gold: the hint is offered after 8. A gold resets it. */
function countTry(id: string, gold: boolean): void { save.tries[id] = gold ? 0 : (save.tries[id] ?? 0) + 1; }
const hintOffered = (id: string): boolean => !hasGold(id) && (save.tries[id] ?? 0) >= HINT_AFTER && !!HINTS[id];

/** Rules for the next attempt that are not the campaign's: the assist hearts, and a Gauntlet run's boosts and hearts. */
function attemptOpts(run: GauntletRun | null): SimOpts {
  if (run) return runOpts(run, save.settings.assist.hearts);
  return save.settings.assist.hearts ? { hearts: 5 } : {};
}

/** Starts one attempt of a room: a campaign room (run null) or the current room of a Gauntlet run. */
function beginAttempt(l: Level, run: GauntletRun | null): void {
  logIfUnfinished('restart');
  level = l; gRun = run;
  attemptTech = activeTech();
  attemptAssist = assistOn();
  sim = new Sim(level, attemptTech, attemptOpts(run));
  ghost = run ? null : makeGhost(level);
  tip = null;
  if (ghost) tipOnce('tip:ghost', 'The see-through fighter is your best run. Beat it.');
  deedsDone = !!run; unlockedNow = [];
  renderer.setLevel(level); renderer.snapCamera(sim);
  held.clear(); holdUntil.clear(); sticky = 0; latch = 0; acc = 0; hitStopUntil = 0; padL = padR = false;
  hideAll();
  attemptLogged = !!run;
  if (hintFor && hintFor !== level.id) hintFor = null;
}

/** The cards shown once before a room: a district's first room, each new (non-boss) fighter, a boss's story. Players who have already cleared the room are not shown what they know. */
function preRoomCards(l: Level): ((next: () => void) => void)[] {
  if (CAPTURING) return [];
  const steps: ((next: () => void) => void)[] = [];
  const known = !!save.stages[l.id];
  const districtKey = `district:${l.district}`;
  if (l.index === 1 && !save.seen.includes(districtKey)) {
    markSeen(districtKey);
    if (!levelsOf(l.district).some(x => save.stages[x.id])) steps.push(next => showDistrictIntro(l.district, next));
  }
  const kinds: EnemyId[] = [];
  for (const sp of l.enemies) if (!kinds.includes(sp.kind)) kinds.push(sp.kind);
  for (const k of kinds) {
    const key = `enemy:${k}`;
    if (save.seen.includes(key) || ENEMIES[k].boss || !ENEMY_INTRO[k]) continue;
    markSeen(key);
    if (!known) steps.push(next => showEnemyIntro(k, cv => renderer.portrait(k, cv), next));
  }
  const story = storyFor(l.id);
  if (story && !save.seen.includes(`story:${l.id}`)) { markSeen(`story:${l.id}`); steps.push(next => showStory(story, next)); }
  commit();
  return steps;
}

function startRoom(id: string, soft = false): void {
  const want = levelById(id);
  if (!levelOpen(want)) return;
  beginAttempt(want, null);
  const steps = preRoomCards(level);
  const begin = () => { hideAll(); mode = 'play'; held.clear(); holdUntil.clear(); acc = 0; wipe(soft ? 0.5 : 0.9, soft ? 0.16 : 0.34); (document.activeElement as HTMLElement | null)?.blur(); };
  if (!steps.length) { begin(); return; }
  // the room waits behind the cards; the timer has not started
  mode = 'story'; held.clear();
  const next = (): void => { const st = steps.shift(); if (st) st(next); else begin(); };
  next();
}
const restart = () => (gRun ? startGauntletRoom(gRun) : startRoom(level.id, true));

function logIfUnfinished(r: 'restart'): void {
  if (attemptLogged || sim.startTick < 0 || sim.status !== 'running') return;
  attemptLogged = true;
  logAttempt({ s: level.id, r, t: +sim.time.toFixed(2), k: toks(sim.order), burns: sim.burns, hits: sim.hitsTaken, at: Date.now() });
  countTry(level.id, false);
  countDeeds(false);
  commit();
}

function replayStory(id: string): void {
  const story = storyFor(id);
  if (!story) return;
  if (id === 'ending') { playEnding(); return; }
  showStory(story, () => toSelect());
}
/** The ending panel, then the totals screen, then back to the rooms. */
function playEnding(): void {
  const panel = storyFor('ending');
  if (!panel) { toSelect(); return; }
  mode = 'story';
  showStory(panel, () => { showEnding(() => toSelect()); });
}
const selectCbs = { play: (id: string) => startRoom(id), techniques: openTechniques, district: pickDistrict, story: replayStory, gauntlet: openGauntlet, title: toTitle };
const stagesCleared = (): number => Object.keys(save.stages).length;
/** The title screen: the last district's first room idles behind it. */
function toTitle(): void {
  logIfUnfinished('restart');
  mode = 'title'; ghost = null; gRun = null; hintFor = null;
  if (!districtOpen(save.district)) save.district = DISTRICTS[0].id;
  level = levelsOf(save.district)[0]; sim = new Sim(level); renderer.setLevel(level); renderer.snapCamera(sim);
  const hasProgress = stagesCleared() > 0;
  showTitle({
    start: () => { if (hasProgress) toSelect(); else startRoom(LEVELS[0].id); },
    erase: () => { clearAll(); location.reload(); },
    settings: () => document.getElementById('settings-open')!.click(),
  }, { hasProgress, cleared: stagesCleared(), total: LEVELS.length, gold: Object.values(save.stages).filter(r => r.medal === 3 && !r.assistOnly).length });
}
function toSelect(): void {
  const fromRoom = mode === 'play' || mode === 'pause' || mode === 'results' || mode === 'dead' || mode === 'frozen';
  logIfUnfinished('restart');
  mode = 'select'; ghost = null; gRun = null; hintFor = null;
  if (fromRoom) wipe(0.7, 0.26);
  if (!districtOpen(save.district)) save.district = DISTRICTS[0].id;
  level = levelsOf(save.district)[0]; sim = new Sim(level); renderer.setLevel(level); renderer.snapCamera(sim);
  showSelect(selectCbs, ghostIds());
}
function pickDistrict(id: string): void { save.district = id; commit(); toSelect(); }
function openTechniques(): void {
  mode = 'techniques';
  showTechniques({ back: toSelect });
  commit();
}

function pause(): void {
  mode = 'pause'; held.clear(); latch = 0; padL = padR = false;
  showPause({ resume, restart, rooms: gRun ? openGauntlet : toSelect }, !!gRun);
}
function resume(): void { hideAll(); mode = 'play'; acc = 0; (document.activeElement as HTMLElement | null)?.blur(); }

/** The Collector is down and the ending has not been shown yet. */
const endingDue = () => level.id === 'd5-boss' && !save.seen.includes('story:ending');
/** Every way out of the results (button or Esc) passes here, so the ending cannot be skipped by accident. */
function leaveResults(): void { if (mode === 'results' && endingDue()) { markSeen('story:ending'); commit(); playEnding(); } else toSelect(); }

function showHint(): void { hintFor = level.id; startRoom(level.id); }

function finishWin(): void {
  if (gRun) { finishGauntletWin(); return; }
  attemptLogged = true;
  const time = sim.time;
  const order = toks(sim.order);
  const assisted = attemptAssist;
  const medal: 1 | 2 | 3 = assisted ? 1 : medalFor(level.id, time);
  const prev = save.stages[level.id];
  // a stage only cleared with assists holds no real time: a real clear replaces it
  const real = prev && !prev.assistOnly ? prev : null;
  const h = simHash(level);
  const raced = ghost ? ghost.time : null;
  let newBest = false;
  let masterNow = false;
  if (assisted) {
    // counts for progress and the story, but no time, no medal above bronze and no ghost
    if (!prev) save.stages[level.id] = { best: 5999, medal: 1, order, rle: [], clears: 1, assistOnly: true };
    else prev.clears++;
  } else {
    newBest = !real || time < real.best;
    const mine = { rle: rleEncode(sim.inputs), tech: [...attemptTech], hash: h };
    if (newBest) {
      save.stages[level.id] = { best: +time.toFixed(2), medal: Math.max(medal, real?.medal ?? 0) as 1 | 2 | 3, order, ...mine, clears: (prev?.clears ?? 0) + 1, ...(real?.master ? { master: true } : {}) };
    } else if (real) {
      real.clears++; real.medal = Math.max(real.medal, medal) as 1 | 2 | 3;
      // the saved best was made on an older layout (or a legacy save): keep it, but remember this run so a ghost can still race you
      if (real.hash !== h && (!real.alt || real.alt.hash !== h || time < real.alt.time)) real.alt = { time: +time.toFixed(2), rle: mine.rle, tech: mine.tech, hash: h };
    }
    const mt = masterTime(level.id);
    const rec0 = save.stages[level.id];
    if (mt !== null && time <= mt && rec0.medal === 3 && !rec0.master) { rec0.master = true; masterNow = true; }
  }
  logAttempt({ s: level.id, r: 'win', t: +time.toFixed(2), k: order, burns: sim.burns, hits: sim.hitsTaken, at: Date.now() });
  countTry(level.id, !assisted && medal === 3);
  if (hintFor === level.id && !assisted && medal === 3) hintFor = null;
  countDeeds(true);
  commit();
  const rec: StageRec = save.stages[level.id];
  const ghostLine = raced === null ? null : time <= raced ? `You beat your ghost by ${(raced - time).toFixed(2)} s.` : `Your ghost was ${(time - raced).toFixed(2)} s faster.`;
  const mt2 = masterTime(level.id);
  const master = !assisted && rec.medal === 3 && mt2 !== null ? { time: mt2, beaten: !!rec.master, now: masterNow } : null;
  showResults({ level, time, medal, best: rec.best, newBest, order, bestOrder: rec.order, hasNext: !!nextLevel(), ending: endingDue(), techs: attemptTech, unlocked: unlockedNow, ghostLine, assisted, master, hint: hintOffered(level.id) },
    { retry: restart, next: () => { const n = nextLevel(); if (n) startRoom(n.id); }, rooms: leaveResults, hint: showHint });
  mode = 'results';
  (document.activeElement as HTMLElement | null)?.blur?.();
  (document.querySelector('#results button.primary') as HTMLElement | null)?.focus({ preventScroll: true });
}

function finishDead(): void {
  if (gRun) { finishGauntletDead(); return; }
  attemptLogged = true;
  const order = toks(sim.order);
  logAttempt({ s: level.id, r: 'dead', t: +sim.time.toFixed(2), k: order, burns: sim.burns, hits: sim.hitsTaken, at: Date.now() });
  countTry(level.id, false);
  countDeeds(false);
  commit();
  const firstDeath = !save.seen.includes('tip:restart');
  if (firstDeath) { markSeen('tip:restart'); commit(); }
  showDead(level, sim.time, order, unlockedNow, { retry: restart, next: () => {}, rooms: toSelect, hint: showHint }, hintOffered(level.id), firstDeath ? `Retrying is instant: ${promptKey('restart')} restarts the room at any moment.` : null);
  mode = 'dead';
}

// ---------------------------------------------------------------------------- Gauntlet
function openGauntlet(): void {
  if (!gauntletOpen()) return;
  logIfUnfinished('restart');
  mode = 'gmenu'; ghost = null; gRun = null; hintFor = null;
  showGauntletMenu({ start: () => startRun(), resume: resumeRun, abandon: abandonRun, back: toSelect });
}
function startRun(seed?: number): void {
  const s = seed ?? ((Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0);
  const base = new Sim(LEVELS[0], activeTech(), attemptOpts(null)).p.maxHp;
  const run = newRun(s, base, assistOn());
  save.gauntlet.run = run; commit();
  playRun(run);
}
function resumeRun(): void { const run = save.gauntlet.run; if (run) playRun(run); }
function playRun(run: GauntletRun): void {
  // a saved queue that no longer matches the rooms (an old save from another build) is redrawn
  if (!run.queue.length || run.queue.some(id => !LEVELS.some(l => l.id === id))) run.queue = makeLap(run);
  if (run.phase === 'pick') showPick(run); else startGauntletRoom(run);
}
function startGauntletRoom(run: GauntletRun): void {
  beginAttempt(levelById(roomId(run)), run);
  commit(); // the run is saved at the start of every room: leaving or reloading resumes here
  mode = 'play'; wipe(0.6, 0.2);
  (document.activeElement as HTMLElement | null)?.blur();
}
function showPick(run: GauntletRun): void {
  gRun = run; mode = 'pick'; ghost = null;
  showBoostPick(run, { pick: (b: BoostId | null) => { takeBoost(run, b); commit(); startGauntletRoom(run); }, leave: openGauntlet });
}
function finishGauntletWin(): void {
  const run = gRun!;
  attemptLogged = true;
  clearRoom(run, sim.time, sim.p.hp, sim.streak);
  commit();
  showPick(run);
}
function finishGauntletDead(): void {
  const run = gRun!;
  attemptLogged = true;
  const rec = endRun(run);
  gRun = null;
  showGauntletOver(run, false, rec, { again: () => startRun(), menu: toSelect });
  mode = 'gover';
}
function abandonRun(): void {
  const run = save.gauntlet.run;
  if (!run) { openGauntlet(); return; }
  const rec = endRun(run);
  showGauntletOver(run, true, rec, { again: () => startRun(), menu: toSelect });
  mode = 'gover';
}

// ---------------------------------------------------------------------------- events
/** A one-off tip (saved as seen) shown in the prompt box for a few seconds, using the player's own keys. */
let tip: { text: string; until: number } | null = null;
function tipOnce(key: string, text: string, secs = 5): void {
  if (CAPTURING || gRun || save.seen.includes(key)) return;
  markSeen(key); commit(); tip = { text, until: clock + secs };
}

function audioFor(ev: SimEvent): void {
  const play = (n: SoundName) => sfx.play(n);
  const hit = (g = 0.55) => sfx.play('subHit', { gain: g, vary: 0.12 });
  switch (ev.t) {
    case 'block': play('block'); blockHint = clock + 4; break;
    case 'boom': play('boom'); break;
    case 'charge': play('charge'); break;
    case 'returned': play('bounce'); break;
    case 'swing': play(ev.move === 'whip' ? 'whip' : ev.move === 'knife' ? 'knifeThrow' : 'whoosh'); break;
    case 'hit': if (ev.dmg > 0) hit(ev.move === 'throw' || ev.move === 'kick' ? 0.8 : 0.5); if (ev.dmg > 0 || ev.move === 'throw') play(ev.move === 'jab' ? 'jab' : ev.move === 'kick' ? 'kick' : ev.move === 'throw' ? 'throw' : ev.move === 'whip' ? 'whipHit' : ev.move === 'knife' ? 'stab' : 'thud'); break;
    case 'strike': if (ev.kind === 'knifer' || ev.kind === 'twink' || ev.copy === 'knife') play('knifeThrow'); else if (ev.kind === 'chain' || ev.kind === 'twinc' || ev.copy === 'whip') play('whip'); else if (ev.copy === 'palm' || ev.kind === 'monk') play('palmWave'); break;
    case 'wave': play('palmWave'); break;
    case 'parry': play('block'); break;
    case 'stillness': play('stillness'); break;
    case 'fence': if (ev.phase !== 'off') play(ev.phase === 'hit' ? 'fenceHit' : ev.phase === 'warn' ? 'fenceWarn' : 'fenceOn'); break;
    case 'crumble': if (ev.phase === 'shake') play('creak'); else if (ev.phase === 'fall') play('crumbleFall'); break;
    case 'pull': play('burnPull'); break;
    case 'swapPlaces': play('burnSwap'); break;
    case 'refuse': play('refuse'); break;
    case 'throwHit': play('throw'); break;
    case 'burn': sfx.play('burnRoar', { gain: 0.7, vary: 0.08 }); if (ev.move === 'jab') play('burnDash'); else if (ev.move === 'kick' || ev.move === 'bomb') play('burnJump'); else if (ev.move === 'throw') play('burnSlam'); else if (ev.move === 'palm') play('stillness'); break;
    case 'steal':
      play(ev.drop ? 'drop' : ev.refill ? 'refill' : 'steal');
      if (!ev.drop) { sfx.play('glint', { delay: 0.04, gain: 0.8 }); sfx.play('stealLand', { delay: reduceMotion ? 0.2 : 0.5, gain: 0.9, vary: 0.02 }); if (markSeen('steal')) commit(); }
      break;
    case 'kill': play('kill'); hit(0.9); break;
    case 'lose': tipOnce('tip:lose', 'A hit costs you your active move. Keep out of the red zones to keep it.'); break;
    case 'playerHurt': play('hurt'); hit(0.8); tipOnce('tip:hurt', 'Each hit costs a heart. After one you are safe for a moment: hit back or step away.'); break;
    case 'swap': play('swap'); break;
    case 'jump': play('jump'); break;
    case 'land': play('land'); break;
    case 'warn': play('warn'); tipOnce('tip:warn', 'The ! over an enemy means a strike is coming. Step out of the red zone, or hit first.'); break;
    case 'pit': play('pit'); if (ev.who === 'player') tipOnce('tip:pit', 'Falling costs a heart. You come back on the last safe ground.'); break;
    case 'slam': play('slam'); break;
    case 'win': play('win'); break;
    case 'dead': play('lose'); break;
    default: break;
  }
}

function promptText(): string | null {
  if (mode !== 'play' || sim.status !== 'running') return null;
  const seen = (k: string) => save.seen.includes(k);
  const p = sim.p;
  if (clock < blockHint) return 'A shield blocks the front: get behind it or hit it from above';
  // the basics come first, in order, until each has been done once
  if (!seen('move')) return usingPad() ? 'Stick or d-pad to move' : `${promptKey('left')} / ${promptKey('right')} to move`;
  if (!seen('jump')) return `${promptKey('jump')} to jump`;
  if (!seen('hit')) return `${promptKey('hit')} to hit (shove, with empty hands)`;
  const empty = !p.slots[0] && !p.slots[1];
  if (empty && !seen('steal') && !stagesCleared()) return 'Shove an enemy until it falls: finishing it takes its move';
  if (tip && clock < tip.until) return tip.text;
  const a = p.slots[0];
  if (a && !seen('burn')) return `${promptKey('burn')} burns your ${MOVES[a.move].name}: ${MOVES[a.move].burnName}`;
  if (p.slots[0] && p.slots[1] && !seen('swap')) return `${promptKey('swap')} swaps active and held moves`;
  return null;
}

// ---------------------------------------------------------------------------- loop
const hudKeys = () => ({ hit: promptKey('hit'), burn: promptKey('burn'), swap: promptKey('swap') });
/** Extra HUD lines: the Gauntlet's lap, room and score, and the Assist tag. */
function hudTags(): string[] {
  const t: string[] = [];
  const live = mode === 'play' || mode === 'frozen' || mode === 'pause';
  if (live && gRun) t.push(`Gauntlet · Lap ${gRun.lap} · Room ${gRun.room + 1}/9`, `Score ${gRun.score} · cleared ${gRun.cleared}`);
  if (live && attemptAssist) t.push('Assist');
  return t;
}
/** Hint markers 1 and 2 stay until two enemies have been finished. */
function hintMarks(): number[] | null {
  if (!hintFor || hintFor !== level.id || gRun || (mode !== 'play' && mode !== 'frozen' && mode !== 'pause')) return null;
  const h = HINTS[level.id];
  if (!h) return null;
  return sim.order.filter(o => o.k === 'k' && !o.optional).length >= 2 ? null : h;
}
const viewOpts = (): ViewOpts => ({ prompt: promptText(), shake: save.settings.shake, reduceMotion, levelName: `${level.district} · ${level.name}`, hud: mode === 'play' || mode === 'frozen' || mode === 'pause' || mode === 'dead', ghost: mode === 'play' || mode === 'frozen' || mode === 'pause' ? ghost?.sim ?? null : null, ghostTime: ghost?.time ?? null, keys: hudKeys(), tags: hudTags(), hint: hintMarks() });
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  advance(dt, now);
  requestAnimationFrame(frame);
}
/** One frame of `dt` seconds: input, the fixed-step sim, effects, drawing. (?debug can call this directly with any dt.) */
function advance(dt: number, now: number): void {
  clock += dt;
  pollInput(now);
  let drawDt = dt;
  if (mode === 'play' && clock < hitStopUntil) { drawDt = 0; acc = 0; } // trailer hit-stop: the picture holds, the sim simply is not stepped (real time only)
  else if (mode === 'play') {
    acc += dt * speedNow();
    let n = 0;
    while (acc >= 1 / HZ && n++ < 12) {
      acc -= 1 / HZ;
      sim.step(currentMask());
      if (ghost && sim.startTick >= 0 && ghost.i < ghost.inputs.length && ghost.sim.status === 'running') { ghost.sim.step(ghost.inputs[ghost.i++]); ghost.sim.events.length = 0; }
      let killed = false;
      if (sim.events.length) { for (const ev of sim.events) { audioFor(ev); if (ev.t === 'kill') killed = true; } renderer.consume(sim.events, sim, reduceMotion); sim.events.length = 0; }
      if (sim.status !== 'running') { endAt = clock + (sim.status === 'won' ? (reduceMotion ? 0.9 : 1.2) : 0.8); break; }
      if (killed && !reduceMotion && !CAPTURING) { hitStopUntil = clock + 0.06; acc = 0; break; }
    }
    if (n >= 12) acc = 0;
    if (sim.status !== 'running' && mode === 'play') mode = 'frozen';
  }
  if (mode === 'frozen' && !CAPTURING && clock >= endAt) { if (sim.status === 'won') finishWin(); else finishDead(); }
  const t0 = performance.now();
  renderer.frame(sim, mode === 'frozen' && CAPTURING ? 0 : drawDt, viewOpts());
  frameMs += (performance.now() - t0 - frameMs) * 0.05;
}

// menu sounds: a tick as focus moves (only when the player moved it) and a chime on a press
const uiRoot = document.getElementById('ui')!;
uiRoot.addEventListener('focusin', (e) => { if ((e.target as HTMLElement).closest('button') && performance.now() - navAt < 300) sfx.play('tick', { gain: 0.8 }); });
uiRoot.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('button')) sfx.play('confirm', { gain: 0.7 }); });
uiRoot.addEventListener('focusin', (e) => { (e.target as HTMLElement).scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' }); });
function fit(): void { renderer.resize(stage.clientWidth); }
new ResizeObserver(fit).observe(stage);
fit();

// ---------------------------------------------------------------------------- settings dialog (lab convention)
const settings = document.getElementById('settings') as HTMLDialogElement;
const optSound = document.getElementById('opt-sound') as HTMLInputElement;
const optMusic = document.getElementById('opt-music') as HTMLInputElement;
const optShake = document.getElementById('opt-shake') as HTMLInputElement;
const optGhost = document.getElementById('opt-ghost') as HTMLInputElement;
const deleteBtn = document.getElementById('delete-save') as HTMLButtonElement;
const deleteConfirm = document.getElementById('delete-confirm') as HTMLElement;
const copyMsg = document.getElementById('copy-msg') as HTMLElement;
let confirmShownAt = 0;
const optAssist = { hearts: document.getElementById('opt-assist-hearts') as HTMLInputElement, slow: document.getElementById('opt-assist-slow') as HTMLInputElement, gates: document.getElementById('opt-assist-gates') as HTMLInputElement };
const keyList = document.getElementById('key-list') as HTMLElement;
const keyMsg = document.getElementById('key-msg') as HTMLElement;
/** The slot being rebound (the next key pressed goes there). */
let rebinding: { action: Action; slot: number } | null = null;
function focusSlot(action: Action, slot: number): void {
  const idx = ACTIONS.slice(0, ACTIONS.findIndex(x => x.id === action)).reduce((n, x) => n + x.slots, 0) + slot;
  (keyList.querySelectorAll('button')[idx] as HTMLButtonElement | undefined)?.focus();
}
function renderKeys(): void {
  keyList.replaceChildren();
  const b = bindings();
  for (const a of ACTIONS) {
    keyList.appendChild(Object.assign(document.createElement('span'), { textContent: a.label }));
    const wrap = document.createElement('span'); wrap.className = 'keyslots';
    for (let i = 0; i < a.slots; i++) {
      const btn = document.createElement('button'); btn.type = 'button';
      const on = rebinding?.action === a.id && rebinding.slot === i;
      btn.textContent = on ? 'Press a key…' : keyName(b[a.id][i]) || '(none)';
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', `${a.label}, binding ${i + 1}: ${keyName(b[a.id][i]) || 'none'}. Click, then press a key.`);
      btn.addEventListener('click', () => { rebinding = { action: a.id, slot: i }; keyMsg.textContent = 'Press the new key (Esc cancels, Backspace clears).'; renderKeys(); focusSlot(a.id, i); });
      wrap.appendChild(btn);
    }
    keyList.appendChild(wrap);
  }
}
// capture phase: while a slot is waiting, the next key is the binding and nothing else sees it
addEventListener('keydown', (e) => {
  if (!rebinding) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(e.code)) return;
  const { action, slot } = rebinding;
  rebinding = null;
  if (e.code === 'Escape') keyMsg.textContent = 'Cancelled.';
  else if (e.code === 'Backspace') { rebind(action, slot, ''); keyMsg.textContent = 'Cleared.'; commit(); }
  else {
    const sw = rebind(action, slot, e.code); commit();
    const lbl = (id: Action) => ACTIONS.find(x => x.id === id)!.label;
    keyMsg.textContent = sw ? `${keyName(e.code)} is now ${lbl(action).toLowerCase()}; ${lbl(sw).toLowerCase()} took the old key.` : `${keyName(e.code)} is now ${lbl(action).toLowerCase()}.`;
  }
  renderKeys(); focusSlot(action, slot); refreshKeysLine();
}, true);
document.getElementById('keys-reset')!.addEventListener('click', () => { resetKeys(); rebinding = null; commit(); keyMsg.textContent = 'Controls reset to the defaults.'; renderKeys(); refreshKeysLine(); });
for (const k of ['hearts', 'slow', 'gates'] as const) optAssist[k].addEventListener('change', () => { save.settings.assist[k] = optAssist[k].checked; commit(); if (mode === 'select') toSelect(); });
document.getElementById('settings-open')!.addEventListener('click', () => {
  rebinding = null; keyMsg.textContent = ''; renderKeys();
  for (const k of ['hearts', 'slow', 'gates'] as const) optAssist[k].checked = save.settings.assist[k];
  deleteConfirm.hidden = true; deleteBtn.hidden = false; deleteBtn.disabled = !SAVE_ENABLED; copyMsg.textContent = '';
  optTheme.value = themeNow; optSound.checked = save.settings.sound; optMusic.checked = save.settings.music; optShake.checked = save.settings.shake; optGhost.checked = save.settings.ghost;
  if (mode === 'play') { pause(); settingsPaused = true; }
  settings.showModal();
});
settings.addEventListener('close', () => { rebinding = null; if (settingsPaused && mode === 'pause') { settingsPaused = false; resume(); } settingsPaused = false; });
optTheme.addEventListener('change', () => { void applyTheme(optTheme.value as ThemeId, true); });
optSound.addEventListener('change', () => { save.settings.sound = optSound.checked; sfx.enabled = optSound.checked; commit(); });
optMusic.addEventListener('change', () => { save.settings.music = optMusic.checked; sfx.setMusic(optMusic.checked); commit(); });
optShake.addEventListener('change', () => { save.settings.shake = optShake.checked; commit(); });
optGhost.addEventListener('change', () => { save.settings.ghost = optGhost.checked; commit(); if (mode === 'select') toSelect(); });
document.getElementById('copy-log')!.addEventListener('click', async () => {
  const txt = JSON.stringify(save.log);
  try { await navigator.clipboard.writeText(txt); copyMsg.textContent = `Copied ${save.log.length} attempts.`; }
  catch {
    const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); copyMsg.textContent = `Copied ${save.log.length} attempts.`; } catch { copyMsg.textContent = 'Copy failed.'; }
    ta.remove();
  }
});
deleteBtn.addEventListener('click', () => { deleteBtn.hidden = true; deleteConfirm.hidden = false; confirmShownAt = performance.now(); document.getElementById('delete-no')!.focus(); });
document.getElementById('delete-no')!.addEventListener('click', () => { deleteConfirm.hidden = true; deleteBtn.hidden = false; deleteBtn.focus(); });
document.getElementById('delete-yes')!.addEventListener('click', () => { if (performance.now() - confirmShownAt < 500) return; clearAll(); location.reload(); });
settings.addEventListener('keydown', (e) => e.stopPropagation());

// ---------------------------------------------------------------------------- thumbnail
/** Room 4 at the moment a thrown Boxer slams into its friend (the two Boxers standing together): Throw and Jab both held. */
async function prepareCapture(): Promise<void> {
  await themeReady;
  level = levelById('d1-4'); sim = new Sim(level);
  renderer.setLevel(level);
  hideAll();
  sim.p.x = 1012; sim.p.facing = 1; sim.p.safeX = 1012;
  sim.p.slots = [{ move: 'throw', uses: 3 }, { move: 'jab', uses: 3 }];
  for (let i = 0; i < 400; i++) {
    sim.step(i === 0 ? IN.HIT : 0);
    const hit = sim.events.some(e => e.t === 'throwHit');
    renderer.consume(sim.events, sim, true);
    sim.events.length = 0;
    if (hit) break;
  }
  renderer.snapCamera(sim);
  mode = 'frozen'; endAt = Infinity;
  for (let i = 0; i < 6; i++) renderer.frame(sim, 0.012, { prompt: null, shake: false, reduceMotion: true, levelName: `${level.district} · ${level.name}`, ghost: null, ghostTime: null, keys: hudKeys(), tags: [], hint: null });
}
(window as unknown as { labCapture: { prepare(): Promise<void> } }).labCapture = { prepare: prepareCapture };

// ---------------------------------------------------------------------------- boot
renderer.setLevel(level); renderer.snapCamera(sim);
refreshKeysLine();
if (!CAPTURING) { if (checkUnlocks().length) commit(); toTitle(); }
requestAnimationFrame(frame);

const MEDALS_BEST = (id: string): number => MEDALS[id]?.gold ?? 10;
// Testing aid: ?debug exposes the live sim so an outside driver (the route bot) can play through real key events.
if (new URLSearchParams(location.search).has('debug')) {
  Object.defineProperty(window, '__bf', { value: { get sim() { return sim; }, get mode() { return mode; }, get level() { return level; }, get ghost() { return ghost; }, get theme() { return themeNow; }, get frameMs() { return frameMs; }, get passMs() { return renderer.passMs; },
    /** Draw `n` frames back to back (no waiting for the display) and return the mean cost in ms: whole frame, and the palette pass + scale-up alone. */
    bench(n = 120) { let p = 0; const t0 = performance.now(); for (let i = 0; i < n; i++) { renderer.frame(sim, 1 / 60, viewOpts()); p += renderer.passMs; } return { frame: (performance.now() - t0) / n, pass: p / n }; }, startRoom, toSelect, pause, resume, restart, openTechniques, save,
    get run() { return gRun; }, get hint() { return hintMarks(); }, get hitStop() { return hitStopUntil > clock; },
    /** Mark every stage cleared (gold, in memory and saved) so the Gauntlet opens and has rooms to draw from. */
    fillStages() { for (const l of LEVELS) save.stages[l.id] ??= { best: MEDALS_BEST(l.id), medal: 3, order: [], rle: [], clears: 1 }; commit(); },
    /** Start a Gauntlet run with a fixed seed. */
    gauntlet(seed = 1) { startRun(seed); }, openGauntlet, resumeRun, abandonRun,
    /** Advance n frames of dt seconds each, whatever the display is doing. */
    step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) advance(dt, performance.now()); }, frame, setHint(id: string | null) { hintFor = id; }, get attemptAssist() { return attemptAssist; } } });
}
