---
name: add-unity-build
description: Add a Unity WebGL build to the lab as a prototype (or update an existing one), with the settings it needs to load on GitHub Pages.
argument-hint: <path to the WebGL build folder> [prototype id or short name]
disable-model-invocation: true
---

Add this Unity WebGL build to the lab: **$ARGUMENTS**

1. **Locate.** If no build folder path was given, ask the user for it (the folder Unity built into,
   containing `index.html` and `Build/`). Check `ls prototypes/` yourself for the given id, or the
   next free number.
2. **Brief.** For a new prototype, write a short brief yourself (question, what to try, success
   criteria) and get the user's OK. For an update, keep the existing brief.
3. **Integrate.** One `unity-webgl-integrator` call with the build path, id and brief. If the build
   needs different Unity settings, it stops: give the user the exact settings and ask them to rebuild.
4. **Register.** Add or update the entry in `prototypes/registry.js` (tags include `unity`) with the
   thumbnail the integrator captured, then run `node tools/check-lab.mjs` until it passes.
5. **Report**: local URL, total size added to the repo, Unity version and settings used, and anything
   left open. Ask whether to commit; the build goes in its own commit.
