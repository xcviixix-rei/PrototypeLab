import type { EnemyId } from './types';

/** Content only (no rules): the card shown the first time an enemy type appears, and the card before a district's first room. */
export interface EnemyIntro { line: string; advice: string; /** what finishing it gives, when it is not just its move */ gives?: string }

export const ENEMY_INTRO: Partial<Record<EnemyId, EnemyIntro>> = {
  boxer: { line: 'Quick hands, short reach.', advice: 'Its red zone is small. Step back as the ! fills, then hit.' },
  kicker: { line: 'Slow to start. The kick reaches high.', advice: 'You cannot jump this kick: step out of range, or finish it first.' },
  wrestler: { line: 'Heavy, and it will not be interrupted.', advice: 'The grab only works on the ground. Jump it, then hit from above.' },
  chain: { line: 'Whips you from far away, and hits its friends too.', advice: 'Stand so another enemy is in the whip\'s line.' },
  knifer: { line: 'Throws a knife straight across the room.', advice: 'Watch the dotted line, then jump it or step out of its path.' },
  shield: { line: 'The shield stops every hit from the front.', advice: 'Get behind it or hit it from above. Bash knocks the shield aside.' },
  bomber: { line: 'Lobs a bomb at the spot where you stand.', advice: 'Leave the ring. The bomb goes off after a second and hurts everyone.' },
  monk: { line: 'Its palm hits everyone in a long line.', advice: 'Keep out of the line, or burn his Palm for Stillness: the room slows down.' },
  mimic: { line: 'Shows the move you hold and attacks with it.', advice: 'Hold a slow move and its attack is easy to read.', gives: 'The move it was showing' },
  elite: { line: 'Cannot be interrupted. Fights with a fixed pair of moves.', advice: 'The lit icon over its head is the move it uses next.', gives: 'Both of its moves' },
};

export interface DistrictIntro { line: string; idea: string }

export const DISTRICT_INTRO: Record<string, DistrictIntro> = {
  D1: { line: 'Rain on the bricks. One parcel to find, and nobody to ask.', idea: 'Finish an enemy to take its move. Hit with it, or burn it for a burst of movement.' },
  D2: { line: 'Above the alleys the city never sleeps, and neither does the wind.', idea: 'Pits: falling costs a heart. Whips reach across gaps; knives swap places.' },
  D3: { line: 'The night train runs to the old quarter. Every carriage has someone waiting.', idea: 'Shields block the front. Bombs hurt everyone. Some floors slide.' },
  D4: { line: 'An old dojo behind the station. Lanterns lit, nobody home.', idea: 'Monks hit a whole line. Mimics copy your move. Floors crumble.' },
  D5: { line: 'The Tower: forty floors of people who bought other people\'s styles.', idea: 'Elites fight in pairs of moves. Lifts carry the fight up. Beams stop all but a Dash or a Swap.' },
};
