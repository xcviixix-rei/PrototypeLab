---
name: add-unity-build
description: Add a Unity WebGL build to the lab as a prototype (or update an existing one), with the settings it needs to load on GitHub Pages.
argument-hint: <path to the WebGL build folder> [prototype id or short name]
disable-model-invocation: true
---

Add this Unity WebGL build to the lab: **$ARGUMENTS**

1. **Locate.** If no build folder path was given, ask the user for it (the folder Unity built into,
   containing `index.html` and `Build/`). If a prototype id was given, ask `lab-scout` whether it
   exists; otherwise ask `lab-scout` for the next free number.
2. **Brief.** For a new prototype, have `prototype-designer` write a short brief (question, what to
   try, success criteria) and show it to the user for an OK. For an update, keep the existing brief.
3. **Integrate.** Have `unity-webgl-integrator` inspect the build (size, compression, decompression
   fallback) and copy it into `prototypes/<id>/`. If the build needs different Unity settings, stop and
   give the user the exact settings to change and ask them to rebuild.
4. **Register.** Add or update the entry in `prototypes/registry.js` (tags include `unity`) with the
   thumbnail the integrator captured, then run `node tools/check-lab.mjs` until it passes.
5. **Test.** Have `qa-tester` load it from the home page: loading finishes, no console errors, input
   works, back link works, mobile behaviour noted.
6. **Review.** Send the diff to `code-reviewer` (build size, LFS, compression, paths).
7. **Report**: local URL, total size added to the repo, Unity version and settings used, and anything
   left open. Do not commit unless asked; when the user approves, commit the build in its own commit.
