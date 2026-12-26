# RouteAnnouncerService — Unit Test Specification

- **Test File**: `src/app/core/services/route-announcer/route-announcer.service.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Mock `LiveAnnouncer` with a Vitest spy and restore fake timers in `afterEach`.

## Test Matrix

| #   | Scenario                                                              | Given                                                                                                                                | When                                                                                     | Expected                                                                                                                                      |
| --- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skip initial load, announce route change, ignore query/fragment edits | Default config, `/` and `/about` routes, mocked `LiveAnnouncer`                                                                      | Navigate to `/`, then `/about` (with updated `Title`), then `/about?color-mode=dark#top` | Initial `/` is silent; `/about` announces `'About \| Starter'` with `'polite'` and updates `lastAnnouncement()`; query/fragment nav is silent |
| 2   | Custom `formatMessage`, `politeness`, initial & query announcements   | `provideRouteAnnouncerConfig` with `assertive`, `skipInitialNavigation: false`, `announceQueryChanges: true`, custom `formatMessage` | Navigate to `/`, then `/?tab=2`                                                          | Announces formatted message with `'assertive'` for both initial load and query-param navigation                                               |
| 3   | Runtime `setEnabled(false)` and SSR no-op guard                       | First `PLATFORM_ID: 'server'`, then browser with `setEnabled`                                                                        | Call `announceCurrentRoute` & `announce` on SSR, disable in browser, then re-enable      | SSR never invokes `LiveAnnouncer`; disabled browser stays silent; re-enabled browser announces `'Ready'` and updates `lastAnnouncement()`     |
