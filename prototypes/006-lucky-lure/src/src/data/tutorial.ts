// Onboarding tips (GDD §10.5): one-time coach marks, each shown the first time its feature appears or
// is first needed, never all at the start. When each one fires and finishes lives in src/ui/coach.ts.

/**
 * - `do` tips wait for the player to do the thing (they time out after `timeout` s if given).
 * - `info` tips explain something: a "Got it" button, and they fade on their own after `TUTORIAL.infoSeconds`.
 * Target: a CSS selector of a HUD element, or `world:<thing>` for a spot on the board (water, bobber,
 * crate, gull). `slow` runs the simulation at that speed while the tip is up, for the first hook and fight.
 */
export interface TipDef {
  id: string;
  kind: 'do' | 'info';
  target: string;
  text: string;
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
  /** Seconds between one tip closing and the next one opening. */
  gap: 0.8,
  /** Info tips close on their own after this long. */
  infoSeconds: 9,
  /** Taps near the bobber that finish the lure tip. */
  lureTaps: 3,
  /** Streak that brings up the streak tip. */
  streakAt: 3,
  /** Run time before the first prompt, so the board is seen first. */
  firstDelay: 0.8,
};

export const TIPS: TipDef[] = [
  // The first minute: the core loop, one step at a time, each closed by doing it.
  { id: 'cast', kind: 'do', target: 'world:water', text: 'Click the water to cast your line.' },
  { id: 'lure', kind: 'do', target: 'world:bobber', text: 'Fish swim to ripples. <b>Click near the bobber</b> to lure them in.', timeout: 20 },
  { id: 'hook', kind: 'do', target: 'world:bobber', text: 'A bite! <b>Click when the ring closes</b> on the bobber.', slow: 0.45 },
  { id: 'reel', kind: 'do', target: 'world:bobber', text: 'Hooked! <b>Tap the bobber</b> to reel it in.' },
  { id: 'coins', kind: 'info', target: '#coins', text: 'Every catch sells by itself. Your <b>coins</b> pile up here.' },
  { id: 'miss', kind: 'info', target: 'world:bobber', text: 'Too early or too late, and the fish slips away. Wait for the ring to close.' },
  { id: 'streak', kind: 'info', target: '#streak', text: 'Catch after catch builds your <b>Streak</b>. It multiplies what every fish is worth. A miss resets it.' },

  // The Tide Tree, the first time it opens (after the first Return to the Sea).
  { id: 'tree:intro', kind: 'info', screen: 'tree', target: '#tree .tree-pearls', text: 'The <b>Tide Tree</b>. Pearls grow its skills, and they stay with you through every run.' },
  { id: 'tree:node', kind: 'do', screen: 'tree', side: 'left', target: '#tree .node.available', text: 'Click a <b>glowing skill</b> to grow it. Many have several ranks. Hover any of them to read what each rank gives.', timeout: 40 },
  { id: 'tree:map', kind: 'info', screen: 'tree', side: 'up', target: '#tree .tree-zoom', text: 'The sea is wide. <b>Scroll</b> to zoom, and <b>hold the right mouse button and drag</b> to look around.' },
  { id: 'tree:start', kind: 'info', screen: 'tree', side: 'down', target: '#tree .tree-actions .start', text: 'Done? <b>Click here</b> to get back to fishing. The Tree has its own tab, so you can come back any time.' },

  // Arriving somewhere new.
  { id: 'zone:river', kind: 'info', target: 'world:water', text: 'The <b>River</b>: the current carries your bobber downstream. Cast <b>upstream</b> of a shadow for a luck bonus.', fallback: true },
  { id: 'zone:sea', kind: 'info', target: 'world:water', text: 'The <b>Sea</b>: waves hide the bobber, so watch the ring. Click passing <b>gulls</b> for pouches.', fallback: true },
  { id: 'zone:deep', kind: 'info', target: 'world:water', text: 'The <b>Deep Sea</b>: only the lantern lights the water. Glowing lights with no line are <b>anglerfish</b>: don\'t touch!', fallback: true },
  { id: 'zone:abyss', kind: 'info', target: 'world:water', text: 'The <b>Abyss</b>: every Rare+ fish fights, and fights back to back build <b>line tension</b>. Something enormous passes here…', fallback: true },

  // The tabs, each the moment it appears.
  { id: 'tab:shop', kind: 'do', target: '.tab[data-t=shop]', text: 'The <b>Shop</b> is open! Click it to spend your coins.', timeout: 30, fallback: true },
  { id: 'buy', kind: 'do', target: '#panel .item.can button', text: 'Upgrades make every cast better. <b>Buy one!</b>', timeout: 25 },
  { id: 'tab:bait', kind: 'do', target: '.tab[data-t=bait]', text: 'New: <b>Bait</b>. Better bait draws rarer fish, and the best you own is used automatically.', timeout: 25, fallback: true },
  { id: 'tab:gear', kind: 'do', target: '.tab[data-t=gear]', text: 'New: <b>Gear</b>. Better rods, and more of them.', timeout: 25, fallback: true },
  { id: 'rod2', kind: 'do', target: 'world:water', text: 'Two rods! <b>Click the water again</b> to cast the second bobber. Juggle them both.', timeout: 25 },
  { id: 'tab:log', kind: 'do', target: '.tab[data-t=log]', text: 'The <b>Fish Log</b> opened. Every new species and every new mark banks <b>Pearls</b>.', timeout: 25, fallback: true },
  { id: 'pearls', kind: 'info', target: '#pearls', text: 'Banked <b>Pearls</b> wait here. They are paid out when you <b>Return to the Sea</b>.' },
  { id: 'orders', kind: 'info', target: '#order', text: 'The fishmonger has an <b>Order</b>. Fill it for bonus coins, or click ↻ to swap it.', fallback: true },
  { id: 'tab:travel', kind: 'do', target: '.tab[data-t=travel]', text: 'New waters! Open <b>Travel</b> to sail on.', timeout: 30, fallback: true },
  { id: 'tab:tree', kind: 'do', target: '.tab[data-t=tree]', text: 'Spend Pearls on the <b>Tide Tree</b>. What grows there stays for good.', timeout: 40 },

  // Things on the board, the first time one shows up.
  { id: 'flotsam', kind: 'do', target: 'world:crate', text: 'A floating <b>crate</b>! Click it for coins or a bonus.', timeout: 20 },
  { id: 'gull', kind: 'do', target: 'world:gull', text: 'A <b>gull</b> with a pouch! Click it before it flies off.', timeout: 15 },
  { id: 'fight', kind: 'do', target: '#reel', text: 'A big one fights! <b>Hold the mouse button</b> to reel, and keep the needle in the green.', slow: 0.5 },
  { id: 'keep', kind: 'do', target: '#keep', text: 'A rare catch! <b>Keep it</b> in the aquarium and it earns 1% of its value every second.', timeout: 12 },
  { id: 'event', kind: 'info', target: '#banner', text: 'An <b>event</b>! The water changes for a short while. Make the most of it.' },
  { id: 'buff', kind: 'info', target: '#buffs', text: 'Your bonus ticks down here.' },
  { id: 'net', kind: 'do', target: '#netbtn', text: 'The <b>Net</b>! Click it, then drag a circle over small shadows to scoop them all.', timeout: 40, fallback: true },
  { id: 'sonar', kind: 'do', target: '#sonarbtn', text: 'Dark water. Click <b>SONAR</b> to light up every shadow for a moment.', timeout: 30 },
  { id: 'prestige', kind: 'info', target: '#conch', text: 'The sea is calling. <b>Return to the Sea</b> to start over with Pearls that make you stronger for good. No rush: the button stays.', fallback: true },

];

export const TIP_BY_ID: Record<string, TipDef> = Object.fromEntries(TIPS.map(t => [t.id, t]));
