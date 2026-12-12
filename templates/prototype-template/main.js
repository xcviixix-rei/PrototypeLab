// NNN · TITLE
// One line: what this prototype is trying to find out.
(function () {
  "use strict";

  // Use a key unique to this prototype if you store anything,
  // so prototypes never overwrite each other's data.
  const STORAGE_PREFIX = "prototype-lab:NNN-short-name:";

  // ---------------------------------------------------------------------------
  // Local auto-save: the player's progress is kept in this browser, so a reload
  // or a closed tab picks up where they left off. Nothing leaves the device.
  // Bump SAVE_VERSION when the shape of `state` changes; older saves are dropped (the key stays the same).
  // Saving is off in ?capture mode, so taking a thumbnail never touches a real save.
  // ---------------------------------------------------------------------------
  const SAVE_KEY = STORAGE_PREFIX + "save-v1";
  const SAVE_VERSION = 1;
  const SAVE_ENABLED = !new URLSearchParams(location.search).has("capture");

  let wiped = false; // set by clearAll(): nothing is written again until the page reloads

  const save = {
    load() {
      if (!SAVE_ENABLED) return null;
      try {
        const data = JSON.parse(localStorage.getItem(SAVE_KEY));
        return data && data.v === SAVE_VERSION ? data.state : null;
      } catch {
        return null; // missing, unreadable or blocked storage: start fresh
      }
    },
    write(snapshot) {
      if (!SAVE_ENABLED || wiped) return;
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION, savedAt: Date.now(), state: snapshot }));
      } catch {
        // private mode or full storage: keep playing without saving
      }
    },
    clear() {
      if (!SAVE_ENABLED) return;
      try {
        localStorage.removeItem(SAVE_KEY);
      } catch {}
    },
    // Everything this prototype stored (the save, best scores, settings): every key with our prefix.
    // Reload the page afterwards: saving stays off until then, so the tab closing can't write it back.
    clearAll() {
      if (!SAVE_ENABLED) return;
      wiped = true;
      try {
        Object.keys(localStorage)
          .filter((key) => key.startsWith(STORAGE_PREFIX))
          .forEach((key) => localStorage.removeItem(key));
      } catch {}
    },
  };

  // Everything needed to resume. Keep it plain JSON (no DOM nodes, functions or Maps).
  // For games, include the random generator's state too, so a reload can't reroll an outcome.
  function freshState() {
    return { /* e.g. level: 1, score: 0, items: [] */ };
  }
  let state = save.load() || freshState();

  // Call after each meaningful step (end of a turn, a purchase, a level change),
  // not in the middle of an animation. The tab can be hidden at any moment, so change `state`
  // only at those commit points and keep animation or in-between values outside it.
  function autosave() {
    save.write(state);
  }
  // Also save when the tab is hidden or closed.
  addEventListener("pagehide", autosave);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") autosave();
  });

  // Starting over: clear the save and reset.
  function newRun() {
    save.clear();
    state = freshState();
    autosave();
  }

  // Settings dialog: the gear in the lab bar opens it. "Delete save" asks first, then wipes this
  // prototype's stored data and restarts from a fresh state. Esc or Close shuts the dialog.
  const settings = document.getElementById("settings");
  const deleteBtn = document.getElementById("delete-save");
  const deleteConfirm = document.getElementById("delete-confirm");
  document.getElementById("settings-open").addEventListener("click", () => {
    deleteConfirm.hidden = true;
    deleteBtn.hidden = false;
    deleteBtn.disabled = !SAVE_ENABLED;
    settings.showModal();
  });
  let confirmShownAt = 0;
  deleteBtn.addEventListener("click", () => {
    deleteBtn.hidden = true;
    deleteConfirm.hidden = false;
    confirmShownAt = performance.now();
    document.getElementById("delete-no").focus();
  });
  document.getElementById("delete-no").addEventListener("click", () => {
    deleteConfirm.hidden = true;
    deleteBtn.hidden = false;
    deleteBtn.focus();
  });
  document.getElementById("delete-yes").addEventListener("click", () => {
    // Delete appears where "Delete save" was: ignore the second half of a double-click.
    if (performance.now() - confirmShownAt < 500) return;
    save.clearAll();
    location.reload();
  });
  // Keys pressed in the dialog stay in the dialog, so they never reach the game behind it.
  settings.addEventListener("keydown", (e) => e.stopPropagation());

  const app = document.getElementById("app");

  // Your code here. If you listen for keys on document or window, skip events that come from a
  // button (`if (e.target.closest("button, a")) return;`), or Space on the gear also plays a turn.
  console.log("Prototype ready", { app, state, newRun });

  // Thumbnail for the lab home page (assets/lab-capture.js). Optional: get the prototype to its
  // most telling moment before the shot. Runs only when the page is opened with ?capture.
  window.labCapture = {
    async prepare() {
      // e.g. start the level, open the interesting panel, fill in sample data.
    },
  };
})();
