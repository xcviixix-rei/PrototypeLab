import { GROUND } from './tuning';
import type { Fence, Level, Platform } from './types';

const ground = (id: string, x0: number, x1: number, y = GROUND): Platform => ({ id, x0, x1, y, kind: 'ground' });
const ledge = (id: string, x0: number, x1: number, y: number): Platform => ({ id, x0, x1, y, kind: 'ledge' });
/** A lift between the ground and a ledge 140 px higher: it starts level with the ground and rises. */
const lift = (id: string, x0: number, x1: number, period: number, periods?: number[]): Platform => ({ id, x0, x1, y: GROUND - 70, kind: 'ledge', lift: { amp: -70, period, periods, phase: 0.75 } });
const beam = (id: string, x: number, o: Partial<Fence> = {}): Fence => ({ id, x, y0: GROUND, y1: GROUND - 150, ...o });
/** A Dash source beside a fence. It always comes back, so no one can be stuck on the wrong side of a beam. */
const optBoxer = (x: number, plat: string) => ({ kind: 'boxer' as const, x, plat, optional: true, respawn: { delay: 4, times: 999 }, facing: 1 as const });

/** District 5: The Tower. Elite (a fixed pair of moves), lifts, laser fences, The Collector. */
export const D5: Level[] = [
  {
    id: 'd5-1', district: 'D5', index: 1, name: 'Two Moves at Once', teaches: 'Hold two moves and swap ({swap}) between them: use each one where it is best.',
    width: 1440,
    platforms: [ground('g', 0, 1440)],
    start: { x: 620, plat: 'g' },
    enemies: [
      { kind: 'wrestler', x: 330, plat: 'g', facing: 1 },
      { kind: 'kicker', x: 800, plat: 'g' },
      { kind: 'boxer', x: 1010, plat: 'g' },
      { kind: 'shield', x: 1200, plat: 'g' },
      { kind: 'boxer', x: 1340, plat: 'g' },
    ],
    links: [],
    routeBurns: ['jab', 'kick', 'throw', 'bash'],
  },
  {
    id: 'd5-2', district: 'D5', index: 2, name: 'Elite with Jab and Throw', teaches: 'An Elite cannot be interrupted. Its two moves show overhead, the next one lit. Finish it and you hold both.',
    width: 1500,
    platforms: [ground('g', 0, 1500)],
    start: { x: 650, plat: 'g' },
    enemies: [
      { kind: 'boxer', x: 110, plat: 'g', facing: 1 },
      { kind: 'elite', x: 1000, plat: 'g', pair: ['jab', 'throw'] },
      { kind: 'boxer', x: 1220, plat: 'g' },
      { kind: 'kicker', x: 1400, plat: 'g' },
    ],
    links: [],
    routeBurns: ['jab', 'throw', 'kick'],
  },
  {
    id: 'd5-3', district: 'D5', index: 3, name: 'The Floor Rises', teaches: 'The lift starts with your first key and carries everyone on it up to the ledge. Fight on it, or wait for the top.',
    width: 2200,
    platforms: [ground('a', 0, 940), lift('l', 940, 1260, 9), ground('u', 1260, 2200, GROUND - 140)],
    start: { x: 480, plat: 'a' },
    enemies: [
      { kind: 'boxer', x: 110, plat: 'a', facing: 1 },
      { kind: 'wrestler', x: 1100, plat: 'l' },
      { kind: 'elite', x: 1560, plat: 'u', pair: ['kick', 'jab'] },
      { kind: 'shield', x: 1780, plat: 'u' },
      { kind: 'kicker', x: 2020, plat: 'u' },
    ],
    links: [{ from: 'a', to: 'l', kind: 'lift', standX: 934, dir: 1 }, { from: 'l', to: 'u', kind: 'lift', standX: 1254, dir: 1 }],
    routeBurns: ['jab', 'throw'],
  },
  {
    id: 'd5-4', district: 'D5', index: 4, name: 'Beams That Only a Dash Passes', teaches: 'A laser fence costs a heart and your move. Only Dash (burn a Jab) and Swap (burn a Knife) pass. A boxer on each side comes back if you lose yours.',
    width: 2100,
    platforms: [ground('a', 0, 700), ground('b', 700, 1400), ground('c', 1400, 2100)],
    start: { x: 560, plat: 'a' },
    fences: [beam('f1', 700), beam('f2', 1400, { period: 5, on: 2.5, offset: 1 })],
    enemies: [
      optBoxer(90, 'a'), optBoxer(790, 'b'), optBoxer(1490, 'c'),
      { kind: 'kicker', x: 130, plat: 'a', facing: 1 },
      { kind: 'wrestler', x: 1000, plat: 'b' },
      { kind: 'kicker', x: 1240, plat: 'b' },
      { kind: 'boxer', x: 1800, plat: 'c' },
      { kind: 'wrestler', x: 2000, plat: 'c' },
    ],
    links: [{ from: 'a', to: 'b', kind: 'dash', standX: 688, dir: 1 }, { from: 'b', to: 'c', kind: 'dash', standX: 1388, dir: 1 }],
    routeBurns: ['jab'],
  },
  {
    id: 'd5-5', district: 'D5', index: 5, name: 'Every Enemy Once', teaches: 'One of everyone, in one long hall. Take the move each one carries and spend it on the next.',
    width: 3000,
    platforms: [ground('g', 0, 3000)],
    start: { x: 1000, plat: 'g' },
    enemies: [
      { kind: 'boxer', x: 120, plat: 'g', facing: 1 },
      { kind: 'wrestler', x: 330, plat: 'g', facing: 1 },
      { kind: 'monk', x: 560, plat: 'g', facing: 1 },
      { kind: 'shield', x: 1500, plat: 'g' },
      { kind: 'mimic', x: 1680, plat: 'g' },
      { kind: 'kicker', x: 1880, plat: 'g' },
      { kind: 'chain', x: 2070, plat: 'g' },
      { kind: 'knifer', x: 2260, plat: 'g' },
      { kind: 'bomber', x: 2450, plat: 'g' },
      { kind: 'elite', x: 2740, plat: 'g', pair: ['kick', 'jab'] },
    ],
    links: [],
    routeBurns: ['jab', 'throw', 'kick', 'palm'],
  },
  {
    id: 'd5-6', district: 'D5', index: 6, name: 'Two Elites, Opposite Moves', teaches: 'One Elite is slow and heavy, the other quick and long. Finish one to hold its pair, and answer the other with it.',
    width: 1800,
    platforms: [ground('g', 0, 1800)],
    start: { x: 800, plat: 'g' },
    enemies: [
      { kind: 'boxer', x: 110, plat: 'g', facing: 1 },
      { kind: 'elite', x: 360, plat: 'g', pair: ['throw', 'bash'] },
      { kind: 'elite', x: 1250, plat: 'g', pair: ['jab', 'whip'] },
      { kind: 'kicker', x: 1470, plat: 'g' },
      { kind: 'boxer', x: 1660, plat: 'g' },
    ],
    links: [],
    routeBurns: ['jab', 'throw', 'kick'],
  },
  {
    id: 'd5-7', district: 'D5', index: 7, name: 'Final Exam', teaches: 'A beam, a lift and an Elite in one climb.',
    width: 2500,
    platforms: [ground('a', 0, 640), ground('b', 640, 1200), lift('l', 1200, 1500, 9), ground('u', 1500, 2500, GROUND - 140)],
    start: { x: 520, plat: 'a' },
    fences: [beam('f1', 640)],
    enemies: [
      optBoxer(90, 'a'), optBoxer(730, 'b'),
      { kind: 'kicker', x: 150, plat: 'a', facing: 1 },
      { kind: 'wrestler', x: 950, plat: 'b' },
      { kind: 'boxer', x: 1050, plat: 'b' },
      { kind: 'elite', x: 1850, plat: 'u', pair: ['jab', 'throw'] },
      { kind: 'kicker', x: 2100, plat: 'u' },
      { kind: 'boxer', x: 2380, plat: 'u' },
    ],
    links: [
      { from: 'a', to: 'b', kind: 'dash', standX: 628, dir: 1 },
      { from: 'b', to: 'l', kind: 'lift', standX: 1194, dir: 1 }, { from: 'l', to: 'u', kind: 'lift', standX: 1494, dir: 1 },
    ],
    routeBurns: ['jab', 'throw'],
  },
  {
    id: 'd5-boss', district: 'D5', index: 8, name: 'The Collector', teaches: 'His hit takes your active move and he fights with it; hit him once to take it back. The beams change as he is hurt.',
    width: 1800,
    platforms: [ground('g', 0, 1800), ledge('l', 330, 630, 350), ledge('r', 1170, 1470, 350)],
    start: { x: 900, plat: 'g' },
    fences: [
      beam('f1', 300, { phases: [{ period: 8, on: 2, offset: 0 }, { period: 6, on: 2.5, offset: 0 }, { period: 5, on: 3, offset: 0 }] }),
      beam('f2', 1560, { phases: [{ period: 8, on: 2, offset: 4 }, { period: 6, on: 2.5, offset: 3 }, { period: 5, on: 3, offset: 2.5 }] }),
    ],
    enemies: [{ kind: 'collector', x: 1400, plat: 'g', aggro: true }],
    links: [],
    routeBurns: ['jab', 'kick', 'throw'],
    boss: {
      drops: [{ atHp: 13, move: 'kick' }, { atHp: 6, move: 'throw' }],
      helperFirst: 3, helperEvery: 6, maxHelpers: 2,
      helperCycle: [{ kind: 'boxer', x: 40 }, { kind: 'wrestler', x: 1760 }, { kind: 'mimic', x: 40 }, { kind: 'kicker', x: 1760 }],
    },
  },
];
