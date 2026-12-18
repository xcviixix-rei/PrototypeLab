/** Art themes: only what is drawn changes. Ids and menu names follow DESIGN.md ("Art themes"). */
export type ThemeId = 'six' | 'bit8' | 'beach' | 'office' | 'nineties' | 'samurai';

export const THEMES: readonly { id: ThemeId; name: string }[] = [
  { id: 'six', name: 'Six colours' },
  { id: 'bit8', name: '8-bit console' },
  { id: 'beach', name: 'Beach cartoon' },
  { id: 'office', name: 'Office rage' },
  { id: 'nineties', name: '90s digitised' },
  { id: 'samurai', name: 'Samurai duel' },
];

export const DEFAULT_THEME: ThemeId = 'six';
export const isThemeId = (v: unknown): v is ThemeId => THEMES.some(t => t.id === v);
export const themeName = (id: ThemeId): string => THEMES.find(t => t.id === id)?.name ?? id;
