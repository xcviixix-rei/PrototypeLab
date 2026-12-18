/** The first eight techniques (the last four come with Phase 3). They are plain parameters of the sim, so replays include them. */
export type TechId = 'followThrough' | 'lightFeet' | 'deepPockets' | 'hotHands' | 'ironShove' | 'partingGift' | 'pitBoss' | 'juggler' | 'quickSwap' | 'emptyHands' | 'thickSkin' | 'oneTrick';

/** What the game counts across attempts. `clearD1` is derived from the stages, the rest are summed in save.deeds. */
export type DeedId = 'burns' | 'refills' | 'pits' | 'air' | 'burnKills' | 'shoveRoom' | 'steal3' | 'clearD1' | 'clearD2' | 'shoveD3' | 'hearts' | 'gold';

export interface TechDef { id: TechId; name: string; effect: string; unlock: string; deed: DeedId; need: number }

export const TECHS: TechDef[] = [
  { id: 'followThrough', name: 'Follow-Through', effect: 'Your last use of a move deals +1 damage.', unlock: 'Beat Big Tuan (clear Back Alleys)', deed: 'clearD1', need: 1 },
  { id: 'lightFeet', name: 'Light Feet', effect: 'Burning a move also refills your jump (one extra jump in the air).', unlock: 'Burn 25 moves', deed: 'burns', need: 25 },
  { id: 'deepPockets', name: 'Deep Pockets', effect: 'Refilling a move you already hold gives 4 uses.', unlock: 'Refill a move 20 times', deed: 'refills', need: 20 },
  { id: 'hotHands', name: 'Hot Hands', effect: 'A move stolen less than 1 s after the last one starts with +1 use.', unlock: 'Steal 3 moves within 3 seconds', deed: 'steal3', need: 1 },
  { id: 'ironShove', name: 'Iron Shove', effect: 'Shove deals 2 damage but is 30% slower.', unlock: 'Clear a room using only shoves', deed: 'shoveRoom', need: 1 },
  { id: 'partingGift', name: 'Parting Gift', effect: 'Burning hurts everyone within 60 px for 1.', unlock: 'Finish 10 enemies with burns', deed: 'burnKills', need: 10 },
  { id: 'pitBoss', name: 'Pit Boss', effect: 'Moves taken from a pit finish start with 4 uses.', unlock: 'Finish 15 enemies in pits', deed: 'pits', need: 15 },
  { id: 'juggler', name: 'Juggler', effect: 'Airborne enemies take +1 damage.', unlock: 'Finish 10 airborne enemies', deed: 'air', need: 10 },
  { id: 'quickSwap', name: 'Quick Swap', effect: 'Swapping makes your next hit instant (no wind-up).', unlock: 'Beat The Twins (clear Rooftops)', deed: 'clearD2', need: 1 },
  { id: 'emptyHands', name: 'Empty Hands', effect: 'With no moves you run 25% faster.', unlock: 'Clear a Night Train room using only shoves', deed: 'shoveD3', need: 1 },
  { id: 'thickSkin', name: 'Thick Skin', effect: '4 hearts, but moves have 2 uses. Cannot be used with One Trick.', unlock: 'Lose 50 hearts', deed: 'hearts', need: 50 },
  { id: 'oneTrick', name: 'One Trick', effect: 'Only one slot (Swap does nothing), but moves have 5 uses. Cannot be used with Thick Skin.', unlock: 'Win 10 gold medals', deed: 'gold', need: 10 },
];
export const TECH_BY_ID = Object.fromEntries(TECHS.map(t => [t.id, t])) as Record<TechId, TechDef>;
