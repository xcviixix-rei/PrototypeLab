// The list of prototypes shown on the home page.
// Add one entry per prototype folder in /prototypes.
//
//   id          Folder name: "NNN-short-name" (3-digit number, kebab-case).
//   title       Display name.
//   description One sentence: what question does this prototype answer?
//   status      "exploring" | "testing" | "done" | "archived"
//   tags        Optional list of short keywords.
//   author      Who to ask about it.
//   created     Date started, YYYY-MM-DD.
//   path        Optional. Defaults to prototypes/<id>/index.html.
//
// This is a plain script (not JSON) so the home page also works when opened
// straight from disk, without a local server.

window.PROTOTYPES = [
  {
    id: "001-click-counter",
    title: "Click Counter",
    description: "Test prototype: one button that counts presses, with a reset. Checks the lab pipeline end to end.",
    status: "testing",
    tags: ["test", "ui"],
    author: "Prototype Lab",
    created: "2026-12-10",
  },
];
