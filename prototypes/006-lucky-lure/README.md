# 006 · Lucky Lure

**Status:** exploring · **Author:** phongnn · **Started:** 2026-12-15

## Question

Can fishing carry a 3–5 hour incremental with no waiting in it? You tap the water to lure a fish sooner, hook it
and pull it in on a breathing ring, and roll for rarity. Does that stay fun when you keep returning to the first pond, stronger each time?

## Success criteria

1. A first-time player always has something worth clicking: first catch within about 5 s, first purchase within 20 s.
2. The ending is reached in 2.5–3.5 h by a skilled player and 4–5 h by a casual one.
3. Playtesters say that starting over feels like a power trip, not a chore.

## What it does

- Five zones from the Pond to the Abyss, with shadows to aim at, a breathing ring to hook and reel on, and a tug of war for the big ones.
- Shop upgrades, bait, rod gear, up to six **traps** (set, let them fill, haul and sell; upgrade catch time and
  capacity), an aquarium, orders and random events.
- **Return to the Sea** (prestige) pays Pearls for the **Tide Tree**: 58 skills with 146 ranks on a map you zoom and drag.
- An ending (the Deepmaw), then Endless mode.

Mouse only, made for desktop windows. Full design: [src/docs/GDD.md](src/docs/GDD.md).

## Saving

Progress auto-saves every 10 s and when the tab is hidden (`localStorage` key `prototype-lab:006-lucky-lure:save-v1`), with
the random generator's state. The gear button has Export, Import and **Reset game**, which deletes the save. Saving is off in
`?capture` mode.

## How to run

Start the `lab` server and open <http://localhost:8000/prototypes/006-lucky-lure/>.

This prototype has a build step (Vite + TypeScript). The source is in `src/`; `index.html`, `assets/`, `art/` and `fonts/` here are
the built page, so do not edit them:

```powershell
cd prototypes/006-lucky-lure/src
npm.cmd install
npm.cmd run dev      # http://localhost:5176/, live reload
npm.cmd run build    # writes the built page into prototypes/006-lucky-lure/
```

## Credits

Scenery, people and UI: Ninja Adventure asset pack by Pixel-boy and AAA (CC0). Font: Pixelify Sans (OFL). Full list:
[src/ASSETS.md](src/ASSETS.md).

## Findings

- First hand playtest: hooking on a timing ring was too hard, but with no timing at all the
  game felt empty. Now the ring breathes four times: any click hooks, good timing is a bonus.
- Reeling with a fixed number of taps felt dull, so each pull now uses the same ring: gold pulls harder, and an
  all-gold catch sells for 30% more. Needs a playtest.
- Simulation (24 campaigns per profile): skilled players reach the ending in 2.6–3.0 h, casual ones in 4.3–5.0 h.
- High gate prices hit the time target but made players save for three visits and buy nothing. Asking for a number of
  owned ranks keeps almost every visit to the tree rewarding.
- Not answered yet: whether 11–15 short runs feel good, and whether this much tapping tires the hand. Needs playtests by people.

## Next steps

- v1.7 (2026-12-16): traps replaced extra rods and crew (GDD §4.8). Built and tuned in the sim (per-zone trap value,
  rod gear applies; skilled ending 2.6–2.9 h, casual 4.6–4.9 h). Next: playtest whether one rod plus traps stays busy
  enough, and check the Sea trap value (GDD §15).
