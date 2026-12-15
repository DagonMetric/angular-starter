# LanguageService

Reusable, SSR-safe Angular v22+ internationalization service managing the active locale signal, dictionary-based runtime translations with `{{param}}` interpolation, `lang`/`dir` attributes on `<html>`, URL path prefix & `?lang=` query parameter synchronization, `localStorage` persistence, and `LocalizedRoutePipe`.

## 1. Requirements

1. **White-Label Portability**: Reads `defaultLanguage`, `supportedLanguages`, and `storagePrefix` exclusively from `SITE_CONFIG`, and translation dictionaries via `TRANSLATION_DICTIONARIES` (`provideTranslations(...)`).
2. **Initialization Precedence (SSR, Prerender, and SPA)**:
   1. Valid URL query param `?lang=<code>` (read from `Router.url` or `PlatformLocation.search`).
   2. Explicit URL path prefix matching a supported code (e.g., `/my/about` -> `'my'`, checked on `Router.url` then `PlatformLocation.pathname`).
   3. Valid persisted preference via `PREFERENCE_STORAGE` at `${siteConfig.storagePrefix}language` (browser `localStorage` with cookie mirror, or SSR `REQUEST` `Cookie` header).
   4. `SITE_CONFIG.defaultLanguage`.
3. **Live Synchronization**:
   - Applies `document.documentElement.lang` and `document.documentElement.dir` (`'ltr' | 'rtl'`) immediately on construction and on every change.
   - If initialized from a valid `?lang=` query param in the browser, persists that value to `localStorage`.
   - Subscribes to `Router` `NavigationEnd` events: resolves `?lang=` first, otherwise extracts language from URL path prefix; updates signal, DOM attributes, and `localStorage` when changed.
   - When `setLanguage(code, options?)` is called:
     - Ignores unsupported language codes.
     - Updates signal and DOM attributes.
     - Persists to `localStorage` unless `options.persist === false`.
     - If `options.syncQueryParam === true`: updates `?lang=<code>` on the current URL (`replaceUrl: true`) without altering path prefix.
     - Else if `options.navigate !== false`: strips any stale `?lang=` query param from `router.url`, builds the localized path via `localizePath(...)`, and navigates via `router.navigateByUrl(targetUrl)` when the URL differs.
4. **Translation Resolution**:
   - Looks up `dictionaries[activeLang]?.[key]`, falls back to `dictionaries[defaultLanguage]?.[key]`, then raw `key`.
   - Interpolates `{{ placeholder }}` tokens when `params` is provided.
5. **Localized Route Pipe**: Pure pipe `localizedRoute` transforms `(path, language)` via `buildLocalizedPath(...)`.

## 2. Architecture & File Layout

```text
src/app/core/services/language/
├── language.models.ts       # Types, TRANSLATION_DICTIONARIES token, provideTranslations(), URL/interpolation helpers
├── language.service.ts      # @Service() singleton implementation
├── localized-route.pipe.ts  # Pure Angular pipe for template routerLink localization
└── language.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Utility                                                                  | Source                                  | Optional | Purpose                                                   |
| -------------------------------------------------------------------------------- | --------------------------------------- | -------- | --------------------------------------------------------- |
| `DOCUMENT`                                                                       | `@angular/core`                         | No       | Set `lang` and `dir` on `documentElement`                 |
| `DestroyRef`                                                                     | `@angular/core`                         | No       | Clean up `Router` subscription                            |
| `Router`                                                                         | `@angular/router`                       | No       | Read URL, listen to `NavigationEnd`, navigate             |
| `PREFERENCE_STORAGE`                                                             | `@core/tokens/preference-storage.token` | No       | Persist/read language preference (localStorage + cookie)  |
| `SITE_CONFIG`                                                                    | `@core/tokens/site-config.token`        | No       | `storagePrefix`, `defaultLanguage`, `supportedLanguages`  |
| `PlatformLocation`                                                               | `@angular/common`                       | Yes      | Read initial path & `?lang=` on SSR / pre-navigation boot |
| `TRANSLATION_DICTIONARIES`                                                       | `./language.models`                     | Yes      | Runtime translation dictionaries                          |
| `readQueryParamFromLocation`, `readQueryParamFromUrl`, `removeQueryParamFromUrl` | `@core/utils/url-query-params`          | —        | Pure SSR-safe query param utilities                       |

## 3. Public API

### Models & Helpers (`language.models.ts`)

- `type TranslationParams = Record<string, string | number>`
- `type TranslationDictionary = Partial<Record<string, string>>`
- `type TranslationDictionaries = Partial<Record<string, TranslationDictionary>>`
- `const LANGUAGE_QUERY_PARAM = 'lang'`
- `interface SetLanguageOptions { navigate?: boolean; persist?: boolean; syncQueryParam?: boolean; }`
- `const TRANSLATION_DICTIONARIES: InjectionToken<TranslationDictionaries>`
- `provideTranslations(dictionaries: TranslationDictionaries): EnvironmentProviders`
- `interpolateTranslation(template: string, params?: TranslationParams): string`
- `extractLanguagePrefixFromUrl(url: string, supportedCodes: readonly string[]): string | null`
- `extractLanguageFromUrl(url: string, supportedCodes: readonly string[], defaultLanguage: string): string`
- `stripLanguagePrefix(url: string, supportedCodes: readonly string[]): string`
- `buildLocalizedPath(path: string, language: string, defaultLanguage: string, supportedCodes: readonly string[]): string`

### Service (`LanguageService`)

- `readonly language: Signal<string>`
- `readonly supportedLanguages: SiteLanguageOption[]`
- `readonly activeLanguageOption: Signal<SiteLanguageOption>`
- `setLanguage(code: string, options?: SetLanguageOptions): void`
- `localizePath(path: string, language?: string): string`
- `translate(key: string, params?: TranslationParams): string`

### Pipe (`LocalizedRoutePipe`)

- Selector: `localizedRoute`
- `transform(path: string, language: string): string`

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
