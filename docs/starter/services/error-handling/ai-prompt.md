# AppErrorHandler — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/error-handling/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe Angular v22+ `AppErrorHandler` under `src/app/core/services/error-handling/`.

### Global Project Constraints

- Angular v22+: use `@Injectable()` for `AppErrorHandler`, `inject()` at the top of the class (`@angular-eslint/inject-at-top`).
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`, no `@typescript-eslint/no-base-to-string` violations.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`.

### File 1: `src/app/core/services/error-handling/error-handling.models.ts`

1. Export `DEFAULT_CHUNK_ERROR_MESSAGE_KEY = 'common.updateAvailable'`, `DEFAULT_OFFLINE_ERROR_MESSAGE_KEY = 'common.connectionError'`, `DEFAULT_CHUNK_RELOAD_ACTION_KEY = 'common.reload'`, `DEFAULT_REACHABILITY_TIMEOUT_MS = 3000`, and `DEFAULT_OFFLINE_NOTIFICATION_DURATION_MS = 6000`.
2. Export `interface ErrorHandlingConfig` (`readonly notifyOnChunkError?: boolean`, `readonly chunkErrorMessageKey?: string`, `readonly offlineErrorMessageKey?: string`, `readonly reloadActionKey?: string`, `readonly reachabilityTimeoutMs?: number`), `ERROR_HANDLING_CONFIG = new InjectionToken<ErrorHandlingConfig>('ERROR_HANDLING_CONFIG')`, and `provideErrorHandlingConfig(config: ErrorHandlingConfig): EnvironmentProviders`.
3. Export `unwrapError(error: unknown): unknown` unwrapping up to 3 levels of `{ rejection }` or `{ reason }` wrapper objects.
4. Export `errorToString(error: unknown): string` calling `unwrapError(error)` and handling `Error`, `string`, objects with string `message`, `null`, `undefined`, primitive types (`number`, `boolean`, `bigint`, `symbol`), and `JSON.stringify` with `'Unknown error'` fallback.
5. Export `isChunkLoadError(error: unknown): boolean` checking `name === 'ChunkLoadError'` or matching the first line of `errorToString(unwrapped)` against `chunk-[0-9a-z_-]+.(m?js|css)`, `Loading chunk ... failed`, `Failed to fetch dynamically imported module`, `error loading dynamically imported module`, and `Importing a module script failed`.

### File 2: `src/app/core/services/error-handling/app-error-handler.ts`

1. `@Injectable()` class `AppErrorHandler extends ErrorHandler`:
   - Inject `PLATFORM_ID`, `Injector`, `WINDOW`, `NAVIGATOR` (from `@core/tokens/browser-tokens`), `LoggerService` (from `@core/services/logger/logger.service`), and optional `ERROR_HANDLING_CONFIG`.
   - `override handleError(error: unknown): void`:
     - Always call `this.logger.fatal(errorToString(error), { source: 'AppErrorHandler', error })`.
     - When `isPlatformBrowser(this.platformId)`, `this.config?.notifyOnChunkError !== false`, `!this.chunkPromptActive`, and `isChunkLoadError(error)`:
       - Set `this.chunkPromptActive = true` immediately and invoke `void this.handleChunkLoadError().catch(() => { this.chunkPromptActive = false; })`.
   - `private async isServerReachable(): Promise<boolean>`:
     - Return `false` immediately when `this.navigatorRef?.onLine === false` or `this.windowRef?.fetch` / `location.href` is unavailable.
     - Otherwise send a same-origin `HEAD` request (`cache: 'no-store'`) with an `AbortController` timeout (`reachabilityTimeoutMs` or `DEFAULT_REACHABILITY_TIMEOUT_MS`), clearing the timer in `finally`, returning `response.status < 500` and `false` on any error.
   - `private async handleChunkLoadError(): Promise<void>`:
     - Await `this.isServerReachable()` and track `this.logger.trackEvent({ name: 'chunk_load_error', params: { server_reachable: serverReachable } })`.
     - Dynamically import `{ NotificationService } = await import('@core/services/notification/notification.service')` and resolve `this.injector.get(NotificationService, null)` (keeping `@angular/material/snack-bar` out of the initial bundle and resetting `chunkPromptActive = false` if null).
     - When `serverReachable` is `true`, call `notification.showKey(chunkErrorMessageKey ?? DEFAULT_CHUNK_ERROR_MESSAGE_KEY, { kind: 'info', durationMs: 0, actionLabelKey, onAction })`.
     - When `serverReachable` is `false`, call `notification.showKey(offlineErrorMessageKey ?? DEFAULT_OFFLINE_ERROR_MESSAGE_KEY, { kind: 'error', durationMs: DEFAULT_OFFLINE_NOTIFICATION_DURATION_MS, actionLabelKey, onAction })`.
     - Reset `this.chunkPromptActive = false` inside `onAction` (before calling `this.windowRef?.location.reload()`) and on `ref.afterDismissed()`.
2. `export function provideAppErrorHandler(config?: ErrorHandlingConfig): EnvironmentProviders` returning `makeEnvironmentProviders` for `{ provide: ErrorHandler, useClass: AppErrorHandler }` and optional `{ provide: ERROR_HANDLING_CONFIG, useValue: config }`.

### File 3: `src/app/core/services/error-handling/app-error-handler.spec.ts`

Implement all 6 test cases specified in `docs/starter/services/error-handling/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
