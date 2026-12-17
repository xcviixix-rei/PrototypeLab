// The art styles in Settings, and the colours of the "Limited palette" one (GDD §11.6): six colours per zone, dark to light, plus red and gold
// kept for the things the player must see (the ring, the bobber, coins).
import type { ZoneId } from './species';

/** The styles drawn by three.js, loaded on first use. */
export type World3DStyle = 'diorama' | 'lowpoly' | 'clay' | 'toon' | 'retro' | 'felt' | 'brick';
export type ArtStyle = 'pixel' | 'limited' | 'side' | World3DStyle;

/** Settings → Art style, in menu order. */
export const ART_STYLES: { id: ArtStyle; name: string }[] = [
  { id: 'pixel', name: 'Full colour' },
  { id: 'limited', name: 'Limited palette' },
  { id: 'diorama', name: 'Pixel diorama (2.5D)' },
  { id: 'side', name: 'Side view' },
  { id: 'lowpoly', name: 'Low-poly 3D' },
  { id: 'clay', name: 'Claymation' },
  { id: 'toon', name: 'Cartoon sea' },
  { id: 'retro', name: 'Retro 3D' },
  { id: 'felt', name: 'Felt and wool' },
  { id: 'brick', name: 'Toy bricks' },
];

export interface Palette {
  ink: string; deep: string; water: string; leaf: string; light: string; cream: string;
  red: string; gold: string;
}

export const PALETTES: Record<ZoneId, Palette> = {
  pond: { ink: '#12211f', deep: '#1b4a4c', water: '#2f7f78', leaf: '#7fb35a', light: '#d3dd7c', cream: '#f8f3d2', red: '#e2502f', gold: '#ffc53d' },
  river: { ink: '#1d1a2c', deep: '#274463', water: '#3f7f9c', leaf: '#c98a4e', light: '#eec27c', cream: '#fdf1d6', red: '#d8402f', gold: '#ffd23d' },
  sea: { ink: '#0f1a3a', deep: '#1f4483', water: '#2f7fc0', leaf: '#62bfc8', light: '#b9e6cf', cream: '#fdf6e0', red: '#e8503a', gold: '#ffc53d' },
  deep: { ink: '#080c1e', deep: '#15284f', water: '#25547e', leaf: '#4f97a3', light: '#a4d6bd', cream: '#f4efcf', red: '#e8503a', gold: '#ffc53d' },
  abyss: { ink: '#0d0717', deep: '#2b1449', water: '#50287c', leaf: '#9257b4', light: '#dc9fd8', cream: '#faeaf2', red: '#ff5a5a', gold: '#ffc53d' },
};
