// Onboarding tips (GDD §10.5): one-time coach marks, each shown the first time its feature appears or
// is first needed, never all at the start. When each one fires and finishes lives in src/ui/coach.ts.

/**
 * - `do` tips wait for the player to do the thing. Doing it at any time, tip or no tip, retires the tip for good.
 * - `info` tips explain something: a "Got it" button, and they fade on their own after `TUTORIAL.infoSeconds`.
 * Every tip also retires after `TUTORIAL.maxShows` showings or its seconds on screen, whichever comes first.
 * Target: a CSS selector of a HUD element, or `world:<thing>` for a spot on the board (water, bobber,
 * crate, gull). `slow` runs the simulation at that speed while the tip is up, for the first bite and fight.
 */
export interface TipDef {
  id: string;
  kind: 'do' | 'info';
  target: string;
  text: string;
  /** Seconds on screen in all before it gives up (default `TUTORIAL.doSeconds`). */
  timeout?: number;
  slow?: number;
  /** Which side of the target the bubble goes (default: chosen from where the target is). */
  side?: 'up' | 'down' | 'left' | 'right';
  /** Only shown on this full-screen view (the Tide Tree); other tips wait while it is open. */
  screen?: 'tree';
  /** Shown as a toast instead when tips are switched off (things the player must still be told). */
  fallback?: boolean;
}

export const TUTORIAL = {
  /** Quiet seconds between one tip closing and the next one opening (time-critical tips skip it). */
  gap: 5,
  /** The same on the Tide Tree screen, where nothing else is going on. */
  treeGap: 1,
  /** A tip whose moment passed may come back until it has been shown this often. */
  maxShows: 2,
  /** Do tips give up after this many seconds on screen. */
  doSeconds: 8,
  /** Info tips close on their own after this long. */
  infoSeconds: 7,
  /** Taps near the bobber that finish the lure tip. */
  lureTaps: 3,
  /** Streak that brings up the streak tip. */
  streakAt: 2,
  /** Run time before the first prompt, so the board is seen first. */
  firstDelay: 0.8,
};

export const TIPS: TipDef[] = [
  // The first minute: the core loop, one step at a time, each closed by doing it.
  // Casting is the one thing nobody can play without, so that tip waits as long as it takes.
  { id: 'cast', kind: 'do', target: 'world:water', text: 'Click the water to cast your line.', timeout: Infinity },
  { id: 'lure', kind: 'do', target: 'world:bobber', text: 'Fish swim to ripples. <b>Click near the bobber</b> to lure them in.' },
  { id: 'pulse', kind: 'do', target: 'world:bobber', text: 'A bite! <b>Click when the ring turns gold</b>.', slow: 0.5 },
  { id: 'pull', kind: 'do', target: 'world:bobber', text: 'Hooked! <b>Click on gold</b> again to pull it in.', slow: 0.5 },
  { id: 'coins', kind: 'info', target: '#coins', text: 'Every catch sells by itself. Your <b>coins</b> pile up here.' },
  { id: 'streak:perfect', kind: 'info', target: '#streak', text: '<b>Perfect</b> hooks in a row build your <b>Streak</b>. It multiplies what every fish is worth. It never fades, but a hook off the gold ends it.' },

  // The Tide Tree, the first time it opens (after the first Return to the Sea).
  { id: 'tree:intro', kind: 'info', screen: 'tree', target: '#tree .tree-pearls', text: 'The <b>Tide Tree</b>. Pearls grow its skills, and they stay with you through every run.' },
  { id: 'tree:node', kind: 'do', screen: 'tree', side: 'left', target: '#tree .node.available', text: 'Click a <b>glowing skill</b> to grow it. Many have several ranks. Hover any of them to read what each rank gives.' },
  { id: 'tree:map', kind: 'info', screen: 'tree', side: 'up', target: '#tree .tree-zoom', text: 'The sea is wide. <b>Scroll</b> to zoom, and <b>hold the right mouse button and drag</b> to look around.' },
  { id: 'tree:start', kind: 'info', screen: 'tree', side: 'down', target: '#tree .tree-actions .start', text: 'Done? <b>Click here</b> to get back to fishing. The Tree has its own tab, so you can come back any time.' },

  // Arriving somewhere new.
  { id: 'zone:river', kind: 'info', target: 'world:water', text: 'The <b>River</b>: the current carries your bobber downstream. Cast <b>upstream</b> of a shadow for a luck bonus.', fallback: true },
  { id: 'zone:sea', kind: 'info', target: 'world:water', text: 'The <b>Sea</b>: big fish live far out. Click passing <b>gulls</b> for pouches.', fallback: true },
  { id: 'zone:deep', kind: 'info', target: 'world:water', text: 'The <b>Deep Sea</b>: only the lantern lights the water. Glowing lights with no line are <b>anglerfish</b>: don\'t touch!', fallback: true },
  { id: 'zone:abyss', kind: 'info', target: 'world:water', text: 'The <b>Abyss</b>: every Rare+ fish fights, and fights back to back build <b>line tension</b>. Something enormous passes here…', fallback: true },

  // The tabs, each the moment it appears.
  { id: 'tab:shop', kind: 'do', target: '.tab[data-t=shop]', text: 'The <b>Shop</b> is open! Click it to spend your coins.', fallback: true },
  { id: 'buy', kind: 'do', target: '#panel .item.can button', text: 'Upgrades make every cast better. <b>Buy one!</b>' },
  { id: 'tab:bait', kind: 'do', target: '.tab[data-t=bait]', text: 'New: <b>Bait</b>. Better bait draws rarer fish, and the best you own is used automatically.', fallback: true },
  { id: 'tab:gear', kind: 'do', target: '.tab[data-t=gear]', text: 'New: <b>Gear</b>. Better rods, and <b>traps</b> that fish while you do.', fallback: true },
  { id: 'trapown', kind: 'do', target: 'world:trap', text: 'Your first <b>trap</b> catches fish by itself. Whenever you like, <b>click it</b> to sell what it caught.' },
  { id: 'trapfull', kind: 'do', target: 'world:trap', text: 'A <b>full trap</b>! <b>Click it</b> to haul it up: a full pot pays <b>+25%</b>.' },
  { id: 'tab:log', kind: 'do', target: '.tab[data-t=log]', text: 'The <b>Fish Log</b> opened. Every new species and every new mark banks <b>Pearls</b>.', fallback: true },
  { id: 'pearls', kind: 'info', target: '#pearls', text: 'Banked <b>Pearls</b> wait here. They are paid out when you <b>Return to the Sea</b>.' },
  { id: 'orders', kind: 'info', target: '#order', text: 'The fishmonger has an <b>Order</b>. Fill it for bonus coins, or click ↻ to swap it.', fallback: true },
  { id: 'tab:travel', kind: 'do', target: '.tab[data-t=travel]', text: 'New waters! Open <b>Travel</b> to sail on.', fallback: true },
  { id: 'tab:tree', kind: 'do', target: '.tab[data-t=tree]', text: 'Spend Pearls on the <b>Tide Tree</b>. What grows there stays for good.' },

  // Things on the board, the first time one shows up.
  { id: 'flotsam', kind: 'do', target: 'world:crate', text: 'A floating <b>crate</b>! Click it for coins or a bonus.' },
  { id: 'gull', kind: 'do', target: 'world:gull', text: 'A <b>gull</b> with a pouch! Click it before it flies off.' },
  { id: 'fight', kind: 'do', target: '#reel', text: 'A big one! <b>Keep clicking on gold</b> to win the fight.', slow: 0.5 },
  { id: 'keep', kind: 'do', target: '#keep', text: 'A rare catch! <b>Keep it</b> in the aquarium and it earns 1% of its value every second.' },
  { id: 'event', kind: 'info', target: '#banner', text: 'An <b>event</b>! The water changes for a short while. Make the most of it.' },
  { id: 'buff', kind: 'info', target: '#buffs', text: 'Your bonus ticks down here.' },
  { id: 'net', kind: 'do', target: '#netbtn', text: 'The <b>Net</b>! Click it, then drag a circle over small shadows to scoop them all.', fallback: true },
  { id: 'sonar', kind: 'do', target: '#sonarbtn', text: 'Dark water. Click <b>SONAR</b> to light up every shadow for a moment.' },
  { id: 'prestige', kind: 'info', target: '#conch', text: 'The sea is calling. <b>Return to the Sea</b> to start over with Pearls that make you stronger for good. No rush: the button stays.', fallback: true },

];

export const TIP_BY_ID: Record<string, TipDef> = Object.fromEntries(TIPS.map(t => [t.id, t]));
