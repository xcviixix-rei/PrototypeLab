# NNN · TITLE

**Status:** exploring · **Author:** YOUR NAME · **Started:** YYYY-MM-DD

## Question

What are we trying to find out? One or two sentences.
A prototype without a question is hard to call "done".

## What it does

- Bullet the interactions someone can try.

## Saving

Progress auto-saves in this browser (`localStorage` key `prototype-lab:NNN-short-name:save-v1`), so a
reload or a closed tab picks up where the player left off. Nothing leaves the device. Use the
`save` helper in `main.js`: put everything needed to resume in `state`, call `autosave()` after each
meaningful step, and `newRun()` to start over. Bump `SAVE_VERSION` when the shape of `state` changes (the key name stays the same).
Saving is off in `?capture` mode.

The ⚙ button in the lab bar opens **Settings**. Its **Delete save** button asks first, then removes
every key this prototype stored (`prototype-lab:NNN-short-name:*`) and restarts fresh. Add the
prototype's own options (sound, speed) to the same dialog.

## Thumbnail

`node tools/capture-thumbnail.mjs NNN-short-name` (or open the page with `?capture`), then add
`thumbnail: "thumbnail.webp"` to the registry entry. Set up the shot in `window.labCapture.prepare()` in `main.js`.

## How to run

Open `index.html` in a browser, or visit it from the lab home page.
<!-- If it needs a local server or a build step, say exactly how here. -->

## Findings

- What did we learn? Update this as you go — it's the most useful part for the team.

## Next steps

- Keep / kill / fold into something else?
