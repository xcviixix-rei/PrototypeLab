# Claude Code setup for the Prototype Lab

This repo comes with a team of Claude Code sub-agents, workflow commands and safety hooks for
building prototypes. It follows the same pattern as the team's Unity game setup
(`Claude-PC-Skills`), adapted to a static web site on GitHub Pages.

## What's here

| Path | Purpose |
|---|---|
| `CLAUDE.md` | Project rules and the delegation table; loaded by every session |
| `.claude/agents/` | 7 sub-agents (see below) |
| `.claude/skills/` | Workflow commands `/new-prototype`, `/bugfix`, `/add-unity-build`, `/plan-sessions` |
| `.claude/hooks/` + `.claude/settings.json` | Safety hooks (see below) |
| `.claude/launch.json` | The `lab` local preview server (`python -m http.server 8000`) |
| `tools/check-lab.mjs` | Structural checker for the registry and prototype folders |
| `tools/capture-thumbnail.mjs` + `assets/lab-capture.js` | Built-in card thumbnails (headless, or `?capture` in a browser) |
| `docs/claude/model-pricing.md` | Claude token prices and the model tier per agent |

## Agents

| Agent | Model | Effort | Role |
|---|---|---|---|
| `prototype-builder` | Sonnet 5.5 | medium | Builds and changes prototypes (HTML/CSS/JS) |
| `unity-webgl-integrator` | Sonnet 5.5 | medium | Brings Unity WebGL builds into the lab |
| `lab-maintainer` | Sonnet 5.5 | medium | Home page, shared styles, template, registry format, docs, tools |
| `lab-scout` | Haiku 5.5 | low | Cheap web research and broad searches |
| `prototype-designer` | Opus 5.5 | medium | Only on request: a designer-written brief, or findings when closing a prototype |
| `qa-tester` | Sonnet 5.5 | medium | Only on request: clicks through a prototype in the browser; reports only |
| `code-reviewer` | Opus 5.5 | high | Only on request: read-only review of the diff |

Model and effort are set in each agent's frontmatter (`model:` and `effort:`). The reasons are in
`docs/claude/model-pricing.md`.

The workflow is deliberately lean, because prototypes are throwaway: the main session is the lead,
writes briefs and does lookups itself, and hands each build to a single agent. QA and code review
are not part of the default flow; ask for them when a prototype needs them. Specialists cannot start
other agents (`disallowedTools: Agent`, or a `tools:` list without `Agent`), so costs stay predictable.

## Hooks

| Hook | Does |
|---|---|
| `protect-paths.mjs` (Edit/Write) | Blocks edits in `.git/`, `node_modules/` and Unity WebGL output `prototypes/<id>/Build/` |
| `guard-shell-ops.mjs` (Bash/PowerShell) | Denies force pushes; asks before `git add -A` / `git add .`; asks before shell deletes or moves under `prototypes/`, `templates/`, `assets/` |

Both need **Node.js 18+** on the machine running Claude Code.

## One-time setup

1. Install **Node.js 18+** (for the hooks and `tools/check-lab.mjs`) and **Python 3** (for the local
   preview server). Neither is needed to build or view prototypes.
2. Turn on GitHub Pages: **Settings → Pages → Deploy from a branch → `main` / `(root)`**.
3. Open this folder in Claude Code (desktop app Code tab, or `claude` in a terminal here).

## Daily use

- `/new-prototype can people reorder a long list by dragging on a phone?` takes an idea through brief
  (you approve it), build and registry entry.
- `/add-unity-build D:/Builds/JumpTest jump-feel` brings a Unity WebGL build in and tells you which
  Unity settings to change if it won't load on Pages.
- `/bugfix 001 reset button doesn't clear after reload` finds the cause, makes the smallest fix, re-checks.
- `/plan-sessions three onboarding prototypes plus tag filters on the home page` splits big goals
  into sessions.
- Or just ask; the main session delegates using the table in `CLAUDE.md`.
- Want a second look? Ask for a QA pass (`qa-tester`) or a review (`code-reviewer`) explicitly.
- `node tools/check-lab.mjs` any time to check structure (also run by the agents).
- `node tools/capture-thumbnail.mjs <id>` to (re)capture a card thumbnail; or open a prototype with
  `?capture` and press **Capture**.

## Sessions

In the Claude desktop app, work is organized into one session per task, grouped by track
(`proto`, `unity`, `site`, `qa`, `setup`). The full rules are in the **Sessions** section of `CLAUDE.md`.

- Sessions are named `[track] task` (prototype work includes its id: `[proto 002] Drag to reorder`)
  and filed under sidebar sections named `Lab: <track>`.
- **New chat, existing task:** when your request continues earlier work, the session checks your other
  sessions' titles. If one already owns the task, it forwards your message there and links it.
- **New chat, new task:** it offers a new session as a card. You choose "New session" or "Do it here".
- **Big request:** independent pieces are proposed as separate sessions. Nothing starts without your OK.
- Sessions share this folder by default. Each prototype session owns its own `prototypes/<id>/` folder
  and its own registry entry, and stages only those files when you approve a commit.
- Sub-agents never start sessions. They list suggested sessions in their reports, and the main
  session proposes them to you.

## Git

Claude never commits or pushes on its own; it asks when a task is done. Commits are one per logical
change (usually one per prototype), with a single-line message and no AI attribution line.
