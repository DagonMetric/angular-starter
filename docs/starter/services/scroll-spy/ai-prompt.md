# ScrollSpyService — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/scroll-spy/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe Angular v22+ `ScrollSpyService` under `src/app/core/services/scroll-spy/`.

### Global Project Constraints

- Angular v22+: use `@Service()`, `inject()` at the top of the class (`@angular-eslint/inject-at-top`).
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`, no direct `window` or `document` globals.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`.

### File 1: `src/app/core/services/scroll-spy/scroll-spy.models.ts`

Export exactly:

- Types:
  - `ScrollSpyClassTarget = 'documentElement' | 'body'`
  - `ScrollDirection = 'up' | 'down' | 'none'`
  - `ScrollSpyContainerOption = 'auto' | 'window' | (string & {}) | (() => HTMLElement | Window | null)`
- Constants:
  - `DEFAULT_SCROLL_SPY_CLASS = 'app-scrolled'`
  - `DEFAULT_SCROLL_SPY_THRESHOLD = 16`
  - `DEFAULT_SCROLL_SPY_RESET_THRESHOLD = 0`
  - `DEFAULT_SCROLL_SPY_DIRECTION_THRESHOLD = 4`
  - `DEFAULT_SCROLL_SPY_CONTAINER_ATTR = 'data-scroll-spy-container'`
- Interface `ScrollSpyConfig` with optional `readonly` fields: `container`, `classTarget`, `scrolledClass`, `scrollingDownClass`, `scrollingUpClass`, `atBottomClass`, `threshold`, `resetThreshold`, `directionThreshold`, `enabled`.
- `SCROLL_SPY_CONFIG = new InjectionToken<ScrollSpyConfig>('SCROLL_SPY_CONFIG')`
- `provideScrollSpyConfig(config: ScrollSpyConfig): EnvironmentProviders`
- `isScrollSpyClassTarget(value: unknown): value is ScrollSpyClassTarget`

### File 2: `src/app/core/services/scroll-spy/scroll-spy.service.ts`

1. Decorate class `ScrollSpyService` with `@Service()`.
2. Top-of-class `private readonly` injections (in order):
   - `document = inject(DOCUMENT)`
   - `platformId = inject(PLATFORM_ID)`
   - `destroyRef = inject(DestroyRef)`
   - `windowRef = inject(WINDOW)`
   - `config = inject(SCROLL_SPY_CONFIG, { optional: true })`
   - `router = inject(Router, { optional: true })`
3. Public readonly configuration fields:
   - `scrolledClass`: trimmed `config?.scrolledClass` or `DEFAULT_SCROLL_SPY_CLASS`
   - `scrollingDownClass`: trimmed `config?.scrollingDownClass` or `null`
   - `scrollingUpClass`: trimmed `config?.scrollingUpClass` or `null`
   - `atBottomClass`: trimmed `config?.atBottomClass` or `null`
   - `classTarget`: validated via `isScrollSpyClassTarget`, default `'documentElement'`
   - `threshold`: non-negative finite number, default `DEFAULT_SCROLL_SPY_THRESHOLD`
   - `resetThreshold`: `Math.min(nonNegative, this.threshold)`, default `DEFAULT_SCROLL_SPY_RESET_THRESHOLD`
   - `directionThreshold`: non-negative finite number, default `DEFAULT_SCROLL_SPY_DIRECTION_THRESHOLD`
4. Public readonly signals:
   - `isScrolled` (`boolean`, initial `false`)
   - `isAtBottom` (`boolean`, initial `false`)
   - `scrollY` (`number`, initial `0`)
   - `direction` (`ScrollDirection`, initial `'none'`)
   - `enabled` (`boolean`, initial `this.config?.enabled !== false`)
5. Constructor (guarded by `isPlatformBrowser(this.platformId)`):
   - If `this.enabledSignal()`, call `this.bindToResolvedContainer()` and `this.syncScrollState()`.
   - Call `this.syncWithRouter()`.
   - Register `this.destroyRef.onDestroy(...)` to detach listener, cancel scheduled animation frames, and clear managed classes.
6. Public methods:
   - `setContainer(container: HTMLElement | Window | null): void`: store `customContainer`, and if browser & enabled, rebind and sync.
   - `refresh(): void`: if browser & enabled, rebind to resolved container and sync scroll state.
   - `setEnabled(enabled: boolean): void`: toggle `enabledSignal`; when enabling in browser, bind and sync; when disabling, detach listener, cancel frames, reset `scrollY` to `0`, `isScrolled` to `false`, `isAtBottom` to `false`, `direction` to `'none'`, and clear managed document classes.
7. Container resolution (`resolveContainer()`):
   - Return `customContainer` if set.
   - `'window'` → `this.windowRef`.
   - function → `option() ?? this.windowRef`.
   - non-`'auto'` string → `this.document.querySelector<HTMLElement>(option) ?? this.windowRef`.
   - `'auto'` → `[data-scroll-spy-container]`, else first candidate in `['mat-sidenav-content', 'main']` with computed `overflowY` of `'auto'` or `'scroll'` and (`scrollHeight > clientHeight` or `clientHeight > 0 && clientHeight < window.innerHeight`), else `this.windowRef`.
8. Scroll handling:
   - Attach `{ passive: true }` `scroll` listener directly to the resolved container.
   - Coalesce updates with `window.requestAnimationFrame` (falling back to synchronous update).
   - Apply hysteresis: enter scrolled when `!currentlyScrolled && nextScrollY > threshold`; exit when `currentlyScrolled && nextScrollY <= resetThreshold`.
   - Update `direction` (`'down'` / `'up'`) when scrolled and `Math.abs(nextScrollY - lastDirectionAnchorY) >= directionThreshold`; reset to `'none'` when unscrolled.
   - Ignore negative (`rawScrollY < 0`) and past-bottom (`scrollHeight > viewportHeight && rawScrollY + viewportHeight > scrollHeight + 1`) rubber-band overscroll frames; compute `isAtBottom` when `scrollHeight > viewportHeight && nextScrollY + viewportHeight >= scrollHeight - 1`.
   - Toggle `scrolledClass` (and optional `scrollingDownClass` / `scrollingUpClass` / `atBottomClass`) on `document.body ?? document.documentElement` (when `classTarget === 'body'`) or `document.documentElement`.
   - Subscribe to `Router` `NavigationEnd` (with `takeUntilDestroyed(this.destroyRef)`) and schedule `refresh()`.

### File 3: `src/app/core/services/scroll-spy/scroll-spy.service.spec.ts`

Implement all 13 test cases specified in `docs/starter/services/scroll-spy/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
