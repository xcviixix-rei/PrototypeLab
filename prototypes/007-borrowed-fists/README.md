# 007 · Borrowed Fists

**Status:** exploring · **Author:** phongnn · **Started:** 2026-12-17

## Question

Can a brawler where every attack is stolen from the enemies you finish carry a full game, with players replaying
short rooms to find a better kill order?

## What it does

A side-view speedrun brawler. You start with only a weak shove. Finishing an enemy gives you its move, which you can
**hit with** (three uses) or **burn** (lose the whole move for one burst of movement).

- Five districts with 40 hand-made stages, including five bosses and an ending.
- Ten enemies, eight stealable moves, and 12 techniques that change how you fight.
- Medals, ghosts of your best runs, and a Gauntlet mode for endless replay.

Built (Phases 1 to 4): all five districts, 40 stages with five bosses and an ending, all ten enemies, eight stealable moves, 12 techniques and ghosts. Phase 4 added the **Gauntlet** (opens after The Twins: 8 random cleared rooms then a boss on one health bar, 15 boosts, endless laps), hidden **Master times** (shown once a stage has gold), **hints** after 8 attempts without gold, **assist options** (5 hearts, 80% speed, no medal gates; capped at bronze), **key remapping**, **gamepad** support and render-only trailer effects (kill hit-stop, last-kill zoom, bigger steal and burn bursts; off with Reduce motion). **Settings → Art theme** switches between six looks: Six colours (default), 8-bit console, Beach cartoon, Office rage, 90s digitised and Samurai duel. All art is CC0. **Polish pass (2026-12-18)** added a title screen (Continue, New game, Settings), a card before each district and the first time each fighter appears, one-off tips, clearer room cards with a highlighted next room, animated results (time counting up, medal stamp), fades between screens, and a heavier feel in the fight: impact flashes, shake, squash and stretch, dust, a steal that flies to its card, burn afterimages, per-district light and drifting specks with foreground silhouettes, and layered sound. Nothing about the rules, rooms or times changed. Full design: [DESIGN.md](DESIGN.md). Sources and licences: [src/ASSETS.md](src/ASSETS.md).

## Success criteria

The build:

1. The game can be finished from start to end with the keyboard, and no room becomes unwinnable while you are alive.
2. Restart gives back control in under 0.3 seconds.
3. Both held moves, their uses and each enemy's move are always visible.
4. Every room has at least two gold kill orders. In each district, at least three rooms have a gold route with a burn.

The players (about 5 people; checked after Phase 1, then on the full game):

5. At least 3 of 5 replay a room they already cleared, without being asked.
6. At least 3 of 5 change their kill order between attempts and can say why.
7. The ending takes 2.5-3.5 hours.

**Stop after Phase 1 and rethink the fight if** most players just hit whoever is nearest and only improve through faster hands.

## Out of scope

Permanent power upgrades, randomly generated rooms, multiplayer, online leaderboards, touch controls, a level editor,
and a desktop or Steam version (unless asked for later).

## Stack

Vite, TypeScript and Canvas 2D, with source in `src/` and the built page beside it, like 006. The size of the game
justifies the build step.

## Saving

Saved in this browser only, under `prototype-lab:007-borrowed-fists:save-v1`: medals, best times, ghosts, techniques,
settings, the attempt log and the current Gauntlet run with its random state. Saved after each attempt, at each Gauntlet
room and when the tab is hidden. Settings has **Delete save**. Saving is off in `?capture` mode.

## Thumbnail

`node tools/capture-thumbnail.mjs 007-borrowed-fists`. `window.labCapture.prepare()` should freeze a
Back Alleys room at the moment a Wrestler throw lands, with two moves held.

## How to run

Once built: start the `lab` server and open <http://localhost:8000/prototypes/007-borrowed-fists/>. For development, run
`npm.cmd install`, then `npm.cmd run dev` or `npm.cmd run build`, in `prototypes/007-borrowed-fists/src`.

## Findings

- Phase 1 (Back Alleys: 7 rooms and Big Tuan) is built. The route bot clears all 8 stages; medal times are bot-derived first estimates. Not yet played by people, so success criteria 5-7 are open.
- **Mashing used to beat thinking.** A script that walks to the nearest enemy and mashes Hit (no burns, swaps or dodges) earned
  gold in rooms 1, 4, 5 and 7 and beat Big Tuan in 8 s. Trading hits was free. Now a hit costs you your active move, rooms 4
  and 7 punish leaving a straggler, and medal times come from a faster bot. The masher earns no gold in rooms 2-7 or on the
  boss (0 of 84 tries); room 1 is left easy as the tutorial.
- With a better route bot, always going to the nearest enemy misses gold in rooms 3-7. Room 2 still allows it.
- Big Tuan shows only one gold order, so success criterion 4 is not met for the boss.
- `?speed=0.2` runs slow motion for testing (direction keys toggle walking then); `?debug` exposes the live sim as `window.__bf`.

- The Twins were too hard at first (the route bot won 10 of 168 tries because both could attack at once). They now take turns: 46 of 168, with 2 gold orders. D2 room 7 still gives gold to a nearest-first route; the masher gets no gold in D2.
- Phase 2a added D2 Rooftops (7 rooms and The Twins), Chain Thug and Knifer, Pull and Swap, ghosts of your best run, and 8 techniques with an equip screen. See the 0.6 row in DESIGN.md for the numbers. Not yet played by people.
- Phase 2b added D3 Night Train (7 rooms and The Conductor), Shield Cop, Bomber, Bash, Bomb, Charge, Blast Jump and sliding carriages. The route bot clears all 8 stages; rooms 3 and 7 need a burn (Blast Jump between carriages). Nearest-first misses gold in all 7 rooms, the masher earns no gold anywhere, and every D3 room has at least 2 gold kill orders, and rooms 3, 4 and 7 can only reach gold with a burn. The Conductor was too easy as first built (the bot won 52 of 52 plans by staying behind him), so he now loses patience: after two hits he winds up at once and keeps turning to face you until 0.25 s before the charge. The bot now wins 16 of 52 plans, always going for the nearest enemy loses, and the masher never wins. He has only 1 gold kill order. See the 0.7 row in DESIGN.md for numbers.
- Shield Cop art: the Warped City 2 armoured cop with a drawn riot shield and its gun hidden looked fine next to the street fighters (it stands out as a machine, which suits the train police), so the punk-frame fallback was not needed.
- D2 room 7 still gives gold to a nearest-first route and Big Tuan still shows one gold order; fixing them was not cheap (re-laying room 7 changes D2 medal times), so they are left.
- Six art themes (2026-12-17), built from the still pictures the user picked. They change only what is drawn; rooms, times, ghosts and move names are the same. Each pack theme loads its own files (0.1 to 1.2 MB, 2.4 MB for all five). Every theme was looked at in the game in all three districts, inside a carriage and with all three bosses, with a clean console; nobody has played through a room in the new themes yet. `?theme=<id>` shows one without changing the saved setting. To change a theme's art, run the scripts in `src/tools/theme-art/`, then build.
- Phase 3 added D4 Old Dojo, D5 The Tower, the story panels and the ending (2026-12-17). The route bot clears all 16 new stages,
  each has at least 2 gold kill orders, and the masher earns no gold in any of them. Nearest-first still gets gold in D4 room 2.
  The whole path from the last hit on The Collector through the ending to the totals screen was run once with real keys. Every
  new mechanic was looked at in the game; nobody has played a whole D4 or D5 room by hand.
- What fixed the weak rooms was layout, not numbers: put one enemy behind the player, so going to the nearest leaves a long walk back.
- **Boss medal times are probably too easy.** A look-ahead bot using only shoves (`npm.cmd run routes -- --only=<boss> --shoves`)
  beats every boss in 9 to 16 s, under gold in all but one of the five. It reacts better than a person, so this proves the bosses can be beaten
  bare-handed, not that people will do it; but gold on bosses needs retuning after real play.
- `npm.cmd run routes -- --write` no longer changes published medal times (a better bot had moved The Conductor's gold from
  32 s to 38 s). Use `--retime=<id> --write` to change one stage on purpose.

- Polish pass (2026-12-18, see `src/docs/polish-notes.md`): `simHash` of all 40 stages is identical before and after; the heaviest theme (`six`, room d3-3) went from 2.59 to 2.92 ms per frame and `nineties` from 0.18 to 0.20 ms. Not yet played by people: the title, cards and tips are untested on first-time players, and the foreground silhouettes are one ink colour in every theme. `?debug` now has `__bf.step(n, dt)` to advance frames when the page is in the background.

## Next steps

- Play the game from start to end with about 5 people, then retune the medal times. `npm.cmd run routes` (in `src/`) re-checks every room after any change.
- Play the Gauntlet and the assists with people; check whether the Master times (bot best, rounded up) are reachable by humans or need the same retune as the boss medals.
- A Gauntlet room can be restarted for free (it restarts with the hearts the room began with), the same as reloading would do: decide if that is acceptable.
- Phase 4 (2026-12-18): Gauntlet, Master times, hints, assists, key remapping, gamepad and trailer effects are in. The sim did not change for normal play: `simHash` of all 40 stages is identical except d4-2 (re-laid), and every new rule is a `SimOpts` field that defaults to the old behaviour. Not yet played by people.
  - Gauntlet rules as built: a lap is 8 random cleared non-boss rooms then a random cleared boss (repeats only when fewer rooms are cleared). Hearts carry; a clear under silver restores one. After every room pick 1 of 3 boosts (the 8 per-move +1 use, extra heart (repeatable, up to 8), start with a Jab, third slot, first burn keeps 1 use, every 12th steal without a hit heals, thrown enemies bounce once, stuns last twice as long). Score = (100 per room or 500 per boss + 10 per tenth of a second under silver) x lap. A new lap gives every enemy +1 health. The run is saved at the start of each room (random state included), so reloading resumes there. Assisted runs set no record. Gauntlet clears change no medals, times, ghosts, deeds or hint counters.
  - Master time = the route bot's best rounded up to 0.1 s. Beating it gives a badge and no medal points. Hints use the route checker: `npm.cmd run routes -- --hints` rewrites `src/src/data/hints.ts` (first two kills of the fastest gold route; bosses have none).
  - Assisted clears count for progress and the story but are stored as "assist only": bronze, no time, no ghost; a real clear replaces them.
  - d4-2 was re-laid (kicker moved to the left platform near the gap, start 420, boxers at 120, monk at 40, right boxers 1500 and 1560): nearest-first now misses gold (14.07 s against gold 13.4 s), the masher gets no gold and two kill orders reach gold. The published medal times of d4-2 are unchanged. `npm.cmd run routes` now judges stages against the published medal times, not the times the bot would set today.
  - Gamepad was tested with a faked `navigator.getGamepads()` (no physical pad was available).
