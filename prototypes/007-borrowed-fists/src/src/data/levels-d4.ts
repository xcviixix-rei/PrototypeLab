import { GROUND } from './tuning';
import type { Level, Platform } from './types';

const ground = (id: string, x0: number, x1: number): Platform => ({ id, x0, x1, y: GROUND, kind: 'ground' });
/** A crumbling floor: it shakes when the player stands on it, falls 0.6 s later and comes back 4 s after that. */
const tile = (id: string, x0: number, x1: number): Platform => ({ id, x0, x1, y: GROUND, kind: 'ground', crumble: true });
const ledge = (id: string, x0: number, x1: number, y: number): Platform => ({ id, x0, x1, y, kind: 'ledge' });

/** District 4: Old Dojo. Monk (palm, stillness), Mimic (copies the move you hold), crumbling floors, The Old Master. */
export const D4: Level[] = [
  {
    id: 'd4-1', district: 'D4', index: 1, name: 'Line Them Up for a Palm', teaches: 'A Palm hits everyone in a 200 px line. Finish the Monk, then let the crowd line up in front of you.',
    width: 1440,
    platforms: [ground('g', 0, 1440)],
    start: { x: 720, plat: 'g' },
    enemies: [
      { kind: 'monk', x: 120, plat: 'g', facing: 1 },
      { kind: 'boxer', x: 1000, plat: 'g' },
      { kind: 'boxer', x: 1090, plat: 'g' },
      { kind: 'kicker', x: 1180, plat: 'g' },
      { kind: 'boxer', x: 1300, plat: 'g' },
    ],
    links: [],
    routeBurns: ['palm', 'jab'],
  },
  {
    id: 'd4-2', district: 'D4', index: 2, name: 'Cross Falling Floors', teaches: 'These floors fall 0.6 s after you step on them. Burn a Palm ({burn}) for Stillness: everything but you slows to 30% for 2 s.',
    width: 1900,
    platforms: [ground('l', 0, 700), tile('t1', 700, 940), tile('t2', 940, 1180), ground('r', 1180, 1900)],
    start: { x: 420, plat: 'l' },
    enemies: [
      { kind: 'monk', x: 40, plat: 'l', optional: true, respawn: { delay: 4, times: 3 }, facing: 1 },
      { kind: 'boxer', x: 120, plat: 'l' },
      { kind: 'kicker', x: 690, plat: 'l' },
      { kind: 'boxer', x: 1500, plat: 'r' },
      { kind: 'boxer', x: 1560, plat: 'r' },
    ],
    links: [{ from: 'l', to: 't1', kind: 'still', standX: 694, dir: 1 }, { from: 't1', to: 't2', kind: 'walk', standX: 934, dir: 1 }, { from: 't2', to: 'r', kind: 'walk', standX: 1174, dir: 1 }],
    routeBurns: ['palm', 'jab'],
  },
  {
    id: 'd4-3', district: 'D4', index: 3, name: 'Feed a Mimic', teaches: 'The Mimic shows the move you hold and attacks with it. Hold a slow move (Throw) and its attack is easy to read.',
    width: 1440,
    platforms: [ground('g', 0, 1440)],
    start: { x: 620, plat: 'g' },
    enemies: [
      { kind: 'wrestler', x: 330, plat: 'g', facing: 1 },
      { kind: 'mimic', x: 800, plat: 'g' },
      { kind: 'boxer', x: 1010, plat: 'g' },
      { kind: 'kicker', x: 1200, plat: 'g' },
      { kind: 'boxer', x: 1340, plat: 'g' },
    ],
    links: [],
    routeBurns: ['throw', 'jab'],
  },
  {
    id: 'd4-4', district: 'D4', index: 4, name: 'Mimic as a Refill Station', teaches: 'Finish a Mimic with the move it shows, even your last use, and you get that move back with 3 uses: a Dash for the next gap.',
    width: 2300,
    platforms: [ground('a', 0, 540), ground('b', 740, 1360), ground('c', 1560, 2300)],
    start: { x: 300, plat: 'a' },
    enemies: [
      { kind: 'boxer', x: 90, plat: 'a', optional: true, respawn: { delay: 4, times: 3 } },
      { kind: 'kicker', x: 420, plat: 'a' },
      { kind: 'mimic', x: 900, plat: 'b' },
      { kind: 'boxer', x: 1180, plat: 'b' },
      { kind: 'mimic', x: 1720, plat: 'c' },
      { kind: 'wrestler', x: 1950, plat: 'c' },
      { kind: 'boxer', x: 2180, plat: 'c' },
    ],
    links: [{ from: 'a', to: 'b', kind: 'dash', standX: 534, dir: 1 }, { from: 'b', to: 'c', kind: 'dash', standX: 1354, dir: 1 }],
    routeBurns: ['jab', 'throw'],
  },
  {
    id: 'd4-5', district: 'D4', index: 5, name: 'Two Routes, One Monk', teaches: 'Over the top, past the Monk, or across the crumbling floor in Stillness. Either way you pass him once.',
    width: 2000,
    platforms: [ground('l', 0, 700), tile('t', 700, 1000), ground('r', 1000, 2000), ledge('u', 600, 1100, 340)],
    start: { x: 420, plat: 'l' },
    enemies: [
      { kind: 'boxer', x: 90, plat: 'l' },
      { kind: 'kicker', x: 620, plat: 'l' },
      { kind: 'monk', x: 850, plat: 'u', facing: 1 },
      { kind: 'wrestler', x: 1300, plat: 'r' },
      { kind: 'boxer', x: 1520, plat: 'r' },
      { kind: 'kicker', x: 1720, plat: 'r' },
    ],
    links: [
      { from: 'l', to: 'u', kind: 'jump', standX: 596, dir: 1 },
      { from: 'l', to: 't', kind: 'still', standX: 694, dir: 1 },
      { from: 't', to: 'r', kind: 'walk', standX: 994, dir: 1 },
    ],
    routeBurns: ['palm', 'jab'],
  },
  {
    id: 'd4-6', district: 'D4', index: 6, name: 'All Burns, Few Hits', teaches: 'Tough fighters and wide gaps: a Slam, a Dash and a Charge do more than three hits ever will.',
    width: 2200,
    platforms: [ground('a', 0, 560), ground('b', 760, 1360), ground('c', 1560, 2200)],
    start: { x: 300, plat: 'a' },
    enemies: [
      { kind: 'boxer', x: 90, plat: 'a', optional: true, respawn: { delay: 4, times: 3 } },
      { kind: 'wrestler', x: 440, plat: 'a' },
      { kind: 'wrestler', x: 950, plat: 'b' },
      { kind: 'wrestler', x: 1080, plat: 'b' },
      { kind: 'boxer', x: 1260, plat: 'b' },
      { kind: 'shield', x: 1780, plat: 'c' },
      { kind: 'wrestler', x: 1960, plat: 'c' },
    ],
    links: [{ from: 'a', to: 'b', kind: 'dash', standX: 554, dir: 1 }, { from: 'b', to: 'c', kind: 'dash', standX: 1354, dir: 1 }],
    routeBurns: ['jab', 'throw'],
  },
  {
    id: 'd4-7', district: 'D4', index: 7, name: 'District Exam', teaches: 'Everything: a Monk, crumbling floors, a Mimic, bombs and shields, in one long corridor.',
    width: 2300,
    platforms: [ground('a', 0, 600), tile('t1', 600, 840), tile('t2', 840, 1080), ground('b', 1080, 2300)],
    start: { x: 400, plat: 'a' },
    enemies: [
      { kind: 'monk', x: 90, plat: 'a', optional: true, respawn: { delay: 4, times: 3 }, facing: 1 },
      { kind: 'boxer', x: 300, plat: 'a' },
      { kind: 'mimic', x: 1300, plat: 'b' },
      { kind: 'bomber', x: 1520, plat: 'b' },
      { kind: 'shield', x: 1740, plat: 'b' },
      { kind: 'wrestler', x: 1960, plat: 'b' },
      { kind: 'kicker', x: 2200, plat: 'b' },
    ],
    links: [
      { from: 'a', to: 't1', kind: 'still', standX: 594, dir: 1 }, { from: 't1', to: 't2', kind: 'walk', standX: 834, dir: 1 }, { from: 't2', to: 'b', kind: 'walk', standX: 1074, dir: 1 },
    ],
    routeBurns: ['palm', 'jab', 'bomb'],
  },
  {
    id: 'd4-boss', district: 'D4', index: 8, name: 'The Old Master', teaches: 'Boss. He shows the last move you used and parries it: the same move never works twice in a row. Alternate two moves.',
    width: 1440,
    platforms: [ground('g', 0, 1440), ledge('l', 230, 530, 350), ledge('r', 910, 1210, 350)],
    start: { x: 640, plat: 'g' },
    enemies: [
      { kind: 'master', x: 1100, plat: 'g', aggro: true },
    ],
    links: [],
    routeBurns: ['palm', 'jab'],
    boss: {
      drops: [{ atHp: 10, move: 'palm' }, { atHp: 5, move: 'throw' }],
      helperFirst: 3,
      helperEvery: 6,
      helperCycle: [{ kind: 'boxer', x: 40 }, { kind: 'chain', x: 1400 }, { kind: 'monk', x: 40 }, { kind: 'kicker', x: 1400 }, { kind: 'knifer', x: 40 }, { kind: 'wrestler', x: 1400 }],
      maxHelpers: 2,
    },
  },
];
