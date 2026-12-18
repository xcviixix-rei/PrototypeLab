import type { EnemyId, MoveId } from '../data/types';

/** Input mask for one step. L/R are held; the others are "pressed this step". */
export const IN = { L: 1, R: 2, JUMP: 4, HIT: 8, BURN: 16, SWAP: 32 } as const;

export interface Slot { move: MoveId; uses: number }

export interface Act {
  type: 'attack' | 'dash' | 'slam' | 'stomp' | 'pull' | 'charge';
  move: MoveId | 'shove' | null;
  t: number;
  dur: number;
  impact: number;
  done: boolean;
  dir: 1 | -1;
  /** attack: this swing spent the move's last use. */
  last?: boolean;
  /** The Old Master showed this very move when the swing began: the hit does nothing to him. */
  parry?: boolean;
  /** pull: start, destination and destination platform. */
  sx?: number; sy?: number; tx?: number; ty?: number; tp?: number;
}

/** A flying knife. `mine` = thrown by the player; otherwise `owner` is the enemy id that threw it. */
export interface Proj { id: number; x: number; y: number; vx: number; left: number; mine: boolean; owner: number; dmg: number; hit: number[]; /** parried by The Old Master (he showed this move when it was thrown) */ parry?: boolean }

/** A bomb: lobbed by a Bomber (`mine` false, hurts you and enemies) or by you (`mine` true, hurts enemies only). */
export interface Bomb { id: number; x: number; y: number; vx: number; vy: number; grounded: boolean; plat: number; fuse: number; fuseMax: number; mine: boolean; owner: number; dmg: number; parry?: boolean }

export interface Player {
  x: number; y: number; vx: number; vy: number;
  facing: 1 | -1;
  onGround: boolean;
  plat: number;
  hp: number;
  invuln: number;
  hurt: number;
  coyote: number;
  slots: [Slot | null, Slot | null]; // [active, held]
  /** Gauntlet boost: a third slot (null while empty or when the boost is not taken). */
  third: Slot | null;
  act: Act | null;
  safeX: number; safeY: number;
  animT: number;
  burnFx: number; // ticks left of a burn flash (high jump has no Act)
  /** Light Feet: one more jump in the air after a burn. */
  extraJump: number;
  /** Blast jump: forward speed kept until landing. */
  kickVx: number;
  /** The platform last stood on and where on it (platforms may move). */
  safePlat: number; safeRel: number;
  maxHp: number;
  /** Quick Swap: the next hit has no wind-up. */
  quick: boolean;
  /** Ticks left in which a Swap lets you through a fence. */
  fencePass: number;
}

export type EState = 'idle' | 'approach' | 'warn' | 'strike' | 'recover' | 'hurt' | 'stun' | 'air' | 'dead';

export interface Enemy {
  id: number;
  spawn: number; // index into level.enemies, -1 for helpers
  kind: EnemyId;
  x: number; y: number; vx: number; vy: number;
  facing: 1 | -1;
  hp: number; maxHp: number;
  state: EState;
  t: number;
  plat: number;
  optional: boolean;
  aggro: boolean;
  hitDone: boolean;
  thrown: boolean;
  thrownPaid: boolean;
  launched: boolean;
  hitSet: number[];
  flash: number;
  respawnLeft: number;
  dropsGiven: number;
  /** Stun length in ticks (0 = the slam's). */
  stunT: number;
  /** Traded places with the player's Swap. */
  swapped: boolean;
  /** Shield Cop: ticks of the turn in progress; ticks the shield stays knocked aside; ticks of block flash (drawing). */
  turnT: number;
  /** Hits taken since its last attack (see EnemyDef.fedUp). */
  hitsIn: number; shieldOff: number; blockT: number;
  /** Copying enemies: the move shown over its head, and the move whose enemy version its attack uses (locked from the start of its warning to the end of its strike). */
  show: MoveId | null; copy: MoveId | null;
  /** Mimic: ticks the shown move stays locked because of your own swing. */
  lockT: number;
  /** Elite: its pair of moves and which one is next. */
  pair: [MoveId, MoveId] | null; pi: 0 | 1;
  /** The Collector: the move he took from you (with its uses) and where he is in his own Jab, Whip, Bash cycle. */
  stolen: { move: MoveId; uses: number } | null; ci: number;
  /** Gauntlet boost: already bounced once after a throw. */
  bounced: boolean;
}

export type SimEvent =
  | { t: 'swing'; move: string }
  | { t: 'hit'; x: number; y: number; dmg: number; move: string }
  | { t: 'whiff'; move: string }
  | { t: 'kill'; x: number; y: number; kind: EnemyId; how: string; burn: boolean }
  | { t: 'steal'; move: MoveId; x: number; y: number; refill: boolean; drop: boolean }
  | { t: 'burn'; move: MoveId }
  | { t: 'swap' }
  | { t: 'jump' }
  | { t: 'land' }
  | { t: 'warn'; kind: EnemyId; x: number; y: number }
  | { t: 'strike'; kind: EnemyId; x: number; y: number; dir: 1 | -1; copy: MoveId | null }
  | { t: 'playerHurt' }
  | { t: 'lose'; move: MoveId; x: number; y: number }
  | { t: 'pit'; who: 'player' | 'enemy'; x: number }
  | { t: 'slam'; x: number; y: number }
  | { t: 'throwHit'; x: number; y: number }
  | { t: 'refuse'; move: MoveId }
  | { t: 'pull'; x1: number; y1: number; x2: number; y2: number }
  | { t: 'swapPlaces'; x1: number; y1: number; x2: number; y2: number }
  | { t: 'block'; x: number; y: number; move: string; why: string }
  | { t: 'boom'; x: number; y: number; r: number; mine: boolean }
  | { t: 'bombLob'; x: number; y: number }
  | { t: 'returned'; x: number; y: number }
  | { t: 'charge' }
  | { t: 'lash'; x: number; y: number }
  | { t: 'respawn'; kind: EnemyId }
  | { t: 'helper'; kind: EnemyId }
  | { t: 'wave'; x: number; y: number; dir: 1 | -1; reach: number; mine: boolean }
  | { t: 'parry'; x: number; y: number }
  | { t: 'stillness' }
  | { t: 'crumble'; id: string; phase: 'shake' | 'fall' | 'back'; x0: number; x1: number; y: number }
  | { t: 'fence'; id: string; phase: 'warn' | 'on' | 'off' | 'hit'; x: number; y0: number; y1: number }
  | { t: 'note'; text: string }
  | { t: 'win' }
  | { t: 'dead' };

/** One entry of the kill order: a finished enemy ('k') or a burned move ('b'). */
export interface OrderTok { k: 'k' | 'b'; id: string; spawn: number; optional: boolean }
