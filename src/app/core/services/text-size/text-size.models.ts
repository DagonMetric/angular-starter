export type TextSize = 'small' | 'default' | 'large';

export const TEXT_SIZES: readonly TextSize[] = ['small', 'default', 'large'];

export const TEXT_SIZE_QUERY_PARAM = 'textSize';

export interface SetTextSizeOptions {
  persist?: boolean;
  syncQueryParam?: boolean;
}

export function isTextSize(value: unknown): value is TextSize {
  return value === 'small' || value === 'default' || value === 'large';
}
