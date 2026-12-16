/** Sizes of the interface (GDD §10.4). It is drawn for a window of `w` x `h` and grows or shrinks with the real one. */
export const UI_BASE = { w: 1280, h: 720, min: 0.8 };
export const UI_SIZES = [{ id: 'small', name: 'Small', k: 0.8 }, { id: 'normal', name: 'Normal', k: 1 }, { id: 'large', name: 'Large', k: 1.2 }, { id: 'huge', name: 'Huge', k: 1.4 }] as const;
export type UiSize = (typeof UI_SIZES)[number]['id'];
/** The smallest layout, in interface pixels, that menus still fit in: a bigger size setting stops there.
 *  Below `narrow` the tabs move right to clear the Net and Sonar; below `short` the streak bar shrinks. */
export const UI_FIT = { w: 860, h: 500, narrow: 1130, short: 660 };
