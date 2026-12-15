# TextSizeService — Unit Test Specification

- **Test File**: `src/app/core/services/text-size/text-size.service.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Define local `createTestSiteConfig(defaultTextSize)` and `createMemoryStorage(initial)` helpers inside the spec file. Always call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

| #   | Scenario                         | Given                                                                                            | When                                                                  | Expected                                                                                                    |
| --- | -------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1   | Default init                     | Empty memory storage, `defaultTextSize: 'default'`                                               | Inject `TextSizeService`                                              | `textSize()` is `'default'`; `documentElement.getAttribute('data-text-size')` is `'default'`                |
| 2   | Storage restore                  | Storage contains `{ 'test:text-size': 'large' }`, default `'default'`                            | Inject `TextSizeService`                                              | `textSize()` is `'large'`                                                                                   |
| 3   | Query param precedence (browser) | Storage has `'small'`, `PlatformLocation.search` is `'?textSize=large'`                          | Inject `TextSizeService`                                              | `textSize()` is `'large'`, DOM attribute is `'large'`, storage updated to `'large'`                         |
| 4   | Query param on SSR               | `PLATFORM_ID: 'server'`, storage has `'small'`, `PlatformLocation.search` is `'?textSize=large'` | Inject `TextSizeService`                                              | `textSize()` is `'large'`, DOM attribute is `'large'`, storage remains `'small'` (untouched)                |
| 5   | NavigationEnd sync & URL update  | `provideRouter([{ path: '**', component: TestDummyComponent }])`, default `'default'`            | Navigate to `/about?textSize=large`, then call `setTextSize('small')` | First: `textSize()` becomes `'large'` and persisted. Second: `router.url` becomes `'/about?textSize=small'` |
| 6   | `cycleTextSize()`                | Default `'small'`, empty storage                                                                 | Call `cycleTextSize()` three times                                    | Transitions `'default'` (persisted + DOM updated) -> `'large'` -> `'small'`                                 |

## Mocking Notes

- When overriding `PlatformLocation` in `TestBed`, include `getBaseHrefFromDOM: () => '/'`, `onPopState: () => () => undefined`, and `onHashChange: () => () => undefined`.
- After calling `setTextSize()` when asserting `router.url`, flush router navigation via `await new Promise((resolve) => setTimeout(resolve, 0))`.
