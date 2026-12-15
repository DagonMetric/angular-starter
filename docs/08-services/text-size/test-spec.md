# TextSizeService — Unit Test Specification

- **Test File**: `src/app/core/services/text-size/text-size.service.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Define local `createTestSiteConfig(defaultTextSize)` and `createMemoryStorage(initial)` helpers inside the spec file. Always call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

| #   | Scenario                                   | Given                                                                                                            | When                                                                   | Expected                                                                                                           |
| --- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | Default init                               | Empty memory storage, `defaultTextSize: 'default'`                                                               | Inject `TextSizeService`                                               | `textSize()` is `'default'`; `documentElement.getAttribute('data-text-size')` is `'default'`                       |
| 2   | Storage restore                            | Storage contains `{ 'test:text-size': 'large' }`, default `'default'`                                            | Inject `TextSizeService`                                               | `textSize()` is `'large'`                                                                                          |
| 3   | Query param precedence (browser)           | Storage has `'small'`, `PlatformLocation.search` is `'?text-size=large'`                                         | Inject `TextSizeService`                                               | `textSize()` is `'large'`, DOM attribute is `'large'`, storage updated to `'large'`                                |
| 4   | Query param on SSR                         | `PLATFORM_ID: 'server'`, storage has `'small'`, `PlatformLocation.search` is `'?text-size=large'`                | Inject `TextSizeService`                                               | `textSize()` is `'large'`, DOM attribute is `'large'`, storage remains `'small'` (untouched)                       |
| 5   | NavigationEnd sync & URL update            | `provideRouter([{ path: '**', component: TestDummyComponent }])`, default `'default'`                            | Navigate to `/about?text-size=large`, then call `setTextSize('small')` | First: `textSize()` becomes `'large'` and persisted. Second: `router.url` becomes `'/about?text-size=small'`       |
| 6   | Case-insensitive query param key & value   | `provideRouter(...)`, default `'default'`                                                                        | Navigate to `/about?TEXT-SIZE=LARGE`, then call `setTextSize('small')` | First: `textSize()` becomes `'large'` and persisted. Second: `router.url` becomes `'/about?text-size=small'`       |
| 7   | Configurable `storageKey` and `queryParam` | `provideTextSizeConfig({ storageKey: 'custom.font', queryParam: 'font' })`, storage `{ 'custom.font': 'large' }` | Navigate to `/about?FONT=SMALL`, then call `setTextSize('default')`    | Restores `'large'`; nav sets `'small'` & persists to `'custom.font'`; `router.url` becomes `'/about?font=default'` |
| 8   | `cycleTextSize()`                          | Default `'small'`, empty storage                                                                                 | Call `cycleTextSize()` three times                                     | Transitions `'default'` (persisted + DOM updated) -> `'large'` -> `'small'`                                        |
| 9   | `cleanupQueryParam: true` URL stripping    | `provideRouter(...)`, `provideTextSizeConfig({ cleanupQueryParam: true })`                                       | Navigate to `/about?text-size=large&foo=bar`                           | `textSize()` becomes `'large'`, persisted to storage, and `router.url` becomes `'/about?foo=bar'`                  |

## Mocking Notes

- When overriding `PlatformLocation` in `TestBed`, include `getBaseHrefFromDOM: () => '/'`, `onPopState: () => () => undefined`, and `onHashChange: () => () => undefined`.
- After calling `setTextSize()` when asserting `router.url`, flush router navigation via `await new Promise((resolve) => setTimeout(resolve, 0))`.
