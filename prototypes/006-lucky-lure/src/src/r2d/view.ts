// The 2D pixel-art renderer (GDD §11): draws the board from the sim's state every frame onto a small
// canvas that CSS scales up with hard pixels. It also owns the visual effects the event router asks for
// (ripples, splashes, particles, leaping fish, shake, sonar, net) and maps between world metres and the
// screen for input and the HUD.
import { ctx2d, blit, ring, disc, line, curve, hash, shade, mix, silhouette, type Ctx } from './pix';
import { Layout, buildZone, waterEdge, ROD_SPOTS, BOAT_BOX, type ZoneArt } from './board';
import { SPR, crewLook, type Pose } from './sprites';
import { drawFishAt, fishFrames } from './fishart';
import { palette, rippleRings, setPalette, snap } from './limited';
import type { ArtStyle } from '../data/palettes';
import { charFrame, sheet, keyed, FACE } from './pack';
import { RARITIES } from '../data/rarity';
import { TUNING } from '../data/tuning';
import type { Game, Rod, Shadow, CatchResult } from '../sim/game';
import { SPECIES, type ZoneId } from '../data/species';

const W = TUNING.world;
/** Leaping catches are redrawn this much larger than their Fish Log portrait (GDD §11.2). */
const LEAP_SIZE = 1.3;
const SHADOW_SCALE = 1.45;
/** Angler animation timing in seconds (GDD §11.2): the cast wind-up and the idle fidget loops. */
const ANGLER_ANIM = { windUp: 0.09, fidgetLoop: 7, lookLoop: 9 };
/** Catch juice (GDD §11.2): the hit-stop at the top of the leap for Rare and up, in seconds. */
const CATCH_FX = { holdBase: 0.04, holdPerRarity: 0.05 };
const ROD_COLORS = ['#ffd84a', '#7ae0ff', '#ff8ac0', '#a6ff7a'];

interface Ripple { x: number; z: number; t: number; s: number }
interface Part { x: number; z: number; h: number; vx: number; vz: number; vh: number; life: number; max: number; col: string; size: number; grav: number }
interface Leap { r: CatchResult; x0: number; z0: number; x1: number; z1: number; t: number; dur: number; top: number; hold: number; held: boolean; rays?: boolean }
/** A pixel burst left where a catch lands or breaks the water: rings, rays and star sparks. */
interface Burst { x: number; y: number; t: number; dur: number; col: string; kind: 'column' | 'impact' | 'rays'; size: number }
interface Drop { x: number; y: number; v: number }

export class View {
  L = new Layout();
  x: Ctx;
  art: ZoneArt | null = null;
  zone: ZoneId = 'pond';
  time = 0;
  shakeScale = 1;
  /** Ending: the view drifts up into the sky (0..1). */
  rise = 0;
  /** Net drag preview (world metres). */
  netPreview: { x: number; z: number; r: number } | null = null;
  rain = 0;
  private shake = 0;
  private ripples: Ripple[] = [];
  private parts: Part[] = [];
  private leaps: Leap[] = [];
  private bursts: Burst[] = [];
  private whites = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
  private flash = [0, 0, 0, 0];
  private pose: { name: Pose; until: number; hop: number } = { name: 'idle', until: 0, hop: 0 };
  private sonarT = 99;
  private nets: { x: number; z: number; r: number; t: number }[] = [];
  private drops: Drop[] = [];
  /** Ambient life (GDD §11.4b): dragonflies (Pond), drifting leaves (River), fish jumping (open water). */
  private flies: { hx: number; hz: number; x: number; z: number; tx: number; tz: number; wait: number }[] = [];
  private leaves: { x: number; z: number; col: string; spin: number }[] = [];
  private jumps: { id: string; x: number; z: number; t: number; dir: number }[] = [];
  private nextJump = 4;
  private lights: { radius: number; extra: { x: number; z: number; r: number; s: number }[]; lift: number } = { radius: 6, extra: [], lift: 0 };
  private waterMask: Uint8Array = new Uint8Array(0);
  private dark: HTMLCanvasElement;
  private style: ArtStyle = 'pixel';
  /** Limited palette only: the frame is drawn here in full colour, then snapped to the palette onto the screen. */
  private buf: Ctx | null = null;
  private shadowPhase = new Map<number, number>();
  glow = 0;

  constructor(public canvas: HTMLCanvasElement) {
    this.x = ctx2d(canvas);
    this.dark = document.createElement('canvas');
    this.resize();
    window.addEventListener('resize', () => { this.resize(); this.setZone(this.zone); });
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.L.fit(window.innerWidth, window.innerHeight, dpr);
    this.canvas.width = this.L.vw; this.canvas.height = this.L.vh;
    this.canvas.style.width = '100vw'; this.canvas.style.height = '100vh';
    this.canvas.classList.add('pixel');
    this.x = ctx2d(this.canvas);
    this.buf = null;
    if (this.style === 'limited') {
      const c = document.createElement('canvas');
      c.width = this.L.vw; c.height = this.L.vh;
      // Read back every frame, so it lives in main memory.
      this.buf = this.x = c.getContext('2d', { willReadFrequently: true })!;
      this.buf.imageSmoothingEnabled = false;
    }
    this.dark.width = this.L.vw; this.dark.height = this.L.vh;
  }

  /** Settings → Art style: repaints the board in the new style. */
  setStyle(s: ArtStyle) {
    if (s === this.style) return;
    this.style = s;
    this.resize();
    this.setZone(this.zone);
  }

  setZone(id: ZoneId) {
    this.zone = id;
    setPalette(this.style === 'limited' ? id : null);
    this.art = buildZone(this.L, id);
    const { vw, vh } = this.L;
    this.waterMask = new Uint8Array(vw * vh);
    for (let Y = 0; Y < vh; Y++) for (let X = 0; X < vw; X++) this.waterMask[Y * vw + X] = waterEdge(id, this.L.wx(X), this.L.wz(Y)) < 0.95 ? 1 : 0;
    this.ripples = []; this.parts = []; this.leaps = []; this.bursts = [];
    this.flies = id === 'pond' ? [[-11, -15], [9, -17], [-12, -5], [12, -6]].map(([hx, hz]) => ({ hx, hz, x: hx, z: hz, tx: hx, tz: hz, wait: Math.random() * 2 })) : id === 'river' ? [{ hx: -9, hz: -2.5, x: -9, z: -2.5, tx: -9, tz: -2.5, wait: 1 }] : [];
    this.leaves = id === 'river' ? Array.from({ length: 16 }, () => ({ x: (Math.random() - 0.5) * 36, z: -17 + Math.random() * 15, col: ['#e0902a', '#c8c040', '#d0602a', '#80b040'][Math.floor(Math.random() * 4)], spin: Math.random() * 6 })) : [];
    this.jumps = []; this.nextJump = 3 + Math.random() * 5;
  }

  // ------------------------------------------------------------------ mapping

  /** World point (metres, h = height above the water) to CSS pixels in the window. */
  toScreen(x: number, h: number, z: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    const k = r.width / this.L.vw;
    return { x: r.left + this.L.X(x) * k, y: r.top + this.L.Y(z, h) * k };
  }
  pick(clientX: number, clientY: number): { x: number; z: number } | null {
    const r = this.canvas.getBoundingClientRect();
    const k = r.width / this.L.vw;
    return { x: this.L.wx((clientX - r.left) / k), z: this.L.wz((clientY - r.top) / k) };
  }

  // ------------------------------------------------------------------ effects

  addShake(a: number) { this.shake = Math.min(1.5, this.shake + a); }
  ripple(x: number, z: number, s: number) { this.ripples.push({ x, z, t: 0, s }); if (this.ripples.length > 60) this.ripples.shift(); }
  emit(x: number, h: number, z: number, n: number, col: string, speed: number, o: { up?: number; life?: number; gravity?: number; size?: number } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
      const life = (o.life ?? 0.7) * (0.6 + Math.random() * 0.6);
      this.parts.push({ x, z, h, vx: Math.cos(a) * s, vz: Math.sin(a) * s * 0.6, vh: (o.up ?? 1.5) * (0.6 + Math.random() * 0.8), life, max: life, col, size: (o.size ?? 0.2) > 0.2 ? 2 : 1, grav: (o.gravity ?? 4) });
    }
    if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
  }
  splash(x: number, z: number, big = 1) { this.emit(x, 0.05, z, Math.round(6 + big * 10), this.art?.col.foam ?? '#ffffff', 1.4 * big, { up: 2.2 * big, life: 0.55, gravity: 9 }); }
  tapSplash(x: number, z: number, eff: boolean) { if (eff) this.emit(x, 0.05, z, 4, this.art?.col.foam ?? '#ffffff', 0.9, { up: 1.4, life: 0.35, gravity: 9 }); }
  sonar() { this.sonarT = 0; }
  netThrow(x: number, z: number, r: number) { this.nets.push({ x, z, r, t: 0 }); this.splash(x, z, 1.4); }
  perfectFlash(i: number) { this.flash[i] = 0.45; }
  oneShot(name: string) {
    const t = this.time;
    if (name === 'hook') this.pose = { name: 'up', until: t + 0.18, hop: 0 };
    else if (name === 'miss') this.pose = { name: 'slump', until: t + 0.9, hop: 0 };
    else if (name === 'celebrate_small') this.pose = { name: 'up', until: t + 0.7, hop: 1 };
    else if (name === 'celebrate_big') this.pose = { name: 'up', until: t + 1.6, hop: 2 };
  }
  punchIn(_x: number, _z: number, a: number) { this.addShake(a * 0.4); }
  setLights(radius: number, extra: { x: number; z: number; r: number; s: number }[], lift: number) { this.lights = { radius, extra, lift }; }
  /** A catch leaps from the water in an arc to the angler's bucket. */
  leap(r: CatchResult, x: number, z: number) {
    const spot = ROD_SPOTS[0];
    // Rare and up hang at the top of the arc for a beat (a hit-stop), longer the rarer.
    const hold = r.rarity >= 2 ? CATCH_FX.holdBase + r.rarity * CATCH_FX.holdPerRarity : 0;
    this.leaps.push({ r, x0: x, z0: z, x1: spot.x - 2.6, z1: spot.z + 2.2, t: 0, dur: 0.85 + Math.min(0.6, r.rarity * 0.12), top: 2.6 + r.rarity * 0.6, hold, held: false });
    // Breaking the surface: a white water column, a spray crown, two rings.
    const big = 1 + Math.min(1.2, r.rarity * 0.25);
    this.bursts.push({ x: this.L.X(x), y: this.L.Y(z), t: 0, dur: 0.32, col: this.art?.col.foam ?? '#ffffff', kind: 'column', size: big });
    this.splash(x, z, big * 1.3);
    this.emit(x, 0.1, z, Math.round(8 * big), '#ffffff', 2.2 * big, { up: 4 * big, life: 0.7, gravity: 11, size: 1 });
    this.ripple(x, z, 1.4 * big);
    setTimeout(() => this.ripple(x, z, 2 * big), 140);
  }

  // ------------------------------------------------------------------ frame

  render(g: Game, dt: number) {
    this.time += dt;
    const art = this.art;
    if (!art) return;
    const x = this.x, L = this.L;
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const sk = this.shake * this.shakeScale;
    const sx = Math.round((Math.random() - 0.5) * sk * 6), sy = Math.round((Math.random() - 0.5) * sk * 6);
    const bob = art.boat ? Math.round(Math.sin(this.time * 1.4)) : 0;
    x.setTransform(1, 0, 0, 1, sx, sy + Math.round(this.rise * L.vh * 0.9));

    x.drawImage(art.base, 0, 0);
    this.drawWater(g, dt);
    this.drawShadows(g, false);
    this.drawRipples(dt);
    for (const r of g.rods) this.drawRodWater(g, r);
    this.drawDecoys(g);
    this.drawFlotsam(g);
    if (art.dark) this.drawDarkness(g);
    if (art.dark) this.drawShadows(g, true);
    if (art.dark) for (const r of g.rods) this.drawRodWater(g, r, true);
    x.save(); x.translate(0, bob);
    x.drawImage(art.over, 0, 0);
    this.drawAquarium(g);
    if (art.dark) blit(x, SPR.lantern, L.X(0), L.Y(BOAT_BOX.z0 + 0.6));
    this.drawRigs(g);
    x.restore();
    this.drawBoss(g); // over the darkness and the boat: these are what the player taps
    this.drawNet(dt);
    this.drawBursts(dt, true);
    this.drawLeaps(dt);
    this.drawParts(dt);
    this.drawBursts(dt, false);
    this.drawAmbient(dt);
    this.drawGulls(g);
    this.drawRain(dt);
    if (this.rise > 0) this.drawSky();
    x.setTransform(1, 0, 0, 1, 0, 0);
    const pal = palette();
    if (this.buf && pal) {
      const img = this.buf.getImageData(0, 0, L.vw, L.vh);
      snap(img, pal);
      ctx2d(this.canvas).putImageData(img, 0, 0);
    }
  }

  // ------------------------------------------------------------------ water

  private drawWater(g: Game, dt: number) {
    const x = this.x, art = this.art!, L = this.L;
    const flow = this.zone === 'river' ? TUNING.river.drift * L.u : 0;
    const bright = 0.6 - this.glow * 0.25;
    // The pack's animated water ripples: each spot plays its 4-frame ring now and then (drifting with
    // the River's current), golden while the water glows.
    if (!art.dark) {
      const rip = rippleRings(keyed(this.zone === 'abyss' ? 'ripplesPurple' : 'ripples'));
      for (const s of art.sparkles) {
        const cyc = (this.time * 0.35 + s.ph) % 3;
        if (cyc > 1) continue;
        const f = Math.min(3, Math.floor(cyc * 4));
        let X = s.x + (flow ? (this.time * flow * (1 + (s.ph % 1))) % L.vw : 0);
        if (X >= L.vw) X -= L.vw;
        if (!this.waterMask[Math.floor(s.y) * L.vw + Math.floor(X)]) continue;
        if (this.glow > 0.5) { x.globalAlpha = 0.9; }
        x.drawImage(rip, f * 16, 0, 16, 16, Math.round(X - 8), Math.round(s.y - 8), 16, 16);
        x.globalAlpha = 1;
      }
    }
    void bright;
    // Foam lapping along the shore: bright where the travelling wave is up, gone where it is down.
    for (const p of art.shore) {
      const v = Math.sin(this.time * 1.7 - p.ph);
      if (v < 0.25) continue;
      x.globalAlpha = Math.min(1, (v - 0.25) * 2.2);
      x.fillStyle = art.col.foam; x.fillRect(p.x, p.y, 1, 1);
    }
    // Foam churning around the boat's hull, and wave crests drifting across open water.
    if (art.boat) {
      const bob = Math.round(Math.sin(this.time * 1.4));
      x.fillStyle = art.col.foam;
      for (const p of art.hull) {
        const v = Math.sin(this.time * 3.1 + p.ph);
        if (v < 0) continue;
        x.globalAlpha = art.dark ? 0.35 : 0.5 + v * 0.5;
        x.fillRect(p.x, p.y + bob, 1, 1);
      }
      x.fillStyle = art.col.crest;
      for (const c of art.crests) {
        const v = Math.sin(this.time * 0.7 + c.ph);
        if (v < 0.2) continue;
        x.globalAlpha = Math.min(1, (v - 0.2) * 1.6) * (art.dark ? 0.35 : 0.85);
        const X = Math.round((c.x + this.time * 3) % (L.vw + 10)) - 5, Y = c.y;
        x.fillRect(X, Y, c.w, 1);
        x.fillRect(X + 1, Y - 1, c.w - 2, 1);
      }
    }
    x.globalAlpha = 1;
    // Sonar wave and lantern-free zones handle their own light; here only the sonar ring itself.
    this.sonarT += dt;
    if (this.sonarT < 1.3) ring(x, L.X(W.castOrigin.x), L.Y(W.castOrigin.z), (0.5 + this.sonarT * 23) * L.u, '#6ad0ff', undefined, 2);
    void g;
  }

  private drawRipples(dt: number) {
    const x = this.x, L = this.L, col = this.art!.col.foam;
    x.globalAlpha = 1;
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter(r => r.t < 0.9);
    for (const r of this.ripples) {
      const k = r.t / 0.9;
      x.globalAlpha = (1 - k) * 0.85;
      const rad = (0.25 + k * 1.1 * r.s) * L.u;
      ring(x, L.X(r.x), L.Y(r.z), rad, col, rad * 0.62);
      if (r.s > 1 && k < 0.6) ring(x, L.X(r.x), L.Y(r.z), rad * 0.55, col, rad * 0.34);
    }
    x.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ fish shadows

  /** Drawn shadow length in metres: fish read 1.45× their sim size so they stay legible at ~8 px a metre. */
  private shadowLen(s: Shadow) { return s.kind === 'whale' ? 11 : s.kind === 'deepmaw' ? 13 : { S: 1.15, M: 1.6, L: 2.3, XL: 3.6 }[s.size] * SHADOW_SCALE; }

  private drawShadows(g: Game, glowPass: boolean) {
    const x = this.x, L = this.L, art = this.art!;
    const alive = new Set<number>();
    for (const s of g.shadows) {
      alive.add(s.id);
      if (!this.shadowPhase.has(s.id)) this.shadowPhase.set(s.id, Math.random() * 10);
      if (!g.shadowVisible(s)) continue;
      const fade = s.fleeing ? Math.max(0, 1 - s.age / 2.2) : Math.min(1, s.age / 1.2);
      if (fade <= 0.05) continue;
      // In the dark, shadows outside the lantern pool glow instead.
      const inPool = this.zone === 'deep' && Math.hypot(s.x - W.castOrigin.x, s.z - W.castOrigin.z) <= g.lanternRadius() * 0.85;
      const glows = art.dark && s.kind !== 'deepmaw' && (!inPool || s.kind === 'lantern');
      if (art.dark && glowPass !== glows && s.kind !== 'deepmaw') continue;
      if (s.kind === 'deepmaw' && !glowPass && art.dark) continue;
      let col = art.col.shadow;
      if (glows) col = s.kind === 'lantern' ? 'rgba(122,240,255,0.85)' : this.zone === 'abyss' ? 'rgba(154,90,255,0.6)' : g.sonarOn() ? 'rgba(74,168,255,0.65)' : 'rgba(58,128,192,0.55)';
      if (s.kind === 'deepmaw') col = '#160a26';
      if (s.kind === 'salmon') col = 'rgba(90,30,22,0.6)';
      x.globalAlpha = fade;
      const ph = this.shadowPhase.get(s.id)!;
      const wig = Math.sin(this.time * (s.rod >= 0 ? 9 : 5) + ph) * 0.18;
      const len = this.shadowLen(s) * L.u;
      this.fishShape(L.X(s.x), L.Y(s.z), s.heading, len, len * 0.44, col, wig, s.glow ? '#ffd84a' : s.kind === 'deepmaw' ? '#9a4aff' : null);
      if (s.kind === 'deepmaw') {
        const c = Math.cos(s.heading), sn = Math.sin(s.heading);
        // Six eyes near the head, blinking open together.
        const open = 0.6 + 0.4 * Math.sin(this.time * 2.2);
        for (const [ex, ez] of [[0.38, 0.06], [0.38, -0.06], [0.34, 0.1], [0.34, -0.1], [0.3, 0.05], [0.3, -0.05]]) {
          const X = Math.round(L.X(s.x) + (ex * c - ez * sn) * len), Y = Math.round(L.Y(s.z) + (ex * sn + ez * c) * len);
          x.globalAlpha = fade * open;
          x.fillStyle = '#8a3a10'; x.fillRect(X - 1, Y - 1, 4, 4);
          x.fillStyle = '#ffe04a'; x.fillRect(X, Y, 2, 2);
          x.fillStyle = '#fffbe0'; x.fillRect(X, Y, 1, 1);
        }
      }
      x.globalAlpha = 1;
    }
    for (const id of [...this.shadowPhase.keys()]) if (!alive.has(id)) this.shadowPhase.delete(id);
  }

  /** A top-down fish silhouette rasterized pixel by pixel at any heading. */
  private fishShape(X: number, Y: number, heading: number, len: number, wid: number, col: string, wig: number, rim: string | null) {
    const x = this.x;
    const c = Math.cos(heading), s = Math.sin(heading);
    const R = Math.ceil(len * 0.6) + 2;
    const cx = Math.round(X), cy = Math.round(Y);
    const inside = (dx: number, dy: number) => {
      const u = dx * c + dy * s, v = -dx * s + dy * c;
      // Body: an egg shape, fuller toward the head; the tail is a small fan behind it.
      const bu = (u - len * 0.1) / (len * 0.38), vv = v - wig * Math.min(0, u) * 0.5;
      const fat = bu > 0 ? 0.5 : 0.5 * (1 + bu * 0.35);
      if (bu * bu + (vv / (wid * fat)) ** 2 <= 1) return true;
      if (u < -len * 0.24 && u > -len * 0.46) {
        const t = (-u - len * 0.24) / (len * 0.22);
        const vt = v - wig * (-u) * 0.8;
        return Math.abs(vt) <= wid * (0.1 + t * 0.3) && !(t > 0.7 && Math.abs(vt) < wid * (t - 0.7) * 0.6);
      }
      return false;
    };
    x.fillStyle = col;
    for (let dy = -R; dy <= R; dy++) {
      let run: number | null = null;
      for (let dx = -R; dx <= R + 1; dx++) {
        const on = dx <= R && inside(dx, dy);
        if (on && run === null) run = dx;
        if (!on && run !== null) { x.fillRect(cx + run, cy + dy, dx - run, 1); run = null; }
      }
    }
    if (rim) {
      x.fillStyle = rim;
      const a0 = x.globalAlpha;
      x.globalAlpha = a0 * (0.55 + 0.35 * Math.sin(this.time * 4));
      for (let dy = -R - 1; dy <= R + 1; dy++) for (let dx = -R - 1; dx <= R + 1; dx++) {
        if (inside(dx, dy)) continue;
        if (inside(dx + 1, dy) || inside(dx - 1, dy) || inside(dx, dy + 1) || inside(dx, dy - 1)) x.fillRect(cx + dx, cy + dy, 1, 1);
      }
      x.globalAlpha = a0;
    }
  }

  // ------------------------------------------------------------------ rods, bobbers, rings

  private spot(i: number) { return ROD_SPOTS[i] ?? ROD_SPOTS[0]; }

  /** Rod tip in world metres plus height. */
  private tip(g: Game, r: Rod): { x: number; z: number; h: number } {
    const sp = this.spot(r.index);
    let dx = 0, dz = -1;
    if (r.state !== 'ready') { const ax = r.x - sp.x, az = r.z - sp.z, d = Math.hypot(ax, az) || 1; dx = ax / d; dz = az / d; }
    let reach = 1.6, h = 2.1;
    if (r.state === 'casting') {
      const t = Math.min(1, r.stateT / TUNING.cast.flightTime);
      reach = 1.6 * (t * 2 - 1) - 0.2; h = 2.4;
    }
    if (r.state === 'reel' || r.state === 'landing') { reach = 1.3; h = 1.8 + Math.sin(this.time * 18) * 0.06; }
    if (r.state === 'bite') h = 1.95;
    void g;
    // Scaled to the 30-row figure: the rod leaves the hands ~2.7 m up and reaches past the hat.
    return { x: sp.x + dx * reach * 1.35, z: sp.z - 0.35 + dz * reach * 1.35, h: h * 1.75 };
  }

  /** Where the bobber is drawn (world + height), or null when it is not out. */
  private bobber(g: Game, r: Rod): { x: number; z: number; h: number } | null {
    const t = this.tip(g, r);
    switch (r.state) {
      case 'ready': case 'reveal': case 'recover': return { x: t.x, z: t.z, h: t.h - 1.2 };
      case 'casting': {
        const k = Math.min(1, r.stateT / TUNING.cast.flightTime);
        return { x: t.x + (r.x - t.x) * k, z: t.z + (r.z - t.z) * k, h: (t.h - 1.2) * (1 - k) + Math.sin(k * Math.PI) * 3.2 };
      }
      default: return { x: r.x, z: r.z, h: 0 };
    }
  }

  /** The water-level parts of a rod: lure and countdown rings, bite rings, reel glow, the bobber. */
  private drawRodWater(g: Game, r: Rod, glowPass = false) {
    const x = this.x, L = this.L, art = this.art!;
    const st = r.state;
    if (!['waiting', 'bitehold', 'bite', 'landing', 'reel'].includes(st)) return;
    if (glowPass && !art.dark) return;
    const X = L.X(r.x), Y = L.Y(r.z);
    const crew = !!r.crew;
    const col = ROD_COLORS[r.index] ?? '#ffffff';
    const base = 0.42 * L.u;
    if ((st === 'waiting' || st === 'landing') && !crew) {
      // Tap radius as a dotted circle, countdown arc around the bobber.
      const lr = g.lureRadius() * L.u;
      x.fillStyle = mix(col, '#ffffff', 0.3);
      x.globalAlpha = 0.45;
      const n = Math.max(16, Math.round(lr * 1.6));
      for (let i = 0; i < n; i += 2) { const a = (i / n) * Math.PI * 2; x.fillRect(Math.round(X + Math.cos(a) * lr), Math.round(Y + Math.sin(a) * lr * 0.7), 1, 1); }
      x.globalAlpha = 1;
    }
    if (st === 'waiting' && !crew) {
      const frac = Math.max(0, Math.min(1, r.biteTimer / Math.max(0.01, r.biteStart)));
      const cr = base * 1.9;
      const steps = Math.max(24, Math.round(cr * 7));
      x.fillStyle = frac < 0.25 ? '#ffe36a' : col;
      for (let i = 0; i < steps * frac; i++) {
        const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
        x.fillRect(Math.round(X + Math.cos(a) * cr), Math.round(Y + Math.sin(a) * cr * 0.75), 1, 2);
      }
    }
    if (st === 'bite' && !crew) {
      // The breathing ring: gold while a click would be Perfect, red on the last breath.
      const t = g.now - r.ringT, left = g.breathsLeft(r);
      const tight = base * 2.9, rr = tight * (1 + g.ringOpen(t) * 1.3);
      const gold = g.offBeat(t) <= g.perfectHalf();
      const c = gold ? '#ffe36a' : left <= 1 ? '#ff5a4a' : '#ffffff';
      x.globalAlpha = 0.5;
      ring(x, X, Y, tight, gold ? '#ffe36a' : '#dff4ff', tight * 0.75, 1);
      x.globalAlpha = 1;
      ring(x, X, Y, rr, c, rr * 0.75, gold ? 3 : 2);
      // One pip per breath left.
      const n = TUNING.hook.pulses, x0 = Math.round(X - (n * 4 - 1) / 2), y0 = Math.round(Y + tight * 0.75 + 5);
      x.fillStyle = '#10202a';
      x.fillRect(x0 - 1, y0 - 1, n * 4 + 1, 5);
      for (let i = 0; i < n; i++) { x.fillStyle = i >= left ? '#3a5866' : left <= 1 ? '#ff5a4a' : '#ffffff'; x.fillRect(x0 + i * 4, y0, 3, 3); }
    }
    if (st === 'landing' && r.pending) {
      const rar = r.pending.rarity;
      const k = 1 - r.reelLeft / Math.max(1, r.reelTotal);
      const rc = rar === 0 ? '#e8f0f4' : RARITIES[rar].color;
      // The rarity glow builds under the ring as the fish comes in.
      const gr = base * (1.6 + k * (1.2 + rar * 0.5)) * (1 + Math.sin(this.time * (8 + rar * 3)) * 0.1 * (1 + rar));
      x.globalAlpha = 0.12 + 0.35 * k;
      disc(x, X, Y, gr, rc, gr * 0.75);
      x.globalAlpha = 1;
      if (!crew) this.pullRing(g, r, X, Y, base, rc);
      // One pip per tap still needed, under the bobber; they go out as the fish comes in.
      if (!crew) {
        const w = r.reelTotal * 4 - 1, x0 = Math.round(X - w / 2), y0 = Math.round(Y + base * 2.9 * 0.75 + 5);
        x.fillStyle = '#10202a';
        x.fillRect(x0 - 1, y0 - 1, w + 2, 5);
        for (let i = 0; i < r.reelTotal; i++) { x.fillStyle = i < r.reelTotal - r.reelLeft ? '#3a5866' : '#ffe36a'; x.fillRect(x0 + i * 4, y0, 3, 3); }
      }
    }
    if (st === 'reel' && !crew && g.reel?.rod === r.index) this.pullRing(g, r, X, Y, base, '#dff4ff');
    if (this.flash[r.index] > 0) {
      const k = 1 - this.flash[r.index] / 0.45;
      x.globalAlpha = 1 - k;
      ring(x, X, Y, base * (1.3 + k * 3), '#fff6c0', base * (1.3 + k * 3) * 0.75, 2);
      x.globalAlpha = 1;
    }
    // The bobber itself.
    const dip = st === 'bite' || st === 'landing' || st === 'reel';
    const by = Y + (st === 'waiting' || st === 'bitehold' ? Math.round(Math.sin(this.time * 2.6 + r.index)) : 0);
    const jx = st === 'reel' ? Math.round(Math.sin(this.time * 31) * 1.5) : st === 'landing' ? Math.round(Math.sin(this.time * 22)) : 0;
    blit(x, dip ? SPR.bobberDip : SPR.bobber, X + jx, by - (dip ? 0 : 1));
  }

  // ------------------------------------------------------------------ the angler, crew, rods, lines

  private drawRigs(g: Game) {
    const x = this.x, L = this.L;
    for (const r of g.rods) {
      const sp = this.spot(r.index);
      const SX = L.X(sp.x), SY = L.Y(sp.z);
      // A soft shadow on the planks under each figure or rod holder.
      x.globalAlpha = 0.28;
      disc(x, Math.round(SX + 1), Math.round(SY + 3), 4.5, '#1a0e06', 1.6);
      x.globalAlpha = 1;
      const look = r.index === 0 ? 'angler' : r.crew ? crewLook(r.crew) : null;
      const tip = this.tip(g, r);
      const TX = L.X(tip.x), TY = L.Y(tip.z, tip.h);
      let handX = SX, handY = SY - 10;
      if (look) {
        // Each figure runs on its own clock so the crew never move in step.
        const ph = this.time + r.index * 1.37;
        let pose: Pose = 'hold', dip = Math.sin(ph * 2.6) > 0.35 ? 1 : 0, head = 0, jx = 0, hop = 0;
        let wind = false;
        if (r.state === 'ready' || r.state === 'reveal' || r.state === 'recover') {
          pose = 'idle';
          // Idle fidgets on a 7-second loop: scratch under the hat, look left, look right.
          const f = ph % ANGLER_ANIM.fidgetLoop;
          if (f < 0.9) pose = 'scratch';
          else if (f > 3 && f < 3.9) head = -1;
          else if (f > 3.9 && f < 4.8) head = 1;
        }
        if (r.state === 'waiting') { const f = ph % ANGLER_ANIM.lookLoop; if (f > 5 && f < 6) head = Math.sign(Math.sin(r.index + 1.3)) || 1; }
        // A bite: the rod hand trembles.
        if (r.state === 'bite' || r.state === 'bitehold') { jx = Math.floor(this.time * 24) % 2; dip = 0; }
        if (r.state === 'casting') {
          if (r.stateT < ANGLER_ANIM.windUp) { pose = 'wind'; wind = true; }
          else if (r.stateT < TUNING.cast.flightTime * 0.4) pose = 'up';
          dip = 0;
        }
        if (r.state === 'landing' || r.state === 'reel') { pose = Math.floor(this.time * 9) % 2 ? 'hold' : 'hold2'; dip = Math.floor(this.time * 9) % 2; }
        if (r.index === 0 && this.time < this.pose.until) {
          pose = this.pose.name; dip = 0;
          if (this.pose.hop) {
            hop = Math.round(Math.abs(Math.sin(this.time * 14)) * 2 * this.pose.hop);
            // Cheering pumps the fists.
            if (pose === 'up') pose = Math.floor(this.time * 7) % 2 ? 'up' : 'up2';
          }
          // A miss shakes the head for the first half second.
          if (pose === 'slump' && this.pose.until - this.time > 0.4) head = Math.floor(this.time * 12) % 2 ? 1 : -1;
        }
        // The pack figure: back view while fishing, side views to glance around, facing the camera to
        // show off a catch. Reeling walks on the spot; casting uses the attack frame.
        let col: number = FACE.up, row = 0;
        if (head) col = head < 0 ? FACE.left : FACE.right;
        if (pose === 'scratch') col = FACE.left;
        if (pose === 'hold' || pose === 'hold2') row = Math.floor(this.time * 8 + r.index) % 4;
        if (pose === 'wind' || pose === 'up') { row = 4; if (this.pose.hop && r.index === 0 && this.time < this.pose.until) { col = FACE.down; row = Math.floor(this.time * 7) % 2 ? 6 : 5; } }
        if (pose === 'up2') { col = FACE.down; row = 5; }
        if (pose === 'slump') { col = head < 0 ? FACE.left : head > 0 ? FACE.right : FACE.down; row = 0; }
        const spr = charFrame(look, col, row);
        const top = Math.round(SY - 14 - hop), left = Math.round(SX - 8) + jx;
        x.drawImage(sheet('shadow'), Math.round(SX - 6), Math.round(SY - 2));
        // Rod and line first, so the body covers the butt of the rod.
        handX = SX + 3 + jx; handY = top + 9;
        if (wind) this.drawRod(g, r, handX, handY, handX + 8, handY + 12);
        else this.drawRod(g, r, handX, handY, TX + jx, TY);
        if (dip && row === 0) {
          // Breathing: the upper body settles a pixel on the out-breath.
          x.drawImage(spr, 0, 0, 16, 10, left, top + 1, 16, 10);
          x.drawImage(spr, 0, 10, 16, 6, left, top + 10, 16, 6);
        } else x.drawImage(spr, left, top);
      } else {
        // A rod in a holder.
        blit(x, SPR.holder, SX, SY - 2);
        this.drawRod(g, r, SX, SY - 4, TX, TY);
      }
    }
  }

  private drawRod(g: Game, r: Rod, hx: number, hy: number, tx: number, ty: number) {
    const x = this.x, L = this.L;
    const tier = g.run.rodTier;
    const rodCol = ['#a0703a', '#e0e0e8', '#ffd040', '#5ab0ff', '#ff6ad0', '#c0f0ff'][tier] ?? '#a0703a';
    line(x, hx, hy, tx, ty, shade(rodCol, -0.45));
    line(x, hx + 1, hy, tx + 1, ty, rodCol);
    // Reel on the rod near the hands.
    x.fillStyle = '#3a3a44'; x.fillRect(Math.round(hx + (tx - hx) * 0.15) - 1, Math.round(hy + (ty - hy) * 0.15), 3, 2);
    // The line from the tip to the bobber.
    const b = this.bobber(g, r);
    if (!b) return;
    const bx = L.X(b.x), by = L.Y(b.z, b.h);
    const taut = r.state === 'reel' || r.state === 'landing' || r.state === 'bite';
    const sag = taut ? 0 : r.state === 'casting' ? 0 : Math.min(14, Math.hypot(bx - tx, by - ty) * 0.18);
    x.globalAlpha = 0.9;
    curve(x, tx, ty, (tx + bx) / 2, (ty + by) / 2 + sag, bx, by, this.art!.col.line);
    x.globalAlpha = 1;
    if (r.state === 'ready' || r.state === 'reveal' || r.state === 'recover' || r.state === 'casting') blit(x, SPR.bobber, bx, by);
  }

  // ------------------------------------------------------------------ aquarium (GDD §7.8)

  private drawAquarium(g: Game) {
    if (!g.has('aquarium')) return;
    const x = this.x, L = this.L;
    const X = L.X(-3.0), Y = L.Y(1.2);
    blit(x, SPR.tank, X, Y);
    g.run.aquarium.forEach((f, i) => {
      const fx = X - 4 + ((Math.sin(this.time * (0.6 + i * 0.17) + i * 2) + 1) / 2) * 8;
      const fy = Y - 2 + (i % 3);
      x.fillStyle = RARITIES[f.rarity].color; x.fillRect(Math.round(fx), fy, 2, 1);
    });
  }

  // ------------------------------------------------------------------ deep-sea extras

  private drawDarkness(g: Game) {
    const d = this.dark, c = ctx2d(d), L = this.L;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, d.width, d.height);
    const lift = this.lights.lift;
    c.fillStyle = this.zone === 'abyss' ? `rgba(6,2,16,${0.84 - lift * 0.5})` : `rgba(3,8,22,${0.74 - lift * 0.5})`;
    c.fillRect(0, 0, d.width, d.height);
    c.globalCompositeOperation = 'destination-out';
    const pool = (wx: number, wz: number, rad: number, s: number) => {
      // Three stepped bands of light: pixel art has no soft gradients.
      for (const [k, a] of [[1, 0.45], [0.82, 0.55], [0.64, 1]] as const) {
        c.fillStyle = `rgba(0,0,0,${a * s})`;
        disc(c, L.X(wx), L.Y(wz), rad * k * L.u, `rgba(0,0,0,${a * s})`, rad * k * L.u * 0.78);
      }
    };
    pool(W.castOrigin.x, W.castOrigin.z, this.zone === 'deep' ? g.lanternRadius() : this.lights.radius, 1);
    for (const e of this.lights.extra) pool(e.x, e.z, e.r, e.s * 1.6);
    c.globalCompositeOperation = 'source-over';
    this.x.drawImage(d, 0, 0);
    // The lantern lights the water it reaches: warm stepped bands added on top.
    const x = this.x, lr = this.zone === 'deep' ? g.lanternRadius() : this.lights.radius;
    const warm = this.zone === 'abyss' ? '#8a5aff' : '#ffc860';
    x.globalCompositeOperation = 'lighter';
    for (const [k, a] of [[1, 0.07], [0.78, 0.08], [0.55, 0.1]] as const) {
      x.globalAlpha = a;
      disc(x, L.X(W.castOrigin.x), L.Y(W.castOrigin.z), lr * k * L.u, warm, lr * k * L.u * 0.78);
    }
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    // Marine snow: dim specks sinking slowly through the dark, a few of them faintly glowing.
    const art = this.art!;
    for (const sp of art.sparkles) {
      const Y = (sp.y + this.time * (2 + (sp.ph % 1) * 3)) % L.vh;
      const X = sp.x + Math.round(Math.sin(this.time * 0.5 + sp.ph) * 2);
      const glow = (sp.ph % 7) < 0.5;
      x.globalAlpha = glow ? 0.5 + 0.4 * Math.sin(this.time * 2 + sp.ph) : 0.28;
      x.fillStyle = glow ? art.col.foam : '#a8c0d8';
      x.fillRect(X, Math.floor(Y), 1, 1);
    }
    x.globalAlpha = 1;
  }

  /** The reel ring: closes after every click, gold while a click is a big pull. */
  private pullRing(g: Game, r: Rod, X: number, Y: number, base: number, col: string) {
    const x = this.x, gold = g.pullGold(r);
    const tight = base * 2.9, rr = tight * (1 + g.ringOpen(g.now - r.ringT, g.pullTime()) * 1.1);
    x.globalAlpha = 0.5;
    ring(x, X, Y, tight, gold ? '#ffe36a' : col, tight * 0.75, 1);
    x.globalAlpha = 1;
    ring(x, X, Y, rr, gold ? '#ffe36a' : '#ffffff', rr * 0.75, gold ? 3 : 2);
  }

  /** Anglerfish lights breathe like a bite, but green, with no line and no pips. */
  private drawDecoys(g: Game) {
    const x = this.x, L = this.L;
    for (const d of g.decoys) {
      const X = L.X(d.x), Y = L.Y(d.z);
      const tight = 0.42 * L.u * 2.9, rr = tight * (1 + g.ringOpen(g.now - d.t0) * 1.3);
      ring(x, X, Y, rr, '#b0ff8a', rr * 0.75, 2);
      ring(x, X, Y, tight, '#dff4ff', tight * 0.75, 1);
      disc(x, X, Y - 1 - Math.abs(Math.sin(this.time * 6)) * 2, 1.5, '#d0ff9a');
    }
  }

  /** Floating crates (GDD §6.1b): bobbing, a wake behind, and a glint that blinks to draw the eye. */
  private drawFlotsam(g: Game) {
    const x = this.x, L = this.L, art = this.art!;
    for (const f of g.flotsam) {
      const X = Math.round(L.X(f.x)), Y = Math.round(L.Y(f.z) + Math.sin(this.time * 2.4 + f.id) * 0.8);
      const fade = Math.min(1, f.t / 0.8);
      x.globalAlpha = 0.7 * fade;
      x.fillStyle = art.col.foam;
      const back = f.vx > 0 ? -1 : 1;
      for (let k = 1; k <= 3; k++) { x.fillRect(X + back * (4 + k * 3), Y - 2 - (k % 2), 2, 1); x.fillRect(X + back * (4 + k * 3), Y + 3 + (k % 2), 2, 1); }
      x.globalAlpha = 0.3 * fade; disc(x, X + 1, Y + 2, 5, '#06201c', 2); x.globalAlpha = fade;
      // The crate: dark outline, planks, a lighter lid and a rope band.
      x.fillStyle = '#2a1a10'; x.fillRect(X - 5, Y - 4, 11, 9);
      x.fillStyle = '#b8844e'; x.fillRect(X - 4, Y - 3, 9, 7);
      x.fillStyle = '#d8a868'; x.fillRect(X - 4, Y - 3, 9, 1); x.fillRect(X - 4, Y - 3, 1, 7);
      x.fillStyle = '#7a4a24'; x.fillRect(X - 4, Y, 9, 1); x.fillRect(X + 4, Y - 3, 1, 7);
      x.fillStyle = '#e8d098'; x.fillRect(X, Y - 3, 1, 7);
      x.fillStyle = '#ffd84a'; x.fillRect(X - 2, Y - 2, 1, 1);
      // Glint: a four-point star that flashes once a second.
      const ph = (this.time + f.id * 0.37) % 1.1;
      if (ph < 0.35) {
        const r = ph < 0.12 ? 1 : ph < 0.24 ? 2 : 1;
        x.fillStyle = '#ffffff';
        x.fillRect(X + 4, Y - 6 - r, 1, r * 2 + 1); x.fillRect(X + 4 - r, Y - 6, r * 2 + 1, 1);
      }
      x.globalAlpha = 1;
    }
  }

  private drawBoss(g: Game) {
    const ringB = g.bossRing();
    if (!ringB || !g.boss) return;
    const x = this.x, L = this.L;
    const t = g.now - ringB.t0;
    const big = g.boss.phase === 3 ? 2.2 : 1;
    const base = 0.42 * L.u * 1.7 * big;
    const X = L.X(ringB.x), Y = L.Y(ringB.z);
    // The outer ring is the time left; the inner one swells with every tap.
    const left = Math.max(0, Math.min(1, 1 - t / ringB.time));
    const cr = base * 2.2, steps = Math.round(cr * 7);
    x.globalAlpha = t < 0 ? 0.3 : 1;
    x.fillStyle = left < 0.3 ? '#ff5050' : '#ff9a3a';
    for (let i = 0; i < steps * left; i++) {
      const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
      x.fillRect(Math.round(X + Math.cos(a) * cr), Math.round(Y + Math.sin(a) * cr * 0.75), 2, 2);
    }
    const k = 1 - Math.max(0, ringB.left) / ringB.taps;
    const rr = base * (0.8 + k * 1.2) * (1 + Math.sin(this.time * 14) * 0.08);
    ring(x, X, Y, rr, '#ffe36a', rr * 0.75, 2);
    x.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ leaps, particles, gulls, net, rain

  /** The fish's frame as a flat white shape, for the one-frame hit flash. */
  private white(f: HTMLCanvasElement) {
    let w = this.whites.get(f);
    if (!w) { w = silhouette(f, '#ffffff'); this.whites.set(f, w); }
    return w;
  }

  private tints = new Map<string, WeakMap<HTMLCanvasElement, HTMLCanvasElement>>();
  private tinted(f: HTMLCanvasElement, col: string) {
    let m = this.tints.get(col);
    if (!m) { m = new WeakMap(); this.tints.set(col, m); }
    let t = m.get(f);
    if (!t) { t = silhouette(f, col); m.set(f, t); }
    return t;
  }

  private drawLeaps(dt: number) {
    const x = this.x, L = this.L;
    for (const lp of this.leaps) {
      // Freeze at the apex for the hit-stop, then carry on.
      if (!lp.held && lp.hold > 0 && lp.t / lp.dur >= 0.45) {
        lp.held = true;
        lp.rays = lp.r.rarity >= 3;
      }
      if (lp.held && lp.hold > 0) { lp.hold -= dt; continue; }
      lp.t += dt;
    }
    for (const lp of this.leaps.filter(l => l.t >= l.dur)) {
      // Landing on the pier: a thump ring, a coin fountain and planks dust.
      const col = lp.r.rarity >= 1 ? RARITIES[lp.r.rarity].color : '#ffe36a';
      const X = L.X(lp.x1), Y = L.Y(lp.z1, 0.4);
      this.bursts.push({ x: X, y: Y, t: 0, dur: 0.4, col, kind: 'impact', size: 1 + lp.r.rarity * 0.35 });
      this.emit(lp.x1, 1.2, lp.z1, 10 + lp.r.rarity * 6, col, 1.6, { up: 2, life: 0.6, gravity: 6 });
      this.emit(lp.x1, 0.6, lp.z1, 6 + lp.r.rarity * 4, '#ffd23a', 1.2, { up: 5 + lp.r.rarity * 0.6, life: 0.9, gravity: 12, size: 1 });
      this.emit(lp.x1, 0.2, lp.z1, 6, '#c8a070', 1.8, { up: 0.8, life: 0.35, gravity: 4 });
      this.addShake(0.05 + lp.r.rarity * 0.04);
    }
    this.leaps = this.leaps.filter(l => l.t < l.dur);
    for (const lp of this.leaps) {
      const k = lp.t / lp.dur;
      const e = k < 0.25 ? k / 0.25 * 0.18 : 0.18 + (k - 0.25) / 0.75 * 0.82;
      const wx = lp.x0 + (lp.x1 - lp.x0) * e, wz = lp.z0 + (lp.z1 - lp.z0) * e;
      const h = Math.sin(k * Math.PI) * lp.top + (1 - k) * 0.2 + k * 1.2;
      const X = L.X(wx), Y = L.Y(wz, h);
      const size = (lp.r.trophy || lp.r.mutation === 'giant' ? 1.5 : 1) * LEAP_SIZE;
      const frames = fishFrames(lp.r.speciesId, size);
      const fi = lp.held && lp.hold > 0 ? 0 : Math.floor(lp.t * 14) % 4;
      const f = frames[fi];
      // Water drips off the fish as it rises; a rarity-coloured spark trail behind Uncommon and up.
      if (k < 0.5 && Math.random() < 0.6) this.emit(wx, h - 0.3, wz, 1, this.art?.col.foam ?? '#ffffff', 0.3, { up: -0.5, life: 0.5, gravity: 8 });
      if (lp.r.rarity >= 1 && Math.random() < 0.35 + lp.r.rarity * 0.12) this.emit(wx, h, wz, 1, RARITIES[lp.r.rarity].color, 0.4, { up: 0.2, life: 0.45, gravity: 0.5 });
      // Epic and up burst into rays from the fish itself as the hit-stop begins.
      if (lp.rays) { lp.rays = false; this.bursts.push({ x: Math.round(X), y: Math.round(Y), t: 0, dur: lp.hold + 0.5, col: RARITIES[lp.r.rarity].color, kind: 'rays', size: f.width * 0.55 + 8 + lp.r.rarity * 4 }); }
      const flip = lp.x1 < lp.x0;
      // Rarity aura: the fish's shape in the rarity colour, two pixels out all round, pulsing.
      if (lp.r.rarity >= 2) {
        const glow = this.tinted(f, RARITIES[lp.r.rarity].color);
        x.globalAlpha = this.buf ? 1 : 0.6 + 0.4 * Math.sin(this.time * 18);
        for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) blit(x, glow, X + ox, Y + oy, flip);
        x.globalAlpha = 1;
      }
      // Squash and stretch: tall as it leaves the water, wide as it lands.
      const st = k < 0.18 ? 1 + (0.18 - k) * 1.4 : k > 0.86 ? 1 - (k - 0.86) * 1.6 : 1;
      if (st !== 1) {
        const w = Math.round(f.width / Math.sqrt(st)), hh = Math.round(f.height * st);
        x.save(); x.translate(Math.round(X), Math.round(Y));
        if (flip) x.scale(-1, 1);
        x.drawImage(f, -Math.round(w / 2), -Math.round(hh / 2), w, hh); x.restore();
      } else drawFishAt(x, lp.r.speciesId, X, Y, fi, flip, 1, size);
      // Hit flash: the first frames out of the water, and the start of the hold, show the fish white.
      if (lp.t < 0.07 || (lp.held && lp.hold > 0 && Math.floor(this.time * 18) % 3 === 0)) blit(x, this.white(f), X, Y, flip);
      if (lp.r.mutation === 'golden' && Math.random() < 0.5) this.emit(wx, h, wz, 1, '#ffe04a', 0.4, { up: 0.3, life: 0.4, gravity: 1 });
      // Shadow on the water under the leaping fish.
      x.globalAlpha = 0.3;
      disc(x, L.X(wx), L.Y(wz), Math.max(2, f.width * 0.3 * (1 - h / 8)), '#0a1a20', 1.5);
      x.globalAlpha = 1;
    }
  }

  /** Rays behind the leap (under the fish), the water column and the landing thump (on top). */
  private drawBursts(dt: number, under: boolean) {
    const x = this.x;
    if (!under) { for (const b of this.bursts) b.t += dt; this.bursts = this.bursts.filter(b => b.t < b.dur); }
    for (const b of this.bursts) {
      const k = b.t / b.dur;
      if (b.kind === 'rays') {
        if (!under) continue;
        // Eight rotating rays in alternating lengths, two pixels wide, fading at the end.
        const n = 10, len = b.size * Math.min(1, k * 5), rot = this.time * 1.2;
        // Half-clear colours would snap to the water in the limited palette, so there the rays stay solid.
        x.globalAlpha = this.buf ? 1 : (k > 0.7 ? (1 - k) / 0.3 : 1) * 0.75;
        for (let i = 0; i < n; i++) {
          const a = rot + (i / n) * Math.PI * 2, l = len * (i % 2 ? 0.6 : 1);
          const ex = b.x + Math.cos(a) * l, ey = b.y + Math.sin(a) * l * 0.8;
          line(x, Math.round(b.x), Math.round(b.y), Math.round(ex), Math.round(ey), b.col);
          line(x, Math.round(b.x) + 1, Math.round(b.y), Math.round(ex) + 1, Math.round(ey), shade(b.col, 0.3));
        }
        ring(x, b.x, b.y, len * (0.55 + k * 0.4), '#ffffff', len * (0.55 + k * 0.4) * 0.8);
        x.globalAlpha = 1;
        continue;
      }
      if (under) continue;
      if (b.kind === 'column') {
        // A white column of water that shoots up and collapses into a spray crown.
        const hgt = Math.round(Math.sin(Math.min(1, k * 1.4) * Math.PI) * 14 * b.size), w = Math.round(3 + b.size * 2);
        x.globalAlpha = 1 - k * 0.6;
        x.fillStyle = b.col; x.fillRect(Math.round(b.x - w / 2), Math.round(b.y - hgt), w, hgt);
        x.fillStyle = '#ffffff'; x.fillRect(Math.round(b.x - w / 2) + 1, Math.round(b.y - hgt), Math.max(1, w - 3), Math.max(0, hgt - 2));
        const cr = 3 + k * 8 * b.size;
        ring(x, b.x, b.y, cr, '#ffffff', cr * 0.45, 2);
        x.globalAlpha = 1;
      } else {
        // The landing thump: a flat ring snapping outwards and four star sparks.
        const r = 4 + k * 12 * b.size;
        x.globalAlpha = 1 - k;
        ring(x, b.x, b.y, r, b.col, r * 0.45, 2);
        if (k < 0.5) for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4, d = 3 + k * 18 * b.size;
          const sx = Math.round(b.x + Math.cos(a) * d), sy = Math.round(b.y - 4 + Math.sin(a) * d * 0.6);
          x.fillStyle = '#ffffff'; x.fillRect(sx, sy - 1, 1, 3); x.fillRect(sx - 1, sy, 3, 1);
        }
        x.globalAlpha = 1;
      }
    }
  }

  private drawParts(dt: number) {
    const x = this.x, L = this.L;
    for (const p of this.parts) {
      p.life -= dt;
      p.x += p.vx * dt; p.z += p.vz * dt; p.h += p.vh * dt; p.vh -= p.grav * dt;
      if (p.h < 0 && p.vh < 0) { p.h = 0; p.life = Math.min(p.life, 0.05); }
    }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const p of this.parts) {
      x.fillStyle = p.col;
      x.globalAlpha = Math.min(1, p.life / p.max * 2);
      x.fillRect(Math.round(L.X(p.x)), Math.round(L.Y(p.z, p.h)), p.size, p.size);
    }
    x.globalAlpha = 1;
  }

  private drawAmbient(dt: number) {
    const x = this.x, L = this.L, art = this.art!;
    // Leaves ride the current (drawn under the line and the angler would be nicer, but they stay out of the lanes).
    for (const lf of this.leaves) {
      lf.x += TUNING.river.drift * 0.8 * dt; lf.spin += dt;
      if (lf.x > 18) { lf.x = -18; lf.z = -17 + Math.random() * 15; }
      const X = Math.round(L.X(lf.x)), Y = Math.round(L.Y(lf.z + Math.sin(lf.spin) * 0.15));
      x.fillStyle = shade(lf.col, -0.4); x.fillRect(X - 1, Y + 1, 3, 1);
      x.fillStyle = lf.col; x.fillRect(X - 1, Y, 3, 1); x.fillRect(Math.floor(lf.spin) % 2 ? X - 1 : X + 1, Y - 1, 1, 1);
    }
    // Dragonflies dart between hover points near their reed beds.
    for (const f of this.flies) {
      f.wait -= dt;
      if (f.wait <= 0) { f.tx = f.hx + (Math.random() - 0.5) * 5; f.tz = f.hz + (Math.random() - 0.5) * 3; f.wait = 1 + Math.random() * 2.5; }
      f.x += (f.tx - f.x) * Math.min(1, dt * 4); f.z += (f.tz - f.z) * Math.min(1, dt * 4);
      const X = Math.round(L.X(f.x)), Y = Math.round(L.Y(f.z, 1.2));
      x.globalAlpha = 0.25; x.fillStyle = '#0a2020'; x.fillRect(X - 1, Math.round(L.Y(f.z)), 3, 1); x.globalAlpha = 1;
      x.fillStyle = '#2a8ad8'; x.fillRect(X, Y - 2, 1, 5);
      x.fillStyle = '#1a3a6a'; x.fillRect(X, Y - 3, 1, 1);
      x.fillStyle = Math.floor(this.time * 30) % 2 ? '#e8f4ff' : '#a8c8e0';
      x.fillRect(X - 3, Y - 1, 3, 1); x.fillRect(X + 1, Y - 1, 3, 1);
      if (Math.floor(this.time * 30) % 2) { x.fillRect(X - 2, Y + 1, 2, 1); x.fillRect(X + 1, Y + 1, 2, 1); }
    }
    // Now and then a fish jumps clear of the water (not in the dark zones).
    if (!art.dark) {
      this.nextJump -= dt;
      if (this.nextJump <= 0) {
        this.nextJump = 5 + Math.random() * 7;
        const pool = SPECIES.filter(sp => sp.zone === this.zone && !sp.junk && sp.shadow !== 'XL');
        const sp = pool[Math.floor(Math.random() * pool.length)];
        const jx = (Math.random() - 0.5) * 22, jz = -16 + Math.random() * 10;
        if (sp && waterEdge(this.zone, jx, jz) < 0.8) { this.jumps.push({ id: sp.id, x: jx, z: jz, t: 0, dir: Math.random() < 0.5 ? 1 : -1 }); this.splash(jx, jz, 0.6); this.ripple(jx, jz, 1); }
      }
    }
    for (const j of this.jumps) {
      j.t += dt;
      const k = j.t / 0.7;
      if (k >= 1) continue;
      const wx = j.x + j.dir * k * 1.6;
      drawFishAt(x, j.id, L.X(wx), L.Y(j.z, Math.sin(k * Math.PI) * 1.6), Math.floor(j.t * 12), j.dir < 0, 1, 1.3);
    }
    for (const j of this.jumps.filter(j => j.t >= 0.7)) { this.splash(j.x + j.dir * 1.6, j.z, 0.5); this.ripple(j.x + j.dir * 1.6, j.z, 1); }
    this.jumps = this.jumps.filter(j => j.t < 0.7);
  }

  private drawGulls(g: Game) {
    const x = this.x, L = this.L;
    for (const gl of g.gulls) {
      x.globalAlpha = 0.25;
      disc(x, L.X(gl.x), L.Y(gl.z), 4, '#0a2030', 1.5);
      x.globalAlpha = 1;
      const f = SPR.gull[Math.floor(this.time * 6 + gl.id) % 2];
      blit(x, f, L.X(gl.x), L.Y(gl.z, gl.y), gl.vx < 0);
    }
  }

  private drawNet(dt: number) {
    const x = this.x, L = this.L;
    for (const n of this.nets) n.t += dt;
    this.nets = this.nets.filter(n => n.t < 1.1);
    const netAt = (wx: number, wz: number, r: number, a: number, col: string) => {
      const X = L.X(wx), Y = L.Y(wz), R = r * L.u;
      x.globalAlpha = a;
      ring(x, X, Y, R, col, R * 0.75, 1);
      for (let k = -2; k <= 2; k++) {
        const o = (k / 3) * R;
        const w = Math.sqrt(Math.max(0, R * R - o * o));
        line(x, X - w, Y + o * 0.75, X + w, Y + o * 0.75, col);
        line(x, X + o, Y - w * 0.75, X + o, Y + w * 0.75, col);
      }
      x.globalAlpha = 1;
    };
    for (const n of this.nets) netAt(n.x, n.z, n.r * Math.min(1, n.t * 3), 1 - n.t / 1.1, '#f0e0b0');
    if (this.netPreview) netAt(this.netPreview.x, this.netPreview.z, this.netPreview.r, 0.85, '#fff2b0');
  }

  private drawRain(dt: number) {
    const x = this.x, L = this.L;
    const want = Math.round(this.rain * 260);
    while (this.drops.length < want) this.drops.push({ x: Math.random() * L.vw, y: Math.random() * L.vh, v: 140 + Math.random() * 80 });
    if (this.drops.length > want) this.drops.length = want;
    if (!want) return;
    x.fillStyle = `rgba(30,40,70,${0.16 * this.rain})`;
    x.fillRect(0, 0, L.vw, L.vh);
    x.fillStyle = 'rgba(220,235,255,0.7)';
    for (const d of this.drops) {
      d.y += d.v * dt; d.x -= d.v * dt * 0.25;
      if (d.y > L.vh) { d.y = -4; d.x = Math.random() * (L.vw + 40); if (Math.random() < 0.5) { const rx = Math.floor(Math.random() * L.vw), ry = Math.floor(Math.random() * L.vh); if (this.waterMask[ry * L.vw + rx]) this.ripple(L.wx(rx), L.wz(ry), 0.3); } }
      if (d.x < 0) d.x += L.vw;
      x.fillRect(Math.round(d.x), Math.round(d.y), 1, 3);
    }
  }

  private drawSky() {
    const x = this.x, L = this.L;
    const h = Math.round(this.rise * L.vh * 0.9);
    const cols = ['#ffe0b0', '#ffc8a0', '#b0d8ff', '#8ac0ff', '#6aa0f0'];
    for (let i = 0; i < cols.length; i++) {
      x.fillStyle = cols[i];
      x.fillRect(0, -h + Math.floor((h * i) / cols.length), L.vw, Math.ceil(h / cols.length) + 1);
    }
    void hash;
  }
}
