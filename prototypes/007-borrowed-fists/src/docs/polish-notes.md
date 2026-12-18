# Polish pass (2026-12-18): audit and what was done

Looked at in `six` and `samurai` / `bit8`. Priority order: what a new player meets in the first five minutes first.
Sim, rooms, enemy numbers and medal times were not touched (simHash identical for all 40 stages).

| Screen | Problem | Fix | State |
|---|---|---|---|
| Boot | Opened straight on a dense room list: no logo, no Continue/New game, nothing says what the game is | Title screen: logo, tagline, Continue (or Start), New game (two clicks to erase), Settings; any key continues; first run goes straight to room 1 | done |
| First room | Prompts only covered move, jump, hit, burn, swap; nothing said "finish an enemy to take its move" | Steal prompt, plus saved one-off tips (first warning, first hit, first lost move, first pit, ghost, first death), all with the player's own keys | done |
| First room | No intro to a new fighter or district | District card before a district's first room; "new fighter" card (portrait, move it gives, one line of advice) the first time each of the ten fighters shows up; skippable, saved as seen; not shown for rooms already cleared | done |
| Room list | Seven buttons in one row; locked and next rooms looked alike; medals only a small ring | Districts row, then Techniques / Gauntlet / Title; medal-point bar; NEXT tag and glow on the next room, dashed LOCKED cards, GOLD/MASTER tags, medal colour along the card's bottom; arrow keys and pad move focus; focus ring is bigger and the card lifts | done |
| Room list | Focus jumped without scrolling smoothly | Focused card scrolls into view (smooth unless Reduce motion) | done |
| Fight | Hits had a spark only; no impact flash; landing and running were silent visually | Impact flare, hit and kill screen shake, kill flash, take-off and landing puffs, run dust, squash on landing, stretch in the air, idle breathing | done |
| Fight | Steal was a small plain circle | The move's icon flies from the enemy to its card with a tail, the card pulses and chimes when it lands | done |
| Fight | Burn had a single streak | Afterimages of the body for the length of a burn, a low roar under the burn sound | done |
| Fight | Enemy wind-ups easy to miss | White blink as the wind-up starts, crouch while it fills, the "!" pops in, lunge stretch on the strike, knock-back on a hit, a hop and slide when finished | done |
| Fight | Nothing on low health or on a win | Heartbeat on the last heart and a red pulse at the edges; the player jumps with arms up when the room is won | done |
| HUD | Timer gave no sense of gold | Timer turns amber in the last 15% of the gold time and red after it, with the overshoot written beside the gold time and a thin bar; hearts burst when lost; "enemies left" pops on a kill | done |
| Art | Flat light, nothing in front of the fighters | Per-district colour wash with a vignette, drifting specks (dust, wind, sparks, petals, embers) and foreground silhouettes that slide 40% faster than the scenery (crates, aerials, straps, lanterns, pillars); identical in all six themes | done |
| Results | Static numbers | Time counts up with ticks, the medal stamps in (gold gets a sting), "New best!" flashes, buttons show their keys (R, N, Esc) | done |
| Dead | Retrying was never explained | First death shows "R restarts the room at any moment" | done |
| Transitions | Screens and rooms popped in | 0.26 s fade-up on every screen, a dark wipe into a room (lighter on retry so control is never hidden), HUD hidden behind full-screen menus | done |
| Sound | One sample per hit, no pitch change | Pitch varies a few percent, a low thump under every hit and kill, a glint and a chime for a steal, gold sting, menu tick and chime, stamp | done |
| Content | Long room blurbs | All 40 room blurbs and four district blurbs tightened (names and rules unchanged) | done |
| Story panels | Fine as they are | not changed | skipped |

Not done: a title-screen camera pan, a drawn-in-code logo mark, per-theme foreground props (the silhouettes are one ink colour in every theme), and a physical gamepad test (the pad path was tested only through a faked `navigator.getGamepads()` in Phase 4).
