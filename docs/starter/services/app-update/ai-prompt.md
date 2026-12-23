# AppUpdateService — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/app-update/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe Angular v22+ `AppUpdateService` under `src/app/core/services/app-update/`.

### Global Project Constraints

- Angular v22+: use `@Service()`, `inject()` at the top of the class (`@angular-eslint/inject-at-top`).
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`.

### File 1: `src/app/core/services/app-update/app-update.models.ts`

Export `AppUpdateStatus`, `DEFAULT_APP_UPDATE_CHECK_INTERVAL_MS`, `AppUpdateVersionEvent`, `AppUpdateUnrecoverableEvent`, `AppUpdateAdapter`, `AppUpdateConfig`, `APP_UPDATE_ADAPTER`, `APP_UPDATE_CONFIG`, `provideAppUpdateAdapter`, and `provideAppUpdateConfig`.

### File 2: `src/app/core/services/app-update/app-update.service.ts`

1. Decorate class `AppUpdateService` with `@Service()`.
2. Inject `PLATFORM_ID`, `DestroyRef`, `ApplicationRef`, `WINDOW`, `LoggerService`, `NotificationService`, optional `APP_UPDATE_ADAPTER`, and optional `APP_UPDATE_CONFIG`.
3. Expose `checkIntervalMs`, `isEnabled`, `status`, and methods `start`, `checkForUpdate`, `reload`, `stop`.
4. Wait for `appRef.isStable` before polling `checkForUpdate()`, activate `VERSION_READY` updates (catching activation errors with `catchError` + `LoggerService.error` + `EMPTY` so the `versionUpdates` stream stays alive), log via `LoggerService`, and prompt reload via `NotificationService`.

### File 3: `src/app/core/services/app-update/app-update.service.spec.ts`

Implement all 3 test cases specified in `docs/starter/services/app-update/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
