import { GROUND, H, W } from '../data/tuning';
import type { Level, Platform } from '../data/types';
import { makeAlley, makeRooftops, makeTrain, PAVEMENT, view, withLayerPost, type Background, type LayerPost } from './background';
import type { StageImages } from './sprites';
import type { Ctx, SceneArgs } from './theme';

/**
 * The game's own scenery: alleys, rooftops and the night train, drawn in code from the CC0 tile packs.
 * Used as it is by the old look and, through a palette pass, by the six-colour theme (`strong` makes the pit glow read after it).
 */
export class ClassicWorld {
  private bg: Background | null = null;
  private roof = false;
  private trainBg: ReturnType<typeof makeTrain> | null = null;
  private cam = 0;
  constructor(private opts: { post: LayerPost | null; snap: boolean }) {}
  stage: StageImages | null = null;

  setLevel(level: Level): void {
    const post = this.opts.post;
    this.roof = level.district !== 'D1';
    this.trainBg = null;
    withLayerPost(post, () => {
      if (level.district === 'D3') { this.trainBg = makeTrain(level.width, this.stage?.train ?? null, level.look ?? 'roof'); this.bg = this.trainBg; }
      else this.bg = this.roof ? makeRooftops(level.width, this.stage?.city ?? null) : makeAlley(level.width, this.stage);
    });
  }

  draw(c: Ctx, a: SceneArgs): void {
    const { level: lv, plats, cam, clock, motion } = a;
    this.cam = cam; view.snap = this.opts.snap;
    if (this.trainBg) this.trainBg.motion = motion;
    this.bg!.draw(c, cam, clock);
    if (this.roof) this.pitShade(c);
    else { c.fillStyle = '#07060c'; c.fillRect(0, GROUND, W, H - GROUND); }
    this.platforms(c, lv, plats);
  }

  /** The drop between roofs: dark, with a red glow at the bottom, so a pit reads at a glance. */
  private pitShade(c: Ctx) {
    const g = c.createLinearGradient(0, 310, 0, H);
    g.addColorStop(0, 'rgba(6,4,16,0)'); g.addColorStop(0.5, 'rgba(6,4,16,0.9)'); g.addColorStop(1, 'rgba(6,4,16,0.97)');
    c.fillStyle = g; c.fillRect(0, 310, W, H - 310);
    const r = c.createLinearGradient(0, H - 90, 0, H);
    r.addColorStop(0, 'rgba(255,60,90,0)'); r.addColorStop(1, 'rgba(255,60,90,0.35)');
    c.fillStyle = r; c.fillRect(0, H - 90, W, 90);
  }

  /** Rooftops: a lit parapet and hazard stripes where a roof ends over a pit; catwalks for the ledges. */
  private roofs(c: Ctx, lv: Level, plats: Platform[]) {
    const cam = this.cam, city = this.stage?.city;
    for (const q of plats) {
      const x0 = q.x0 - cam, w = q.x1 - q.x0;
      if (x0 > W || x0 + w < 0) continue;
      const leftPit = q.x0 > 0, rightPit = q.x1 < lv.width;
      if (q.kind === 'ground') {
        // rooftop props behind the fighters
        if (city && w > 240) {
          const props = [city.antenna, city.hotel, city.box1, city.box3];
          const seed = Math.floor(q.x0 / 10) * 7 + lv.width;
          c.save(); c.imageSmoothingEnabled = false; c.globalAlpha = 0.9;
          for (let k = 0; k < 2; k++) {
            const img = props[(seed + k * 3) % props.length];
            const px = q.x0 + 60 + ((seed * (k + 3) * 97) % Math.max(1, w - 220)) - cam;
            c.drawImage(img, px, q.y - img.height * 2, img.width * 2, img.height * 2);
          }
          c.fillStyle = 'rgba(8,12,30,0.18)'; c.fillRect(x0, q.y - 200, w, 200);
          c.restore();
        }
        const g = c.createLinearGradient(0, q.y, 0, H); g.addColorStop(0, '#1d2d4d'); g.addColorStop(1, '#0a0f20');
        c.fillStyle = g; c.fillRect(x0, q.y, w, H - q.y + 2);
        c.save(); c.beginPath(); c.rect(x0, q.y + 10, w, H - q.y); c.clip();
        for (let wx = Math.ceil(q.x0 / 52) * 52 + 14; wx < q.x1 - 30; wx += 52) for (let wy = q.y + 34; wy < H; wy += 40) {
          const h = (Math.imul(wx, 73856093) ^ Math.imul(Math.round(wy), 19349663)) >>> 0, v = h % 9;
          c.fillStyle = v < 3 ? 'rgba(120,230,255,0.55)' : v === 3 ? 'rgba(255,90,170,0.55)' : 'rgba(5,8,18,0.7)';
          c.fillRect(wx - cam, wy, 20, 20);
        }
        c.restore();
        c.fillStyle = '#35507a'; c.fillRect(x0 - 3, q.y, w + 6, 12);
        c.fillStyle = '#8fe3f5'; c.fillRect(x0 - 3, q.y, w + 6, 3);
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x0 - 3, q.y + 12, w + 6, 6);
        // hazard stripes on the lip over a pit, and a bright edge post
        const stripe = (sx: number) => {
          c.save(); c.beginPath(); c.rect(sx, q.y + 3, 40, 9); c.clip();
          for (let i = -2; i < 8; i++) { c.fillStyle = i % 2 ? '#ffd25a' : '#14121c'; c.beginPath(); c.moveTo(sx + i * 10, q.y + 12); c.lineTo(sx + i * 10 + 10, q.y + 3); c.lineTo(sx + i * 10 + 20, q.y + 3); c.lineTo(sx + i * 10 + 10, q.y + 12); c.fill(); }
          c.restore();
        };
        if (leftPit) { stripe(x0); c.fillStyle = '#8fe3f5'; c.fillRect(x0 - 3, q.y, 3, H - q.y); }
        if (rightPit) { stripe(x0 + w - 40); c.fillStyle = '#8fe3f5'; c.fillRect(x0 + w, q.y, 3, H - q.y); }
      } else {
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x0 + 4, q.y + 12, w, 8);
        c.fillStyle = '#0c1224'; c.fillRect(x0 - 1, q.y - 1, w + 2, 15);
        c.fillStyle = '#2a4268'; c.fillRect(x0, q.y, w, 12);
        c.fillStyle = '#8fe3f5'; c.fillRect(x0, q.y, w, 3);
        c.fillStyle = '#ffd25a';
        for (let x = x0 + 2; x < x0 + 22; x += 8) c.fillRect(x, q.y + 5, 4, 5);
        for (let x = x0 + w - 22; x < x0 + w - 2; x += 8) c.fillRect(x, q.y + 5, 4, 5);
        c.strokeStyle = '#1b2a48'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(x0 + 12, q.y + 12); c.lineTo(x0 + 34, q.y + 34); c.moveTo(x0 + w - 12, q.y + 12); c.lineTo(x0 + w - 34, q.y + 34); c.stroke();
      }
    }
  }

  private platforms(c: Ctx, lv: Level, plats: Platform[]) {
    if (this.trainBg) { this.trainCars(c, lv, plats); return; }
    if (this.roof) { this.roofs(c, lv, plats); return; }
    const cam = this.cam;
    for (const q of plats) {
      const x0 = q.x0 - cam, w = q.x1 - q.x0;
      if (x0 > W || x0 + w < 0) continue;
      if (q.kind === 'ground') {
        const g = c.createLinearGradient(0, q.y, 0, H); g.addColorStop(0, '#2b2738'); g.addColorStop(1, '#14121c');
        if (!this.stage) { c.fillStyle = g; c.fillRect(x0, q.y, w, H - q.y); }
        if (this.stage) {
          c.save(); c.beginPath(); c.rect(x0, q.y - 40, w, H); c.clip(); c.imageSmoothingEnabled = false;
          const [tx, ty, tw, th] = PAVEMENT;
          for (let px = Math.floor(q.x0 / (tw * 2)) * tw * 2; px < q.x1; px += tw * 2) c.drawImage(this.stage.tileset, tx, ty, tw, th, px - cam, q.y - 40, tw * 2, th * 2);
          c.fillStyle = 'rgba(8,6,22,0.28)'; c.fillRect(x0, q.y - 40, w, H); c.restore();
        }
        c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x0, q.y - 40, w, 2);
        c.fillStyle = 'rgba(0,0,0,0.25)';
        for (let x = Math.ceil(q.x0 / 70) * 70; x < q.x1; x += 70) c.fillRect(x - cam, q.y + 6, 2, H - q.y);
        c.fillStyle = 'rgba(120,140,190,0.10)';
        for (let x = Math.ceil(q.x0 / 310) * 310 + 90; x < q.x1 - 50; x += 310) { c.beginPath(); c.ellipse(x - cam, q.y + 16, 44, 4, 0, 0, 7); c.fill(); }
        // broken lip where the floor ends over a pit
        c.fillStyle = '#14121c';
        if (q.x0 > 0) { c.beginPath(); c.moveTo(x0, q.y + 6); c.lineTo(x0 + 10, q.y + 22); c.lineTo(x0, q.y + 36); c.lineTo(x0 - 1, q.y + 6); c.fill(); }
      } else {
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x0 + 4, q.y + 12, w, 8);
        c.fillStyle = '#12111a'; c.fillRect(x0 - 1, q.y - 1, w + 2, 15);
        c.fillStyle = '#5c667a'; c.fillRect(x0, q.y, w, 12);
        c.fillStyle = '#8895ad'; c.fillRect(x0, q.y, w, 3);
        c.fillStyle = '#3d4658';
        for (let x = x0 + 6; x < x0 + w - 4; x += 12) c.fillRect(x, q.y + 5, 6, 3);
        c.strokeStyle = '#2f3646'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(x0 + 12, q.y + 12); c.lineTo(x0 + 34, q.y + 34); c.moveTo(x0 + w - 12, q.y + 12); c.lineTo(x0 + w - 34, q.y + 34); c.stroke();
      }
    }
  }

  /** Night Train: carriage roofs (or floors, inside) with the pack's girder tiles on top; carriages slide as the sim says. */
  private trainCars(c: Ctx, lv: Level, plats: Platform[]) {
    const cam = this.cam, tr = this.stage?.train, inside = lv.look === 'inside';
    for (const q of plats) {
      const x0 = q.x0 - cam, w = q.x1 - q.x0;
      if (x0 > W || x0 + w < 0) continue;
      const leftPit = q.x0 > 0 && !inside, rightPit = q.x1 < lv.width && !inside;
      if (q.kind === 'ground') {
        const g = c.createLinearGradient(0, q.y, 0, H); g.addColorStop(0, inside ? '#222c66' : '#27337a'); g.addColorStop(1, '#0a0e26');
        c.fillStyle = g; c.fillRect(x0, q.y, w, H - q.y + 2);
        if (!inside) {
          c.save(); c.beginPath(); c.rect(x0, q.y + 26, w, H); c.clip();
          for (let wx = q.x0 + 34, n = 0; wx < q.x1 - 70; wx += 96, n++) {
            const h = (Math.imul(n + Math.round(q.y), 73856093) ^ Math.imul(n, 19349663)) >>> 0, lit = h % 5 !== 0;
            c.fillStyle = '#080b20'; c.fillRect(wx - cam - 2, q.y + 34, 60, 56);
            c.fillStyle = lit ? (h % 3 === 0 ? 'rgba(150,190,255,0.45)' : 'rgba(255,214,130,0.42)') : 'rgba(30,36,80,0.9)'; c.fillRect(wx - cam, q.y + 36, 56, 52);
          }
          c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x0, q.y + 96, w, 4);
          c.fillStyle = '#5b6cc4'; c.fillRect(x0, q.y + 100, w, 3);
          c.restore();
        }
        // roof or floor plate: the pack's girder deck, tiled
        if (tr) {
          c.save(); c.beginPath(); c.rect(x0 - 3, q.y - 8, w + 6, 40); c.clip(); c.imageSmoothingEnabled = false;
          for (let px = x0 - 3; px < x0 + w + 3; px += 160) c.drawImage(tr.tileset, 0, 14, 160, 30, px, q.y - 8, 160, 30);
          c.restore();
        } else { c.fillStyle = '#35507a'; c.fillRect(x0 - 3, q.y, w + 6, 12); }
        c.fillStyle = '#b9c8ff'; c.fillRect(x0 - 3, q.y - 1, w + 6, 2);
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x0 - 3, q.y + 22, w + 6, 5);
        const stripe = (sx: number) => {
          c.save(); c.beginPath(); c.rect(sx, q.y + 2, 40, 9); c.clip();
          for (let i = -2; i < 8; i++) { c.fillStyle = i % 2 ? '#ffd25a' : '#14121c'; c.beginPath(); c.moveTo(sx + i * 10, q.y + 11); c.lineTo(sx + i * 10 + 10, q.y + 2); c.lineTo(sx + i * 10 + 20, q.y + 2); c.lineTo(sx + i * 10 + 10, q.y + 11); c.fill(); }
          c.restore();
        };
        if (leftPit) { stripe(x0); c.fillStyle = '#9fb4ff'; c.fillRect(x0 - 3, q.y, 3, H - q.y); }
        if (rightPit) { stripe(x0 + w - 40); c.fillStyle = '#9fb4ff'; c.fillRect(x0 + w, q.y, 3, H - q.y); }
        // a moving carriage shows its rails: arrows on the side, so it does not read as a fixed roof
        if (q.x0 !== lv.platforms.find(o => o.id === q.id)!.x0) { c.fillStyle = 'rgba(255,255,255,0.18)'; for (let ax = x0 + 20; ax < x0 + w - 20; ax += 140) { c.beginPath(); c.moveTo(ax, q.y + 108); c.lineTo(ax + 14, q.y + 114); c.lineTo(ax, q.y + 120); c.fill(); } }
      } else {
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x0 + 4, q.y + 12, w, 8);
        c.fillStyle = '#0c1224'; c.fillRect(x0 - 1, q.y - 1, w + 2, 15);
        if (tr) { c.save(); c.beginPath(); c.rect(x0, q.y - 4, w, 22); c.clip(); c.imageSmoothingEnabled = false; for (let px = x0; px < x0 + w; px += 160) c.drawImage(tr.tileset, 0, 16, 160, 24, px, q.y - 4, 160, 24); c.restore(); }
        else { c.fillStyle = '#2a4268'; c.fillRect(x0, q.y, w, 12); }
        c.fillStyle = '#b9c8ff'; c.fillRect(x0, q.y - 1, w, 2);
        c.fillStyle = '#ffd25a'; for (let x = x0 + 2; x < x0 + 22; x += 8) c.fillRect(x, q.y + 8, 4, 5); for (let x = x0 + w - 22; x < x0 + w - 2; x += 8) c.fillRect(x, q.y + 8, 4, 5);
        c.strokeStyle = '#1b2a48'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0 + 12, q.y + 18); c.lineTo(x0 + 34, q.y + 40); c.moveTo(x0 + w - 12, q.y + 18); c.lineTo(x0 + w - 34, q.y + 40); c.stroke();
      }
    }
    drawGantries(c, lv, cam);
  }
}

/** Low signal gantries: you cannot jump under them. Shared by every scenery. */
export function drawGantries(c: Ctx, lv: Level, cam: number): void {
  for (const lw of lv.lows ?? []) {
    const x0 = lw.x0 - cam, w = lw.x1 - lw.x0;
    if (x0 > W || x0 + w < 0) continue;
    c.fillStyle = '#0a0d22'; c.fillRect(x0 - 5, 0, 10, GROUND); c.fillRect(x0 + w - 5, 0, 10, GROUND);
    c.fillStyle = '#2a3a86'; c.fillRect(x0 - 5, 0, 3, GROUND); c.fillRect(x0 + w - 5, 0, 3, GROUND);
    c.fillStyle = '#0a0d22'; c.fillRect(x0 - 5, lw.y - 26, w + 10, 28);
    c.save(); c.beginPath(); c.rect(x0 - 5, lw.y - 8, w + 10, 10); c.clip();
    for (let i = -2; i < w / 12 + 2; i++) { c.fillStyle = i % 2 ? '#ffd25a' : '#14121c'; c.beginPath(); c.moveTo(x0 + i * 12, lw.y + 2); c.lineTo(x0 + i * 12 + 6, lw.y - 8); c.lineTo(x0 + i * 12 + 18, lw.y - 8); c.lineTo(x0 + i * 12 + 12, lw.y + 2); c.fill(); }
    c.restore();
    for (let k = 0; k < 3; k++) {
      const lx = x0 + w * (0.2 + 0.3 * k), red = k !== 1;
      const gl = c.createRadialGradient(lx, lw.y - 14, 2, lx, lw.y - 14, 34); gl.addColorStop(0, red ? 'rgba(255,60,80,0.55)' : 'rgba(80,255,160,0.5)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gl; c.fillRect(lx - 34, lw.y - 48, 68, 68);
      c.fillStyle = red ? '#ff4a5a' : '#4aff9a'; c.beginPath(); c.arc(lx, lw.y - 14, 6, 0, 7); c.fill();
    }
  }
}
