import { DISTRICTS } from '../data/campaign';
import { MEDALS } from '../data/medals';
import { MOVES } from '../data/moves';
import type { Level, MoveId } from '../data/types';
import { drawBurnIcon, drawEnemyBadge, drawFlame, drawHitIcon } from '../render/icons';
import { fmtTime } from '../render/draw';
import type { EnemyId } from '../data/types';
import { TECHS, TECH_BY_ID, type TechId } from '../data/techniques';
import { districtOpen, gate, hasGold, levelOpen, levelsOf, lockReason, masterCount, masterTime, progressText, techSlots, toggleEquip } from './progress';
import { BOOST_BY_ID, type BoostId } from '../data/boosts';
import { LEVELS } from '../data/levels';
import { GAUNTLET_LOCK, ROOMS_PER_LAP, gauntletOpen, isBossRoom, type GauntletRun } from './gauntlet';
import { boostIcon } from './boosticons';
import { promptKey } from './input';
import { save } from './save';
import type { StoryPanel } from '../data/story';
import { storyFor } from '../data/story';
import { DISTRICT_INTRO, ENEMY_INTRO } from '../data/intro';
import { ENEMIES } from '../data/enemies';
import type { SoundName } from '../audio/audio';
const MEDAL_NAME = ['', 'Bronze', 'Silver', 'Gold'];

const root = () => document.getElementById('ui')!;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Set by main: plays a menu sound (ticks while the time counts up, the medal stamp, the gold sting). */
let uiSound: ((n: SoundName) => void) | null = null;
export function setUiSound(fn: (n: SoundName) => void): void { uiSound = fn; }
const calmMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Still on screen? (an animation or a timer must stop once the screen has been closed) */
const alive = (n: HTMLElement): boolean => n.isConnected && !n.closest('[hidden]');

/** A short fade of the stage to dark and back: between a menu and a room, or after a restart (a light one, so control is never hidden). */
export function wipe(strength = 0.9, seconds = 0.34): void {
  let w = document.getElementById('wipe');
  if (!w) { w = el('div'); w.id = 'wipe'; w.setAttribute('aria-hidden', 'true'); root().appendChild(w); }
  w.style.setProperty('--wipe-a', String(strength)); w.style.setProperty('--wipe-s', `${seconds}s`);
  w.classList.remove('go'); void w.offsetWidth; w.classList.add('go');
}

/** A button with its key beside the label. */
function kbdBtn(cls: string, label: string, hint: string): HTMLButtonElement {
  const b = el('button', cls, label); b.type = 'button';
  if (hint) { b.appendChild(el('kbd', '', hint)); b.setAttribute('aria-keyshortcuts', hint); }
  return b;
}

/** Opens one screen and closes any other. */
function screen(id: string): HTMLElement {
  hideAll();
  let s = document.getElementById(id);
  if (!s) { s = el('section', 'screen'); s.id = id; root().appendChild(s); }
  s.hidden = false; s.replaceChildren();
  return s;
}
export function hideAll(): void { root().querySelectorAll<HTMLElement>('.screen').forEach(s => { s.hidden = true; }); }
export const anyScreenOpen = () => [...root().querySelectorAll<HTMLElement>('.screen')].some(s => !s.hidden);

function tokenCanvas(tok: string): HTMLCanvasElement {
  const cv = el('canvas'); cv.width = 64; cv.height = 64;
  const c = cv.getContext('2d')!;
  const [k, id] = tok.split(':');
  if (k === 'k') drawEnemyBadge(c, id as EnemyId, 32, 32, 26);
  else {
    c.fillStyle = 'rgba(255,255,255,0.1)'; c.beginPath(); c.arc(32, 32, 28, 0, 7); c.fill();
    drawFlame(c, 32, 30, 24); drawBurnIcon(c, id as MoveId, 32, 38, 12, '#14141f');
  }
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', k === 'k' ? `finished ${id}` : `burned ${MOVES[id as MoveId]?.burnName ?? id}`);
  return cv;
}

function orderRow(label: string, order: string[]): HTMLElement {
  const row = el('div', 'orderrow');
  row.appendChild(el('span', 'lbl', label));
  if (!order.length) row.appendChild(el('span', '', 'none'));
  for (const t of order) row.appendChild(tokenCanvas(t));
  return row;
}

export interface SelectCbs { play(id: string): void; techniques(): void; district(id: string): void; story?(id: string): void; gauntlet?(): void; title?(): void }

const techNames = (ids: readonly string[]): string => ids.map(t => TECH_BY_ID[t as TechId]?.name ?? t).join(', ');

export interface TitleInfo { hasProgress: boolean; cleared: number; total: number; gold: number }
export interface TitleCbs { start(): void; erase(): void; settings(): void }

/** The first screen: the logo, Continue (or Start), New game and Settings. Any other key also continues. */
export function showTitle(cb: TitleCbs, info: TitleInfo): void {
  const s = screen('title');
  s.classList.add('title');
  const logo = el('h1', 'logo'); logo.setAttribute('aria-label', 'Borrowed Fists');
  logo.append(el('span', 'l1', 'Borrowed'), el('span', 'l2', 'Fists'));
  s.appendChild(logo);
  s.appendChild(el('p', 'tagline', 'Every punch is stolen.'));
  const col = el('div', 'titlebtns');
  const go = el('button', 'primary big', info.hasProgress ? 'Continue' : 'Start'); go.type = 'button'; go.addEventListener('click', cb.start);
  col.appendChild(go);
  if (info.hasProgress) {
    const nb = el('button', '', 'New game'); nb.type = 'button';
    let armed = false;
    nb.addEventListener('click', () => { if (!armed) { armed = true; nb.textContent = 'Erase all progress? Click again'; return; } cb.erase(); });
    nb.addEventListener('blur', () => { armed = false; nb.textContent = 'New game'; });
    col.appendChild(nb);
  }
  const sb = el('button', '', 'Settings'); sb.type = 'button'; sb.addEventListener('click', cb.settings); col.appendChild(sb);
  s.appendChild(col);
  s.appendChild(el('p', 'sub', info.hasProgress ? `${info.cleared} of ${info.total} rooms cleared  ·  ${info.gold} gold` : 'Five districts, forty rooms, ten fighters to borrow from.'));
  s.appendChild(el('p', 'sub pulse', usingPadNow() ? 'Press A' : 'Press Enter or any key'));
  go.focus({ preventScroll: true });
  if (titleKey) removeEventListener('keydown', titleKey);
  const skip = new Set(['Tab', 'Enter', 'NumpadEnter', 'Space', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  titleKey = (e: KeyboardEvent) => {
    if (s.hidden || !s.isConnected) return;
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey || e.repeat || skip.has(e.code) || e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
    e.preventDefault(); go.click();
  };
  addEventListener('keydown', titleKey);
}
let titleKey: ((e: KeyboardEvent) => void) | null = null;
const usingPadNow = (): boolean => (document.documentElement.dataset.pad === '1');

/** A card before a room: the first time you enter a district. Any key continues, Esc skips. */
export function showDistrictIntro(id: string, done: () => void): void {
  const d = DISTRICTS.find(x => x.id === id), t = DISTRICT_INTRO[id];
  if (!d || !t) { done(); return; }
  const s = screen('intro');
  s.classList.add('story', 'card');
  s.appendChild(el('p', 'kicker', `District ${id.slice(1)} of ${DISTRICTS.length}`));
  s.appendChild(el('h2', '', d.name));
  s.appendChild(el('p', 'storyline', t.line));
  const idea = el('div', 'idea'); idea.append(el('span', 'k', 'New here'), el('span', '', t.idea)); s.appendChild(idea);
  closeOnKey(s, kbdBtn('primary', 'Go', 'Enter'), done);
}

/** A card the first time an enemy type shows up: who it is, what finishing it gives you, and one line of advice. */
export function showEnemyIntro(kind: EnemyId, portrait: (cv: HTMLCanvasElement) => void, done: () => void): void {
  const d = ENEMIES[kind], t = ENEMY_INTRO[kind];
  if (!d || !t) { done(); return; }
  const s = screen('intro');
  s.classList.add('story', 'card');
  s.appendChild(el('p', 'kicker', 'New fighter'));
  const row = el('div', 'enemycard');
  const cv = el('canvas', 'portrait'); cv.width = 200; cv.height = 240; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', d.name);
  portrait(cv);
  const txt = el('div', 'enemytext');
  txt.appendChild(el('h2', '', d.name));
  txt.appendChild(el('p', 'storyline', t.line));
  const gives = el('div', 'gives');
  if (d.move) {
    const mc = el('canvas'); mc.width = 48; mc.height = 48;
    drawHitIcon(mc.getContext('2d')!, d.move, 24, 24, 15, '#fff1cf'); mc.setAttribute('aria-hidden', 'true');
    gives.append(mc, el('span', '', `Finish it to take ${MOVES[d.move].name}. Burn it for ${MOVES[d.move].burnName}.`));
  } else gives.appendChild(el('span', '', t.gives ? `Finish it to take: ${t.gives}.` : ''));
  txt.appendChild(gives);
  const adv = el('div', 'idea'); adv.append(el('span', 'k', 'Tip'), el('span', '', t.advice)); txt.appendChild(adv);
  row.append(cv, txt); s.appendChild(row);
  closeOnKey(s, kbdBtn('primary', 'Got it', 'Enter'), done);
}

/** The shared behaviour of the cards: a button, any key or a click moves on, Esc skips; `done` runs once. */
function closeOnKey(s: HTMLElement, b: HTMLButtonElement, done: () => void): void {
  let closed = false;
  const close = () => { if (closed) return; closed = true; removeEventListener('keydown', onKey, true); done(); };
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault(); e.stopPropagation(); close();
  };
  addEventListener('keydown', onKey, true);
  b.addEventListener('click', close);
  s.append(el('p', 'sub', 'Any key to continue'), b);
  b.focus({ preventScroll: true });
}

export function showSelect(cb: SelectCbs, ghostIds: ReadonlySet<string> = new Set()): void {
  const s = screen('select');
  const dist = DISTRICTS.find(d => d.id === save.district && districtOpen(d.id)) ?? DISTRICTS[0];
  s.appendChild(el('h1', 'small', 'Borrowed Fists'));
  const tabs = el('div', 'btnrow tabs'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Districts');
  for (const d of DISTRICTS) {
    const open = districtOpen(d.id);
    const b = el('button', d.id === dist.id ? 'primary' : '', open ? `${d.id} ${d.name}` : `${d.id} ${d.name} (locked)`);
    b.type = 'button'; b.disabled = !open; b.setAttribute('aria-pressed', String(d.id === dist.id));
    if (!open) b.title = `Beat the boss of ${DISTRICTS[DISTRICTS.indexOf(d) - 1].name} to open this district.`;
    b.addEventListener('click', () => cb.district(d.id));
    tabs.appendChild(b);
  }
  s.appendChild(tabs);
  const extra = el('div', 'btnrow tabs2');
  const tb = el('button', '', save.tech.fresh.length ? `Techniques (${save.tech.fresh.length} new)` : 'Techniques'); tb.type = 'button';
  tb.addEventListener('click', cb.techniques); extra.appendChild(tb);
  const gb = el('button', '', gauntletOpen() ? (save.gauntlet.run ? 'Gauntlet (run in progress)' : 'Gauntlet') : 'Gauntlet (locked)'); gb.type = 'button';
  gb.disabled = !gauntletOpen(); if (!gauntletOpen()) gb.title = GAUNTLET_LOCK;
  gb.addEventListener('click', () => cb.gauntlet?.()); extra.appendChild(gb);
  if (cb.title) { const tt = el('button', '', 'Title'); tt.type = 'button'; tt.addEventListener('click', cb.title); extra.appendChild(tt); }
  s.appendChild(extra);
  s.appendChild(el('p', 'sub', dist.blurb));
  const g = gate(dist.id);
  const gatebox = el('div', 'gate');
  const bar = el('span', 'gatebar'); bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', `Medal points ${g.have} of ${g.need}`);
  const fill = el('span', 'fill'); fill.style.setProperty('--p', `${Math.min(100, Math.round((100 * g.have) / Math.max(1, g.need)))}%`); bar.appendChild(fill);
  gatebox.append(el('span', '', `Medal points ${g.have}  /  ${g.need} opens the boss${save.settings.assist.gates ? ' (assist: no gates)' : ''}`), bar, el('span', '', `Master ${masterCount()} of ${LEVELS.length}`));
  s.appendChild(gatebox);
  if (!gauntletOpen()) s.appendChild(el('p', 'sub', GAUNTLET_LOCK));
  const grid = el('div', 'rooms');
  let focus: HTMLButtonElement | null = null;
  for (const l of levelsOf(dist.id)) {
    const rec = save.stages[l.id];
    const b = el('button', 'room' + (l.index === 8 ? ' boss' : ''));
    b.type = 'button';
    const locked = !levelOpen(l);
    b.disabled = locked;
    b.dataset.m = String(rec?.medal ?? 0);
    b.appendChild(el('span', 'n', l.index === 8 ? 'BOSS' : `Room ${l.index}`));
    b.appendChild(el('span', 'name', l.name));
    const tt = locked ? lockReason(l) : l.teaches.replace('{burn}', promptKey('burn')).replace('{swap}', promptKey('swap'));
    b.title = tt;
    b.appendChild(el('span', 'teach', tt));
    const meta = el('span', 'meta');
    const m = el('span', 'medal'); m.dataset.m = String(rec?.medal ?? 0); m.setAttribute('aria-hidden', 'true');
    const mt = masterTime(l.id);
    const bits = rec ? (rec.assistOnly ? `${MEDAL_NAME[rec.medal]} · cleared with assists` : `${MEDAL_NAME[rec.medal]} · best ${fmtTime(rec.best)}${ghostIds.has(l.id) ? ' · ghost' : ''}${rec.master ? ' · MASTER' : hasGold(l.id) && mt !== null ? ` · Master ${fmtTime(mt)}` : ''}`) : 'not cleared';
    meta.append(m, el('span', '', bits));
    b.appendChild(meta);
    if (rec?.tech?.length) b.appendChild(el('span', 'techs', `with ${techNames(rec.tech)}`));
    const isNext = !locked && !rec && !focus;
    if (locked) { b.classList.add('locked'); b.appendChild(el('span', 'tag', 'Locked')); }
    else if (isNext) { b.classList.add('next'); b.appendChild(el('span', 'tag', 'Next')); }
    else if (rec?.medal === 3) b.appendChild(el('span', 'tag', rec.master ? 'Master' : 'Gold'));
    b.addEventListener('click', () => cb.play(l.id));
    const story = storyFor(l.id);
    if (story) {
      const wrap = el('div', 'roomwrap');
      const rb = el('button', 'storybtn', 'Read the story again'); rb.type = 'button';
      rb.setAttribute('aria-label', `Read the story of ${l.name} again`);
      rb.addEventListener('click', () => cb.story?.(l.id));
      wrap.append(b, rb);
      if (l.id === 'd5-boss' && save.stages[l.id]) {
        const eb = el('button', 'storybtn', 'Watch the ending'); eb.type = 'button';
        eb.addEventListener('click', () => cb.story?.('ending'));
        wrap.appendChild(eb);
      }
      grid.appendChild(wrap);
    } else grid.appendChild(b);
    if (!focus && !locked && !rec) focus = b;
  }
  s.appendChild(grid);
  const target = focus ?? (grid.querySelector('button:not(:disabled)') as HTMLButtonElement | null);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'nearest', behavior: calmMotion() ? 'auto' : 'smooth' });
}

/** A story panel: one line at a time. Any key or click moves on, Esc skips. `done` runs once, when it closes. */
export function showStory(panel: StoryPanel, done: () => void): void {
  const s = screen('story');
  s.classList.add('story');
  s.appendChild(el('h2', '', panel.title));
  const box = el('div', 'storylines'); box.setAttribute('role', 'status');
  s.appendChild(box);
  const hint = el('p', 'sub', '');
  s.appendChild(hint);
  let n = 0, closed = false;
  const close = () => { if (closed) return; closed = true; removeEventListener('keydown', onKey, true); done(); };
  const next = () => {
    if (n >= panel.lines.length) { close(); return; }
    box.appendChild(el('p', 'storyline', panel.lines[n++]));
    hint.textContent = n >= panel.lines.length ? 'Any key to start  ·  Esc to skip' : 'Any key to go on  ·  Esc to skip';
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'Escape') close(); else next();
  };
  addEventListener('keydown', onKey, true);
  const b = el('button', 'primary', 'Continue'); b.type = 'button';
  b.addEventListener('click', next);
  s.appendChild(b);
  next();
  b.focus({ preventScroll: true });
}

/** After the ending panel: totals from the best runs and the saved counters, the title, the credits and a way back. */
export function showEnding(back: () => void): void {
  const s = screen('ending');
  s.classList.add('story');
  let total = 0, gold = 0, silver = 0, bronze = 0, n = 0;
  for (const r of Object.values(save.stages)) { if (r.assistOnly) { n++; bronze++; continue; } total += r.best; n++; if (r.medal === 3) gold++; else if (r.medal === 2) silver++; else bronze++; }
  const moves = Object.entries(save.totals.moves).sort((a, b) => b[1] - a[1]);
  const top = moves[0] && moves[0][0] in MOVES ? `${MOVES[moves[0][0] as MoveId].name} (${moves[0][1]} times)` : 'none yet';
  s.appendChild(el('h1', '', 'Borrowed Fists'));
  const list = el('ul', 'endstats');
  const row = (k: string, v: string) => { const li = el('li'); li.append(el('span', 'k', k), el('span', 'v', v)); list.appendChild(li); };
  row('Total time, best runs', `${fmtTime(total)} over ${n} rooms`);
  row('Medals', `${gold} gold, ${silver} silver, ${bronze} bronze`);
  row('Enemies finished', String(save.totals.finishes));
  row('Most used move', top);
  s.appendChild(list);
  s.appendChild(el('p', 'sub credits', 'Art: ansimuz, LuizMelo and the CC0 artists of OpenGameArt. Sound: Independent.nu, artisticdude. Music: Ville Nousiainen, looped by XCVG. Full list: ASSETS.md'));
  const b = el('button', 'primary', 'Back to the rooms'); b.type = 'button'; b.addEventListener('click', back);
  s.appendChild(b);
  b.focus({ preventScroll: true });
}

export interface TechCbs { back(): void }

/** Equip screen: every technique, what unlocks it and how far along you are. */
export function showTechniques(cb: TechCbs): void {
  const s = screen('techniques');
  s.appendChild(el('h2', '', 'Techniques'));
  const slots = techSlots();
  s.appendChild(el('p', 'sub', `Equipped ${save.tech.equipped.length} of ${slots} slot${slots > 1 ? 's' : ''}${slots < 2 ? '  ·  a second slot opens after The Twins' : ''}. Thick Skin and One Trick cannot be worn together. They change how you fight; gold times are set with none equipped.`));
  const msg = el('p', 'sub'); msg.setAttribute('role', 'status'); msg.id = 'tech-msg';
  const grid = el('div', 'techgrid');
  const render = () => {
    grid.replaceChildren();
    for (const t of TECHS) {
      const unlocked = save.tech.unlocked.includes(t.id), on = save.tech.equipped.includes(t.id);
      const c = el('div', 'tech' + (on ? ' on' : '') + (unlocked ? '' : ' locked'));
      c.appendChild(el('span', 'name', t.name));
      c.appendChild(el('span', 'teach', t.effect));
      c.appendChild(el('span', 'teach', unlocked ? (save.tech.fresh.includes(t.id) ? 'New!' : 'Unlocked') : `Locked: ${t.unlock} (${progressText(t.id)})`));
      const b = el('button', on ? 'primary' : '', on ? 'Unequip' : 'Equip'); b.type = 'button'; b.disabled = !unlocked;
      b.setAttribute('aria-label', `${on ? 'Unequip' : 'Equip'} ${t.name}`);
      b.addEventListener('click', () => { msg.textContent = toggleEquip(t.id); render(); (grid.querySelectorAll('.tech')[TECHS.indexOf(t)]?.querySelector('button') as HTMLButtonElement | null)?.focus({ preventScroll: true }); });
      c.appendChild(b);
      grid.appendChild(c);
    }
  };
  render();
  save.tech.fresh = [];
  s.append(msg, grid);
  const back = el('button', 'primary', 'Back to rooms (Esc)'); back.type = 'button'; back.addEventListener('click', cb.back);
  s.appendChild(back);
  (grid.querySelector('button:not(:disabled)') as HTMLButtonElement | null ?? back).focus({ preventScroll: true });
}

export interface ResultInfo {
  level: Level; time: number; medal: 1 | 2 | 3; best: number; newBest: boolean;
  order: string[]; bestOrder: string[]; hasNext: boolean; ending: boolean;
  /** Techniques used this run, techniques unlocked by it, and a line about the ghost (if one was racing). */
  techs: TechId[]; unlocked: TechId[]; ghostLine: string | null;
  /** An assist was on: capped at bronze, no time or ghost saved. */
  assisted: boolean;
  /** Shown once the stage has gold: the hidden Master time, and whether this run beat it. */
  master: { time: number; beaten: boolean; now: boolean } | null;
  /** Offer "Show a hint" (8 attempts without gold). */
  hint: boolean;
}
export interface ResultCbs { retry(): void; next(): void; rooms(): void; hint?(): void }

export function showResults(r: ResultInfo, cb: ResultCbs): void {
  const s = screen('results');
  s.appendChild(el('h2', '', `${r.level.name}: cleared`));
  const tbig = el('div', 'timebig', fmtTime(r.time));
  tbig.setAttribute('aria-label', `Time ${fmtTime(r.time)}`);
  s.appendChild(tbig);
  const mb = el('div', 'medalbig'); const m = el('span', 'medal'); m.dataset.m = String(r.medal); m.setAttribute('aria-hidden', 'true');
  mb.append(m, el('span', '', `${MEDAL_NAME[r.medal]} medal`)); s.appendChild(mb);
  if (!calmMotion()) {
    // the time counts up, then the medal is stamped on (with a sting for gold)
    const dur = 900;
    mb.classList.add('stamp');
    let last = 0; const t0 = performance.now();
    const step = (now: number) => {
      if (!alive(tbig)) return;
      const k = Math.min(1, (now - t0) / dur);
      tbig.textContent = fmtTime(r.time * (1 - (1 - k) ** 3));
      if (k < 1 && now - last > 60) { last = now; uiSound?.('tick'); }
      if (k < 1) requestAnimationFrame(step);
    };
    tbig.textContent = fmtTime(0);
    requestAnimationFrame(step);
    setTimeout(() => { if (alive(tbig)) tbig.textContent = fmtTime(r.time); }, dur + 150);
    setTimeout(() => { if (!alive(mb)) return; uiSound?.('stamp'); if (r.medal === 3 && !r.assisted) uiSound?.('gold'); }, dur + 40);
  }
  const med = MEDALS[r.level.id];
  if (med) s.appendChild(el('p', 'sub', `Gold under ${fmtTime(med.gold)} · Silver under ${fmtTime(med.silver)} (bot-derived estimates)`));
  if (r.assisted) s.appendChild(el('p', 'sub', 'Assist on: capped at bronze, and this time and run are not saved.'));
  else {
    const bp = el('p', 'sub');
    if (r.newBest) bp.appendChild(el('span', 'newbest flash', 'New best!'));
    else bp.textContent = `Best ${fmtTime(r.best)}`;
    s.appendChild(bp);
  }
  if (r.master) s.appendChild(el('p', r.master.now ? 'newbest' : 'sub', r.master.now ? `MASTER! You beat the Master time (${fmtTime(r.master.time)}). Badge earned.` : r.master.beaten ? `Master badge held. Master time ${fmtTime(r.master.time)}.` : `Master time ${fmtTime(r.master.time)}: beat it for a Master badge.`));
  if (r.ghostLine) s.appendChild(el('p', 'sub', r.ghostLine));
  if (r.techs.length) s.appendChild(el('p', 'sub', `Techniques used: ${techNames(r.techs)}`));
  if (r.unlocked.length) s.appendChild(el('p', 'newbest', `Technique unlocked: ${techNames(r.unlocked)}. Equip it from the room list.`));
  s.appendChild(orderRow('This run', r.order));
  s.appendChild(orderRow(r.newBest ? 'Best (now)' : 'Best run', r.bestOrder));
  const row = el('div', 'btnrow');
  const retry = kbdBtn(r.ending ? '' : 'primary', 'Retry', promptKey('restart')); retry.addEventListener('click', cb.retry);
  const rooms = kbdBtn(r.ending ? 'primary' : '', r.ending ? 'See the ending' : 'Rooms', 'Esc'); rooms.addEventListener('click', cb.rooms);
  if (r.ending) row.appendChild(rooms);
  row.appendChild(retry);
  if (r.hasNext) { const n = kbdBtn('', 'Next room', 'N'); n.addEventListener('click', cb.next); row.appendChild(n); }
  if (!r.ending) row.appendChild(rooms);
  s.appendChild(row);
  if (r.hint && cb.hint) { const hb = el('button', '', 'Show a hint'); hb.type = 'button'; hb.addEventListener('click', cb.hint); const hr = el('div', 'btnrow'); hr.appendChild(hb); s.appendChild(hr); s.appendChild(el('p', 'sub', 'You have tried this room 8 times without gold. The next attempt marks the first two kills of a gold route.')); }
  (r.ending ? rooms : retry).focus({ preventScroll: true });
}

export function showDead(level: Level, time: number, order: string[], unlocked: TechId[], cb: ResultCbs, hint = false, tip: string | null = null): void {
  const s = screen('dead');
  s.classList.add('dead');
  s.appendChild(el('h2', '', 'Knocked out'));
  s.appendChild(el('p', '', `${level.name} · ${fmtTime(time)}`));
  s.appendChild(orderRow('So far', order));
  if (unlocked.length) s.appendChild(el('p', 'newbest', `Technique unlocked: ${techNames(unlocked)}.`));
  const row = el('div', 'btnrow');
  const retry = kbdBtn('primary', 'Retry', promptKey('restart')); retry.addEventListener('click', cb.retry);
  const rooms = kbdBtn('', 'Rooms', 'Esc'); rooms.addEventListener('click', cb.rooms);
  row.append(retry, rooms);
  if (hint && cb.hint) { const hb = el('button', '', 'Show a hint'); hb.type = 'button'; hb.addEventListener('click', cb.hint); row.appendChild(hb); }
  s.appendChild(row);
  if (tip) s.appendChild(el('p', 'sub', tip));
  retry.focus({ preventScroll: true });
}

export interface PauseCbs { resume(): void; restart(): void; rooms(): void }
export function showPause(cb: PauseCbs, gauntlet = false): void {
  const s = screen('pause');
  s.appendChild(el('h2', '', 'Paused'));
  const row = el('div', 'btnrow');
  const a = kbdBtn('primary', 'Resume', 'Esc'); a.addEventListener('click', cb.resume);
  const b = kbdBtn('', 'Restart', promptKey('restart')); b.addEventListener('click', cb.restart);
  const c = el('button', '', gauntlet ? 'Leave the run (saved)' : 'Rooms'); c.type = 'button'; c.addEventListener('click', cb.rooms);
  row.append(a, b, c); s.appendChild(row);
  s.appendChild(el('p', 'sub', 'Settings (sound, controls, assists, delete save) are under the gear at the top.'));
  a.focus({ preventScroll: true });
}

// ---------------------------------------------------------------------------- Gauntlet

export interface GauntletMenuCbs { start(): void; resume(): void; abandon(): void; back(): void }

const boostLine = (b: BoostId): string => BOOST_BY_ID[b].name;
const roomLabel = (run: GauntletRun): string => `Room ${run.room + 1} of ${ROOMS_PER_LAP + 1}${isBossRoom(run) ? ' (boss)' : ''}`;

export function showGauntletMenu(cb: GauntletMenuCbs): void {
  const s = screen('gauntlet');
  const g = save.gauntlet, run = g.run;
  s.appendChild(el('h1', '', 'Gauntlet'));
  s.appendChild(el('p', 'sub', 'Eight rooms you have cleared, then a boss, in random order on one health bar. Hearts carry over; a clear under the silver time restores one. Pick a boost after every room. Beat the boss and the next lap starts with +1 enemy health.'));
  const list = el('ul', 'endstats');
  const row = (k: string, v: string) => { const li = el('li'); li.append(el('span', 'k', k), el('span', 'v', v)); list.appendChild(li); };
  row('Best score', String(g.bestScore)); row('Best lap', String(g.bestLap));
  if (run) {
    row('Current run', `Lap ${run.lap}, ${roomLabel(run)}`);
    row('Hearts', `${run.hp} of ${run.maxHp}`); row('Score', String(run.score));
    row('Boosts', run.boosts.length ? run.boosts.map(boostLine).join(', ') : 'none yet');
    if (run.assisted) row('Assist', 'on (no record)');
  }
  s.appendChild(list);
  const btns = el('div', 'btnrow');
  let first: HTMLButtonElement;
  if (run) {
    first = el('button', 'primary', run.phase === 'pick' ? 'Resume (choose a boost)' : 'Resume run'); first.type = 'button'; first.addEventListener('click', cb.resume);
    const ab = el('button', '', 'Abandon run'); ab.type = 'button';
    let armed = false;
    ab.addEventListener('click', () => { if (!armed) { armed = true; ab.textContent = 'Click again to abandon'; return; } cb.abandon(); });
    btns.append(first, ab);
    s.appendChild(el('p', 'sub', 'Leaving or reloading puts you back at the start of the current room with the hearts and boosts you had then.'));
  } else { first = el('button', 'primary', 'Start a run'); first.type = 'button'; first.addEventListener('click', cb.start); btns.appendChild(first); }
  const back = el('button', '', 'Back (Esc)'); back.type = 'button'; back.addEventListener('click', cb.back);
  btns.appendChild(back);
  s.insertBefore(btns, null);
  first.focus({ preventScroll: true });
}

export interface PickCbs { pick(b: BoostId | null): void; leave(): void }

/** After a Gauntlet room: what it gave, then three boosts to choose from. */
export function showBoostPick(run: GauntletRun, cb: PickCbs): void {
  const s = screen('pick');
  const gain = run.lastGain;
  s.appendChild(el('h2', '', isBossRoom(run) ? 'Boss down' : 'Room cleared'));
  if (gain) s.appendChild(el('p', 'sub', `${gain.name}: ${fmtTime(gain.time)} (silver ${fmtTime(gain.silver)})  ·  +${gain.points} points${gain.heart ? '  ·  under silver: +1 heart' : ''}`));
  s.appendChild(el('p', 'sub', `Score ${run.score}  ·  Hearts ${run.hp} of ${run.maxHp}  ·  Lap ${run.lap}  ·  ${run.cleared} room${run.cleared === 1 ? '' : 's'} cleared${isBossRoom(run) ? '  ·  next: lap ' + (run.lap + 1) + ', enemies +1 health' : ''}`));
  const grid = el('div', 'techgrid boosts');
  if (!run.offer.length) {
    s.appendChild(el('p', '', 'Every boost is taken.'));
    const go = el('button', 'primary', 'Next room'); go.type = 'button'; go.addEventListener('click', () => cb.pick(null)); s.appendChild(go);
    go.focus({ preventScroll: true });
    return;
  }
  s.appendChild(el('p', '', 'Pick one boost'));
  for (const id of run.offer) {
    const b = BOOST_BY_ID[id];
    const c = el('div', 'tech boost');
    const head = el('div', 'boosthead'); head.append(boostIcon(id, s), el('span', 'name', b.name));
    c.append(head, el('span', 'teach', b.text));
    const take = el('button', 'primary', 'Take'); take.type = 'button'; take.setAttribute('aria-label', `Take ${b.name}: ${b.text}`);
    take.addEventListener('click', () => cb.pick(id));
    c.appendChild(take); grid.appendChild(c);
  }
  s.appendChild(grid);
  const leave = el('button', '', 'Leave the run (saved)'); leave.type = 'button'; leave.addEventListener('click', cb.leave);
  s.appendChild(leave);
  (grid.querySelector('button') as HTMLButtonElement).focus({ preventScroll: true });
}

export interface OverCbs { again(): void; menu(): void }
export function showGauntletOver(run: GauntletRun, abandoned: boolean, rec: { newScore: boolean; newLap: boolean }, cb: OverCbs): void {
  const s = screen('gover');
  s.classList.add('dead');
  s.appendChild(el('h2', '', abandoned ? 'Run abandoned' : 'Run over'));
  const list = el('ul', 'endstats');
  const row = (k: string, v: string) => { const li = el('li'); li.append(el('span', 'k', k), el('span', 'v', v)); list.appendChild(li); };
  row('Score', String(run.score)); row('Lap reached', String(run.lap)); row('Rooms cleared', String(run.cleared));
  row('Boosts', run.boosts.length ? run.boosts.map(boostLine).join(', ') : 'none');
  row('Best score', String(save.gauntlet.bestScore)); row('Best lap', String(save.gauntlet.bestLap));
  s.appendChild(list);
  if (rec.newScore || rec.newLap) s.appendChild(el('p', 'newbest', `New best ${rec.newScore ? 'score' : ''}${rec.newScore && rec.newLap ? ' and ' : ''}${rec.newLap ? 'lap' : ''}!`));
  if (run.assisted) s.appendChild(el('p', 'sub', 'Assist was on: this run sets no record.'));
  const btns = el('div', 'btnrow');
  const again = el('button', 'primary', 'New run'); again.type = 'button'; again.addEventListener('click', cb.again);
  const menu = el('button', '', 'Back to the rooms (Esc)'); menu.type = 'button'; menu.addEventListener('click', cb.menu);
  btns.append(again, menu); s.appendChild(btns);
  again.focus({ preventScroll: true });
}
