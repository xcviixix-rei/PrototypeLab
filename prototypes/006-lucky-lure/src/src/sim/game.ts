// Pure game simulation: the rod, traps, shadows, rolls, streak, economy, prestige. No rendering imports (GDD §13).
import { TUNING, type ShadowSize, SHADOW_SIZES } from '../data/tuning';
import { RARITIES, rarityWeights, RARE, EPIC, LEGENDARY, MYTHIC } from '../data/rarity';
import { SPECIES, SPECIES_BY_ID, type SpeciesDef, type ZoneId } from '../data/species';
import { ZONES, ZONE_BY_ID, TRAP_SPOTS, TRAP_ZONE } from '../data/zones';
import { UPGRADES, BAITS, RODS, TRAP_COSTS, SPECIALS, upgradeCost, strongLineMult, biteTimeMult, type ShopTab } from '../data/shop';
import { EVENTS, EVENT_TIMING, type EventDef } from '../data/events';
import { TREE, TREE_BY_ID, RESPEC_COST, parseReq } from '../data/tree';
import { FEAT_BY_ID } from '../data/feats';
import { Rng } from './rng';
import { ORDERS, type OrderKind, type OrderState } from '../data/orders';
import { type SaveState, type AquaFish, type TrapFish, newSave, newRun, newTrap, MARK, MARK_BITS, MARK_PEARLS } from './state';

/** Highest zone index whose content is built. Raised as later build phases land. */
export const CONTENT_MAX_ZONE = 4;

export type RodState = 'ready' | 'casting' | 'waiting' | 'bitehold' | 'bite' | 'landing' | 'reel' | 'reveal' | 'recover';
export type CatchSource = 'player' | 'trap' | 'net';

export interface CatchResult {
  speciesId: string;
  rarity: number;
  kg: number;
  trophy: boolean;
  mutation: string | null;
  value: number;
  perfect: boolean;
  /** Perfect hook and only gold pulls. */
  flawless?: boolean;
  newMarks: number;
  pearls: number;
  source: CatchSource;
}

export interface Rod {
  index: number;
  state: RodState;
  stateT: number;
  /** Bobber position (target while casting). */
  x: number; z: number;
  biteTimer: number;
  /** Bite timer at landing, for the countdown ring. */
  biteStart: number;
  landT: number;
  /** Quick reel: taps still needed, taps needed in all, last tap time, auto-reel timer. */
  reelLeft: number;
  reelTotal: number;
  reelTapT: number;
  reelAutoT: number;
  shadowId: number;
  /** Where the fish was hooked: taps there still reel while the bobber moves in. */
  hookX: number; hookZ: number;
  /** When the bite ring started breathing, and how many tight points have passed. */
  ringT: number; beats: number;
  /** Still on for a Flawless catch, and gold pulls so far. */
  clean: boolean; golds: number;
  rippleTimes: number[];
  rippleCount: number;
  pending: CatchResult | null;
  curseUntil: number;
  /** Bonus luck for this cast: upstream presentation, a lucky (glowing) shadow. */
  castLuck: number;
  lastLandT: number;
}

export type ShadowKind = 'fish' | 'salmon' | 'whale' | 'lantern' | 'deepmaw';

export interface Shadow {
  id: number;
  size: ShadowSize;
  kind: ShadowKind;
  x: number; z: number;
  heading: number;
  speed: number;
  rod: number;          // committed rod index, -1 if free
  fleeing: boolean;
  age: number;
  life: number;
  wanderT: number;
  /** Lucky shadow: +0.5 luck when hooked; visible only with Sharp Eye. */
  glow: boolean;
  laneZ: number;
}

export interface Reel {
  rod: number;
  /** 0..1: at 1 the fish is landed. */
  progress: number;
  /** Taps to win if the fish never pulled back. */
  taps: number;
  /** Share of the bar lost per second. */
  drag: number;
  /** Seconds the bar has been empty. */
  empty: number;
  nextSurge: number;
  surgeT: number;
  tapT: number;
  /** Abyss line tension carried over from the last fight (0..1). */
  tension: number;
  /** This is phase 1 of the Deepmaw fight. */
  boss: boolean;
}

/** An anglerfish's fake bobber light in the Deep Sea: clicking it costs half the streak. */
export interface Decoy { id: number; x: number; z: number; t0: number; until: number }

/** One target of the Deepmaw fight (phases 2 and 3): tap it `left` more times within `time` seconds. */
export interface BossRing { x: number; z: number; t0: number; time: number; taps: number; left: number; tapT: number; result: '' | 'perfect' | 'good' | 'miss' }

/** The three-phase Deepmaw fight (GDD §6.6). Phase 1 is a tug of war; 2 and 3 are targets to tap in time. */
export interface BossFight {
  rod: number;
  phase: 1 | 2 | 3;
  phaseT: number;
  rings: BossRing[];
  idx: number;
  pull: number;
  attempts: number;
  x: number; z: number;
}

export interface Gull { id: number; x: number; z: number; y: number; vx: number; t: number }
/** A floating crate drifting across the Pond or down the River (GDD §6.1b). */
export interface Flotsam { id: number; x: number; z: number; vx: number; t: number }
export interface Buff { id: string; until: number }

export type GameEvent =
  | { t: 'cast'; rod: number; x: number; z: number }
  | { t: 'land'; rod: number; x: number; z: number; upstream: boolean }
  | { t: 'tap'; x: number; z: number; effective: boolean; rod: number; count: number }
  | { t: 'bite'; rod: number }
  | { t: 'beat'; rod: number; left: number }
  | { t: 'fightTap'; rod: number; x: number; z: number; strong: boolean; gold: boolean }
  | { t: 'surge'; rod: number }
  | { t: 'hook'; rod: number; perfect: boolean; result: CatchResult }
  | { t: 'miss'; rod: number }
  | { t: 'reelStart'; rod: number; result: CatchResult }
  | { t: 'reelEnd'; rod: number; landed: boolean; result: CatchResult }
  | { t: 'catch'; rod: number; result: CatchResult; x: number; z: number }
  /** A hook off the gold: the streak ended at `lost` and restarts at `kept`, or was forgiven with `left` more to go. */
  | { t: 'slip'; rod: number; forgiven: boolean; lost: number; kept: number; left: number }
  /** `first`: the run had not been this far before. */
  | { t: 'streakTier'; tier: number; streak: number; first: boolean }
  | { t: 'reelTap'; rod: number; left: number; total: number; rarity: number; auto: boolean; gold: boolean }
  | { t: 'reveal'; feature: string }
  | { t: 'seen'; item: string }
  | { t: 'purchase'; item: string }
  | { t: 'eventStart'; def: EventDef }
  | { t: 'eventEnd'; def: EventDef }
  | { t: 'mark'; speciesId: string; marks: number; pearls: number }
  | { t: 'feat'; id: string; pearls: number }
  | { t: 'gull'; id: number; coins: number; buff: string | null; x: number; z: number; y: number }
  | { t: 'flotsam'; id: number; coins: number; buff: string | null; x: number; z: number }
  | { t: 'buff'; id: string; seconds: number }
  | { t: 'net'; x: number; z: number; r: number; count: number }
  | { t: 'curse'; rod: number; seconds: number }
  | { t: 'fever'; on: boolean }
  | { t: 'keepOffer'; result: CatchResult }
  | { t: 'kept'; fish: AquaFish; replaced: AquaFish | null }
  | { t: 'travel'; zone: ZoneId }
  | { t: 'sonar' }
  | { t: 'decoy'; id: number; x: number; z: number; hit: boolean }
  | { t: 'maw'; x: number; z: number; catchable: boolean }
  | { t: 'boss'; phase: 0 | 1 | 2 | 3 | 4; attempt: number }
  | { t: 'bossRing'; index: number; x: number; z: number; result: 'perfect' | 'good' | 'miss' }
  | { t: 'deepmaw'; result: CatchResult; x: number; z: number }
  | { t: 'order'; order: OrderState; done: boolean; pearl: boolean }
  | { t: 'prestige'; pearls: number }
  | { t: 'trapFish'; trap: number; rarity: number; count: number; capacity: number; chain: boolean }
  | { t: 'trapFull'; trap: number }
  | { t: 'trapHaul'; trap: number; fish: CatchResult[]; total: number; full: boolean; auto: boolean; travel: boolean }


export interface ShopEntry {
  id: string;
  tab: ShopTab;
  name: string;
  desc: string;
  cost: number;
  level?: number;
  max?: number;
  owned?: boolean;
  equipped?: boolean;
  affordable: boolean;
}

export interface PrestigePreview { banked: number; fromCoins: number; total: number }

const W = TUNING.world;

export class Game {
  save: SaveState;
  rods: Rod[] = [];
  shadows: Shadow[] = [];
  gulls: Gull[] = [];
  flotsam: Flotsam[] = [];
  buffs: Buff[] = [];
  /** Last 30 player catch values, for sizing order rewards. */
  recentCatchValues: number[] = [];
  reel: Reel | null = null;
  /** Perfect hooks in a row (GDD §4.7). Part of the run's save, so closing the game never costs it. */
  get streak() { return this.run.counters.streak ?? 0; }
  set streak(v: number) { this.run.counters.streak = v; }
  now = 0;
  event: { def: EventDef; endsAt: number } | null = null;
  events: GameEvent[] = [];
  /** Highest zone with built content; the economy sim raises it to measure later travel. */
  contentMaxZone = CONTENT_MAX_ZONE;
  /** Debug: force the rarity of the next roll. */
  forcedRarity = -1;
  netReadyAt = 0;
  feverUntil = -1;
  feverReadyAt = 0;
  keepOffer: { result: CatchResult; until: number } | null = null;
  decoys: Decoy[] = [];
  sonarReadyAt = 0;
  sonarUntil = -1;
  boss: BossFight | null = null;
  tension = 0;
  private lastReelEnd = -99;
  private nextDecoyAt = 8;
  private nextDecoyId = 1;
  private decoysDodged = 0;
  private nextMawAt = 40;

  private rngRoll: Rng;
  private rngWorld: Rng;
  private nextShadowId = 1;
  private nextGullId = 1;
  private nextGullAt = 10;
  private nextFlotsamId = 1;
  private nextFlotsamAt: number = TUNING.flotsam.firstAt;
  private income: { t: number; v: number }[] = [];
  private pendingCast: { x: number; z: number; until: number } | null = null;
  private fractionalCheckT = 0;
  private lastStreakTier = 0;
  private aquaAcc = 0;
  private aquaT = 0;
  private epicTimes: number[] = [];
  private curseWatch: { until: number; streak: number } | null = null;
  private fullHauls: number[] = [];
  private salmonCaught = 0;

  constructor(save?: SaveState) {
    this.save = save ?? newSave();
    this.rngRoll = new Rng(this.save.seed ^ 0x51ab ^ this.meta.prestiges * 977);
    this.rngWorld = new Rng(this.save.seed ^ 0x7e11 ^ this.meta.prestiges * 131);
    if (this.save.rng) { this.rngRoll.restore(this.save.rng.roll); this.rngWorld.restore(this.save.rng.world); }
    this.normaliseTraps();
    this.resetWorld();
  }

  /** Call right before writing the save. */
  stampSave() {
    this.save.savedAt = Date.now();
    this.save.rng = { roll: this.rngRoll.state(), world: this.rngWorld.state() };
  }

  private resetWorld() {
    this.rods = [];
    this.shadows = [];
    this.gulls = [];
    this.flotsam = [];
    this.buffs = [];
    this.recentCatchValues = [];
    this.reel = null;
    this.event = null;
    this.lastStreakTier = this.streakTier();
    this.keepOffer = null;
    this.feverUntil = -1;
    this.netReadyAt = 0;
    this.decoys = [];
    this.sonarReadyAt = 0;
    this.sonarUntil = -1;
    this.boss = null;
    this.tension = 0;
    this.syncRods();
    for (let i = 0; i < 40; i++) this.spawnShadows(true);
  }

  // ------------------------------------------------------------------ derived stats

  get run() { return this.save.run; }
  get meta() { return this.save.meta; }
  get zoneIndex() { return ZONE_BY_ID[this.run.zone].index; }

  lvl(id: string): number { return this.run.upgrades[id] ?? 0; }
  /** Owned rank of a Tide Tree skill (0 = not owned). */
  tree(id: string): number { return this.meta.tree[id] ?? 0; }
  /** A skill's total effect at the owned rank, from the table in data/tree.ts (`none` when not owned). */
  fx(id: string, none = 0): number {
    const r = this.tree(id);
    return r > 0 ? TREE_BY_ID[id].fx[r - 1] : none;
  }
  has(special: string) { return this.run.specials.includes(special); }
  mutationsOn() { return this.has('almanac') || this.tree('almanacmem') > 0; }
  buff(key: 'luck' | 'value' | 'bite'): number {
    let v = key === 'value' || key === 'bite' ? 1 : 0;
    for (const b of this.buffs) {
      const d = TUNING.buffs[b.id];
      if (key === 'luck' && d.luck) v += d.luck;
      if (key === 'value' && d.value) v *= d.value;
      if (key === 'bite' && d.bite) v *= d.bite;
    }
    return v;
  }
  feverOn() { return this.now < this.feverUntil; }

  bait() { return BAITS.find(b => b.id === this.run.bait) ?? BAITS[0]; }
  castRange() { return TUNING.cast.baseRange * (1 + 0.15 * this.lvl('longcast')) * (1 + this.fx('longarm')); }
  lureRadius() { return TUNING.lure.radius * (1 + 0.1 * this.lvl('wideripple')); }
  rippleCut() { return TUNING.lure.cutPerRipple + 0.05 * this.lvl('chum') + this.fx('quickwrist'); }
  cursed(rod?: Rod) { return !!rod && this.now < rod.curseUntil; }
  /** Seconds per breath of the bite ring. */
  pulseTime() { return TUNING.hook.pulse * (this.event?.def.pulse ?? 1); }
  /** Seconds either side of the tight point that count as Perfect. */
  perfectHalf() { const H = TUNING.hook; return (H.perfectHalf + H.perfectPerSharpHook * this.lvl('sharphook')) * (1 + this.fx('eagle')) * (this.event?.def.pulse ?? 1); }
  /** The bite ring `t` seconds in: 1 = wide open, 0 = tight on the bobber. */
  ringOpen(t: number, P = this.pulseTime()) { return (1 + Math.cos(2 * Math.PI * t / P)) / 2; }
  /** Seconds between `t` and the nearest tight point. */
  offBeat(t: number, P = this.pulseTime()) { return Math.abs((t % P) - P / 2); }
  /** Seconds per breath of the reel ring. */
  pullTime() { return TUNING.pull.pulse * (this.event?.def.pulse ?? 1); }
  /** Would a click on this hooked fish be a gold pull right now? */
  pullGold(rod: Rod) { return this.offBeat(this.now - rod.ringT, this.pullTime()) <= this.perfectHalf(); }
  /** The player's click on the reel ring: says if it was gold, and opens the ring again. */
  private pull(rod: Rod) {
    const gold = this.pullGold(rod);
    if (gold) rod.golds++; else rod.clean = false;
    rod.ringT = this.now;
    return gold;
  }
  /** Breaths left before the fish on this rod breaks free. */
  breathsLeft(rod: Rod) { return TUNING.hook.pulses - Math.floor((this.now - rod.ringT) / this.pulseTime()); }
  /** Taps the next fish takes on this rod. */
  reelTaps(rod: Rod, perfect: boolean) {
    const Q = TUNING.quickReel;
    return Math.max(0, Q.taps - this.lvl('reelstrength') - (perfect ? Q.perfectSkip : 0) + (this.cursed(rod) ? TUNING.mutations.cursed.extraTaps : 0) + (this.event?.def.taps ?? 0));
  }
  private doubleTap() { return this.rngWorld.chance(this.fx('steady')); }

  streakCap() { return TUNING.streak.baseCap + 0.25 * this.lvl('streakcap') + this.fx('hotstreak'); }
  streakMult() { return Math.min(1 + TUNING.streak.multPerPoint * Math.floor(this.streak), this.streakCap()); }

  /** Aquarium set bonuses (GDD §7.8). */
  aquaSets(): { zones: string[]; rarities: number } {
    const A = TUNING.aquarium;
    const zc: Record<string, number> = {}, rc: Record<number, number> = {};
    for (const f of this.run.aquarium) { zc[f.zone] = (zc[f.zone] ?? 0) + 1; rc[f.rarity] = (rc[f.rarity] ?? 0) + 1; }
    return {
      zones: Object.keys(zc).filter(z => zc[z] >= A.setSize),
      rarities: Object.values(rc).filter(n => n >= A.setSize).length,
    };
  }

  /** Finished Log pages (every non-junk species of a zone with all four marks): Collector keystone. */
  finishedPages(): number {
    let n = 0;
    for (const z of ZONES) {
      const list = SPECIES.filter(s => s.zone === z.id && !s.junk && !s.boss);
      if (list.length && list.every(s => ((this.meta.log[s.id]?.marks ?? 0) & 15) === 15)) n++;
    }
    return n;
  }

  /** Deep Sea darkness is on (a Bloom lifts it). */
  dark() { return this.zoneIndex === 3 && this.event?.def.special !== 'bloom'; }
  lanternRadius() { return TUNING.deep.lanternRadius * (1 + TUNING.deep.lanternPerLevel * this.lvl('lantern')) * (1 + this.fx('nighteyes')) * (this.event?.def.lanternMult ?? 1); }
  sonarOn() { return this.now < this.sonarUntil; }
  sonarReady() { return this.zoneIndex === 3 && this.now >= this.sonarReadyAt; }
  sonarCooldownLeft() { return Math.max(0, this.sonarReadyAt - this.now); }
  /** Can the player see this shadow? Glowing Lanternfish, the lantern's pool and a sonar ping all show them. */
  shadowVisible(s: Shadow): boolean {
    if (!this.dark() || s.kind === 'lantern' || s.kind === 'deepmaw' || this.sonarOn() || s.rod >= 0) return true;
    return Math.hypot(s.x - W.castOrigin.x, s.z - W.castOrigin.z) <= this.lanternRadius();
  }
  pingSonar(): boolean {
    if (!this.sonarReady()) return false;
    const D = TUNING.deep;
    this.sonarUntil = this.now + D.sonarSeconds;
    this.sonarReadyAt = this.now + D.sonarCooldown * (1 - this.fx('echo'));
    this.emit({ t: 'sonar' });
    return true;
  }
  /** The Deepmaw can be fought: Titan Line rod and the Leviathan Hook keystone. */
  mawCatchable() { return RODS[this.run.rodTier]?.id === 'titan' && !!this.meta.tree.leviathan; }

  luck(size: ShadowSize) {
    return (this.meta.endless ? TUNING.endless.luck : 0) + TUNING.shadow.luckBonus[size] + this.bait().luck + 0.03 * this.lvl('luckycharm') + this.fx('lucky') +
      this.buff('luck') + TUNING.aquarium.raritySetLuck * this.aquaSets().rarities +
      (this.tree('collector') ? 0.1 * this.finishedPages() : 0) + (this.event?.def.luck ?? 0);
  }

  /** Catch value multiplier. Trap fish take the rod's gear to the power `traps.rodGear` (GDD §4.8). */
  valueMult(trap = false) {
    const aqua = this.aquaSets().zones.includes(this.run.zone) ? 1 + TUNING.aquarium.zoneSetBonus : 1;
    return strongLineMult(this.lvl('strongline')) * Math.pow(RODS[this.run.rodTier].mult, trap ? TUNING.traps.rodGear : 1) * (1 + this.fx('haggler')) * (1 + this.fx('tidemastery')) *
      this.buff('value') * aqua * (this.meta.endless ? TUNING.endless.valueMult : 1) * (this.event?.def.valueMult ?? 1);
  }

  incomePerSecond(): number {
    const cutoff = this.now - 30;
    let sum = 0;
    for (const e of this.income) if (e.t >= cutoff) sum += e.v;
    const span = Math.min(30, Math.max(5, this.run.runTime));
    return sum / span + this.aquaPerSecond();
  }

  aquaPerSecond() {
    if (!this.has('aquarium')) return 0;
    let s = 0;
    for (const f of this.run.aquarium) s += f.value;
    return s * TUNING.aquarium.perSecond * (1 + this.fx('glasspolish'));
  }
  aquaSlots() { return TUNING.aquarium.slots + this.fx('tank'); }

  // ------------------------------------------------------------------ main step

  step(dt: number) {
    this.now += dt;
    this.run.runTime += dt;
    this.meta.totalTime += dt;

    this.updateEvent();
    this.updateShadows(dt);
    this.updateTraps(dt);
    if (this.boss) this.updateBoss(dt);
    else for (const rod of this.rods) this.updateRod(rod, dt);
    if (this.reel) this.updateReel(dt);
    this.updateDecoys();
    this.updateMaw();
    this.updateFever();
    this.updateGulls(dt);
    this.updateFlotsam(dt);
    this.updateAquarium(dt);
    this.updateReveals();
    this.updateOrder();

    this.buffs = this.buffs.filter(b => b.until > this.now);
    if (this.keepOffer && this.now > this.keepOffer.until) this.keepOffer = null;
    if (this.curseWatch && this.now >= this.curseWatch.until) {
      if (this.streak > this.curseWatch.streak) this.feat('cursed');
      this.curseWatch = null;
    }
    if (this.pendingCast && this.now > this.pendingCast.until) this.pendingCast = null;
    if (this.income.length > 400) this.income = this.income.filter(e => e.t >= this.now - 30);
  }

  private emit(e: GameEvent) { this.events.push(e); }
  drainEvents(): GameEvent[] { const e = this.events; this.events = []; return e; }

  // ------------------------------------------------------------------ rods

  /** The one rod (v1.7: extra rods were replaced by traps). */
  syncRods() {
    if (this.rods.length === 0) {
      this.rods.push({
        index: 0, state: 'ready', stateT: 0, x: 0, z: -3, biteTimer: 0, biteStart: 1, reelLeft: 0, reelTotal: 0, reelTapT: -1, reelAutoT: 0, landT: 0,
        shadowId: -1, hookX: 0, hookZ: 0, ringT: 0, beats: 0, clean: false, golds: 0, rippleTimes: [], rippleCount: 0, pending: null,
        curseUntil: 0, castLuck: 0, lastLandT: -99,
      });
    }
    this.rods.length = 1;
  }

  private setState(rod: Rod, s: RodState) { rod.state = s; rod.stateT = 0; }

  private updateRod(rod: Rod, dt: number) {
    rod.stateT += dt;
    switch (rod.state) {
      case 'ready':
        if (this.pendingCast) {
          const p = this.pendingCast;
          this.pendingCast = null;
          this.castRod(rod, p.x, p.z);
        }
        break;
      case 'casting':
        if (rod.stateT >= TUNING.cast.flightTime) this.land(rod);
        break;
      case 'waiting': {
        const curse = this.cursed(rod) ? TUNING.mutations.cursed.biteSlow : 1;
        rod.biteTimer -= dt / curse;
        if (this.zoneIndex === 1) rod.x = Math.min(W.waterMaxX - 0.6, rod.x + TUNING.river.drift * dt);
        const sh = this.shadowById(rod.shadowId);
        if (sh) this.steerTo(sh, rod.x, rod.z, dt, 1.4);
        const minBite = this.feverOn() ? 0.2 : TUNING.lure.minBiteAfterLand;
        if ((rod.biteTimer <= 0 || this.feverOn()) && this.now - rod.landT >= minBite) {
          if (this.reel) { this.setState(rod, 'bitehold'); }
          else this.startBite(rod);
        }
        break;
      }
      case 'bitehold':
        if (!this.reel) this.startBite(rod);
        break;
      case 'bite': {
        // The ring holds its breath while the player fights another fish.
        if (this.reel) { rod.ringT += dt; break; }
        const t = this.now - rod.ringT, P = this.pulseTime();
        if (t >= P * TUNING.hook.pulses) { this.missRod(rod); break; }
        if (t >= P * (rod.beats + 0.5)) { rod.beats++; this.emit({ t: 'beat', rod: rod.index, left: TUNING.hook.pulses - rod.beats }); }
        break;
      }
      case 'landing': {
        rod.reelAutoT -= dt;
        if (rod.reelAutoT <= 0) this.reelTap(rod, true);
        break;
      }
      case 'reveal':
      case 'recover':
        if (rod.stateT >= TUNING.reveal.returnDelay) this.setState(rod, 'ready');
        break;
    }
  }

  private startBite(rod: Rod) {
    this.setState(rod, 'bite');
    this.emit({ t: 'bite', rod: rod.index });
    rod.ringT = this.now;
    rod.beats = 0;
    if (this.feverOn()) this.hook(rod, true);
  }

  private castRod(rod: Rod, x: number, z: number) {
    const o = W.castOrigin;
    let dx = x - o.x, dz = z - o.z;
    const d = Math.hypot(dx, dz);
    const r = this.castRange();
    if (d > r) { dx *= r / d; dz *= r / d; }
    rod.x = clamp(o.x + dx, W.waterMinX + 0.5, W.waterMaxX - 0.5);
    rod.z = clamp(o.z + dz, W.waterMinZ + 0.5, W.waterMaxZ - 0.5);
    rod.shadowId = -1;
    rod.pending = null;
    rod.rippleCount = 0;
    rod.rippleTimes.length = 0;
    rod.castLuck = 0;
    this.run.firstCast = true;
    this.setState(rod, 'casting');
    this.emit({ t: 'cast', rod: rod.index, x: rod.x, z: rod.z });
  }

  private land(rod: Rod) {
    this.setState(rod, 'waiting');
    rod.landT = this.now;
    const river = this.zoneIndex === 1;
    const R = TUNING.river;
    // Commit the nearest free shadow. In the River, a shadow downstream in the bobber's lane also
    // counts: the current will carry the bobber to it ("natural presentation").
    let best: Shadow | null = null, bestD: number = TUNING.cast.commitRadius;
    let upstream = false;
    for (const s of this.shadows) {
      if (s.rod >= 0 || s.fleeing) continue;
      if (s.kind === 'deepmaw') {
        // The Deepmaw takes only the player's bait, and only once they are ready for it.
        if (!this.mawCatchable() || Math.hypot(s.x - rod.x, s.z - rod.z) > TUNING.cast.commitRadius * 2) continue;
        best = s; upstream = false; break;
      }
      const d = Math.hypot(s.x - rod.x, s.z - rod.z);
      const lane = river && s.x > rod.x && s.x - rod.x < 5 && Math.abs(s.z - rod.z) < R.laneHalf;
      if (lane && (!upstream || d < bestD + 3)) { best = s; bestD = d; upstream = true; continue; }
      if (!upstream && d < bestD) { bestD = d; best = s; }
    }
    if (!best) {
      const a = this.rngWorld.range(0, Math.PI * 2);
      best = this.makeShadow('S', rod.x + Math.cos(a) * 3.2, rod.z + Math.sin(a) * 3.2);
      best.age = 0;
    }
    best.rod = rod.index;
    rod.shadowId = best.id;
    const ev = this.event?.def.biteMult ?? 1;
    rod.biteTimer = TUNING.shadow.biteTime[best.size] * this.bait().biteMult * ev * this.buff('bite') * (upstream ? R.upstreamBite : 1) * biteTimeMult(this.lvl('bitetime'));
    rod.biteStart = rod.biteTimer;
    rod.castLuck = (upstream ? R.upstreamLuck : 0) + (best.glow ? 0.5 : 0);
    this.emit({ t: 'land', rod: rod.index, x: rod.x, z: rod.z, upstream });
  }

  /** Nobody hooked the bite in time: the fish breaks free. It costs the fish, not the streak. */
  private missRod(rod: Rod) {
    this.meta.stats.misses++;
    this.run.counters.noMiss = 0;
    this.run.counters.perfectRow = 0;
    this.releaseShadow(rod, true);
    this.setState(rod, 'recover');
    this.emit({ t: 'miss', rod: rod.index });
  }

  /** The player's click on a biting bobber: always hooks; Perfect at the tight point. */
  private tryHook(rod: Rod) {
    const t = this.now - rod.ringT;
    if (t < TUNING.hook.grace) return;
    this.hook(rod, this.offBeat(t) <= this.perfectHalf());
  }

  // ------------------------------------------------------------------ traps (GDD §4.8)

  trapCapacity() { return TUNING.traps.capacity + this.lvl('biggerpots') + this.fx('trained'); }
  /** Seconds between fish in a soaking trap. */
  trapCatchTime() {
    const T = TUNING.traps;
    return T.catchTime * Math.pow(T.soakMult, this.lvl('soaktime')) / ((1 + T.knot * this.tree('earlyhire')) * (1 + T.quiet * this.tree('nightshift')));
  }
  /** Luck added to every trap roll, on top of the player's luck. */
  trapLuck() { const T = TUNING.traps; return T.luck + T.scentedLuck * this.lvl('scentedpots') + this.fx('luckyhats'); }
  /** The owned trap whose spot is under a world point, or -1. */
  trapAt(x: number, z: number): number {
    for (let i = 0; i < this.run.traps.length; i++) {
      const s = TRAP_SPOTS[i];
      if (Math.hypot(s.x - x, s.z - z) <= 1.5) return i;
    }
    return -1;
  }
  /** Traps with fish in them, and traps that are full. */
  trapsWithFish(): number { return this.run.traps.filter(t => t.fish.length > 0 && (t.phase === 'soaking' || t.phase === 'full')).length; }
  trapsFull(): number { return this.run.traps.filter(t => t.phase === 'full').length; }
  /** Which fish inside a trap would be new to the Fish Log (a new species or mark) when it is sold. */
  trapNewFlags(i: number): boolean[] {
    const t = this.run.traps[i];
    if (!t) return [];
    const seen: Record<string, number> = {};
    return t.fish.map(f => {
      const had = (this.meta.log[f.speciesId]?.marks ?? 0) | (seen[f.speciesId] ?? 0);
      seen[f.speciesId] = had | f.newMarks;
      return (f.newMarks & ~had) !== 0;
    });
  }
  trapWorth(t: { fish: TrapFish[] }): number { return t.fish.reduce((a, f) => a + f.value, 0); }

  private normaliseTraps() {
    for (const t of this.run.traps) {
      // Old saves may hold 'empty' / 'setting' traps (before v1.19): they simply soak.
      if (t.phase === 'hauling') t.fish = [];
      if (t.phase !== 'full') t.phase = 'soaking';
      t.t = 0; t.fillT = 0;
    }
  }

  /** Rolls one fish for a trap: like a catch in this zone (S or M only), with trap luck, no streak, no hook bonus. */
  private rollTrapFish(): TrapFish {
    const sw = this.targetCount('S'), mw = this.targetCount('M');
    const size: ShadowSize = this.rngRoll.chance(mw / (sw + mw)) ? 'M' : 'S';
    const r = this.roll(size, false, { luck: this.trapLuck(), source: 'trap' });
    return { speciesId: r.speciesId, rarity: r.rarity, kg: r.kg, mutation: r.mutation, value: r.value, newMarks: r.newMarks, pearls: r.pearls };
  }

  private addTrapFish(i: number, chain = false) {
    const t = this.run.traps[i];
    const f = this.rollTrapFish();
    t.fish.push(f);
    const cap = this.trapCapacity();
    this.emit({ t: 'trapFish', trap: i, rarity: f.rarity, count: t.fish.length, capacity: cap, chain });
    if (t.fish.length >= cap) { t.phase = 'full'; t.t = 0; t.fillT = 0; this.emit({ t: 'trapFull', trap: i }); }
  }

  private updateTraps(dt: number) {
    const catchT = this.trapCatchTime();
    const clockwork = this.tree('drone') > 0;
    for (let i = 0; i < this.run.traps.length; i++) {
      const t = this.run.traps[i];
      t.t += dt;
      switch (t.phase) {
        case 'soaking':
          t.fillT += dt;
          while (t.fillT >= catchT && t.phase === 'soaking') { t.fillT -= catchT; this.addTrapFish(i); }
          break;
        case 'full':
          if (clockwork) this.haulTrap(i, { auto: true });
          break;
        case 'hauling':
          if (t.t >= t.haulT) { t.t = 0; t.fillT = 0; t.phase = 'soaking'; }
          break;
      }
    }
  }

  /** Click on a trap spot: hauls a trap with fish in it (traps catch on their own). Returns true when the click was used. */
  trapClick(i: number): boolean {
    if (this.reel || this.boss) return false;
    const t = this.run.traps[i];
    if (!t) return false;
    if (t.phase === 'hauling') return true;
    if (t.fish.length > 0) return this.haulTrap(i, { manual: true });
    return false;
  }

  /** The Winch: haul every trap that has fish. */
  haulAll(): number {
    if (!this.has('winch') || this.reel || this.boss) return 0;
    let n = 0;
    for (let i = 0; i < this.run.traps.length; i++) if (this.haulTrap(i, {})) n++;
    return n;
  }

  /** Pays out a trap: its fish are credited at once (best last in the event), a full trap pays the Full Pot bonus. */
  private haulTrap(i: number, o: { manual?: boolean; auto?: boolean; travel?: boolean }): boolean {
    const t = this.run.traps[i];
    if (!t || !t.fish.length || (t.phase !== 'soaking' && t.phase !== 'full')) return false;
    const full = t.phase === 'full';
    const bonus = full && !o.travel ? 1 + TUNING.traps.fullBonus : 1;
    const fish: CatchResult[] = t.fish
      .map(f => ({ ...f, value: Math.max(1, Math.round(f.value * bonus)), trophy: false, perfect: false, source: 'trap' as const }))
      .sort((a, b) => a.value - b.value);
    let total = 0;
    for (const f of fish) { this.credit(f); total += f.value; }
    t.fish = [];
    t.fillT = 0;
    t.t = 0;
    if (o.travel) { t.phase = 'soaking'; t.haulT = 0; }
    else { t.phase = 'hauling'; t.haulT = fish.length * TUNING.traps.popGap + TUNING.traps.haulTail; }
    this.emit({ t: 'trapHaul', trap: i, fish, total, full, auto: !!o.auto, travel: !!o.travel });
    if (full && o.manual) {
      const W5 = TUNING.traps.fullHouseWindow;
      this.fullHauls = this.fullHauls.filter(x => x > this.now - W5);
      this.fullHauls.push(this.now);
      if (this.fullHauls.length >= TUNING.traps.fullHouse) this.feat('allrods');
    }
    return true;
  }

  // ------------------------------------------------------------------ input

  private playerRods() { return this.rods; }

  /** Pointer down on the water plane at world (x, z). */
  pointerDown(x: number, z: number) {
    if (this.reel) { this.fightTap(); return; }
    if (this.boss) { this.bossClick(x, z); return; }

    const lr = this.lureRadius();
    // 1. Reel taps on a hooked fish: near its bobber, or still where it was hooked.
    //    A biting bobber wins when it is closer to the click.
    const landing = this.landingNear(x, z, lr * 1.2);
    let biting: Rod | null = null;
    let bestD = landing ? Math.hypot(landing.x - x, landing.z - z) : lr;
    for (const r of this.playerRods()) {
      if (r.state !== 'bite') continue;
      const d = Math.hypot(r.x - x, r.z - z);
      if (d <= Math.min(bestD, lr)) { bestD = d; biting = r; }
    }
    if (biting) { this.tryHook(biting); return; }
    if (landing) { this.reelTap(landing); return; }

    // 1b. Anglerfish lights look like a bite. Touching one costs streak.
    const dec = this.decoys.find(d => Math.hypot(d.x - x, d.z - z) <= TUNING.deep.decoyHit);
    if (dec) {
      this.decoys = this.decoys.filter(d => d !== dec);
      this.streak = Math.floor(this.streak * TUNING.streak.decoyKeeps);
      this.lastStreakTier = this.streakTier();
      this.meta.stats.misses++;
      this.run.counters.noMiss = 0;
      this.decoysDodged = 0;
      this.emit({ t: 'decoy', id: dec.id, x: dec.x, z: dec.z, hit: true });
      this.emit({ t: 'miss', rod: -1 });
      return;
    }

    // 2. Ripples near waiting bobbers.
    let rippled = false;
    for (const r of this.rods) {
      if (r.state !== 'waiting' && r.state !== 'casting') continue;
      if (Math.hypot(r.x - x, r.z - z) > lr) continue;
      rippled = true;
      if (r.state === 'waiting') this.ripple(r, x, z);
    }
    if (rippled) return;

    // 2b. A trap spot: open a trap with fish in it (GDD §4.8).
    const spot = this.trapAt(x, z);
    if (spot >= 0 && this.trapClick(spot)) return;

    // 3. Cast with a ready rod.
    const rod = this.rods.find(r => r.state === 'ready');
    if (rod) { this.castRod(rod, x, z); return; }

    // 4. Nothing to cast: a tap anywhere helps reel.
    const any = this.landingNear(x, z, Infinity);
    if (any) { this.reelTap(any); return; }

    // 5. Buffer the cast for a rod that is about to be ready.
    const soon = this.rods.some(r => (r.state === 'reveal' || r.state === 'recover') && r.stateT >= TUNING.reveal.returnDelay - TUNING.cast.inputBuffer);
    if (soon) this.pendingCast = { x, z, until: this.now + TUNING.cast.inputBuffer };
    this.emit({ t: 'tap', x, z, effective: false, rod: -1, count: 0 });
  }

  private landingNear(x: number, z: number, max: number): Rod | null {
    let best: Rod | null = null, bestD = max;
    for (const r of this.playerRods()) {
      if (r.state !== 'landing') continue;
      const d = Math.min(Math.hypot(r.x - x, r.z - z), Math.hypot(r.hookX - x, r.hookZ - z));
      if (d <= bestD) { bestD = d; best = r; }
    }
    return best;
  }

  /** Space: hooks the biting bobber whose ring is tightest, or else pulls the hooked fish whose ring is. */
  reelNearest() {
    if (this.reel) { this.fightTap(); return; }
    if (this.boss) { this.bossTap(); return; }
    const biting = this.playerRods().filter(r => r.state === 'bite').sort((a, b) => this.offBeat(this.now - a.ringT) - this.offBeat(this.now - b.ringT))[0];
    if (biting) { this.tryHook(biting); return; }
    const off = (r: Rod) => this.offBeat(this.now - r.ringT, this.pullTime());
    const landing = this.playerRods().filter(r => r.state === 'landing').sort((a, b) => off(a) - off(b))[0];
    if (landing) this.reelTap(landing);
  }

  private ripple(rod: Rod, x: number, z: number, auto = false) {
    const minGap = 1 / TUNING.lure.maxPerSecond;
    const last = rod.rippleTimes[rod.rippleTimes.length - 1] ?? -1;
    const effective = this.now - last >= minGap - 1e-6;
    if (effective) {
      rod.biteTimer -= this.rippleCut();
      rod.rippleTimes.push(this.now);
      if (rod.rippleTimes.length > 8) rod.rippleTimes.shift();
      rod.rippleCount++;
    }
    if (!auto || effective) this.emit({ t: 'tap', x, z, effective, rod: auto ? -2 - rod.index : rod.index, count: rod.rippleCount });
  }

  private hook(rod: Rod, perfect: boolean) {
    const sh = this.shadowById(rod.shadowId);
    const size: ShadowSize = sh?.size ?? 'S';
    if (sh?.kind === 'deepmaw') { this.startBoss(rod, sh); return; }
    {
      if (perfect) this.meta.stats.perfects++; else this.meta.stats.goods++;
      const c = this.run.counters;
      c.perfectRow = perfect ? (c.perfectRow ?? 0) + 1 : 0;
      if (perfect) this.orderProgress('perfect', 1);
      if (c.perfectRow >= 10) this.feat('perfect10');
      if (c.perfectRow >= 25) this.feat('perfect25');
      if (perfect) this.addStreak(TUNING.streak.perPerfect + (sh?.kind === 'salmon' ? TUNING.streak.salmonBonus : 0));
      else this.slip(rod.index);
      const o = this.run.order;
      if (o?.kind === 'row') { if (perfect) this.orderProgress('row', 1); else o.progress = 0; }
      // Chain Reaction: a Perfect drops one extra fish into every soaking trap with room.
      if (perfect && this.tree('chain')) {
        this.run.traps.forEach((t, i) => { if (t.phase === 'soaking' && t.fish.length < this.trapCapacity()) this.addTrapFish(i, true); });
      }
    }

    const result = this.roll(size, perfect, { luck: rod.castLuck, source: 'player', kind: sh?.kind ?? 'fish' });
    rod.pending = result;
    rod.hookX = rod.x;
    rod.hookZ = rod.z;
    rod.ringT = this.now;
    rod.clean = perfect;
    rod.golds = 0;
    this.emit({ t: 'hook', rod: rod.index, perfect, result });

    const sp = SPECIES_BY_ID[result.speciesId];
    // Abyss pressure: every Rare+ fights.
    const fights = RARITIES[result.rarity].reel || (this.zoneIndex === 4 && result.rarity >= RARE);
    if (fights && !sp.junk) {
      this.setState(rod, 'reel');
      {
        const A = TUNING.abyss;
        // Line tension memory: fights too close together start where the last one left off.
        if (this.zoneIndex === 4) this.tension = this.now - this.lastReelEnd < A.tensionGap ? Math.min(A.tensionMax, this.tension + A.tensionStep * (1 - A.tensionStepCut * this.lvl('pressurereel')) * (1 - this.fx('calmnerves'))) : 0;
        else this.tension = 0;
        const R = TUNING.reel;
        this.reel = this.newFight(rod.index, R.taps[result.rarity], R.drag[result.rarity], perfect ? R.perfectStart : R.start, this.tension, false);
      }
      this.emit({ t: 'reelStart', rod: rod.index, result });
    } else if (!this.feverOn()) {
      const Q = TUNING.quickReel;
      const taps = this.reelTaps(rod, perfect);
      if (taps > 0) {
        rod.reelLeft = rod.reelTotal = taps;
        rod.reelTapT = -1;
        rod.reelAutoT = Q.autoEvery;
        this.setState(rod, 'landing');
        this.emit({ t: 'reelTap', rod: rod.index, left: taps, total: taps, rarity: result.rarity, auto: false, gold: false });
      } else this.land_catch(rod, result);
    } else {
      this.land_catch(rod, result);
    }
    // Double Hook: a Perfect sometimes brings up a second fish.
    if (perfect && this.tree('doublehook') && this.rngWorld.chance(this.fx('doublehook')) && !sp.junk) {
      const extra = this.roll(size, false, { luck: rod.castLuck, source: 'player', kind: 'fish' });
      if (!RARITIES[extra.rarity].reel) {
        this.credit(extra);
        this.emit({ t: 'catch', rod: rod.index, result: extra, x: rod.x + 0.5, z: rod.z + 0.3 });
      }
    }
  }

  /** One quick-reel tap on a landing rod: pulls the bobber toward the dock; the last one lands the fish. */
  private reelTap(rod: Rod, auto = false) {
    const Q = TUNING.quickReel;
    if (!auto && this.now - rod.reelTapT < 1 / Q.maxPerSecond - 1e-6) return;
    rod.reelTapT = this.now;
    rod.reelAutoT = Q.autoEvery;
    const gold = !auto && this.pull(rod);
    const power = (gold ? TUNING.pull.gold : 1) * (!auto && rod.reelLeft > 1 && this.doubleTap() ? 2 : 1);
    rod.reelLeft = Math.max(0, rod.reelLeft - power);
    const o = W.castOrigin;
    const k = Q.pull * (1 - rod.reelLeft / rod.reelTotal);
    rod.x = rod.hookX + (o.x - rod.hookX) * k;
    rod.z = rod.hookZ + (o.z - rod.hookZ) * k;
    const result = rod.pending!;
    this.emit({ t: 'reelTap', rod: rod.index, left: rod.reelLeft, total: rod.reelTotal, rarity: result.rarity, auto, gold });
    if (rod.reelLeft <= 0) this.land_catch(rod, result);
    // Tandem Reel: the player's tap pulls every other hooked line too.
    if (!auto && this.tree('noflinch')) for (const r of this.playerRods()) if (r !== rod && r.state === 'landing') this.reelTap(r, true);
  }

  private land_catch(rod: Rod, result: CatchResult) {
    if (rod.clean && rod.golds > 0) {
      result.flawless = true;
      result.value = Math.round(result.value * TUNING.pull.flawless);
    }
    this.credit(result);
    if (rod.state === 'reel') this.emit({ t: 'reelEnd', rod: rod.index, landed: true, result });
    this.emit({ t: 'catch', rod: rod.index, result, x: rod.x, z: rod.z });
    this.removeShadow(rod.shadowId);
    rod.shadowId = -1;
    rod.pending = null;
    rod.lastLandT = this.now;
    this.setState(rod, 'reveal');
    if (result.mutation === 'cursed' && !this.tree('cursedaffinity')) {
      const secs = TUNING.mutations.cursed.seconds;
      rod.curseUntil = this.now + secs;
      this.emit({ t: 'curse', rod: rod.index, seconds: secs });
      this.curseWatch = { until: this.now + secs, streak: this.streak };
    } else if (result.mutation === 'cursed') this.feat('cursed');
    // Aquarium: offer to keep Rare+ catches.
    if (result.source === 'player' && this.has('aquarium') && result.rarity >= RARE && !SPECIES_BY_ID[result.speciesId].junk) {
      const min = this.run.aquarium.length >= this.aquaSlots() ? Math.min(...this.run.aquarium.map(f => f.value)) : 0;
      if (result.value > min) {
        this.keepOffer = { result, until: this.now + TUNING.aquarium.offerSeconds };
        this.emit({ t: 'keepOffer', result });
      }
    }
  }

  // ------------------------------------------------------------------ reel fight

  private newFight(rod: number, taps: number, drag: number, start: number, tension: number, boss: boolean): Reel {
    return { rod, progress: start, taps, drag, empty: 0, nextSurge: TUNING.reel.surgeEvery[0], surgeT: 0, tapT: -1, tension, boss };
  }

  /** One pull on the line in a big-fish fight. */
  private fightTap() {
    const r = this.reel!;
    if (this.now - r.tapT < 1 / TUNING.reel.maxPerSecond - 1e-6) return;
    r.tapT = this.now;
    const rod = this.rods[r.rod];
    const strong = this.doubleTap(), gold = this.pull(rod);
    r.progress += (gold ? TUNING.pull.gold : 1) * (strong ? 2 : 1) * (1 + this.fx('irongrip')) / r.taps;
    this.emit({ t: 'fightTap', rod: r.rod, x: rod.x, z: rod.z, strong, gold });
  }

  private updateReel(dt: number) {
    const r = this.reel!;
    const T = TUNING.reel;
    const rod = this.rods[r.rod];
    const won = r.progress >= 1;
    if (!won) {
      const hard = 1 + r.tension * T.tensionPull;
      r.progress -= r.drag * hard * dt;
      r.surgeT = Math.max(0, r.surgeT - dt);
      r.nextSurge -= dt;
      if (r.nextSurge <= 0) {
        r.nextSurge = this.rngWorld.range(T.surgeEvery[0], T.surgeEvery[1]);
        r.progress -= T.surge * hard;
        r.surgeT = 0.3;
        this.emit({ t: 'surge', rod: r.rod });
      }
      r.empty = r.progress <= 0 ? r.empty + dt : 0;
      r.progress = Math.max(0, r.progress);
    }
    const lost = r.empty >= T.escapeAfter;

    if (r.boss) {
      if (won) { this.reel = null; this.bossPhase(2); }
      else if (lost) { this.reel = null; this.bossFail(); }
      return;
    }
    const result = rod.pending!;
    if (won) {
      this.reel = null;
      this.lastReelEnd = this.now;
      if (r.tension >= TUNING.abyss.tensionMax) this.feat('tension');
      const c = this.run.counters;
      c.reelRow = (c.reelRow ?? 0) + 1;
      if (c.reelRow >= 5) this.feat('reel5');
      this.land_catch(rod, result);
    } else if (lost) {
      this.reel = null;
      this.lastReelEnd = this.now;
      this.meta.stats.snaps++;
      this.run.counters.reelRow = 0;
      this.run.counters.noMiss = 0;
      this.emit({ t: 'reelEnd', rod: rod.index, landed: false, result });
      this.releaseShadow(rod, true);
      rod.pending = null;
      this.setState(rod, 'recover');
    }
  }

  // ------------------------------------------------------------------ the roll

  roll(size: ShadowSize, perfect: boolean, o: { luck?: number; source?: CatchSource; kind?: ShadowKind } = {}): CatchResult {
    const rng = this.rngRoll;
    const zone = this.run.zone;
    const source = o.source ?? 'player';
    const trap = source === 'trap';

    // Junk replaces some small catches in shallow zones; special shadows force their species.
    let sp: SpeciesDef;
    const junkPool = SPECIES.filter(s => s.junk && s.weight > 0 && ZONE_BY_ID[s.zone].index <= this.zoneIndex);
    if (o.kind === 'whale') sp = SPECIES_BY_ID.barnacle;
    else if (o.kind === 'salmon') sp = SPECIES_BY_ID.salmon;
    else if (o.kind === 'lantern') sp = SPECIES_BY_ID.lanternfish;
    else if (size === 'S' && this.zoneIndex <= 2 && junkPool.length && rng.chance(TUNING.junkChanceS)) {
      sp = junkPool[rng.weighted(junkPool.map(s => s.weight))];
    } else {
      let pool = SPECIES.filter(s => !s.junk && s.zone === zone && s.shadow === size);
      if (!pool.length) pool = SPECIES.filter(s => !s.junk && s.zone === zone && s.shadow === 'S');
      sp = pool[rng.weighted(pool.map(s => s.weight))];
    }

    // Rarity
    let rarity = 0;
    if (!sp.junk) {
      const w = rarityWeights(Math.max(0, this.luck(size) + (o.luck ?? 0)));
      const rm = this.bait().rareMult ?? 1;
      for (let i = RARE; i < w.length; i++) w[i] *= rm;
      rarity = rng.weighted(w);
      if (perfect) {
        rarity = Math.max(rarity, rng.weighted(w));
        if (this.tree('secondopinion')) rarity = Math.max(rarity, rng.weighted(w));
      }
      if (this.forcedRarity >= 0 && source === 'player') { rarity = this.forcedRarity; this.forcedRarity = -1; }
      // Pity: never go too long without a Rare.
      if (rarity < RARE && this.run.catchesSinceRare >= this.fx('patience', TUNING.pity.rareAfter) && source === 'player') rarity = RARE;
    }

    // Mutations (GDD §5.4).
    let mutation: string | null = null;
    if (!sp.junk && this.mutationsOn()) {
      const M = TUNING.mutations;
      const golden = M.golden.chance * (this.event?.def.goldenMult ?? 1) * this.fx('goldentouch', 1);
      const odd = 1 + this.fx('strangewaters');
      const roll = rng.next();
      let acc = 0;
      for (const [id, ch] of [['cursed', M.cursed.chance * odd], ['giant', M.giant.chance * odd], ['albino', M.albino.chance * odd], ['golden', golden]] as [string, number][]) {
        acc += ch;
        if (roll < acc) { mutation = id; break; }
      }
    }

    let kg = sp.avgKg * Math.exp(TUNING.size.sigma * rng.normal()) * (1 + this.fx('heavyweights'));
    if (mutation === 'giant') kg *= TUNING.mutations.giant.size;
    const ratio = kg / sp.avgKg;
    const trophy = !sp.junk && !trap && ratio >= TUNING.size.trophyAt;

    let value: number;
    const streak = trap || source === 'net' ? 1 : TUNING.playerValue * this.streakMult();
    const vm = this.valueMult(trap) * (trap ? TUNING.traps.value[this.zoneIndex] * (1 + this.fx('overtime')) : 1);
    // A chest pays seconds of income; trap value must not multiply it again (it made Sea traps swing wildly).
    if (sp.id === 'chest') value = Math.max(100, this.incomePerSecond() * 300);
    else if (sp.id === 'barnacle') value = Math.max(1000, this.incomePerSecond() * 60);
    else if (sp.junk) value = sp.base * vm * this.fx('pawnshop', 1);
    else {
      value = sp.base * RARITIES[rarity].mult * Math.pow(ratio, TUNING.size.valueExp) * streak * vm;
      if (perfect) value *= 1 + this.fx('showtime');
      if (rarity >= RARE) value *= 1 + this.fx('gourmet');
      if (mutation === 'golden') value *= TUNING.mutations.golden.mult;
      if (mutation === 'albino') value *= TUNING.mutations.albino.mult;
      if (mutation === 'cursed') value *= TUNING.mutations.cursed.mult;
    }
    value = Math.max(1, Math.round(value));
    if (sp.id === 'barnacle') rarity = EPIC; // full reveal juice; junk never fights

    // Fish Log marks (GDD §8.3) — computed now, committed on landing.
    const had = this.meta.log[sp.id]?.marks ?? 0;
    let marks: number = MARK.caught;
    if (!sp.junk) {
      if (rarity >= RARE) marks |= MARK.rare;
      if (rarity >= LEGENDARY) marks |= MARK.legendary;
      if (trophy) marks |= MARK.trophy;
      if (mutation === 'albino') marks |= MARK.albino;
    }
    const newMarks = marks & ~had;
    let pearls = 0;
    for (const bit of MARK_BITS) if (newMarks & bit) pearls += MARK_PEARLS[bit];

    return { speciesId: sp.id, rarity, kg, trophy, mutation, value, perfect, newMarks, pearls, source };
  }

  private credit(r: CatchResult) {
    this.addCoins(r.value);
    if (r.source === 'trap') this.run.counters.trapCoins = (this.run.counters.trapCoins ?? 0) + r.value;
    const st = this.meta.stats;
    const c = this.run.counters;
    st.catches++;
    st.byRarity[r.rarity]++;
    st.biggestCatchValue = Math.max(st.biggestCatchValue, r.value);
    if (r.source === 'player') {
      this.recentCatchValues.push(r.value);
      if (this.recentCatchValues.length > 30) this.recentCatchValues.shift();
      this.orderCatch(r);
      this.run.catchesSinceRare = r.rarity >= RARE ? 0 : this.run.catchesSinceRare + 1;
      c.noMiss = (c.noMiss ?? 0) + 1;
      if (c.noMiss >= 100) this.feat('nomiss100');
    }

    const e = this.meta.log[r.speciesId] ?? { marks: 0, count: 0, bestKg: 0, bestRarity: 0 };
    e.count++;
    e.bestKg = Math.max(e.bestKg, r.kg);
    e.bestRarity = Math.max(e.bestRarity, r.rarity);
    // Recompute against the log now (a mark may have been earned by another rod meanwhile).
    const newMarks = r.newMarks & ~e.marks;
    e.marks |= r.newMarks;
    // A trap fish was rolled earlier, against an older log: tell the reveal what is really new now.
    if (r.source === 'trap') { r.newMarks = newMarks; r.pearls = MARK_BITS.reduce((a, bit) => a + (newMarks & bit ? MARK_PEARLS[bit] : 0), 0); }
    this.meta.log[r.speciesId] = e;
    if (newMarks) {
      let p = 0;
      for (const bit of MARK_BITS) if (newMarks & bit) p += MARK_PEARLS[bit];
      this.meta.pearlsBanked += p;
      this.emit({ t: 'mark', speciesId: r.speciesId, marks: newMarks, pearls: p });
    }

    // Feats tied to the catch itself.
    const id = r.speciesId;
    if (id === 'pondking') this.feat('pondking');
    if (id === 'duck') this.feat('duck');
    if (id === 'chest') this.feat('chest');
    if (id === 'barnacle') this.feat('whale');
    if (id === 'bottle') this.addBuff(this.rngWorld.pick(Object.keys(TUNING.buffs)), 60);
    if (r.rarity >= LEGENDARY && !SPECIES_BY_ID[id].junk) this.feat('legendary');
    if (r.rarity >= MYTHIC && !SPECIES_BY_ID[id].junk) this.feat('mythic');
    if (r.mutation === 'golden') this.feat('golden');
    if (r.mutation === 'albino') this.feat('albino');
    if (r.mutation === 'giant') this.feat('giant');
    if (r.trophy) { c.trophies = (c.trophies ?? 0) + 1; if (c.trophies >= 5) this.feat('trophy5'); }
    if (r.rarity >= EPIC && !SPECIES_BY_ID[id].junk && r.source !== 'trap') {
      this.epicTimes = this.epicTimes.filter(t => t > this.now - 60);
      this.epicTimes.push(this.now);
      if (this.epicTimes.length >= 3) this.feat('epic3');
    }
    if (this.event?.def.special === 'salmon' && id === 'salmon') { this.salmonCaught++; if (this.salmonCaught >= 10) this.feat('salmon10'); }
    if (e.count === 1 && !SPECIES_BY_ID[id].junk) {
      const z = SPECIES_BY_ID[id].zone;
      if (SPECIES.filter(s => s.zone === z && !s.junk && !s.boss).every(s => this.meta.log[s.id])) this.feat(z + 'all');
    }
  }

  /** `bonus`: one-off payouts (orders) that must not count toward income/s, or rewards sized from income would compound. */
  addCoins(v: number, bonus = false) {
    this.run.coins += v;
    this.run.runCoins += v;
    this.meta.lifetimeCoins += v;
    if (!bonus) this.income.push({ t: this.now, v });
    if (this.run.runCoins >= 1e6) this.feat('million');
    if (this.run.runCoins >= 1e9) this.feat('billion');
  }

  // ------------------------------------------------------------------ streak and Fever

  private addStreak(n: number) {
    this.streak += n;
    this.meta.stats.bestStreak = Math.max(this.meta.stats.bestStreak, this.streak);
    const tiers = TUNING.streak.tiers;
    let tier = 0;
    for (let i = 0; i < tiers.length; i++) if (this.streak >= tiers[i]) tier = i + 1;
    if (tier > this.lastStreakTier) {
      const c = this.run.counters, first = tier > (c.streakTier ?? 0);
      if (first) c.streakTier = tier;
      this.emit({ t: 'streakTier', tier, streak: this.streak, first });
    }
    this.lastStreakTier = tier;
    for (const [id, n] of Object.entries(TUNING.streak.feats)) if (this.streak >= n) this.feat(id);
    const F = TUNING.fever;
    if (this.tree('fever') && this.streak >= F.atStreak && this.now >= this.feverReadyAt) {
      this.feverUntil = this.now + F.seconds + this.fx('feverpitch');
      this.feverReadyAt = this.feverUntil + F.cooldown;
      this.feat('fever');
      this.emit({ t: 'fever', on: true });
    }
  }

  /** Slips the current streak still forgives (Momentum). */
  slipsLeft() { return Math.max(0, this.fx('momentum') - (this.run.counters.slips ?? 0)); }
  /** A hook off the gold: Momentum forgives a few, then the streak ends and Second Wind keeps part of it. */
  private slip(rod: number) {
    if (this.streak <= 0) return;
    const c = this.run.counters, lost = this.streak, forgiven = this.slipsLeft() > 0;
    if (forgiven) c.slips = (c.slips ?? 0) + 1;
    else { this.streak = Math.floor(lost * this.fx('secondwind')); c.slips = 0; this.lastStreakTier = this.streakTier(); }
    this.emit({ t: 'slip', rod, forgiven, lost, kept: this.streak, left: this.slipsLeft() });
  }

  streakTier(): number {
    const tiers = TUNING.streak.tiers;
    let tier = 0;
    for (let i = 0; i < tiers.length; i++) if (this.streak >= tiers[i]) tier = i + 1;
    return tier;
  }

  private wasFever = false;
  private updateFever() {
    const fever = this.feverOn();
    if (this.wasFever && !fever) this.emit({ t: 'fever', on: false });
    this.wasFever = fever;
  }

  // ------------------------------------------------------------------ shadows

  shadowById(id: number) { return this.shadows.find(s => s.id === id); }

  private makeShadow(size: ShadowSize, x?: number, z?: number, kind: ShadowKind = 'fish'): Shadow {
    const band = TUNING.shadow.band[size];
    const o = W.castOrigin;
    let px = x, pz = z;
    if (px === undefined || pz === undefined) {
      const d = this.rngWorld.range(band[0], band[1]);
      const a = this.rngWorld.range(-Math.PI * 0.42, Math.PI * 0.42);
      px = o.x + Math.sin(a) * d * 1.25;
      pz = o.z - Math.cos(a) * d;
    }
    const s: Shadow = {
      id: this.nextShadowId++, size, kind,
      x: clamp(px, W.waterMinX + 0.5, W.waterMaxX - 0.5), z: clamp(pz, W.waterMinZ + 0.5, W.waterMaxZ - 0.3),
      heading: this.rngWorld.range(0, Math.PI * 2), speed: TUNING.shadow.speed[size], rod: -1,
      fleeing: false, age: 0, life: this.rngWorld.range(35, 70), wanderT: 0,
      glow: kind === 'fish' && this.tree('sharpeye') > 0 && this.rngWorld.chance(this.fx('sharpeye')), laneZ: 0,
    };
    if (kind === 'fish' && size === 'S' && this.zoneIndex === 3 && this.rngWorld.chance(TUNING.deep.litChance)) s.kind = 'lantern';
    s.laneZ = s.z;
    if (this.zoneIndex === 1) s.heading = Math.PI + this.rngWorld.range(-0.3, 0.3);
    this.shadows.push(s);
    return s;
  }

  targetCount(size: ShadowSize): number {
    const b = this.bait().shadowBoost?.[size] ?? 1;
    const e = this.event?.def.shadowMult ?? 1;
    const big = size === 'L' || size === 'XL' ? 1 + this.fx('biggame') : 1;
    return TUNING.shadow.count[size] * b * e * big;
  }

  private spawnShadows(instant = false) {
    for (const size of SHADOW_SIZES) {
      const alive = this.shadows.filter(s => s.size === size && !s.fleeing && s.rod < 0 && (s.kind === 'fish' || s.kind === 'lantern')).length;
      const target = this.targetCount(size);
      if (alive < Math.floor(target)) {
        const s = this.makeShadow(size);
        if (instant) s.age = 5;
        // Sardine schools in the Sea: small shadows arrive in groups (the Net's best friend).
        if (size === 'S' && this.zoneIndex === 2 && this.rngWorld.chance(0.35)) {
          for (let k = 0; k < 4; k++) {
            const m = this.makeShadow('S', s.x + this.rngWorld.range(-1.2, 1.2), s.z + this.rngWorld.range(-1, 1));
            m.heading = s.heading; if (instant) m.age = 5;
          }
        }
      }
    }
  }

  private updateShadows(dt: number) {
    this.fractionalCheckT -= dt;
    this.spawnShadows();
    if (this.fractionalCheckT <= 0) {
      this.fractionalCheckT = 10;
      for (const size of SHADOW_SIZES) {
        const target = this.targetCount(size);
        const frac = target - Math.floor(target);
        const alive = this.shadows.filter(s => s.size === size && !s.fleeing && s.rod < 0 && (s.kind === 'fish' || s.kind === 'lantern')).length;
        if (alive <= Math.floor(target) && this.rngWorld.chance(frac)) this.makeShadow(size);
      }
    }

    const o = W.castOrigin;
    const river = this.zoneIndex === 1;
    for (const s of this.shadows) {
      s.age += dt;
      if (s.rod >= 0) continue;
      if (s.kind === 'deepmaw' && !s.fleeing) {
        // A slow pass across the far water, with a lazy sway.
        s.heading = Math.sin(s.age * 0.35) * 0.25;
        s.x += Math.cos(s.heading) * s.speed * dt;
        s.z += Math.sin(s.heading) * s.speed * dt;
        if (s.x > W.waterMaxX - 0.5) { s.fleeing = true; s.age = 0; s.heading = -Math.PI / 2; }
        continue;
      }
      if (s.fleeing) {
        s.x += Math.cos(s.heading) * s.speed * 3 * dt;
        s.z += Math.sin(s.heading) * s.speed * 3 * dt;
        continue;
      }
      if (river) {
        // Swim upstream (toward -X) in a lane; leave at the far edge and come back downstream.
        let tz = (s.laneZ - s.z) * 0.6;
        const want = Math.atan2(tz, -1);
        s.heading = turnTowards(s.heading, want, 1.2 * dt);
        const v = s.speed * 0.7;
        s.x += Math.cos(s.heading) * v * dt;
        s.z += Math.sin(s.heading) * v * dt;
        if (s.x < W.waterMinX + 0.8) { s.x = W.waterMaxX - 0.6; s.age = 0; }
        tz = 0;
        continue;
      }
      s.wanderT -= dt;
      if (s.wanderT <= 0) {
        s.wanderT = this.rngWorld.range(1.5, 4);
        s.heading += this.rngWorld.range(-1.2, 1.2);
      }
      // Stay inside the size band and the water.
      const band = TUNING.shadow.band[s.size];
      const d = Math.hypot(s.x - o.x, s.z - o.z);
      let tx = Math.cos(s.heading), tz = Math.sin(s.heading);
      if (d < band[0]) { tx += (s.x - o.x) / d; tz += (s.z - o.z) / d; }
      if (d > band[1]) { tx -= (s.x - o.x) / d; tz -= (s.z - o.z) / d; }
      if (s.x < W.waterMinX + 1.5) tx += 1; if (s.x > W.waterMaxX - 1.5) tx -= 1;
      if (s.z < W.waterMinZ + 1.5) tz += 1; if (s.z > W.waterMaxZ - 0.8) tz -= 1;
      const want = Math.atan2(tz, tx);
      s.heading = turnTowards(s.heading, want, 1.6 * dt);
      s.x += Math.cos(s.heading) * s.speed * dt;
      s.z += Math.sin(s.heading) * s.speed * dt;
    }
    // Retire old or escaped shadows; event shadows leave when their event ends.
    this.shadows = this.shadows.filter(s => {
      if (s.rod >= 0) return true;
      if (s.fleeing) return s.age < 2.5;
      const evOver = (s.kind === 'salmon' || s.kind === 'whale') && !this.event?.def.special;
      if (s.age > s.life || evOver) { s.fleeing = true; s.age = 0; s.heading = Math.atan2(s.z - o.z, s.x - o.x); }
      return true;
    });
  }

  private steerTo(s: Shadow, x: number, z: number, dt: number, speedMult: number) {
    const dx = x - s.x, dz = z - s.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return;
    s.heading = turnTowards(s.heading, Math.atan2(dz, dx), 4 * dt);
    const v = Math.min(d, s.speed * speedMult * dt * (d > 0.6 ? 1 : 0.35));
    s.x += Math.cos(s.heading) * v;
    s.z += Math.sin(s.heading) * v;
  }

  private releaseShadow(rod: Rod, flee: boolean) {
    const s = this.shadowById(rod.shadowId);
    if (s) {
      s.rod = -1;
      if (flee) { s.fleeing = true; s.age = 0; s.heading = this.rngWorld.range(0, Math.PI * 2); }
    }
    rod.shadowId = -1;
  }

  private removeShadow(id: number) { this.shadows = this.shadows.filter(s => s.id !== id); }

  // ------------------------------------------------------------------ Deep Sea decoys (GDD §6.4)

  private updateDecoys() {
    const D = TUNING.deep;
    if (this.decoys.length) {
      const gone = this.decoys.filter(d => this.now >= d.until);
      if (gone.length) {
        this.decoys = this.decoys.filter(d => this.now < d.until);
        for (const d of gone) {
          this.emit({ t: 'decoy', id: d.id, x: d.x, z: d.z, hit: false });
          if (++this.decoysDodged >= 10) this.feat('decoy');
        }
      }
    }
    if (!this.dark() || this.boss) return;
    if (this.run.runTime >= this.nextDecoyAt) {
      this.nextDecoyAt = this.run.runTime + this.rngWorld.range(D.decoyEvery[0], D.decoyEvery[1]);
      if (this.decoys.length >= D.decoyMax) return;
      const o = W.castOrigin;
      const d = this.rngWorld.range(3.5, 9), a = this.rngWorld.range(-1.1, 1.1);
      this.decoys.push({ id: this.nextDecoyId++, x: clamp(o.x + Math.sin(a) * d * 1.2, W.waterMinX + 1, W.waterMaxX - 1), z: clamp(o.z - Math.cos(a) * d, W.waterMinZ + 1, W.waterMaxZ - 0.8), t0: this.now, until: this.now + D.decoyLife });
    }
  }

  // ------------------------------------------------------------------ the Deepmaw (GDD §6.5–6.6)

  /** In the Abyss the Deepmaw's shadow passes every few minutes: a teaser until it can be fought. */
  private updateMaw() {
    if (this.zoneIndex !== 4 || this.boss) return;
    if (this.shadows.some(s => s.kind === 'deepmaw')) return;
    if (this.run.runTime < this.nextMawAt) return;
    const A = TUNING.abyss;
    const lure = this.run.bait === 'abysslure' ? A.lureMult : 1;
    this.nextMawAt = this.run.runTime + this.rngWorld.range(A.teaserEvery[0], A.teaserEvery[1]) * lure * (1 - this.fx('mawcall'));
    const s = this.makeShadow('XL', W.waterMinX + 0.6, this.rngWorld.range(-12, -9), 'deepmaw');
    s.speed = 0.7;
    s.life = A.teaserLife;
    s.heading = 0;
    s.glow = false;
    this.emit({ t: 'maw', x: s.x, z: s.z, catchable: this.mawCatchable() });
  }

  private startBoss(rod: Rod, sh: Shadow) {
    // Every other rod is dragged in: their bobbers come back.
    for (const r of this.rods) {
      if (r === rod) continue;
      this.releaseShadow(r, false);
      r.pending = null;
      this.setState(r, 'ready');
    }
    this.decoys = [];
    this.setState(rod, 'reel');
    this.boss = { rod: rod.index, phase: 1, phaseT: 0, rings: [], idx: 0, pull: 0, attempts: 1, x: sh.x, z: sh.z };
    this.emit({ t: 'boss', phase: 0, attempt: 1 });
    this.bossPhase(1);
  }

  private bossPhase(p: 1 | 2 | 3) {
    const b = this.boss!;
    const M = TUNING.deepmaw;
    b.phase = p;
    b.phaseT = 0;
    b.idx = 0;
    b.pull = 0;
    b.rings = [];
    const sh = this.shadowById(this.rods[b.rod].shadowId);
    if (sh) { b.x = sh.x; b.z = sh.z; }
    if (p === 1) {
      this.rods[b.rod].ringT = this.now;
      this.reel = this.newFight(b.rod, M.pullTaps, M.pullDrag, TUNING.reel.start, 0, true);
    } else if (p === 2) {
      // The Dive: the beast drags at the trap lines; one bobber surfaces on each of four trap spots (owned or not), one after another.
      const order = TRAP_SPOTS.map((_, k) => k);
      for (let k = order.length - 1; k > 0; k--) { const j = this.rngWorld.int(0, k); [order[k], order[j]] = [order[j], order[k]]; }
      for (let i = 0; i < M.dives; i++) {
        const sp = TRAP_SPOTS[order[i % order.length]];
        b.rings.push({ x: sp.x, z: sp.z, t0: Infinity, time: M.diveTime, taps: M.diveTaps, left: M.diveTaps, tapT: -1, result: '' });
      }
      b.rings[0].t0 = this.now + 0.8;
    } else {
      // The Surface: eight surges of the Deepmaw itself, each shorter than the last.
      for (let i = 0; i < M.surges; i++) {
        const k = i / (M.surges - 1);
        b.rings.push({ x: b.x, z: b.z, t0: Infinity, time: M.surgeTimeStart + (M.surgeTimeEnd - M.surgeTimeStart) * k, taps: M.surgeTaps, left: M.surgeTaps, tapT: -1, result: '' });
      }
      b.rings[0].t0 = this.now + 0.9;
    }
    this.emit({ t: 'boss', phase: p, attempt: b.attempts });
  }

  /** Failing any phase sends the fight back to phase 1: nothing lost but time. */
  private bossFail() {
    const b = this.boss!;
    b.attempts++;
    this.meta.stats.snaps++;
    this.emit({ t: 'boss', phase: 0, attempt: b.attempts });
    this.bossPhase(1);
  }

  /** Current target of phases 2 and 3, or null. */
  bossRing(): BossRing | null {
    const b = this.boss;
    if (!b || b.phase === 1) return null;
    return b.rings[b.idx] ?? null;
  }

  private updateBoss(dt: number) {
    const b = this.boss!;
    b.phaseT += dt;
    const sh = this.shadowById(this.rods[b.rod].shadowId);
    if (sh) { b.x = sh.x; b.z = sh.z; }
    const ring = this.bossRing();
    if (!ring) return;
    if (this.now - ring.t0 > ring.time) this.bossResolve('miss');
  }

  private bossClick(x: number, z: number) {
    const ring = this.bossRing();
    if (ring && Math.hypot(ring.x - x, ring.z - z) <= this.lureRadius() * 1.5) this.bossTap();
  }

  /** One tap on the current target (also the Space key). */
  bossTap() {
    const ring = this.bossRing();
    if (!ring || this.now < ring.t0 || this.now - ring.tapT < 1 / TUNING.reel.maxPerSecond - 1e-6) return;
    ring.tapT = this.now;
    const strong = this.doubleTap();
    ring.left -= strong ? 2 : 1;
    this.emit({ t: 'fightTap', rod: this.boss!.rod, x: ring.x, z: ring.z, strong, gold: false });
    if (ring.left <= 0) this.bossResolve(1 - (this.now - ring.t0) / ring.time >= TUNING.deepmaw.perfectLeft ? 'perfect' : 'good');
  }

  private bossResolve(res: 'perfect' | 'good' | 'miss') {
    const b = this.boss!;
    const M = TUNING.deepmaw;
    const ring = b.rings[b.idx];
    ring.result = res;
    this.emit({ t: 'bossRing', index: b.idx, x: ring.x, z: ring.z, result: res });
    if (res === 'perfect') this.addStreak(TUNING.streak.perPerfect);
    if (b.phase === 2) {
      if (res === 'miss') { this.bossFail(); return; }
    } else {
      b.pull += res === 'perfect' ? M.perfectPull : res === 'good' ? 1 : 0;
    }
    b.idx++;
    if (b.idx < b.rings.length) {
      b.rings[b.idx].t0 = this.now + (b.phase === 2 ? M.diveGap : 0.15);
      return;
    }
    if (b.phase === 2) this.bossPhase(3);
    else if (b.pull >= M.surfaceGoal) this.bossLand();
    else this.bossFail();
  }

  private bossLand() {
    const b = this.boss!;
    const M = TUNING.deepmaw;
    const rod = this.rods[b.rod];
    const sp = SPECIES_BY_ID.deepmaw;
    const had = this.meta.log.deepmaw?.marks ?? 0;
    const marks = MARK.caught | MARK.rare | MARK.legendary;
    const result: CatchResult = {
      speciesId: 'deepmaw', rarity: MYTHIC, kg: sp.avgKg * this.rngRoll.range(0.95, 1.15), trophy: false, mutation: null,
      value: Math.round(Math.max(M.minValue, this.incomePerSecond() * M.incomeSeconds)), perfect: true,
      newMarks: marks & ~had, pearls: 0, source: 'player',
    };
    this.boss = null;
    this.credit(result);
    this.feat('deepmaw');
    const first = !this.meta.endless;
    this.meta.endless = true;
    if (first) this.meta.deepmawAt = this.meta.totalTime;
    this.removeShadow(rod.shadowId);
    rod.shadowId = -1;
    rod.pending = null;
    this.setState(rod, 'reveal');
    this.emit({ t: 'deepmaw', result, x: b.x, z: b.z });
    this.emit({ t: 'boss', phase: 4, attempt: b.attempts });
  }

  // ------------------------------------------------------------------ the Net (GDD §7.5)

  netReady() { return this.has('net') && this.now >= this.netReadyAt; }
  netCooldownLeft() { return Math.max(0, this.netReadyAt - this.now); }

  /** Throws the net: every free small shadow inside the circle is caught at once. */
  throwNet(x: number, z: number, r: number): number {
    if (!this.netReady()) return 0;
    const N = TUNING.net;
    r = Math.min(N.maxRadius, Math.max(0.8, r));
    this.netReadyAt = this.now + N.cooldown * (1 - this.fx('quicknet'));
    const hit = this.shadows.filter(s => s.rod < 0 && !s.fleeing && s.size === 'S' && (s.kind === 'fish' || s.kind === 'lantern') && Math.hypot(s.x - x, s.z - z) <= r);
    for (const s of hit) {
      const res = this.roll('S', false, { luck: -N.luckPenalty, source: 'net' });
      if (RARITIES[res.rarity].reel) res.rarity = RARE; // no fights from a net
      this.credit(res);
      this.emit({ t: 'catch', rod: -1, result: res, x: s.x, z: s.z });
      this.removeShadow(s.id);
    }
    if (hit.length >= 10) this.feat('net10');
    this.emit({ t: 'net', x, z, r, count: hit.length });
    return hit.length;
  }

  // ------------------------------------------------------------------ gulls (GDD §6.3)

  private updateGulls(dt: number) {
    const G = TUNING.gulls;
    if (this.zoneIndex === 2 && this.run.runTime >= this.nextGullAt) {
      this.nextGullAt = this.run.runTime + this.rngWorld.range(G.every[0], G.every[1]);
      const dir = this.rngWorld.chance(0.5) ? 1 : -1;
      this.gulls.push({ id: this.nextGullId++, x: -18 * dir, z: this.rngWorld.range(-14, -6), y: G.height + this.rngWorld.range(-0.5, 0.8), vx: G.speed * dir, t: 0 });
    }
    for (const g of this.gulls) { g.x += g.vx * dt; g.t += dt; }
    this.gulls = this.gulls.filter(g => Math.abs(g.x) < 20);
  }

  private updateFlotsam(dt: number) {
    const F = TUNING.flotsam;
    if (this.zoneIndex <= 1 && this.run.runTime >= this.nextFlotsamAt) {
      this.nextFlotsamAt = this.run.runTime + this.rngWorld.range(F.every[0], F.every[1]);
      // In the River it always comes down with the current (toward +x); in the Pond from either side.
      const dir = this.zoneIndex === 1 || this.rngWorld.chance(0.5) ? 1 : -1;
      const speed = this.zoneIndex === 1 ? TUNING.river.drift * 1.2 : F.speed;
      this.flotsam.push({ id: this.nextFlotsamId++, x: -14 * dir, z: this.rngWorld.range(-16, -6), vx: speed * dir, t: 0 });
    }
    for (const f of this.flotsam) { f.x += f.vx * dt; f.t += dt; }
    this.flotsam = this.flotsam.filter(f => Math.abs(f.x) < 15);
  }

  /** Clicking near a floating crate opens it: coins or a short buff. Returns true if one was hit. */
  clickFlotsam(x: number, z: number): boolean {
    const F = TUNING.flotsam;
    const f = this.flotsam.find(q => Math.hypot(q.x - x, q.z - z) <= F.radius);
    if (!f) return false;
    this.flotsam = this.flotsam.filter(q => q !== f);
    let coins = 0, buff: string | null = null;
    if (this.rngWorld.chance(0.5)) {
      coins = Math.max(10, Math.round(this.incomePerSecond() * F.incomeSeconds) * (1 + this.fx('beachcomber')));
      this.addCoins(coins);
    } else {
      buff = this.rngWorld.pick(Object.keys(TUNING.buffs));
      this.addBuff(buff, F.buffSeconds);
    }
    const c = this.run.counters;
    c.flotsam = (c.flotsam ?? 0) + 1;
    this.emit({ t: 'flotsam', id: f.id, coins, buff, x: f.x, z: f.z });
    return true;
  }

  /** Clicking a gull makes it drop a pouch: coins or a short buff. */
  clickGull(id: number): boolean {
    const g = this.gulls.find(q => q.id === id);
    if (!g) return false;
    this.gulls = this.gulls.filter(q => q !== g);
    const G = TUNING.gulls;
    let coins = 0, buff: string | null = null;
    if (this.rngWorld.chance(0.5)) {
      coins = Math.max(25, Math.round(this.incomePerSecond() * G.incomeSeconds) * (1 + this.fx('beachcomber')));
      this.addCoins(coins);
    } else {
      buff = this.rngWorld.pick(Object.keys(TUNING.buffs));
      this.addBuff(buff, G.buffSeconds);
    }
    const c = this.run.counters;
    c.gulls = (c.gulls ?? 0) + 1;
    if (c.gulls >= 10) this.feat('gulls10');
    this.emit({ t: 'gull', id, coins, buff, x: g.x, z: g.z, y: g.y });
    return true;
  }

  addBuff(id: string, seconds: number) {
    const b = this.buffs.find(q => q.id === id);
    if (b) b.until = Math.max(b.until, this.now + seconds);
    else this.buffs.push({ id, until: this.now + seconds });
    this.emit({ t: 'buff', id, seconds });
  }

  // ------------------------------------------------------------------ aquarium (GDD §7.8)

  private updateAquarium(dt: number) {
    const ps = this.aquaPerSecond();
    if (ps <= 0) return;
    this.aquaAcc += ps * dt;
    this.aquaT += dt;
    if (this.aquaT >= 1) { this.addCoins(this.aquaAcc); this.aquaAcc = 0; this.aquaT = 0; }
  }

  /** Keeps the offered fish: it is not sold (its value is refunded) and earns 1%/s instead. */
  keepFish(): boolean {
    const o = this.keepOffer;
    if (!o || this.now > o.until) return false;
    const r = o.result;
    if (this.run.coins < r.value) return false;
    const fish: AquaFish = { speciesId: r.speciesId, rarity: r.rarity, value: r.value, zone: SPECIES_BY_ID[r.speciesId].zone, mutation: r.mutation };
    let replaced: AquaFish | null = null;
    if (this.run.aquarium.length >= this.aquaSlots()) {
      let low = 0;
      this.run.aquarium.forEach((f, i) => { if (f.value < this.run.aquarium[low].value) low = i; });
      if (this.run.aquarium[low].value >= r.value) return false;
      replaced = this.run.aquarium.splice(low, 1)[0];
    }
    this.run.coins -= r.value;
    this.run.runCoins -= r.value;
    this.run.aquarium.push(fish);
    this.keepOffer = null;
    if (this.run.aquarium.length >= this.aquaSlots()) this.feat('aquarium');
    this.emit({ t: 'kept', fish, replaced });
    return true;
  }

  // ------------------------------------------------------------------ events (GDD §7.9)

  private updateEvent() {
    if (this.event && this.now >= this.event.endsAt) {
      this.emit({ t: 'eventEnd', def: this.event.def });
      this.event = null;
    }
    if (!this.event && this.run.runTime >= this.run.nextEventAt) {
      const zi = this.zoneIndex;
      const pool = EVENTS.filter(e => e.zones.includes(zi) && (!e.needsMutations || this.mutationsOn()));
      const def = this.run.eventsFired === 0 ? EVENTS[0] : this.rngWorld.pick(pool);
      this.event = { def, endsAt: this.now + def.duration };
      this.run.eventsFired++;
      this.run.nextEventAt = this.run.runTime + def.duration + this.rngWorld.range(EVENT_TIMING.gapMin, EVENT_TIMING.gapMax) * (1 - this.fx('stormchaser'));
      if (def.special === 'salmon') {
        this.salmonCaught = 0;
        for (let i = 0; i < 7; i++) {
          const s = this.makeShadow('L', W.waterMaxX - this.rngWorld.range(0, 6), this.rngWorld.range(-13, -4), 'salmon');
          s.life = def.duration + 5;
        }
      }
      if (def.special === 'whale') {
        const s = this.makeShadow('XL', this.rngWorld.range(-4, 4), this.rngWorld.range(-11, -7), 'whale');
        s.speed = 0.25;
        s.life = def.duration + 3;
      }
      this.emit({ t: 'eventStart', def });
    }
  }

  // ------------------------------------------------------------------ shop

  /** Shop entries the player has seen (what the UI lists). */
  shop(): ShopEntry[] { return this.buildShop().filter(e => this.run.seen.includes(e.id) || e.id.startsWith('travel:') && e.cost === 0); }

  /** Every currently available entry, seen or not (reveal checks, the economy sim). */
  allShop(): ShopEntry[] { return this.buildShop(); }

  upgradeCostOf(id: string): number {
    const u = UPGRADES.find(q => q.id === id)!;
    return upgradeCost(u, this.lvl(id), this.fx('bulkdeals'));
  }

  private buildShop(): ShopEntry[] {
    const out: ShopEntry[] = [];
    const zi = this.zoneIndex;
    const c = this.run.coins;
    /** Sponsor Deal: rods, baits and traps. */
    const deal = (cost: number) => Math.ceil(cost * (1 - this.fx('sponsor')));
    const nTraps = this.run.traps.length;
    for (const u of UPGRADES) {
      if (u.zone > zi || (u.traps ?? 0) > nTraps) continue;
      const l = this.lvl(u.id);
      const cost = this.upgradeCostOf(u.id);
      out.push({ id: u.id, tab: 'shop', name: u.name, desc: u.desc(l), cost, level: l, max: u.max, affordable: l < u.max && c >= cost });
    }
    for (const s of SPECIALS) {
      if (s.zone > zi || this.has(s.id) || (s.traps ?? 0) > nTraps) continue;
      out.push({ id: s.id, tab: s.tab, name: s.name, desc: s.desc, cost: s.cost, affordable: c >= s.cost });
    }
    if (nTraps < TUNING.traps.spots && TRAP_ZONE[nTraps] <= zi) {
      const cost = deal(TRAP_COSTS[nTraps]);
      out.push({ id: 'trap', tab: 'gear', name: `Trap #${nTraps + 1}`, desc: 'A pot on a buoy that catches fish by itself. Click it (or press ' + (nTraps + 1) + ') to sell what it caught', cost, affordable: c >= cost });
    }
    for (const b of BAITS) {
      if (b.zone > zi || b.cost === 0 && b.id !== 'worm') continue;
      const owned = this.run.baits.includes(b.id);
      out.push({ id: 'bait:' + b.id, tab: 'bait', name: b.name, desc: b.desc, cost: deal(b.cost), owned, equipped: this.run.bait === b.id, affordable: !owned && c >= deal(b.cost) });
    }
    for (let i = 1; i < RODS.length; i++) {
      const r = RODS[i];
      if (r.zone > zi || i !== this.run.rodTier + 1) continue;
      out.push({ id: 'rod:' + r.id, tab: 'gear', name: r.name, desc: r.desc, cost: deal(r.cost), affordable: c >= deal(r.cost) });
    }
    // Travel: the next zone costs coins; zones already visited this run are free to return to.
    for (const z of ZONES) {
      if (z.index === zi) continue;
      if (z.index <= this.run.maxZone) {
        out.push({ id: 'travel:' + z.id, tab: 'travel', name: `Back to ${z.name}`, desc: 'Visited this run: free. Hunt its Fish Log marks', cost: 0, affordable: true });
      } else if (z.index === this.run.maxZone + 1 && z.index <= this.contentMaxZone) {
        const gated = z.gate && !this.meta.tree[z.gate];
        out.push({ id: 'travel:' + z.id, tab: 'travel', name: `Travel: ${z.name}`, desc: gated ? `Needs the ${TREE_BY_ID[z.gate!].name} from the Tide Tree` : 'New waters, new fish, new tricks', cost: z.travelCost, affordable: !gated && c >= z.travelCost });
      }
    }
    return out;
  }

  buy(id: string): boolean {
    const entry = this.allShop().find(e => e.id === id);
    if (!entry) return false;
    const r = this.run;
    if (id.startsWith('bait:') && entry.owned) { r.bait = id.slice(5); this.emit({ t: 'purchase', item: id }); return true; }
    if (!entry.affordable) return false;
    r.coins -= entry.cost;
    if (UPGRADES.some(u => u.id === id)) r.upgrades[id] = (r.upgrades[id] ?? 0) + 1;
    else if (SPECIALS.some(s => s.id === id)) { r.specials.push(id); this.reveal('ability:' + id); }
    else if (id === 'trap') { r.traps.push(newTrap()); if (r.traps.length >= 4) this.feat('crew2'); }
    else if (id.startsWith('bait:')) { const b = id.slice(5); r.baits.push(b); r.bait = b; }
    else if (id.startsWith('rod:')) r.rodTier++;
    else if (id.startsWith('travel:')) this.travel(id.slice(7) as ZoneId);
    this.emit({ t: 'purchase', item: id });
    return true;
  }

  private travel(zone: ZoneId) {
    // Traps travel with the player: fish inside are hauled (no Full Pot bonus) and the pots keep soaking, empty.
    for (let i = 0; i < this.run.traps.length; i++) {
      this.haulTrap(i, { auto: true, travel: true });
      const t = this.run.traps[i];
      t.phase = 'soaking'; t.fish = []; t.fillT = 0; t.t = 0;
    }
    this.run.zone = zone;
    const zi = ZONE_BY_ID[zone].index;
    this.run.maxZone = Math.max(this.run.maxZone, zi);
    this.reel = null;
    this.keepOffer = null;
    for (const rod of this.rods) { rod.shadowId = -1; rod.pending = null; this.setState(rod, 'ready'); }
    this.shadows = [];
    this.gulls = [];
    this.flotsam = [];
    this.decoys = [];
    this.boss = null;
    this.tension = 0;
    this.sonarReadyAt = 0;
    this.recentCatchValues = [];
    this.nextGullAt = this.run.runTime + 8;
    this.nextFlotsamAt = this.run.runTime + 15;
    this.nextMawAt = this.run.runTime + 40;
    this.nextDecoyAt = this.run.runTime + 8;
    if (this.event?.def.special) { this.event = null; }
    for (let i = 0; i < 40; i++) this.spawnShadows(true);
    if (zi >= 1) this.feat('river');
    if (zi >= 3) this.feat('deep');
    if (zi >= 4) this.feat('abyss');
    if (zi >= TUNING.prestige.unlockZone) {
      this.feat('sea');
      if (this.run.runTime < 900) this.feat('seafast');
      if (!this.meta.fastestSea || this.run.runTime < this.meta.fastestSea) this.meta.fastestSea = this.run.runTime;
      if (!this.meta.prestigeUnlocked) { this.meta.prestigeUnlocked = true; this.reveal('prestige'); }
    }
    this.emit({ t: 'travel', zone });
  }

  // ------------------------------------------------------------------ feats

  feat(id: string) {
    if (this.meta.feats.includes(id) || !FEAT_BY_ID[id]) return;
    this.meta.feats.push(id);
    const p = FEAT_BY_ID[id].pearls;
    this.meta.pearlsBanked += p;
    this.emit({ t: 'feat', id, pearls: p });
  }

  // ------------------------------------------------------------------ prestige: Return to the Sea (GDD §8)

  canPrestige() { return this.meta.prestigeUnlocked; }

  prestigePreview(): PrestigePreview {
    const P = TUNING.prestige;
    const raw = P.coinFactor * Math.pow(Math.max(0, this.run.runCoins) / 1e6, P.coinExp);
    const eased = this.meta.endless || raw <= P.coinKnee ? raw : P.coinKnee + (raw - P.coinKnee) * P.coinOver;
    const fromCoins = Math.floor(eased * (1 + this.fx('pearleye')));
    const banked = this.meta.pearlsBanked;
    return { banked, fromCoins, total: banked + fromCoins };
  }

  /** Releases the catch, pays out Pearls and starts a fresh run with the Tide Tree's bonuses. */
  prestige(): number {
    if (!this.canPrestige()) return 0;
    const p = this.prestigePreview();
    const m = this.meta;
    m.pearls += p.total;
    m.pearlsBanked = 0;
    m.prestiges++;
    m.runTimes.push(Math.round(this.run.runTime));
    m.keptFish = this.tree('keptfish') ? [...this.run.aquarium].sort((a, b) => b.value - a.value).slice(0, this.fx('keptfish')) : [];
    if (!m.tree.blessing) m.tree.blessing = 1;
    this.startRun();
    this.emit({ t: 'prestige', pearls: p.total });
    return p.total;
  }

  /** A fresh run with every Tide Tree start bonus applied. */
  startRun() {
    const r = newRun();
    this.save.run = r;
    if (this.tree('blessing')) { r.coins = 100; r.baits.push('cricket'); r.bait = 'cricket'; }
    r.coins = Math.max(r.coins, this.fx('headstart'));
    if (this.tree('secondrod')) r.traps = [newTrap(), newTrap()];
    if (r.traps.length >= 4) this.feat('crew2');
    if (this.tree('netmemory')) r.specials.push('net');
    if (this.tree('sealegs')) { r.zone = 'sea'; r.maxZone = 2; }
    else if (this.tree('skippond')) { r.zone = 'river'; r.maxZone = 1; }
    if (this.meta.keptFish.length) { r.aquarium = [...this.meta.keptFish]; if (!r.specials.includes('aquarium')) r.specials.push('aquarium'); }
    this.now = 0;
    this.nextGullAt = 10;
    this.nextFlotsamAt = TUNING.flotsam.firstAt;
    this.nextMawAt = 40;
    this.nextDecoyAt = 8;
    this.lastReelEnd = -99;
    this.epicTimes = [];
    this.curseWatch = null;
    this.income = [];
    this.fullHauls = [];
    this.resetWorld();
  }

  // ------------------------------------------------------------------ Tide Tree (GDD §8.4)

  /** Skill ranks owned in all (what the gates count). */
  ranksOwned(): number { return Object.values(this.meta.tree).reduce((a, r) => a + r, 0); }

  /** Pearls for the next rank of a skill; 0 when it is full. */
  nodeCost(id: string): number { return TREE_BY_ID[id].costs[this.tree(id)] ?? 0; }

  /** `owned` = every rank bought; a partly filled skill is `available` or `poor` like any other you can still buy. */
  nodeState(id: string): 'owned' | 'available' | 'locked' | 'poor' {
    const n = TREE_BY_ID[id], rank = this.tree(id);
    if (rank >= n.costs.length) return 'owned';
    if (rank === 0) {
      if (n.requires.length && !n.requires.some(q => { const r = parseReq(q); return this.tree(r.id) >= r.rank; })) return 'locked';
      if (n.minRanks && this.ranksOwned() < n.minRanks) return 'locked';
    }
    return this.meta.pearls >= this.nodeCost(id) ? 'available' : 'poor';
  }

  /** Buys the next rank. */
  buyNode(id: string): boolean {
    if (this.nodeState(id) !== 'available') return false;
    this.meta.pearls -= this.nodeCost(id);
    this.meta.tree[id] = this.tree(id) + 1;
    const max = TREE_BY_ID[id].costs.length;
    if (max >= 3 && this.tree(id) === max) this.feat('deeproots');
    if (this.ranksOwned() >= 50) this.feat('fullbloom');
    this.emit({ t: 'purchase', item: 'node:' + id });
    return true;
  }

  respecCost() { return this.run.firstCast ? RESPEC_COST : 0; }

  /** Refunds every rank except the centre. Free before the run's first cast. */
  respec(): boolean {
    const cost = this.respecCost();
    let refund = 0;
    for (const id of Object.keys(this.meta.tree)) {
      if (id === 'blessing') continue;
      for (let r = 0; r < this.tree(id); r++) refund += TREE_BY_ID[id]?.costs[r] ?? 0;
    }
    if (this.meta.pearls + refund < cost) return false;
    this.meta.tree = this.meta.tree.blessing ? { blessing: 1 } : {};
    this.meta.pearls += refund - cost;
    return true;
  }

  /** Re-applies start bonuses to a run that has not started yet (after buying nodes on the Tree screen). */
  refreshRunStart() {
    if (!this.run.firstCast && this.run.runCoins === 0) this.startRun();
  }

  // ------------------------------------------------------------------ background time (GDD §4.8)

  /** The tab was hidden and the browser paused the frame loop: run the game forward by the real time that passed
   *  (capped at 12 h). Big steps keep it fast; during a fight only the traps advance. Nothing fills while the game is closed. */
  fastForward(seconds: number) {
    let left = Math.min(seconds, 12 * 3600);
    const d = left > 600 ? 1 : 0.25;
    while (left > 0) {
      const dt = Math.min(d, left);
      left -= dt;
      if (this.reel || this.boss) { this.now += dt; this.updateTraps(dt); }
      else this.step(dt);
    }
  }

  // ------------------------------------------------------------------ Orders board (GDD §7.11)

  ordersOn() { return this.isRevealed('orders'); }

  private updateOrder() {
    if (!this.ordersOn()) {
      if (this.meta.prestiges > 0 || this.meta.stats.catches >= ORDERS.revealCatches) this.reveal('orders');
      return;
    }
    if (this.boss) return;
    const o = this.run.order;
    // An order of a kind that no longer exists (an older save) is replaced too.
    if (!o || o.zone !== this.run.zone || !(o.kind in ORDERS.weights)) this.newOrder();
  }

  private newOrder() {
    const rng = this.rngWorld;
    const pool = SPECIES.filter(s => s.zone === this.run.zone && !s.junk && !s.boss && s.weight > 0).sort((a, b) => b.weight - a.weight);
    const kinds = Object.keys(ORDERS.weights) as OrderKind[];
    const kind = kinds[rng.weighted(kinds.map(k => ORDERS.weights[k]))];
    const o: OrderState = { kind, zone: this.run.zone, target: 1, progress: 0, reward: 0 };
    if (kind === 'count') o.target = rng.int(ORDERS.count[0], ORDERS.count[1]);
    else if (kind === 'rarity') {
      const epic = rng.chance(0.35);
      o.rarity = epic ? EPIC : RARE;
      o.target = epic ? rng.int(ORDERS.rarityEpic[0], ORDERS.rarityEpic[1]) : rng.int(ORDERS.rarityRare[0], ORDERS.rarityRare[1]);
    } else if (kind === 'species') {
      const top = pool.slice(0, Math.max(1, Math.ceil(pool.length / 2)));
      const sp = top[rng.int(0, top.length - 1)];
      o.species = sp.id;
      o.target = sp === top[0] ? 3 : sp.weight >= top[top.length - 1].weight * 2 ? 2 : 1;
    } else if (kind === 'perfect') o.target = rng.int(ORDERS.perfect[0], ORDERS.perfect[1]);
    else o.target = rng.int(ORDERS.row[0], ORDERS.row[1]);
    // Reward by effort: the catches the order needs × the recent average player catch × a share.
    const E = ORDERS.effort;
    const totalW = pool.reduce((a, p) => a + p.weight, 0) || 1;
    const catches = kind === 'count' ? o.target
      : kind === 'rarity' ? o.target * (o.rarity === EPIC ? E.epic : E.rare)
      : kind === 'species' ? o.target * totalW / SPECIES_BY_ID[o.species!].weight
      : kind === 'perfect' ? o.target * E.perfect
      : o.target * E.row;
    const median = pool.length ? pool[Math.floor(pool.length / 2)].base : 1;
    const avg = this.recentCatchValues.length >= 5 ? this.recentCatchValues.reduce((a, v) => a + v, 0) / this.recentCatchValues.length : median * this.valueMult();
    o.reward = Math.max(1, Math.round((1 + this.fx('regulars')) * Math.max(ORDERS.rewardShare * catches * avg, ORDERS.floorCatches * median * this.valueMult())));
    this.run.order = o;
    this.emit({ t: 'order', order: o, done: false, pearl: false });
  }

  private orderCatch(r: CatchResult) {
    const o = this.run.order;
    if (!o || SPECIES_BY_ID[r.speciesId].junk) return;
    if (o.kind === 'count') this.orderProgress('count', 1);
    else if (o.kind === 'rarity' && r.rarity >= (o.rarity ?? RARE)) this.orderProgress('rarity', 1);
    else if (o.kind === 'species' && r.speciesId === o.species) this.orderProgress('species', 1);
  }

  private orderProgress(kind: OrderKind, n: number) {
    const o = this.run.order;
    if (!o || o.kind !== kind) return;
    o.progress += n;
    if (o.progress < o.target) return;
    this.addCoins(o.reward, true);
    this.run.ordersDone++;
    const pearl = this.run.ordersDone % ORDERS.pearlEvery === 0;
    if (pearl) this.meta.pearlsBanked += 1;
    this.run.order = null;
    this.emit({ t: 'order', order: o, done: true, pearl });
  }

  /** Swap the current order for a new one (no reward); limited by a cooldown. */
  skipOrder(): boolean {
    if (!this.run.order || this.run.runTime < this.run.orderSkipAt) return false;
    this.run.order = null;
    this.run.orderSkipAt = this.run.runTime + ORDERS.skipCooldown;
    this.newOrder();
    return true;
  }
  orderSkipLeft() { return Math.max(0, this.run.orderSkipAt - this.run.runTime); }

  // ------------------------------------------------------------------ reveals (GDD §7.10)

  private reveal(feature: string) {
    if (this.run.revealed.includes(feature)) return;
    this.run.revealed.push(feature);
    this.emit({ t: 'reveal', feature });
  }

  isRevealed(f: string) { return this.run.revealed.includes(f); }

  private updateReveals() {
    // Items appear once this run has EARNED half their cost, so spending as you go never hides them.
    const c = Math.max(this.run.runCoins, this.run.coins);
    for (const e of this.allShop()) {
      if (this.run.seen.includes(e.id)) continue;
      if (e.id === 'bait:worm') { continue; }
      if (e.id.startsWith('travel:') && e.cost === 0) continue;
      if (c >= e.cost * 0.5 || e.cost === 0 || e.owned) {
        this.run.seen.push(e.id);
        this.emit({ t: 'seen', item: e.id });
        if (e.tab === 'shop') this.reveal('tab:shop');
        if (e.tab === 'bait') { this.reveal('tab:bait'); if (!this.run.seen.includes('bait:worm')) this.run.seen.push('bait:worm'); }
        if (e.tab === 'gear') this.reveal('tab:gear');
        if (e.tab === 'travel') this.reveal('tab:travel');
      }
    }
    if (this.run.maxZone > 0) this.reveal('tab:travel');
    const species = Object.entries(this.meta.log).filter(([id, l]) => (l.marks & MARK.caught) && !SPECIES_BY_ID[id]?.junk).length;
    if (species >= 6 || this.meta.prestiges > 0) this.reveal('tab:log');
  }

  // ------------------------------------------------------------------ debug

  grant(c: number) { this.addCoins(c); }
}

function clamp(v: number, a: number, b: number) { return v < a ? a : v > b ? b : v; }

function turnTowards(cur: number, want: number, maxStep: number) {
  let d = want - cur;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return cur + Math.max(-maxStep, Math.min(maxStep, d));
}

/** For the UI: every tree node id in display order. */
export const TREE_IDS = TREE.map(n => n.id);
