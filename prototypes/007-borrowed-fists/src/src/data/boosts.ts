import { MOVES, MOVE_ORDER } from './moves';
import type { MoveId } from './types';
import type { SimOpts } from '../sim/sim';

/** The 15 Gauntlet boosts: +1 use for one move (8), and seven rule changes. */
export type BoostId =
  | `use-${MoveId}`
  | 'heart' | 'startJab' | 'third' | 'burnKeep' | 'stealHeal' | 'throwBounce' | 'stunLong';

export interface BoostDef { id: BoostId; name: string; text: string; /** Can be taken again and again (the rest only once per run). */ repeat?: boolean }

export const BOOSTS: BoostDef[] = [
  ...MOVE_ORDER.map((m): BoostDef => ({ id: `use-${m}`, name: `Deep ${MOVES[m].name}`, text: `${MOVES[m].name} starts with +1 use.` })),
  { id: 'heart', name: 'Extra heart', text: '+1 maximum heart, and heal one now.', repeat: true },
  { id: 'startJab', name: 'Jab in hand', text: 'Every room starts with a Jab already held.' },
  { id: 'third', name: 'Third slot', text: 'Hold three moves. Swap cycles through them.' },
  { id: 'burnKeep', name: 'Warm embers', text: 'The first burn in a room leaves the move with 1 use.' },
  { id: 'stealHeal', name: 'Fed up', text: 'Every 12th steal in a row (no hit taken) heals a heart.' },
  { id: 'throwBounce', name: 'Rubber Wrestler', text: 'A thrown enemy bounces once when it lands.' },
  { id: 'stunLong', name: 'Deep freeze', text: 'Stuns from Pull, Slam and Charge last twice as long.' },
];
export const BOOST_BY_ID = Object.fromEntries(BOOSTS.map(b => [b.id, b])) as Record<BoostId, BoostDef>;
export const MAX_HEARTS = 8;

/** The sim options a set of boosts gives (the sim itself knows nothing about boosts). */
export function boostOpts(boosts: readonly BoostId[]): SimOpts {
  const o: SimOpts = {};
  const useBonus: Partial<Record<MoveId, number>> = {};
  for (const b of boosts) {
    if (b.startsWith('use-')) { const m = b.slice(4) as MoveId; useBonus[m] = (useBonus[m] ?? 0) + 1; }
    else if (b === 'startJab') o.startJab = true;
    else if (b === 'third') o.third = true;
    else if (b === 'burnKeep') o.burnKeep = true;
    else if (b === 'stealHeal') o.stealHeal = true;
    else if (b === 'throwBounce') o.throwBounce = true;
    else if (b === 'stunLong') o.stunLong = true;
  }
  if (Object.keys(useBonus).length) o.useBonus = useBonus;
  return o;
}
