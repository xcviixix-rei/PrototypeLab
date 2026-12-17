# Lucky Lure — Game Design Document

> Working title. Version 1.21 (traps catch on their own), 2026-12-17.
> The numbers live in `src/data/`; this document says what they mean and what they aim at, and lists the current
> values. They are tuned with the economy simulator (`tools/sim`) and by playtests. If the two disagree, the code is what
> players get: fix one of them.

---

## 1. Overview

| | |
|---|---|
| **One-liner** | A fast, gambling-flavoured fishing incremental: tap the water to lure fish, hook them and pull them in on a breathing ring, roll for rarity, and dive from a backyard pond to the Abyss. |
| **Genre** | Active incremental with prestige and a skill tree; a trap line is the light idle layer from minute 5 |
| **Platform** | Web (2D canvas, with two optional 3D looks) first, Steam later. PC, **mouse only**: every action works with the mouse alone; keys are optional shortcuts. Touch / mobile is not planned. |
| **Length** | 3–5 hours to the ending, plus completion (full Fish Log, all feats) |
| **Price target** | $3–5 |
| **Presentation** | 2D pixel art: a top-down board that fits the window, like a framed table game (§11) |
| **Comparable feel** | The chance-driven, one-verb incrementals that did well on Steam recently, but with a fishing theme and a forgiving timing check on every bite |

**The hook in one sentence:** fishing without the waiting. You *make* the fish come by tapping the
water, you *hook* them as the ring closes, *pull them in* on the same ring, and every
catch is a slot-machine roll for species, rarity, size and mutation.

**What sets it apart from existing fishing idle games:** they are cozy and slow. This one is fast,
loud and greedy. The trailer must show that in its first three seconds: rapid hooks, rarity flashes,
numbers bursting.

---

## 2. Design pillars

Every feature is checked against these. If a feature breaks one, it is cut or redesigned.

1. **Never wait.** In every second of active play the player has a meaningful thing to click. Waiting
   exists in the fiction (fish take time to bite) but the player's clicks compress it. Dead time is a bug.
2. **Every catch is a roll.** Species, rarity, size and mutation are rolled on every hook, with the
   outcome revealed in an escalating way. The jackpot moment is the screenshot.
3. **The game keeps changing.** In the first run something new arrives roughly every 5–10 minutes: a
   mechanic, a zone, a tool. Players chase "what does the next thing turn into?", not only bigger numbers.
4. **Prestige makes you a god of the early game.** The second run should feel dramatically stronger:
   the Pond that took 17 minutes takes 6 (skilled: 7, then 2). The skill tree is where that power lives.
5. **Finite and finishable.** There is a final catch and credits. Completionists get the Fish Log and feats.

---

## 3. Player experience and session shape

**Fantasy:** a lucky angler with a knack. Not a calm afternoon by the lake — a gambler with a rod who
keeps going deeper because the next cast *might* be the one.

**Emotional arc of a run:**
- Minutes 0–2: instant tactile joy. Cast, tap, hook, coins. First purchase within 20 seconds.
- Minutes 2–20: discovery. New baits, bigger shadows, first Rare glow, the first trap: juggling the rod and the trap line.
- Minutes 20–35: mastery and expansion. New zone, new gimmick, tools that make you feel clever.
- At the Sea (about 33 minutes in for a casual player): a soft wall, and the sea "calling you back". The prestige preview shows how much
  stronger you will be. Pressing it feels like cashing in, not losing.

**Session shape:** designed for one long sitting (the whole game is beatable in a weekend) but saves
continuously and supports short sessions. No offline progress: traps fill only while the game is open, also in a background tab (§4.8); nothing fills while it is closed.

---

## 4. Core loop (moment to moment)

The core loop takes about **2–3.5 seconds per catch** for an active player:

```
CAST (click water) → WAIT, shown by a countdown arc (tap near the bobber to shorten it)
   → BITE: a ring breathes in and out → HOOK (any click; on the gold moment it is PERFECT)
   → REEL (click on gold again; the rarity glow builds)  or  TUG OF WAR (Epic+, same ring)
   → REVEAL → coins fly to the counter → CAST
```

**Design rule ("borrow the feel"):** the two most-repeated moments, the wait for a bite and the
landing, are each tied to a headline upgrade the player watches shrink on every cast: **Bite Time**
shortens the countdown, **Reel Strength** cuts the pull needed to land a fish. Every purchase is felt within a
second. The wait is never dead time: it can always be cut by luring, and a first trap comes early
(§4.8, §7.4) so there is always a trap to set or haul.

### 4.1 Rod states

The player fishes with **one rod** (v1.7: extra rods were replaced by traps, §4.8). It runs this state machine:

| State | What the player sees | Player input | Exit |
|---|---|---|---|
| **Ready** | Rod tip glows softly | Click on water within cast range → cast there | Cast |
| **Casting** | Line arcs out (0.35 s) | — | Lands → Waiting |
| **Waiting** | Bobber floats, a shadow drifts toward it; a **countdown arc** around the bobber empties (turns yellow in the last 25%) | Click within the lure radius → ripple, shortens the bite timer (the arc jumps) | Timer hits 0 → Bite |
| **Bite** | Bobber dips; a **ring breathes** in and out, one pip per breath left | Click: hooks; while the ring is gold = Perfect | Landing or Reel; after 4 breaths the fish breaks free |
| **Landing** (below Epic) | Bobber pulled under and skating toward the dock; the ring closes again after each click, over a growing glow in the rarity colour; pips under it count the pulls left | Click → one pull, ×3 on gold | Pulled all the way in → Reveal |
| **Reel** (Epic+; Rare+ in the Abyss) | The same ring, a tug-of-war bar at the top, the fish pulls back | Click anywhere, best on gold | Landed, or it gets away |
| **Reveal** | Fish leaps out, rarity card | — | Returns to Ready (0.4 s) |

Casting at the end of a reveal is allowed immediately (input buffer 0.2 s), so a skilled player never pauses.

### 4.2 Cast

- Click any point on the water within **cast range** (starts at 8 m from the dock; *Long Cast* extends it).
- The bobber lands where you click. The **nearest fish shadow within 2.5 m** of the landing point
  commits to the bobber and swims toward it. If there is none, a random small (S) fish from the zone
  commits from off-screen.
- That shadow determines the catch's **size class** (S/M/L/XL), which sets the base bite time and a
  luck bonus. This is the "choose your bet" moment: big shadows are slower but luckier.

| Shadow | Base bite time | Luck bonus | Where it swims |
|---|---|---|---|
| S | 2.5 s | +0 | Everywhere, many |
| M | 3.5 s | +0.05 | Mid-range |
| L | 5.0 s | +0.15 | Far, fewer |
| XL | 7.0 s | +0.40 | Far edge, rare, slow-moving, unmistakable |

### 4.3 Lure (the "never wait" mechanic)

- While a rod is **Waiting**, every click within the **lure radius** (1.5 m around the bobber) makes a
  ripple and removes **0.35 s** from the remaining bite timer.
- Ripples are counted at most **8 per second per bobber**; faster clicks still show ripples but do
  nothing (this keeps autoclickers from trivialising it and limits strain).
- The bite can never come sooner than **0.5 s** after the bobber lands.
- Ripple pitch rises with each consecutive ripple on the same bobber, so lure spam sounds like a
  rising drumroll into the bite.
- *Worked example:* an S shadow (2.5 s) at 5 clicks/s bites after ~0.9 s. An XL shadow (7 s) after ~2.5 s.
- **Bite Time** (shop, §7.3) multiplies every bite timer by 0.93 per level (max 10 → ×0.48). The
  countdown arc makes the gain visible on every cast.

### 4.4 The bite: the breathing ring (v1.8, the skill check)

When the timer runs out the bobber dips and a ring **breathes** in and out around it, 1.1 s per breath. It is
tightest in the middle of each breath, with a soft tick, and turns **gold** for that moment.

| Player | Result |
|---|---|
| Clicks while the ring is gold (±0.09 s around the tight point) | **Perfect**: streak +1, **rarity rolled twice, best kept**, 2 less pull to reel in, a head start in fights |
| Clicks at any other time | Hooked, but the streak ends (§4.7). A mistimed click never loses the fish |
| Clicks in the first 0.25 s | Ignored: leftover lure taps |
| Does nothing for **4 breaths** (4.4 s) | The fish **breaks free**. The fish is lost, the streak is not. The ring turns red on the last breath |

- The window grows with *Sharp Hook* (+0.005 s either side per level) and *Eagle Eye* (up to +35%). A Dead Calm slows
  the breath and widens the window by half.
- Several chances per bite, so it can be read before it is clicked: waiting a breath costs a second, not the fish.
- *Fever* hooks every bite at once, as a Perfect.

**How it got here:** v1.0–1.6 had a ring that closed once with a ±0.035 s Perfect and a miss on either side: "really
hard to play". v1.7 removed timing altogether: "a little empty". This version keeps the skill and drops the punishment.

### 4.5a Reel (below Epic): pull on the ring (v1.9)

The ring stays after the hook. **Every click pulls the fish and opens the ring again**; 0.5 s later it is tight and
gold. One rule for hooking, reeling and fights.

| Click | Pull |
|---|---|
| On **gold** (same window as a Perfect hook, §4.4) | Counts as **3**, with a chime and a flash |
| Any other time | Counts as 1. Fast clicking still lands the fish, it is just slower and more work |

- **Flawless:** a Perfect hook and only gold pulls. The fish sells for **+30%**, with a "FLAWLESS!" pop and tag.
- **Pull needed:** 8, minus 1 per **Reel Strength** level (shop, max 3), minus 2 after a Perfect hook; +2 on a
  cursed rod, +1 in a Squall. So a fresh player needs 2 gold pulls after a Perfect, 3 without. *Steady Hands* makes
  a pull sometimes count twice.
- Clicks count near the bobber **or where the fish was hooked**, so the mouse never has to chase it. When the rod is
  not ready to cast, a click anywhere pulls. *Tandem Reel* is kept for now but has no second rod to help (§15).
- Each pull moves the bobber toward the dock (45% of the way over the whole reel), splashes, plays a rising bloop,
  and grows a glow in the fish's **rarity colour**: the player reads the jackpot before the card.
- **Never lost:** an untouched line pulls itself by 1 every 1.2 s, so
  hauling a trap mid-reel costs time, never the fish. It earns no Flawless on its own.
- Fever and the Double Hook's extra fish land at once.
- In the Abyss, Rare fish keep their reel fight (§6.5).

### 4.5 Reel fight: the tug of war (Epic and above)

On hooking an Epic, Legendary or Mythic fish, the **shadow glows in its rarity colour**: the player knows something
big is on the line. Then a short tug of war on the same ring:

- One bar at the top of the screen (clear of the ring), starting at 20% (45% after a Perfect). **Every click fills it,
  gold three times as much; the fish drags it back** (3% per second, plus a surge of 4% every 1.2–2.2 s). Full = landed.
- Pull to win if the fish never pulled back: Epic 16, Legendary 20, Mythic 22 (Rare in the Abyss: 14). All gold after a
  Perfect takes about 2–3 s; fast clicking with no gold takes about three times as long, and still wins.
- The fish only gets away after the bar has been **empty for 3 s**: in practice, when the player stops.
- Flawless works here too, and is worth the most. *Iron Grip* makes each pull stronger; so does *Steady Hands*.
- While a fight is running, traps keep filling but cannot be set or hauled (the click is busy pulling).

### 4.6 Reveal

Escalates by rarity so the player learns to read the jackpot from the first frame. Every catch leaps to the dock, pops
its value, plays its rarity's stinger and throws coins at the counter; each tier adds to that:

| Rarity | Adds |
|---|---|
| Common | — |
| Uncommon | Value pop in the rarity colour, coloured sparks |
| Rare | A catch card (portrait, name, size, value), glow, a short hang at the top of the leap, a cheer from the angler |
| Epic | Ten rotating rays, a camera nudge |
| Legendary | 0.5 s of slow motion, a gold flash, a stronger camera punch-in, a bigger cheer |
| Mythic | Everything pauses for 1.2 s, a full-screen colour flash |

New species, trophies, mutations and junk get a card at any rarity. A Flawless catch adds its own pop and tag. Hauling
traps stays possible through a reveal, except during the Legendary slow motion and the Mythic pause, which hold the whole game.

### 4.7 Streak

- **The streak is Perfect hooks in a row:** +1 per Perfect, +2 on a Salmon Run fish. Shown as a vertical meter at the left edge with the multiplier.
- **A hook off the gold ends it** (the fish is still hooked). *Momentum* forgives 1 / 2 / 3 such hooks per streak, shown as pips under the
  meter; *Second Wind* starts the next streak with 25 / 40 / 60% of the old one.
- **Time never costs streak.** There is no decay; pausing, shopping, travelling and closing the game all keep it. A fish that breaks free
  or wins a fight does not touch it either. An anglerfish light halves it.
- **Streak multiplier** = 1 + 0.1 × streak, capped at **×1.5** at the start (cap raised by *Streak Cap* upgrades and tree nodes).
- Every fish the player hooks is also worth ×1.35 (`TUNING.playerValue`). The old timed streak sat at its cap nearly all game in the
  simulator (best streaks of 900–1,700), so it was a hidden flat bonus; this pays most of it directly and keeps casual pacing where it was.
- **Tiers:** 3 / 8 / 15 / 30 change the meter's colour, add a music layer each, and from 8 the water
  gets a subtle glow. The game sounds and looks better the better you are playing.

### 4.8 Traps (the second loop, v1.7)

Traps replace extra rods and the crew. The rod is the skill loop; traps are a slower **set → soak → haul**
loop beside it, clicked in the gaps of the rod's rhythm (while a bite timer runs, during a reveal). Hauling is
a small jackpot moment of its own: several rolls at once, best last.

**Trap spots.** Every zone board has **6 trap spots**: buoy positions near the edges of the water, clear of
the cast lanes and of ambient life. An owned trap sits on its spot (#1 nearest the dock). Unowned spots show
nothing, except the next one to buy, which shows a faint dotted buoy once the Gear tab lists it.

| State | What the player sees | Player input | Exit |
|---|---|---|---|
| **Soaking** | From the moment the trap is owned. The buoy bobs; a pip row above it shows fish / capacity (●●○); a **fill arc** runs to the next fish. Hover: a list of the fish inside (rarity colour + name), count / capacity and seconds to the next fish | Click (1+ fish) → open it and sell | Fish = capacity → Full; click → Hauling |
| **Full** | The buoy bounces, gold outline, "!" over it; the arc stops (no more fish) | Click → haul | Hauling |
| **Hauling** | The rope goes taut, the pot is pulled up, fish pop out one at a time (0.12 s each, best last), coins fly to the counter | — (click skips) | Soaking again at once (empty) |

- **Catch time:** one fish enters a soaking trap every **15 s** (*Soak Time* shortens it). A fish entering
  splashes once at the buoy and fills a pip.
- **Capacity:** **3** fish to start (*Bigger Pots* raises it). A full trap stops filling: the reason to come back.
- **Full Pot bonus:** hauling a *full* trap pays **+25%** on that haul. Hauling early is always allowed (1+ fish).
- **The roll:** each fish entering a trap is rolled at that moment like a catch in the current zone, with
  **trap luck** = the player's luck (bait, charm, tree) − 0.2 + trap luck upgrades. Sizes S and M only (L and XL
  need the rod). Any rarity can come up, Mythic included, but there is no reel fight. Mutations apply once
  unlocked. The pip shows the fish's rarity colour as it enters, so a gold pip is a reason to haul now.
- **Value:** fish value × a **trap value per zone** (Pond 5, River 4.5, Sea 8, Deep 3, Abyss 8; `TUNING.traps.value`),
  tuned in the sim so that a full trap line earns about 30–40% of a skilled player's active income (§9). No
  hook-quality bonus, no streak. **Rod gear (§7.3) applies** (v1.20 sim result: without it a trap line fell to 1–5% of
  active income by the Sea, because S and M fish are worth little next to the L and XL fish the rod chases and the rod's
  gear climbs to ×16). *Strong Line*, events, Haggler, Fresh Catch and the tree's value skills apply too.
- **What counts:** trap fish fill Fish Log marks (Caught, Rare+, Legendary+; Trophy needs the rod) and bank
  their Pearls. They do not count for orders, streak, catch-based feats or the Rare+ pity counter.
- **Haul reveal:** Common–Uncommon just pop and fly; a Rare+ fish flashes its rarity colour; an Epic+ fish
  shows its catch card (0.8 s, skippable) and the jingle of its rarity.
  **One click sells every fish inside** at once (the coins are credited at the click; skipping or cutting the
  reveal never loses a fish; no Keep prompt). A fish that is new to the Fish Log (species or mark) still gets its
  "NEW!" catch card, queued one after another when a haul has several (Winch and Clockwork Pots too), a "NEW" tag
  on its pop-out, and a "NEW!" line in the hover list while it waits in the trap.
- **Travel:** traps move with the player. Travelling hauls every trap with fish in it automatically (no Full
  Pot bonus) and leaves them soaking, empty, on the new board.
- **No set step (v1.21):** a trap is an auto-catcher. It fishes by itself from the moment it is owned (bought,
  Spare Pots, a new run) and is always out on the water at its spot. The player only checks (hover) and sells (click).
- **Time:** traps only fill while the game is open, **also in a background tab** (the game catches up by the real time
  that passed, up to 12 h, when the tab is shown again; the rod just idles). Nothing fills while it is closed.
- **Automation, step by step:** the *Winch* (shop, one-off, Sea) adds a "Haul all" button; the keystone
  *Clockwork Pots* (tree) hauls full traps by itself. Until then selling is a click, on purpose: it fills the rod's waits.

### 4.9 Controls

| Input | Action |
|---|---|
| Left click on water | Cast (Ready rod), ripple (near a Waiting bobber), hook (near a biting bobber), pull (a hooked fish) |
| Hover a trap spot | Shows what is inside: fish (rarity colour, name), count / capacity, time to the next fish |
| Left click on a trap spot, or keys 1–6 | Open a trap with fish in it and sell them (H: haul all, with the Winch) |
| Left click anywhere | Pull, in a reel fight |
| Mouse wheel over a panel | Scroll the panel |
| Tide Tree: mouse wheel | Zoom at the cursor |
| Tide Tree: right-button drag (or left drag on open water) | Look around the map |
| Click the tab bar | Open / close panels; a pause button in the corner opens settings |

**Optional keyboard shortcuts** (never required): **Space** hooks the bobber whose ring is
tightest, or else pulls the hooked fish whose ring is (one-hand play), **1–6** set or haul trap 1–6, **H** hauls all traps (with the Winch), **Esc** pauses.
The game is designed and tested mouse-only; touch input is not supported.

Click targets are generous: the lure radius counts anywhere within 1.5 m of the bobber, not only on the model.

---

## 5. Fish, rarity and the catch roll

### 5.1 The roll

On every hook the game rolls, in this order:

1. **Species:** from the zone's pool for that shadow's size class, by species weight.
2. **Rarity:** see §5.2. Perfect hooks roll twice and keep the better result.
3. **Size:** log-normal around the species' average weight (σ = 0.25). Sizes ≥ 1.8× the average are
   **Trophy** size (shown with a crown).
4. **Mutation:** only once mutations are unlocked (§7.7). Separate small chance per mutation type.

### 5.2 Rarity

Rarity is a quality tier over any species (a Common Bluegill and a Mythic Bluegill both exist), which
gives the Fish Log depth (§8.3).

| Tier | Colour | Base weight (of 1,000) | Value × | Notes |
|---|---|---|---|---|
| Common | White | 700 | 1 | |
| Uncommon | Green | 220 | 2.5 | |
| Rare | Blue | 60 | 6 | Reel fight in the Abyss |
| Epic | Purple | 17 | 15 | Reel fight |
| Legendary | Gold | 2.7 | 60 | Reel fight, slow-mo |
| Mythic | Pink | 0.3 | 300 | Reel fight, full-screen moment |

**Luck** (L, starts at 0) scales every non-Common weight by (1 + L)^tier, where tier = 1 for Uncommon
… 5 for Mythic. Luck therefore helps rare tiers much more than Uncommon:

| Luck | Rare chance | Legendary chance | Mythic chance |
|---|---|---|---|
| 0.0 | 6.0% | 0.27% | 0.03% |
| 0.5 | ~10.9% | ~1.1% | ~0.18% |
| 1.0 | ~15.3% | ~2.8% | ~0.6% |

(Approximate; normalised after scaling. The simulator owns the exact values.)

Luck sources: shadow size, bait, *Lucky Charm*, events, Tide Tree skills.

**Pity:** after 45 player catches without a Rare or better, the next one is a Rare (*Patience* lowers this to 38 / 30 / 22).

### 5.3 Value formula

```
value = speciesBase × rarityMult × sizeFactor × mutationMult × streakMult × playerValue × gearMult × globalMults
sizeFactor = (weight / speciesAvgWeight) ^ 1.5      (a trophy is worth ~2.4×)
```

Catches are **auto-sold** on landing (the coins fly from the fish to the counter). There is no
inventory to manage; the Aquarium (§7.8) is the only way to keep a fish.

### 5.4 Mutations (unlocked mid-run 1, §7.7)

| Mutation | Base chance | Effect |
|---|---|---|
| Golden | 1% | ×5 value, golden shimmer |
| Albino | 0.6% | ×3 value, counts as a separate Fish Log mark |
| Giant | 0.5% | Size ×3 (so value ×~5), comically large leap |
| **Cursed** | 0.4% | ×10 value, **but curses that rod for 10 s** (bite timers ×2, fish need 2 more pull). Gambler's choice: *Cursed Affinity* removes the downside. |

### 5.5 Junk

~3% of S-shadow catches in Pond and River are junk, rolled instead of a fish. Junk has its own Fish Log
page and its own jokes. Values are small, except the rare ones.

| Junk | Zone | Notes |
|---|---|---|
| Old Boot | Pond | Classic, 1 coin |
| Tin Can | Pond | 1 coin |
| Rubber Duck | Pond | Rare junk: 0.1% of junk rolls, 500 coins, feat |
| Message in a Bottle | River | Gives a random 60 s buff |
| Treasure Chest | Sea | Rare junk: 5 minutes of income |
| Whale's Barnacle | Sea | Only from a Whale Pass (§7.9) |

### 5.6 Fish roster

Generated from `src/data/species.ts`. *Weight* is how often a species comes up among the fish of its size in its zone
(1 = normal). Species differ in value, size and looks only: ideas from the first draft such as faster rings for a pike
or a fight from every octopus were never built, and the shared ring (§4.4) makes them less needed.

**Pond**

| # | Species | Shadow | Avg kg | Base coins | Weight | Notes |
|---|---|---|---|---|---|---|
| 1 | Mudminnow | S | 0.05 | 1 | 1.4 | The most common fish in the game |
| 2 | Bluegill Bub | S | 0.2 | 2 | 1 |  |
| 3 | Pond Perch | M | 0.4 | 2 | 1 |  |
| 4 | Lily Carp | M | 2 | 3 | 1 |  |
| 5 | Whiskered Catfish | L | 4 | 4 | 1.3 |  |
| 6 | Mirror Koi | L | 3 | 6 | 0.8 |  |
| 7 | Snapjaw Turtle | L | 6 | 8 | 0.5 | Not a fish; the Log calls it "close enough" |
| 8 | Pond King | XL | 12 | 15 | 1 | The pond's big one; catching it is a feat |

**River**

| # | Species | Shadow | Avg kg | Base coins | Weight | Notes |
|---|---|---|---|---|---|---|
| 9 | Silver Dace | S | 0.15 | 3 | 1.3 |  |
| 10 | Rainbow Trout | S | 0.9 | 5 | 1 |  |
| 11 | Brook Char | M | 1.2 | 8 | 1 |  |
| 12 | River Pike | M | 3 | 12 | 1 |  |
| 13 | Ribbon Eel | M | 1.5 | 14 | 0.8 |  |
| 14 | Leaping Salmon | L | 4 | 24 | 1 | Comes in schools during a Salmon Run |
| 15 | Longnose Gar | L | 5 | 30 | 0.8 |  |
| 16 | Old Sturgeon | XL | 40 | 120 | 1 |  |
| 17 | Golden Mahseer | XL | 25 | 180 | 0.6 |  |

**Sea**

| # | Species | Shadow | Avg kg | Base coins | Weight | Notes |
|---|---|---|---|---|---|---|
| 18 | Sardine | S | 0.1 | 30 | 1.4 | The most common Sea fish |
| 19 | Mackerel | S | 0.6 | 45 | 1 |  |
| 20 | Sea Bass | M | 2 | 75 | 1 |  |
| 21 | Flounder | M | 1.5 | 90 | 1 |  |
| 22 | Pufferfish | M | 0.8 | 120 | 0.8 |  |
| 23 | Octopus | L | 5 | 180 | 1 |  |
| 24 | Mahi-mahi | L | 9 | 220 | 1 |  |
| 25 | Swordfish | L | 60 | 330 | 0.7 |  |
| 26 | Bluefin Tuna | XL | 200 | 900 | 1 |  |
| 27 | Ocean Sunfish | XL | 1000 | 1,350 | 0.6 |  |

**Deep Sea**

| # | Species | Shadow | Avg kg | Base coins | Weight | Notes |
|---|---|---|---|---|---|---|
| 28 | Lanternfish | S | 0.05 | 85 | 0.4 | Its shadow glows: visible in the dark |
| 29 | Hatchetfish | S | 0.05 | 125 | 1 |  |
| 30 | Viperfish | M | 0.2 | 210 | 1 |  |
| 31 | Anglerfish | M | 3 | 310 | 1 |  |
| 32 | Gulper Eel | L | 2 | 460 | 1 |  |
| 33 | Frilled Shark | L | 9 | 630 | 1 |  |
| 34 | Coelacanth | L | 80 | 980 | 0.6 |  |
| 35 | Giant Squid | XL | 250 | 2,500 | 1 |  |
| 36 | Oarfish | XL | 200 | 3,400 | 0.7 | The longest catch in the game |

**Abyss**

| # | Species | Shadow | Avg kg | Base coins | Weight | Notes |
|---|---|---|---|---|---|---|
| 37 | Glass Squid | S | 0.5 | 120 | 1 |  |
| 38 | Abyssal Jelly | S | 0.4 | 170 | 1 |  |
| 39 | Ghost Shark | M | 15 | 340 | 1 |  |
| 40 | Bone-Eater | M | 1 | 450 | 1 |  |
| 41 | Void Ray | L | 120 | 1,000 | 1 |  |
| 42 | Star-Eater | XL | 300 | 3,400 | 1 |  |

**Boss:** The Deepmaw, the final catch (§6.6).

Total: 42 species, the boss and 6 junk items.

---

## 6. Zones

Each zone is a full scene change: new water colour, set dressing, music, species and **one gimmick**
that changes how the core loop plays. Travelling is a coin purchase (the boat) during a run.

| Zone | Travel cost (run 1) | Gimmick | Mood |
|---|---|---|---|
| Pond | Start | None (teaches the loop) | Sunny backyard, lily pads, reeds, frogs |
| River | 5,000 | **Current** | Autumn gorge: a waterfall, red maples, a water mill and white water, from a log raft |
| Sea | 1.5M | **Waves and gulls** | A palm lagoon from a small boat, midday |
| Deep Sea | 50M + tree node *Diving Bell* | **Darkness** | A frozen fjord at night: you fish off the ice by lantern light, under an aurora |
| Abyss | 800M + tree node *Pressure Hull* | **Pressure and the boss** | A drowned temple: a stone terrace among columns and glowing crystals |

Previous zones stay available (a zone selector appears after the first travel) for Fish Log hunting.

### 6.1 Pond

Tutorial zone. The first 30 seconds teach the whole loop one step at a time, each step closed by
doing it (no text walls): *Click the water* → *Click near the bobber* → *Click when the ring turns gold*
(the first bite runs in slow motion) → *Click on gold to pull it in*. Everything else is taught later,
the first time it appears (§10.5).

### 6.1b Flotsam (Pond and River)

A wooden crate floats across the Pond (from either side) or down the River with the current, every
40–70 s from 45 s into a run (`TUNING.flotsam`). It bobs, leaves a wake and blinks a glint so it is
easy to spot. Clicking within 1.3 m of it opens it instead of casting: 50% coins worth 10 s of income
(at least 10), 50% a random drop buff (§7.9 buff table) for 20 s. It is the Pond and River's version
of the Sea's gulls: one more thing worth a click, never something to wait for.

### 6.2 River — Current

- The bobber drifts downstream at 0.6 m/s while Waiting; shadows swim upstream in lanes.
- Casting **upstream of a shadow** lets the current carry the bobber into it (faster commit, +10% luck
  "natural presentation" bonus). Lead your target.
- **Salmon Run** event (§7.9) is native to the River.

### 6.3 Sea — Waves and gulls

- The bobber rides the waves; bites announce themselves, so nothing here asks for sharp eyes.
- **Gulls** fly across every 20–40 s. Clicking a gull makes it drop a pouch: 20 s of income or a
  random 30 s buff. An optional active target during waits.
- The Aquarium unlocks here (§7.8).

### 6.4 Deep Sea — Darkness

- Fish shadows are invisible outside the **lantern cone** (a circle around the angler's lamp that upgrades widen).
- **Sonar ping** (active ability, 20 s cooldown): reveals every shadow on screen for 3 s, including
  the glow of lucky ones if the tree's *Sharp Eye* is owned.
- Anglerfish show fake bobber lights; touching one halves the streak.

### 6.5 Abyss — Pressure

- Every Rare+ catch has a reel fight (not only Epic+), and reel fights here have **line tension
  memory**: tension builds across consecutive fights unless the player waits 3 s between them.
- The **Deepmaw**'s shadow passes across the screen every few minutes as a teaser before it can be caught.

### 6.6 The Deepmaw (ending)

- Requirements: the Abyss, the *Titan Line* (an Abyss shop item) and the tree keystone *Leviathan Hook*.
- Cast at the Deepmaw shadow when it surfaces → a **three-phase reel fight** (~30 s total):
  1. *The Pull:* one long tug of war on the ring (48 pull against a slow 2% drag).
  2. *The Dive:* the beast drags at your trap lines; 4 bobbers surface on trap spots (owned or not), and you tap each one back up, one after another (5 taps each, 3.5 s each).
  3. *The Surface:* 8 surges, 4 taps each, with 2.4 s shrinking to 1.6 s; 7 pull wins. Finishing a target with
     half its time left is a Perfect and counts 1.5.
- Failing a phase sends you back to phase 1 with nothing lost except time.
- Landing it plays the ending (the Deepmaw rises, the camera pulls up through all five zones), credits
  roll, and **Endless** mode unlocks: all zones get a "Tidal" variant with ×10 values and Mythic-tier
  extras for Log completionists.

---

## 7. In-run progression

Everything in this section is **bought with coins and reset by prestige**.

### 7.1 The shop

The shop panel lists upgrades; a new upgrade only appears once the player has at least 50% of its
cost (so the list grows over time and each appearance is a small reveal). What counts is coins *earned* this run, not held.

| Upgrade | Effect per level | Base cost | Cost growth | Max | Appears (casual, run 1) |
|---|---|---|---|---|---|
| Strong Line | +20% catch value (additive); ×2 bonus at every 25th level | 15 | ×1.3 | ∞ | 0:10 |
| Bite Time | Bite timers ×0.93 (shown on the countdown arc) | 25 | ×1.65 | 10 | 0:20 |
| Reel Strength | Fish need 1 less pull to land (8 → 5; 3 after a Perfect at max) | 45 | ×3.2 | 3 | 0:35 |
| Chum Bucket | Ripples remove +0.05 s more | 40 | ×1.7 | 10 | 0:35 |
| Sharp Hook | Perfect window +0.01 s (0.18 → 0.26 s at max) | 60 | ×1.75 | 8 | 0:55 |
| Wide Ripple | Lure radius +10% | 90 | ×1.9 | 5 | 0:55 |
| Long Cast | Cast range +15% (reach L/XL shadows sooner) | 300 | ×2.6 | 4 | 1:55 |
| Lucky Charm | Luck +0.03 | 250 | ×1.6 | 10 | 1:50 |
| Streak Cap | Streak cap +0.25 | 1,500 | ×3.5 | 6 | 4:50 |
| Brighter Lantern | Lantern light +20% wider | 60M | ×2 | 5 | Deep Sea |
| Pressure Reel | Abyss line tension builds 10% slower | 250M | ×1.5 | 5 | Abyss |
| The Almanac | Unlocks mutations (one-off) | 15,000 | — | 1 | River |

### 7.2 Bait (tier unlocks; the best owned is equipped automatically, players can swap)

| Bait | Cost | Luck | Bite time | Also | Zone |
|---|---|---|---|---|---|
| Worm | Free | — | — | — | Pond |
| Cricket | 600 | +0.10 | — | M shadows +30% | Pond |
| Spinner | 8,000 | +0.20 | −10% | — | Pond |
| Glow Jig | 60,000 | +0.30 | −10% | Rare+ weights ×1.5 | River |
| Live Shrimp | 500,000 | +0.40 | −10% | L/XL shadows +30% | Sea |
| Squid Strip | 200M | +0.55 | −15% | — | Deep Sea |
| Abyss Lure | 30B | +0.75 | −15% | The Deepmaw passes twice as often | Abyss |

### 7.3 Rod gear (value multiplier tiers)

| Rod | Cost | Value × | Zone |
|---|---|---|---|
| Bamboo Rod | Start | ×1 | Pond |
| Fiberglass Rod | 3,000 | ×2 | Pond |
| Carbon Rod | 150,000 | ×4 | River |
| Deep-Sea Rig | 20M | ×8 | Sea |
| Titan Line | 6B | ×16, required for the Deepmaw | Abyss |

### 7.4 Traps (buy and upgrade)

Trap slots are bought in the **Gear** tab; trap upgrades are in the **Shop**, appearing once Trap #1 is owned.
How traps play: §4.8.

| Trap | Cost | Typical reveal (run 1) |
|---|---|---|
| Trap #1 | 600 | ~5:00 (the first "second thing to click") |
| Trap #2 | 5,000 | ~10:00 |
| Trap #3 | 50,000 | River, ~28:00 |
| Trap #4 | 2M | Sea / run 2 |
| Trap #5 | 150M | Deep Sea |
| Trap #6 | 8B | Abyss |

| Upgrade | Effect per level | Base cost | Cost growth | Max | Appears |
|---|---|---|---|---|---|
| Soak Time | Trap catch time ×0.92 (15 s → ~6.5 s at max) | 150 | ×1.9 | 10 | Trap #1 owned |
| Bigger Pots | Trap capacity +1 (3 → 11) | 300 | ×2.2 | 8 | Trap #1 owned |
| Scented Pots | Trap luck +0.05 | 2,000 | ×1.8 | 8 | Trap #2 owned |
| Winch | "Haul all" button over the trap row (one-off) | 5M | — | 1 | Sea |

All trap prices go through *Sponsor Deal* like rods and baits.

Trap value by zone (v1.20 sim; the multiplier on a trap fish's value, rod gear included, before Fresh Catch):

| Zone | Pond | River | Sea | Deep Sea | Abyss |
|---|---|---|---|---|---|
| Trap value | ×5 | ×4.5 | ×8 | ×3 | ×8 |

A flat ×0.4 (the first v1.20 guess) left a full line at 0–5% of skilled income in every zone and a casual run-1 Sea at
about 63 min; the bot needs these per-zone values because the small fish a trap catches fall further behind the rod's
catch from zone to zone. Soak Time, Bigger Pots, Scented Pots and the one-offs are unchanged.

### 7.5 The Net (active ability, River)

- Bought for 20,000 in the River. Cooldown 45 s (*Quick Net* down to 22.5 s).
- Click-drag a circle (radius up to 3 m) on the water: every S shadow inside is caught at once, with
  luck −0.2. In the Sea, sardine schools make it shine.
- Netted fish do not add streak but do not break it.

### 7.6 Crew (removed in v1.20)

The Nephew, Old Salt and the Diver were removed: traps (§4.8, §7.4) are the idle layer now. Crew earned only
1–10% of a skilled player (v1.6), and a rod run by a bot took the one thing worth clicking away from the
player. Traps give back a small, rewarding job instead (sell what they caught); their capacity caps what they hold.

### 7.7 Mutations

Unlocked by the *Almanac* (River) in run 1, from the start of a run via the tree later. See §5.4.

### 7.8 Aquarium (Sea, idle layer)

- Unlocked in the Sea for 1M. Slots: 3 (up to 9 with *Bigger Tank*).
- When a Rare+ fish lands, a "Keep it?" button shows for 3 s. A kept fish is not sold; it sits in the
  aquarium and earns **1% of its value per second** forever (in this run).
- **Set bonuses:** 3 fish of the same zone → +10% value in that zone; 3 of the same rarity → luck +0.05.
- The aquarium is a visible tank on the dock with tiny rarity-coloured fish swimming in it.

### 7.9 Events

A random event every 4–6 minutes (up to 45% sooner with *Storm Chaser*), lasting 18–25 s, announced by a banner and a music change.

| Event | Zones | Effect |
|---|---|---|
| Feeding Frenzy | All | Shadows ×3, bite times −30% |
| Golden Hour | All (after mutations) | Golden chance ×10 |
| Rainstorm | Pond, River | Bite times −50% |
| Market Day | Pond, River, Sea | Catch value ×2 |
| Dead Calm | Pond, River, Sea | The bite ring breathes 50% slower, luck +0.2: a window for Perfects |
| Starfall | Deep, Abyss (after mutations) | Luck +0.4, Golden chance ×5 |
| Great Migration | Sea, Deep, Abyss | Shadows ×2, bite times −25%, catch value ×1.25 |
| Salmon Run | River | A school of L salmon swims upstream; each Perfect is +1 streak more |
| Whale Pass | Sea | An XL whale shadow: hooking its "barnacle" spot gives a huge coin shower |
| Bloom | Deep, Abyss | Darkness lifts for the event |
| Squall | Sea | Rain and whitecaps; catches ×1.5, every fish takes one more pull |
| Bait Ball | Sea | Sardines swarm: shadows ×4, bites −40%, luck +0.2 |
| Moonrise | Deep | The lantern reaches twice as far; luck +0.3 |
| Trench Quake | Abyss | Tremors shake the temple; luck +0.5, catches ×1.5 |

Rainstorm and Squall show falling rain, raindrop rings on the water and dimmed light.

### 7.10 Run 1 reveal schedule

Measured in the sim (median; m:ss). "Opens" = the tab or item first shows. Times up to the Fish Log are v1.10 (10 seeds); Trap #1, the River, the Net, the Almanac and the Sea are v1.20 (4 seeds; v1.21 removed Spring Latch and did not re-measure).

| Reveal | Casual | Skilled |
|---|---|---|
| Pond, one rod, worm; coached first catch (§10.5) | 0:00 | 0:00 |
| Shop opens (Strong Line) | 0:10 | 0:05 |
| First Rare | 0:40 | 0:20 |
| Bait opens (Cricket) | 2:35 | 1:10 |
| Gear opens (Trap #1 in sight) | 2:55 | 1:25 |
| Orders board (40 catches) | 3:10 | 2:25 |
| First Epic, so the first fight | 3:50 | 2:40 |
| Fish Log opens (6 species) | 7:55 | 1:30 |
| **Trap #1** (the first "second thing to click") | 5:25 | 2:10 |
| Travel opens | 9:40 | 3:50 |
| First event (always Feeding Frenzy) | 11:00 | 11:00 |
| First Legendary | 12:05 | 3:55 |
| Fiberglass Rod | 13:40 | 5:55 |
| **The River**; Net and Almanac come into view | 22:40 | 9:15 |
| Almanac → mutations | 24:20 | 10:05 |
| Net | 25:25 | 10:55 |
| **The Sea**: gulls, Aquarium, and Return to the Sea becomes available | 36:50 | 16:20 |

The first three minutes are dense: seven shop upgrades appear in the first two. The tips (§10.5) are spaced so they do
not add to that.

### 7.11 Orders board

A fishmonger's request always sits in the top-right card once run 1 has 40 player catches (from the
start in later runs), so there is always a short goal on top of the run's big one. Kinds: catch N
fish here (12–20), catch N Rare+ (2–4) or one Epic+, catch a named species from the common half of
the zone (1–3), hook N Perfects (5–9), hook Perfects in a row (3–5). Only the player's own
catches count. The reward is sized by effort: 25% of what the needed catches are typically worth
(average of the last 30 player catches; Rare+ counts as 6 catches each, Epic+ as 25, a Perfect as 2,
each Perfect in a row as 3.5). It does not count toward income/s, so rewards never compound. Every 5th
order in a run also banks 1 Pearl. Travelling replaces the order; the player can swap it for a new
one every 30 s. Numbers in `src/data/orders.ts`.

---

## 8. Prestige: "Return to the Sea"

### 8.1 What it is

The player releases their whole catch back to the sea. In return they gain **Pearls**, the permanent
currency, spent on the **Tide Tree** (skill tree). The tree is **completely hidden until the first
prestige** — the first time the player opens it is a big reveal.

**Unlock:** the first time the player reaches the Sea (about 33 min for a casual player, 15 for a skilled one). The button sits on the dock as a
glowing conch shell with a live preview: "Return to the Sea: +37 Pearls".

### 8.2 What resets and what stays

| Resets | Stays |
|---|---|
| Coins, shop upgrades, bait, rod gear, traps and trap upgrades | Pearls and the Tide Tree |
| Zone progress (back to the Pond) | **Fish Log** (all marks), feats, records |
| Net, Aquarium, Almanac | Settings, statistics, cosmetics |

### 8.3 Where Pearls come from: deeds, not just money

Pearls reward *doing specific things*, so collecting and pushing luck are always worth it.

**A. Fish Log marks (one-time each, ever).** Every species has four marks:

| Mark | How | Pearls |
|---|---|---|
| ● Caught | Catch it at all | 1 |
| ◆ Rare+ | Catch it at Rare or above | 1 |
| ★ Legendary+ | Catch it at Legendary or above | 2 |
| ♛ Trophy | Catch a Trophy-size one (≥ 1.8× avg) | 1 |

42 species × 5 = 210 Pearls in total, plus junk (1 each) and mutation marks (Albino etc., 1 each).

Pearls from marks are **banked at the moment of the catch** and paid out at the next prestige (the
counter shows "+N banked"). This makes a lucky Legendary mid-run feel like money in the bank.

**B. Feats (one-time bounties).** 43 feats, 2–15 Pearls each. Examples:

| Feat | Pearls |
|---|---|
| Hit a 5 streak / 15 / 30 | 2 / 4 / 8 |
| 10 Perfects in a row / 25 | 4 / 8 |
| Catch a Pond King | 3 |
| Catch 3 Epic+ within 60 s | 5 |
| Catch a Cursed fish and grow the streak during the curse | 5 |
| Haul 4 full traps within 5 s (*Full House*) | 6 |
| Net 10+ fish in one throw | 3 |
| Fish up the Rubber Duck | 5 |
| Reach the Sea in under 15 min | 8 |
| Fill a Tide Tree skill with 3 or more ranks | 3 |
| Own 50 skill ranks on the Tide Tree | 8 |
| Land the Deepmaw | 15 |

**C. Run earnings (repeatable).** `raw = 5.5 × (runCoins / 1,000,000) ^ 0.36`; anything above 50 counts at 10%.
1M → 5, 100M → 28, 10B → 60. Ordinary runs pay well; one huge run cannot pay for the whole tree (v1.6). Endless skips
the 50 limit. This guarantees every prestige pays something even with no new marks.
*Pearl Eye* raises this part by up to 35%, after the limit.

**First prestige:** ~165–250 Pearls in the sim, enough for
**11–18 ranks** on the first visit (§8.4). That is the "significantly better at the 2nd
prestige" moment.

### 8.4 The Tide Tree

A map of **58 skills with 146 ranks** around the Sea's Blessing: four branches and a column of **gates** that
unlock zones. A skill opens when a neighbour it hangs from is owned (some need that neighbour at rank 2 or 3).
Costs grow outward. Source of truth: `src/data/tree.ts`; the tables give the
Pearls a player pays, which is twice the number in that file (`TREE_COST_SCALE`).

**Ranks (v1.5).** Most skills fill in 2–5 steps (0/3 → 1/3 → 2/3 → 3/3). The table gives the *total* at each
rank, and the last step is usually the biggest, so finishing a skill feels better than sampling it. One-rank
skills are the ones that switch something on. Tide Mastery (10 ranks) behind the Leviathan Hook is the Pearl
sink for Endless.

**Gates ask for ranks, not savings (v1.6).** The late gates need a number of owned ranks (6 / 26 / 64) and a modest
price. A high price alone was tested and rejected: players saved for three visits in a row and bought nothing.

**The map (v1.5).** The tree is bigger than the window and deliberately sparse. Scroll zooms in whole steps
(1–5 screen pixels per art pixel, so pixels stay square), centred on the cursor. Dragging looks around: the
right button from anywhere, the left from open water. Buttons: − / Centre / +, and each branch in the colour
key jumps to that branch. A visit after Return to the Sea starts at the root; from the tab the view is where
it was left. All the way out, price tags give way to a corner square (gold = some ranks, green = full).

**Look.** The same pixel world as the board: pack sea that deepens in flat steps, the pink blossom tree on a root
island, an islet under every gate and keystone, wooded isles at the rim, animated ripples. Each skill is a
bevelled badge in its branch colour with a pack item sprite, its rank and the price of the next rank below.
Gates are round, keystones larger with a gold rim. Bought skills are joined by plank bridges, open ones by pale
stepping stones, the rest by sunken stones. States: full = gold rim and green tag; buyable = blinking white
outline and gold price; too dear = muted with a red price; locked = slate grey. The hover box lists every rank
with its total and price, the next one highlighted. Frames are the wood theme (§10.4).

**Centre**

| Skill | Ranks | Cost per rank | Total effect at each rank | Requires |
|---|---|---|---|---|
| Sea's Blessing | 1 | 0 | Start every run with 100 coins and the Cricket bait | — |

**Angler (red) — active play**

| Skill | Ranks | Cost per rank | Total effect at each rank | Requires |
|---|---|---|---|---|
| Steady Hands | 3 | 4/8/16 | A reeling pull can count twice: 15% / 30% / 50% chance | Sea's Blessing |
| Long Arm | 3 | 6/12/24 | Cast further: +10% / +20% / +35% | Steady Hands |
| Quick Wrist | 3 | 8/16/32 | Each ripple cuts more bite time: +0.10 s / +0.15 s / +0.25 s | Steady Hands |
| Eagle Eye | 3 | 6/16/32 | Wider Perfect window: +10% / +20% / +35% | Steady Hands |
| Tandem Reel | 1 | 12 | Reeling one fish also reels in your other hooked fish | Eagle Eye |
| Iron Grip | 3 | 12/24/40 | Each pull is stronger in big-fish fights: +20% / +45% / +80% | Tandem Reel |
| Showtime | 3 | 12/24/44 | Perfect catches are worth more: +15% / +30% / +50% | Eagle Eye 2 |
| Double Hook | 3 | 20/36/60 | Perfects can land a second fish: 20% chance / 30% chance / 45% chance | Eagle Eye 2 |
| **Chain Reaction** (keystone) | 1 | 60 | A Perfect drops one extra fish into every soaking trap with room | Double Hook |
| Hot Streak | 3 | 8/16/32 | Higher streak multiplier cap: +0.5 / +1.0 / +1.5 | Steady Hands 2 |
| Momentum | 3 | 8/16/28 | Hooks off the gold that a streak forgives: 1 / 2 / 3 | Hot Streak |
| Second Wind | 3 | 12/24/40 | When a streak ends, the next one starts with part of it: 25% / 40% / 60% | Hot Streak |
| **Fever** (keystone) | 1 | 40 | At streak 8 (or above, once the cooldown is over), enter an 8 s Fever: instant bites, every hook Perfect. 60 s cooldown | Hot Streak 2 |
| Fever Pitch | 3 | 24/36/56 | Fever lasts longer: +2 s / +4 s / +7 s | Fever |

**Merchant (gold) — economy**

| Skill | Ranks | Cost per rank | Total effect at each rank | Requires |
|---|---|---|---|---|
| Haggler | 5 | 2/4/8/16/32 | Every catch is worth more: +25% / +50% / +75% / +100% / +130% | Sea's Blessing |
| Head Start | 3 | 6/16/40 | Start each run with coins: 1K coins / 20K coins / 1M coins | Haggler |
| Spare Pots | 1 | 10 | Start every run with Traps #1 and #2 | Head Start |
| Skip the Pond | 1 | 30 | Start runs in the River with its travel paid | Head Start 2 |
| **Sea Legs** (keystone) | 1 | 80 | Start runs in the Sea | Skip the Pond |
| Regular Customers | 3 | 8/16/28 | Orders pay more: +30% / +65% / +120% | Head Start |
| Bulk Deals | 3 | 16/32/56 | Shop upgrades grow in price more slowly: growth −0.03 / growth −0.04 / growth −0.05 | Haggler 2 |
| Sponsor Deal | 3 | 12/24/40 | Rods, baits and traps cost less: −10% / −20% / −35% | Bulk Deals |
| Pawn Shop | 2 | 24/40 | Junk is worth a lot more: ×20 / ×60 | Haggler 3 |
| Beachcomber | 3 | 8/16/28 | Crates and gull pouches hold more coins: +50% / +100% / +200% | Pawn Shop |
| Gourmet Market | 3 | 16/32/56 | Rare and better fish are worth more: +15% / +30% / +50% | Pawn Shop |
| Pearl Eye | 3 | 20/36/60 | A run's coins turn into more Pearls: +10% / +20% / +35% | Gourmet Market |

**Naturalist (green) — luck and collection**

| Skill | Ranks | Cost per rank | Total effect at each rank | Requires |
|---|---|---|---|---|
| Lucky | 5 | 4/8/16/24/40 | More luck on every roll: +0.10 / +0.20 / +0.30 / +0.40 / +0.55 | Sea's Blessing |
| Almanac Memory | 1 | 8 | Mutations are unlocked from the start of every run | Lucky |
| Golden Touch | 3 | 20/36/60 | Golden fish are more common: ×2 / ×3 / ×4 | Almanac Memory |
| Strange Waters | 3 | 16/28/48 | Albino, Giant and Cursed fish are more common: +25% / +50% / +100% | Almanac Memory |
| **Cursed Affinity** (keystone) | 1 | 50 | Cursed fish lose their downside | Golden Touch or Strange Waters |
| Big Game | 3 | 16/28/48 | L and XL shadows are more common: +50% / +80% / +120% | Lucky 2 |
| Heavyweights | 3 | 10/20/36 | Every fish is heavier, so worth more and more often a trophy: +4% / +8% / +14% | Big Game |
| Storm Chaser | 3 | 12/24/40 | Less waiting between events: −15% / −30% / −45% | Big Game |
| Sharp Eye | 3 | 12/24/40 | Some lucky shadows glow before you cast (+0.5 luck when hooked): 12% glow / 18% glow / 26% glow | Lucky 2 |
| Second Opinion | 1 | 24 | Perfects roll three times and keep the best | Sharp Eye |
| Patience | 3 | 10/20/32 | A Rare is certain after a dry spell of catches (normally 45): 38 catches / 30 catches / 22 catches | Second Opinion |
| **Collector** (keystone) | 1 | 60 | Every finished Log page (a zone, all marks) gives luck +0.1 | Second Opinion |

**Trapper (blue) — traps and idle** (v1.20; was Crew)

| Skill | Ranks | Cost per rank | Total effect at each rank | Requires |
|---|---|---|---|---|
| Trapper's Knot | 1 | 8 | Traps fill 20% faster | Sea's Blessing |
| Deep Pots | 3 | 12/24/40 | Traps hold more: +1 / +2 / +4 | Trapper's Knot |
| Fresh Catch | 3 | 12/24/40 | Trap fish are worth more: +20% / +40% / +70% | Deep Pots |
| Lucky Pots | 3 | 12/24/40 | Traps fish with more luck: +0.10 / +0.20 / +0.35 | Fresh Catch |
| Net Memory | 1 | 10 | Start every run with the Net | Trapper's Knot |
| Quick Net | 3 | 10/20/36 | The Net is ready again sooner: −15% / −30% / −50% | Net Memory |
| Bigger Tank | 3 | 8/16/32 | More aquarium slots: +2 slots / +4 slots / +6 slots | Deep Pots |
| Polished Glass | 3 | 12/24/40 | Aquarium fish earn more: +50% / +100% / +200% | Bigger Tank |
| Kept Fish | 2 | 20/36 | Keep aquarium fish through prestige: 3 fish / 5 fish | Bigger Tank 2 |
| Quiet Waters (was Overnight Soak) | 1 | 16 | Traps fill 25% faster | Deep Pots 2 |
| **Clockwork Pots** (keystone) | 1 | 50 | A full trap hauls itself (with the Full Pot bonus) and keeps fishing | Quiet Waters |

The seven reworked skills keep their map cells (Spare Pots takes Second Rod's; Trapper's Knot, Deep Pots, Fresh
Catch, Lucky Pots, Quiet Waters and Clockwork Pots take Early Hire's, Trained Crew's, Overtime's, Lucky Hats',
Night Shift's and Ripple Drone's). Ranks owned in the old skills are refunded as Pearls on load (save v4).

**Gates (purple) and deep-water skills**

| Skill | Ranks | Cost per rank | Total effect at each rank | Requires |
|---|---|---|---|---|
| Diving Bell | 1 | 30 | The Deep Sea can be travelled to | any 6 ranks |
| Night Eyes | 3 | 12/24/40 | The lantern reaches further in the Deep Sea: +20% / +40% / +70% | Diving Bell |
| Long Echo | 3 | 12/24/40 | Sonar is ready again sooner: −20% / −35% / −50% | Diving Bell |
| Pressure Hull | 1 | 90 | The Abyss can be travelled to | Diving Bell + any 26 ranks |
| Calm Nerves | 3 | 16/32/56 | Line tension builds more slowly in the Abyss: −15% / −30% / −50% | Pressure Hull |
| Siren Song | 2 | 20/40 | Less waiting between Deepmaw sightings: −20% / −40% | Pressure Hull |
| Leviathan Hook | 1 | 120 | The Deepmaw can be fought | Pressure Hull + any 64 ranks |
| **Tide Mastery** (keystone) | 10 | 40/50/60/70/80/100/120/140/170/200 | The sea itself pays you: every catch is worth more: +20% / +40% / +60% / +80% / +100% / +125% / +150% / +180% / +220% / +300% | Leviathan Hook |

Respec: free at any time on the Tree screen before the run's first cast; costs 10 Pearls afterwards.
Encourages build experimentation (an active Angler run vs a Trapper run).

### 8.5 Run structure across the game

Measured with `tools/sim/campaign.ts` at v1.20 (4 seeds per profile, `--runs 14`). Times are when the run reaches its
furthest zone; a run then goes on for about 4 minutes or more. (v1.9 figures, without traps: casual 4.3–5.0 h,
skilled 2.6–3.0 h.)

| Run | Casual | Skilled | Pearls at end | Feel |
|---|---|---|---|---|
| 1 | Sea, 24–37 min | Sea, 10–18 min | 165–250 | Learning, discovery |
| 2 | Deep Sea, 17–25 min | Deep Sea, 6–12 min | 100–140 | "I'm so strong now" |
| 3 | Deep Sea, 11–19 min | Deep Sea, 4–8 min | 65–110 | Darkness and sonar |
| 4 | Abyss in half the seeds, 18–29 min | Abyss, 8–14 min | 60–125 | Pressure; first keystones |
| 5–7 | Abyss, 13–29 min | Abyss, 5–14 min | 65–135 | The build defines the run |
| 8 and on | Abyss, 1–22 min | Abyss, 1–9 min | 55–165 | Skip the early zones, save for the Hook |
| The Deepmaw | Run 14–15 | Run 11–13 | — | The ending: a 2–15 min victory lap |

Target to the ending: **2.5–3.5 hours** for a skilled player, 4–5 for a casual one. Measured at v1.9 (no traps,
24 seeds): casual 4.3–5.0 h and skilled 2.6–3.0 h. A visit to the Tree buys 11–18 ranks after run 1, 7–14 after run 2 and usually 2–8
later on. Two visits are thin: after run 3, and the last one or two while saving for the Leviathan Hook (open: §15).

**Measured at v1.20 (traps on the v1.8–1.9 breathing ring and pull; 4 seeds per profile, `tools/sim/campaign.ts --runs 14`;
the per-run rows above are the v1.9 figures without traps):** skilled **3.14–3.22 h**, 12–13 runs (on target); casual
**5.12–5.77 h**, 13–14 runs (**over target**: 3 of 4 seeds reached the Deepmaw within 14 runs). The same four seeds on
`main` without traps (rods 2–4 and crew): skilled 2.67–3.02 h, casual about 4.6–4.9 h (one seed with no ending in 14 runs). So the one-rod game
is slower than the four-rod one by about 0.4 h (skilled) and 0.5–0.9 h (casual). Raising every trap value by 40% moved a casual
seed from 5.77 h to 5.25 h and left the other three without an ending in 14 runs, so trap value is not the lever; the one rod's own
throughput on the ring is (§15). Run 1 reaches the River at 8–10 min (skilled) and 21–25 min (casual) and the Sea at 15–21 and 33–41 min. Run 2 reaches the River in ≤ 40%
of run 1's time in 2 of 4 skilled and 3 of 4 casual seeds. The longest no-purchase gap in run 1 is 14–31 s (skilled) and
36–75 s (casual); the worst gap anywhere is 121 s (a skilled run 8). Trap #1 is bought at 0:40–2:37 (skilled bot) and 4:51–5:52
(casual bot). Trap income as a share of all income, averaged over runs: 23–33% (skilled), 38–45% (casual). The
earlier v1.20 pass on the v1.6 hook (6 seeds per profile) had skilled 2.62–2.91 h and casual 4.55–4.94 h, with the Sea
trap value 15 → 8 keeping the casual bot's Sea trap share near 67% of its rod income and a trap-caught chest no longer
taking the trap value on top of its 300 s of income. A trap-only player (the `idle` profile: it fishes with the rod only
until Trap #1, then only sets and hauls) had 7.8 K coins at 45 min against 5.4 M (casual) and 3.0 B (skilled) in that pass:
traps are a second loop, not an idle game. Visits to the Tree buy several ranks nearly every time. A second
prestige layer (e.g. "Tides" resetting Pearls for a meta currency) is **out of scope** unless playtests
show the game ends too soon.

---

## 9. Pacing targets (the economy simulator checks these)

| Metric | Target | Measured (casual / skilled, v1.9–1.10; ending and traps v1.20) |
|---|---|---|
| First catch | ≤ 5 s from load | 4.6 s / 3.4 s |
| First purchase | ≤ 20 s | 24 s / 12 s: casual just over |
| Longest gap with no affordable purchase (run 1) | ≤ 120 s; flag if > 180 s | 75 s / 31 s at worst (v1.20) |
| Gap between reveals (run 1) | 3–10 min | ≤ 6 min (§7.10) |
| Run 1 to Sea / prestige unlock | 45 min (±10) | 33–41 min / 15–21 min (v1.20; run 1 is slower with one rod, so casual is back near the aim) |
| Run 2 time to reach the River | ≤ 40% of run 1's | Met in 3 of 4 casual / 2 of 4 skilled seeds (v1.20) |
| Active vs trap-only income | Active (skilled) ≥ 2.5× trap-only at equal progress; a full trap line, hauled on time, earns 30–40% of skilled active income | Trap share of all income 23–33% (skilled), 38–45% (casual), v1.20 (§8.5) |
| Trap #1 | Bought by ~5:00 in run 1; first haul within 60 s of buying it | 5:25 / 2:10 median (casual a little late) |
| Perfect rate | — | ~50% / ~85%, from an assumed aim error of 0.1 s / 0.05 s: check against real play |
| Flawless rate | — | ~10% / ~65% of catches, same assumption |
| Time between Rare+ catches (run 1, active) | ~20–40 s early, ~10 s late | Not measured since v1.6 |
| First Legendary | Run 1 | 12 min / 4 min (v1.10, before traps) |
| First Mythic | Run 1 or 2 | 27 min / 15 min (v1.10, before traps) |
| Ending | 4–5 h casual, 2.5–3.5 h skilled | 5.1–5.8 h / 3.1–3.2 h (v1.20; casual over, see §8.5) |

Simulator profiles: `casual`, `skilled`, `idle` (`tools/sim/bot.ts`; see the `economy-sim` agent). `idle` only sets and
hauls traps once it owns one; `casual` hauls a full trap after 3–15 s, `skilled` within 1–3 s.

---

## 10. UI, UX and feedback

### 10.1 Screen layout (16:9, 1920×1080 reference; must work at 1280×720)

```
┌───────────────────────────────────────────────────────────────┐
│ 🪙 12.4K  (+380/s)          [event banner]       🫧 +37 Pearls │
│                                                               │
│ S                                                             │
│ T        ~ ~ ~   water, shadows, bobbers   ~ ~ ~              │
│ R                                                             │
│ E                                                             │
│ A                                                             │
│ K   ◍ trap      [dock / boat, rod, cooler]       trap ◍       │
│ [Shop] [Bait] [Gear] [Log] [Travel] [Tree]                    │
└───────────────────────────────────────────────────────────────┘
```

- Panels slide in from the right and cover at most 35% of the width; **the game never pauses** while
  a panel is open, and the water stays clickable on the visible part.
- New tabs and items pulse once when they unlock, then go quiet.
- Prices you can afford are bright; prices within 50% are dim; the rest are hidden.
- Number formatting: 999 → 1.00K → 1.00M → B → T → Qa → Qi. Never scientific notation.

### 10.2 Juice checklist (every item is required from Phase 1)

- Cast: line arc, whoosh, plop, splash ring.
- Ripple: a ring on the water, a "bloop" whose pitch rises with consecutive ripples.
- Bite ring: a smooth breath, a tick at each tight point, gold while Perfect, red on the last breath.
- Hooked: the bobber goes under, "Hooked!"; a white flash and chime on a Perfect.
- Hook: line snap-taut, a short screen shake on a Perfect.
- Pull: a splash, a rising bloop and a pulse on the pips; a gold pull adds a chime, a flash and a small shake.
- Fish leap: the fish sprite arcs out of the water to the dock, dripping (§11.2).
- Coins: a value pop at the catch point, coins arcing into the counter, the counter rolling up (not jumping).
- Streak: the meter fills, the number punches on each increment, tier-up flourishes.
- Fish that gets away: a sad "plip", no harsh red screen.

### 10.2b Panels

- Fish Log cards and catch cards show a **portrait** of the fish, drawn from its pixel sprite
  (`fishPortrait` in `src/r2d/fishart.ts`); undiscovered entries show its black silhouette. Log marks are labelled
  chips (Caught, Rare+, Legend+, Trophy, Albino).
- Every shop, bait and gear row has an **icon badge** (`src/ui/icons.ts`).

### 10.3 Accessibility

- Space hooks and reels, so the game is playable one-handed.
- Timing is a bonus, never a gate: a mistimed click still hooks or pulls, and there are four breaths to click in.
- Colour-blind safe rarity: each rarity also has a distinct shape/icon and sound. Icons: Common ●, Uncommon ◆, Rare ▲, Epic ★, Legendary ✹, Mythic ❖ (beside every rarity name); the catch stinger rises with rarity.
- Screen shake and flash intensity sliders.
- A click-rate cap (8/s per bobber), the reel's auto-pull and trap automation (Winch, Clockwork Pots), so the game never demands sustained spam.

### 10.4 Pixel-art UI (board theme)

The HUD and panels match the pixel board (`body.pixel-ui`, always on since v1.0):
- Font: **Pixelify Sans** (SIL OFL 1.1, `public/fonts/`); small text set 1–2 px larger to stay readable.
  **Numbers (v1.17)** use the Ninja Adventure pack's font (CC0), because Pixelify Sans draws 2, 3, 5, 8 and S almost alike;
  so do the capitals B, C, G and Z, which read as 8, O, 6 and 2 ("+200B" looked like "+2008").
- **Board frames:** dark navy panels with a double outline (a near-black outer line plus a light inner
  bevel), cream text, square corners and hard drop shadows. Buy buttons are gold and bevelled with dark
  text; disabled ones sink to slate. Toasts and hints are dark speech boxes.
- Hand-pixelled coin (10×10) and pearl (8×8) sprites (`src/ui/pixelart.ts`) shown at whole-number scales.
- Bottom tabs carry hand-pixelled 12×12 colour icons (bag, worm, rod, book, map, shell). Shop icons are
  white 16×16 glyphs with a one-pixel dark outline, like stickers on the coloured badges.
- **Panels (v1.1):** a brass-trimmed navy frame (dark outline, gold trim, inner bevel) shared by the
  side panel and the pop-ups. The panel title sits in a sticky header strip with the tab's pixel icon
  and a red close button. Each row shows its level as a badge, and short upgrade tracks show one
  pip per level (long tracks show a fill bar). Rows you can afford get a gold edge and a shining
  price; rows out of reach grey their icon; maxed rows turn green with a MAX badge. Sliders,
  checkboxes and the scrollbar are drawn as square pixel controls. Fish portraits are the fish's own sprite (§11.1),
  cropped and drawn at the largest whole-number scale that fits a 72×42 card.
- The fight bar sits at the top, under the banner, so it never covers the ring; toasts move down to make room (v1.9).
- **Wood theme (v1.2):** the frames and buttons are the Ninja Adventure pack's Wood UI (CC0,
  `public/art/na/ui/`), so the HUD matches the pack board. The side panel, pop-ups, HUD pills, catch
  cards and the orders board use the pack's orange wooden nine-patch frame (CSS `border-image`, ×3 for
  big frames, ×2 for small ones) around dark walnut panels; rows are lighter walnut planks with a gold
  edge when affordable and an olive tint when maxed. Tabs and buy buttons are the pack's orange plank
  button (normal, hover, pressed, disabled frames); the close and danger buttons are tinted red.
  Sliders use the pack's grabber and check boxes the pack's check box. The navy colours above stay
  only as fallbacks.

**UI size (v1.17).** The interface is laid out for a 1280 × 720 window and scales as one layer with the real one (×1.5 at
1080p, ×2 at 1440p, never below ×0.8), so it always keeps its share of the screen. **Settings → UI size** multiplies that:
Small ×0.8, Normal, Large ×1.2, Huge ×1.4, stopping where menus would no longer fit. In tight layouts the tabs move to the
right and the streak bar gets shorter. Numbers: `src/data/ui.ts`; conversions between window and interface pixels: `src/ui/scale.ts`.

### 10.5 Onboarding: tips at the right moment (v1.3, calmer since v1.10)

The game never front-loads rules. Each feature is explained once, **the first time it appears or is
first needed**, by a coach mark: a wooden speech bubble (the pack frame) with the pack's bobbing arrow
pointing at the thing, and a pulsing frame around HUD targets. One tip at a time; the bubble never
takes clicks, so it never blocks a cast. Tips live in `src/data/tutorial.ts` (text, target, timings),
their triggers in `src/ui/coach.ts`; which have been shown is saved in `meta.tips`.

- **Do tips** wait for the player to do the thing (cast, open the Shop, buy, click the crate). Doing it retires the
  tip for good, **even if the tip was not up**: a player who already knows is never told.
- **No tip nags (v1.10):** if the moment passes first (the bite ends) a tip may come back **once**. Each tip also has a
  total time on screen, kept across showings and reloads: 8 s for do tips, 7 s for info tips. Only "click the water to
  cast" waits as long as it takes, since nothing works without it. A retired tip is saved at once.
- **Info tips** explain something, with a *Got it* button.
- Time-critical tips (bite, fight, crate, gull, keep) push an explanation aside and skip the 5 s of quiet
  between tips (1 s on the Tide Tree). The first bite, the first pull and the first fight run at 0.5× speed while their tip is up.
- Tips inside the side panel put their bubble outside the panel, so the row stays readable.
  Buttons stacked in the lower-left corner (Return to the Sea, Sonar, Net) get their bubble to the
  right, kept above the tab bar; a tip can also pick its side. While the Tide Tree screen is open only
  its own tips show; the rest wait.

| When | Tip |
|---|---|
| Start | Click the water → click near the bobber (3 taps) → click when the ring turns gold → click on gold to pull it in |
| First catch | Coins sell by themselves (points at the coin counter) |
| Streak 2 | What the Streak does (shown once to old saves too, because the rule changed in v1.19) |
| Each new tab (Shop, Bait, Gear, Fish Log, Travel, Tide Tree) | Points at the tab until it is opened |
| Shop first opened | Points at an affordable upgrade: buy one |
| Trap #1 bought | It catches fish by itself; click it to sell what it caught (points at the trap) |
| First trap full | Click it to haul: fish sell as they come up; a full trap pays +25% |
| Fish Log open + Pearls banked | What banked Pearls are |
| Orders card appears | Fill it for coins, ↻ swaps it |
| First crate, gull, big-fish fight, aquarium offer, event, bonus, Net, Sonar | One tip each, on its first appearance |
| Return to the Sea available | What prestige gives, and that there is no rush |
| Tide Tree first opened | What the Tree is (points at Pearls) → click a glowing skill (the bubble stays clear of the other choices) → how to zoom and look around → how to get back to fishing |
| Arriving at the River, Sea, Deep, Abyss | What is different there (later visits get the old toast) |

Settings has **Show tips** (off brings back the old one-line toasts for unlocks) and **Replay tips**.
Saves from before v1.3 mark what the player has already seen, so returning players are not re-taught.

---

## 11. Art direction

### 11.1 Style (v1.2: the Ninja Adventure pack, plus fish drawn in code)

- **The board and the people come from a real pixel-art pack**: Ninja Adventure by Pixel-boy and AAA
  (CC0, `ASSETS.md`), on a 16 px tile grid: water with grass shores, plank pier, rowing boat, trees,
  bushes, flowers, reeds, rocks, animated water ripples, and the characters. The v1.0 code-drawn board
  and figures were replaced in v1.2 because they read as childish next to professional pixel art.
- **Fish** (`src/r2d/fishart.ts`) are still drawn in code, so all 49 species keep distinct art, in the
  pack's look: a one-pixel dark outline, three-band shading (back, side, belly) with a top highlight,
  no smooth gradients. They are built from a per-species description (body length and height,
  colours, pattern, tail, snout, fins, whiskers, teeth, lure, eyes), with a 4-frame swim (tail wag).
  Octopus, squid, jelly, turtle, manta and the junk items are hand grids with 2 frames. `artsheet.html`
  (dev only) shows every species animating, to check the set together.
- **The angler** is a pack character (16 × 16, 4 facings × 7 animation rows): the straw-hatted fisher (OldMan3).
  The crew figures (Boy, Hunter, Eskimo) left with the crew in v1.20.
- Small props the pack lacks (bobber, gull, rod holder, bucket, crate, tank, lantern, buoys, the trap pot) stay
  hand-pixelled in `src/r2d/sprites.ts`; the rod and line are drawn as pixel lines.
- Silhouette first: every fish must be identifiable from its shadow plus its leap at a glance.

### 11.2 The board (view and layers)

- **Top-down board**, like a framed table game: the whole fishing spot fits the window, drawn at about
  **190 art pixels tall** (a whole-number pixel size: 4 device pixels at 720p, 6 at 1080p) and scaled
  up with hard nearest-neighbour pixels. One metre is ~6.7 art pixels, so a 16 px pack tile is about
  2.4 m and the pond sits in a frame of woods; the near bank is just above the tab bar.
- **Zones** (`src/r2d/board.ts`, painted once per zone from `src/r2d/pack.ts`): the zone's water shape
  is sampled at every tile corner, and each tile takes the pack's shore tile for its four water/land
  corners (marching squares: outer corners, edges, inner corners, open water). The Pond gets
  grass tiles, lily pads, reeds on the bank, and scenery scattered with spacing (big trees in the far
  woods, smaller trees, bushes, flowers and rocks). Open water darkens in two soft steps away from the
  shore, and each zone tints its water (the Deep and Abyss near black). The pier
  is the pack's plank tile with a dark outline and posts.
- **The River is an autumn gorge** (v1.15), so it never reads as a second pond: grey crags and a waterfall behind the far bank,
  the pack's trees turned red, orange and gold, amber ground, a gate and a turning mill wheel, boulders in the current, and long
  white streaks and leaves that move with the drift (§6.2). The angler stands on a log raft; only the Pond has the pier.
- **The three open-water zones are three places**, told apart by shape and footing, not only colour (v1.14, `src/r2d/places.ts`).
  *Sea:* sandy islands with palms and a beach stall, coral in turquoise shallows that drop off in steps; the angler sits in
  the pack's boat. *Deep:* snowy shores, pines, floes and a tent; the angler stands on an ice ledge and the aurora is mirrored
  in the water. *Abyss:* paved terraces, colonnades, statues and crystals; the angler stands on a stone terrace. The outline is one
  function shared by every art style. In the dark zones the land is painted in night colours above the darkness, so only
  the water is dark. Nothing may stand over water the player can fish (x ±13, z −19 to −1.5 m).
- **Every frame** (`src/r2d/view.ts`, a 2D canvas): the pack's animated ripples popping up across the
  water, fish shadows rasterized pixel by
  pixel at any heading with a tail wiggle (glow rim for lucky fish), ripples as pixel rings, bobbers,
  the lure ring and the bite countdown arc, the breathing ring with its pips, the reel glow and boss targets, rod lines that sag when
  slack and go taut when hooked, the angler's pose by rod state, trap buoys with pip rows and fill arcs
  (the pot rising on its rope when hauled, fish popping out; drawn in every art style), the catch leaping to the dock as
  its own sprite with a rarity aura, particles, gulls, rain, net, sonar wave, and the ending's rise;
  foam lapping along the shore in travelling waves, foam churning around the boat hull, wave crests
  drifting across open water, soft shadows under every figure, and the flotsam crates (§6.1b).
- **Figure and fish scale:** pack figures are 16 × 16 with a soft shadow; a leaping catch is redrawn
  1.3× its portrait size (trophies and giants 1.95×) with more pixels, not bigger ones; jumping fish
  are 1.3×; fish shadows on the water are drawn 1.45× their sim size.
- **Catch juice (v1.1):** the fish breaks the surface with a white water column, a spray crown, two
  rings and a one-frame white flash, stretches tall as it leaves the water and squashes as it lands,
  and drips water on the way up. Uncommon and up trail rarity-coloured sparks; Rare and up glow with a
  two-pixel outline in the rarity colour and hang at the top of the arc for a hit-stop
  (0.04 s + 0.05 s per rarity step, strobing white); Epic and up burst into ten rotating rays there.
  Landing on the pier gives a thump ring, star sparks, a coin fountain, wood dust and a small shake.
  The `+value` pop grows with rarity, and from Rare up it lands with an overshoot wobble.
- **Angler animation (v1.2, pack frames):** fishing figures face away (back view) and breathe (the
  upper body settles a pixel) on its own clock. Idle: they glance
  left and right now and then. A cast plays the attack frame with the rod swung back, then forward. A
  bite makes the rod hand tremble; reeling walks on the spot. A cheer turns to face the camera,
  jumping and holding the catch up; a miss shakes the head (left/right facings).
- **Deep and Abyss:** a dark overlay with a stepped lantern pool (warm in the Deep, violet in the
  Abyss), marine snow sinking through the dark, glowing shadows outside the pool, and the Deepmaw as a
  looming violet-rimmed silhouette with six blinking eyes.

### 11.3 Asset list

The Ninja Adventure pack sheets in `public/art/na/` (listed with their pack paths in `ASSETS.md`), the
Pixelify Sans font, and code-drawn fish and props. No models or textures are downloaded at run time.

### 11.4 Zone palettes

| Zone | Water | Accent | Light |
|---|---|---|---|
| Pond | The pack's bright blue, deeper in the middle | Lily pads, flowers | Warm afternoon |
| River | Clear blue over brown stones | Moss green | Cool morning |
| Sea | Deep turquoise | White foam, red buoy | Bright noon |
| Deep Sea | Navy to black | Lantern yellow | Night, the lantern is the only light |
| Abyss | Black | Cyan/magenta bioluminescence | Self-lit creatures |

### 11.4b Ambient life and weather

Pond: dragonflies over the far water. River: leaves riding the current. Sea: marker buoys and faint coral under the
water. Pond, River and Sea: a fish that jumps far from the lanes every 5–12 s. Deep and Abyss: marine snow. Rain falls
during a Rainstorm or a Squall. All decorative and kept away from the casting lanes.

### 11.5 Performance targets

60 fps at 1080p on integrated graphics; ≤ 40 MB total download for the web build (v1.10: about 540 KB before compression).

Measured (v1.1, 1280×720, 320×180 art pixels): a frame costs 0.12 ms (Sea) to 0.24 ms (Deep);
painting a zone's static layers takes 16–54 ms once, on travel. The limited palette style (§11.6) adds about 1.2 ms a
frame at 1600×900, for snapping the finished frame to the palette. v1.13, at 1600×900 on the development PC: side view
1–3 ms, pixel diorama and low-poly 3D about 2–3 ms. Not measured on integrated graphics yet.

### 11.6 Art styles (v1.12, ten since v1.18)

**Settings → Art style** switches between *Full colour* (the default), *Limited palette*, *Pixel diorama (2.5D)*,
*Side view*, *Low-poly 3D*, *Claymation*, *Cartoon sea*, *Retro 3D*, *Felt and wool* and *Toy bricks*, live and saved with the settings. Every style covers the whole window in all five zones. It is a look only: rules, numbers, sounds and layout are the same.

- **Limited palette:** each zone uses six colours from dark to light, plus red and gold (`src/data/palettes.ts`).
  Pond: teal and green. River: blue water, amber woods. Sea: blues. Deep: navy. Abyss: violet. The boat and pier
  take the zone's light tones.
- **Red and gold are signals:** "click now" is always gold and "last breath" always red. Rarity colours also keep
  their own hue on glows, rays and names, as do the Tide Tree's branch badges.
- **How it is drawn** (`src/r2d/limited.ts`): scenery is recoloured sprite by sprite by the order of its own shades,
  so trees keep their volume, and greenery is darker than the grass. Depth steps meet in a checkerboard. Moving
  things are drawn as usual, then the finished frame goes through a colour lookup table. Half-clear effects snap to
  a solid colour, so an effect that must be seen is drawn solid in this style.
- The HUD's wood sprites are repainted in the zone's palette (`src/ui/skin.ts`), and the Fish Log portraits and
  the Tide Tree map follow it too.
- **Side view** (`src/r2d/side.ts`): the water cut open, the angler on the surface. Distance from the angler is drawn
  as depth at the same scale, so every radius and click means the same as on the top-down board.
- **Pixel diorama** (`src/r3d/diorama.ts`): the same pack art stood up in a lit 3D scene: stacked banks, standing
  trees and people with real shadows and reflections, water in whole pixels, soft focus at the top and bottom.
- **Low-poly 3D** (`src/r3d/lowpoly.ts`): a faceted world modelled in code that runs past every edge of the screen.
  Every species has a model, built from the same description as its pixel sprite (`fish3d.ts`).
- **Claymation** (`src/r3d/clay.ts`, `claykit.ts`): everything modelled from coloured clay, with dents and fingerprints.
  The water is sheets of blue clay laid on each other, ripples are rolled coils, fish shadows are pressed flat shapes. People
  and scenery move at 12 poses a second like stop motion; rings, hooks and fish shadows stay smooth, because
  the player times clicks by them. All five zones are modelled by hand on the shared outlines
  (`clayzones.ts`): the River has a fall of clay ropes, a red gate standing in the water and a mill; the Sea a boat of stacked
  coils, a lighthouse and a crab; the Deep Sea an igloo, a snowman, a camp fire and penguins on the floes; the Abyss lit stone
  heads, glowing mushrooms and tentacles at the edges of the fishing water. Menus become cream clay slabs (`skin.ts`, `body.clay`).
- **Cartoon sea, Retro 3D, Felt and wool, Toy bricks (v1.18)** use Claymation's layouts with their own materials,
  water, light, rings and fish shadows, and their own menus (one class each on `body.clay`; Retro uses the palette skin):
  - **Cartoon sea** (`toon.ts`): three flat tones and an ink outline, a web of foam on the water, cream menus with navy outlines.
  - **Retro 3D** (`retro.ts`): an early console. 270 lines of picture scaled up in whole blocks, few colours with dither, corners
    that snap to a grid, coarse shapes, haze, 15 poses a second, navy message boxes.
  - **Felt and wool** (`felt.ts`): fuzz on every surface (six thin shells), knitted water, stitched hems and stitched fish shadows,
    oatmeal menus sewn with red thread. The heaviest style: about 3 million triangles.
  - **Toy bricks** (`brick.ts`, `brickkit.ts`): shapes are rounded to a grid of studs and joined into real brick sizes. Studded
    water, minifigure crew, fish built on a finer grid, rings made of round studs, red studded menus.
- **3D camera:** it backs off until the whole fishing water fits between the HUD's edges at any window shape. Rings and
  pips always draw on top of the scenery, so "click now" is never hidden.
- **Loading:** the 3D styles are a separate file (`assets/world3d.js`, about 200 KB compressed), fetched only when one is
  chosen. Without WebGL the game says so and goes back to full colour.
- The HUD, Fish Log portraits and Tide Tree map keep the full-colour pixel look in every style but the limited palette; from Claymation on, the menus around them match the style.

---

## 12. Audio

- **Music:** one loop per zone (upbeat lo-fi / surf-pop for the shallow zones, ambient synth for the
  deep ones), built in **stems** so the streak tiers add layers (percussion at 3, bass at 8, lead at 15, a choir at 30).
- **SFX** (all required from Phase 1 in the Pond): cast whoosh, plop, ripple bloop (pitched set),
  ring tick, hook thwip, Perfect chime, reel zip, splash, coin trickle / cascade, one stinger per rarity
  (ascending), miss plip, UI click, unlock fanfare, event horn.
- Sources: licence-cleared real sound packs first; record each in `ASSETS.md`. Procedural Web Audio
  synth as the fallback for anything missing (the ripple pitch set is a good procedural candidate anyway).

---

## 13. Technical design

- **Stack:** Vite + TypeScript, a 2D canvas renderer (`src/r2d/`); DOM/CSS overlay for UI; no UI framework. Web Audio for sound.
- **Structure:** `src/sim` is pure logic (rod state machines, rolls, economy, save) with no rendering
  imports, stepped at a fixed 60 Hz. `src/r2d` reads sim state and draws; `src/ui` is the DOM layer.
- **Data-driven:** species, rarities, upgrades, bait, zones, events, tree nodes and feats are typed
  tables in `src/data/`. The economy simulator (`tools/sim/`, run with Node) imports the same tables and `src/sim`.
- **RNG:** a seeded PRNG per stream (rolls, shadows, events), so bugs and sim runs are reproducible.
- **Save:** `localStorage`, versioned JSON, written every 10 s and on prestige / tab hide; one migration
  function per version. Export/import save as text (players love it, and it helps testing).
- **Input:** pointer events are mapped from screen to board position; per-bobber hit circles in world space; a 0.2 s input buffer.
- **Debug API:** `window.__ll` — `step(dt)`, `grant(coins)`, `pearls(n)`, `forceRarity(r)`, `seed(n)`,
  `zone(id)`, `save()`, `game`, `state`. A dev overlay (F3) shows fps, run time, coins, income/s, luck, rod states and Pearls.
  Trailer capture: F8 hides all UI; while it is on, M makes the player's next catch a Mythic.
- **Steam later:** wrap the web build (Electron or Tauri), add Steam achievements mapped to feats, cloud save.

---

## 14. Build plan

**Decision (v0.2): the target is the full game in this document, not a prototype.** The phases below
are the build order; each one ends in a playable, saved build and is checked (economy sim + playtester)
before the next starts. Nothing is cut from §4–§13.

**Status (v1.11): all four phases are built** and the game is playable on the Prototype Lab. The 3D art of Phase 1 was
replaced by pixel art in v1.0–1.2 (§11). Work now is hand playtests and the fixes they turn up; the changelog (§16) has
the history.

### Phase 1 — Core loop and the Pond
- Pond scene (first in 3D, pixel art since v1.0): water, dock, **the visible angler character** with its animations, set dressing.
- The full core loop: cast, lure ripples, breathing ring, ring pulls, reel fight
  for Epic+, escalating reveal, streak with tiers, multiple rods.
- The roll: Pond species + junk, all 6 rarities, sizes and trophies.
- Pond shop, bait and gear; Rod #2; Fish Log; Feeding Frenzy; full juice (§10.2); Pond SFX and music.
- Save/load, debug API, dev overlay; the economy simulator from day one.
- **Check:** a first-time player plays 10+ minutes unprompted; the sim hits the §9 Pond targets.

### Phase 2 — River, Sea and prestige
River and Sea with their gimmicks, Net, Crew (traps since v1.20), mutations (Almanac), gulls, Aquarium, the remaining
shallow-zone events, **Return to the Sea**, all Pearl sources and feats, and the **full Tide Tree**.
**Check:** run 1 ≈ 45 min to the Sea; run 2 reaches the River in ≤ 40% of run 1's time.

### Phase 3 — Deep Sea, Abyss and the ending
Deep Sea and Abyss with darkness, lantern, sonar and pressure; their species and events; the gate
nodes; the Deepmaw fight; the ending, credits and Endless mode.
**Check:** the whole game is beatable in the §9 time targets by the sim profiles.

### Phase 4 — Polish (in-game)
Settings and accessibility (§10.3), balance passes from playtests, performance pass (§11.5), trailer
capture mode (hides the UI, forces a Mythic).

**Deferred until asked:** the desktop wrapper, Steam achievements, cloud save and the demo cut.

---

## 15. Risks and open questions

### Risks

| Risk | Mitigation |
|---|---|
| Click fatigue / strain | Lure clicks count at most 8 per second per bobber, Space hooks and pulls, a gold pull saves two clicks, an untouched line reels itself, Winch / Clockwork Pots later. **Watch this in playtests** |
| Autoclickers trivialise lure | The rate caps (8/s luring, 12/s reeling). An autoclicker catches fish but almost never a Perfect |
| Traps turn into a chore (click, wait, click) | Hauls are reward moments (several rolls, best last, Full Pot bonus); traps catch by themselves, so there is nothing to set and the only click is a pleasant one (sell); Winch → Clockwork Pots automate even that; at most 6 traps |
| Traps out-earn the rod and the game turns idle | A per-zone trap value, no streak or hook bonus, S/M sizes only; sim target: a full trap line is 30–40% of skilled active income (§9) |
| Reel fights feel like a tax | Short, generous, Epic+ only (Abyss excepted), and the rarity glow makes them exciting |
| Timing puts players off, as the one-chance ring of v1.0–1.6 did | Any click hooks and pulls, four breaths per bite, gold is only ever a bonus (§4.4) |
| Theme reads as "cozy fishing" | Loud, fast trailer and capsule art; rarity colours and numbers on screen in every shot |

### Open questions

- **Does aiming for gold on every small fish stay fun?** It is the most repeated action in the game. If it tires, speed
  up the ring or let small fish need less pull. Only a hand playtest can tell.
- **How well do real players time it?** The sim's Perfect and Flawless rates are assumptions (§9), and the campaign
  length depends on them.
- **Two thin Tree visits.** After run 3 a casual player buys 0–3 ranks (median 1), and the visits before the Leviathan
  Hook buy 0–3. Cheaper ranks there, or more Pearls in run 3, would fix it.

- **Run 1 is quicker than planned.** With few misses, casual players reach the Sea in 24–37 min, not 45. Kept for now:
  a brisk first run fits "never wait", and the campaign length is on target.

- **Trap strength.** v1.20 tuned the per-zone trap value (§7.4) to put a full trap line at about 30–40% of skilled
  active income. Too weak and traps are a chore; too strong and the rod becomes optional. The Sea value went 15 → 8
  (§8.5); per-zone shares are noisy because later runs pass through the Sea in seconds. The casual bot still earns
  more from traps than the rod in the Abyss. Check both in the first hand playtest.
- **Juggling skill ceiling.** Multiple rods were the skill ceiling (§4.8 before v1.20). With one rod, the ceiling is
  now timing hauls around bites. Playtests should say whether late runs still feel busy enough.
- **The one rod is slower than four.** On the breathing ring and pull, the same seeds take about 0.4 h (skilled) to 0.5–0.9 h (casual) longer than the four-rod game, and the casual ending is over target (§8.5). Raising trap value did not fix it. Candidates: more value per rod catch (Strong Line growth, a shorter ring), a shorter pull, or cheaper late Tree ranks. Needs a design call before more tuning.
- **Tandem Reel has no second rod to help.** It still pulls any other hooked line, but with one rod that never happens. It needs a new effect (for example, a pull also advancing the trap fill arcs).

### Review decisions (2026-12-15)

| # | Question | Decision |
|---|---|---|
| 1 | Title | Keep **Lucky Lure** as the working title for now |
| 2 | Prototype scope | **No prototype:** build the full game as designed, in the §14 phase order |
| 3 | Angler character | **Visible** angler character on the dock / boat (§11.2, §11.3) |
| 4 | Reel fights | **Keep** them for Epic+ (all Rare+ in the Abyss), as in §4.5. Changed in v1.7: still there, but won by tapping instead of holding. Changed again in v1.9: won by clicking on the ring |
| 5 | Auto-sell | **Yes**, catches auto-sell on landing (§5.3) |
| 6 | Platform | **Mouse only** for now; no touch / mobile (§1, §4.9) |

---

## 16. Changelog

| Date | Version | Change |
|---|---|---|
| 2026-12-15 | 0.1 | First draft for review |
| 2026-12-15 | 0.2 | Review decisions: keep the title; full game instead of a prototype (§14 rewritten as a build plan, Steam wrapper deferred); visible angler with an animation list (§11.3); reel fights kept; auto-sell kept; mouse-only controls (§1, §4.9); open questions replaced by a decisions table (§15) |
| 2026-12-15 | 0.3 | Phase 1 tuning from the economy sim (`tools/sim`): Perfect window ±35 ms (was ±50); realistic Perfect rates ~30% casual / ~55% skilled (were 10% / 35%); Strong Line +20% per level, ×2 every 25 levels; Lucky Charm +0.03 luck per level, max 10; Cricket 600, Spinner 8 000, Fiberglass 3 000, Rod #2 slot 1 200; Pond base values compressed (1–15); shop items reveal at 50% of their cost in coins **earned** this run, not held. Known Phase 2 issue: upgrade costs must scale by zone, or River income explodes |
| 2026-12-15 | 0.4 | Phase 2 built (River, Sea, prestige, Tide Tree, feats, Net, crew, mutations, aquarium, gulls, Salmon Run, Whale Pass). Sim tuning: River fish bases ÷5 (Silver Dace 3 … Golden Mahseer 180) and Sea bases ÷~7 (Sardine 30 … Ocean Sunfish 1,350); Sea travel 1.5M (was 400k); Carbon Rod 150k, Glow Jig 60k; Tide Tree costs ×3 of §8.4 (a 45-min run 1 banks ~150 Pearls from marks + feats, not ~40); Head Start gives 1K / 20K / 1M (was 1K / 50K / 5M); respec 15 Pearls. Lucky (glowing) shadows exist only with Sharp Eye. 35 feats in the table (§8.3 B). The aquarium is a floating fish pen beside the dock/boat rather than a glass tank. Results: run 1 reaches the Sea at 39–45 min (casual bot) / 19–22 min (skilled bot); run 2 reaches the River at 9–37% of run 1's time |
| 2026-12-15 | 0.5 | Phase 3 built: Deep Sea (darkness, lantern pool, sonar 20 s / 3 s, glowing Lanternfish shadows, anglerfish decoy lights that count as a Miss, Brighter Lantern upgrade), Abyss (every Rare+ fights; line tension +25% per fight started within 3 s of the last, up to 100%; the Deepmaw passes every 150–220 s, halved with the Abyss Lure), Bloom event, the three-phase Deepmaw fight (12 s pull; 4 dive rings; 8 surface rings needing 7 pull, Perfect = 1.5; failing any phase restarts at phase 1), the ending with credits, and Endless: after the Deepmaw every zone is Tidal (values ×10, luck +0.5). New feats: Lights Out, Pressure Point, Not Fooled, Steel Nerves, Deep and Abyss Naturalist. New models made in Blender: eel, octopus/squid, jelly, the Deepmaw. Sim tuning: Deep fish bases 85 … 3,400 (Lanternfish … Oarfish), Abyss 120 … 3,400 (Glass Squid … Star-Eater); Abyss travel 800M (was 20B); Titan Line 6B (was 10B); Abyss Lure 30B (was 50B); Pressure Hull needs any 16 nodes (was 20); Leviathan Hook 100 (×3 = 300 Pearls); coin Pearls exponent 0.36 (was 0.4); lantern radius 5 m. Results (`tools/sim/campaign.ts`, 3 seeds): the ending at 3.0–4.8 h for the casual bot (5–8 runs) and 1.8–2.1 h for the skilled bot (4–5 runs; the skilled bot is near-perfect, already 2× faster than §8.5 in run 1) |
| 2026-12-15 | 0.6 | Phase 4 (polish) built: rarity icons (●◆▲★✹❖) beside every rarity name; Relaxed timing no longer earns the timing feats (Metronome, Clockwork, Flawless, Arm Day, Steel Nerves); Graphics setting (Auto / High / Low); trailer capture mode (F8 hides the UI, M forces the next player catch to Mythic; a forced rarity never goes to a crew rod); static batching of the Pond and River dressing (draw calls 277 → 88 and 225 → 87). New Abyss upgrade **Pressure Reel** (250M, ×1.5, max 5): fills the late-Abyss stretch where only Strong Line and the Lantern were left to buy. Results (3 seeds): casual bot ends at 3.2–4.6 h, skilled at 1.7–2.1 h; the longest no-purchase gap is 166 s, once, in a skilled bot's Abyss run (flag is 180 s). Fixed: hiring crew onto a rod mid-reel crashed the game |
| 2026-12-15 | 0.7 | Content, UI and visuals pass: **Orders board** (§7.11); four events (Squall, Bait Ball, Moonrise, Trench Quake; §7.9) using new event fields for luck, value and lantern reach; rain and raindrop rings for Rainstorm and Squall, tremors for Trench Quake; fish portraits in the Fish Log and catch cards, mark chips, shop icons (§10.2b); cloud shadows, sun glints, Sea whitecaps and ambient life per zone (§11.4b). Fixed: an empty event banner peeked over the top edge. Results (3 seeds): casual bot ends at 3.8–4.5 h, skilled at 1.5–1.9 h; longest no-purchase gap 159 s; Pond 115 draw calls |
| 2026-12-15 | 0.8 | Core-loop feel pass ("keep the loop, borrow the feel"): visible **bite countdown arc**; **quick reel** for Common–Rare (4 taps, −2 after a Perfect, auto-reels 1 tap / 1.2 s, never lost) with a rarity-colour glow that builds per tap (§4.5a); new shop upgrades **Bite Time** (×0.93 per level, max 10) and **Reel Strength** (−1 tap, max 3); Rod #2 slot 1 200 → 700; tutorial adds a reel-in step. Results (3 seeds): casual River at 18–20 min, ending 3.7–3.9 h; skilled ending 1.6–2.0 h; no purchase gap over 150 s |
| 2026-12-15 | 0.9 | **Pixel-art style** (§11.1): low-resolution render with depth outlines, a banded palette and pixel water; pixel UI theme (§10.4) with the Pixelify Sans font, square frames, pixel coin and pearl sprites, pixel icons and pixel portraits. Settings → Art style keeps the smooth render. Cost: 107 draw calls and ~0.5 ms per frame at 720p |
| 2026-12-15 | 1.0 | **Hand-made 2D pixel art on a top-down board** (§11), replacing the pixelated 3D render: every fish, the angler, crew and props are hand-pixelled sprites with animation; zones are painted boards; Deep and Abyss use a stepped lantern pool. UI restyled as dark navy board frames with gold bevelled buttons (§10.4); portraits are the fish sprites. Removed the Art style and Graphics settings, the Three.js renderer and all 3D models (web build 12 MB → 289 KB). Game rules and numbers unchanged |
| 2026-12-15 | 1.1 | Art polish: chunkier pixels (~180 rows), meandering depth bands, lit scenery with cast shadows (§11.2), animated shore foam, hull foam and sea crests, a richer pier, pixel tab icons and sticker shop icons (§10.4). New content: **flotsam** crates in the Pond and River (§6.1b). Bigger angler, crew, leaping fish and fish shadows, catch juice and angler animation (§11.2), polished panels (§10.4). Results (3 seeds): casual River at 19–24 min, ending 3.5–4.5 h; skilled ending 1.3–2.0 h; longest no-purchase gap 132 s |
| 2026-12-15 | 1.2 | **Art switch to the Ninja Adventure pack** (CC0, Pixel-boy and AAA): pond, river, woods, pier, boat, water ripples and the people are pack art on a 16 px grid, shore tiles chosen by marching squares; the straw-hatted fisher is the angler, Boy / Hunter / Eskimo the crew. Board zoomed out to ~6.7 px per metre. Fish, effects and props stay code-drawn in the pack's style (§11.1–11.3). Credits updated. UI restyled with the pack's Wood UI theme: wooden nine-patch frames, plank buttons, pack slider and check box (§10.4) |
| 2026-12-15 | 1.3 | **Onboarding** (§10.5): coach-mark tips shown once each, the first time a feature appears or is needed (pack speech bubble, arrow and target frame); the first bite and first fight run in slow motion while their tip is up; Tide Tree tips; Return to the Sea button, event banner and bonus timers moved to the wood theme; Show tips / Replay tips in Settings. Replaces the four floating first-catch prompts (§6.1) and most unlock toasts |
| 2026-12-15 | 1.4 | **Tide Tree restyle** (§8.4): the navy vector chart is now a pixel-art sea and island with badge nodes, pack item icons, plank bridges and stepping stones, and wood-framed header, key and tooltip. No costs or effects changed |
| 2026-12-15 | 1.5 | **Tide Tree ranks and map** (§8.4): skills have ranks with rising totals instead of copies of a node; 24 new skills (58 skills, 146 ranks), including deep-water skills behind the gates and Tide Mastery as an Endless sink; the tree is a sparse map with zoom and drag; new `tree:map` tip. Costs ×2 instead of ×3 (gates repriced 15/45/110) so a first visit buys ~11 ranks. 4 new events (Market Day, Dead Calm, Starfall, Great Migration) and 2 feats (Deep Roots, Full Bloom). Save version 3 folds old levels into ranks. Sim: casual ending 4.1–5.0 h (target 4–5), skilled 1.5–2.1 h (was 1.3–2.0; still under the 2.5 h target). Document pass: §4.7, §4.9, §5.2 (pity), §7.5–7.9, §8.3, §8.5 and §10.5 brought in line; §8.3 and §8.5 now give measured numbers |
| 2026-12-15 | 1.6 | **Longer skilled campaign** (§8.3–8.5): Pearls from coins 8 × M^0.36 (was 5 ×) with everything above 70 at 10% (not in Endless; Pearl Eye applies after); Pressure Hull needs 26 ranks (was 16), Leviathan Hook 64 ranks (was none) at 60 Pearls (was 110), before the ×2 scale. The sim bot no longer leaves the Abyss when it owns the Hook and can soon afford the Titan Line; the v1.5 times came from 3 seeds and that bug. Same sim before → after: skilled 1.5–2.1 h → 2.45–2.8 h, casual 3.9–5.3 h → 4.3–4.9 h, in more and shorter runs (skilled 4–5 → 9–11, casual 7–9 → 11–12). Run 2 reaches the River in ≤ 40% of run 1 in 46 of 48 seeds. Crew measured (§7.6) |
| 2026-12-15 | 1.7 | **Tap to reel, no timing** (§4.4–4.5; hand playtest: the hook ring was "really hard to play"). Fish hook themselves; Good / Perfect / Flinch / Miss and Relaxed timing are gone; Perfects became chance-based **Lucky hooks** (20% base). Reeling takes 6 taps (was 4) and works where the fish was hooked; reel fights and all three Deepmaw phases are won by tapping. Reworked: Steady Hands, Eagle Eye, No Flinch → Tandem Reel, Iron Grip, Second Wind, Sharp Hook, 2 feats, 3 events, the Lucky order, 2 tips removed. Boss targets are drawn over the dark and the boat. No misses made everyone faster (casual 3.5 h, skilled 2.2 h), so Pearls from coins are 6 × M^0.36 with the knee at 55 (was 8 and 70). Sim, 24 seeds: casual 4.0–4.7 h, skilled 2.4–3.0 h; run 2 reaches the River in ≤ 40% of run 1 in 45 of 48 |
| 2026-12-16 | 1.8 | **The breathing ring** (§4.4; playtest: without a skill check the loop felt "a little empty"). A bite shows a ring that breathes 4 times; any click hooks, a click on gold is a Perfect (±0.09 s), no click and the fish breaks free without hurting the streak. Perfects replace the random Lucky hooks of v1.7 everywhere; Sharp Hook and Eagle Eye widen the window again; Dead Calm slows the breath; feats back to 10 / 25 Perfects in a row; boss targets are Perfect when finished with half the time left. Anglerfish lights breathe like a bite, in green. New `pulse` tip. Reeling, fights and boss stay tapped. Pearls from coins 5.5 × M^0.36, knee 50 (was 6 and 55). Sim, 24 seeds: casual 4.2–4.8 h, skilled 2.5–2.9 h, all on target; run 2 reaches the River in ≤ 40% of run 1 in 42 of 48 |
| 2026-12-16 | 1.9 | **Reel on the ring** (§4.5a, 4.5; playtest: a fixed number of taps felt "a bit dull"). The ring closes again after every click; a gold click pulls ×3, any other ×1. A Perfect hook and only gold pulls is **Flawless**: +30% value. Fights and the Deepmaw's first phase use the same ring. Pull needed: 8 (was 6 taps), fights 14 / 16 / 20 / 22 (were 8 / 10 / 15 / 20), drag 3% for all, Deepmaw 48 (was 40). The fight bar moved to the top so it never covers the ring. New `pull` tip replaces `reel`. Sim, 24 seeds: casual 4.3–5.0 h, skilled 2.6–3.0 h |
| 2026-12-16 | 1.10 | **Calmer tips** (§10.5; playtest: tips such as catching a fish were "constantly shown"). The lure tip needed 3 clicks in one showing and came back on every cast; the coins tip restarted whenever a bite interrupted it; the cast tip could appear after the first catch. Now doing a thing retires its tip whether or not it is up, a tip shows at most twice and for 7–8 s in all, quiet between tips is 5 s (was 0.8), the bite, pull and fight texts are one short line, and progress is saved at once |
| 2026-12-16 | 1.11 | **Document pass, no game change.** Everything was checked against the code. Corrected: the fish roster (values, weights and notes now come from `species.ts`), shop, bait, rod gear and Sea travel prices (still the pre-v0.3 numbers), reveals (§4.6), the run 1 schedule (§7.10), run structure (§8.5) and pacing (§9, now with a measured column), the Cursed effect, layout and art notes left over from the 3D version, and the debug API. Tide Tree tables now show the real price (were half, with a note). Removed ideas that were never built (per-species ring speeds, the frog, skipping a reveal, the screenshot prompt). New open questions in §15: gold on every fish, real timing skill, two thin Tree visits |
| 2026-12-16 | 1.12 | **A second art style** (§11.6): Settings → Art style switches between full colour (default) and a limited palette of six colours per zone plus red and gold, on the board, HUD, portraits and Tide Tree map. Game rules and numbers unchanged |
| 2026-12-16 | 1.13 | **Three more art styles** (§11.6): Pixel diorama (2.5D), Side view and Low-poly 3D in Settings → Art style, playable in all five zones and filling the window. The 3D ones load three.js only when chosen. Game rules and numbers unchanged |
| 2026-12-16 | 1.14 | **Sea, Deep Sea and Abyss redrawn as three places** (§6, §11.2; feedback: they looked "almost the same, only the color changes"): a palm lagoon, a frozen fjord under an aurora and a drowned temple, in all five art styles, from the same CC0 pack. Only the Sea keeps the boat. Game rules and numbers unchanged |
| 2026-12-16 | 1.15 | **The River redrawn as an autumn gorge** (§6, §11.2; feedback: make it "more distinguishable from the pond"), in all five art styles: waterfall, crags, maples, mill, visible current, log raft. Game rules and numbers unchanged |
| 2026-12-16 | 1.16 | **Claymation art style** (§11.6): a sixth look in Settings → Art style, with clay menus. All five zones, the crew and the fish are modelled for it. Game rules and numbers unchanged |
| 2026-12-16 | 1.17 | **The interface scales with the window** (§10.4; feedback: it was too small on big screens), with a UI size setting (Small, Normal, Large, Huge). Clearer pixel numbers: 2, 3, 5 and 8 no longer look alike, nor do B and 8. Game rules and numbers unchanged |
| 2026-12-16 | 1.18 | **Four more art styles** (§11.6): Cartoon sea, Retro 3D, Felt and wool and Toy bricks in Settings → Art style, in all five zones with matching menus. Game rules and numbers unchanged |
| 2026-12-17 | 1.19 | **The streak counts Perfects, not time** (§4.7): +1 per Perfect in a row, +10% value each; a hook off the gold ends it; no decay, and it is saved with the run. *Momentum* forgives slips and *Second Wind* keeps part of a lost streak. Tiers 3 / 8 / 15 / 30, Fever at 8, streak feats 5 / 15 / 30, the streak order is now 3–5 Perfects in a row. Player fish ×1.35 to hold the pacing (sim, 16 seeds: casual River 17:28, was 16:54; skilled 5:20, was 6:54) |
| 2026-12-17 | 1.20 | **Traps replace extra rods and crew** (§4.8, §7.4, §7.6), on top of the breathing ring and pull of v1.8–1.9: one rod only; up to 6 traps on fixed spots per board that are set, fill with one rolled fish per catch time (15 s, capacity 3) and are hauled for a +25% Full Pot bonus when full. Trap luck −0.2, sizes S/M, a per-zone value, no streak; offline filling at 50% (capacity is the cap). New shop items Soak Time, Bigger Pots, Scented Pots, Spring Latch, Winch; Trap #1–#6 in Gear (600 … 8B). Crew branch → Trapper branch (Trapper's Knot, Deep Pots, Fresh Catch, Lucky Pots, Overnight Soak, Clockwork Pots keystone); Second Rod → Spare Pots; Chain Reaction now feeds traps; Ripple Drone removed (the reel's auto-pull stays at 1.2 s). Feats: Four on the Floor → Full House (4 full traps hauled in 5 s), Family Business → Trap Line (own 4 traps). The Deepmaw's Dive surfaces its bobbers on trap spots. Tips for setting and hauling replace the second-rod tip. Traps are drawn in all six art styles. Save v4 refunds Pearls for reworked skills and coins for rods/crew. Sim pass: a flat trap value ×0.4 earned 0–5% of skilled income, so the value is per zone (Pond 5, River 4.5, Sea 15, Deep 3, Abyss 8) and **rod gear applies to trap fish** (`traps.rodGear`). Soak Time, Bigger Pots and the other trap numbers are unchanged |
| 2026-12-17 | 1.20.1 | Sea trap value 15 → 8 (casual bot's Sea trap share 127% → 67% of its rod income); a chest caught in a trap no longer takes the trap value on top of its 300 s of income (§8.5, §15). **Re-measured after merging with v1.17** (4 seeds per profile): skilled 3.14–3.22 h (on target), casual 5.12–5.77 h (over target; main without traps: skilled 2.67–3.02 h, casual about 4.6–4.9 h). A 40% higher trap value did not close the casual gap, so the numbers are left as they are and the one rod's throughput is an open question (§15) |
| 2026-12-17 | 1.21 | **Traps catch on their own** (§4.8, §4.9, §7.4, §10.5, §15): no set step (Empty and Setting states gone); a trap fishes from the moment it is owned, always out on the water. Hover shows its fish (rarity colour, name, NEW!), count and time to the next fish; one click (or keys 1–6) sells every fish inside, coins credited at the click, new species and marks still get their NEW! card (queued). Spring Latch removed (old saves ignore it). **No offline progress**: nothing fills while the game is closed; it keeps running in a background tab by catching up real elapsed time (cap 12 h). Overnight Soak became Quiet Waters (traps fill 25% faster). Tip: Trap #1 says it catches by itself and to click it to sell. Sim (4 seeds, 14 runs): skilled ending at 3.18–3.22 h (v1.20: 3.14–3.22), casual no ending in 14 runs, 5.40–5.83 h played (v1.20: 5.12–5.77); balance not retuned |
