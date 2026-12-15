export type ColorMode = 'light' | 'dark' | 'system';

export type ResolvedColorMode = 'light' | 'dark';

export const COLOR_MODES: readonly ColorMode[] = ['light', 'dark', 'system'];

export const COLOR_MODE_QUERY_PARAM = 'colorMode';

export interface SetColorModeOptions {
  persist?: boolean;
  syncQueryParam?: boolean;
}

export function isColorMode(value: unknown): value is ColorMode {
  return value === 'light' || value === 'dark' || value === 'system';
}
