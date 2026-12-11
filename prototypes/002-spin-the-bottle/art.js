// 002 · Spin the Bottle v2: all art, drawn in code (inline SVG). No image files, fonts or network.
// Portraits are drawn in a 100x100 box, icons in a 32x32 box; callers scale them with transform.
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  function s(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const INK = "#2a1a0e";
  const BRASS = "#c9a24a";

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ------------------------------------------------------------------ gradients (one defs block)
  function grad(defs, id, kind, attrs, stops) {
    const g = s(kind, Object.assign({ id }, attrs), defs);
    stops.forEach((st) => s("stop", { offset: st[0], "stop-color": st[1], "stop-opacity": st[2] == null ? 1 : st[2] }, g));
    return g;
  }
  function buildDefs(svg, players) {
    const defs = s("defs", null, svg);
    players.forEach((p, i) => {
      grad(defs, "wg" + i, "radialGradient", { gradientUnits: "userSpaceOnUse", cx: 240, cy: 262, r: 122 }, [[0.38, lighten(p.color, 0.08)], [1, shade(p.color, 0.72)]]);
    });
    grad(defs, "wg-boss", "radialGradient", { gradientUnits: "userSpaceOnUse", cx: 240, cy: 262, r: 122 }, [[0.38, "#d8505a"], [1, "#7e1620"]]);
    grad(defs, "g-brass", "linearGradient", { x1: 0, y1: 0, x2: 1, y2: 1 }, [[0, "#f0d58a"], [0.5, BRASS], [1, "#7a5c1c"]]);
    grad(defs, "g-bottle", "linearGradient", { x1: 0, y1: 0, x2: 1, y2: 0 }, [[0, "#2e7d4f"], [0.55, "#236b42"], [1, "#174d2f"]]);
    grad(defs, "g-wood", "radialGradient", { cx: "50%", cy: "46%", r: "62%" }, [[0, "#9a6538"], [0.7, "#7a4a28"], [1, "#5a3519"]]);
    grad(defs, "g-rim", "linearGradient", { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, "#4a2d17"], [1, "#2a190c"]]);
    grad(defs, "g-lamp", "radialGradient", { cx: "50%", cy: "46%", r: "50%" }, [[0, "#f2b35a", 0.34], [0.6, "#f2b35a", 0.1], [1, "#f2b35a", 0]]);
    grad(defs, "g-glass", "linearGradient", { x1: 0, y1: 0, x2: 1, y2: 0 }, [[0, "#cfe9e3", 0.28], [0.5, "#cfe9e3", 0.08], [1, "#cfe9e3", 0.22]]);
    grad(defs, "g-coin", "radialGradient", { cx: "40%", cy: "35%", r: "70%" }, [[0, "#ffe9a0"], [1, "#c08a1c"]]);
    grad(defs, "g-slate", "radialGradient", { cx: "50%", cy: "40%", r: "70%" }, [[0, "#3d4340"], [1, "#222623"]]);
    // bottle (shared by the ghost trail and the real bottle) and its shadow
    const b = s("g", { id: "bottleSym" }, defs);
    s("path", { d: "M-13 40 L-13 -26 Q-13 -44 -5 -52 L-5 -86 L5 -86 L5 -52 Q13 -44 13 -26 L13 40 Q13 49 5 49 L-5 49 Q-13 49 -13 40 Z", fill: "url(#g-bottle)", stroke: "#0e2c1a", "stroke-width": 2.5, "stroke-linejoin": "round" }, b);
    s("rect", { x: -13, y: -2, width: 26, height: 30, fill: "#f1e3c0", stroke: "#8a6b3a", "stroke-width": 1 }, b);
    s("line", { x1: -13, y1: 4, x2: 13, y2: 4, stroke: "#8a6b3a", "stroke-width": 1 }, b);
    s("line", { x1: -13, y1: 24, x2: 13, y2: 24, stroke: "#8a6b3a", "stroke-width": 1 }, b);
    s("circle", { cx: 0, cy: 14, r: 4, fill: "#a8222a" }, b);
    s("line", { x1: -8, y1: -36, x2: -8, y2: -8, stroke: "#fff", "stroke-opacity": 0.55, "stroke-width": 3, "stroke-linecap": "round" }, b);
    s("line", { x1: -6, y1: -76, x2: -6, y2: -58, stroke: "#fff", "stroke-opacity": 0.5, "stroke-width": 2, "stroke-linecap": "round" }, b);
    s("rect", { x: -6, y: -97, width: 12, height: 12, rx: 2, fill: "#b98a52", stroke: "#5a3b1a", "stroke-width": 1.5 }, b);
    s("path", { id: "bottleShadowSym", d: "M-13 40 L-13 -26 Q-13 -44 -5 -52 L-5 -86 L5 -86 L5 -52 Q13 -44 13 -26 L13 40 Q13 49 5 49 L-5 49 Q-13 49 -13 40 Z", fill: "rgb(0 0 0 / 0.38)" }, defs);
    return defs;
  }
  function parse(hex) { return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); }
  function toHex(a) { return "#" + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join(""); }
  function lighten(hex, k) { return toHex(parse(hex).map((v) => v + (255 - v) * k)); }
  function shade(hex, k) { return toHex(parse(hex).map((v) => v * k)); }

  // ------------------------------------------------------------------ static table layer
  function buildTable(svg, cx, cy, chairPts) {
    const R = 150;
    s("ellipse", { cx: cx + 6, cy: cy + 14, rx: R + 14, ry: R + 12, fill: "rgb(0 0 0 / 0.35)" }, svg);
    chairPts.forEach((p) => {
      s("circle", { cx: p[0], cy: p[1], r: 40, fill: "#3a2515", stroke: "#1d1008", "stroke-width": 3 }, svg);
      s("circle", { cx: p[0], cy: p[1], r: 33, fill: "none", stroke: "#4e3320", "stroke-width": 2 }, svg);
    });
    s("circle", { cx, cy, r: R + 7, fill: "url(#g-rim)", stroke: "#1b0f06", "stroke-width": 3 }, svg);
    s("circle", { cx, cy, r: R - 4, fill: "url(#g-wood)", stroke: "#3d2412", "stroke-width": 2 }, svg);
    const clip = s("clipPath", { id: "tableClip" }, svg);
    s("circle", { cx, cy, r: R - 5 }, clip);
    const grain = s("g", { "clip-path": "url(#tableClip)", fill: "none", "stroke-linecap": "round" }, svg);
    const rnd = mulberry32(2024);
    for (let i = 0; i < 46; i++) {
      const dark = i % 3 !== 0;
      const x0 = cx - 160 + rnd() * 320, y0 = cy - 150 + rnd() * 300;
      const len = 70 + rnd() * 170, bend = (rnd() - 0.5) * 50;
      s("path", { d: `M${x0.toFixed(1)} ${y0.toFixed(1)} q${(len / 2).toFixed(1)} ${bend.toFixed(1)} ${len.toFixed(1)} ${(bend * 0.4).toFixed(1)}`,
        stroke: dark ? "rgb(40 20 8 / 0.22)" : "rgb(255 220 160 / 0.10)", "stroke-width": (1 + rnd() * 1.6).toFixed(1) }, grain);
    }
    [[cx - 88, cy + 70, 9, 6], [cx + 92, cy - 62, 7, 5]].forEach((k) => {
      s("ellipse", { cx: k[0], cy: k[1], rx: k[2], ry: k[3], fill: "rgb(40 20 8 / 0.45)" }, grain);
      s("ellipse", { cx: k[0], cy: k[1], rx: k[2] + 5, ry: k[3] + 4, stroke: "rgb(40 20 8 / 0.28)", "stroke-width": 1.5 }, grain);
      s("ellipse", { cx: k[0], cy: k[1], rx: k[2] + 11, ry: k[3] + 9, stroke: "rgb(40 20 8 / 0.16)", "stroke-width": 1.5 }, grain);
    });
    s("circle", { cx: cx + 40, cy: cy + 96, r: 15, stroke: "rgb(30 14 4 / 0.28)", "stroke-width": 3, fill: "none" }, grain);
    s("circle", { cx: cx - 72, cy: cy - 84, r: 12, stroke: "rgb(30 14 4 / 0.22)", "stroke-width": 2.5, fill: "none" }, grain);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      s("circle", { cx: (cx + (R + 1) * Math.sin(a)).toFixed(1), cy: (cy - (R + 1) * Math.cos(a)).toFixed(1), r: 1.8, fill: BRASS, stroke: "#4a3510", "stroke-width": 0.6 }, svg);
    }
    s("circle", { cx, cy, r: R - 4, fill: "url(#g-lamp)" }, svg);
    s("circle", { cx, cy, r: R - 6, fill: "none", stroke: "rgb(255 230 180 / 0.18)", "stroke-width": 1.5 }, svg);
  }

  // ------------------------------------------------------------------ portraits (100 x 100)
  function bustBase(g, o) {
    s("path", { d: "M6 100 C8 72 28 66 50 66 C72 66 92 72 94 100 Z", fill: o.coat, stroke: INK, "stroke-width": 2 }, g);
    s("rect", { x: 44, y: 56, width: 12, height: 14, fill: o.skin, stroke: INK, "stroke-width": 1.5 }, g);
    s("ellipse", { cx: 50, cy: 44, rx: 16, ry: 18, fill: o.skin, stroke: INK, "stroke-width": 2 }, g);
  }
  function eyes(g, y, col) {
    s("circle", { cx: 43, cy: y, r: 1.8, fill: col || INK }, g);
    s("circle", { cx: 57, cy: y, r: 1.8, fill: col || INK }, g);
  }
  const PORTRAITS = {
    you(g) {
      s("path", { d: "M6 100 C8 72 28 66 50 66 C72 66 92 72 94 100 Z", fill: "#2b3a52", stroke: INK, "stroke-width": 2 }, g);
      s("path", { d: "M30 70 Q50 84 70 70 L66 64 Q50 74 34 64 Z", fill: "#3f5473", stroke: INK, "stroke-width": 1.5 }, g);
      s("rect", { x: 44, y: 56, width: 12, height: 14, fill: "#d9a77a", stroke: INK, "stroke-width": 1.5 }, g);
      s("ellipse", { cx: 50, cy: 44, rx: 16, ry: 18, fill: "#6a4a32", stroke: INK, "stroke-width": 2 }, g);
      s("path", { d: "M28 40 Q30 18 50 18 Q70 18 72 40 Q50 34 28 40 Z", fill: "#7b6a48", stroke: INK, "stroke-width": 2 }, g);
      s("path", { d: "M26 42 Q50 36 74 42 L72 46 Q50 41 28 46 Z", fill: "#4d4129", stroke: INK, "stroke-width": 1.5 }, g);
      s("rect", { x: 70, y: 84, width: 18, height: 10, rx: 4, fill: "#d9a77a", stroke: INK, "stroke-width": 1.5 }, g);
    },
    hank(g) {
      bustBase(g, { skin: "#d49a6a", coat: "#7a4a2a" });
      s("path", { d: "M38 64 L62 64 L50 78 Z", fill: "#c0392b", stroke: INK, "stroke-width": 1.5 }, g);
      eyes(g, 44);
      s("path", { d: "M36 52 Q43 46 50 51 Q57 46 64 52 Q58 58 50 55 Q42 58 36 52 Z", fill: "#2d1a0c", stroke: INK, "stroke-width": 1 }, g);
      s("rect", { x: 36, y: 14, width: 28, height: 20, rx: 6, fill: "#8a5a2e", stroke: INK, "stroke-width": 2 }, g);
      s("rect", { x: 36, y: 27, width: 28, height: 5, fill: "#3b2410" }, g);
      s("ellipse", { cx: 50, cy: 35, rx: 36, ry: 7, fill: "#9a6a38", stroke: INK, "stroke-width": 2 }, g);
    },
    margot(g) {
      bustBase(g, { skin: "#e3b48a", coat: "#5b4a78" });
      s("path", { d: "M33 42 Q33 22 50 22 Q67 22 67 42 Q60 30 50 30 Q40 30 33 42 Z", fill: "#5a3a22", stroke: INK, "stroke-width": 1.5 }, g);
      s("circle", { cx: 50, cy: 16, r: 8, fill: "#5a3a22", stroke: INK, "stroke-width": 1.5 }, g);
      s("line", { x1: 40, y1: 8, x2: 60, y2: 18, stroke: "#e0b030", "stroke-width": 3, "stroke-linecap": "round" }, g);
      s("circle", { cx: 43, cy: 44, r: 5.5, fill: "rgb(255 255 255 / 0.3)", stroke: INK, "stroke-width": 1.5 }, g);
      s("circle", { cx: 57, cy: 44, r: 5.5, fill: "rgb(255 255 255 / 0.3)", stroke: INK, "stroke-width": 1.5 }, g);
      s("line", { x1: 48.5, y1: 44, x2: 51.5, y2: 44, stroke: INK, "stroke-width": 1.5 }, g);
      s("path", { d: "M37 44 Q30 62 40 74 M63 44 Q70 62 60 74", fill: "none", stroke: BRASS, "stroke-width": 1.8 }, g);
      s("path", { d: "M45 54 Q50 58 55 54", fill: "none", stroke: "#8a3a2a", "stroke-width": 1.8, "stroke-linecap": "round" }, g);
    },
    lou(g) {
      bustBase(g, { skin: "#c88d62", coat: "#8d7a54" });
      s("rect", { x: 56, y: 76, width: 14, height: 14, fill: "#a05a3a", stroke: INK, "stroke-width": 1.2 }, g);
      s("path", { d: "M32 62 Q32 84 50 88 Q68 84 68 62 Q62 66 50 66 Q38 66 32 62 Z", fill: "#b8b8b0", stroke: INK, "stroke-width": 1.5 }, g);
      s("ellipse", { cx: 50, cy: 46, rx: 14, ry: 12, fill: "#c88d62" }, g);
      eyes(g, 42);
      s("path", { d: "M44 52 Q50 56 56 52", fill: "none", stroke: "#8a5a3a", "stroke-width": 1.6 }, g);
      s("path", { d: "M32 32 Q32 12 50 12 Q68 12 68 32 Z", fill: "#4d433a", stroke: INK, "stroke-width": 2 }, g);
      s("path", { d: "M44 14 L50 20 L55 13", fill: "none", stroke: INK, "stroke-width": 1.5 }, g);
      s("rect", { x: 32, y: 26, width: 36, height: 5, fill: "#2a2420" }, g);
      s("ellipse", { cx: 50, cy: 33, rx: 25, ry: 5, fill: "#5d5148", stroke: INK, "stroke-width": 2 }, g);
    },
    della(g) {
      bustBase(g, { skin: "#e6b996", coat: "#6a3fa8" });
      s("path", { d: "M32 50 Q28 18 50 18 Q72 18 68 50 Q70 66 62 72 Q64 40 50 30 Q36 40 38 72 Q30 66 32 50 Z", fill: "#2b1a22", stroke: INK, "stroke-width": 1.5 }, g);
      s("path", { d: "M62 22 Q84 4 90 24 Q80 20 70 30 Z", fill: "#e0508a", stroke: INK, "stroke-width": 1.3 }, g);
      s("path", { d: "M64 24 Q78 16 86 24", fill: "none", stroke: "#f8b8d0", "stroke-width": 1.2 }, g);
      eyes(g, 44);
      s("path", { d: "M44 53 Q50 58 56 53", fill: "none", stroke: "#b8283a", "stroke-width": 2, "stroke-linecap": "round" }, g);
      s("circle", { cx: 58, cy: 51, r: 1, fill: INK }, g);
      s("rect", { x: 43, y: 62, width: 14, height: 4, rx: 2, fill: "#1b1b1b", stroke: INK, "stroke-width": 1 }, g);
      s("circle", { cx: 50, cy: 67, r: 3, fill: "#e0508a", stroke: INK, "stroke-width": 1 }, g);
    },
    silas(g) {
      bustBase(g, { skin: "#e0b890", coat: "#7a1d2a" });
      s("path", { d: "M40 66 L50 90 L60 66 Z", fill: "#f4ecd8", stroke: INK, "stroke-width": 1.2 }, g);
      [[34, 80], [66, 80], [32, 90], [68, 90]].forEach((d) => s("circle", { cx: d[0], cy: d[1], r: 2, fill: BRASS }, g));
      eyes(g, 44);
      s("path", { d: "M40 51 Q50 49 60 51", fill: "none", stroke: "#1a1210", "stroke-width": 2, "stroke-linecap": "round" }, g);
      s("rect", { x: 33, y: 6, width: 34, height: 28, rx: 3, fill: "#1c1c20", stroke: INK, "stroke-width": 2 }, g);
      s("rect", { x: 33, y: 26, width: 34, height: 5, fill: "#7a1d2a" }, g);
      s("rect", { x: 55, y: 18, width: 9, height: 13, rx: 1, fill: "#fbf4e0", stroke: INK, "stroke-width": 1, transform: "rotate(10 59 25)" }, g);
      s("path", { d: "M59 22 l2 3 l-2 3 l-2 -3 z", fill: "#c0392b", transform: "rotate(10 59 25)" }, g);
      s("ellipse", { cx: 50, cy: 34, rx: 30, ry: 6, fill: "#26262c", stroke: INK, "stroke-width": 2 }, g);
    },
    morrow(g) {
      bustBase(g, { skin: "#d9a07a", coat: "#1f3552" });
      s("circle", { cx: 50, cy: 82, r: 4.5, fill: "none", stroke: "#e0c060", "stroke-width": 2 }, g);
      s("path", { d: "M50 78 v12 M45 85 q5 7 10 0", fill: "none", stroke: "#e0c060", "stroke-width": 2, "stroke-linecap": "round" }, g);
      s("path", { d: "M32 50 Q30 76 50 86 Q70 76 68 50 Q60 58 50 56 Q40 58 32 50 Z", fill: "#f1f1ec", stroke: INK, "stroke-width": 1.5 }, g);
      eyes(g, 43);
      s("path", { d: "M62 55 L76 60", stroke: "#5a3a1a", "stroke-width": 3, "stroke-linecap": "round" }, g);
      s("rect", { x: 74, y: 52, width: 8, height: 10, rx: 2, fill: "#5a3a1a", stroke: INK, "stroke-width": 1 }, g);
      s("path", { d: "M32 30 Q32 12 50 12 Q68 12 68 30 Z", fill: "#f4f1e6", stroke: INK, "stroke-width": 2 }, g);
      s("rect", { x: 32, y: 26, width: 36, height: 6, fill: "#1f3552", stroke: INK, "stroke-width": 1.2 }, g);
      s("path", { d: "M34 32 Q50 40 66 32 L66 30 Q50 36 34 30 Z", fill: "#1b1b1f" }, g);
      s("circle", { cx: 50, cy: 21, r: 3, fill: BRASS }, g);
    },
    widow(g) {
      bustBase(g, { skin: "#ecd2bc", coat: "#1d1a22" });
      s("path", { d: "M36 70 Q50 80 64 70", fill: "none", stroke: "#8a8a92", "stroke-width": 2 }, g);
      s("ellipse", { cx: 50, cy: 78, rx: 5, ry: 6.5, fill: "#e9d9c4", stroke: "#8a6b3a", "stroke-width": 1.5 }, g);
      eyes(g, 44);
      s("path", { d: "M44 53 Q50 56 56 53", fill: "none", stroke: "#8a2a3a", "stroke-width": 1.8, "stroke-linecap": "round" }, g);
      s("path", { d: "M30 38 Q32 56 40 66 L60 66 Q68 56 70 38 Z", fill: "rgb(30 28 40 / 0.55)", stroke: "rgb(120 120 130 / 0.6)", "stroke-width": 1, "stroke-dasharray": "2 2" }, g);
      s("ellipse", { cx: 50, cy: 28, rx: 30, ry: 6, fill: "#14121a", stroke: INK, "stroke-width": 2 }, g);
      s("path", { d: "M36 28 Q36 10 50 10 Q64 10 64 28 Z", fill: "#1c1a24", stroke: INK, "stroke-width": 2 }, g);
      s("path", { d: "M66 90 L84 66 L96 86 Z", fill: "#7a1d2a", stroke: INK, "stroke-width": 1.5 }, g);
      s("path", { d: "M70 86 L80 70 M76 88 L84 74 M82 89 L88 80", stroke: "#e8c8b8", "stroke-width": 1.2 }, g);
    },
    grimsby(g) {
      bustBase(g, { skin: "#e0b890", coat: "#4a5a3a" });
      s("path", { d: "M4 100 C6 70 26 62 50 62 C74 62 94 70 96 100 Z", fill: "#6a3a5c", stroke: INK, "stroke-width": 2 }, g);
      s("path", { d: "M10 96 l4 6 m6 -8 l4 8 m6 -8 l4 8 m52 -8 l-4 8 m-6 -8 l-4 8", stroke: "#e8c8a0", "stroke-width": 1.5 }, g);
      s("ellipse", { cx: 50, cy: 44, rx: 16, ry: 18, fill: "#e0b890", stroke: INK, "stroke-width": 2 }, g);
      s("path", { d: "M32 40 Q32 20 50 20 Q68 20 68 40 Q60 28 50 28 Q40 28 32 40 Z", fill: "#a8a8a8", stroke: INK, "stroke-width": 1.5 }, g);
      s("circle", { cx: 50, cy: 18, r: 7, fill: "#a8a8a8", stroke: INK, "stroke-width": 1.5 }, g);
      s("circle", { cx: 43, cy: 44, r: 5.5, fill: "rgb(255 255 255 / 0.3)", stroke: "#8a6b1a", "stroke-width": 1.8 }, g);
      s("circle", { cx: 57, cy: 44, r: 5.5, fill: "rgb(255 255 255 / 0.3)", stroke: "#8a6b1a", "stroke-width": 1.8 }, g);
      s("path", { d: "M44 54 Q50 58 56 54", fill: "none", stroke: "#8a3a2a", "stroke-width": 1.8, "stroke-linecap": "round" }, g);
      s("circle", { cx: 22, cy: 82, r: 7, fill: "none", stroke: BRASS, "stroke-width": 2.5 }, g);
      s("path", { d: "M18 88 l-3 8 M22 89 l0 9 M26 88 l3 8", stroke: BRASS, "stroke-width": 2.5, "stroke-linecap": "round" }, g);
    },
    // v3: the barkeep behind the counter in the shop (bald, big moustache, white apron)
    barkeep(g) {
      bustBase(g, { skin: "#dca57c", coat: "#efe8d6" });
      s("path", { d: "M30 100 L36 72 L64 72 L70 100 Z", fill: "#f8f3e4", stroke: INK, "stroke-width": 1.5 }, g);
      s("path", { d: "M44 70 L50 80 L56 70", fill: "none", stroke: "#8a3a2a", "stroke-width": 2.2 }, g);
      eyes(g, 43);
      s("path", { d: "M36 51 Q43 45 50 50 Q57 45 64 51 Q58 58 50 54 Q42 58 36 51 Z", fill: "#3a2616", stroke: INK, "stroke-width": 1 }, g);
      s("path", { d: "M35 36 Q38 24 50 24 Q62 24 65 36", fill: "none", stroke: "rgb(255 255 255 / 0.45)", "stroke-width": 2.5, "stroke-linecap": "round" }, g);
      s("path", { d: "M34 38 Q32 30 36 26 M66 38 Q68 30 64 26", fill: "none", stroke: "#3a2616", "stroke-width": 3, "stroke-linecap": "round" }, g);
    },
  };
  function portrait(id) {
    const g = s("g", null);
    (PORTRAITS[id] || PORTRAITS.you)(g);
    return g;
  }

  // ------------------------------------------------------------------ icons (32 x 32)
  const ST = { stroke: INK, "stroke-width": 1.6, "stroke-linejoin": "round", "stroke-linecap": "round" };
  const at = (a) => Object.assign({}, ST, a);
  const ICONS = {
    chipped(g) {
      s("path", { d: "M11 29 V14 Q11 10 14 8 V3 H18 V8 Q21 10 21 14 V29 Z", fill: "#2e7d4f" }, g).setAttribute("stroke", INK);
      s("path", { d: "M14 8 L16 12 L18 8 Z", fill: "#f1e3c0", stroke: INK, "stroke-width": 1.2 }, g);
      s("line", { x1: 13.5, y1: 16, x2: 13.5, y2: 25, stroke: "#fff", "stroke-opacity": 0.6, "stroke-width": 1.6, "stroke-linecap": "round" }, g);
    },
    wobbly(g) {
      s("path", at({ d: "M6 6 H26 V10 H6 Z", fill: "#9a6538" }), g);
      s("path", at({ d: "M13 10 L11 28 H16 L18 10 Z", fill: "#b27a45", transform: "rotate(10 15 18)" }), g);
      s("path", { d: "M3 22 q2 -3 4 0 M25 22 q2 -3 4 0", fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-linecap": "round" }, g);
    },
    magnet(g) {
      s("path", { d: "M8 6 V16 A8 8 0 0 0 24 16 V6", fill: "none", stroke: INK, "stroke-width": 9, "stroke-linecap": "butt" }, g);
      s("path", { d: "M8 6 V16 A8 8 0 0 0 24 16 V6", fill: "none", stroke: "#d8443a", "stroke-width": 6, "stroke-linecap": "butt" }, g);
      s("rect", { x: 5, y: 3, width: 6, height: 7, fill: "#e8e8e4", stroke: INK, "stroke-width": 1.4 }, g);
      s("rect", { x: 21, y: 3, width: 6, height: 7, fill: "#e8e8e4", stroke: INK, "stroke-width": 1.4 }, g);
    },
    swap(g) {
      s("path", at({ d: "M5 11 H24 M19 6 L25 11 L19 16", fill: "none", stroke: INK, "stroke-width": 2.6 }), g);
      s("path", at({ d: "M27 22 H8 M13 17 L7 22 L13 27", fill: "none", stroke: "#c9302c", "stroke-width": 2.6 }), g);
    },
    bribe(g) {
      s("circle", at({ cx: 9, cy: 12, r: 6, fill: "url(#g-coin)" }), g);
      s("path", at({ d: "M16 12 H21 M19 9 L22 12 L19 15", fill: "none" }), g);
      s("circle", at({ cx: 25, cy: 8, r: 3.5, fill: "#e3b48a" }), g);
      s("path", at({ d: "M19 29 V19 Q25 15 31 19 V29 Z", fill: "#f4ecd8" }), g);
    },
    spilled(g) {
      s("path", at({ d: "M5 6 L16 8 L13 20 L6 18 Z", fill: "rgb(207 233 227 / 0.8)", transform: "rotate(-12 10 12)" }), g);
      s("path", { d: "M14 21 Q20 19 26 23 Q31 27 24 29 Q14 30 10 27 Q8 24 14 21 Z", fill: "#e0a030", stroke: INK, "stroke-width": 1.4 }, g);
    },
    penny(g) {
      s("circle", at({ cx: 16, cy: 16, r: 12, fill: "#c27a3e" }), g);
      s("circle", { cx: 16, cy: 16, r: 8, fill: "none", stroke: "#8a4f22", "stroke-width": 1.4 }, g);
      s("path", { d: "M16 10 l1.8 4 l4.2 .4 l-3.2 2.8 l1 4.2 l-3.8 -2.2 l-3.8 2.2 l1 -4.2 l-3.2 -2.8 l4.2 -.4 z", fill: "#f0c890", stroke: "#8a4f22", "stroke-width": 0.8 }, g);
    },
    horseshoe(g) {
      s("path", { d: "M8 5 V17 A8 8 0 0 0 24 17 V5", fill: "none", stroke: INK, "stroke-width": 8, "stroke-linecap": "butt" }, g);
      s("path", { d: "M8 5 V17 A8 8 0 0 0 24 17 V5", fill: "none", stroke: "#b8bec4", "stroke-width": 5, "stroke-linecap": "butt" }, g);
      [[8, 9], [8, 15], [10, 22], [24, 9], [24, 15], [22, 22]].forEach((d) => s("circle", { cx: d[0], cy: d[1], r: 1, fill: INK }, g));
    },
    more(g) {
      s("rect", at({ x: 5, y: 5, width: 22, height: 22, rx: 5, fill: "#f4ecd8", transform: "rotate(-14 16 16)" }), g);
      [[11, 11], [21, 11], [16, 16], [11, 21], [21, 21]].forEach((d) => s("circle", { cx: d[0], cy: d[1], r: 1.9, fill: INK, transform: "rotate(-14 16 16)" }, g));
    },
    filings(g) {
      [[6, 20], [9, 23], [12, 18], [15, 24], [18, 16], [21, 22], [24, 14], [10, 14], [20, 10], [26, 20], [14, 10], [7, 27], [17, 28]].forEach((d, i) =>
        s("rect", { x: d[0], y: d[1], width: 3.4, height: 1.6, fill: INK, transform: `rotate(${(i * 47) % 180} ${d[0]} ${d[1]})` }, g));
      s("path", { d: "M4 7 q12 -8 24 0", fill: "none", stroke: "#d8443a", "stroke-width": 3, "stroke-linecap": "round" }, g);
    },
    lodestone(g) {
      s("circle", { cx: 16, cy: 17, r: 14, fill: "#f2b35a", opacity: 0.35 }, g);
      s("circle", { cx: 16, cy: 17, r: 11, fill: "#f2b35a", opacity: 0.35 }, g);
      s("path", at({ d: "M6 22 L9 12 L17 7 L26 12 L27 22 L17 27 Z", fill: "#4a4e55" }), g);
      s("path", { d: "M9 12 L17 16 L26 12 M17 16 V27", fill: "none", stroke: "#8a909a", "stroke-width": 1.3 }, g);
    },
    tipjar(g) {
      s("path", at({ d: "M9 8 H23 L24 12 V27 Q24 29 22 29 H10 Q8 29 8 27 V12 Z", fill: "rgb(207 233 227 / 0.55)" }), g);
      s("rect", at({ x: 8, y: 4, width: 16, height: 5, rx: 1.5, fill: BRASS }), g);
      [[13, 25], [19, 25], [16, 21]].forEach((d) => s("ellipse", { cx: d[0], cy: d[1], rx: 3.6, ry: 1.7, fill: "url(#g-coin)", stroke: INK, "stroke-width": 1 }, g));
    },
    showdoor(g) {
      s("path", at({ d: "M7 29 V11 Q7 4 16 4 Q25 4 25 11 V29 Z", fill: "#8a5a34" }), g);
      s("path", { d: "M11 29 V13 Q11 9 16 9 Q21 9 21 13 V29", fill: "none", stroke: INK, "stroke-width": 1.2 }, g);
      s("circle", { cx: 21, cy: 20, r: 1.6, fill: BRASS, stroke: INK, "stroke-width": 0.8 }, g);
      s("path", at({ d: "M1 20 H9 M6 17 L9 20 L6 23", fill: "none", stroke: "#c9302c", "stroke-width": 2.2 }), g);
    },
    // trick and tag badges
    coaster(g) {
      s("circle", at({ cx: 16, cy: 16, r: 12, fill: "#d9b27a" }), g);
      s("circle", { cx: 16, cy: 16, r: 7, fill: "none", stroke: "#8a5a34", "stroke-width": 1.6 }, g);
      s("circle", { cx: 16, cy: 16, r: 2.4, fill: "#8a5a34" }, g);
    },
    bubble(g) {
      s("path", at({ d: "M4 6 H28 V21 H17 L10 28 V21 H4 Z", fill: "#f4ecd8" }), g);
      [[10, 13.5], [16, 13.5], [22, 13.5]].forEach((d) => s("circle", { cx: d[0], cy: d[1], r: 1.7, fill: INK }, g));
    },
    ace(g) {
      s("rect", at({ x: 7, y: 3, width: 18, height: 26, rx: 3, fill: "#fbf4e0" }), g);
      s("path", { d: "M16 9 l5 7 l-5 7 l-5 -7 z", fill: "#c0392b" }, g);
    },
    anchor(g) {
      s("circle", { cx: 16, cy: 7, r: 3, fill: "none", stroke: "#e0c060", "stroke-width": 2.4 }, g);
      s("path", { d: "M16 10 V27 M9 15 H23 M6 20 Q8 27 16 27 Q24 27 26 20", fill: "none", stroke: "#e0c060", "stroke-width": 2.6, "stroke-linecap": "round" }, g);
    },
    lock(g) {
      s("path", { d: "M10 14 V10 Q10 4 16 4 Q22 4 22 10 V14", fill: "none", stroke: "#cfd2d6", "stroke-width": 3 }, g);
      s("rect", at({ x: 6, y: 14, width: 20, height: 14, rx: 3, fill: BRASS }), g);
      s("circle", { cx: 16, cy: 21, r: 2.2, fill: INK }, g);
    },
    seal(g) {
      s("path", { d: "M16 3 L20 6 L25 6 L26 11 L29 15 L26 19 L25 25 L20 25 L16 29 L12 25 L7 25 L6 19 L3 15 L6 11 L7 6 L12 6 Z", fill: "#a8222a", stroke: "#5a0f16", "stroke-width": 1.4 }, g);
    },
    puddle(g) {
      s("path", { d: "M5 18 Q8 8 18 10 Q29 11 27 20 Q24 28 14 27 Q4 26 5 18 Z", fill: "#e0a030", stroke: INK, "stroke-width": 1.4 }, g);
      s("path", { d: "M10 16 Q14 13 18 15", fill: "none", stroke: "#fbe6a8", "stroke-width": 2, "stroke-linecap": "round" }, g);
    },
    coin(g) {
      s("circle", { cx: 16, cy: 16, r: 12, fill: "url(#g-coin)", stroke: "#6a4a10", "stroke-width": 1.8 }, g);
      s("circle", { cx: 16, cy: 16, r: 8, fill: "none", stroke: "#a87a18", "stroke-width": 1.4 }, g);
    },
    tilt(g) {
      s("path", at({ d: "M16 3 L27 17 H20 V29 H12 V17 H5 Z", fill: "#f2b35a" }), g);
    },
  };
  function icon(id, size, x, y) {
    const g = s("g", null);
    const inner = s("g", { transform: `translate(${x || 0} ${y || 0}) scale(${(size || 32) / 32})` }, g);
    (ICONS[id] || ICONS.coin)(inner);
    return g;
  }

  // ------------------------------------------------------------------ kitty jar (glass jar, coins by level)
  function jarShape() { return "M-24 -26 Q-30 -22 -30 -12 V28 Q-30 36 -22 36 H22 Q30 36 30 28 V-12 Q30 -22 24 -26 Z"; }
  function buildJar(parent, id) {
    const g = s("g", null, parent);
    const clip = s("clipPath", { id: id + "-clip" }, g);
    s("path", { d: jarShape() }, clip);
    s("path", { d: jarShape(), fill: "rgb(30 20 12 / 0.55)" }, g);
    const fill = s("g", { "clip-path": `url(#${id}-clip)` }, g);
    const coins = s("g", null, fill);
    s("path", { d: jarShape(), fill: "url(#g-glass)", stroke: "#cfe9e3", "stroke-opacity": 0.7, "stroke-width": 2.4 }, g);
    s("rect", { x: -26, y: -34, width: 52, height: 9, rx: 3, fill: "url(#g-brass)", stroke: "#4a3510", "stroke-width": 1.6 }, g);
    s("line", { x1: -20, y1: -14, x2: -20, y2: 20, stroke: "#fff", "stroke-opacity": 0.35, "stroke-width": 3, "stroke-linecap": "round" }, g);
    return { g, coins };
  }
  // Fill the jar: rows of coins up to a fraction 0..1 of the jar's height.
  function fillJar(coins, frac) {
    while (coins.firstChild) coins.removeChild(coins.firstChild);
    const rows = Math.round(Math.max(0, Math.min(1, frac)) * 9);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 4; c++) {
        const x = -21 + c * 14 + (r % 2 ? 6 : 0), y = 32 - r * 6;
        s("ellipse", { cx: x, cy: y, rx: 7.5, ry: 3.6, fill: "url(#g-coin)", stroke: "#6a4a10", "stroke-width": 1 }, coins);
      }
    }
  }

  window.SB_ART = { s, buildDefs, buildTable, buildJar, fillJar, portrait, icon, lighten, shade, mulberry32 };
})();
