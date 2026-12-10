// NNN · TITLE
// One line: what this prototype is trying to find out.
(function () {
  "use strict";

  // Use a key unique to this prototype if you store anything,
  // so prototypes never overwrite each other's data.
  const STORAGE_PREFIX = "prototype-lab:NNN-short-name:";

  const app = document.getElementById("app");

  // Your code here.
  console.log("Prototype ready", { app, STORAGE_PREFIX });

  // Thumbnail for the lab home page (assets/lab-capture.js). Optional: get the prototype to its
  // most telling moment before the shot. Runs only when the page is opened with ?capture.
  window.labCapture = {
    async prepare() {
      // e.g. start the level, open the interesting panel, fill in sample data.
    },
  };
})();
