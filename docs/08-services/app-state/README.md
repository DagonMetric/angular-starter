# AppStateService

Reusable, SSR-safe Angular v22+ **Signal Facade Store** that provides a single unified read/write entry point for cross-cutting application state (`language`, `colorMode`, `resolvedColorMode`, `textSize`) without duplicating state or requiring external store libraries.

## 1. Requirements & Architecture Rationale

### Why a Native Signal Facade Store (instead of duplicating state in NgRx SignalStore)?

1. **Zero Duplicate State (Single Source of Truth)**:
   - `LanguageService`, `ColorModeService`, and `TextSizeService` remain 100% standalone, cherry-pickable domain services.
   - `AppStateService` composes their read-only signals directly via `computed()`, eliminating dual-source sync bugs.
2. **NgRx SignalStore Ergonomics with Zero Extra Dependencies**:
   - Exposes top-level slice signals (`language`, `colorMode`, `resolvedColorMode`, `textSize`, `activeLanguageOption`).
   - Exposes a unified `state: Signal<AppStateSnapshot>` computed snapshot.
   - Provides `select(selector)` for derived memoized signals (`computed(() => selector(this.state()))`).
   - Provides `patchState(patch, options)` for atomic multi-slice updates and `reset(options)` to restore `SITE_CONFIG` defaults.
3. **Shareable Query Params & Cross-Tab Sync**:
   - `toQueryParams()` serializes current state into `{ lang, colorMode, textSize }` for shareable deep links.
   - Browser-only `window` `'storage'` event listener (cleaned up via `DestroyRef`) keeps open browser tabs automatically synchronized without re-persisting loops.
4. **Single Startup Initializer**:
   - Injecting `AppStateService` in `provideAppInitializer` (`src/app/app.config.ts`) bootstraps `LanguageService`, `ColorModeService`, and `TextSizeService` together.

## 2. File Layout & Dependencies

```text
src/app/core/services/app-state/
├── app-state.models.ts       # AppStateSnapshot, AppStatePatch, AppStateUpdateOptions, AppStateQueryParams
├── app-state.service.ts      # @Service() Signal Facade Store + cross-tab storage sync
└── app-state.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service    | Source                                         | Purpose                                                          |
| ------------------ | ---------------------------------------------- | ---------------------------------------------------------------- |
| `PLATFORM_ID`      | `@angular/core`                                | Guard browser-only `window` storage listener                     |
| `DestroyRef`       | `@angular/core`                                | Clean up `window` storage listener                               |
| `WINDOW`           | `@core/tokens/browser-tokens`                  | Subscribe to cross-tab `storage` events                          |
| `SITE_CONFIG`      | `@core/tokens/site-config.token`               | Storage prefix, defaults for `reset()`, supported language codes |
| `LanguageService`  | `@core/services/language/language.service`     | Language slice state & mutations                                 |
| `ColorModeService` | `@core/services/color-mode/color-mode.service` | Color mode slice state & mutations                               |
| `TextSizeService`  | `@core/services/text-size/text-size.service`   | Text size slice state & mutations                                |

## 3. Public API

### Models (`app-state.models.ts`)

- `AppStateSnapshot`: `{ readonly language, readonly activeLanguageOption, readonly colorMode, readonly resolvedColorMode, readonly textSize }`
- `AppStatePatch`: `{ readonly language?, readonly colorMode?, readonly textSize? }`
- `AppStateUpdateOptions`: `{ persist?: boolean; syncQueryParam?: boolean; navigateLanguage?: boolean }`
- `AppStateQueryParams`: `{ readonly lang: string; readonly colorMode: ColorMode; readonly textSize: TextSize }`

### Service (`AppStateService`)

- **Slice Signals**: `language`, `activeLanguageOption`, `supportedLanguages`, `colorMode`, `resolvedColorMode`, `textSize`
- **Unified Snapshot**: `readonly state: Signal<AppStateSnapshot>`
- **Selector**: `select<T>(selector: (state: AppStateSnapshot) => T): Signal<T>`
- **Batch Mutation**: `patchState(patch: AppStatePatch, options?: AppStateUpdateOptions): void`
- **Single-Slice Setters**: `setLanguage(...)`, `setColorMode(...)`, `cycleColorMode(...)`, `setTextSize(...)`, `cycleTextSize(...)`
- **Utilities**: `reset(options?: AppStateUpdateOptions): void`, `toQueryParams(): AppStateQueryParams`

## 4. Extending with Future State Slices

To add a new global state slice (e.g., `reducedMotion` or `density`):

1. Create its standalone domain service under `src/app/core/services/<slice>/`.
2. Add the field to `AppStateSnapshot` and `AppStatePatch` in `app-state.models.ts`.
3. Inject the new service in `AppStateService`, expose its read-only signal, include it in `state`, `patchState`, `reset`, and (if persisted) `listenToCrossTabStorage`.
4. Update `docs/08-services/app-state/` (`README.md`, `test-spec.md`, `ai-prompt.md`) in the same commit.

## 5. Usage Examples

```ts
private readonly appState = inject(AppStateService);

// Derived selector
readonly isDarkMyanmar = this.appState.select(
  (s) => s.resolvedColorMode === 'dark' && s.language === 'my'
);

// Atomic multi-slice update
applyPreset(): void {
  this.appState.patchState(
    { language: 'my', colorMode: 'dark', textSize: 'large' },
    { syncQueryParam: true }
  );
}

// Reset all user preferences back to SITE_CONFIG defaults
resetPreferences(): void {
  this.appState.reset();
}
```
