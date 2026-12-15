# LoggerService & AppErrorHandler

Reusable, SSR-safe Angular v22+ structured logging service and global Angular `ErrorHandler` with level filtering, a bounded in-memory signal ring buffer, pluggable `LOG_SINK` multi-providers, and zero `console.*` usage.

## 1. Requirements

1. **White-Label & Zero `console.*`**: Never calls `console.*` directly (compliant with ESLint `no-console`). Dispatches structured `LogEntry` objects to any number of pluggable `LOG_SINK` providers (e.g., Sentry, Firebase Crashlytics, OpenTelemetry, or custom dev sinks).
2. **Log Levels & Filtering**: Supports `'debug' | 'info' | 'warn' | 'error' | 'fatal'` with numeric priority mapping (`LOG_LEVEL_PRIORITY`). Entries below `minLevel` (default `'info'`) are ignored.
3. **Bounded Ring Buffer**: Stores recent entries in a readonly `entries` signal capped at `maxEntries` (default `DEFAULT_LOG_MAX_ENTRIES = 100`, configurable via `LOGGER_CONFIG`; `0` disables in-memory retention).
4. **Fault Isolation**: Wraps each `sink.write(entry)` call in `try/catch` so a failing sink never crashes the application.
5. **Global Error Handling**: `AppErrorHandler` extends Angular's `ErrorHandler`, normalizes unknown errors via `errorToString(error)`, and routes them to `LoggerService.fatal(...)`. Registered via `provideAppErrorHandler()`.

## 2. Architecture & File Layout

```text
src/app/core/services/logger/
├── logger.models.ts       # LogLevel, LOG_LEVEL_PRIORITY, DEFAULT_LOG_MAX_ENTRIES, LogEntry, LogSink, LoggerConfig, LOGGER_CONFIG, LOG_SINK, provideLoggerConfig(), provideLogSink(), errorToString()
├── logger.service.ts      # @Service() singleton LoggerService implementation
├── app-error-handler.ts   # AppErrorHandler & provideAppErrorHandler()
└── logger.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service | Source             | Optional | Purpose                                               |
| --------------- | ------------------ | -------- | ----------------------------------------------------- |
| `LOGGER_CONFIG` | `./logger.models`  | Yes      | Optional `minLevel` and `maxEntries` overrides        |
| `LOG_SINK`      | `./logger.models`  | Yes      | Multi-provider array of `LogSink` destinations        |
| `LoggerService` | `./logger.service` | No       | Injected by `AppErrorHandler` to log unhandled errors |

## 3. Public API

### Models (`logger.models.ts`)

- `type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal'`
- `const LOG_LEVEL_PRIORITY: Readonly<Record<LogLevel, number>>`
- `const DEFAULT_LOG_MAX_ENTRIES = 100`
- `interface LogEntry { readonly level: LogLevel; readonly message: string; readonly timestamp: string; readonly context?: Readonly<Record<string, unknown>>; }`
- `interface LogSink { write(entry: LogEntry): void; }`
- `interface LoggerConfig { readonly minLevel?: LogLevel; readonly maxEntries?: number; }`
- `const LOGGER_CONFIG: InjectionToken<LoggerConfig>`
- `const LOG_SINK: InjectionToken<readonly LogSink[]>`
- `function provideLoggerConfig(config: LoggerConfig): EnvironmentProviders`
- `function provideLogSink(sink: LogSink): EnvironmentProviders`
- `function errorToString(error: unknown): string`

### Service (`LoggerService`)

- `readonly minLevel: LogLevel` — resolved minimum log level (default `'info'`).
- `readonly maxEntries: number` — resolved max in-memory entries (default `100`).
- `readonly entries: Signal<readonly LogEntry[]>` — readonly signal of recorded log entries.
- `log(level: LogLevel, message: string, context?: Readonly<Record<string, unknown>>): void`
- `debug(message: string, context?: Readonly<Record<string, unknown>>): void`
- `info(message: string, context?: Readonly<Record<string, unknown>>): void`
- `warn(message: string, context?: Readonly<Record<string, unknown>>): void`
- `error(message: string, context?: Readonly<Record<string, unknown>>): void`
- `fatal(message: string, context?: Readonly<Record<string, unknown>>): void`
- `clear(): void`

### Error Handler (`app-error-handler.ts`)

- `class AppErrorHandler extends ErrorHandler` — overrides `handleError(error: unknown): void` and calls `this.logger.fatal(errorToString(error), { source: 'AppErrorHandler', error })`.
- `function provideAppErrorHandler(): EnvironmentProviders` — provides `{ provide: ErrorHandler, useClass: AppErrorHandler }`.

## 4. Usage Example

```ts
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideAppErrorHandler(),
    provideLoggerConfig({ minLevel: 'info', maxEntries: 50 }),
    provideLogSink({
      write: (entry) => {
        // Forward to external telemetry / analytics service
      }
    })
  ]
};
```
