/** The "no thinking" player: walks to the nearest enemy and mashes Hit; never burns, swaps or dodges.
 *  If it earns gold, the room does not reward choosing a kill order. Jumps only when the target is higher or a pit is ahead.
 *  Used by `npm run routes` (the masher column). */
import type { Level } from '../src/data/types';
import { IN, Sim } from '../src/sim/sim';

/** Times of 12 masher styles (reach x mash speed); Infinity = died or got stuck. */
export function mash(l: Level): number[] {
  const out: number[] = [];
  for (const reach of [40, 50, 60]) for (const every of [8, 11, 15, 20]) {
    const s = new Sim(l); let lastHit = -99;
    for (let i = 0; i < 120 * 90 && s.status === 'running'; i++) {
      const p = s.p;
      const d = (e: { x: number; y: number }) => Math.abs(e.x - p.x) + 3 * Math.abs(e.y - p.y);
      const e = s.enemies.filter(q => q.hp > 0 && q.state !== 'dead').sort((a, b) => d(a) - d(b))[0];
      let m = 0;
      if (e) {
        const dx = e.x - p.x, r = p.slots[0] ? reach : 34;
        if (dx > r || (dx > 0 && p.facing < 0)) m |= IN.R;
        if (dx < -r || (dx < 0 && p.facing > 0)) m |= IN.L;
        const ahead = p.x + Math.sign(dx) * 20;
        const pit = p.onGround && !l.platforms.some(q => Math.abs(q.y - p.y) < 6 && ahead >= q.x0 && ahead <= q.x1);
        if ((pit || e.y < p.y - 40) && p.onGround && i % 12 === 0) m |= IN.JUMP;
        if (Math.abs(dx) <= r + 8 && Math.sign(dx) === p.facing && i - lastHit >= every) { m |= IN.HIT; lastHit = i; }
      }
      s.step(m); s.events.length = 0;
    }
    out.push(s.status === 'won' ? s.time : Infinity);
  }
  return out;
}
