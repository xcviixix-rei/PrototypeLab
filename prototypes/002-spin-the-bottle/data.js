// 002 · Spin the Bottle v2: balance data and content (first pass; tune after playtests).
// Everything numeric lives here so one file changes the whole game. No logic about the spin itself.
(function () {
  "use strict";

  const DATA = {
    startCash: 100,
    rounds: 6,
    bagSize: 4,
    shelfSize: 4,
    shopOffers: 4,
    milestoneNight: 3,
    // One smooth formula from Night 1: night n = base x growth^(n-1). Wallets: Hank, Margot, Lou, Della.
    base: { cover: 5, bills: [4, 6, 8, 10, 12, 15], wallets: [10, 13, 17, 22] },
    growth: 1.4,        // bills and rival wallets, per night
    coverGrowth: 1.6,   // cover, per night (faster than the bills: that is the pressure). No step above about 1.6x.
    bossWalletMult: 1.15,
    rarityOdds: [
      { from: 1, to: 2, w: [75, 25, 0] },
      { from: 3, to: 5, w: [60, 32, 8] },
      { from: 6, to: 999, w: [50, 35, 15] },
    ],
    reroll: { base: 2, step: 1 },
    magnet: 1.5,
    lodestone: 2,
  };

  // Rival tricks by night: 'coaster' halves a wedge; 'sweet' is a respin token count for Hank.
  function tricksFor(n) {
    if (n <= 1) return {};
    if (n === 2) return { margot: "coaster" };
    if (n === 3) return { della: "coaster" };
    if (n === 4) return { margot: "coaster", hank: 1 };
    if (n <= 6) return { margot: "coaster", della: "coaster", hank: 1 };
    return { margot: "coaster", della: "coaster", hank: 2 };
  }

  const BOSS_IDS = ["silas", "morrow", "widow", "grimsby"];
  const BOSSES = {
    silas: { id: "silas", name: "Silas Crane", plate: "Silas Crane", title: "the Card Sharp", init: "S", color: "#a8222a", short: "Three Aces",
      line: "Three Aces: when the bottle lands on him he spins again, up to 3 times tonight.",
      counter: "Magnets on others, or Spilled Drink once his aces are gone." },
    morrow: { id: "morrow", name: "Captain Morrow", plate: "Capt. Morrow", title: "the Old Sailor", init: "C", color: "#a8222a", short: "Listing Table",
      line: "Listing Table: your starting chair is tipped x2 on every spin.",
      counter: "Seat Swap off the chair, Chipped Bottle, Horseshoe." },
    widow: { id: "widow", name: "Widow Ashby", plate: "Widow Ashby", title: "", init: "W", color: "#a8222a", short: "Double Tab",
      line: "Double Tab: when the bottle lands on you, you pay double.",
      counter: "Lucky Penny halves it, One More Spin dodges it." },
    grimsby: { id: "grimsby", name: "Mother Grimsby", plate: "Mother Grimsby", title: "the Landlady", init: "G", color: "#a8222a", short: "Iron Chair",
      line: "Iron Chair: she never busts and her chair never closes. She pays what she has and stays.",
      counter: "Bust the other rivals. Show the Door cannot target her." },
  };

  // Index 0 is you; 1..4 are the seats whose number key is their index.
  const PLAYERS = [
    { id: "you", name: "You", init: "Y", color: "#3b78e0" },
    { id: "hank", name: "Hank", init: "H", color: "#d98a1b" },
    { id: "margot", name: "Margot", init: "M", color: "#1f9aa3" },
    { id: "lou", name: "Lou", init: "L", color: "#58a02c" },
    { id: "della", name: "Della", init: "D", color: "#9a60d8" },
  ];

  const RARITY = {
    common: { word: "common", rank: 0 },
    uncommon: { word: "uncommon", rank: 1 },
    rare: { word: "rare", rank: 2 },
  };

  // kind: passive (shelf) or oneshot (bag). target: pick a rival. reaction: used when it lands on you.
  const ITEMS = {
    wobbly: { name: "Wobbly Table Leg", short: "Wobbly Leg", kind: "passive", rarity: "common", price: 6,
      desc: "Before each spin the table tips toward a random chair (you too): that wedge x2 for the spin." },
    magnet: { name: "Magnet", short: "Magnet", kind: "oneshot", target: true, rarity: "common", price: 4,
      desc: "Stick it under a rival's chair: that wedge x1.5 for the rest of the night. Magnets stack." },
    swap: { name: "Seat Swap", short: "Seat Swap", kind: "oneshot", target: true, rarity: "common", price: 3,
      desc: "Swap chairs with a rival for the rest of the night. Magnets and the tilt stay on the chairs." },
    bribe: { name: "Bribe the Bartender", short: "Bribe", kind: "oneshot", target: true, rarity: "common", price: 4,
      desc: "This round, if the bottle lands on that rival, they pay double." },
    spilled: { name: "Spilled Drink", short: "Spilled Drink", kind: "oneshot", target: true, rarity: "common", price: 3,
      desc: "That rival's wedge x3 for this round only." },
    penny: { name: "Lucky Penny", short: "Lucky Penny", kind: "oneshot", reaction: true, rarity: "common", price: 2,
      desc: "When the bottle lands on you, pay half the bill (rounded up)." },
    chipped: { name: "Chipped Bottle", short: "Chipped Bottle", kind: "passive", rarity: "uncommon", price: 8,
      desc: "Your wedge x0.5, and the chair left of your starting chair x1.5 (the bottle drifts there)." },
    horseshoe: { name: "Lucky Horseshoe", short: "Horseshoe", kind: "passive", rarity: "uncommon", price: 8,
      desc: "Your wedge x0.75." },
    more: { name: "One More Spin", short: "One More Spin", kind: "oneshot", reaction: true, rarity: "uncommon", price: 6,
      desc: "When the bottle lands on you, spin again instead of paying. The bill stays the same." },
    filings: { name: "Iron Filings", short: "Iron Filings", kind: "passive", rarity: "uncommon", price: 7, needs: "wobbly",
      desc: "The Wobbly Leg's tilt always picks the chair with the most magnets (random if tied or none)." },
    lodestone: { name: "Lodestone", short: "Lodestone", kind: "passive", rarity: "rare", price: 12,
      desc: "Magnets are x2 each instead of x1.5." },
    tipjar: { name: "Tip Jar", short: "Tip Jar", kind: "passive", rarity: "rare", price: 14,
      desc: "At closing you take 2 shares of the kitty (kitty divided by seated players plus one)." },
    showdoor: { name: "Show the Door", short: "Show the Door", kind: "oneshot", target: true, needBust: true, rarity: "rare", price: 12,
      desc: "Only on a rival with a red 'would bust' ring: they pay everything they have into the kitty and leave now." },
  };
  const ITEM_IDS = Object.keys(ITEMS);

  // Cover for night n (1-based): $1 steps below $100, $5 steps from there.
  function coverFor(n) {
    const c = DATA.base.cover * Math.pow(DATA.coverGrowth, n - 1);
    return c < 100 ? Math.round(c) : Math.round(c / 5) * 5;
  }
  const isBossNight = (n) => n % 3 === 0;

  // Everything a night needs except the boss identity (decided per run).
  function night(n) {
    const g = Math.pow(DATA.growth, n - 1);
    const bills = DATA.base.bills.map((b) => Math.round(b * g));
    const wallets = DATA.base.wallets.map((w) => Math.round(w * g));
    const bossWallet = Math.round(wallets[2] * DATA.bossWalletMult);
    return { n, cover: coverFor(n), bills, wallets, bossWallet, tricks: tricksFor(n), isBoss: isBossNight(n) };
  }

  function rarityWeights(n) {
    for (const r of DATA.rarityOdds) if (n >= r.from && n <= r.to) return r.w;
    return DATA.rarityOdds[DATA.rarityOdds.length - 1].w;
  }
  const tier = (n) => Math.ceil(n / 3);

  window.SB_DATA = { DATA, ITEMS, ITEM_IDS, PLAYERS, BOSSES, BOSS_IDS, RARITY, night, coverFor, tricksFor, rarityWeights, tier, isBossNight };
})();
