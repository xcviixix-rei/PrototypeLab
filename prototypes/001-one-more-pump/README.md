# 001 · One More Pump

**Status:** testing · **Author:** xcviixix-rei · **Started:** 2026-09-25

*Bơm thêm một nhát nữa… hay dừng lại?* A push-your-luck balloon-pumping roguelite that runs in the browser
(Vietnamese UI). Pump a balloon for Air, then tie it off before it pops. Meet the quota of 9 parties to clear a
world; each world is 1,000 times bigger.

## Question

Is the "one more pump or tie it off now" decision tense and fun enough to carry a whole roguelite run, and does
the incremental layer (workshop upgrades, 1,000× bigger worlds) keep players coming back for another run?

## What it does

- **Pump:** hold the Bơm button, hold Space, or hold on the balloon
- **Tie off** (bank the Air): the Buộc lại button or Enter
- **Patches:** keys 1–4, or click the slot
- **Bag and play log:** the Túi button, or B
- **Skip scoring animations:** Space, Enter or click

Progress is saved in the browser (`localStorage` key `prototype-lab:001-one-more-pump:save-v1`). Saves from
the game's earlier standalone page on `xcviixix-rei.github.io` are picked up automatically on first load.

Open the page with `?dev` at the end of the address for the playtest tools (cheats, bot simulation, save reset).

## How to run

Open `index.html` in a browser, or play it from the lab home page. No build step, no server code, and no network
requests: every image, sound and the font are embedded in the `data/` scripts.

## Files

| File | Contents |
|---|---|
| `index.html` | Page markup and the lab back link |
| `style.css` | All styles |
| `main.js` | Game code (rules, rendering, audio, UI, save, dev tools) |
| `data/game-data.js` | `DATA`: balloons, pumps, patches, relics, bosses, worlds, workshop |
| `data/audio-pack.js` | `AUDIO_PACK`: embedded sound effects and music (base64, ~3.9 MB) |
| `data/art-pack.js` | `ART_PACK`: embedded images, icons and font (base64, ~0.6 MB) |

The `data/` scripts load before `main.js` and define one global constant each.

Moved into the lab from the standalone repo `xcviixix-rei/one-more-pump`, where it was a single 4.8 MB
`index.html`. The split is mechanical; the game code is unchanged apart from the save key and the back link.

## Findings

- _To fill in from playtests: where do players stop pumping, how often they pop, run length, whether they start
  another run._

## Next steps

- Keep / kill / fold into something else?

## Credits

Third-party assets are used under their own licences. The game-icons.net icons are CC BY 3.0, which requires attribution;
this list and the in-game Help screen (Cách chơi → Nguồn) provide it.

### Art and font

- UI Pack v2 by Kenney (kenney.nl) (CC0 1.0): [link](https://kenney.nl/assets/ui-pack)
- Background Elements Remastered by Kenney (kenney.nl) (CC0 1.0): [link](https://kenney.nl/assets/background-elements-remastered)
- Space Shooter Remastered by Kenney (kenney.nl) (CC0 1.0): [link](https://kenney.nl/assets/space-shooter-remastered)
- Toy balloons (white, red, blue, yellow, purple) by AJ Ashton (Wikimedia Commons) (CC0 1.0): [link](https://commons.wikimedia.org/wiki/File:White_toy_balloon.svg)
- Hand Air Pump by algotruneman (Openclipart) (CC0 1.0): [link](https://openclipart.org/detail/333682)
- Air compressor by shark (Openclipart) (CC0 1.0): [link](https://openclipart.org/detail/332580)
- Bunting by spacefem (Openclipart) (CC0 1.0): [link](https://openclipart.org/detail/192468)
- Streamers 2 (colour) by Firkin (Openclipart) (CC0 1.0): [link](https://openclipart.org/detail/299094)
- Hot air balloon by GDJ / maidis (Openclipart) (CC0 1.0): [link 1](https://openclipart.org/detail/221886), [link 2](https://openclipart.org/detail/18933)
- Transparent Bubble (Soap Bubble) by aloknarula (OpenGameArt) (CC0 1.0): [link](https://opengameart.org/content/transparent-bubble-soap-bubble)
- Hot air balloon by Bert-o-Naught (OpenGameArt) (CC0 1.0): [link](https://opengameart.org/content/hot-air-balloon)
- Planets by Kenney (kenney.nl) (CC0 1.0): [link](https://kenney.nl/assets/planets)
- Puzzle Pack 1 / Tappy Plane (particles) by Kenney (kenney.nl) (CC0 1.0): [link](https://kenney.nl/assets/puzzle-pack-1)
- Icons (77) by Carl Olsen, Caro Asercion, Delapouite, Guard13007, Lorc, Skoll, sbed (CC BY 3.0): [link](https://game-icons.net)
- Baloo 2 font by Ek Type (SIL OFL 1.1): [link](https://fonts.google.com/specimen/Baloo+2)

### Audio and music

- Air pump (#538779) by Garuda1982 (CC0 1.0): [link](https://freesound.org/s/538779/)
- Bike_Pump.aif (#85674) by tmkappelt (CC0 1.0): [link](https://freesound.org/s/85674/)
- balloon rub.wav (#235535) by simosco (CC0 1.0): [link](https://freesound.org/s/235535/)
- Balloon-Strain-05.wav (#82167) by Gniffelbaf (CC0 1.0): [link](https://freesound.org/s/82167/)
- Balloon-Strain-01.wav (#82163) by Gniffelbaf (CC0 1.0): [link](https://freesound.org/s/82163/)
- Balloon-Strain-04.wav (#82166) by Gniffelbaf (CC0 1.0): [link](https://freesound.org/s/82166/)
- Balloon-Inflate-32-Strain.wav (#82161) by Gniffelbaf (CC0 1.0): [link](https://freesound.org/s/82161/)
- Balloon rubbing (#266979) by Huminaatio (CC0 1.0): [link](https://freesound.org/s/266979/)
- Balloon Pop.wav (#415125) by Laumark (CC0 1.0): [link](https://freesound.org/s/415125/)
- Balloon Pop / Christmas cracker / Confetti Cannon (#458398) by Breviceps (CC0 1.0): [link](https://freesound.org/s/458398/)
- Balloon-Burst-05.wav (#82119) by Gniffelbaf (CC0 1.0): [link](https://freesound.org/s/82119/)
- Balloon-Burst.wav (#82121) by Gniffelbaf (CC0 1.0): [link](https://freesound.org/s/82121/)
- 192kHz Slowed Balloon Pop (#800740) by modusmogulus (CC0 1.0): [link](https://freesound.org/s/800740/)
- Rubber Band (#241869) by IndigoRay (CC0 1.0): [link](https://freesound.org/s/241869/)
- Balloon Ploink 1 (#329943) by Terry93D (CC0 1.0): [link](https://freesound.org/s/329943/)
- Band Click.wav (#555743) by MGA95 (CC0 1.0): [link](https://freesound.org/s/555743/)
- balloon deflate (#326756) by hareball101 (CC0 1.0): [link](https://freesound.org/s/326756/)
- Balloon-Deflate-03.wav (#82124) by Gniffelbaf (CC0 1.0): [link](https://freesound.org/s/82124/)
- Party horn.wav (#170583) by audiosmedia (CC0 1.0): [link](https://freesound.org/s/170583/)
- SadPartyBlower.wav (#140095) by dmjames (CC0 1.0): [link](https://freesound.org/s/140095/)
- partypopper.flac (#26349) by Streety (CC0 1.0): [link](https://freesound.org/s/26349/)
- Confetti Rustle.wav (#416453) by KalhanRaina (CC0 1.0): [link](https://freesound.org/s/416453/)
- Heartbeat (Dumpf-Dumpf) (#540985) by magnuswaker (CC0 1.0): [link](https://freesound.org/s/540985/)
- Heartbeat V2.wav (#390429) by morganpurkis (CC0 1.0): [link](https://freesound.org/s/390429/)
- Cheer 2.wav (#333404) by jayfrosting (CC0 1.0): [link](https://freesound.org/s/333404/)
- Crowd.Yay.Applause.25ppl.Short.wav (#139972) by jessepash (CC0 1.0): [link](https://freesound.org/s/139972/)
- Whoosh stereo light (transition) (#701104) by xkeril (CC0 1.0): [link](https://freesound.org/s/701104/)
- Woosh (#683096) by florianreichelt (CC0 1.0): [link](https://freesound.org/s/683096/)
- Casino Audio by Kenney (kenney.nl) (CC0 1.0): [link](https://kenney.nl/assets/casino-audio)
- Interface Sounds by Kenney (kenney.nl) (CC0 1.0): [link](https://kenney.nl/assets/interface-sounds)
- RPG Audio by Kenney (kenney.nl) (CC0 1.0): [link](https://kenney.nl/assets/rpg-audio)
- Impact Sounds by Kenney (kenney.nl) (CC0 1.0): [link](https://kenney.nl/assets/impact-sounds)
- Music Jingles by Kenney (kenney.nl) (CC0 1.0): [link](https://kenney.nl/assets/music-jingles)
- Children's March Theme by CleytonKauffman (CC0 1.0): [link](https://opengameart.org/content/childrens-march-theme)
- Party and Gameover loop (happy) by gilzoide (CC0 1.0): [link](https://opengameart.org/content/party-and-gameover-loop)
- Party and Gameover loop (sad) by gilzoide (CC0 1.0): [link](https://opengameart.org/content/party-and-gameover-loop)
- Cozy Puzzle Title by MintoDog (CC0 1.0): [link](https://opengameart.org/content/cozy-puzzle-title)
- Comic Game Loop - Mischief by Kevin MacLeod (FreePD, public domain) (CC0 1.0): [link](https://web.archive.org/web/2025/https://freepd.com/comedy.php)

## Licence

Game code and design: all rights reserved by the authors. Third-party assets keep the licences listed above.
