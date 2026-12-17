// Entry of the 3D styles' own file (assets/world3d.js): loaded only when one of them is chosen.
import { Diorama } from './diorama';
import { LowPoly } from './lowpoly';
import { Clay } from './clay';
import { Toon } from './toon';
import { Retro } from './retro';
import { Felt } from './felt';
import { Brick } from './brick';
import type { Renderer } from '../render/stage';
import type { World3DStyle } from '../data/palettes';

export function makeWorld(s: World3DStyle, c: HTMLCanvasElement): Renderer {
  return new ({ diorama: Diorama, lowpoly: LowPoly, clay: Clay, toon: Toon, retro: Retro, felt: Felt, brick: Brick }[s])(c);
}
