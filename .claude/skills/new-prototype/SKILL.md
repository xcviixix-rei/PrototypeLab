---
name: new-prototype
description: Take a prototype idea from brief to a working, reviewed prototype on the lab home page, by routing work through the specialist agents.
argument-hint: <idea, e.g. "can people reorder a long list by dragging on a phone?">
disable-model-invocation: true
---

Build a prototype for this idea: **$ARGUMENTS**

Follow these steps in order, delegating as described in `CLAUDE.md`.

1. **Scout.** Ask `lab-scout` for existing prototypes that touch the same idea (titles, tags,
   findings) and the next free prototype number. If one already answers the question, tell the user
   and ask before building another.
2. **Brief.** Have `prototype-designer` write the brief (question, what it does, what we fake, success
   criteria, out of scope, stack) and propose the id and registry entry. Show the user the question,
   success criteria and out-of-scope list, and wait for their OK before any code is written.
3. **Build.** Give the approved brief and id to `prototype-builder` (or `unity-webgl-integrator` if
   the brief calls for a Unity build). It copies the template into `prototypes/<id>/` and builds it.
4. **Register.** Add the entry to `prototypes/registry.js` yourself (status `exploring` unless the
   user said otherwise) with `thumbnail: "thumbnail.webp"` once the builder has captured and checked
   it (`node tools/capture-thumbnail.mjs <id>`), then run `node tools/check-lab.mjs` until it passes.
5. **Test.** Have `qa-tester` check every success criterion plus console, mobile, keyboard and the
   home page card. Route failures back to the builder.
6. **Review.** Send the diff to `code-reviewer`. Route blockers and should-fix items back to the
   builder, then review again until the verdict is "Ready".
7. **Report** to the user: the prototype's local URL (`http://localhost:8000/prototypes/<id>/`), how
   each success criterion is met, files changed, and anything left open. Do not commit unless asked.
