'use strict';
/* =====================================================================
   MOLE WHACKER ROGUELITE — DATA & TUNING
   Every number a designer may want to tweak lives in this file.
   ===================================================================== */

const TUNING = {
  // ---- Run structure ------------------------------------------------
  // The run is the MATCHES table below. The player never sees how many there are.
  endlessGrowth: 1.7,            // target multiplier per match after the final boss
  endlessBossEvery: 3,           // in Endless, every 3rd match is a boss
  baseRounds: 3,                 // rounds per match

  // ---- Stamina: a round lasts until you run out ------------------------
  baseStamina: 50,               // stamina per round
  staminaDrain: 1,               // stamina lost every second (fatigue): more moles = more whacks per round
  swingCost: 1,                  // every whack on a mole
  whiffCost: 2,                  // hitting an empty hole
  escapeCost: 1,                 // a mole (not a bomb) gets away
  bombStamina: 3,                // extra cost for whacking a Bomb in Disguise
  bankStaminaPerTicket: 10,      // ending a round early (target met): 1 ticket per 10 stamina left...
  bankTicketCap: 5,              // ...up to this many

  // ---- Accuracy: a round with no misses (whiffs or bombs) ------------
  perfectMinWhacks: 10,          // whacks needed for it to count
  perfectScoreBonus: 0.25,       // +25% round score
  perfectTickets: 3,             // +3 tickets in the payout

  // ---- Spawning ---------------------------------------------------------
  // The board starts quiet and never gets busier by itself. More moles (and so more
  // whacks before fatigue ends the round) only come from relics, buffs, skills and consumables.
  // What gets harder every match: moles retreat faster, and tougher mole types join.
  spawnInterval: 0.85,           // seconds between spawns (x0.7-1.3 random), divided by spawn rate
  maxActiveBase: 3,              // max moles on the board, plus upgrades
  upTimeDecay: 0.955,            // moles stay up x this per match (match 10 is ~0.66)
  upTimeMin: 0.55,

  // ---- Scoring --------------------------------------------------------
  comboEvery: 5,                 // hits per combo tier
  comboStep: 0.25,               // +Mult per combo tier
  comboCap: 3,                   // max Mult from combo
  critMult: 2,
  bombPenaltyPct: 0.10,          // whacking a Bomb costs 10% of round score...
  bombPenaltyMin: 25,            // ...or at least this much
  swingCooldown: 0.06,           // seconds between swings (anti auto-clicker)

  // ---- Economy (Tickets) ------------------------------------------------
  startTickets: 6,
  roundBaseTickets: 3,           // payout = this + round# in match + floor(match# / 3)  -> grows every round
  parBonus: 1,                   // beat par (target / rounds) in a round
  earlyClearPerRound: 4,         // clear a match early: per unused round
  interestPer: 5,                // +1 ticket per 5 held...
  interestCap: 5,                // ...up to this many
  rerollBase: 2,                 // +1 each reroll in the same visit
  capsuleBase: 12,               // gacha relic...
  capsuleStep: 3,                // ...+3 each capsule bought in the same visit
  relicSlots: 5,
  consumableSlots: 3,
  shopRelics: 3,
  shopConsumables: 2,
  rarityWeights: [[70, 25, 5], [55, 33, 12], [45, 37, 18], [38, 38, 24], [32, 40, 28]], // common/uncommon/rare by area
  capsuleWeights: [50, 35, 15],
  buffSkipTickets: 6,

  // ---- Mole Radar (in-run mole discovery) -------------------------------
  discoveryRate: 0.6,            // progress per ROUND = rate x (round score / match target)
  discoveryCap: 1.5,             // max progress from a single match (summed over its rounds)

  // ---- Meta currency (Stars) -------------------------------------------
  // Clearing match N pays N stars (1 + 2 + 3 ...), so going deeper pays a lot more.
  starsBossBonus: 3,
  starsParticipation: 3,         // runs end earlier now: a floor so short runs still feed the Skill Tree
  starsVictory: 20,
  starsRecord: 3,
};

/* ---------------------------------------------------------------------
   MATCHES — the whole run. Targets grow ~x1.7-2 per match, faster than a
   player's score grows from in-run upgrades alone, so the first runs end
   early and winning needs Skill Tree upgrades (or a lucky build). From
   match 3 on, a run that ignores the Prize Counter fails.
   boss: true = random boss modifier, 'king' = the final boss.
   area: index into AREA_NAMES (shown instead of a match count).
   --------------------------------------------------------------------- */
const MATCHES = [
  { target: 500,   area: 0 },              // a tutorial: everyone clears it
  { target: 1000,  area: 0 },
  { target: 1800,  area: 0, boss: true },  // needs a relic or a good buff
  { target: 3300,  area: 1 },
  { target: 5800,  area: 1 },
  { target: 10000, area: 1, boss: true },
  { target: 17000, area: 2 },
  { target: 28000, area: 2, boss: true },
  { target: 55000, area: 3 },
  { target: 90000, area: 3, boss: 'king' },
];

const RARITY = {
  common:   { label: 'Common',   color: '#9fb6cc', price: 10 }, // relics are the big purchase...
  uncommon: { label: 'Uncommon', color: '#4fc3f7', price: 15 },
  rare:     { label: 'Rare',     color: '#ffb300', price: 22 }, // ...consumables cost 1-3
  fused:    { label: 'Fused',    color: '#ff7ae0', price: 30 }, // made at the Prize Counter, never sold in it
};

const AREA_NAMES = ['Kiddie Corner', 'High-Score Hall', 'The Back Room', "The King's Burrow", 'Endless Basement'];

/* ---------------------------------------------------------------------
   MOLES  — hp, base points, seconds up, spawn weight
   --------------------------------------------------------------------- */
const MOLES = {
  common:  { name: 'Mole',          hp: 1,  pts: 10,  up: 1.25, weight: 100, desc: 'Your everyday lawn menace.' },
  speedy:  { name: 'Zippy Mole',    hp: 1,  pts: 20,  up: 0.70, weight: 40,  desc: 'Pops up and vanishes fast.' },
  golden:  { name: 'Golden Mole',   hp: 1,  pts: 15,  up: 0.85, weight: 8,   tickets: 2, desc: 'Rare. Drops <b>2 🎟</b> when whacked.' },
  hardhat: { name: 'Hard Hat Mole', hp: 2,  pts: 30,  up: 1.45, weight: 32,  desc: 'Takes <b>2 hits</b>. The first one knocks its helmet off.' },
  bomb:    { name: 'Bomb in Disguise', hp: 1, pts: 0, up: 1.60, weight: 16,  bomb: true, desc: "A bomb wearing a fake mole nose. <b>DON'T whack it</b>: costs 10% of your round score and your combo." },
  mama:    { name: 'Mama Mole',     hp: 1,  pts: 25,  up: 1.35, weight: 16,  desc: 'Whack her and <b>2 Baby Moles</b> pop out.' },
  baby:    { name: 'Baby Mole',     hp: 1,  pts: 8,   up: 0.75, weight: 0,   desc: 'Tiny, fast, spawned by Mama Mole.' },
  jumper:  { name: 'Jumpy Mole',    hp: 2,  pts: 40,  up: 1.15, weight: 20,  desc: 'Hit it once and it <b>jumps to another hole</b>.' },
  ghost:   { name: 'Ghost Mole',    hp: 1,  pts: 45,  up: 1.05, weight: 16,  desc: 'Flickers in and out of sight.' },
  iron:    { name: 'Iron Mole',     hp: 4,  pts: 70,  up: 2.10, weight: 12,  desc: 'Armored tank. <b>4 HP</b>, slow to retreat.' },
  snack:   { name: 'Snack Mole',    hp: 1,  pts: 15,  up: 0.95, weight: 12,  stamina: 2, desc: 'Carries a donut. Whack it for <b>+2 ⚡ stamina</b>.' },
  thief:   { name: 'Thief Mole',    hp: 1,  pts: 35,  up: 0.80, weight: 14,  thief: true, desc: 'Quick and sneaky. If it escapes it <b>steals 1 🎟</b> from your payout.' },
  king:    { name: 'The Mole King', hp: 12, pts: 250, up: 3.20, weight: 0,   boss: true, desc: 'Ruler of the arcade, deep below. <b>12 HP</b>, worth 250.' },
};
// The order new moles are discovered by the Mole Radar during a run.
const DISCOVERY_ORDER = ['speedy', 'golden', 'hardhat', 'snack', 'bomb', 'mama', 'jumper', 'thief', 'ghost', 'iron'];

/* ---------------------------------------------------------------------
   BOSS MODIFIERS — every 3rd match (Balatro boss blinds / StS elites)
   --------------------------------------------------------------------- */
const BOSSES = {
  rush:      { name: 'Rush Hour',         icon: '🚦', desc: 'Moles retreat <b>30% faster</b>.' },
  hardhats:  { name: 'Safety Inspection', icon: '⛑️', desc: 'Every mole has <b>+1 HP</b>.' },
  minefield: { name: 'Minefield',         icon: '💣', desc: 'Bombs in Disguise show up <b>constantly</b>.' },
  blackout:  { name: 'Blackout',          icon: '🔦', desc: 'The lights are out. You can only see <b>near your hammer</b>.' },
  cap:       { name: 'Tilt Sensor',       icon: '📉', desc: 'Combo Mult is <b>capped at x1.5</b>.' },
  union:     { name: 'Union Rules',       icon: '🪧', desc: 'Mandatory breaks: <b>-25% stamina</b> every round.' },
  sticky:    { name: 'Sticky Floor',      icon: '🫠', desc: 'Whiffs cost <b>+2 ⚡</b> and escapes cost <b>+1 ⚡</b>.' },
  heist:     { name: 'Heist Night',       icon: '🦝', desc: 'Thief Moles show up <b>constantly</b>. Each escape steals 1 🎟.' },
  king:      { name: 'The Mole King',     icon: '👑', final: true, desc: '<b>The Mole King</b> (12 HP, 250 pts) surfaces every 6 seconds. All moles are a bit faster.' },
};

/* ---------------------------------------------------------------------
   RELICS — passive, fixed slots, sellable (Balatro jokers / Raccoin chips / StS relics)
   Hooks:  apply(stats, inst)            static stat changes
           flat(inst, ctx) -> +points    addMult(inst, ctx) -> +Mult
           xmult(inst, ctx) -> xPoints   typeX(inst, mole) -> xPoints for a mole type
           onKill(inst, ctx)             roundEnd(inst, info) -> [[label, tickets]]
           requires: mole type that must be discovered before it appears in shops
           lock: Skill Tree node that adds it to the shop pool (no lock = always in the pool)
   --------------------------------------------------------------------- */
const RELICS = [
  // ---- Common ----
  { id: 'rubber_grip',  name: 'Rubber Grip',    icon: '🧤', rarity: 'common', desc: '<b>+3</b> points per whack.', apply: s => { s.flat += 3; } },
  { id: 'lucky_penny',  name: 'Lucky Penny',    icon: '🪙', rarity: 'common', desc: '<b>+2 🎟</b> at the end of every round.', roundEnd: () => [['Lucky Penny', 2]] },
  { id: 'water_bottle', name: 'Water Bottle',   icon: '💧', rarity: 'common', desc: '<b>+5 stamina</b> every round.', apply: s => { s.stamina += 5; } },
  { id: 'warm_up',      name: 'Warm-Up Band',   icon: '🎽', rarity: 'common', desc: 'Start every round with <b>5 combo</b>.', apply: s => { s.startCombo += 5; } },
  { id: 'glue_trap',    name: 'Glue Trap',      icon: '🍯', rarity: 'common', desc: 'Moles stay up <b>20% longer</b>.', apply: s => { s.upTime *= 1.2; } },
  { id: 'gold_detector',name: 'Gold Detector',  icon: '📡', rarity: 'common', requires: 'golden', desc: 'Golden Moles appear <b>3x</b> as often.', apply: s => { s.goldenMult *= 3; } },
  { id: 'sugar_rush',   name: 'Sugar Rush',     icon: '🍬', rarity: 'common', desc: '<b>x2 points</b> on your first <b>10 swings</b> of each round.', xmult: (i, c) => (c.R.swings <= 10 ? 2 : 1) },
  { id: 'last_gasp',    name: 'Last Gasp',      icon: '😮‍💨', rarity: 'common', desc: '<b>x2 points</b> while you have <b>10 stamina or less</b>.', xmult: (i, c) => (c.R.stamina <= 10 ? 2 : 1) },
  { id: 'mole_magnet',  name: 'Mole Magnet',    icon: '🧲', rarity: 'common', desc: '<b>+25%</b> mole spawn rate.', apply: s => { s.spawnRate *= 1.25; } },
  { id: 'piggy_bank',   name: 'Piggy Bank',     icon: '🐷', rarity: 'common', desc: '<b>+4</b> max interest per round.', apply: s => { s.interestCap += 4; } },
  { id: 'can_opener',   name: 'Can Opener',     icon: '🥫', rarity: 'common', requires: 'hardhat', desc: '<b>+1 damage</b> against moles with 2+ HP.', apply: s => { s.armorDmg += 1; } },
  { id: 'bomb_squad',   name: 'Bomb Squad Badge', icon: '🧯', rarity: 'common', requires: 'bomb', desc: 'Bombs are <b>defused</b> instead: +30 points, no penalty.' },
  { id: 'light_touch',  name: 'Light Touch',    icon: '🫳', rarity: 'common', lock: 'cat2', desc: 'Whacks have a <b>10%</b> chance to cost <b>no stamina</b>.', apply: s => { s.freeSwing += 0.1; } },

  // ---- Uncommon ----
  { id: 'iron_weight',  name: 'Iron Weight',    icon: '🏋️', rarity: 'uncommon', desc: '<b>+1 damage</b>. Fewer swings per tough mole.', apply: s => { s.damage += 1; } },
  { id: 'clover',       name: 'Four-Leaf Clover', icon: '🍀', rarity: 'uncommon', desc: '<b>+15%</b> critical chance. Crits score x2.', apply: s => { s.crit += 0.15; } },
  { id: 'steady_hands', name: 'Steady Hands',   icon: '🧘', rarity: 'uncommon', desc: 'Your first <b>2 whiffs</b> each round don\'t break combo.', apply: s => { s.whiffShields += 2; } },
  { id: 'coupon_book',  name: 'Coupon Book',    icon: '🏷️', rarity: 'uncommon', desc: 'Prize Counter prices <b>-20%</b>. Rerolls cost <b>1 less</b>.', apply: s => { s.discount += 0.2; s.rerollDiscount += 1; } },
  { id: 'running_shoes',name: 'Running Shoes',  icon: '👟', rarity: 'uncommon', requires: 'speedy', desc: 'Zippy and Baby Moles are worth <b>x3</b>.', typeX: (i, m) => (m.type === 'speedy' || m.type === 'baby' ? 3 : 1) },
  { id: 'clipboard',    name: "Foreman's Clipboard", icon: '📋', rarity: 'uncommon', requires: 'hardhat', desc: 'Hard Hat and Iron Moles are worth <b>x2</b>.', typeX: (i, m) => (m.type === 'hardhat' || m.type === 'iron' ? 2 : 1) },
  { id: 'streak_ribbon',name: 'Streak Ribbon',  icon: '🎗️', rarity: 'uncommon', lock: 'cat1', desc: 'Combo Mult grows <b>50% faster</b> and caps <b>+1</b> higher.', apply: s => { s.comboStep *= 1.5; s.comboCap += 1; } },
  { id: 'token_jar',    name: 'Token Jar',      icon: '🕹️', rarity: 'uncommon', lock: 'cat1', desc: '<b>+2 points</b> per whack for every relic you own.', flat: () => 2 * RUN.relics.length, counter: () => '+' + 2 * RUN.relics.length },
  { id: 'perfectionist',name: 'Perfectionist',  icon: '💯', rarity: 'uncommon', lock: 'cat1', desc: '<b>+1 Mult</b> while you have 0 whiffs this round.', addMult: (i, c) => (c.R.whiffs === 0 ? 1 : 0) },
  { id: 'protein',      name: 'Protein Shake',  icon: '🥛', rarity: 'uncommon', lock: 'cat1', desc: 'Every <b>6th whack</b> gives back <b>+1 stamina</b>.', apply: s => { s.proteinShake = true; } },
  { id: 'ticket_wheel', name: 'Ticket Wheel',   icon: '🎡', rarity: 'uncommon', lock: 'cat2', desc: '<b>+1 🎟</b> per 15 best combo at the end of each round (max +5).',
    roundEnd: (i, info) => { const n = Math.min(5, Math.floor(info.bestCombo / 15)); return n > 0 ? [['Ticket Wheel', n]] : []; } },
  { id: 'fresh_legs',   name: 'Fresh Legs',     icon: '🦵', rarity: 'uncommon', lock: 'cat2', desc: '<b>+1 Mult</b> while you have <b>more than half</b> your stamina.', addMult: (i, c) => (c.R.stamina > c.R.maxStamina / 2 ? 1 : 0) },
  { id: 'snowball',     name: 'Score Snowball', icon: '☃️', rarity: 'uncommon', lock: 'cat3', init: { v: 0 }, desc: 'Gains <b>+2 points</b> per whack every round you beat par (max +30).', flat: i => i.data.v, counter: i => '+' + i.data.v,
    roundEnd: (i, info) => { if (info.beatPar && i.data.v < 30) { i.data.v = Math.min(30, i.data.v + 2); return [[`Score Snowball grew to +${i.data.v}`, 0]]; } } },

  // ---- Rare ----
  { id: 'double_down',  name: 'Double Down',    icon: '🎲', rarity: 'rare', desc: '<b>x1.5 points</b> on every whack.', apply: s => { s.xmult *= 1.5; } },
  { id: 'golden_hammer',name: 'Golden Hammer',  icon: '🏆', rarity: 'rare', desc: 'Every whack has an <b>8%</b> chance to drop <b>1 🎟</b>.',
    onKill: (i, c) => { if (rng() < 0.08) { c.R.tickets += 1; floatText(c.pt, '+1 🎟', 'tix', 18, 220); SFX.coin(); } } },
  { id: 'energy_crystal', name: 'Energy Crystal', icon: '🔮', rarity: 'rare', desc: '<b>+8 stamina</b> per round. Moles stay up <b>10% longer</b>.', apply: s => { s.stamina += 8; s.upTime *= 1.1; } },
  { id: 'glass_hammer', name: 'Glass Hammer',   icon: '💎', rarity: 'rare', lock: 'cat2', desc: '<b>x2 points</b>, but every whiff costs <b>5%</b> of your round score.', apply: s => { s.xmult *= 2; },
    onWhiff: (i, c) => { const lost = Math.round(c.R.score * 0.05); if (lost > 0) { c.R.score -= lost; floatText(c.pt, '-' + lost, 'bad small', 24); } } },
  { id: 'collector',    name: "Collector's Card", icon: '🃏', rarity: 'rare', lock: 'cat3', desc: '<b>+0.5 Mult</b> for each different mole type whacked this round.', addMult: (i, c) => 0.5 * c.R.typesHit.size,
    counter: () => (R ? '+' + (0.5 * R.typesHit.size).toFixed(1) : '') },
  { id: 'hydra',        name: 'Hydra Hammer',   icon: '🐉', rarity: 'rare', lock: 'cat3', desc: '<b>25%</b> chance a whacked mole instantly pops up somewhere else.' },
  { id: 'marathon',     name: 'Marathon Medal', icon: '🏅', rarity: 'rare', lock: 'cat3', desc: '<b>x1.08 points</b> for every 10 max stamina you have (x1.4 at 50).',
    xmult: () => 1 + 0.08 * Math.floor(RUN.S.stamina / 10), counter: () => 'x' + (1 + 0.08 * Math.floor(RUN.S.stamina / 10)).toFixed(2) },
  { id: 'zen_mallet',   name: 'Zen Mallet',     icon: '☯️', rarity: 'rare', lock: 'cat4', desc: 'Your combo <b>never drops below 10</b>.', apply: s => { s.comboFloor = Math.max(s.comboFloor, 10); } },
  { id: 'shockwave',    name: 'Shockwave Charm', icon: '💥', rarity: 'rare', lock: 'cat4', desc: 'Whacks deal <b>1 damage</b> to moles in adjacent holes, for free.', apply: s => { s.splash += 1; } },
  { id: 'lucky_seven',  name: 'Lucky Seven',    icon: '🎰', rarity: 'rare', lock: 'cat4', desc: 'Every <b>7th whack</b> is a guaranteed crit, and crits score <b>+1x</b> more.', apply: s => { s.critMult += 1; } },
];

/* ---------------------------------------------------------------------
   CONSUMABLES — one-use, limited slots (StS potions / Balatro tarots)
   lock: Skill Tree node that adds it to the shop pool
   --------------------------------------------------------------------- */
const CONSUMABLES = [
  { id: 'freeze',      name: 'Freeze Spray',     icon: '❄️', price: 2, desc: 'Freezes <b>every mole</b> for 5 seconds. Frozen moles can\'t escape, and your stamina stops draining.', use: () => { R.freezeT = 5; } },
  { id: 'frenzy',      name: 'Frenzy Soda',      icon: '🥤', price: 2, desc: 'For 6 seconds, moles spawn <b>3x as fast</b>.', use: () => { R.frenzyT = 6; } },
  { id: 'combo_juice', name: 'Combo Juice',      icon: '🧃', price: 1, desc: '<b>+15 combo</b> instantly.', use: () => { addCombo(15); } },
  { id: 'energy_bar',  name: 'Energy Bar',       icon: '🍫', price: 2, desc: '<b>+15 stamina</b> right now.', use: () => { gainStamina(15, true); } },
  { id: 'lure',        name: 'Worm Lure',        icon: '🪱', price: 1, desc: 'For 8 seconds, moles stay up <b>twice as long</b>.', use: () => { R.lureT = 8; } },
  { id: 'scratch',     name: 'Scratch Card',     icon: '🎫', price: 2, anytime: true, desc: 'Win <b>0-6 🎟</b>. Can also be used at the Prize Counter.', use: () => scratchCard() },
  { id: 'earthquake',  name: 'Earthquake',       icon: '🌋', price: 2, lock: 'kit_demo', desc: 'Deal <b>3 damage</b> to every mole on the board. Bombs are safely buried. Costs no stamina.', use: () => { earthquake(); } },
  { id: 'mega',        name: 'Mega Mallet',      icon: '💪', price: 3, lock: 'kit_demo', desc: 'Your next <b>10 whacks</b> deal +2 damage and score <b>x3</b>.', use: () => { R.megaHits += 10; } },
  { id: 'golden_bell', name: 'Golden Bell',      icon: '🔔', price: 3, lock: 'kit_gold', desc: 'The next <b>5 moles</b> to spawn are Golden.', use: () => { R.goldenQueue += 5; } },
  { id: 'lucky_coin',  name: 'Lucky Coin',       icon: '💫', price: 2, lock: 'kit_gold', desc: 'Your next <b>8 kills</b> are guaranteed crits.', use: () => { R.critHits += 8; } },
  { id: 'whack_bot',   name: 'Whack-Bot',        icon: '🤖', price: 3, lock: 'kit_gadget', desc: 'A robot whacks a random mole every <b>0.4s</b> for 6 seconds. Uses <b>no stamina</b>.', use: () => { R.botT = 6; R.botCD = 0; } },
  { id: 'hype_horn',   name: 'Hype Horn',        icon: '📯', price: 2, lock: 'kit_gadget', desc: '<b>x2 points</b> for 6 seconds.', use: () => { R.hypeT = 6; } },
];

/* ---------------------------------------------------------------------
   BUFFS — pick 1 of 3 after every match. Free, permanent, no slot.
   (Raccoin keychains / Balatro vouchers / StS boss relics)
   major: only offered after BOSS matches.   stack: can be taken again.
   --------------------------------------------------------------------- */
const BUFFS = [
  { id: 'heavy_head',  name: 'Heavier Head',     icon: '🔨', stack: true, desc: '<b>+1 damage</b>. Hard Hats pop in one hit.', apply: s => { s.damage += 1; } },
  { id: 'second_battery', name: 'Second Battery', icon: '🔋', stack: true, desc: '<b>+5 stamina</b> every round.', apply: s => { s.stamina += 5; } },
  { id: 'combo_theory',name: 'Combo Theory',     icon: '📈', stack: true, desc: 'Each combo tier gives <b>+0.1</b> more Mult, and the cap is <b>+1</b> higher.', apply: s => { s.comboStep += 0.1; s.comboCap += 1; } },
  { id: 'golden_era',  name: 'Golden Era',       icon: '👑', desc: 'Golden Moles appear <b>2x</b> as often and drop <b>+1 🎟</b>. Discovers Golden Moles.', onTake: () => unlockMole('golden'), apply: s => { s.goldenMult *= 2; s.goldenExtra += 1; } },
  { id: 'compound',    name: 'Compound Interest',icon: '🏦', desc: '<b>+5</b> max interest, and interest is paid per <b>4 🎟</b> instead of 5.', apply: s => { s.interestCap += 5; s.interestPer = Math.min(s.interestPer, 4); } },
  { id: 'payday',      name: 'Payday',           icon: '💵', stack: true, desc: '<b>+3 🎟</b> at the end of every round.', apply: s => { s.ticketBonus += 3; } },
  { id: 'slowmo',      name: 'Slow-Mo Pills',    icon: '🐢', desc: 'Moles stay up <b>25% longer</b>, so fewer escape.', apply: s => { s.upTime *= 1.25; } },
  { id: 'frenzy_mode', name: 'Frenzy Mode',      icon: '🔥', desc: '<b>+30%</b> spawn rate, <b>+1</b> max moles on the board, <b>+2</b> points per whack.', apply: s => { s.spawnRate *= 1.3; s.maxActive += 1; s.flat += 2; } },
  { id: 'eagle_eye',   name: 'Eagle Eye',        icon: '🦅', desc: '<b>+10%</b> crit chance. Crits score <b>x3</b> instead of x2.', apply: s => { s.crit += 0.1; s.critMult = Math.max(s.critMult, 3); } },
  { id: 'vip_card',    name: 'VIP Card',         icon: '💳', desc: 'Prize Counter prices <b>-25%</b>.', apply: s => { s.discount += 0.25; } },
  { id: 'free_refills',name: 'Free Refills',     icon: '♻️', stack: true, desc: '<b>1 free reroll</b> every Prize Counter visit.', apply: s => { s.freeRerolls += 1; } },
  { id: 'deep_pockets',name: 'Deep Pockets',     icon: '👖', desc: '<b>+1 consumable slot</b>. Get a random consumable now.', apply: s => { s.consSlots += 1; }, onTake: () => giveRandomConsumable() },
  { id: 'light_swings',name: 'Light Swings',     icon: '🪽', desc: 'Whiffs cost <b>1 stamina</b> instead of 2. <b>+1 stamina</b> every time your Mult goes up.', apply: s => { s.whiffCost = Math.min(s.whiffCost, 1); s.staminaPerTier += 1; } },
  // ---- Major (boss rewards) ----
  { id: 'bonus_round', major: true, name: 'Bonus Round',     icon: '➕', desc: '<b>+1 round</b> in every match.', apply: s => { s.rounds += 1; } },
  { id: 'relic_shelf', major: true, name: 'Relic Shelf',     icon: '🗄️', stack: true, desc: '<b>+1 relic slot</b>.', apply: s => { s.relicSlots += 1; } },
  { id: 'expansion',   major: true, name: 'Expansion Pack',  icon: '🧩', desc: 'Adds a <b>4th column</b> of holes (12 total) and <b>+1</b> max moles on the board.', apply: s => { s.cols = 4; s.maxActive += 1; } },
  { id: 'seismic',     major: true, name: 'Seismic Swing',   icon: '🌊', desc: 'Whacks deal <b>1 damage</b> to moles in adjacent holes. Stacks with Shockwave Charm.', apply: s => { s.splash += 1; } },
  { id: 'jackpot',     major: true, name: 'Jackpot Mindset', icon: '🎰', stack: true, desc: '<b>x1.4 points</b> on every whack.', apply: s => { s.xmult *= 1.4; } },
  { id: 'insurance',   major: true, name: 'Insurance Policy',icon: '🛡️', stack: true, desc: 'Gain <b>1 Extra Credit</b>: survive one failed match (not a boss match).', onTake: () => { RUN.extraCredit += 1; } },
  { id: 'big_spender', major: true, name: 'Big Spender',     icon: '💰', desc: 'Gain <b>15 🎟</b> now and <b>+2 🎟</b> every round.', onTake: () => { RUN.tickets += 15; }, apply: s => { s.ticketBonus += 2; } },
  { id: 'iron_lungs_b',major: true, name: 'Marathon Training', icon: '🏃', desc: '<b>+10 stamina</b> every round.', apply: s => { s.stamina += 10; } },
];

/* ---------------------------------------------------------------------
   HAMMERS — starting loadouts (StS characters / Balatro decks)
   --------------------------------------------------------------------- */
const HAMMERS = {
  classic: { name: 'Classic Mallet', head: '#e53935', band: '#ffd23f', perks: ['1 damage', 'No quirks: learn the ropes'], desc: 'The trusty arcade mallet.' },
  squeaky: { name: 'Squeaky Hammer', head: '#ff7ab6', band: '#7cf3ff', unlock: 'h_squeaky', perks: ['Each whack adds <b>2 combo</b>', 'Whiffs only <b>halve</b> your combo', 'Points <b>x0.8</b>'], desc: 'A combo machine that forgives mistakes.',
    apply: s => { s.comboGain = 2; s.whiffHalves = true; s.xmult *= 0.8; } },
  sledge:  { name: 'Sledgehammer',   head: '#78909c', band: '#455a64', unlock: 'h_sledge', perks: ['<b>2 damage</b>, points <b>x1.3</b>', '<b>Slow swings</b> (0.35s between whacks)'], desc: 'Every swing counts. Make it count.',
    apply: s => { s.damage += 1; s.xmult *= 1.3; s.swingCD = 0.35; } },
  golden:  { name: 'Golden Mallet',  head: '#ffc107', band: '#fff59d', unlock: 'h_golden', perks: ['Start with <b>+8 🎟</b>', 'Golden Moles discovered from the start', '<b>+5</b> max interest', '<b>-1 relic slot</b>'], desc: 'Money makes the moles go round.',
    apply: s => { s.interestCap += 5; s.relicSlots -= 1; }, start: () => { RUN.tickets += 8; unlockMole('golden'); } },
  feather: { name: 'Feather Mallet', head: '#b2ebf2', band: '#ffffff', unlock: 'h_feather', perks: ['<b>+50% stamina</b>', 'Whiffs cost only <b>1</b> stamina', 'Points <b>x0.8</b>'], desc: 'Light as air. Swing all day.',
    apply: s => { s.staminaPct *= 1.5; s.whiffCost = Math.min(s.whiffCost, 1); s.xmult *= 0.8; } },
};

/* ---------------------------------------------------------------------
   SKILL TREE — the meta progression, bought with Stars (Rogue Legacy /
   Nodebuster / Halls of Torment style). Grows out from the centre in six
   branches. Buying a node reveals the nodes behind it.
     b = branch, ring = distance from the centre, lane = sideways offset
     req = node(s) needed first (an array means ANY of them); default 'root'
     bridge = [branchA, branchB]: sits between two branches
     apply(stats, level) changes run stats · start(level) runs at run start
   --------------------------------------------------------------------- */
const BRANCHES = [
  { name: 'Power',   color: '#ff3d7f', angle: -90 },
  { name: 'Stamina', color: '#29e7ff', angle: -30 },
  { name: 'Wallet',  color: '#ffd23f', angle: 30 },
  { name: 'Arsenal', color: '#5cf28a', angle: 90 },
  { name: 'Relics',  color: '#b388ff', angle: 150 },
  { name: 'Radar',   color: '#ff9f43', angle: 210 },
];
const relicNames = lock => RELICS.filter(r => r.lock === lock).map(r => `${r.icon} ${r.name}`).join(', ');
const consNames = lock => CONSUMABLES.filter(c => c.lock === lock).map(c => `${c.icon} ${c.name}`).join(', ');
const SKILLS = [
  { id: 'root', b: -1, ring: 0, name: 'Arcade Card', icon: '🎫', max: 1, cost: [0], desc: 'Your membership card. Every branch grows from here.' },

  // ---- POWER: points, crits, combo ----
  { id: 'grip',       b: 0, ring: 1, lane: 0,    name: 'Grip Tape',       icon: '🩹', max: 3, cost: [3, 5, 8],   desc: '<b>+2 points</b> per whack, per level.', apply: (s, l) => { s.flat += 2 * l; } },
  { id: 'drills',     b: 0, ring: 2, lane: -1,   req: 'grip',    name: 'Combo Drills',  icon: '🥁', max: 3, cost: [4, 6, 9],   desc: 'Start each round with <b>+3 combo</b>, per level.', apply: (s, l) => { s.startCombo += 3 * l; } },
  { id: 'sweet',      b: 0, ring: 2, lane: 1,    req: 'grip',    name: 'Sweet Spot',    icon: '🎯', max: 3, cost: [5, 8, 12],  desc: '<b>+4% crit chance</b>, per level.', apply: (s, l) => { s.crit += 0.04 * l; } },
  { id: 'rhythm',     b: 0, ring: 3, lane: -1.5, req: 'drills',  name: 'Rhythm Section', icon: '🎵', max: 2, cost: [8, 14],    desc: 'Each combo tier gives <b>+0.05</b> more Mult, per level.', apply: (s, l) => { s.comboStep += 0.05 * l; } },
  { id: 'ceiling',    b: 0, ring: 3, lane: -0.5, req: 'drills',  name: 'High Ceiling',  icon: '📶', max: 2, cost: [10, 16],   desc: 'Combo Mult cap <b>+0.5</b>, per level.', apply: (s, l) => { s.comboCap += 0.5 * l; } },
  { id: 'heavy_crit', b: 0, ring: 3, lane: 0.5,  req: 'sweet',   name: 'Heavy Crits',   icon: '💢', max: 2, cost: [10, 16],   desc: 'Crits score <b>+0.5x</b> more, per level (x2 → x3).', apply: (s, l) => { s.critMult += 0.5 * l; } },
  { id: 'pierce',     b: 0, ring: 3, lane: 1.5,  req: 'sweet',   name: 'Armor Piercing', icon: '🪛', max: 1, cost: [12],      desc: '<b>+1 damage</b> against moles with 2+ HP. Saves swings.', apply: s => { s.armorDmg += 1; } },
  { id: 'tempered',   b: 0, ring: 4, lane: -1,   req: 'ceiling', name: 'Tempered Steel', icon: '⚒️', max: 1, cost: [25],      desc: '<b>+1 damage</b> on every run.', apply: s => { s.damage += 1; } },
  { id: 'form',       b: 0, ring: 4, lane: 1,    req: 'heavy_crit', name: 'Perfect Form', icon: '🧍', max: 2, cost: [15, 25], desc: '<b>+0.25 Mult</b> on every whack, per level.', apply: (s, l) => { s.addMult += 0.25 * l; } },
  { id: 'power',      b: 0, ring: 5, lane: 0,    req: 'tempered', name: 'Power Training', icon: '💪', max: 5, cost: [10, 15, 22, 30, 40], desc: '<b>x1.1 points</b> on every whack, per level (x1.61 at max).', apply: (s, l) => { s.xmult *= Math.pow(1.1, l); } },
  { id: 'legend',     b: 0, ring: 6, lane: 0,    req: 'power',   name: 'Arcade Legend', icon: '🌟', max: 1, cost: [60],      desc: '<b>x1.25 points</b> on every whack.', apply: s => { s.xmult *= 1.25; } },

  // ---- STAMINA: more swings, fewer wasted ----
  { id: 'lungs',      b: 1, ring: 1, lane: 0,    name: 'Big Lungs',       icon: '🫁', max: 3, cost: [3, 5, 8],   desc: '<b>+3 stamina</b> per round, per level.', apply: (s, l) => { s.stamina += 3 * l; } },
  { id: 'footwork',   b: 1, ring: 2, lane: -1,   req: 'lungs',   name: 'Light Footwork', icon: '🩰', max: 1, cost: [8],       desc: 'Whiffs cost <b>1 stamina</b> instead of 2.', apply: s => { s.whiffCost = Math.min(s.whiffCost, 1); } },
  { id: 'snack',      b: 1, ring: 2, lane: 1,    req: 'lungs',   name: 'Snack Break',   icon: '🍪', max: 1, cost: [12],      desc: '<b>+1 stamina</b> every time your Mult goes up a combo tier.', apply: s => { s.staminaPerTier += 1; } },
  { id: 'sleepy',     b: 1, ring: 3, lane: -1.65, req: 'footwork', name: 'Sleepy Moles', icon: '😴', max: 3, cost: [4, 7, 10],  desc: 'Moles stay up <b>6% longer</b>, per level. Fewer escapes.', apply: (s, l) => { s.upTime *= 1 + 0.06 * l; } },
  { id: 'let_go',     b: 1, ring: 3, lane: -0.5, req: 'footwork', name: 'Let It Go',    icon: '🙈', max: 2, cost: [6, 10],    desc: 'The first <b>2 moles</b> to escape each round cost no stamina, per level.', apply: (s, l) => { s.escapeShields += 2 * l; } },
  { id: 'second_wind',b: 1, ring: 3, lane: 1,    req: 'snack',   name: 'Second Wind',   icon: '🌬️', max: 1, cost: [14],      desc: 'Once per round, get <b>8 stamina back</b> when you run out.', apply: s => { s.secondWind += 1; } },
  { id: 'extra_credit',b: 1, ring: 4, lane: -1.5, req: 'sleepy', name: 'Extra Credit',  icon: '❤️', max: 1, cost: [20],      desc: 'Once per run, <b>survive a failed match</b> (not a boss match).', start: () => { RUN.extraCredit += 1; } },
  { id: 'iron_lungs', b: 1, ring: 4, lane: 1,    req: 'second_wind', name: 'Iron Lungs', icon: '🫀', max: 2, cost: [15, 25],  desc: '<b>+5 stamina</b> per round, per level.', apply: (s, l) => { s.stamina += 5 * l; } },
  { id: 'double_shift',b: 1, ring: 5, lane: -1.5, req: 'extra_credit', name: 'Double Shift', icon: '🌙', max: 1, cost: [45], desc: '<b>+1 round</b> in every match.', apply: s => { s.rounds += 1; } },
  { id: 'effortless', b: 1, ring: 5, lane: 1,    req: 'iron_lungs', name: 'Effortless',  icon: '🪶', max: 3, cost: [12, 18, 26], desc: 'Whacks have a <b>5%</b> chance per level to cost <b>no stamina</b>.', apply: (s, l) => { s.freeSwing += 0.05 * l; } },
  { id: 'overdrive',  b: 1, ring: 6, lane: 0,    req: 'effortless', name: 'Overdrive',   icon: '🔥', max: 1, cost: [50],      desc: 'When you run out of stamina, keep whacking <b>for free for 5 seconds</b> at <b>x2 points</b>.', apply: s => { s.overdrive = 5; } },

  // ---- WALLET: tickets and the Prize Counter ----
  { id: 'allowance',  b: 2, ring: 1, lane: 0,    name: 'Allowance',       icon: '👛', max: 3, cost: [3, 5, 8],   desc: 'Start runs with <b>+3 🎟</b>, per level.', start: l => { RUN.tickets += 3 * l; } },
  { id: 'savings',    b: 2, ring: 2, lane: -1,   req: 'allowance', name: 'Savings Account', icon: '🏦', max: 2, cost: [5, 9], desc: '<b>+2</b> max interest, per level.', apply: (s, l) => { s.interestCap += 2 * l; } },
  { id: 'golden_touch',b: 2, ring: 2, lane: 1,   req: 'allowance', name: 'Golden Touch',  icon: '✨', max: 1, cost: [8],     desc: 'Golden Moles drop <b>+1 🎟</b>.', apply: s => { s.goldenExtra += 1; } },
  { id: 'haggler',    b: 2, ring: 3, lane: -1.5, req: 'savings', name: 'Haggler',       icon: '🤝', max: 2, cost: [6, 10],    desc: 'Prize Counter prices <b>-8%</b>, per level.', apply: (s, l) => { s.discount += 0.08 * l; } },
  { id: 'banker',     b: 2, ring: 3, lane: -0.5, req: 'savings', name: 'Banker',        icon: '🧮', max: 1, cost: [14],      desc: 'Interest is paid per <b>4 🎟</b> held instead of 5.', apply: s => { s.interestPer = Math.min(s.interestPer, 4); } },
  { id: 'tip_jar',    b: 2, ring: 3, lane: 1,    req: 'golden_touch', name: 'Tip Jar',   icon: '🫙', max: 3, cost: [6, 9, 12], desc: '<b>+1 🎟</b> at the end of every round, per level.', apply: (s, l) => { s.ticketBonus += l; } },
  { id: 'free_reroll',b: 2, ring: 4, lane: -1.5, req: 'haggler', name: 'Friendly Clerk', icon: '🔄', max: 1, cost: [12],      desc: '<b>1 free reroll</b> every Prize Counter visit.', apply: s => { s.freeRerolls += 1; } },
  { id: 'extra_stock',b: 2, ring: 4, lane: 0.5,  req: 'tip_jar', name: 'Extra Stock',   icon: '📦', max: 1, cost: [16],      desc: '<b>+1 relic</b> for sale at the Prize Counter.', apply: s => { s.shopRelics += 1; } },
  { id: 'trust_fund', b: 2, ring: 5, lane: -1.5, req: 'free_reroll', name: 'Trust Fund', icon: '💰', max: 3, cost: [10, 16, 24], desc: '<b>+2 🎟</b> at the end of every round, per level.', apply: (s, l) => { s.ticketBonus += 2 * l; } },
  { id: 'bulk',       b: 2, ring: 5, lane: 1,    req: 'extra_stock', name: 'Bulk Deals', icon: '🛒', max: 1, cost: [12],      desc: '<b>+1 consumable</b> for sale at the Prize Counter.', apply: s => { s.shopCons += 1; } },
  { id: 'vip',        b: 2, ring: 6, lane: 0,    req: 'trust_fund', name: 'VIP Membership', icon: '💳', max: 1, cost: [40],   desc: 'Prize Counter prices <b>-15%</b> and <b>1 more free reroll</b> every visit.', apply: s => { s.discount += 0.15; s.freeRerolls += 1; } },

  // ---- ARSENAL: hammers and consumables ----
  { id: 'pouch',      b: 3, ring: 1, lane: 0,    name: 'Pocket Pouch',    icon: '👝', max: 1, cost: [5],         desc: '<b>+1 consumable slot</b>.', apply: s => { s.consSlots += 1; } },
  { id: 'h_squeaky',  b: 3, ring: 2, lane: -1.0, req: 'pouch',   name: 'Squeaky Hammer', icon: '🧸', max: 1, cost: [6],       desc: 'Unlock the <b>Squeaky Hammer</b>: combo-focused and forgiving.' },
  { id: 'head_start', b: 3, ring: 2, lane: 0,    req: 'pouch',   name: 'Head Start',    icon: '🎒', max: 1, cost: [8],       desc: 'Start every run with a <b>random consumable</b>.', start: () => { giveRandomConsumable(); } },
  { id: 'kit_demo',   b: 3, ring: 2, lane: 1.0,  req: 'pouch',   name: 'Demolition Kit', icon: '🧨', max: 1, cost: [6],       desc: 'Adds new consumables to the Prize Counter: <b>' + consNames('kit_demo') + '</b>.' },
  { id: 'h_sledge',   b: 3, ring: 3, lane: -1.6, req: 'h_squeaky', name: 'Sledgehammer', icon: '🪨', max: 1, cost: [10],     desc: 'Unlock the <b>Sledgehammer</b>: 2 damage, slow swings. Saves stamina on tough moles.' },
  { id: 'belt',       b: 3, ring: 3, lane: 0,    req: 'head_start', name: 'Utility Belt', icon: '🎗️', max: 1, cost: [18],     desc: '<b>+1 consumable slot</b>.', apply: s => { s.consSlots += 1; } },
  { id: 'kit_gold',   b: 3, ring: 3, lane: 1.4,  req: 'kit_demo', name: 'Gold Rush Kit', icon: '🔔', max: 1, cost: [9],       desc: 'Adds new consumables to the Prize Counter: <b>' + consNames('kit_gold') + '</b>.' },
  { id: 'h_golden',   b: 3, ring: 4, lane: -1.6, req: 'h_sledge', name: 'Golden Mallet', icon: '🥇', max: 1, cost: [14],      desc: 'Unlock the <b>Golden Mallet</b>: an economy-focused start.' },
  { id: 'recycler',   b: 3, ring: 4, lane: 0,    req: 'belt',    name: 'Recycler',      icon: '♻️', max: 2, cost: [14, 22],   desc: 'Consumables have a <b>20%</b> chance per level to <b>not get used up</b>.', apply: (s, l) => { s.consSave += 0.2 * l; } },
  { id: 'kit_gadget', b: 3, ring: 4, lane: 1.6,  req: 'kit_gold', name: 'Gadget Kit',   icon: '🔧', max: 1, cost: [12],      desc: 'Adds new consumables to the Prize Counter: <b>' + consNames('kit_gadget') + '</b>.' },
  { id: 'h_feather',  b: 3, ring: 5, lane: -1.6, req: 'h_golden', name: 'Feather Mallet', icon: '🪽', max: 1, cost: [20],     desc: 'Unlock the <b>Feather Mallet</b>: +50% stamina, cheap whiffs, weaker hits.' },
  { id: 'quartermaster', b: 3, ring: 5, lane: 1.6, req: 'kit_gadget', name: 'Quartermaster', icon: '🎖️', max: 1, cost: [14], desc: 'Consumables cost <b>1 🎟 less</b> (min 1) and you carry <b>1 more</b>.', apply: s => { s.consFlat += 1; s.consSlots += 1; } },

  // ---- RELICS: more relics in the pool, more slots ----
  { id: 'cat1',       b: 4, ring: 1, lane: 0,    name: 'Relic Catalog I',  icon: '📕', max: 1, cost: [4],        desc: 'Adds relics to the Prize Counter: <b>' + relicNames('cat1') + '</b>.' },
  { id: 'cat2',       b: 4, ring: 2, lane: -1,   req: 'cat1',    name: 'Relic Catalog II', icon: '📗', max: 1, cost: [9],     desc: 'Adds relics to the Prize Counter: <b>' + relicNames('cat2') + '</b>.' },
  { id: 'lucky_charm',b: 4, ring: 2, lane: 1,    req: 'cat1',    name: 'Lucky Charm',   icon: '🧿', max: 1, cost: [10],      desc: 'Start every run with a random <b>Common relic</b>.' },
  { id: 'cat3',       b: 4, ring: 3, lane: -1.65, req: 'cat2',    name: 'Relic Catalog III', icon: '📘', max: 1, cost: [15],   desc: 'Adds relics to the Prize Counter: <b>' + relicNames('cat3') + '</b>.' },
  { id: 'rare_finds', b: 4, ring: 3, lane: -0.5, req: 'cat2',    name: 'Rare Finds',    icon: '💎', max: 2, cost: [12, 20],   desc: 'Shops and capsules roll <b>rarer relics</b>, more per level.', apply: (s, l) => { s.rarityBoost += l; } },
  { id: 'appraiser',  b: 4, ring: 3, lane: 1,    req: 'lucky_charm', name: 'Appraiser', icon: '🔎', max: 1, cost: [8],       desc: 'Relics sell for their <b>full price</b> instead of half.', apply: s => { s.sellFull = true; } },
  { id: 'cat4',       b: 4, ring: 4, lane: -1.5, req: 'cat3',    name: 'Relic Catalog IV', icon: '📙', max: 1, cost: [24],    desc: 'Adds relics to the Prize Counter: <b>' + relicNames('cat4') + '</b>.' },
  { id: 'shelf',      b: 4, ring: 4, lane: 1,    req: 'appraiser', name: 'Trophy Shelf', icon: '🏅', max: 1, cost: [18],     desc: '<b>+1 relic slot</b> on every run.', apply: s => { s.relicSlots += 1; } },
  { id: 'heirloom',   b: 4, ring: 5, lane: -1.5, req: 'cat4',    name: 'Heirloom',      icon: '🏺', max: 1, cost: [28],      desc: 'Start every run with a random <b>Uncommon relic</b>.' },
  { id: 'display',    b: 4, ring: 5, lane: 1,    req: 'shelf',   name: 'Display Case',  icon: '🗄️', max: 1, cost: [40],      desc: '<b>+1 relic slot</b> on every run.', apply: s => { s.relicSlots += 1; } },
  { id: 'curator',    b: 4, ring: 6, lane: 0,    req: 'display', name: 'Curator',       icon: '🎩', max: 1, cost: [50],      desc: '<b>x1.04 points</b> for every relic you own.', apply: s => { s.curator += 0.04; } },

  // ---- RADAR: moles, buffs and Stars ----
  { id: 'radar_tune', b: 5, ring: 1, lane: 0,    name: 'Radar Tuning',    icon: '📡', max: 3, cost: [4, 7, 10],  desc: 'The Mole Radar fills <b>15% faster</b>, per level.', apply: (s, l) => { s.discoveryMult += 0.15 * l; } },
  { id: 'field_guide',b: 5, ring: 2, lane: -1,   req: 'radar_tune', name: 'Field Guide', icon: '📒', max: 3, cost: [6, 10, 16], desc: 'Start every run with <b>1 more mole</b> already discovered, per level. New moles are worth more.', start: l => { for (let i = 0; i < l; i++) { const t = nextUndiscovered(); if (t) unlockMole(t); } } },
  { id: 'lucky_draw', b: 5, ring: 2, lane: 1,    req: 'radar_tune', name: 'Lucky Draw',  icon: '🎲', max: 2, cost: [8, 14],    desc: '<b>1 buff reroll</b> per run, per level.', start: l => { RUN.buffRerolls += l; } },
  { id: 'mole_call',  b: 5, ring: 2, lane: 0,    req: 'radar_tune', name: 'Mole Call',   icon: '📣', max: 3, cost: [5, 9, 14], desc: 'Moles spawn <b>10% more often</b>, per level. More moles, more whacks before you tire.', apply: (s, l) => { s.spawnRate *= 1 + 0.1 * l; } },
  { id: 'bomb_drill', b: 5, ring: 3, lane: -1.5, req: 'field_guide', name: 'Bomb Drill', icon: '🧯', max: 1, cost: [8],       desc: 'Whacking a bomb costs <b>half</b> the score and no extra stamina.', apply: s => { s.bombPenaltyMult *= 0.5; s.bombStamina = 0; } },
  { id: 'gold_fever', b: 5, ring: 3, lane: -0.5, req: 'field_guide', name: 'Gold Fever', icon: '🪙', max: 2, cost: [6, 10],    desc: 'Golden Moles appear <b>50% more often</b>, per level.', apply: (s, l) => { s.goldenMult *= 1 + 0.5 * l; } },
  { id: 'crowded',    b: 5, ring: 3, lane: 0.5,  req: 'mole_call', name: 'Crowded Lawn', icon: '🏟️', max: 1, cost: [16],     desc: '<b>+1</b> max moles on the board and <b>+10%</b> spawn rate.', apply: s => { s.maxActive += 1; s.spawnRate *= 1.1; } },
  { id: 'insight',    b: 5, ring: 3, lane: 1.5,  req: 'lucky_draw', name: 'Buff Insight', icon: '🔍', max: 1, cost: [12],    desc: 'See <b>4 buff choices</b> instead of 3.', apply: s => { s.buffChoices = 4; } },
  { id: 'mole_expert',b: 5, ring: 4, lane: -1,   req: 'gold_fever', name: 'Mole Expert', icon: '🎓', max: 3, cost: [10, 15, 22], desc: 'Every mole except the plain Mole is worth <b>+10%</b>, per level.', apply: (s, l) => { s.typeBonus += 0.1 * l; } },
  { id: 'second_helping', b: 5, ring: 4, lane: 1, req: 'insight', name: 'Second Helping', icon: '🍽️', max: 1, cost: [25],    desc: 'After beating a boss, <b>also pick a normal buff</b>.' },
  { id: 'big_game',   b: 5, ring: 5, lane: -1,   req: 'mole_expert', name: 'Big Game Hunter', icon: '🦣', max: 1, cost: [20], desc: 'Moles with <b>2+ HP</b> are worth <b>x1.3</b>.', apply: s => { s.bigGame *= 1.3; } },
  { id: 'star_power', b: 5, ring: 5, lane: 1,    req: 'second_helping', name: 'Star Collector', icon: '⭐', max: 2, cost: [20, 35], desc: '<b>+15% Stars</b> from every run, per level.' },
  { id: 'whisperer',  b: 5, ring: 6, lane: 0,    req: 'big_game', name: 'Mole Whisperer', icon: '🧙', max: 1, cost: [55],    desc: 'Moles stay up <b>15% longer</b> and the Mole Radar fills <b>30% faster</b>.', apply: s => { s.upTime *= 1.15; s.discoveryMult += 0.3; } },

  // ---- BRIDGES: between two branches, need either neighbour ----
  { id: 'power_nap',  bridge: [0, 1], ring: 4.3, req: ['pierce', 'sleepy'],        name: 'Power Nap',     icon: '💤', max: 1, cost: [16], desc: '<b>+3 stamina</b> per round and <b>+3 points</b> per whack.', apply: s => { s.stamina += 3; s.flat += 3; } },
  { id: 'overtime',   bridge: [1, 2], ring: 4.3, req: ['second_wind', 'haggler'],  name: 'Overtime Pay',  icon: '⏱️', max: 1, cost: [14], desc: '<b>+1 🎟</b> for every 15 whacks in a round.', apply: s => { s.overtimePay = true; } },
  { id: 'clearance',  bridge: [2, 3], ring: 4.3, req: ['tip_jar', 'h_sledge'],     name: 'Clearance Sale', icon: '🏷️', max: 1, cost: [16], desc: 'The first consumable you buy at each Prize Counter visit is <b>free</b>.', apply: s => { s.clearance = true; } },
  { id: 'spare_parts',bridge: [3, 4], ring: 4.3, req: ['kit_gold', 'cat3'],        name: 'Spare Parts',   icon: '🔩', max: 1, cost: [12], desc: 'Selling a relic also gives you a <b>random consumable</b> (if you have room).', apply: s => { s.spareParts = true; } },
  { id: 'treasure_map',bridge: [4, 5], ring: 4.3, req: ['appraiser', 'bomb_drill'], name: 'Treasure Map', icon: '🗺️', max: 1, cost: [14], desc: 'The Capsule Machine <b>never rolls Commons</b>.', apply: s => { s.treasureMap = true; } },
  { id: 'clutch',     bridge: [5, 0], ring: 4.3, req: ['insight', 'rhythm'],       name: 'Clutch Whack',  icon: '⏳', max: 1, cost: [16], desc: '<b>x1.5 points</b> on moles in the last third of their time up.', apply: s => { s.clutch = 1.5; } },
];

const TIPS = [
  'Stamina drains <b>1 ⚡ every second</b>. Every swing costs <b>1</b>, a whiff <b>2</b>, and each mole that escapes <b>1</b>.',
  '<b>More moles = more points.</b> Mole Magnet, Frenzy Mode and the Mole Call skill make moles spawn more often.',
  'Tough moles take several swings. <b>Damage</b> upgrades save stamina.',
  'Whiffing (hitting an empty hole) <b>breaks your combo</b> and wastes stamina.',
  'Finish a round with <b>100% accuracy</b> (no whiffs, no bombs) for <b>+25% round score</b> and <b>+3 🎟</b>.',
  'Every <b>5 combo</b> raises your Mult by +0.25.',
  'Unspent tickets earn <b>interest</b>: +1 🎟 per 5 held at the end of each round.',
  'Reach the target early to <b>cash out</b> with +3 🎟 for every unused round.',
  'Once the match target is met, press <b>Enter</b> to end the round: leftover stamina becomes tickets.',
  'Keyboard: <b>Q W E / A S D / Z X C</b> (or the numpad) whack the 9 holes.',
  'Use consumables with <b>1, 2, 3</b> during a round.',
  'The <b>Mole Radar</b> fills at the end of every round. Big rounds fill it faster, and new moles are worth more.',
  'Relics are the big purchase; consumables are cheap. Sell relics for half price to make room.',
  'Golden Moles drop tickets. <b>Don\'t let them escape!</b>',
  'Press <b>Esc</b> to pause.',
  'Losing still earns <b>Stars</b>. Spend them on the <b>Skill Tree</b>.',
  'The Skill Tree has <b>catalogs</b> that add new relics and consumables to the Prize Counter.',
];

/* ---------------------------------------------------------------------
   RELIC FUSIONS — own both ingredients and fuse them at the Prize Counter
   into one stronger relic, freeing a slot (Vampire Survivors evolutions /
   Ball x Pit fusions). Fused relics never appear for sale.
   --------------------------------------------------------------------- */
const FUSIONS = [
  { id: 'titan_grip',  fusion: ['rubber_grip', 'iron_weight'], name: 'Titan Grip', icon: '🦾', desc: '<b>+8 points</b> per whack and <b>+2 damage</b>.', apply: s => { s.flat += 8; s.damage += 2; } },
  { id: 'pot_of_gold', fusion: ['clover', 'lucky_penny'], name: 'Pot of Gold', icon: '🌈', desc: '<b>+20%</b> crit chance. Crits have a <b>30%</b> chance to drop 1 🎟. <b>+2 🎟</b> per round.', apply: s => { s.crit += 0.2; },
    onKill: (i, c) => { if (c.crit && rng() < 0.3) { c.R.tickets += 1; floatText(c.pt, '+1 🎟', 'tix', 18, 220); } }, roundEnd: () => [['Pot of Gold', 2]] },
  { id: 'canteen',     fusion: ['water_bottle', 'energy_crystal'], name: 'Bottomless Canteen', icon: '🧉', desc: '<b>+15 stamina</b> per round. Moles stay up <b>15% longer</b>.', apply: s => { s.stamina += 15; s.upTime *= 1.15; } },
  { id: 'diamond',     fusion: ['double_down', 'glass_hammer'], name: 'Diamond Hammer', icon: '💠', desc: '<b>x3.5 points</b>. Whiffs cost <b>3%</b> of your round score.', apply: s => { s.xmult *= 3.5; },
    onWhiff: (i, c) => { const lost = Math.round(c.R.score * 0.03); if (lost > 0) { c.R.score -= lost; floatText(c.pt, '-' + lost, 'bad small', 24); } } },
  { id: 'bookends',    fusion: ['sugar_rush', 'last_gasp'], name: 'Bookends', icon: '📚', desc: '<b>x3 points</b> on your first 10 swings and while you have 10 stamina or less.', xmult: (i, c) => (c.R.swings <= 10 || c.R.stamina <= 10 ? 3 : 1) },
  { id: 'mole_hotel',  fusion: ['glue_trap', 'mole_magnet'], name: 'Mole Hotel', icon: '🏨', desc: '<b>+50%</b> spawn rate. Moles stay up <b>30% longer</b>.', apply: s => { s.spawnRate *= 1.5; s.upTime *= 1.3; } },
  { id: 'marching',    fusion: ['warm_up', 'streak_ribbon'], name: 'Marching Band', icon: '🎺', desc: 'Start rounds with <b>15 combo</b>. Combo Mult grows <b>75% faster</b> and caps <b>+1.5</b> higher.', apply: s => { s.startCombo += 15; s.comboStep *= 1.75; s.comboCap += 1.5; } },
  { id: 'zen_master',  fusion: ['steady_hands', 'perfectionist'], name: 'Zen Master', icon: '🪷', desc: 'Whiffs <b>never break</b> your combo. <b>+1 Mult</b> (+2 while you have 0 whiffs).', apply: s => { s.noComboBreak = true; }, addMult: (i, c) => (c.R.whiffs === 0 ? 2 : 1) },
  { id: 'midas',       fusion: ['golden_hammer', 'gold_detector'], name: 'Midas Touch', icon: '🫅', desc: 'Golden Moles appear <b>4x</b> as often. Every whack has a <b>15%</b> chance to drop 1 🎟.', apply: s => { s.goldenMult *= 4; },
    onKill: (i, c) => { if (rng() < 0.15) { c.R.tickets += 1; floatText(c.pt, '+1 🎟', 'tix', 18, 220); } } },
  { id: 'loyalty',     fusion: ['coupon_book', 'piggy_bank'], name: 'Loyalty Card', icon: '💳', desc: 'Prize Counter prices <b>-30%</b>. <b>+6</b> max interest.', apply: s => { s.discount += 0.3; s.interestCap += 6; } },
  { id: 'kraken',      fusion: ['hydra', 'shockwave'], name: 'Kraken Hammer', icon: '🐙', desc: 'Whacks deal <b>2 damage</b> to adjacent holes. <b>35%</b> chance a whacked mole pops up elsewhere.', apply: s => { s.splash += 2; } },
  { id: 'heavy_metal', fusion: ['can_opener', 'clipboard'], name: 'Heavy Metal', icon: '🤘', desc: '<b>+2 damage</b> against moles with 2+ HP, and they are worth <b>x2.5</b>.', apply: s => { s.armorDmg += 2; }, typeX: (i, m) => (m.maxHp >= 2 ? 2.5 : 1) },
];
FUSIONS.forEach(f => { f.rarity = 'fused'; RELICS.push(f); });

/* ---------------------------------------------------------------------
   ARCADE HEAT — optional difficulty levels (Balatro stakes / Hades Heat).
   Cumulative: Heat 3 has the rules of Heat 1, 2 and 3. Every level also
   multiplies match targets by x1.33 (compounding: Heat 8 is about x10), so
   Heat is the endgame once the Skill Tree is strong. Winning on a Heat
   unlocks the next one. Every level adds +20% Stars.
   --------------------------------------------------------------------- */
const HEAT = [
  { name: "Thieves' Guild", icon: '🦝', desc: 'Thief Moles are in the pool <b>from match 1</b>.' },
  { name: 'Tight Wallet',  icon: '👛', desc: 'Start runs with <b>0 🎟</b>. Interest is capped <b>2 lower</b>.' },
  { name: 'Short Breath',  icon: '😮‍💨', desc: '<b>-6 stamina</b> every round.' },
  { name: 'Skittish Moles',icon: '💨', desc: 'Moles stay up <b>12% shorter</b>.' },
  { name: 'Price Hike',    icon: '💸', desc: 'Relics cost <b>+3 🎟</b>; consumables, rerolls and capsules <b>+1 🎟</b>.' },
  { name: 'Bomb Season',   icon: '💣', desc: 'Bombs are in the pool from match 1 and show up <b>twice as often</b>.' },
  { name: 'Boss Rush',     icon: '👹', desc: 'Boss match targets <b>+25%</b> on top.' },
  { name: 'No Mercy',      icon: '☠️', desc: 'No Extra Credit, and <b>1 fewer</b> buff choice.' },
];
TUNING.heatStarBonus = 0.2;
TUNING.heatTargetMult = 1.33;

/* ---------------------------------------------------------------------
   BOUNTIES — one optional challenge per match, shown on the match intro
   and in the HUD. Complete it during the match for the listed reward.
   goal(matchIdx) scales with depth · needs: mole type that must be in the pool
   --------------------------------------------------------------------- */
const BOUNTIES = [
  { id: 'golden',  icon: '🪙', text: g => `Whack <b>${g} Golden Moles</b>`, goal: m => 2 + Math.floor(m / 3), needs: 'golden' },
  { id: 'combo',   icon: '🔥', text: g => `Reach a <b>${g} combo</b>`, goal: m => 15 + 3 * m },
  { id: 'crits',   icon: '💥', text: g => `Land <b>${g} crits</b>`, goal: m => 4 + m, needsCrit: true },
  { id: 'clean',   icon: '🧼', text: () => 'Finish a round with <b>no whiffs</b> (15+ whacks)', goal: () => 1 },
  { id: 'kills',   icon: '🧹', text: g => `Whack <b>${g} moles</b> this match`, goal: m => 50 + 6 * m },
  { id: 'big',     icon: '📈', text: () => 'Score <b>half the target</b> in a single round', goal: () => 1 },
  { id: 'overkill',icon: '🚀', text: () => 'Finish the match at <b>150%</b> of the target', goal: () => 1 },
  { id: 'nobomb',  icon: '🧯', text: () => 'Clear the match <b>without whacking a bomb</b>', goal: () => 1, needs: 'bomb' },
  { id: 'tough',   icon: '⛑️', text: g => `Whack out <b>${g} moles with 2+ HP</b>`, goal: m => 6 + 2 * m, needs: 'hardhat' },
  { id: 'bank',    icon: '⏏️', text: () => 'End a round early with <b>15+ stamina</b> left', goal: () => 1 },
];
// reward(matchIdx) -> { type: 'tickets' | 'cons' | 'relic', n?, rarity? }
const BOUNTY_REWARDS = [
  m => ({ type: 'tickets', n: 6 + m }),
  () => ({ type: 'cons' }),
  m => ({ type: 'relic', rarity: m >= 5 ? 'rare' : 'uncommon' }),
];

/* ---------------------------------------------------------------------
   EVENTS — a "?" stop between some matches (Slay the Spire event rooms).
   Each option: label, desc, cost (tickets, optional), can() -> bool, run() -> result text
   --------------------------------------------------------------------- */
const EVENT_CHANCE = 0.45; // chance of an event after a match's Prize Counter (never twice in a row)
const EVENTS = [
  { id: 'claw', name: 'Claw Machine', icon: '🕹️', text: 'A dusty claw machine. Something shiny is stuck in the corner.', repeat: 3,
    options: [
      { label: 'Play', cost: 6, desc: '<b>35%</b> chance to grab a random relic. Up to 3 tries.', can: () => RUN.relics.length < RUN.S.relicSlots,
        run: () => { if (rng() < 0.35) { const id = rollRelic([50, 35, 15]); if (id) { addRelic(id); return `The claw holds! You got <b>${RELIC_BY_ID[id].icon} ${RELIC_BY_ID[id].name}</b>.`; } } return 'The claw slips. So close.'; } },
      { label: 'Walk away', desc: 'Keep your tickets.', leave: true },
    ] },
  { id: 'fortune', name: 'Fortune Teller', icon: '🔮', text: '"I see... moles. Many moles." She offers to bend fate a little.',
    options: [
      { label: 'Ease my path', cost: 5, desc: 'Next match target <b>-20%</b>.', run: () => { RUN.nextTargetMult = 0.8; return 'The crystal glows. The next match will be easier.'; } },
      { label: 'Pay me instead', desc: '<b>+10 🎟</b> now, but the next match target is <b>+20%</b>.', run: () => { RUN.tickets += 10; RUN.nextTargetMult = 1.2; return 'She cackles and hands you a fistful of tickets.'; } },
      { label: 'No thanks', desc: 'Leave fate alone.', leave: true },
    ] },
  { id: 'gym', name: 'Arcade Gym', icon: '🏋️', text: 'A free training session. Pick one, it lasts the whole run.',
    options: [
      { label: 'Cardio', desc: '<b>+5 stamina</b> per round for this run.', run: () => { RUN.perm.stamina += 5; return 'You feel lighter on your feet.'; } },
      { label: 'Weights', desc: '<b>+4 points</b> per whack for this run.', run: () => { RUN.perm.flat += 4; return 'Your swings hit harder.'; } },
      { label: 'Focus', desc: '<b>+6% crit chance</b> for this run.', run: () => { RUN.perm.crit += 0.06; return 'Everything slows down a little.'; } },
    ] },
  { id: 'double', name: 'Double or Nothing', icon: '🎰', text: 'A shady cabinet with one big lever. "Feeling lucky?"',
    options: [
      { label: 'Bet half', desc: () => `Bet <b>${Math.floor(RUN.tickets / 2)} 🎟</b>: 50% to double it.`, can: () => RUN.tickets >= 2,
        run: () => { const b = Math.floor(RUN.tickets / 2); if (rng() < 0.5) { RUN.tickets += b; return `Jackpot! <b>+${b} 🎟</b>.`; } RUN.tickets -= b; return `Nothing. <b>-${b} 🎟</b>.`; } },
      { label: 'Walk away', desc: 'The house always wins.', leave: true },
    ] },
  { id: 'vendor', name: 'Shady Vendor', icon: '🧥', text: '"Psst. Rare relic. Fell off a truck. No refunds."', setup: () => ({ relic: rollRelic([0, 0, 1]) }),
    options: [
      { label: 'Buy it', cost: 15, desc: d => d.relic ? `<b>${RELIC_BY_ID[d.relic].icon} ${RELIC_BY_ID[d.relic].name}</b>: ${RELIC_BY_ID[d.relic].desc}` : 'He has nothing left.', can: d => !!d.relic && RUN.relics.length < RUN.S.relicSlots,
        run: d => { addRelic(d.relic); return 'He slips it into your pocket and vanishes.'; } },
      { label: 'Leave', desc: 'Probably for the best.', leave: true },
    ] },
  { id: 'hole', name: 'Suspicious Hole', icon: '🕳️', text: 'An extra hole behind the machines. Something glints inside... or blinks.',
    options: [
      { label: 'Reach in', desc: '<b>50%</b>: a random relic. <b>50%</b>: bitten, lose <b>25%</b> of your tickets.',
        run: () => { if (rng() < 0.5 && RUN.relics.length < RUN.S.relicSlots) { const id = rollRelic([20, 50, 30]); if (id) { addRelic(id); return `You pull out <b>${RELIC_BY_ID[id].icon} ${RELIC_BY_ID[id].name}</b>!`; } } const lost = Math.ceil(RUN.tickets * 0.25); RUN.tickets -= lost; return `CHOMP! A mole bites you. <b>-${lost} 🎟</b>.`; } },
      { label: 'Leave it', desc: 'Some holes are best left alone.', leave: true },
    ] },
  { id: 'tinker', name: "Tinkerer's Bench", icon: '🛠️', text: 'A tinkerer offers to rebuild one of your relics into something rarer.',
    options: [
      { label: 'Upgrade', cost: 5, desc: 'Your lowest-rarity relic becomes a random relic <b>one rarity higher</b>.', can: () => RUN.relics.some(r => ['common', 'uncommon'].includes(RELIC_BY_ID[r.id].rarity)),
        run: () => { const order = ['common', 'uncommon']; let idx = -1; for (const rar of order) { idx = RUN.relics.findIndex(r => RELIC_BY_ID[r.id].rarity === rar); if (idx >= 0) break; }
          const old = RELIC_BY_ID[RUN.relics[idx].id], up = old.rarity === 'common' ? [0, 1, 0] : [0, 0, 1];
          const nid = rollRelic(up, [old.id]); if (!nid) return 'Nothing better to make. He shrugs.';
          RUN.relics.splice(idx, 1); addRelic(nid); return `${old.icon} ${old.name} → <b>${RELIC_BY_ID[nid].icon} ${RELIC_BY_ID[nid].name}</b>.`; } },
      { label: 'No thanks', desc: 'Keep your stuff.', leave: true },
    ] },
  { id: 'lost', name: 'Lost & Found', icon: '📦', text: 'A box of things other players left behind. Take one.',
    options: [
      { label: 'Consumable', desc: 'A random consumable.', can: () => RUN.consumables.length < RUN.S.consSlots, run: () => { const c = giveRandomConsumable(); return c ? `Found <b>${c.icon} ${c.name}</b>.` : 'Empty.'; } },
      { label: 'Tickets', desc: '<b>+8 🎟</b>.', run: () => { RUN.tickets += 8; return '<b>+8 🎟</b>, still warm.'; } },
    ] },
  { id: 'shrine', name: 'Mole Shrine', icon: '⛩️', text: 'A tiny shrine with a carved mole. The Mole Radar crackles nearby.',
    options: [
      { label: 'Make an offering', cost: 6, desc: 'The Mole Radar jumps <b>+50%</b>.', can: () => !!nextUndiscovered(),
        run: () => { RUN.discovery += 0.5; let msg = 'The radar hums.'; if (RUN.discovery >= 1) { const t = nextUndiscovered(); unlockMole(t); RUN.discovery -= 1; msg = `The radar finds a new mole: <b>${MOLES[t].name}</b>!`; } if (!nextUndiscovered()) RUN.discovery = 1; return msg; } },
      { label: 'Bow and leave', desc: 'Respect the mole.', leave: true },
    ] },
];

/* ---------------------------------------------------------------------
   ACHIEVEMENTS — each pays Stars once (Balatro / Isaac style goals).
   check() reads RUN / R / META; it is evaluated at round end, match end,
   run end, after a fusion and after a Skill Tree purchase.
   --------------------------------------------------------------------- */
const ACHIEVEMENTS = [
  { id: 'grad',      icon: '🎓', name: 'Graduate',        stars: 5,  desc: 'Clear match 3 (the first boss).', check: () => RUN && RUN.stats.matchesCleared >= 3 },
  { id: 'hall',      icon: '🕹️', name: 'Hall Monitor',    stars: 10, desc: 'Clear match 6.', check: () => RUN && RUN.stats.matchesCleared >= 6 },
  { id: 'regular',   icon: '🚪', name: 'Back Room Regular', stars: 15, desc: 'Clear match 8.', check: () => RUN && RUN.stats.matchesCleared >= 8 },
  { id: 'regicide',  icon: '👑', name: 'Regicide',        stars: 25, desc: 'Defeat the Mole King.', check: () => RUN && RUN.won },
  { id: 'heat1',     icon: '🌡️', name: 'Feeling the Heat', stars: 20, desc: 'Win on Heat 1 or higher.', check: () => RUN && RUN.won && RUN.heat >= 1 },
  { id: 'heat4',     icon: '🔥', name: 'Inferno',         stars: 40, desc: 'Win on Heat 4 or higher.', check: () => RUN && RUN.won && RUN.heat >= 4 },
  { id: 'heat8',     icon: '☄️', name: 'Meltdown',        stars: 80, desc: 'Win on Heat 8.', check: () => RUN && RUN.won && RUN.heat >= 8 },
  { id: 'deep',      icon: '🌀', name: 'Deep End',        stars: 30, desc: 'Reach match 13 in Endless.', check: () => RUN && RUN.matchIdx >= 12 },
  { id: 'combo50',   icon: '🥁', name: 'Drum Roll',       stars: 8,  desc: 'Reach a 50 combo.', check: () => RUN && RUN.stats.bestCombo >= 50 },
  { id: 'combo150',  icon: '🎼', name: 'Symphony',        stars: 20, desc: 'Reach a 150 combo.', check: () => RUN && RUN.stats.bestCombo >= 150 },
  { id: 'round5k',   icon: '💥', name: 'Big Round',       stars: 8,  desc: 'Score 5,000 in one round.', check: () => RUN && RUN.stats.bestRound >= 5000 },
  { id: 'round50k',  icon: '🌋', name: 'Monster Round',   stars: 20, desc: 'Score 50,000 in one round.', check: () => RUN && RUN.stats.bestRound >= 50000 },
  { id: 'flawless',  icon: '💯', name: 'Flawless',        stars: 10, desc: 'Finish a round with 30+ whacks and no whiffs.', check: () => RUN && RUN.stats.flawless },
  { id: 'gold10',    icon: '🪙', name: 'Gold Digger',     stars: 10, desc: 'Whack 10 Golden Moles in one run.', check: () => RUN && RUN.stats.goldenKills >= 10 },
  { id: 'rich',      icon: '🤑', name: 'Fat Wallet',      stars: 10, desc: 'Hold 60 tickets at once.', check: () => RUN && RUN.tickets >= 60 },
  { id: 'bounty3',   icon: '📜', name: 'Bounty Hunter',   stars: 10, desc: 'Complete 3 bounties in one run.', check: () => RUN && RUN.stats.bounties >= 3 },
  { id: 'scholar',   icon: '🔭', name: 'Mole Scholar',    stars: 15, desc: 'Discover every mole in one run.', check: () => RUN && !nextUndiscovered() },
  { id: 'fusion1',   icon: '⚗️', name: 'Fusion Chef',     stars: 8,  desc: 'Fuse two relics.', check: () => Object.keys(META.fusions).length >= 1 },
  { id: 'fusion5',   icon: '🧪', name: 'Mad Scientist',   stars: 20, desc: 'Discover 5 different fusions.', check: () => Object.keys(META.fusions).length >= 5 },
  { id: 'pest',      icon: '🧹', name: 'Pest Control',    stars: 15, desc: 'Whack 2,000 moles in total.', check: () => META.stats.kills >= 2000 },
  { id: 'overdrive', icon: '🏎️', name: 'Redline',         stars: 5,  desc: 'Trigger Overdrive.', check: () => RUN && RUN.stats.overdrives > 0 },
  { id: 'arborist',  icon: '🌳', name: 'Arborist',        stars: 15, desc: 'Own 30 skills.', check: () => SKILLS.filter(s => s.id !== 'root' && (META.skills[s.id] || 0) > 0).length >= 30 },
  { id: 'evergreen', icon: '🌲', name: 'Evergreen',       stars: 50, desc: 'Own every skill at max level.', check: () => SKILLS.every(s => (META.skills[s.id] || 0) >= s.max) },
  { id: 'w_squeaky', icon: '🧸', name: 'Squeaky Clean',   stars: 15, desc: 'Win with the Squeaky Hammer.', check: () => RUN && RUN.won && RUN.hammer === 'squeaky' },
  { id: 'w_sledge',  icon: '🪨', name: 'Heavy Hitter',    stars: 15, desc: 'Win with the Sledgehammer.', check: () => RUN && RUN.won && RUN.hammer === 'sledge' },
  { id: 'w_golden',  icon: '🥇', name: 'Gilded',          stars: 15, desc: 'Win with the Golden Mallet.', check: () => RUN && RUN.won && RUN.hammer === 'golden' },
  { id: 'w_feather', icon: '🪽', name: 'Float Like a Feather', stars: 15, desc: 'Win with the Feather Mallet.', check: () => RUN && RUN.won && RUN.hammer === 'feather' },
];

/* ---------------------------------------------------------------------
   COACH TIPS — shown once each, the first time something happens
   (turn off in Settings). Keeps the first run readable without a tutorial level.
   --------------------------------------------------------------------- */
const HINTS = {
  first_round: 'Click a mole, or press <b>Q W E / A S D / Z X C</b>. Stamina drains <b>1 ⚡ every second</b> and every swing costs <b>1 ⚡</b>. The round ends when it runs out.',
  whiff:       'Missed! A <b>whiff</b> costs <b>2 ⚡</b>, breaks your combo and loses this round\'s <b>100% accuracy</b> bonus.',
  perfect:     '<b>Perfect accuracy!</b> No misses all round: <b>+25% round score</b> and <b>+3 🎟</b>. Try it every round.',
  escape:      'A mole got away: <b>-1 ⚡</b>. Whack them before they duck.',
  combo:       'Combo! Every <b>5 hits in a row</b> adds <b>+0.25 Mult</b> to every whack.',
  low:         'Low stamina! Make every swing count.',
  bomb:        'That is a <b>Bomb in Disguise</b>. Do <b>not</b> whack it.',
  golden:      '<b>Golden Mole!</b> Whack it for tickets before it escapes.',
  thief:       'A <b>Thief Mole</b>! If it escapes it steals a ticket.',
  bank:        'Target met! Press <b>Enter</b> (or the green button) to end the round early. Leftover ⚡ becomes 🎟.',
  shop:        'The <b>Prize Counter</b>: relics are passive (5 slots), consumables are used with keys <b>1-3</b>. Unspent 🎟 earn interest.',
  bounty:      'This match has a <b>Bounty</b>: an optional goal with a reward. It is tracked on the right during rounds.',
  buff:        '<b>Buffs</b> are free and last the whole run. Bosses offer <b>major</b> ones.',
  event:       'A <b>"?" event</b>. Take a chance, or walk away.',
  fusion:      'Two of your relics can <b>fuse</b> into something stronger. Press <b>FUSE!</b> on the right.',
  tree:        'Buy a skill to reveal what grows behind it. <b>Drag</b> to look around, <b>scroll</b> to zoom.',
  gameover:    'Every run earns <b>★ Stars</b>, win or lose. Spend them on the <b>Skill Tree</b> and go deeper.',
};

/* ---------------------------------------------------------------------
   CHALLENGES — curated runs with fixed rules (Balatro challenge decks).
   Unlocked by reaching match 4 once. Heat 0, your Skill Tree applies.
   Beating one pays its Stars once and earns a 🏅.
     setup()          runs at the start of the run
     apply(stats)     changes stats every refresh
     targetMult       multiplies every match target
     bombs            every match is a Minefield
     noIncome         rounds pay no base payout and no interest
     noBuffs          no buff picks: +15 🎟 instead
   --------------------------------------------------------------------- */
const CHALLENGE_UNLOCK_MATCH = 4;
const CHALLENGES = [
  { id: 'glass',    name: 'Glass Cannon',  icon: '💎', hammer: 'classic', stars: 15, desc: 'Start with <b>Glass Hammer</b> and <b>Double Down</b>, but you only get <b>3 relic slots</b>.',
    setup: () => { addRelic('glass_hammer'); addRelic('double_down'); }, apply: s => { s.relicSlots = 3; } },
  { id: 'marathon', name: 'Marathon',      icon: '🏃', hammer: 'feather', stars: 15, desc: '<b>Feather Mallet</b>. <b>x2 stamina</b>, but every match target is <b>x2</b>.',
    apply: s => { s.staminaPct *= 2; }, targetMult: 2 },
  { id: 'bombs',    name: 'Bomb Disposal', icon: '🧯', hammer: 'classic', stars: 15, desc: 'Every match is a <b>Minefield</b>. You start with the <b>Bomb Squad Badge</b>.',
    setup: () => { unlockMole('bomb'); addRelic('bomb_squad'); }, bombs: true },
  { id: 'broke',    name: 'Flat Broke',    icon: '🪙', hammer: 'golden',  stars: 20, desc: '<b>Golden Mallet</b>. Rounds pay <b>no base tickets and no interest</b>. Live off Golden Moles.', noIncome: true },
  { id: 'rush',     name: 'Rush Hour',     icon: '🚦', hammer: 'squeaky', stars: 15, desc: '<b>Squeaky Hammer</b>. Moles retreat <b>30% faster</b>, but every whack scores <b>x1.5</b>.',
    apply: s => { s.upTime *= 0.7; s.xmult *= 1.5; } },
  { id: 'heavy',    name: 'Heavyweight',   icon: '🏋️', hammer: 'sledge',  stars: 20, desc: '<b>Sledgehammer</b>. Only <b>1 round</b> per match, with <b>x2.5 stamina</b>.',
    apply: s => { s.rounds = 1; s.staminaPct *= 2.5; } },
  { id: 'selfmade', name: 'Self-Made',     icon: '🧱', hammer: 'classic', stars: 20, desc: 'No buffs, ever. After each match you get <b>15 🎟</b> instead.', noBuffs: true },
];
ACHIEVEMENTS.push({ id: 'sharpshooter', icon: '🎯', name: 'Sharpshooter', stars: 10, desc: 'Finish 3 rounds with 100% accuracy in one run.', check: () => RUN && (RUN.stats.perfectRounds || 0) >= 3 });
ACHIEVEMENTS.push({ id: 'challenger', icon: '🏅', name: 'Challenger', stars: 20, desc: 'Beat 3 different challenges.', check: () => Object.keys(META.challenges || {}).length >= 3 });
