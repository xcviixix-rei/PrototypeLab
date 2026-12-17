// Orders board: a rotating fishmonger's request that always gives the player a short goal (GDD §7.11).

export type OrderKind = 'count' | 'rarity' | 'species' | 'perfect' | 'row';

export interface OrderState {
  kind: OrderKind;
  /** Zone the order was given in; it is replaced when the player travels. */
  zone: string;
  target: number;
  progress: number;
  /** Minimum rarity index for 'rarity'. */
  rarity?: number;
  /** Species id for 'species'. */
  species?: string;
  /** Coins paid on completion, fixed when the order is given. */
  reward: number;
}

export const ORDERS = {
  /** Orders appear after this many player catches in run 1 (immediately in later runs). */
  revealCatches: 40,
  /** Kind weights. */
  weights: { count: 3, rarity: 3, species: 2, perfect: 2, row: 1.5 } as Record<OrderKind, number>,
  /** Reward = this share of what the catches the order needs are typically worth (recent player catch average). */
  rewardShare: 0.25,
  /** Typical catches needed per unit of target: Rare+ ~1 in 6, Epic+ ~1 in 25, Perfects ~1 in 2, N Perfects in a row ~3.5 each. */
  effort: { rare: 6, epic: 25, perfect: 2, row: 3.5 },
  floorCatches: 4,
  /** Every Nth completed order in a run also banks 1 Pearl. */
  pearlEvery: 5,
  /** Seconds before a skipped order can be skipped again. */
  skipCooldown: 30,
  count: [12, 20],
  rarityRare: [2, 4],
  rarityEpic: [1, 1],
  perfect: [5, 9],
  /** Perfects to hook in a row, counted from when the order is given. */
  row: [3, 5],
};

/** The giver's line for an order (HUD). */
export function orderText(o: OrderState, speciesName: (id: string) => string, rarityName: (r: number) => string): string {
  switch (o.kind) {
    case 'count': return `Catch ${o.target} fish here`;
    case 'rarity': return `Catch ${o.target} ${rarityName(o.rarity ?? 2)}+ fish`;
    case 'species': return o.target > 1 ? `Catch ${o.target}× ${speciesName(o.species!)}` : `Catch ${/^[aeiou]/i.test(speciesName(o.species!)) ? 'an' : 'a'} ${speciesName(o.species!)}`;
    case 'perfect': return `Hook ${o.target} Perfects`;
    case 'row': return `Hook ${o.target} Perfects in a row`;
  }
}
