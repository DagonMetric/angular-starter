# AppStateService — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/app-state/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe, domain-agnostic Angular v22+ `AppStateService` (Decoupled Signal Slice Registry) under `src/app/core/services/app-state/`.

### Global Project Constraints

- Angular v22+: use `@Service()`, `inject()` at the top of the class (`@angular-eslint/inject-at-top`), signals (`computed`), `DestroyRef`.
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`, no direct `window`/`document`/`localStorage` globals.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`, never import `APP_CORE_CONFIG`, and never import sibling domain services (`ColorModeService`, `TextSizeService`, `LanguageService`, etc.).

### File 1: `src/app/core/services/app-state/app-state.models.ts`

Export:

1. `export type AppStateSnapshot = Readonly<Record<string, unknown>>;`
2. `export type AppStatePatch = Readonly<Record<string, unknown>>;`
3. `export type AppStateQueryParams = Readonly<Record<string, string>>;`
4. `export interface AppStateUpdateOptions { persist?: boolean; syncQueryParam?: boolean; navigate?: boolean; }`
5. `export interface AppStateSlice<TValue = unknown, TPatch = TValue>`:
   - `readonly key: string;`
   - `readonly value: Signal<TValue>;`
   - `patch?(value: TPatch, options?: AppStateUpdateOptions): void;`
   - `reset?(options?: AppStateUpdateOptions): void;`
   - `toQueryParams?(): AppStateQueryParams;`
   - `syncFromStorage?(storageKey: string, newValue: string): void;`
6. `export const APP_STATE_SLICE = new InjectionToken<readonly AppStateSlice[]>('APP_STATE_SLICE');`
7. `export function provideAppStateSlice<TValue = unknown, TPatch = TValue>(factory: () => AppStateSlice<TValue, TPatch>): Provider`: returns `{ provide: APP_STATE_SLICE, useFactory: factory, multi: true }`.

### File 2: `src/app/core/services/app-state/app-state.service.ts`

1. Decorate class `AppStateService` with `@Service()`.
2. Top-of-class `private readonly` injections (in order):
   - `platformId = inject(PLATFORM_ID)`
   - `destroyRef = inject(DestroyRef)`
   - `windowRef = inject(WINDOW)`
   - `slices = inject(APP_STATE_SLICE, { optional: true }) ?? []`
3. Private lookup map:
   - `private readonly sliceMap = new Map<string, AppStateSlice>(this.slices.map((slice) => [slice.key, slice]));`
4. Public readonly properties:
   - `readonly sliceKeys: readonly string[] = this.slices.map((slice) => slice.key);`
   - `readonly state = computed<AppStateSnapshot>(() => { ... })` iterating `this.slices` and populating `snapshot[slice.key] = slice.value()`.
5. `constructor()` calls `this.listenToCrossTabStorage()`.
6. Public methods:
   - `hasSlice(key: string): boolean` returning `this.sliceMap.has(key)`.
   - `select<T>(selector: (state: AppStateSnapshot) => T): Signal<T>` returning `computed(() => selector(this.state()))`.
   - `selectSlice<T>(key: string): Signal<T | undefined>` looking up `const slice = this.sliceMap.get(key)` and returning `computed(() => (slice ? (slice.value() as T) : undefined))`.
   - `patchSlice(key: string, value: unknown, options?: AppStateUpdateOptions): void` calling `this.sliceMap.get(key)?.patch?.(value, options)`.
   - `patchState(patch: AppStatePatch, options?: AppStateUpdateOptions): void` iterating `Object.entries(patch)` and delegating non-undefined values to `this.sliceMap.get(key)?.patch?.(value, options)`.
   - `reset(options?: AppStateUpdateOptions): void` calling `slice.reset?.(options)` for every registered slice.
   - `toQueryParams(): AppStateQueryParams` merging `slice.toQueryParams()` for every registered slice that defines it.
7. Private method `listenToCrossTabStorage(): void`:
   - Guard with `isPlatformBrowser(this.platformId) && this.windowRef && typeof this.windowRef.addEventListener === 'function'`.
   - On `'storage'` event: ignore if `!event.key || event.newValue === null`; otherwise call `slice.syncFromStorage?.(event.key, event.newValue)` for every registered slice.
   - Remove listener via `this.destroyRef.onDestroy(...)`.

### File 3: `src/app/core/services/app-state/app-state.service.spec.ts`

Implement all 5 test cases specified in `docs/starter/services/app-state/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
