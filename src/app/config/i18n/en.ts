import { STARTER_EN_TRANSLATIONS } from '@core/i18n/en';
import type { TranslationDictionary } from '@core/services/language/language.models';

export const EN_TRANSLATIONS: TranslationDictionary = {
  ...STARTER_EN_TRANSLATIONS,

  // Brand / site identity
  'site.title': 'Angular Starter',
  'site.description':
    'A reusable, white-label Angular Material (M3) and Angular SSR starter template with multi-language and appearance controls.',
  'site.organizationName': 'DagonMetric',
  'site.logoAlt': 'Angular Starter',

  // Project-specific navigation
  'nav.home': 'Home',
  'nav.about': 'About',
  'nav.footerAbout': 'About {{organization}}',
  'nav.privacy': 'Privacy',
  'nav.footerPrivacy': 'Privacy Policy',
  'nav.terms': 'Terms',
  'nav.footerTerms': 'Terms of Service',
  'nav.footerCookiePreferences': 'Cookie Preferences'
};
