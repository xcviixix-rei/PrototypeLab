import { save } from './save';

/** Every action with a key binding (Esc, pause and menu back, is fixed). */
export type Action = 'left' | 'right' | 'jump' | 'hit' | 'burn' | 'swap' | 'restart';
export const ACTIONS: { id: Action; label: string; slots: number }[] = [
  { id: 'left', label: 'Move left', slots: 2 },
  { id: 'right', label: 'Move right', slots: 2 },
  { id: 'jump', label: 'Jump', slots: 3 },
  { id: 'hit', label: 'Hit with the active move', slots: 2 },
  { id: 'burn', label: 'Burn the active move', slots: 2 },
  { id: 'swap', label: 'Swap active and held', slots: 2 },
  { id: 'restart', label: 'Restart the room', slots: 2 },
];
/** '' is an empty slot. Jump keeps its three old keys (Space, W, Up). */
export const DEFAULT_KEYS: Record<Action, string[]> = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], jump: ['Space', 'KeyW', 'ArrowUp'],
  hit: ['KeyJ', 'KeyZ'], burn: ['KeyK', 'KeyX'], swap: ['KeyL', 'KeyC'], restart: ['KeyR', ''],
};

/** The bindings in use: the saved ones, with the defaults filling anything missing or malformed. */
export function bindings(): Record<Action, string[]> {
  const out = {} as Record<Action, string[]>;
  for (const a of ACTIONS) {
    const saved = save.settings.keys[a.id];
    out[a.id] = Array.from({ length: a.slots }, (_, i) => (Array.isArray(saved) && typeof saved[i] === 'string' ? saved[i] : DEFAULT_KEYS[a.id][i] ?? ''));
  }
  return out;
}
let map: Map<string, Action> | null = null;
const rebuild = (): Map<string, Action> => { const m = new Map<string, Action>(); const b = bindings(); for (const a of ACTIONS) for (const k of b[a.id]) if (k) m.set(k, a.id); return map = m; };
/** Which action a key code triggers, if any. */
export const actionOfKey = (code: string): Action | undefined => (map ?? rebuild()).get(code);
export const keysOf = (a: Action): string[] => bindings()[a].filter(Boolean);

/** Keys that cannot be bound: Esc is pause and back, modifiers alone are not keys to press. */
export const RESERVED = new Set(['Escape', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'ContextMenu', 'Tab']);

/** Binds `code` to a slot. A key already used elsewhere swaps places with the one it replaces. Returns the action it was swapped with, if any. */
export function rebind(action: Action, slot: number, code: string): Action | null {
  if (RESERVED.has(code)) return null;
  const b = bindings();
  if (code === '') { b[action][slot] = ''; save.settings.keys = b; map = null; return null; }
  const old = b[action][slot];
  let swapped: Action | null = null;
  for (const a of ACTIONS) for (let i = 0; i < a.slots; i++) {
    if (b[a.id][i] === code && !(a.id === action && i === slot)) { b[a.id][i] = old; swapped = a.id === action ? null : a.id; }
  }
  b[action][slot] = code;
  save.settings.keys = b; map = null;
  return swapped;
}
export function resetKeys(): void { save.settings.keys = {}; map = null; }
export const keysChanged = (): void => { map = null; };

/** A short name for a key code: A, 1, Space, ←, F5. */
export function keyName(code: string): string {
  if (!code) return '';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num' + code.slice(6).replace('Multiply', '*').replace('Divide', '/').replace('Subtract', '-').replace('Add', '+').replace('Decimal', '.');
  const N: Record<string, string> = { Space: 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Enter: 'Enter', Backspace: 'Bksp', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', ShiftLeft: 'Shift', ShiftRight: 'Shift', CapsLock: 'Caps' };
  return N[code] ?? code;
}

// ---------------------------------------------------------------------------- gamepad

/** The last thing the player pressed: prompts name keys or pad buttons accordingly. */
let lastDevice: 'key' | 'pad' = 'key';
export const usingPad = (): boolean => lastDevice === 'pad';
export const noteKey = (): void => { lastDevice = 'key'; };

/** Standard mapping: A jump, X hit, B burn, Y swap (and the bumpers), Back restart, Start pause. */
export const PAD_NAMES: Record<Action, string> = { left: 'Stick', right: 'Stick', jump: 'A', hit: 'X', burn: 'B', swap: 'Y', restart: 'Back' };
/** What a prompt shows for an action: its first key, or the pad button when the pad was used last. */
export function promptKey(a: Action): string {
  if (lastDevice === 'pad') return PAD_NAMES[a];
  return keyName(keysOf(a)[0] ?? '') || '(unbound)';
}

export interface PadFrame {
  /** Held directions this frame. */
  left: boolean; right: boolean; up: boolean; down: boolean;
  /** Edges (pressed this frame; directions repeat while held, for menus). */
  jump: boolean; hit: boolean; burn: boolean; swap: boolean; start: boolean; back: boolean; a: boolean; b: boolean;
  nLeft: boolean; nRight: boolean; nUp: boolean; nDown: boolean;
}
const prev: Record<string, boolean> = {};
const repeatAt: Record<string, number> = {};
const DEAD = 0.45;

/** Reads the first connected gamepad. Returns null when there is none. Call once per frame. */
export function pollPad(now: number): PadFrame | null {
  let gp: Gamepad | null = null;
  try { const pads = navigator.getGamepads?.() ?? []; for (const p of pads) if (p && p.connected) { gp = p; break; } } catch { return null; }
  if (!gp) { for (const k of Object.keys(prev)) prev[k] = false; return null; }
  const b = (i: number) => !!gp!.buttons[i]?.pressed;
  const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
  const raw = {
    left: b(14) || ax < -DEAD, right: b(15) || ax > DEAD, up: b(12) || ay < -DEAD, down: b(13) || ay > DEAD,
    a: b(0), b: b(1), x: b(2), y: b(3), lb: b(4), rb: b(5), back: b(8), start: b(9),
  };
  const edge = (k: string, v: boolean) => { const e = v && !prev[k]; prev[k] = v; return e; };
  const rep = (k: string, v: boolean) => {
    let e = false;
    if (v && !prev[k]) { e = true; repeatAt[k] = now + 380; } else if (v && now >= repeatAt[k]) { e = true; repeatAt[k] = now + 120; }
    prev[k] = v; return e;
  };
  const f: PadFrame = {
    left: raw.left, right: raw.right, up: raw.up, down: raw.down,
    jump: edge('a', raw.a), hit: edge('x', raw.x), burn: edge('b', raw.b), swap: edge('y', raw.y) || edge('lb', raw.lb) || edge('rb', raw.rb),
    start: edge('start', raw.start), back: edge('back', raw.back), a: false, b: false,
    nLeft: rep('nl', raw.left), nRight: rep('nr', raw.right), nUp: rep('nu', raw.up), nDown: rep('nd', raw.down),
  };
  f.a = f.jump; f.b = f.burn;
  const any = f.jump || f.hit || f.burn || f.swap || f.start || f.back || raw.left || raw.right || raw.up || raw.down;
  if (any) lastDevice = 'pad';
  return f;
}

/** Moves keyboard focus to the nearest focusable control in a direction (d-pad menus). */
export function moveFocus(root: ParentNode, dx: number, dy: number, extra: Element[] = []): void {
  const all = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), select, input:not([type=hidden]), a[href]'), ...(extra as HTMLElement[])]
    .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[hidden]'); });
  if (!all.length) return;
  const cur = all.includes(document.activeElement as HTMLElement) ? document.activeElement as HTMLElement : null;
  if (!cur) { all[0].focus({ preventScroll: false }); return; }
  const cr = cur.getBoundingClientRect(), cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;
  let best: HTMLElement | null = null, bs = Infinity;
  for (const e of all) {
    if (e === cur) continue;
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
    const along = x * dx + y * dy, across = Math.abs(dx ? y : x);
    if (along <= 2) continue;
    const s = along + across * 2.2;
    if (s < bs) { bs = s; best = e; }
  }
  best?.focus({ preventScroll: false });
}
