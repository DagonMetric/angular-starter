import { STARTER_MY_TRANSLATIONS } from '@core/i18n/my';
import type { TranslationDictionary } from '@core/services/language/language.models';

export const MY_TRANSLATIONS: TranslationDictionary = {
  ...STARTER_MY_TRANSLATIONS,

  // Brand / site identity
  'site.title': 'အန်ဂူလာ စတက်တာ',
  'site.description':
    'ဘာသာစကားစုံနှင့် အသွင်အပြင် ပြောင်းလဲနိုင်သော Angular Material (M3) နှင့် Angular SSR အခြေခံ starter template ဖြစ်ပါသည်။',
  'site.organizationName': 'ဒဂုန်မက်ထရစ်',
  'site.logoAlt': 'အန်ဂူလာ စတက်တာ',

  // Project-specific navigation
  'nav.home': 'ပင်မစာမျက်နှာ',
  'nav.about': 'အကြောင်းအရာ',
  'nav.footerAbout': '{{organization}} အကြောင်း',
  'nav.privacy': 'ကိုယ်ရေးမူဝါဒ',
  'nav.footerPrivacy': 'ကိုယ်ရေးအချက်အလက် မူဝါဒ',
  'nav.terms': 'စည်းကမ်းချက်များ',
  'nav.footerTerms': 'ဝန်ဆောင်မှု စည်းကမ်းချက်များ',
  'nav.footerCookiePreferences': 'ကွတ်ကီး ရွေးချယ်မှုများ'
};
