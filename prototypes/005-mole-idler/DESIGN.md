# Molehill Millionaire: Design Doc (v0.6, built, re-skinned as a video-arcade cabinet; numbers match js/data.js)

A whack-a-mole **idle incremental**. You start by tapping moles for cash, hire a crew of Whack-Bots who swing on their own (and miss), grow the board, and end each **run** for **Gold Tokens** that buy permanent upgrades in the **Workshop**. The game has no ending and no win state: it goes on as long as you like. Once you own King's Burrow the **Mole King** visits on his own as a recurring boss and pays a big cash prize when beaten (about an hour in for an active player).

It reuses the core idea of 004 Mole Whacker (and its CC0 sounds), but it is a different game with its **own look**: an upright **video-arcade whack-a-mole cabinet** (neon magenta, cyan and yellow on black), with Whack-Bots (little arcade robots with mallets) instead of garden gnomes, drawn on a canvas. It is a whole machine with a marquee, side art and a control panel, not 004's purple arcade room, and it has new mole art. 004 is a roguelite where your reflexes are the engine. Here the engine is the crew and the board, and your taps are the spice.

Research behind it: Gambler's Table, This Ain't Even Poker Ya Joker, Click the Button, plus the cost and prestige math of AdVenture Capitalist, Cookie Clicker and Realm Grinder. Every number in this doc is meant to live in `js/data.js` (one `TUNING` object plus content tables), so the doc and the build stay in sync.

### Old name → new name (the carnival re-skin, then the arcade re-skin, 2026-12-14)
Earlier notes, the sim output and the code use the garden names. Ids in code never changed, so saves and balance are intact. Only display text did. The right-hand column is the arcade look (the latest).

| Garden look (before) | Arcade look (now) | Code id |
|---|---|---|
| Golden Shovels, "Shovels" | **Gold Tokens**, "Tokens" | `shovels`, `shovelsEarned` |
| Gnomes, "Hire Gnome" | **Whack-Bots** ("bots"), "Build a Bot" | `gnomes` |
| Veteran (gold hat) | **Gold Bot** | `vet` |
| newspaper (idle pose) | **power-save** | pose `paper` |
| Gnome School / Gnome Guild | **Bot Calibration** / **Bot Guild** | `gnomeSchool`, `gnomeGuild` |
| Lawn (tab, branch) | **Board** | `lawn` |
| Dig Hole | **Add Hole** | `holes` |
| Mole Bait | **Pop-Up Springs** (respawn faster) | `bait` |
| Fertilizer | **Prize Payout** (+20% cash per level) | `fert` |
| Soft Soil | **Slow Springs** (moles stay up longer) | `soil` |
| Lures ("Zippy lure") | **Mole Packs** ("Zippy Mole Pack") | `lure:zippy` |
| Auto-Lure / Auto-Digger | **Auto-Pack** / **Auto-Builder** | `autoLure`, `autoDigger` |
| The Toolshed (pegboard) | **The Workshop** (an UPGRADE select screen; blueprints are "upgrades") | `shed` |
| Pre-dug Lawn | **Pre-built Board** | `preDug` |
| Bait Bucket | **Spring Kit** | `baitBucket` |
| Fertile Ground | **Rigged Payouts** | `fertileGround` |
| Big Lawn / Rich Lawn | **Big Board** / **Rich Board** | `bigLawn`, `richLawn` |
| Lawn fork | **Board fork** | fork `C` |
| sunset (End Season) | **CASH OUT**: a confirm sheet, then the next run starts at once under a short CRT power-cycle flicker and a "+N CREDITS" callout. No Seasons, no waiting screen | `cashOut` (alias `endSeason`) |
| Frenzy, Frenzy Drum, Frenzy Starter | **Fever**, **Fever Drum**, **Fever Starter** (the FEVER power bar) | `frenzy`, `drum`, `frenzyStarter` |
| HUD: Cash / Season / Tokens / Rep | **1UP** / **CREDIT** / **REP**, plus the new **HI-SCORE** (the Season counter and clock are gone) | `run.cash`, `meta.season`, `meta.shovels` |
| "The show's over" credits (the old ending) | gone: the **HIGH SCORES** sheet (trophy button in the HUD, any time) | `showScores` |

Renamed in the no-Seasons change: Zippy Season, Spooky Season and Hard Hat Season are now **Zippy Start**, **Spooky Start** and **Hard Hat Start** (ids unchanged). Unchanged: Break Room, Night Shift, Overtime, Thunder Clap, Twin Hammers, Mole Families, King's Burrow.

## How to run
- Part of the Prototype Lab (`prototypes/005-mole-idler/`). Open it from the lab home page, double-click `index.html`, or run `python3 -m http.server 8000` from the lab root and open http://localhost:8000/prototypes/005-mole-idler/.
- **Saving** uses the lab's save helper: one `localStorage` key, `prototype-lab:005-mole-idler:save-v1`, holding `{ v, savedAt, state: { meta, run, rng } }`. See "Save data" below and the README.
- Press `` ` `` (backquote) or F2 for the **dev panel**: cheats, a time skip, live economy readouts and a **balance simulator**.

## Pillars
1. **Every bonk pays.** Every hit that lands pays cash right away, with a crunchy sound and a number. There are no dead clicks.
2. **A lovable, fallible crew.** Bots swing on their own and visibly miss, in funny ways. Accuracy is a stat you can *see* working.
3. **A two-sided board.** Mole **supply** (holes, respawn, mole types) and smashing **demand** (bots, speed, accuracy, power, your hand) take turns being the bottleneck. The HUD always says which one it is.
4. **The hand stays special.** Golden Moles are hand-only. Your taps feed Frenzy and the Foreman's Bonus, and only your hand can knock off the King's crown. An active player should earn about 2× an idle one, not 10× and not 1×.
5. **Endless, with a boss that pays.** A pure incremental like Click the Button or the Gambler's Table: no ending, no win state, you stop when you want. The Mole King is a recurring boss event that visits for coin; he never ends or blocks anything.
6. **Readable at every scale.** Capped effects, merged floating numbers and pooled sprites on one canvas, so the late game never turns into the unreadable, laggy mess Gambler's Table and Click the Button get criticised for.

## What we took from each reference

| Game | What it does | What we used (and what we designed against) |
|---|---|---|
| **Gambler's Table** | Flip coins; helpers arrive after about $5 and get "faster, stronger and smarter"; special coins reward manual play; you "sacrifice" a run for talent points in a big tree. Criticised for a late-game slowdown, unreadable chaos, high-tier coins made irrelevant by oxidation, and a weak skill tree | Crew stats **Speed, Power, Accuracy, Smarts**. Hand-only **Golden Moles**. **Cash Out** = sacrifice. **Workshop** = Sacrifice Bush, but small (39 nodes) and every node changes how a run plays. **Against:** hard caps on effects and pooled DOM (see "Performance budget"); every mole tier is scaled by the same multipliers, so old tiers never become worthless. |
| **This Ain't Even Poker, Ya Joker** | Auto-flip in the first minutes; more decks play more hands in parallel; features revealed gradually; a deal with Mary the Fairy resets for Poker Chips; 1B coins beats the Jester (a fast run takes about 1 hour). Criticised for no tutorial, a tree where you end up buying everything, and an antagonist who barely appears | Holes and bots are the parallel "decks". **Progressive disclosure:** tabs and cards unlock with visible money goals. **A known boss:** the Mole King is named on the first Cash Out screen and shown as a silhouette in the Moles tab until King's Burrow is owned. **Against:** short **coach tips** for every new system; **three forks** in the Workshop (pick one side) and a tree that costs about 1.5× what you hold at the end of run 5, so choices matter. |
| **Click the Button** | Click for chests; an autoclicker mid-game; a short game (about 2 hours) with a real ending and sincere credits. Criticised for no batch actions ("thousands of manual pulls"), 30,000-draw achievements, an early rebirth that felt hollow, and lag with many objects | **Endless by choice (the user's call): no ending and no credits; the stats and HIGH SCORES live in a sheet you can open any time.** **Buy ×1 / ×10 from the start, Max for 1 Token**, and auto-buyers in the tree. **No grind achievements.** **Against the hollow rebirth:** Cash Out is locked until $25,000 the first time. A first run pays about 30 Tokens and the first ring of nodes visibly changes run 2 (5 holes, 2 bots, Zippy Moles, $1,000 start). |
| **AdVenture Capitalist** | `cost = base × rate^owned` with rate 1.07–1.15; ×2 milestones at 25/50/100 owned; angels = sqrt of lifetime earnings | The same cost curve (1.15 for most lines). ×2 milestones at 25/50/100 on the three uncapped lines. A **lifetime** sqrt prestige currency. |
| **Cookie Clicker** | Clicks can pay a % of CpS; Golden Cookies and Frenzy; lifetime-based prestige | The **Foreman's Bonus** (each hand hit pays a % of crew income). **Golden Moles** and **Frenzy**. Lifetime cash for Tokens. |
| **Realm Grinder** | Gem thresholds rise linearly (triangular), so gems ≈ sqrt; every gem gives +2% income | The user's ladder ($100, then +$300, then +$500…) is the same shape. **Reputation:** every Token ever earned gives +2% cash, even after you spend it. |
| **004 Mole Whacker** | Mole roster and SVG art, CC0 sounds, a quiet board where spawn rate is a power stat, coach tips, a dev panel and a bot balance sim | Moles, art and sounds copied (see "Art and sound reused"). **Supply is something you buy** (holes, springs), never free. Coach tips, the dev panel and the sim work the same way. |

## Core loop
```
ONE NON-STOP RUN (nothing ever waits for a click)
  tap moles ──▶ cash ──▶ shop (Hand / Crew / Board / Moles / Workshop)     lifetime cash ──▶ GOALS unlock cards and tabs
     ▲                      │
     │      more holes, faster respawn, new mole types  (SUPPLY)
     │      more bots, speed, power, accuracy, smarts (DEMAND)
     └──────────────────────┘
  all cash ever earned ──▶ Gold Tokens (shown live: "+N now, next at $X")
  CASH OUT (optional, your choice) ──▶ keep Tokens, Workshop, Reputation; the board resets and the NEXT RUN IS LIVE AT ONCE
                                                           │
  WORKSHOP tab (buy nodes with Tokens, any time; a run-start node applies to the run in progress too)
                                                           │
             King's Burrow node ──▶ the Mole King VISITS on his own (when this run's earnings reach his mark: $1M, then x5 per visit)
                                                           │
                                  beat him ──▶ big cash payout        time runs out ──▶ he slips away (no penalty)
```
- **There are no Seasons.** A run never ends by itself and nothing pauses it. The **Cash Out** button sits in the HUD at all times and shows "+N TOKENS". Cashing out is the prestige: it grants the pending Tokens, resets the board and starts the next run in the same instant, with a CRT power-cycle flicker of about 1.1 s and a "+N CREDITS" callout over the live board. The player never has to press anything to continue.
- **First Cash Out only:** the button is locked until $25,000 has been earned in the run ("CASH OUT AT $25K"), so the first reset is never hollow.
- The button **glows** when cashing out now would add at least 50% to the Tokens you have ever earned (the first time: at +30). This is advice, never forced, and the game never cashes out for you (not in a hidden tab either).
- After the **first** Cash Out the shop switches to the Workshop tab by itself, with a coach tip ("Spend Gold Tokens here. Upgrades are permanent."): no modal, no click.

## The board (supply)
- The board is a 4×4 grid of 16 spots. You start with **3 holes** (the middle spots). The rest are blank panels with a small marker on the next spot to open.
- **Each hole runs its own cycle:** empty → after the **respawn delay** a mole pops up → it stays up for its **up-time** → it is knocked out (KO) or it escapes → the hole is empty again.
- Respawn delay starts at **3.0 s** and gets ×0.9 shorter per Pop-Up Springs level (15 levels, minimum 0.62 s).
- **Supply** ≈ holes ÷ (respawn delay + time a mole stays up). When moles are caught fast (about 0.6 s), a fresh board makes 3 ÷ 3.6 = **0.83 moles/s**. A full board (16 holes, 0.62 s respawn) makes about 12 moles/s.
- A mole the crew can't finish **blocks its hole** until it escapes. Tough moles you can't crack reduce supply. That is the cost of luring them too early.
- **Spawn mix:** each unlocked type has a weight. The pool is weighted random, rolled with the seeded RNG.

## Moles
Every mole type has a **value**, paid when it is knocked out. Each hit pays `value × (HP removed ÷ max HP)`, where the HP removed is capped by the HP the mole has left. So a whole mole always pays exactly its value, whatever your damage: **overkill pays nothing extra, and more damage never raises the cash per mole**. A 1-HP mole pays its full value on one tap; a 6-HP Hard Hat pays a sixth of its value per HP removed. Damage dealt is still `max(1, damage − armor)`; it only decides how many hits a knock-out takes (and so how fast you clear the board).

| Mole | Look | HP | Armor | Evasion | Up-time | Value | Weight | How you get it | Its effect (what it tests) |
|---|---|---|---|---|---|---|---|---|---|
| Mole | brown and round, pink nose, a clump of dirt on its head | 1 | 0 | 0% | 2.5 s | $5 | 100 | start | The filler. |
| Zippy Mole | sky blue, racing goggles, afterimage trail | 1 | 0 | 25% | 1.2 s | $10 | 60 | Mole Pack $300 (goal $250) | **Fast:** ducks before slow swings land. Tests **Speed**. |
| Hard Hat Mole | orange miner's helmet with a lamp | 6 | 2 | 0% | 3.0 s | $30 | 45 | Mole Pack $3,000 (goal $2K) | **Armored:** weak hammers barely dent it (sparks, a clank); the helmet flies off on the KO. Tests **Power**. |
| Piggy Bank Mole *(new)* | pink and round, a coin slot on top, a curly tail | 12 | 0 | 0% | 4.0 s | $80 | 20 | Mole Pack $150,000 (goal $150K) | **Money bag:** every hit shakes out a coin; the KO smashes the bank in a coin fountain. Most of its value is the KO, so letting it escape hurts. Tests ganging up (**Power**, Smarts III). |
| Mama Mole | lavender, flower bonnet | 2 | 0 | 10% | 2.2 s | $40 | 30 | Mole Pack $300,000 (goal $300K) | **Family:** her KO pops 2 Baby Moles into empty holes. More **supply**. |
| Baby Mole | tiny and pastel, a pacifier | 1 | 0 | 30% | 1.0 s | $8 | – | from Mama | Fast, easy hand fodder (**Speed + Accuracy** for bots). |
| Jumpy Mole | teal, spring shoes | 3 | 0 | 40% | 2.0 s | $120 | 35 | Mole Pack $1,250,000 (goal $1.25M) | **Hops:** every hit that doesn't KO it makes it jump to another empty hole (up-time resets to 1.0 s), so swings aimed at the old hole whiff. Tests **Accuracy + Smarts**. |
| Lucky Mole *(new)* | green, a four-leaf clover sprouting from its head, sparkles | 2 | 0 | 35% | 1.4 s | $90 | 12 | Mole Pack $1,500,000 (goal $1.5M) | **Lucky Break:** its KO gives 10 s of crew accuracy +25 and all cash ×1.5 (more Lucky KOs add time, up to 30 s). Clover confetti, a green tint on the board. Easy for the hand, hard for bots. |
| Ghost Mole | translucent blue-white, a wobbly tail, flickers | 2 | 0 | 70% | 1.8 s | $300 | 25 | Mole Pack $3,750,000 (goal $2.5M; needs the **Spooky Start** node) | **Spooky:** flickers half-transparent. A crew needs 165 accuracy to hit it 95% of the time. Tests **Accuracy**. |
| Iron Mole | a steel knight's helmet with rivets | 40 | 10 | 0% | 5.0 s | $800 | 15 | Mole Pack $25,000,000 (goal $10M; needs **Royal Rumours**) | **Tank:** blocks a hole for 5 s if you can't crack it; sparks on every hit. Tests **Power**. |
| Golden Mole | gold with glints, a soft light beam from the sky | 3 | 0 | hand only | 1.5 s | 30× your best mole | event | unlocked by the **$1K goal**; each normal spawn then has a 0.4% chance (0.8% with Golden Eye), no timer | **Hand only:** bots never swing at it ("star-struck"). Pays 30× the value of your best owned mole type, with its value upgrades, split over its 3 HP; a KO also fills 50% of the Fever bar. Tests **your hand**. |
| Bomb in Disguise | a black bomb wearing a fake nose and glasses, fuse sparking | – | – | – | 2.5 s | – | 8 | joins the mix at the **$10K goal** (Bomb Sense) | **Don't hit it.** Tests **Smarts I**. |
| The Mole King | purple robe, a huge crown and sceptre; fills the middle 2×2 | see "The Mole King" | | | | | | **Visits on his own** (needs **King's Burrow**) when this run's earnings reach his mark | Everything. |

- **12 kinds of mole** (plus the King). Each one has its own look and its own effect, and each one asks the player to buy something different.
- **Piggy Bank and Lucky Moles were added after the worked example below.** The balance sim re-checks the pacing with them in.
- **Mole Packs** are one-time purchases in the Moles tab. Each one has an **on/off switch** afterwards, so luring Iron Moles too early is a mistake you can undo.
- **Value upgrades:** every type you own has a "<Type> Value" card in the Moles tab (the plain Mole's from the start, the others once you own the type's Mole Pack; Baby's with Mama). Level L pays `base × (1 + 0.2 × L)`, then ×2 at levels 25, 50 and 100. The next level costs `price × 1.3^L`. Prize Payout, Reputation, Fever, Lucky Break and Gold Rush multiply the value; they never come from damage.
- **Golden Mole worth:** `30 × your best owned type's value (with its upgrades) × M`. The chance is small on purpose: 30× the best mole is a lot.
- **Bomb:** if a bot hits it, that bot is knocked out for 6 s (soot, stars, no cash lost). If your hand hits it, your hammer is dazed for 1.5 s and the Frenzy meter loses 25%. Untouched, it fizzles after 2.5 s.
- **Not reused from 004:** Snack Mole (stamina) and Thief Mole (tickets) have no job in an idle game.

## The crew (helpers) and hit chance
Bots stand on a rail along the board's front edge. When one is ready, it picks a target, hops to the hole, swings, and hops back.

| Stat | Start | Upgrade | Cap |
|---|---|---|---|
| **Bots** | 0 | Build a Bot | 25 (Swarm fork 40, Elite fork 15) |
| **Swing time** | 1.7 s | ×0.93 per Crew Speed level | 0.5 s (17 levels) |
| **Power** (damage) | 1 | +1 per level; ×2 at levels 25/50/100 | none |
| **Accuracy** | 65 | +5 per level; +10 for the whole crew at 10 and at 20 bots | none (hit chance is capped instead) |
| **Smarts** | 0 | 3 one-time levels | 3 |

- **The swing:** the hammer lands 20% into the swing time (0.34 s at the start, 0.1 s at max speed), then the bot recovers for the rest.
- **Hit chance** = clamp(accuracy − mole evasion, **5%**, **95%**), rolled when the hammer lands, with the seeded RNG. Even the best crew misses 1 swing in 20, so whiffs never disappear.
- **Two kinds of whiff,** and both are shown:
  - **Too late:** the mole ducked, jumped or was knocked out by someone else before the hammer landed. The bot bonks the dirt; dust and a "?!" bubble.
  - **Missed roll:** the hammer lands beside the mole. Three random gags: the bot hops on one foot holding its toe, the hammer bounces into its own face, or it spins around dizzy. The mole blows a raspberry.
- **Idle bots** (no target) sit in power-save mode on the rail. A row of power-save screens means you need more moles.
- **Targeting by Smarts:**

| Level | Name | Price | Shown when | Effect |
|---|---|---|---|---|
| 0 | – | – | – | random mole that is up (never Golden) |
| I | Bomb Sense | $5,000 | you have 10 holes (bombs start) | never swings at bombs |
| II | Big Game | $60,000 | Smarts I owned | picks the mole with the best `value × hit chance` that will still be up when the hammer lands |
| III | Teamwork | $750,000 | Smarts II owned | no two bots go for a mole that one landed hit would finish; spare bots gang up on the toughest mole |

**Hit chance at a glance:**

| Mole (evasion) | Accuracy 50 | 75 | 100 | 150 |
|---|---|---|---|---|
| Mole, Hard Hat, Iron (0) | 50% | 75% | 95% | 95% |
| Mama (10) | 40% | 65% | 90% | 95% |
| Zippy (25) | 25% | 50% | 75% | 95% |
| Baby (30), the King (30) | 20% | 45% | 70% | 95% |
| Jumpy (40) | 10% | 35% | 60% | 95% |
| Ghost (70) | 5% | 5% | 30% | 80% |

## Your hand (manual tap systems)
- **Your hand never misses:** tapping a mole always hits (evasion is a crew-only stat). Armor still applies unless you own Heavy Head.
- **Tapping dirt costs nothing.** You get a small dust puff and no penalty; this is an idle game.
- **Hammer Power** (goal $2K, with the Hard Hat Pack): +1 hand damage per level; ×2 at levels 25/50/100/150/200. Damage only makes tough moles (armor, many HP) go down faster; it never raises what a mole pays.
- **Foreman's Bonus** (goal $4K): each hand hit also pays **+1% of crew income per level**, max 4 levels. "Crew income" is the crew's $/s over the last 30 s, without Frenzy or Golden payouts. At 2.5 hits/s and level 4, that adds +10% of the crew's income. This is what keeps taps worth it after automation (Cookie Clicker's % of CpS per click).
- **Fever** (Fever Drum, goal $1K):
  - Each hand hit adds 1/80 of the meter. The meter drains 3% per second after 2 s without a hand hit.
  - When full: **FRENZY** for 6 s (Frenzy Drum: +1 s per level, up to 13 s). **All cash ×2**, crew included. The board glows gold and the bots dance on the rail.
  - At 2.5 hits/s, Frenzy is up about 16% of the time (6 s) to 29% (13 s), so it is worth about ×1.16–1.29.
- **Golden Moles** are hand-only (see Moles): 30× the value of your best owned mole type, a rare spawn chance instead of a timer.
- **Point & Bonk** (Workshop): tapping a mole marks it for 2 s. Idle bots go for marked moles with +25 accuracy. Your hand directs the crew.
- **Thunder Clap** (Workshop): a button under the Frenzy meter, or Space. (Not a two-finger tap: multi-touch already hits two moles.) All moles freeze for 3 s (they can't duck, evasion halved). Cooldown 45 s.
- **The King's crown** can only be knocked off by hand (see "The Mole King").
- **Fair tapping:** at most 12 hand hits per second count (multi-touch allowed). This keeps autoclickers and performance in check.
- **Keyboard (desktop):** `1 2 3 4 / Q W E R / A S D F / Z X C V` map to the 4×4 board; the Big Board's fifth column is `5 T G B`.

**Target share of income from the hand** (including Foreman's Bonus, Frenzy and Golden Moles), for an active player (about 2.5 hand hits/s):

| When | Hand share of active income | Active ÷ idle income |
|---|---|---|
| Run 1, 0–3 min | 90–100% | ≥ 5× (nothing is automated yet) |
| Run 1, 6–10 min | 45–55% | about 2× |
| runs 2–5, mid-run | 35–50% | 1.7–2.2× |
| Never below | 30% | 1.5× |

## Cash formula
```
mole pays   = Value[type] × (HP removed ÷ max HP) × M      (per hit; HP removed is capped by the HP left, so a whole mole pays Value × M)
Value[type] = base value × (1 + 0.2 × Value level), ×2 at levels 25 / 50 / 100
M           = Prize Payout × Reputation × Goal bonus × Fever (×2 while on) × Lucky Break (×1.5) × node bonuses (Rich Board ×1.5, Shiny ×10, Gold Rush ×5)
crit        = a Lucky Strike crit pays ×5 on that hit (and hits for ×10 damage)
hand extra  = Foreman% × crew income           (per hand hit, ×2 during Fever)
Golden      = 30 × best owned Value × (HP removed ÷ 3) × M     (hand only, no Fever)
King        = a lump sum when he is beaten (his hits pay nothing)
```
- **Prize Payout** = 1 + 0.2 × level, then ×2 at levels 25/50/100.
- **Reputation** = 1 + 0.02 × min(Tokens ever earned, 50) + 0.0022 × (Tokens ever earned above 50).
- **Goal bonus** = 1 + 5% for every endless goal reached (see "Money goals").
- **Example:** a Hard Hat Mole (value $30, 6 HP, armor 2) with Prize Payout ×2.4 and 4 levels of Hard Hat Value (×1.8). It pays 30 × 1.8 × 2.4 = **$130** in total. A hand with 15 damage removes the whole 6 HP with one hit (13 damage, capped at the 6 HP left) and gets all $130; a hand with 4 damage removes 2 HP per hit and gets $43 per hit, three hits. A bigger hammer only gets there sooner.

## Two-sided economy: how the bottleneck alternates
A live readout above the shop: **"Moles 3.8/s · caught 86% · crew busy 38%"** and a chip. *Crew busy* is the share of swing time spent on swings aimed at a mole that was still there (a "too late" swing counts as waiting); a new reading must hold for 2 s before the chip changes:

| Condition (last 30 s) | Chip | What to buy |
|---|---|---|
| caught ≥ 85% and crew busy < 94% | **NEED MOLES** (green) | Add Hole, Pop-Up Springs, Mole Packs |
| caught < 70% | **NEED CREW** (orange) | Build a Bot, Speed, Accuracy, Power (the tab dot shows which) |
| otherwise | **BALANCED** | Prize Payout, Value upgrades, Hammer Power |

The tab that fixes the bottleneck gets a small dot. The escape count is shown per cause on hover or long-press: "too fast 0.3/s · missed 0.2/s · armor 0.1/s".

**How it flips in run 1** (from the worked example below):

| Clock | What happens | Bottleneck |
|---|---|---|
| 0:00–2:30 | Only your hand; 3–5 holes | **Moles** (your hand catches everything): dig, springs |
| ~3:00 | 5 holes at 2 s respawn is more than a relaxed tapper catches | **Crew**: build bots |
| ~5:30 | 10 bots catch almost all of 9 holes; power-save screens appear | **Moles**: holes, Hard Hat Mole Pack |
| ~6:00 | Hard Hats (armor 2, 6 HP) block holes for weak bots | **Crew**: Power |
| ~7:00 | 10 holes bring bombs; bots get dazed | **Crew**: Smarts I |
| ~8:00 | Mama Moles flood the board with fast Babies | **Crew**: Speed and Accuracy |
| Run 2+ | Jumpy and Ghost Moles (evasion 40–70%) | **Crew**: Accuracy, Smarts II |

## In-run upgrades
Five tabs: **Hand · Crew · Board · Moles · Workshop** (the Workshop tab is the real, buyable Workshop: you buy nodes and swap forks there any time, with the Tokens a Cash Out granted). Cost of the next level = `base × growth^owned`. Buy **×1 / ×10** from the start; **Max** comes from a 1-Token node. A card shows the price, the effect before → after ("Hit chance vs Zippy 45% → 50%"), and the cash still missing ("$120 to go", or "Ready!").

### Hand
| Upgrade | Base | Growth | Effect | Cap | Milestones | Goal (unlocks it) |
|---|---|---|---|---|---|---|
| Hammer Power | $20 | 2.2 | +1 hand damage | – | ×2 at 25/50/100/150/200 | $2K |
| Foreman's Bonus | $400 | 1.15 | +1% of crew income per hand hit | 4 levels | – | $4K |
| Frenzy Drum | $1,000 | 2.0 | Frenzy +1 s (6 → 13 s) | 7 levels | – | $1K |

### Crew
| Upgrade | Base | Growth | Effect | Cap | Milestones | Goal (unlocks it) |
|---|---|---|---|---|---|---|
| Build a Bot | $100 | 1.15 | +1 bot | 25 | whole crew +10 accuracy at 10 and 20 bots | $80 |
| Crew Power | $150 | 1.45 | +1 bot damage | – | ×2 at 25/50/100 | $2K |
| Crew Speed | $120 | 1.15 | swing time ×0.93 | 17 levels (0.5 s) | – | $150 |
| Crew Accuracy | $80 | 1.15 | +5 accuracy | – | – | $150 |
| Smarts I / II / III | $5k / $60k / $750k | – | targeting rules (see Crew) | 3 | – | $10K / $60K / $750K |

### Board
| Upgrade | Base | Growth | Effect | Cap | Milestones | Goal (unlocks it) |
|---|---|---|---|---|---|---|
| Add Hole | price list | – | +1 hole | 16 holes | – | $25 |
| Pop-Up Springs | $40 | 1.2 | respawn delay ×0.9 | 15 levels (0.62 s) | – | $25 |
| Prize Payout | $750 | 1.75 | all mole cash +20% (adds up) | – | ×2 at 25/50/100 | $500 |
| Slow Springs | $400 | 1.5 | moles stay up +10% (more catches, but uncaught moles block holes longer) | 10 levels | – | $6K |

**Add Hole prices** (hole 4 → 16): $60 · $200 · $1,000 · $2,400 · $6,000 · $16,000 · $40,000 · $100,000 · $250,000 · $600,000 · $1,500,000 · $4,000,000 · $10,000,000. The Big Board fork adds holes 17–20 at $12M · $30M · $75M · $200M.

### Moles (Mole Packs and Value upgrades)
| Mole Pack | Price | Goal (unlocks it) | Needs |
|---|---|---|---|
| Zippy Moles | $300 | $250 | – |
| Hard Hat Moles | $3,000 | $2K (with Hammer Power and Crew Power) | – |
| Piggy Bank Moles | $150,000 | $150K | – |
| Mama Moles | $300,000 | $300K | – |
| Jumpy Moles | $1,250,000 | $1.25M | – |
| Lucky Moles | $1,500,000 | $1.5M | – |
| Ghost Moles | $3,750,000 | $2.5M | Spooky Start node |
| Iron Moles | $25,000,000 | $10M | Royal Rumours node |
| The Mole King (read-only line, no card) | free | after the first Cash Out (a silhouette until King's Burrow is owned) | King's Burrow node |

**Value upgrades** (the "<Type> Value" cards, one per owned type; price of the next level = `base × 1.3^level`):

| Type | Value | Base price | Type | Value | Base price |
|---|---|---|---|---|---|
| Mole (from the start) | $5 | $40 | Mama | $40 | $45,000 |
| Zippy | $10 | $60 | Baby (with Mama) | $8 | $100 |
| Hard Hat | $30 | $450 | Jumpy | $120 | $190,000 |
| Piggy Bank | $80 | $22,000 | Lucky | $90 | $225,000 |
| Ghost | $300 | $560,000 | Iron | $800 | $3,750,000 |

Each level adds 20% of the type's base value; ×2 at levels 25, 50 and 100. A card shows "Pays $5 → $6" and, while you can't afford it, "$X to go" (or "Ready!").

### Money goals (what unlocks cards)
- Nothing is unlocked by time or by a hidden "shown at" rule. A fresh save shows one tab (Moles) with one card (the Mole's Value). Everything else is unlocked by a **money goal**, counted in **lifetime cash** (`meta.lifetimeCash`), so every unlock stays for good in every later run.
- A **GOAL bar** above the board always shows the next goal: "GOAL · EARN $80 → BUILD A BOT" with a % bar. Reaching it plays a GOAL! callout, a banner and a toast, and the card or tab slides in.
- **The ladder** (`GOALS` in `data.js`): $25 Add Hole + Pop-Up Springs · $80 Build a Bot · $150 Crew Speed + Crew Accuracy · $250 Zippy Pack · $500 Prize Payout · $1K Fever Drum + Golden Moles · $2K Hard Hat Pack + Hammer Power + Crew Power · $4K Foreman's Bonus · $6K Slow Springs · $10K Bomb Sense (bombs join the mix) · $25K Cash Out (information only: the button keeps its own $25K lock) · $60K Big Game · $150K Piggy Pack · $300K Mama Pack · $750K Teamwork · $1.25M Jumpy Pack · $1.5M Lucky Pack · $2.5M Ghost Pack · $10M Iron Pack.
- **Endless goals:** after the last unlock the goals go on, each 2.5× the one before, and each pays **+5% of all mole value for good** (shown on the HIGH SCORES sheet).
- A save from before goals gets every goal its lifetime cash already reached (silently). Old cards that were already unlocked stay unlocked.
- Cards that cost Tokens (the Workshop) are not goals: Ghost and Iron Packs still also need their Workshop nodes.

## Gold Tokens (permanent currency)
**Formula:** Tokens ever earned = `floor(sqrt(lifetime cash / 100))`.

This is the user's ladder exactly: the 1st Token at $100, the 2nd after $300 more, the 3rd after $500 more, and so on (+$200 each step). The total for n Tokens is 100·n². It is the same shape as Realm Grinder's gems and AdVenture Capitalist's sqrt angels.

**Permanent unlocks need a run to end** (Gambler's Table's sacrifice, Poker's deal with Mary the Fairy). Tokens earned during a run are *pending*; they are granted only when you Cash Out. The Workshop itself is buyable at any time, but only with granted Tokens, so a permanent upgrade still costs you a run. (The user's call, 2026-12-14: the Workshop used to be shopped only on a screen between runs.)

**Lifetime, not per run.** We count all cash ever earned, across runs.
- **Why:**
  - With a per-run ladder, the first $100 takes about 25 s (and 5 s with Seed Money). Resetting every 25 s for 1 Token would beat playing a run, so the best strategy would be the most boring one.
  - With lifetime cash, splitting play into many short runs gains nothing (as in Cookie Clicker and AdCap). You end a run because your upgrades have stalled, not to farm the formula.
- **Bonus:** Tokens tick up **live** during a run ("Tokens 18, +3 pending, next at $40,000"), so there is always a bar moving.
- **Pending Tokens are granted when the run ends.** Only granted Tokens count for Reputation and can be spent, so pending ones are a reason to end, not a way to skip it.
- **Cost:** later runs need ~4× the lifetime cash to double your Tokens. Reputation and the Workshop are sized for that (see "Pacing").

| Tokens | Lifetime cash | This step | | Tokens | Lifetime cash |
|---|---|---|---|---|---|
| 1 | $100 | +$100 | | 31 | $96,100 |
| 2 | $400 | +$300 | | 50 | $250,000 |
| 3 | $900 | +$500 | | 100 | $1,000,000 |
| 4 | $1,600 | +$700 | | 200 | $4,000,000 |
| 5 | $2,500 | +$900 | | 300 | $9,000,000 |
| 10 | $10,000 | +$1,900 | | 450 | $20,250,000 |
| 15 | $22,500 | +$2,900 | | 600 | $36,000,000 |
| 20 | $40,000 | +$3,900 | | 860 | $73,960,000 |
| 25 | $62,500 | +$4,900 | | 1,000 | $100,000,000 |
| 30 | $90,000 | +$5,900 | | 2,041 (whole tree) | $416,568,100 |

**Reputation:** every Token **ever earned** gives **+2% cash** up to 50 Tokens, then **+0.26%** each, even after they are spent (Realm Grinder gems). It shows as "Reputation ×1.60" after the first run (30 Tokens) in the HUD, and about ×4.2 at 1,000 Tokens. This makes every run faster than the last even before you spend a Token, which fixes Click the Button's hollow rebirth.

**Cash Out** (a short confirm sheet, then no more input):
- **You keep:** Tokens, the Workshop, Reputation, discovered tabs, stats and settings.
- **You lose:** cash, every shop level, Mole Packs and bots.
- **The sheet shows:** "+N CREDITS (total T) · Reputation ×a → ×b" and the three cheapest nodes you could buy. Its title is "Cash out?" and it says: "You keep Tokens, the Workshop and Reputation. Your board resets and keeps running."
- **Then, with no further input:** the pending Tokens are granted, the run resets (cash, shop levels, Mole Packs, bots, the King's timer) with the Workshop head starts, and the new run is live at once. A CRT power-cycle (about 1.1 s, the picture squeezes to a line and opens again) and a "+N CREDITS" callout play over the running board and never block it. The score table (best runs) and stats are in the HIGH SCORES sheet.
- **Workshop nodes apply to the run in progress.** A node bought mid-run does what it would have done at the start of the run: Seed Money gives its $5,000 now (a gift: not counted as earned cash), Starter Crew raises the bots to at least 2, Pre-built Board the holes to at least 5, Spring Kit the Pop-Up Springs to at least level 5, Smart Start Smarts to at least II, Zippy Start and Hard Hat Start own their Mole Packs, and Fever Starter lifts the Fever meter to its starting level. Every new run starts with them too.
- **A fork swap applies at once and clamps:** Rich Board caps the holes at 12 (extra holes close), Elite caps the bots at 15, Big Board raises the hole cap and widens the board (5 columns; the board is rebuilt and any Mole King visit ends), Swarm raises the bot cap; Wide Swing and Heavy Head change the hand's rules from the next hit.

## The Workshop (permanent tree)
**39 nodes** in five branch columns plus a centre path to the King. The full tree costs **2,041 Tokens** (counting one side of each fork). The balance bot can afford about 67% of it (about 1,375 Tokens) at the end of run 5, so you choose your build and fill the rest in later runs. When every node is owned, the Workshop says "Workshop complete: Tokens still raise Reputation" (Tokens keep counting and Reputation keeps growing).

- **Fog:** a node is visible once its parent is owned; the row below shows "?" outlines.
- **Forks:** buying one side locks the other. You can swap sides for free, any time (the cost moves over).
- **Boss unlock:** a progress bar at the top, "BOSS UNLOCK 0/2" (START · RUMOURS · KING VISITS), for the centre path Royal Rumours → King's Burrow. It only unlocks the Mole King's visits; it is not a path to an ending.

```
            HAMMER           CREW             LAWN              OFFICE           BREAK ROOM
 Tier 1   Grip Tape 3      Starter Crew 3   Pre-built Board 3    Buy Max 1        Night Shift 4
                                                              Seed Money 2
 Tier 2   Golden Eye 8     Bot Calibration 8   Zippy Start 6    Auto-Pack 10     Overtime 12
          Frenzy Starter   Point & Bonk 12  Spring Kit 10
            12
 Tier 3   [A] Wide Swing   Smart Start 20   Hard Hat Start   Auto-Builder 16   Long Nights 32
              / Heavy      Bot Guild 35     16
              Head 20                       Mole Families 24
                                           Spooky Start 32
                                           Rigged Payouts 45
 Tier 4   Thunder Clap     [B] Swarm /      [C] Big Board /    Crew Manager 52  Morning Coffee 80
            70                 Elite 65         Rich Board 65
          Gold Rush 60
 Tier 5   Lucky Strike     Twin Hammers     Shiny Moles 145   Autopilot 115    Sleepwalkers 145
            145              195
                            ╲               │               ╱
 Centre          Royal Rumours 120 (needs any 12 nodes) ──▶ King's Burrow 450
```

| Node | Cost | Effect (how it changes a run) |
|---|---|---|
| **Hammer** | | |
| Grip Tape | 3 | Hand damage ×2 |
| Golden Eye | 8 | Golden Moles every 30–60 s (not 60–120) and up for 2.0 s |
| Frenzy Starter | 12 | Frenzy from the start of each run; the meter starts at 50%; a Golden KO fills it to 100% |
| [A] Wide Swing | 20 | Hand hits also hit the 4 neighbouring holes for 50% damage. Aim at clusters. |
| [A] Heavy Head | 20 | Hand damage ×1.6 and ignores armor. Hunt Hard Hats and Iron. |
| Thunder Clap | 70 | Active skill: freeze all moles for 3 s, evasion halved, cooldown 45 s |
| Gold Rush | 60 | A Golden KO starts 6 s of Gold Rush: every mole that pops is gold-trimmed and pays ×5 |
| Lucky Strike | 145 | Hand hits crit 10% of the time for ×10 cash and damage (big gold number, hit-stop) |
| **Crew** | | |
| Starter Crew | 3 | Start each run with 2 bots |
| Bot Calibration | 8 | Crew accuracy starts at 75 (not 50) |
| Point & Bonk | 12 | Tapping a mole marks it for 2 s; idle bots go for it with +25 accuracy |
| Smart Start | 20 | Smarts I and II owned from the start |
| Bot Guild | 35 | Every 5th bot is a Gold Bot: ×3 damage, +25 accuracy, a gold hat |
| [B] Swarm | 65 | Bot cap 40, each bot −25% damage. More bodies, more whiffs, better on crowded boards. |
| [B] Elite | 65 | Bot cap 15, each bot ×2.5 damage and +30 accuracy. Better on tough and evasive moles. |
| Twin Hammers | 195 | Every swing hits twice: a second bonk 0.15 s later at 50% damage with its own roll |
| **Board** | | |
| Pre-built Board | 3 | Start with 5 holes |
| Zippy Start | 6 | Zippy Moles added from the start |
| Spring Kit | 10 | Pop-Up Springs starts at level 5 |
| Hard Hat Start | 16 | Hard Hats added from the start; all Mole Packs −50% |
| Mole Families | 24 | Mama drops 3 Babies; Babies pay ×2 |
| Spooky Start | 32 | Ghost Moles can be added |
| Rigged Payouts | 45 | Prize Payout also shortens respawn by 2% per level (on top of Springs, floor 0.3 s). Prize Payout becomes the late supply engine. |
| [C] Big Board | 65 | 5×4 board: 4 more holes ($12M–$200M) |
| [C] Rich Board | 65 | Holes capped at 12; all mole cash ×1.5; Mole Pack weights of Jumpy, Ghost and Iron ×2 |
| Shiny Moles | 145 | 3% of moles spawn Shiny: ×10 cash, +30 evasion, a sparkle outline |
| **Office** | | |
| Buy Max | 1 | Adds the Max button |
| Seed Money | 2 | Start each run with $5,000 |
| Auto-Pack | 10 | Mole Packs auto-buy when affordable (toggle) |
| Auto-Builder | 16 | Add Hole and Pop-Up Springs auto-buy when the price is ≤ 10% of cash (toggle) |
| Crew Manager | 52 | Crew lines and Prize Payout auto-buy at ≤ 10% of cash (toggle per line) |
| Autopilot | 115 | Every line auto-buys, including Hand and Smarts (one master switch). Never ends a run by itself. |
| **Break Room** (branch id `night`, kept for saves and the tree layout) | | |
| Night Shift | 4 | After 10 s with no hand hit, crew accuracy +10 |
| Overtime | 12 | After 10 s with no hand hit, bots swing 30% faster ("the boss is away") |
| Long Nights | 32 | While you are not tapping (10 s), the Frenzy meter fills by itself: a full meter in 60 s |
| Morning Coffee | 80 | Your first 20 hand hits after 60+ s without tapping pay ×3 and fill Frenzy 2× as fast. No popup: a small "☕ ×3 · hits left" tag on the board. |
| Sleepwalkers | 145 | After 10 s with no hand hit, crew damage ×1.5 |

**The Break Room is play while you are not tapping,** which is what a background tab is. All of it uses one idle clock, `run.sinceHand` (seconds since the last hand hit, `Rules.isIdle`: `>= 10`). Numbers are in `TUNING.idle`; node texts are built from them. Night Shift, Overtime and Sleepwalkers switch off the moment you tap again. Because they only act while you are not tapping, they lift the idle income and not the active one, so the active ÷ idle ratio drops a little (the sim's mean stayed at 1.9×). Morning Coffee is armed by the first hand hit after 60 s of idle (a fresh run counts as idle), so that hit already pays ×3.
| **Centre** | | |
| Royal Rumours | 120 | Needs any 12 nodes. Iron Moles can be added; the King's silhouette gets a name and a health bar preview. |
| King's Burrow | 450 | The Mole King starts visiting the board (a recurring boss, no cost) |

**The first Cash Out is clearly worth it.**
- About 30 Tokens buys Buy Max, Seed Money, Grip Tape, Starter Crew, Pre-built Board, Night Shift, Zippy Start and Bot Calibration (30 Tokens).
- The next run starts with $5,000, 5 holes, 2 bots at 75 accuracy, Zippy Moles, a ×2 hand and Reputation ×1.6 (spend the Tokens as soon as the Workshop tab opens). That is roughly run 1 at minute 3, and it earns about twice as fast from there.

## Background play (there is no offline progress)
**The user's call:** unlike mobile idle games, which pay for time away, closing the page or reloading gives nothing for the time it was closed. There is no "While you were away" popup, no offline tiers, no offline pay and no `crewBase`. `savedAt` stays in the save for information only.

**A page that is still open keeps running when it is not in focus.**
- **Unfocused but visible window:** the normal `requestAnimationFrame` loop keeps running. Nothing special.
- **Hidden tab:** rAF stops and timers are throttled (Chrome: about once a second, and about once a minute after ~5 min hidden). So while `document.hidden`, a `setInterval` of about 1 s advances the real rules by the real time elapsed since the last step (`performance.now()`), in the normal fixed 0.05 s steps. It is silent: no FX, floating numbers, particles or sound, and no DOM work inside the loop. Auto-buyers, Golden Moles, Frenzy and a King fight all keep going, because they are rules-side. The event list is drained as it goes; only the King's win/fail and "new tab" marks are kept.
- **Back in view:** one last silent catch-up, the rAF loop resumes, and the UI refreshes once. **No popup, toast or summary.** A Mole King visit that happens while hidden just runs and ends (almost always by despawning, since the crown needs hand hits) with no sound, banner or toast; a defeat only saves the game.
- **Nothing pauses the game:** not the Workshop overlay, not the Cash Out sheet (a sheet is just a modal over a live board). A Cash Out is never automatic, hidden or not.
- **Gaps where the page was not really running do not count.** One catch-up is capped at **120 s** of game time (`TUNING.background.maxCatchUp`, 2,400 steps; about 25 ms in the browser). That covers Chrome's once-a-minute throttling. A bigger gap means the computer slept or the browser froze the page (mobile browsers freeze background tabs). That is "offline", so the excess is dropped.
- **Saving:** on hide, on `pagehide`, and every 15 s while hidden from the same interval.
- **Debug:** `MM.bgStep(gapSeconds)` pretends a gap (for example 600 s counts as 120 s); the dev panel shows "background: N s simulated, M s dropped" and has a "Fake 10 min hidden gap" button.

## The Mole King (recurring boss)
A big Golden Mole that comes back, not an ending. The game has no win state: nothing here can end it, block it or punish you.
- **Unlock:** own **King's Burrow** (Workshop, centre path: Royal Rumours → King's Burrow). The Moles tab has a read-only line ("MOLE KING LV n · Appears at $X earned this run"); before the node it is a silhouette that says how to unlock him. There is no card and no price.
- **Visits** come from money, not from a timer (`TUNING.king`: `firstMark`, `markStep`):
  - He comes when **this run's earnings** (`run.seasonCash`) reach his next mark: **$1M** first, then **×5 after each visit** ($5M, $25M, $125M ...).
  - The mark never resets (`meta.king.markIdx`); a Cash Out only restarts the run's earnings. If a run is already past several marks when he arrives (the Burrow bought late, or a very fast climb), the mark jumps past what the run has earned, so he never comes twice in a row for free.
  - The Moles tab shows "Appears at $X earned this run ($Y to go)".
  - the 2×2 in the middle must be dug (4 holes); if not, he waits 5 s
- **Warning:** the moment the mark is crossed, 3 s before he arrives (`warnTime`), the banner "WARNING! THE MOLE KING APPROACHES" and the rumble (stripes, shake, red beams). Then he bursts out of the middle 2×2 and those 4 holes are his for the fight. Normal spawns continue at half rate in the other holes. A **90 s** timer runs.
- **Phase 1, the Crown:** 25 **hand** hits knock off his crown. Bot hammers clang off it ("CLANG!", no damage). This is the boss that needs your taps.
- **Phase 2, the Rumble:** armor 30, evasion 30 (crew only). At 50% HP the **Royal Guard** arrives: 4 Iron Moles pop into the board. His hits pay nothing; the defeat pays one lump sum.
- **His HP is set when he arrives**, from what you can do at that moment, so he stays beatable forever:
  - `expectedDps = crew + hand`, where crew = bots × swings per second × hit chance against his evasion × (crew damage − armor, at least 1) × `crewShare` (0.6: the rest of the swings go to the board and the guard), and hand = `handTps` (4 hits/s) × (hand damage − armor, or the full damage with Heavy Head).
  - `HP = max(hpMin, hpSecs × expectedDps) × (1 + hpStep × defeats)` with `hpMin` 60,000, `hpSecs` 120 and `hpStep` 0.06.
  - The active bot beats him in **56–79 s** of the 90 (the crown takes about 6 s of that). Real hands are faster than the bot's 2.5 hits/s, so a human should land in about 50–70 s.
- **Beat him:** a cash payout, `max(koCash × M, rewardSecs × income30) × (1 + rewardStep × defeats before this one)` with `koCash` $2,000,000, `rewardSecs` 90 and `rewardStep` 0.1. (Earlier versions also paid cash per HP dealt; hits no longer pay, so damage never raises cash.)
  - The payout is about 90 s of your income at LV1 (99 s at LV2, 108 s at LV3: an active player's income does not grow as fast as the 10% step). Early in a run, when `income30` is still low, the floor `koCash × M` is what pays.
  - It shows KING DOWN!, confetti, coins, a border flash and a toast with the amount. It is real cash (it counts for Tokens like any cash) but it is not in the income averages, so it cannot feed back into the next payout.
  - No Tokens, no ending, no slow motion. He sinks back down and the board returns to normal.
- **Time runs out:** he **slips away** ("The Mole King slipped away" toast). No sheet, no penalty, no cooldown beyond the next earnings mark, and no "tired King".
- **Level and record:** `meta.king` = `defeats`, `visits`, `bestTime`, `lastPayout`, `markIdx`. "MOLE KING LV n" is `defeats + 1` (the one you are about to face). They show on the boss bar and on the HIGH SCORES sheet.
- **Not saved:** the fight. A reload mid-fight just sends him away; the next mark (`meta.king.markIdx`) has already moved on. A visit in a hidden tab runs silently (see "Background play").
- **Tuning target:** the active bot's first defeat at **50–80 min** (the sim: 53–57 min with the Burrow from run 8 and minute 50), later visits stay beatable, and the payout is clearly worth the effort. The "Workshop share" row is measured at the end of run 5 (67%).

## Pacing targets
Two players are modelled:
- **The active bot:** efficient buys, up to 2.5 hand hits/s, Golden Moles not counted.
- **A first-time human:** about 1.4× slower (reading, exploring, less efficient buys).

**The idle bot** taps until its first bot, then never again, and buys the same way. The sim checks every row.

| Milestone | Active bot | First-time human (target) | Idle bot (target) |
|---|---|---|---|
| First goal ($25: Add Hole + Springs), then a Mole Value level | 0:05 | ~0:10 | 0:05 |
| First Token ($100 lifetime) | 0:19 | ~0:35 | 0:25 |
| First bot ($80 goal, $100 price) | 1:14 | 1:15–1:30 | 1:00 |
| First Mole Pack (Zippy, $300; the bot buys it only once Zippy's value can keep up with its upgraded Mole) | ~4:00 | 2:30–3:00 | ≤ 6:00 |
| Fever Drum and Golden Moles unlock ($1K goal) | ~1:30 | ~2:30 | – |
| Crew income ≥ half of active income | never in run 1 (the hand stays 55–60%) | 7–9 min | – |
| Cash Out unlocks ($25,000) | ~5:00 | 7–8 min | ≤ 20 min |
| Cash Out glows (+30 Tokens, $90,000) | ~7:15 | **9–12 min** | ≤ 30 min |
| Run 2 passes run 1's total cash | ≤ 3:00 | **≤ 4:00** | ≤ 10 min |
| First King visit (the bot buys the Burrow from run 8 and minute 50; he comes at $1M earned in the run) | ~52–56 min | – | – |
| First King defeat | ~53–57 min | **50–90 min** | not a target (Without a hand he never beats the crown) |
| Each purchase in the first 3 minutes | every 3–10 s | every 5–15 s | – |
| Each purchase late in a run | 30–120 s; Cash Out glows when most cards say "in 2+ min" | | |

**Run plan (human target):**

| run | Length | run cash | Lifetime cash | Tokens (total) | Reputation | Typical new nodes |
|---|---|---|---|---|---|---|
| 1 | ~11 min | $120k | $120k | 34 | ×1.68 | all of tier 1, Zippy Start, Bot Calibration (30) |
| 2 | ~11 min | $800k | $920k | 95 | ×2.9 | Frenzy Starter, Point & Bonk, Auto-Pack, Overtime, Spring Kit (59) |
| 3 | ~12 min | $3.5M | $4.4M | 209 | ×5.2 | Fork A, Hard Hat Start, Spooky Start, Auto-Builder, Golden Eye (113) |
| 4 | ~12 min | $15M | $19.4M | 440 | ×9.8 | Smart Start, Rigged Payouts, Bot Guild, Fork B, Royal Rumours (225) |
| 5 | ~12 min | $55M | $74M | 860 | ×18.2 | **King's Burrow**, Crew Manager, Thunder Clap, Fork C (430) |
| 6+ | 3–13 min each | $1B and up (it keeps growing) | | | | the run-8 first visit of the Mole King, then every run |

That is about 66 minutes of runs by run 5 to 6, and the game goes on from there: runs keep getting shorter in minutes and richer in cash, Tokens and Reputation keep growing, and the Mole King visits every run once he is unlocked.

### Worked example: the first 10 minutes (active bot)
**Assumptions:**
- Supply ≈ holes ÷ (respawn + 0.6 s), since the hand catches moles fast. The hand catches up to 2.5 moles/s.
- Frenzy is counted at ×1.25 once it is unlocked; Golden Moles are not counted. *(This sketch is the v0.2 hand-worked draft; the measured numbers are under "Balance sim results".)*
- "Idle" means the same purchases with no hand.

| Clock | Bought by then (main items) | Holes · respawn | Hand dmg · crew | Income, active | Idle | Cash earned | Tokens |
|---|---|---|---|---|---|---|---|
| 0:00 | – | 3 · 3.0 s | 1 · – | $3.3/s (0.83 moles/s × $4) | $0 | $0 | 0 |
| 0:25 | Hammer Power 3, Pop-Up Springs 1 | 3 · 2.7 s | 4 · – | $6/s | $0 | $100 | 1 |
| 1:00 | Hammer 5, Springs 2, hole 4, **bot 1** | 4 · 2.43 s | 6 · 1 bot | $12/s | ~$1/s | $420 | 2 |
| 2:00 | Hammer 7, Springs 3, hole 5, Accuracy 1, **Zippy Mole Pack** | 5 · 2.19 s | 8 · 1 | $30/s | ~$2/s | $1.5k | 3 |
| 3:00 | Prize Payout 2 (×1.4), 3 bots, Hammer 9, Springs 4, **Frenzy** | 5 · 1.97 s | 10 · 3 | $66/s | ~$7/s | $4.4k | 6 |
| 4:00 | holes 6–7, 6 bots, Crew Power 3, Speed 2, Accuracy 4, Foreman 1 | 7 · 1.77 s | 12 · 6 | $105/s | $32/s | $9.7k | 9 |
| 6:00 | **Hard Hat Mole Pack**, holes 8–9, Prize Payout 7 (×2.4), 10 bots, Power 7, Speed 5, Accuracy 7, Foreman 3 | 9 · 1.43 s | 15 · 10 | $440/s | $210/s | $35k | 18 |
| 8:00 | hole 10 (**bombs**), **Smarts I**, Prize Payout 12 (×3.4), **Mama Mole Pack**, 15 bots, Power 12, Speed 7, Accuracy 8, Foreman 5, Drum 2 | 10 · 1.16 s | 18 · 15 | ~$1.5k/s | ~$770/s | $130k | 36 |
| 10:00 | hole 11, **Jumpy Mole Pack**, Prize Payout 16 (×4.2), 18 bots | 11 · 1.05 s | 20 · 18 | ~$3k/s | ~$1.5k/s | ~$400k | 63 |

**How the numbers check:**
- **0:00 → 1:00:**
  - Purchases total $383: Hammer 1–5 = $135, Springs 1–2 = $88, a hole $60, a bot $100.
  - Income rises from $3.3/s to $12/s, about $420 earned.
- **1:00 → 2:00:** $724 spent (Hammer $86, Springs $58, Accuracy $80, hole $200, Zippy $300) against about $1,080 earned. The rest goes to Prize Payout 1 at about 2:10.
- **2:00 → 3:00:**
  - $2.1k spent (Prize Payout 1–2 = $1,612, two bots $247, Springs $69, Hammer $114, Accuracy $92) against about $2.9k earned.
  - With Zippy Moles: 62.5% Moles at $13 and 37.5% Zippies at $30 makes $19.4 a mole. × 1.4 × 1.95 moles/s × 1.25 Frenzy = **$66/s**.
- **4:00 → 6:00:** $25.6k spent against about $25k earned:
  - Hard Hat $3k, holes $11k, Prize Payout 3–7 $6.7k
  - bots 7–10 $1.2k, Power 4–7 $1.1k, Speed and Accuracy $1.0k, Foreman $1.0k, Springs and Hammer $0.5k
- **At 6:00:**
  - **Hand:** 2.5 hits/s × $92 (mixed moles) = $231/s.
  - **Crew:** it catches the other 1.7 moles/s × $60 = $103/s. Foreman's Bonus adds $18/s.
  - **Total:** $352 × 1.25 Frenzy = **$440/s**. Without the hand, the crew catches about 90% of 3.9 moles/s × $60 = **$210/s**. Ratio 2.1×, hand share 52%.
- **6:00 → 8:00:**
  - About $75k spent against about $95k earned:
    - hole 10 $20k, Mama $25k, Prize Payout 8–12 $13.4k, Smarts I $5k, Drum $3k
    - bots $2.7k, Power $2.7k, others $3k
  - The remaining $20k goes toward hole 11 ($50k) and Jumpy ($100k).
- **The wall:** after about 10 minutes, the Mole Packs and holes left cost $150k–$50M and the uncapped lines (Hammer, Crew Power, Prize Payout) grow linearly against a steeper price curve (×2.2, ×1.45, ×1.75 per level). Growth turns from "double every 1–2 min" to polynomial. That is when Cash Out glows.

## UI and layout
- **Phone first, mouse and touch both.**
  - Taps use `pointerdown` (no 300 ms delay), and multi-touch counts.
  - Lab bar on top (back link + status badge), as in every lab prototype.
- **Numbers:**
  - Up to $9,999 in full, then $12.3K, $4.56M, $7.89B, $1.23T.
  - Rates are shown as "$453/s".

**Phone, 375 px portrait:**
```
+-------------------------------------------+
| < Lab          Molehill Millionaire  [exploring]
+-------------------------------------------+
| $12.4K      +$453/s          Rep x1.36      |
| Tokens 18 (+3)              [ CASH OUT +3 ] |  <- glows when worth it
+-------------------------------------------+
|   .----.  .----.  .----.  .----.           |
|   | M  |  |    |  | Z  |  |dig |           |  board: 4x4 grid,
|   '----'  '----'  '----'  '----'           |  ~355 px square,
|   .----.  .----.  .----.  .----.           |  ~85 px per spot
|   | HH |  | M  |  |  G*|  |    |           |  G* = Golden Mole
|   '----'  '----'  '----'  '----'           |
|   ...two more rows...                      |
+-------------------------------------------+
| rail:  g g g g g g (zz) g g g g            |  bots; (zz) = idle, power-save
| FRENZY [#########---------] 34/60          |
| Moles 3.8/s · caught 86% · busy 38% [NEED MOLES]
+-------------------------------------------+
| Hand  Crew* Board  Moles  Shed   x1 x10 Max |  bottom sheet, tabs
| +---------------------------------------+ |  (drag up to 70% height;
| | Crew Power   Lv 7 -> 8   dmg 8 -> 9    | |   the board stays visible
| | $347                     in 4 s  [BUY] | |   above it)
| +---------------------------------------+ |
| | Crew Speed   Lv 5 -> 6  1.39 s -> 1.29 | |
| +---------------------------------------+ |
+-------------------------------------------+
```

**Desktop, 900 px and wider:**
```
+------------------------------------------------------------------------+
| < Lab   Molehill Millionaire                              [exploring]   |
+------------------------------------------------------------------------+
| $12.4K  +$453/s   Tokens 18 (+3, next at $40.0K)   Rep x1.36   [CASH OUT +3 TOKENS] |
+-------------------------------------------+----------------------------+
|                                           | Hand | Crew* | Board | Moles | Shed |
|            LAWN (square, up to 600 px)    | x1 x10 Max                 |
|            4x4 holes, keys 1234/QWER/     | [card] Build a Bot  ...     |
|            ASDF/ZXCV                      | [card] Crew Power  ...     |
|                                           | [card] Crew Speed  ...     |
|  rail of bots along the bottom edge    | [card] Crew Accuracy ...   |
|  FRENZY [########----------]              | [card] Smarts I (locked)   |
|  Moles 3.8/s · caught 86% · busy 38%      |                            |
|  [NEED MOLES]                             |  (scrolls)                 |
+-------------------------------------------+----------------------------+
```
- **The Workshop** is a full-screen view (both layouts): five columns plus the centre path, scrolling vertically. Tapping a node opens a detail sheet (name, cost, effect, "Buy"). On a phone, the columns are 64 px wide with icon nodes.
- **Popups:** the Cash Out confirm, Settings and the HIGH SCORES sheet, all as sheets.
- **Settings:** sound volume, music volume, screen shake, floating numbers (all / fewer / off), coach tips (on / off / show all again), reduce motion.

## Feedback, juice and audio
- **Hand hit:**
  - The mole squashes and pops a gold "+$X". A wood bonk, pitched up slightly during Frenzy.
  - A KO adds a spin-down and up to 6 coins flying to the cash counter.
- **Bot hit:** a smaller, quieter bonk, pitched up (a small hammer) and a white "+$X". No screen shake from the crew.
- **Bot whiff:** cloth swish plus a tiny "boing" and a grey "whiff" (merged per hole), with the gags under "The crew".
- **Armor:** a metal clank when armor reduces a hit; a big "CLANG" on the King's crown.
- **Frenzy:**
  - A rising pluck on every 10th hand hit as the meter fills.
  - A fanfare jingle when it starts. The board shimmers gold and the bots dance.
- **Milestones and Mole Packs:**
  - Milestones show a "×2!" banner on the card.
  - A new Mole Pack shows its mole popping out with a "NEW!" sign.
- **Cash Out:** a 1.1 s CRT power-cycle on the canvas (`FX.cycle`: the picture squeezes to a bright line and opens again, a quick dim with Reduce motion), a CASH OUT! callout and a "+N CREDITS" number, all over the live board. (The old GAME OVER / SEASON N CLEAR sequence, `FX.sunset`, is no longer used by the game; the gallery still shows it.)

**Performance budget** (against Gambler's Table's and Click the Button's late-game slowdowns):
- **At most on screen:** 16–20 holes, 40 bots, 12 floating numbers, 60 particles, 6 coins per KO.
- **Every visual is pooled** (particles, numbers, coins) and every sprite is pre-rendered once. Nothing is allocated per hit.
- **Floating numbers merge:**
  - Hits on the same hole within 300 ms add up into one number.
  - Above 40 crew hits/s, crew numbers switch to one "+$X" per hole every 0.5 s.
- **Game logic** runs at a fixed 20 ticks/s. The board renders on one canvas with `requestAnimationFrame`; the DOM UI updates at most 10 times a second.
- **Sound:** at most 8 crew sounds per second; hand sounds always play.
- **Target:** at least 50 fps on a mid-range phone with 16 holes, 25 bots and Frenzy on.

## Onboarding: coach tips
Like 004: a short tip in the bottom-left the first time something happens. Tips never pause the game, a newer tip replaces a waiting one, and they can be turned off (or reset) in Settings. A fresh player sees about 18:

| Trigger | Tip (short) |
|---|---|
| First mole | "Tap the mole! Every hit pays." |
| First card affordable | "Mole Value: every Mole you knock out pays more." |
| Board tab shown | "More holes and faster respawns mean more moles." |
| Build a Bot shown | "Tired? Hire a bot. It swings on its own." |
| First bot whiff | "Bots miss sometimes. That's Accuracy." |
| First Golden Mole | "Golden Mole! Only your hand can catch it. Pays 30x your best mole." |
| Zippy Mole Pack shown | "Zippies pay double but duck fast. Slow bots miss them." |
| Bottleneck chip first changes | "NEED MOLES: your crew is waiting. NEED CREW: moles are escaping." |
| Frenzy shown | "Keep tapping to fill Frenzy: ×2 cash for everyone." |
| Foreman's Bonus shown | "Your taps can pay a cut of what the crew earns." |
| Hard Hat Mole Pack bought | "Armor: weak hammers barely dent it. Raise Crew Power." |
| First bomb | "Don't tap bombs! Smarts I teaches the bots too." |
| Cash out unlocked | "Cash Out: keep Tokens, lose cash and upgrades, and the next run starts at once. It is faster." |
| First cash out | "Spend Gold Tokens here. Upgrades are permanent." |
| Cash out glows | "Now's a good time: this would add 50%+ to your Tokens." |
| First Workshop visit | "Each node changes how every run plays. Forks: pick one side; swap for free, any time." |
| First fork node seen | "Forks lock the other side; swap for free, any time." |
| King's Burrow bought | "The Mole King will visit the board now and then. Only your hand can knock off his crown." |

## Save data
Uses the template's `save` helper: key `prototype-lab:005-mole-idler:save-v1`, `{ v, savedAt, state }`, `SAVE_VERSION` starts at 1.

```
state = {
  meta: {
    lifetimeCash, shovelsEarned, shovels,          // earned = floor(sqrt(lifetime/100)); shovels = unspent
    nodes: { gripTape: true, ... }, forks: { A: 'wide' | 'heavy', B, C },
    season,                                         // the run number (1 + cash outs); the name is kept so old saves load. No `phase` field any more.
    discovered: { tabs, cards, moles },             // what the goals have unlocked survives runs
    goals: { reached, bonus },                      // money goals reached (lifetime cash ladder) and endless goals reached (+5% all mole value each); a save without it gets every goal its lifetime cash reached
    tipsSeen: { ... }, settings: { ... },
    king: { defeats, visits, bestTime, lastPayout, markIdx },   // the Mole King's record and how many earnings marks he has passed; old saves' beaten/attempts are dropped, a save that had won just carries on
    stats: { taps, crewSwings, crewWhiffs, kosByType, goldenCaught, bestRate, fastestSeason, playTime, bestSeasonCash, seasonScores: [{ season (run number), cash, time } x5] },   // the last two are the arcade HI-SCORE: Rules.cashOut keeps the best run cash and the top 5 runs; old saves default to 0 and []
    firstSeasonDone
  },
  run: {
    cash, seasonCash, seasonTime,                   // seasonCash / seasonTime = this run's earned cash and clock (names kept for old saves)
    sinceHand, coffeeLeft,                          // idle clock (s since the last hand hit); Morning Coffee hits left
    levels: { hammer, foreman, drum, gnomes, crewPower, crewSpeed, crewAcc, smarts, holes, bait, soil, fert, val_mole ... val_iron },   // val_<type> = that mole type's Value level (an old save has none: 0)
    lures: { zippy: { owned, on }, ... }, autoBuy: { ... },
    frenzy: { meter, left },                        // (no Golden timer any more: Golden Moles are a spawn chance)
    crewIncome, income30,                           // averages used by Golden payouts, the Foreman's Bonus and the King's payout
    kingWarn                                        // s until he arrives once his earnings mark is crossed, -1 until then
  },
  rng: { s }                                        // seeded generator state (mole spawns, golden rolls)
}
```
- **Not saved:** moles and bots on screen. A reload starts with an empty board that refills within one respawn. Nothing on the board is worth more than a second of income, so there is nothing to exploit.
- **When it saves:**
  - every 15 s of play, after every purchase (debounced 2 s), on Cash Out, on Workshop purchases and a King payout
  - when the tab is hidden or closed, and every 15 s while it stays hidden
- **No offline progress:** `savedAt` is written but never read for pay. A reload resumes exactly where the save was written.
- **Saving is off in `?capture`.** `?seed=123` fixes the RNG for testing.
- **RNG state is saved,** so a reload can't reroll the next spawn mix or Golden roll.

## Dev panel and balance sim
**Dev panel** (`` ` `` or F2), like 004:
- **Cheats:** cash +$1k / ×10, Tokens +10 / +100, max every shop line, unlock all Mole Packs, own the whole Workshop, spawn a Golden Mole, own King's Burrow, spawn the King now, hit the crown, defeat him, fill Frenzy.
- **Time skip:** +1 min and +10 min. It runs the real simulation fast-forward using the selected bot profile for the hand.
- **Live readouts:**
  - supply (moles/s), crew capacity (swings/s × hit chance), caught %, crew busy %
  - escapes by cause, hand share of income, **active ÷ idle ratio** (an estimate from the same upgrades with no hand)
  - run timer
- **Overlay:** "show hit chances" puts each bot's hit chance on every mole.
- **Reset save**, and "Fake 10 min hidden gap" (tests the 120 s background cap). The readouts show the idle clock, Morning Coffee hits and the background seconds simulated.

**Balance sim** (`js/sim.js`): headless, the same rules as the game at a fixed 0.05 s step, no DOM, and it never writes to the save.
- **Profiles:**
  - `idle`: hand only until the first bot.
  - `casual`: 1 hand hit/s, catches 30% of Golden Moles, rarely fills Frenzy.
  - `active`: 2.5 hits/s, aims at the best mole, catches 80% of Golden Moles.
- **Workshop presets:** `none`, `tier1`, `tier2`, `tier3`, `kingReady` (the tree a player owns when King's Burrow is bought), `full`.
- **Buying policy:**
  - Greedy by payback (price ÷ predicted income gain). The gain comes from a small fluid model of the board (supply, hand and crew capacity, cash per kill). Crew and supply are valued as if the other side were "grown up" a little, because a bot with 1 damage, or a 6th hole nobody can reach, is worth nothing alone.
  - Steered by the bottleneck chip, the way a player is: NEED MOLES makes supply items more attractive, NEED CREW makes crew items more attractive. The first bot is always bought as soon as it is shown.
  - Ends a run when it would add ≥ **+200%** to Tokens ever earned (first run: the +30 glow), or after 15 min (40 min for the first run). The in-game glow stays at +50%: it is advice, and a patient player waits longer.
  - Workshop: follows the "Run plan" node order (`SIM_TOOLSHED_PLAN` in data.js), buying what it can afford; forks: Heavy Head, Elite, Rich Board. After every Cash Out it buys the nodes it can afford straight into the running run (`Rules.cashOut`, then `Rules.buyNode`: no restart step any more). The numbers did not move: a fresh run rolls the first spawns of its holes on its first tick, so buying Pre-built Board right after a Cash Out costs no extra random rolls, and Seed Money is a gift, not earned cash.
  - King's Burrow: the bot buys it from the run and minute set by `burrowrun` / `burrowMin` (the scorecard uses run 8 and minute 50, so the first visit lands around minute 52). It waits for his first visit of a run before ending it, taps the King's holes in turn while he is here, and uses Thunder Clap when the board is busy or he is up.
  - It leaves moles that a bot is already swinging at to the bot (a good player does this).
- **Report** (one row per run):
  - time to first bot, $1k, $25k and the glow
  - Tokens gained, hand share, active ÷ idle
  - how many times the bottleneck chip flipped
  - King: every visit (run, level, defeated or slipped away, fight time, payout and the payout as seconds of income)
- **Console:** `runBalanceSim('active', { preset: 'none', seasons: 6 })`, then `printReport(report)`. `runScorecard({ seeds: 3 })` checks every row of the README success criteria. The sim stops after a fixed number of Cash Outs (the option is still called `seasons`) or `maxMinutes`, never at a King defeat: the game has no end. The scorecard runs 9 runs for the active bot.
- **Command line (macOS, no Node needed):** `cd prototypes/005-mole-idler/dev` then `/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc sim-cli.js -- all 3`. A whole sim of 9 runs takes about 1 s.
- **What it must show** (the success criteria in the README):
  - the pacing table above within about ±25% (see the results below)
  - active ÷ idle 1.7–2.2× from run 2 on
  - at least 4 bottleneck flips in run 1
  - the active bot's first King defeat at 50–80 min, and most visits beaten

**Tuning knobs, in the order to try them:**
1. Add Hole prices and Mole Pack prices (the pace of each phase).
2. Prize Payout base and +20% step (overall speed).
3. Bot base accuracy and swing time (how early idle works).
4. Foreman max level and Frenzy fill (active ÷ idle).
5. King HP (`hpSecs`) and payout (`rewardSecs`, `koCash`).

## Balance sim results (v0.7: Economy v2, money goals and pay by mole type)
Measured with `js/sim.js` on the real rules: active bot, 3 seeds, about 13 s for all three profiles. Reproduce with the `jsc` command above (`-- active 3`, or `-- all 3` for idle and casual too). The bot now also buys the per-type value upgrades, and it values a Mole Pack together with the value upgrades a player would buy for it (a Zippy at $10 is worse than a Mole you have upgraded to $18, so the pack only pays once Zippy is upgraded too) and with the damage that a tough mole needs.

| Criterion | Result | Target |
|---|---|---|
| First bot (worst seed) | 1:15 | ≤ 1:30 |
| Cash Out unlocked (worst) | 5:38 | ≤ 8:00 |
| Cash Out glows (worst) | 8:27 | ≤ 10:00 |
| Run 2 passes run 1 (worst) | 2:37 | ≤ 3:00 |
| Chip flips in run 1 (min / median) | 5 / 5 | ≥ 4 |
| First 3 min, active ÷ idle | 3.3× | ≥ 5× (missed: see below) |
| Active ÷ idle, runs 2–5 (mean / median) | 2.05× / 2.01× | 1.7–2.2× |
| Hand share, runs 2–5 (min / mean) | 49% / 57% | ≥ 30% |
| First King visit (min / max) | 52 / 56 min | info |
| First King defeat (min / max) | 53 / 57 min | 50–80 min |
| King visits / defeats per hour, last Burrow runs | 22.8 / 22.8 | info |
| King payout as seconds of income (median / max) | 168 s / 542 s | info |
| King defeats / visits (all seeds) | 15 of 15 | most beaten |
| Workshop share affordable at the end of run 5 | 67% | 55–70% |
| Purchase gaps, first 3 min (median / p90) | 5.0 s / 7.5 s | every 3–10 s |
| Idle bot: Cash Out unlocked / glows / run 2 passes run 1 (worst) | 10:57 / 14:17 / 5:32 | ≤ 20:00 / ≤ 30:00 / ≤ 10:00 |

**Run 1 goal times (active bot, seed 1):** $25 at 0:05 · $80 at 0:16 · $150 at 0:26 · $250 at 0:40 · $500 at 1:02 · $1K at 1:30 · $2K at 2:03 · $4K at 2:47 · $6K at 3:12 · $10K at 3:52 · $25K at 4:56 · $60K at 6:23. That is one goal every 5–40 s in the first minute and a half and every 40–90 s afterwards, a little faster than the draft's "20–60 s, then 1–3 min": later goals ($150K to $10M) fall in runs 2–5 (each run earns 5–7× the one before), so they arrive about once per run.

**What changed against v0.6 and why:**
- **Pay is per mole type, so the hand stopped being a damage multiplier.** Hand Power used to multiply the hand's cash per hit, which carried the first minutes (active ÷ idle in the first 3 min was 7.9×). Now a tap pays the same as a bot's bonk, and the hand's edge is only that it picks the best mole and never misses. First 3 min fell to 3.3× (the one miss, not on the brief's list; README's criterion is the runs 2–5 band, which holds).
- **The Mole Value upgrade had to be steeper than the draft.** At growth 1.17 the cheap early levels more than doubled income at 3 minutes and Cash Out unlocked at 3:42; at 1.3 with a $40 base it unlocks at 5:38, close to the old 6:59.
- **Golden Moles are rare (0.4% per spawn, not 1.5%).** 30× the best mole at 1.5% per spawn made them more than all other income and pushed active ÷ idle to 3.5× and the hand share to 72%. At 0.4% the hand share is 49–57%.
- **The chip's NEED MOLES threshold went from "crew busy < 90%" to "< 94%".** The value economy keeps the crew almost always busy, so with 90% the chip never flipped (1 flip in run 1); at 94% it flips 5 times, like before.
- **The King** comes at the first $1M of a run and then at ×5 marks that never reset. Visits per hour are high only because the bot's last runs earn ×5 about every minute: he came 4 times in run 8 (LV1 to LV4) and once in run 9. Every visit was beaten in 66–76 s of his 90. Whether that is too many for a human is a playtest question.

The sections below keep the v0.3 history: the first draft against what the sim needed. Prices that differ from `data.js` there are history; `data.js` is the truth.

## Balance sim history (v0.3)
Measured with `js/sim.js` on the real rules: 5 seeds per bot, one run takes about 1 s. Reproduce with the `jsc` command above. Every number lives in `js/data.js`.

**First draft versus what the sim needed.** The v0.2 numbers made the first run 2–3× too fast and every later run far too fast (a 6-run arc took 6–15 min and the King fell in the first minute and a half of run 6). A greedy bot finds the cheap, uncapped lines (Hammer Power above all) far better than the hand-worked example did, and "overkill pays" makes cash per hit grow with damage without limit. Following the knob order, the changes were:

| Knob (in the order tried) | v0.2 | now | Why |
|---|---|---|---|
| Add Hole prices, hole 6 on | $500 … $5M | ×2: $1,000 … $10M | The board must stay the bottleneck in the middle of a run. |
| Mole Pack prices from Piggy Bank on | $12K · $25K · $100K · $250K · $600K · $4M | $150K · $300K · $1.25M · $3M · $7.5M · $50M (×12.5) | Cash per kill jumps 10–100× with each tier, so cheap tiers ended every run in seconds. Zippy and Hard Hat are unchanged. |
| Hammer Power price growth | ×1.15 | ×2.2 | The bot bought Hammer to level 30+ in run 1 (a 100% hand game). Now about level 6–14, like the hand-worked draft. |
| Crew Power price growth | ×1.15 | ×1.45 | Keeps crew damage in step with the hand. |
| Prize Payout price growth | ×1.15 | ×1.75 | Uncapped +20% steps compounded too fast. |
| Bot starting accuracy / Bot Calibration | 50 / 75 | 50 / 75 (tried 65 / 90 in v0.3, back to the design in v0.4) | Idle bot: Cash Out unlock 24 min → 17 min, run 2 passes run 1 in 5 min. |
| Bot swing time, Crew Speed levels | 2.0 s, 19 levels | 1.7 s, 17 levels | Same reason; the floor stays 0.5 s. |
| Foreman's Bonus max level | 12 | 4 | Active ÷ idle came out at 3×; now about 2×. |
| Frenzy fill, base duration | 1/60 per hit, 8 s (to 15 s) | 1/80 per hit, 6 s (to 13 s) | Same. Still ×2 cash while on. |
| Golden Mole payout | 4 s per hit, 8 s on the KO | 1.5 s and 3 s | Same. |
| Reputation | +2% per Token | +2% up to 50 Tokens, then +0.26% | Run 2 must pass run 1 in 3 min (needs ×1.6), but later runs shrank from 10 min to 1 min with +2% forever. |
| Rich Board / Heavy Head cash and damage | ×2.5 / ×3 | ×1.5 / ×1.6 | Late runs still ran away. Heavy Head keeps "ignores armor" and matters for the King. |
| Seed Money node | $1,000 | $5,000 | Run 2 passes run 1 in under 3 min. |
| Summon the Mole King (history) | $25M | $2B, then removed | Replaced by free, automatic visits when the game became endless (v0.6). |
| King HP (history) | 750,000 | 335,000, then set per visit | v0.6: `max(60,000, 120 × expected DPS) × (1 + 6% × defeats)`. The old "tired King" is gone. |
| Chip: crew busy limit, hold | below 70%, instant | below 45%, 2 s | "Busy" now counts only swings aimed at a live mole, so a healthy crew sits at 40–70%. |

Not changed: every mole's stats, the Token formula (`floor(sqrt(lifetime / 100))`), the Workshop tree and costs, the crew and hand rules, the hit-chance clamp, Smarts prices, Hard Hat and Zippy Mole Pack prices, the 25,000 Cash Out lock and the glow (+30 first run, +50% after).

**Active bot** (mean of 5 seeds):

| run | Length | run cash | Tokens (+, total) | Plan (cash, total) | Hand share | Active ÷ idle |
|---|---|---|---|---|---|---|
| 1 | 8:26 | $90K | +30, 30 | $120K, 34 | 47% | 1.9× (after 2:30; 9× at 2:30) |
| 2 | 7:11 | $721K | +60, 90 | $800K, 95 | 53% | 2.3× |
| 3 | 14:35 | $6.4M | +179, 269 | $3.5M, 209 | 42% | 1.6× |
| 4 | 15:01 (time cap) | $22.8M | +271, 540 | $15M, 440 | 43% | 2.9× |
| 5 | 13:25 | $233M | +1,059, 1,599 | $55M, 860 | 39% | 1.8× |
| 6 | 3:53 | about $1B | | (the old $2B Summon is gone) | 58% | n/a |

(History: in the finite v0.3 the King was a $2B Summon that ended the game at 58–70 min. Those King rows no longer apply; see the v0.6 table above.)

**Pacing table, active bot** (target in brackets): first upgrade 0:05 (0:06) · first Token 0:20 (0:25) · first bot 1:16 (1:00; ≤ 1:30) · first Mole Pack 2:00 (2:00) · Frenzy shown ($1,000) 1:37 (1:50) · Cash Out unlocks 6:16–6:38 (5:30; ≤ 8:00) · glows 8:10–8:40 (7:20; ≤ 10:00) · run 2 passes run 1's cash 2:29–2:45 in (≤ 3:00) · purchases in the first 3 min: median gap 6.5 s, 90th percentile 9 s, 79% of gaps within 3–10 s.

**Idle bot** (3 seeds): Cash Out unlocks 17:00–18:10 (≤ 20), glows 19:20–20:30 (≤ 30), run 2 passes run 1 in 5:16–5:30 (≤ 10). Without a hand it can never knock off the King's crown: each visit just ends with him slipping away.
**Casual bot** (3 seeds): unlocks Cash Out at about 14 min, glows at about 16:30, run 2 passes run 1 in 4:30–4:50. (In the finite v0.3 it beat the King after about 8 runs and 110 min on one seed.) Hand share 5–13%, active ÷ idle 0.9–1.6×.

**Success criteria** (`runScorecard`, 5 seeds):

| Criterion | Result | Target |
|---|---|---|
| First bot (worst seed) | 1:17 | ≤ 1:30 |
| Cash Out unlocked / glows (worst) | 6:38 / 8:40 | ≤ 8:00 / ≤ 10:00 |
| Run 2 passes run 1 (worst) | 2:45 | ≤ 3:00 |
| Chip flips in run 1 (min / median) | 3 / 5 | ≥ 4 |
| Active ÷ idle, runs 2–5 (mean / median) | 2.14× / 1.99× | 1.7–2.2× |
| Hand share, runs 2–5 (min / mean) | 37% / 44% | ≥ 30% |
| King beaten at (v0.3, finite game) | 58–70 min | 50–80 min |

**Where it misses or is weak (honest list):**
- **Chip flips:** the median is 5 but 2 of 5 seeds flip only 3 times in run 1, and the chip almost never says NEED CREW: the hand mops up everything the crew misses, so "caught" stays above 90%. The flips are NEED MOLES ↔ BALANCED.
- **Active ÷ idle is spiky:** only 34% of the individual readings land inside 1.7–2.2×. run 4 is the outlier (2.9×): the board is capped at 12–14 holes by price, 25 bots already catch everything, and the hand's picking of the best moles is the only thing still growing.
- **runs 3–5 and the Token totals run higher than the plan:** about 1,600 Tokens by the end of run 5 (the plan has 860; the whole tree costs 1,827), because the bot keeps playing runs 3 and 4 to the 15-minute cap. A human who ends at the glow would have fewer.
- **The crew wastes most swings.** About 70% of swings are "too late" (another bot or the hand got there first), because Smarts 0–II may send several bots at one mole. The page should cap and merge these effects (the design already caps numbers and sounds). Teamwork (Smarts III, $750K) is the fix and the bot rarely has it before run 4.
- **Crew ≥ half of income** arrives at about 8:00, not 6:00.

## Code map / Rules API
| File | What it is |
|---|---|
| `js/data.js` | `TUNING`, mole types (with their `value`), `VALUE_UP` (Value upgrades), `GOALS` (the money-goal ladder), shop lines, Add Hole and Mole Pack prices, Smarts, Workshop nodes and forks, `TUNING.idle` (Break Room) and `TUNING.background`, presets, tip ids. Plain `var`s: no logic. |
| `js/rules.js` | The whole game, no DOM, no `Math.random`: `globalThis.Rules`. The full API is in its header comment. |
| `js/sim.js` | Bots, `runBalanceSim`, `printReport`, `runScorecard`, `simFastForward` (dev panel time skip), `SimBot`. |
| `dev/sim-cli.js` | Command-line runner (see above). |

All four are plain scripts (no modules), so the page works from `file://`. Load order: `data.js`, `rules.js`, `sim.js`.

**Use from the page:**
```
const game = Rules.create(savedState || null, { seed });   // savedState = { meta, run, rng } from the save
// every 0.05 s of real time (the caller accumulates): Rules.step(game, 0.05)
// every frame:  for (const e of Rules.drain(game)) ...    // sounds, floating numbers, tips
Rules.tap(game, cell)  Rules.buy(game, id, 1 | 10 | 'max')  Rules.thunderClap(game)  Rules.kingInfo(game)   // the King visits on his own; Rules.summonKing is a dev-panel call
Rules.cashOut(game)   // grants the Tokens and starts the next run at once; Rules.endSeason is the same function
Rules.buyNode(game, id) / Rules.swapFork(game, fork, side)   // any time; run-start nodes apply to the run in progress
Rules.newRun(game)    // dev and sim: restart the run from the nodes owned now
// hidden tab (main.js): a ~1 s timer calls Rules.step in 0.05 s steps for the real time elapsed, capped at 120 s
save({ v, savedAt, state: Rules.serialize(game) })
```
- **Board:** `game.cols × game.rows` (4×4, or 5×4 with Big Board); cell = `row × cols + col`. Each `game.holes[i]` has `dug`, `king`, `timer` and `mole` (`type, hp, maxHp, rise 0–1, upLeft, golden, shiny, gold, frozen, mark`).
- **Bots:** `game.gnomes[i]` with `state` (`idle | swing | dazed`), `p` (swing progress), `target` (cell), `pose` (`paper, windup, hit, miss0–2, late, return, dazed, dance`), `outcome`, `vet`.
- **Run and meta:** `game.run` (cash, levels, Mole Packs, Frenzy, buffs, timers), `game.meta` (Tokens, Workshop, discoveries, stats), `game.live` (the readouts and the chip), `game.king` while he is here (the Mole King's visit).
- **Cards:** `Rules.cards(game, 'hand' | 'crew' | 'lawn' | 'moles')` returns price, before → after, the cash still missing (`togo`), and whether it is shown yet; the Moles tab includes the `val:<type>` Value cards. `Rules.goalInfo(game)` gives the next money goal. `Rules.nodes(game)` gives every Workshop node with fog, cost and why it cannot be bought. `Rules.endPreview(game)` fills the Cash Out sheet.
- **Events** (every one has `type` and `t`): `goal spawn hit ko whiff escape jump babies bomb bombFizzle golden goldenEscape goldRush lucky frenzy clap dig dirt handDazed hired discover tip milestone buy lure node swap chip endUnlocked endGlows season seasonStart kingPhase` (phases `warn arrive crown rumble guard defeat leave`). `whiff` carries `kind` (`late` or `roll`), `reason` and, for rolls, `gag` 0–2 (the three funny misses). `escape` carries `cause` (`fast`, `missed`, `armor`). `hit` carries `by`, `dmg`, `cash`, `crit`, `clank`, `ko`, `wide`, `gnome`, `king`, `crown`.
- **Tests I ran:** the sim plays whole arcs on 5 seeds; spot checks of every mole effect, the King fight (crown, Royal Guard at 50%, 90 s fail, free retry after 60 s), the Break Room nodes, hidden-tab catch-up and its 120 s cap, fork swaps, Workshop rejection during a run, the 12 hits/s clamp, and a save round trip with identical RNG state.

## Look: a video-arcade whack-a-mole cabinet
The user's call (2026-12-14): "make it more arcade-y", after the carnival booth. The chosen setting is a **video arcade cabinet**: the board is the CRT screen of an upright machine, with a neon marquee, side art and a control panel, in neon magenta, cyan and yellow on black, with **Whack-Bots** (little arcade robots with mallets). It must stay clearly different from 004 (a purple neon arcade *room* with signs): 005 is one whole upright machine, with a pixel-font HUD, high scores and CRT effects.

- **Palette:**
  - Arcade black and indigo `#0a0618` / `#140a2e` for the screens and panels.
  - Neon magenta `#ff2bd6` for borders, labels and the Cash Out button.
  - Cyan `#20e3ff` for the screen bezel, rates and select buttons.
  - Yellow `#ffe14a` for cash digits and the buy buttons (with orange `#ff8a1f`).
  - Lime `#7dff4a` for "owned" and "good" states.
  - Phosphor white `#f2fbff` for body text. Dim text is a light violet `#c4b8f0`.
  - Text on the dark panels is at least 4.5:1.
- **Type** (Google Fonts):
  - **Press Start 2P** for HUD labels, big digits, buttons, card titles and headings (labels are at least 9 px, digits at least 14 px).
  - **Monoton** only for the big title or marquee-style headers (the Workshop's UPGRADE, the King's name).
  - **Nunito** for body text: card descriptions, sheets and tips.
- **Rendering:**
  - The board is one DPR-aware `<canvas>`. The static backdrop is pre-rendered once.
  - Moles, bots and effects are drawn from pre-rendered sprite caches, with squash, stretch and rotation applied when drawn.
  - The HUD, shop, Workshop and popups are DOM, over or beside the canvas.
- **The scene (canvas):**
  - The cabinet: a neon marquee on top, side art, and a control panel with a joystick and buttons under the CRT.
  - The holes are round hatches in the machine's play field, and the mole is drawn between the hole's back and its front lip.
  - **CRT effects** over the board: scanlines, a soft vignette, a slight glow, a flicker on big moments, and a power-off squash at the end of a run.
  - **Big callouts and flashes** (FEVER!, LUCKY BREAK, GOLD RUSH, KING!, GAME OVER) are drawn on the canvas in the pixel font.
- **Moles: pixel-art arcade sprites** (the user asked for new mole visuals with the arcade revamp):
  - Each mole is drawn on a small pixel grid (about 32×32, the Baby about 20×20, the King about 64×64) with a few colours and a dark outline, then scaled up with smoothing off, so it stays crisp like an 80s arcade character on the CRT.
  - Every type keeps its own silhouette, colour and accessory (see the "Look" column above). A player should tell all 12 apart at a glance on a phone.
  - **Frames:** idle (blink or bob), hit (squash, eyes shut, white flash), KO (X eyes, pixel stars), taunt (tongue out), frozen (a blue palette swap), and the armor-off versions of Hard Hat and Iron.
- **Whack-Bots** (the same pixel pipeline, so they match the moles):
  - Little arcade robots with a mallet, an antenna bulb and glowing eyes.
  - Poses: power-save (idle), pop out, swing, three whiff gags, dazed by a bomb (smoke and stars), and dance (Fever).
  - The **Gold Bot** (every 5th bot with Bot Guild) is gold-plated.
- **Effects:**
  - Dust and a puff of confetti when a mole pops out.
  - A coin pop on every hit, and Gold Tokens that fly to the cash counter on a KO (capped).
  - Merged floating numbers: gold for the hand, white for the crew, big with hit-stop for crits.
  - Sparks on armor, and a smoke burst plus soot on a bomb.
  - Zippy afterimages, Ghost flicker, Golden glints and its light beam, and clover confetti for a Lucky Break.
  - **Fever:** the marquee flashes faster, light rays, sparkles and dancing bots.
  - **Cash Out:** a CRT power-off, then GAME OVER and a blinking INSERT COIN in the upper third of the board, while the Tokens count up as CREDITS in a score card in the lower half.
  - **The Mole King:** the machine rumbles, the panel cracks, the crown clangs with sparks, and a boss bar.
- **UI** (this part is DOM, `css/style.css` and `js/ui.js`):
  - **Arcade HUD:** the classic score line on a black bar with a magenta underline and faint scanlines.
    - **1UP** is cash (yellow Press Start 2P digits with a neon glow, blinking label) with the cyan $/s under it.
    - **HI-SCORE** is the best run cash, shown as the larger of the saved best and the live run.
    - **CREDIT** is the Gold Tokens, as "440" with "+41 pending" and "next at $X" (phones show the green +41 only, the threshold stays in the tooltip).
    - **REP** is the Reputation multiplier. There is no Season number and no clock in the HUD (a run timer is in the dev panel and the stats).
    - Layout: one line from 1200 px up; below that, two lines (1UP, HI-SCORE, tools / CREDIT, REP, Cash Out).
  - **Cash Out** is a big magenta arcade button. Locked, it shows CASH OUT AT $25K (from `TUNING`); unlocked it shows +N TOKENS. When it glows it blinks ★ PAYOUT ★ / ▶ CASH OUT inside a pulsing cyan neon ring. Reduce motion stops the blinking and keeps "▶ CASH OUT".
  - **INSERT COIN:** a small blinking label at the bottom of the board while nothing on the current tab is affordable (and no tip, King fight or Cash Out is showing).
  - **Shop:** the prize counter, a dark panel with a magenta top edge.
    - Tabs are neon-outlined select buttons with pixel-cut corners. All five fit from 900 px up without scrolling (icons, plus the active tab's label; every label from 1340 px). Phones scroll the strip with an edge fade.
    - Cards are dark panels with a neon border and pixel-cut corners (`clip-path`), a Press Start 2P title and Nunito text. Affordable cards get a yellow border and glow.
    - Buy buttons are chunky yellow-and-orange pill buttons with a glossy top, a hard shadow and a pressed state.
    - The micro-animations stay: buy pop, slide-in, the "×2!" tag on the card.
  - **Sheets and popups:** dark CRT panels with a neon cyan border, faint scanlines (`repeating-linear-gradient`) and pixel-cut corners, a magenta Press Start 2P title, and arcade buttons.
  - **FEVER bar:** the old Frenzy meter, a power bar with ten segments. It is cyan to magenta while filling and yellow to orange while Fever is on.
  - **Thunder Clap:** a glossy cyan arcade button next to the bar.
  - **Bottleneck chip:** a neon-outlined tag (cyan NEED MOLES, orange NEED CREW, lime BALANCED) on the control panel under the screen.
- **The big Workshop:** an arcade **UPGRADE** select overlay (open it from the shop's Workshop tab; ✕, Esc or "BACK TO THE BOARD" closes it; the game keeps running underneath, and a tap on the board does nothing while it covers it).
  - A neon circuit grid (cyan and magenta lines). Nodes are pixel-cornered tiles with the cost in a yellow tag.
  - Owned tiles are lime with a tick, affordable ones pulse yellow, fog tiles are dashed "?" tiles, and the locked side of a fork gets a lock icon and a dashed magenta border.
  - "BOSS UNLOCK" is a stage-progress bar: START · RUMOURS · KING VISITS, each stage lit as you reach it.
  - Buying a node gives a burst of yellow pixel sparks and a bolt thunk.
- **HIGH SCORES sheet** (the trophy button in the HUD next to sound and settings, and a row in Settings; open any time, it is not an ending): neon stat tiles (play time, runs, Tokens, taps, crew swings and whiffs, best income, fastest run, **MOLE KING LV**, King defeats, visits, best time and last payout), a **BEST SEASONS** table, and moles bonked.
  - The table lists the best runs by cash (rank 1ST to 5TH, "RUN 3", cash, time). The running run is marked "◀ YOU", and is shown below the top five if it did not make it.
- **Settings:** reduce motion turns off ambient animation, shake, hit-stop, the blinking labels and the neon pulses.

## Sound (reused from 004)
Copied into `prototypes/005-mole-idler/audio/` (prototypes must be self-contained); nothing is linked from 004's folder. `CREDITS.md` is trimmed to these files; all are CC0.

| Use | Files |
|---|---|
| Hand hit (a wood mallet bonk plus a faint bell ding) | `bfh1_wood_hit_01`, `bfh1_wood_hit_02`, `bfh1_wood_hit_03`, `drop_002`, `glass_005` |
| Whack-Bot hit (a small metal clink, pitched up, quieter) | `bfh1_metal_hit_04`, `bfh1_wood_hit_02` |
| Add Hole (a metal panel clunk), Workshop buy (a bolt thunk) | `bfh1_metal_hit_05`, `bfh1_metal_hit_04`, `drop_002`, `drop_004` |
| KO of a tough mole, King hits | `bfh1_wood_breaking_02`, `bfh1_rock_falling_01` |
| Armor, crown clang | `bfh1_metal_hit_04`, `bfh1_metal_hit_05` |
| Whiff | `cloth2`, `cloth3`, `pluck_002` (the "boing") |
| Bomb | `explosion` |
| Cash, Golden Mole, Frenzy fill, jingles, Piggy coin fountain | `glass_001`, `glass_002`, `glass_003`, `glass_005`, `pluck_001`, `handleCoins` |
| Buy, UI, error, Cash Out, Frenzy start, King arrives | `click_001`, `select_004`, `error_008`, `confirmation_001`, `bong_001`, `drop_004` |
| Music | `music_game.ogg` (the board), `music_menu.mp3` (Workshop) |

`js/audio.js` is adapted from 004 (same loudness table and pooling) with new event names: `hit`, `crewHit`, `whiff`, `clank`, `ko`, `coins`, `golden`, `frenzy`, `lucky`, `bomb`, `buy`, `season`, `king`.

## Thumbnail
`window.labCapture.prepare()` sets up a run-4 board with `?capture`:
- 16 holes with a mix of moles, 15 bots with one mid-whiff and one mid-hit
- a Golden Mole up, Frenzy on, the HUD at about "$4.56M · +$38.2K/s"
- the NEED CREW chip showing

## Out of scope
- Accounts, cloud saves, leaderboards, ads or purchases.
- A second prestige layer, multiple boards or worlds, Poker-style expeditions, cosmetic hats.
- An achievements list (the stats screen covers it; no grind achievements by design).
- Real painted art, more than two music loops, localisation.
- Daily challenges and seeds beyond `?seed=` for testing.
- Balancing the very long game (hours of runs): it has no cap, but only the first hour is tuned.
- Any ending, win state or credits screen: the game is endless on purpose.

## Questions for `prototype-builder`
1. *Settled:* the board is one `<canvas>` with pre-rendered sprites (see "Look").
2. The time skip and the sim both need the game rules without the DOM. Is one shared rules module (used by `game.js` and `sim.js`) practical, as in 004?
3. Can the sim play a whole 9-run game (nine cash outs) (about 75 min of game time at 20 ticks/s, about 90,000 ticks) in under 10 s in the browser?
4. iOS Safari and rapid taps: is 004's `<audio>` pool fast enough at 8–12 hand hits/s, or does it need Web Audio (which can't load from `file://`)?
5. Is `pointerdown` with multi-touch plus `touch-action: manipulation` enough to stop zoom and scroll on the board on iOS and Android?

## Decisions (settled with the user, 2026-12-13)
1. **Tokens count lifetime cash** (the $100 / +$300 / +$500 ladder over the whole career), granted only when you Cash Out.
2. **Hand and crew share the same moles.**
3. **A pure endless incremental, no ending; the King is a recurring boss that pays coin** (the user's call, 2026-12-14; replaces "a finite arc to the Mole King, then free play"). He visits on his own once King's Burrow is owned, pays cash when beaten, and just leaves if you do not: nothing about him is tied to winning or losing the game.
4. **Theme: a video arcade cabinet with Whack-Bots** (the user's call, 2026-12-14; replaces the carnival booth, which replaced the garden look with gnomes). The board is the CRT screen of an upright machine with a neon marquee, side art and a control panel, in magenta, cyan and yellow on black. Only display text, the HI-SCORE stat and visuals changed; ids, numbers and saves did not.
5. **No offline progress; the game runs in a background tab** (the user's call, 2026-12-14). Closing or reloading pays nothing. A hidden tab keeps simulating, with one catch-up capped at 120 s. The Night branch became the Break Room: bonuses for play while you are not tapping.
6. **Keep the three forks** in the Workshop.
7. **Title: Molehill Millionaire** (the in-game company is Whack & Co.).
8. **More mole variety:** Piggy Bank Mole (money) and Lucky Mole (a buff) added, for 12 kinds plus the King.
9. **Permanent unlocks need a run to end** (Tokens are granted only at Cash Out). *The second half of the original decision, "the Workshop is shopped only on the Cash Out screen", is superseded by decision 10.*
10. **No Seasons: one non-stop run; Cash Out is an optional prestige that resets the board and continues automatically; the Workshop is buyable any time with granted Tokens** (the user's call, 2026-12-14). Nothing waits for a click: a Cash Out grants the Tokens, resets and starts the next run in the same instant (a ≤ 1.5 s CRT flicker over the live board), the Workshop is the shop's fifth tab (plus an optional full-size overlay), and a run-start node bought mid-run applies at once. Replaces "the Cash Out screen, the full-screen Workshop and PRESS START ▶ SEASON N".
11. **Economy v2: money goals and pay by mole type** (the user's call, 2026-12-14). Time no longer gates anything: every card, tab and Mole Pack is unlocked by a visible **money goal** on lifetime cash (a GOAL bar, a ladder from $25 to $10M, then endless ×2.5 goals that each add +5% mole value), Golden Moles are a rare spawn chance (not a timer) that pays 30× your best mole, and the Mole King comes when a run's earnings reach his mark ($1M, then ×5), not on a clock. Cash comes from the **mole type, not the damage**: each mole pays its value once (each hit pays `value × HP removed ÷ max HP`, overkill pays nothing), every owned type has a Value upgrade card in the Moles tab ($5 → $6 and so on), and Hammer and Crew Power only knock tough moles out faster. Numbers, formulas and the sim results are folded into the sections above.
