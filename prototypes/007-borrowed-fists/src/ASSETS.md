# Assets and licences

All shipped third-party files are CC0 (public domain). Nothing here needs credit, but the authors are listed anyway.
Originals are kept locally in `src/assets/incoming/` (gitignored); only the files below ship, copied to
`art/` and `audio/` by the build from `src/public/`.

## Art (`src/public/art/`)

Source: Streets of Fight, by ansimuz, https://opengameart.org/content/streets-of-fight. CC0.

| File | From | Changes |
|---|---|---|
| `girl/idle,walk,jab,punch,kick,jump,jump_kick,dive_kick,hurt.png` | Brawler Girl spritesheets | none on disk; the Kicker uses a recoloured copy made in code at load |
| `punk/idle,walk,punch,hurt.png` | Enemy Punk spritesheets | none on disk; Boxer, Wrestler and Big Tuan are recoloured copies made in code, with drawn accessories (spikes, headband, crown) |
| `stage/tileset.png` | Stage Layers tileset | none; the graffiti tile is not used |
| `stage/barrel.png`, `stage/hydrant.png` | Stage props | none |

## Audio (`src/public/audio/`)

| File | Source | Author | Changes |
|---|---|---|---|
| `hit09,19,20,21,22,24,25,27,28,32,35,36,37.flac` | 37 Hits/Punches, https://opengameart.org/content/37-hitspunches | Independent.nu, submitted by qubodup | renamed (`hitNN.mp3.flac` to `hitNN.flac`); played with a short cut-off and gain in code |
| `swish-7,9,12,13.wav` | Swishes sound pack, https://opengameart.org/content/swishes-sound-pack | artisticdude | none; playback rate varied in code |
| `music.wav` | Fast Fight / Battle Music (looped), https://opengameart.org/content/fast-fight-battle-music-looped | Ville Nousiainen, looped by XCVG | converted to mono 22.05 kHz 16-bit with `tools/convert-music.mjs` (pairs of samples averaged, length unchanged so the loop point stays exact) |

Synthesised (no files): the steal snap, refill, drop, swap, jump, land, warning, UI and result sounds, which are also the fallback if a file fails to load.

Warped City by ansimuz (https://opengameart.org/content/warped-city), CC0, art only, from its ENVIRONMENT folder, copied unchanged to `src/public/art/city/` (skyline-a, buildings-bg, near-buildings-bg, antenna, hotel-sign, control-box-1, control-box-3 `.png`) for the D2 Rooftops background and props. Its music (`sci_fi_platformer02.ogg`) is NOT used and is not in the repo.

Warped City 2 by ansimuz (https://opengameart.org/content/warped-city-2), CC0, art only: `Environment/background/back.png, middle.png, front.png` plus four neon signs (`banner-a1, b1, c1, e1`), copied unchanged to `src/public/art/city2/` for the D2 skyline (darkened in code so fighters stay brightest). Its music and the cop sprite are not used.

Chain Thug, Knifer and The Twins have no files of their own: they are the punk sheets recoloured in code (green, violet) with a hood, chain, long coat, ponytail, cap and scarf drawn on top (`render/sprites.ts`). Whip, knife, pull, swap and refuse sounds are synthesised, or reuse the hit and swish files above.

## Night Train (D3)

All three packs are CC0 (public domain). The art is copied unchanged from `src/assets/incoming/` (gitignored) into `src/public/`; the colours are changed in code at load. No pack music is used.

- **Parallax City Night** (https://opengameart.org/content/parallax-city-night): `sCitySky, sCityFar, sCityMid, sCityClose, sCityCarsFar, sCityCarsClose.png` in `art/night/`. Recoloured in code (`nightRecolor` in `render/sprites.ts`): the pack's pink and lilac become night blue and violet, then the layers are dimmed. They scroll past quickly as the train moves (`makeTrain` in `render/background.ts`); with `prefers-reduced-motion` the scenery's own scrolling stops.
- **Animated Explosions** (https://opengameart.org/content/animated-explosions, Luis Zuno / ansimuz): `explosion-3.png` (16 frames of 80x80) in `art/fx/`, used for the Bomber's blast. Chosen because it reads as one blast with smoke and has no full-screen white or orange frames (sheet 5 does, so it is not used).
- **Warped City 2** (https://opengameart.org/content/warped-city-2, ansimuz): `tileset.png` in `art/train/` (its girder deck strip is tiled on every carriage roof and floor, and as the ceiling beam inside); the cop frames `Sprites/cop/idle/cop1-3.png` and `Sprites/cop/run/cop1-10.png` as `cop-idle-N.png`, `cop-run-N.png`. Its music and other sprites are not used.

Fighters made in code: the **Shield Cop** is the Warped City 2 armoured cop (idle and run frames, leaned or shaken for warn, strike and hurt) with its gun hidden behind a drawn riot shield and a red helmet light. **Bomber** is the punk sheets recoloured orange, with goggles, a helmet, a bandolier of bombs, a sack on the back and a lit bomb held up while winding up. **The Conductor** is the punk sheets recoloured navy and drawn bigger, with a peaked cap with a gold badge, a long coat with brass buttons and a signal disc as his shield (`render/sprites.ts`).

## Art themes (`src/public/art/themes/<id>/`)

Every pack below is CC0 (checked on its page on 2026-12-17). The originals are in `src/assets/incoming/style-packs/`
(gitignored). `tools/theme-art/fighters.py` cuts the fighters out of the packs, recolours the enemies by move and packs
them into one sheet; `scenes.py` and `scenes_smooth.py` paint or cut the
scenery of D1 to D3, then `scenes_upper.py` paints D4 and D5 for all six themes (shared tools in `kit.py`), and write
`theme.json`. Each theme ships one fighter sheet, `theme.json` and its scenery. **Six colours** is the
art above redrawn in six colours in code; its own folder holds only the Phase 3 parts: the Monk, Mimic, Elite, The Old
Master and The Collector (recoloured from the street fighters above) and the painted D4 and D5 scenery.

| Theme | Packs | Used for |
|---|---|---|
| 8-bit console (`bit8`) | https://opengameart.org/content/brawler-asset-character-renegade-sms, https://opengameart.org/content/brawler-asset-character-ranger-sms, https://opengameart.org/content/brawler-asset-character-soldier-nes, https://opengameart.org/content/adventure-series-character-agent-sms | fighters |
| | https://opengameart.org/content/brawler-asset-tile-set-market-street-sms | D1 street (the yellow mortar is darkened) |
| Beach cartoon (`beach`) | https://opengameart.org/content/jampa-beatem-up-guys, https://opengameart.org/content/angry-guy | fighters |
| Office rage (`office`) | https://opengameart.org/content/business-of-rage-characeter-beatemup-2d | fighters, D1 street, skyline in D1, D2 and D3 |
| 90s digitised (`nineties`) | https://opengameart.org/content/generic-woman-for-fighting-games-stardrinkers-style, https://opengameart.org/content/bad-company-assorted-military-thugs-universal-prototype-2-for-scrolling-beat-em-up-or-mugen | fighters, the wall behind the D1 street |
| Samurai duel (`samurai`) | https://luizmelo.itch.io/martial-hero, https://luizmelo.itch.io/martial-hero-2, https://luizmelo.itch.io/martial-hero-3 | fighters |

Scenery not named in the table (rooftops, trains, carriages, beach, shrine, skies), the catwalks, the shields, knives and
bombs are painted by the scripts.
