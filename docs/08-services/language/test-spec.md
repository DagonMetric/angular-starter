# LanguageService — Unit Test Specification

- **Test File**: `src/app/core/services/language/language.service.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Define local `createTestSiteConfig()` and `createMemoryStorage()` helpers inside the spec file. Always call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

### Suite 1: `language.models helpers`

| #   | Helper                         | Inputs                                                                                | Expected                                                  |
| --- | ------------------------------ | ------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 1   | `extractLanguagePrefixFromUrl` | `'/'`, `'/about'`, `'/my'`, `'/my/about'` (`supported: ['en', 'my']`)                 | `null`, `null`, `'my'`, `'my'`                            |
| 2   | `extractLanguageFromUrl`       | `'/'`, `'/about?tab=1'`, `'/my'`, `'/my/about#team'`                                  | `'en'`, `'en'`, `'my'`, `'my'`                            |
| 3   | `stripLanguagePrefix`          | `'/my/about?x=1'`, `'/my'`, `'/about'`                                                | `'/about?x=1'`, `'/'`, `'/about'`                         |
| 4   | `buildLocalizedPath`           | `'/'` -> `'en'`/`'my'`; `'/about?a=1#top'` -> `'my'`; `'/my/about?a=1#top'` -> `'en'` | `'/'`, `'/my'`, `'/my/about?a=1#top'`, `'/about?a=1#top'` |
| 5   | `interpolateTranslation`       | `'© {{year}} {{org}}'`, `{ year: 2026, org: 'Acme' }`                                 | `'© 2026 Acme'`                                           |

### Suite 2: `LanguageService`

| #   | Scenario                                              | Given                                                                                                           | When                                                                                    | Expected                                                                                                                               |
| --- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Translation & fallback                                | `en` and partial `my` dictionaries, `LOCAL_STORAGE: null`                                                       | Read `en` keys, interpolate `{{name}}`, call `setLanguage('my', { navigate: false })`   | Translates `my` key, falls back to `en` for missing `my` key, returns raw key when missing everywhere, updates `documentElement.lang`  |
| 2   | Storage restore                                       | Storage `{ 'test:language': 'my' }`, no URL prefix or query param                                               | Inject `LanguageService`                                                                | `language()` is `'my'`                                                                                                                 |
| 3   | `?lang=` precedence on SSR                            | `PLATFORM_ID: 'server'`, storage `'en'`, `PlatformLocation.search: '?lang=my'`                                  | Inject `LanguageService`                                                                | `language()` is `'my'`, `documentElement.lang` is `'my'`                                                                               |
| 4   | `NavigationEnd` `?lang=` sync & stale param stripping | `provideRouter([{ path: '**', component: TestDummyComponent }])`                                                | Navigate to `/about?lang=my&color-mode=dark`, then call `setLanguage('en')`             | First: `language()` becomes `'my'` and persisted. Second: `language()` becomes `'en'`, `router.url` becomes `'/about?color-mode=dark'` |
| 5   | Case-insensitive query param key & value              | `provideRouter(...)`                                                                                            | Navigate to `/about?LANG=MY`, then call `setLanguage('en', { syncQueryParam: true })`   | First: `language()` becomes `'my'` and persisted. Second: `router.url` becomes `'/about?lang=en'`                                      |
| 6   | Configurable `storageKey` and `queryParam`            | `provideLanguageConfig({ storageKey: 'custom.lang', queryParam: 'locale' })`, storage `{ 'custom.lang': 'my' }` | Navigate to `/about?LOCALE=EN`, then call `setLanguage('my', { syncQueryParam: true })` | Restores `'my'`; nav sets `'en'` & persists to `'custom.lang'`; `router.url` becomes `'/about?locale=my'`                              |
| 7   | `syncQueryParam: true`                                | `provideRouter(...)`, on `/about`                                                                               | Call `setLanguage('my', { syncQueryParam: true })`                                      | `language()` is `'my'`, `router.url` is `'/about?lang=my'`                                                                             |
| 8   | Unsupported language guard                            | Supported `['en', 'my']`                                                                                        | Call `setLanguage('fr', { navigate: false })`                                           | Ignored; `language()` remains `'en'`                                                                                                   |
