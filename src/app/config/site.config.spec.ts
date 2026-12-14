import { validateSiteConfig } from '@core/tokens/site-config.token';

import { SITE_CONFIG_VALUE } from './site.config';

describe('SITE_CONFIG_VALUE', () => {
  it('passes Zod schema validation', () => {
    const parsed = validateSiteConfig(SITE_CONFIG_VALUE);

    expect(parsed.defaultLanguage).toBe('en');
    expect(parsed.supportedLanguages.map((lang) => lang.code)).toEqual(['en', 'my']);
  });
});
