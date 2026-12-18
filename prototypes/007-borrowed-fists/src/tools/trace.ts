// Debug helper: node tools/trace.ts <level> <order> [burns] — prints the bot's fight second by second.
import { levelById } from '../src/data/levels';
import { runPlan } from './bot';
import * as simMod from '../src/sim/sim';
const [id, ord, burns] = process.argv.slice(2);
const lvl = levelById(id);
const orig = simMod.Sim.prototype.step;
let n = 0;
simMod.Sim.prototype.step = function (this: simMod.Sim, m: number) {
  orig.call(this, m);
  if (n++ % 12 === 0) {
    const p = this.p;
    console.log((this.tick / 120).toFixed(2), `P x${p.x.toFixed(0)} y${p.y.toFixed(0)} hp${p.hp} ${p.act?.type ?? ''} ${p.slots.map(s => s ? s.move + s.uses : '-').join('/')}`,
      this.enemies.filter(e => e.state !== 'dead').map(e => `${e.kind[0]}${e.spawn}@${e.x.toFixed(0)}:${e.state}${e.hp}`).join(' '), m);
  }
};
const r = runPlan(lvl, { order: ord.split(',').map(Number), burns: (burns ? burns.split(',') : []) as any }, 20);
console.log(r.won, r.time);
