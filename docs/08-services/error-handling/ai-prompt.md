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

Export `errorToString(error: unknown): string` handling `Error`, `string`, objects with string `message`, `null`, `undefined`, primitive types (`number`, `boolean`, `bigint`, `symbol`), and `JSON.stringify` with `'Unknown error'` fallback.

### File 2: `src/app/core/services/error-handling/app-error-handler.ts`

1. `@Injectable()` class `AppErrorHandler extends ErrorHandler`:
   - `private readonly logger = inject(LoggerService);` (from `@core/services/logger/logger.service`)
   - `override handleError(error: unknown): void` calling `this.logger.fatal(errorToString(error), { source: 'AppErrorHandler', error })`.
2. `export function provideAppErrorHandler(): EnvironmentProviders` returning `makeEnvironmentProviders([{ provide: ErrorHandler, useClass: AppErrorHandler }])`.

### File 3: `src/app/core/services/error-handling/app-error-handler.spec.ts`

Implement all 2 test cases specified in `docs/08-services/error-handling/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
