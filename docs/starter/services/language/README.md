# LanguageService

Reusable, SSR-safe Angular v22+ internationalization service managing the active locale signal, multi-strategy SEO & SPA routing (`'prefix-except-default' | 'prefix-always' | 'query-param' | 'none'`), eager and lazy/async translation dictionary loading (`TRANSLATION_LOADER` / `provideTranslationLoader`), CLDR pluralization (`translatePlural`), bounded-cache `Intl` formatters (`formatDate`, `formatNumber`, `formatCurrency`, `formatRelativeTime`, `formatList`), `<html lang>` / `<html dir>` & Angular CDK `Directionality` RTL synchronization, SSR `Accept-Language` & browser `NAVIGATOR` negotiation, `LocalizedRoutePipe`, and `LocalizedRouteReuseStrategy`.

> **Related i18n Spec**: See [i18n.md](../../specs/i18n.md) for supported locales, routing strategy selection across website types, dictionary conventions, SEO `hreflang` rules, and the canonical English → Myanmar (`en` → `my`) translation rules (SSOT).

## 1. Requirements

1. **White-Label Portability & Standalone Reusability**:
   - Reads `defaultLanguage`, `supportedLanguages` (supporting ISO 639-1/2/3 codes, BCP-47 script/region subtags, optional `hreflang`, and optional `intlLocale`), `siteTerm` (`'website' | 'app'`, default `'website'`), `siteTermLabel` (`{ websiteNameKey, appNameKey }`, defaulting to `site.term.website` / `site.term.app`), and `storagePrefix` exclusively from `APP_CORE_CONFIG`.
   - Injects `Router` with `{ optional: true }` so `LanguageService` works both in routed SSR/SPA applications and in standalone non-routed widgets or tests.
   - Configurable via optional `LANGUAGE_CONFIG` (`provideLanguageConfig(...)`) for `storageKey`, `queryParam`, `routingStrategy`, `autoRedirect`, `cleanupQueryParam`, `detectBrowserLanguage`, `trackEvent`, and `eventName`.
2. **Multi-Website Routing Strategies (`LanguageRoutingStrategy`)**:
   - `'prefix-except-default'` _(default — public SEO websites, blogs, docs, marketing, e-commerce)_: Default language uses clean unprefixed URLs (`/`, `/about`); non-default languages use prefixed URLs (`/my`, `/my/about`). Unprefixed URLs deterministically resolve to `defaultLanguage` on SSR, Prerendering, and client hydration (**zero hydration flicker** and strict 1-URL-1-language Google SEO compliance), while `resolvePreferredLanguage()` exposes stored/browser preference for non-intrusive switch prompts or opt-in `autoRedirect: 'root' | 'always'`.
   - `'prefix-always'` _(global multi-region sites)_: Every language uses an explicit URL prefix (`/en/about`, `/my/about`); bare unprefixed entry (`/`) resolves via `resolvePreferredLanguage()` and redirects in the browser when `autoRedirect !== false`.
   - `'query-param'` _(single-route-tree catalogs & shareable apps)_: Uses `?lang=<code>` for non-default languages (`/about?lang=my`) and clean URLs for `defaultLanguage` (`/about`), preserving active language across route transitions without duplicating route trees.
   - `'none'` _(authenticated SaaS dashboards, admin portals, Pure SPAs, embedded apps)_: Keeps URLs untouched; restores and persists language via `PREFERENCE_STORAGE` (browser `localStorage` + cookie / SSR `REQUEST` cookie) and optional `detectBrowserLanguage` without resetting on `NavigationEnd`.
3. **Initialization & Locale Negotiation Precedence**:
   1. Valid URL query param `?lang=<code>` (or custom `queryParam`), matched **case-insensitively** for both key and value (from `Router.url` or `PlatformLocation.search`).
   2. URL path rule for prefix strategies (`'prefix-except-default'` / `'prefix-always'` when `Router` is present): explicit supported path prefix (matched case-insensitively) -> canonical language code; unprefixed path in `'prefix-except-default'` -> `APP_CORE_CONFIG.defaultLanguage`.
   3. `resolvePreferredLanguage()` (used directly on initial boot for `'none'`, `'query-param'`, standalone no-`Router`, and unprefixed `'prefix-always'`):
      - Valid persisted preference via `PREFERENCE_STORAGE` at `storageKey` (default `${appCoreConfig.storagePrefix}language`).
      - Environment locale negotiation when `detectBrowserLanguage === true`: browser `NAVIGATOR` (`navigator.languages` / `navigator.language`) or SSR `REQUEST` `Accept-Language` header (`parseAcceptLanguageHeader` sorted by RFC 9110 `q` weight), matched via `matchSupportedLanguage` (exact `code`/`hreflang`/`intlLocale`, `Intl.Locale.prototype.maximize()` script inference such as `zh-TW` -> `zh-Hant` and `zh-CN` -> `zh-Hans`, then primary subtag).
      - `APP_CORE_CONFIG.defaultLanguage`.
4. **DOM, RTL `Directionality`, & Query Param Cleanup**:
   - Dirty-checks and updates `document.documentElement.lang` (`option.hreflang || option.code`) and `document.documentElement.dir` (`'ltr' | 'rtl'`).
   - Synchronizes Angular CDK `Directionality` (`valueSignal` and `change` emitter) in real time so Angular Material overlays (`MatDialog`, `MatMenu`, `MatSelect`, `MatSlider`, `MatSnackBar`) switch between LTR and RTL without page reloads.
   - When `cleanupQueryParam === true`, normalizes incoming `?lang=` URLs in the browser (`replaceUrl: true, scroll: 'manual', focusReset: 'manual'`) to their clean localized path (`/about?lang=my` -> `/my/about`) or stripped URL.
5. **Eager, Dynamic & Lazy/Async Translation Dictionaries**:
   - Supports eager dictionaries via `provideTranslations(dictionaries)`, runtime feature registration via `registerTranslations(language, dictionary, options?)` (only marking a language as loaded when `TRANSLATION_LOADER` is **not** configured so partial co-located page dictionaries never suppress lazy base-locale loading), and code-split async loading (`Promise`, `Observable`, or sync dictionary) via `TRANSLATION_LOADER` / `provideTranslationLoader(loader, options?)`.
   - Deduplicates concurrent `loadLanguage(code)` requests, exposes `isLoading` and `loadedLanguages` signals, guards rapid `setLanguage` switches with a latest-wins request counter so raw keys never flash while chunks load, and logs chunk errors via `LoggerService.warn`.
   - Supports `hasTranslation(key, options?)`, `translate(key, params?, fallback?)`, and CLDR `translatePlural(baseKey, count, params?)` (`Intl.PluralRules` with `.zero` override for `count === 0`, default-language plural rule fallback, and automatic `{{count}}` / `{{formattedCount}}` interpolation).
   - Exposes `defaultSiteTerm`, reactive `siteTerm` (`Signal<SiteTerm>`), `setSiteTerm(term)` / `resetSiteTerm()`, and computed `siteTermLabel` (resolved from `APP_CORE_CONFIG.siteTermLabel` in active locale -> default locale -> active `siteTerm`), and automatically injects `{{siteTerm}}` as a built-in default placeholder in `translate()` and `translatePlural()` unless explicitly overridden in `params`.
6. **High-Performance Cached `Intl` Formatting & Deterministic Digit / Myanmar Date Localization**:
   - Memoizes `Intl.DateTimeFormat`, `Intl.NumberFormat`, `Intl.RelativeTimeFormat`, `Intl.ListFormat`, and `Intl.PluralRules` instances in bounded caches (max 64 entries with FIFO eviction and `[activeLocale, defaultLocale]` ECMA-402 fallback) powering `formatDate`, `formatNumber`, `formatCurrency`, `formatRelativeTime`, and `formatList`.
   - Provides `localizeDigits(value, language?)` (and `LocalizedDigitsPipe`) backed by `locale-format.utils.ts` (`localizeDigitsForLocale`, `extractNumberingSystem`, `isMyanmarLocale`, `formatMyanmarDate`) to guarantee localized numerals across arbitrary strings (e.g., version labels `'1.0.0'` -> `'၁.၀.၀'`), `formatNumber`/`formatCurrency`, and deterministic Myanmar (`my`) dates/timestamps (`၂၀၂၆ ဒီဇင်ဘာ ၂၅`, `၂၀၂၆ ဒီဇင်ဘာ ၂၅၊ ၀၀:၀၀ UTC`) even on browsers without bundled `my` ICU locale data (zero SSR hydration mismatch).
7. **Localized Route Pipe & Reuse Strategy**:
   - Pure pipe `localizedRoute` delegates `transform(path, language?)` to `LanguageService.localizePath(path, language)` (routerLink-safe across all 4 routing strategies and external scheme URLs).
   - `LocalizedRouteReuseStrategy` reuses sibling localized parent routes sharing either eager `component`/`children` (including Angular-cloned child route arrays, even when individual children attach locale-specific `resolve` maps) or lazy `loadComponent`/`loadChildren` references to preserve layout state, focus, and scroll position, while returning `false` on child routes whose `resolve` map differs so Angular re-runs locale-specific resolvers.

## 2. Architecture & File Layout

```text
src/app/core/services/language/
├── language.models.ts                # Types, tokens, provideLanguageConfig(), provideTranslations(), URL/Accept-Language/BCP-47 helpers
├── language.service.ts               # @Service() singleton + provideTranslationLoader()
├── locale-format.utils.ts            # Pure digit localization & deterministic Myanmar date/time formatting helpers
├── localized-format.pipes.ts         # Pure Angular pipes for localized number, date/time, digits, currency, and relative time formatting
├── localized-route.pipe.ts           # Pure Angular pipe for template routerLink localization
├── localized-route-reuse.strategy.ts # RouteReuseStrategy preserving eager or lazy layout shells across localized prefixes
└── language.service.spec.ts          # Self-contained Vitest unit tests
```

### Dependencies

| Token / Utility                                                                  | Source                                  | Optional      | Purpose                                                                               |
| -------------------------------------------------------------------------------- | --------------------------------------- | ------------- | ------------------------------------------------------------------------------------- |
| `DOCUMENT`                                                                       | `@angular/core`                         | No            | Set `lang` and `dir` on `documentElement`                                             |
| `PLATFORM_ID`                                                                    | `@angular/core`                         | No            | Guard browser-only auto-redirects and query-param cleanup                             |
| `DestroyRef`                                                                     | `@angular/core`                         | No            | Clean up `Router` event subscription                                                  |
| `PREFERENCE_STORAGE`                                                             | `@core/tokens/preference-storage.token` | No            | Persist/read language preference (`localStorage` + SSR/client cookie)                 |
| `NAVIGATOR`                                                                      | `@core/tokens/browser-tokens`           | No (nullable) | Optional browser language detection (`navigator.languages`)                           |
| `APP_CORE_CONFIG`                                                                | `@core/tokens/app-core-config.token`    | No            | `storagePrefix`, `defaultLanguage`, `supportedLanguages`, `siteTerm`, `siteTermLabel` |
| `LoggerService`                                                                  | `@core/services/logger/logger.service`  | No            | Track opt-in `change_language` events & log lazy-loader warnings                      |
| `Directionality`                                                                 | `@angular/cdk/bidi`                     | Yes           | Real-time LTR/RTL sync for Angular Material / CDK components                          |
| `REQUEST`                                                                        | `@angular/core`                         | Yes           | Read SSR `Accept-Language` header when `detectBrowserLanguage: true`                  |
| `Router`                                                                         | `@angular/router`                       | Yes           | Read URL, listen to `NavigationEnd`, and navigate localized routes                    |
| `LANGUAGE_CONFIG`                                                                | `./language.models`                     | Yes           | Optional routing strategy, storage, redirect, & telemetry overrides                   |
| `PlatformLocation`                                                               | `@angular/common`                       | Yes           | Read initial path & `?lang=` on SSR / pre-navigation boot                             |
| `TRANSLATION_DICTIONARIES`                                                       | `./language.models`                     | Yes           | Eager runtime translation dictionaries                                                |
| `TRANSLATION_LOADER`                                                             | `./language.models`                     | Yes           | Lazy/async per-language dictionary loader function                                    |
| `LanguageService`                                                                | `./language.service`                    | No (in pipe)  | Consumed by `LocalizedRoutePipe` to resolve localized paths                           |
| `readQueryParamFromLocation`, `readQueryParamFromUrl`, `removeQueryParamFromUrl` | `@core/utils/url-query-params`          | —             | Pure SSR-safe case-insensitive query param utilities                                  |

## 3. Public API

### Models & Helpers (`language.models.ts`)

- `type TranslationParamValue = string | number | boolean`
- `type TranslationParams = Record<string, TranslationParamValue>`
- `type TranslationDictionary = Partial<Record<string, string>>`
- `type TranslationDictionaries = Partial<Record<string, TranslationDictionary>>`
- `type TranslationLoaderResult = TranslationDictionary | Promise<TranslationDictionary> | Observable<TranslationDictionary>`
- `type TranslationLoaderFn = (language: string) => TranslationLoaderResult`
- `type LanguageRoutingStrategy = 'prefix-except-default' | 'prefix-always' | 'query-param' | 'none'`
- `type LanguageAutoRedirectMode = 'root' | 'always' | false`
- `const LANGUAGE_QUERY_PARAM = 'lang'`
- `const LANGUAGE_EVENT_NAME = 'change_language'`
- `interface LanguageConfig { readonly storageKey?: string; readonly queryParam?: string; readonly routingStrategy?: LanguageRoutingStrategy; readonly autoRedirect?: LanguageAutoRedirectMode; readonly cleanupQueryParam?: boolean; readonly detectBrowserLanguage?: boolean; readonly trackEvent?: boolean; readonly eventName?: string; }`
- `const LANGUAGE_CONFIG: InjectionToken<LanguageConfig>`
- `function provideLanguageConfig(config: LanguageConfig): EnvironmentProviders`
- `interface SetLanguageOptions { navigate?: boolean; persist?: boolean; syncQueryParam?: boolean; replaceUrl?: boolean; }`
- `interface HasTranslationOptions { readonly language?: string; readonly includeFallback?: boolean; }`
- `interface RegisterTranslationsOptions { readonly merge?: boolean; readonly overwrite?: boolean; }`
- `interface LoadLanguageOptions { readonly force?: boolean; }`
- `interface FormatRelativeTimeOptions extends Intl.RelativeTimeFormatOptions { readonly now?: Date | string | number; }`
- `interface BuildLocalizedUrlOptions { readonly routingStrategy?: LanguageRoutingStrategy; readonly queryParam?: string; }`
- `type SupportedLanguageCandidate = Pick<SiteLanguageOption, 'code'> & { readonly hreflang?: string; readonly intlLocale?: string; }`
- `const TRANSLATION_DICTIONARIES: InjectionToken<TranslationDictionaries>`
- `function provideTranslations(dictionaries: TranslationDictionaries): EnvironmentProviders`
- `const TRANSLATION_LOADER: InjectionToken<TranslationLoaderFn>`
- `function interpolateTranslation(template: string, params?: TranslationParams): string`
- `function extractLanguagePrefixFromUrl(url: string, supportedCodes: readonly string[]): string | null`
- `function extractLanguageFromUrl(url: string, supportedCodes: readonly string[], defaultLanguage: string): string`
- `function stripLanguagePrefix(url: string, supportedCodes: readonly string[]): string`
- `function buildLocalizedPath(path: string, language: string, defaultLanguage: string, supportedCodes: readonly string[], routingStrategy?: LanguageRoutingStrategy): string`
- `function buildLocalizedUrl(url: string, language: string, defaultLanguage: string, supportedCodes: readonly string[], options?: BuildLocalizedUrlOptions): string`
- `function parseAcceptLanguageHeader(header: string | null | undefined): string[]`
- `function matchSupportedLanguage(candidates: readonly string[], supportedLanguages: readonly SupportedLanguageCandidate[]): string | null`

### Loader Provider & Service (`language.service.ts`)

- `interface ProvideTranslationLoaderOptions { readonly preloadInitialLanguage?: boolean; }`
- `function provideTranslationLoader(loader: TranslationLoaderFn, options?: ProvideTranslationLoaderOptions): EnvironmentProviders`
- `LanguageService`:
  - `readonly storageKey: string`
  - `readonly queryParam: string`
  - `readonly eventName: string`
  - `readonly routingStrategy: LanguageRoutingStrategy`
  - `readonly isMultiLanguage: boolean`
  - `readonly supportedLanguages: readonly SiteLanguageOption[]`
  - `readonly defaultSiteTerm: SiteTerm`
  - `readonly language: Signal<string>`
  - `readonly siteTerm: Signal<SiteTerm>`
  - `readonly activeLanguageOption: Signal<SiteLanguageOption>`
  - `readonly direction: Signal<Direction>`
  - `readonly isRtl: Signal<boolean>`
  - `readonly hreflang: Signal<string>`
  - `readonly intlLocale: Signal<string>`
  - `readonly isLoading: Signal<boolean>`
  - `readonly loadedLanguages: Signal<readonly string[]>`
  - `readonly siteTermLabel: Signal<string>`
  - `setLanguage(code: string, options?: SetLanguageOptions): void`
  - `cycleLanguage(options?: SetLanguageOptions): void`
  - `setSiteTerm(term: SiteTerm): void`
  - `resetSiteTerm(): void`
  - `resolvePreferredLanguage(): string`
  - `localizePath(path: string, language?: string): string`
  - `localizeUrl(url: string, language?: string): string`
  - `hasTranslation(key: string, options?: HasTranslationOptions): boolean`
  - `translate(key: string, params?: TranslationParams, fallback?: string): string`
  - `translatePlural(baseKey: string, count: number, params?: TranslationParams): string`
  - `registerTranslations(language: string, dictionary: TranslationDictionary, options?: RegisterTranslationsOptions): void`
  - `loadLanguage(code: string, options?: LoadLanguageOptions): Promise<boolean>`
  - `ensureInitialized(): Promise<void>`
  - `formatDate(value: Date | string | number, options?: Intl.DateTimeFormatOptions, language?: string): string`
  - `localizeDigits(value: string, language?: string): string`
  - `formatNumber(value: number, options?: Intl.NumberFormatOptions, language?: string): string`
  - `formatCurrency(value: number, currency: string, options?: Omit<Intl.NumberFormatOptions, 'style' | 'currency'>, language?: string): string`
  - `formatRelativeTime(value: Date | string | number, options?: FormatRelativeTimeOptions, language?: string): string`
  - `formatList(items: readonly string[], options?: Intl.ListFormatOptions, language?: string): string`

### Locale Formatting Utilities (`locale-format.utils.ts`)

- `function extractNumberingSystem(locale: string): string | undefined`
- `function isMyanmarLocale(locale: string): boolean`
- `function localizeDigitsForLocale(value: string, locale: string, numberingSystem?: string): string`
- `function formatMyanmarDate(date: Date, options: Intl.DateTimeFormatOptions, locale: string): string`

### Pipes (`LocalizedRoutePipe` & `localized-format.pipes.ts`)

- `LocalizedRoutePipe` (`localizedRoute`): `transform(path: string, language?: string): string`
- `LocalizedNumberPipe` (`localizedNumber`): `transform(value: number | null | undefined, options?: Intl.NumberFormatOptions, language?: string): string`
- `LocalizedDatePipe` (`localizedDate`): `transform(value: Date | string | number | null | undefined, options?: Intl.DateTimeFormatOptions, language?: string): string`
- `LocalizedDigitsPipe` (`localizedDigits`): `transform(value: string | number | null | undefined, language?: string): string`
- `LocalizedCurrencyPipe` (`localizedCurrency`): `transform(value: number | null | undefined, currency: string, options?: Omit<Intl.NumberFormatOptions, 'style' | 'currency'>, language?: string): string`
- `LocalizedRelativeTimePipe` (`localizedRelativeTime`): `transform(value: Date | string | number | null | undefined, options?: FormatRelativeTimeOptions, language?: string): string`

### Route Reuse Strategy (`LocalizedRouteReuseStrategy`)

- Extends `BaseRouteReuseStrategy`
- `shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean` — returns `true` when `future.routeConfig === curr.routeConfig`, when both non-null parent route configs share the same `component`/`loadComponent` and equivalent `children`/`loadChildren` (preserving the layout shell even if child routes define locale-specific `resolve` maps), or when cloned child routes share identical `path`, `pathMatch`, component, and `resolve` maps.

## 4. Usage Examples

```ts
// 1. Standard eager setup (small/medium SEO websites)
provideTranslations(APP_TRANSLATIONS);

// 2. Code-split lazy dictionaries for large multi-language apps (awaits initial language on SSR & hydration)
provideTranslations({ en: EN_TRANSLATIONS });
provideTranslationLoader((lang) => import(`./config/i18n/${lang}`).then((m) => m.TRANSLATIONS));

// 3. Pure SPA / SaaS dashboard without URL prefixes
provideLanguageConfig({
  routingStrategy: 'none',
  detectBrowserLanguage: true
});

// 4. Component usage: translations, pluralization, and cached Intl formatting
private readonly languageService = inject(LanguageService);
readonly title = computed(() => this.languageService.translate('pages.jobs.title'));
readonly summary = computed(() => this.languageService.translatePlural('jobs.results', this.totalJobs()));
readonly price = computed(() => this.languageService.formatCurrency(49.99, 'USD'));
readonly posted = computed(() => this.languageService.formatRelativeTime(this.job().publishedAt));
```
