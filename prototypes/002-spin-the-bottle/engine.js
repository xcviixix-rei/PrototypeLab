// 002 · Spin the Bottle v3: the three.js engine layer. No game rules in here.
// Renderer, camera rig and rooms, canvas textures (the v2 SVG art rasterised through blob URLs),
// raycast picking, the hotspot registry (one DOM focus button per scene object), tooltip, floaters, coins.
import * as THREE from "./vendor/three.module.min.js";

export { THREE };
const A = window.SB_ART;
const { PLAYERS } = window.SB_DATA;
const V3 = THREE.Vector3;
const D2R = Math.PI / 180;

export const E = {
  stage: null, renderer: null, scene: null, camera: null, lamp: null,
  W: 1280, H: 720,
  reduce: !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches),
  rig: { pitch: 66, fov: 30, dist: 90, lookZ: 0.6 },
  rooms: {}, room: "table", ticks: [], push: 0, pushTarget: 0, move: null, now: 0,
  tipOn: true, hotState: {}, frame: 0,
};

const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };

// ------------------------------------------------------------------ init
export function initEngine(stage) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    if (!renderer.getContext()) return false;
  } catch (e) { return false; }
  E.stage = stage;
  E.renderer = renderer;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.className = "gl";
  stage.prepend(renderer.domElement);

  const scene = E.scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b120c);
  scene.fog = new THREE.Fog(0x1b120c, 92, 150);
  E.camera = new THREE.PerspectiveCamera(E.rig.fov, 16 / 9, 1, 400);

  E.rooms.table = { origin: new V3(0, 0, 0), group: new THREE.Group() };
  E.rooms.door = { origin: new V3(170, 0, 0), group: new THREE.Group() };
  E.rooms.shop = { origin: new V3(0, 0, -170), group: new THREE.Group() };
  for (const k in E.rooms) { E.rooms[k].group.position.copy(E.rooms[k].origin); scene.add(E.rooms[k].group); }

  scene.add(new THREE.HemisphereLight(0xffd9a8, 0x20140c, 0.8));
  const lamp = E.lamp = new THREE.SpotLight(0xffc27a, 460, 0, 0.95, 0.95, 1.4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.03;
  lamp.shadow.camera.near = 8;
  lamp.shadow.camera.far = 90;
  scene.add(lamp, lamp.target);

  const pose = rigPose("table", 0);
  setCamera(pose);
  E.cur = pose;

  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();
  buildDom();
  if (window.matchMedia) { const mq = matchMedia("(prefers-reduced-motion: reduce)"); const on = () => { E.reduce = mq.matches; E.dirty = true; }; mq.addEventListener ? mq.addEventListener("change", on) : mq.addListener(on); }
  requestAnimationFrame(loop);
  return true;
}

function resize() {
  const w = Math.max(320, E.stage.clientWidth), h = Math.max(180, E.stage.clientHeight);
  E.W = w; E.H = h;
  E.renderer.setSize(w, h, false);
  E.camera.aspect = w / h;
  E.camera.updateProjectionMatrix();
  E.dirty = true;
}

// ------------------------------------------------------------------ camera rig and rooms
function rigPose(room, push) {
  const o = E.rooms[room].origin, r = E.rig, p = r.pitch * D2R;
  const look = new V3(o.x, o.y, o.z + r.lookZ);
  const d = r.dist * (1 - 0.05 * push);
  const pos = look.clone().add(new V3(0, Math.sin(p) * d, Math.cos(p) * d));
  const lamp = new V3(o.x - 1.5, o.y + 26, o.z - 1.5);
  return { look, pos, lamp, tgt: new V3(o.x, o.y, o.z) };
}
function setCamera(p) {
  E.camera.position.copy(p.pos);
  E.camera.lookAt(p.look);
  E.camera.updateMatrixWorld();
  E.lamp.position.copy(p.lamp);
  E.lamp.target.position.copy(p.tgt);
  E.lamp.target.updateMatrixWorld();
}
const smooth = (t) => t * t * (3 - 2 * t);

// Moves the camera (and the lamp with it) to a room. Resolves when done. A cut under reduced motion.
export function goRoom(name, instant) {
  const from = E.cur, to = rigPose(name, 0);
  const same = E.room === name && !E.move;
  if (!same) {
    // the old tooltip and focus belong to the old room
    E.hadFocus = !!(E.focusLayer && E.focusLayer.contains(document.activeElement));
    hideTip(); hot.hover = null; hot.focus = null;
    if (E.hadFocus) document.activeElement.blur();
    E.arrive = E.arrive || E.hadFocus || !!E.kbd;
  }
  E.room = name;
  E.pushTarget = 0; E.push = 0;
  const old = E.move; E.move = null;
  if (old) old.resolve();
  if (instant || E.reduce || same) {
    E.move = null; E.cur = to; setCamera(to); E.dirty = true;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    E.move = { t0: performance.now(), dur: 650, from, to, resolve };
    fade(true);
  });
}
function fade(on) {
  const f = E.fade;
  if (!f) return;
  f.style.transitionDuration = on ? "300ms" : "300ms";
  f.style.opacity = on ? "0.9" : "0";
  if (on) setTimeout(() => { if (E.move) return; f.style.opacity = "0"; }, 700);
}
export function setPush(v) { E.pushTarget = E.reduce ? 0 : v; }
export function addTick(fn) { E.ticks.push(fn); }

// ------------------------------------------------------------------ textures
let pending = 0, waiters = [];
function doneOne() { E.dirty = true; pending--; if (pending <= 0) { pending = 0; const w = waiters; waiters = []; w.forEach((f) => f()); } }
export function whenReady() { return pending ? new Promise((r) => waiters.push(r)) : Promise.resolve(); }

export function canvasTex(w, h, draw, opts) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d");
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts && opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
  t.userData = { canvas: c, ctx: x, w, h };
  return t;
}
// Rasterises a piece of the v2 SVG art (no network: a blob URL) and calls cb(img) when it is ready.
export function svgImage(build, wpx, hpx, vb, cb) {
  const svg = A.s("svg", { width: wpx, height: hpx, viewBox: `0 0 ${vb[0]} ${vb[1]}` });
  A.buildDefs(svg, PLAYERS);
  build(svg);
  const xml = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
  pending++;
  const img = new Image();
  img.onload = () => { try { cb(img); } finally { URL.revokeObjectURL(url); doneOne(); } };
  img.onerror = () => { URL.revokeObjectURL(url); doneOne(); };
  img.src = url;
}
const cache = new Map();
function cached(key, make) { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); }

// A sticker: the icon with a cream outline, on a transparent square.
export function iconTex(id) {
  return cached("icon:" + id, () => {
    const S = 192;
    const t = canvasTex(S, S, () => {});
    svgImage((svg) => svg.appendChild(A.icon(id, 32)), 144, 144, [32, 32], (img) => {
      const x = t.userData.ctx;
      const tmp = document.createElement("canvas"); tmp.width = tmp.height = S;
      const tx = tmp.getContext("2d");
      tx.drawImage(img, 24, 24, 144, 144);
      tx.globalCompositeOperation = "source-in"; tx.fillStyle = "#f3e6cc"; tx.fillRect(0, 0, S, S);
      x.clearRect(0, 0, S, S);
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; x.drawImage(tmp, Math.cos(a) * 5, Math.sin(a) * 5); }
      x.drawImage(img, 24, 24, 144, 144);
      t.needsUpdate = true;
    });
    return t;
  });
}
// A standee board: seat-colour board, brass frame, the v2 portrait. Bosses get crimson, a gold frame and a crest.
export function boardTex(portraitId, color, boss) {
  return cached(`board:${portraitId}:${boss ? 1 : 0}`, () => {
    const W = 256, H = 320;
    const paint = (x, img) => {
      x.clearRect(0, 0, W, H);
      const rr = (inset) => { x.beginPath(); x.roundRect(inset, inset, W - 2 * inset, H - 2 * inset, 22 - inset * 0.5); };
      rr(0); x.fillStyle = boss ? "#e8c04a" : "#c9a24a"; x.fill();
      rr(7); x.fillStyle = boss ? "#4a0e14" : "#3a2515"; x.fill();
      rr(14);
      const g = x.createLinearGradient(0, 0, 0, H);
      const base = boss ? "#b3262e" : color;
      g.addColorStop(0, A.lighten(base, 0.18)); g.addColorStop(1, A.shade(base, 0.7));
      x.fillStyle = g; x.fill();
      x.save(); rr(14); x.clip();
      if (img) x.drawImage(img, 14, boss ? 62 : 44, 228, 228);
      x.restore();
      if (boss) { // gold crest: a small crown, no word
        x.fillStyle = "#e8c04a"; x.strokeStyle = "#4a0e14"; x.lineWidth = 3;
        x.beginPath(); x.moveTo(98, 52); x.lineTo(104, 26); x.lineTo(118, 40); x.lineTo(128, 18); x.lineTo(138, 40); x.lineTo(152, 26); x.lineTo(158, 52); x.closePath(); x.fill(); x.stroke();
      }
    };
    const t = canvasTex(W, H, (x) => paint(x, null));
    svgImage((svg) => svg.appendChild(A.portrait(portraitId)), 228, 228, [100, 100], (img) => { paint(t.userData.ctx, img); t.needsUpdate = true; });
    return t;
  });
}
// Parchment poster with the boss portrait only (the shop wall).
export function posterTex(portraitId) {
  return cached("poster:" + portraitId, () => {
    const W = 256, H = 340;
    const paint = (x, img) => {
      x.clearRect(0, 0, W, H);
      x.fillStyle = "#b3262e"; x.fillRect(0, 0, W, H);
      x.fillStyle = "#e9d6a6"; x.fillRect(10, 10, W - 20, H - 20);
      x.fillStyle = "rgb(120 80 30 / 0.18)"; for (let i = 0; i < 40; i++) x.fillRect((i * 53) % W, (i * 97) % H, 30, 2);
      x.fillStyle = "#c9b27a"; x.fillRect(28, 28, W - 56, W - 56);
      if (img) x.drawImage(img, 28, 28, W - 56, W - 56);
      x.strokeStyle = "#4a0e14"; x.lineWidth = 4; x.strokeRect(28, 28, W - 56, W - 56);
      x.fillStyle = "#4a0e14"; for (let i = 0; i < 3; i++) x.fillRect(46, 268 + i * 18, W - 92 - (i === 2 ? 60 : 0), 7); // blank text lines: no words
    };
    const t = canvasTex(W, H, (x) => paint(x, null));
    svgImage((svg) => svg.appendChild(A.portrait(portraitId)), 200, 200, [100, 100], (img) => { paint(t.userData.ctx, img); t.needsUpdate = true; });
    return t;
  });
}
// Small text textures (numbers, letters). The key must be unique per look.
// Small number textures: at most 60 are kept (least recently used out, GPU memory freed).
const labelOrder = [];
export function labelTex(key, w, h, draw) {
  const k = "label:" + key, capped = /^(num|slate):/.test(key);
  const i = labelOrder.indexOf(k);
  if (i >= 0) labelOrder.splice(i, 1);
  if (capped) labelOrder.push(k);
  const t = cached(k, () => canvasTex(w, h, draw));
  while (labelOrder.length > 60) { const old = labelOrder.shift(); const ot = cache.get(old); if (ot && ot !== t) { ot.dispose(); cache.delete(old); } }
  return t;
}
export function numberTex(text, o) {
  o = o || {};
  return labelTex(`num:${text}:${o.bg || ""}:${o.fg || ""}:${o.round ? 1 : 0}`, 256, 128, (x, w, hh) => {
    if (o.bg) {
      x.fillStyle = o.bg;
      if (o.round) { x.beginPath(); x.roundRect(4, 4, w - 8, hh - 8, 22); x.fill(); x.strokeStyle = o.rim || "#7a5420"; x.lineWidth = 6; x.stroke(); }
      else x.fillRect(0, 0, w, hh);
    }
    x.fillStyle = o.fg || "#f3e6cc"; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = `800 ${o.size || 84}px ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif`;
    x.fillText(text, w / 2, hh / 2 + 4);
  });
}
export function disposeTex() { /* textures live for the page; nothing to free in a prototype */ }

// ------------------------------------------------------------------ tint (hover glow, dim, pulse)
function mats(obj) {
  const out = [];
  obj.traverse((o) => {
    if (!o.isMesh || o.userData.noTint) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && !out.includes(m)) out.push(m);
  });
  return out;
}
const GREY = new THREE.Color(0.5, 0.5, 0.52);
export function tint(obj, mode, k) {
  k = k == null ? 1 : k;
  for (const m of mats(obj)) {
    const b = m.userData.base || (m.userData.base = { color: m.color ? m.color.clone() : null, em: m.emissive ? m.emissive.clone() : null, ei: m.emissiveIntensity });
    if (m.color && b.color) m.color.copy(b.color);
    if (m.emissive && b.em) { m.emissive.copy(b.em); m.emissiveIntensity = b.ei; }
    if (mode === "dim") {
      if (m.color && b.color) { m.color.lerp(GREY, 0.6).multiplyScalar(0.4); }
      if (m.emissive && b.em) m.emissiveIntensity = b.ei * 0.08;
    } else if (mode === "glow") {
      if (m.userData.keepMap) { m.color.multiplyScalar(1.1); } // standee portraits keep their colours; the rim does the glowing
      else if (m.emissive) { m.emissive.setRGB(0.72, 0.46, 0.14); m.emissiveIntensity = 0.55 * k; }
      else if (m.color && b.color) m.color.multiplyScalar(1 + 0.4 * k);
    }
  }
}

// ------------------------------------------------------------------ DOM: tooltip, floaters, focus layer
export const hot = { list: [], byId: new Map(), hover: null, focus: null, handlers: null, hoverTimer: 0, shown: null };
function buildDom() {
  const host = E.stage.querySelector("#layers") || E.stage;
  E.fade = el("div", "fade", host);
  E.focusLayer = el("div", "focuslayer", host);
  E.floaters = el("div", "floaters", host);
  E.tip = el("div", "tip", host);
  E.tip.setAttribute("role", "tooltip");
  E.tip.hidden = true;
  const c = E.renderer.domElement;
  c.addEventListener("pointermove", onPointerMove);
  c.addEventListener("pointerleave", () => setHover(null));
  c.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("keydown", (ev) => { if (ev.key !== "Escape") E.kbd = true; }, true);
  document.addEventListener("pointerdown", () => { E.kbd = false; }, true);
}

// Registers a hotspot. obj: Object3D (or a function returning one). el: an existing DOM element, else a focus button is made.
export function addHot(h) {
  h.active = h.active || (() => true);
  hot.byId.set(h.id, h);
  hot.list.push(h);
  if (!h.el) {
    const b = el("button", "focus", E.focusLayer);
    b.type = "button";
    b.dataset.hot = h.id;
    b.addEventListener("click", () => activate(h.id));
    h.el = b; h.scene = true;
  } else {
    h.el.addEventListener("click", () => activate(h.id));
  }
  h.el.addEventListener("focus", () => { setFocus(h.id); });
  h.el.addEventListener("blur", () => { if (hot.focus === h.id) setFocus(null); });
  if (!h.scene) {
    h.el.addEventListener("pointerenter", () => setHover(h.id));
    h.el.addEventListener("pointerleave", () => { if (hot.hover === h.id) setHover(null); });
  }
  return h;
}
export function sortFocus() {
  [...hot.list].filter((h) => h.scene).sort((a, b) => a.order - b.order).forEach((h) => E.focusLayer.appendChild(h.el));
}
export function activate(id) {
  const h = hot.byId.get(id);
  if (!h || !h.active() || E.move) return;
  hot.handlers.click(id);
  E.dirty = true;
  afterActivate(h);
}
// After a click the old tooltip may be wrong: show what is under the pointer now (or the focused stop), else nothing.
function afterActivate(h) {
  hideTip();
  const viaPointer = hot.hover === h.id && h.scene;
  hot.hover = null;
  requestAnimationFrame(() => {
    if (E.move) return;
    if (viaPointer && lastMove) { const id = pickAt(lastMove.clientX, lastMove.clientY); if (id) { hot.hover = id; showTip(id); } return; }
    if (hot.focus) { const f = hot.byId.get(hot.focus); if (f && f.active()) showTip(hot.focus); }
  });
}
// Called by the game after state changes: drop or refresh the tooltip that is showing.
export function refreshTip() {
  if (!hot.shown) return;
  const h = hot.byId.get(hot.shown);
  if (!h || !h.active() || (h.scene && h.room !== E.room) || E.move) { hideTip(); return; }
  showTip(hot.shown);
}
function objOf(h) { return typeof h.obj === "function" ? h.obj() : h.obj; }

// ---- picking
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pickList() {
  const list = [], owner = new Map();
  for (const h of hot.list) {
    if (!h.scene || !h.active() || h.room !== E.room) continue;
    const o = objOf(h);
    if (!o) continue;
    o.traverseVisible((m) => { if (m.isMesh && !m.userData.noPick) { list.push(m); owner.set(m, h.id); } });
  }
  if (E.extraPick) for (const x of E.extraPick()) { list.push(x.mesh); owner.set(x.mesh, x.id); }
  return { list, owner };
}
function pickAt(cx, cy) {
  const r = E.renderer.domElement.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, E.camera);
  const { list, owner } = pickList();
  const hits = ray.intersectObjects(list, false);
  for (const h of hits) {
    const id = owner.get(h.object);
    if (id) return id;
  }
  return null;
}
let moveRaf = 0, lastMove = null;
function onPointerMove(e) {
  lastMove = e;
  if (moveRaf) return;
  moveRaf = requestAnimationFrame(() => {
    moveRaf = 0;
    if (!lastMove || E.move) return;
    const id = pickAt(lastMove.clientX, lastMove.clientY);
    setHover(id);
  });
}
function onPointerDown(e) {
  if (e.button !== 0 || E.move) return;
  E.arrive = false;
  const id = pickAt(e.clientX, e.clientY);
  if (hot.handlers.pointer) hot.handlers.pointer(id);
  if (id) activate(id);
}
export function setHover(id) {
  if (hot.hover === id) return;
  hot.hover = id; E.dirty = true;
  clearTimeout(hot.hoverTimer);
  const c = E.renderer.domElement;
  const h = id && hot.byId.get(id);
  c.style.cursor = h && hot.handlers.clickable(id) ? "pointer" : "default";
  if (!id) { if (!hot.focus) hideTip(); else showTip(hot.focus); return; }
  hot.hoverTimer = setTimeout(() => { if (hot.hover === id) showTip(id); }, 120);
}
function setFocus(id) {
  hot.focus = id; E.dirty = true;
  if (id) showTip(id); else if (!hot.hover) hideTip();
  else showTip(hot.hover);
}
export function hideTip() { if (E.tip) E.tip.hidden = true; hot.shown = null; }

function tipLabel(t) { return [t.title, t.meta, ...(t.lines || []).map((l) => (typeof l === "string" ? l : l.text))].filter(Boolean).join(". "); }
export function refreshLabels() {
  for (const h of hot.list) {
    if (!h.scene || !h.active()) continue;
    const t = hot.handlers.tip(h.id);
    h.el.setAttribute("aria-label", t ? tipLabel(t) : h.id);
  }
}
export function showTip(id) {
  const h = hot.byId.get(id);
  if (!h || !E.tipOn) { hideTip(); return; }
  const t = hot.handlers.tip(id);
  if (!t) { hideTip(); return; }
  const tp = E.tip;
  tp.replaceChildren();
  const head = el("div", "tip-h", tp);
  if (t.swatch) { const s = el("span", "sw", head); s.style.background = t.swatch; }
  if (t.icon) {
    const sv = A.s("svg", { viewBox: "0 0 32 32", width: 20, height: 20, "aria-hidden": "true" });
    sv.appendChild(A.icon(t.icon, 32));
    head.appendChild(sv);
  }
  el("b", "", head).textContent = t.title;
  if (t.meta) el("span", "meta", head).textContent = t.meta;
  for (const l of t.lines || []) el("div", "tip-l" + (l.warn ? " warn" : ""), tp).textContent = typeof l === "string" ? l : l.text;
  tp.hidden = false;
  hot.shown = id;
  if (h.scene) h.el.setAttribute("aria-label", tipLabel(t));
  placeTip(h);
}
function stageRectOf(h) {
  const sr = E.stage.getBoundingClientRect();
  let r;
  if (h.scene) r = h.rect || sceneRect(h);
  else { const b = h.el.getBoundingClientRect(); r = { x0: b.left - sr.left, y0: b.top - sr.top, x1: b.right - sr.left, y1: b.bottom - sr.top }; }
  return r;
}
function placeTip(h) {
  const tp = E.tip, W = E.stage.clientWidth, H = E.stage.clientHeight;
  const w = tp.offsetWidth, hh = tp.offsetHeight;
  const a = stageRectOf(h);
  if (!a) return;
  const cx = (a.x0 + a.x1) / 2, cy = (a.y0 + a.y1) / 2, g = 12;
  const av = E.avoid ? E.avoid() : null;
  const cand = {
    right: [a.x1 + g, cy - hh / 2], left: [a.x0 - g - w, cy - hh / 2],
    above: [cx - w / 2, a.y0 - g - hh], below: [cx - w / 2, a.y1 + g],
  };
  const sr = E.stage.getBoundingClientRect();
  const hud = ["snd", "how", "board", "plaque"].map((i) => document.getElementById(i)).filter((n) => n && n !== h.el).map((n) => { const r = n.getBoundingClientRect(); return { x0: r.left - sr.left - 4, y0: r.top - sr.top - 4, x1: r.right - sr.left + 4, y1: r.bottom - sr.top + 4 }; });
  const hitsHud = (p) => hud.some((r) => p[0] < r.x1 && p[0] + w > r.x0 && p[1] < r.y1 && p[1] + hh > r.y0);
  let pick = null;
  const isMat = /^s?mat\d$/.test(h.id);
  if (h.ring && av) {
    // objects on the ring: the tooltip goes outside the ring's projected ellipse, on the side with more room
    const right = W - (av.cx + av.rx) >= av.cx - av.rx;
    pick = [right ? av.cx + av.rx + g : av.cx - av.rx - g - w, av.cy - hh / 2];
  } else {
    let order;
    if (isMat) order = ["above", "left", "right", "below"];
    else if (av) {
      const vx = (cx - av.cx) / av.rx, vy = (cy - av.cy) / av.ry;
      const horiz = Math.abs(vx) > Math.abs(vy) * 0.6;
      if (horiz) order = vx >= 0 ? ["right", "above", "below", "left"] : ["left", "above", "below", "right"];
      else order = vy >= 0 ? ["below", "right", "left", "above"] : ["above", "right", "left", "below"];
    } else order = ["above", "right", "left", "below"];
    const fits = (p) => p[0] >= 4 && p[1] >= 4 && p[0] + w <= W - 4 && p[1] + hh <= H - 4;
    const hitsRing = (p) => {
      if (!av || isMat) return false;
      const pts = [];
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) pts.push([p[0] + (w * i) / 4, p[1] + (hh * j) / 4]);
      return pts.some(([x, y]) => ((x - av.cx) / av.rx) ** 2 + ((y - av.cy) / av.ry) ** 2 < 1);
    };
    for (const k of order) if (fits(cand[k]) && !hitsRing(cand[k]) && !hitsHud(cand[k])) { pick = cand[k]; break; }
    if (!pick) for (const k of order) if (fits(cand[k]) && !hitsHud(cand[k])) { pick = cand[k]; break; }
    if (!pick) for (const k of order) if (!hitsRing(cand[k])) { pick = cand[k]; break; }
    if (!pick) pick = cand[order[0]];
  }
  const x = Math.max(4, Math.min(W - w - 4, pick[0])), y = Math.max(4, Math.min(H - hh - 4, pick[1]));
  tp.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

// ---- projection helpers (stage pixels)
const tmpV = new V3();
export function toScreen(v) {
  tmpV.copy(v).project(E.camera);
  return { x: (tmpV.x * 0.5 + 0.5) * E.W, y: (-tmpV.y * 0.5 + 0.5) * E.H };
}
const box = new THREE.Box3(), bb = new THREE.Box3();
function visibleBox(obj, out) {
  out.makeEmpty();
  obj.updateWorldMatrix(true, false);
  obj.traverseVisible((m) => {
    if (!m.isMesh || m.userData.noRect) return;
    const g = m.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    m.updateWorldMatrix(true, false);
    bb.copy(g.boundingBox).applyMatrix4(m.matrixWorld);
    out.union(bb);
  });
  return out;
}
const corner = new V3();
function sceneRect(h) {
  if (h.rectFn) { return (h.rect = h.rectFn()); }
  const o = objOf(h);
  if (!o) return null;
  visibleBox(o, box);
  if (box.isEmpty()) return null;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
    const s = toScreen(corner);
    x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x); y1 = Math.max(y1, s.y);
  }
  if (h.pad) { x0 -= h.pad; y0 -= h.pad; x1 += h.pad; y1 += h.pad; }
  const r = { x0, y0, x1, y1 };
  h.rect = r;
  return r;
}
// Called after each render: place the focus buttons over their objects.
function layoutButtons() {
  const act = document.activeElement;
  let lost = null;
  for (const h of hot.list) {
    if (!h.scene) continue;
    const on = h.room === E.room && h.active() && !E.move;
    if (!on) { if (h.el === act && !E.move) lost = h; if (!h.el.hidden) h.el.hidden = true; continue; }
    const r = sceneRect(h);
    if (!r) { h.el.hidden = true; continue; }
    h.el.hidden = false;
    const w = Math.max(18, r.x1 - r.x0), hh = Math.max(18, r.y1 - r.y0);
    h.el.style.transform = `translate(${Math.round(r.x0)}px, ${Math.round(r.y0)}px)`;
    h.el.style.width = Math.round(w) + "px";
    h.el.style.height = Math.round(hh) + "px";
  }
  // the focused stop disappeared (bought, used, sold): move focus to the next stop in order, else the previous one
  if (lost) {
    const vis = hot.list.filter((h) => h.scene && !h.el.hidden && h.room === E.room).sort((a, b) => a.order - b.order);
    const nxt = vis.find((h) => h.order > lost.order) || vis[vis.length - 1];
    if (nxt) nxt.el.focus({ preventScroll: true }); else E.arrive = true; // nothing to move to yet: focus the next room's first stop on arrival
  } else if (E.arrive && !E.move) {
    const vis = hot.list.filter((h) => h.scene && !h.el.hidden && h.room === E.room).sort((a, b) => a.order - b.order);
    if (vis.length) { E.arrive = false; if (!(document.activeElement && document.activeElement.closest && document.activeElement.closest("dialog[open]"))) vis[0].el.focus({ preventScroll: true }); }
  }
}
export function retint() { for (const h of hot.list) h._tint = null; E.dirty = true; }
function updateTints() {
  for (const h of hot.list) {
    if (!h.scene) continue;
    const o = objOf(h);
    if (!o) continue;
    const on = h.room === E.room && h.active();
    let mode = on ? (E.hotState[h.id] || "normal") : "normal";
    if (on && (hot.hover === h.id || hot.focus === h.id) && mode !== "dim") mode = "glow";
    if (mode === "dim" && (hot.hover === h.id || hot.focus === h.id)) mode = "dimglow";
    let k = 1;
    if (mode === "pulse") { k = E.reduce ? 0.7 : 0.55 + 0.45 * Math.sin(E.now / 260); mode = "glow"; }
    if (mode === "dimglow") { mode = "dim"; }
    const key = mode + (mode === "glow" ? Math.round(k * 10) : "");
    if (h._tint !== key || h._tintObj !== o) {
      if (h._tintObj && h._tintObj !== o) { tint(h._tintObj, "normal"); if (h._tintObj.userData.onTint) h._tintObj.userData.onTint("normal"); }
      h._tint = key; h._tintObj = o; tint(o, mode, k); if (o.userData.onTint) o.userData.onTint(mode, k); E.dirty = true; }
  }
}

// ---- floaters (one word or one amount, 1.2 s)
export function floaterAt(text, p, cls) {
  const f = el("div", "floater" + (cls ? " " + cls : ""), E.floaters);
  f.textContent = text;
  f.style.left = Math.round(p.x) + "px";
  f.style.top = Math.round(p.y) + "px";
  setTimeout(() => f.remove(), 1250);
}

// ---- coins (small gold cylinders along an arc)
let coinGeo, coinMat;
const coins = [];
function coinMesh() {
  if (!coinGeo) {
    coinGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.14, 16);
    coinMat = new THREE.MeshStandardMaterial({ color: 0xe8b838, roughness: 0.35, metalness: 0.55, emissive: 0x6a4a08, emissiveIntensity: 0.5 });
  }
  const m = new THREE.Mesh(coinGeo, coinMat);
  m.castShadow = true;
  m.userData.noPick = true; m.userData.noRect = true; m.userData.noTint = true;
  return m;
}
function arcPoint(c, t, out) {
  const u = 1 - t;
  out.set(
    u * u * c.a.x + 2 * u * t * c.m.x + t * t * c.b.x,
    u * u * c.a.y + 2 * u * t * c.m.y + t * t * c.b.y,
    u * u * c.a.z + 2 * u * t * c.m.z + t * t * c.b.z);
  return out;
}
export function flyCoin(from, to, o) {
  o = o || {};
  const m = coinMesh();
  const mid = from.clone().add(to).multiplyScalar(0.5);
  mid.y += o.arc == null ? 9 : o.arc;
  mid.x += (Math.random() - 0.5) * 3;
  const c = { mesh: m, a: from.clone(), b: to.clone(), m: mid, t0: performance.now() + (o.delay || 0), dur: o.dur || 700, spin: 6 + Math.random() * 6, onEnd: o.onEnd, room: o.room };
  if (o.freeze != null) {
    arcPoint(c, o.freeze, m.position);
    m.rotation.set(Math.random() * 1.5, 0, Math.random() * 1.5);
    (o.parent || E.scene).add(m);
    c.frozen = true; coins.push(c);
    return c;
  }
  if (E.reduce) { if (o.onEnd) o.onEnd(); return c; }
  m.visible = false;
  (o.parent || E.scene).add(m);
  coins.push(c);
  return c;
}
export function clearCoins() { for (const c of coins) c.mesh.parent && c.mesh.parent.remove(c.mesh); coins.length = 0; }
function stepCoins(now) {
  for (let i = coins.length - 1; i >= 0; i--) {
    const c = coins[i];
    if (c.frozen) continue;
    const t = (now - c.t0) / c.dur;
    if (t < 0) continue;
    if (t >= 1) { c.mesh.parent && c.mesh.parent.remove(c.mesh); coins.splice(i, 1); if (c.onEnd) c.onEnd(); continue; }
    c.mesh.visible = true;
    arcPoint(c, smooth(t), c.mesh.position);
    c.mesh.rotation.x += 0.2; c.mesh.rotation.z += 0.13;
  }
}
export const coinCount = () => coins.filter((c) => !c.frozen).length;

// ------------------------------------------------------------------ main loop
let last = 0, frames = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
  last = now; E.now = now; E.frame++;
  // camera: transition or the idle pose with the push-in
  if (E.move) {
    const m = E.move, t = Math.min(1, (performance.now() - m.t0) / m.dur), e = smooth(t);
    const p = { look: m.from.look.clone().lerp(m.to.look, e), pos: m.from.pos.clone().lerp(m.to.pos, e), lamp: m.from.lamp.clone().lerp(m.to.lamp, e), tgt: m.from.tgt.clone().lerp(m.to.tgt, e) };
    p.pos.y += Math.sin(Math.PI * e) * 6; // a small arc: the camera "turns"
    setCamera(p); E.cur = p; E.dirty = true;
    if (t >= 1) { const done = m.resolve; E.move = null; E.cur = m.to; setCamera(m.to); E.dirty = true; if (E.fade) E.fade.style.opacity = "0"; done(); }
  } else {
    E.push += (E.pushTarget - E.push) * Math.min(1, dt * 3);
    if (Math.abs(E.push) > 0.001 || E.pushLast) {
      const p = rigPose(E.room, E.push);
      setCamera(p); E.cur = p;
      E.pushLast = Math.abs(E.push) > 0.001;
    }
  }
  for (const f of E.ticks) f(now, dt);
  stepCoins(now);
  updateTints();
  if (Math.abs(E.push - E.pushTarget) > 0.001 || E.pushLast) E.dirty = true;
  if (E.ticks.some((f) => !f.passive) || coins.some((c) => !c.frozen)) E.dirty = true;
  if (!coverOpen() && E.dirty) { E.dirty = false; E.renderer.render(E.scene, E.camera); }
  if (E.frame % 3 === 0 || E.move) {
    for (const h of hot.list) h.rect = null;
    layoutButtons();
    if (hot.shown && E.tipOn && !E.move) { const h = hot.byId.get(hot.shown); if (h) placeTip(h); }
  }
  frames++;
}
let howtoEl, endEl;
let coverFrames = 0;
function coverOpen() {
  howtoEl = howtoEl || document.getElementById("howto"); endEl = endEl || document.getElementById("end");
  const c = !!((howtoEl && howtoEl.open) || (endEl && !endEl.hidden));
  coverFrames = c ? coverFrames + 1 : 0;
  return coverFrames > 30; // a few frames after it opens, so the last state is drawn; then the GPU rests
}
export function renderNow() { E.renderer.render(E.scene, E.camera); }
export function nextFrames(n) { return new Promise((r) => { const s = () => (n-- <= 0 ? r() : requestAnimationFrame(s)); s(); }); }
