# Lucky Lure (working title): prototype 006

This folder (`prototypes/006-lucky-lure/src/`) is the **source**. `npm run build` writes the playable page one level up
(`index.html`, `assets/`, `art/`, `fonts/`); those are committed, never edited by hand. The lab's rules in the repo's root
`CLAUDE.md` also apply: ask before committing, run `node tools/check-lab.mjs` after changes, save key prefix
`prototype-lab:006-lucky-lure:`. Paths below are relative to this folder; run the commands from here.

A fast, gambling-flavoured **pixel-art fishing incremental** for the web (later Steam). Tap the water to lure
fish, hook them and pull them in on a breathing ring, roll for rarity, and dive from a backyard pond to the Abyss in 3–5 hours.

**The design source of truth is [`docs/GDD.md`](docs/GDD.md).** Read it before any gameplay work.

## Current phase: building (user said "build" on 2026-12-15)

- Build the **full game** in the GDD §14 phase order (Phase 1 → 4), checking each phase before the
  next. The desktop wrapper and Steam integration wait until the user asks.
- Phases 1–4 are built (Pond to the Deepmaw, ending, Endless, polish): `npx vite --port 5176 --strictPort`,
  then open http://localhost:5176. Next: hand playtests and the balance fixes they turn up; the desktop
  wrapper / Steam only when the user asks.
- Keys: Space hooks and reels, 1–6 sell trap 1–6 (traps catch by themselves; hover to check), H haul all (Winch), Esc settings, F3 dev overlay (fps, draw calls), F8 trailer mode
  (no UI; M forces the next player catch to Mythic).
- Since Phase 4: Orders board (`src/data/orders.ts`, GDD §7.11), shop icons (`src/ui/icons.ts`); portraits
  and ambient life now come from the 2D renderer (`fishPortrait`, `View.drawAmbient`; keep ambient out of the lanes).
- Flotsam crates (GDD §6.1b, `TUNING.flotsam`) drift across the Pond and River; the sim bot clicks them
  with the same chance as gulls.
- Onboarding since GDD v1.3 (§10.5): one-time coach tips, `src/data/tutorial.ts` (text, targets, timings) and
  `src/ui/coach.ts` (when each fires and closes, placement); shown ids in `meta.tips`. A new feature that
  the player must learn gets a tip there, not a toast.
- Tide Tree since GDD v1.5 (§8.4): `src/data/tree.ts` holds skills with ranks (`fx` = TOTAL effect per rank; the sim
  reads it with `game.fx(id)`, rank with `game.tree(id)`) and map cells; `src/ui/tree.ts` is the zoom/drag map,
  `src/ui/treeart.ts` its art. A new skill needs an icon `public/art/na/tree/<id>.png` and a cell ≥ 55 px from others.
- Core loop since GDD v0.8: bite countdown arc, **quick reel** (rod state `landing`, `TUNING.quickReel`,
  GDD §4.5a) for Common–Rare, upgrades Bite Time and Reel Strength. The sim bot taps landing rods first.
  Reeling and fights use the same ring (v1.9, `TUNING.pull`, GDD §4.5a): each click pulls and reopens it, gold pulls ×3,
  Perfect hook + only gold = Flawless (+30% value). Boss phases 2–3 are plain taps. The bite is a **breathing ring** (v1.8, `TUNING.hook`, GDD §4.4): any
  click hooks, gold = Perfect, 4 breaths and the fish breaks free. A mistimed click must never lose the fish (the user
  found the old one-chance ring too hard, and no ring at all too empty). Skill id `noflinch` = Tandem Reel.
- Streak since GDD v1.19 (§4.7): Perfect hooks in a row, ended by a hook off the gold, never by time (the user asked for this).
  It lives in `run.counters.streak`; `TUNING.streak`, `TUNING.playerValue`.
- Art since GDD v1.1: a **top-down pixel board built from the Ninja Adventure pack**, rendered in `src/r2d/`
  (`pix.ts` helpers, `fishart.ts` fish sprites, `sprites.ts` small props, `pack.ts` the **Ninja Adventure
  pack** (CC0, sheets in `public/art/na/`, loaded before boot): tiles, scenery and the people, `board.ts`
  lays zone boards from pack tiles (shore tiles by marching squares on a 16 px grid), `places.ts` holds the River / Sea / Deep / Abyss
  outlines and props that **every** art style shares (autumn gorge, lagoon, ice fjord, temple; GDD §11.2),
  `view.ts` the renderer and effects; `main.ts` drives `View`). Check new sprites together on
  http://localhost:5176/artsheet.html. UI theme `body.pixel-ui` in `styles.css`: since v1.2 the pack's Wood UI (nine-patch `border-image` frames
  and plank buttons from `public/art/na/ui/`, whole-number scales) over walnut panels.
  The old Three.js renderer and the 3D models were removed in v1.0.
  Screenshots come down at 800 px wide: blow up a region of the art canvas to judge pixels.
- Ten art styles (GDD §11.6, Settings → Art style; list in `src/data/palettes.ts`). `src/render/stage.ts` defines the
  `Renderer` interface and swaps styles live: full colour (`r2d/view.ts`), **limited palette** (`r2d/limited.ts`,
  `ui/skin.ts`, `body.limited`), **side view** (`r2d/side.ts`), and in `r3d/` the **pixel diorama** and **low-poly 3D** on a
  shared base, plus **claymation** (`LowPoly` built with `claykit.ts`; `clay.ts` holds the Pond, crew and fish, `clayzones.ts` the other zones), and four built on `Clay` with their own kit, materials and `ownWater()`: `toon.ts`, `retro.ts`, `felt.ts`, `brick.ts` + `brickkit.ts`; menus in `ui/skin.ts` `SLABS`) (`world.ts`: camera, water, rings, lines, leaps; `batch.ts`: instanced marks, particles, post). A new effect
  or sim object must be drawn in `view.ts`, `side.ts` (if it overrides it) and `world.ts`. New fish need only `fishart.ts`.
- The HUD is scaled as one layer (`ui/scale.ts`, GDD §10.4). Inside `#ui` use interface pixels: `toUi()` for world or mouse
  points, `uiBox()` instead of `getBoundingClientRect()`, `var(--uw)` / `var(--uh)` instead of `vw` / `vh`.
- Performance (GDD §11.5): a 2D frame costs well under 1 ms; keep per-pixel work out of the frame loop
  (paint static layers in `buildZone`).
- Economy checks: `npx tsx tools/sim/run.ts` (one run, minute by minute) and
  `npx tsx tools/sim/campaign.ts` (run 1 → prestige → Tree → … → the Deepmaw; GDD §8.5 / §14 checks;
  `--gaps 120` lists every no-purchase gap over 120 s and what the run was saving for).
- When tuning changes a GDD number, update the GDD and log it in its changelog.
- Settled decisions (GDD §15): title Lucky Lure, visible angler character, reel fights for Epic+,
  auto-sell, **mouse only** (no touch).

## Hard rules

- **Standalone.** Only the stack below; no studio SDKs, templates or single-file plugins.
- **Assets: real first.** Look for licence-cleared real assets (CC0 / CC-BY first; NC/SA allowed but
  tagged "personal-use only — replace before commercial use"). Draw it in code (`src/r2d/`) only when nothing
  fits. Record every file in `ASSETS.md` (file, source URL, author, licence, personal-only flag).
  Never create accounts, sign in, or dodge bot checks to download. Downloads go in
  `assets/incoming/<batch>/` and nothing is ever run from there.
- **Never wait** is pillar #1 (GDD §2). Any feature that creates dead time where the player has
  nothing meaningful to click is a bug in the design; flag it.
- Numbers live in data tables (`src/data/`), never inline in systems code, so the economy sim and the
  game read the same values.

## Stack

- Vite + TypeScript, a 2D canvas renderer (`src/r2d/`), no UI framework (DOM overlay for HUD/panels). three.js only in
  `src/r3d/`, built to its own lazy file `assets/world3d.js`; never import it from the main bundle.
- Dev server port **5176** (`npx vite --port 5176 --strictPort`); the built page runs from the lab server on port 8000.
  The two addresses keep separate saves.
- Art is drawn in code (`src/r2d/`). The old 3D models' Blender scripts and `.blend` sources remain in
  `tools/blender/` and `art/blender/` for reference only; nothing in the game uses them.
- Fixed-timestep simulation (60 Hz) separate from rendering; seeded RNG for every roll.
- Save: `localStorage`, versioned JSON, with a migration function per version bump.
- Debug handle: `window.__ll` (`game`, `state`, `step(dt)`, `grant(coins)`, `pearls(n)`, `forceRarity(r)`,
  `seed(n)`). The browser pane throttles `requestAnimationFrame`, so drive tests with `__ll.step`.

## Layout

```
src/                     (prototypes/006-lucky-lure/src)
  docs/GDD.md            design source of truth
  ASSETS.md              every third-party file and its licence
  art/blender/           .blend sources of the removed 3D models (reference only, not in git)
  artsheet.html          dev contact sheet of every fish sprite
  public/audio/
  src/
    main.ts              boot, loop
    sim/                 pure game logic, no rendering imports (testable headless)
    render/              the Renderer interface and the style switcher
    r2d/                 2D pixel-art renderer: sprites, zone boards, effects, side view
    r3d/                 the three 3D styles (three.js, lazy-loaded)
    ui/                  DOM HUD and panels
    data/                species, rarities, upgrades, zones, skill tree, feats
  tools/sim/             headless economy simulator (reads src/data)
```

`src/sim` must stay free of rendering imports so `tools/sim` and the `economy-sim` agent can run it in Node.

## Project subagents (`.claude/agents/`)

They load only when a Claude session is opened **in this folder**, not from the lab root.

| Agent | Use it for |
|---|---|
| `blender-artist` | Not used since GDD v1.0 (art is 2D sprites drawn in code) |
| `economy-sim` | Running the headless economy simulator and checking pacing against GDD §9 targets |
| `playtester` | Driving the running game in the browser pane and measuring feel/pacing from real play |

User-level agents that also fit: `code-reviewer` (before committing sim/save logic), `level-smith`
(bulk species/upgrade data once the format is fixed), `asset-auditor` (build weight), `deep-thinker`.

## Windows notes for this machine

- In the PowerShell Terminal panel use `npm.cmd`, not `npm` (execution policy blocks `npm.ps1`).
  Plain `npm` works in the Bash tool.
- Vite sometimes serves a stale module after two quick edits to one file: `touch` it or restart.
- After an edit, navigate to the page first, then run test scripts in a separate call, or they may
  run on the old page before Vite's reload lands.
