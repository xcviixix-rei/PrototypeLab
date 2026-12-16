// Entry of the 3D styles' own file (assets/world3d.js): loaded only when one of them is chosen.
import { Diorama } from './diorama';
import { LowPoly } from './lowpoly';
import { Clay } from './clay';
import type { Renderer } from '../render/stage';
import type { World3DStyle } from '../data/palettes';

export function makeWorld(s: World3DStyle, c: HTMLCanvasElement): Renderer {
  return s === 'diorama' ? new Diorama(c) : s === 'clay' ? new Clay(c) : new LowPoly(c);
}
