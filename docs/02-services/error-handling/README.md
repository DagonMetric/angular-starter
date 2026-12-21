# AppErrorHandler

Reusable, SSR-safe Angular v22+ global `ErrorHandler` that unwraps rejection payloads (`unwrapError()`), normalizes unknown thrown values via `errorToString()`, routes unhandled errors to `LoggerService.fatal(...)`, and recovers from post-deployment stale lazy-chunk / dynamic module import errors (`isChunkLoadError()`) by prompting the user to reload via `NotificationService`.

## 1. Requirements

1. **White-Label Portability**: Zero hardcoded brand or telemetry vendor references; delegates error recording and `chunk_load_error` event tracking to `LoggerService` and reload prompts to `NotificationService` using configurable i18n keys (`DEFAULT_CHUNK_ERROR_MESSAGE_KEY`, `DEFAULT_CHUNK_RELOAD_ACTION_KEY`).
2. **Safe Error Unwrapping & Normalization**: `unwrapError(error: unknown)` unwraps nested `rejection` / `reason` wrappers (e.g., `PromiseRejectionEvent`), and `errorToString(error: unknown)` converts `Error` instances, strings, objects with string `message`, `null`, `undefined`, primitives, and JSON-serializable objects without ever falling back to `[object Object]` or throwing on circular references.
3. **Stale Chunk Load Detection & Recovery**: When running in an online browser (`isPlatformBrowser(PLATFORM_ID)` and `NAVIGATOR?.onLine !== false`) and `isChunkLoadError(error)` matches a failed dynamic chunk/module load (Chromium, Firefox, Safari, or `ChunkLoadError`), `AppErrorHandler` throttles duplicate prompts, tracks `chunk_load_error`, and lazily resolves `NotificationService` via `Injector` to display a persistent reload snackbar that calls `WINDOW?.location.reload()`.
4. **Global Registration & Configuration**: Provided via `provideAppErrorHandler(config?)` and optional `provideErrorHandlingConfig(config)` (`ERROR_HANDLING_CONFIG`).

## 2. Architecture & File Layout

```text
src/app/core/services/error-handling/
├── error-handling.models.ts # ErrorHandlingConfig, ERROR_HANDLING_CONFIG, unwrapError(), errorToString(), isChunkLoadError()
├── app-error-handler.ts     # AppErrorHandler & provideAppErrorHandler()
└── app-error-handler.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service         | Source                                             | Optional | Purpose                                                                       |
| ----------------------- | -------------------------------------------------- | -------- | ----------------------------------------------------------------------------- |
| `PLATFORM_ID`           | `@angular/core`                                    | No       | Guard browser-only chunk reload prompts during SSR/prerendering               |
| `Injector`              | `@angular/core`                                    | No       | Lazily resolve `NotificationService` without eager cyclic bootstrap DI        |
| `WINDOW`                | `@core/tokens/browser-tokens`                      | No       | Trigger `location.reload()` when user clicks the reload action                |
| `NAVIGATOR`             | `@core/tokens/browser-tokens`                      | No       | Check `onLine` before prompting reload on failed dynamic chunk imports        |
| `LoggerService`         | `@core/services/logger/logger.service`             | No       | Record unhandled errors at `fatal` level and track `chunk_load_error`         |
| `ERROR_HANDLING_CONFIG` | `./error-handling.models`                          | Yes      | Customize `notifyOnChunkError`, `chunkErrorMessageKey`, `reloadActionKey`     |
| `NotificationService`   | `@core/services/notification/notification.service` | Lazy     | Display localized reload prompt via `injector.get(NotificationService, null)` |

## 3. Public API

### Models & Helpers (`error-handling.models.ts`)

- `const DEFAULT_CHUNK_ERROR_MESSAGE_KEY = 'common.updateAvailable'`
- `const DEFAULT_CHUNK_RELOAD_ACTION_KEY = 'common.reload'`
- `interface ErrorHandlingConfig` (`notifyOnChunkError?`, `chunkErrorMessageKey?`, `reloadActionKey?`)
- `const ERROR_HANDLING_CONFIG: InjectionToken<ErrorHandlingConfig>`
- `function provideErrorHandlingConfig(config: ErrorHandlingConfig): EnvironmentProviders`
- `function unwrapError(error: unknown): unknown`
- `function errorToString(error: unknown): string`
- `function isChunkLoadError(error: unknown): boolean`

### Error Handler (`app-error-handler.ts`)

- `class AppErrorHandler extends ErrorHandler` — overrides `handleError(error: unknown): void`, logs `this.logger.fatal(errorToString(error), { source: 'AppErrorHandler', error })`, and triggers a throttled reload prompt via `NotificationService` on online browser chunk load failures.
- `function provideAppErrorHandler(config?: ErrorHandlingConfig): EnvironmentProviders` — provides `{ provide: ErrorHandler, useClass: AppErrorHandler }` and optional `ERROR_HANDLING_CONFIG`.

## 4. Usage Example

```ts
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [provideAppErrorHandler()]
};
```
