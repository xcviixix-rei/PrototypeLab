// 001 · Click Counter
// One button that counts presses, plus a reset. The count survives a page
// reload (stored in localStorage under a key unique to this prototype).
(function () {
  "use strict";

  const STORAGE_KEY = "prototype-lab:001-click-counter:count";

  const countEl = document.getElementById("count");
  const labelEl = document.getElementById("count-label");
  const pressBtn = document.getElementById("press");
  const resetBtn = document.getElementById("reset");

  let count = load();

  function load() {
    try {
      const n = parseInt(localStorage.getItem(STORAGE_KEY), 10);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch {
      return 0; // storage blocked (e.g. some privacy modes): just don't persist
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, String(count));
    } catch {
      /* ignore */
    }
  }

  function render() {
    countEl.textContent = count.toLocaleString();
    labelEl.textContent = count === 1 ? "press" : "presses";
    resetBtn.disabled = count === 0;
  }

  function bump() {
    countEl.classList.remove("bump");
    void countEl.offsetWidth; // restart the animation
    countEl.classList.add("bump");
  }

  pressBtn.addEventListener("click", () => {
    count += 1;
    save();
    render();
    bump();
  });

  resetBtn.addEventListener("click", () => {
    count = 0;
    save();
    render();
    pressBtn.focus();
  });

  render();
})();
