# LoggerService

Reusable, SSR-safe Angular v22+ pluggable logging and analytics telemetry service with level filtering, per-provider filter rules, bounded in-memory signal ring buffers (`entries`, `events`), user/default property context, and built-in pluggable providers for **Console**, **Google Analytics (gtag / GA4)**, and **Firebase Analytics**.

## 1. Requirements

1. **Pluggable Multi-Provider Architecture**: Dispatches logs, user events (`trackEvent`), and page views (`trackPageView`) to any number of `LOG_SINK` providers registered via `provideLogSink(...)`, `provideConsoleLogger(...)`, `provideGtagLogger(...)`, or `provideFirebaseAnalyticsLogger(...)`.
2. **Zero Forced Vendor Dependencies**: Built-in `gtag` and `firebaseAnalytics` providers use typed adapters rather than bundling vendor SDKs, keeping starter bundle size minimal for projects that don't need them.
3. **Log Levels & Per-Provider Filtering**: Supports `'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal' | 'none'` (`LOG_LEVEL_PRIORITY`), plus per-provider overrides (`providers[sink.name]`) for `minLevel`, `trackEvents` (`boolean | Record<string, boolean>`), and `trackPageViews`.
4. **Bounded Signal Ring Buffers**: Stores recent logs (`entries()`) and tracked events (`events()`) capped at `maxEntries` (default `DEFAULT_LOG_MAX_ENTRIES = 100`).
5. **Default Properties Propagation**: Merges `defaultEventProperties` (configured via `LOGGER_CONFIG.defaultEventProperties` or `setDefaultEventProperties()`, e.g., `app_id` and `app_version`) into every log entry's `context` (`trace`/`debug`/`info`/`warn`/`error`/`fatal`), `trackEvent` `params`, and `trackPageView` `params` (while letting per-call `context`/`params` override defaults), and forwards them to sinks supporting `setDefaultEventProperties`.
6. **Fault Isolation**: Wraps every sink call in `try/catch` so a failing telemetry backend never crashes the app.

## 2. Architecture & File Layout

```text
src/app/core/services/logger/
├── logger.models.ts                              # Levels, event/page-view models, LoggerConfig, LogSink, DI tokens & providers
├── logger.service.ts                             # @Service() singleton LoggerService implementation
├── providers/
│   ├── console-logger.sink.ts                    # CONSOLE_LOG_SINK_NAME, createConsoleLogSink(), provideConsoleLogger()
│   ├── gtag-logger.sink.ts                       # GTAG_LOG_SINK_NAME, createGtagLogSink(), provideGtagLogger()
│   └── firebase-analytics-logger.sink.ts         # FIREBASE_ANALYTICS_LOG_SINK_NAME, createFirebaseAnalyticsLogSink(), provideFirebaseAnalyticsLogger()
└── logger.service.spec.ts                        # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service | Source                        | Optional | Purpose                                                                                                         |
| --------------- | ----------------------------- | -------- | --------------------------------------------------------------------------------------------------------------- |
| `LOGGER_CONFIG` | `./logger.models`             | Yes      | Global and per-provider `minLevel`, `trackEvents`, `trackPageViews`, `maxEntries`, and `defaultEventProperties` |
| `LOG_SINK`      | `./logger.models`             | Yes      | Multi-provider array of `LogSink` destinations                                                                  |
| `PLATFORM_ID`   | `@angular/core`               | No       | Guard browser-only execution in built-in providers                                                              |
| `WINDOW`        | `@core/tokens/browser-tokens` | No       | Resolve `window.gtag` safely in `provideGtagLogger`                                                             |

## 3. Public API

### Core Models (`logger.models.ts`)

- `type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal' | 'none'`
- `type ActiveLogLevel = Exclude<LogLevel, 'none'>`
- `const LOG_LEVEL_PRIORITY: Readonly<Record<LogLevel, number>>`
- `const DEFAULT_LOG_MAX_ENTRIES = 100`
- `type LogEventParams = Readonly<Record<string, unknown>>`
- `interface TrackEventInfo { readonly name: string; readonly params?: LogEventParams; }`
- `interface PageViewEventParams { readonly page_path: string; readonly page_title?: string; readonly page_location?: string; readonly screen_name?: string; readonly screen_class?: string; readonly language?: string; readonly [key: string]: unknown; }`
- `interface LogEntry`, `interface TrackedEventRecord`, `interface LogProviderFilterConfig`, `interface LoggerConfig`, `interface LogSink`
- `const LOGGER_CONFIG: InjectionToken<LoggerConfig>`
- `const LOG_SINK: InjectionToken<readonly LogSink[]>`
- `function provideLoggerConfig(config: LoggerConfig): EnvironmentProviders`
- `function provideLogSink(sink: LogSink): EnvironmentProviders`

### Built-in Pluggable Providers (`providers/`)

- **Console**: `CONSOLE_LOG_SINK_NAME`, `ConsoleLogSinkOptions`, `createConsoleLogSink()`, `provideConsoleLogger()`
- **Gtag (GA4)**: `GTAG_LOG_SINK_NAME`, `GtagFunction`, `GtagLogSinkOptions`, `createGtagLogSink()`, `provideGtagLogger()`
- **Firebase Analytics**: `FIREBASE_ANALYTICS_LOG_SINK_NAME`, `FirebaseAnalyticsAdapter`, `FirebaseAnalyticsLogSinkOptions`, `createFirebaseAnalyticsLogSink()`, `provideFirebaseAnalyticsLogger()`

### Service (`LoggerService`)

- `readonly minLevel: LogLevel`, `readonly maxEntries: number`
- `readonly entries: Signal<readonly LogEntry[]>`, `readonly events: Signal<readonly TrackedEventRecord[]>`, `readonly userId: Signal<string | null>`
- `log()`, `trace()`, `debug()`, `info()`, `warn()`, `error()`, `fatal()`
- `trackEvent(event: TrackEventInfo): void`
- `trackPageView(params: PageViewEventParams): void`
- `setUserId(userId: string | null): void`
- `setDefaultEventProperties(properties: LogEventParams): void`
- `flush(): Promise<void>`
- `clear(): void`

## 4. Usage Example

```ts
// app.config.ts
// Prefer starter-owned `@core/analytics/gtag.adapter` (`provideGtagAnalytics`) or
// `@core/analytics/firebase-analytics.adapter` (`provideFirebaseAnalytics`) — run
// `npm run sync:analytics` after changing `environment.production.ts` to keep `app.config.ts` in sync.
// CSP-compliant, Consent Mode v2-gated production telemetry.
export const appConfig: ApplicationConfig = {
  providers: [
    provideLoggerConfig({
      minLevel: isDevMode() ? 'debug' : 'warn',
      defaultEventProperties: {
        app_id: 'angular-starter.dagonmetric.dev',
        app_version: environment.appVersion
      },
      providers: {
        console: { minLevel: isDevMode() ? 'debug' : 'none' },
        gtag: { minLevel: 'error', trackPageViews: true, trackEvents: true }
      }
    }),
    provideConsoleLogger({ disabled: !isDevMode() }),
    provideGtagAnalytics(environment.gtagMeasurementId)
    // provideFirebaseAnalytics(environment.firebaseConfig)
  ]
};
```
