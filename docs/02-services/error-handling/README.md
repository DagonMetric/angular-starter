# AppErrorHandler

Reusable, SSR-safe Angular v22+ global `ErrorHandler` that normalizes unknown thrown values via `errorToString()` and routes unhandled errors to `LoggerService.fatal(...)`.

## 1. Requirements

1. **White-Label Portability**: Zero hardcoded brand or telemetry vendor references; delegates error recording to `LoggerService`, which dispatches to any registered `LOG_SINK`.
2. **Safe Error Normalization**: `errorToString(error: unknown)` converts `Error` instances, strings, objects with string `message`, `null`, `undefined`, primitives, and JSON-serializable objects without ever falling back to `[object Object]` or throwing on circular references.
3. **Global Registration**: Provided via `provideAppErrorHandler()` (`{ provide: ErrorHandler, useClass: AppErrorHandler }`).

## 2. Architecture & File Layout

```text
src/app/core/services/error-handling/
├── error-handling.models.ts # errorToString() normalization helper
├── app-error-handler.ts     # AppErrorHandler & provideAppErrorHandler()
└── app-error-handler.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service | Source                                 | Optional | Purpose                                  |
| --------------- | -------------------------------------- | -------- | ---------------------------------------- |
| `LoggerService` | `@core/services/logger/logger.service` | No       | Record unhandled errors at `fatal` level |

## 3. Public API

### Helpers (`error-handling.models.ts`)

- `function errorToString(error: unknown): string`

### Error Handler (`app-error-handler.ts`)

- `class AppErrorHandler extends ErrorHandler` — overrides `handleError(error: unknown): void` and calls `this.logger.fatal(errorToString(error), { source: 'AppErrorHandler', error })`.
- `function provideAppErrorHandler(): EnvironmentProviders` — provides `{ provide: ErrorHandler, useClass: AppErrorHandler }`.

## 4. Usage Example

```ts
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [provideAppErrorHandler()]
};
```
