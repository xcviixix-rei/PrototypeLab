# Adding a prototype

Read [`docs/TECH_STACK.md`](docs/TECH_STACK.md) once; it's short. Then:

## 1. Pick an id

`NNN-short-name` — the next free 3-digit number, then a kebab-case name.
Example: `002-drag-to-reorder`. Check `prototypes/` for the highest number in use.

## 2. Copy the template

From the repo root:

```powershell
Copy-Item -Recurse templates/prototype-template prototypes/002-drag-to-reorder
```

or on macOS / Linux:

```bash
cp -r templates/prototype-template prototypes/002-drag-to-reorder
```

Then replace the placeholders in the new folder: `NNN`, `TITLE`, `NNN-short-name`,
`YOUR NAME`, `YYYY-MM-DD`. Search the folder for them so you don't miss one.

## 3. Build it

Work only inside your folder. Open its `index.html` in a browser to try it.
Fill in the **Question** section of its `README.md` before you go far — it keeps the prototype focused.

## 4. Register it

Add an entry to [`prototypes/registry.js`](prototypes/registry.js):

```js
{
  id: "002-drag-to-reorder",
  title: "Drag to Reorder",
  description: "Can people reorder a long list by dragging on a phone?",
  status: "exploring",
  tags: ["mobile", "list"],
  author: "Your Name",
  created: "2026-12-11",
},
```

### Thumbnail

Every prototype gets a 16:9 thumbnail for its card. The template already includes the capture script
(`../../assets/lab-capture.js`). Either:

- run `node tools/capture-thumbnail.mjs 002-drag-to-reorder` (Node 22+ and Chrome or Edge installed), or
- open the prototype with `?capture` at the end of its address, press **Capture**, and save
  `thumbnail.webp` into the prototype folder.

To capture a better moment than the first screen, fill in `window.labCapture.prepare()` in `main.js`
(start the level, open the interesting panel). Then add `thumbnail: "thumbnail.webp"` to the entry.

Open the home page (`index.html` at the repo root) and check that your card shows up and opens.

If you have Node.js 18+, run the checker from the repo root; it must report 0 errors:

```powershell
node tools/check-lab.mjs
```

Using Claude Code? `/new-prototype <idea>` does steps 1–4 for you; see
[docs/claude/README.md](docs/claude/README.md).

## 5. Open a pull request

Branch, commit, push, open a PR. Once it's merged to `main`, GitHub Pages publishes it within a minute or two.

## Status lifecycle

| Status | Meaning |
|---|---|
| `exploring` | Early. Rough, may break. |
| `testing` | Ready for teammates to try and give feedback. |
| `done` | Question answered. Findings written in the README. |
| `archived` | Abandoned or superseded. Kept for reference. |

Keep the status in `registry.js` and the badge in the prototype's top bar in sync.

## Checklist before merging

- [ ] Everything the prototype needs is inside its own folder
- [ ] All links and asset paths are relative (no leading `/`)
- [ ] `localStorage` keys use the `prototype-lab:<id>:` prefix
- [ ] Progress auto-saves locally and a reload resumes it (games and anything with state to lose)
- [ ] No secrets, keys or tokens committed
- [ ] Entry added to `prototypes/registry.js`, with a thumbnail
- [ ] README has the question filled in
- [ ] Opens and works from the home page
- [ ] `node tools/check-lab.mjs` reports 0 errors
