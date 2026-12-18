import { DISTRICTS } from '../data/campaign';
import { LEVELS } from '../data/levels';
import { TECHS, TECH_BY_ID, type DeedId, type TechId } from '../data/techniques';
import type { Level } from '../data/types';
import type { Sim } from '../sim/sim';
import { MEDALS } from '../data/medals';
import { commit, save } from './save';

/** The hidden Master time of a stage: the route bot's best, rounded up to 0.1 s. Shown only once the stage has gold. */
export const masterTime = (id: string): number | null => { const m = MEDALS[id]; return m ? Math.ceil(m.botBest * 10 - 1e-9) / 10 : null; };
export const hasGold = (id: string): boolean => (save.stages[id]?.medal ?? 0) === 3 && !save.stages[id]?.assistOnly;
export const masterCount = (): number => Object.values(save.stages).filter(r => r.master).length;
/** Attempts without gold before the results screen offers a hint. */
export const HINT_AFTER = 8;

export const medalOf = (id: string): number => save.stages[id]?.medal ?? 0;
export const districtIndex = (id: string): number => DISTRICTS.findIndex(d => d.id === id);
export const levelsOf = (district: string): Level[] => LEVELS.filter(l => l.district === district);

/** A district opens when the boss of the one before it has been beaten. */
export function districtOpen(district: string): boolean {
  const i = districtIndex(district);
  return i <= 0 || !!save.stages[DISTRICTS[i - 1].boss];
}

/** Medal points counted for a district's boss: every stage of the earlier districts (their bosses too) plus this district's rooms. */
export function gate(district: string): { have: number; need: number } {
  const i = districtIndex(district);
  let have = 0;
  for (const l of LEVELS) {
    const li = districtIndex(l.district);
    if (li < i || (li === i && l.index <= 7)) have += medalOf(l.id);
  }
  return { have, need: DISTRICTS[i].bossPoints };
}

/** The assist option "no medal gates" opens every boss whose district is open. */
export const levelOpen = (l: Level): boolean => districtOpen(l.district) && (l.index < 8 || save.settings.assist.gates || gate(l.district).have >= gate(l.district).need);
export const lockReason = (l: Level): string => {
  if (!districtOpen(l.district)) { const d = DISTRICTS[districtIndex(l.district) - 1]; return `Beat the boss of ${d.name} to open this district.`; }
  const g = gate(l.district);
  return `Needs ${g.need} medal points (you have ${g.have}).`;
};

/** One technique slot, a second once The Twins are beaten. */
export const techSlots = (): number => 1 + (save.stages['d2-boss'] ? 1 : 0);

export function deedValue(d: DeedId): number {
  if (d === 'clearD1') return save.stages['d1-boss'] ? 1 : 0;
  if (d === 'clearD2') return save.stages['d2-boss'] ? 1 : 0;
  if (d === 'gold') return Object.values(save.stages).filter(r => r.medal === 3).length;
  return save.deeds[d];
}

/** Marks every technique whose condition is met. Returns the ones unlocked just now. */
export function checkUnlocks(): TechId[] {
  const added: TechId[] = [];
  for (const t of TECHS) {
    if (save.tech.unlocked.includes(t.id) || deedValue(t.deed) < t.need) continue;
    save.tech.unlocked.push(t.id); save.tech.fresh.push(t.id); added.push(t.id);
  }
  return added;
}

/** Adds one finished attempt's counts to the saved deeds (a win, a death or a restart all count). */
export function addDeeds(sim: Sim, won: boolean): void {
  const d = save.deeds, s = sim.stats;
  d.burns += sim.burns; d.refills += s.refills; d.pits += s.pits; d.air += s.air; d.burnKills += s.burnKills;
  if (s.steal3) d.steal3 = 1;
  d.hearts += sim.hitsTaken;
  save.totals.finishes += sim.order.filter(o => o.k === 'k' && !o.optional).length;
  for (const [m, n] of Object.entries(sim.moveUse)) save.totals.moves[m] = (save.totals.moves[m] ?? 0) + (n ?? 0);
  if (won && s.moveSwings === 0 && sim.burns === 0) { d.shoveRoom = 1; if (sim.level.district === 'D3') d.shoveD3 = 1; }
}

export function progressText(id: TechId): string {
  const t = TECH_BY_ID[id], v = deedValue(t.deed);
  return t.need > 1 ? `${Math.min(v, t.need)} / ${t.need}` : v >= t.need ? 'done' : 'not yet';
}

/** Toggles a technique on or off; when every slot is full the oldest one is replaced. Returns a short message. */
export function toggleEquip(id: TechId): string {
  const eq = save.tech.equipped, i = eq.indexOf(id);
  if (i >= 0) { eq.splice(i, 1); commit(); return `${TECH_BY_ID[id].name} unequipped.`; }
  if (!save.tech.unlocked.includes(id)) return 'Not unlocked yet.';
  let msg = `${TECH_BY_ID[id].name} equipped.`;
  // Thick Skin and One Trick exclude each other
  const rival: TechId | null = id === 'thickSkin' ? 'oneTrick' : id === 'oneTrick' ? 'thickSkin' : null;
  if (rival && eq.includes(rival)) { eq.splice(eq.indexOf(rival), 1); msg = `${TECH_BY_ID[id].name} equipped, replacing ${TECH_BY_ID[rival].name} (they cannot be used together).`; }
  while (eq.length >= techSlots()) { const out = eq.shift()!; msg = `${TECH_BY_ID[id].name} equipped, replacing ${TECH_BY_ID[out].name}.`; }
  eq.push(id); commit(); return msg;
}

/** The techniques the next attempt uses (only unlocked ones, no more than the slots allow). */
export function activeTech(): TechId[] {
  const list = save.tech.equipped.filter(t => save.tech.unlocked.includes(t)).slice(0, techSlots());
  return list.includes('thickSkin') && list.includes('oneTrick') ? list.filter(t => t !== 'oneTrick') : list;
}
