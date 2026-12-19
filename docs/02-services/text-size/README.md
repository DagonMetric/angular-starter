# TextSizeService

Reusable, SSR-safe Angular v22+ service managing user typography scale preference (`'small' | 'default' | 'large'`), `data-text-size` DOM attribute updates, configurable case-insensitive URL query parameter synchronization (`?text-size=` by default), and configurable namespaced storage persistence.

> **Related UI/UX Spec**: See [1.3-ui-ux-design-system.md](../../01-specs/1.3-ui-ux-design-system.md) for `:root` `rem` typography scales (`_text-size.scss`), Myanmar script line-height rules, and anti-FOUC script integration.

## 1. Requirements

1. **White-Label Portability**: Zero hardcoded brand values or storage prefixes; reads `storagePrefix` and `defaultTextSize` from `SITE_CONFIG`, and allows overriding `storageKey` and `queryParam` via optional `TEXT_SIZE_CONFIG` (`provideTextSizeConfig()`).
2. **Supported Scales**: `'small' | 'default' | 'large'` (mapped to CSS custom property scales in `src/app/styles/_text-size.scss`).
3. **Initialization Precedence (SSR, Prerender, and SPA)**:
   1. Valid URL query param `?text-size=small|default|large` (or custom `queryParam`), matched **case-insensitively** for both key and value (read from `Router.url` or `PlatformLocation.search`).
   2. Valid persisted preference via `PREFERENCE_STORAGE` at `storageKey` (default `${siteConfig.storagePrefix}text-size`; browser `localStorage` with cookie mirror, or SSR `REQUEST` `Cookie` header).
   3. `SITE_CONFIG.defaultTextSize`.
4. **Live Synchronization**:
   - Applies `data-text-size="<size>"` to `document.documentElement` immediately on construction and on every change.
   - If initialized from a valid query param in the browser, persists that value to `PREFERENCE_STORAGE` (and strips the query param via `replaceUrl: true` when `cleanupQueryParam: true`).
   - Subscribes to `Router` `NavigationEnd` events (when `Router` is provided) so navigating to a URL with a valid `?text-size=` (case-insensitive) updates the signal, DOM attribute, and storage.
   - When `setTextSize()` / `cycleTextSize()` is called:
     - Updates `textSize` signal and `data-text-size` attribute.
     - Persists to `PREFERENCE_STORAGE` unless `options.persist === false`.
     - Updates `?text-size=` (or custom `queryParam`, removing any case-variant duplicate keys first) in the current URL (`replaceUrl: true`, preserving path and other query params) when `options.syncQueryParam === true`, or when a matching query param is already present in the URL and `options.syncQueryParam !== false`.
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

| Token / Utility                                                                  | Source                                  | Optional | Purpose                                                 |
| -------------------------------------------------------------------------------- | --------------------------------------- | -------- | ------------------------------------------------------- |
| `DOCUMENT`                                                                       | `@angular/core`                         | No       | Set `data-text-size` on `documentElement`               |
| `PLATFORM_ID`                                                                    | `@angular/core`                         | No       | Guard browser-only URL cleanup navigation               |
| `DestroyRef`                                                                     | `@angular/core`                         | No       | Clean up `Router` subscription                          |
| `PREFERENCE_STORAGE`                                                             | `@core/tokens/preference-storage.token` | No       | Persist/read preference (localStorage + SSR cookie)     |
| `SITE_CONFIG`                                                                    | `@core/tokens/site-config.token`        | No       | `storagePrefix`, `defaultTextSize`                      |
| `LoggerService`                                                                  | `@core/services/logger/logger.service`  | No       | Track `change_text_size` user preference events         |
| `TEXT_SIZE_CONFIG`                                                               | `./text-size.models`                    | Yes      | Optional custom `storageKey` and `queryParam` overrides |
| `Router`                                                                         | `@angular/router`                       | Yes      | Listen to `NavigationEnd` and sync `?text-size=`        |
| `PlatformLocation`                                                               | `@angular/common`                       | Yes      | Read initial `?text-size=` on SSR & pre-navigation boot |
| `readQueryParamFromLocation`, `readQueryParamFromUrl`, `removeQueryParamFromUrl` | `@core/utils/url-query-params`          | —        | Pure SSR-safe case-insensitive query string utilities   |

### Anti-FOUC Companion (`public/appearance-init-<HASH>.js`)

The generated, content-hashed external script `public/appearance-init-<HASH>.js` (generated by `npm run sync:appearance-init` from `SITE_CONFIG.storagePrefix`, `TEXT_SIZES`, `TEXT_SIZE_QUERY_PARAM`, and optional `provideTextSizeConfig()` overrides, and loaded in `src/index.html` with `nonce="__CSP_NONCE__"`) mirrors the same precedence (case-insensitive `?text-size=` query param -> `localStorage['app:text-size']`) to set `data-text-size` before first paint without requiring `'unsafe-inline'` scripts.

## 3. Public API

### Models (`text-size.models.ts`)

- `type TextSize = 'small' | 'default' | 'large'`
- `const TEXT_SIZES: readonly TextSize[] = ['small', 'default', 'large']`
- `const TEXT_SIZE_QUERY_PARAM = 'text-size'`
- `const TEXT_SIZE_EVENT_NAME = 'change_text_size'`
- `interface TextSizeConfig { readonly storageKey?: string; readonly queryParam?: string; readonly cleanupQueryParam?: boolean; readonly trackEvent?: boolean; readonly eventName?: string; }`
- `const TEXT_SIZE_CONFIG: InjectionToken<TextSizeConfig>`
- `function provideTextSizeConfig(config: TextSizeConfig): EnvironmentProviders`
- `interface SetTextSizeOptions { persist?: boolean; syncQueryParam?: boolean; }`
- `function isTextSize(value: unknown): value is TextSize`

### Service (`TextSizeService`)

- `readonly storageKey: string` — resolved preference storage key (defaults to `${siteConfig.storagePrefix}text-size`).
- `readonly queryParam: string` — resolved URL query parameter name (defaults to `TEXT_SIZE_QUERY_PARAM`).
- `readonly eventName: string` — resolved analytics event name when `trackEvent: true` (defaults to `TEXT_SIZE_EVENT_NAME`).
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
