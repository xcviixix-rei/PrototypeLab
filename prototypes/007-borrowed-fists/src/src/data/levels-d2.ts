import { GROUND } from './tuning';
import type { Level, Platform } from './types';

/** A rooftop. Same rules as ground, drawn as a building top; gaps between roofs are pits. */
const roof = (id: string, x0: number, x1: number, y = GROUND): Platform => ({ id, x0, x1, y, kind: 'ground' });
/** A thin walkway, water tank or scaffold. */
const ledge = (id: string, x0: number, x1: number, y: number): Platform => ({ id, x0, x1, y, kind: 'ledge' });
const jumps = (a: string, b: string, ax: number, bx: number, ab: 1 | -1 = 1) => [
  { from: a, to: b, kind: 'jump' as const, standX: ax, dir: ab },
  { from: b, to: a, kind: 'jump' as const, standX: bx, dir: (-ab) as 1 | -1 },
];

/** District 2: Rooftops. Chain Thug (whip, pull) and Knifer (knife, swap). Gaps are pits: falling costs a heart. */
export const D2: Level[] = [
  {
    id: 'd2-1', district: 'D2', index: 1, name: 'Whip Across a Gap', teaches: 'Take the Chain Thug\'s Whip: it hits from 260 px, even across a gap.',
    width: 1440,
    platforms: [roof('a', 0, 620), roof('b', 780, 1440)],
    start: { x: 300, plat: 'a' },
    enemies: [
      { kind: 'boxer', x: 130, plat: 'a' },
      { kind: 'chain', x: 520, plat: 'a' },
      { kind: 'kicker', x: 900, plat: 'b' },
      { kind: 'boxer', x: 1120, plat: 'b' },
      { kind: 'chain', x: 1330, plat: 'b' },
    ],
    links: jumps('a', 'b', 612, 788),
    routeBurns: ['whip', 'knife'],
  },
  {
    id: 'd2-2', district: 'D2', index: 2, name: 'Pull Over the Pit', teaches: 'The pit is too wide to jump: burn the Whip ({burn}) to pull yourself across.',
    width: 1760,
    platforms: [roof('a', 0, 760), roof('b', 1100, 1720)],
    start: { x: 410, plat: 'a' },
    enemies: [
      { kind: 'chain', x: 20, plat: 'a', optional: true, respawn: { delay: 4, times: 3 } },
      { kind: 'boxer', x: 730, plat: 'a' },
      { kind: 'boxer', x: 1140, plat: 'b' },
      { kind: 'kicker', x: 1370, plat: 'b' },
      { kind: 'knifer', x: 1600, plat: 'b' },
    ],
    links: [{ from: 'a', to: 'b', kind: 'pull', standX: 754, dir: 1 }],
    routeBurns: ['whip', 'knife'],
  },
  {
    id: 'd2-3', district: 'D2', index: 3, name: 'Knife Through a Crowd', teaches: 'A thrown Knife pierces everyone in its line: line them up.',
    width: 1920,
    platforms: [roof('a', 0, 820), roof('b', 960, 1920)],
    start: { x: 640, plat: 'a' },
    enemies: [
      { kind: 'knifer', x: 40, plat: 'a' },
      { kind: 'boxer', x: 1120, plat: 'b' },
      { kind: 'boxer', x: 1170, plat: 'b' },
      { kind: 'boxer', x: 1220, plat: 'b' },
      { kind: 'kicker', x: 1270, plat: 'b' },
      { kind: 'chain', x: 1850, plat: 'b' },
    ],
    links: jumps('a', 'b', 812, 968),
    routeBurns: ['whip', 'knife'],
  },
  {
    id: 'd2-4', district: 'D2', index: 4, name: 'Swap Places Over a Pit', teaches: 'Jump the pit, then burn the Knife in the air: the enemy takes your place and falls.',
    width: 1440,
    platforms: [roof('a', 0, 640), roof('b', 880, 1440)],
    start: { x: 360, plat: 'a' },
    enemies: [
      { kind: 'knifer', x: 100, plat: 'a', optional: true, respawn: { delay: 4, times: 3 } },
      { kind: 'boxer', x: 520, plat: 'a' },
      { kind: 'chain', x: 960, plat: 'b' },
      { kind: 'kicker', x: 1150, plat: 'b' },
      { kind: 'boxer', x: 1330, plat: 'b' },
    ],
    links: [{ from: 'a', to: 'b', kind: 'swapkill', standX: 635, dir: 1 }],
    routeBurns: ['whip', 'knife'],
  },
  {
    id: 'd2-5', district: 'D2', index: 5, name: 'Keep the Pull for Later', teaches: 'One Whip, one wide pit at the end. Do not spend it on the way.',
    width: 2080,
    platforms: [roof('a', 0, 760), roof('b', 920, 1400), roof('c', 1700, 2080)],
    start: { x: 420, plat: 'a' },
    enemies: [
      { kind: 'chain', x: 20, plat: 'a' },
      { kind: 'boxer', x: 730, plat: 'a' },
      { kind: 'kicker', x: 1130, plat: 'b' },
      { kind: 'chain', x: 1300, plat: 'b', optional: true, respawn: { delay: 4, times: 2 } },
      { kind: 'knifer', x: 1740, plat: 'c' },
      { kind: 'boxer', x: 2040, plat: 'c' },
    ],
    links: [...jumps('a', 'b', 752, 928), { from: 'b', to: 'c', kind: 'pull', standX: 1395, dir: 1 }],
    routeBurns: ['whip', 'knife'],
  },
  {
    id: 'd2-6', district: 'D2', index: 6, name: 'Never Touch the Ground', teaches: 'No street below: only rooftops, and every gap is a pit.',
    width: 1920,
    platforms: [roof('r1', 0, 300), roof('r2', 430, 640, 380), roof('r3', 770, 980, 320), roof('r4', 1110, 1330, 380), roof('r5', 1460, 1680), roof('r6', 1790, 1920, 390)],
    start: { x: 540, plat: 'r2' },
    enemies: [
      { kind: 'chain', x: 50, plat: 'r1' },
      { kind: 'boxer', x: 870, plat: 'r3' },
      { kind: 'chain', x: 600, plat: 'r2' },
      { kind: 'knifer', x: 1230, plat: 'r4' },
      { kind: 'kicker', x: 1560, plat: 'r5' },
      { kind: 'boxer', x: 1850, plat: 'r6' },
    ],
    links: [
      ...jumps('r1', 'r2', 292, 438), ...jumps('r2', 'r3', 632, 778), ...jumps('r3', 'r4', 972, 1118),
      ...jumps('r4', 'r5', 1322, 1468), ...jumps('r5', 'r6', 1672, 1798),
    ],
    routeBurns: ['whip', 'knife'],
  },
  {
    id: 'd2-7', district: 'D2', index: 7, name: 'District Exam', teaches: 'Everything: gaps, a high ledge, a pull across the pit, whips and knives.',
    width: 1920,
    platforms: [roof('a', 0, 560), roof('b', 700, 1100), ledge('m', 1180, 1360, 350), roof('c', 1540, 1920)],
    start: { x: 330, plat: 'a' },
    enemies: [
      { kind: 'wrestler', x: 60, plat: 'a' },
      { kind: 'chain', x: 450, plat: 'a' },
      { kind: 'knifer', x: 900, plat: 'b' },
      { kind: 'kicker', x: 1260, plat: 'm' },
      { kind: 'boxer', x: 1700, plat: 'c' },
      { kind: 'chain', x: 1840, plat: 'c' },
    ],
    links: [...jumps('a', 'b', 552, 708), { from: 'b', to: 'm', kind: 'jump', standX: 1092, dir: 1 }, { from: 'm', to: 'b', kind: 'jump', standX: 1188, dir: -1 }, { from: 'm', to: 'c', kind: 'jump', standX: 1352, dir: 1 }, { from: 'c', to: 'm', kind: 'jump', standX: 1548, dir: -1 }, { from: 'b', to: 'c', kind: 'pull', standX: 1095, dir: 1 }],
    routeBurns: ['whip', 'knife'],
  },
  {
    id: 'd2-boss', district: 'D2', index: 8, name: 'The Twins', teaches: 'Boss. Chain and knife. Swap places so one hits the other; they drop moves as they fall.',
    width: 1440,
    platforms: [roof('g', 0, 1440), ledge('l', 260, 520, 350), ledge('r', 920, 1180, 350)],
    start: { x: 720, plat: 'g' },
    enemies: [
      { kind: 'twinc', x: 150, plat: 'g', aggro: true },
      { kind: 'twink', x: 1290, plat: 'g', aggro: true },
      { kind: 'boxer', x: 560, plat: 'g', optional: true },
      { kind: 'kicker', x: 880, plat: 'g', optional: true },
    ],
    links: [
      { from: 'g', to: 'l', kind: 'jump', standX: 240, dir: 1 }, { from: 'g', to: 'r', kind: 'jump', standX: 900, dir: 1 },
    ],
    routeBurns: ['whip', 'knife'],
    boss: {
      drops: [
        { atHp: 5, move: 'knife', kind: 'twinc' }, { atHp: 2, move: 'whip', kind: 'twinc' },
        { atHp: 5, move: 'whip', kind: 'twink' }, { atHp: 2, move: 'knife', kind: 'twink' },
      ],
      helperFirst: 6,
      helperEvery: 7,
      helperCycle: [{ kind: 'chain', x: 40 }, { kind: 'knifer', x: 1400 }, { kind: 'boxer', x: 40 }, { kind: 'kicker', x: 1400 }],
      maxHelpers: 2,
      takeTurns: true,
    },
  },
];
