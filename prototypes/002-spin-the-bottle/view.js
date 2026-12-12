// 002 · Spin the Bottle v3: the 3D scene. Builds the table, the wedge ring, the bottle, standees,
// props, the shop counter and the door from primitives and canvas textures. No game rules in here:
// main.js tells it what to show (sync*, setBottle, drawRing, ...).
import {
  THREE, E, addHot, hot, canvasTex, iconTex, boardTex, posterTex, numberTex, labelTex, toScreen, floaterAt,
  flyCoin, clearCoins, addTick, goRoom, setPush, retint, sortFocus, tint,
} from "./engine.js";

const A = window.SB_ART;
const V3 = THREE.Vector3;
const D2R = Math.PI / 180;
const R_IN = 5, R_OUT = 12, TABLE_R = 15, R_SEAT = 19.8, SEAT_Y = -3.2, LEAN = -0.5;
const chairAngle = (c) => (180 + 72 * c) % 360;
const polar = (r, a) => [r * Math.sin(a * D2R), -r * Math.cos(a * D2R)];

export const V = { ready: false };
export const JAR = new V3(0, 1.8, -13.8);          // room-local
export const chairPos = (c, r) => { const [x, z] = polar(r || R_SEAT, chairAngle(c)); return new V3(x, 0, z); };

const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.75, metalness: 0 }, o || {}));
function mesh(geo, mat, parent, o) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = !(o && o.noShadow);
  m.receiveShadow = !(o && o.noReceive);
  if (parent) parent.add(m);
  return m;
}

// ------------------------------------------------------------------ textures built in code
function woodTex(seed, w, h, repeat) {
  return canvasTex(w, h, (x) => {
    const rnd = A.mulberry32(seed);
    const g = x.createRadialGradient(w * 0.5, h * 0.46, 10, w * 0.5, h * 0.5, w * 0.7);
    g.addColorStop(0, "#9a6538"); g.addColorStop(0.7, "#7a4a28"); g.addColorStop(1, "#5a3519");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.lineCap = "round";
    for (let i = 0; i < 90; i++) {
      const dark = i % 3 !== 0;
      const x0 = rnd() * w, y0 = rnd() * h, len = w * (0.15 + rnd() * 0.4), bend = (rnd() - 0.5) * 40;
      x.strokeStyle = dark ? "rgba(40,20,8,0.22)" : "rgba(255,220,160,0.10)";
      x.lineWidth = 1 + rnd() * 3;
      x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(x0 + len / 2, y0 + bend, x0 + len, y0 + bend * 0.4); x.stroke();
    }
    if (seed === 2024) { // the table: two knots and a ring stain
      [[w * 0.3, h * 0.72, 18, 12], [w * 0.7, h * 0.3, 14, 10]].forEach((k) => {
        for (let r = 0; r < 3; r++) { x.strokeStyle = `rgba(40,20,8,${0.4 - r * 0.12})`; x.lineWidth = 3; x.beginPath(); x.ellipse(k[0], k[1], k[2] + r * 11, k[3] + r * 8, 0, 0, Math.PI * 2); x.stroke(); }
        x.fillStyle = "rgba(40,20,8,0.45)"; x.beginPath(); x.ellipse(k[0], k[1], k[2], k[3], 0, 0, Math.PI * 2); x.fill();
      });
      x.strokeStyle = "rgba(30,14,4,0.28)"; x.lineWidth = 6; x.beginPath(); x.arc(w * 0.58, h * 0.8, 30, 0, 7); x.stroke();
    }
  }, repeat ? { repeat } : null);
}
const floorTex = () => canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = "#2b1b10"; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "#33200f" : "#2a190d"; x.fillRect(0, i * 64, w, 62); x.fillStyle = "rgba(0,0,0,0.5)"; x.fillRect(0, i * 64 + 62, w, 2); }
}, { repeat: [8, 8] });
const glowTex = (key, rgb) => labelTex("glow:" + key, 128, 128, (x, w, h) => {
  const g = x.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
  g.addColorStop(0, `rgba(${rgb},0.95)`); g.addColorStop(0.5, `rgba(${rgb},0.4)`); g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g; x.fillRect(0, 0, w, h);
});
const letterTex = (ch) => labelTex("letter:" + ch, 128, 128, (x, w, h) => {
  x.fillStyle = "#f6ead0"; x.strokeStyle = "rgba(20,12,6,0.6)"; x.lineWidth = 7; x.lineJoin = "round";
  x.textAlign = "center"; x.textBaseline = "middle"; x.font = `700 96px Georgia, "Palatino Linotype", "Book Antiqua", serif`;
  x.strokeText(ch, w / 2, h / 2 + 6); x.fillText(ch, w / 2, h / 2 + 6);
});
const matTex = (n) => labelTex("mat:" + n, 128, 128, (x, w, h) => {
  const g = x.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
  g.addColorStop(0, "#c9a371"); g.addColorStop(1, "#a98350"); x.fillStyle = g; x.fillRect(0, 0, w, h);
  if (n) { x.fillStyle = "rgba(60,36,14,0.55)"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "700 52px ui-sans-serif, system-ui, sans-serif"; x.fillText(String(n), w / 2, h * 0.66); }
});
const slateTex = (text) => labelTex("slate:" + text, 256, 256, (x, w, h) => {
  const g = x.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h / 2, w * 0.7); g.addColorStop(0, "#3d4340"); g.addColorStop(1, "#222623");
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = "#f3e6cc"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `800 ${text.length > 3 ? 84 : 104}px ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif`;
  x.fillText(text, w / 2, h / 2 + 6);
});
const aceBackTex = () => labelTex("aceback", 128, 160, (x, w, h) => {
  x.fillStyle = "#f4ecd8"; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 12); x.fill();
  x.fillStyle = "#7a1d2a"; x.beginPath(); x.roundRect(14, 14, w - 28, h - 28, 8); x.fill();
  x.strokeStyle = "#e8c04a"; x.lineWidth = 3; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(14, 34 + i * 18); x.lineTo(w - 14, 14 + i * 18); x.stroke(); }
});
const RARITY_COLOR = { common: 0x9aa3a6, uncommon: 0xc9803c, rare: 0xe8c04a };

// ------------------------------------------------------------------ item objects (mat + sticker cut-out)
function starShape() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.22 : 0.5, a = (i / 10) * Math.PI * 2; i ? s.lineTo(Math.sin(a) * r, Math.cos(a) * r) : s.moveTo(Math.sin(a) * r, Math.cos(a) * r); }
  return s;
}
let starGeo = null;
function makeSlot(parent, x, z, o) {
  const size = o.size || 3.4, mr = o.mat || 2.1;
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  const slot = { group: g, has: false, id: null, size };
  const matM = std(0xffffff, { map: o.num != null ? matTex(o.num) : null, roughness: 0.9 });
  if (o.pedestal) { slot.base = mesh(new THREE.CylinderGeometry(mr * 0.8, mr * 0.9, 0.6, 24), std(0x5a3a1c), g); slot.base.position.y = 0.3; }
  else { slot.base = mesh(new THREE.CylinderGeometry(mr, mr, 0.3, 32), matM, g); slot.base.position.y = 0.15; }
  const rimMat = std(RARITY_COLOR.common, { roughness: 0.45, metalness: 0.5 });
  slot.rim = mesh(new THREE.TorusGeometry(mr, 0.13, 8, 36), rimMat, g);
  slot.rim.rotation.x = Math.PI / 2; slot.rim.position.y = o.pedestal ? 0.6 : 0.3;
  starGeo = starGeo || new THREE.ShapeGeometry(starShape());
  slot.star = mesh(starGeo, std(0xe8c04a, { roughness: 0.4, metalness: 0.5, emissive: 0x5a4208, emissiveIntensity: 0.5 }), g, { noShadow: true });
  slot.star.rotation.x = -Math.PI / 2; slot.star.position.set(0, 0.34, mr * 0.55); slot.star.scale.setScalar(0.7); slot.star.visible = false;
  slot.stand = new THREE.Group(); slot.stand.position.y = o.pedestal ? 0.6 : 0.3; slot.stand.position.z = mr * 0.5; g.add(slot.stand);
  const geo = new THREE.PlaneGeometry(size, size); geo.translate(0, size / 2, 0);
  slot.cut = mesh(geo, std(0xffffff, { map: null, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x777777 }), slot.stand);
  slot.cut.rotation.x = LEAN; slot.cut.visible = false;
  slot.tag = null;
  slot.set = (id, rarity) => {
    slot.has = !!id; slot.id = id || null;
    slot.cut.visible = !!id;
    if (id) { const mm = slot.cut.material; mm.map = mm.emissiveMap = iconTex(id); mm.needsUpdate = true; }
    slot.rim.visible = !!id || !o.pedestal;
    const col = id ? RARITY_COLOR[rarity] : 0x7a6a50;
    const m = slot.rim.material; if (m.userData.base) m.userData.base.color.set(col); m.color.set(col);
    slot.star.visible = !!id && rarity === "rare";
    g.visible = !o.pedestal || !!id;
  };
  slot.lift = (v) => { slot.stand.position.y = (o.pedestal ? 0.6 : 0.3) + v; };
  slot.set(null);
  return slot;
}
function makeTag(parent, text, pos, w, hgt) {
  const m = mesh(new THREE.PlaneGeometry(w, hgt), new THREE.MeshBasicMaterial({ map: numberTex(text, { bg: "#efe2bd", fg: "#2a1a0e", round: true, rim: "#7a5420", size: 76 }), transparent: true, toneMapped: false }), parent, { noShadow: true, noReceive: true });
  m.position.copy(pos);
  m.userData.billboard = true; m.userData.noPick = false;
  return m;
}

// ------------------------------------------------------------------ geometry helpers
function sectorGeo(r1, r2, a0, a1, cIn, cOut) {
  const span = a1 - a0, n = Math.max(2, Math.ceil(span / 3));
  const pos = [], col = [], nor = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + (span * i) / n) * D2R, s = Math.sin(a), c = -Math.cos(a);
    pos.push(r1 * s, 0, r1 * c, r2 * s, 0, r2 * c);
    col.push(cIn.r, cIn.g, cIn.b, cOut.r, cOut.g, cOut.b);
    nor.push(0, 1, 0, 0, 1, 0);
  }
  for (let i = 0; i < n; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
function dashGeo(r1, r2, a0, a1) {
  const pos = [], nor = [], idx = [];
  let n = 0;
  for (let a = a0; a + 2 <= a1; a += 4.2) {
    const e = Math.min(a + 2.6, a1);
    for (const ang of [a, e]) { const s = Math.sin(ang * D2R), c = -Math.cos(ang * D2R); pos.push(r1 * s, 0, r1 * c, r2 * s, 0, r2 * c); nor.push(0, 1, 0, 0, 1, 0); }
    const k = n * 4; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); n++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
function arrowGeo(len, wid, head) {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(wid * 0.5, -head); s.lineTo(wid * 0.18, -head); s.lineTo(wid * 0.18, -len); s.lineTo(-wid * 0.18, -len); s.lineTo(-wid * 0.18, -head); s.lineTo(-wid * 0.5, -head); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); // lie flat; the tip points to -z
  return g;
}
const colorOf = (hex) => new THREE.Color(hex);
// the warm lamp greys a mid blue out: the player's wedge gets a deeper, more saturated blue
const boost = (hex) => (hex === "#3b78e0" ? "#1a4fe6" : hex);

// ------------------------------------------------------------------ the scene
let root, shopRoot, doorRoot;
const W = []; // wedges
const seats = []; // chairs
let bottle, bottleBody, ghosts = [], needle, slate, slateMat, slateTexKey = "", jarG, jarFill, tipJarG, lampG;
let tiltG, tiltArrow, filings, anchorG;
let tableTray, shopTray, offerSlots = [], bellG, signG, posterM, barkeep, doorG, doorPivot, doorTag, doorHole;
let ringPlates = [];
let state = { lit: -1, spinning: false, vm: null, layout: [], clo: false };
const billboards = [];

function build() {
  const R = E.rooms.table.group;
  root = R;
  const floor = mesh(new THREE.PlaneGeometry(900, 900), std(0xffffff, { map: floorTex(), roughness: 1 }), E.scene, { noShadow: true });
  floor.rotation.x = -Math.PI / 2; floor.position.y = -8;
  floor.userData.noPick = true;

  // table
  const top = std(0xffffff, { map: woodTex(2024, 1024, 1024), roughness: 0.62 });
  const side = std(0x4a2d17, { roughness: 0.8 });
  const tbl = mesh(new THREE.CylinderGeometry(TABLE_R, TABLE_R, 1.4, 72), [side, top, side], R);
  tbl.position.y = -0.7;
  const rimProf = [[14.9, 0], [15.15, 0.34], [15.75, 0.4], [16.15, 0.02], [16.15, -1.5], [14.9, -1.5]].map((p) => new THREE.Vector2(p[0], p[1]));
  mesh(new THREE.LatheGeometry(rimProf, 72), std(0x3a2212, { roughness: 0.6 }), R);
  const nails = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), std(0xc9a24a, { metalness: 0.7, roughness: 0.35 }), 30);
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < 30; i++) { const [x, z] = polar(15.5, (i / 30) * 360); mtx.makeTranslation(x, 0.42, z); nails.setMatrixAt(i, mtx); }
  nails.userData.noPick = true; R.add(nails);
  mesh(new THREE.CylinderGeometry(2.2, 3, 6.6, 20), std(0x2a190c), R).position.y = -4.7;

  // your side: a ledge in front of the table with the trinkets and the one-shot mats
  const ledgeTop = std(0xffffff, { map: woodTex(41, 512, 128), roughness: 0.7 });
  const ledge = mesh(new THREE.BoxGeometry(50, 1.6, 8.4), [std(0x3a2212), std(0x3a2212), ledgeTop, std(0x2a190c), std(0x3a2212), std(0x3a2212)], R);
  ledge.position.set(0, -0.8, 18.2);

  // the lamp shade (hangs above the hub; mostly out of frame)
  const shadeProf = [[0.4, 3], [0.5, 2.6], [2.6, 0.3], [5.4, -1.6], [5.6, -1.8], [5.2, -1.8], [2.4, -0.2], [0.3, 2.4]].map((p) => new THREE.Vector2(p[0], p[1]));
  lampG = new THREE.Group(); lampG.position.set(-1.5, 35.6, -1.5); lampG.scale.setScalar(0.5); R.add(lampG);
  mesh(new THREE.LatheGeometry(shadeProf, 24), std(0x23402e, { roughness: 0.5, side: THREE.DoubleSide, emissive: 0x1a2a20 }), lampG, { noShadow: true, noReceive: true }).userData.noPick = true;
  mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), lampG, { noShadow: true }).position.y = -0.6;
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 20, 6), std(0x111111), lampG, { noShadow: true }).position.y = 12.5;

  // wedge ring
  for (let c = 0; c < 5; c++) {
    const w = { c, boss: false, color: "#888888", init: "?", bust: false, on: false };
    w.g = new THREE.Group(); R.add(w.g);
    w.leadMat = std(0x14100c, { roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    w.fillMat = std(0xffffff, { vertexColors: true, roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    w.lead = mesh(new THREE.BufferGeometry(), w.leadMat, w.g, { noShadow: true });
    w.fill = mesh(new THREE.BufferGeometry(), w.fillMat, w.g, { noShadow: true });
    w.sheen = mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), w.g, { noShadow: true, noReceive: true });
    w.rimM = mesh(new THREE.BufferGeometry(), std(0xe8c04a, { metalness: 0.6, roughness: 0.35, emissive: 0x5a4208, polygonOffset: true, polygonOffsetFactor: -3 }), w.g, { noShadow: true });
    w.dash = mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xff4a3a, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), w.g, { noShadow: true, noReceive: true });
    w.letter = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }), w.g, { noShadow: true, noReceive: true });
    w.letter.rotation.x = -Math.PI / 2;
    w.plate = new THREE.Group(); w.g.add(w.plate);
    w.plateDisc = mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.14, 20), std(0xffffff, { roughness: 0.5 }), w.plate);
    w.plateLetter = mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), w.plate, { noShadow: true, noReceive: true });
    w.plateLetter.rotation.x = -Math.PI / 2; w.plateLetter.position.y = 0.09;
    for (const m of [w.lead, w.fill, w.sheen, w.rimM, w.dash, w.letter, w.plateDisc, w.plateLetter]) m.userData.noTint = true;
    w.fill.receiveShadow = true; w.lead.receiveShadow = true;
    W.push(w);
  }

  // bottle: green glass lying flat, neck toward -z at angle 0; lit and shadowed
  bottle = new THREE.Group(); R.add(bottle);
  bottleBody = new THREE.Group(); bottle.add(bottleBody);
  const prof = [[0, 4.9], [1.0, 4.85], [1.3, 4.5], [1.3, -2.4], [1.15, -3.3], [0.75, -4.4], [0.5, -5.4], [0.46, -8.6], [0.55, -9.0], [0.5, -9.1], [0, -9.1]].map((p) => new THREE.Vector2(p[0], p[1]));
  const glass = std(0x3aa86a, { roughness: 0.12, metalness: 0.1, emissive: 0x14502c, emissiveIntensity: 0.7 });
  const bo = mesh(new THREE.LatheGeometry(prof, 28), glass, bottleBody);
  bo.rotation.x = Math.PI / 2; // lathe axis (y) -> z: the neck (profile y = -9.1) ends at -z
  const label = mesh(new THREE.CylinderGeometry(1.34, 1.34, 3.4, 24, 1, true), std(0xf1e3c0, { roughness: 0.8, side: THREE.DoubleSide }), bottleBody);
  label.rotation.x = Math.PI / 2; label.position.z = 0.5;
  const cork = mesh(new THREE.CylinderGeometry(0.46, 0.56, 1.0, 12), std(0xb98a52), bottleBody);
  cork.rotation.x = Math.PI / 2; cork.position.z = -9.55;
  const chip = mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), std(0xf1e3c0, { emissive: 0x777060, emissiveIntensity: 0.6 }), bottleBody);
  chip.position.set(0, 0.2, -8.8); chip.rotation.set(0.5, 0.4, 0); chip.visible = false; bottleBody.userData.chip = chip;
  bottleBody.position.y = 1.32; bottleBody.rotation.x = -0.055; // the neck dips toward the table: little parallax
  needle = new THREE.Mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(0, -1.9); s.lineTo(0.55, 0); s.lineTo(-0.55, 0); s.closePath(); return s; })()), std(0xe0b040, { metalness: 0.5, roughness: 0.4, emissive: 0x6a4a08, emissiveIntensity: 0.7 }));
  needle.rotation.x = -Math.PI / 2; needle.position.set(0, 0.14, -9.9); needle.userData.noPick = true;
  needle.receiveShadow = false; bottle.add(needle);
  const ghostGeo = new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-1.3, 4.9); s.lineTo(1.3, 4.9); s.lineTo(1.3, -2.4); s.lineTo(0.5, -5); s.lineTo(0.5, -9.1); s.lineTo(-0.5, -9.1); s.lineTo(-0.5, -5); s.lineTo(-1.3, -2.4); s.closePath(); return s; })());
  for (let i = 0; i < 3; i++) {
    const gm = new THREE.Mesh(ghostGeo, new THREE.MeshBasicMaterial({ color: 0x4ab07a, transparent: true, opacity: 0, depthWrite: false }));
    gm.rotation.x = -Math.PI / 2; gm.position.y = 0.4; gm.visible = false; gm.userData.noPick = true; gm.userData.noRect = true;
    R.add(gm);
    gm.userData.pivot = new THREE.Group();
    ghosts.push(gm);
  }
  bottle.traverse((o) => { if (o.isMesh) o.userData.noRect = false; });
  needle.userData.noRect = true;

  // bill slate at the hub, always facing the camera
  slate = new THREE.Group(); slate.position.set(0, 3.3, 0); R.add(slate);
  slateMat = new THREE.MeshBasicMaterial({ map: slateTex("$0"), toneMapped: false });
  const sd = mesh(new THREE.CircleGeometry(2.25, 40), slateMat, slate, { noShadow: true, noReceive: true });
  const sr = mesh(new THREE.TorusGeometry(2.25, 0.2, 8, 40), std(0xc9a24a, { metalness: 0.6, roughness: 0.35 }), slate, { noShadow: true });
  sd.userData.noTint = sr.userData.noTint = true;
  billboards.push(slate);

  // kitty jar and tip jar
  jarG = makeJar(R, 1); jarG.position.copy(JAR); jarG.position.y = 0;
  tipJarG = makeJar(R, 0.55); tipJarG.position.set(3.7, 0, -13.2); tipJarG.visible = false;
  jarFill = jarG.userData.fill;

  // wobbly tilt arrow, iron filings trail, listing anchor arrow
  tiltG = new THREE.Group(); R.add(tiltG);
  tiltArrow = mesh(arrowGeo(1.25, 1.5, 0.8), std(0xe0b040, { metalness: 0.6, roughness: 0.35, emissive: 0x5a4208, emissiveIntensity: 0.6 }), tiltG, { noShadow: true });
  tiltArrow.position.set(0, 0.1, -15.1);
  const dust = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.06, 0.16), std(0x2a2d33, { roughness: 0.4, metalness: 0.5 }), 26);
  const dr = A.mulberry32(77), dm = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3(1, 1, 1);
  for (let i = 0; i < 26; i++) { const r = 5.5 + (i / 26) * 8.4 + dr() * 0.4, x = (dr() - 0.5) * (0.5 + (i / 26) * 1.4); q.setFromAxisAngle(new V3(0, 1, 0), dr() * Math.PI); dm.compose(new V3(x, 0.12, -r), q, sc); dust.setMatrixAt(i, dm); }
  dust.userData.noPick = true; filings = dust; tiltG.add(dust); filings.visible = false;
  anchorG = new THREE.Group(); R.add(anchorG);
  const anchorArrow = mesh(arrowGeo(1.25, 1.5, 0.8), std(0x1f3552, { metalness: 0.4, roughness: 0.4, emissive: 0x10203a, emissiveIntensity: 0.6 }), anchorG, { noShadow: true });
  anchorArrow.position.set(0, 0.1, -15.1);
  const anchorPick = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.8, 4.2), new THREE.MeshBasicMaterial({ visible: false }));
  anchorPick.position.set(0, 0.4, -15.9); anchorG.add(anchorPick);
  anchorG.rotation.y = -180 * D2R; anchorG.visible = false;

  buildSeats(R);
  tableTray = buildTray(R, "table");
  buildShop();
  buildDoor();

  const tk = (now, dt) => tick(now, dt); tk.passive = true; addTick(tk);
}

function makeJar(parent, scale) {
  const g = new THREE.Group(); parent.add(g);
  const inner = new THREE.Group(); inner.scale.setScalar(scale); g.add(inner);
  const glassM = new THREE.MeshStandardMaterial({ color: 0xcfe9e3, transparent: true, opacity: 0.26, roughness: 0.08, metalness: 0, depthWrite: false, side: THREE.DoubleSide });
  const body = mesh(new THREE.CylinderGeometry(1.75, 1.75, 3.6, 28, 1, true), glassM, inner, { noShadow: true });
  body.position.y = 1.9;
  const bottomM = mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.15, 28), std(0xcfe9e3, { transparent: true, opacity: 0.4 }), inner, { noShadow: true });
  bottomM.position.y = 0.08;
  const lid = mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.45, 28), std(0xc9a24a, { metalness: 0.6, roughness: 0.35 }), inner);
  lid.position.y = 3.85;
  const fill = mesh(new THREE.CylinderGeometry(1.62, 1.62, 1, 24), std(0xe8b838, { metalness: 0.5, roughness: 0.4, emissive: 0x6a4a08, emissiveIntensity: 0.5 }), inner);
  fill.scale.y = 0.001; fill.position.y = 0.15;
  g.userData.fill = fill; g.userData.inner = inner;
  return g;
}

// ------------------------------------------------------------------ chairs and standees
let rimTexture = null;
function rimTex() {
  if (rimTexture) return rimTexture;
  rimTexture = canvasTex(128, 160, (x, w, h) => {
    x.shadowColor = "#ffb84a"; x.shadowBlur = 22; x.fillStyle = "#ffc968";
    x.beginPath(); x.roundRect(20, 20, w - 40, h - 40, 14); x.fill(); x.fill();
  });
  return rimTexture;
}
function buildSeats(R) {
  for (let c = 0; c < 5; c++) {
    const g = new THREE.Group(); R.add(g);
    const p = chairPos(c);
    const baseY = c === 0 ? 0 : SEAT_Y;
    const stool = mesh(new THREE.CylinderGeometry(2.6, 2.3, 0.7, 20), std(0x3a2212, { roughness: 0.8 }), g);
    stool.position.set(p.x, baseY - 0.35, p.z);
    if (c !== 0) {
      const leg = mesh(new THREE.CylinderGeometry(0.5, 0.8, 4.8, 10), std(0x2a190c), g);
      leg.position.set(p.x, baseY - 3.1, p.z);
    } else stool.visible = false;
    const pivot = new THREE.Group(); pivot.position.set(p.x, baseY + 0.15, p.z); g.add(pivot);
    pivot.rotation.y = -p.x / R_SEAT * 0.4;
    const body = new THREE.Group(); pivot.add(body);
    const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
    const board = mesh(geo, std(0xffffff, { map: null, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 }), body);
    board.rotation.x = LEAN;
    board.material.userData.keepMap = true;
    const rim = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: rimTex(), transparent: true, depthWrite: false, toneMapped: false, opacity: 0.9 }));
    rim.rotation.x = LEAN; rim.position.z = -0.05; rim.visible = false; rim.userData.noTint = true; rim.userData.noPick = true; rim.userData.noRect = true; body.add(rim);
    g.userData.onTint = (mode, k) => { rim.visible = mode === "glow"; rim.material.opacity = 0.55 + 0.45 * (k == null ? 1 : k); };
    const glow = mesh(new THREE.CircleGeometry(3.3, 28), new THREE.MeshBasicMaterial({ map: glowTex("red", "255,60,48"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }), g, { noShadow: true, noReceive: true });
    glow.rotation.x = -Math.PI / 2; glow.position.set(p.x, baseY + 0.12, p.z); glow.visible = false; glow.userData.noTint = true; glow.userData.noRect = true; glow.userData.noPick = true;
    const band = new THREE.Group(); g.add(band);
    const s = { c, g, pivot, body, board, rim, glow, band, key: "", out: 0, outT: 0, sway: Math.random() * 6, lean: 0, slide: null, pos: p, baseY, bandItems: [], padlock: null };
    // the Grimsby padlock sits on the chair itself
    seats.push(s);
  }
}
function setBoard(s, portraitId, color, boss, isYou) {
  const key = portraitId + (boss ? "!" : "");
  if (s.key === key) return;
  s.key = key;
  s.board.material.map = boardTex(portraitId, color, boss);
  s.board.material.needsUpdate = true;
  const k = (boss ? 1.2 : 1) * (s.c === 0 ? 0.85 : 1);
  s.board.scale.set(7.6 * k, 9.6 * k, 1);
  s.rim.scale.set(7.6 * k * 1.16, 9.6 * k * 1.12, 1); s.rim.position.y = -0.48 * k;
  s.board.castShadow = true;
}
// markers and props in front of a chair, as small stickers standing on little discs
function bandSlot(s, i, n, def) {
  const p = chairPos(s.c, 13.1), tang = polar(1, chairAngle(s.c) + 90);
  const off = (i - (n - 1) / 2) * 2.4;
  const g = new THREE.Group();
  g.position.set(p.x + tang[0] * off, 0, p.z + tang[1] * off);
  const disc = mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 16), std(def.discColor || 0x4a3320, { roughness: 0.7 }), g);
  disc.position.y = 0.08;
  const sz = def.size || 3.0;
  const geo = new THREE.PlaneGeometry(sz, sz); geo.translate(0, sz / 2, 0);
  const tx = def.tex || iconTex(def.icon);
  const m = std(0xffffff, { map: tx, emissiveMap: tx, emissive: 0x777777, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 });
  if (def.grey) { m.color.set(0x8a8a8a); }
  const st = mesh(geo, m, g);
  st.position.y = 0.16; st.rotation.x = LEAN;
  if (def.glow) { const gl = mesh(new THREE.CircleGeometry(1.3, 20), new THREE.MeshBasicMaterial({ map: glowTex("gold", "255,200,90"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), g, { noShadow: true, noReceive: true }); gl.rotation.x = -Math.PI / 2; gl.position.y = 0.2; gl.userData.noTint = true; gl.userData.noPick = true; gl.userData.noRect = true; }
  return g;
}
function disposeKids(g) { while (g.children.length) { const k = g.children.pop(); k.traverse((o) => { if (!o.isMesh) return; if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData.shared) o.material.dispose(); }); } }

// ------------------------------------------------------------------ trays (your trinkets and one-shot mats)
function buildTray(parent, room) {
  const t = { room, trk: [], mat: [] };
  for (let i = 0; i < 4; i++) {
    t.trk.push(makeSlot(parent, -21 + i * 4.4, 18.3, { pedestal: true, size: 4.0, mat: 1.7 }));
    t.mat.push(makeSlot(parent, 7.6 + i * 4.7, 18.3, { num: i + 1, size: 4.4, mat: 2.1 }));
  }
  return t;
}

// ------------------------------------------------------------------ the shop (bar counter)
function buildShop() {
  const R = E.rooms.shop.group;
  shopRoot = R;
  const top = std(0xffffff, { map: woodTex(2024, 1024, 512), roughness: 0.6 });
  const dark = std(0x3a2212, { roughness: 0.8 });
  const counter = mesh(new THREE.BoxGeometry(50, 8, 28), [dark, dark, top, dark, dark, dark], R);
  counter.position.set(0, -4, 7);
  const rail = mesh(new THREE.CylinderGeometry(0.28, 0.28, 50, 12), std(0xc9a24a, { metalness: 0.7, roughness: 0.3 }), R);
  rail.rotation.z = Math.PI / 2; rail.position.set(0, 0.25, 21.4);
  // back wall, leaning toward the camera so it reads face-on
  const wall = new THREE.Group(); wall.position.set(0, -8, -16); R.add(wall); wall.rotation.x = LEAN;
  const wallTex = canvasTex(1024, 512, (x, w, h) => {
    x.fillStyle = "#3a2314"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 20; i++) { x.fillStyle = i % 2 ? "#412816" : "#37210f"; x.fillRect(i * 51, 0, 49, h); }
    [150, 300, 440].forEach((y) => { x.fillStyle = "#6b4226"; x.fillRect(0, y, w, 10); x.fillStyle = "rgba(0,0,0,0.4)"; x.fillRect(0, y + 10, w, 5); });
  });
  const wm = mesh(new THREE.PlaneGeometry(90, 40), std(0xffffff, { map: wallTex, roughness: 0.9 }), wall);
  wm.position.y = 20;
  const bottles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.65, 2.6, 8), std(0xffffff, { roughness: 0.3, metalness: 0.1 }), 60);
  const cols = [0x2e7d4f, 0x8a4a1a, 0x3a5a8a, 0x7a1d2a, 0xb98a30];
  const rr = A.mulberry32(5), bm = new THREE.Matrix4();
  let bi = 0;
  [[12.4], [26], [36.6]].forEach(([y], row) => { for (let k = 0; k < 20; k++) { bm.makeTranslation(-38 + k * 4 + rr() * 1.5, y - 1.2 + (row === 0 ? 0 : 0), 0.7); bottles.setMatrixAt(bi, bm); bottles.setColorAt(bi, new THREE.Color(cols[Math.floor(rr() * cols.length)])); bi++; } });
  bottles.userData.noPick = true; bottles.castShadow = true; wall.add(bottles);
  // barkeep standee behind the counter
  const bk = new THREE.Group(); bk.position.set(0, -2.2, -9.5); R.add(bk);
  const bg = new THREE.PlaneGeometry(1, 1); bg.translate(0, 0.5, 0);
  barkeep = mesh(bg, std(0xffffff, { map: boardTex("barkeep", "#6b4226", false), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }), bk);
  barkeep.scale.set(8.6, 10.8, 1); barkeep.rotation.x = LEAN;
  // boss poster
  posterM = mesh(new THREE.PlaneGeometry(6, 8), std(0xffffff, { map: posterTex("silas"), roughness: 0.9 }), wall);
  posterM.position.set(14.5, 11.5, 0.2); posterM.rotation.z = -0.04; posterM.visible = false;
  // offers: four mats on the counter
  for (let i = 0; i < 4; i++) {
    const s = makeSlot(R, -11.1 + i * 7.4, 6, { num: i + 1, size: 6.2, mat: 3.1 });
    s.tag = makeTag(R, "$0", new V3(-11.1 + i * 7.4 + 3.2, 5.0, 6 + 3.2), 3.8, 1.9);
    s.tag.visible = false; billboards.push(s.tag);
    offerSlots.push(s);
  }
  // reroll bell
  bellG = new THREE.Group(); bellG.position.set(-20.5, 0, 9); bellG.scale.setScalar(1.35); R.add(bellG);
  const bellProf = [[0, 2.3], [0.5, 2.25], [1.3, 1.8], [1.9, 0.9], [2.3, 0.1], [2.5, 0]].map((p) => new THREE.Vector2(p[0], p[1]));
  const brass = std(0xe8c25a, { metalness: 0.5, roughness: 0.3, emissive: 0x6a4a10, emissiveIntensity: 0.6, side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(2.6, 2.7, 0.35, 24), std(0x3a2212), bellG).position.y = 0.18;
  const dome = mesh(new THREE.LatheGeometry(bellProf, 24), brass, bellG); dome.position.y = 0.35;
  mesh(new THREE.SphereGeometry(0.35, 10, 8), brass, bellG).position.y = 2.8;
  bellG.userData.tag = makeTag(R, "$2", new V3(-20.5 + 4.4, 3.8, 9 + 3.4), 3.4, 1.7); billboards.push(bellG.userData.tag);
  // leave sign: a post with an arrow plank
  signG = new THREE.Group(); signG.position.set(20.5, 0, 9); signG.scale.setScalar(1.25); R.add(signG);
  mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.6, 10), std(0x4a2d17), signG).position.y = 2.3;
  const pl = new THREE.Shape();
  pl.moveTo(-2.9, -0.8); pl.lineTo(1.5, -0.8); pl.lineTo(1.5, -1.7); pl.lineTo(3.4, 0); pl.lineTo(1.5, 1.7); pl.lineTo(1.5, 0.8); pl.lineTo(-2.9, 0.8); pl.closePath();
  const plank = mesh(new THREE.ExtrudeGeometry(pl, { depth: 0.35, bevelEnabled: false }), std(0xb98a52, { roughness: 0.8 }), signG);
  plank.position.set(0, 4.3, 0.1); plank.rotation.x = -0.35;
  shopTray = buildTray(R, "shop");
}

// ------------------------------------------------------------------ the door
function buildDoor() {
  const R = E.rooms.door.group;
  doorRoot = R;
  const wall = new THREE.Group(); wall.position.set(0, -8, -4); wall.scale.setScalar(1.5); R.add(wall); wall.rotation.x = LEAN;
  const wTex = canvasTex(1024, 512, (x, w, h) => {
    x.fillStyle = "#3a2314"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? "#432916" : "#37210f"; x.fillRect(i * 43, 0, 41, h); }
  });
  const wm = mesh(new THREE.PlaneGeometry(80, 36), std(0xffffff, { map: wTex, roughness: 0.9 }), wall); wm.position.y = 18;
  const hole = mesh(new THREE.PlaneGeometry(10.4, 15.6), new THREE.MeshBasicMaterial({ map: labelTex("doorglow", 128, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#c98a3a"); g.addColorStop(1, "#f2b35a"); x.fillStyle = g; x.fillRect(0, 0, w, h); }), toneMapped: false }), wall, { noShadow: true });
  hole.position.set(0, 8.4, 0.05); doorHole = hole;
  const frame = mesh(new THREE.BoxGeometry(11.8, 17.2, 0.9), std(0x2a190c), wall); frame.position.set(0, 8.6, -0.2);
  doorG = new THREE.Group(); doorG.position.set(0, 0, 0.3); wall.add(doorG);
  doorPivot = new THREE.Group(); doorPivot.position.set(-5.1, 0.6, 0); doorG.add(doorPivot);
  const dTex = canvasTex(256, 512, (x, w, h) => {
    x.fillStyle = "#6b4226"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) { x.fillStyle = i % 2 ? "#734a2b" : "#613b20"; x.fillRect(i * 51, 0, 49, h); x.fillStyle = "rgba(0,0,0,0.45)"; x.fillRect(i * 51 + 49, 0, 2, h); }
    x.fillStyle = "#3a2212"; x.fillRect(0, 120, w, 10); x.fillRect(0, 380, w, 10);
  });
  const slab = mesh(new THREE.BoxGeometry(10.2, 15.4, 0.8), std(0xffffff, { map: dTex, roughness: 0.75 }), doorPivot);
  slab.position.set(5.1, 7.7, 0);
  const knob = mesh(new THREE.SphereGeometry(0.42, 12, 8), std(0xc9a24a, { metalness: 0.7, roughness: 0.3 }), doorPivot);
  knob.position.set(8.6, 7.5, 0.55);
  doorTag = makeTag(doorPivot, "$5", new V3(5.1, 4.2, 0.9), 5.4, 2.7);
  doorTag.userData.billboard = false; doorTag.rotation.x = -0.1;
  doorG.userData.rattle = 0;
}

// ------------------------------------------------------------------ public API
V.init = function () {
  build();
  V.ready = true;
  registerHot();
  sortFocus();
  E.extraPick = () => W.filter((w) => w.on).map((w) => ({ mesh: w.fill, id: state.wedgeHot && state.wedgeHot[w.c] }));
  E.avoid = ringEllipse;
  retint();
};
function ringEllipse() {
  const o = E.rooms.table.origin;
  const c = toScreen(new V3(o.x, 0, o.z));
  const l = toScreen(new V3(o.x - 13, 0, o.z)), r = toScreen(new V3(o.x + 13, 0, o.z));
  const t = toScreen(new V3(o.x, 0, o.z - 13)), b = toScreen(new V3(o.x, 0, o.z + 13));
  return { cx: (l.x + r.x) / 2, cy: (t.y + b.y) / 2, rx: (r.x - l.x) / 2 * 1.04, ry: (b.y - t.y) / 2 * 1.04 };
}
V.avoid = ringEllipse;
V.hubScreen = () => toScreen(new V3(E.rooms.table.origin.x, 1, E.rooms.table.origin.z));

function registerHot() {
  const T = "table", S = "shop", D = "door";
  const act = (f) => f;
  addHot({ id: "bottle", ring: true, room: T, obj: bottle, order: 1, active: () => state.night, rectFn: () => hubRect() });
  addHot({ id: "slate", ring: true, room: T, obj: slate, order: 9, active: () => state.night });
  for (let i = 0; i < 4; i++) addHot({ id: "mat" + i, room: T, obj: tableTray.mat[i].group, order: 2 + i / 10, active: () => state.night && tableTray.mat[i].has });
  for (let i = 0; i < 4; i++) addHot({ id: "trk" + i, room: T, obj: tableTray.trk[i].group, order: 3 + i / 10, active: () => state.night && tableTray.trk[i].has });
  for (let p = 1; p <= 4; p++) addHot({ id: "p" + p, room: T, obj: () => seats[state.pc ? state.pc[p] : p].g, order: 4 + p / 10, active: () => state.night, rectFn: () => seatRect(p) });
  addHot({ id: "widow", room: T, obj: () => { const s = seats[state.pc ? state.pc[0] : 0]; return s && s.bossG; }, order: 7.1, active: () => { const s = state.night && seats[state.pc ? state.pc[0] : 0]; return !!(s && s.bossG && s.band.visible); } });
  addHot({ id: "anchor", ring: true, pad: 8, room: T, obj: () => anchorG, order: 7.2, active: () => state.night && anchorG.visible });
  addHot({ id: "kitty", room: T, obj: jarG, order: 8, active: () => state.night });
  addHot({ id: "tipjar", room: T, obj: tipJarG, order: 8.5, active: () => state.night && tipJarG.visible });
  for (let i = 0; i < 4; i++) addHot({ id: "off" + i, room: S, obj: offerSlots[i].group, order: 1 + i / 10, active: () => state.shop && offerSlots[i].has });
  for (let i = 0; i < 4; i++) addHot({ id: "smat" + i, room: S, obj: shopTray.mat[i].group, order: 2 + i / 10, active: () => state.shop && shopTray.mat[i].has });
  for (let i = 0; i < 4; i++) addHot({ id: "strk" + i, room: S, obj: shopTray.trk[i].group, order: 3 + i / 10, active: () => state.shop && shopTray.trk[i].has });
  addHot({ id: "bell", room: S, obj: bellG, order: 4, active: () => state.shop });
  addHot({ id: "leave", room: S, obj: signG, order: 5, active: () => state.shop });
  addHot({ id: "poster", room: S, obj: posterM, order: 6, active: () => state.shop && posterM.visible });
  addHot({ id: "door", room: D, obj: () => doorG, order: 1, active: () => state.doorOn });
}
function hubRect() {
  const c = toScreen(new V3(E.rooms.table.origin.x, 1.2, E.rooms.table.origin.z));
  const e = toScreen(new V3(E.rooms.table.origin.x + 10, 1.2, E.rooms.table.origin.z));
  const r = Math.abs(e.x - c.x);
  return { x0: c.x - r, y0: c.y - r * 0.8, x1: c.x + r, y1: c.y + r * 0.8 };
}
function seatRect(p) {
  const c = state.pc ? state.pc[p] : p;
  const s = seats[c];
  const base = toScreen(new V3(s.pos.x, s.baseY, s.pos.z));
  const topP = toScreen(new V3(s.pos.x, s.baseY + 9, s.pos.z + 3));
  const w = Math.abs(toScreen(new V3(s.pos.x + 4, s.baseY, s.pos.z)).x - base.x);
  const front = toScreen(chairPos(c, 12.4));
  return { x0: Math.min(base.x, topP.x) - w, x1: Math.max(base.x, topP.x) + w, y0: Math.min(topP.y, front.y), y1: Math.max(base.y, front.y) };
}

// --- rooms
V.setRoom = function (name, instant) {
  state.night = name === "table"; state.shop = name === "shop"; state.doorOn = name === "door" && state.doorEnabled;
  return goRoom(name, instant).then(() => { retint(); });
};
V.setDoorEnabled = (on) => { state.doorEnabled = on; state.doorOn = on && E.room === "door"; };
V.activeRoom = () => E.room;

// --- door
V.resetDoor = function (cover) {
  doorPivot.rotation.y = 0; doorG.userData.rattle = 0;
  const key = "$" + cover;
  doorTag.material.map = numberTex(key, { bg: "#2b2f2c", fg: "#f3e6cc", rim: "#c9a24a", round: true, size: 96 });
  doorTag.material.needsUpdate = true;
};
V.openDoor = function () {
  return new Promise((res) => {
    if (E.reduce) { doorPivot.rotation.y = -1.7; res(); return; }
    const t0 = performance.now();
    addTick(function f(now) { const t = Math.min(1, (performance.now() - t0) / 650); doorPivot.rotation.y = -1.7 * (t * t * (3 - 2 * t)); if (t >= 1) { E.ticks.splice(E.ticks.indexOf(f), 1); res(); } });
  });
};
V.rattleDoor = function () { doorG.userData.rattle = E.reduce ? 0 : 900; };
V.doorPoint = () => new V3(E.rooms.door.origin.x - 0.2, 6, E.rooms.door.origin.z + 1);

// --- the ring
const tmpC = new THREE.Color(), tmpC2 = new THREE.Color();
V.drawRing = function (layout) {
  state.layout = layout;
  const vm = state.vm;
  const plates = [];
  W.forEach((w) => {
    const it = layout.find((i) => i.c === w.c);
    w.on = !!it && !!vm;
    w.g.visible = w.on;
    if (!w.on) return;
    const a0 = it.a0, a1 = it.a1, span = a1 - a0, full = span >= 359;
    const ch = vm.chairs[w.c];
    const base = ch.boss ? "#c23a44" : boost(ch.color);
    tmpC.set(ch.boss ? "#e0606a" : A.lighten(base, 0.16)); tmpC2.set(ch.boss ? "#8a1822" : A.shade(base, 0.74));
    w.lead.geometry.dispose(); w.fill.geometry.dispose(); w.sheen.geometry.dispose(); w.rimM.geometry.dispose(); w.dash.geometry.dispose();
    w.lead.geometry = sectorGeo(R_IN - 0.2, R_OUT + 0.35, a0, a1, new THREE.Color(0x15110d), new THREE.Color(0x15110d));
    const ins = full ? 0 : Math.min(span * 0.3, 1.5);
    w.fill.geometry = sectorGeo(R_IN + 0.25, R_OUT - 0.15, a0 + ins, a1 - ins, tmpC.clone(), tmpC2.clone());
    w.lead.position.y = 0.04; w.fill.position.y = 0.07;
    if (span > 24) { w.sheen.geometry = sectorGeo(R_OUT - 1.5, R_OUT - 1.1, a0 + 6, Math.min(a1 - 6, a0 + 44), new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1)); w.sheen.visible = true; w.sheen.position.y = 0.09; }
    else { w.sheen.geometry = new THREE.BufferGeometry(); w.sheen.visible = false; }
    if (ch.boss) { w.rimM.geometry = sectorGeo(R_OUT - 0.55, R_OUT - 0.1, a0 + ins, a1 - ins, new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1)); w.rimM.position.y = 0.1; w.rimM.visible = true; }
    else w.rimM.visible = false;
    if (ch.bust && span > 5) { w.dash.geometry = dashGeo(R_OUT + 0.42, R_OUT + 0.92, a0 + 1, a1 - 1); w.dash.position.y = 0.1; w.dash.visible = true; }
    else w.dash.visible = false;
    const lit = state.lit === w.c;
    w.fillMat.emissive.set(ch.boss ? "#8a1822" : base); w.fillMat.emissive.multiplyScalar(lit ? 0.85 : 0.3); w.fillMat.emissiveIntensity = 1;
    const tex = letterTex(ch.init);
    if (span >= 14) {
      const [x, z] = polar(8.6, (a0 + a1) / 2);
      const arc = ((span * D2R) * 8.6) * 0.8;
      const sz = Math.max(1.6, Math.min(2.7, arc));
      w.letter.material.map = tex; w.letter.material.needsUpdate = true;
      w.letter.position.set(x, 0.12, z); w.letter.scale.set(sz, sz, 1); w.letter.visible = true;
      w.plate.visible = false;
    } else { w.letter.visible = false; plates.push({ w, a: (a0 + a1) / 2, tex, base }); }
  });
  // narrow wedges: the initial goes on a small plate just outside the ring; keep the plates apart
  const RP = 13.6, minSep = (2 * Math.asin(1.0 / RP)) * 57.3 + 1;
  for (let k = 0; k < 60; k++) {
    let moved = false;
    for (const q of plates) for (const o of plates) {
      if (o === q) continue;
      let sep = ((q.a - o.a + 540) % 360) - 180;
      if (Math.abs(sep) < minSep) { const d = sep >= 0 ? 0.8 : -0.8; q.a += d; o.a -= d; moved = true; }
    }
    if (!moved) break;
  }
  W.forEach((w) => { if (!plates.find((q) => q.w === w)) w.plate.visible = false; });
  for (const q of plates) {
    const [x, z] = polar(RP, q.a);
    q.w.plate.visible = true; q.w.plate.position.set(x, 0.08, z);
    q.w.plateDisc.material.color.set(state.vm.chairs[q.w.c].boss ? "#b3262e" : q.base);
    q.w.plateLetter.material.map = q.tex; q.w.plateLetter.material.needsUpdate = true;
  }
};
V.setLit = function (c) {
  state.lit = c;
  if (!state.vm) return;
  W.forEach((w) => { if (!w.on) return; const ch = state.vm.chairs[w.c]; const base = ch.boss ? "#8a1822" : boost(ch.color); w.fillMat.emissive.set(base); w.fillMat.emissive.multiplyScalar(c === w.c ? 0.85 : (ch.color === "#3b78e0" ? 0.5 : 0.3)); });
  seats.forEach((s) => { s.leanT = (c === s.c && state.spinning) ? 1 : 0; });
};
V.setBottle = function (a, vel) {
  bottle.rotation.y = -a * D2R;
  const lag = vel && !E.reduce ? Math.min(46, vel * 16) : 0;
  for (let i = 0; i < 3; i++) {
    const g = ghosts[i];
    if (lag < 4) { g.visible = false; continue; }
    g.visible = true;
    g.rotation.z = Math.PI - (a - lag * (i + 1) * 0.5) * D2R; // plane in xz (neck local -y -> world +z), so add PI
    g.material.opacity = [0.3, 0.18, 0.09][i] * Math.min(1, lag / 20);
  }
};
V.setSpinning = (on) => { state.spinning = on; if (!on) seats.forEach((s) => { s.leanT = 0; }); };
V.bottleAngleToChair = (a) => a;

// --- seats, props, markers
V.syncNight = function (vm) {
  state.vm = vm;
  state.pc = vm.pc;
  state.wedgeHot = {};
  for (let c = 0; c < 5; c++) state.wedgeHot[c] = vm.chairs[c].occ > 0 && !vm.chairs[c].closed ? "p" + vm.chairs[c].occ : null;
  for (let c = 0; c < 5; c++) {
    const ch = vm.chairs[c], s = seats[c];
    s.closed = ch.closed;
    s.outT = ch.closed ? 1 : 0;
    const showBoard = !(c === 0 && ch.occ === 0);
    if (showBoard) setBoard(s, ch.portrait, ch.color, ch.boss);
    s.showBoard = showBoard;
    s.glow.visible = ch.bust && !ch.closed;
    s.vis = showBoard;
    // props and markers in front of the chair
    const list = ch.bandItems;
    const sig = JSON.stringify(list);
    if (s.sig !== sig) {
      s.sig = sig;
      disposeKids(s.band);
      s.bossG = null;
      list.forEach((def, i) => { const isBoss = def.boss; if (def.icon === "aceback") def = Object.assign({}, def, { tex: aceBackTex(), size: 2.5 }); const bg = bandSlot(s, i, list.length, def); if (isBoss) s.bossG = bg; s.band.add(bg); });
    }
    s.band.visible = !ch.closed || list.length > 0;
  }
  // tilt arrow
  if (vm.tilt) {
    tiltG.visible = true;
    tiltG.rotation.y = -chairAngle(vm.tilt.c) * D2R;
    tiltArrow.material.color.set(vm.tilt.filings ? 0x6a7078 : 0xe0b040);
    tiltArrow.material.emissive.set(vm.tilt.filings ? 0x1a1d22 : 0x5a4208);
    filings.visible = !!vm.tilt.filings;
  } else tiltG.visible = false;
  anchorG.visible = !!vm.anchor;
  anchorG.rotation.y = -chairAngle(0) * D2R;
  tipJarG.visible = !!vm.tipjar;
  bottleBody.userData.chip.visible = !!vm.chipped;
  const key = "$" + vm.bill;
  if (slateTexKey !== key) { slateTexKey = key; slateMat.map = slateTex(key); slateMat.needsUpdate = true; }
  // kitty jar fill
  const fr = Math.max(0, Math.min(1, vm.kittyFrac));
  jarFill.scale.y = Math.max(0.001, fr * 3.2);
  jarFill.position.y = 0.15 + (fr * 3.2) / 2;
  jarFill.visible = fr > 0.01;
  V.drawRing(vm.layout);
  syncTray(tableTray, vm.tray);
  retint();
};
function syncTray(t, d) {
  for (let i = 0; i < 4; i++) {
    const id = d.trinkets[i];
    t.trk[i].set(id || null, id && d.rarity(id));
    const mid = d.mats[i];
    t.mat[i].set(mid || null, mid && d.rarity(mid));
    t.mat[i].base.visible = true;
    t.mat[i].lift(d.lift === i ? 1.4 : 0);
    if (t.mat[i].tag) t.mat[i].tag.visible = false;
  }
  if (d.flip) {
    const [k, i] = d.flip;
    const s = (k === "shelf" ? t.trk : t.mat)[i];
    if (s) {
      if (!s.sellTag) { s.sellTag = makeTag(s.group, "$0", new V3(0, 3.9, 1.6), 2.4, 1.2); billboards.push(s.sellTag); }
      s.sellTag.material.map = numberTex("$" + d.flipPrice, { bg: "#efe2bd", fg: "#2a1a0e", round: true, rim: "#7a5420", size: 76 });
      s.sellTag.material.needsUpdate = true; s.sellTag.visible = true;
    }
  }
  for (const s of [...t.trk, ...t.mat]) if (s.sellTag && !(d.flip && s === (d.flip[0] === "shelf" ? t.trk : t.mat)[d.flip[1]])) s.sellTag.visible = false;
}

// --- the shop
V.syncShop = function (d) {
  state.shop = true;
  d.offers.forEach((o, i) => {
    const s = offerSlots[i];
    s.set(o ? o.id : null, o ? o.rarity : null);
    s.group.visible = true;
    if (o) {
      s.tag.visible = true;
      s.tag.material.map = numberTex("$" + o.price, { bg: o.cant ? "#f1d2c6" : "#efe2bd", fg: o.cant ? "#b3180f" : "#2a1a0e", round: true, rim: o.cant ? "#b3180f" : "#7a5420", size: 76 });
      s.tag.material.needsUpdate = true;
    } else s.tag.visible = false;
  });
  syncTray(shopTray, d.tray);
  bellG.userData.tag.material.map = numberTex("$" + d.reroll, { bg: "#efe2bd", fg: "#2a1a0e", round: true, rim: "#7a5420", size: 76 });
  bellG.userData.tag.material.needsUpdate = true;
  posterM.visible = !!d.boss;
  if (d.boss) { posterM.material.map = posterTex(d.boss); posterM.material.needsUpdate = true; }
  retint();
};
V.shake = function (id) {
  const m = /^(mat|off)(\d)$/.exec(id);
  if (!m) return;
  const s = m[1] === "off" ? offerSlots[+m[2]] : (E.room === "shop" ? shopTray : tableTray).mat[+m[2]];
  if (!s) return;
  const g = s.group, x0 = g.userData.restX == null ? (g.userData.restX = g.position.x) : g.userData.restX;
  if (E.reduce) { tint(g, "dim"); setTimeout(retint, 200); return; }
  const t0 = performance.now();
  addTick(function f() { const t = (performance.now() - t0) / 320; g.position.x = x0 + (t < 1 ? Math.sin(t * 38) * 0.35 * (1 - t) : 0); if (t >= 1) { g.position.x = x0; E.ticks.splice(E.ticks.indexOf(f), 1); } });
};
V.ringBell = () => { if (E.reduce) return; const t0 = performance.now(); addTick(function f() { const t = (performance.now() - t0) / 400; bellG.rotation.z = t < 1 ? Math.sin(t * 22) * 0.12 * (1 - t) : 0; if (t >= 1) E.ticks.splice(E.ticks.indexOf(f), 1); }); };
V.slideItem = function (id, rarity, fromSlot, toSlot) {
  if (E.reduce) return;
  const f = (fromSlot.startsWith("off") ? offerSlots[+fromSlot.slice(3)] : null);
  const t = (toSlot[0] === "m" ? shopTray.mat[+toSlot.slice(1)] : shopTray.trk[+toSlot.slice(1)]);
  if (!f || !t) return;
  const geo = new THREE.PlaneGeometry(2.6, 2.6); geo.translate(0, 1.3, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: iconTex(id), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }));
  m.rotation.x = LEAN; m.userData.noPick = true; m.userData.noRect = true;
  shopRoot.add(m);
  const a = f.group.position.clone(), b = t.group.position.clone(), t0 = performance.now();
  addTick(function fn() { const u = Math.min(1, (performance.now() - t0) / 420), e = u * u * (3 - 2 * u); m.position.lerpVectors(a, b, e); m.position.y = 0.6 + Math.sin(Math.PI * e) * 3; if (u >= 1) { E.ticks.splice(E.ticks.indexOf(fn), 1); shopRoot.remove(m); geo.dispose(); m.material.dispose(); } });
};

// --- standee animations
V.slide = function (c1, c2) {
  if (E.reduce) return;
  [[c1, c2], [c2, c1]].forEach(([a, b]) => { seats[a].slide = { from: seats[b].pos.clone().sub(seats[a].pos), t0: performance.now(), dur: 450 }; });
};
V.settleSeats = function () { seats.forEach((s) => { s.out = s.outT; }); E.dirty = true; };
V.resetSeats = function () { seats.forEach((s) => { s.out = s.outT = 0; s.slide = null; s.sig = ""; s.key = ""; }); };
V.seatWorld = (c, y) => { const p = seats[c].pos; return new V3(p.x, y == null ? 5 : y, p.z); };
V.worldOf = (v) => v.clone().add(E.rooms.table.origin);
V.plaqueWorld = () => new V3(0, 3, 17);
V.jarWorld = () => JAR.clone().add(E.rooms.table.origin);
V.tableOrigin = () => E.rooms.table.origin.clone();
V.bumpJar = function () { if (E.reduce) return; const t0 = performance.now(); addTick(function f() { const t = (performance.now() - t0) / 300; jarG.scale.setScalar(1 + 0.08 * Math.sin(Math.min(1, t) * Math.PI)); if (t >= 1) { jarG.scale.setScalar(1); E.ticks.splice(E.ticks.indexOf(f), 1); } }); };
V.tipJar = function () {
  return new Promise((res) => {
    if (E.reduce) { res(); return; }
    const t0 = performance.now();
    addTick(function f() { const t = (performance.now() - t0) / 1500, k = t < 0.25 ? t / 0.25 : t > 0.8 ? Math.max(0, (1 - t) / 0.2) : 1; jarG.rotation.z = -0.6 * Math.min(1, k); if (t >= 1) { jarG.rotation.z = 0; E.ticks.splice(E.ticks.indexOf(f), 1); res(); } });
  });
};
V.flyCoinsToJar = function (c, n, o) {
  o = o || {};
  const from = c < 0 ? V.plaqueWorld() : seats[c].pos.clone().setY(3);
  const to = JAR.clone().setY(3.4);
  const org = E.rooms.table.origin;
  for (let i = 0; i < n; i++) {
    flyCoin(from.clone().add(org), to.clone().add(org), { delay: i * 60 + Math.random() * 40, dur: 620 + Math.random() * 120, freeze: o.freeze == null ? undefined : Math.max(0.05, Math.min(0.95, o.freeze + (i - n / 2) * 0.07)) });
  }
};
V.flyCoinsFromJar = function (c, n) {
  const to = c < 0 ? V.plaqueWorld() : seats[c].pos.clone().setY(3);
  const from = JAR.clone().setY(3.6);
  const org = E.rooms.table.origin;
  for (let i = 0; i < n; i++) flyCoin(from.clone().add(org), to.clone().add(org), { delay: i * 70 + Math.random() * 50, dur: 700, arc: 7 });
};
V.coinsFromPlaqueTo = function (worldTarget, n, room) {
  const org = E.rooms[room].origin;
  const start = new V3(org.x + 0, org.y + 7, org.z + 22);
  for (let i = 0; i < n; i++) flyCoin(start.clone(), worldTarget.clone(), { delay: i * 55, dur: 650, arc: 6 });
};
V.clearCoins = clearCoins;

function tick(now, dt) {
  const t = now / 1000;
  // standees: idle sway, lean toward a crawling bottle, tip back when busted, slide on a swap
  for (const s of seats) {
    if (!seats[s.c].vis) { s.pivot.visible = false; continue; }
    s.out += (s.outT - s.out) * Math.min(1, dt * (E.reduce ? 60 : 6));
    const o = s.out;
    s.pivot.visible = o < 0.97;
    s.lean = (s.lean || 0) + (((s.leanT || 0) - (s.lean || 0)) * Math.min(1, dt * 4));
    s.body.rotation.z = E.reduce ? 0 : Math.sin(t * 0.9 + s.sway) * 0.012;
    s.body.rotation.x = -o * 1.3 + s.lean * 0.12;
    s.body.position.set(0, -o * 3, -o * 4);
    s.pivot.position.set(s.pos.x, s.baseY + 0.15, s.pos.z);
    if (s.slide) {
      const u = Math.min(1, (performance.now() - s.slide.t0) / s.slide.dur), e = u * u * (3 - 2 * u);
      s.pivot.position.x += s.slide.from.x * (1 - e); s.pivot.position.z += s.slide.from.z * (1 - e);
      if (u >= 1) s.slide = null;
    }
  }
  if (!E.reduce || seats.some((s) => s.slide || Math.abs(s.outT - s.out) > 5e-4 || Math.abs((s.leanT || 0) - s.lean) > 5e-4) || doorG.userData.rattle > 0) E.dirty = true;
  slate.quaternion.copy(E.camera.quaternion);
  for (const b of billboards) if (b.visible) b.quaternion.copy(E.camera.quaternion);
  doorTag.rotation.x = -0.1;
  if (doorG.userData.rattle > 0) { doorG.userData.rattle -= dt * 1000; doorPivot.rotation.y = Math.sin(now / 35) * 0.012 * Math.min(1, doorG.userData.rattle / 300); if (doorG.userData.rattle <= 0) doorPivot.rotation.y = 0; }
}
V.tick = tick;
V.setPushIn = setPush;
V.seatsInfo = () => seats;
V.camLook = () => E.cur;

// every call that changes the picture marks the frame dirty (the render loop idles otherwise)
for (const k of ["setRoom", "setDoorEnabled", "resetDoor", "openDoor", "rattleDoor", "drawRing", "setLit", "setBottle", "setSpinning", "syncNight", "syncShop", "ringBell", "shake", "slideItem", "slide", "resetSeats", "bumpJar", "tipJar", "flyCoinsToJar", "flyCoinsFromJar", "coinsFromPlaqueTo", "clearCoins", "setPushIn"]) {
  const f = V[k];
  V[k] = (...a) => { E.dirty = true; return f(...a); };
}
