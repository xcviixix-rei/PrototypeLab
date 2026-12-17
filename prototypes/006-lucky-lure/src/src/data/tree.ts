// The Tide Tree (GDD §8.4): permanent skills bought with Pearls, hidden until the first prestige.
// A skill has one or more ranks; `fx` holds its TOTAL effect at each rank (not the step), so a skill can
// speed up as it fills: +10% → +20% → +35%. The save keeps the owned rank per id.
// Positions are map cells (x right, y down, the blessing at 0, 0); src/ui/treeart.ts turns them into pixels.

export type Branch = 'centre' | 'angler' | 'merchant' | 'naturalist' | 'crew' | 'gate';

export interface TreeNode {
  id: string;
  name: string;
  branch: Branch;
  /** Pearls for each rank; its length is the number of ranks. */
  costs: number[];
  /** Total effect at each rank, read by the game through `Game.fx(id)`. */
  fx: number[];
  desc: string;
  /** The total effect at each rank as text (empty for one-rank skills, whose `desc` says it all). */
  ranks: string[];
  /** Any one of these unlocks the skill: an id, or "id:2" for a skill at rank 2 or more. Empty = open from the start. */
  requires: string[];
  /** Gate rule: total skill ranks owned (gates only). */
  minRanks?: number;
  keystone?: boolean;
  x: number;
  y: number;
}

export const BRANCH_COLOR: Record<Branch, string> = {
  centre: '#ffffff', angler: '#ff6a5a', merchant: '#ffc23a', naturalist: '#4fd38a', crew: '#4fb0ff', gate: '#c49bff',
};

/** Every listed cost is multiplied by this. Sim tuning: ×3 since v0.4 (run 1 pays ~150–200 Pearls); ×2 since
 *  v1.5, when skills got ranks and the tree doubled, so a first visit still buys ~11 ranks and casual play
 *  still ends in 4–5 h. The gates were repriced to keep their real cost. */
export const TREE_COST_SCALE = 2;

const N: TreeNode[] = [];
type Opt = Partial<Pick<TreeNode, 'keystone' | 'minRanks'>>;
const push = (n: TreeNode) => N.push({ ...n, costs: n.costs.map(c => c * TREE_COST_SCALE) });
/** A one-rank skill: it simply does what `desc` says. */
const one = (id: string, name: string, branch: Branch, cost: number, desc: string, requires: string[], x: number, y: number, o: Opt = {}) =>
  push({ id, name, branch, costs: [cost], fx: [1], desc, ranks: [''], requires, x, y, ...o });
/** A ranked skill: `show` turns each total into its text. */
const ranked = (id: string, name: string, branch: Branch, costs: number[], fx: number[], desc: string, show: (v: number) => string, requires: string[], x: number, y: number, o: Opt = {}) =>
  push({ id, name, branch, costs, fx, desc, ranks: fx.map(show), requires, x, y, ...o });

const pct = (v: number) => `+${Math.round(v * 100)}%`;
const less = (v: number) => `−${Math.round(v * 100)}%`;
const sec = (v: number) => `+${v} s`;
const coins = (v: number) => `${v >= 1e6 ? v / 1e6 + 'M' : v / 1e3 + 'K'} coins`;

// ---------------------------------------------------------------- centre
one('blessing', "Sea's Blessing", 'centre', 0, 'Start every run with 100 coins and the Cricket bait', [], 0, 0);

// ---------------------------------------------------------------- Angler (red, lower left)
ranked('steady', 'Steady Hands', 'angler', [2, 4, 8], [0.15, 0.3, 0.5], 'A reeling pull can count twice', v => `${Math.round(v * 100)}% chance`, ['blessing'], -1.3, 1);
ranked('longarm', 'Long Arm', 'angler', [3, 6, 12], [0.1, 0.2, 0.35], 'Cast further', pct, ['steady'], -2.7, 0.25);
ranked('quickwrist', 'Quick Wrist', 'angler', [4, 8, 16], [0.1, 0.15, 0.25], 'Each ripple cuts more bite time', v => `+${v.toFixed(2)} s`, ['steady'], -2.9, 1.7);
ranked('eagle', 'Eagle Eye', 'angler', [3, 8, 16], [0.1, 0.2, 0.35], 'Wider Perfect window', pct, ['steady'], -2.1, 2.45);
one('noflinch', 'Tandem Reel', 'angler', 6, 'Reeling one fish also reels in your other hooked fish', ['eagle'], -3.5, 2.8);
ranked('irongrip', 'Iron Grip', 'angler', [6, 12, 20], [0.2, 0.45, 0.8], 'Each pull is stronger in big-fish fights', pct, ['noflinch'], -4.8, 3.5);
ranked('showtime', 'Showtime', 'angler', [6, 12, 22], [0.15, 0.3, 0.5], 'Perfect catches are worth more', pct, ['eagle:2'], -2, 3.8);
ranked('doublehook', 'Double Hook', 'angler', [10, 18, 30], [0.2, 0.3, 0.45], 'Perfects can land a second fish', v => `${Math.round(v * 100)}% chance`, ['eagle:2'], -3.2, 3.95);
one('chain', 'Chain Reaction', 'angler', 30, 'A Perfect drops one extra fish into every soaking trap with room', ['doublehook'], -4.3, 4.5, { keystone: true });
ranked('hotstreak', 'Hot Streak', 'angler', [4, 8, 16], [0.5, 1, 1.5], 'Higher streak multiplier cap', v => `+${v.toFixed(1)}`, ['steady:2'], -4.2, 0.95);
ranked('momentum', 'Momentum', 'angler', [4, 8, 14], [1, 2, 3], 'Hooks off the gold that a streak forgives before it ends', v => `${v} forgiven`, ['hotstreak'], -5.5, 0.35);
ranked('secondwind', 'Second Wind', 'angler', [6, 12, 20], [0.25, 0.4, 0.6], 'When a streak ends, the next one starts with part of it', v => `${Math.round(v * 100)}% kept`, ['hotstreak'], -5.7, 1.45);
one('fever', 'Fever', 'angler', 20, 'At streak 8, enter an 8 s Fever: instant bites, every hook Perfect. 60 s cooldown', ['hotstreak:2'], -5.5, 2.5, { keystone: true });
ranked('feverpitch', 'Fever Pitch', 'angler', [12, 18, 28], [2, 4, 7], 'Fever lasts longer', sec, ['fever'], -6.8, 3);

// ---------------------------------------------------------------- Merchant (gold, upper left)
ranked('haggler', 'Haggler', 'merchant', [1, 2, 4, 8, 16], [0.25, 0.5, 0.75, 1, 1.3], 'Every catch is worth more', pct, ['blessing'], -1.5, -0.9);
ranked('headstart', 'Head Start', 'merchant', [3, 8, 20], [1000, 20000, 1e6], 'Start each run with coins', coins, ['haggler'], -1.7, -2.25);
one('secondrod', 'Spare Pots', 'merchant', 5, 'Start every run with Traps #1 and #2', ['headstart'], -0.6, -3);
one('skippond', 'Skip the Pond', 'merchant', 15, 'Start runs in the River with its travel paid', ['headstart:2'], -1.9, -3.55);
one('sealegs', 'Sea Legs', 'merchant', 40, 'Start runs in the Sea', ['skippond'], -3.1, -4.1, { keystone: true });
ranked('regulars', 'Regular Customers', 'merchant', [4, 8, 14], [0.3, 0.65, 1.2], 'Orders pay more', pct, ['headstart'], -3.1, -2.8);
ranked('bulkdeals', 'Bulk Deals', 'merchant', [8, 16, 28], [0.03, 0.04, 0.05], 'Shop upgrades grow in price more slowly', v => `growth −${v.toFixed(2)}`, ['haggler:2'], -2.9, -1.55);
ranked('sponsor', 'Sponsor Deal', 'merchant', [6, 12, 20], [0.1, 0.2, 0.35], 'Rods, baits and traps cost less', less, ['bulkdeals'], -4.3, -2.2);
ranked('pawnshop', 'Pawn Shop', 'merchant', [12, 20], [20, 60], 'Junk is worth a lot more', v => `×${v}`, ['haggler:3'], -3.1, -0.5);
ranked('beachcomber', 'Beachcomber', 'merchant', [4, 8, 14], [0.5, 1, 2], 'Crates and gull pouches hold more coins', pct, ['pawnshop'], -4.5, -0.35);
ranked('gourmet', 'Gourmet Market', 'merchant', [8, 16, 28], [0.15, 0.3, 0.5], 'Rare and better fish are worth more', pct, ['pawnshop'], -4.6, -1.2);
ranked('pearleye', 'Pearl Eye', 'merchant', [10, 18, 30], [0.1, 0.2, 0.35], "A run's coins turn into more Pearls", pct, ['gourmet'], -5.9, -1.75);

// ---------------------------------------------------------------- Naturalist (green, upper right)
ranked('lucky', 'Lucky', 'naturalist', [2, 4, 8, 12, 20], [0.1, 0.2, 0.3, 0.4, 0.55], 'More luck on every roll', v => `+${v.toFixed(2)}`, ['blessing'], 1.5, -0.9);
one('almanacmem', 'Almanac Memory', 'naturalist', 4, 'Mutations are unlocked from the start of every run', ['lucky'], 1.6, -2.25);
ranked('goldentouch', 'Golden Touch', 'naturalist', [10, 18, 30], [2, 3, 4], 'Golden fish are more common', v => `×${v}`, ['almanacmem'], 1.2, -3.5);
ranked('strangewaters', 'Strange Waters', 'naturalist', [8, 14, 24], [0.25, 0.5, 1], 'Albino, Giant and Cursed fish are more common', pct, ['almanacmem'], 2.8, -3.3);
one('cursedaffinity', 'Cursed Affinity', 'naturalist', 25, 'Cursed fish lose their downside', ['goldentouch', 'strangewaters'], 2.2, -4.35, { keystone: true });
ranked('biggame', 'Big Game', 'naturalist', [8, 14, 24], [0.5, 0.8, 1.2], 'L and XL shadows are more common', pct, ['lucky:2'], 3, -1.75);
ranked('heavyweights', 'Heavyweights', 'naturalist', [5, 10, 18], [0.04, 0.08, 0.14], 'Every fish is heavier, so worth more and more often a trophy', pct, ['biggame'], 4.2, -2.75);
ranked('stormchaser', 'Storm Chaser', 'naturalist', [6, 12, 20], [0.15, 0.3, 0.45], 'Less waiting between events', less, ['biggame'], 4.6, -1.75);
ranked('sharpeye', 'Sharp Eye', 'naturalist', [6, 12, 20], [0.12, 0.18, 0.26], 'Some lucky shadows glow before you cast (+0.5 luck when hooked)', v => `${Math.round(v * 100)}% glow`, ['lucky:2'], 3.1, -0.45);
one('secondopinion', 'Second Opinion', 'naturalist', 12, 'Perfects roll three times and keep the best', ['sharpeye'], 4.6, -0.6);
ranked('patience', 'Patience', 'naturalist', [5, 10, 16], [38, 30, 22], 'A Rare is certain after a dry spell of catches (normally 45)', v => `${v} catches`, ['secondopinion'], 5.9, 0.1);
one('collector', 'Collector', 'naturalist', 30, 'Every finished Log page (a zone, all marks) gives luck +0.1', ['secondopinion'], 5.9, -1.15, { keystone: true });

// ---------------------------------------------------------------- Trapper (blue, lower right; the branch id stays 'crew' for old saves)
// v1.7: the seven crew / rod skills became trap skills and kept their ids and map cells.
one('earlyhire', "Trapper's Knot", 'crew', 4, 'Traps fill 20% faster', ['blessing'], 1.4, 1);
ranked('trained', 'Deep Pots', 'crew', [6, 12, 20], [1, 2, 4], 'Traps hold more fish', v => `+${v}`, ['earlyhire'], 2.9, 1.3);
ranked('overtime', 'Fresh Catch', 'crew', [6, 12, 20], [0.2, 0.4, 0.7], 'Trap fish are worth more', pct, ['trained'], 4.3, 0.95);
ranked('luckyhats', 'Lucky Pots', 'crew', [6, 12, 20], [0.1, 0.2, 0.35], 'Traps fish with more luck', v => `+${v.toFixed(2)}`, ['overtime'], 5.7, 1.3);
one('netmemory', 'Net Memory', 'crew', 5, 'Start every run with the Net', ['earlyhire'], 2.1, 2.45);
ranked('quicknet', 'Quick Net', 'crew', [5, 10, 18], [0.15, 0.3, 0.5], 'The Net is ready again sooner', less, ['netmemory'], 2.2, 3.75);
ranked('tank', 'Bigger Tank', 'crew', [4, 8, 16], [2, 4, 6], 'More aquarium slots', v => `+${v} slots`, ['trained'], 3.5, 2.6);
ranked('glasspolish', 'Polished Glass', 'crew', [6, 12, 20], [0.5, 1, 2], 'Aquarium fish earn more', pct, ['tank'], 4.8, 3.2);
ranked('keptfish', 'Kept Fish', 'crew', [10, 18], [3, 5], 'Keep aquarium fish through prestige', v => `${v} fish`, ['tank:2'], 3.7, 3.95);
one('nightshift', 'Quiet Waters', 'crew', 8, 'Traps fill 25% faster', ['trained:2'], 4.9, 2.05);
one('drone', 'Clockwork Pots', 'crew', 25, 'A full trap hauls itself (with the Full Pot bonus) and keeps fishing', ['nightshift'], 6.3, 2.5, { keystone: true });

// ---------------------------------------------------------------- Gates (purple, straight down) and the deep-water skills behind them
one('divingbell', 'Diving Bell', 'gate', 15, 'The Deep Sea can be travelled to', [], 0, 1.4, { minRanks: 6 });
ranked('nighteyes', 'Night Eyes', 'gate', [6, 12, 20], [0.2, 0.4, 0.7], 'The lantern reaches further in the Deep Sea', pct, ['divingbell'], -0.95, 2.15);
ranked('echo', 'Long Echo', 'gate', [6, 12, 20], [0.2, 0.35, 0.5], 'Sonar is ready again sooner', less, ['divingbell'], 0.95, 2.15);
one('pressurehull', 'Pressure Hull', 'gate', 45, 'The Abyss can be travelled to', ['divingbell'], 0, 2.65, { minRanks: 26 });
ranked('calmnerves', 'Calm Nerves', 'gate', [8, 16, 28], [0.15, 0.3, 0.5], 'Line tension builds more slowly in the Abyss', less, ['pressurehull'], -0.95, 3.4);
ranked('mawcall', 'Siren Song', 'gate', [10, 20], [0.2, 0.4], 'Less waiting between Deepmaw sightings', less, ['pressurehull'], 0.95, 3.4);
one('leviathan', 'Leviathan Hook', 'gate', 60, 'The Deepmaw can be fought', ['pressurehull'], 0, 3.9, { minRanks: 64 });
ranked('tidemastery', 'Tide Mastery', 'gate', [20, 25, 30, 35, 40, 50, 60, 70, 85, 100], [0.2, 0.4, 0.6, 0.8, 1, 1.25, 1.5, 1.8, 2.2, 3],
  'The sea itself pays you: every catch is worth more', pct, ['leviathan'], 1.1, 4.5, { keystone: true });

export const TREE: TreeNode[] = N;
export const TREE_BY_ID = Object.fromEntries(N.map(n => [n.id, n])) as Record<string, TreeNode>;

/** Splits a requirement ("eagle:2") into the skill and the rank it needs. */
export function parseReq(q: string): { id: string; rank: number } {
  const [id, r] = q.split(':');
  return { id, rank: r ? Number(r) : 1 };
}

/** Ids of the skills v1.7 reworked from rods and crew: their ranks are refunded (save v4). */
export const REWORKED_IDS = ['secondrod', 'earlyhire', 'trained', 'overtime', 'luckyhats', 'nightshift', 'drone'];

/** Saves before version 3 kept every rank as its own node ("steady1", "steady2"): fold them into ranks. */
export function foldOldTree(tree: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, v] of Object.entries(tree)) {
    if (!v) continue;
    const m = /^([a-z]+)(\d)$/.exec(key);
    const id = m ? m[1] : key, rank = m ? Number(m[2]) : v;
    const n = TREE_BY_ID[id];
    if (n) out[id] = Math.min(n.costs.length, Math.max(out[id] ?? 0, rank));
  }
  return out;
}

/** Pearls charged for a respec after the run's first cast (free before it). */
export const RESPEC_COST = 5 * TREE_COST_SCALE;
