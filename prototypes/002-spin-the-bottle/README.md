# 002 · Spin the Bottle

**Status:** exploring · **Author:** xcviixix-rei · **Started:** 2026-12-10

A roguelite built on the party game, for **PC (mouse and keyboard)**. You and four rivals sit at a bar table, and
each round whoever the bottle points at pays the round. Items you buy between nights bend where the bottle lands. The
cover charge at the door climbs faster every night; see how many nights you can last at The Crooked Tap.

Prior art: we found no spin-the-bottle or "who pays the tab" roguelite. Wheel and spinner luck roguelites exist
(Spin the Fire, Lucky Crafter, Cardwheel, Roulette Hero). Real-life "credit card roulette" is the closest
who-pays mechanic. Three things are new here: the bottle as a pointer, rivals in seats around a table, and a shared
bill. For feel and simplicity, the references are Clover Pit, Buckshot Roulette, Balatro and Drunken Goddess
Reflux.

**Version 3 (this brief).** v1 (3 nights, 6 items, flat shapes) and v2 (endless nights, 13 items, boss patrons,
deeper shop, hand-drawn SVG tavern) are built; see Build notes. v2's screen is crowded: shelf strip, bag cards,
message panel, a seat list with full trick text, and pills on every seat. v3 keeps **every rule, item, boss, shop
rule and number of v2** and changes only the presentation: one lamp-lit **3D table** seen from your seat (Buckshot
Roulette / Clover Pit style), the bottle as the main object, **3 HUD numbers**, and all details **on hover** (or
keyboard focus). PC landscape only.

**The text rule (user feedback, applies to every screen, the shop included).** Like Balatro, Clover Pit and Buckshot
Roulette, the screen shows **objects, not words**. An item is just the item: its object, plus a price tag in the
shop. Its name, rarity, type and effect appear **only on hover or focus**. The same goes for rivals, bosses, the jar,
the door, the bell and every other object. What may show without hovering:

- **Numbers:** cash, bill and night at the table. In the shop: cash, the four prices, the reroll price and sell
  prices.
- **Single letters:** wedge initials and the mat key hints 1–4.
- **One-word or amount floaters** for 1.2 s ("-$54", "Bust", "Again").
- **The prompt line**, only when the next input is not obvious (see Screen layout).

Words appear nowhere else on screen: no item names, no descriptions, no rarity words, no sign or button labels, no
story cards. The only exceptions are the How to play screen (opened on demand) and the one-word **New run** button
on the end screen.

## Question

1. **(v1, unchanged)** Can one **Spin** button plus items that **visibly reshape each seat's slice of the table**
   give readable decisions (which item, and when) and real tension?
2. **(v2, unchanged)** Does the extended loop (endless climb, 13 items with synergies, boss patrons, a deeper shop)
   keep every decision readable from the table, and make players want **another run**?
3. **(v3)** Does a **minimal 3D scene** (one table, the bottle, at most 3 HUD numbers) with **details on hover**
   keep decisions as readable as v2's full screen, while feeling like Buckshot Roulette / Clover Pit?

**Yes** if testers still predict item effects from the wedges alone in 3D (criterion 1), read the boss from the
scene (criterion 8), find a rival's wallet and trick by hovering unprompted (criterion 11), the screen at rest holds
3 numbers or fewer (criterion 12), at least half want another run (criterion 9), and most prefer v3's look
(criterion 10).

## What it does

**The table.** A round oak table under one hanging lamp, seen from **your chair** (the camera). Four rivals sit
across and to the sides: Hank (left), Margot (back left), Lou (back right), Della (right). A coloured **wedge** ring
is inlaid around the bottle; each wedge has its seat's colour and initial. **Wedge size is the exact chance that
seat pays.** All wedges start equal. When an item takes effect, the wedges animate to their new sizes before you
spin. The game shows no percentages: the wedges are the odds.

**A run** repeats Door, Shop, Night, Closing until you lose. There is no final night.

1. **Door.** No card. The camera faces the tavern door, which has the night's **cover charge** on a chalk price tag.
   Click the door (or press Enter) to pay: coins fly from your plaque and the door swings open. If you can't pay,
   the door stays shut and the end screen follows. On a boss night the boss's crimson standee is the first thing
   you see at the table; their name and trick are in the boss's hover tooltip and on the boss prop's tooltip.
2. **Shop.** The camera turns to the bar counter; see **Shop** below.
3. **Night: 6 rounds.** Each round's bill shows on the slate at the hub, and each bill is bigger than the last. On
   your turn you may use **one** one-shot item (click it on the table or press 1–4; for a targeted item, then click a
   rival or press their number). Then you **spin**: click the bottle, or press Space. If you have no usable items,
   the bottle is the only thing to click.
   - The bottle stops on a seat, and that seat pays the bill into the **kitty jar** (house rule at The Crooked Tap).
   - If it stops on **you** and you hold no reaction item, you pay automatically. If you hold one (One More Spin,
     Lucky Penny), it glows and your cash plaque pulses: click the item (or press its slot number) to use it, or click
     the plaque (or press P) to pay. There is no Pay plate and no label; the tooltips say "Pay $54" and "Use: spin
     again". With a reaction item held, Space/Enter do nothing (deliberate choice, as in v1).
   - **Bust:** a player who can't pay the whole bill pays what they have into the kitty. A busted rival's standee
     tips over and slides back into the dark, their chair closes, and the remaining wedges grow to fill the circle.
     If you bust, the run is over.
   - Before each spin, every seat whose wallet is smaller than what it would pay this round gets the red **would
     bust** mark (see the visibility table).
4. **Closing.** After round 6 (or straight away if every rival has busted), the players still seated split the
   kitty equally, rounded down; the odd dollars stay with the house. No card: the jar tips, coins stream to each
   seated player, and a "+$29" floater rises over each. The jar's tooltip keeps the split. Then the next night's
   Door.

**Score and milestone.** Score = nights survived (closings reached), then cash as the tiebreak. After Night 3's
closing a gold **star** is chalked next to the night on the chalkboard (the v1 win); there is no card and no
button, and the run continues. The **end screen** is the only card: a large chalk night number, your cash, the star
if earned, and one **New run** button (Enter). Best run is in the chalkboard's tooltip. Best is saved as
`{ nights, cash }` under `prototype-lab:002-spin-the-bottle:best` (same key and shape as v1).

**Night numbers (unchanged from v2; first pass, tune after the first playtest).** You start with $100. One smooth
formula from Night 1, no per-night special cases: night N = Night 1 values x growth^(N-1). Bills and rival wallets
grow x1.4 a night; the cover grows x1.6 a night (about; $1 steps below $100, $5 steps above), so the cover is what
slowly eats your income. No rival wallet or cover step from one night to the next is above about 1.65x.

| Night | Cover | Bills, rounds 1-6 | Wallets: Hank, Margot, Lou, Della | Boss wallet | Rival tricks | Boss (in Lou's chair) |
|---|---|---|---|---|---|---|
| 1 | $5 | 4, 6, 8, 10, 12, 15 | 10, 13, 17, 22 | | none | |
| 2 | $8 | 6, 8, 11, 14, 17, 21 | 14, 18, 24, 31 | | Margot: Coaster | |
| 3 | $13 | 8, 12, 16, 20, 24, 29 | 20, 25, 33, 43 | 38 | Della: Coaster | Silas Crane |
| 4 | $20 | 11, 16, 22, 27, 33, 41 | 27, 36, 47, 60 | | Margot: Coaster; Hank: Sweet-talker 1 | |
| 5 | $33 | 15, 23, 31, 38, 46, 58 | 38, 50, 65, 85 | | Margot, Della: Coaster; Hank: Sweet-talker 1 | |
| 6 | $52 | 22, 32, 43, 54, 65, 81 | 54, 70, 91, 118 | 105 | as Night 5 | random (see Bosses) |
| 7 | $84 | 30, 45, 60, 75, 90, 113 | 75, 98, 128, 166 | | as Night 5, Sweet-talker 2 | |
| 8 | $135 | 42, 63, 84, 105, 126, 158 | 105, 137, 179, 232 | | as Night 7 | |
| 9 | $215 | 59, 89, 118, 148, 177, 221 | 148, 192, 251, 325 | 289 | as Night 7 | random |
| 10 | $345 | 83, 124, 165, 207, 248, 310 | 207, 269, 351, 455 | | as Night 7 | |

In `data.js`: `DATA.base` (Night 1 cover, bills, wallets), `DATA.growth` (1.4), `DATA.coverGrowth` (1.6),
`DATA.bossWalletMult` (1.15, so the boss in Lou's chair is not a wallet cliff either; Grimsby's Iron Chair never busts
anyway). Rival tricks from Night 7 on are as Night 7. A boss comes every 3rd night (3, 6, 9, ...).

Why this climbs: bills (your income source) grow x1.4 a night but the cover grows x1.6, so the cover is a third of
a night's top bill on Night 1 and more than the top bill by Night 10. Your edge (smaller wedge, rival busts) has to
grow with it.

**Odds.** Each open chair starts at weight 1; the multipliers below (items, tricks, boss) multiply it; the result
is scaled to fill the circle. One uniform random angle decides the payer. No hidden weighting anywhere.

### Auto-save

The run saves itself in this browser (`localStorage` key `prototype-lab:002-spin-the-bottle:save-v1`, JSON
`{ v, savedAt, state }`; a different `v` or malformed data is discarded). It saves only at stable points: the door
shown, entering the shop and every purchase, sale or reroll, the moment a spin starts (the angle is rolled and committed, with the table as it was at the click), the start of each turn, a landing on
you (the choice still pending) and after an item is spent. Leaving the page (`pagehide`, tab hidden) writes the last
committed snapshot, never a fresh read of a half-finished step. A reload during a spin (or a respin) is locked: items
cannot change the wedges, and the spin replays to the committed angle and lands exactly as it would have. One More Spin
is committed the same way, so a reload cannot refund it or re-pick its angle. Reloading resumes straight into the scene at the saved
phase, with no card. The random stream (a seedable mulberry32) is part of the save, so a reload cannot reroll a spin,
the Wobbly tilt, shop offers or boss order. The save is cleared when the run ends (bust, turned away at the door) and
when a new run starts; `?capture` never reads, writes or clears it. The best result keeps its own key.

### Settings

The gear icon (top right, left of the sound icon) opens a small panel with one control, **Delete save** (trash icon
and two words, because the action is destructive). It asks "Delete save?" with Delete and Cancel inside the panel
(no browser dialog); focus starts on Cancel, Esc steps back, a second Esc closes, and a held key or a double click
cannot confirm. Delete removes every key starting with `prototype-lab:002-spin-the-bottle:` (run save, best, `seen`),
drops the in-memory snapshot, and starts a fresh Night 1 at the door with a "Deleted" floater; the `?` pulses again.
No run data is written until the cover is paid (opening the `?` stores `seen` earlier), so delete then reload simply shows a fresh run. The panel is a modal
`dialog` (the scene and game keys are inert while it is open); the gear also works on the end screen. In `?capture`
mode the button does nothing.

### Items (13)

Rules unchanged from v2. You hold up to **4 passives** and up to **4 one-shots** (slots 1–4). Passives are unique
(never offered twice). At most one one-shot per round. In v3 every item is a **physical object on your side of the
table**: passives stand as trinkets at your left, one-shots lie on four beer mats at your right (mats 1–4, the slot
numbers). Hover or focus an object for its name, rarity and effect (`ITEMS[id].desc`). A used item leaves a
**marker** in the scene where it acts; its multiplier is in the hover tooltip of that seat, not on screen.

| Item | Rarity | Type | Effect | Price | Object on your side · marker in the scene when active |
|---|---|---|---|---|---|
| Wobbly Table Leg | common | passive | Before each spin the table tips toward a random open chair: that wedge ×2 for the spin (can be you) | $6 | Carved table leg · brass arrow at the rim pointing at the tipped chair |
| Magnet | common | one-shot, targeted | That rival's chair: wedge ×1.5 for the rest of the night; stacks | $4 | Horseshoe magnet · one magnet per use set on the table in front of that rival |
| Seat Swap | common | one-shot, targeted | Swap chairs with a rival for the rest of the night; chair effects stay on the chair | $3 | Two crossed arrows token · standees slide to the swapped chairs |
| Bribe the Bartender | common | one-shot, targeted | This round, if it lands on that rival, they pay ×2 the bill | $4 | Coin on a folded note · wax seal in front of that rival for this round |
| Spilled Drink | common | one-shot, targeted | That rival's wedge ×3 for this round only | $3 | Full glass · the glass tips, a puddle spreads in front of that rival for this round |
| Lucky Penny | common | one-shot, reaction | When it lands on you, pay half the bill (rounded up) | $2 | Penny · glows when the bottle lands on you; the plaque's tooltip shows both amounts |
| Chipped Bottle | uncommon | passive | Your wedge ×0.5; the chair left of your starting chair ×1.5 | $8 | Glass shard · a chip on the bottle's lip and a chip token in front of the drift chair |
| Lucky Horseshoe | uncommon | passive | Your wedge ×0.75 | $8 | Horseshoe · none beyond your smaller wedge |
| One More Spin | uncommon | one-shot, reaction | When it lands on you, spin again instead of paying; same bill | $6 | Pair of dice · glows when the bottle lands on you |
| Iron Filings | uncommon | passive | Wobbly Leg's tilt always picks the chair with the most magnets (random among ties; random if none) | $7 | Small tin · the tilt arrow turns iron-grey with a trail of filings from the hub. Offered only if you own Wobbly Leg |
| Lodestone | rare | passive | Magnets are ×2 each instead of ×1.5 | $12 | Dark stone with a gold glow · magnets on the table glow gold |
| Tip Jar | rare | passive | At Closing you take 2 shares of the kitty (kitty ÷ (seated + 1)) | $14 | (no trinket) a small second jar beside the kitty; at Closing two coin streams fly to you |
| Show the Door | rare | one-shot, targeted | Only on a rival with a red "would bust" mark: they pay everything they have into the kitty and leave now, before the spin | $12 | Brass door key · only red-marked rivals light up as targets |

**Price tier:** listed price × ceil(N/3) (×1 on Nights 1–3, ×2 on 4–6, ×3 on 7–9). The price tag shows the real price.

**Intended synergies** (each respects one one-shot per round):
1. **Wobbly Leg + Iron Filings + Magnet**: the tilt always lands on your magnetised rival: ×1.5 × 2 = ×3 every spin.
2. **Magnet + Lodestone**: two magnets on one rival = ×4 for the rest of the night.
3. **Magnet early, Bribe later on a near-bust rival**: a big wedge that pays double, then **Show the Door** or
   **Tip Jar** cash in the bust (fewer seats split the kitty).
4. **Chipped Bottle + Lucky Horseshoe**: your wedge ×0.375; counters Captain Morrow and the Widow.

### Boss patrons

Rules unchanged from v2. Every 3rd night a boss takes **Lou's chair** (back right; Lou sits out). Night 3 is always
Silas Crane. Nights 6, 9, 12 use the other three in a random order; from Night 15 any boss at random. Boss wallet:
1.15 × Lou's (`DATA.bossWalletMult`). Normal rival tricks still apply on boss nights. In the scene the boss is a
larger standee with a crimson backing board, a gold frame and a gold crest (an icon, no word), and their wedge is crimson with a gold
rim. The trick is a **prop** (always visible, no text); the name and trick line are only in the boss's and the
prop's hover tooltips.

| Boss | Portrait | Trick | Prop in the scene | Counter |
|---|---|---|---|---|
| **Silas Crane**, the Card Sharp | Top hat with an ace tucked in the band, pencil moustache, brocade waistcoat | **Three Aces:** when the bottle lands on him, he spins again, up to 3 times a night | Three ace cards face up in front of him; one turns face-down per use | Magnets on others; Spilled Drink when he is out of aces |
| **Captain Morrow**, the Old Sailor | Peaked cap, white beard, pipe, brass anchor pin | **Listing Table:** your **starting chair** is tipped ×2 on every spin (stacks with Wobbly Leg) | Anchor-shaped arrow at the rim pointing at your starting chair | Seat Swap moves you off the listing chair; Chipped Bottle, Horseshoe |
| **Widow Ashby** | Black lace veil and hat, cameo brooch, fan | **Double Tab:** when it lands on you, you pay ×2. Your "would bust" uses ×2 | Her wax seal on the table in front of you | Lucky Penny (halves the doubled bill), One More Spin |
| **Mother Grimsby**, the Landlady | Shawl, round spectacles, ring of keys | **Iron Chair:** she never busts and her chair never closes; short of cash she pays what she has and stays at $0, still taking a share | Padlock on her chair; she never gets the red mark | Bust the other rivals; Show the Door can't target her |

### Rival roster (4 seats)

Tricks are fixed rules (see the night table for when they switch on). Each trick has a prop on the table; the
trick line is in the seat's hover tooltip.

| Seat | Who | Portrait | Trick | Prop |
|---|---|---|---|---|
| You (blue) | The newcomer | None: you are the camera. Your cash plaque stands for your seat | none | |
| Hank (amber) | Cattle drover, loud and charming | Wide-brim hat, big moustache, red bandana | **Sweet-talker:** when the bottle lands on him, he spins again (1 token a night; 2 from Night 7) | 1–2 speech-bubble chips in front of him; a used chip turns grey |
| Margot (teal) | Seamstress and card player | Hair bun with a pencil, spectacles on a chain | **Lucky Coaster:** her wedge ×0.5 | A coaster under her glass |
| Lou (green) | Old prospector, the easy mark | Battered bowler, grey beard, patched coat | none (gives up his chair to the boss) | |
| Della (violet) | Saloon singer | Feather in her hair, choker, beauty mark | **Lucky Coaster:** her wedge ×0.5 | A coaster under her glass |

### Screen layout (PC landscape)

Design range: 1280×720 to 1920×1080 (CSS px), mouse and keyboard. The game area fills the window below the lab-bar
as one **16:9 stage**, letterboxed and centred in the room colour. Below 1024×576 the stage scales down and a
one-line note above it says "Best played on a PC with mouse and keyboard". No horizontal scroll at any width (down to
375 px), but there is no phone layout.

```
+-------------------------------------------------------------------------+
| [Night 6  ||||.. ]                                      [sound] [?]     |
|                      (lamp shade, top edge)                             |
|        Margot standee                      Boss/Lou standee             |
|                     .--- kitty jar ---.                                 |
|   Hank        /   wedge ring, bottle,    \        Della                 |
|  standee     |    bill slate at hub $54   |      standee                |
|               \     (oak table)          /                              |
|   trinkets  [T][T][T]       [$83]       [1][2][3][4]  one-shot mats     |
|            (prompt line, empty unless input is not obvious)             |
+-------------------------------------------------------------------------+
```

- **HUD numbers (3):** your **cash** (brass plaque at your table edge, bottom centre), this round's **bill** (slate
  on the bottle's pivot at the hub, always facing the camera), and the **night** (chalkboard, top left). The round is
  six chalk tally marks next to the night (done, current circled, to come), not a number.
- **Prompt line:** one line, bottom centre, at most 6 words, and **empty by default**. It shows only when the next
  input is not obvious: the first spin of a run ("Click the bottle to spin"), targeting ("Pick a rival · Esc
  cancels"), and landing on you with a reaction item held ("Use an item or pay"). It replaces v2's message panel.
  Results are shown in the scene, not in text (see Juice).
- **Corner icons:** settings (gear), sound toggle and How to play (top right), icons only, with a hover label.
- **Cards:** only the end screen and How to play. Door, Closing and the milestone happen in the scene (see A run).

### Screen: always visible vs. on hover

Rule: the scene shows **state you act on** (odds, who would bust, who is the boss, what you hold, your money and the
stake). Everything that **explains** that state (names, wallets, tricks, multipliers, rules) moves to hover. Props
are allowed always-on because they carry no text and they are how Buckshot Roulette and Clover Pit show state.

| Info (v2 location) | v3 | Why |
|---|---|---|
| Wedges with seat colour + initial (table) | **Always** | The core promise: wedge size = chance |
| Bottle, lit wedge under the neck, "Close!" stamp (table) | **Always** (stamp is transient) | The main object and the tension |
| Your cash (brass plaque, HUD) | **Always**, number | Needed for every decision |
| This round's bill (coaster at hub) | **Always**, number | The stake |
| Night (chalkboard) | **Always**, number | Where you are in the run |
| Round 3/6 (chalkboard) | **Always**, as 6 tally marks | Progress without another number |
| Next night's cover (chalkboard) | Hover the chalkboard | Matters in the shop, not per spin |
| "Would bust" red ring (seat) | **Always**: red dashed arc on that seat's wedge rim and a red glow at the standee's base; on your side the cash plaque turns red | The key targeting signal (Show the Door, where to steer) |
| Boss is the boss (ribbon, crimson wedge) | **Always**: larger standee, crimson board, gold frame, gold crest icon (no word), crimson wedge with gold rim | Must read at a glance |
| Boss trick state (aces, anchor, padlock, Widow seal) | **Always**, as props | Changes the odds or the stakes; no text |
| Boss name, title, trick line | Hover the boss or the boss's prop (only) | The prop shows that a trick exists |
| Rival portraits (medallions) | **Always**, as standees | Who sits where; links to the wedge colour |
| Rival name plates | Hover | Colour + initial already link seat and wedge |
| Rival wallets (next to coin icon) | Hover the rival | The red mark carries the decision part |
| Rival trick line (row A, seat list) | Hover the rival | Prop shows that a trick exists |
| Hank's respin tokens, Silas's aces | **Always**, as props; count also in hover | They change who really pays |
| Per-seat modifier pills (row B: magnets, tilt, drift, spill, bribe, listing, coaster, ×N) | Hover the seat: one line per modifier with icon and ×N, and the product | The wedge already shows the result; markers show the cause |
| Badges around medallions (magnet, seal, puddle, anchor, chip) | **Always**, as markers on the table in front of the seat (see item table) | Shows why a wedge grew; no text |
| Wobbly tilt arrow, iron filings trail | **Always** | Changes this spin's odds |
| Your modifiers (Horseshoe ×0.75, Chip ×0.5, Widow pay ×2, listing) | Hover your cash plaque | Your wedge shows the result |
| Shelf strip of passive cards | **Always**, as trinkets on your left; name and effect on hover | You see what you own without a panel |
| Bag card row (slots 1–4) | **Always**, as objects on mats 1–4; name, effect and key on hover | Same |
| Kitty jar | **Always** (jar fills with coins); amount, seats left and your share at Closing on hover | Not needed per spin |
| Tip Jar second jar | **Always** (small jar); effect on hover | |
| Message panel (long text) | Gone: one prompt line + in-scene feedback | The user asked for less text |
| Seat list (side panel) | Gone: its content is in the seat tooltips | |
| Busted seat "Closed" | **Always**: empty chair, standee gone, no sign; "Hank left (busted)" on hover | |
| Sound, How to play | **Always**, corner icons (no labels) | |
| Door / Closing / milestone cards | Gone: door object with a price tag, coin streams with "+$X" floaters, a chalk star | The user asked for objects, not text |
| Item names, rarity words, descriptions (shelf, bag, shop cards) | Hover only, everywhere; rarity also as the mat rim colour | Same rule as Balatro / Clover Pit |

### Hover and keyboard

- **Tooltip:** a dark plate (chalk slate `#2b2f2c`, brass border, cream text), max about 280 px wide and 4 lines:
  title with a seat-colour swatch or item icon, then one line per fact. Appears after about 120 ms of mouse hover,
  immediately on keyboard focus. Anchored beside the object's projected screen position, on the side away from the
  wedge ring, clamped inside the stage; it never covers the ring or the bottle. Hidden during a spin, during cards,
  and when the mouse leaves. Text at least 14 px at 1280×720. All text inserted with `textContent`.
- **Rival tooltip:** "Hank · $41" · "Would bust: bill $54" (only when true) · trick line with tokens left · one line
  per active modifier ("Magnet ×2 (2) · Tilt ×2") and the product ("Wedge ×8"). No percentages anywhere.
- **Other tooltips:** bottle ("Spin · click or Space", plus "Chipped" if owned); bill slate ("Round 4 of 6 · bill
  $54 · next $65"); kitty ("Kitty $118 · 4 seated · your share about $29"); chalkboard ("Night 6 · next cover $84 ·
  boss every 3rd night · best: Night 5"); cash plaque (your modifiers, "would bust" if true); item ("Magnet ·
  common · one-shot · ITEMS.desc · key 2"); empty chair; corner icons.
- **Hover states:** the hovered object gets a warm rim glow; in targeting mode valid rivals glow, invalid ones dim
  and show why in their tooltip ("Show the Door: only red-marked rivals").
- **Keyboard equivalent:** every scene object has a focus stop with the same tooltip. **Tab / Shift+Tab** and
  **Left / Right arrows** cycle in a fixed order: bottle, one-shots 1–4, trinkets, rivals clockwise (Hank, Margot,
  Lou or the boss, Della), kitty jar, bill slate, cash plaque, chalkboard, corner icons. Focus draws the
  same rim glow and opens the tooltip; **Enter** activates the focused object (bottle = spin, item = select,
  rival = target while targeting). **Esc** cancels targeting or clears focus. Shortcuts from v2 stay: Space = spin,
  1–4 = items, then 1–4 = rival (Hank 1, Margot 2, Lou/boss 3, Della 4), P = Pay, O = One More Spin. Each focus
  stop is a real button for screen readers with an `aria-label` equal to the tooltip text.

### Shop

Rules unchanged from v2 (4 offers, no duplicates, never a passive you own, Iron Filings only with Wobbly Leg,
rarity odds per night, price tier, reroll $2 then +$1 per reroll × tier, sell at half price rounded down with a
minimum of $1, no amount is ever chosen). Layout changes:

- **Scene:** the camera turns from the table to the **bar counter** (one smooth turn, about 0.6 s; a cut under
  reduced motion). The barkeep is a standee behind the counter. Your cash plaque stays in view.
- **Offers:** 4 objects standing on the counter, and nothing else: no card, no name, no rarity word, no
  description. Each stands on a mat whose rim colour shows rarity (pewter common, copper uncommon, gold with a star
  rare) and has a hanging **price tag** showing only the real price ("$6"). Hover or focus shows the tooltip: name,
  rarity · type, effect (one short line, `ITEMS[id].desc`). An unbuyable offer is dimmed and its tooltip says why
  ("Can't afford", "Bag full", "Shelf full"). Click or 1–4 buys: the object slides along the counter to your tray.
- **Your tray:** at the near edge of the counter, your trinkets and one-shots as on the table. Hover shows the
  item's tooltip plus "Sell for $X". Click once flips a small tag up on the object showing only the sell price
  ("$3"); click again sells; click elsewhere or Esc unflips.
  Keyboard: focus it, Enter twice.
- **Reroll:** a brass bell on the counter with a chalk price; click or R rings it and the barkeep swaps all four
  offers. Same 350 ms double-click guard as v2.
- **Leave:** a wooden arrow sign pointing back to the table (no words; tooltip "Back to the table · L"); click, L,
  or Enter when nothing is focused.
- **Boss night:** a wanted-style poster on the wall behind the bar with the boss's portrait only. Hover it for the
  name and trick, so you can buy a counter before the night.

**The spin (where the tension comes from).** Unchanged from v1: one uniform random angle rolled at the click; the
bottle eases out over 2.5–4 s and 3–5 turns and lands exactly on it; wedges light under the neck with a soft tick;
the last second crawls; "Close!" within 5° of a boundary. No hold, charge or "stop it" input. New in v3: during the
last second the camera pushes in slightly (about 5%) toward the hub, then eases back.

**Controls.** Mouse: click objects in the scene (bottle, items, rivals, cash plaque, door, shop objects). Keyboard: as in
Hover and keyboard above; shop keys 1–4, R, L. "How to play" is one screen of at most 5 short lines with icons,
the first being "Hover anything for details (or Tab through it)". No touch-specific controls.

## Art direction (v3: the 3D tavern)

Same setting, palette and characters as v2, now as a simple 3D scene. Everything is **built in code**: geometry,
canvas-drawn textures (the v2 SVG portraits, icons, wood grain and initials rasterised into textures), no image or
model files, no web fonts, no network requests.

- **Palette, one fixed scheme (unchanged).** The stage always uses its dark warm palette in both OS schemes
  (`color-scheme: dark` on the game root); the lab-bar follows the lab theme. Room `#1b120c`, wood
  `#6b4226`/`#8a5a34`, lamp light `#f2b35a`, brass `#c9a24a`, cream text `#f3e6cc`, chalk slate `#2b2f2c`, danger
  red `#d8443a`, boss crimson `#b3262e`. Seat colours stay v2's (blue, amber, teal, green, violet).
- **Camera.** Fixed at your chair, looking down across the table: pitch about 55–65° below horizontal, field of view
  about 40°, the table about 75% of the stage width. Steep enough that far wedges are not badly foreshortened (your
  near wedge must not look bigger than an equal far one; see builder questions). No free camera, no orbit.
- **Lighting.** One warm spot light from a hanging lamp above the hub (shade partly visible at the top edge), soft
  edge, falling off to near-black at the stage edges; a weak warm ambient so the dark is not pure black; fog to the
  room colour beyond the table. One shadow-casting light: the bottle, standees and props cast soft shadows on the
  table. No flicker.
- **Table.** Worn oak top (canvas grain texture, two knots, a ring stain), a darker bevelled rim with nail heads.
- **Wedges as stained glass, inlaid.** Flat ring a hair above the tabletop: seat colour with an inner gradient, a
  dark lead outline, one pale sheen arc, the seat's initial painted flat in cream serif. Slightly self-lit so the
  warm lamp does not shift blue, teal and violet into each other. Boss wedge crimson with a gold rim. The lit wedge
  under the neck brightens. A wedge under 14° puts its initial on a small plate just outside the ring.
- **Bottle.** Green glass lying on its side and spinning flat (`#2e7d4f` to `#174d2f`), a highlight stripe, cream
  label, cork, soft shadow. The neck tip sits at table height on the ring so the pointed wedge reads without
  parallax. Ghost trail while fast; landing wobble ±4° clamped inside the result wedge (as v2).
- **Rivals as portrait standees.** Upright cut-out boards (the v2 bust portraits on a seat-coloured board with a
  brass frame) behind their edge of the table, lit by the lamp, casting a shadow, with a gentle idle sway (off under
  reduced motion). They lean in slightly when the bottle crawls past them. Busted: the board tips back and slides
  into the dark; the chair stays empty (no sign). Boss: about 20% larger, crimson board, gold frame, gold crest
  icon (no word).
- **Your side.** No portrait. Trinkets stand at your left, one-shots on beer mats 1–4 at your right (the mat number
  is the key hint), the brass cash plaque in the middle of your table edge.
- **Item objects.** Small, chunky, readable silhouettes (see the item table), each about the size of a glass, built
  from a few primitives or a canvas-textured cut-out of the icon (no text on it) standing on its mat. Rarity shows
  on the mat rim.
- **HUD.** Chalkboard top left (night number in chalk lettering plus six tally marks), brass cash plaque, bill on
  the slate at the hub. Headings `Georgia, "Palatino Linotype", "Book Antiqua", Palatino, serif`; chalk
  `"Segoe Print", "Bradley Hand", Georgia, cursive`; numbers in the system sans stack, bold, tabular.
- **Juice and in-scene feedback (replaces the message panel).** Coins (small gold cylinders, 6–10) arc from the
  payer's seat to the kitty jar; a short floater over the payer for 1.2 s, one amount or one word only ("-$54",
  "Bust", "Again"); trick triggers show as the prop changing (a chip greys, an ace flips), not as words; the busted standee tips back; the "Close!" stamp; bottle
  wobble; wedge tick sound. All motion except the bottle's own spin is skipped under `prefers-reduced-motion`
  (no camera moves, no sway, coins jump).
- **Legibility at 1280×720:** wedge initials at least 16 px on screen, HUD numbers at least 20 px, tooltip text at
  least 14 px, the prompt line at least 16 px; seat colours distinguishable under the lamp; every wedge keeps its
  initial.

## What we fake

- **Art:** all geometry and textures generated in code from primitives and the v2 SVG drawings. Characters are flat
  standees, not modelled figures. No image, model or font files.
- **Sound:** optional tiny WebAudio ticks, thuds and a coin clink. Sound toggle as in v2.
- **Rivals and bosses:** no AI. They sit, pay and carry fixed tricks.
- **Balance:** first pass, in one `DATA` object (unchanged from v2).
- **Save:** only the best result under `prototype-lab:002-spin-the-bottle:best`. A run in progress is not saved.
- **Content:** one bar, one table, 4 rivals, 4 bosses, English UI only.

## Success criteria

Test on a PC at 1280×720 and 1920×1080 (Chrome or Edge), mouse and keyboard.

1. **Readable odds (in 3D):** after a Magnet, Chipped Bottle or Wobbly Leg takes effect, at least 4 of 5
   first-time testers can say, from their seat view, before spinning and without hovering or asking for numbers,
   which seat is now most likely to pay and whether their own chance went up or down.
2. **Real choices:** in each night, a tester who holds 2 or more usable items visibly pauses to choose which one
   to use, or whether to save it (the observer tallies these). Most testers have at least one such moment per
   night.
3. **Tension:** asked after the run, at least 4 of 5 testers can name a specific spin they remember, such as the
   bottle crawling past their seat or a near-bust rival.
4. **Stakes:** across 5 or more first-time runs, at least one ends before Night 3's closing and at least one
   clears Night 3.
5. **Length:** a run reaches Night 3's closing in 6–10 minutes, and a typical run ends somewhere in Nights 4–8.
6. **Simplicity:** no slider, number entry or "choose an amount" anywhere, including the shop. Every turn is Spin
   plus at most one item (and Pay or a reaction item on landing). Fully playable with the mouse alone and with the
   keyboard alone at 1280×720 and 1920×1080. No horizontal scroll at any window width; below 1024×576 the "Best
   played on a PC" note shows.
7. **Synergy:** asked after the run, at least 3 of 5 testers can name a combination they built or aimed for.
8. **Bosses readable:** on their first boss night, before the first spin, at least 4 of 5 testers can point at the
   boss in the scene and say what the trick does (from the prop or the tooltip, found by hovering; no help from the
   observer).
9. **Another run:** at least 3 of 5 testers click **New run** or say they want another run when the run ends,
   without being prompted.
10. **Look (changed):** shown the v2 and v3 thumbnails side by side, at least 4 of 5 testers say v3 feels more like
    a game they would play, and at least 3 of 5 compare it to Buckshot Roulette, Clover Pit or "a real table" when
    asked what it reminds them of.
11. **Hover discovery (new):** told only "How much money does Hank have, and what is his trick?" (Night 4 or
    later), at least 4 of 5 first-time testers find both by hovering (or tabbing to) Hank within 15 seconds, without
    being told to hover.
12. **Minimal screen (new):** a screenshot of the night at rest (between spins, nothing hovered, no card open)
    shows at most **3 numbers** (cash, bill, night; mat key hints 1–4 not counted), single wedge letters, and **no
    words** (the prompt line is empty at rest after the first spin), on any night including a boss night with 4
    items held. A screenshot of the shop at rest shows only objects, prices, the reroll price and your cash: no item
    name, rarity word or description.
13. **Keyboard parity (new):** every object that has a hover tooltip is reachable with Tab and arrows, shows the
    same tooltip and a visible focus glow, and every mouse action has a key or Enter equivalent.
14. **Odds integrity (re-checked in 3D):** with `?dev` forced landings, 20 of 20 spins (including a wedge under 14°
    and a seat on the far side) visibly stop with the neck over the seat that pays; the wobble never shows the neck
    over another wedge.
15. **Performance (new):** spins hold about 60 fps at 1920×1080 on a mid-range laptop with integrated graphics
    (DevTools frame meter); no console errors; the scene is interactive within 3 s of opening the page on GitHub
    Pages.

## Out of scope

- **Mobile and touch:** phone or tablet layouts, portrait orientation, touch controls or a touch substitute for
  hover, 44 px tap targets. Small windows get the "Best played on a PC" note only.
- Gamepad, free camera or orbit controls, a 2D fallback when WebGL is missing (show a one-line "needs WebGL"
  message instead).
- Modelled 3D characters, model or image files (glTF, PNG), a physics engine, post-processing (bloom, depth of
  field), animated lamp light or flicker.
- Previews of an item's effect on hover (the wedges change only when the item is used, as in v2).
- Meta-progression, unlocks, a collection screen, item upgrades, a deck, saved runs, difficulty settings.
- More than one table or bar, more than 13 items or 4 bosses, rivals buying or using items, rival AI, dialogue
  beyond one line per boss.
- Drinking or drunkenness mechanics, and any skill or timing input on the spin.
- Web fonts, music, voice, localisation, accounts, leaderboards, multiplayer.
- Balance changes (v3 is a presentation change), a tutorial beyond the one How to play screen.
- Any Asian setting, names, motifs or drinks. The bar is a generic Western tavern, The Crooked Tap.

## Stack

The game logic stays plain JS (`data.js` unchanged, the rules in `main.js`). Only the rendering changes.

**Recommendation: (a) three.js, vendored** (pending the user's OK for the one-time download). The v3 question is
half "does it feel like Buckshot Roulette / Clover Pit", and that feel comes from a lamp, shadows and depth across
the table, which CSS 3D cannot light. three.js also gives mouse picking (raycasting) and camera moves for free, and
the v2 SVG art is reused as canvas textures, so no art is redrawn.

| | (a) three.js vendored (recommended) | (b) CSS 3D transforms |
|---|---|---|
| What you get | Real 3D: lamp light, soft shadows, standees in depth, camera push-in and turn to the bar, raycast hover | The v2 SVG table tilted with `perspective` + `rotateX`, DOM standees and objects placed in 3D; light and shadow faked with gradients |
| Download | One time, from the official three.js release (npm or GitHub), pinned version, **needs the user's OK** | None |
| Size | About 0.7 MB on disk (recent releases split into `three.module.min.js` + `three.core.min.js`, both vendored into `vendor/`), roughly 180 KB gzipped from Pages | Nothing added |
| Licence | MIT: keep the header, add `vendor/three-LICENSE` and a Credits line | n/a |
| Loading | ES module from a relative path, no build step, no CDN. **Cost:** ES modules do not load from `file://`, so "double-click index.html" stops working; use the lab preview server or Pages | Unchanged, works from `file://` |
| Keyboard and screen readers | Must be built: one invisible DOM button per scene object, positioned over its projection | Free: objects are real DOM buttons |
| Builder effort | Larger: new rendering layer (scene, materials, picking, focus proxies, shop camera); game logic kept | Smaller: restyle and re-place the existing SVG/DOM |
| Risk | WebGL in headless capture, fps on integrated GPUs, perspective foreshortening of far wedges | Reads as "a tilted v2 board" and may fail criterion 10; Chrome blurs SVG text under 3D transforms; standee/table z-order is fiddly |

If the user declines the download, (b) is acceptable and the rest of this brief still applies (drop the shadow and
camera-turn details; keep everything else). A Unity WebGL build was considered and rejected: a full C# rewrite and a
multi-MB download for a presentation test.

Keep `lab-bar` and include `../../assets/lab-capture.js` last. Odds rule: one uniform random angle; the wedge sizes
in the scene are the exact odds; no hidden weighting.

Questions for `prototype-builder`:
- Version to pin, and whether it is one file or two (`three.module.min.js` importing `three.core.min.js`); does
  `node tools/check-lab.mjs` pass with them (absolute-path scan of a minified file)? The alternative is r159's
  classic `three.min.js` (last release with a non-module build), which keeps `file://` working; say which you prefer
  and why.
- Perspective: from the seat camera, does an equal far wedge look clearly smaller than your near one? If yes, steepen
  the pitch (towards 70°) before anything else; report the pitch you chose.
- Parallax: with the neck at table height, can a landing near a boundary ever look like the neighbouring wedge from
  the camera? Check narrow and far wedges with `?dev` forced landings.
- Does `tools/capture-thumbnail.mjs` capture the WebGL canvas in headless Chrome/Edge (it may need
  `preserveDrawingBuffer` or a rendered frame before capture)?
- Rasterising the v2 SVG portraits and icons to canvas textures through a local `blob:`/data URL: confirm no network
  request and crisp text at 1920×1080.

## What changes from v2 (for the builder)

1. **Keep untouched:** `data.js`; all rules, odds (`weights`, `layoutOf`, `findWedge`), the spin angle, wobble
   clamp, settle/bust, rounds, closing, milestone, best save, shop logic (offers, rarity, tier, reroll, sell, guards),
   keyboard shortcuts, `?dev` and `?seed`.
2. **Replace the night screen:** remove the shelf strip, the bag card row, the message panel and its expand button,
   the seat list, row A/row B pills and the medallion badges. Add one stage: the WebGL canvas plus a DOM overlay for
   the chalkboard, the prompt line, corner icons, the tooltip, floaters and the focus buttons.
3. **Rendering:** rebuild `drawRing`, `updateChairs`, `updateSeats`, `updateHud`, `renderShelf`, `renderControls`,
   coins and `renderShop` as a 3D scene (suggested new file `scene.js`). Wedge geometry comes from the same
   `layoutOf` angles that decide the landing.
4. **Art:** `art.js` stays the source of portraits, icons and the jar; rasterise them to canvas textures for standees,
   item objects, wedge initials and props. The table, bottle, lamp and coins become geometry.
5. **Messages:** every `say()` text becomes the prompt line (instructions only) or an in-scene floater or prop change
   (results). Information that was only in a message must be reachable in a tooltip.
6. **New:** tooltip system; Tab/arrow focus order with one DOM button per object; hover glow; targeting mode (item
   lifts, valid rivals glow, invalid dim with reason); reaction items glow and the plaque pulses on landing; bottle as the spin control; shop at the
   counter with tray, bell and leave sign; boss poster; "Best played on a PC" note; "needs WebGL" message.
7. **Remove phone support:** the fixed bottom bar, 375 px and 44 px rules, the height-only resize guard, phone-sized
   medallions.
8. **Cards:** only the end screen and How to play stay as DOM cards. Door, Closing and the milestone become
   in-scene (door object with a price tag, coin streams and "+$X" floaters, a chalk star). Remove the v2 shop cards
   (icon, name, rarity, description) entirely: offers are 3D objects with a price tag, details on hover. Update How
   to play for hover and the keys (5 lines at most).
9. **Thumbnail:** new `window.labCapture.prepare()` scene (below).
10. **Docs:** update "How to run" for ES modules if (a), add the three.js Credits line, rewrite Build notes for v3.

## Proposed registry entry

Same id and status; updated description and tags.

```js
{
  id: "002-spin-the-bottle",
  title: "Spin the Bottle",
  description: "Endless bar-tab roguelite at a lamp-lit 3D table: can one Spin plus items that visibly reshape each seat's odds stay readable with a minimal screen and details on hover?",
  status: "exploring",
  tags: ["game", "roguelite", "luck-manipulation", "one-button", "endless", "3d"],
  author: "xcviixix-rei",
  created: "2026-12-10",
}
```

## Thumbnail

`node tools/capture-thumbnail.mjs 002-spin-the-bottle` (or open the page with `?capture`). The v3 scene in
`window.labCapture.prepare()` is the v2 fixed state shown from the seat camera: **Night 6, round 4, boss night**
with Mother Grimsby (padlock on her chair) in Lou's seat. Trinkets on your left: Wobbly Leg, Iron Filings,
Lodestone; Spilled Drink and Lucky Penny on mats. Two gold-glowing magnets sit in front of Hank and the iron-grey tilt
arrow (with its filings trail) points at him, so his wedge is clearly the largest. The bottle has **just landed** in
Hank's wedge (lit); Hank's wallet is short of the bill, so his wedge rim and base show the red mark; coins are frozen
mid-arc to the kitty jar. HUD only: chalkboard "Night 6" with four tally marks (fourth circled), cash plaque $83, bill
slate $54. No tooltip, no card. Lamp light, shadows and the oak grain must be visible.

## How to run

Serve the lab folder and open the prototype: run the lab preview server (`.claude/launch.json`, entry `lab`) and
visit `http://localhost:8000/prototypes/002-spin-the-bottle/index.html`, or use the Pages URL. v3 uses three.js as ES
modules, so opening `index.html` straight from disk in a normal browser does not work (the thumbnail tool passes
`--allow-file-access-from-files` and does work). Best played on a PC with mouse and keyboard, window at least
1024 by 576. Add `?dev` for the dev panel and `?seed=N` for a fixed random seed.

Build notes (v3):

- **Files:** `data.js` (unchanged), `art.js` (v2 SVG art, plus a barkeep portrait; now only the source of textures),
  `engine.js` (three.js renderer, lamp, rooms and camera, picking, focus buttons, tooltip, coins, texture helpers),
  `view.js` (the table, wedges, bottle, standees, shop and door as 3D objects), `main.js` (all game rules, HUD,
  keyboard, `?dev`, thumbnail scene), `style.css`, `vendor/` (three.js r185 `three.module.min.js` +
  `three.core.min.js`, MIT, unmodified). `lab-capture.js` last.
- **Stack:** three.js r185, two minified files (r186 and later ship no minified build). No CDN, no network request;
  SVG art is rasterised to canvas textures through a `blob:` URL.
- **Camera:** pitch 66 degrees from the table plane, fov 30, one SpotLight with a shadow map (PCF), fog, DPR cap 2,
  no post-processing. At this pitch an equal far wedge is not clearly smaller than the near one (the ring reads as a
  slightly squashed circle). A 5 percent push-in runs during the last second of a spin.
- **Parallax:** the bottle is dipped and its neck ends in a flat brass needle at table height, so the pointing end
  sits over the wedge it pays. Fix round 1 corrected the glass mesh, which had been modelled pointing the opposite
  way to the cork, needle and landing maths; checked again with `?dev` forced landings on seats 0, 2 and 4 (narrow
  neck, cork and needle all over the paying wedge). Wedges under 14 degrees move their letter to a plate outside
  the ring.
- **Picking and focus:** each room registers hotspots (object, tooltip content, click handler). Hover raycasts
  visible meshes (wedge fills included) and shows a dark slate tooltip, at most 4 lines, placed clear of the ring.
  For every object there is also one real DOM button over its projected box (positioned every few frames) with an
  `aria-label` equal to the tooltip text. DOM order equals the README order (bottle, one-shots, trinkets, rivals,
  kitty jar, bill slate, cash plaque, chalkboard, corner icons), so Tab, Shift+Tab, Left/Right, Enter and Esc work.
  The v2 shortcuts (Space, 1 to 4, P, O, R, L) are kept.
- **Input and tooltips:** pointer and key actions are ignored while the camera turns; tooltips are dropped on a room
  change and refreshed after every state change; focus moves to the next stop when the focused object disappears
  (a buy) and to the new room's first stop after a room change; Esc does one thing per press. Tooltips for objects
  on the ring sit outside the ring, mat tooltips above the mats, and none covers the corner icons or chalkboard.
- **Rendering:** the loop draws when something changed or moves; the idle standee sway keeps it drawing on the table unless
  reduced motion is on (then it idles at 0 renders), and it also rests while the end card or How to play is open. Only the number and slate textures are capped at 60. Widow seal and Morrow anchor are hover stops.
  How to play opens on demand (the `?` pulses on a first visit).
- **Auto-save:** `main.js` holds `saveStable()` (commit points), `writeSnap()` (pagehide), `validSave()`, `loadSave()` and
  `resume()`. Saved: night, phase, cash and every wallet, chairs and seat swaps, tricks and tokens, boss order and
  bosses, magnets, spill, bribe, tilt, kitty, shelf and bag with paid prices, the used-item flag, shop offers with
  sold flags and the reroll count, the star, the bottle angle and the RNG state. The night data (bills, wallets by
  night) is derived from `data.js`. Spin turns and duration use `Math.random` (cosmetic), so only the landing angle
  draws from the saved stream. `pendingSpin { theta, kind }` and `pendingMore` in the save make a reload replay a
  committed spin or One More Spin; the Wobbly tilt, shop offers and rerolls are committed at their own save points.
  Paying, Lucky Penny, Show the Door that ends the night and the closing shares are commit points too (`pendingNext`,
  `pendingClose`, and a door snapshot for the next night), so a reload cannot undo them; your own bust clears the save at
  once. Loading is strict: every field is range-checked (integers, seat permutations, known ids) and anything off is
  discarded, and an uncaught error within 5 s of a resume also drops the save. Dev settings (`forceBoss`, `dev.force`,
  `dev.fast`) are never saved. Known limits: with two tabs open the second can resume and spin to see the next angle,
  and the tabs overwrite each other's save; dev runs are saved; `?seed=N` with an existing save resumes the save (use
  New run or a fresh browser profile to reproduce a seed).
- **Settings panel:** native `<dialog id="settings">` opened by the `gear` hotspot (blocked during a camera turn).
  `deleteSave()` removes the prefixed keys, nulls `lastSnap`, sets `saveHold` (cleared by the first `payCover`, also
  held after a fresh boot and New run) and calls `freshRun()`; old timers are dropped by the `gen` guard, and the
  door-opening promise checks `gen` too. Keys pressed inside the panel never reach the game handler; Space on a
  focused gear, sound or ? button presses only that button (Space spins from nowhere, the bottle's own stop, or a scene stop that is not clickable right now).
- **Rooms:** table, door and shop are three groups far apart in one scene; the camera and lamp lerp between them
  with a dark fade. Reduced motion cuts instantly and keeps only the bottle spin.
- **Rule changes versus v2:** none, apart from the landing on you auto-paying when you hold no reaction item.
- **Text at rest:** objects, three numbers (cash, bill, night with six tally marks), wedge letters, faint mat keys,
  price tags. Everything else is a hover or focus tooltip; pop-ups are one word or one amount. Cards: end screen and
  How to play only.
- **Thumbnail:** `window.labCapture.prepare()` builds the README scene with a seeded random and waits for textures
  and three frames; the WebGL canvas captures in headless Chrome without `preserveDrawingBuffer` (Edge exits
  immediately on the author's machine, so use `LAB_BROWSER` pointing at Chrome).
- **Credits:** three.js by mrdoob and contributors, MIT licence (`vendor/`).

## Findings

- _To fill in from playtests: can testers read item effects from the wedges, which item choices they paused on,
  which spins they remember, run length, win and loss rate per night; v3: how fast testers find hover info, whether
  the 3D seat view distorts wedge reading, v2 vs v3 look preference._

## Next steps

- Keep / kill / fold into something else?

## Balance pass (after QA)

Headless bots, 24 to 30 runs per row, nights survived (the night count when the run ended). "Sensible" = buys items,
uses Magnet / Spilled Drink on the poorest rival, keeps about the next top bill in reserve. "No-buy" never shops.

| Setup | No-buy: median / reached Night 3 closing | Sensible: median / reached Night 3 closing |
|---|---|---|
| Original v2 ($60 start, v1 Nights 1-3) | 2 / 47% | 2 / 26% |
| First pass ($100 start, Nights 1-3 poor rivals, then x1.4 / x1.65 from the old Night 3) | 3 / 80% | 4 / 83%, but a wallet cliff x2.5 at Night 3 to 4 |
| **Shipped: one formula from Night 1** (cover 5 x 1.6^(N-1), bills and wallets x1.4^(N-1), $100 start) | **4 / 87-88%** (2 / 3 on about 40% of runs) | **4 / 79-92%**, tail to Night 8 |
| Variant: rival wallets 10% bigger | not run | 5 / 88% |

Rivals that bust by closing, average per night (sensible bot, Nights 1 to 5): 1.4, 1.7, 1.9, 1.4, 1.4 (no-buy bot
1.4, 1.3, 1.6, 1.4, 2.0). QA had seen 3 of 4 in Nights 1 and 2; it is now 1 to 2. Largest step from one night to the
next: cover 1.65x (Night 4 to 5, from rounding), rival wallets 1.4x, boss wallet 1.58x (Night 2 Lou to Night 3 boss).

Pace: with the bot (instant decisions, sped-up timers) a run is seconds; QA's honest human run took about 200 s to
reach Night 3's closing, so about 1 min a night plus shop time. The 6 to 10 minute target depends on how long a
human thinks in the shop and about targets; nothing here slows the game to hit it. Numbers are from naive bots and
one or two seeds, not a playtest.
