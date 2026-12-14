# Project: Team Prototype Lab (static site on GitHub Pages)

This repository hosts the team's prototypes as a static website on GitHub Pages
(`https://xcviixix-rei.github.io/PrototypeLab/`). Each prototype is a self-contained folder in
`prototypes/`; the home page lists them from `prototypes/registry.js`.

The rules a prototype needs are below. `docs/TECH_STACK.md` and `CONTRIBUTING.md` hold the full
version; read them only when changing site-wide rules, the template or `tools/`.

## Keep it cheap

Prototypes are throwaway experiments, so the workflow is lean: token cost matters more than polish.

- Do lookups yourself (`ls prototypes/`, `grep`, the registry); that is cheaper than starting an agent.
- One building agent per task. Point it at the brief's file instead of pasting the brief.
- No QA pass and no code review unless the user asks for one.
- No screenshots except the thumbnail check, unless something looks broken.
- Agents report in a few lines. Read their files only when the report raises a doubt.

## Agents

The main session is the lead: it talks to the user, writes briefs, registers prototypes and makes
small edits itself. It hands bigger pieces of work to one of these agents.

| Work | Agent | Model |
|---|---|---|
| Build or change a prototype (HTML/CSS/JS, canvas, small games) | `prototype-builder` | Sonnet |
| Put a Unity WebGL build into the lab and make it load on GitHub Pages | `unity-webgl-integrator` | Sonnet |
| Home page, `assets/`, registry format, template, docs, `tools/`, Pages setup | `lab-maintainer` | Sonnet |
| Web research (reference games, MDN, Unity docs) or a search across many files | `lab-scout` | Haiku |
| **Only when the user asks:** designer brief or findings, browser QA, code review | `prototype-designer`, `qa-tester`, `code-reviewer` | Opus, Sonnet, Opus |

- A new prototype starts from a brief the user has approved: the **Question** section of its README,
  or a `DESIGN.md` for games. The lead writes it.
- Give each agent a self-contained brief: goal, prototype id and folder, constraints, and what "done"
  looks like. Agents do not see this conversation.
- Never let two agents edit the same files at once.
- Run `node tools/check-lab.mjs` after any change to `prototypes/` or the registry; it must pass.
- Every prototype has a thumbnail: `node tools/capture-thumbnail.mjs <id>`, then `thumbnail:` in the
  registry. Look at the image before registering it; if it shows a loading or empty screen, fix
  `window.labCapture.prepare()` in the prototype and capture again.
- Model costs: `docs/claude/model-pricing.md`. Do not move an agent to a more expensive model without
  asking the user.

Workflow commands: `/new-prototype`, `/bugfix`, `/add-unity-build`, `/plan-sessions`.

## Sessions

These rules apply when the session tools are available (Claude desktop app, Code tab).

- **Tracks:** `proto`, `unity`, `site`, `qa`, `setup`. Name a session `[track] short task`, with the
  id for prototype work (`[proto 002] Drag to reorder`), and file it in the sidebar section
  `Lab: <track>` (create the section the first time a track is used).
- **Routing:** quick questions and small edits stay in the current session. When a request continues
  earlier work (names a prototype id or an existing prototype), check session titles with
  `list_sessions`; if a live session owns it, forward the request there with `SendMessage`, tell the
  user in one line with a link, and stop. For a new, separate task, offer a new session (the user
  picks "New session" or "Do it here").
- One session per prototype, Unity build or site change; at most 4 at once. For a large goal, use
  `/plan-sessions`.
- Sessions share this checkout. A prototype session owns its `prototypes/<id>/` folder and its own
  entry in `prototypes/registry.js`. Shared files (`index.html`, `assets/`, `templates/`, `tools/`,
  docs, the registry format) belong to one `[site]` session at a time. Use a worktree only for a
  large, risky site-wide change.
- Sub-agents cannot start sessions; the lead proposes the sessions they suggest.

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

## Prototype rules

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

- Preview: start the `lab` server from `.claude/launch.json` (`lab-py3` where only `python3` exists)
  and open `http://localhost:8000/`.
- `node tools/check-lab.mjs` for structure, plus one load of the page with a clean console. Full
  browser QA (viewports, schemes, keyboard) only when the user asks.

## Git

- **Never commit or push automatically.** When a task is done, ask the user whether to commit and
  push, and wait for their answer.
- Split the work into sensible commits: one per logical change (usually one per prototype), with the
  prototype folder and its registry entry together. Stage only the task's own files
  (`git add <paths>`), never `git add -A`.
- Each commit message is a single short, clear subject line only: no body/description, and no
  `Co-Authored-By` or any other Claude/Opus/AI attribution line.
