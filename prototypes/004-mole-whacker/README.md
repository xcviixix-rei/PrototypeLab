# 004 · Mole Whacker Roguelite

**Status:** testing · **Author:** AugustAurelien · **Started:** 2026-12-11

## Question

Can a plain whack-a-mole reflex game carry a deep roguelite? We test it with stamina-limited rounds, relic builds and fusions, and a large Skill Tree bought with Stars. The question is whether that makes players want "one more run", even though the first runs are built to fail.

## What it does

- **Whack moles** with the mouse, or with Q W E / A S D / Z X C. Every swing costs **stamina**: −1 for a whack, −2 for a whiff, −1 for each mole that escapes. The round ends when stamina runs out.
- **Accuracy:** a perfect round (no misses, 10+ whacks) pays +25% round score and +3 🎟.
- **Matches:** each has a hidden-length target score over 3 rounds. Every match is harder, with bosses at matches 3, 6 and 8 and the Mole King at match 10, then Endless.
- **Between rounds:** the Prize Counter.
  - Relics are the big purchase (10–22 🎟); consumables cost 1–3 🎟.
  - A capsule machine and rerolls.
  - **Relic Fusions**: own both halves of a recipe and fuse them into one stronger relic.
- **After each match:** pick 1 of 3 buffs (major ones after bosses), then sometimes a **"?" event** (Claw Machine, Fortune Teller, Shady Vendor…).
- **During each match:** a **bounty** to chase. The **Mole Radar** fills every round and discovers new, more valuable moles (Zippy, Golden, Hard Hat, Snack, Thief, Iron…).
- **Meta progression:** Stars from every run go into a 73-skill radial **Skill Tree** with fog of war. Catalogs in the tree add relics and consumables to the shop.
  - **Arcade Heat 1–8:** difficulty levels unlocked by winning.
  - 7 **Challenges**, 29 achievements that pay Stars, and a Collection screen.
- **Presentation:**
  - An arcade room drawn in SVG behind everything, and a cabinet-style board with chasing bulbs.
  - Soft CC0 sounds and two CC0 music loops.
  - Coach tips the first time things happen.
  - Settings for sound, music, screen shake, hit-stop and room animation.
- **Dev panel** (`` ` `` or F2): Stars, tickets, unlocks, and a **balance simulator** that plays whole runs with a bot at different Skill Tree levels.

The full design (every table and number, and which reference game each system comes from) is in [DESIGN.md](DESIGN.md).

## Saving

Progress auto-saves in this browser using the lab's `save` helper. It is one `localStorage` key, `prototype-lab:004-mole-whacker:save-v1`, holding `{ v, savedAt, state }`. Nothing leaves the device.

`state` holds:

- **`meta`**: Stars, the Skill Tree, settings, achievements and the Collection.
- **`run`**: the run in progress as of its last checkpoint (match intro, Prize Counter, buff pick or event).
- **`rng`**: the seeded random generator's state at that checkpoint. Reloading can't reroll a shop, a buff offer, a capsule or an event.

When it saves and resumes:

- It writes at those checkpoints, whenever meta progress changes, and when the tab is hidden or closed.
- A round in progress is never saved half-way. Reloading mid-round replays that round from its checkpoint.
- **Continue Run** on the title screen resumes the run.

Bump `SAVE_VERSION` in `js/game.js` when the shape of `state` changes. Saving is off in `?capture` mode.

`?seed=123` in the address fixes the random seed for testing.

## Thumbnail

`node tools/capture-thumbnail.mjs 004-mole-whacker` (or open the page with `?capture`). The shot (a round in full swing in the High-Score Hall) is set up in `window.labCapture.prepare()` at the end of `js/screens.js`.

## How to run

Open `index.html` in a browser (it works from disk), or open it from the lab home page. It is plain HTML, CSS and JavaScript with no build step:

| File | What it holds |
|---|---|
| `js/data.js` | All numbers and content |
| `js/game.js` | Core, save and random generator |
| `js/screens.js` | Menus, shop and Skill Tree |
| `js/scene.js` | The arcade room |
| `js/art.js` | Moles and hammers as SVG |
| `js/audio.js` | Sound and music |
| `js/sim.js` | Balance bot |

Fonts come from Google Fonts. Audio credits are in [audio/CREDITS.md](audio/CREDITS.md).

It is a **desktop (PC) game**: a fixed 1280×720 stage scaled to the window, played with a mouse or keyboard. On a phone it scales down and works, but it is too small to play well.

## Findings

- **Stamina beats a timer for this genre, with two conditions:**
  - Escaped moles must cost stamina, or players can stall forever for Golden Moles.
  - Moles must spawn faster than anyone can whack (0.45s at match 1). Otherwise rounds drag (about 75s in an early test) and scores balloon.
- **Stamina sustain has to stay small.** The first full Skill Tree stacked refunds and free swings into 2-minute rounds with scores 470× the target. Trimming those and adding **END ROUND** (Enter, once the target is met) keeps rounds around 20–40s.
- **Difficulty curve (sim bot):**

  | Skill Tree | Heat | Result |
  |---|---|---|
  | Empty | 0 | Dies at match 5–7, 0 wins |
  | Rings 1–3 (★563, ~15–20 runs) | 0 | Reaches match 9–10, about 8–16% wins |
  | Full | 8 | About 50% wins |

  So Heat is the endgame, and early runs are lost as intended.
- **Making relics about twice as expensive as before**, with cheap consumables, made shopping a real decision. Win rate for the bot dropped about half, but the bot never uses consumables, so humans should do better.
- **Showing Mole Radar progress at the end of every round**, not just every match, gives each round something to look forward to. Balance is unchanged.
- **Still untested with people:** whether the escape cost feels fair at high spawn rates, whether ~15–20 runs to a first win feels like progress or grind, and whether keyboard play outclasses the mouse.

## Next steps

- Playtest with teammates: first-run comprehension (coach tips), the escape cost, and tree pacing.
- Then decide keep / kill / fold. Possible follow-ups: a rotating daily challenge, and Heat-only cosmetics so Stars stay useful after the full tree.
