// Onboarding coach marks (GDD §10.5). One tip at a time: a wooden speech bubble with the pack's arrow
// pointing at the thing it talks about, and a pulsing frame around HUD targets. A tip retires for good when
// the player does the thing (even with no tip up), closes it, or it has had its showings and seconds; the list and the wording are in src/data/tutorial.ts.
import { uiBox } from './scale';
import type { Game, GameEvent } from '../sim/game';
import { TRAP_SPOTS } from '../data/zones';
import { TIPS, TIP_BY_ID, TUTORIAL, type TipDef } from '../data/tutorial';

type Pt = { x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };

const CORE = ['cast', 'lure', 'pull', 'coins'];

export class Coach {
  private cur: TipDef | null = null;
  private gapT = 0;
  /** Lure clicks so far, shown or not. */
  private taps = 0;
  private screen: 'tree' | null = null;
  private root: HTMLElement;
  private tx: HTMLElement;
  private arrow: HTMLElement;
  private ring: HTMLElement;

  constructor(private g: Game, private ui: HTMLElement, private toScreen: (x: number, y: number, z: number) => Pt, private hud: { tab: string | null }, private save: () => void) {
    ui.insertAdjacentHTML('beforeend', `<div id="coachring"></div><div id="coacharrow"><i></i></div>
      <div id="coach"><div class="tx"></div><button class="ok hit">Got it</button></div>`);
    this.root = ui.querySelector('#coach')!;
    this.tx = this.root.querySelector('.tx')!;
    this.arrow = ui.querySelector('#coacharrow')!;
    this.ring = ui.querySelector('#coachring')!;
    const ok = this.root.querySelector('.ok')!;
    ok.addEventListener('pointerdown', e => e.stopPropagation());
    ok.addEventListener('click', () => this.finish());
    this.seedVeteran();
  }

  setGame(g: Game) { this.g = g; this.hide(); this.seedVeteran(); }

  private get seen() { return this.g.meta.tips; }
  private get on() { return this.g.save.settings.tips; }

  /** Saves from before the coach existed: mark what the player already knows as seen. */
  private seedVeteran() {
    const m = this.g.meta;
    if (m.tipsInit) return;
    m.tipsInit = true;
    if (m.stats.catches === 0 && m.prestiges === 0) return;
    const know = [...CORE.filter(id => id !== 'pull'), 'buy', 'pearls', 'flotsam', 'fight', 'event', 'buff'];
    for (const f of this.g.run.revealed) if (TIP_BY_ID[f]) know.push(f);
    if (this.g.run.revealed.includes('ability:net')) know.push('net');
    if (m.prestigeUnlocked) know.push('prestige', 'gull', 'keep', 'zone:river', 'zone:sea');
    if (m.prestiges > 0) know.push('tree:intro', 'tree:node', 'tree:start', 'tab:tree', 'tab:shop', 'tab:bait', 'tab:gear', 'tab:travel', 'tab:log', 'orders');
    const zones = ['river', 'sea', 'deep', 'abyss'];
    for (let i = 0; i < this.g.run.maxZone; i++) know.push('zone:' + zones[i]);
    for (const id of know) if (!m.tips.includes(id)) m.tips.push(id);
  }

  /** True when a tip will cover this (so the caller skips its own toast). */
  handles(id: string): boolean { return this.on && !!TIP_BY_ID[id] && !this.seen.includes(id); }

  /** Tells the player something with a toast when the tip for it will not show. */
  fallbackText(id: string): string | null {
    const t = TIP_BY_ID[id];
    return t && t.fallback && !this.handles(id) ? t.text : null;
  }

  note(what: 'tree' | 'treeBuy') { this.learned(what === 'tree' ? 'tab:tree' : 'tree:node'); }

  /** The player has done this thing: its tip is never needed again, whether or not it is up. */
  private learned(id: string) {
    if (this.seen.includes(id)) return;
    this.seen.push(id);
    delete this.g.meta.tipLog[id];
    if (this.cur?.id === id) this.hide();
    this.save();
  }

  onEvent(e: GameEvent) {
    const mine = (rod: number) => rod >= 0 && !!this.g.rods[rod];
    switch (e.t) {
      case 'cast':
        if (!mine(e.rod)) break;
        this.learned('cast');
        break;
      case 'tap': if (e.effective && e.rod >= 0 && ++this.taps >= TUTORIAL.lureTaps) { this.taps = 0; this.learned('lure'); } break;
      case 'hook': if (mine(e.rod)) this.learned('pulse'); break;
      case 'reelTap': if (mine(e.rod) && e.gold) this.learned('pull'); break;
      case 'catch':
        if (!mine(e.rod)) break;
        if (this.cur?.id === 'pull') this.learned('pull');
        break;
      case 'reelEnd': if (mine(e.rod)) this.learned('fight'); break;
      case 'purchase': if (!e.item.includes(':')) this.learned('buy'); break;
      case 'flotsam': case 'gull': case 'net': case 'sonar': this.learned(e.t); break;
      case 'trapHaul': this.learned('trapown'); this.learned('trapfull'); break;
      case 'kept': this.learned('keep'); break;
    }
  }

  /** Simulation speed the current tip asks for (1 = normal). */
  get slow(): number { return this.cur?.slow ?? 1; }

  // ------------------------------------------------------------------ rules

  private playerRods() { return this.g.rods; }
  private rodIn(...st: string[]) { return this.playerRods().find(r => st.includes(r.state)); }
  private el(sel: string) {
    const e = document.querySelector<HTMLElement>(sel);
    return e && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' ? e : null;
  }

  /** Is the moment for this tip here? */
  private when(t: TipDef): boolean {
    const g = this.g;
    switch (t.id) {
      case 'cast': return g.run.runTime > TUTORIAL.firstDelay && this.playerRods().every(r => r.state === 'ready');
      case 'lure': return !!this.rodIn('waiting');
      case 'pulse': return !!this.rodIn('bite');
      case 'pull': return !!this.rodIn('landing');
      case 'coins': return g.meta.stats.catches >= 1;
      case 'streak:perfect': return g.streak >= TUTORIAL.streakAt;
      case 'buy': return this.hud.tab === 'shop' && !!this.el(t.target);
      case 'trapown': return !g.reel && !g.boss && g.run.traps.length > 0 && g.trapsFull() === 0;
      case 'trapfull': return !g.reel && !g.boss && g.trapsFull() > 0;
      case 'pearls': return g.meta.pearlsBanked > 0 && this.seen.includes('tab:log') && !!this.el('#pearls');
      case 'flotsam': return g.flotsam.some(f => Math.abs(f.x) < 9);
      case 'gull': return g.gulls.some(q => Math.abs(q.x) < 9);
      case 'fight': return !!g.reel && !!this.el('#reel');
      case 'keep': return !!g.keepOffer && !!this.el('#keep');
      case 'event': return !!g.event && !!this.el('#banner');
      case 'buff': return g.buffs.length > 0 && !!this.el('#buffs > *');
      case 'zone:river': case 'zone:sea': case 'zone:deep': case 'zone:abyss': return g.run.zone === t.id.slice(5);
    }
    // Tabs and buttons: the moment they are on screen.
    return !!this.el(t.target);
  }

  // ------------------------------------------------------------------ the loop

  /** `screen` is the full-screen view that is open (the Tide Tree), if any: only its own tips show there. */
  update(dt: number, blocked: boolean, screen: 'tree' | null = null) {
    if (screen !== this.screen) { this.hide(true); this.screen = screen; this.gapT = screen ? TUTORIAL.treeGap : TUTORIAL.gap; }
    // An opened tab needs no pointing at, however the player found it.
    if (this.hud.tab && TIP_BY_ID['tab:' + this.hud.tab]) this.learned('tab:' + this.hud.tab);
    if (!this.on || blocked) { this.hide(true); return; }
    if (this.cur) {
      const t = this.cur;
      if (this.seen.includes(t.id)) return this.hide(); // marked elsewhere (settings, a new game)
      const log = this.log(t.id);
      log.secs += dt;
      if (log.secs > (t.timeout ?? (t.kind === 'do' ? TUTORIAL.doSeconds : TUTORIAL.infoSeconds))) return this.finish();
      if (!this.when(t)) {
        // The moment passed: a do tip may come back, but only so often.
        if (t.kind === 'info' || (++log.shows >= TUTORIAL.maxShows && t.timeout !== Infinity)) return this.finish();
        return this.hide();
      }
      // A time-critical "do" tip takes over from an explanation, which comes back for the seconds it has left.
      if (t.kind === 'info') {
        const urgent = this.next(true);
        if (urgent) { if (++log.shows >= TUTORIAL.maxShows) this.finish(); else this.hide(); this.show(urgent); return; }
      }
      this.place();
      return;
    }
    if (this.gapT > 0) {
      this.gapT -= dt;
      const u = this.next(true); // a bite does not wait for the gap
      if (u) this.show(u);
      return;
    }
    const n = this.next(false);
    if (n) this.show(n);
  }

  private log(id: string) { return (this.g.meta.tipLog[id] ??= { shows: 0, secs: 0 }); }

  private next(urgentOnly: boolean): TipDef | null {
    for (const t of TIPS) {
      if (this.seen.includes(t.id)) continue;
      if ((t.screen ?? null) !== this.screen) continue;
      if (urgentOnly && (t.kind !== 'do' || !t.target.startsWith('world:') && t.id !== 'fight' && t.id !== 'keep')) continue;
      if (this.when(t)) return t;
    }
    return null;
  }

  private show(t: TipDef) {
    this.cur = t;
    this.tx.innerHTML = t.text;
    this.ui.dataset.coach = t.id;
    this.root.classList.toggle('info', t.kind === 'info');
    this.root.classList.add('show');
    this.arrow.classList.add('show');
    this.root.animate([{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.2,1.6,.4,1)' });
    this.place();
  }

  private finish() { if (this.cur) this.learned(this.cur.id); }

  private hide(keepGap = false) {
    this.cur = null;
    delete this.ui.dataset.coach;
    if (!keepGap) this.gapT = this.screen ? TUTORIAL.treeGap : TUTORIAL.gap;
    this.root.classList.remove('show');
    this.arrow.classList.remove('show');
    this.ring.classList.remove('show');
  }

  // ------------------------------------------------------------------ placement

  private targetBox(t: TipDef): { box: Box; dom: boolean; panel?: boolean } | null {
    const g = this.g;
    if (t.target.startsWith('world:')) {
      let p: Pt | null = null;
      const what = t.target.slice(6);
      if (what === 'water') p = this.toScreen(3, 0.2, t.id.startsWith('zone:') ? -10 : -8);
      else if (what === 'trap') {
        const i = g.run.traps.findIndex(q => t.id === 'trapfull' ? q.phase === 'full' : true);
        if (i >= 0) p = this.toScreen(TRAP_SPOTS[i].x, 0.8, TRAP_SPOTS[i].z);
      }
      else if (what === 'bobber') {
        const r = this.rodIn(t.id === 'lure' ? 'waiting' : t.id === 'pulse' ? 'bite' : 'landing') ?? this.playerRods()[0];
        if (r) p = this.toScreen(r.x, 0.5, r.z);
      } else if (what === 'crate') { const f = g.flotsam[0]; if (f) p = this.toScreen(f.x, 0.4, f.z); }
      else if (what === 'gull') { const q = g.gulls[0]; if (q) p = this.toScreen(q.x, q.y + 0.6, q.z); }
      // The bobber's glow ring is ~60 px across: point at its edge, not into it.
      const h = what === 'bobber' ? 30 : 14;
      return p ? { box: { x: p.x - h, y: p.y - h, w: h * 2, h: h * 2 }, dom: false } : null;
    }
    const e = this.el(t.target);
    if (!e) return null;
    return { box: uiBox(e), dom: true, panel: !!e.closest('#panel') };
  }

  private place() {
    const t = this.cur;
    if (!t) return;
    const tb = this.targetBox(t);
    if (!tb) { this.root.style.opacity = '0'; this.arrow.style.opacity = '0'; return; }
    this.root.style.opacity = ''; this.arrow.style.opacity = '';
    const { box, dom } = tb;
    const vw = this.ui.clientWidth, vh = this.ui.clientHeight;
    const bw = this.root.offsetWidth, bh = this.root.offsetHeight;
    const A = 39; // the 13 px arrow at ×3
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    let side: 'up' | 'down' | 'left' | 'right';
    // Inside the side panel the bubble waits outside it, so it never covers the row it talks about.
    const edge = tb.panel ? uiBox(this.ui.querySelector('#panel')!).x : box.x;
    if (t.side) side = t.side;
    else if (dom && cx > vw * 0.6 && box.w < vw * 0.4) side = 'left';
    else if (dom && cx < vw * 0.25 && cy > vh * 0.5) side = 'right'; // lower-left buttons sit stacked: talk from the side
    else if (box.y - bh - A - 10 > 8) side = 'up';
    else side = 'down';
    let ax: number, ay: number, bx: number, by: number;
    if (side === 'up') { ax = cx - A / 2; ay = box.y - A - 4; bx = cx - bw / 2; by = ay - bh + 4; }
    else if (side === 'down') { ax = cx - A / 2; ay = box.y + box.h + 4; bx = cx - bw / 2; by = ay + A - 4; }
    else if (side === 'right') { ax = box.x + box.w + 4; ay = cy - A / 2; bx = ax + A + 6; by = cy - bh / 2; }
    else { ax = edge - A - 4; ay = cy - A / 2; bx = ax - bw + 4; by = cy - bh / 2; }
    bx = Math.max(8, Math.min(vw - bw - 8, bx));
    // Side bubbles stay above the tab bar so they never hide a tab.
    by = Math.max(8, Math.min(vh - bh - (side === 'left' || side === 'right' ? 64 : 8), by));
    this.arrow.dataset.side = side;
    this.arrow.style.transform = `translate(${Math.round(ax)}px, ${Math.round(ay)}px)`;
    this.root.style.left = `${Math.round(bx)}px`;
    this.root.style.top = `${Math.round(by)}px`;
    this.ring.classList.toggle('show', dom);
    if (dom) {
      const p = 6;
      Object.assign(this.ring.style, { left: `${Math.round(box.x - p)}px`, top: `${Math.round(box.y - p)}px`, width: `${Math.round(box.w + p * 2)}px`, height: `${Math.round(box.h + p * 2)}px` });
    }
  }
}
