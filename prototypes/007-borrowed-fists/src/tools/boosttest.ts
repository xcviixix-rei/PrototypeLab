/** Sanity check of the Gauntlet's sim options: each boost does what it says. Run: npx tsx tools/boosttest.ts */
import { levelById } from '../src/data/levels';
import { Sim } from '../src/sim/sim';
const L = levelById('d1-1');
const ok = (n: string, c: boolean) => console.log(c ? 'ok  ' : 'FAIL', n);
let s = new Sim(L, [], { hp: 2, maxHp: 5, enemyHp: 2, startJab: true, useBonus: { jab: 1 }, third: true });
ok('hearts carry', s.p.hp === 2 && s.p.maxHp === 5);
ok('enemy hp +2', s.enemies[0].hp === 1 + 2 || s.enemies[0].maxHp >= 3);
ok('start jab with bonus', s.p.slots[0]?.move === 'jab' && s.p.slots[0].uses === 4);
s.giveMove('kick', false, 0, 0); s.giveMove('whip', false, 0, 0);
ok('third slot', s.p.slots[1]?.move === 'kick' && s.p.third?.move === 'whip');
s.step(32); // swap
ok('swap cycles', s.p.slots[0]?.move === 'kick' && s.p.slots[1]?.move === 'whip' && s.p.third?.move === 'jab');
s = new Sim(L, [], { stealHeal: true, hp: 1, maxHp: 3 });
for (let i = 0; i < 12; i++) s.giveMove('jab', false, 0, 0);
ok('12 steals heal', s.p.hp === 2);
s = new Sim(L, [], { hearts: 5 }); ok('assist hearts', s.p.hp === 5 && s.p.maxHp === 5);
s = new Sim(L); ok('default 3 hearts', s.p.hp === 3 && !s.p.third);
