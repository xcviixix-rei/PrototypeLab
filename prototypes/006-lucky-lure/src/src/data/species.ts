// Fish roster (GDD §5.6) and junk (GDD §5.5).
import type { ShadowSize } from './tuning';

export type ZoneId = 'pond' | 'river' | 'sea' | 'deep' | 'abyss';

export interface SpeciesDef {
  id: string;
  name: string;
  zone: ZoneId;
  shadow: ShadowSize;
  /** Average weight in kg. */
  avgKg: number;
  base: number;
  /** Relative weight inside its zone + shadow size pool. */
  weight: number;
  /** Body archetype key (shared shape family; the 2D sprites in src/r2d/fishart.ts are keyed by species id). */
  model: string;
  /** Tint multiplied over the model's own colours; null keeps the original. */
  tint: string | null;
  /** Displayed length of the leaping model in metres. */
  length: number;
  junk?: boolean;
  /** The final boss: fought, never rolled, not part of a Log page. */
  boss?: boolean;
  flavor: string;
}

const S = (o: Omit<SpeciesDef, 'weight' | 'tint'> & { weight?: number; tint?: string | null }): SpeciesDef => ({
  weight: 1,
  tint: null,
  ...o,
});

export const SPECIES: SpeciesDef[] = [
  // ---------- Pond ----------
  S({ id: 'mudminnow', name: 'Mudminnow', zone: 'pond', shadow: 'S', avgKg: 0.05, base: 1, weight: 1.4, model: 'tetra', tint: '#a8946a', length: 0.35, flavor: 'The most common fish in the game. Somebody has to be.' }),
  S({ id: 'bluegill', name: 'Bluegill Bub', zone: 'pond', shadow: 'S', avgKg: 0.2, base: 2, model: 'cardinal', tint: '#6f9fe8', length: 0.42, flavor: 'Small, round, and very sure of itself.' }),
  S({ id: 'perch', name: 'Pond Perch', zone: 'pond', shadow: 'M', avgKg: 0.4, base: 2, model: 'snapper', tint: '#c7d36a', length: 0.5, flavor: 'Striped like it means business.' }),
  S({ id: 'lilycarp', name: 'Lily Carp', zone: 'pond', shadow: 'M', avgKg: 2, base: 3, model: 'goldfish', length: 0.62, flavor: 'Lives under the lily pads. Pays rent in coins.' }),
  S({ id: 'catfish', name: 'Whiskered Catfish', zone: 'pond', shadow: 'L', avgKg: 4, base: 4, weight: 1.3, model: 'catfish', length: 0.8, flavor: 'Has seen things at the bottom of the pond.' }),
  S({ id: 'koi', name: 'Mirror Koi', zone: 'pond', shadow: 'L', avgKg: 3, base: 6, weight: 0.8, model: 'koi', length: 0.75, flavor: 'Admires its own reflection. So do you.' }),
  S({ id: 'turtle', name: 'Snapjaw Turtle', zone: 'pond', shadow: 'L', avgKg: 6, base: 8, weight: 0.5, model: 'turtle', length: 0.7, flavor: 'Not a fish. The Log says "close enough".' }),
  S({ id: 'pondking', name: 'Pond King', zone: 'pond', shadow: 'XL', avgKg: 12, base: 15, model: 'humphead', tint: '#ffd062', length: 1.3, flavor: 'The pond has one ruler. You just met it.' }),

  // ---------- River ----------
  S({ id: 'dace', name: 'Silver Dace', zone: 'river', shadow: 'S', avgKg: 0.15, base: 3, weight: 1.3, model: 'tetra', tint: '#d8e2ea', length: 0.38, flavor: 'Quick as a rumour.' }),
  S({ id: 'trout', name: 'Rainbow Trout', zone: 'river', shadow: 'S', avgKg: 0.9, base: 5, model: 'snapper', tint: '#ff9fc0', length: 0.55, flavor: 'Wears every colour at once.' }),
  S({ id: 'char', name: 'Brook Char', zone: 'river', shadow: 'M', avgKg: 1.2, base: 8, model: 'grouper', tint: '#8fb07a', length: 0.6, flavor: 'Cold water, warm spots.' }),
  S({ id: 'pike', name: 'River Pike', zone: 'river', shadow: 'M', avgKg: 3, base: 12, model: 'piranha', tint: '#9aa860', length: 0.85, flavor: 'All teeth and impatience.' }),
  S({ id: 'eel', name: 'Ribbon Eel', zone: 'river', shadow: 'M', avgKg: 1.5, base: 14, weight: 0.8, model: 'eel', tint: '#6b6a3a', length: 1.0, flavor: 'Goes upstream on principle.' }),
  S({ id: 'salmon', name: 'Leaping Salmon', zone: 'river', shadow: 'L', avgKg: 4, base: 24, model: 'grouper', tint: '#ff9c74', length: 0.8, flavor: 'Born to jump. Died to jump. Jumped anyway.' }),
  S({ id: 'gar', name: 'Longnose Gar', zone: 'river', shadow: 'L', avgKg: 5, base: 30, weight: 0.8, model: 'swordfish', tint: '#a4b090', length: 1.1, flavor: 'Its nose arrived a week before it did.' }),
  S({ id: 'sturgeon', name: 'Old Sturgeon', zone: 'river', shadow: 'XL', avgKg: 40, base: 120, model: 'shark', tint: '#9c8a70', length: 1.8, flavor: 'Older than the river, by its own account.' }),
  S({ id: 'mahseer', name: 'Golden Mahseer', zone: 'river', shadow: 'XL', avgKg: 25, base: 180, weight: 0.6, model: 'goldfish', tint: '#ffc94a', length: 1.5, flavor: 'The river\'s gold, swimming.' }),

  // ---------- Sea ----------
  S({ id: 'sardine', name: 'Sardine', zone: 'sea', shadow: 'S', avgKg: 0.1, base: 30, weight: 1.4, model: 'tetra', tint: '#b8d4e8', length: 0.3, flavor: 'Never alone. Never.' }),
  S({ id: 'mackerel', name: 'Mackerel', zone: 'sea', shadow: 'S', avgKg: 0.6, base: 45, model: 'cardinal', tint: '#5fa0a8', length: 0.5, flavor: 'Tiger stripes, goldfish brain.' }),
  S({ id: 'seabass', name: 'Sea Bass', zone: 'sea', shadow: 'M', avgKg: 2, base: 75, model: 'snapper', tint: '#a0a8b0', length: 0.65, flavor: 'Fancy restaurants are scared of it.' }),
  S({ id: 'flounder', name: 'Flounder', zone: 'sea', shadow: 'M', avgKg: 1.5, base: 90, model: 'flatfish', length: 0.6, flavor: 'Both eyes on one side. Both on you.' }),
  S({ id: 'puffer', name: 'Pufferfish', zone: 'sea', shadow: 'M', avgKg: 0.8, base: 120, weight: 0.8, model: 'puffer', length: 0.5, flavor: 'Takes being caught personally.' }),
  S({ id: 'octopus', name: 'Octopus', zone: 'sea', shadow: 'L', avgKg: 5, base: 180, model: 'octopus', tint: '#e07a6a', length: 0.9, flavor: 'Eight arms, zero intention of leaving quietly.' }),
  S({ id: 'mahi', name: 'Mahi-mahi', zone: 'sea', shadow: 'L', avgKg: 9, base: 220, model: 'grouper', tint: '#9fd04a', length: 1.0, flavor: 'So nice they named it twice.' }),
  S({ id: 'swordfish', name: 'Swordfish', zone: 'sea', shadow: 'L', avgKg: 60, base: 330, weight: 0.7, model: 'swordfish', length: 1.6, flavor: 'En garde.' }),
  S({ id: 'tuna', name: 'Bluefin Tuna', zone: 'sea', shadow: 'XL', avgKg: 200, base: 900, model: 'tuna', length: 2.0, flavor: 'A torpedo with opinions.' }),
  S({ id: 'sunfish', name: 'Ocean Sunfish', zone: 'sea', shadow: 'XL', avgKg: 1000, base: 1350, weight: 0.6, model: 'sunfish', length: 2.2, flavor: 'Mostly head. Entirely magnificent.' }),

  // ---------- Deep Sea ----------
  S({ id: 'lanternfish', name: 'Lanternfish', zone: 'deep', shadow: 'S', avgKg: 0.05, base: 85, weight: 0.4, model: 'tetra', tint: '#6ad0ff', length: 0.3, flavor: 'Brings its own light. Considerate.' }),
  S({ id: 'hatchetfish', name: 'Hatchetfish', zone: 'deep', shadow: 'S', avgKg: 0.05, base: 125, model: 'cardinal', tint: '#c0c8d8', length: 0.3, flavor: 'Looks permanently startled.' }),
  S({ id: 'viperfish', name: 'Viperfish', zone: 'deep', shadow: 'M', avgKg: 0.2, base: 210, model: 'piranha', tint: '#3a5a70', length: 0.5, flavor: 'Teeth too big to close its mouth.' }),
  S({ id: 'anglerfish', name: 'Anglerfish', zone: 'deep', shadow: 'M', avgKg: 3, base: 310, model: 'anglerfish', length: 0.7, flavor: 'A fellow angler. Professional courtesy.' }),
  S({ id: 'gulper', name: 'Gulper Eel', zone: 'deep', shadow: 'L', avgKg: 2, base: 460, model: 'eel', tint: '#2a2a3a', length: 1.2, flavor: 'Mostly mouth, by volume.' }),
  S({ id: 'frilledshark', name: 'Frilled Shark', zone: 'deep', shadow: 'L', avgKg: 9, base: 630, model: 'goblinshark', tint: '#7a6a60', length: 1.4, flavor: 'Dressed for an occasion 80 million years ago.' }),
  S({ id: 'coelacanth', name: 'Coelacanth', zone: 'deep', shadow: 'L', avgKg: 80, base: 980, weight: 0.6, model: 'humphead', tint: '#3a5a9a', length: 1.6, flavor: 'Living fossil. Still invoicing.' }),
  S({ id: 'giantsquid', name: 'Giant Squid', zone: 'deep', shadow: 'XL', avgKg: 250, base: 2500, model: 'octopus', tint: '#c04a4a', length: 2.6, flavor: 'The deep\'s favourite rumour.' }),
  S({ id: 'oarfish', name: 'Oarfish', zone: 'deep', shadow: 'XL', avgKg: 200, base: 3400, weight: 0.7, model: 'eel', tint: '#d8dce8', length: 3.2, flavor: 'The longest catch in the game. Sorry, cooler.' }),

  // ---------- Abyss ----------
  S({ id: 'glasssquid', name: 'Glass Squid', zone: 'abyss', shadow: 'S', avgKg: 0.5, base: 120, model: 'octopus', tint: '#bfefff', length: 0.6, flavor: 'You can see what it had for lunch.' }),
  S({ id: 'abyssjelly', name: 'Abyssal Jelly', zone: 'abyss', shadow: 'S', avgKg: 0.4, base: 170, model: 'jelly', tint: '#ff70e0', length: 0.6, flavor: 'Mostly water. Somehow still smug.' }),
  S({ id: 'ghostshark', name: 'Ghost Shark', zone: 'abyss', shadow: 'M', avgKg: 15, base: 340, model: 'shark', tint: '#e8eef8', length: 1.5, flavor: 'Not a ghost. Not technically a shark.' }),
  S({ id: 'boneeater', name: 'Bone-Eater', zone: 'abyss', shadow: 'M', avgKg: 1, base: 450, model: 'eel', tint: '#e0d0b0', length: 0.9, flavor: 'Lives on whale bones. Thinks you look bony.' }),
  S({ id: 'voidray', name: 'Void Ray', zone: 'abyss', shadow: 'L', avgKg: 120, base: 1000, model: 'manta', tint: '#5a3aa0', length: 2.4, flavor: 'Flies through the dark like it owns it.' }),
  S({ id: 'stareater', name: 'Star-Eater', zone: 'abyss', shadow: 'XL', avgKg: 300, base: 3400, model: 'anglerfish', tint: '#8a4aff', length: 2.6, flavor: 'Its lure is a star it caught earlier.' }),

  // The final catch (GDD §6.6): never rolled from a pool, only fought.
  S({ id: 'deepmaw', name: 'The Deepmaw', zone: 'abyss', shadow: 'XL', avgKg: 9000, base: 0, weight: 0, model: 'deepmaw', length: 9, boss: true, flavor: 'It was never hungry. It was curious about you.' }),

  // ---------- Junk ----------
  S({ id: 'boot', name: 'Old Boot', zone: 'pond', shadow: 'S', avgKg: 0.6, base: 1, weight: 1, model: 'boot', length: 0.4, junk: true, flavor: 'The classic. Someone is still looking for the other one.' }),
  S({ id: 'can', name: 'Tin Can', zone: 'pond', shadow: 'S', avgKg: 0.1, base: 1, weight: 1, model: 'can', length: 0.25, junk: true, flavor: 'Beans, probably. A long time ago.' }),
  S({ id: 'duck', name: 'Rubber Duck', zone: 'pond', shadow: 'S', avgKg: 0.05, base: 500, weight: 0.002, model: 'duck', length: 0.3, junk: true, flavor: 'Squeaks. Priceless. Well, 500 coins.' }),
  S({ id: 'bottle', name: 'Message in a Bottle', zone: 'river', shadow: 'S', avgKg: 0.5, base: 30, weight: 1, model: 'bottle', length: 0.35, junk: true, flavor: '"Whoever finds this: keep fishing."' }),
  S({ id: 'chest', name: 'Treasure Chest', zone: 'sea', shadow: 'S', avgKg: 20, base: 0, weight: 0.05, model: 'chest', length: 0.7, junk: true, flavor: 'X marked the spot. The spot was your hook.' }),
  S({ id: 'barnacle', name: "Whale's Barnacle", zone: 'sea', shadow: 'XL', avgKg: 3, base: 0, weight: 0, model: 'rock_medium', tint: '#c8c0b0', length: 0.6, junk: true, flavor: 'The whale did not notice. The whale never notices.' }),
];

export const SPECIES_BY_ID: Record<string, SpeciesDef> = Object.fromEntries(SPECIES.map(s => [s.id, s]));
export const FISH = SPECIES.filter(s => !s.junk);
export const JUNK = SPECIES.filter(s => s.junk);
