# Borrowed Fists: Game Design Document (v0.2, full game)

The question, success criteria and out-of-scope list are in [README.md](README.md). All numbers below are
starting values that have not been playtested. They live in `src/src/data/` so they are easy to tune.

## How to run

Once built: start the `lab` server and open `http://localhost:8000/prototypes/007-borrowed-fists/`. The source is
in `src/` (Vite + TypeScript); the README lists the commands.

## The whole game at a glance

| Part | Amount |
|---|---|
| Campaign | 5 districts, each with 7 rooms and a boss: **40 stages** |
| Enemies | 10: eight that each carry their own move, plus the Mimic and the Elite |
| Techniques | 12 to unlock, up to 2 equipped |
| Medals | Bronze, silver, gold on every stage (120 points), plus a hidden Master time |
| Gauntlet | Endless-replay mode: 8 rooms and a boss on one health bar, with 15 boosts |
| Length | Ending in 2.5-3.5 h, all gold in about 8 h (targets, not measured) |

## Pillars

1. **Your next combo is whoever you finish next.** Kill order is the main decision.
2. **Every move has two prices.** Hitting spends one use; burning spends the whole move.
3. **Readable at full speed.** One move per enemy, one obvious burn, two slots.
4. **Retry is free.** Short rooms, fixed enemies, instant restart.
5. **Progress opens choices, not bigger numbers.** Unlocks change how you play; they never make a room trivial.

## What we took from each reference

| Game | What it does | What we use |
|---|---|---|
| [Neon White](https://www.gamedeveloper.com/business/-neon-white-and-designing-for-player-creativity) | Cards are weapons you can discard for a movement ability. At most two card types held. Its early random-deck version wasn't fun, so the team dropped the randomness | Hit or burn, two slots, fixed rooms, timer and medals |
| [Kinap](https://store.steampowered.com/app/3847670), [SoulSwap](https://store.steampowered.com/app/4539000) | Defeat an enemy and become it | What to avoid: you stay yourself and spend borrowed moves, and there are no random waves |

## Core loop

```
Enter room → shove the first enemy down → take its move
   → hit (3 uses) or burn (1 burst) to reach and finish the next enemy → take its move → ...
Last enemy down → time, medal, kill order vs your best → R to retry / next room
```

The timer starts on the first input and stops when the last enemy falls.

## Stealing and holding moves

- The finishing blow gives you that enemy's move at once, with 3 uses. Nothing to pick up.
- There are two slots: **active** and **held**. Swap flips them.
- When you finish an enemy, the first rule that matches applies:
  1. You already hold that move: it refills to 3 uses.
  2. A slot is empty: the move goes there.
  3. Both slots are full: it **replaces the active move**. Swap first to protect a move.
- A hit spends its use when the attack starts, even if it misses. Uses and burns are spent before the
  reward is given, so finishing an enemy with your last use frees that slot for the new move.
- If the active slot empties, the held move becomes active.
- With no moves you **shove**: 1 damage, short range, slow. It is always available when empty, so no room
  can become unwinnable.

## Enemies and moves

| Enemy | From | Health | Attack and warning | Hit (3 uses) | Burn |
|---|---|---|---|---|---|
| **Boxer** (red) | D1 | 2 | Lunging jab, 0.45s | **Jab:** 1 damage, very fast | **Dash:** 220 px forward, passes through enemies, can't be hurt |
| **Kicker** (yellow) | D1 | 3 | Rising kick, 0.55s | **Launch kick:** 1 damage, target airborne for 0.8s | **High jump:** 230 px up, usable in the air |
| **Wrestler** (blue) | D1 | 4 | Slow grab, 0.8s | **Throw:** 2 damage to the target and 2 to anyone it hits | **Slam:** drop straight down, 1 damage and 1s stun within 140 px |
| **Chain Thug** (green) | D2 | 2 | Long whip, 0.7s | **Whip:** 1 damage at up to 260 px | **Pull:** fly to the nearest enemy you face within 420 px, stun it for 0.5s |
| **Knifer** (violet) | D2 | 2 | Thrown knife, 0.6s | **Knife:** 1 damage, flies 500 px, pierces | **Swap:** trade places with the nearest enemy you face within 500 px |
| **Shield Cop** (steel) | D3 | 3, only from behind or above | Shield rush, 0.7s | **Bash:** 1 damage, long knockback, returns knives and bombs | **Charge:** run 350 px, pushing everyone ahead of you |
| **Bomber** (orange) | D3 | 2 | Lobbed bomb, 1.0s fuse | **Bomb:** 2 damage within 90 px after 0.8s | **Blast jump:** 260 px up and forward, 1 damage where you stood |
| **Monk** (white) | D4 | 4 | Palm wave, 0.65s | **Palm:** 1 damage to everyone in a 200 px line | **Stillness:** enemies and hazards run at 30% speed for 2s; the timer does not slow |
| **Mimic** (mirror) | D4 | 2 | Uses a copy of your active move | Gives the move it is showing | Same as that move |
| **Elite** (gold trim) | D5 | 5 | Alternates its two moves | Gives **two** moves, filling both slots | Same as those moves |

- Every attack deals 1 damage to the player **and knocks the active move out of your hands**; the held move steps up. Falling
  in a pit costs a heart but no move. A player hit interrupts a warning, except the Wrestler's and Elite's.
- Only two enemies may attack at once; the others keep their distance.
- Enemies notice the player within 300 px and never leave their platform.
- A launched, thrown or pushed enemy that falls into a pit is finished, and you get its move.
- The shove can knock a Shield Cop's shield aside for 0.6s, so an empty-handed player is never stuck.
- A Mimic shows the Jab while you hold nothing. The Elite's moves are fixed per room and shown over its head.

**Economy check:** three uses deal at least 3 damage against an average enemy health of about 3. You run close to
empty, so a burn has to be earned through a throw, pit, area hit or refill.

## Player

| Value | Start |
|---|---|
| Health | 3 hearts, no healing |
| Run speed | 260 px/s |
| Normal jump | 110 px high, about 180 px across |
| Invulnerable after a hit | 0.8s |
| Shove | 1 damage, 40 px range, one every 0.45s |
| Jab / kick / throw / whip duration | 0.18 / 0.30 / 0.45 / 0.35s |

Falling in a pit costs one heart and returns you to the last ground you stood on. At zero hearts the
attempt ends, and restart works immediately.

## Campaign

Each stage is one or two screens wide (960 × 540 logical pixels each), takes 20-60 seconds, and has fixed enemies.
Exact layouts are made in the level data during each phase; this table sets what each room must teach or ask.

| # | D1 Back Alleys | D2 Rooftops | D3 Night Train | D4 Old Dojo | D5 The Tower |
|---|---|---|---|---|---|
| New | Boxer, Kicker, Wrestler | Chain Thug, Knifer, pits | Shield Cop, Bomber, moving floors | Monk, Mimic, crumbling floors | Elite, lifts, laser fences |
| 1 | Shove, steal, jab | Whip across a gap | Get behind a shield | Line everyone up for a palm | Two moves at once |
| 2 | Burn the dash | Pull yourself over a pit | Return a bomb | Cross falling floors in Stillness | Elite with Jab and Throw |
| 3 | Kick, then jump higher | Knife through a crowd | Blast jump between cars | Feed a Mimic the right move | Lift: the floor rises as you fight |
| 4 | Throw one into another | Swap places over a pit | Charge a crowd off the roof | Mimic as a refill station | Fences that only Dash and Swap pass |
| 5 | Slam a crowd | Keep the pull for later | Signals you must duck under | Two routes, one Monk | Every enemy once |
| 6 | Two ways up | Never touch the ground | Shields on both sides | All burns, few hits | Two Elites, opposite moves |
| 7 | District exam | District exam | District exam | District exam | Final exam |
| Boss | **Big Tuan** | **The Twins** | **The Conductor** | **The Old Master** | **The Collector** |

**Bosses** carry moves you can steal mid-fight: each time a boss loses a third of its health it drops one, and
helpers arrive on a fixed schedule so you always have something to use.

| Boss | Health | What makes it different |
|---|---|---|
| Big Tuan | 12 | A huge Wrestler. Throw his own helpers at him |
| The Twins | 8 each | Chain and knife. Swap makes them hit each other |
| The Conductor | 15 | Shielded from the front; bombs and the moving train open him up |
| The Old Master | 15 | Copies the last move you used, so vary what you spend |
| The Collector | 20 | **Steals from you:** his hit takes your active move until you land one back. The ending |

**Opening the path:** every room in a district is open at once. A boss opens at a medal total (bronze 1, silver 2,
gold 3), and beating it opens the next district.

| Boss | Points needed | Available by then | If every stage so far is bronze |
|---|---|---|---|
| 1 | 9 | 21 | 7 |
| 2 | 20 | 45 | 15 |
| 3 | 32 | 69 | 23 |
| 4 | 45 | 93 | 31 |
| 5 | 58 | 117 | 39 |

So the campaign asks for roughly half the points: some replaying, never perfection.

**Medal times:** bronze is any clear. Gold is about 15% slower than the best run we manage ourselves, silver about 60%
slower, Master 3% slower. Gold must always be possible with no techniques equipped.

**Every room must pass:** clearable without burning (except rooms that teach a burn, which refill it by respawning
its enemy after 4s), at least two gold kill orders, and the solution never hidden off screen.

## Phase 3 rules (Old Dojo, The Tower, the ending)

These fix what the tables above leave open. If they disagree, this section wins. Numbers are starting values: change them when the
route bot shows a problem, and record the change in the changelog.

### New enemies

| Enemy | Rules |
|---|---|
| **Monk** (`monk`, white) | 4 health. Warns 0.65 s, then a palm wave hits everything in a 200 px line in front of it, between the feet and 100 px up. It does not hurt other enemies. Can be interrupted. Gives `palm` |
| **Mimic** (`mimic`, mirror) | 2 health. Shows your active move on its badge all the time (Jab while you hold nothing) and attacks with that move's enemy version: the warning, reach, knife or bomb of the enemy the move comes from. It **locks** what it shows when its own warning starts, and when you start a hit or a burn, until that action ends. Finishing it gives the move it is showing, so finishing it with a move's last use hands that move back with 3 uses |
| **Elite** (`elite`, gold trim) | 5 health, cannot be interrupted, can be thrown. Each one has a fixed pair of moves in the level data, both shown overhead, the next one highlighted. It alternates them, using the enemy versions. Finishing it fills both slots: the first of the pair becomes active, the second held, 3 uses each, replacing whatever you held |

**Palm** (`palm`, white): hits every enemy in a 200 px line in front once, 1 damage, small knockback. 0.35 s. A shield blocks it from the front.
**Stillness** (burn): for 2 s everything except the player and the timer runs at 30% speed: enemies, warnings, stuns, knives, bombs, moving
floors, lifts, crumbling floors and fences. A second burn restarts the 2 s. It must be deterministic (replays and ghosts). The screen shows it
clearly: a cool tint at the edges and a ring that empties; no flashing.

### New floors and hazards

| Thing | Rules |
|---|---|
| **Crumbling floor** (D4) | Shakes as soon as the player stands on it, falls 0.6 s later, comes back 4 s after that (never while someone is in the way). Enemies on it do not set it off, but fall with it. Cracks are drawn on it at all times |
| **Lift** (D5) | A platform that moves up and down on a fixed path from the player's first key, like the carriages but vertical. Carries whoever stands on it. Never crushes: it passes through from below like any ledge |
| **Laser fence** (D5) | A vertical beam between two posts. Touching it costs a heart and the active move, and pushes the player back. **Only Dash and Swap pass it.** Optional on/off timing, with a visible warning 0.4 s before it turns on. Knives and bombs pass. Enemies do not walk through; an enemy thrown or knocked into it takes 2 damage |

Every fence room keeps a way to get a Dash or Swap back (the teaching-burn rule: respawn after 4 s), so it cannot become unwinnable.

### Bosses

| Boss | Rules |
|---|---|
| **The Old Master** (`master`) | 15 health, cannot be interrupted or thrown. He shows the **last move you used**, hit or burn, and attacks with its enemy version. He **parries that same move**: no damage, a clang and the word PARRIED. So the same move never works twice in a row and you alternate two moves. A shove is never parried and is not copied. He starts on Palm. Drops Palm at 10 and Throw at 5. Helpers bring different moves |
| **The Collector** (`collector`) | 20 health, cannot be interrupted or thrown. His hit **takes your active move** instead of only knocking it away: it hangs over his head and he attacks with it next. Your next hit on him gives it back with the uses it had (slots full: it replaces the active one). Without a stolen move he cycles Jab, Whip, Bash. At 13 and 6 health he drops a move and the fences or lift in his room change pattern. Helpers include one Mimic |

Both must be beatable with shoves alone, have at least two gold kill orders, and lose against a nearest-first player.

### Last four techniques

Quick Swap, Empty Hands, Thick Skin and One Trick, as in the Techniques table. With One Trick the Swap key does nothing and a steal always
replaces the single slot; an Elite then gives only the first of its pair. Thick Skin and One Trick cannot be equipped together.

### Story

A panel before each boss, the first time you enter it, and one after The Collector. Any key moves on; Esc skips. It can be read again from the
boss card in the room list. The timer and the room do not start until the panel closes. No story in `?capture`.

| When | Text |
|---|---|
| Big Tuan | "One parcel. One address: the top of the Tower." / "Tuan's crew took it before you reached the corner." / "You never learned to fight. They are about to teach you." |
| The Twins | "Tuan talked. The parcel went up, over the roofs." / "The Twins carry things for someone who never comes down." / "You hit like Tuan now. They noticed." |
| The Conductor | "The last train to the old quarter. The parcel is on board." / "The Conductor checks every passenger." / "You have no ticket. You have his bombs." |
| The Old Master | "Every style in this city started in this room." / "He sold them, one by one, to the man in the Tower." / "He wants to see if you learned anything, or only borrowed it." |
| The Collector | "He owns every style in the city. They hang on his walls." / "Your parcel is on his desk, still closed." / "He looks at your hands. \"Those,\" he says, \"are mine.\"" |
| Ending | "The parcel holds a notebook: every move, and the name of whoever made it." / "You go back down. The dojo first. Then the train, the roofs, the alley." / "You give each one back." / "Your hands are empty. You know how to fight." |

After the ending: total time, medals, finishes and the most used move, then **Borrowed Fists**, the credits for the art packs and music, and a button back to the rooms.

### Saves and ghosts

D1 to D3 must play exactly as before: `simHash` of the 24 existing stages may not change, and existing saves load.

## Techniques

Passive rules that change every fight. One slot at the start, a second after The Twins. Swap them freely before a room.

| Technique | Effect | Unlocked by |
|---|---|---|
| Follow-Through | Your last use of a move deals +1 damage | Clear D1 |
| Light Feet | Burning also refills your jump | Burn 25 moves |
| Deep Pockets | Refilling a move you hold gives 4 uses | Refill a move 20 times |
| Hot Hands | A move stolen under 1s after the last one starts with +1 use | 3 steals within 3s |
| Iron Shove | Shove deals 2 damage but is 30% slower | Finish a room using only shoves |
| Parting Gift | Burning hurts everyone within 60 px for 1 | Finish 10 enemies with burns |
| Pit Boss | Pit finishes give 4 uses | 15 pit finishes |
| Juggler | Airborne enemies take +1 damage | 10 airborne finishes |
| Quick Swap | Swapping makes your next hit instant | Clear D2 |
| Empty Hands | With no moves you run 25% faster | Clear any D3 room at zero moves |
| Thick Skin | 4 hearts, but moves have 2 uses | Lose 50 hearts |
| One Trick | Only one slot, but moves have 5 uses | 10 gold medals |

Thick Skin and One Trick set the base use count; the other bonuses add to it, up to 6 uses.

## Gauntlet mode

Opens after The Twins. Eight rooms you have already cleared, then a boss, on one health bar. The **order** is random
but each room keeps its fixed layout, so you still plan instead of hoping. Clearing a room under its silver time
restores a heart. After each room, pick 1 of 3 boosts; beating the boss starts a harder lap (+1 enemy health per lap).

The 15 boosts: +1 use for one chosen move (×8, one per move), +1 maximum heart, start rooms holding a Jab, third slot,
burns leave the move with 1 use (once per room), steals heal after 12 in a row, throws bounce once, stuns last twice as
long. Best lap and score are saved; a run can be resumed at the start of its current room.

## Progress and replay

- **Ghost:** race a see-through recording of your own best run. Runs are stored as key presses, which works because
  the game has no randomness inside a room and runs at a fixed 120 steps per second.
- **Results:** your kill order beside your best one, with a flame on each burn.
- **Hint:** after 8 attempts without gold, offer to show the first two kills of a gold route.
- **Master times** appear only once a room has gold.
- **Assist options:** 5 hearts, slower game speed (80%), no medal gates. Assisted clears still count for the story but
  do not set medals above bronze.

## Story

Told in two or three lines before each boss. A courier who never learned to fight has their delivery stolen, and
climbs the city using whatever their attackers teach them. The Collector owns every style in the city; in the ending
the courier gives the moves back.

## Controls

| Key | Action |
|---|---|
| A / D or ← / → | Move |
| Space, W or ↑ | Jump |
| J | Hit with the active move (shove when empty) |
| K | Burn the active move |
| L | Swap active and held |
| R | Restart the room instantly |
| Esc | Pause, room select |

All keys can be remapped. A standard gamepad works from Phase 4. Buffer inputs for 0.12s and allow a jump for 0.08s after leaving a ledge. Show each key on screen the first time it is needed.

## Screen

- **Over each enemy:** the icon of the move it carries, and health pips.
- **By the player:** a small copy of the active move and its uses, so eyes stay on the fight.
- **Bottom left:** both slots, large, each with its hit icon, burn icon and remaining uses.
- **Top:** timer, hearts, enemies left.
- **Results:** time, medal, best time, then two rows of enemy icons: this run's order and your best run's,
  with a flame on each burned move.

## Look

- Pixel-art night city. Each district has its own muted background (alley, rooftops, train, dojo, tower) and one
  strong colour per enemy. A stolen move keeps that colour on
  the player's fists, the HUD and the hit effects.
- Colour is never the only signal: each move also has its own icon and each enemy its own silhouette.
- Use one real, licensed side-view fighter sprite pack (CC0 or CC-BY preferred), recoloured per enemy, and
  list it in `ASSETS.md`. If nothing fits, draw simple silhouettes on the canvas.

## Art themes

Six looks, picked in **Settings → Art theme** (like Lucky Lure's Art style). A theme changes only what is drawn: the sim,
rooms, medals, ghosts and move names are the same in all of them. Only the chosen theme's files are loaded.

| id | Name in the menu | Fighters |
|---|---|---|
| `six` (default) | Six colours | The current Streets of Fight art, in six colours |
| `bit8` | 8-bit console | Renegade, Ranger, Soldier, Agent (SMS/NES sets) |
| `beach` | Beach cartoon | Jampa guys and Angry Guy |
| `office` | Office rage | Business of Rage |
| `nineties` | 90s digitised | Red-haired fighter and Bad Company |
| `samurai` | Samurai duel | Martial Hero 1, 2 and 3 |

Target pictures: `src/docs/style-stills/13, 14, 16, 18, 19, 20`.

### New art for Phase 3

Every theme, `six` included, gets `theme.json` entries for the fighters `monk`, `mimic`, `elite`, `master`, `collector` and the scenes `D4` and `D5`
(`src/public/art/themes/six/theme.json` holds only those; its D1 to D3 and other fighters stay in code). Attack frames per move for the copying
fighters are named `attack:<move>` and used for their strikes; without them `strike` is used. Until a file has an entry, the engine falls back:
monk → boxer, mimic → player, elite → kicker, master → conductor, collector → tuan; D4 and D5 → D2. Crumbling floors, lifts, fences and the
Stillness effect are drawn in shared code from the theme's colours.

### Theme files

Every theme except `six` is data in `src/public/art/themes/<id>/`, made by `src/tools/theme-art/`. Never edit the output by hand.
`theme.json` (sizes in the game's 960 × 540 units unless it says image px):

```jsonc
{
  "smooth": false,                     // imageSmoothingEnabled for everything in this theme
  "sheet": "fighters.png",             // may be .webp
  "fighters": {                        // player + all 11 enemy ids; recolours are already painted in
    "player": {
      "scale": 3,                      // game units per image px
      "anims": { "idle": { "f": [[x, y, w, h, ax, ay]], "fps": 6 } }
      // f: rectangle in the sheet and the foot point inside it (image px). Every frame faces RIGHT.
      // with fps: loops on pose.t. Without fps: spread over pose.progress (attack, warn, strike) or held on the last frame.
      // "spin": true: rotate around the body's middle while airborne
    }
  },
  "props": { "shield": [x, y, w, h, ax, ay, scale], "shieldOff": [], "knife": [], "bomb": [] }, // in the same sheet; ax, ay = grip or centre
  "scenes": {                          // D1, D2, D3 (carriage roofs), D3in (inside a carriage)
    "D1": {
      "sky": "#rrggbb",
      "layers": [{ "img": "d1-far.png", "scale": 3, "y": 0, "par": 0.2, "speed": 0 }],
      // back to front, tiled sideways; par = share of camera movement; speed = own scroll in units/s (off with reduced motion)
      "ground": { "img": "d1-ground.png", "scale": 3, "up": 40, "fill": "#rrggbb", "edge": "#rrggbb" },
      // tiled along a ground platform and clipped to it; `up` units of it sit above the line the feet stand on; fill continues below; edge = side face over a pit
      "ledge": { "img": "d1-ledge.png", "scale": 3, "up": 0, "cap": 8 },  // cap = image px at each end, the middle repeats
      "pit": ["rgba(..)", "rgba(..)"]  // gradient top and bottom for the drop, drawn under platforms, fading from y 300 down.
      // Optional: D1 and D3in leave it out, because it would dim the walls behind the fighters; their last layer is a dark strip below the wall instead
    }
  }
}
```

Anims: `idle run jump fall burn dash slam hurt stun air dead recover warn strike attack`, plus `attack:jab|kick|throw|whip|knife|bash|bomb|shove`.
Missing ones fall back: `attack:x` → `attack` → `strike` → `idle`; `warn`, `recover` → `idle`; `stun` → `hurt` → `idle`; `fall`, `burn`, `dash`, `slam`, `air` → `jump` → `hurt`; `run` → `idle`.

Rules for every theme: each enemy keeps its move's colour somewhere on the body and its icon badge overhead; danger
zones, bomb circles, pits and floor edges stay as easy to read as before; fighters stand out from the background.

## Audio and feel

- Hit-stop: 40 ms on a hit, 90 ms on a finishing blow. The timer keeps running.
- Small screen shake on throws and slams only, with a setting to turn it off. Respect
  `prefers-reduced-motion`.
- A stolen move flies from the enemy to its slot in 0.2s; it can be used immediately.
- Real licensed sounds: one per hit type, a whoosh for burns, a snap for a steal, a dull thud for the shove.

## Technical design

- **Stack:** Vite + TypeScript, Canvas 2D, no game engine. A build step is justified by the size: 40 stages, ten
  enemies and two modes need types and separate modules.
- **Layout:** source in `src/` (`src/src/sim`, `data`, `render`, `audio`, `ui`), built page written beside it, as in 006.
- **The fight logic never touches the screen** (`sim/`), so it can run without a browser.
- **Route checker** (`npm run routes`): a bot plays every room and reports whether it can be cleared without burns, how
  many kill orders finish under the gold time, and where it gets stuck. Run it whenever a room or number changes. It
  proves a room is possible, not that it is fun.
- **Saving:** medals, best times, ghosts, techniques, deeds, settings and the Gauntlet run with its random state.
  Target under 1 MB in total.
- **Attempt log:** the last 200 attempts (room, time, kill order, burns), with **Copy log** in Settings. Never sent anywhere.
- **Target:** 60 fps on an ordinary laptop, under 25 MB to download.

## Build plan

Same approach as Lucky Lure: the full game, in order, with each phase playable before the next starts.

| Phase | What gets built | Done when |
|---|---|---|
| **1. The fight** | D1 complete: 3 enemies, 7 rooms, Big Tuan, real art and sound, results screen, restart, saving, route checker | All 8 stages clear; you have played it and the fight feels good |
| **2. The campaign opens** | D2 and D3, 4 enemies, 2 bosses, medal gates, ghosts, first 8 techniques | 24 stages pass the route checker |
| **3. The ending** | D4 and D5, last 3 enemies, 2 bosses, story, last 4 techniques | The game can be finished from start to end |
| **4. Replay and polish** | Gauntlet, Master times, hints, assists, gamepad, key remapping, trailer-ready effects | Full playthrough with a clean console |

**Phase 1 is the checkpoint that matters.** If choosing who to hit first isn't fun in eight stages, 32 more won't fix
it, so we change the fight before building further.

## Risks

| Risk | What we do |
|---|---|
| Players just hit whoever is nearest | Place enemies so going to the nearest leaves a straggler behind; `npm run routes` includes a masher that must not earn gold after room 1; check attempt logs after Phase 1 |
| 40 hand-made stages is the biggest cost | Route checker, shared room pieces, one new idea per room |
| Ten enemies blur together | Own silhouette, icon and colour each; at most four kinds in one room before D5 |
| One sprite pack may not cover ten fighters | Choose the pack before Phase 1 art starts; allow recolours with added props |
| Techniques make golds trivial | Golds are set with none equipped; records show which techniques were used |

## Open questions

| Question | Recommendation |
|---|---|
| Should a new move replace the active or the held one? | The active one: swapping protects a move. Change it if testers lose moves by accident |
| Is three uses right? | Start at 3. Try 2 if players never run empty |
| Do fights need a block or dodge? | Not at first. Movement and burns are the defence |
| Should upgrades raise your power? | No. Permanent power would make medal times meaningless; the Gauntlet is where numbers grow |
| Is 40 stages right? | Plan for it, but decide again after Phase 2. 24 strong stages beat 40 thin ones |

## Changelog

| Date | Version | Change |
|---|---|---|
| 2026-12-17 | 0.1 | Three-room prototype brief |
| 2026-12-17 | 0.2 | Full game at the user's request: campaign, bosses, techniques, Gauntlet, build plan |
| 2026-12-17 | 0.3 | Phase 1 built. No rule or number above changed. Filled in what the design left open, all in `src/src/data/`: Big Tuan drops Throw at 8 health and Jab at 4, with one Boxer at the start and a helper every 9 s (Kicker, Boxer, Boxer, Kicker, at most 3 alive); enemy lunges stop at the player instead of passing through; respawning enemies are optional copies (Rooms 2 and 3). Medal times are bot-derived |
| 2026-12-17 | 0.4 | Second pass. Rooms 1-7 rebuilt longer (up to 1920 px wide), start between enemies, medal times re-derived by bot (best 4 to 23 s). Enemy hit boxes grew to match 2x sprites: Boxer 20 wide x 98 tall, Kicker 18 x 100, Wrestler 28 x 100, Big Tuan 42 x 150; player 14 x 90. Big Tuan now drops Kick at 9 health and Jab at 5 (was Throw at 8, Jab at 4), first helper at 5 s, then every 8 s from a Boxer, Kicker, Wrestler cycle. Art and sound are CC0 packs; music has its own setting |
| 2026-12-17 | 0.5 | New rule: an enemy hit makes you lose your active move. Rooms 4 and 7 rearranged so going to the nearest enemy means a long walk back. The route bot can now trade hits and improves its best orders; medal times re-derived (boss gold 16.4 s, was 20.2). Masher check added to `npm run routes` |
| 2026-12-17 | 0.6 | Phase 2a built (D2 Rooftops, Chain Thug, Knifer, The Twins, ghosts, 8 techniques). New numbers in `src/src/data/tuning.ts` and `enemies.ts`: Whip hits at 260 px (Pull flies to the nearest enemy in front within 420 px, stuns it 0.5 s after arrival); Knife is a 900 px/s projectile that pierces, 500 px range (Swap puts the nearest enemy in front within 500 px where you stood, 0.2 s invulnerable; over a pit that enemy falls and is finished, and you get its move). A burn with no target in front is refused with a cue and the move is kept. Max 6 uses per move. Chain Thug: 2 health, 0.7 s warning, 215 px whip that also hurts other enemies. Knifer: 2 health, 0.6 s warning, 520 px/s knife that also hurts other enemies. The Twins: 8 health each, warning 0.8 s (chain) and 0.75 s (knife), recover 1.0 s, whip reach 205 px; they drop Knife/Whip at 5 and Whip/Knife at 2; helpers from 6 s, every 7 s (Chain Thug, Knifer, Boxer, Kicker, at most 2 alive); an optional Boxer and Kicker stand near the start. Heavy (Wrestler) and boss are now separate flags. D2 opens with Big Tuan; The Twins open at 20 points counted over every stage so far including Big Tuan; Big Tuan keeps 9 points from D1 rooms. Ghost: a replay of your best run is kept only if the stored hash of room, tuning and enemy rules still matches (`SIM_VERSION` in `data/hash.ts`); otherwise the time stays and no ghost shows. Techniques are sim parameters, so replays include them. Save shape v2 (same key, v1 loads) |
| 2026-12-17 | 0.6.1 | After checking Rooftops: enemies wait for the player's first key (they could attack while the timer still read 0:00). The Twins never wind up or strike at the same time (`takeTurns`), gold 13.7 s (was 17.1). Skyline brightened and still neon signs added |
| 2026-12-17 | 0.7 | Phase 2b built (D3 Night Train: 7 rooms and The Conductor, Shield Cop, Bomber, Bash, Bomb, moving carriages). New numbers in `src/src/data/tuning.ts`, `enemies.ts`, `levels-d3.ts`. Shield Cop: 3 health, 0.7 s warning, rushes 420 px/s, 0.8 s recovery, turns in 0.45 s. A shield blocks any hit that comes from its front while it is down and not airborne; hits from behind, from clearly above (55 px), bombs, blasts and falls get through. A blocked hit gives a clang, a spark and the words BLOCKED or SHIELD KNOCKED ASIDE. A Shove (or any blocked player attack) knocks the shield aside for 0.6 s (0.78 s with Iron Shove). A shield rush ignores a target within 18 px behind it. Bomber: 2 health, 0.45 s warning, lobs a bomb up to 380 px that lands in about 0.5 s and blows 1.0 s after release; blast radius 90 px, 2 damage to enemies, 1 to you; the blast footprint and a fuse count-down are drawn. Bomb move (stolen from the Bomber): tosses a bomb 200 px ahead, fuse 0.8 s, 2 damage to enemies, never hurts you. Bomb burn = Blast Jump: 260 px up and 200 px/s forward with a 1 damage blast under you (cannot hurt you). Bash move (stolen from the Shield Cop): 66 px reach, 1 damage, strong knockback, and it returns knives and bombs in front of you (bomb re-lobbed at the nearest enemy, fuse at least 0.7 s). Bash burn = Charge: 350 px in 0.3 s, you cannot be hurt, enemies in the way are pushed ahead and stunned 0.5 s (off the roof they fall); bosses are not pushed. Moving carriages: offset = amp x sin(2 pi t / period), t counted from the player's first key, so enemies and floors do not move before it; they carry whoever stands on them; a respawn after a fall puts you on the nearest safe floor. Low signal gantries cap your jump (the game has no duck). The Conductor: 15 health, 105 px/s, 0.8 s warning, 84 px reach, rush 420 px/s, 0.9 s recovery, turns in 0.5 s, has a shield, cannot be interrupted; drops Bomb at 10 health and Bash at 5; helpers from 3 s then every 6 s (Bomber, Boxer, Bomber, Kicker, Boxer, at most 3 alive); the two catwalks slide (amp 110 px, 6 s). The boss opens at 32 points as the first design said. `SIM_VERSION` stays 3: D3 numbers are left out of the hash of D1 and D2, so their ghosts stay valid. D1 and D2 medal times unchanged. Medal times for D3 are bot-derived |
| 2026-12-17 | 0.7.1 | The Conductor fights back: warning 0.8 → 0.65 s; after 2 hits he starts a warning at once and turns to face you until 0.25 s before the strike (`fedUp` in `enemies.ts`). Gold 32.0, silver 44.5. Replaces the boss numbers in row 0.7. |
| 2026-12-17 | 0.8 | Six art themes with a picker in Settings (see Art themes). Six colours replaces the old full-colour look as the default. `warn` and `recover` without frames fall back to `idle`; `stun` to `hurt`. A fighter may carry `"shield": [forward, up]` (image px) to place its shield. No rule, room or number changed |
| 2026-12-17 | 0.9 | Phase 3 built (D4, D5, Monk, Mimic, Elite, The Old Master, The Collector, story, ending). Numbers that differ from the Phase 3 rules, all in `enemies.ts` and `levels-d4.ts` / `levels-d5.ts`: Monk speed 115, starts at 190 px, recovers 0.9 s; Mimic speed 130. The Old Master's warnings are 1.4x the copied enemy's; a parry is answered at once with a warning that is already 25% done; helpers first at 3 s, then every 6 s, at most 2. The Collector's warnings are 2x, recovery 1.2 s, helpers first at 3 s, then every 6 s, at most 2 (Boxer, Wrestler, Mimic, Kicker); his room is 1800 px with beams at 300 and 1560. Fighters that copy moves keep the move's icon beside the warning mark. Boxers beside a laser fence respawn without limit. After The Collector the results screen leads to the ending. Gold: The Old Master 43.6 s, The Collector 28.0 s. |
| 2026-12-18 | 1.0 | Phase 4 built (Gauntlet, Master times, hints, assists, key remapping, gamepad, trailer effects). Everything is optional sim input (`SimOpts` in `sim.ts`) or drawing, so `simHash` of D1 to D5 is unchanged except d4-2. d4-2 re-laid so nearest-first misses gold (start 420; Monk 40, Boxer 120 and Kicker 690 on the first floor; Boxers 1500 and 1560 across the gap); its medal times are unchanged. Gauntlet: lap = 8 random cleared rooms + 1 boss, score (100 or 500 + 10 per 0.1 s under silver) x lap, +1 enemy health per lap, 15 boosts (the extra heart can repeat). Master time = `botBest` rounded up to 0.1 s. Hint after 8 attempts without gold. Assists cap a clear at bronze. Jump keeps three bindings (Space, W, Up), every other action two. Save version 3 (same key; v1 and v2 load) |
| 2026-12-18 | 1.1 | Polish pass, drawing and menus only: no rule, room, enemy number or medal time changed (`simHash` of all 40 stages identical). Title screen, district and new-fighter cards, tips, room list states, animated results, screen transitions, impact/steal/burn effects, squash and stretch, per-district light, particles and foreground silhouettes, layered and pitch-varied sound, tightened blurbs. Audit and what was left: `src/docs/polish-notes.md`. |
