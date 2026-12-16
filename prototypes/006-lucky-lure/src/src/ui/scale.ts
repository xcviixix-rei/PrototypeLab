// The interface is laid out in its own pixels and scaled as one layer, so it keeps its share of the window
// at any size (GDD §10.4). Everything that mixes mouse or world positions with HUD elements converts here.
import { UI_BASE, UI_FIT, UI_SIZES, type UiSize } from '../data/ui';

let scale = 1, size: UiSize = 'normal';

/** Window pixels per interface pixel. */
export const uiScale = () => scale;
/** A point in the window, in interface pixels. */
export const toUi = (p: { x: number; y: number }) => ({ x: p.x / scale, y: p.y / scale });
/** Where an element is, in interface pixels. */
export function uiBox(e: Element) { const r = e.getBoundingClientRect(), k = 1 / scale; return { x: r.left * k, y: r.top * k, w: r.width * k, h: r.height * k }; }

export function fitUi(to: UiSize = size) {
  size = to;
  const w = window.innerWidth, h = window.innerHeight, k = UI_SIZES.find(s => s.id === size)?.k ?? 1;
  const auto = Math.max(UI_BASE.min, Math.min(w / UI_BASE.w, h / UI_BASE.h));
  scale = Math.min(auto * k, Math.max(UI_BASE.min, Math.min(w / UI_FIT.w, h / UI_FIT.h)));
  const ui = document.getElementById('ui')!, root = document.documentElement.style;
  ui.style.width = `${w / scale}px`; ui.style.height = `${h / scale}px`; ui.style.transform = `scale(${scale})`;
  ui.classList.toggle('narrow', w / scale < UI_FIT.narrow); ui.classList.toggle('short', h / scale < UI_FIT.short);
  root.setProperty('--ui-scale', String(scale)); root.setProperty('--uw', `${w / scale / 100}px`); root.setProperty('--uh', `${h / scale / 100}px`);
}
window.addEventListener('resize', () => fitUi());
