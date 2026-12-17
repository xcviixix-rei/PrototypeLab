// Zones (GDD §6).
import type { ZoneId } from './species';

export interface ZoneDef {
  id: ZoneId;
  index: number;
  name: string;
  travelCost: number;
  /** Tree node required to travel here (GDD §8.4 gates), if any. */
  gate?: string;
  /** Visual palette for the renderer. */
  water: { shallow: string; deep: string; foam: string };
  sky: { top: string; bottom: string };
  fog: string;
  sun: { color: string; intensity: number };
  ambient: number;
}

export const ZONES: ZoneDef[] = [
  {
    id: 'pond', index: 0, name: 'The Pond', travelCost: 0,
    water: { shallow: '#5ec8b4', deep: '#1f7a78', foam: '#f2fff8' },
    sky: { top: '#7cc4ff', bottom: '#fff3d6' }, fog: '#cfe9e0',
    sun: { color: '#fff1d0', intensity: 2.4 }, ambient: 0.9,
  },
  {
    id: 'river', index: 1, name: 'The River', travelCost: 5000,
    water: { shallow: '#6fd0e0', deep: '#24708e', foam: '#ffffff' },
    sky: { top: '#9fd6ff', bottom: '#e8f6ff' }, fog: '#d4ecf0',
    sun: { color: '#e8f4ff', intensity: 2.2 }, ambient: 0.95,
  },
  {
    id: 'sea', index: 2, name: 'The Sea', travelCost: 1.5e6,
    water: { shallow: '#3fd0d8', deep: '#0b5a8a', foam: '#ffffff' },
    sky: { top: '#3fa4ff', bottom: '#d8f2ff' }, fog: '#bfe4f4',
    sun: { color: '#ffffff', intensity: 2.8 }, ambient: 1.0,
  },
  {
    id: 'deep', index: 3, name: 'The Deep Sea', travelCost: 50e6, gate: 'divingbell',
    water: { shallow: '#103a5a', deep: '#020a18', foam: '#6ad0ff' },
    sky: { top: '#02040c', bottom: '#0c1a30' }, fog: '#050c18',
    sun: { color: '#4060a0', intensity: 0.3 }, ambient: 0.25,
  },
  {
    id: 'abyss', index: 4, name: 'The Abyss', travelCost: 800e6, gate: 'pressurehull',
    water: { shallow: '#0a0618', deep: '#000000', foam: '#ff60e0' },
    sky: { top: '#000000', bottom: '#0a0418' }, fog: '#020008',
    sun: { color: '#5030a0', intensity: 0.15 }, ambient: 0.15,
  },
];

export const ZONE_BY_ID = Object.fromEntries(ZONES.map(z => [z.id, z])) as Record<ZoneId, ZoneDef>;

/** The six trap spots (GDD §4.8), world metres: buoy positions near the edges of the water, clear of the dock,
 *  the boat and the busy middle of the cast lanes. They sit inside the Pond's shoreline, so one set serves every zone. */
export const TRAP_SPOTS: { x: number; z: number }[] = [
  { x: -7.6, z: -3.7 }, { x: 7.6, z: -3.7 },
  { x: -11.4, z: -8.2 }, { x: 11.4, z: -8.2 },
  { x: -9.4, z: -15.2 }, { x: 9.4, z: -15.2 },
];
/** Zone index each trap (#1..#6) first appears in the Gear tab. */
export const TRAP_ZONE = [0, 0, 1, 2, 3, 4];
