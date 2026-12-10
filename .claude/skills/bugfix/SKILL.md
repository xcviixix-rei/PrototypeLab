---
name: bugfix
description: Reproduce, diagnose and fix a bug in a prototype or the lab site, verify it in the browser, then get the fix reviewed.
argument-hint: <bug description, prototype id, console excerpt or steps>
disable-model-invocation: true
---

Fix this bug: **$ARGUMENTS**

1. **Gather.** Ask `lab-scout` which prototype or shared file is involved (`prototypes/<id>/`,
   `assets/`, `index.html`, `prototypes/registry.js`) and to pull the relevant code.
2. **Reproduce.** Have `qa-tester` reproduce it in the browser: exact steps, expected vs actual,
   viewport and color scheme, console excerpt, suspected cause with `path:line`. If it cannot be
   reproduced from the information given, ask the user the specific questions needed and stop.
3. **Fix.** Give the analysis to the owner: `prototype-builder` for a prototype,
   `unity-webgl-integrator` for a Unity build, `lab-maintainer` for the home page or shared files.
   Ask for the smallest correct fix, not a refactor.
4. **Verify.** `node tools/check-lab.mjs` passes, and `qa-tester` confirms the repro steps no longer
   fail and nothing nearby regressed. For shared files, every prototype on the home page still loads.
5. **Review.** Send the diff to `code-reviewer` and resolve its findings.
6. **Report**: root cause in one or two sentences, the fix, how it was verified, and anything the user
   should re-check. Do not commit unless asked.
