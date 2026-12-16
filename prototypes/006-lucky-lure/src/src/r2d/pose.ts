// How a figure (the angler or crew) stands this frame, as pack sprite frames. Shared by every art style.
import { FACE } from './pack';
import { TUNING } from '../data/tuning';
import type { Rod } from '../sim/game';
import type { Pose } from './sprites';

/** Animation timing in seconds (GDD §11.2): the cast wind-up and the idle fidget loops. */
const ANGLER_ANIM = { windUp: 0.09, fidgetLoop: 7, lookLoop: 9 };

export interface Mood { name: Pose; until: number; hop: number }
export interface FigurePose { pose: Pose; col: number; row: number; hop: number; jx: number; dip: number; wind: boolean; head: number }

/** The angler's reaction to a hook, a miss or a good catch. */
export function moodFor(name: string, t: number): Mood | null {
  if (name === 'hook') return { name: 'up', until: t + 0.18, hop: 0 };
  if (name === 'miss') return { name: 'slump', until: t + 0.9, hop: 0 };
  if (name === 'celebrate_small') return { name: 'up', until: t + 0.7, hop: 1 };
  if (name === 'celebrate_big') return { name: 'up', until: t + 1.6, hop: 2 };
  return null;
}

/** `rest` is the way the figure faces while fishing (the pack has a back view and two sides). */
export function figurePose(r: Rod, time: number, mood: Mood, rest: number = FACE.up): FigurePose {
  // Each figure runs on its own clock so the crew never move in step.
  const ph = time + r.index * 1.37;
  const moody = r.index === 0 && time < mood.until;
  let pose: Pose = 'hold', dip = Math.sin(ph * 2.6) > 0.35 ? 1 : 0, head = 0, jx = 0, hop = 0, wind = false;
  if (r.state === 'ready' || r.state === 'reveal' || r.state === 'recover') {
    pose = 'idle';
    // Idle fidgets on a 7-second loop: scratch under the hat, look left, look right.
    const f = ph % ANGLER_ANIM.fidgetLoop;
    if (f < 0.9) pose = 'scratch';
    else if (f > 3 && f < 3.9) head = -1;
    else if (f > 3.9 && f < 4.8) head = 1;
  }
  if (r.state === 'waiting') { const f = ph % ANGLER_ANIM.lookLoop; if (f > 5 && f < 6) head = Math.sign(Math.sin(r.index + 1.3)) || 1; }
  // A bite: the rod hand trembles.
  if (r.state === 'bite' || r.state === 'bitehold') { jx = Math.floor(time * 24) % 2; dip = 0; }
  if (r.state === 'casting') {
    if (r.stateT < ANGLER_ANIM.windUp) { pose = 'wind'; wind = true; }
    else if (r.stateT < TUNING.cast.flightTime * 0.4) pose = 'up';
    dip = 0;
  }
  if (r.state === 'landing' || r.state === 'reel') { pose = Math.floor(time * 9) % 2 ? 'hold' : 'hold2'; dip = Math.floor(time * 9) % 2; }
  if (moody) {
    pose = mood.name; dip = 0;
    if (mood.hop) {
      hop = Math.round(Math.abs(Math.sin(time * 14)) * 2 * mood.hop);
      // Cheering pumps the fists.
      if (pose === 'up') pose = Math.floor(time * 7) % 2 ? 'up' : 'up2';
    }
    // A miss shakes the head for the first half second.
    if (pose === 'slump' && mood.until - time > 0.4) head = Math.floor(time * 12) % 2 ? 1 : -1;
  }
  // The pack figure: facing the water while fishing, side views to glance around, facing the camera to
  // show off a catch. Reeling walks on the spot; casting uses the attack frame.
  let col: number = rest, row = 0;
  if (head) col = head < 0 ? FACE.left : FACE.right;
  if (pose === 'scratch') col = FACE.left;
  if (pose === 'hold' || pose === 'hold2') row = Math.floor(time * 8 + r.index) % 4;
  if (pose === 'wind' || pose === 'up') { row = 4; if (mood.hop && moody) { col = FACE.down; row = Math.floor(time * 7) % 2 ? 6 : 5; } }
  if (pose === 'up2') { col = FACE.down; row = 5; }
  if (pose === 'slump') { col = head < 0 ? FACE.left : head > 0 ? FACE.right : FACE.down; row = 0; }
  return { pose, col, row, hop, jx, dip, wind, head };
}
