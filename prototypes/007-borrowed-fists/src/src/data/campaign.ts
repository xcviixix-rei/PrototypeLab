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
  { id: 'D2', name: 'Rooftops', blurb: 'Pits everywhere. Whips reach across gaps, knives swap places. Falling costs a heart.', bossPoints: 20, boss: 'd2-boss' },
  { id: 'D3', name: 'Night Train', blurb: 'Shields stop hits from the front: get behind them. Bombs hurt everyone. The floors move.', bossPoints: 32, boss: 'd3-boss' },
  { id: 'D4', name: 'Old Dojo', blurb: 'Monks hit everyone in a line and can freeze time. Mimics copy the move you hold. Floors crumble. The Old Master parries whatever you used last.', bossPoints: 45, boss: 'd4-boss' },
  { id: 'D5', name: 'The Tower', blurb: 'Elites fight with a fixed pair of moves. Lifts carry the fight upward. Laser fences only a Dash or a Swap will pass. The Collector takes what you hold.', bossPoints: 58, boss: 'd5-boss' },
];
