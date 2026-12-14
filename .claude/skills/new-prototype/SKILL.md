---
name: new-prototype
description: Take a prototype idea from an approved brief to a working prototype on the lab home page, on the lean path (one build agent, no QA or review pass).
argument-hint: <idea, e.g. "can people reorder a long list by dragging on a phone?">
disable-model-invocation: true
---

Build a prototype for this idea: **$ARGUMENTS**

1. **Look up** (yourself, no agent): `ls prototypes/` for the next free number and the registry
   titles. If an existing prototype already answers the question, tell the user and ask before
   building another.
2. **Research**, only if the idea names reference games or products or the user asks for it: one
   `lab-scout` call asking for a short summary per reference (what to take from each, with links).
3. **Brief.** Copy `templates/prototype-template/` to `prototypes/<id>/` and write the brief into its
   `README.md` yourself: Question, what it does, what we fake, success criteria, out of scope, stack.
   For a game, also write `DESIGN.md` with these sections: How to run, Pillars, What we took from
   each reference (table), Core loop, the systems with their real numbers (tables), Look, Audio and
   feel, Controls, Open questions (each with a recommendation). Keep it to what the build needs;
   aim for under 400 lines.
   Show the user the question, success criteria and out-of-scope list, and wait for their OK.
4. **Build.** One `prototype-builder` call (or `unity-webgl-integrator` if the brief calls for a
   Unity build): the id, "the brief is in `prototypes/<id>/README.md` (and `DESIGN.md`)", and done =
   success criteria met, thumbnail captured and checked, check-lab passing.
5. **Register** the entry in `prototypes/registry.js` (status `exploring` unless the user said
   otherwise, `thumbnail: "thumbnail.webp"`), then run `node tools/check-lab.mjs` until it passes.
6. **Report** in a few lines: the local URL (`http://localhost:8000/prototypes/<id>/`), which success
   criteria are met and which are not verified, anything left open. Ask whether to commit.
