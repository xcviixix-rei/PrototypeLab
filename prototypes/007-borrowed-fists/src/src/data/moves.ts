import type { MoveId } from './types';

export interface MoveDef {
  id: MoveId | 'shove';
  name: string;
  burnName: string;
  color: string;
  from: string;
}

export const MOVES: Record<MoveId | 'shove', MoveDef> = {
  shove: { id: 'shove', name: 'Shove', burnName: '', color: '#c9ced6', from: 'nobody' },
  jab: { id: 'jab', name: 'Jab', burnName: 'Dash', color: '#ef4b52', from: 'Boxer' },
  kick: { id: 'kick', name: 'Launch Kick', burnName: 'High Jump', color: '#f4c20d', from: 'Kicker' },
  whip: { id: 'whip', name: 'Whip', burnName: 'Pull', color: '#3fcf6d', from: 'Chain Thug' },
  knife: { id: 'knife', name: 'Knife', burnName: 'Swap', color: '#b46cff', from: 'Knifer' },
  bash: { id: 'bash', name: 'Bash', burnName: 'Charge', color: '#8fb4e0', from: 'Shield Cop' },
  bomb: { id: 'bomb', name: 'Bomb', burnName: 'Blast Jump', color: '#ff8a1f', from: 'Bomber' },
  palm: { id: 'palm', name: 'Palm', burnName: 'Stillness', color: '#f1efe6', from: 'Monk' },
  throw: { id: 'throw', name: 'Throw', burnName: 'Slam', color: '#4a86ff', from: 'Wrestler' },
};

export const MOVE_ORDER: MoveId[] = ['jab', 'kick', 'throw', 'whip', 'knife', 'bash', 'bomb', 'palm'];
