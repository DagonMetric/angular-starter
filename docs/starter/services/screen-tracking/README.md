# ScreenTrackingService

Reusable, SSR-safe Angular v22+ service that automatically tracks route page views (`NavigationEnd`) and dispatches page views and custom user events through `LoggerService` to all configured pluggable analytics sinks (Console, Gtag/GA4, Firebase Analytics, or custom sinks).

## 1. Requirements

1. **Automatic Route Page-View Tracking**: Subscribes to Angular Router `NavigationEnd` events on the browser, defers via `setTimeout(..., 0)` (cancelling any prior pending timer on rapid navigations and on destroy) so routed page components (`SeoService.updatePageMeta()`) update `<title>` first, and calls `LoggerService.trackPageView(...)`.
2. **Rich Screen Context**: Resolves `page_path`, `page_title`, `page_location` (using `window.location.href`, or falling back to configured `APP_CORE_CONFIG.siteUrl`, then `window.location.origin`, then normalized `page_path`), `screen_name` (from route `data['screenName']` or normalized path), minification-safe `screen_class` (priority: route `data['screenClass']` → PascalCase component `selector` via `reflectComponentType` with configurable `selectorPrefix` stripped → non-mangled `component.name` fallback, omitting 1–2 char mangled names), and active `language`.
3. **Consecutive Path Deduplication**: Skips duplicate consecutive `page_path` emissions by default (`deduplicateConsecutivePaths !== false`).
4. **Custom User Event Helper**: Provides `trackEvent(name, params?)` respecting the `enabled` signal.
5. **SSR Safety & Cleanup**: Runs browser-only (`isPlatformBrowser(PLATFORM_ID)`), cleans up router subscriptions via `takeUntilDestroyed(DestroyRef)`, and calls `logger.flush()` on destroy.

## 2. Architecture & File Layout

```text
src/app/core/services/screen-tracking/
├── screen-tracking.models.ts       # ScreenTrackingConfig, SCREEN_TRACKING_CONFIG, provideScreenTrackingConfig()
├── screen-tracking.service.ts      # @Service() singleton ScreenTrackingService implementation
└── screen-tracking.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service          | Source                                 | Optional | Purpose                                                                 |
| ------------------------ | -------------------------------------- | -------- | ----------------------------------------------------------------------- |
| `DOCUMENT`               | `@angular/core`                        | No       | Read fallback `document.title` and `documentElement.lang`               |
| `PLATFORM_ID`            | `@angular/core`                        | No       | Guard browser-only page view tracking                                   |
| `DestroyRef`             | `@angular/core`                        | No       | Clean up router subscription and flush logger on destroy                |
| `Title`                  | `@angular/platform-browser`            | No       | Read current document `<title>`                                         |
| `WINDOW`                 | `@core/tokens/browser-tokens`          | No       | Read `window.location` safely                                           |
| `APP_CORE_CONFIG`        | `@core/tokens/app-core-config.token`   | No       | Optional fallback `siteUrl` and `defaultLanguage`                       |
| `LoggerService`          | `@core/services/logger/logger.service` | No       | Dispatch `trackPageView`, `trackEvent`, and `flush`                     |
| `SCREEN_TRACKING_CONFIG` | `./screen-tracking.models`             | Yes      | Optional `enabled`, `deduplicateConsecutivePaths`, and `selectorPrefix` |
| `Router`                 | `@angular/router`                      | Yes      | Subscribe to `NavigationEnd` and inspect route snapshot                 |

## 3. Public API

### Models (`screen-tracking.models.ts`)

- `interface ScreenTrackingConfig { readonly enabled?: boolean; readonly deduplicateConsecutivePaths?: boolean; readonly selectorPrefix?: string; }`
- `const SCREEN_TRACKING_CONFIG: InjectionToken<ScreenTrackingConfig>`
- `function provideScreenTrackingConfig(config: ScreenTrackingConfig): EnvironmentProviders`

### Service (`ScreenTrackingService`)

- `readonly enabled: Signal<boolean>`
- `readonly lastTrackedPageView: Signal<PageViewEventParams | null>`
- `setEnabled(enabled: boolean): void`
- `trackEvent(name: string, params?: LogEventParams): void`
- `trackCurrentPage(path?: string): PageViewEventParams | null`

## 4. Usage Example

```ts
// app.config.ts
provideAppInitializer(() => {
  inject(ScreenTrackingService);
});

// Inside a component
private readonly tracking = inject(ScreenTrackingService);
onCtaClick(): void {
  this.tracking.trackEvent('click_cta', { placement: 'hero' });
}
```
