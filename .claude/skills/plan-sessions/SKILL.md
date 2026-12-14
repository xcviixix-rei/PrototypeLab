---
name: plan-sessions
description: Split a large goal (several prototypes, a site change, a batch of Unity builds) into Claude Code sessions by track, then start the ones the user approves.
argument-hint: <goal, e.g. "three onboarding prototypes plus a tag filter on the home page">
disable-model-invocation: true
---

Split this goal into sessions: **$ARGUMENTS**

Follow the **Sessions** rules in `CLAUDE.md`.

1. **Map** (yourself, no agent): `ls prototypes/`, the registry, and `list_sessions` titles, so you
   know the next free numbers and do not duplicate work a session already owns.
2. **Split.** One session per prototype, per Unity build, per site change. Merge pieces that edit the
   same files or must land together. A `[site]` change that prototypes rely on goes first. Reserve a
   distinct prototype id for each new prototype now.
3. **Show the plan** as a table and wait for the user's OK:

   | # | Session title | Track | Owns (files/folders) | Depends on | Agent |
   |---|---|---|---|---|---|

   Mark which sessions can start now, and which pieces go to existing sessions instead.
4. **Start** the approved sessions with no unfinished dependency, at most 4 at once. Each brief
   states: goal, prototype id, owned files (its `prototypes/<id>/` folder and its own registry entry),
   the agent to use, done criteria, "lean path: no QA or review unless the user asks", and the Git
   rules from `CLAUDE.md`. Forward pieces owned by existing sessions with `SendMessage`. File each
   new session in the sidebar section `Lab: <track>`.
5. **Track.** When a session finishes, check `node tools/check-lab.mjs`, then start the sessions that
   were waiting on it. Report progress in one line per session, with links.

Do not commit, push or merge any session's work; each session asks the user itself.
