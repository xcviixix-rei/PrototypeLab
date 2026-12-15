# 005 · Molehill Millionaire

**Status:** exploring · **Author:** AugustAurelien · **Started:** 2026-12-13

## Question

Can whack-a-mole carry a pure, endless idle incremental (like Click the Button or the Gambler's Table: no ending and no Seasons, one non-stop run that you can stop whenever you want) where you hand the hammer to a crew of fallible helpers (with an accuracy stat you raise against evasive, high-value moles), without making your own taps pointless? We call it a yes if three things hold:
- From the second run on, an active player still earns about 2× an idle one, and hand taps are at least 30% of their income.
- The first Cash Out feels worth it by minute 12.
- The Mole King works as a recurring boss event that pays coin: he first shows up for an active player around minute 50 and is beaten for a big payout, and later visits stay beatable, with nothing tied to winning or losing the game.

## Success criteria

1. **Taps stay worth it.**
   - The balance sim shows active ÷ idle income of 1.7–2.2× in runs 2–5.
   - The dev panel shows the hand's share of an active player's income (taps, Foreman's Bonus, Frenzy, Golden Moles) at 30% or more in those runs.
2. **The first reset pays off.**
   - **Active bot:** first bot by 1:30, Cash Out unlocked by 8:00, and the Cash Out glow (+30 Tokens) by 10:00.
   - **Playtesters:** 3 first-time players cash out for the first time between 8 and 14 min.
   - **Run 2:** the HIGH SCORES sheet shows it passing run 1's total cash in 4 min or less, and 3 of 3 testers say it felt clearly faster. Nobody has to click anything to continue after a Cash Out.
3. **The bottleneck alternates:** the "NEED MOLES / NEED CREW" chip flips at least 4 times during the active bot's run 1.
4. **The Mole King is a recurring boss, not an ending:**
   - The active bot's first Mole King defeat lands at about 50–80 min of play, and later visits stay beatable (the sim beats nearly all of them in 50–80 s of his 90).
   - There is no win state: the game goes on after every defeat or despawn, and nothing is lost when he slips away.
   - 2 of 3 playtesters beat him once within 90 min, over at most two sittings, and say the payout was worth the effort.
5. **It stays readable:**
   - On a 375 px phone with 16 holes, 25 bots and Frenzy on, the page holds 50 fps or more (DevTools performance), with no more than 12 floating numbers on screen.
   - 3 of 3 testers can say why a given mole escaped (bot missed, or it was too fast).

## What it does

Built and playable. Every number below comes from `js/data.js`.

- **Tap moles for cash.** Every mole type has a value ($5 Mole, $10 Zippy, $30 Hard Hat ... $800 Iron), paid as it is knocked out: each hit pays its share of the HP removed, so a whole mole always pays exactly its value and a bigger hammer only gets there faster. Your hand never misses.
- **Money goals unlock everything.** A GOAL bar above the board shows the next goal ("EARN $80 → BUILD A BOT"). Goals count all the cash you ever earned, so each unlock (a card, a tab, a Mole Pack) stays for good. After the last unlock, endless goals keep coming, each worth +5% mole value. Nothing is unlocked by time.
- **Value upgrades:** the Moles tab has a "Mole Value" card from the start ($5 → $6 ...) and one for every other type you own.
- **Build Whack-Bots** (up to 25) that swing on their own. Upgrade their Speed, Power and Accuracy, then Smarts (avoid bombs, pick the best target, teamwork).
  - Hit chance = accuracy − the mole's evasion, between 5% and 95%.
  - Misses are visible and a bit silly: a toe-hop, a hammer to the face, a dizzy spin.
- **Grow the board:** add holes (3 → 16), buy Pop-Up Springs (moles respawn faster), Prize Payout (+20% on every mole's value per level) and Slow Springs (moles stay up longer). Cards say "$X to go" or "Ready!".
- **Add Mole Packs** (new mole types): Zippy (fast), Hard Hat (armored), Piggy Bank (a fat KO payout), Mama (pops Babies), Jumpy (hops away), Lucky (a Lucky Break buff), Ghost (dodgy) and Iron (a tank). Plus Golden Moles (hand only) and Bombs in disguise.
  - A live chip says NEED MOLES or NEED CREW.
- **Keep tapping worth it:**
  - Golden Moles only your hand can catch (a rare spawn once the $1K goal is reached, no timer; each pays 30× your best mole's value).
  - Fever (the old Frenzy): ×2 cash for everyone, filled by your taps (1/60 per hit), 6 s long, up to 13 s with the Fever Drum.
  - Foreman's Bonus: each tap pays 1.5% of the crew's income per level, up to 18% at level 12.
- **One non-stop run, no Seasons.** **Cash Out** whenever you like for **Gold Tokens**: floor(sqrt(lifetime cash ÷ 100)). The first Cash Out unlocks at $25,000 earned in the run (the HUD button reads CASH OUT AT $25K, then CASH OUT +N TOKENS, and glows when it is a good time).
  - A short confirm sheet says what you keep (Tokens, the Workshop, Reputation) and lose (cash, shop levels, Mole Packs, bots). After you confirm, nothing waits for a click: the Tokens are granted, the board resets with your Workshop head starts and **the next run is live at once**, under a CRT power-cycle flicker of about a second and a "+N CREDITS" callout. Nothing ever cashes out for you, and the auto-buyers and a hidden tab keep working across it.
  - Every Token ever earned gives +2% cash (up to 50 Tokens, then +0.26% each).
- **The Workshop:** a 39-node permanent tree you can shop **at any time**, in the shop's Workshop tab (or the big UPGRADE board, an overlay you open with a button and close with the cross or Esc while the game keeps running underneath). Head starts, crew and hammer perks, auto-buyers, the Break Room (bonuses for play while you are not tapping), and three forks where you pick one side (free to swap, any time). Heavy Head, for example, is hand damage ×1.6 that ignores armor.
  - **Tokens still come only from cashing out** (pending until then), so a permanent upgrade still needs a run to end. After your **first** Cash Out the shop opens on the Workshop tab by itself, with a tip: "Spend Gold Tokens here. Upgrades are permanent."
  - **A node bought mid-run works at once:** Seed Money gives its $5,000 now, Starter Crew makes sure you have 2 bots, Pre-built Board 5 holes, Spring Kit Pop-Up Springs level 5, Smart Start Smarts I and II, Zippy Start and Hard Hat Start own their Mole Packs, and Fever Starter fills the Fever bar. The same nodes also start every new run.
  - **A fork swap works at once too,** and clamps what no longer fits: Rich Board closes holes above 12, Elite lets 15 bots stay, Big Board raises the cap and changes the board's shape (the board is rebuilt; a Mole King visit in progress just ends).
- **Background play, no offline progress:** the game keeps running while the page is open but hidden or unfocused (a hidden tab catches up silently from a ~1 s timer, never more than 120 s at once). Closing the page or reloading pays nothing, and there is no "While you were away" popup.
  - **The Break Room branch** of the Workshop pays for the time you are not tapping (10 s without a hand hit): Night Shift +10 crew accuracy, Overtime 30% faster swings, Long Nights fills the Fever bar by itself, Morning Coffee makes your first 20 hits after 60+ s of rest pay ×3, Sleepwalkers ×1.5 crew damage.
- **The Mole King (a recurring boss):** owning King's Burrow (a Workshop node) makes him visit the board on his own. There is no summon card and no cost.
  - **Visits:** he comes when this run's earnings reach his mark: $1M first, then ×5 after each visit (the mark never resets). The moment it is crossed, a WARNING! THE MOLE KING APPROACHES banner and rumble start, and 3 s later he takes the middle 2×2. The Moles tab shows a read-only "Appears at $X earned this run".
  - **The fight:** 25 hand hits knock off his crown (bot hammers just clang), then he has armor 30 and evasion 30, and the Royal Guard (4 Iron Moles) arrives at half HP. You have 90 s.
  - **His HP** is set at each visit from your current damage (an expected crew DPS against his armor and evasion, plus a hand estimate) and grows 6% for each time you have beaten him, so he stays beatable forever. An active player with a decent crew beats him in about 50–80 s.
  - **Beat him** and he pays a big cash prize (about 90 s of your income to start, +10% per earlier defeat, with a floor). It shows KING DOWN!, coins and a border flash. His hits pay nothing; only the defeat does. No Tokens, no ending, and he leaves.
  - **Time runs out:** he slips away with a small toast. No penalty, no cooldown beyond the next earnings mark.
  - **A hidden tab** just runs the visit silently (the crown needs hand hits, so he almost always slips away). A reload mid-fight just sends him away; his next mark has already moved on.
  - **MOLE KING LV n** (n = defeats + 1), visits, defeats and best time are on the HIGH SCORES sheet.
- **HIGH SCORES sheet:** the trophy button in the HUD (next to sound and settings, and also in Settings) opens your stats, the Mole King's level, defeats and best time, the best five runs by cash ("RUN 3 · $2.76B · 12:04"), and moles bonked, any time.
- **Endless:** nothing ends the game. Numbers go to Qa, Qi... Dc and then e-notation; Reputation keeps growing with every Token; with the whole Workshop owned, the Workshop says so and Tokens still raise Reputation.
- **A video-arcade whack-a-mole cabinet,** drawn on a canvas, with Whack-Bots (little arcade robots with mallets) in place of the garden gnomes. The board is the CRT screen of an upright machine, in neon magenta, cyan and yellow on black.
  - **Arcade HUD:** the classic score line. **1UP** is your cash (with $/s under it), **HI-SCORE** is your best run cash, **CREDIT** is your Gold Tokens (with the pending ones and the next threshold), then REP. There is no Season counter and no clock. Digits are Press Start 2P with a soft neon glow.
  - **Cash Out** is a big arcade button. Locked, it reads CASH OUT AT $25K. When it glows it blinks ★ PAYOUT ★ / ▶ CASH OUT inside a neon ring. A blinking INSERT COIN shows when nothing on the current tab is affordable.
  - **Pixel-art moles and bots:** every mole (and the King) is a crisp pixel sprite on the CRT screen, each type with its own colours and accessory. The Whack-Bots use the same pixel style.
  - **Callouts and CRT:** big pixel callouts (COMBO ×N, GREAT!, JACKPOT!, BONUS!, PERFECT!, FEVER!, LUCKY!, CROWN BREAK!, KING DOWN!), screen-border flashes, scanlines, a soft glow, and a short CRT power-cycle flicker with CASH OUT! at every Cash Out. All of it calms down with Reduce motion.
  - **Shop:** neon select-button tabs, dark pixel-cut cards and chunky glossy buy buttons. The Frenzy meter is now the **FEVER** power bar, in ten segments.
  - **The big Workshop** is an **UPGRADE** select overlay on a neon circuit grid (the shop's Workshop tab shows the same nodes, smaller). The centre path (Royal Rumours → King's Burrow) is a BOSS UNLOCK 0/2 bar (START · RUMOURS · KING VISITS).
  - **High scores:** the HIGH SCORES sheet (best runs, stats, the Mole King's record) opens any time.
  - **Callouts and CRT effects** (the Cash Out power-cycle) are drawn on the canvas.
  - Fonts: Press Start 2P (HUD, digits, buttons, headings), Monoton (title and marquee headers only) and Nunito (body text). It is clearly different from 004's purple neon arcade room: a whole cabinet with a marquee, side art and a control panel, not a room.
- **Phone and desktop layouts,** for touch, mouse and keyboard (1234 QWER ASDF ZXCV tap the board, Space is Thunder Clap, M mutes). Coach tips the first time things happen. Settings: sound, music, screen shake, floating numbers, tips, reduce motion (it starts from your system setting).
- **A dev panel** (`` ` `` or F2) with cheats, a time skip, a hidden-tab gap test and a balance simulator with idle, casual and active bots.

The full design, with every number, the worked first 10 minutes and what we took from each reference game, is in [DESIGN.md](DESIGN.md).

### Old name → new name

The look changed from a garden-gnome backyard to a carnival booth, and then to a video-arcade cabinet, on 2026-12-14. Ids in code and saves did not change.

| Before | Now |
|---|---|
| Golden Shovels | Gold Tokens |
| Gnomes, Hire Gnome, Veteran | Whack-Bots, Build a Bot, Gold Bot |
| Gnome School, Gnome Guild | Bot Calibration, Bot Guild |
| Lawn | Board |
| Dig Hole, Mole Bait | Add Hole, Pop-Up Springs |
| Fertilizer, Soft Soil | Prize Payout, Slow Springs |
| Lures | Mole Packs |
| The Toolshed | The Workshop |
| Pre-dug Lawn, Bait Bucket, Fertile Ground | Pre-built Board, Spring Kit, Rigged Payouts |
| Big Lawn, Rich Lawn | Big Board, Rich Board |
| Auto-Lure, Auto-Digger | Auto-Pack, Auto-Builder |
| Frenzy, Frenzy Drum, Frenzy Starter | Fever, Fever Drum, Fever Starter |
| Blueprints, "closing time", "The show's over" | Upgrades, CASH OUT |
| Cash, Season, Tokens (HUD) | 1UP, CREDIT, REP; HI-SCORE is new; the Season counter is gone |
| Seasons, End Season, the Workshop screen between Seasons | one non-stop run, Cash Out, a Workshop you can use any time |
| Zippy / Hard Hat / Spooky Season (nodes) | Zippy / Hard Hat / Spooky Start |

The full table is in [DESIGN.md](DESIGN.md).

## Out of scope

- Accounts, cloud saves, leaderboards, ads or purchases.
- A second prestige layer, multiple boards, expeditions, cosmetics.
- An achievements list.
- Real painted art (everything is drawn in code on a canvas), more than two music loops, localisation.
- Balancing the very long game (hours of runs): the numbers keep growing with no cap, but only the first hour is tuned.
- Any ending, win state or credits screen: the game is endless on purpose.

## Saving

Progress auto-saves in this browser using the lab's `save` helper. It is one `localStorage` key, `prototype-lab:005-mole-idler:save-v1`, holding `{ v, savedAt, state }`. Nothing leaves the device.

`state` holds:

- **`meta`:** lifetime cash, Tokens, the Workshop and forks, the run number (`meta.season`, 1 + cash outs), discovered tabs and moles, tips seen, settings, King record (`meta.king`: defeats, visits, bestTime, lastPayout) and stats.
  - **HI-SCORE stat:** `meta.stats.bestSeasonCash` is the best cash earned in one run, and `meta.stats.seasonScores` is the top 5 runs as `{ season (the run number), cash, time }`. `Rules.cashOut` updates both. The HUD shows the larger of the best and the live run, and the HIGH SCORES sheet lists the table with the running run marked. Old saves load fine (the fields default to 0 and an empty list). The numbers are display only and never touch the balance.
- **`run`:** the run in progress (since the last Cash Out). That is cash, every shop level (including each mole type's Value level, `val_<type>`), Mole Packs and their switches, auto-buy toggles, the Frenzy meter, the idle clock, the income averages and `kingWarn` (seconds until the Mole King arrives once his earnings mark is crossed, −1 until then).
- **`rng`:** the seeded random generator's state, so a reload can't reroll the next spawn or Golden Mole.
- **Goals:** `meta.goals` = `{ reached, bonus }` (money goals reached on lifetime cash, and endless goals reached). A save from before goals has none, so it is given every goal its lifetime cash already reached, silently. `meta.king.markIdx` counts the Mole King's earnings marks passed.

When it saves:

- every 15 s of play and after every purchase
- on Cash Out, Workshop purchases and a Mole King payout
- when the tab is hidden or closed, and every 15 s while it stays hidden

Moles and bots on screen aren't saved; the board refills within a second after a reload. The King fight isn't saved either (a reload mid-fight just sends him away; his next earnings mark has already moved on). Old saves from the earlier finite version load as they are: the removed fields (`kingFails`, `kingCooldown`, `kingPaid`, `king.beaten`, `king.attempts`) are dropped, and a save that had beaten the old King simply carries on. A save made on the old Workshop screen between Seasons (`meta.phase: 'between'`) loads into a running game: a fresh run starts with the nodes it owns and its Tokens ready to spend. There is no offline progress: `savedAt` is written but never used for any payout, so a reload resumes exactly where the save was written.

If a save can't be read, the game starts fresh and keeps a copy of the old one under `prototype-lab:005-mole-idler:save-broken`.

Bump `SAVE_VERSION` when the shape of `state` changes (the key name stays the same). Saving is off in `?capture` mode. `?seed=123` fixes the random seed for testing.

## Thumbnail

`node tools/capture-thumbnail.mjs 005-mole-idler` (or open the page with `?capture`), then add `thumbnail: "thumbnail.webp"` to the registry entry. The shot is set up in `window.labCapture.prepare()`: a busy run-4 board with a bot mid-whiff, a Golden Mole and Frenzy on.

## How to run

Open `index.html` in a browser, or visit it from the lab home page. It is plain HTML, CSS and JavaScript with no build step.

The balance sim also runs from the command line on macOS (no Node needed):

```
cd prototypes/005-mole-idler/dev
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc sim-cli.js -- active 3 quick
```

`-- all 3` runs every bot on 3 seeds; leave off `quick` to include the active/idle probes (about 2 s). With Node: `node sim-cli.js active 3`.

Files:

| File | What it holds |
|---|---|
| `index.html`, `css/style.css` | Page, layout and styles |
| `js/util.js` | Small helpers: number formatting, easing, hash |
| `js/data.js` | All numbers and content (`TUNING`, moles, shop lines, Mole Packs, Workshop nodes, presets, tips) |
| `js/rules.js` | Rules and economy, no DOM (shared by the game and the sim) |
| `js/sim.js` | Balance bot and scorecard |
| `js/art-core.js` | Art helpers, palette, icons (shared `ART._` internals) |
| `js/art-scene.js` | Canvas art: cabinet backdrop, holes, deck |
| `js/art-moles.js` | Canvas art: moles and the King |
| `js/art-bots.js` | Canvas art: Whack-Bots |
| `js/fx.js` | Pooled particles, floating numbers, shake, hit-stop |
| `js/render.js` | Draws the board from the rules state and events |
| `js/ui.js` | HUD, shop, Workshop, popups, settings and coach tips |
| `js/main.js` | Loop, input, save, background play (hidden tab), thumbnail setup |
| `js/audio.js` | Sound and music (adapted from 004) |
| `js/dev.js` | The dev panel |
| `dev/sim-cli.js` | Command-line balance sim (`jsc` or Node) |
| `dev/gallery.html` | Art gallery for looking at every sprite |
| `audio/` | CC0 sounds and music, credits in `audio/CREDITS.md` |
| `thumbnail.webp` | Home page thumbnail |

Sounds and music are CC0 files copied from 004.

## Findings

Built, not yet playtested with people. All of this is from the balance sim (active bot, 3 seeds); it says nothing yet about how the game feels.

- **First run:** first bot at about 1:15. Cash Out unlocks at about 4:50–5:40 and glows at about 7:15–8:30. The chip flips 5 times. The goals come at $25 0:05, $80 0:16, $150 0:26, $250 0:40, $500 1:02, $1K 1:30, $2K 2:03, $4K 2:47, $6K 3:12, $10K 3:52, $25K 4:56, $60K 6:23 (active bot, seed 1).
- **Run 2** passes run 1's cash at about 2:30.
- **Economy v2 (money goals, pay by mole type):** replacing damage-based pay with a value per mole type took the hand's built-in edge away, so three numbers needed retuning to keep the old bands: Mole Value cards cost `base × 1.3^level` (the first draft's 1.17 made Cash Out unlock at 3:42), Golden Moles are 0.4% of spawns (1.5% made them worth more than all other income), and the chip's NEED MOLES line is "crew busy < 94%" (at 90% it never flipped). The sim bot also had to learn that a Mole Pack is only worth buying with its own value upgrades: an upgraded plain Mole ($18 at level 13) out-pays a new Zippy ($10), so a player who puts everything into Mole Value will skip the packs. That is a real tension for playtesters.
- **Taps stay worth it:** active ÷ idle is about 2.05× (mean) in runs 2–5, and the hand makes 49–57% of income. The first 3 minutes are the one miss: active ÷ idle is 3.3× (the old economy had 7.9×), because a tap now pays what a bot's bonk pays.
- **The Mole King as a recurring boss** (active bot, 3 seeds; the bot brings the Burrow in from run 8 and minute 50, so the first visit is not before about minute 50):
  - The first visit comes at about 52–56 min and every visit so far is beaten (15 of 15 on 3 seeds), in 66–79 s of his 90.
  - The payout is about 117–170 s of the bot's income after the first (LV1 can pay a lot more, 542 s, because the $2M floor is large next to an early income).
  - The bot sees up to 4 visits in one late run, because its income grows ×5 about once a minute there and his marks are ×5. A bigger step may be needed for humans.
  - At the end of run 5 the player has earned 67% of the Workshop's Tokens (one side of each fork).
  - The visit takes the HP from the player's damage, so what this does not tell us is whether real people find the fight tense or trivial.
- **Background play:** a 120 s catch-up (2,400 steps) takes about 25 ms in the browser, so a throttled tab catching up is cheap. A gap longer than 120 s (sleep, a frozen mobile tab) is dropped on purpose.
- **Open:** the sim's bot cashes out by a rule; real people may run longer or shorter runs. On a phone, the tall shop sheet leaves the board 30% of the screen (about 245 px on an 812 px phone) and switches floating numbers to "fewer"; playtests should say whether that is enough to keep tapping while shopping.

## Next steps

- Playtest with 3 people against the success criteria (first Cash Out by 8–14 min, felt-faster run 2, a Cash Out that needs no extra click, can say why a mole escaped, first Mole King defeat within 90 min and the payout felt worth it).
- Then decide: keep / kill / fold into something else?
