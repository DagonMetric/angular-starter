# TextSizeService

Reusable, SSR-safe Angular v22+ service managing user typography scale preference (`'small' | 'default' | 'large'`), `data-text-size` DOM attribute updates, URL query parameter synchronization (`?textSize=`), and namespaced `localStorage` persistence.

## 1. Requirements

1. **White-Label Portability**: Zero hardcoded brand values or storage prefixes; reads `storagePrefix` and `defaultTextSize` exclusively from `SITE_CONFIG`.
2. **Supported Scales**: `'small' | 'default' | 'large'` (mapped to CSS custom property scales in `src/app/styles/_text-size.scss`).
3. **Initialization Precedence (SSR, Prerender, and SPA)**:
   1. Valid URL query param `?textSize=small|default|large` (read from `Router.url` or `PlatformLocation.search`).
   2. Valid persisted preference via `PREFERENCE_STORAGE` at `${siteConfig.storagePrefix}text-size` (browser `localStorage` with cookie mirror, or SSR `REQUEST` `Cookie` header).
   3. `SITE_CONFIG.defaultTextSize`.
4. **Live Synchronization**:
   - Applies `data-text-size="<size>"` to `document.documentElement` immediately on construction and on every change.
   - If initialized from a valid query param in the browser, persists that value to `localStorage`.
   - Subscribes to `Router` `NavigationEnd` events (when `Router` is provided) so navigating to a URL with a valid `?textSize=` updates the signal, DOM attribute, and `localStorage`.
   - When `setTextSize()` / `cycleTextSize()` is called:
     - Updates `textSize` signal and `data-text-size` attribute.
     - Persists to `localStorage` unless `options.persist === false`.
     - Updates `?textSize=` in the current URL (`replaceUrl: true`, preserving path and other query params) when `options.syncQueryParam === true`, or when a `?textSize=` param is already present in the URL and `options.syncQueryParam !== false`.
5. **SSR & Storage Resilience**:
   - Never accesses `window`, `document`, or `localStorage` directly.
   - Wraps `localStorage` reads/writes in `try/catch`.
   - Treats `Router` and `PlatformLocation` as optional dependencies (`{ optional: true }`).

## 2. Architecture & File Layout

```text
src/app/core/services/text-size/
├── text-size.models.ts       # Types, constants, options interface, type guard
├── text-size.service.ts      # @Service() singleton implementation
└── text-size.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Utility                                       | Source                                  | Optional | Purpose                                                |
| ----------------------------------------------------- | --------------------------------------- | -------- | ------------------------------------------------------ |
| `DOCUMENT`                                            | `@angular/core`                         | No       | Set `data-text-size` on `documentElement`              |
| `DestroyRef`                                          | `@angular/core`                         | No       | Clean up `Router` subscription                         |
| `PREFERENCE_STORAGE`                                  | `@core/tokens/preference-storage.token` | No       | Persist/read preference (localStorage + SSR cookie)    |
| `SITE_CONFIG`                                         | `@core/tokens/site-config.token`        | No       | `storagePrefix`, `defaultTextSize`                     |
| `Router`                                              | `@angular/router`                       | Yes      | Listen to `NavigationEnd` and sync `?textSize=`        |
| `PlatformLocation`                                    | `@angular/common`                       | Yes      | Read initial `?textSize=` on SSR & pre-navigation boot |
| `readQueryParamFromLocation`, `readQueryParamFromUrl` | `@core/utils/url-query-params`          | —        | Pure SSR-safe query string parsing                     |

### Anti-FOUC Companion (`src/index.html`)

The inline `<script>` in `src/index.html` mirrors the same precedence (`?textSize=` query param -> `localStorage['app:text-size']`) to set `data-text-size` before first paint.

## 3. Public API

### Models (`text-size.models.ts`)

- `type TextSize = 'small' | 'default' | 'large'`
- `const TEXT_SIZES: readonly TextSize[] = ['small', 'default', 'large']`
- `const TEXT_SIZE_QUERY_PARAM = 'textSize'`
- `interface SetTextSizeOptions { persist?: boolean; syncQueryParam?: boolean; }`
- `function isTextSize(value: unknown): value is TextSize`

### Service (`TextSizeService`)

- `readonly textSize: Signal<TextSize>` — current text size scale signal.
- `setTextSize(size: TextSize, options?: SetTextSizeOptions): void` — update scale, DOM attribute, storage, and optional query param.
- `cycleTextSize(options?: SetTextSizeOptions): void` — cycle `'small' -> 'default' -> 'large' -> 'small'`.

## 4. Usage Examples

```ts
// Direct usage
private readonly textSizeService = inject(TextSizeService);
this.textSizeService.setTextSize('large');

// Shareable URL with query param sync
this.textSizeService.setTextSize('large', { syncQueryParam: true });

// Unified access via AppStateService (when registered via provideAppStateSlices())
private readonly appState = inject(AppStateService);
this.appState.patchSlice('textSize', 'large');
```
