import type { Level, Platform } from '../data/types';
import { DEFAULT_THEME, type ThemeId } from '../data/themes';
import type { FighterArt } from './art';
import type { Bomb, Proj } from '../sim/types';

export type Ctx = CanvasRenderingContext2D;
export type BoxKind = 's' | 'm' | 'a' | 'h';

/** How the canvas HUD looks in one theme: same information and positions everywhere, only boxes, fonts and colours change. */
export interface HudStyle {
  family: string; weight: string;
  /** font size multiplier (pixel and mono fonts are wider than the system font the layout was made for) */
  k: number; upper: boolean;
  text: string; dim: string; atext: string; gold: string; ghost: string; hl: string;
  heart: string; heartLine: string; heartEmpty: string;
  key: string; keyText: string; keyRound: boolean; keyLine: string | null;
  /** boss bar fill and its empty part */
  bar: string; barBack: string;
  ink: string;
  stroke: { w: number; color: string } | null;
  /** true: icons keep their move's colour; false: icons use the theme's own highlight colour (the move colour is shown as a swatch only) */
  moveColors: boolean;
  box(c: Ctx, x: number, y: number, w: number, h: number, kind: BoxKind): void;
}

/** Colours and fonts the shared world drawing (telegraphs, bombs, text, bubble) takes from the theme. */
export interface WorldStyle {
  family: string; weight: string;
  ink: string;
  /** 'r,g,b' of danger zones, and [base, gain] alpha of their fill and outline */
  danger: string; teleFill: [number, number]; teleLine: [number, number];
  /** low-res themes: fill danger zones with a pixel stipple (denser as the strike nears) instead of a see-through tint */
  stipple?: boolean;
  /** hurt vignette colour 'r,g,b' */
  hurt: string;
  /** crumbling floors: [plank, lit top edge, cracks] and the cool tint of Stillness 'r,g,b' */
  plank: [string, string, string];
  cool: string;
}

export interface SceneArgs { level: Level; plats: Platform[]; cam: number; clock: number; motion: number }

/** What the renderer asks of a theme. Everything about looks lives behind this. */
export interface Theme {
  readonly id: ThemeId;
  readonly smooth: boolean;
  art: FighterArt;
  readonly hud: HudStyle;
  readonly world: WorldStyle;
  /** The world is drawn small and scaled up (the six-colour theme): text and badges are then drawn after the scale-up. */
  readonly lowRes: boolean;
  /** Build the scenery for a room. */
  setLevel(level: Level): void;
  /** Returns the context the world is drawn on, with a transform that maps the game's 960 x 540 units. */
  beginWorld(main: Ctx, scale: number, canvasW: number, canvasH: number): Ctx;
  /** Background, pits, floors, gantries. */
  drawScene(c: Ctx, a: SceneArgs): void;
  /** Finish the world (palette pass and scale-up for low-res themes). The main context is left with an identity transform. */
  endWorld(main: Ctx, canvasW: number, canvasH: number): void;
  /** Custom knife and bomb pictures; return false to use the shared drawing. */
  drawKnife?(c: Ctx, k: Proj): boolean;
  drawBomb?(c: Ctx, b: Bomb, by: number): boolean;
  /** The explosion sheet (80 px frames) of the old art, if this theme has one. */
  readonly boom?: CanvasImageSource | null;
  /** The context for text, badges and the HUD (low-res themes force every colour into their palette here). */
  overlayCtx?(main: Ctx): Ctx;
}

// ---------------------------------------------------------------------------------------------- HUD styles

const rr = Math.round;

/** Square-cornered box with the corners cut (a pixel-art frame). */
function notch(c: Ctx, x: number, y: number, w: number, h: number, p: number, line: string, fill: string): void {
  x = rr(x); y = rr(y); w = rr(w); h = rr(h);
  c.fillStyle = line; c.fillRect(x + p, y, w - 2 * p, h); c.fillRect(x, y + p, w, h - 2 * p);
  c.fillStyle = fill; c.fillRect(x + p, y + p, w - 2 * p, h - 2 * p);
}

const MONO = "'Lucida Console', 'Courier New', ui-monospace, Consolas, monospace";

const SIX = { ink: '#14101f', cream: '#fff1cf', orange: '#ffb25a', red: '#e8433f', purple: '#3b2350', mag: '#7a2f5c' };

const six: HudStyle = {
  family: MONO, weight: '700', k: 0.9, upper: true,
  text: SIX.cream, dim: SIX.cream, atext: SIX.cream, gold: SIX.orange, ghost: SIX.cream, hl: SIX.cream,
  heart: SIX.red, heartLine: SIX.cream, heartEmpty: SIX.purple,
  key: SIX.cream, keyText: SIX.ink, keyRound: false, keyLine: null,
  bar: SIX.red, barBack: SIX.purple, ink: SIX.ink, stroke: null, moveColors: false,
  // the active card is framed in red (cream text on a red fill would only reach 3.5:1)
  box: (c, x, y, w, h, k) => { if (k === 'a') { notch(c, x - 2, y - 2, w + 4, h + 4, 3, SIX.red, SIX.ink); notch(c, x + 1, y + 1, w - 2, h - 2, 2, SIX.cream, SIX.ink); } else notch(c, x, y, w, h, 3, SIX.cream, k === 'h' ? SIX.purple : SIX.ink); },
};

const bit8: HudStyle = {
  family: MONO, weight: '700', k: 0.9, upper: true,
  text: '#ffffff', dim: '#bdbdbd', atext: '#ffffff', gold: '#ffff55', ghost: '#ffff55', hl: '#ffff55',
  heart: '#ff5555', heartLine: '#ffffff', heartEmpty: '#000000',
  key: '#ffff55', keyText: '#000000', keyRound: false, keyLine: null,
  bar: '#ff5555', barBack: '#000000', ink: '#000000', stroke: null, moveColors: true,
  box: (c, x, y, w, h, k) => notch(c, x, y, w, h, 5, '#ffffff', k === 'a' ? '#aa0000' : '#000000'),
};

const K_BEACH = '#2a1f1a';
const beach: HudStyle = {
  family: "'Comic Sans MS', 'Comic Neue', 'Chalkboard SE', 'Trebuchet MS', cursive, sans-serif", weight: '800', k: 0.98, upper: false,
  text: K_BEACH, dim: K_BEACH, atext: K_BEACH, gold: '#a8362a', ghost: '#1d5a66', hl: K_BEACH,
  heart: '#e8483c', heartLine: K_BEACH, heartEmpty: '#fff8e8',
  key: '#e8483c', keyText: '#ffffff', keyRound: true, keyLine: K_BEACH,
  bar: '#e8483c', barBack: '#fff8e8', ink: K_BEACH, stroke: null, moveColors: true,
  box: (c, x, y, w, h, k) => {
    c.beginPath(); c.moveTo(x + 2, y); c.lineTo(x + w - 1, y + 2); c.lineTo(x + w, y + h - 1); c.lineTo(x, y + h); c.closePath();
    c.fillStyle = k === 'a' ? '#ffd23f' : k === 'h' ? '#fff8e8' : '#ffffff'; c.fill();
    c.lineWidth = 3.4; c.lineJoin = 'round'; c.strokeStyle = K_BEACH; c.stroke();
  },
};

const office: HudStyle = {
  family: "'Arial Black', 'Segoe UI Black', 'Helvetica Neue', Arial, sans-serif", weight: '900', k: 0.8, upper: true,
  text: '#24323f', dim: '#24323f', atext: '#f4f1e4', gold: '#8a4310', ghost: '#1d4f66', hl: '#ffcf6a',
  heart: '#c8402f', heartLine: '#24323f', heartEmpty: '#d8d4c4',
  key: '#f4f1e4', keyText: '#b0301f', keyRound: false, keyLine: '#24323f',
  bar: '#c8402f', barBack: '#d8d4c4', ink: '#24323f', stroke: null, moveColors: true,
  box: (c, x, y, w, h, k) => {
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + 4, y + 4, w, h);
    c.fillStyle = k === 'a' ? '#24323f' : k === 'h' ? '#d8d4c4' : '#f4f1e4'; c.fillRect(x, y, w, h);
    c.fillStyle = k === 'a' ? '#c8402f' : '#7d8a94'; c.fillRect(x, y, w, 6);
  },
};

const nineties: HudStyle = {
  family: "Georgia, 'Times New Roman', Times, serif", weight: '700', k: 0.88, upper: true,
  text: '#fff6d8', dim: '#e6dfcb', atext: '#fff6d8', gold: '#ffd24a', ghost: '#bfeaff', hl: '#ffd24a',
  heart: '#e02a2a', heartLine: '#ffe0a0', heartEmpty: '#3a3a44',
  key: '#e0b850', keyText: '#3a0a0a', keyRound: false, keyLine: null,
  bar: '#e02a2a', barBack: '#2a2a32', ink: '#000000', stroke: { w: 2.4, color: '#000000' }, moveColors: true,
  box: (c, x, y, w, h, k) => {
    const g = c.createLinearGradient(0, y, 0, y + h);
    if (k === 'a') { g.addColorStop(0, 'rgb(150,20,24)'); g.addColorStop(1, 'rgb(40,8,10)'); } else { g.addColorStop(0, 'rgb(70,72,84)'); g.addColorStop(1, 'rgb(20,20,26)'); }
    c.fillStyle = g; c.fillRect(x, y, w, h);
    c.strokeStyle = '#e0b850'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
    c.strokeStyle = '#4a3410'; c.lineWidth = 1; c.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);
  },
};

const samurai: HudStyle = {
  family: MONO, weight: '700', k: 0.9, upper: true,
  text: '#fff0d0', dim: '#e8c8b0', atext: '#fff0d0', gold: '#ffc86a', ghost: '#ffe9b0', hl: '#ffe9b0',
  heart: '#e8433f', heartLine: '#ffe9b0', heartEmpty: '#2a1230',
  key: '#ffc86a', keyText: '#1c0c22', keyRound: false, keyLine: null,
  bar: '#e8433f', barBack: '#2a1230', ink: '#1c0c22', stroke: null, moveColors: true,
  box: (c, x, y, w, h, k) => notch(c, x, y, w, h, 3, '#ffc86a', k === 'a' ? '#8a1f2c' : k === 'h' ? '#2a1230' : '#1c0c22'),
};

export const HUD_STYLES: Record<ThemeId, HudStyle> = { six, bit8, beach, office, nineties, samurai };

const world = (h: HudStyle, over: Partial<WorldStyle> = {}): WorldStyle => ({
  family: h.family, weight: h.weight, ink: h.ink, danger: '255,60,70', teleFill: [0.07, 0.2], teleLine: [0.25, 0.5], hurt: '255,40,60', plank: ['#8a6440', '#d2ab72', '#1a1008'], cool: '90,150,255', ...over,
});
export const WORLD_STYLES: Record<ThemeId, WorldStyle> = {
  // low-res: a stronger fill so the danger zone survives the palette pass
  six: world(six, { danger: '232,67,63', teleFill: [0.4, 0.3], teleLine: [0.85, 0.15], hurt: '232,67,63', ink: '#14101f', stipple: true, plank: ['#7a2f5c', '#ffb25a', '#14101f'], cool: '59,35,80' }),
  bit8: world(bit8, { ink: '#000000' }),
  beach: world(beach, { ink: K_BEACH, teleFill: [0.12, 0.22] }),
  office: world(office),
  nineties: world(nineties, { ink: '#000000' }),
  samurai: world(samurai),
};

export const FALLBACK_THEME: ThemeId = DEFAULT_THEME;
