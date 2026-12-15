# LoggerService & AppErrorHandler — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/logger/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe Angular v22+ `LoggerService` and `AppErrorHandler` under `src/app/core/services/logger/`.

### Global Project Constraints

- Angular v22+: use `@Service()` for `LoggerService`, `@Injectable()` for `AppErrorHandler`, `inject()` at the top of the class (`@angular-eslint/inject-at-top`).
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`.

### File 1: `src/app/core/services/logger/logger.models.ts`

Export:

1. `export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';`
2. `export const LOG_LEVEL_PRIORITY: Readonly<Record<LogLevel, number>> = { debug: 10, info: 20, warn: 30, error: 40, fatal: 50 };`
3. `export const DEFAULT_LOG_MAX_ENTRIES = 100;`
4. `export interface LogEntry { readonly level: LogLevel; readonly message: string; readonly timestamp: string; readonly context?: Readonly<Record<string, unknown>>; }`
5. `export interface LogSink { write(entry: LogEntry): void; }`
6. `export interface LoggerConfig { readonly minLevel?: LogLevel; readonly maxEntries?: number; }`
7. `export const LOGGER_CONFIG = new InjectionToken<LoggerConfig>('LOGGER_CONFIG');`
8. `export const LOG_SINK = new InjectionToken<readonly LogSink[]>('LOG_SINK');`
9. `export function provideLoggerConfig(config: LoggerConfig): EnvironmentProviders`
10. `export function provideLogSink(sink: LogSink): EnvironmentProviders` (using `multi: true`)
11. `export function errorToString(error: unknown): string` handling `Error`, `string`, objects with string `message`, and `JSON.stringify` fallback.

### File 2: `src/app/core/services/logger/logger.service.ts`

1. Decorate class `LoggerService` with `@Service()`.
2. Top-of-class `private readonly` injections:
   - `config = inject(LOGGER_CONFIG, { optional: true })`
   - `sinks = inject(LOG_SINK, { optional: true }) ?? []`
3. Public readonly fields:
   - `minLevel: LogLevel` (default `'info'`)
   - `maxEntries: number` (non-negative finite floor, default `DEFAULT_LOG_MAX_ENTRIES`)
   - `entries = this.entriesSignal.asReadonly()`
4. Public methods:
   - `log(level: LogLevel, message: string, context?: Readonly<Record<string, unknown>>): void` — filters by `LOG_LEVEL_PRIORITY`, appends to bounded `entriesSignal` when `maxEntries > 0`, and dispatches to each sink inside `try/catch`.
   - `debug`, `info`, `warn`, `error`, `fatal` convenience methods delegating to `log(...)`.
   - `clear(): void` — resets `entriesSignal` to `[]`.

### File 3: `src/app/core/services/logger/app-error-handler.ts`

1. `@Injectable()` class `AppErrorHandler extends ErrorHandler`:
   - `private readonly logger = inject(LoggerService);`
   - `override handleError(error: unknown): void` calling `this.logger.fatal(errorToString(error), { source: 'AppErrorHandler', error })`.
2. `export function provideAppErrorHandler(): EnvironmentProviders` returning `makeEnvironmentProviders([{ provide: ErrorHandler, useClass: AppErrorHandler }])`.

### File 4: `src/app/core/services/logger/logger.service.spec.ts`

Implement all 5 test cases specified in `docs/08-services/logger/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
