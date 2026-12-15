# 006 · Lucky Lure

**Status:** exploring · **Author:** phongnn · **Started:** 2026-12-15

## Question

Can fishing carry a 3–5 hour incremental with no waiting in it? You tap the water to lure a fish sooner, hook it on the
beat and roll for rarity. Does that stay fun when you keep returning to the first pond, stronger each time?

## Success criteria

1. A first-time player always has something worth clicking: first catch within about 5 s, first purchase within 20 s.
2. The ending is reached in 2.5–3.5 h by a skilled player and 4–5 h by a casual one.
3. Playtesters say that starting over feels like a power trip, not a chore.

## What it does

- Five zones from the Pond to the Abyss, with shadows to aim at, a timing ring to hook on, and reel fights for rare fish.
- Shop upgrades, bait, four rods, hired crew, an aquarium, orders and random events.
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

- Simulation (24 campaigns per profile): skilled players reach the ending in 2.45–2.8 h, casual ones in 4.3–4.9 h.
- High gate prices hit the time target but made players save for three visits and buy nothing. Asking for a number of
  owned ranks keeps almost every visit to the tree rewarding.
- Not answered yet: whether 9–12 short runs feel good. Needs playtests by people.

## Next steps

- Playtest two or three runs, then decide between fewer, longer runs and stronger crew.
