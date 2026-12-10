---
name: plan-sessions
description: Split a large goal (several prototypes, a site change, a batch of Unity builds) into Claude Code sessions by track, then start the ones the user approves.
argument-hint: <goal, e.g. "three onboarding prototypes plus a tag filter on the home page">
disable-model-invocation: true
---

Split this goal into sessions: **$ARGUMENTS**

Follow the **Sessions** rules in `CLAUDE.md` (tracks, naming, shared checkout, file ownership).

1. **Map.** Ask `lab-scout` which existing prototypes, registry entries and shared files relate to
   each part of the goal, and the next free prototype numbers. Check existing sessions too, so you do
   not create a duplicate for work a session already owns.
2. **Split.** One session per prototype, per Unity build, per site change. Merge pieces that edit the
   same files or must land together. Order pieces by dependency (a `[site]` change that prototypes
   rely on goes first). Reserve a distinct prototype id for each new prototype now, so sessions
   never pick the same number.
3. **Show the plan** to the user as a table and wait for their OK:

   | # | Session title | Track | Owns (files/folders) | Depends on | Agents | Model |
   |---|---|---|---|---|---|---|

   Mark which sessions can start now and which wait for another to finish. Mention existing sessions
   that will receive part of the work instead of a new session.
4. **Start** the sessions the user approved that have no unfinished dependency, at most 4 at once,
   each with a full brief: goal, prototype id, owned files (its `prototypes/<id>/` folder and its own
   registry entry), agents to use, done criteria, and the Git rules from `CLAUDE.md`. Forward pieces
   owned by existing sessions with `SendMessage`. File each new session in the sidebar section
   `Lab: <track>`.
5. **Track.** When a session finishes, check its result (`node tools/check-lab.mjs`, the prototype
   loads), then start the sessions that were waiting on it. Report progress to the user in one or
   two lines per session, with links.

Do not commit, push or merge any session's work; each session asks the user itself.
