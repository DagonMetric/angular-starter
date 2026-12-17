# ScreenTrackingService — Unit Test Specification

- **Test File**: `src/app/core/services/screen-tracking/screen-tracking.service.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Always call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

| #   | Scenario                                             | Given                                                                                   | When                                                                      | Expected                                                                                           |
| --- | ---------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1   | Automatic page-view tracking on `NavigationEnd`      | `provideRouter` with `HomeStubPage` (`data.screenName: 'Home'`) & `AboutStubPage`       | Navigate to `'/'` then `'/about'` with `Title.setTitle(...)`              | Emits 2 page views with resolved `page_path`, `page_title`, `screen_name`, and `screen_class`      |
| 2   | Deduplication, `trackEvent`, and `setEnabled(false)` | Default `ScreenTrackingService` with capturing `LOG_SINK`                               | Call `trackCurrentPage('/about')` twice, `trackEvent`, then disable       | Second identical path skipped; `trackEvent` forwards when enabled; disabled state suppresses both  |
| 3   | `deduplicateConsecutivePaths: false` and SSR safety  | First: config `{ deduplicateConsecutivePaths: false }`. Second: `PLATFORM_ID: 'server'` | Track `'/about'` twice in browser; call `trackCurrentPage('/')` on server | Browser logs both calls when deduplication disabled; server returns `null` safely without throwing |
| 4   | Timer cleanup and logger flush on destroy            | `provideRouter` with `AboutStubPage` and capturing `LOG_SINK` with `flush` spy          | Navigate to `'/about'`, destroy injector before `setTimeout(..., 0)` runs | Pending `trackCurrentPage` is cancelled (`0` page views emitted) and `flush` is called once        |
