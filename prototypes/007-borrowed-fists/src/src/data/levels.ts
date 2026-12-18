import { GROUND } from './tuning';
import { D2 } from './levels-d2';
import { D3 } from './levels-d3';
import { D4 } from './levels-d4';
import { D5 } from './levels-d5';
import type { Level, Platform } from './types';

const ground = (id: string, x0: number, x1: number): Platform => ({ id, x0, x1, y: GROUND, kind: 'ground' });
const ledge = (id: string, x0: number, x1: number, y: number): Platform => ({ id, x0, x1, y, kind: 'ledge' });

/** District 1: Back Alleys. Boxer, Kicker, Wrestler. Layout numbers are in logical pixels (960 x 540 per screen). */
export const D1: Level[] = [
  {
    id: 'd1-1', district: 'D1', index: 1, name: 'Shove, Steal, Jab', teaches: 'Shove a Boxer down, take its Jab. Left or right first?',
    width: 960,
    platforms: [ground('g', 0, 960)],
    start: { x: 480, plat: 'g' },
    enemies: [
      { kind: 'boxer', x: 260, plat: 'g' },
      { kind: 'kicker', x: 120, plat: 'g' },
      { kind: 'boxer', x: 840, plat: 'g' },
    ],
    links: [],
  },
  {
    id: 'd1-2', district: 'D1', index: 2, name: 'Burn the Dash', teaches: 'The gap is wider than a jump: burn the Jab ({burn}) to dash across.',
    width: 1440,
    platforms: [ground('gl', 0, 540), ground('gr', 740, 1440)],
    start: { x: 330, plat: 'gl' },
    enemies: [
      { kind: 'boxer', x: 90, plat: 'gl', optional: true, respawn: { delay: 4, times: 3 } },
      { kind: 'kicker', x: 450, plat: 'gl' },
      { kind: 'kicker', x: 880, plat: 'gr' },
      { kind: 'boxer', x: 1060, plat: 'gr' },
      { kind: 'boxer', x: 1220, plat: 'gr' },
      { kind: 'boxer', x: 1350, plat: 'gr' },
    ],
    links: [{ from: 'gl', to: 'gr', kind: 'dash', standX: 534, dir: 1 }],
  },
  {
    id: 'd1-3', district: 'D1', index: 3, name: 'Kick, Then Jump Higher', teaches: 'Two ledges are out of reach: burn a Launch Kick for a high jump.',
    width: 1920,
    platforms: [ground('g', 0, 1920), ledge('u1', 900, 1300, 250), ledge('u2', 1560, 1900, 250)],
    start: { x: 740, plat: 'g' },
    enemies: [
      { kind: 'kicker', x: 300, plat: 'g', respawn: { delay: 4, times: 3 } },
      { kind: 'boxer', x: 520, plat: 'g' },
      { kind: 'boxer', x: 1020, plat: 'u1' },
      { kind: 'wrestler', x: 1190, plat: 'u1' },
      { kind: 'kicker', x: 1440, plat: 'g', respawn: { delay: 4, times: 3 } },
      { kind: 'boxer', x: 1660, plat: 'u2' },
      { kind: 'boxer', x: 1780, plat: 'u2' },
    ],
    links: [
      { from: 'g', to: 'u1', kind: 'hjump', standX: 840, dir: 1 },
      { from: 'g', to: 'u2', kind: 'hjump', standX: 1500, dir: 1 },
    ],
  },
  {
    id: 'd1-4', district: 'D1', index: 4, name: 'Throw One Into Another', teaches: 'Take the Wrestler\'s Throw, then fling one enemy into its packed friends.',
    width: 1440,
    platforms: [ground('g', 0, 1440)],
    // the near Boxer pulls you left; the Throw is further left still, and leaving it for later means a long walk back
    start: { x: 560, plat: 'g' },
    enemies: [
      { kind: 'wrestler', x: 90, plat: 'g' },
      { kind: 'boxer', x: 450, plat: 'g' },
      { kind: 'boxer', x: 770, plat: 'g' },
      { kind: 'boxer', x: 1050, plat: 'g' },
      { kind: 'boxer', x: 1100, plat: 'g' },
      { kind: 'kicker', x: 1340, plat: 'g' },
    ],
    links: [],
  },
  {
    id: 'd1-5', district: 'D1', index: 5, name: 'Slam a Crowd', teaches: 'Burn a Throw to slam and stun a packed crowd, then finish them.',
    width: 1920,
    platforms: [ground('g', 0, 1920)],
    start: { x: 1150, plat: 'g' },
    enemies: [
      { kind: 'boxer', x: 150, plat: 'g' },
      { kind: 'wrestler', x: 700, plat: 'g' },
      { kind: 'kicker', x: 1400, plat: 'g' },
      { kind: 'boxer', x: 1440, plat: 'g' },
      { kind: 'boxer', x: 1480, plat: 'g' },
      { kind: 'boxer', x: 1520, plat: 'g' },
    ],
    links: [],
  },
  {
    id: 'd1-6', district: 'D1', index: 6, name: 'Two Ways Up', teaches: 'Climb the ledges, or burn a high jump straight to the top.',
    width: 1920,
    platforms: [ground('g', 0, 1920), ledge('a', 1100, 1270, 370), ledge('b', 1300, 1460, 300), ledge('u', 1490, 1880, 230)],
    start: { x: 840, plat: 'g' },
    enemies: [
      { kind: 'kicker', x: 300, plat: 'g' },
      { kind: 'boxer', x: 560, plat: 'g' },
      { kind: 'boxer', x: 1020, plat: 'g' },
      { kind: 'boxer', x: 1190, plat: 'a' },
      { kind: 'kicker', x: 1600, plat: 'u' },
      { kind: 'wrestler', x: 1780, plat: 'u' },
    ],
    links: [
      { from: 'g', to: 'a', kind: 'jump', standX: 1040, dir: 1 },
      { from: 'a', to: 'b', kind: 'jump', standX: 1250, dir: 1 },
      { from: 'b', to: 'u', kind: 'jump', standX: 1440, dir: 1 },
      { from: 'g', to: 'u', kind: 'hjump', standX: 1400, dir: 1 },
    ],
  },
  {
    id: 'd1-7', district: 'D1', index: 7, name: 'District Exam', teaches: 'Everything: a long alley, a gap with a stepping crate, two ledges.',
    width: 1920,
    platforms: [
      ground('gl', 0, 760), ledge('s', 830, 930, 410), ground('gr', 1000, 1920),
      ledge('m', 1210, 1340, 370), ledge('u', 1350, 1650, 300),
    ],
    start: { x: 290, plat: 'gl' },
    enemies: [
      { kind: 'wrestler', x: 40, plat: 'gl' },
      { kind: 'kicker', x: 500, plat: 'gl' },
      { kind: 'boxer', x: 690, plat: 'gl' },
      { kind: 'boxer', x: 380, plat: 'gl' },
      { kind: 'boxer', x: 1080, plat: 'gr' },
      { kind: 'kicker', x: 1500, plat: 'gr' },
      { kind: 'boxer', x: 1780, plat: 'gr' },
      { kind: 'wrestler', x: 1520, plat: 'u' },
      { kind: 'boxer', x: 1620, plat: 'u' },
    ],
    links: [
      { from: 'gl', to: 's', kind: 'jump', standX: 750, dir: 1 },
      { from: 's', to: 'gr', kind: 'jump', standX: 925, dir: 1 },
      { from: 'gr', to: 'm', kind: 'jump', standX: 1165, dir: 1 },
      { from: 'm', to: 'u', kind: 'jump', standX: 1325, dir: 1 },
    ],
  },
  {
    id: 'd1-boss', district: 'D1', index: 8, name: 'Big Tuan', teaches: 'Boss. He drops a move at each third of health; throw his helpers at him.',
    width: 1440,
    platforms: [ground('g', 0, 1440)],
    start: { x: 420, plat: 'g' },
    enemies: [
      { kind: 'tuan', x: 1100, plat: 'g' },
      { kind: 'boxer', x: 640, plat: 'g', optional: true },
      { kind: 'kicker', x: 780, plat: 'g', optional: true },
    ],
    links: [],
    boss: {
      drops: [{ atHp: 9, move: 'kick' }, { atHp: 5, move: 'jab' }],
      helperFirst: 5,
      helperEvery: 8,
      helperCycle: [{ kind: 'boxer', x: 40 }, { kind: 'kicker', x: 1400 }, { kind: 'wrestler', x: 40 }, { kind: 'boxer', x: 1400 }, { kind: 'wrestler', x: 1400 }],
      maxHelpers: 3,
    },
  },
];

export const LEVELS: Level[] = [...D1, ...D2, ...D3, ...D4, ...D5];
export const levelById = (id: string): Level => LEVELS.find(l => l.id === id)!;
