import { GROUND } from './tuning';
import type { Level, Mover, Platform } from './types';

/** A carriage roof (or floor). Same rules as ground; the gaps between carriages are pits. */
const car = (id: string, x0: number, x1: number, move?: Mover, y = GROUND): Platform => ({ id, x0, x1, y, kind: 'ground', ...(move ? { move } : {}) });
const deck = (id: string, x0: number, x1: number, y: number, move?: Mover): Platform => ({ id, x0, x1, y, kind: 'ledge', ...(move ? { move } : {}) });

/** District 3: Night Train. Shield Cop (bash, charge) and Bomber (bomb, blast jump), moving floors, low signal gantries. */
export const D3: Level[] = [
  {
    id: 'd3-1', district: 'D3', index: 1, look: 'roof', name: 'Get Behind a Shield', teaches: 'A Shield Cop blocks hits from the front. Run through it, or jump over it, and hit it from behind.',
    width: 1440,
    platforms: [car('a', 0, 1440)],
    start: { x: 330, plat: 'a' },
    enemies: [
      { kind: 'boxer', x: 110, plat: 'a' },
      { kind: 'shield', x: 640, plat: 'a' },
      { kind: 'kicker', x: 930, plat: 'a' },
      { kind: 'shield', x: 1160, plat: 'a' },
      { kind: 'boxer', x: 1360, plat: 'a' },
    ],
    links: [],
    routeBurns: ['bash', 'bomb'],
  },
  {
    id: 'd3-2', district: 'D3', index: 2, look: 'inside', name: 'Return a Bomb', teaches: 'Bombs hurt everyone. Bash a Bomber\'s bomb back and it goes off among them. The far carriage slides.',
    width: 1680,
    platforms: [car('a', 0, 760), car('b', 920, 1680, { amp: 60, period: 4.5 })],
    start: { x: 400, plat: 'a' },
    enemies: [
      { kind: 'shield', x: 120, plat: 'a', facing: 1 },
      { kind: 'bomber', x: 640, plat: 'a' },
      { kind: 'boxer', x: 1040, plat: 'b' },
      { kind: 'bomber', x: 1330, plat: 'b' },
      { kind: 'kicker', x: 1600, plat: 'b' },
    ],
    links: [{ from: 'a', to: 'b', kind: 'jump', standX: 750, dir: 1 }, { from: 'b', to: 'a', kind: 'jump', standX: 930, dir: -1 }],
    routeBurns: ['bash', 'bomb'],
  },
  {
    id: 'd3-3', district: 'D3', index: 3, look: 'roof', name: 'Blast Jump Between Cars', teaches: 'The gaps are too wide to jump: burn a Bomb ({burn}) for a Blast Jump that carries you across.',
    width: 2200,
    platforms: [car('a', 0, 600), car('b', 900, 1340, { amp: 80, period: 5 }), car('c', 1660, 2200)],
    start: { x: 420, plat: 'a' },
    enemies: [
      { kind: 'bomber', x: 30, plat: 'a', optional: true, respawn: { delay: 4, times: 3 } },
      { kind: 'boxer', x: 300, plat: 'a' },
      { kind: 'bomber', x: 960, plat: 'b', optional: true, respawn: { delay: 4, times: 3 } },
      { kind: 'shield', x: 1230, plat: 'b' },
      { kind: 'boxer', x: 1800, plat: 'c' },
      { kind: 'shield', x: 2050, plat: 'c' },
    ],
    links: [{ from: 'a', to: 'b', kind: 'blast', standX: 594, dir: 1 }, { from: 'b', to: 'c', kind: 'blast', standX: 1330, dir: 1 }],
    routeBurns: ['bomb', 'bash'],
  },
  {
    id: 'd3-4', district: 'D3', index: 4, look: 'roof', name: 'Charge a Crowd Off the Roof', teaches: 'Burn a Bash ({burn}) to Charge: everyone in front of you is carried off the end of the roof.',
    width: 1440,
    platforms: [car('a', 0, 1100)],
    start: { x: 560, plat: 'a' },
    enemies: [
      { kind: 'shield', x: 120, plat: 'a', facing: 1, respawn: { delay: 4, times: 3 } },
      { kind: 'boxer', x: 870, plat: 'a' },
      { kind: 'kicker', x: 930, plat: 'a' },
      { kind: 'boxer', x: 990, plat: 'a' },
      { kind: 'boxer', x: 1050, plat: 'a' },
    ],
    links: [],
    routeBurns: ['bash', 'bomb'],
  },
  {
    id: 'd3-5', district: 'D3', index: 5, look: 'inside', name: 'Signals You Must Duck Under', teaches: 'Low signal gantries: you cannot jump under them. No hopping over a shield there; get behind it on foot.',
    width: 1920,
    platforms: [car('a', 0, 1920)],
    lows: [{ x0: 470, x1: 760, y: 322 }, { x0: 1200, x1: 1490, y: 322 }],
    start: { x: 760, plat: 'a' },
    enemies: [
      { kind: 'boxer', x: 90, plat: 'a' },
      { kind: 'shield', x: 560, plat: 'a', facing: 1 },
      { kind: 'bomber', x: 1060, plat: 'a' },
      { kind: 'shield', x: 1330, plat: 'a' },
      { kind: 'kicker', x: 1840, plat: 'a' },
      { kind: 'boxer', x: 1250, plat: 'a' },
    ],
    links: [],
    routeBurns: ['bash', 'bomb'],
  },
  {
    id: 'd3-6', district: 'D3', index: 6, look: 'inside', name: 'Shields on Both Sides', teaches: 'A Shield Cop on each side of you, and the one you pass is behind you again in a moment.',
    width: 1440,
    platforms: [car('a', 0, 1440)],
    start: { x: 720, plat: 'a' },
    enemies: [
      { kind: 'shield', x: 330, plat: 'a', facing: 1 },
      { kind: 'shield', x: 1110, plat: 'a' },
      { kind: 'boxer', x: 90, plat: 'a' },
      { kind: 'bomber', x: 1330, plat: 'a' },
      { kind: 'kicker', x: 560, plat: 'a' },
      { kind: 'boxer', x: 880, plat: 'a' },
    ],
    links: [],
    routeBurns: ['bash', 'bomb'],
  },
  {
    id: 'd3-7', district: 'D3', index: 7, look: 'roof', name: 'District Exam', teaches: 'Everything: moving cars, a blast jump, shields, bombs and a crowd at the end of the train.',
    width: 2500,
    platforms: [car('a', 0, 640), car('b', 940, 1560, { amp: 70, period: 5 }), car('c', 1880, 2500)],
    start: { x: 400, plat: 'a' },
    enemies: [
      { kind: 'bomber', x: 40, plat: 'a' },
      { kind: 'shield', x: 170, plat: 'a', facing: 1 },
      { kind: 'wrestler', x: 1100, plat: 'b' },
      { kind: 'bomber', x: 1400, plat: 'b' },
      { kind: 'shield', x: 2000, plat: 'c' },
      { kind: 'boxer', x: 2240, plat: 'c' },
    ],
    links: [{ from: 'a', to: 'b', kind: 'blast', standX: 634, dir: 1 }, { from: 'b', to: 'c', kind: 'blast', standX: 1550, dir: 1 }],
    routeBurns: ['bomb', 'bash'],
  },
  {
    id: 'd3-boss', district: 'D3', index: 8, look: 'roof', name: 'The Conductor', teaches: 'Boss. Shielded from the front. Hit him twice from behind, then get clear: he spins round and charges. Or use the catwalks and his own bombs.',
    width: 1440,
    platforms: [car('g', 0, 1440), deck('l', 230, 530, 350, { amp: 110, period: 6 }), deck('r', 910, 1210, 350, { amp: -110, period: 6 })],
    start: { x: 640, plat: 'g' },
    enemies: [
      { kind: 'conductor', x: 1100, plat: 'g', aggro: true },
    ],
    links: [],
    routeBurns: ['bash', 'bomb'],
    boss: {
      drops: [{ atHp: 10, move: 'bomb' }, { atHp: 5, move: 'bash' }],
      helperFirst: 3,
      helperEvery: 6,
      helperCycle: [{ kind: 'bomber', x: 1400 }, { kind: 'boxer', x: 40 }, { kind: 'bomber', x: 40 }, { kind: 'kicker', x: 1400 }, { kind: 'boxer', x: 40 }],
      maxHelpers: 3,
    },
  },
];
