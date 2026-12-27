import { STARTER_EN_TRANSLATIONS } from './en';
import { STARTER_MY_TRANSLATIONS } from './my';

function extractPlaceholders(value: string): string[] {
  return [...value.matchAll(/\{\{\s*([a-zA-Z0-9._-]+)\s*\}\}/g)].map((m) => m[1]).sort();
}

describe('Starter base i18n dictionaries', () => {
  it('maintains 100% key parity, non-empty values, and matching interpolation placeholders between en and my', () => {
    const enKeys = Object.keys(STARTER_EN_TRANSLATIONS).sort();
    const myKeys = Object.keys(STARTER_MY_TRANSLATIONS).sort();

    expect(myKeys).toEqual(enKeys);

    for (const key of enKeys) {
      const enVal = STARTER_EN_TRANSLATIONS[key] ?? '';
      const myVal = STARTER_MY_TRANSLATIONS[key] ?? '';

      expect(enVal.trim().length, `STARTER_EN_TRANSLATIONS["${key}"] must not be empty`).toBeGreaterThan(0);
      expect(myVal.trim().length, `STARTER_MY_TRANSLATIONS["${key}"] must not be empty`).toBeGreaterThan(0);
      expect(extractPlaceholders(myVal), `Placeholder mismatch for "${key}"`).toEqual(extractPlaceholders(enVal));
    }
  });
});
