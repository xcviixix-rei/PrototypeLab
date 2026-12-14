---
name: bugfix
description: Find and fix a bug in a prototype or the lab site with the smallest correct change, check it, and report.
argument-hint: <bug description, prototype id, console excerpt or steps>
disable-model-invocation: true
---

Fix this bug: **$ARGUMENTS**

1. **Find** the cause yourself: `grep` and read the relevant code in the prototype folder (or
   `assets/`, `index.html`, `prototypes/registry.js`). If the report is too vague to locate it, ask
   the user the one or two questions you need and stop.
2. **Fix.** A small fix (a few lines): make it yourself. A larger one: one call to the owner
   (`prototype-builder` for a prototype, `unity-webgl-integrator` for a Unity build, `lab-maintainer`
   for the home page or shared files) with the cause as `path:line` and "smallest correct fix, not a
   refactor".
3. **Check**: `node tools/check-lab.mjs` passes. If the bug showed in the browser, load the page once
   and confirm the repro steps no longer fail and the console is clean. For shared files, also load
   the home page.
4. **Report**: root cause in one or two sentences, the fix, how it was checked. Ask whether to commit.
