// The Tide Tree screen (GDD §8.4): a sea map of skills, bigger than the window. Scroll zooms in whole steps,
// dragging (right button anywhere, left on open water) looks around. Skills are pixel badges joined by plank
// bridges as they are bought. Hidden until the first prestige. Art: treeart.ts.
import { uiBox, uiScale } from './scale';
import type { Game } from '../sim/game';
import { TREE, TREE_BY_ID, BRANCH_COLOR, parseReq, type Branch, type TreeNode } from '../data/tree';
import { fmt } from './fmt';
import { MAP_W, MAP_H, REACH, LINKS, nodeAt, paintSea, paintLink, badge, iconOf, rippleUrl } from './treeart';

export interface TreeCallbacks { bought(id: string): void; start(): void; close(): void; click(): void; respec(): void }

const MAX_ZOOM = 5;
const LEGEND: [Branch, string][] = [['angler', 'Angler'], ['merchant', 'Merchant'], ['naturalist', 'Naturalist'], ['crew', 'Trapper'], ['gate', 'Gates']];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class TreeScreen {
  el: HTMLElement;
  private map!: HTMLElement;
  private links!: HTMLCanvasElement;
  private tip!: HTMLElement;
  private pearlsEl!: HTMLElement;
  private respecBtn!: HTMLButtonElement;
  private startBtn!: HTMLButtonElement;
  private outBtn!: HTMLButtonElement;
  private inBtn!: HTMLButtonElement;
  private mode: 'prestige' | 'view' = 'view';
  private nodeEls = new Map<string, HTMLButtonElement>();
  /** The map point in the middle of the window, and screen px per map px (0 = never opened). */
  private cam = { x: MAP_W / 2, y: MAP_H / 2, z: 0 };
  private drag: { id: number; x: number; y: number; moved: boolean } | null = null;
  private hover: TreeNode | null = null;

  constructor(private g: Game, private cb: TreeCallbacks) {
    this.el = document.createElement('div');
    this.el.id = 'tree';
    this.el.innerHTML = `
      <div class="tree-map" style="width:${MAP_W}px;height:${MAP_H}px"></div>
      <div class="tree-head">
        <div class="tree-title">The Tide Tree</div>
        <div class="tree-pearls"><span class="pearl"></span><b></b> Pearls</div>
        <div class="tree-actions"><button class="respec"></button><button class="start"></button></div>
      </div>
      <div class="tree-foot">
        <div class="tree-legend">${LEGEND.map(([b, t]) => `<button data-b="${b}" tabindex="-1" style="--c:${BRANCH_COLOR[b]}">${t}</button>`).join('')}</div>
        <div class="tree-zoom"><button class="out" tabindex="-1" aria-label="Zoom out">−</button><button class="mid" tabindex="-1">Centre</button><button class="in" tabindex="-1" aria-label="Zoom in">+</button></div>
      </div>
      <div class="tree-tip"></div>`;
    document.getElementById('ui')!.appendChild(this.el);
    const $ = <T extends HTMLElement>(q: string) => this.el.querySelector<T>(q)!;
    this.map = $('.tree-map');
    this.tip = $('.tree-tip');
    this.pearlsEl = $('.tree-pearls b');
    this.respecBtn = $('.respec');
    this.startBtn = $('.start');
    this.outBtn = $('.tree-zoom .out');
    this.inBtn = $('.tree-zoom .in');
    this.respecBtn.addEventListener('click', () => { this.cb.click(); this.cb.respec(); this.refresh(); });
    this.startBtn.addEventListener('click', () => { this.cb.click(); if (this.mode === 'prestige') this.cb.start(); else this.cb.close(); });
    this.outBtn.addEventListener('click', () => { this.cb.click(); this.zoom(-1); });
    this.inBtn.addEventListener('click', () => { this.cb.click(); this.zoom(1); });
    $('.tree-zoom .mid').addEventListener('click', () => { this.cb.click(); this.look(MAP_W / 2, MAP_H / 2, this.homeZoom()); });
    for (const b of this.el.querySelectorAll<HTMLElement>('.tree-legend button')) {
      b.addEventListener('click', () => { this.cb.click(); this.lookAtBranch(b.dataset.b as Branch); });
    }
    this.build();
    this.bindCamera();
    window.addEventListener('resize', () => { if (this.isOpen()) { this.cam.z = clamp(this.cam.z, this.minZoom(), MAX_ZOOM); this.place(); } });
  }

  setGame(g: Game) { this.g = g; this.refresh(); }

  private build() {
    this.links = document.createElement('canvas');
    this.links.width = MAP_W; this.links.height = MAP_H;
    this.map.appendChild(this.links);
    for (let i = 0; i < 24; i++) {
      const r = document.createElement('i');
      r.className = 'rip';
      // A loose, even scatter over the map.
      r.style.left = `${Math.round(((i * 0.381966) % 1) * (MAP_W - 60) + 20)}px`;
      r.style.top = `${Math.round(((i + 0.5) / 24) * (MAP_H - 60) + 20)}px`;
      r.style.animationDelay = `${-(i * 1.37 % 4).toFixed(2)}s`;
      this.map.appendChild(r);
    }
    for (const n of TREE) {
      const b = document.createElement('button'), p = nodeAt(n);
      b.tabIndex = -1;
      b.dataset.id = n.id;
      b.setAttribute('aria-label', n.name);
      b.style.left = `${p.x}px`; b.style.top = `${p.y}px`;
      b.innerHTML = `<img src="${iconOf(n)}" alt="" draggable="false"><div class="tags"><span class="rank"></span><span class="cost"></span></div>`;
      // Pack sprites are drawn pixel for pixel, the tiniest doubled.
      const im = b.querySelector('img')!;
      im.addEventListener('load', () => {
        const z = Math.max(im.naturalWidth, im.naturalHeight) < 10 ? 2 : 1;
        im.style.width = `${im.naturalWidth * z}px`; im.style.height = `${im.naturalHeight * z}px`;
      });
      b.addEventListener('pointerenter', () => { this.hover = n; if (!this.drag?.moved) this.showTip(n); });
      b.addEventListener('pointerleave', () => { this.hover = null; this.hideTip(); });
      b.addEventListener('click', () => {
        if (this.g.buyNode(n.id)) {
          this.cb.bought(n.id);
          this.refresh();
          this.showTip(n);
          b.animate([{ scale: '1' }, { scale: '1.35' }, { scale: '0.92' }, { scale: '1' }], { duration: 320, easing: 'steps(8)' });
        } else this.cb.click();
      });
      this.map.appendChild(b);
      this.nodeEls.set(n.id, b);
    }
  }

  // ------------------------------------------------------------------ camera

  private bindCamera() {
    const el = this.el;
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => { e.preventDefault(); if (e.deltaY) this.zoom(e.deltaY < 0 ? 1 : -1, e.clientX / uiScale(), e.clientY / uiScale()); }, { passive: false });
    el.addEventListener('pointerdown', e => {
      e.stopPropagation();
      // Right or middle button drags from anywhere; the left one only from open water, so clicks still buy.
      if (e.button === 0 && (e.target as HTMLElement).closest('button')) return;
      if (e.button === 1) e.preventDefault(); // no autoscroll
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      try { el.setPointerCapture(e.pointerId); } catch { /* a pointer that is already gone */ }
    });
    el.addEventListener('pointermove', e => {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
      if (!d.moved) { d.moved = true; el.classList.add('drag'); this.hideTip(); }
      this.cam.x -= (e.clientX - d.x) / uiScale() / this.cam.z;
      this.cam.y -= (e.clientY - d.y) / uiScale() / this.cam.z;
      d.x = e.clientX; d.y = e.clientY;
      this.place();
    });
    const end = (e: PointerEvent) => { if (this.drag?.id === e.pointerId) { this.drag = null; el.classList.remove('drag'); } };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    this.map.addEventListener('transitionend', e => { if (e.target === this.map) { this.map.classList.remove('glide'); if (this.hover) this.showTip(this.hover); } });
  }

  /** Smallest whole zoom at which the map still covers the window. */
  private minZoom() { return clamp(Math.ceil(Math.max(this.el.clientWidth / MAP_W, this.el.clientHeight / MAP_H)), 1, MAX_ZOOM); }
  /** The zoom a visit starts at: close enough to read, with the first ring of skills in view. */
  private homeZoom() { return clamp(Math.floor(this.el.clientHeight / 300), Math.max(2, this.minZoom()), MAX_ZOOM); }

  /** One step in or out, keeping the map point under (sx, sy) where it is. */
  private zoom(step: number, sx = this.el.clientWidth / 2, sy = this.el.clientHeight / 2) {
    const c = this.cam, z = clamp(c.z + step, this.minZoom(), MAX_ZOOM);
    if (z === c.z) return;
    const dx = sx - this.el.clientWidth / 2, dy = sy - this.el.clientHeight / 2;
    this.look(c.x + dx / c.z - dx / z, c.y + dy / c.z - dy / z, z);
  }

  /** Glides the camera to a map point. */
  private look(x: number, y: number, z = this.cam.z) {
    this.hideTip();
    this.cam = { x, y, z };
    this.map.classList.add('glide');
    this.place();
  }

  private lookAtBranch(b: Branch) {
    const ps = TREE.filter(n => n.branch === b).map(nodeAt);
    const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    // As close as the whole branch still fits between the header and the key.
    const z = Math.floor(Math.min(this.el.clientWidth / (x1 - x0 + 50), (this.el.clientHeight - 130) / (y1 - y0 + 60)));
    this.look((x0 + x1) / 2, (y0 + y1) / 2, clamp(z, this.minZoom(), MAX_ZOOM));
  }

  /** Puts the map where the camera looks, never past its edge. */
  private place() {
    const c = this.cam, w = this.el.clientWidth, h = this.el.clientHeight;
    const rx = Math.min(REACH.x, Math.max(0, MAP_W / 2 - w / 2 / c.z)), ry = Math.min(REACH.y, Math.max(0, MAP_H / 2 - h / 2 / c.z));
    c.x = clamp(c.x, MAP_W / 2 - rx, MAP_W / 2 + rx);
    c.y = clamp(c.y, MAP_H / 2 - ry, MAP_H / 2 + ry);
    this.map.style.transform = `translate(${Math.round(w / 2 - c.x * c.z)}px, ${Math.round(h / 2 - c.y * c.z)}px) scale(${c.z})`;
    this.el.classList.toggle('far', c.z === 1);
    this.outBtn.disabled = c.z <= this.minZoom();
    this.inBtn.disabled = c.z >= MAX_ZOOM;
  }

  // ------------------------------------------------------------------ tooltip

  private hideTip() { this.tip.style.display = 'none'; }

  private showTip(n: TreeNode) {
    const g = this.g, st = g.nodeState(n.id), rank = g.tree(n.id), max = n.costs.length;
    const reqs = n.requires.map(q => { const r = parseReq(q), m = TREE_BY_ID[r.id]; return m.name + (r.rank > 1 ? ` ${r.rank}/${m.costs.length}` : ''); });
    const met = n.requires.some(q => { const r = parseReq(q); return g.tree(r.id) >= r.rank; });
    const need = st !== 'locked' ? ''
      : [reqs.length && !met ? `Needs ${reqs.join(' or ')}` : '', n.minRanks && g.ranksOwned() < n.minRanks ? `Needs ${n.minRanks} skill ranks in all (${g.ranksOwned()} now)` : ''].filter(Boolean).join('<br>');
    // Every rank with its total; long skills show only the last bought one, the next and the final one.
    const rows = max === 1 ? [] : n.ranks.map((_, i) => i).filter(i => max <= 5 || i === rank - 1 || i === rank || i === max - 1);
    this.tip.innerHTML = `<div class="tn" style="color:${BRANCH_COLOR[n.branch]}"><span>${n.name}${n.keystone ? ' <small>KEYSTONE</small>' : ''}</span>${max > 1 ? `<span>${rank}/${max}</span>` : ''}</div>
      <div>${n.desc}</div>
      ${rows.map(i => `<div class="rk ${i < rank ? 'got' : i === rank && st !== 'locked' ? 'next' : ''}"><i>${i + 1}</i><b>${n.ranks[i]}</b>${i < rank ? '✓' : `<span><span class="pearl"></span> ${n.costs[i]}</span>`}</div>`).join('')}
      ${max === 1 ? `<div class="tc">${st === 'owned' ? 'Owned' : `<span class="pearl"></span> ${n.costs[0]} Pearls`}</div>` : ''}
      ${need ? `<div class="tl">${need}</div>` : st === 'poor' ? '<div class="tl">Not enough Pearls yet</div>' : ''}`;
    // Beside the node, on whichever side has room, and always inside the window.
    const r = uiBox(this.nodeEls.get(n.id)!), W = this.el.clientWidth, H = this.el.clientHeight;
    this.tip.style.display = 'block';
    const w = this.tip.offsetWidth, h = this.tip.offsetHeight;
    const x = r.x + r.w + 10 + w < W - 8 ? r.x + r.w + 10 : r.x - 10 - w;
    this.tip.style.left = `${Math.max(8, x)}px`;
    this.tip.style.top = `${Math.max(8, Math.min(H - h - 8, r.y + r.h / 2 - h / 2))}px`;
  }

  // ------------------------------------------------------------------ open, close, draw

  open(mode: 'prestige' | 'view') {
    this.mode = mode;
    const s = paintSea(), old = this.map.querySelector('.sea');
    if (s !== old) { old?.remove(); s.className = 'sea'; this.map.prepend(s); this.map.style.setProperty('--rip', rippleUrl()); }
    this.el.classList.add('show');
    // A new visit after a prestige starts at the root; from the tab the map is where it was left.
    if (mode === 'prestige' || !this.cam.z) this.cam = { x: MAP_W / 2, y: MAP_H / 2, z: this.homeZoom() };
    this.cam.z = clamp(this.cam.z, this.minZoom(), MAX_ZOOM);
    this.map.classList.remove('glide');
    this.refresh();
    this.place();
  }

  close() { this.el.classList.remove('show', 'drag'); this.drag = null; this.hover = null; this.hideTip(); }
  isOpen() { return this.el.classList.contains('show'); }

  refresh() {
    const g = this.g;
    this.pearlsEl.textContent = fmt(g.meta.pearls);
    const rc = g.respecCost();
    this.respecBtn.textContent = rc ? `Respec (${rc} Pearls)` : 'Respec (free before your first cast)';
    this.startBtn.textContent = this.mode === 'prestige' ? 'Start the run →' : 'Close';
    for (const n of TREE) {
      const el = this.nodeEls.get(n.id)!;
      const st = g.nodeState(n.id), rank = g.tree(n.id), max = n.costs.length;
      el.className = `node ${st}${rank ? ' has' : ''}${n.keystone ? ' keystone' : ''}`;
      el.querySelector('canvas')?.remove();
      const src = badge(n, n.id === 'blessing' ? '#2f6fb0' : BRANCH_COLOR[n.branch], st !== 'owned' && rank ? 'part' : st), c = document.createElement('canvas');
      c.width = src.width; c.height = src.height;
      c.getContext('2d')!.drawImage(src, 0, 0);
      el.prepend(c);
      el.querySelector('.rank')!.textContent = max > 1 ? `${rank}/${max}` : rank ? '✓' : '';
      el.querySelector('.cost')!.textContent = st === 'owned' ? '' : String(g.nodeCost(n.id));
    }
    this.paintLinks();
  }

  /** Planks between owned skills, stones towards the ones that are open, sunken stones to the rest. */
  private paintLinks() {
    const x = this.links.getContext('2d')!, g = this.g;
    x.clearRect(0, 0, MAP_W, MAP_H);
    const order = { off: 0, next: 1, on: 2 };
    LINKS.map(l => {
      const open = g.tree(l.from) >= l.rank;
      return { ...l, st: open && g.tree(l.to) ? 'on' as const : open && g.nodeState(l.to) !== 'locked' ? 'next' as const : 'off' as const };
    })
      .sort((p, q) => order[p.st] - order[q.st])
      .forEach(l => paintLink(x, nodeAt(TREE_BY_ID[l.from]), nodeAt(TREE_BY_ID[l.to]), l.st, BRANCH_COLOR[TREE_BY_ID[l.to].branch]));
  }
}
