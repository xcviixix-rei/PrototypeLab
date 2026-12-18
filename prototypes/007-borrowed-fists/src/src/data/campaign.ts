/** Districts and the gates between them. Phase 3 adds D4 and D5 by appending to DISTRICTS. */
export interface DistrictDef {
  id: string;
  name: string;
  blurb: string;
  /** Medal points (all stages up to and including this district's rooms) needed to open its boss. */
  bossPoints: number;
  boss: string;
}

export const DISTRICTS: DistrictDef[] = [
  { id: 'D1', name: 'Back Alleys', blurb: 'Finish an enemy to take its move. Hit with it, or burn it for a burst of movement.', bossPoints: 9, boss: 'd1-boss' },
  { id: 'D2', name: 'Rooftops', blurb: 'Pits everywhere. Whips reach across gaps; knives swap places. Falling costs a heart.', bossPoints: 20, boss: 'd2-boss' },
  { id: 'D3', name: 'Night Train', blurb: 'Shields block the front: get behind them. Bombs hurt everyone. Some floors slide.', bossPoints: 32, boss: 'd3-boss' },
  { id: 'D4', name: 'Old Dojo', blurb: 'Monks hit a whole line and freeze time. Mimics copy your move. Floors crumble. The Old Master parries your last move.', bossPoints: 45, boss: 'd4-boss' },
  { id: 'D5', name: 'The Tower', blurb: 'Elites fight with a fixed pair of moves. Lifts, and beams that only a Dash or a Swap passes. The Collector takes what you hold.', bossPoints: 58, boss: 'd5-boss' },
];
