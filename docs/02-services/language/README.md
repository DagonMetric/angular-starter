# LanguageService

Reusable, SSR-safe Angular v22+ internationalization service managing the active locale signal, dictionary-based runtime translations with `{{param}}` interpolation, `lang`/`dir` attributes on `<html>`, URL path prefix & configurable case-insensitive `?lang=` query parameter synchronization, configurable storage persistence, and `LocalizedRoutePipe`.

> **Related i18n Spec**: See [1.4-i18n.md](../../01-specs/1.4-i18n.md) for supported locales, URL prefix strategy, dictionary naming conventions, and SEO `hreflang` rules.

## 1. Requirements

1. **White-Label Portability**: Reads `defaultLanguage`, `supportedLanguages`, and `storagePrefix` from `SITE_CONFIG`, translation dictionaries via `TRANSLATION_DICTIONARIES` (`provideTranslations(...)`), and allows overriding `storageKey` and `queryParam` via optional `LANGUAGE_CONFIG` (`provideLanguageConfig()`).
2. **Initialization Precedence (SSR, Prerender, and SPA)**:
   1. Valid URL query param `?lang=<code>` (or custom `queryParam`), matched **case-insensitively** for both key and value (read from `Router.url` or `PlatformLocation.search`).
   2. Explicit URL path prefix matching a supported code (e.g., `/my/about` -> `'my'`, checked on `Router.url` then `PlatformLocation.pathname`).
   3. Valid persisted preference via `PREFERENCE_STORAGE` at `storageKey` (default `${siteConfig.storagePrefix}language`; browser `localStorage` with cookie mirror, or SSR `REQUEST` `Cookie` header).
   4. Browser `NAVIGATOR` language detection (`navigator.languages` / `navigator.language`, matching exact code or primary subtag) when `LANGUAGE_CONFIG.detectBrowserLanguage === true`.
   5. `SITE_CONFIG.defaultLanguage`.
3. **Live Synchronization**:
   - Applies `document.documentElement.lang` and `document.documentElement.dir` (`'ltr' | 'rtl'`) immediately on construction and on every change.
   - If initialized from a valid `?lang=` query param in the browser, persists that value to `PREFERENCE_STORAGE`.
   - Subscribes to `Router` `NavigationEnd` events: resolves `?lang=` (case-insensitive) first, otherwise extracts language from URL path prefix; updates signal, DOM attributes, and storage when changed.
   - When `setLanguage(code, options?)` is called:
     - Ignores unsupported language codes.
     - Updates signal and DOM attributes.
     - Persists to `PREFERENCE_STORAGE` unless `options.persist === false`.
     - If `options.syncQueryParam === true`: strips any case-variant duplicate keys first and updates `?lang=<code>` (or custom `queryParam`) on the current URL (`replaceUrl: true, scroll: 'manual'`) without altering path prefix.
     - Else if `options.navigate !== false`: strips any stale `?lang=` (or custom `queryParam`, case-insensitively) from `router.url`, builds the localized path via `localizePath(...)`, and navigates via `router.navigateByUrl(targetUrl, { scroll: 'manual' })` when the URL differs.
4. **Translation Resolution**:
   - Looks up `dictionaries[activeLang]?.[key]`, falls back to `dictionaries[defaultLanguage]?.[key]`, then raw `key`.
   - Interpolates `{{ placeholder }}` tokens when `params` is provided.
5. **Localized Route Pipe & Reuse Strategy**:
   - Pure pipe `localizedRoute` transforms `(path, language)` via `buildLocalizedPath(...)`.
   - `LocalizedRouteReuseStrategy` (extending `BaseRouteReuseStrategy`) reuses localized parent routes that share the same layout `component` and `children` array reference so switching language prefixes (e.g., `/` <-> `/my`) preserves the active layout/page instance and scroll position.

## 2. Architecture & File Layout

```text
src/app/core/services/language/
├── language.models.ts                # Types, TRANSLATION_DICTIONARIES token, provideTranslations(), URL/interpolation helpers
├── language.service.ts               # @Service() singleton implementation
├── localized-route.pipe.ts           # Pure Angular pipe for template routerLink localization
├── localized-route-reuse.strategy.ts # RouteReuseStrategy preserving layout/page across localized route prefixes
└── language.service.spec.ts          # Self-contained Vitest unit tests
```

### Dependencies

| Token / Utility                                                                  | Source                                  | Optional      | Purpose                                                     |
| -------------------------------------------------------------------------------- | --------------------------------------- | ------------- | ----------------------------------------------------------- |
| `DOCUMENT`                                                                       | `@angular/core`                         | No            | Set `lang` and `dir` on `documentElement`                   |
| `DestroyRef`                                                                     | `@angular/core`                         | No            | Clean up `Router` subscription                              |
| `Router`                                                                         | `@angular/router`                       | No            | Read URL, listen to `NavigationEnd`, navigate               |
| `PREFERENCE_STORAGE`                                                             | `@core/tokens/preference-storage.token` | No            | Persist/read language preference (localStorage + cookie)    |
| `NAVIGATOR`                                                                      | `@core/tokens/browser-tokens`           | No (nullable) | Optional browser language detection (`navigator.languages`) |
| `SITE_CONFIG`                                                                    | `@core/tokens/site-config.token`        | No            | `storagePrefix`, `defaultLanguage`, `supportedLanguages`    |
| `LoggerService`                                                                  | `@core/services/logger/logger.service`  | No            | Track `change_language` user preference events              |
| `LANGUAGE_CONFIG`                                                                | `./language.models`                     | Yes           | Optional custom `storageKey` and `queryParam` overrides     |
| `PlatformLocation`                                                               | `@angular/common`                       | Yes           | Read initial path & `?lang=` on SSR / pre-navigation boot   |
| `TRANSLATION_DICTIONARIES`                                                       | `./language.models`                     | Yes           | Runtime translation dictionaries                            |
| `readQueryParamFromLocation`, `readQueryParamFromUrl`, `removeQueryParamFromUrl` | `@core/utils/url-query-params`          | —             | Pure SSR-safe case-insensitive query param utilities        |

## 3. Public API

### Models & Helpers (`language.models.ts`)

- `type TranslationParams = Record<string, string | number>`
- `type TranslationDictionary = Partial<Record<string, string>>`
- `type TranslationDictionaries = Partial<Record<string, TranslationDictionary>>`
- `const LANGUAGE_QUERY_PARAM = 'lang'`
- `const LANGUAGE_EVENT_NAME = 'change_language'`
- `interface LanguageConfig { readonly storageKey?: string; readonly queryParam?: string; readonly detectBrowserLanguage?: boolean; readonly trackEvent?: boolean; readonly eventName?: string; }`
- `const LANGUAGE_CONFIG: InjectionToken<LanguageConfig>`
- `function provideLanguageConfig(config: LanguageConfig): EnvironmentProviders`
- `interface SetLanguageOptions { navigate?: boolean; persist?: boolean; syncQueryParam?: boolean; }`
- `const TRANSLATION_DICTIONARIES: InjectionToken<TranslationDictionaries>`
- `provideTranslations(dictionaries: TranslationDictionaries): EnvironmentProviders`
- `interpolateTranslation(template: string, params?: TranslationParams): string`
- `extractLanguagePrefixFromUrl(url: string, supportedCodes: readonly string[]): string | null`
- `extractLanguageFromUrl(url: string, supportedCodes: readonly string[], defaultLanguage: string): string`
- `stripLanguagePrefix(url: string, supportedCodes: readonly string[]): string`
- `buildLocalizedPath(path: string, language: string, defaultLanguage: string, supportedCodes: readonly string[]): string`

### Service (`LanguageService`)

- `readonly storageKey: string` — resolved preference storage key (defaults to `${siteConfig.storagePrefix}language`).
- `readonly queryParam: string` — resolved URL query parameter name (defaults to `LANGUAGE_QUERY_PARAM`).
- `readonly eventName: string` — resolved analytics event name when `trackEvent: true` (defaults to `LANGUAGE_EVENT_NAME`).
- `readonly language: Signal<string>`
- `readonly supportedLanguages: SiteLanguageOption[]`
- `readonly activeLanguageOption: Signal<SiteLanguageOption>`
- `setLanguage(code: string, options?: SetLanguageOptions): void`
- `localizePath(path: string, language?: string): string`
- `translate(key: string, params?: TranslationParams): string`
- `formatDate(value: Date | string | number, options?: Intl.DateTimeFormatOptions): string` — formats dates using `activeLanguageOption().intlLocale ?? activeLanguageOption().code` (handling `YYYY-MM-DD` strings in UTC and returning `String(value)` for invalid dates).
- `formatNumber(value: number, options?: Intl.NumberFormatOptions): string` — formats numbers using `activeLanguageOption().intlLocale ?? activeLanguageOption().code`.

### Pipe (`LocalizedRoutePipe`)

- Selector: `localizedRoute`
- `transform(path: string, language: string): string`

### Route Reuse Strategy (`LocalizedRouteReuseStrategy`)

- Extends `BaseRouteReuseStrategy`
- `shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean` — returns `true` when `future.routeConfig === curr.routeConfig` or when both configs share the same `component` and `children` array reference.

## 4. Usage Examples

```ts
// Translate in template or TS
private readonly languageService = inject(LanguageService);
readonly title = computed(() => this.languageService.translate('pages.home.title'));

// Switch language with path prefix navigation (default)
this.languageService.setLanguage('my');

// Switch language via ?lang= query param (useful for SPA or shareable links)
this.languageService.setLanguage('my', { syncQueryParam: true });

// Template localized link
// <a [routerLink]="'/about' | localizedRoute: languageService.language()">About</a>
```
