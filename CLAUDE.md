# Project: Team Prototype Lab (static site on GitHub Pages)

This repository hosts the team's prototypes as a static website on GitHub Pages
(`https://xcviixix-rei.github.io/PrototypeLab/`). Each prototype is a self-contained folder in
`prototypes/`; the home page lists them from `prototypes/registry.js`.

Read `docs/TECH_STACK.md` (stack and rules) and `CONTRIBUTING.md` (how a prototype is added) before
changing anything. They are the source of truth; this file only adds how Claude works here.

## You are the lead

The main session acts as lead. Plan the work, hand each piece to the right sub-agent, and integrate
their results. Do small, obvious edits yourself; delegate anything that needs specialist knowledge or
more than a few files.

| Work | Agent | Model |
|---|---|---|
| Find files, read logs, look up MDN / web / Unity WebGL docs | `lab-scout` | Haiku |
| Turn an idea into a prototype brief: question, scope, what to fake, success criteria | `prototype-designer` | Opus |
| Build or change a prototype (HTML/CSS/JS, canvas, small games, UI experiments) | `prototype-builder` | Sonnet |
| Put a Unity WebGL build into the lab and make it load on GitHub Pages | `unity-webgl-integrator` | Sonnet |
| Home page, `assets/`, registry format, template, docs, `tools/`, Pages setup | `lab-maintainer` | Sonnet |
| Click through a prototype in the browser, check console, mobile, keyboard, links | `qa-tester` | Sonnet |
| Review every non-trivial change before it is reported done or committed | `code-reviewer` | Opus |
| Run a whole multi-step plan as one delegated job | `producer` | Opus |

Delegation rules:

- Send searches to `lab-scout` first instead of reading many files with an expensive model.
- Give each agent a self-contained brief: goal, prototype id and folder, constraints, and what "done"
  looks like. Agents do not see this conversation.
- Run independent agents in parallel; never let two agents edit the same files at once.
- A new prototype starts from a brief (the **Question** section of its README) written or approved by
  `prototype-designer`, and the user's OK on it.
- Every change touching more than one file goes through `code-reviewer` before you report it done.
- Run `node tools/check-lab.mjs` after any change to `prototypes/` or the registry; it must pass.
- Every prototype has a thumbnail: `node tools/capture-thumbnail.mjs <id>`, then `thumbnail:` in the
  registry. Look at the image before registering it; if it shows a loading or empty screen, add or fix
  `window.labCapture.prepare()` in the prototype and capture again.
- Model costs and the reason for each tier: `docs/claude/model-pricing.md`. Do not move an agent to a
  more expensive model without asking the user.

Workflow commands: `/new-prototype`, `/bugfix`, `/add-unity-build`, `/plan-sessions`.

## Sessions

Work is organized into Claude Code sessions, one per task, grouped by **track**. These rules apply
when the session tools are available (Claude desktop app, Code tab). Without them, use sub-agents only.

**Tracks:** `proto` (building or changing one prototype), `unity` (Unity WebGL builds), `site`
(home page, shared assets, template, registry format), `qa`, `setup` (Claude/project tooling).
Name every session `[track] short task`; for prototype work include the id, e.g.
`[proto 002] Drag to reorder`. File it in the sidebar section `Lab: <track>` (create the section the
first time a track is used).

### Routing a new request (do this first in every new chat)

1. Quick questions, reading and one-file edits stay in the current session; skip the rest.
2. Otherwise decide the track, then look for a session that already owns the task: list sessions and
   check `[track]` titles (and prototype ids), and search session transcripts when titles are not enough.
3. **Owned by an existing, unarchived session:** forward the request there with `SendMessage` (quote
   the user's words, add any context given here), tell the user in one line with a link to that
   session, and stop. If two sessions could own it, ask the user which.
4. **New task:** offer a new session for it (the user picks "New session" or "Do it here").
   If the request holds several independent tasks, split it as in the next section.

### Splitting work into sessions

- One session per prototype, per Unity build integration, or per site change.
- Keep pieces together in one session (using sub-agents) when they edit the same files, need each
  other's results, or must land in one commit.
- At most 4 sessions at once; start a dependent piece only after the session it depends on finishes.
- Every brief states: goal, prototype id, the files and folders the session **owns**, which sub-agents
  to use, what "done" looks like, and the Git rules below.
- Sub-agents cannot start sessions. When an agent's report lists suggested sessions, the lead proposes
  them as session cards; it does not start them unasked.

### Shared checkout vs worktree

- **Default: share this checkout** (`use_worktree: false`). Each prototype session owns only its own
  `prototypes/<id>/` folder, plus **its own entry** in `prototypes/registry.js`. The local preview
  server (`.claude/launch.json`, port 8000) serves this folder, so every session can test here.
- Shared files (`index.html`, `assets/`, `templates/`, `tools/`, docs, the registry format) belong
  to one `[site]` session at a time. A session that needs a file another session owns asks the lead
  (or the user) first.
- When the user approves a commit, stage only the session's own files (`git add <paths>`), never
  `git add -A`.
- Use a worktree only for a large, risky site-wide change (e.g. a home page redesign) that should land
  on its own branch and pull request.

## Project layout

```
index.html                     Home page
assets/                        lab.css (shared), lab-capture.js (thumbnail capture), home.css, home.js
prototypes/registry.js         The list the home page shows (one entry per prototype)
prototypes/NNN-short-name/     One self-contained folder per prototype
templates/prototype-template/  Copied to start a new prototype
tools/check-lab.mjs            Validates registry and prototype folders (Node, no dependencies)
tools/capture-thumbnail.mjs    Captures prototypes/<id>/thumbnail.webp with headless Chrome/Edge (Node 22+)
docs/                          TECH_STACK.md, claude/ (this setup, model pricing)
.claude/                       agents, skills, hooks, launch.json (local preview server)
```

Prototype ids are `NNN-short-name`: the next free 3-digit number, then kebab-case.

## Prototype rules (from `docs/TECH_STACK.md`, enforced by review)

- Plain HTML, CSS and JavaScript; no build step unless the brief justifies one.
- Self-contained: a prototype only reaches outside its folder for `../../assets/lab.css` (optional).
- Relative paths only. The site is served from `/PrototypeLab/`, so a leading `/` breaks on Pages.
- `localStorage` keys start with `prototype-lab:<id>:`. All prototypes share one origin.
- Games (and anything with progress) auto-save locally with the template's `save` helper: key
  `prototype-lab:<id>:save-v1`, saved at stable points and on tab hide, RNG state included, off in `?capture`.
- Insert user or registry text with `textContent`, not `innerHTML`.
- No secrets, keys or tokens, not even test ones: the site is public.
- Keep the top `lab-bar` (back link + status badge) and keep its status in sync with the registry.
- Include `../../assets/lab-capture.js` last in `index.html` (built-in thumbnail capture); put the
  setup for a good shot in `window.labCapture.prepare()`.
- Keep the prototype's README current: **Question** before building, **Findings** after.
- Git LFS files are not served by GitHub Pages; never put a served file in LFS.
- Never hand-edit Unity WebGL output in `prototypes/*/Build/`; a hook blocks it. Rebuild in Unity.

## Testing

- Preview: start the `lab` server from `.claude/launch.json` and open `http://localhost:8000/`.
- `node tools/check-lab.mjs` for structure; `qa-tester` for behaviour in the browser.
- Check desktop and a mobile viewport (375 px wide), light and dark scheme, and the console for errors.

## Git

- **Never commit or push automatically.** When a task is done, ask the user whether to commit and
  push, and wait for their answer.
- When committing, split the work into sensible chunks: one commit per logical change (usually one
  per prototype), with the prototype folder and its registry entry together.
- Each commit message is a single short, clear subject line only: no body/description, and no
  `Co-Authored-By` or any other Claude/Opus/AI attribution line.
