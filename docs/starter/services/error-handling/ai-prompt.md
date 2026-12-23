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

1. Export `DEFAULT_CHUNK_ERROR_MESSAGE_KEY = 'common.updateAvailable'` and `DEFAULT_CHUNK_RELOAD_ACTION_KEY = 'common.reload'`.
2. Export `interface ErrorHandlingConfig` (`readonly notifyOnChunkError?: boolean`, `readonly chunkErrorMessageKey?: string`, `readonly reloadActionKey?: string`), `ERROR_HANDLING_CONFIG = new InjectionToken<ErrorHandlingConfig>('ERROR_HANDLING_CONFIG')`, and `provideErrorHandlingConfig(config: ErrorHandlingConfig): EnvironmentProviders`.
3. Export `unwrapError(error: unknown): unknown` unwrapping up to 3 levels of `{ rejection }` or `{ reason }` wrapper objects.
4. Export `errorToString(error: unknown): string` calling `unwrapError(error)` and handling `Error`, `string`, objects with string `message`, `null`, `undefined`, primitive types (`number`, `boolean`, `bigint`, `symbol`), and `JSON.stringify` with `'Unknown error'` fallback.
5. Export `isChunkLoadError(error: unknown): boolean` checking `name === 'ChunkLoadError'` or matching the first line of `errorToString(unwrapped)` against `chunk-[0-9a-z_-]+.(m?js|css)`, `Loading chunk ... failed`, `Failed to fetch dynamically imported module`, `error loading dynamically imported module`, and `Importing a module script failed`.

### File 2: `src/app/core/services/error-handling/app-error-handler.ts`

1. `@Injectable()` class `AppErrorHandler extends ErrorHandler`:
   - Inject `PLATFORM_ID`, `Injector`, `WINDOW`, `NAVIGATOR` (from `@core/tokens/browser-tokens`), `LoggerService` (from `@core/services/logger/logger.service`), and optional `ERROR_HANDLING_CONFIG`.
   - `override handleError(error: unknown): void`:
     - Always call `this.logger.fatal(errorToString(error), { source: 'AppErrorHandler', error })`.
     - When `isPlatformBrowser(this.platformId)`, `this.config?.notifyOnChunkError !== false`, `this.navigatorRef?.onLine !== false`, not already prompted, and `isChunkLoadError(error)`:
       - Throttle repeated prompts (`chunkReloadPrompted = true`), call `this.logger.trackEvent({ name: 'chunk_load_error' })`, and lazily resolve `this.injector.get(NotificationService, null)?.showKey(...)` with `DEFAULT_CHUNK_ERROR_MESSAGE_KEY`, `DEFAULT_CHUNK_RELOAD_ACTION_KEY`, `durationMs: 0`, and `onAction` resetting the flag and calling `this.windowRef?.location.reload()`.
2. `export function provideAppErrorHandler(config?: ErrorHandlingConfig): EnvironmentProviders` returning `makeEnvironmentProviders` for `{ provide: ErrorHandler, useClass: AppErrorHandler }` and optional `{ provide: ERROR_HANDLING_CONFIG, useValue: config }`.

### File 3: `src/app/core/services/error-handling/app-error-handler.spec.ts`

Implement all 5 test cases specified in `docs/starter/services/error-handling/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
