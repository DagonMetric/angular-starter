# LoggerService — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/logger/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe Angular v22+ pluggable `LoggerService` and built-in Console, Gtag, and Firebase Analytics providers under `src/app/core/services/logger/`.

### Global Project Constraints

- Angular v22+: use `@Service()` for `LoggerService`, `inject()` at the top of the class (`@angular-eslint/inject-at-top`).
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `any`. Isolate `// eslint-disable-next-line no-console` strictly inside `console-logger.sink.ts`.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`.

### File 1: `src/app/core/services/logger/logger.models.ts`

Export: `LogLevel`, `ActiveLogLevel`, `LOG_LEVEL_PRIORITY`, `DEFAULT_LOG_MAX_ENTRIES`, `LogEventParams`, `TrackEventInfo`, `PageViewEventParams`, `LogEntry`, `TrackedEventRecord`, `LogProviderFilterConfig`, `LoggerConfig`, `LogSink`, `LOGGER_CONFIG`, `LOG_SINK`, `provideLoggerConfig`, `provideLogSink`.

### File 2: `src/app/core/services/logger/logger.service.ts`

1. Decorate class `LoggerService` with `@Service()`.
2. Inject `LOGGER_CONFIG` and `LOG_SINK` (`{ optional: true }`).
3. Expose `minLevel`, `maxEntries`, `entries`, `events`, `userId`, and methods: `log`, `trace`, `debug`, `info`, `warn`, `error`, `fatal`, `trackEvent`, `trackPageView`, `setUserId`, `setDefaultEventProperties`, `flush`, `clear`.
4. Initialize `defaultEventProperties` from `LOGGER_CONFIG.defaultEventProperties` (notifying sinks on startup when non-empty) and merge them into every `log()` entry `context`, `trackEvent()` `params`, and `trackPageView()` `params` while allowing per-call overrides.
5. Support per-provider filter rules under `config.providers?.[sink.name]` (`minLevel`, `trackEvents`, `trackPageViews`) and isolate sink errors via `try/catch`.

### File 3: `src/app/core/services/logger/providers/console-logger.sink.ts`

Export `CONSOLE_LOG_SINK_NAME = 'console'`, `ConsoleLogSinkOptions`, `createConsoleLogSink`, `provideConsoleLogger` (injecting `PLATFORM_ID` for `browserOnly` guard).

### File 4: `src/app/core/services/logger/providers/gtag-logger.sink.ts`

Export `GTAG_LOG_SINK_NAME = 'gtag'`, `GtagFunction`, `GtagLogSinkOptions`, `createGtagLogSink`, `provideGtagLogger` (injecting `PLATFORM_ID` and `WINDOW`).

### File 5: `src/app/core/services/logger/providers/firebase-analytics-logger.sink.ts`

Export `FIREBASE_ANALYTICS_LOG_SINK_NAME = 'firebaseAnalytics'`, `FirebaseAnalyticsAdapter`, `FirebaseAnalyticsLogSinkOptions`, `createFirebaseAnalyticsLogSink`, `provideFirebaseAnalyticsLogger` (injecting `PLATFORM_ID`).

### File 6: `src/app/core/services/logger/logger.service.spec.ts`

Implement all 7 test cases specified in `docs/starter/services/logger/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
