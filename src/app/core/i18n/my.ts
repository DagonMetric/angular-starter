import type { TranslationDictionary } from '../services/language/language.models';

/**
 * Starter-owned generic Myanmar translations shared by core services, shared components,
 * and `StarterLayoutComponent`. Synced automatically via `npm run sync:starter`.
 *
 * Derived projects should spread `STARTER_MY_TRANSLATIONS` in `src/app/config/i18n/my.ts`
 * and add their own brand identity (`site.*`) and project-specific keys (or override any
 * starter key after the spread).
 */
export const STARTER_MY_TRANSLATIONS: TranslationDictionary = {
  'site.term.website': 'ဝက်ဘ်ဆိုက်',
  'site.term.app': 'အက်ပ်',

  'common.skipToContent': 'အဓိက အကြောင်းအရာသို့ ကျော်သွားရန်',
  'common.loadingPage': 'စာမျက်နှာ ဖွင့်နေသည်',
  'common.updateAvailable': 'ဗားရှင်းအသစ် ရရှိပါပြီ။ အပ်ဒိတ်လုပ်ရန် ပြန်လည်ဖွင့်ပါ။',
  'common.updateFailed': 'အပ်ဒိတ်လုပ်ရာတွင် အမှားဖြစ်ပွားပါသည်။ စာမျက်နှာကို ပြန်လည်ဖွင့်ပါ။',
  'common.connectionError': 'ဆာဗာနှင့် ချိတ်ဆက်၍မရပါ။ ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ထပ်မံကြိုးစားပါ။',
  'common.reload': 'ပြန်ဖွင့်ရန်',
  'common.moreOptions': 'နောက်ထပ် ရွေးချယ်စရာများ',
  'common.opensInNewTab': 'တက်ဘ်အသစ်တွင် ဖွင့်မည်',
  'common.copyright': '© {{year}}',

  'settings.title': 'ဆက်တင်များ',
  'settings.siteTitle': 'ဆိုက် ဆက်တင်များ',

  'cookieConsent.title': 'ကွတ်ကီး ရွေးချယ်မှုများ',
  'cookieConsent.message':
    'သင့်ဆက်တင်များကို မှတ်သားရန် မရှိမဖြစ် ကွတ်ကီးများနှင့် အသုံးပြုမှုတိုးတက်စေရန် ရွေးချယ်နိုင်သော Analytics ကွတ်ကီးများကို အသုံးပြုပါသည်။',
  'cookieConsent.analytics.label': 'Analytics ကွတ်ကီးများ',
  'cookieConsent.analytics.description':
    '{{siteTerm}} တိုးတက်စေရန် Firebase Analytics / Google Analytics ဖြင့် အသုံးပြုမှုတိုင်းတာခြင်းကို ခွင့်ပြုပါ။',
  'cookieConsent.learnMore': 'ကိုယ်ရေးအချက်အလက်နှင့် ကွတ်ကီးမူဝါဒ',
  'cookieConsent.accept': 'လက်ခံသည်',
  'cookieConsent.decline': 'ငြင်းပယ်သည်',
  'cookieConsent.ok': 'နားလည်ပါပြီ',

  'nav.primary': 'အဓိက လမ်းညွှန်',
  'nav.menu': 'လမ်းညွှန် မီနူး',
  'nav.footer': 'အောက်ခြေ လမ်းညွှန်',

  'appearance.settings.title': 'အသွင်အပြင်နှင့် ဘာသာစကား',
  'appearance.settings.close': 'ဆက်တင် ပိတ်ရန်',
  'appearance.language': 'ဘာသာစကား',
  'appearance.language.description': 'အသုံးပြုလိုသော ဘာသာစကားကို ရွေးချယ်ပါ။',
  'appearance.colorMode.label': 'အရောင်မုဒ်',
  'appearance.colorMode.description': 'အလင်း၊ အမှောင် သို့မဟုတ် စက်၏ စနစ်အတိုင်း အသွင်အပြင်ကို ရွေးချယ်ပါ။',
  'appearance.colorMode.light': 'အလင်း',
  'appearance.colorMode.dark': 'အမှောင်',
  'appearance.colorMode.system': 'စနစ်အတိုင်း',
  'appearance.textSize.label': 'စာလုံးအရွယ်အစား',
  'appearance.textSize.description': 'ဖတ်ရှုရလွယ်ကူစေရန် စာလုံးအရွယ်အစားကို ချိန်ညှိပါ။',
  'appearance.textSize.small': 'အသေး',
  'appearance.textSize.default': 'ပုံမှန်',
  'appearance.textSize.large': 'အကြီး'
};
