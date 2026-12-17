# Third-party assets

Every file not made for this project. Since GDD v1.2 the board, scenery, pier, boat, people and the UI frames and buttons come from the **Ninja Adventure** asset pack (CC0); fish, effects, the rod and small props are still drawn in code (`src/r2d/`). The old 3D renderer and its Poly Pizza / Blender models were removed in v1.0. None of the shipped files is personal-use-only.

The full pack zip (`Ninja Adventure - Asset Pack.zip`, 90 MB, downloaded by the user from the itch.io page on 2026-12-15) and the author's GitHub project zip (`NinjaAdventure-main.zip`, from https://github.com/pixel-boy/NinjaAdventure) are kept unshipped in `assets/incoming/ninja-adventure/`, with the extracted images in `pack/` and the licence in `pack/LICENSE.txt`.

## Fonts

| File | Source | Author | Licence | Personal-use only |
|---|---|---|---|---|
| public/fonts/PixelifySans-wght.ttf | https://github.com/google/fonts/tree/main/ofl/pixelifysans | The Pixelify Sans Project Authors (https://github.com/eifetx/Pixelify-Sans) | SIL Open Font License 1.1 (licence text in public/fonts/PixelifySans-OFL.txt) | no |
| public/fonts/NinjaAdventure-Normal.ttf (numbers and B, C, G, Z) | https://pixel-boy.itch.io/ninja-adventure-asset-pack, Ui/Font/NormalFont.ttf | Pixel-boy and AAA | CC0 1.0 | no |

## Ninja Adventure asset pack

Source: https://pixel-boy.itch.io/ninja-adventure-asset-pack. Authors: Pixel-boy (https://pixel-boy.itch.io/) and AAA (https://www.instagram.com/challenger.aaa/). Licence: CC0 1.0 (attribution not required; credited in-game anyway). Personal-use only: no.

| File | Pack file |
|---|---|
| public/art/na/water.png | Backgrounds/Tilesets/TilesetWater.png (pond and river shores, open water, lily pad, pier planks) |
| public/art/na/nature.png | Backgrounds/Tilesets/TilesetNature.png (trees, bushes, flowers, reeds, rocks) |
| public/art/na/floor.png | Backgrounds/Tilesets/TilesetFloor.png (grass) |
| public/art/na/boat.png | Backgrounds/Vehicles/Boat.png |
| public/art/na/desert.png | Backgrounds/Tilesets/TilesetDesert.png (palms, beach stall, chest for the Sea) |
| public/art/na/camp.png | Backgrounds/Tilesets/tileset_camp.png (tent, barrel, lamp post for the Deep Sea) |
| public/art/na/relief.png | Backgrounds/Tilesets/TilesetRelief.png (the River's cliff) |
| public/art/na/house.png | Backgrounds/Tilesets/TilesetHouse.png (mill house and red gate for the River) |
| public/art/na/falls_top.png, falls_middle.png, falls_bottom.png | Backgrounds/Animated/Waterfall/TopSheet16x16.png, MiddleSheet16x16.png, BottomSheet16x16.png |
| public/art/na/temple.png | Backgrounds/Tilesets/TilesetTemple.png (columns, statues, pavers for the Abyss) |
| public/art/na/ripples.png, ripples_purple.png | Backgrounds/Animated/Water Ripples/SpriteSheet16x16.png, SpriteSheetPurple.png |
| public/art/na/plant.png, flower.png | Backgrounds/Animated/Plant/SpriteSheet16x16.png, Flower/SpriteSheet16x16.png |
| public/art/na/shadow.png | Actor/Character/Shadow.png |
| public/art/na/char_OldMan3.png | Actor/Character/OldMan3/SpriteSheet.png (the angler) |
| public/art/na/char_Boy.png, char_Hunter.png, char_Eskimo.png | Actor/Character/Boy, Hunter, Eskimo SpriteSheet.png (the nephew, the old salt, the diver) |
| public/art/na/ui/*.png (button, tab, check box, radio, slider, arrow and nine-patch frames) | Ui/Theme/Theme Wood/*.png (the whole Wood UI theme) |
| public/art/na/ui/panel_Theme*.png | Ui/Theme/Wip/Theme*/nine_path_panel.png (alternative frames, renamed by folder) |
| public/art/na/ui/DialogueBoxSimple.png, DialogInfo.png, ChoiceBox.png | Ui/Dialog/ (same names) |
| public/art/na/ui/arrow_down.png | Ui/Arrow.png |
| public/art/na/tree/*.png (Tide Tree skill icons, one per skill), under Items/ | blessing Magic/WaterCanon; steady Action/Punch; eagle Symbol/Vision; quickwrist Action/Interact; noflinch Equipment/Armor/ArmorIron; hotstreak Object/ScrollFire; doublehook Food/Fish; fever Magic/Explosion; chain WeaponCharacter/Ninjaku/Sprite; haggler Treasure/GoldCoin; headstart Object/MoneyBag; bulkdeals Object/Paper; secondrod WeaponCharacter/Fishing Rod/Sprite; skippond Resource/feather; sealegs Equipment/Shoes/BootsLeather; pawnshop Object/CrateEmpty; lucky Other/Clover; almanacmem Object/Book; sharpeye Equipment/Accessories/Glasses; biggame Food/Octopus; secondopinion Object/Dice 6; goldentouch Resource/BarGold; cursedaffinity Object/Skull; collector Object/Scroll; earlyhire Equipment/Hat/HeadbandRed; trained Equipment/Hand/GlovesLeather; netmemory Magic/AlchemyCircle; tank Potion/WaterPot; keptfish Potion/Heart; nightshift Other/Moon; drone Projectile/Shuriken; divingbell Equipment/Helmet/HelmetRoundCopper; pressurehull Resource/BarIron; leviathan WeaponCharacter/Fork/Sprite; longarm WeaponCharacter/Lance/Sprite; irongrip Equipment/Hand/GauntletKnightIron; showtime Treasure/GoldCup; momentum Object/Hourglass; secondwind Equipment/Shoes/BootsWinged; feverpitch Object/ScrollThunder; regulars Other/Letter; sponsor Other/Stamp; beachcomber Treasure/BigTreasureChest; gourmet Food/Sushi; pearleye Equipment/Ring/RingPearlGold; strangewaters Object/Gourd; heavyweights Food/Beaf; stormchaser Object/ScrollIce; patience Equipment/Hat/HatDouli; overtime Equipment/Tool/Hammer; luckyhats Equipment/Hat/HatTopDark; quicknet Equipment/Shoes/ShoesNinjaBlue; glasspolish Object/Mirror; nighteyes Symbol/Sun; echo Symbol/Note; calmnerves Food/TeaLeaf; mawcall Object/PanFlute; tidemastery Resource/GemPurple |

## Made for this project

| File | Made with | Notes |
|---|---|---|
| src/r2d/fishart.ts | Code (own work) | Every fish, octopus, squid, jelly, turtle, manta and junk sprite, hand-pixelled from per-species descriptions; 4-frame (fish) or 2-frame animations |
| src/r2d/sprites.ts | Code (own work) | Bobber, gull, holder, bucket, crate, tank, lantern, buoys and other small props |
| src/r2d/board.ts | Code (own work) | Lays the zone boards from the pack's tiles (shore tiles chosen by marching squares), scatters its scenery, outlines the pier and tints the water per zone |

## Code libraries

| Library | Used for | Author | Licence |
|---|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) 0.187 | All the 3D art styles (Pixel diorama, Low-poly 3D, Claymation, Cartoon sea, Retro 3D, Felt and wool, Toy bricks) (`assets/world3d.js`) | three.js authors | MIT |
