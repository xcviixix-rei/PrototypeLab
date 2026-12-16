// Entry of the 3D styles' own file (assets/world3d.js): loaded only when one of them is chosen.
import { Diorama } from './diorama';
import { LowPoly } from './lowpoly';
import type { Renderer } from '../render/stage';

export function makeWorld(s: 'diorama' | 'lowpoly', c: HTMLCanvasElement): Renderer {
  return s === 'diorama' ? new Diorama(c) : new LowPoly(c);
}
