# Lucky Lure — Game Design Document

> Working title. Version 1.10 (calmer tips), 2026-12-16.
> Every number in this document is a **starting value** for the economy simulator to tune, not a final
> one. Numbers live in `src/data/` once built; this document says what they mean and what they aim at.

---

## 1. Overview

| | |
|---|---|
| **One-liner** | A fast, gambling-flavoured fishing incremental: tap the water to lure fish, hook them and pull them in on a breathing ring, roll for rarity, and dive from a backyard pond to the Abyss. |
| **Genre** | Active incremental with prestige and a skill tree, light idle layer late |
| **Platform** | Web (2D canvas) first, Steam later. PC, **mouse only**: every action works with the mouse alone; keys are optional shortcuts. Touch / mobile is not planned. |
| **Length** | 3–5 hours to the ending, plus completion (full Fish Log, all feats) |
| **Price target** | $3–5 |
| **Presentation** | Full 3D, stylized low-poly, fixed 3/4 top-down camera over the water |
| **Comparable feel** | The chance-driven, one-verb incrementals that did well on Steam recently, but with a fishing theme and a forgiving timing check on every bite |

**The hook in one sentence:** fishing without the waiting. You *make* the fish come by tapping the
water, you *hook* them as the ring closes, *pull them in* on the same ring, and every catch is a slot-machine roll for species, rarity, size
and mutation.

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
   the pond that took 18 minutes takes 4. The skill tree is where that power lives.
5. **Finite and finishable.** There is a final catch and credits. Completionists get the Fish Log and feats.

---

## 3. Player experience and session shape

**Fantasy:** a lucky angler with a knack. Not a calm afternoon by the lake — a gambler with a rod who
keeps going deeper because the next cast *might* be the one.

**Emotional arc of a run:**
- Minutes 0–2: instant tactile joy. Cast, tap, hook, coins. First purchase within 20 seconds.
- Minutes 2–20: discovery. New baits, bigger shadows, first Rare glow, second rod, juggling.
- Minutes 20–45: mastery and expansion. New zone, new gimmick, tools that make you feel clever.
- Minutes 45–60: a soft wall, and the sea "calling you back". The prestige preview shows how much
  stronger you will be. Pressing it feels like cashing in, not losing.

**Session shape:** designed for one long sitting (the whole game is beatable in a weekend) but saves
continuously and supports short sessions. Offline progress exists only through the Crew (§7.6) and is capped.

---

## 4. Core loop (moment to moment)

The core loop takes about **2–3.5 seconds per catch** for an active player:

```
CAST (click water) → WAIT, shown by a countdown arc (tap near the bobber to shorten it)
   → BITE: a ring breathes in and out → HOOK (any click; on the gold moment it is PERFECT)
   → REEL (keep tapping; the rarity glow builds)  or  TUG OF WAR (Epic+, tap fast)
   → REVEAL → coins fly to the counter → CAST
```

**Design rule ("borrow the feel"):** the two most-repeated moments, the wait for a bite and the
landing, are each tied to a headline upgrade the player watches shrink on every cast: **Bite Time**
shortens the countdown, **Reel Strength** cuts the pull needed to land a fish. Every purchase is felt within a
second. The wait is never dead time: it can always be cut by luring, and a second rod comes early
(§7.4) so there is always another bobber to work.

### 4.1 Rod states

Each rod (the player gets up to 4) runs this state machine independently:

| State | What the player sees | Player input | Exit |
|---|---|---|---|
| **Ready** | Rod tip glows softly | Click on water within cast range → cast there | Cast |
| **Casting** | Line arcs out (0.35 s) | — | Lands → Waiting |
| **Waiting** | Bobber floats, a shadow drifts toward it; a **countdown arc** around the bobber empties (turns yellow in the last 25%) | Click within the lure radius → ripple, shortens the bite timer (the arc jumps) | Timer hits 0 → Bite |
| **Bite** | Bobber dips; a **ring breathes** in and out, one pip per breath left | Click: hooks; while the ring is gold = Perfect | Landing or Reel; after 4 breaths the fish breaks free |
| **Landing** (below Epic) | Bobber pulled under and skating toward the dock; the ring closes again after each click, over a growing glow in the rarity colour; pips under it count the pulls left | Click → one reel tap | Last tap → Reveal |
| **Reel** (Epic+ only) | Tug-of-war bar, the fish pulls back | Tap fast, anywhere | Landed, or it gets away |
| **Reveal** | Fish leaps out, rarity card | — (click skips) | Returns to Ready (0.4 s) |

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
| Clicks while the ring is gold (±0.09 s around the tight point) | **Perfect**: streak +2, **rarity rolled twice, best kept**, 2 less pull to reel in, a head start in fights |
| Clicks at any other time | Hooked: streak +1. A mistimed click never loses the fish |
| Clicks in the first 0.25 s | Ignored: leftover lure taps |
| Does nothing for **4 breaths** (4.4 s) | The fish **breaks free**. The fish is lost, the streak is not. The ring turns red on the last breath |

- The window grows with *Sharp Hook* (+0.005 s either side per level) and *Eagle Eye* (up to +35%). A Dead Calm slows
  the breath and widens the window by half.
- Several chances per bite, so it can be read before it is clicked: waiting a breath costs a second, not the fish.
- While a big-fish fight is running, the rings on other rods hold their breath.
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
- Clicks count near the bobber **or where the fish was hooked**, so the mouse never has to chase it. When no rod is
  ready to cast, a click anywhere pulls. Each rod has its own ring. *Tandem Reel* also pulls every other hooked fish by 1.
- Each pull moves the bobber toward the dock (45% of the way over the whole reel), splashes, plays a rising bloop,
  and grows a glow in the fish's **rarity colour**: the player reads the jackpot before the card.
- **Never lost:** an untouched line pulls itself by 1 every 1.2 s (0.4 s with the Ripple Drone keystone), so
  juggling other rods costs time, never the fish. It earns no Flawless on its own.
- Crew rods, Fever and the Double Hook's extra fish land at once.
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
- While a fight is running, other rods keep going: bites wait for it to end and are never lost.

### 4.6 Reveal

Escalates by rarity so the player learns to read the jackpot from the first frame:

| Rarity | Reveal |
|---|---|
| Common | Fish flips out of the water and flies to the cooler; a small value pop |
| Uncommon | Same plus a green ring and a chime |
| Rare | Fish spins toward the camera, a blue rarity card (name, size, value), a short pause (0.3 s) |
| Epic | Purple glow, light beam, camera nudge, the card stays 0.8 s |
| Legendary | Gold beam, 0.5 s slow motion, camera punch-in, coin shower, music sting |
| Mythic | Screen-wide colour wash, everything pauses for 1.2 s, unique jingle, auto-screenshot prompt |

Clicking skips a reveal after its first 0.2 s. Reveal time never blocks other rods.

### 4.7 Streak

- +1 per hook, +2 per Perfect. Shown as a vertical meter at the left edge with the multiplier.
- **Streak multiplier** = 1 + 0.02 × streak, capped at **×1.5** at the start (cap raised by *Streak Cap*
  upgrades and tree nodes).
- **Decay:** if no hook happens for 5 s, the streak drains 2 points per second (*Momentum* adds up to 5 s).
- Nothing but a pause or an anglerfish light (halves it) costs streak. *Second Wind* slows the drain by up to 70%.
- **Tiers:** 10 / 25 / 50 / 100 change the meter's colour, add a music layer each, and at 25+ the water
  gets a subtle glow. The game sounds and looks better the better you are playing.

### 4.8 Multiple rods

- Rods 2–4 are bought in the run (§7.4). Each rod is a separate bobber; the player clicks whichever needs attention.
- The skill ceiling is reading several breathing rings at once, and choosing which shadow, bobber and fish comes first.
- With the Crew (§7.6) a rod can be assigned to an auto-angler instead.

### 4.9 Controls

| Input | Action |
|---|---|
| Left click on water | Cast (Ready rod), ripple (near a Waiting bobber), hook (near a biting bobber), pull (a hooked fish) |
| Left click anywhere, fast | Reel fight |
| Mouse wheel over a panel | Scroll the panel |
| Tide Tree: mouse wheel | Zoom at the cursor |
| Tide Tree: right-button drag (or left drag on open water) | Look around the map |
| Click the tab bar | Open / close panels; a pause button in the corner opens settings |

**Optional keyboard shortcuts** (never required): **Space** hooks the bobber whose ring is
tightest, or else pulls the hooked fish whose ring is (one-hand play), **1–4** select a rod to cast with, **Esc** pauses.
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
| Rare | Blue | 60 | 6 | First one is a scripted delight moment |
| Epic | Purple | 17 | 15 | Reel fight |
| Legendary | Gold | 2.7 | 60 | Reel fight, slow-mo |
| Mythic | Prismatic | 0.3 | 300 | Reel fight, full-screen moment |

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
value = speciesBase × rarityMult × sizeFactor × mutationMult × streakMult × gearMult × globalMults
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
| **Cursed** | 0.4% | ×10 value, **but curses that rod for 10 s** (bite timers ×2, ring speed ×1.3). Gambler's choice: the tree can remove the downside. |

### 5.5 Junk

~3% of S-shadow catches in Pond and River are junk, rolled instead of a fish. Junk has its own Fish Log
page and its own jokes. Values are small, except the rare ones.

| Junk | Zone | Notes |
|---|---|---|
| Old Boot | Pond | Classic, 1 coin |
| Tin Can | Pond | 1 coin |
| Rubber Duck | Pond | Rare junk: 0.1% of junk rolls, 500 coins, feat |
| Message in a Bottle | River/Sea | Gives a random 60 s buff |
| Treasure Chest | Sea | Rare junk: 5 minutes of income |

### 5.6 Fish roster

Species share sprite builders (§11.1): each is a set of proportions, colours, pattern, tail and snout.
Base values are per zone tier and will be tuned by the simulator.

**Pond** (zone value tier ×1)

| # | Species | Archetype | Shadow | Avg kg | Base coins | Notes |
|---|---|---|---|---|---|---|
| 1 | Mudminnow | minnow | S | 0.05 | 1 | Most common fish in the game |
| 2 | Bluegill Bub | panfish | S | 0.2 | 2 | |
| 3 | Pond Perch | panfish | M | 0.4 | 3 | |
| 4 | Lily Carp | carp | M | 2 | 5 | |
| 5 | Whiskered Catfish | catfish | L | 4 | 9 | |
| 6 | Mirror Koi | carp | L | 3 | 14 | Shimmering scales |
| 7 | Snapjaw Turtle | turtle | L | 6 | 20 | Not a fish; the Log calls it "close enough" |
| 8 | Pond King | carp | XL | 12 | 60 | The pond's big one; first XL catch is a feat |

**River** (zone value tier ×15)

| # | Species | Archetype | Shadow | Base | Notes |
|---|---|---|---|---|---|
| 9 | Silver Dace | minnow | S | 15 | |
| 10 | Rainbow Trout | trout | S | 25 | |
| 11 | Brook Char | trout | M | 40 | |
| 12 | River Pike | pike | M | 60 | Bite ring is 15% faster |
| 13 | Ribbon Eel | eel | M | 70 | Swims against the current |
| 14 | Leaping Salmon | trout | L | 120 | Salmon Run event fish |
| 15 | Longnose Gar | pike | L | 150 | |
| 16 | Old Sturgeon | sturgeon | XL | 600 | |
| 17 | Golden Mahseer | carp | XL | 900 | |

**Sea** (zone value tier ×200)

| # | Species | Archetype | Shadow | Base | Notes |
|---|---|---|---|---|---|
| 18 | Sardine | minnow | S | 200 | Comes in schools: the net's best friend |
| 19 | Mackerel | trout | S | 300 | |
| 20 | Sea Bass | panfish | M | 500 | |
| 21 | Flounder | flatfish | M | 600 | Shadow is nearly invisible |
| 22 | Pufferfish | puffer | M | 800 | Inflates: its ring shrinks 30% faster |
| 23 | Octopus | octopus | L | 1,200 | Reel fight even at Rare |
| 24 | Mahi-mahi | trout | L | 1,500 | |
| 25 | Swordfish | pike | L | 2,200 | |
| 26 | Bluefin Tuna | tuna | XL | 6,000 | |
| 27 | Ocean Sunfish | sunfish | XL | 9,000 | Ridiculous leap animation |

**Deep Sea** (zone value tier ×4,000)

| # | Species | Archetype | Shadow | Base | Notes |
|---|---|---|---|---|---|
| 28 | Lanternfish | minnow | S | 4k | Glows: visible without sonar |
| 29 | Hatchetfish | panfish | S | 6k | |
| 30 | Viperfish | pike | M | 10k | |
| 31 | Anglerfish | angler | M | 14k | Has a fake "bobber" lure: hooking the fake one is a miss |
| 32 | Gulper Eel | eel | L | 22k | |
| 33 | Frilled Shark | shark | L | 30k | |
| 34 | Coelacanth | sturgeon | L | 45k | "Living fossil" Log entry |
| 35 | Giant Squid | octopus | XL | 120k | |
| 36 | Oarfish | eel | XL | 160k | Longest model in the game |

**Abyss** (zone value tier ×100,000)

| # | Species | Archetype | Shadow | Base | Notes |
|---|---|---|---|---|---|
| 37 | Glass Squid | octopus | S | 100k | Transparent |
| 38 | Abyssal Jelly | jelly | S | 150k | Can't be netted |
| 39 | Ghost Shark | shark | M | 300k | |
| 40 | Bone-Eater | eel | M | 400k | |
| 41 | Void Ray | flatfish | L | 900k | |
| 42 | Star-Eater | angler | XL | 3M | |
| — | **The Deepmaw** | boss | — | — | The final catch (§6.6) |

Total: 42 species + the boss + 5 junk.

---

## 6. Zones

Each zone is a full scene change: new water colour, set dressing, music, species and **one gimmick**
that changes how the core loop plays. Travelling is a coin purchase (the boat) during a run.

| Zone | Travel cost (run 1) | Gimmick | Mood |
|---|---|---|---|
| Pond | Start | None (teaches the loop) | Sunny backyard, lily pads, reeds, frogs |
| River | 5,000 | **Current** | Forest river, rocks, morning light |
| Sea | 400,000 | **Waves and gulls** | Open sea from a small boat, midday |
| Deep Sea | 50M + tree node *Diving Bell* | **Darkness** | Night, lantern light only |
| Abyss | 800M + tree node *Pressure Hull* | **Pressure and the boss** | Bioluminescent black |

Previous zones stay available (a zone selector appears after the first travel) for Fish Log hunting.

### 6.1 Pond

Tutorial zone. The first 30 seconds teach the whole loop one step at a time, each step closed by
doing it (no text walls): *Click the water* → *Click near the bobber* → *Click when the ring closes*
(the first bite runs in slow motion) → *Click on gold to pull it in*. Everything else is taught later,
the first time it appears (§10.5). A lily pad
cast catches a frog that hops away (joke, no penalty).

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

- Fish shadows are invisible outside the **lantern cone** (a circle around the dock that upgrades widen).
- **Sonar ping** (active ability, 20 s cooldown): reveals every shadow on screen for 3 s, with rarity
  hint glows if the tree's *Sharp Eye* is owned.
- Anglerfish show fake bobber lights; touching one halves the streak.

### 6.5 Abyss — Pressure

- Every Rare+ catch has a reel fight (not only Epic+), and reel fights here have **line tension
  memory**: tension builds across consecutive fights unless the player waits 3 s between them.
- The **Deepmaw**'s shadow passes across the screen every few minutes as a teaser before it can be caught.

### 6.6 The Deepmaw (ending)

- Requirements: the Abyss, the *Titan Line* (an Abyss shop item) and the tree keystone *Leviathan Hook*.
- Cast at the Deepmaw shadow when it surfaces → a **three-phase reel fight** (~30 s total):
  1. *The Pull:* one long tug of war (40 taps against a slow drag).
  2. *The Dive:* all your other rods are dragged in; tap up 4 bobbers one after another (5 taps each, 3.5 s each).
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
cost (so the list grows over time and each appearance is a small reveal).

| Upgrade | Effect per level | Base cost | Cost growth | Max | Appears |
|---|---|---|---|---|---|
| Strong Line | +25% catch value (additive); ×2 bonus at every 10th level | 10 | ×1.22 | ∞ | 0:15 |
| Bite Time | Bite timers ×0.93 (shown on the countdown arc) | 25 | ×1.65 | 10 | 0:30 |
| Reel Strength | Fish need 1 less pull to land (8 → 5; 3 after a Perfect at max) | 45 | ×3.2 | 3 | 1:00 |
| Chum Bucket | Ripples remove +0.05 s more | 25 | ×1.6 | 10 | 1:00 |
| Sharp Hook | Perfect window +0.01 s | 40 | ×1.7 | 8 | 1:30 |
| Wide Ripple | Lure radius +10% | 60 | ×1.8 | 5 | 2:30 |
| Long Cast | Cast range +15% (reach L/XL shadows sooner) | 150 | ×2.5 | 4 | 4:00 |
| Lucky Charm | Luck +0.05 | 100 | ×1.5 | 20 | 6:00 |
| Streak Cap | Streak cap +0.25 | 500 | ×3 | 6 | 10:00 |
| Almanac | Unlocks mutations (one-off) | 15,000 | — | 1 | River |
| Lantern | Lantern cone +20% | 60M | ×2 | 5 | Deep Sea |
| Pressure Reel | Abyss line tension builds 10% slower | 250M | ×1.5 | 5 | Abyss |

### 7.2 Bait (tier unlocks; the best owned is equipped automatically, players can swap)

| Bait | Cost | Effect | Zone |
|---|---|---|---|
| Worm | Free | — | Pond |
| Cricket | 250 | Luck +0.10; M shadows +30% more common | Pond |
| Spinner | 3,000 | Luck +0.20; base bite −10% | Pond |
| Glow Jig | 40,000 | Luck +0.30; Rare+ weights ×1.5 | River |
| Live Shrimp | 500,000 | Luck +0.40; L/XL shadows +30% | Sea |
| Squid Strip | 200M | Luck +0.55 | Deep Sea |
| Abyss Lure | 30B | Luck +0.75; Deepmaw surfaces more often | Abyss |

### 7.3 Rod gear (value multiplier tiers)

| Rod | Cost | Value × | Zone |
|---|---|---|---|
| Bamboo | Start | ×1 | Pond |
| Fiberglass | 1,000 | ×2 | Pond |
| Carbon | 80,000 | ×4 | River |
| Deep-Sea Rig | 20M | ×8 | Sea |
| Titan Line | 6B | ×16, required for the Deepmaw | Abyss |

### 7.4 Extra rods

| Rod slot | Cost | Typical reveal minute (run 1) |
|---|---|---|
| Rod #2 | 700 | ~5:00 (earlier since v0.8: a second bobber covers the wait of the first) |
| Rod #3 | 60,000 | ~38:00 |
| Rod #4 | 3M | Sea / run 2 |

### 7.5 The Net (active ability, River)

- Bought for 20,000 in the River. Cooldown 45 s (*Quick Net* down to 22.5 s).
- Click-drag a circle (radius up to 3 m) on the water: every S shadow inside is caught at once, with
  luck −0.2. Fish flop into the boat with physics. In the Sea, sardine schools make it shine.
- Netted fish do not add streak but do not break it.

### 7.6 Crew (auto-anglers, River onward)

| Crew | Cost | Behaviour |
|---|---|---|
| The Nephew | 25,000 | Takes a rod. Casts at a random shadow, never ripples, hooks 70% of bites, never Perfect, adds no streak |
| Old Salt | 2M | As Nephew, but ripples at 2 clicks/s and hooks 90% of bites |
| The Diver | 300M | Reaches XL shadows and wins reel fights 60% of the time |

Crew are deliberately **much weaker than active play**. Their job is to remove the boring part on rods you are
not watching, and to give offline progress: while the game is closed, crew fish at 25% of their rate for up to 8 hours.
Measured at v1.6 (same upgrades, 15 min, 6 seeds): with a full Crew branch, crew alone earn about 1% of a skilled
player in the Sea, 10% in the Deep Sea and 3% in the Abyss. That is far inside the ≥ 2.5× active target (§9), and far
below the 30–40% this section first aimed for (open: §15).

### 7.7 Mutations

Unlocked by the *Almanac* (River) in run 1, from the start of a run via the tree later. See §5.4.

### 7.8 Aquarium (Sea, idle layer)

- Unlocked in the Sea for 1M. Slots: 3 (up to 9 with *Bigger Tank*).
- When a Rare+ fish lands, a "Keep it?" button shows for 3 s. A kept fish is not sold; it sits in the
  aquarium and earns **1% of its value per second** forever (in this run).
- **Set bonuses:** 3 fish of the same zone → +10% value in that zone; 3 of the same rarity → +luck.
- The aquarium is a visible tank on the dock with tiny rarity-coloured fish swimming in it.

### 7.9 Events

A random event every 4–6 minutes (up to 45% sooner with *Storm Chaser*), lasting 20 s, announced by a banner and a music change.

| Event | Zones | Effect |
|---|---|---|
| Feeding Frenzy | All | Shadows ×3, bite times −30% |
| Golden Hour | All (after mutations) | Golden chance ×10 |
| Rainstorm | Pond, River | Bite times −50% |
| Market Day | Pond, River, Sea | Catch value ×2 |
| Dead Calm | Pond, River, Sea | The bite ring breathes 50% slower, luck +0.2: a window for Perfects |
| Starfall | Deep, Abyss (after mutations) | Luck +0.4, Golden chance ×5 |
| Great Migration | Sea, Deep, Abyss | Shadows ×2, bite times −25%, catch value ×1.25 |
| Salmon Run | River | A school of L salmon swims upstream; each catch is +1 streak more |
| Whale Pass | Sea | An XL whale shadow: hooking its "barnacle" spot gives a huge coin shower |
| Bloom | Deep, Abyss | Darkness lifts for the event |
| Squall | Sea | Rain and whitecaps; catches ×1.5, every fish takes one more tap |
| Bait Ball | Sea | Sardines swarm: shadows ×4, bites −40%, luck +0.2 |
| Moonrise | Deep | The lantern reaches twice as far; luck +0.3 |
| Trench Quake | Abyss | Tremors shake the boat; luck +0.5, catches ×1.5 |

Rainstorm and Squall show falling rain, raindrop rings on the water and dimmed light.

### 7.10 Run 1 reveal schedule (target)

| Minute | Reveal |
|---|---|
| 0:00 | Pond, 1 rod, worm. Four-step coached tutorial (cast, lure, hook, reel in); later tips wait for their moment (§10.5) |
| 0:15 | Shop appears (Strong Line) |
| 1:00–2:30 | Chum Bucket, Sharp Hook, Wide Ripple |
| ~3:00 | Bait shop (Cricket) |
| ~5:00 | L shadows become common enough to chase; first Rare-glow moments |
| ~5:00 | **Rod #2** (first juggling) |
| ~9:00 | **Fish Log** tab (after 6 species) |
| ~11:00 | First event (scripted to be Feeding Frenzy) |
| ~14:00 | Fiberglass rod, Lucky Charm, Streak Cap |
| ~18–20:00 | **Travel to River** (boat cutscene, 3 s) |
| ~24:00 | **Net** |
| ~28:00 | **The Nephew** (crew) |
| ~32:00 | **Almanac** → mutations |
| ~38:00 | Rod #3 |
| ~45:00 | **Travel to Sea** → "The sea is calling…" — Prestige becomes available |
| ~45–60:00 | Sea gulls, aquarium; costs steepen into a soft wall; prestige preview keeps growing |

---

### 7.11 Orders board

A fishmonger's request always sits in the top-right card once run 1 has 40 player catches (from the
start in later runs), so there is always a short goal on top of the run's big one. Kinds: catch N
fish here (12–20), catch N Rare+ (2–4) or one Epic+, catch a named species from the common half of
the zone (1–3), hook N Perfects (5–9), reach a streak (current + 15–25). Only the player's own
catches count. The reward is sized by effort: 25% of what the needed catches are typically worth
(average of the last 30 player catches; Rare+ counts as 6 catches each, Epic+ as 25, a Perfect as 2,
a streak point as 0.9). It does not count toward income/s, so rewards never compound. Every 5th
order in a run also banks 1 Pearl. Travelling replaces the order; the player can swap it for a new
one every 30 s. Numbers in `src/data/orders.ts`.

## 8. Prestige: "Return to the Sea"

### 8.1 What it is

The player releases their whole catch back to the sea. In return they gain **Pearls**, the permanent
currency, spent on the **Tide Tree** (skill tree). The tree is **completely hidden until the first
prestige** — the first time the player opens it is a big reveal.

**Unlock:** the first time the player reaches the Sea (≈45 min). The button sits on the dock as a
glowing conch shell with a live preview: "Return to the Sea: +37 Pearls".

### 8.2 What resets and what stays

| Resets | Stays |
|---|---|
| Coins, shop upgrades, bait, rod gear, extra rods | Pearls and the Tide Tree |
| Zone progress (back to the Pond) | **Fish Log** (all marks), feats, records |
| Crew, Net, Aquarium, Almanac | Settings, statistics, cosmetics |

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
| Hit a 25 streak / 50 / 100 | 2 / 4 / 8 |
| 10 Perfects in a row / 25 | 4 / 8 |
| Catch a Pond King | 3 |
| Catch 3 Epic+ within 60 s | 5 |
| Catch a Cursed fish and keep the streak through the curse | 5 |
| Land a fish on all 4 rods within 2 s | 6 |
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
**11–18 ranks** on the first visit at the ×2 cost scale (§8.4). That is the "significantly better at the 2nd
prestige" moment.

### 8.4 The Tide Tree

A map of **58 skills with 146 ranks** around the Sea's Blessing: four branches and a column of **gates** that
unlock zones. A skill opens when a neighbour it hangs from is owned (some need that neighbour at rank 2 or 3).
Costs grow outward. Source of truth: `src/data/tree.ts`; listed costs are multiplied by `TREE_COST_SCALE` (×2).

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
| Steady Hands | 3 | 2/4/8 | A reeling pull can count twice: 15% / 30% / 50% chance | Sea's Blessing |
| Long Arm | 3 | 3/6/12 | Cast further: +10% / +20% / +35% | Steady Hands |
| Quick Wrist | 3 | 4/8/16 | Each ripple cuts more bite time: +0.10 s / +0.15 s / +0.25 s | Steady Hands |
| Eagle Eye | 3 | 3/8/16 | Wider Perfect window: +10% / +20% / +35% | Steady Hands |
| Tandem Reel | 1 | 6 | Reeling one fish also reels in your other hooked fish | Eagle Eye |
| Iron Grip | 3 | 6/12/20 | Each tap pulls harder in big-fish fights: +20% / +45% / +80% | Tandem Reel |
| Showtime | 3 | 6/12/22 | Perfect catches are worth more: +15% / +30% / +50% | Eagle Eye 2 |
| Double Hook | 3 | 10/18/30 | Perfects can land a second fish: 20% chance / 30% chance / 45% chance | Eagle Eye 2 |
| **Chain Reaction** (keystone) | 1 | 30 | A Perfect cuts every other rod's bite timer by 50% | Double Hook |
| Hot Streak | 3 | 4/8/16 | Higher streak multiplier cap: +0.5 / +1.0 / +1.5 | Steady Hands 2 |
| Momentum | 3 | 4/8/14 | Streaks hold longer before they fade: +1.5 s / +3 s / +5 s | Hot Streak |
| Second Wind | 3 | 6/12/20 | A fading streak drains more slowly: −30% / −50% / −70% | Hot Streak |
| **Fever** (keystone) | 1 | 20 | At streak 25, enter an 8 s Fever: instant bites, every hook Perfect. 60 s cooldown | Hot Streak 2 |
| Fever Pitch | 3 | 12/18/28 | Fever lasts longer: +2 s / +4 s / +7 s | Fever |

**Merchant (gold) — economy**

| Skill | Ranks | Cost per rank | Total effect at each rank | Requires |
|---|---|---|---|---|
| Haggler | 5 | 1/2/4/8/16 | Every catch is worth more: +25% / +50% / +75% / +100% / +130% | Sea's Blessing |
| Head Start | 3 | 3/8/20 | Start each run with coins: 1K coins / 20K coins / 1M coins | Haggler |
| Second Rod | 1 | 5 | Start every run with Rod #2 | Head Start |
| Skip the Pond | 1 | 15 | Start runs in the River with its travel paid | Head Start 2 |
| **Sea Legs** (keystone) | 1 | 40 | Start runs in the Sea | Skip the Pond |
| Regular Customers | 3 | 4/8/14 | Orders pay more: +30% / +65% / +120% | Head Start |
| Bulk Deals | 3 | 8/16/28 | Shop upgrades grow in price more slowly: growth −0.03 / growth −0.04 / growth −0.05 | Haggler 2 |
| Sponsor Deal | 3 | 6/12/20 | Rods, baits and crew cost less: −10% / −20% / −35% | Bulk Deals |
| Pawn Shop | 2 | 12/20 | Junk is worth a lot more: ×20 / ×60 | Haggler 3 |
| Beachcomber | 3 | 4/8/14 | Crates and gull pouches hold more coins: +50% / +100% / +200% | Pawn Shop |
| Gourmet Market | 3 | 8/16/28 | Rare and better fish are worth more: +15% / +30% / +50% | Pawn Shop |
| Pearl Eye | 3 | 10/18/30 | A run's coins turn into more Pearls: +10% / +20% / +35% | Gourmet Market |

**Naturalist (green) — luck and collection**

| Skill | Ranks | Cost per rank | Total effect at each rank | Requires |
|---|---|---|---|---|
| Lucky | 5 | 2/4/8/12/20 | More luck on every roll: +0.10 / +0.20 / +0.30 / +0.40 / +0.55 | Sea's Blessing |
| Almanac Memory | 1 | 4 | Mutations are unlocked from the start of every run | Lucky |
| Golden Touch | 3 | 10/18/30 | Golden fish are more common: ×2 / ×3 / ×4 | Almanac Memory |
| Strange Waters | 3 | 8/14/24 | Albino, Giant and Cursed fish are more common: +25% / +50% / +100% | Almanac Memory |
| **Cursed Affinity** (keystone) | 1 | 25 | Cursed fish lose their downside | Golden Touch or Strange Waters |
| Big Game | 3 | 8/14/24 | L and XL shadows are more common: +50% / +80% / +120% | Lucky 2 |
| Heavyweights | 3 | 5/10/18 | Every fish is heavier, so worth more and more often a trophy: +4% / +8% / +14% | Big Game |
| Storm Chaser | 3 | 6/12/20 | Less waiting between events: −15% / −30% / −45% | Big Game |
| Sharp Eye | 3 | 6/12/20 | Some lucky shadows glow before you cast (+0.5 luck when hooked): 12% glow / 18% glow / 26% glow | Lucky 2 |
| Second Opinion | 1 | 12 | Perfects roll three times and keep the best | Sharp Eye |
| Patience | 3 | 5/10/16 | A Rare is certain after a dry spell of catches (normally 45): 38 catches / 30 catches / 22 catches | Second Opinion |
| **Collector** (keystone) | 1 | 30 | Every finished Log page (a zone, all marks) gives luck +0.1 | Second Opinion |

**Crew (blue) — automation and idle**

| Skill | Ranks | Cost per rank | Total effect at each rank | Requires |
|---|---|---|---|---|
| Early Hire | 1 | 4 | The Nephew can be hired in the Pond for 500 coins | Sea's Blessing |
| Trained Crew | 3 | 6/12/20 | Crew ripple at 2/s and hook more often: +10% / +20% / +28% | Early Hire |
| Overtime | 3 | 6/12/20 | Crew catches are worth more: +20% / +40% / +70% | Trained Crew |
| Lucky Hats | 3 | 6/12/20 | Crew fish with more luck: +0.10 / +0.20 / +0.35 | Overtime |
| Net Memory | 1 | 5 | Start every run with the Net | Early Hire |
| Quick Net | 3 | 5/10/18 | The Net is ready again sooner: −15% / −30% / −50% | Net Memory |
| Bigger Tank | 3 | 4/8/16 | More aquarium slots: +2 slots / +4 slots / +6 slots | Trained Crew |
| Polished Glass | 3 | 6/12/20 | Aquarium fish earn more: +50% / +100% / +200% | Bigger Tank |
| Kept Fish | 2 | 10/18 | Keep aquarium fish through prestige: 3 fish / 5 fish | Bigger Tank 2 |
| Night Shift | 1 | 8 | Offline crew rate 25% → 60%, cap 8 h → 16 h | Trained Crew 2 |
| **Ripple Drone** (keystone) | 1 | 25 | Every waiting bobber gets 3 automatic ripples per second | Night Shift |

**Gates (purple) and deep-water skills**

| Skill | Ranks | Cost per rank | Total effect at each rank | Requires |
|---|---|---|---|---|
| Diving Bell | 1 | 15 | The Deep Sea can be travelled to | any 6 ranks |
| Night Eyes | 3 | 6/12/20 | The lantern reaches further in the Deep Sea: +20% / +40% / +70% | Diving Bell |
| Long Echo | 3 | 6/12/20 | Sonar is ready again sooner: −20% / −35% / −50% | Diving Bell |
| Pressure Hull | 1 | 45 | The Abyss can be travelled to | Diving Bell + any 26 ranks |
| Calm Nerves | 3 | 8/16/28 | Line tension builds more slowly in the Abyss: −15% / −30% / −50% | Pressure Hull |
| Siren Song | 2 | 10/20 | Less waiting between Deepmaw sightings: −20% / −40% | Pressure Hull |
| Leviathan Hook | 1 | 60 | The Deepmaw can be fought | Pressure Hull + any 64 ranks |
| **Tide Mastery** (keystone) | 10 | 20/25/30/35/40/50/60/70/85/100 | The sea itself pays you: every catch is worth more: +20% / +40% / +60% / +80% / +100% / +125% / +150% / +180% / +220% / +300% | Leviathan Hook |

Respec: free at any time on the Tree screen before the run's first cast; costs 5 Pearls (×2) afterwards.
Encourages build experimentation (an active Angler run vs an idle Crew run).

### 8.5 Run structure across the game

Measured with `tools/sim/campaign.ts` at v1.6 (24 seeds per profile; typical range, 10th–90th percentile):

| Run | Casual | Skilled | Pearls at end | Feel |
|---|---|---|---|---|
| 1 | Sea, 24–37 min | Sea, 9–18 min | 165–250 | Learning, discovery |
| 2 | Deep Sea, 25–35 min | Deep Sea, 13–18 min | 130–165 | "I'm so strong now" |
| 3 | Deep Sea, 19–26 min | Deep Sea, 12–18 min | 85–140 | Darkness and sonar |
| 4 | Abyss, 26–38 min | Abyss, 16–20 min | 100–155 | Pressure; first keystones |
| 5 and on | Abyss, 14–37 min | Abyss, 9–20 min | 85–175 | The build defines the run |
| The Deepmaw | Run 14–15 | Run 11–13 | — | The ending, a 5–12 min victory lap |

Target to the ending: **2.5–3.5 hours** for a skilled player, 4–5 for a casual one. Measured: casual
4.3–5.0 h and skilled 2.6–3.0 h over 24 seeds each. The rows for runs 2 and on are from v1.6. Visits to the Tree buy
several ranks nearly every time (casual leave empty-handed once at most). A second
prestige layer (e.g. "Tides" resetting Pearls for a meta currency) is **out of scope** unless playtests
show the game ends too soon.

---

## 9. Pacing targets (the economy simulator checks these)

| Metric | Target |
|---|---|
| First catch | ≤ 5 s from load |
| First purchase | ≤ 20 s |
| Longest gap with no affordable purchase (run 1) | ≤ 120 s; flag if > 180 s |
| Gap between reveals (run 1) | 3–10 min |
| Run 1 to Sea / prestige unlock | 45 min (±10). Measured at v1.9: casual 24–37 min, faster than this aim (open: §15) |
| Run 2 time to reach the River | ≤ 40% of run 1's |
| Active vs crew-only income | Active (skilled) ≥ 2.5× crew-only at equal progress |
| Perfect rate, casual / skilled player | ~50% / ~85% in the sim (assumed aim error 0.1 s / 0.05 s; check against real play) |
| Flawless rate, casual / skilled player | ~10% / ~65% of catches in the sim, same assumption |
| Time between Rare+ catches (run 1, active) | ~20–40 s early, ~10 s late |
| First Legendary | Run 1, typically 25–40 min |
| First Mythic | Run 2–3 for most players |
| Ending | 2.5–3.5 h skilled, 4–5 h casual |

Simulator profiles: `casual`, `skilled`, `idle` (see the `economy-sim` agent).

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
│ K              [dock / boat, rods, cooler]                    │
│ [Shop] [Bait] [Gear] [Log] [Crew] [Travel] [Tree]             │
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
- Hook: rod bend, line snap-taut, short screen shake (scales with rarity).
- Fish leap: the 3D fish arcs out of the water, spins, droplets.
- Coins: a value pop at the catch point, coins arcing into the counter, the counter rolling up (not jumping).
- Streak: the meter fills, the number punches on each increment, tier-up flourishes.
- Fish that gets away: a sad "plip", no harsh red screen.

### 10.2b Panels

- Fish Log cards and catch cards show a **portrait** of the fish, drawn from its pixel sprite
  (`fishPortrait` in `src/r2d/fishart.ts`); undiscovered entries show its black silhouette. Log marks are labelled
  chips (Caught, Rare+, Legend+, Trophy, Albino).
- Every shop, bait and gear row has an **icon badge** (`src/ui/icons.ts`).

### 10.4 Pixel-art UI (board theme)

The HUD and panels match the pixel board (`body.pixel-ui`, always on since v1.0):
- Font: **Pixelify Sans** (SIL OFL 1.1, `public/fonts/`); small text set 1–2 px larger to stay readable.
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
- The fight bars sit just above the dock so they never cover the angler.
- **Wood theme (v1.2):** the frames and buttons are the Ninja Adventure pack's Wood UI (CC0,
  `public/art/na/ui/`), so the HUD matches the pack board. The side panel, pop-ups, HUD pills, catch
  cards and the orders board use the pack's orange wooden nine-patch frame (CSS `border-image`, ×3 for
  big frames, ×2 for small ones) around dark walnut panels; rows are lighter walnut planks with a gold
  edge when affordable and an olive tint when maxed. Tabs and buy buttons are the pack's orange plank
  button (normal, hover, pressed, disabled frames); the close and danger buttons are tinted red.
  Sliders use the pack's grabber and check boxes the pack's check box. The navy colours above stay
  only as fallbacks.

### 10.5 Onboarding: tips at the right moment (v1.3)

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
  between tips (1 s on the Tide Tree). The first bite and the first fight run at 0.5× speed while their tip is up.
- Tips inside the side panel put their bubble outside the panel, so the row stays readable.
  Buttons stacked in the lower-left corner (Return to the Sea, Sonar, Net) get their bubble to the
  right, kept above the tab bar; a tip can also pick its side. While the Tide Tree screen is open only
  its own tips show; the rest wait.

| When | Tip |
|---|---|
| Start | Click the water → click near the bobber (3 taps) → click when the ring turns gold → click on gold to pull it in |
| First catch | Coins sell by themselves (points at the coin counter) |
| Streak 3 | What the Streak does |
| Each new tab (Shop, Bait, Gear, Fish Log, Travel, Tide Tree) | Points at the tab until it is opened |
| Shop first opened | Points at an affordable upgrade: buy one |
| Rod #2 bought | Click the water again for the second bobber |
| Fish Log open + Pearls banked | What banked Pearls are |
| Orders card appears | Fill it for coins, ↻ swaps it |
| First crate, gull, big-fish fight, aquarium offer, event, bonus, Net, Sonar | One tip each, on its first appearance |
| Return to the Sea available | What prestige gives, and that there is no rush |
| Tide Tree first opened | What the Tree is (points at Pearls) → click a glowing skill (the bubble stays clear of the other choices) → how to zoom and look around → how to get back to fishing |
| Arriving at the River, Sea, Deep, Abyss | What is different there (later visits get the old toast) |

Settings has **Show tips** (off brings back the old one-line toasts for unlocks) and **Replay tips**.
Saves from before v1.3 mark what the player has already seen, so returning players are not re-taught.

### 10.3 Accessibility

- Space hooks and reels, so the game is playable one-handed.
- Timing is a bonus, never a gate: a mistimed click still hooks or pulls, and there are four breaths to click in.
- Colour-blind safe rarity: each rarity also has a distinct shape/icon and sound. Icons: Common ●, Uncommon ◆, Rare ▲, Epic ★, Legendary ✹, Mythic ❖ (beside every rarity name); the catch stinger rises with rarity.
- Screen shake and flash intensity sliders.
- A click-rate cap (8/s per bobber) plus Ripple Drone late game, so the game never demands sustained spam.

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
- **Angler and crew** are pack characters (16 × 16, 4 facings × 7 animation rows): the angler is the
  straw-hatted fisher (OldMan3), the Nephew is Boy, the Old Salt is Hunter, the Diver is Eskimo.
- Small props the pack lacks (bobber, gull, rod holder, bucket, crate, tank, lantern, buoys) stay
  hand-pixelled in `src/r2d/sprites.ts`; the rod and line are drawn as pixel lines.
- Silhouette first: every fish must be identifiable from its shadow plus its leap at a glance.

### 11.2 The board (view and layers)

- **Top-down board**, like a framed table game: the whole fishing spot fits the window, drawn at about
  **190 art pixels tall** (a whole-number pixel size: 4 device pixels at 720p, 6 at 1080p) and scaled
  up with hard nearest-neighbour pixels. One metre is ~6.7 art pixels, so a 16 px pack tile is about
  2.4 m and the pond sits in a frame of woods; the near bank is just above the tab bar.
- **Zones** (`src/r2d/board.ts`, painted once per zone from `src/r2d/pack.ts`): the zone's water shape
  is sampled at every tile corner, and each tile takes the pack's shore tile for its four water/land
  corners (marching squares: outer corners, edges, inner corners, open water). The Pond and River get
  grass tiles, lily pads, reeds on the bank, and scenery scattered with spacing (big trees in the far
  woods, smaller trees, bushes, flowers and rocks). Open water darkens in two soft steps away from the
  shore, and each zone tints its water (the Sea deeper blue, the Deep and Abyss near black). The pier
  is the pack's plank tile with a dark outline and posts; the Sea, Deep and Abyss use the pack's boat.
- **Every frame** (`src/r2d/view.ts`, a 2D canvas): the pack's animated ripples popping up across the
  water, fish shadows rasterized pixel by
  pixel at any heading with a tail wiggle (glow rim for lucky fish), ripples as pixel rings, bobbers,
  the lure ring and the bite countdown arc, the reel glow, tap pips and boss targets, rod lines that sag when
  slack and go taut when hooked, angler and crew poses by rod state, the catch leaping to the dock as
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
  upper body settles a pixel) on their own clocks, so the crew never move in step. Idle: they glance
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

Pond: dragonflies hovering over the far water, drifting petals. River: leaves riding the current.
Sea: marker buoys bobbing on the swell, drifting kelp rafts, whitecaps on the crests. Pond, River
and Sea: drifting cloud shadows, sun glints, and a fish that jumps far from the lanes every 5–12 s.
All decorative and kept away from the casting lanes. In the 2D board (v1.0): Pond dragonflies, River leaves, Sea buoys and faint coral under the water, a fish jumping (its own sprite) every 5–12 s, and marine snow in the Deep and Abyss.

### 11.5 Performance targets

60 fps at 1080p on integrated graphics; ≤ 40 MB total download for the web build (v1.0: 289 KB).

Measured (v1.1, 1280×720, 320×180 art pixels): a frame costs 0.12 ms (Sea) to 0.24 ms (Deep);
painting a zone's static layers takes 16–54 ms once, on travel.

---

## 12. Audio

- **Music:** one loop per zone (upbeat lo-fi / surf-pop for the shallow zones, ambient synth for the
  deep ones), built in **stems** so the streak tiers add layers (percussion at 10, bass at 25, lead at 50, a choir at 100).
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
  Rendering interpolates between sim steps.
- **Data-driven:** species, rarities, upgrades, bait, zones, events, tree nodes and feats are typed
  tables in `src/data/`. The economy simulator (`tools/sim/`, run with Node) imports the same tables and `src/sim`.
- **RNG:** a seeded PRNG per stream (rolls, shadows, events), so bugs and sim runs are reproducible.
- **Save:** `localStorage`, versioned JSON, written every 10 s and on prestige / tab hide; one migration
  function per version. Export/import save as text (players love it, and it helps testing).
- **Input:** pointer events raycast onto a water plane; per-bobber hit circles in world space; a 0.2 s input buffer.
- **Debug API:** `window.__ll` — `step(dt)`, `grant(coins)`, `pearls(n)`, `forceRarity(r)`, `seed(n)`,
  `reveal(id)`, `zone(id)`, `state`. A dev overlay (F3) shows fps, draw calls, income/s, time since last purchase.
  Trailer capture: F8 hides all UI; while it is on, M makes the player's next catch a Mythic.
- **Steam later:** wrap the web build (Electron or Tauri), add Steam achievements mapped to feats, cloud save.

---

## 14. Build plan

**Decision (v0.2): the target is the full game in this document, not a prototype.** The phases below
are the build order; each one ends in a playable, saved build and is checked (economy sim + playtester)
before the next starts. Nothing is cut from §4–§13.

### Phase 1 — Core loop and the Pond
- 3D Pond scene: water shader, dock, **the visible angler character** with its animations, set dressing.
- The full core loop: cast, lure ripples, breathing ring, ring pulls, reel fight
  for Epic+, escalating reveal, streak with decay and tiers, multiple rods.
- The roll: Pond species + junk, all 6 rarities, sizes and trophies.
- Pond shop, bait and gear; Rod #2; Fish Log; Feeding Frenzy; full juice (§10.2); Pond SFX and music.
- Save/load, debug API, dev overlay; the economy simulator from day one.
- **Check:** a first-time player plays 10+ minutes unprompted; the sim hits the §9 Pond targets.

### Phase 2 — River, Sea and prestige
River and Sea with their gimmicks, Net, Crew, mutations (Almanac), gulls, Aquarium, the remaining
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
| Click fatigue / strain | 8 clicks/s cap per bobber, optional Space hook, an untouched line reels itself, Ripple Drone and Crew later. **Watch this in playtests:** since v1.7 the game asks for more tapping than before |
| Autoclickers trivialise lure | The rate caps (8/s luring, 12/s reeling). An autoclicker catches fish but almost never a Perfect |
| Multi-rod play becomes unreadable | Rods are colour-coded; each hooked fish shows its own taps left; max 4 rods |
| Reel fights feel like a tax | Short, generous, Epic+ only (Abyss excepted), and the rarity glow makes them exciting |
| 3D web performance | Shadows as decals (3D fish only on hook), one material, low-poly budgets, a perf overlay from day one |
| Theme reads as "cozy fishing" | Loud, fast trailer and capsule art; rarity colours and numbers on screen in every shot |

### Open balance questions

- **Run 1 is quicker than planned.** With few misses, casual players reach the Sea in 24–37 min, not 45. Kept for now:
  a brisk first run fits "never wait", and the campaign length is on target.
- **Crew may be too weak.** They earn 1–10% of a skilled player, not the intended 30–40% (§7.6). Raising them helps idle
  play and casual players, and would shorten the campaign, so it needs its own sim pass.

### Review decisions (2026-12-15)

| # | Question | Decision |
|---|---|---|
| 1 | Title | Keep **Lucky Lure** as the working title for now |
| 2 | Prototype scope | **No prototype:** build the full game as designed, in the §14 phase order |
| 3 | Angler character | **Visible** angler character on the dock / boat (§11.2, §11.3) |
| 4 | Reel fights | **Keep** them for Epic+ (all Rare+ in the Abyss), as in §4.5. Changed in v1.7: still there, but won by tapping instead of holding |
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
