import { MEDALS } from '../data/medals';
import type { TechId } from '../data/techniques';
import { DEFAULT_THEME, isThemeId, type ThemeId } from '../data/themes';
import type { GauntletSave } from './gauntlet';

export const STORAGE_PREFIX = 'prototype-lab:007-borrowed-fists:';
const SAVE_KEY = STORAGE_PREFIX + 'save-v1';
/** 2 adds ghosts' hash and techniques, deeds and the ghost setting. 3 adds key bindings, assists, Master badges, hint counters and the Gauntlet. Older saves load as they are (same key) and are filled in. */
const SAVE_VERSION = 3;
export const SAVE_ENABLED = !new URLSearchParams(location.search).has('capture');

export interface StageRec {
  best: number;
  medal: 1 | 2 | 3;
  /** Kill order of the best run: 'k:boxer' for a finish, 'b:jab' for a burned move. */
  order: string[];
  /** Best run's inputs, run-length encoded [mask, count, ...]: the ghost replays this. */
  rle: number[];
  clears: number;
  /** simHash of the room and tuning the run was recorded on; a ghost is shown only while it still matches. Missing on saves from before 0.6. */
  hash?: string;
  /** Techniques equipped for the best run (they are part of the recording). */
  tech?: TechId[];
  /** A slower run recorded on the current layout, kept when the saved best is from an older layout, so a ghost can still race you. */
  alt?: { time: number; rle: number[]; tech: TechId[]; hash: string };
  /** Version 3: the Master time was beaten on this stage (never by an assisted run). */
  master?: boolean;
  /** Version 3: only cleared with assists on: it counts for progress and the story but holds no real time, medal above bronze or ghost. */
  assistOnly?: boolean;
}
export interface Assists { hearts: boolean; slow: boolean; gates: boolean }
export interface Deeds { burns: number; refills: number; pits: number; air: number; burnKills: number; shoveRoom: number; steal3: number; /** hearts lost, all attempts */ hearts: number; /** a Night Train room cleared with shoves only */ shoveD3: number }
export interface Attempt { s: string; r: 'win' | 'dead' | 'restart'; t: number; k: string[]; burns: number; hits: number; at: number }
export interface SaveData {
  settings: { sound: boolean; music: boolean; shake: boolean; ghost: boolean; /** art theme id; unknown values fall back to the default */ theme: ThemeId; /** version 3: the key codes of each action (missing actions use the defaults) */ keys: Record<string, string[]>; assist: Assists };
  stages: Record<string, StageRec>;
  log: Attempt[];
  seen: string[];
  deeds: Deeds;
  tech: { unlocked: TechId[]; equipped: TechId[]; /** unlocked but not yet seen on the equip screen */ fresh: TechId[] };
  /** The district tab last shown on the room list. */
  district: string;
  /** For the ending screen: enemies finished and hits plus burns per move, over every attempt (0 for saves from before). */
  totals: { finishes: number; moves: Record<string, number> };
  /** Version 3: attempts on each stage since its last gold (or ever), for the hint offer. Gauntlet rooms never count. */
  tries: Record<string, number>;
  gauntlet: GauntletSave;
}

const fresh = (): SaveData => ({
  settings: { sound: true, music: true, shake: true, ghost: true, theme: DEFAULT_THEME, keys: {}, assist: { hearts: false, slow: false, gates: false } }, stages: {}, log: [], seen: [],
  deeds: { burns: 0, refills: 0, pits: 0, air: 0, burnKills: 0, shoveRoom: 0, steal3: 0, hearts: 0, shoveD3: 0 },
  tech: { unlocked: [], equipped: [], fresh: [] }, district: 'D1',
  totals: { finishes: 0, moves: {} }, tries: {}, gauntlet: { run: null, bestScore: 0, bestLap: 0 },
});

let wiped = false;
export const save: SaveData = (() => {
  if (!SAVE_ENABLED) return fresh();
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    // versions 1 to 3 share one shape apart from fields added later, which `fresh()` fills in
    if (d && (d.v === 1 || d.v === 2 || d.v === SAVE_VERSION) && d.state) {
      const f = fresh(), st = d.state;
      const out = { ...f, ...st, settings: { ...f.settings, ...st.settings, keys: { ...(st.settings?.keys ?? {}) }, assist: { ...f.settings.assist, ...(st.settings?.assist ?? {}) } }, tries: { ...(st.tries ?? {}) }, gauntlet: { ...f.gauntlet, ...(st.gauntlet ?? {}) }, deeds: { ...f.deeds, ...st.deeds }, tech: { ...f.tech, ...st.tech }, totals: { finishes: st.totals?.finishes ?? 0, moves: { ...(st.totals?.moves ?? {}) } } } as SaveData;
      if (!isThemeId(out.settings.theme)) out.settings.theme = DEFAULT_THEME;
      return out;
    }
  } catch { /* missing, unreadable or blocked storage: start fresh */ }
  return fresh();
})();

export function commit(): void {
  if (!SAVE_ENABLED || wiped) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION, savedAt: Date.now(), state: save })); } catch { /* full or private mode */ }
}

/** Deletes every key this prototype stored. Reload afterwards: nothing is written again until then. */
export function clearAll(): void {
  if (!SAVE_ENABLED) return;
  wiped = true;
  try { Object.keys(localStorage).filter(k => k.startsWith(STORAGE_PREFIX)).forEach(k => localStorage.removeItem(k)); } catch { /* ignore */ }
}

export function logAttempt(a: Attempt): void {
  save.log.push(a);
  if (save.log.length > 200) save.log.splice(0, save.log.length - 200);
}

export function markSeen(key: string): boolean {
  if (save.seen.includes(key)) return false;
  save.seen.push(key); return true;
}

/** 3 gold, 2 silver, 1 bronze (any clear). Times come from data/medals.ts. */
export function medalFor(id: string, time: number): 1 | 2 | 3 {
  const m = MEDALS[id];
  if (!m) return 1;
  return time <= m.gold ? 3 : time <= m.silver ? 2 : 1;
}

if (SAVE_ENABLED) {
  addEventListener('pagehide', commit);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') commit(); });
}
