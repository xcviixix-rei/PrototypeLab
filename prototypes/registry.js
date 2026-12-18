// The list of prototypes shown on the home page.
// Add one entry per prototype folder in /prototypes.
//
//   id          Folder name: "NNN-short-name" (3-digit number, kebab-case).
//   title       Display name.
//   description One sentence: what question does this prototype answer?
//   status      "exploring" | "testing" | "done" | "archived"
//   tags        Optional list of short keywords.
//   author      Who to ask about it.
//   created     Date started, YYYY-MM-DD.
//   path        Optional. Defaults to prototypes/<id>/index.html.
//   thumbnail   Optional. 16:9 image in the prototype's folder, shown on the card,
//               e.g. "thumbnail.webp". Make it with: node tools/capture-thumbnail.mjs <id>
//               (or open the prototype with ?capture).
//
// This is a plain script (not JSON) so the home page also works when opened
// straight from disk, without a local server.

window.PROTOTYPES = [
  {
    id: "001-one-more-pump",
    title: "One More Pump",
    description: "Push-your-luck balloon roguelite: pump for Air, tie it off before it pops, and meet each party's quota.",
    status: "testing",
    tags: ["game", "roguelite", "push-your-luck", "vietnamese"],
    author: "xcviixix-rei",
    created: "2026-09-25",
    thumbnail: "thumbnail.webp",
  },
  {
    id: "002-spin-the-bottle",
    title: "Spin the Bottle",
    description: "Endless bar-tab roguelite at a lamp-lit 3D table: can one Spin plus items that visibly reshape each seat's odds stay readable with a minimal screen and details on hover?",
    status: "exploring",
    tags: ["game", "roguelite", "luck-manipulation", "one-button", "endless", "3d"],
    author: "xcviixix-rei",
    created: "2026-12-10",
    thumbnail: "thumbnail.webp",
  },
  {
    id: "003-stay-or-switch",
    title: "Stay or Switch",
    description: "Three-door game show roguelite: can Stay or Switch, plus charms and hosts that bend the famous 2-in-3 odds, give readable, tense calls?",
    status: "exploring",
    tags: ["game", "roguelite", "luck-manipulation", "two-button", "probability"],
    author: "xcviixix-rei",
    created: "2026-12-10",
    thumbnail: "thumbnail.webp",
  },
  {
    id: "004-mole-whacker",
    title: "Mole Whacker Roguelite",
    description: "Arcade whack-a-mole roguelite: can stamina-limited rounds, relic builds and a big star-bought Skill Tree turn a reflex game into a 'one more run' loop?",
    status: "testing",
    tags: ["game", "roguelite", "arcade", "whack-a-mole", "stamina", "meta-progression"],
    author: "AugustAurelien",
    created: "2026-12-11",
    thumbnail: "thumbnail.webp",
  },
  {
    id: "005-mole-idler",
    title: "Molehill Millionaire",
    description: "Carnival whack-a-mole idle incremental: can a crew of fallible Whack-Bots, with an accuracy stat you raise against dodgy, high-value moles, take over the tapping without making your own taps pointless?",
    status: "exploring",
    tags: ["game", "idle", "incremental", "prestige", "whack-a-mole", "carnival", "mobile"],
    author: "AugustAurelien",
    created: "2026-12-13",
    thumbnail: "thumbnail.webp",
  },
  {
    id: "006-lucky-lure",
    title: "Lucky Lure",
    description: "Pixel-art fishing incremental: can luring with taps, hooking and reeling on a breathing ring and rolling for rarity fill 3–5 hours with no waiting, and stay fun each time you start over stronger?",
    status: "exploring",
    tags: ["game", "incremental", "fishing", "prestige", "skill-tree", "pixel-art", "desktop"],
    author: "phongnn",
    created: "2026-12-15",
    thumbnail: "thumbnail.webp",
  },
  {
    id: "007-borrowed-fists",
    title: "Borrowed Fists",
    description: "Speedrun brawler where every attack is stolen from the enemies you finish: do players replay short rooms to find a better kill order?",
    status: "exploring",
    tags: ["game", "action", "brawler", "speedrun", "pixel-art", "keyboard", "desktop"],
    author: "phongnn",
    created: "2026-12-17",
    thumbnail: "thumbnail.webp",
  },
];
