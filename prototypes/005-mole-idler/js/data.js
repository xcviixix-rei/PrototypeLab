/* =====================================================================
   Molehill Millionaire: every number and content table (no logic, no DOM).
   Plain script: the names below become globals (TUNING, MOLE_TYPES, ...).
   DESIGN.md mirrors these numbers; change them here first.
   ===================================================================== */

/* ---------- Tuning knobs ---------- */
var TUNING = {
  dt: 0.05,                         // fixed step (s); the caller accumulates real time

  lawn: {
    cols: 4, rows: 4,
    startHoles: 3,                  // the middle spots
    maxHoles: 16,
    bigLawnCols: 5,                 // Big Board fork: a fifth column (holes 17-20)
    richLawnHoleCap: 12,
    // opening order on the 4x4 grid as [row, col]; the first four are the middle 2x2 (the King's spot)
    order4: [[1,1],[1,2],[2,1],[2,2],[0,1],[0,2],[3,1],[3,2],[1,0],[1,3],[2,0],[2,3],[0,0],[0,3],[3,0],[3,3]],
    bigColOrder: [1,2,0,3]          // rows of the fifth column, in opening order
  },

  respawn: {
    base: 3.0, baitMult: 0.9, baitMax: 15, min: 0.62,
    fertileFloor: 0.3, fertilePerLevel: 0.02,
    jitter: [0.85, 1.15],           // spawn delay is multiplied by a value in this range
    firstSpawn: [0.3, 1.4],         // first spawn delay of each hole
    riseTime: 0.2                   // a mole takes this long to rise
  },

  money: {
    fertPerLevel: 0.2,
    milestones: [25, 50, 100],      // x2 at these levels (fertilizer, crew power)
    repPerShovel: 0.02, repCap: 50, repAfter: 0.0026,   // +2% per Shovel up to 50 Shovels, then +0.26% each
    richLawn: 1.5, shinyMult: 10, goldRushMult: 5, luckyBreakMult: 1.5,
    frenzyMult: 2,
    babyMultFamilies: 2
  },

  crew: {
    startAcc: 50, schoolAcc: 75, accPerLevel: 4,
    accBonusAt: [[10, 10], [20, 10]],   // [bots, +accuracy for everyone]
    swingStart: 1.5, swingMult: 0.93, swingMin: 0.5, swingMaxLevels: 15,
    landAt: 0.20,                   // the hammer lands this far into the swing
    twinDelay: 0.15, twinFactor: 0.5,
    gnomeCap: 25, swarmCap: 40, eliteCap: 15,
    swarmDmg: 0.75, eliteDmg: 2.5, eliteAcc: 30,
    vetEvery: 5, vetDmg: 3, vetAcc: 25,
    bombDaze: 6.0,
    markTime: 2.0, markAcc: 25,
    luckyAcc: 25,
    startNodeGnomes: 2,
    hitMin: 5, hitMax: 95           // hit chance clamp in percent
  },

  hand: {
    maxHitsPerSec: 12,
    bombDaze: 1.5, bombMeterLoss: 0.25,
    frenzyPerHit: 1 / 60, frenzyDrainDelay: 2.0, frenzyDrain: 0.03,
    frenzyBase: 6, frenzyPerDrum: 1, frenzyStarterMeter: 0.5,
    foremanPerLevel: 0.015,
    wideFactor: 0.5, heavyMult: 1.6, gripMult: 2,
    handMilestones: [25, 50, 100, 150, 200],
    critChance: 0.10, critMult: 10, critCash: 5,   // a crit hits x10 damage and pays x5 on that hit
    clapTime: 3.0, clapCooldown: 45, clapEvaMult: 0.5
  },

  // Golden Moles: no timer. Once the Golden Moles goal is reached, each normal spawn has a small chance to be Golden (hand-only).
  golden: {
    chance: 0.004, chanceEye: 0.008,  // per normal spawn (Golden Eye doubles it); 30x the best mole is a lot, so rare
    up: 1.5, upEye: 2.0, hp: 3,
    bestMult: 30,                     // pays this many times the value of your best owned mole type (with its upgrades)
    meterOnKo: 0.5,
    rushTime: 6.0
  },

  lucky: { time: 10, cap: 30 },
  shiny: { chance: 0.03, evaBonus: 30 },

  shovel: { per: 100, glow: 0.5, glowFirst: 30, firstUnlockCash: 25000 },
  // glow: pending >= glow * shovelsEverEarned (first cash out: pending >= glowFirst)

  // The Break Room branch (Workshop): bonuses for play while you are NOT tapping. "Idle" is one shared notion:
  // run.sinceHand >= idle.after (seconds since the last hand hit). Frenzy and Morning Coffee use the same clock.
  idle: {
    after: 10,                      // s without a hand hit before the idle bonuses switch on
    accBonus: 10,                   // Night Shift: crew accuracy while idle
    swingSpeed: 1.3,                // Overtime: bots swing this much faster while idle
    frenzyPerSec: 1 / 60,           // Long Nights: the Frenzy meter fills by itself while idle
    dmgMult: 1.5,                   // Sleepwalkers: crew damage while idle
    coffeeAfter: 60,                // Morning Coffee: a hand hit after this many idle seconds ...
    coffeeHits: 20,                 // ... starts a run of this many hand hits that pay x3 ...
    coffeeMult: 3,
    coffeeFrenzy: 2                 // ... and fill the Frenzy meter this many times faster
  },

  // Background play (main.js): a hidden tab keeps simulating from a ~1 s timer; the catch-up per step is capped
  background: { maxCatchUp: 120, saveEvery: 15 },

  stats30: { window: 30, minWindow: 10, chipHold: 2,   // the chip changes after the new reading holds for chipHold s
             caughtHigh: 0.85, caughtLow: 0.70, busyLow: 0.94 },   // busy = share of swings aimed at a live mole

  auto: { fraction: 0.10, every: 0.5 },

  // The Mole King: a recurring boss event (no ending, no cost). He visits when THIS RUN'S earnings cross the next mark; a defeat pays cash.
  king: {
    firstMark: 1000000, markStep: 5,    // he visits when this run's earnings reach $1M, then x5 after each visit ($5M, $25M ...); the mark never resets
    warnTime: 3,                        // WARNING! s before he takes the middle 2x2
    crownHits: 25, time: 90,
    hp: 335000, armor: 30, evasion: 30, // hp is the old fixed value, kept for the gallery; a visit uses hpMin / hpSecs
    hpMin: 60000, hpSecs: 120,           // HP = max(hpMin, hpSecs x expectedDps) x (1 + hpStep x defeats)
    hpStep: 0.06,
    handTps: 4, crewShare: 0.6,         // expected hand hits/s on him; share of crew swings that land on him (rest go to the board and his guard)
    guardAt: 0.5, guardIron: 4,
    koCash: 2000000,                    // koCash x cash multiplier is the payout floor (hits pay nothing; the defeat pays)
    rewardSecs: 90, rewardStep: 0.1,    // payout = max(koCash x mult, rewardSecs x income30) x (1 + rewardStep x defeats)
    spawnDelayMult: 2                   // normal spawns continue at half rate during the fight
  },

  lureDiscount: 0.5,                // Hard Hat Start: all Mole Packs -50%
  startCashSeed: 5000,
  eventCap: 4000
};

/* ---------- Moles ---------- */
// up = seconds up (before Soft Soil), value = cash paid when the mole is knocked out (each hit pays value x HP removed / max HP,
// so overkill pays nothing extra and damage never raises the cash per mole), w = spawn weight, lure = lure id that adds it
var MOLE_TYPES = {
  mole:   { id: 'mole',   name: 'Mole',           hp: 1,  armor: 0,  eva: 0,  up: 2.5, value: 5,   w: 100, lure: null },
  zippy:  { id: 'zippy',  name: 'Zippy Mole',     hp: 1,  armor: 0,  eva: 25, up: 1.2, value: 10,  w: 60,  lure: 'zippy' },
  hardhat:{ id: 'hardhat',name: 'Hard Hat Mole',  hp: 6,  armor: 2,  eva: 0,  up: 3.0, value: 30,  w: 45,  lure: 'hardhat' },
  piggy:  { id: 'piggy',  name: 'Piggy Bank Mole',hp: 12, armor: 0,  eva: 0,  up: 4.0, value: 80,  w: 20,  lure: 'piggy' },
  mama:   { id: 'mama',   name: 'Mama Mole',      hp: 2,  armor: 0,  eva: 10, up: 2.2, value: 40,  w: 30,  lure: 'mama' },
  baby:   { id: 'baby',   name: 'Baby Mole',      hp: 1,  armor: 0,  eva: 30, up: 1.0, value: 8,   w: 0,   lure: null },
  jumpy:  { id: 'jumpy',  name: 'Jumpy Mole',     hp: 3,  armor: 0,  eva: 40, up: 2.0, value: 120, w: 35,  lure: 'jumpy', jumpUp: 1.0 },
  lucky:  { id: 'lucky',  name: 'Lucky Mole',     hp: 2,  armor: 0,  eva: 35, up: 1.4, value: 90,  w: 12,  lure: 'lucky' },
  ghost:  { id: 'ghost',  name: 'Ghost Mole',     hp: 2,  armor: 0,  eva: 70, up: 1.8, value: 300, w: 25,  lure: 'ghost' },
  iron:   { id: 'iron',   name: 'Iron Mole',      hp: 40, armor: 10, eva: 0,  up: 5.0, value: 800, w: 15,  lure: 'iron' },
  golden: { id: 'golden', name: 'Golden Mole',    hp: 3,  armor: 0,  eva: 0,  up: 1.5, value: 0,   w: 0,   lure: null, handOnly: true },
  bomb:   { id: 'bomb',   name: 'Bomb in Disguise',hp: 1, armor: 0,  eva: 0,  up: 2.5, value: 0,   w: 8,   lure: null, bomb: true }
};
var MOLE_ORDER = ['mole', 'zippy', 'hardhat', 'piggy', 'mama', 'baby', 'jumpy', 'lucky', 'ghost', 'iron', 'golden', 'bomb'];
var RICH_LAWN_WEIGHT_TYPES = ['jumpy', 'ghost', 'iron'];   // weights x2 with Rich Board

// Per-type value upgrades (the Moles tab): level L pays base x (1 + per x L), x2 at each milestone level.
// Price of the next level = ceil(base[type] x growth^L). A type's card appears once you own its Mole Pack (the Mole's card from the start).
var VALUE_UP = {
  per: 0.2, growth: 1.3, ms: [25, 50, 100],
  base: { mole: 40, zippy: 60, hardhat: 450, piggy: 22000, mama: 45000, baby: 100, jumpy: 190000, lucky: 225000, ghost: 560000, iron: 3750000 },
  order: ['mole', 'zippy', 'hardhat', 'piggy', 'mama', 'baby', 'jumpy', 'lucky', 'ghost', 'iron']
};

/* ---------- Money goals: the only thing that unlocks cards ---------- */
// Goals count LIFETIME cash (meta.lifetimeCash), so they are a permanent ladder. Reaching one unlocks its cards (and tab).
// feature: 'golden' = Golden Moles start spawning; 'bombs' = bombs join the spawn mix; 'cashout' = information only (the Cash Out button has its own $ lock).
var GOALS = [
  { at: 25,       label: 'ADD A HOLE',        unlocks: ['holes', 'bait'] },
  { at: 80,       label: 'BUILD A BOT',       unlocks: ['gnomes'] },
  { at: 150,      label: 'TRAIN YOUR CREW',   unlocks: ['crewSpeed', 'crewAcc'] },
  { at: 250,      label: 'ZIPPY PACK',        unlocks: ['lure:zippy'] },
  { at: 500,      label: 'PRIZE PAYOUT',      unlocks: ['fert'] },
  { at: 1000,     label: 'FEVER + GOLDEN',    unlocks: ['drum'], feature: 'golden' },
  { at: 2000,     label: 'HARD HATS + POWER', unlocks: ['lure:hardhat', 'hammer', 'crewPower'] },
  { at: 4000,     label: "FOREMAN'S BONUS",   unlocks: ['foreman'] },
  { at: 6000,     label: 'SLOW SPRINGS',      unlocks: ['soil'] },
  { at: 10000,    label: 'BOMB SENSE',        unlocks: ['smarts1'], feature: 'bombs' },
  { at: 25000,    label: 'CASH OUT',          unlocks: [], feature: 'cashout' },
  { at: 60000,    label: 'BIG GAME',          unlocks: ['smarts2'] },
  { at: 150000,   label: 'PIGGY PACK',        unlocks: ['lure:piggy'] },
  { at: 300000,   label: 'MAMA PACK',         unlocks: ['lure:mama'] },
  { at: 750000,   label: 'TEAMWORK',          unlocks: ['smarts3'] },
  { at: 1250000,  label: 'JUMPY PACK',        unlocks: ['lure:jumpy'] },
  { at: 1500000,  label: 'LUCKY PACK',        unlocks: ['lure:lucky'] },
  { at: 2500000,  label: 'GHOST PACK',        unlocks: ['lure:ghost'] },
  { at: 10000000, label: 'IRON PACK',         unlocks: ['lure:iron'] }
];
// After the last unlock the goals go on forever: each is step x the one before and pays +bonus of ALL mole value (permanent).
var GOAL_ENDLESS = { step: 2.5, bonus: 0.05 };

/* ---------- Shop lines (cost of next = ceil(base * growth^level)) ---------- */
// A card appears when its money goal (GOALS above) is reached; it then stays unlocked forever.
var SHOP_LINES = {
  hammer:    { tab: 'hand', name: 'Hammer Power',    base: 20,   growth: 2.2, max: 0,  ms: [25, 50, 100, 150, 200] },
  foreman:   { tab: 'hand', name: "Foreman's Bonus", base: 400,  growth: 1.15, max: 12 },
  drum:      { tab: 'hand', name: 'Fever Drum',     base: 1000, growth: 2.0,  max: 7 },

  gnomes:    { tab: 'crew', name: 'Build a Bot',      base: 100,  growth: 1.37, max: 25 },
  crewPower: { tab: 'crew', name: 'Crew Power',      base: 100,  growth: 1.6,  max: 0,  ms: [25, 50, 100] },
  crewSpeed: { tab: 'crew', name: 'Crew Speed',      base: 120,  growth: 1.27, max: 15 },
  crewAcc:   { tab: 'crew', name: 'Crew Accuracy',   base: 80,   growth: 1.5,  max: 0 },

  holes:     { tab: 'lawn', name: 'Add Hole',        base: 0,    growth: 1,    max: 16 },
  bait:      { tab: 'lawn', name: 'Pop-Up Springs',       base: 40,   growth: 1.2,  max: 15 },
  fert:      { tab: 'lawn', name: 'Prize Payout',      base: 750,  growth: 1.75, max: 0,  ms: [25, 50, 100] },
  soil:      { tab: 'lawn', name: 'Slow Springs',       base: 400,  growth: 1.5,  max: 10 }
};
var SHOP_LINE_ORDER = ['hammer', 'foreman', 'drum', 'gnomes', 'crewPower', 'crewSpeed', 'crewAcc', 'holes', 'bait', 'fert', 'soil'];
var SHOP_TABS = ['hand', 'crew', 'lawn', 'moles', 'shed'];

// Add Hole prices: hole 4 -> 16, then the Big Board fork's holes 17-20
var DIG_PRICES = [60, 200, 1000, 2400, 6000, 16000, 20000, 50000, 125000, 300000, 750000, 2000000, 5000000];
var BIG_LAWN_PRICES = [12000000, 30000000, 75000000, 200000000];

// Smarts: one-time levels
var SMARTS = [
  { id: 'smarts1', level: 1, name: 'Bomb Sense', price: 5000,                         text: 'Bots never swing at bombs' },
  { id: 'smarts2', level: 2, name: 'Big Game',   price: 60000,        text: 'Bots pick the best mole they can still reach' },
  { id: 'smarts3', level: 3, name: 'Teamwork',   price: 750000,        text: 'No two bots chase a mole one hit would finish' }
];

// Lures (one-time; each has an on/off switch afterwards)
var LURES = [
  { id: 'zippy',   type: 'zippy',   price: 300 },
  { id: 'hardhat', type: 'hardhat', price: 3000 },
  { id: 'piggy',   type: 'piggy',   price: 150000 },
  { id: 'mama',    type: 'mama',    price: 300000 },
  { id: 'jumpy',   type: 'jumpy',   price: 1250000 },
  { id: 'lucky',   type: 'lucky',   price: 1500000 },
  { id: 'ghost',   type: 'ghost',   price: 3750000, needs: 'spookySeason' },
  { id: 'iron',    type: 'iron',    price: 25000000, needs: 'royalRumours' }
];

/* ---------- Workshop ---------- */
// parents: all must be owned (a fork id like 'A' means either side). fork: {id, side}.
var NODES = [
  // Hammer
  { id: 'gripTape',     branch: 'hammer', tier: 1, name: 'Grip Tape',      cost: 3,   parents: [],               text: 'Hand damage x' + TUNING.hand.gripMult },
  { id: 'goldenEye',    branch: 'hammer', tier: 2, name: 'Golden Eye',     cost: 8,   parents: ['gripTape'],     text: 'Golden Moles are twice as likely and stay up 2.0 s' },
  { id: 'frenzyStarter',branch: 'hammer', tier: 2, name: 'Fever Starter', cost: 12,  parents: ['gripTape'],     text: 'Fever bar starts at 50%; a Golden KO fills it' },
  { id: 'wide',         branch: 'hammer', tier: 3, name: 'Wide Swing',     cost: 20,  parents: ['frenzyStarter'], fork: 'A', text: 'Hand hits also hit the 4 neighbouring holes for 50%' },
  { id: 'heavy',        branch: 'hammer', tier: 3, name: 'Heavy Head',     cost: 20,  parents: ['frenzyStarter'], fork: 'A', text: 'Hand damage x' + TUNING.hand.heavyMult + ' and ignores armor' },
  { id: 'thunderClap',  branch: 'hammer', tier: 4, name: 'Thunder Clap',   cost: 70,  parents: ['A'],            text: 'Freeze all moles for 3 s (45 s cooldown)' },
  { id: 'goldRush',     branch: 'hammer', tier: 4, name: 'Gold Rush',      cost: 60,  parents: ['goldenEye'],    text: 'A Golden KO starts 6 s where every mole pays x5' },
  { id: 'luckyStrike',  branch: 'hammer', tier: 5, name: 'Lucky Strike',   cost: 145, parents: ['thunderClap'],  text: 'Hand hits crit 10% of the time: x10 damage and x5 pay on that hit' },
  // Crew
  { id: 'starterCrew',  branch: 'crew',   tier: 1, name: 'Starter Crew',   cost: 3,   parents: [],               text: 'Start each run with 2 bots (and get them now)' },
  { id: 'gnomeSchool',  branch: 'crew',   tier: 2, name: 'Bot Calibration',   cost: 8,   parents: ['starterCrew'],  text: 'Crew accuracy starts at 75' },
  { id: 'pointBonk',    branch: 'crew',   tier: 2, name: 'Point & Bonk',   cost: 12,  parents: ['starterCrew'],  text: 'Tapped moles are marked: idle bots go for them with +25 accuracy' },
  { id: 'smartStart',   branch: 'crew',   tier: 3, name: 'Smart Start',    cost: 20,  parents: ['pointBonk'],    text: 'Smarts I and II owned from the start' },
  { id: 'gnomeGuild',   branch: 'crew',   tier: 3, name: 'Bot Guild',    cost: 35,  parents: ['gnomeSchool'],  text: 'Every 5th bot is a Gold Bot: x3 damage, +25 accuracy' },
  { id: 'swarm',        branch: 'crew',   tier: 4, name: 'Swarm',          cost: 65,  parents: ['gnomeGuild'],   fork: 'B', text: 'Bot cap 40, each bot -25% damage' },
  { id: 'elite',        branch: 'crew',   tier: 4, name: 'Elite',          cost: 65,  parents: ['gnomeGuild'],   fork: 'B', text: 'Bot cap 15, each bot x2.5 damage, +30 accuracy' },
  { id: 'twinHammers',  branch: 'crew',   tier: 5, name: 'Twin Hammers',   cost: 195, parents: ['B'],            text: 'Every swing hits twice (second bonk at 50%)' },
  // Board
  { id: 'preDug',       branch: 'lawn',   tier: 1, name: 'Pre-built Board',   cost: 3,   parents: [],               text: 'Start with 5 holes' },
  { id: 'zippySeason',  branch: 'lawn',   tier: 2, name: 'Zippy Start',    cost: 6,   parents: ['preDug'],       text: 'Zippy Moles join the board from the start of every run (and now)' },
  { id: 'baitBucket',   branch: 'lawn',   tier: 2, name: 'Spring Kit',    cost: 10,  parents: ['preDug'],       text: 'Pop-Up Springs start at level 5' },
  { id: 'hardHatSeason',branch: 'lawn',   tier: 3, name: 'Hard Hat Start',cost: 16,  parents: ['zippySeason'],  text: 'Hard Hats join the board from the start of every run; all Mole Packs -50%' },
  { id: 'moleFamilies', branch: 'lawn',   tier: 3, name: 'Mole Families',  cost: 24,  parents: ['hardHatSeason'],text: 'Mama drops 3 Babies; Babies pay x2' },
  { id: 'spookySeason', branch: 'lawn',   tier: 3, name: 'Spooky Start',   cost: 32,  parents: ['hardHatSeason'],text: 'Ghost Moles can be added (Mole Pack)' },
  { id: 'fertileGround',branch: 'lawn',   tier: 3, name: 'Rigged Payouts', cost: 45,  parents: ['baitBucket'],   text: 'Prize Payout also shortens respawn by 2% per level' },
  { id: 'bigLawn',      branch: 'lawn',   tier: 4, name: 'Big Board',       cost: 65,  parents: ['fertileGround'], fork: 'C', text: '5x4 board: 4 more holes' },
  { id: 'richLawn',     branch: 'lawn',   tier: 4, name: 'Rich Board',      cost: 65,  parents: ['fertileGround'], fork: 'C', text: 'Holes capped at ' + TUNING.lawn.richLawnHoleCap + '; all mole cash x' + TUNING.money.richLawn + '; Jumpy/Ghost/Iron weights x2' },
  { id: 'shinyMoles',   branch: 'lawn',   tier: 5, name: 'Shiny Moles',    cost: 145, parents: ['C'],            text: '3% of moles are Shiny: x10 cash, +30 evasion' },
  // Office
  { id: 'buyMax',       branch: 'office', tier: 1, name: 'Buy Max',        cost: 1,   parents: [],               text: 'Adds the Max button' },
  { id: 'seedMoney',    branch: 'office', tier: 1, name: 'Seed Money',     cost: 2,   parents: [],               text: 'Start each run with $5,000 (you get it now too)' },
  { id: 'autoLure',     branch: 'office', tier: 2, name: 'Auto-Pack',      cost: 10,  parents: ['seedMoney'],    text: 'Mole Packs auto-buy when affordable' },
  { id: 'autoDigger',   branch: 'office', tier: 3, name: 'Auto-Builder',    cost: 16,  parents: ['autoLure'],     text: 'Add Hole and Pop-Up Springs auto-buy at 10% of cash' },
  { id: 'crewManager',  branch: 'office', tier: 4, name: 'Crew Manager',   cost: 52,  parents: ['autoDigger'],   text: 'Crew lines and Prize Payout auto-buy at 10% of cash' },
  { id: 'autopilot',    branch: 'office', tier: 5, name: 'Autopilot',      cost: 115, parents: ['crewManager'],  text: 'Every line auto-buys' },
  // Break Room (branch id 'night' is kept so saves and the tree layout still work)
  { id: 'nightShift',   branch: 'night',  tier: 1, name: 'Night Shift',    cost: 4,   parents: [],               text: 'After ' + TUNING.idle.after + ' s with no hand hit, crew accuracy +' + TUNING.idle.accBonus },
  { id: 'overtime',     branch: 'night',  tier: 2, name: 'Overtime',       cost: 12,  parents: ['nightShift'],   text: 'After ' + TUNING.idle.after + ' s with no hand hit, bots swing ' + Math.round((TUNING.idle.swingSpeed - 1) * 100) + '% faster' },
  { id: 'longNights',   branch: 'night',  tier: 3, name: 'Long Nights',    cost: 32,  parents: ['overtime'],     text: 'While you are not tapping (' + TUNING.idle.after + ' s), the Fever bar fills by itself (a full meter in ' + Math.round(1 / TUNING.idle.frenzyPerSec) + ' s)' },
  { id: 'morningRush',  branch: 'night',  tier: 4, name: 'Morning Coffee', cost: 80,  parents: ['longNights'],   text: 'Your first ' + TUNING.idle.coffeeHits + ' hand hits after ' + TUNING.idle.coffeeAfter + '+ s without tapping pay x' + TUNING.idle.coffeeMult + ' and fill the Fever bar ' + TUNING.idle.coffeeFrenzy + 'x as fast' },
  { id: 'sleepwalkers', branch: 'night',  tier: 5, name: 'Sleepwalkers',   cost: 145, parents: ['morningRush'],  text: 'After ' + TUNING.idle.after + ' s with no hand hit, crew damage x' + TUNING.idle.dmgMult },
  // Centre
  { id: 'royalRumours', branch: 'centre', tier: 1, name: 'Royal Rumours',  cost: 120,  parents: [], anyNodes: 12, text: 'Needs any 12 nodes. Iron Mole Packs can be added; the Mole King gets a name' },
  { id: 'kingsBurrow',  branch: 'centre', tier: 2, name: "King's Burrow",  cost: 450, parents: ['royalRumours'], text: 'The Mole King starts visiting the board. Knock off his crown, then beat him for a big payout' }
];
var FORKS = {
  A: { sides: ['wide', 'heavy'],  name: 'Hammer fork' },
  B: { sides: ['swarm', 'elite'], name: 'Crew fork' },
  C: { sides: ['bigLawn', 'richLawn'], name: 'Board fork' }
};
var NODE_BRANCHES = ['hammer', 'crew', 'lawn', 'office', 'night', 'centre'];

// Workshop presets for the sim and cheats (one side of each fork: forks chooses which)
var TOOLSHED_PRESETS = {
  none:  [],
  tier1: ['gripTape', 'starterCrew', 'preDug', 'buyMax', 'seedMoney', 'nightShift'],
  tier2: ['gripTape', 'starterCrew', 'preDug', 'buyMax', 'seedMoney', 'nightShift',
          'goldenEye', 'frenzyStarter', 'gnomeSchool', 'pointBonk', 'zippySeason', 'baitBucket', 'autoLure', 'overtime'],
  tier3: ['gripTape', 'starterCrew', 'preDug', 'buyMax', 'seedMoney', 'nightShift',
          'goldenEye', 'frenzyStarter', 'gnomeSchool', 'pointBonk', 'zippySeason', 'baitBucket', 'autoLure', 'overtime',
          'A', 'hardHatSeason', 'spookySeason', 'autoDigger', 'smartStart', 'gnomeGuild', 'fertileGround', 'moleFamilies', 'longNights'],
  kingReady: ['gripTape', 'starterCrew', 'preDug', 'buyMax', 'seedMoney', 'nightShift',
          'goldenEye', 'frenzyStarter', 'gnomeSchool', 'pointBonk', 'zippySeason', 'baitBucket', 'autoLure', 'overtime',
          'A', 'hardHatSeason', 'spookySeason', 'autoDigger', 'smartStart', 'gnomeGuild', 'fertileGround',
          'B', 'royalRumours', 'kingsBurrow', 'crewManager', 'thunderClap', 'C'],
  full: null                        // every node (one side of each fork)
};
// The active bot shops the Workshop in this order (it buys what it can afford, skipping the rest until later)
var SIM_TOOLSHED_PLAN = [
  'buyMax', 'seedMoney', 'gripTape', 'starterCrew', 'preDug', 'nightShift', 'zippySeason', 'gnomeSchool',
  'frenzyStarter', 'pointBonk', 'autoLure', 'overtime', 'baitBucket',
  'A', 'hardHatSeason', 'spookySeason', 'autoDigger', 'goldenEye',
  'smartStart', 'fertileGround', 'gnomeGuild', 'B', 'royalRumours',
  'kingsBurrow', 'crewManager', 'thunderClap', 'C',
  'goldRush', 'moleFamilies', 'longNights', 'twinHammers', 'luckyStrike', 'shinyMoles', 'autopilot', 'morningRush', 'sleepwalkers'
];
var SIM_FORK_PICKS = { A: 'heavy', B: 'elite', C: 'richLawn' };

/* ---------- Coach tips (ids; the page owns the wording) ---------- */
// on = what makes Rules emit {type:'tip', id} (once, tracked in meta.tipsSeen). 'ui' tips are sent by the page.
var TIPS = [
  { id: 'firstMole',    on: 'first mole appears',          text: 'Tap the mole! Every hit pays.' },
  { id: 'firstCard',    on: 'first card affordable',       text: 'Mole Value: every Mole you knock out pays more.' },
  { id: 'lawnTab',      on: 'Board tab shown',              text: 'More holes and faster respawns mean more moles.' },
  { id: 'gnomeShown',   on: 'Build a Bot shown',            text: 'Tired? Build a Bot. It swings on its own.' },
  { id: 'firstWhiff',   on: 'first bot whiff',           text: 'Bots miss sometimes. That is Accuracy.' },
  { id: 'firstGolden',  on: 'first Golden Mole',           text: 'Golden Mole! Only your hand can catch it. Pays 30x your best mole.' },
  { id: 'zippyShown',   on: 'Zippy Mole Pack shown',            text: 'Zippies pay double but duck fast. Slow bots miss them.' },
  { id: 'chipChange',   on: 'bottleneck chip first changes', text: 'NEED MOLES: your crew is waiting. NEED CREW: moles are escaping.' },
  { id: 'frenzyShown',  on: 'Frenzy shown',                text: 'Keep tapping to fill the FEVER bar: x2 cash for everyone.' },
  { id: 'foremanShown', on: "Foreman's Bonus shown",       text: 'Your taps can pay a cut of what the crew earns.' },
  { id: 'hardHatBought',on: 'Hard Hat Mole Pack bought',        text: 'Armor: weak hammers barely dent it. Raise Hammer or Crew Power.' },
  { id: 'firstBomb',    on: 'first bomb',                  text: "Don't tap bombs! Smarts I teaches the bots too." },
  { id: 'endUnlocked',  on: 'Cash out unlocked',           text: 'Cash Out: keep Tokens, lose cash and upgrades, and the next run starts at once. It is faster.' },
  { id: 'endGlows',     on: 'Cash out glows',              text: 'Now is a good time: this would add 50%+ to your Tokens.' },
  { id: 'firstCashOut', on: 'first cash out',              text: 'Spend Gold Tokens here. Upgrades are permanent.' },
  { id: 'shedVisit',    on: 'ui: first Workshop visit',    text: 'Each node changes how every run plays. Forks: pick one side; swap for free, any time.' },
  { id: 'forkSeen',     on: 'ui: first fork node seen',    text: 'Forks lock the other side; swap for free, any time.' },
  { id: 'kingBurrow',   on: "King's Burrow bought",        text: 'The Mole King will visit the board now and then. Only your hand can knock off his crown.' }
];
