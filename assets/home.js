// Home page: renders the cards from window.PROTOTYPES (see prototypes/registry.js),
// fills in the hero stats, and runs the Nat20 die easter egg.
(function () {
  "use strict";

  const STATUSES = ["exploring", "testing", "done", "archived"];
  const HUES = 5;   // card accent colors in home.css: .card[data-hue="0".."4"]

  const prototypes = (window.PROTOTYPES || [])
    .slice()
    // Newest first, then by id.
    .sort((a, b) => (b.created || "").localeCompare(a.created || "") || b.id.localeCompare(a.id));

  const grid = document.getElementById("grid");
  const empty = document.getElementById("empty");
  const count = document.getElementById("count");
  const search = document.getElementById("search");
  const filters = document.getElementById("filters");
  const cardTemplate = document.getElementById("card-template");

  let activeStatus = "all";

  function matches(p, query) {
    if (activeStatus !== "all" && p.status !== activeStatus) return false;
    if (!query) return true;
    const haystack = [p.id, p.title, p.description, p.author, ...(p.tags || [])]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  }

  function renderCard(p) {
    const node = cardTemplate.content.firstElementChild.cloneNode(true);
    const status = STATUSES.includes(p.status) ? p.status : "exploring";

    // A stable accent color per prototype, from its number.
    const num = parseInt(p.id, 10);
    node.dataset.hue = String((Number.isFinite(num) ? num - 1 : 0) % HUES);

    const href = p.path || `prototypes/${p.id}/index.html`;
    node.querySelector(".card__link").href = href;
    node.querySelector(".card__id").textContent = p.id;

    // Thumbnail: an image in the prototype's folder (see assets/lab-capture.js); placeholder otherwise.
    node.querySelector(".card__thumb-ph").textContent = p.id.slice(0, 3);
    if (p.thumbnail) {
      const img = node.querySelector(".card__thumb img");
      img.addEventListener("load", () => node.querySelector(".card__thumb").classList.add("has-img"));
      img.addEventListener("error", () => img.remove());
      img.src = `prototypes/${p.id}/${p.thumbnail}`;   // always in the prototype's own folder
      img.hidden = false;
    }

    const badge = node.querySelector(".lab-status");
    badge.dataset.status = status;
    badge.textContent = status;

    node.querySelector(".card__title").textContent = p.title;
    node.querySelector(".card__desc").textContent = p.description || "";

    const tags = node.querySelector(".card__tags");
    for (const tag of p.tags || []) {
      const el = document.createElement("span");
      el.className = "lab-tag";
      el.textContent = tag;
      tags.appendChild(el);
    }

    node.querySelector(".card__meta").textContent =
      [p.author, p.created].filter(Boolean).join(" · ");

    return node;
  }

  function render() {
    const query = search.value.trim().toLowerCase();
    const visible = prototypes.filter((p) => matches(p, query));

    grid.replaceChildren(...visible.map(renderCard));
    empty.hidden = visible.length > 0;
    empty.firstElementChild.textContent = prototypes.length
      ? "No prototypes match. Critical miss! Try another word or filter."
      : "No prototypes yet. Be the first to roll one!";
    count.textContent = `${visible.length} of ${prototypes.length} prototype${prototypes.length === 1 ? "" : "s"}`;
  }

  function renderStats() {
    const byStatus = (s) => prototypes.filter((p) => p.status === s).length;
    document.getElementById("stat-total").textContent = String(prototypes.length);
    document.getElementById("stat-testing").textContent = String(byStatus("testing"));
    document.getElementById("stat-exploring").textContent = String(byStatus("exploring"));
  }

  search.addEventListener("input", render);

  filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-status]");
    if (!button) return;
    activeStatus = button.dataset.status;
    for (const b of filters.querySelectorAll(".filter")) {
      const on = b === button;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }
    render();
  });

  renderStats();
  render();

  // ---------- Easter egg: roll the Nat20 die ----------
  // The first roll of a visit is always a natural 20 (it's in the name). After that it's a fair d20,
  // except the studio's lucky die never goes more than five rolls without a crit.

  const die = document.getElementById("die");
  const dieNum = document.getElementById("die-num");
  const result = document.getElementById("roll-result");
  const hint = document.getElementById("roll-hint");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const QUIPS_LOW = [
    "Rolled {a} {n}. The goblins of scope creep are winning.",
    "Rolled {a} {n}. Back to the whiteboard!",
    "Rolled {a} {n}. Every bad roll is a playtest note.",
  ];
  const QUIPS_HIGH = [
    "Rolled {a} {n}. Solid! So close to a crit.",
    "Rolled {a} {n}. That's a ship-it-to-playtest roll.",
    "Rolled {a} {n}. Nice. The fun is in there somewhere.",
  ];
  const BURST_COLORS = ["#ff3d2e", "#ffb000", "#ff4fa3", "#7c4dff", "#00b8a9", "#fff1df"];

  let rolls = 0;
  let sinceCrit = 0;
  let rolling = false;
  let flickerTimer = 0;

  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  function nextRoll() {
    rolls += 1;
    if (rolls === 1 || sinceCrit >= 5) return 20;
    return 1 + Math.floor(Math.random() * 20);
  }

  function burst() {
    const box = document.createElement("div");
    box.className = "burst";
    box.setAttribute("aria-hidden", "true");
    const bits = 28;
    for (let i = 0; i < bits; i += 1) {
      const bit = document.createElement("span");
      bit.className = "burst__bit";
      const angle = (i / bits) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 110 + Math.random() * 120;
      bit.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      bit.style.setProperty("--dy", `${Math.sin(angle) * dist - 30}px`);
      bit.style.setProperty("--rot", `${Math.round(Math.random() * 720 - 360)}deg`);
      bit.style.setProperty("--c", BURST_COLORS[i % BURST_COLORS.length]);
      bit.style.animationDelay = `${Math.round(Math.random() * 80)}ms`;
      box.appendChild(bit);
    }
    die.parentElement.appendChild(box);
    setTimeout(() => box.remove(), 1400);
  }

  function land(n) {
    clearInterval(flickerTimer);
    rolling = false;
    dieNum.textContent = String(n);
    die.classList.remove("is-rolling", "is-crit", "is-fumble");
    result.classList.remove("is-crit", "is-fumble");
    // Restart the result's entrance animation even when the class stays the same.
    void result.offsetWidth;

    if (n === 20) {
      sinceCrit = 0;
      die.classList.add("is-crit");
      result.classList.add("is-crit");
      result.textContent = "NAT 20! Critical success. Go play something!";
      if (!reduceMotion.matches) burst();
    } else if (n === 1) {
      sinceCrit += 1;
      die.classList.add("is-fumble");
      result.classList.add("is-fumble");
      result.textContent = "Nat 1… the prototype gods are fickle. Roll again?";
    } else {
      sinceCrit += 1;
      const article = n === 8 || n === 11 || n === 18 ? "an" : "a";
      result.textContent = pick(n >= 10 ? QUIPS_HIGH : QUIPS_LOW)
        .replace("{a}", article)
        .replace("{n}", String(n));
    }
    hint.textContent = "Click the die to roll again.";
  }

  die.addEventListener("click", () => {
    if (rolling) return;
    const n = nextRoll();
    // Empty the live region first so screen readers announce a repeated result (two crits) again.
    result.textContent = "";

    if (reduceMotion.matches) {
      rolling = true;
      setTimeout(() => land(n), 60);
      return;
    }

    rolling = true;
    die.classList.remove("is-crit", "is-fumble", "is-rolling");
    void die.offsetWidth;   // restart the tumble animation
    die.classList.add("is-rolling");
    flickerTimer = setInterval(() => {
      dieNum.textContent = String(1 + Math.floor(Math.random() * 20));
    }, 70);
    setTimeout(() => land(n), 900);
  });
})();
