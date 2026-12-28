# AppErrorHandler

Reusable, SSR-safe Angular v22+ global `ErrorHandler` that unwraps rejection payloads (`unwrapError()`), normalizes unknown thrown values via `errorToString()`, routes unhandled errors to `LoggerService.fatal(...)`, and handles failed lazy-chunk / dynamic module imports (`isChunkLoadError()`) by probing same-origin server reachability to show either a stale-deployment update prompt or a server/connection error notification via `NotificationService`.

## 1. Requirements

1. **White-Label Portability**: Zero hardcoded brand or telemetry vendor references; delegates error recording and `chunk_load_error` event tracking (`params: { server_reachable }`) to `LoggerService` and reload prompts to `NotificationService` using configurable i18n keys (`DEFAULT_CHUNK_ERROR_MESSAGE_KEY`, `DEFAULT_OFFLINE_ERROR_MESSAGE_KEY`, `DEFAULT_CHUNK_RELOAD_ACTION_KEY`).
2. **Safe Error Unwrapping & Normalization**: `unwrapError(error: unknown)` unwraps nested `rejection` / `reason` wrappers (e.g., `PromiseRejectionEvent`), and `errorToString(error: unknown)` converts `Error` instances, strings, objects with string `message`, `null`, `undefined`, primitives, and JSON-serializable objects without ever falling back to `[object Object]` or throwing on circular references.
3. **Reachability-Aware Chunk Load Recovery**: When running in a browser (`isPlatformBrowser(PLATFORM_ID)`) and `isChunkLoadError(error)` matches a failed dynamic chunk/module load (Chromium, Firefox, Safari, or `ChunkLoadError`), `AppErrorHandler` throttles concurrent prompts, probes same-origin server reachability (`NAVIGATOR?.onLine !== false` + `WINDOW.fetch(location.href, { method: 'HEAD', cache: 'no-store', signal })` with `DEFAULT_REACHABILITY_TIMEOUT_MS` timeout), tracks `chunk_load_error` with `{ server_reachable }`, and dynamically imports (`import('@core/services/notification/notification.service')`) and resolves `NotificationService` via `Injector` (keeping `@angular/material/snack-bar` out of the initial `main.js` bundle):
   - **Server reachable (`status < 500`)**: Displays a persistent (`durationMs: 0`, `kind: 'info'`) update prompt (`DEFAULT_CHUNK_ERROR_MESSAGE_KEY`) with `DEFAULT_CHUNK_RELOAD_ACTION_KEY` calling `WINDOW?.location.reload()`.
   - **Offline browser or unreachable server (`onLine === false`, network error/timeout, or `status >= 500`)**: Displays an auto-dismissing (`DEFAULT_OFFLINE_NOTIFICATION_DURATION_MS`, `kind: 'error'`) connection error prompt (`DEFAULT_OFFLINE_ERROR_MESSAGE_KEY`) with `DEFAULT_CHUNK_RELOAD_ACTION_KEY`, and resets prompt throttling when dismissed (`afterDismissed()`) or reloaded.
4. **Global Registration & Configuration**: Provided via `provideAppErrorHandler(config?)` and optional `provideErrorHandlingConfig(config)` (`ERROR_HANDLING_CONFIG`).

## 2. Architecture & File Layout

```text
src/app/core/services/error-handling/
├── error-handling.models.ts # ErrorHandlingConfig, ERROR_HANDLING_CONFIG, defaults, unwrapError(), errorToString(), isChunkLoadError()
├── app-error-handler.ts     # AppErrorHandler & provideAppErrorHandler()
└── app-error-handler.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service         | Source                                             | Optional | Purpose                                                                                                                                           |
| ----------------------- | -------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PLATFORM_ID`           | `@angular/core`                                    | No       | Guard browser-only chunk load probes and prompts during SSR/prerendering                                                                          |
| `Injector`              | `@angular/core`                                    | No       | Lazily resolve `NotificationService` without eager cyclic bootstrap DI                                                                            |
| `WINDOW`                | `@core/tokens/browser-tokens`                      | No       | Probe same-origin reachability via `fetch()`/`location.href` and call `location.reload()`                                                         |
| `NAVIGATOR`             | `@core/tokens/browser-tokens`                      | No       | Short-circuit reachability probe immediately when `onLine === false`                                                                              |
| `LoggerService`         | `@core/services/logger/logger.service`             | No       | Record unhandled errors at `fatal` level and track `chunk_load_error`                                                                             |
| `ERROR_HANDLING_CONFIG` | `./error-handling.models`                          | Yes      | Customize `notifyOnChunkError`, message/action keys, and `reachabilityTimeoutMs`                                                                  |
| `NotificationService`   | `@core/services/notification/notification.service` | Lazy     | Dynamically imported (`import(...)`) and resolved via `injector.get(NotificationService)` so `@angular/material/snack-bar` stays out of `main.js` |

## 3. Public API

### Models & Helpers (`error-handling.models.ts`)

- `const DEFAULT_CHUNK_ERROR_MESSAGE_KEY = 'common.updateAvailable'`
- `const DEFAULT_OFFLINE_ERROR_MESSAGE_KEY = 'common.connectionError'`
- `const DEFAULT_CHUNK_RELOAD_ACTION_KEY = 'common.reload'`
- `const DEFAULT_REACHABILITY_TIMEOUT_MS = 3000`
- `const DEFAULT_OFFLINE_NOTIFICATION_DURATION_MS = 6000`
- `interface ErrorHandlingConfig` (`notifyOnChunkError?`, `chunkErrorMessageKey?`, `offlineErrorMessageKey?`, `reloadActionKey?`, `reachabilityTimeoutMs?`)
- `const ERROR_HANDLING_CONFIG: InjectionToken<ErrorHandlingConfig>`
- `function provideErrorHandlingConfig(config: ErrorHandlingConfig): EnvironmentProviders`
- `function unwrapError(error: unknown): unknown`
- `function errorToString(error: unknown): string`
- `function isChunkLoadError(error: unknown): boolean`

### Error Handler (`app-error-handler.ts`)

- `class AppErrorHandler extends ErrorHandler` — overrides `handleError(error: unknown): void`, logs `this.logger.fatal(errorToString(error), { source: 'AppErrorHandler', error })`, and triggers a reachability-aware, throttled notification via `NotificationService` on browser chunk load failures.
- `function provideAppErrorHandler(config?: ErrorHandlingConfig): EnvironmentProviders` — provides `{ provide: ErrorHandler, useClass: AppErrorHandler }` and optional `ERROR_HANDLING_CONFIG`.

## 4. Usage Example

```ts
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [provideAppErrorHandler()]
};
```
