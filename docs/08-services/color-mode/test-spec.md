# ColorModeService — Unit Test Specification

- **Test File**: `src/app/core/services/color-mode/color-mode.service.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Define local `createTestSiteConfig(defaultColorMode)` and `createMemoryStorage(initial)` helpers inside the spec file. Always call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

| #   | Scenario                                                    | Given                                                                                            | When                                                              | Expected                                                                                                |
| --- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1   | Default init                                                | Empty memory storage, `defaultColorMode: 'system'`                                               | Inject `ColorModeService`                                         | `mode()` is `'system'`; `documentElement.getAttribute('data-color-mode')` is `'system'`                 |
| 2   | Storage restore                                             | Storage contains `{ 'test:color-mode': 'dark' }`, default `'light'`                              | Inject `ColorModeService`                                         | `mode()` is `'dark'`; `resolvedMode()` is `'dark'`                                                      |
| 3   | Query param precedence (browser)                            | Storage has `'light'`, `PlatformLocation.search` is `'?colorMode=dark'`                          | Inject `ColorModeService`                                         | `mode()` is `'dark'`, DOM attribute is `'dark'`, storage updated to `'dark'`                            |
| 4   | Query param on SSR                                          | `PLATFORM_ID: 'server'`, storage has `'light'`, `PlatformLocation.search` is `'?colorMode=dark'` | Inject `ColorModeService`                                         | `mode()` is `'dark'`, DOM attribute is `'dark'`, storage remains `'light'` (untouched)                  |
| 5   | SSR `REQUEST` Cookie restore                                | `PLATFORM_ID: 'server'`, `REQUEST` with `cookie: 'test%3Acolor-mode=dark'`, no query param       | Inject `ColorModeService`                                         | `mode()` is `'dark'`, DOM attribute is `'dark'`                                                         |
| 6   | NavigationEnd sync & URL update                             | `provideRouter([{ path: '**', component: TestDummyComponent }])`, default `'light'`              | Navigate to `/about?colorMode=dark`, then call `setMode('light')` | First: `mode()` becomes `'dark'` and persisted. Second: `router.url` becomes `'/about?colorMode=light'` |
| 7   | Explicit options (`persist: false`, `syncQueryParam: true`) | `provideRouter(...)`, empty storage, on `/about`                                                 | Call `setMode('dark', { persist: false, syncQueryParam: true })`  | `mode()` is `'dark'`, storage remains `null`, `router.url` becomes `'/about?colorMode=dark'`            |
| 8   | `cycleMode()`                                               | Default `'light'`, empty storage                                                                 | Call `cycleMode()` three times                                    | Transitions `'dark'` (persisted + DOM updated) -> `'system'` -> `'light'`                               |
| 9   | OS `prefers-color-scheme` listener                          | Default `'system'`, mock `WINDOW.matchMedia` with `matches: false`                               | Emit `change` event with `{ matches: true }`                      | `resolvedMode()` transitions from `'light'` to `'dark'`                                                 |

## Mocking Notes

- When overriding `PlatformLocation` in `TestBed`, include `getBaseHrefFromDOM: () => '/'`, `onPopState: () => () => undefined`, and `onHashChange: () => () => undefined` so Angular's `PathLocationStrategy` / `Location` initialize cleanly.
- After calling `setMode()` when asserting `router.url`, flush router navigation via `await new Promise((resolve) => setTimeout(resolve, 0))`.
