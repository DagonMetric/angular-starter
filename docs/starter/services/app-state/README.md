# AppStateService

Reusable, SSR-safe Angular v22+ **Decoupled Signal Slice Registry** that provides a single unified read/write entry point for cross-cutting application state with **100% Single Source of Truth** and **zero mutual references** between `AppStateService` and domain services.

## 1. Requirements & Architecture Rationale

### Why a Decoupled Signal Slice Registry (`APP_STATE_SLICE` Multi-Provider)?

1. **Zero Mutual References (Dependency Inversion)**:
   - `AppStateService` imports **no** domain services (`LanguageService`, `ColorModeService`, `TextSizeService`, etc.) and **no** `APP_CORE_CONFIG`.
   - Domain services import **no** `AppStateService` and remain 100% standalone, cherry-pickable services.
   - Project-level wiring lives exclusively in `src/app/config/app-state.config.ts` (`provideAppStateSlices()`) and `src/app/app.config.ts` using Angular's `APP_STATE_SLICE` multi-provider token.
2. **100% Single Source of Truth (Zero Duplicate State)**:
   - Each domain service owns its own reactive signal state.
   - Registered `AppStateSlice` descriptors expose live `Signal` references (`value: Signal<TValue>`), which `AppStateService` composes via `computed()`.
   - Mutating a domain service directly or patching through `AppStateService` updates the exact same underlying signal with zero dual-source sync bugs.
3. **Shareable Query Params & Cross-Tab Sync**:
   - `toQueryParams()` aggregates query parameter fragments from every slice that implements `toQueryParams()`.
   - Browser-only `window` `'storage'` event listener (cleaned up via `DestroyRef`) fans out storage updates to every slice that implements `syncFromStorage(storageKey, newValue)`.
4. **Single Startup Initializer**:
   - Injecting `AppStateService` in `provideAppInitializer` (`src/app/app.config.ts`) resolves `APP_STATE_SLICE` factories and bootstraps all registered domain services together.

## 2. File Layout & Dependencies

```text
src/app/core/services/app-state/
├── app-state.models.ts       # AppStateSnapshot, AppStatePatch, AppStateQueryParams, AppStateUpdateOptions, AppStateSlice, APP_STATE_SLICE, provideAppStateSlice
├── app-state.service.ts      # @Service() Decoupled Signal Slice Registry + cross-tab storage fan-out
└── app-state.service.spec.ts # Self-contained Vitest unit tests (zero domain service imports)
```

### Dependencies

| Token / Service   | Source                        | Purpose                                                  |
| ----------------- | ----------------------------- | -------------------------------------------------------- |
| `PLATFORM_ID`     | `@angular/core`               | Guard browser-only `window` storage listener             |
| `DestroyRef`      | `@angular/core`               | Clean up `window` storage listener                       |
| `WINDOW`          | `@core/tokens/browser-tokens` | Subscribe to cross-tab `storage` events                  |
| `APP_STATE_SLICE` | `./app-state.models`          | Optional multi-provider registry of state slice adapters |

## 3. Public API

### Models & DI Helpers (`app-state.models.ts`)

- `AppStateSnapshot`: `Readonly<Record<string, unknown>>`
- `AppStatePatch`: `Readonly<Record<string, unknown>>`
- `AppStateQueryParams`: `Readonly<Record<string, string>>`
- `AppStateUpdateOptions`: `{ persist?: boolean; syncQueryParam?: boolean; navigate?: boolean }`
- `AppStateSlice<TValue = unknown, TPatch = TValue>`:
  - `readonly key: string`
  - `readonly value: Signal<TValue>`
  - `patch?(value: TPatch, options?: AppStateUpdateOptions): void`
  - `reset?(options?: AppStateUpdateOptions): void`
  - `toQueryParams?(): AppStateQueryParams`
  - `syncFromStorage?(storageKey: string, newValue: string): void`
- `APP_STATE_SLICE`: `InjectionToken<readonly AppStateSlice[]>`
- `provideAppStateSlice<TValue = unknown, TPatch = TValue>(factory: () => AppStateSlice<TValue, TPatch>): Provider`

### Service (`AppStateService`)

- **Registered Keys**: `readonly sliceKeys: readonly string[]`
- **Unified Snapshot**: `readonly state: Signal<AppStateSnapshot>`
- **Slice Lookup**: `hasSlice(key: string): boolean`
- **Selectors**:
  - `select<T>(selector: (state: AppStateSnapshot) => T): Signal<T>`
  - `selectSlice<T>(key: string): Signal<T | undefined>`
- **Mutations**:
  - `patchSlice(key: string, value: unknown, options?: AppStateUpdateOptions): void`
  - `patchState(patch: AppStatePatch, options?: AppStateUpdateOptions): void`
- **Utilities**: `reset(options?: AppStateUpdateOptions): void`, `toQueryParams(): AppStateQueryParams`

## 4. Extending with Future State Slices

To add a new global state slice (e.g., `reducedMotion` or `density`) **without modifying `AppStateService`**:

1. Create its standalone domain service under `src/app/core/services/<slice>/`.
2. Register a new `provideAppStateSlice(...)` entry in `src/app/config/app-state.config.ts` (injecting the domain service inside the factory).
3. Update `src/app/config/app-state.config.spec.ts` to cover the new slice integration.

## 5. Usage Examples

```ts
// 1. Registering slices in src/app/config/app-state.config.ts (or app.config.ts)
provideAppStateSlice(() => {
  const colorModeService = inject(ColorModeService);
  return {
    key: 'colorMode',
    value: computed(() => ({
      mode: colorModeService.mode(),
      resolvedMode: colorModeService.resolvedMode()
    })),
    patch: (mode, options) => colorModeService.setMode(mode, options),
    reset: (options) => colorModeService.setMode('system', options),
    toQueryParams: () => ({ [colorModeService.queryParam]: colorModeService.mode() })
  };
});

// 2. Consuming state in a component
private readonly appState = inject(AppStateService);
private readonly colorModeSlice = this.appState.selectSlice<ColorModeSliceState>('colorMode');

// Derived selector
readonly isDark = this.appState.select(
  (s) => (s['colorMode'] as ColorModeSliceState | undefined)?.resolvedMode === 'dark'
);

// Single-slice or multi-slice update
applyPreset(): void {
  this.appState.patchState(
    { language: 'my', colorMode: 'dark', textSize: 'large' },
    { syncQueryParam: true }
  );
}

// Reset all registered slices back to their configured defaults
resetPreferences(): void {
  this.appState.reset();
}
```
