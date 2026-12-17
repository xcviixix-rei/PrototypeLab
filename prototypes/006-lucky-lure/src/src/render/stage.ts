// The stage: owns the art canvases and swaps the renderer when Settings → Art style changes (GDD §11.6).
// Every style draws the same sim state behind the Renderer interface, so the rest of the game (input,
// HUD, tips) never knows which one is running. The 3D styles load on first use: they bring three.js.
import { View } from '../r2d/view';
import { SideView } from '../r2d/side';
import { setPalette } from '../r2d/limited';
import type { ArtStyle, World3DStyle } from '../data/palettes';
import type { ZoneId } from '../data/species';
import type { CatchResult, Game } from '../sim/game';

export interface Light { x: number; z: number; r: number; s: number }

export interface Renderer {
  canvas: HTMLCanvasElement;
  shakeScale: number; rise: number; rain: number; glow: number;
  netPreview: { x: number; z: number; r: number } | null;
  resize(): void;
  setZone(id: ZoneId): void;
  dispose(): void;
  /** World metres (h = height above the water) to CSS pixels, and back to the water plane. */
  toScreen(x: number, h: number, z: number): { x: number; y: number };
  pick(clientX: number, clientY: number): { x: number; z: number } | null;
  addShake(a: number): void;
  ripple(x: number, z: number, s: number): void;
  emit(x: number, h: number, z: number, n: number, col: string, speed: number, o?: { up?: number; life?: number; gravity?: number; size?: number }): void;
  splash(x: number, z: number, big?: number): void;
  tapSplash(x: number, z: number, eff: boolean): void;
  sonar(): void;
  netThrow(x: number, z: number, r: number): void;
  perfectFlash(i: number): void;
  trapFishIn(i: number, rarity: number): void;
  /** A haul: the fish pop out one at a time and fly to the dock. */
  trapHaul(i: number, fish: CatchResult[]): void;
  oneShot(name: string): void;
  punchIn(x: number, z: number, a: number): void;
  setLights(radius: number, extra: Light[], lift: number): void;
  leap(r: CatchResult, x: number, z: number): void;
  render(g: Game, dt: number): void;
  /** One line for the F3 overlay. */
  info(): string;
}

const IS_3D = (s: ArtStyle): s is World3DStyle => s !== 'pixel' && s !== 'limited' && s !== 'side';

export class Stage {
  shakeScale = 1; rise = 0; rain = 0; glow = 0;
  netPreview: { x: number; z: number; r: number } | null = null;
  /** Called when a style cannot run here (no WebGL, or its file did not load). */
  onFail: (s: ArtStyle) => void = () => {};
  cur: Renderer;
  private flat: View;
  private want: ArtStyle = 'pixel';
  private zone: ZoneId = 'pond';

  constructor(private canvas2d: HTMLCanvasElement, private onDown: (e: PointerEvent) => void) {
    this.cur = this.flat = new View(canvas2d);
    canvas2d.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', () => { this.cur.resize(); this.cur.setZone(this.zone); });
  }

  async setStyle(s: ArtStyle) {
    if (s === this.want) return;
    this.want = s;
    // At once, so the HUD and portraits take the right colours while a 3D style loads.
    setPalette(s === 'limited' ? this.zone : null);
    try {
      if (!IS_3D(s)) {
        const side = s === 'side';
        if (this.cur !== this.flat || side !== this.flat instanceof SideView) this.use(this.flat = side ? new SideView(this.canvas2d) : new View(this.canvas2d));
        if (!side) this.flat.setStyle(s);
        return;
      }
      const { makeWorld } = await import('../r3d/index');
      if (this.want !== s) return; // changed again while it loaded
      // A canvas keeps its first context for life, so each 3D world brings its own.
      const c = document.createElement('canvas');
      c.className = 'stage3d';
      const w = makeWorld(s, c);
      this.canvas2d.after(c);
      c.addEventListener('pointerdown', this.onDown);
      this.use(w);
    } catch (e) {
      console.error('Art style could not start', e);
      this.want = 'pixel';
      this.use(this.flat = new View(this.canvas2d));
      this.onFail(s);
    }
  }

  private use(r: Renderer) {
    const old = this.cur;
    this.cur = r;
    if (old.canvas !== this.canvas2d) { old.dispose(); old.canvas.remove(); }
    this.canvas2d.style.visibility = r.canvas === this.canvas2d ? '' : 'hidden';
    r.setZone(this.zone);
  }

  setZone(id: ZoneId) { this.zone = id; this.cur.setZone(id); }
  toScreen(x: number, h: number, z: number) { return this.cur.toScreen(x, h, z); }
  pick(x: number, y: number) { return this.cur.pick(x, y); }
  addShake(a: number) { this.cur.addShake(a); }
  ripple(x: number, z: number, s: number) { this.cur.ripple(x, z, s); }
  emit(...a: Parameters<Renderer['emit']>) { this.cur.emit(...a); }
  splash(x: number, z: number, big = 1) { this.cur.splash(x, z, big); }
  tapSplash(x: number, z: number, eff: boolean) { this.cur.tapSplash(x, z, eff); }
  sonar() { this.cur.sonar(); }
  netThrow(x: number, z: number, r: number) { this.cur.netThrow(x, z, r); }
  perfectFlash(i: number) { this.cur.perfectFlash(i); }
  trapFishIn(i: number, rarity: number) { this.cur.trapFishIn(i, rarity); }
  trapHaul(i: number, fish: CatchResult[]) { this.cur.trapHaul(i, fish); }
  oneShot(n: string) { this.cur.oneShot(n); }
  punchIn(x: number, z: number, a: number) { this.cur.punchIn(x, z, a); }
  setLights(r: number, extra: Light[], lift: number) { this.cur.setLights(r, extra, lift); }
  leap(r: CatchResult, x: number, z: number) { this.cur.leap(r, x, z); }
  info() { return this.cur.info(); }
  render(g: Game, dt: number) {
    const c = this.cur;
    c.shakeScale = this.shakeScale; c.rise = this.rise; c.rain = this.rain; c.glow = this.glow; c.netPreview = this.netPreview;
    c.render(g, dt);
  }
}
