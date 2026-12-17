// DOM HUD: coins, streak, Pearls, tabs and panels, toasts, banners, reel bar, catch cards, tutorial.
import { UI_SIZES } from '../data/ui';
import { uiBox } from './scale';
import type { Game, CatchResult, ShopEntry } from '../sim/game';
import { RARITIES } from '../data/rarity';
import { ART_STYLES } from '../data/palettes';
import { orderText } from '../data/orders';
import { itemIcon } from './icons';
import { SPECIES, SPECIES_BY_ID } from '../data/species';
import { ZONE_BY_ID } from '../data/zones';
import { MARK } from '../sim/state';
import { TUNING } from '../data/tuning';
import { fmt, fmtKg, fmtTime } from './fmt';
import { FEATS } from '../data/feats';

type Tab = 'shop' | 'bait' | 'gear' | 'log' | 'travel' | 'tree';
const TAB_LABEL: Record<Tab, string> = { shop: 'Shop', bait: 'Bait', gear: 'Gear', log: 'Fish Log', travel: 'Travel', tree: 'Tide Tree' };
const TAB_ORDER: Tab[] = ['shop', 'bait', 'gear', 'log', 'travel', 'tree'];

export interface HudCallbacks {
  buy(id: string): void;
  settingsChanged(): void;
  reset(): void;
  exportSave(): string;
  importSave(text: string): boolean;
  click(): void;
  openTree(): void;
  prestige(): void;
  netMode(on: boolean): void;
  keep(): void;
  sonar(): void;
  haulAll(): void;
  skipOrder(): void;
  /** Rendered portrait of a species (data URL), for the Log and catch cards. */
  portrait(speciesId: string): Promise<string>;
}

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;

export class Hud {
  private ui = $('#ui');
  private coinsEl!: HTMLElement;
  private coinsNum!: HTMLElement;
  private incomeEl!: HTMLElement;
  private pearlsEl!: HTMLElement;
  private streakEl!: HTMLElement;
  private tabsEl!: HTMLElement;
  private panel!: HTMLElement;
  private banner!: HTMLElement;
  private toasts!: HTMLElement;
  private reelEl!: HTMLElement;
  private flashEl!: HTMLElement;
  private modal!: HTMLElement;
  private dev!: HTMLElement;
  private shownCoins = 0;
  private openTab: Tab | null = null;
  private tabButtons = new Map<Tab, HTMLElement>();
  private rows = new Map<string, HTMLElement>();
  private newItems = new Set<string>();
  private lastPanelSig = '';
  private panelT = 0;
  private lastStreak = 0;
  private lastSpare = 0;
  private slipUntil = -1;
  private netBtn!: HTMLElement;
  private buffsEl!: HTMLElement;
  private conch!: HTMLElement;
  private keepEl!: HTMLElement;
  private sonarBtn!: HTMLElement;
  private haulBtn!: HTMLElement;
  private bossEl!: HTMLElement;
  private orderEl!: HTMLElement;
  private orderSig = '';
  netArmed = false;

  constructor(private g: Game, private cb: HudCallbacks, readonly toScreen: (x: number, y: number, z: number) => { x: number; y: number }) {
    this.build();
  }

  /** The open side-panel tab, if any. */
  get tab(): string | null { return this.openTab; }
  /** The HUD root, for the onboarding coach. */
  get root(): HTMLElement { return this.ui; }

  setGame(g: Game) { this.g = g; this.rows.clear(); this.lastPanelSig = ''; this.shownCoins = g.run.coins; this.rebuildTabs(); }

  private build() {
    this.ui.innerHTML = `
      <div id="vignette"></div>
      <div id="coins" class="pill"><div class="coin"></div><span class="n">0</span><span class="sub"></span></div>
      <div id="pearls" class="pill hit" title="Pearls banked from Fish Log marks — paid out when you Return to the Sea"><div class="pearl"></div><span></span></div>
      <button id="pause" class="pill hit" title="Settings (Esc)">⚙</button>
      <div id="streak"><div class="mult">×1.00</div><div class="bar"><div class="fill"></div></div><div class="count">0</div><div class="spare"></div></div>
      <div id="tabs"></div>
      <div id="panel"></div>
      <div id="banner"></div>
      <div id="toasts"></div>
      <div id="reel"><div class="label">REEL IT IN!</div><div class="track"><div class="fill"></div></div><div class="hint">CLICK ON GOLD!</div></div>
      <div id="flash"></div>
      <div id="modal"></div>
      <div id="dev"></div>
      <button id="netbtn" class="hit" title="The Net: click, then drag a circle on the water"><span class="lbl">NET</span><span class="cd"></span></button>
      <div id="order" class="hit"><div class="hd"><span class="tag">ORDER</span><span class="rw"><span class="coin"></span><b></b></span></div><div class="tx"></div><div class="bar"><div></div></div><button class="skip" title="Swap for a different order">↻</button></div>
      <div id="buffs"></div>
      <button id="conch" class="hit"><span class="shell">🐚</span><span class="txt"></span></button>
      <div id="keep" class="hit"><button>Keep it in the aquarium</button><div class="bar"><div></div></div></div>
      <button id="haulbtn" class="hit" title="Winch: haul every trap that has fish (key H)"><span class="lbl">HAUL ALL</span><span class="cd"></span></button>
      <button id="sonarbtn" class="hit" title="Sonar: shows every shadow in the dark for 3 seconds"><span class="lbl">SONAR</span><span class="cd"></span></button>
      <div id="boss"><div class="name">THE DEEPMAW</div><div class="phase"></div><div class="dots"></div><div class="pull"><div></div></div></div>`;
    this.coinsEl = $('#coins');
    this.coinsNum = $('#coins .n');
    this.incomeEl = $('#coins .sub');
    this.pearlsEl = $('#pearls');
    this.streakEl = $('#streak');
    this.tabsEl = $('#tabs');
    this.panel = $('#panel');
    this.banner = $('#banner');
    this.toasts = $('#toasts');
    this.reelEl = $('#reel');
    this.flashEl = $('#flash');
    this.modal = $('#modal');
    this.dev = $('#dev');
    this.netBtn = $('#netbtn');
    this.buffsEl = $('#buffs');
    this.conch = $('#conch');
    this.keepEl = $('#keep');
    this.sonarBtn = $('#sonarbtn');
    this.haulBtn = $('#haulbtn');
    this.haulBtn.addEventListener('click', () => this.cb.haulAll());
    this.bossEl = $('#boss');
    this.orderEl = $('#order');
    this.orderEl.addEventListener('pointerdown', e => e.stopPropagation());
    $('.skip', this.orderEl).addEventListener('click', () => { this.cb.click(); this.cb.skipOrder(); });
    this.sonarBtn.addEventListener('click', () => this.cb.sonar());
    for (const el of [this.netBtn, this.conch, this.keepEl, this.sonarBtn, this.haulBtn]) el.addEventListener('pointerdown', e => e.stopPropagation());
    this.netBtn.addEventListener('click', () => {
      if (!this.g.netReady()) { this.cb.click(); return; }
      this.netArmed = !this.netArmed;
      this.cb.netMode(this.netArmed);
      this.cb.click();
    });
    this.conch.addEventListener('click', () => { this.cb.click(); this.confirmPrestige(); });
    $('button', this.keepEl).addEventListener('click', () => this.cb.keep());
    $('#pause').addEventListener('click', () => { this.cb.click(); this.toggleSettings(); });
    this.panel.addEventListener('pointerdown', e => e.stopPropagation());
    this.rebuildTabs();
  }

  // ------------------------------------------------------------------ tabs and panels

  rebuildTabs() {
    const g = this.g;
    for (const t of TAB_ORDER) {
      const revealed = t === 'tree' ? g.meta.prestiges > 0 : t === 'log' ? g.isRevealed('tab:log') || Object.keys(g.meta.log).length >= 6 : g.isRevealed('tab:' + t);
      let b = this.tabButtons.get(t);
      if (revealed && !b) {
        b = document.createElement('button');
        b.className = 'tab';
        b.dataset.t = t;
        b.innerHTML = `<i class="ti" style="background-image:var(--px-tab_${t})"></i>${TAB_LABEL[t]}<span class="dot"></span>`;
        b.addEventListener('pointerdown', e => e.stopPropagation());
        b.addEventListener('click', () => { this.cb.click(); if (t === 'tree') { this.closePanel(); this.cb.openTree(); } else this.toggleTab(t); });
        this.tabButtons.set(t, b);
        const idx = TAB_ORDER.indexOf(t);
        const after = [...this.tabButtons.entries()].filter(([k]) => TAB_ORDER.indexOf(k) > idx).map(([, v]) => v)[0];
        this.tabsEl.insertBefore(b, after ?? null);
      } else if (!revealed && b) {
        b.remove();
        this.tabButtons.delete(t);
      }
    }
  }

  pulseTab(t: string) {
    const b = this.tabButtons.get(t as Tab);
    if (!b) return;
    b.classList.remove('pulse');
    void b.offsetWidth;
    b.classList.add('pulse');
  }

  toggleTab(t: Tab) {
    this.openTab = this.openTab === t ? null : t;
    for (const [k, b] of this.tabButtons) b.classList.toggle('on', k === this.openTab);
    this.panel.classList.toggle('open', !!this.openTab);
    this.ui.classList.toggle('panel-open', !!this.openTab);
    this.lastPanelSig = '';
    this.rows.clear();
    this.renderPanel();
    if (this.openTab) {
      for (const id of [...this.newItems]) if (this.tabOf(id) === this.openTab) this.newItems.delete(id);
      this.tabButtons.get(this.openTab)?.classList.remove('has-new');
    }
  }

  closePanel() { if (this.openTab) this.toggleTab(this.openTab); }

  private tabOf(id: string): Tab {
    return id.startsWith('bait:') ? 'bait' : id.startsWith('rod:') || id === 'trap' || id === 'net' || id === 'aquarium' ? 'gear' : id.startsWith('travel:') ? 'travel' : 'shop';
  }

  markNew(id: string) {
    const t = this.tabOf(id);
    if (this.openTab === t) return;
    this.newItems.add(id);
    this.tabButtons.get(t)?.classList.add('has-new');
  }

  private renderPanel() {
    const t = this.openTab;
    if (!t) return;
    if (t === 'log') { this.renderLog(); return; }
    const items = this.g.shop().filter(e => e.tab === t);
    const sig = t + '|' + items.map(e => e.id).join(',');
    if (sig !== this.lastPanelSig) {
      this.lastPanelSig = sig;
      this.rows.clear();
      this.panel.innerHTML = `<h2><i class="ti" style="background-image:var(--px-tab_${t})"></i><span class="tt">${TAB_LABEL[t]}</span><button class="close">✕</button></h2>`;
      $('.close', this.panel).addEventListener('click', () => { this.cb.click(); this.closePanel(); });
      if (!items.length) this.panel.insertAdjacentHTML('beforeend', `<p style="opacity:.6">Nothing here yet. Keep fishing!</p>`);
      for (const e of items) {
        const row = document.createElement('div');
        row.className = 'item' + (this.newItems.has(e.id) ? ' new' : '');
        row.innerHTML = `${itemIcon(e.id)}<div class="name"></div><div class="desc"></div><div class="pips"></div><button></button>`;
        $('button', row).addEventListener('click', () => this.cb.buy(e.id));
        this.panel.appendChild(row);
        this.rows.set(e.id, row);
      }
    }
    for (const e of items) this.updateRow(this.rows.get(e.id)!, e);
  }

  private updateRow(row: HTMLElement, e: ShopEntry) {
    const maxed = e.max !== undefined && (e.level ?? 0) >= e.max;
    const lv = e.level ?? 0, capped = e.max !== undefined && e.max < 999;
    $('.name', row).innerHTML = `<span class="nm">${e.name}</span>` + (e.level !== undefined ? `<span class="lvl">${maxed ? 'MAX' : 'Lv ' + lv}</span>` : '');
    $('.desc', row).textContent = e.desc;
    // A pip per level for short tracks; long tracks show a bar instead.
    const pips = $('.pips', row);
    const want = e.level !== undefined && capped ? (e.max! <= 12 ? 'p' + lv + '/' + e.max : 'b' + lv + '/' + e.max) : '';
    if (pips.dataset.k !== want) {
      pips.dataset.k = want;
      if (!want) pips.innerHTML = '';
      else if (e.max! <= 12) pips.innerHTML = Array.from({ length: e.max! }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      else pips.innerHTML = `<b style="width:${(lv / e.max!) * 100}%"></b><em>${lv}/${e.max}</em>`;
      pips.className = 'pips' + (want.startsWith('b') ? ' bar' : '');
    }
    row.classList.toggle('maxed', maxed);
    row.classList.toggle('owned', !!e.owned);
    row.classList.toggle('can', !e.owned && !maxed && e.affordable);
    const b = $<HTMLButtonElement>('button', row);
    if (e.owned) {
      b.disabled = !!e.equipped;
      b.className = e.equipped ? 'eq' : '';
      b.textContent = e.equipped ? 'Equipped' : 'Equip';
    } else if (maxed) {
      b.disabled = true; b.className = ''; b.textContent = 'MAX';
    } else {
      b.disabled = !e.affordable;
      b.className = '';
      b.innerHTML = `<span class="coin"></span>${fmt(e.cost)}`;
    }
  }

  private renderLog() {
    const g = this.g;
    const zi = ZONE_BY_ID[g.run.zone].index;
    const seenZones = Math.max(zi, g.run.maxZone, ...Object.keys(g.meta.log).map(id => ZONE_BY_ID[SPECIES_BY_ID[id]?.zone ?? 'pond'].index));
    const list = SPECIES.filter(s => ZONE_BY_ID[s.zone].index <= seenZones && s.weight > 0);
    const sig = 'log|' + list.map(s => (g.meta.log[s.id]?.marks ?? 0) + ':' + (g.meta.log[s.id]?.count ?? 0)).join(',') + '|' + g.meta.feats.length;
    if (sig === this.lastPanelSig) return;
    this.lastPanelSig = sig;
    const total = SPECIES.length;
    const caught = Object.keys(g.meta.log).length;
    let html = `<h2><i class="ti" style="background-image:var(--px-tab_log)"></i><span class="tt">Fish Log</span><button class="close">✕</button></h2>
      <div class="log-head">${caught} / ${total} entries discovered. Each new mark banks Pearls:
      <span class="chip got">Caught</span> <span class="chip got">Rare+</span> <span class="chip got">Legend+</span> (2) <span class="chip got">Trophy</span> <span class="chip got">Albino</span></div><div class="log-grid">`;
    let lastZone = '';
    for (const s of list) {
      if (s.zone !== lastZone && !s.junk) { lastZone = s.zone; html += `<div class="log-zone">${ZONE_BY_ID[s.zone].name}</div>`; }
      if (s.junk && lastZone !== 'junk') { lastZone = 'junk'; html += `<div class="log-zone">Junk</div>`; }
      const e = g.meta.log[s.id];
      if (!e) { html += `<div class="log-card unknown"><img class="pt sil" data-sp="${s.id}" alt=""><div class="nm">???</div><div>${s.junk ? 'Junk' : s.shadow + ' shadow'}</div></div>`; continue; }
      const m = (bit: number, ch: string) => `<span class="chip ${e.marks & bit ? 'got' : ''}">${ch}</span>`;
      html += `<div class="log-card"><img class="pt" data-sp="${s.id}" alt=""><div class="nm">${s.name}</div>
        <div class="marks">${m(MARK.caught, 'Caught')}${s.junk ? '' : m(MARK.rare, 'Rare+') + m(MARK.legendary, 'Legend+') + m(MARK.trophy, 'Trophy') + (e.marks & MARK.albino ? m(MARK.albino, 'Albino') : '')}</div>
        <div>Caught ${e.count} · best ${fmtKg(e.bestKg)}${s.junk ? '' : ` · <span style="color:${RARITIES[e.bestRarity].color};-webkit-text-stroke:.4px #123">${RARITIES[e.bestRarity].icon} ${RARITIES[e.bestRarity].name}</span>`}</div>
        <div class="fl">${s.flavor}</div></div>`;
    }
    html += `</div><div class="log-zone">Feats · ${g.meta.feats.length} / ${FEATS.length}</div><div class="feats">`;
    for (const f of FEATS) {
      const got = g.meta.feats.includes(f.id);
      html += `<div class="feat ${got ? 'got' : ''}"><b>${got ? '✓ ' : ''}${f.name}</b><span>${f.desc}</span><i>${f.pearls}</i></div>`;
    }
    this.panel.innerHTML = html + '</div>';
    this.fillPortraits(this.panel);
    $('.close', this.panel).addEventListener('click', () => { this.cb.click(); this.closePanel(); });
  }

  // ------------------------------------------------------------------ prestige

  confirmPrestige() {
    const g = this.g;
    const p = g.prestigePreview();
    this.modal.innerHTML = `<div class="box">
      <h2>Return to the Sea?</h2>
      <p>Release your whole catch back to the sea. In return the sea pays you <b>Pearls</b>, spent on the <b>Tide Tree</b>${g.meta.prestiges === 0 ? ' — which you have never seen' : ''}.</p>
      <div class="pp"><div>Banked from the Fish Log and feats</div><b>${fmt(p.banked)}</b></div>
      <div class="pp"><div>From this run's earnings (${fmt(g.run.runCoins)} coins)</div><b>${fmt(p.fromCoins)}</b></div>
      <div class="pp total"><div>Pearls</div><b>+${fmt(p.total)}</b></div>
      <p style="font-size:13px;opacity:.8">Resets: coins, upgrades, bait, traps, Net, aquarium and zones. Keeps: Pearls, the Tide Tree, the Fish Log, feats and stats.</p>
      <div class="row"><button data-a="go">Return to the Sea</button><button data-a="no" class="danger">Keep fishing</button></div>
    </div>`;
    this.modal.classList.add('show');
    this.modal.onpointerdown = e => e.stopPropagation();
    this.modal.querySelectorAll<HTMLButtonElement>('button').forEach(b => b.addEventListener('click', () => {
      this.cb.click();
      this.modal.classList.remove('show');
      if (b.dataset.a === 'go') this.cb.prestige();
    }));
  }

  // ------------------------------------------------------------------ per-frame

  update(dt: number) {
    const g = this.g;
    // Rolling coin counter.
    const target = g.run.coins;
    const diff = target - this.shownCoins;
    this.shownCoins += Math.abs(diff) < 1 ? diff : diff * Math.min(1, dt * 9);
    this.coinsNum.textContent = fmt(Math.round(this.shownCoins));
    const inc = g.incomePerSecond();
    this.incomeEl.textContent = inc > 0 ? `+${fmt(inc)}/s` : '';

    const banked = g.meta.pearlsBanked;
    this.pearlsEl.style.display = banked > 0 || g.meta.pearls > 0 ? 'flex' : 'none';
    $('span', this.pearlsEl).textContent = g.meta.prestiges > 0 ? `${fmt(g.meta.pearls)} · +${fmt(banked)} banked` : `${fmt(banked)} banked`;
    this.updateOrder();

    // The Net button with its cooldown.
    this.netBtn.style.display = g.has('net') ? 'flex' : 'none';
    if (g.has('net')) {
      const cd = g.netCooldownLeft();
      this.netBtn.classList.toggle('ready', cd <= 0);
      this.netBtn.classList.toggle('armed', this.netArmed);
      $('.cd', this.netBtn).textContent = cd > 0 ? `${Math.ceil(cd)}s` : this.netArmed ? 'drag!' : 'ready';
      if (cd > 0 && this.netArmed) { this.netArmed = false; this.cb.netMode(false); }
    }

    // The Winch's Haul all button (GDD §4.8): lit while any trap has fish.
    const winch = g.has('winch') && g.run.traps.length > 0;
    this.haulBtn.style.display = winch ? 'flex' : 'none';
    if (winch) {
      const n = g.trapsWithFish();
      this.haulBtn.classList.toggle('ready', n > 0);
      $('.cd', this.haulBtn).textContent = n > 0 ? `${n} ready` : 'none yet';
    }

    // Sonar (Deep Sea).
    const deep = g.zoneIndex === 3;
    this.sonarBtn.style.display = deep ? 'flex' : 'none';
    if (deep) {
      const cd = g.sonarCooldownLeft();
      this.sonarBtn.classList.toggle('ready', cd <= 0);
      this.sonarBtn.classList.toggle('on', g.sonarOn());
      $('.cd', this.sonarBtn).textContent = g.sonarOn() ? 'ping!' : cd > 0 ? `${Math.ceil(cd)}s` : 'ready';
    }

    // The Deepmaw fight.
    const b = g.boss;
    this.bossEl.classList.toggle('show', !!b);
    this.ui.classList.toggle('bossfight', !!b);
    if (b) {
      const names = ['', '1 · THE PULL — click on gold to haul it up', '2 · THE DIVE — tap each bobber in time', '3 · THE SURFACE — tap through every surge'];
      $('.phase', this.bossEl).textContent = names[b.phase] + (b.attempts > 1 ? `  (attempt ${b.attempts})` : '');
      const dots = b.phase === 1 ? '' : b.rings.map((r, i) => `<span class="${r.result || (i === b.idx ? 'now' : '')}"></span>`).join('');
      const dEl = $('.dots', this.bossEl);
      if (dEl.innerHTML !== dots) dEl.innerHTML = dots;
      const pEl = $('.pull', this.bossEl);
      pEl.style.display = b.phase === 3 ? 'block' : 'none';
      if (b.phase === 3) $('div', pEl).style.width = `${Math.min(100, (b.pull / TUNING.deepmaw.surfaceGoal) * 100)}%`;
    }

    // Active buffs.
    const bsig = g.buffs.map(b => b.id + Math.ceil(b.until - g.now)).join();
    if (bsig !== this.buffsEl.dataset.sig) {
      this.buffsEl.dataset.sig = bsig;
      this.buffsEl.innerHTML = g.buffs.map(b => `<div class="buff"><b>${TUNING.buffs[b.id].name}</b> ${TUNING.buffs[b.id].desc} · ${Math.ceil(b.until - g.now)}s</div>`).join('');
    }

    // Fever.
    this.ui.classList.toggle('fever', g.feverOn());

    // Return to the Sea.
    this.conch.style.display = g.canPrestige() ? 'flex' : 'none';
    if (g.canPrestige()) $('.txt', this.conch).innerHTML = `Return to the Sea <b>+${fmt(g.prestigePreview().total)}</b> Pearls`;

    // Keep-it offer.
    const ko = g.keepOffer;
    this.keepEl.classList.toggle('show', !!ko);
    if (ko) {
      const left = Math.max(0, ko.until - g.now) / TUNING.aquarium.offerSeconds;
      $('.bar div', this.keepEl).style.width = `${left * 100}%`;
      $('button', this.keepEl).textContent = `Keep ${SPECIES_BY_ID[ko.result.speciesId].name} in the aquarium (${fmt(ko.result.value)})`;
    }

    // Streak meter.
    const cap = g.streakCap();
    const mult = g.streakMult();
    $('.mult', this.streakEl).textContent = `×${mult.toFixed(2)}`;
    $('.fill', this.streakEl).style.height = `${Math.min(100, ((mult - 1) / (cap - 1)) * 100)}%`;
    const s = Math.floor(g.streak);
    const cnt = $('.count', this.streakEl);
    if (s !== this.lastStreak) { cnt.textContent = `${s} streak`; if (s > this.lastStreak) { cnt.classList.remove('punch'); void cnt.offsetWidth; cnt.classList.add('punch'); } this.lastStreak = s; }
    const spare = g.slipsLeft();
    if (spare !== this.lastSpare) { this.lastSpare = spare; $('.spare', this.streakEl).innerHTML = '<i></i>'.repeat(spare); }
    this.streakEl.className = 't' + g.streakTier() + (g.now < this.slipUntil ? ' slip' : '');

    // Reel bar.
    const r = g.reel;
    this.reelEl.classList.toggle('show', !!r);
    this.ui.classList.toggle('fighting', !!r);
    if (r) {
      $('.fill', this.reelEl).style.width = `${Math.min(100, r.progress * 100)}%`;
      this.reelEl.classList.toggle('red', r.surgeT > 0 || r.empty > 0);
      const hint = r.empty > 0 ? 'It is getting away! PULL!' : 'CLICK ON GOLD!';
      const hEl = $('.hint', this.reelEl);
      if (hEl.textContent !== hint) hEl.textContent = hint;
      const res = g.rods[r.rod].pending;
      const tension = r.tension > 0 ? ` <span class="tension">TENSION ${Math.round(r.tension * 100)}%</span>` : '';
      if (r.boss) $('.label', this.reelEl).innerHTML = `<span style="color:#ff6a3a">THE DEEPMAW</span> PULLS!`;
      else if (res) $('.label', this.reelEl).innerHTML = `<span style="color:${RARITIES[res.rarity].color}">${RARITIES[res.rarity].icon} ${RARITIES[res.rarity].name.toUpperCase()}</span> ON THE LINE!${tension}`;
    }

    // Event banner.
    if (g.event) {
      this.banner.classList.add('show');
      this.banner.innerHTML = `${g.event.def.banner}<span class="time">${Math.ceil(g.event.endsAt - g.now)}s</span>`;
    } else this.banner.classList.remove('show');

    this.panelT -= dt;
    if (this.panelT <= 0) { this.panelT = 0.2; this.renderPanel(); }

  }

  // ------------------------------------------------------------------ feedback

  /** The fight bar jumps with every tap. */
  tugPulse() { $('.track', this.reelEl).animate([{ transform: 'scale(1.04, 1.18)' }, { transform: 'scale(1)' }], { duration: 110 }); }

  /** The ending: credits roll over the rising camera, then Endless (Tidal) mode. */
  ending(onDone: () => void) {
    const g = this.g;
    const m = g.meta;
    let el = document.getElementById('ending');
    if (!el) { el = document.createElement('div'); el.id = 'ending'; this.ui.appendChild(el); }
    const species = Object.keys(m.log).filter(id => !SPECIES_BY_ID[id]?.junk).length;
    const total = Object.values(SPECIES_BY_ID).filter(s => !s.junk).length;
    el.innerHTML = `<div class="roll">
      <h1>The Deepmaw</h1>
      <p>It was never hungry. It was curious about you.</p>
      <h2>YOUR VOYAGE</h2>
      <p class="stat">Time fishing: <b>${fmtTime(m.totalTime)}</b></p>
      <p class="stat">Returns to the Sea: <b>${m.prestiges}</b></p>
      <p class="stat">Fish caught: <b>${fmt(m.stats.catches)}</b> · Perfect hooks: <b>${fmt(m.stats.perfects)}</b></p>
      <p class="stat">Best streak: <b>${m.stats.bestStreak}</b> · Species in the Log: <b>${species} / ${total}</b></p>
      <p class="stat">Feats: <b>${m.feats.length}</b> · Coins earned, all runs: <b>${fmt(m.lifetimeCoins)}</b></p>
      <h2>LUCKY LURE</h2>
      <p>Design, code and fish: made with Claude</p>
      <h2>ART</h2>
      <p>Ponds, woods, boat and people: Ninja Adventure asset pack by Pixel-boy and AAA (CC0)</p>
      <p>Fish, the Deepmaw and effects: pixelled in code for this game</p>
      <h2>SOUND</h2>
      <p>Every sound and the music: synthesised live in your browser</p>
      <h2>THANK YOU FOR FISHING</h2>
      <p>Every zone is now <b style="color:#9fe6ff">Tidal</b>: fish are worth ×10 and luck runs high.</p>
      <p>The Fish Log is still waiting for its last marks.</p>
    </div><button class="done">Keep fishing →</button>`;
    el.classList.add('show');
    el.querySelector('.done')!.addEventListener('click', () => { el!.classList.remove('show'); this.ui.classList.add('tidal'); onDone(); });
  }

  isEndingOpen() { return !!document.getElementById('ending')?.classList.contains('show'); }

  private fillPortraits(root: ParentNode) {
    root.querySelectorAll<HTMLImageElement>('img.pt').forEach(img => {
      void this.cb.portrait(img.dataset.sp!).then(u => { if (u) { img.src = u; img.classList.add('ok'); } });
    });
  }

  // ------------------------------------------------------------------ Orders board

  /** The streak ended or was forgiven: said at the meter, not over the fish. */
  slip(e: { forgiven: boolean; lost: number; kept: number; left: number }) {
    this.slipUntil = this.g.now + 0.35;
    const r = uiBox(this.streakEl);
    this.pop(r.x + r.w * 2, r.y + r.h / 2, e.forgiven ? `Forgiven! ${e.left} left` : e.kept ? `Streak ${e.lost} → ${e.kept}` : `Streak ${e.lost} ended`, e.forgiven ? '' : 'miss');
  }

  private updateOrder() {
    const g = this.g;
    const o = g.run.order;
    const show = !!o && !g.boss && !this.orderEl.classList.contains('done');
    this.orderEl.classList.toggle('show', show || this.orderEl.classList.contains('done'));
    this.ui.classList.toggle('has-order', show || this.orderEl.classList.contains('done'));
    if (!o || this.orderEl.classList.contains('done')) return;
    const prog = o.progress;
    const skip = g.orderSkipLeft();
    const sig = `${o.kind}|${o.target}|${o.species}|${prog}|${o.reward}|${Math.ceil(skip)}`;
    if (sig === this.orderSig) return;
    this.orderSig = sig;
    $('.tx', this.orderEl).innerHTML = `${orderText(o, id => SPECIES_BY_ID[id].name, r => `<span style="color:${RARITIES[r].color};-webkit-text-stroke:.4px var(--edge)">${RARITIES[r].icon} ${RARITIES[r].name}</span>`)} <span class="pg">${fmt(prog)}/${fmt(o.target)}</span>`;
    $('.rw b', this.orderEl).textContent = fmt(o.reward);
    ($('.bar div', this.orderEl) as HTMLElement).style.width = `${Math.min(100, (prog / o.target) * 100)}%`;
    const sk = $<HTMLButtonElement>('.skip', this.orderEl);
    sk.disabled = skip > 0;
    sk.textContent = skip > 0 ? String(Math.ceil(skip)) : '↻';
  }

  /** Completed: the card flashes, then the coins fly to the counter. */
  orderDone(reward: number, pearl: boolean) {
    const el = this.orderEl;
    el.classList.add('done');
    $('.tx', el).innerHTML = `<b>Order filled!</b> +${fmt(reward)}${pearl ? ' · <span class="pearltag">+1 Pearl banked</span>' : ''}`;
    ($('.bar div', el) as HTMLElement).style.width = '100%';
    const r = uiBox(el);
    this.flyCoins({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, 8);
    this.orderSig = '';
    setTimeout(() => { el.classList.remove('done'); el.classList.add('fresh'); setTimeout(() => el.classList.remove('fresh'), 500); }, 1400);
  }

  toast(html: string) {
    const d = document.createElement('div');
    d.className = 'toast';
    d.innerHTML = html;
    this.toasts.appendChild(d);
    setTimeout(() => d.remove(), 3300);
    while (this.toasts.children.length > 4) this.toasts.firstChild?.remove();
  }

  pop(x: number, y: number, text: string, cls = '', color?: string) {
    const d = document.createElement('div');
    d.className = 'pop ' + cls;
    d.textContent = text;
    d.style.left = `${x}px`;
    d.style.top = `${y}px`;
    if (color) d.style.color = color;
    this.ui.appendChild(d);
    setTimeout(() => d.remove(), 950);
  }

  /** Coins arc from a point (in interface pixels) into the counter; the counter bumps on arrival. */
  flyCoins(from: { x: number; y: number }, n: number) {
    const r = uiBox(this.coinsEl), tx = r.x + 22, ty = r.y + r.h / 2;
    for (let i = 0; i < n; i++) {
      const c = document.createElement('div');
      c.className = 'coin flycoin';
      this.ui.appendChild(c);
      const dx = (Math.random() - 0.5) * 90, dy = -40 - Math.random() * 60;
      const dur = 550 + i * 45 + Math.random() * 120;
      c.animate([
        { transform: `translate(${from.x}px, ${from.y}px) scale(0.6)` },
        { transform: `translate(${from.x + dx}px, ${from.y + dy}px) scale(1.1)`, offset: 0.3 },
        { transform: `translate(${tx}px, ${ty}px) scale(0.8)` },
      ], { duration: dur, easing: 'cubic-bezier(.5,0,.7,1)' }).onfinish = () => {
        c.remove();
        this.coinsEl.classList.remove('bump'); void this.coinsEl.offsetWidth; this.coinsEl.classList.add('bump');
      };
      c.style.left = '0'; c.style.top = '0';
    }
  }

  card(r: CatchResult, at: { x: number; y: number }, isNew: boolean) {
    const sp = SPECIES_BY_ID[r.speciesId];
    const rar = RARITIES[r.rarity];
    // One card at a time: a newer catch pushes the old card out instead of stacking on it.
    this.ui.querySelectorAll('.card').forEach(c => c.remove());
    const d = document.createElement('div');
    d.className = 'card';
    // Beside the leaping fish, not on top of it: to whichever side has more room.
    const W = this.ui.clientWidth, H = this.ui.clientHeight, side = at.x < W / 2 ? 1 : -1;
    const x = at.x + side * 210;
    d.style.left = `${Math.max(140, Math.min(W - 140, x))}px`;
    d.style.top = `${Math.max(150, Math.min(H - 120, at.y + 60))}px`;
    d.style.borderColor = r.rarity >= 2 ? rar.color : '';
    d.style.boxShadow = r.rarity >= 2 ? `0 4px 0 #12303a, 0 0 ${10 + r.rarity * 8}px ${rar.color}` : '';
    const tags: string[] = [];
    if (isNew) tags.push('<span class="tag">NEW!</span>');
    if (r.trophy) tags.push('<span class="tag">♛ TROPHY</span>');
    if (r.flawless) tags.push(`<span class="tag">FLAWLESS +${Math.round(100 * (TUNING.pull.flawless - 1))}%</span>`);
    else if (r.perfect) tags.push('<span class="tag">PERFECT</span>');
    if (r.pearls > 0) tags.push(`<span class="tag pearltag">+${r.pearls} Pearl${r.pearls > 1 ? 's' : ''} banked</span>`);
    d.innerHTML = `<img class="pt" data-sp="${sp.id}" alt="">${sp.junk ? '<div class="rar" style="color:#8a8478">Junk</div>' : `<div class="rar" style="color:${rar.color};-webkit-text-stroke:.6px #12303a">${rar.icon} ${rar.name}</div>`}
      <div class="nm">${sp.name}</div><div class="kg">${fmtKg(r.kg)}</div>
      <div class="val"><span class="coin" style="width:20px;height:20px;border-width:2px"></span>${fmt(r.value)}</div>
      <div class="tags">${tags.join('')}</div>`;
    const life = 1400 + r.rarity * 300;
    d.style.animationDuration = `${life}ms`;
    this.ui.appendChild(d);
    this.fillPortraits(d);
    setTimeout(() => d.remove(), life + 50);
  }

  flash(color: string, strength: number) {
    this.flashEl.style.background = color;
    this.flashEl.animate([{ opacity: strength }, { opacity: 0 }], { duration: 500, easing: 'ease-out' });
  }

  // ------------------------------------------------------------------ settings

  toggleSettings() {
    if (this.modal.classList.contains('show')) { this.modal.classList.remove('show'); return; }
    const s = this.g.save.settings;
    const st = this.g.meta.stats;
    this.modal.innerHTML = `<div class="box">
      <h2>Settings</h2>
      <label>Master volume <input type="range" min="0" max="1" step="0.05" data-k="master" value="${s.master}"></label>
      <label>Sound effects <input type="range" min="0" max="1" step="0.05" data-k="sfx" value="${s.sfx}"></label>
      <label>Music <input type="range" min="0" max="1" step="0.05" data-k="music" value="${s.music}"></label>
      <label>Screen shake <input type="range" min="0" max="1" step="0.05" data-k="shake" value="${s.shake}"></label>
      <label>Flashes <input type="range" min="0" max="1" step="0.05" data-k="flash" value="${s.flash}"></label>
      <label>Art style <select data-k="art">${ART_STYLES.map(a => `<option value="${a.id}" ${a.id === s.art ? 'selected' : ''}>${a.name}</option>`).join('')}</select></label>
      <label>UI size <select data-k="uiSize">${UI_SIZES.map(u => `<option value="${u.id}" ${u.id === s.uiSize ? 'selected' : ''}>${u.name}</option>`).join('')}</select></label>
      <label>Show tips (each one appears once, when it is needed) <input type="checkbox" data-k="tips" ${s.tips ? 'checked' : ''}></label>
      <div style="font-size:13px;opacity:.75;margin-top:8px">Played ${fmtTime(this.g.meta.totalTime)} · ${st.catches} catches · ${st.perfects} Perfect hooks · best streak ${st.bestStreak}</div>
      <div class="row"><button data-a="close">Resume</button><button data-a="export">Export save</button><button data-a="import">Import save</button><button data-a="tips">Replay tips</button><button class="danger" data-a="reset">Reset game</button></div>
      <textarea style="display:none"></textarea>
    </div>`;
    this.modal.classList.add('show');
    this.modal.onpointerdown = e => e.stopPropagation();
    this.modal.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select').forEach(inp => inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', () => {
      const k = inp.dataset.k as keyof typeof s;
      (s as unknown as Record<string, number | boolean | string>)[k] = inp.tagName === 'SELECT' ? inp.value : (inp as HTMLInputElement).type === 'checkbox' ? (inp as HTMLInputElement).checked : Number(inp.value);
      this.cb.settingsChanged();
    }));
    const ta = $<HTMLTextAreaElement>('textarea', this.modal);
    this.modal.querySelectorAll<HTMLButtonElement>('button').forEach(b => b.addEventListener('click', () => {
      this.cb.click();
      const a = b.dataset.a;
      if (a === 'close') this.toggleSettings();
      if (a === 'tips') { this.g.meta.tips = []; this.g.meta.tipLog = {}; this.g.save.settings.tips = true; this.toggleSettings(); this.toast('Tips will show again as things come up.'); }
      if (a === 'export') { ta.style.display = 'block'; ta.value = this.cb.exportSave(); ta.select(); }
      if (a === 'import') {
        if (ta.style.display !== 'block') { ta.style.display = 'block'; ta.value = ''; ta.placeholder = 'Paste a save here, then press Import again'; return; }
        if (this.cb.importSave(ta.value.trim())) this.toggleSettings(); else ta.value = 'That save could not be read.';
      }
      if (a === 'reset' && confirm('Reset everything, including the Fish Log and Pearls? This cannot be undone.')) { this.cb.reset(); this.toggleSettings(); }
    }));
  }

  isModalOpen() { return this.modal.classList.contains('show'); }

  setDev(text: string | null) {
    this.dev.classList.toggle('show', text !== null);
    if (text !== null) this.dev.textContent = text;
  }
}
