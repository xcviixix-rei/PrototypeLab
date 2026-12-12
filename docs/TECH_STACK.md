# Prototype Lab — Tech Stack

The lab is built to make starting a prototype take **minutes, not an afternoon**.
That drives every choice below: no install step, no build step, nothing to keep up to date.

## At a glance

| Layer | Choice | Why |
|---|---|---|
| Hosting | **GitHub Pages**, served from `main` (repo root) | Free, every merge is live, no server to run. |
| Language | **Plain HTML + CSS + JavaScript** (modern, ES2020+) | Runs in any browser as-is. Anyone can read and change it. |
| Build tools | **None** by default | Nothing to install, nothing to break. |
| Package manager | **None** by default | Libraries come from a CDN or are copied into the prototype folder. |
| Shared look | `assets/lab.css` | Colors, light/dark theme, buttons, top bar, status badges, opt-in Nat20 brand colors. |
| Prototype list | `prototypes/registry.js` | One entry per prototype; the home page reads it. |
| Thumbnails | `assets/lab-capture.js` + `tools/capture-thumbnail.mjs` | Every prototype can capture its own 16:9 card image (`?capture`, or headless Chrome/Edge). |
| Data | `localStorage`, with a per-prototype key prefix | Enough for prototypes; no backend needed. |
| Browsers | Latest Chrome, Edge, Firefox, Safari | Prototypes are not production; don't spend time on old browsers. |

## Folder layout

```
/
├── index.html                  Home page (lists all prototypes)
├── assets/
│   ├── lab.css                 Shared styles, usable by every prototype
│   ├── lab-capture.js          Built-in thumbnail capture, included by every prototype
│   ├── home.css, home.js       Home page only
│   ├── nat20-d20.svg           Nat20 studio logo and favicon
├── prototypes/
│   ├── registry.js             The list the home page shows
│   └── 001-one-more-pump/      One folder per prototype, self-contained
├── templates/
│   └── prototype-template/     Copy this to start a new prototype
├── tools/check-lab.mjs         Structural checker (Node 18+, no dependencies)
├── tools/capture-thumbnail.mjs Headless thumbnail capture (Node 22+, Chrome or Edge)
├── .claude/                    Claude Code agents, commands, hooks
├── docs/TECH_STACK.md          This file
├── docs/claude/                Claude Code setup and model pricing
└── CONTRIBUTING.md             How to add a prototype
```

## Rules every prototype follows

1. **Self-contained.** Everything a prototype needs lives in its own folder. The only thing it may
   reach outside its folder for is `../../assets/lab.css` (and that's optional).
2. **Relative links only.** The site lives at `https://<user>.github.io/PrototypeLab/`, not at the
   domain root, so a link like `/assets/lab.css` breaks. Use `../../assets/lab.css`.
3. **Prefix your storage keys.** All prototypes share one origin, so they share `localStorage`.
   Use `prototype-lab:<id>:<key>` (the template already sets this up).
   Games and anything with progress **auto-save locally**: one `prototype-lab:<id>:save-v1` key
   holding `{ v, savedAt, state }`, written at stable points and when the tab is hidden, never in
   `?capture` mode. Save the random generator's state with it, so a reload can't reroll an outcome.
   The template's `save` helper in `main.js` does this.
4. **No secrets.** The site is public. Never commit API keys, tokens or passwords — not even "test" ones.
5. **Keep it small.** A GitHub file can't exceed 100 MB, and the whole Pages site should stay well
   under 1 GB. Compress images and video; don't commit raw assets you don't serve.
6. **No Git LFS for served files.** GitHub Pages serves LFS pointer files, not their content.

`node tools/check-lab.mjs` checks the rules a script can see (registry entries, folders, absolute
paths, storage prefixes, leftover template placeholders, file sizes).

## When plain JS isn't enough

Move up only as far as you need to, in this order:

### 1. A library from a CDN (no build)

Use an ES module with a **pinned version**:

```html
<script type="module">
  import confetti from "https://esm.sh/canvas-confetti@1.9.3";
  confetti();
</script>
```

ES modules (`type="module"`) don't load from `file://`, so preview with a local server (below).
If the prototype must work offline, download the library file into the prototype folder instead.

### 2. A framework with a build step (React, Vue, Svelte, Three.js app, …)

Allowed when the prototype genuinely needs it. Inside the prototype folder:

```
prototypes/NNN-name/
├── src/ …                 Source (package.json, vite.config.js, etc.)
├── index.html             The BUILT page, committed
└── assets/ …              The BUILT files, committed
```

- Use [Vite](https://vite.dev) and set `base: "./"` in `vite.config.js` so built paths are relative.
- Build locally, then commit the output so GitHub Pages can serve it without running a build.
- `node_modules/` is already in `.gitignore`; never commit it.
- Say in the prototype's README how to rebuild it.

### 3. A Unity WebGL build

Unity prototypes can live here too — commit the **WebGL build output only**, never the Unity
project itself (keep that in its own repo).

1. In Unity: **File → Build Settings → WebGL**.
2. **Player Settings → Publishing Settings**: set **Compression Format** to **Disabled**,
   or keep Gzip/Brotli and tick **Decompression Fallback**. GitHub Pages can't send the
   headers that compressed Unity builds need, so without one of these the build won't load.
3. Build into `prototypes/NNN-name/`, so its `index.html` sits at the top of the folder.
4. Add the lab's back link and `<script src="../../assets/lab-capture.js"></script>` to the generated
   `index.html`, then capture a thumbnail.
5. Mind the size limits above; strip unused assets and use texture compression.

## Previewing locally

Most prototypes work by double-clicking `index.html`. For anything using ES modules, `fetch()`,
or a Unity build, run a local server from the repo root and open <http://localhost:8000>:

```powershell
python -m http.server 8000
```

or, with Node installed:

```powershell
npx serve -l 8000
```

## Deployment

GitHub Pages publishes `main` automatically. One-time setup (repo admin):
**Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)`**.

The empty `.nojekyll` file in the repo root tells Pages to serve files as-is
(no Jekyll processing, so folders starting with `_` work too).
