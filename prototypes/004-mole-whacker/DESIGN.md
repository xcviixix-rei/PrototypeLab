# Mole Whacker Roguelite: Design Doc (v0.4)

Filled in from the rough GD with research on Balatro, Raccoin, Slay the Spire, Bills Must Be Paid, Click the Button, Hades, Vampire Survivors / Ball x Pit and Nodebuster. Every number lives in `js/data.js` (`TUNING` plus the content tables), so this doc and the prototype stay in sync.

## How to run
- Part of the Prototype Lab (`prototypes/004-mole-whacker/`). Open it from the lab home page, double-click `index.html`, or run `python -m http.server 8000` from the lab root and open http://localhost:8000/prototypes/004-mole-whacker/.
- **Saving** uses the lab's save helper: one `localStorage` key, `prototype-lab:004-mole-whacker:save-v1`, holding `{ v, savedAt, state: { meta, run, rng } }`. See the README's Saving section.
- Press `` ` `` (backquote) or F2 for the **dev panel**:
  - Cheats: Stars, tickets, ending the round, discovering all moles, maxing the Skill Tree, unlocking all Heat, completing the bounty, giving a fusion pair, and starting an event.
  - A **balance simulator** that plays whole runs with a bot.

## Pillars
1. **Arcade feel first.** Whacking has to feel crunchy on its own: squash, particles, hit-stop, a combo ding, a hammer cursor and soft, leveled sounds.
2. **"Just one more match."** Short rounds (a stamina bar, about 20s for a fresh player), a clear target, a shop after every round, and a small surprise between matches.
3. **Builds, not just stats.** Relics combine (flat points × Mult × multipliers) and fuse, so two runs play differently.
4. **Losing still pays.** Every run earns Stars for the Skill Tree, plus one-time achievement Stars.

## What we took from each reference

| Game | What it does | What we used |
|---|---|---|
| **Balatro** | Blinds with target scores; jokers in 5 slots; shop with rerolls; interest; boss blinds; **stakes**; **challenge decks**; collection | Match = blind, round = hand. Points = base × Mult. 5 relic slots, reroll +1 each, interest 1 per 5. Boss every 3rd match. **Arcade Heat** = stakes. **Challenges** = challenge decks. **Collection** screen. |
| **Raccoin** | Coin-pusher roguelike: payout goals, Chips (passive) in a shop, Keychains picked after waves | Arcade framing. Relics = Chips, **Buffs = Keychains** (1 of 3 after each match, no slot). Bombs = Bad Coins. Capsule Machine. |
| **Slay the Spire** | Relics, potions, elites and bosses, boss relics, characters, **"?" event rooms** | Consumables (potions), **major** buffs from bosses, **hammers** = characters, **events** between matches. |
| **Bills Must Be Paid** | Active incremental with a **stamina** limit and a skill tree that survives failed runs. Reviews call its debt system frustrating | **Stamina instead of a timer.** A target "bill" every match. Missing it ends the run cleanly, with no debt. |
| **Click the Button** | Click for chest rewards; quick dopamine; called shallow | Golden Moles and capsule pops for the dopamine; depth comes from synergies. |
| **Hades** | **Heat** (Pact of Punishment) and **bounties** | Heat levels with stacking rules; a **bounty** each match. |
| **Vampire Survivors / Ball x Pit** | Two items **evolve / fuse** into a stronger one | **Relic Fusions** at the Prize Counter. |
| **Rogue Legacy / Nodebuster** | Big persistent tree you explore; Nodebuster's reviews criticise trivial achievements | The radial **Skill Tree** with fog of war. **Achievements** pay real Stars for real goals. |

## Core loop
```
TITLE ─▶ pick a hammer (+ Arcade Heat) or a Challenge
RUN ── 10 matches, bosses at 3 / 6 / 8 / 10 (Mole King) ──▶ victory (then optional Endless)
       (the player is never told how many matches there are)
 └ MATCH (target score + an optional BOUNTY)
    └ ROUND ×3 (whack until stamina runs out) ─▶ Tickets + Mole Radar % ─▶ PRIZE COUNTER ─▶ next round
    └ match end: score ≥ target?
        yes ─▶ Radar summary ─▶ pick 1 of 3 BUFFS ─▶ Prize Counter (fuse relics) ─▶ 45%: "?" EVENT ─▶ next match
        no  ─▶ GAME OVER ─▶ Stars (+ achievements) ─▶ SKILL TREE ─▶ new run
```
- If the target is met before the last round, the player can **Clear now** (+3 tickets per unused round) or **Keep playing** (more Radar progress).
- Once the target is met **during** a round, an **END ROUND** button appears (or press Enter). Leftover stamina pays 1 ticket per 10 ⚡ (max 5).
- **Continue Run:** the run is saved at the match intro, the Prize Counter, buff picks and events, so you can close the tab and resume. Quitting mid-round restarts that round.

## Stamina (replaces the round timer)
A round lasts until stamina hits 0.

| Action | Stamina |
|---|---|
| Every second (fatigue) | −1 (paused while Freeze Spray holds the board) |
| Whack a mole | −1 (tough moles need several whacks, so damage saves stamina) |
| Whiff (empty hole) | −2, and it breaks the combo |
| A mole escapes | −1 (stops stalling; speed turns stamina into hits) |
| Whack a bomb | −4, plus the score penalty |
| Whack a Snack Mole | +2 |

- Base stamina is **50** per round.
- **Spawn rate is a power stat.**
  - The board starts quiet: a mole about every 0.85s, at most 3 up at once.
  - It never gets busier by itself.
  - Fatigue drains stamina every second, so more moles means more whacks (and points) before the round ends. A fresh player gets about 25 whacks in a 20–25s round.
  - More moles come only from upgrades: Mole Magnet (+25%), Frenzy Mode (+30%, +1 on the board), Mole Hotel (+50%), the Mole Call (+10%/level) and Crowded Lawn (+1 on the board, +10%) skills, Expansion Pack, Hydra Hammer and Frenzy Soda.
- **Why fatigue:**
  - Without it, a round is pure stamina. Every mole costs 1 ⚡ whether you whack it or it escapes, so a slow board only made rounds longer and easier: fewer escapes, perfect accuracy, the same ~50 whacks.
  - With fast spawns (the old 0.45s), there was always a target, so humans hit nearly everything and early targets were cleared 3× over without shopping.
- **Sources:**
  - Skills: Big Lungs, Iron Lungs
  - Relics: Water Bottle, Energy Crystal, Bottomless Canteen
  - Buffs: Second Battery, Marathon Training
  - Energy Bar, the Arcade Gym event, and the Feather Mallet (+50%)
- Refunds and free swings (Snack Break, Protein Shake, Light Touch, Effortless) are kept small. The first balance pass let a full tree stretch rounds past 2 minutes.
- **Overdrive** (Stamina capstone): when you run out, you get 5 more seconds of free whacks at ×2.

## Scoring
`points = (mole value + flat bonus) × (combo Mult + bonus Mult) × multipliers × crit`
- **Combo:** +1 per hit. Every 5 combo adds +0.25 Mult (cap ×3).
- **Crit:** base 0%, ×2. **Par** = target ÷ rounds; beating it pays +1 ticket.
- **Bomb:** −10% of the round score (min 25) and the combo.

## Accuracy
- **What counts:** accuracy = whacks on moles ÷ (whacks + misses). Misses are whiffs and whacked bombs. Escapes, splash hits, Earthquake and the Whack-Bot don't count.
- **HUD:** a live counter under the round score, for example "🎯 92% 23/25". It turns green while you're still perfect and red below 90%; hover for details.
- **Perfect round:** 100% accuracy with at least 10 whacks pays **+25% round score** (added before it counts toward the target) and **+3 🎟** in the payout.
  - It gets its own banner and results line.
  - The **Sharpshooter** achievement is 3 perfect rounds in one run.
- **Why:** stamina already punishes misses (−2 ⚡). The perfect bonus gives careful players a reason to hold their swing instead of spamming. The sim bot (7% miss rate) almost never gets it, so its balance numbers are conservative.

## Difficulty: 10 hidden matches, built to be lost at first
Targets grow about ×1.7–2 per match. In-run upgrades alone can't keep up, so a first run ends around match 3–6. From the first boss on, a run that ignores the Prize Counter fails.

| Match | Area | Target | |
|---|---|---|---|
| 1 | Kiddie Corner | 500 | a tutorial: even the casual bot clears it |
| 2 | Kiddie Corner | 1,000 | |
| 3 | Kiddie Corner | 1,800 | boss: needs a relic or a good buff |
| 4 | High-Score Hall | 3,300 | |
| 5 | High-Score Hall | 5,800 | |
| 6 | High-Score Hall | 10,000 | boss |
| 7 | The Back Room | 17,000 | |
| 8 | The Back Room | 28,000 | boss |
| 9 | The King's Burrow | 55,000 | |
| 10 | The King's Burrow | 90,000 | **The Mole King** |
| 11+ | Endless Basement | ×1.7 per match | boss every 3rd |

**Hiding the length:**
- Screens show only the area name and "MATCH N", never "N of 10".
- The intro shows the road so far plus three fogged "?" dots, and your record.

**Every match is harder** (but never busier, see Stamina):
- Moles stay up ×0.955 per match (match 10: ×0.66), so more of them escape.
- Plain moles get rarer, and the Radar adds tougher and trickier ones (Hard Hats, Bombs, Thieves, Iron).
- Targets grow faster than the board's own value.
- In Endless, mole speed bottoms out at ×0.55 around match 14. After that only the ×1.7 targets (and boss rules) push back.

**Bosses can't be skipped:** Extra Credit and Insurance don't work on them.

**Boss rules** (never the same twice in a row):
- Rush Hour, Safety Inspection, Minefield, Blackout and Tilt Sensor.
- Union Rules (−25% stamina), Sticky Floor (whiffs +2 ⚡, escapes +1 ⚡) and Heist Night (constant Thief Moles).
- **The Mole King** (match 10).

### Arcade Heat (Balatro stakes / Hades Heat)
- Unlocked by winning; each win unlocks the next level.
- **Every level multiplies all targets ×1.33**, compounding (Heat 8 ≈ ×9.8). It also stacks one rule:

| Heat | Rule |
|---|---|
| 1 | Thieves' Guild: Thief Moles from match 1 |
| 2 | Tight Wallet: start with 0 🎟, interest cap −2 |
| 3 | Short Breath: −6 stamina |
| 4 | Skittish Moles: moles stay up 12% shorter |
| 5 | Price Hike: relics +3 🎟, everything else +1 🎟 |
| 6 | Bomb Season: bombs from match 1, twice as often |
| 7 | Boss Rush: boss targets +25% on top |
| 8 | No Mercy: no Extra Credit, 1 fewer buff choice |

- Heat pays +20% Stars per level.
- Hammer cards show a 🏆 with your best Heat win.
- Heat is the endgame: a full Skill Tree crushes Heat 0 but wins Heat 8 only about half the time.

### Balance sim
The bot buys the priciest relics, fuses whenever it can, picks random buffs and event options, never uses consumables and never ends rounds early. The **never shops** variant skips the Prize Counter (it still takes free buffs and plays "?" events). Its job is to prove that ignoring the Prize Counter loses.

After the pacing pass (fatigue, quiet board, new targets), 12–16 runs per row:

| Bot | Skill Tree owned | Heat | Run usually ends | Wins | Round length |
|---|---|---|---|---|---|
| casual | empty | 0 | match 3–6 (clears match 1 every time) | 0 / 16 | 20–23s |
| good, never shops | empty | 0 | match 3 (the first boss) | 0 / 16 | 19–22s |
| good | empty | 0 | match 3–6 | 0 / 16 | 22–24s |
| pro, never shops | empty | 0 | match 3–5 (half at the first boss) | 0 / 16 | 23–24s |
| pro | empty | 0 | match 4–6 | 0 / 16 | 22–23s |
| good | rings 1–3 (★607, ~15–20 runs) | 0 | match 8–9 | 1 / 12 (~8%)† | 28–32s |
| good | everything (★1,702) | 0 | — | 6 / 6 | 45–55s* |
| good | everything | 8 | match 10 | 4 / 8 | 45–55s |

Before the pass, the good bot died at match 5–7 whether it shopped or not, and the pro bot reached match 7–8.

\* The bot never ends rounds early. A player would press END ROUND once the target is met, so overkill rounds are much shorter in practice.

† The bot never buys or uses consumables (1–3 🎟 and strong) and rarely earns perfect-accuracy bonuses, so human players should do better than this.

Re-run from the dev panel, or in the console with `runBalanceSim('good', 5, 'classic', 'ring2', heat, shop)`. Profiles are `casual`, `good`, `expert` and `pro`. Presets are `none`, `early`, `ring2`, `half` and `full`. `shop = false` skips the Prize Counter. The sim never writes to your save.

## Moles (discovered in-run by the Mole Radar)
| Mole | HP | Pts | Up time | Notes |
|---|---|---|---|---|
| Mole | 1 | 10 | 1.25s | starting pool |
| Zippy Mole | 1 | 20 | 0.70s | fast |
| Golden Mole | 1 | 15 | 0.85s | drops **2 tickets** |
| Hard Hat Mole | 2 | 30 | 1.45s | first hit knocks the helmet off |
| Snack Mole | 1 | 15 | 0.95s | **+2 ⚡** when whacked |
| Bomb in Disguise | – | – | 1.60s | **don't whack** |
| Mama Mole | 1 | 25 | 1.35s | spawns 2 Baby Moles |
| Jumpy Mole | 2 | 40 | 1.15s | jumps to another hole when hit |
| Thief Mole | 1 | 35 | 0.80s | escapes **steal 1 🎟** |
| Ghost Mole | 1 | 45 | 1.05s | flickers |
| Iron Mole | 4 | 70 | 2.10s | tank |
| Mole King | 12 | 250 | 3.2s | final boss |

**Mole Radar** (the GD's "percentage until the next mole"), filled **every round** so there is always something to look forward to:
- **Each round** adds 60% × (round score ÷ match target). The per-match total is capped at 150% before Radar bonuses (Radar Tuning, Mole Whisperer).
- **During the round:** the HUD radar bar fills **live** as you score. It shows "100% ✨" when this round will find a mole.
- **Round results:** a radar row shows the silhouette of the next mole and "34% → 52% (+18%)" with an animated bar.
- **At 100%:** the next mole is revealed right on the round results screen ("NEW MOLE DISCOVERED!") and joins the pool **from the next round**. The leftover percentage carries toward the one after.
- **Match clear:** shows a summary: "+X% this match", the moles discovered, and the current %.
- Overkill still fills it faster, and new moles are worth more, so strong rounds lead to harder but juicier boards.

## Bounties (Hades)
- Every match has one optional bounty, shown on the intro and in the HUD with a progress bar.
- Ten types:
  - Whack N Golden Moles, reach an N combo, land N crits, a round with no whiffs, whack N moles, half the target in one round, finish at 150%, clear without a bomb, whack N tough moles, end a round with 15+ ⚡.
- Goals scale with depth. Bounties only appear when possible (e.g. no Golden bounty before Golden Moles exist).
- The reward is shown up front: tickets, a random consumable, or a free Uncommon/Rare relic. It is paid the moment the bounty completes.

## Events between matches (Slay the Spire "?" rooms)
After a match's Prize Counter there is a 45% chance of an event, never twice in a row. Each event is a risk/reward choice with a "walk away" option:

| Event | Choice |
|---|---|
| **Claw Machine** | 6 🎟 a try, up to 3 tries, 35% chance of a relic |
| **Fortune Teller** | Pay 5 🎟 for a −20% next target, or take +10 🎟 for a +20% next target |
| **Arcade Gym** | Free and run-long: +5 ⚡, +4 points, or +6% crit |
| **Double or Nothing** | Bet half your tickets |
| **Shady Vendor** | A shown Rare relic for 15 🎟 (Rares normally cost 22) |
| **Suspicious Hole** | 50%: a relic; 50%: lose 25% of your tickets |
| **Tinkerer's Bench** | 5 🎟: your lowest-rarity relic becomes one rarity higher |
| **Lost & Found** | A consumable or +8 🎟 |
| **Mole Shrine** | 6 🎟: Mole Radar +50% |

## Economy: Tickets
**Paid after every round:**
- Base 3 + round number + (match ÷ 3), so it grows every round.
- Golden Moles, +1 for beating par, **+3 for a perfect-accuracy round**, interest (+1 per 5 held, max 5), relic and buff bonuses, Overtime Pay.
- Thief Moles subtract.

**Other income:**
- Start with 6 🎟.
- Clearing early: +4 per unused round.
- Ending a round early: 1 per 10 ⚡ left (max 5).
- Skipping a buff: +6.
- Bounties and events.

**Prices:** relics are the big decision; consumables are impulse buys.

| Item | Price | Sells for |
|---|---|---|
| Common relic | 10 | 5 |
| Uncommon relic | 15 | 7 |
| Rare relic | 22 | 11 |
| Fused relic | (not sold) | 15 |
| Consumables | 1–3 | 1 |
| Capsule Machine | 12, +3 per pull | – |
| Reroll | 2, +1 each | – |

- A typical match pays about 20–25 🎟, enough for one relic plus a few consumables.
- Heat 5 adds +3 to relics and +1 to everything else.
- Event prices scale to match: Claw Machine 6 a try, Shady Vendor 15 for a Rare.

## Prize Counter (shop)
- **When:** after every round and every match.
- **Stock:**
  - 3 relics (4 with Extra Stock). Rarity weights shift by area: 70/25/5 → 32/40/28.
  - 2 consumables (3 with Bulk Deals) and the Capsule Machine.
- **Only content unlocked in the Skill Tree appears.** A fresh save has 21 of 36 relics and 6 of 12 consumables.
- **Selling:** relics sell for half (full with Appraiser), consumables for 1.
- **Slots:** 5 relic slots and 3 consumable slots (both can be raised).
- **Fusions:** when you own both halves of a recipe, a **FUSE!** box appears.

## Relics (36 for sale + 12 fused)
**In the pool from the start (21):**
- **Common:** Rubber Grip, Lucky Penny, Water Bottle, Warm-Up Band, Glue Trap, Gold Detector, Sugar Rush, Last Gasp, Mole Magnet, Piggy Bank, Can Opener, Bomb Squad Badge
- **Uncommon:** Iron Weight, Four-Leaf Clover, Steady Hands, Coupon Book, Running Shoes, Foreman's Clipboard
- **Rare:** Double Down, Golden Hammer, Energy Crystal

**Unlocked by the Skill Tree's Relic Catalogs (15):**
- **I:** Streak Ribbon, Token Jar, Perfectionist, Protein Shake
- **II:** Ticket Wheel, Fresh Legs, Light Touch, Glass Hammer
- **III:** Score Snowball, Collector's Card, Hydra Hammer, Marathon Medal
- **IV:** Zen Mallet, Shockwave Charm, Lucky Seven

**Relic Fusions** (Vampire Survivors / Ball x Pit):
- Fusing two relics frees a slot.
- Shop cards show each relic's partner. The result stays "???" until you've made it once.

| Recipe | Fused relic |
|---|---|
| Rubber Grip + Iron Weight | **Titan Grip**: +8 points, +2 damage |
| Four-Leaf Clover + Lucky Penny | **Pot of Gold**: +20% crit, crits may drop 🎟, +2 🎟 per round |
| Water Bottle + Energy Crystal | **Bottomless Canteen**: +15 ⚡, moles stay up 15% longer |
| Double Down + Glass Hammer | **Diamond Hammer**: ×3.5 points, whiffs cost 3% score |
| Sugar Rush + Last Gasp | **Bookends**: ×3 on the first 10 swings and at ≤10 ⚡ |
| Glue Trap + Mole Magnet | **Mole Hotel**: +50% spawns, moles stay up 30% longer |
| Warm-Up Band + Streak Ribbon | **Marching Band**: 15 starting combo, faster and higher combo Mult |
| Steady Hands + Perfectionist | **Zen Master**: whiffs never break combo, +1/+2 Mult |
| Golden Hammer + Gold Detector | **Midas Touch**: Golden Moles ×4, 15% 🎟 per whack |
| Coupon Book + Piggy Bank | **Loyalty Card**: −30% prices, +6 interest cap |
| Hydra Hammer + Shockwave Charm | **Kraken Hammer**: 2 splash damage, 35% re-pop |
| Can Opener + Foreman's Clipboard | **Heavy Metal**: +2 damage and ×2.5 vs 2+ HP moles |

## Consumables (12), keys 1–3
- **From the start:** Freeze Spray, Frenzy Soda, Combo Juice, Energy Bar, Worm Lure, Scratch Card
- **Demolition Kit:** Earthquake, Mega Mallet
- **Gold Rush Kit:** Golden Bell, Lucky Coin
- **Gadget Kit:** Whack-Bot, Hype Horn

## Buffs: 1 of 3 after every match, free, permanent
- **Normal:** Heavier Head, Second Battery (+5 ⚡, stacks), Combo Theory, Golden Era, Compound Interest, Payday, Slow-Mo Pills, Frenzy Mode, Eagle Eye, VIP Card, Free Refills, Deep Pockets, Light Swings
- **Major** (bosses): Bonus Round, Relic Shelf, Expansion Pack (4×3 board), Seismic Swing, Jackpot Mindset, Insurance Policy, Big Spender, Marathon Training (+10 ⚡)
- **Skip:** +4 🎟.
- **Skill Tree extras:** Lucky Draw (rerolls), Buff Insight (4 choices), Second Helping (also a normal pick after bosses).

## Hammers (starting loadouts; all but Classic are unlocked in the Arsenal branch)
| Hammer | Perks |
|---|---|
| Classic Mallet | Balanced |
| Squeaky Hammer | +2 combo per hit, whiffs halve the combo, points ×0.8 |
| Sledgehammer | 2 damage, ×1.3 points, slow swings |
| Golden Mallet | +8 🎟, Golden Moles from the start, +5 interest cap, −1 relic slot |
| Feather Mallet | +50% stamina, whiffs cost 1, ×0.8 points |

## Challenges (Balatro challenge decks)
- Unlocked by reaching match 4 once.
- Fixed hammer and rules, played at Heat 0. Your Skill Tree still applies.
- Beating the Mole King pays the Stars once and earns a 🏅.

| Challenge | Hammer | Rules | ★ |
|---|---|---|---|
| Glass Cannon | Classic | Start with Glass Hammer + Double Down, only 3 relic slots | 15 |
| Marathon | Feather | ×2 stamina, ×2 targets | 15 |
| Bomb Disposal | Classic | Every match is a Minefield; start with Bomb Squad Badge | 15 |
| Flat Broke | Golden | Rounds pay no base tickets and no interest | 20 |
| Rush Hour | Squeaky | Moles retreat 30% faster, ×1.5 points | 15 |
| Heavyweight | Sledge | 1 round per match, ×2.5 stamina | 20 |
| Self-Made | Classic | No buffs; +15 🎟 instead after each match | 20 |

## Meta progression: Stars, Skill Tree, achievements, collection
**Stars per run:**
- Clearing match N pays N (1 + 2 + 3 …).
- +3 per boss, +3 for playing (short early runs still feed the tree), +3 for a new record, +20 for a victory.
- +20% per Heat level, Star Collector +15% per level, and challenge first clears.

**Achievements (29):**
- Each pays 5–80 Stars once, with a toast when earned.
- Goals include clearing matches 3/6/8, beating the King, winning on Heat 1/4/8, Endless match 13, combos of 50/150, rounds of 5k/50k, a flawless round, 3 perfect-accuracy rounds, 10 Golden Moles, holding 60 tickets, 3 bounties, discovering every mole, fusions, 2,000 total kills, Overdrive, 30 skills, the full tree, a win with each hammer, and 3 challenges.

**Skill Tree** (75 skills, saved in `state.meta` of the lab save key):
- **Layout:** a radial map with fog of war (buying a node reveals its children) and six bridge nodes between branches. Drag to pan, scroll to zoom.
- **Cost:** about 1,750★ in total.

| Branch | Ring 1 → ring 6 highlights |
|---|---|
| **Power** | Grip Tape → Combo Drills / Sweet Spot → Rhythm Section, High Ceiling, Heavy Crits, Armor Piercing → Tempered Steel, Perfect Form → Power Training → **Arcade Legend** |
| **Stamina** | Big Lungs → Light Footwork / Snack Break → Sleepy Moles, Let It Go, Second Wind → Extra Credit, Iron Lungs → Double Shift, Effortless → **Overdrive** |
| **Wallet** | Allowance → Savings Account / Golden Touch → Haggler, Banker, Tip Jar → Friendly Clerk, Extra Stock → Trust Fund, Bulk Deals → **VIP Membership** |
| **Arsenal** | Pocket Pouch → hammers, Head Start, Demolition / Gold Rush / Gadget Kits → Utility Belt, Recycler, Quartermaster |
| **Relics** | Relic Catalogs I–IV, Lucky Charm, Rare Finds, Appraiser, Trophy Shelf, Heirloom, Display Case → **Curator** |
| **Radar** | Radar Tuning → Field Guide / **Mole Call** (+10% spawns per level) / Lucky Draw → Bomb Drill, Gold Fever, **Crowded Lawn** (+1 on the board, +10% spawns), Buff Insight → Mole Expert, Second Helping → Big Game Hunter, Star Collector → **Mole Whisperer** |
| **Bridges** | Power Nap · Overtime Pay · Clearance Sale · Spare Parts · Treasure Map · Clutch Whack |

**Collection** (Balatro collection / StS compendium):
- Tabs for relics, fusions, consumables, buffs, moles, achievements and stats.
- Undiscovered entries show "???", with a hint about which skill unlocks them.
- **Stats** shows lifetime totals and the last 10 runs.

## Onboarding: coach tips
- Short tips pop up in the bottom-left the first time something happens:
  - In a round: the first round, a whiff, an escape, a combo, low stamina, a bomb, a Golden Mole, a Thief, the END ROUND option, the first perfect-accuracy round.
  - Between rounds: the shop, a bounty, buffs, an event, a fusion, the Skill Tree, game over.
- They never pause the game. A newer tip replaces a waiting one.
- Turn them off, or show them all again, in Settings.

## Look: the arcade room
Everything is inline SVG and CSS (`js/scene.js`), with no image files, so it is easy to restyle.
- **The room** sits behind every screen:
  - A purple wallpapered wall with ceiling string lights and spotlights.
  - Neon signs: ★ ARCADE ★, PRIZES, OPEN 24/7, and vertical WIN / PLAY signs.
  - A HIGH SCORES board whose "★ YOU" line shows your real best run score.
  - Two arcade cabinets (GALAXY and TURBO, with pixel-art screens and blinking INSERT COIN) and a claw machine full of plushies.
  - A gumball machine, a skee-ball lane, a prize shelf of plush toys with ticket price tags, and cosmic arcade carpet.
- **Two layers:** static art with glow filters is painted once. A separate, filter-free layer animates the cheap things: twinkling string lights, the claw swinging and dipping, a skee-ball rolling up the lane, the INSERT COIN blink, and a neon letter that flickers like a dying tube. Settings has a **Room animation** toggle for slow machines.
- **In a round:** the board is a **lacquered whack-a-mole cabinet** with a gold trim, a ★ MOLE WHACKER ★ sign, and chasing marquee bulbs that resize with the 4-column board. The claw machine and gumball machine stand in the gaps beside it. The side panels are frosted glass, so the room glows through.
- **Menus** tint the room instead of hiding it. The title screen shows it almost fully, and the title marquee has its own chasing bulbs.

## Audio and feel
- **Sound:** soft CC0 samples (Kenney and others), leveled by measured loudness.
- **Music:** two CC0 chiptune loops (menu / in-run) that crossfade, mixed under the sound. See `audio/CREDITS.md`.
- **Settings:** sound volume, music volume, screen shake, hit-stop, coach tips and room animation. M mutes everything.
- **Juice:**
  - Hit-stop on crits, Iron Moles and the King.
  - A score pop and board flash on 1,000+ hits.
  - A fire glow at max combo.
  - Toasts stack instead of overlapping.

## Controls
- **Whack:** click, Q W E / A S D / Z X C (R F V on the 4-column board), or the numpad.
- **Consumables:** 1–3. **End round early:** Enter. **Pause:** Esc or P. **Mute:** M.

## Open questions and next steps
- **Escape cost.** Fatigue now stops stalling on its own, so the 1 ⚡ per escape only punishes slow hands. If a fully upgraded board feels harsh, try 0.5.
- **Fatigue feel.** Does a 1 ⚡/s drain read as "stamina" or as a hidden timer? If it feels like a timer, show the drain on the bar.
- **Late-game round length.** Full-tree rounds still run about 45–70s when every point matters. The END ROUND option fixes overkill rounds, but not close ones.
- **Tree pacing.** About 600★ (roughly 15–20 runs) to the first realistic win. If playtests feel grindy, raise Stars per match.
- **Stars after a full tree** have nothing left to buy. Could feed Heat-only cosmetics or a prestige layer.
- **Mouse travel vs keyboard.** Keyboard players are much faster; consider separate leaderboards or board sizes.
- **Daily runs.** A seed can't reproduce a real-time game, so challenges cover curated runs instead. A daily challenge (a rotating rule set) could reuse that system.
- **Real art.** Everything (moles, hammers, the arcade room) is inline SVG and easy to swap for painted art later.
