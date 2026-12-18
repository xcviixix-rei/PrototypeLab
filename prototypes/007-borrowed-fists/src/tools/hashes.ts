/** Prints simHash of every stage: run before and after a change to prove the sim did not move. */
import { LEVELS } from '../src/data/levels';
import { simHash } from '../src/data/hash';
for (const l of LEVELS) console.log(l.id, simHash(l));
