import { validateAppCoreConfig } from '@core/tokens/app-core-config.token';

import { environment } from '../../environments/environment';

import { APP_CORE_CONFIG_VALUE } from './app-core.config';

describe('APP_CORE_CONFIG_VALUE', () => {
  it('passes Zod schema validation', () => {
    const parsed = validateAppCoreConfig(APP_CORE_CONFIG_VALUE);

    expect(parsed.appId).toBe('angular-starter.dagonmetric.dev');
    expect(parsed.siteUrl).toBe(environment.siteUrl);
    expect(parsed.siteTerm).toBe('website');
    expect(parsed.siteTermLabel).toEqual({
      websiteNameKey: 'site.term.website',
      appNameKey: 'site.term.app'
    });
    expect(parsed.titleSeparator).toBe('|');
    expect(parsed.organizationType).toBe('Organization');
    expect(parsed.organizationLogoPath).toBe('/images/logo-512.png');
    expect(parsed.useDefaultOpenGraphFallback).toBe(true);
    expect(parsed.ogImageWidth).toBe(1200);
    expect(parsed.ogImageHeight).toBe(630);
    expect(parsed.defaultLanguage).toBe('en');
    expect(parsed.supportedLanguages.map((lang) => lang.code)).toEqual(['en', 'my']);
    expect(parsed.allowSearchIndexing).toBe(environment.allowSearchIndexing);
    expect(parsed.pwa).toBe(false);
    expect(parsed.layout?.footer?.links).toEqual([
      { labelKey: 'nav.footerAbout', path: 'https://www.dagonmetric.com/about', external: true },
      { labelKey: 'nav.footerPrivacy', path: 'https://legal.dagonmetric.com/privacy', external: true },
      { labelKey: 'nav.footerTerms', path: 'https://legal.dagonmetric.com/terms', external: true },
      { labelKey: 'nav.footerCookiePreferences', path: '?open-dialog=settings&dialog-section=cookies' }
    ]);
    expect(parsed.cookieConsent?.learnMorePath).toBe('https://legal.dagonmetric.com/privacy');
  });
});
