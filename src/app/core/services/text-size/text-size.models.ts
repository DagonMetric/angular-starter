export type TextSize = 'small' | 'default' | 'large';

export const TEXT_SIZES: readonly TextSize[] = ['small', 'default', 'large'];

export function isTextSize(value: unknown): value is TextSize {
  return value === 'small' || value === 'default' || value === 'large';
}
