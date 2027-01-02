# ScreenTrackingService — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/screen-tracking/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe Angular v22+ `ScreenTrackingService` under `src/app/core/services/screen-tracking/`.

### Global Project Constraints

- Angular v22+: use `@Service()`, `inject()` at the top of the class (`@angular-eslint/inject-at-top`), `takeUntilDestroyed(this.destroyRef)` explicitly.
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`.

### File 1: `src/app/core/services/screen-tracking/screen-tracking.models.ts`

Export `ScreenTrackingConfig` (`enabled`, `deduplicateConsecutivePaths`, `selectorPrefix`), `SCREEN_TRACKING_CONFIG`, and `provideScreenTrackingConfig`.

### File 2: `src/app/core/services/screen-tracking/screen-tracking.service.ts`

1. Decorate class `ScreenTrackingService` with `@Service()`.
2. Top-of-class injections: `DOCUMENT`, `PLATFORM_ID`, `DestroyRef`, `Title`, `WINDOW`, `APP_CORE_CONFIG`, `LoggerService`, optional `SCREEN_TRACKING_CONFIG`, optional `Router`.
3. Readonly signals: `enabled`, `lastTrackedPageView`.
4. Methods: `setEnabled`, `trackEvent`, `trackCurrentPage`.
5. In browser constructor, subscribe to `Router` `NavigationEnd` events, defer `trackCurrentPage(event.urlAfterRedirects)` via `setTimeout(..., 0)` (storing the handle in `pendingTrackTimer` so subsequent navigations and `DestroyRef.onDestroy` cancel any pending timer while checking `!this.destroyed`), and flush `LoggerService` on `DestroyRef.onDestroy`.
6. Resolve `page_location` using `window.location.href` first, falling back to configured `APP_CORE_CONFIG.siteUrl` (if provided), then `window.location.origin` (when non-`'null'`), then the normalized `page_path`.
7. Resolve `screen_class` safely across minified production builds using priority: trimmed route `data['screenClass']` → PascalCase from `reflectComponentType(component)?.selector` (ignoring `'ng-component'`, stripping `config.selectorPrefix ?? 'app-'`) → non-mangled `component.name` (`/^[A-Z][a-zA-Z0-9]{2,}$/`), omitting mangled short names like `'e'`.

### File 3: `src/app/core/services/screen-tracking/screen-tracking.service.spec.ts`

Implement all 6 test cases specified in `docs/starter/services/screen-tracking/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
