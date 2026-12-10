// Home page: renders the cards from window.PROTOTYPES (see prototypes/registry.js).
(function () {
  "use strict";

  const STATUSES = ["exploring", "testing", "done", "archived"];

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
      ? "No prototypes match."
      : "No prototypes yet — be the first!";
    count.textContent = `${visible.length} of ${prototypes.length} prototype${prototypes.length === 1 ? "" : "s"}`;
  }

  search.addEventListener("input", render);

  filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-status]");
    if (!button) return;
    activeStatus = button.dataset.status;
    for (const b of filters.querySelectorAll(".filter")) {
      b.classList.toggle("is-active", b === button);
    }
    render();
  });

  render();
})();
