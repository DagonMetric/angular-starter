# ColorModeService

Reusable, SSR-safe Angular v22+ service managing user color mode preference (`'light' | 'dark' | 'system'`), OS `prefers-color-scheme` synchronization, `data-color-mode` DOM attribute updates, configurable case-insensitive URL query parameter synchronization (`?color-mode=` by default), and configurable namespaced storage persistence.

> **Related UI/UX Spec**: See [ui-ux-design-system.md](../../specs/ui-ux-design-system.md) for Material M3 `color-scheme` theming, `[data-color-mode]` CSS rules, and anti-FOUC script integration.

## 1. Requirements

1. **White-Label Portability**: Zero hardcoded brand values or storage prefixes; reads defaults and `storagePrefix` from `SITE_CONFIG`, and allows overriding `storageKey` and `queryParam` via optional `COLOR_MODE_CONFIG` (`provideColorModeConfig()`).
2. **State Modes**:
   - User preference (`mode()`): `'light' | 'dark' | 'system'`.
   - Resolved visual mode (`resolvedMode()`): `'light' | 'dark'` (resolves `'system'` dynamically via `(prefers-color-scheme: dark)`).
3. **Initialization Precedence (SSR, Prerender, and SPA)**:
   1. Valid URL query param `?color-mode=light|dark|system` (or custom `queryParam`), matched **case-insensitively** for both key and value (read from `Router.url` or `PlatformLocation.search`).
   2. Valid persisted preference via `PREFERENCE_STORAGE` at `storageKey` (default `${siteConfig.storagePrefix}color-mode`; browser `localStorage` with cookie mirror, or SSR `REQUEST` `Cookie` header).
   3. `SITE_CONFIG.defaultColorMode`.
4. **Live Synchronization**:
   - Applies `data-color-mode="<mode>"` to `document.documentElement` immediately on construction and on every change.
   - Syncs `<meta name="color-scheme">` (`'light dark'` for `'system'`, else `mode`) when `syncColorSchemeMeta !== false`, and syncs `<meta name="theme-color">` using `COLOR_MODE_CONFIG.themeColors` or the media-qualified `meta[name="theme-color"][media="(prefers-color-scheme: light|dark)"]` tags in `document.head` (reading `data-theme-color` preserved by `appearance-init` before fallback to `content`, updating both media tags in explicit `light`/`dark` mode and restoring distinct light/dark values in `system` mode, or upserting `meta[name="theme-color"]:not([media])` when only `COLOR_MODE_CONFIG.themeColors` is provided without media tags).
   - If initialized from a valid query param on the browser, persists that value to `PREFERENCE_STORAGE` (and strips the query param via `replaceUrl: true` when `cleanupQueryParam: true`).
   - Subscribes to `Router` `NavigationEnd` events (when `Router` is provided) so navigating to a URL with a valid `?color-mode=` (case-insensitive) updates the signal, DOM attribute, and storage.
   - When `setMode()` / `cycleMode()` is called:
     - Updates `mode` signal and `data-color-mode` attribute.
     - Persists to `PREFERENCE_STORAGE` unless `options.persist === false`.
     - Updates `?color-mode=` (or custom `queryParam`, removing any case-variant duplicate keys first) in the current URL (`replaceUrl: true`, preserving path and other query params) when `options.syncQueryParam === true`, or when a matching query param is already present in the URL and `options.syncQueryParam !== false`.
   - Listens to `window.matchMedia('(prefers-color-scheme: dark)')` `change` events in the browser and cleans up via `DestroyRef`.
5. **SSR & Storage Resilience**:
   - Never accesses `window`, `document`, or `localStorage` globals directly.
   - Wraps `localStorage` reads/writes in `try/catch` to survive private browsing / quota errors.
   - Treats `Router` and `PlatformLocation` as optional dependencies (`{ optional: true }`).

## 2. Architecture & File Layout

```text
src/app/core/services/color-mode/
├── color-mode.models.ts       # Types, constants, options interface, type guard
├── color-mode.service.ts      # @Service() singleton implementation
└── color-mode.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Utility                                                                  | Source                                  | Optional      | Purpose                                                  |
| -------------------------------------------------------------------------------- | --------------------------------------- | ------------- | -------------------------------------------------------- |
| `DOCUMENT`                                                                       | `@angular/core`                         | No            | Set `data-color-mode` on `documentElement`               |
| `PLATFORM_ID`                                                                    | `@angular/core`                         | No            | Guard browser-only `localStorage` and `matchMedia`       |
| `DestroyRef`                                                                     | `@angular/core`                         | No            | Clean up `matchMedia` listener and `Router` subscription |
| `WINDOW`                                                                         | `@core/tokens/browser-tokens`           | No (nullable) | Access `matchMedia` safely                               |
| `PREFERENCE_STORAGE`                                                             | `@core/tokens/preference-storage.token` | No            | Persist/read preference (localStorage + SSR cookie)      |
| `SITE_CONFIG`                                                                    | `@core/tokens/site-config.token`        | No            | `storagePrefix`, `defaultColorMode`                      |
| `LoggerService`                                                                  | `@core/services/logger/logger.service`  | No            | Track `change_color_mode` user preference events         |
| `COLOR_MODE_CONFIG`                                                              | `./color-mode.models`                   | Yes           | Optional custom `storageKey` and `queryParam` overrides  |
| `Router`                                                                         | `@angular/router`                       | Yes           | Listen to `NavigationEnd` and sync `?color-mode=`        |
| `PlatformLocation`                                                               | `@angular/common`                       | Yes           | Read initial `?color-mode=` on SSR & pre-navigation boot |
| `readQueryParamFromLocation`, `readQueryParamFromUrl`, `removeQueryParamFromUrl` | `@core/utils/url-query-params`          | —             | Pure SSR-safe case-insensitive query string utilities    |

### Anti-FOUC Companion (`public/appearance-init-<HASH>.js`)

The generated, content-hashed external script `public/appearance-init-<HASH>.js` (generated by `npm run sync:appearance-init` from `SITE_CONFIG.storagePrefix`, `src/app/styles/_theme.scss`, `COLOR_MODES`, `COLOR_MODE_QUERY_PARAM`, and optional `provideColorModeConfig()` overrides, and loaded in `src/index.html` with `nonce="__CSP_NONCE__"`) mirrors the same precedence (case-insensitive `?color-mode=` query param -> `localStorage['app:color-mode']`) to set `data-color-mode`, `meta[name="color-scheme"]`, and `meta[name="theme-color"]` (preserving `data-theme-color` for runtime `ColorModeService`) before first paint without requiring `'unsafe-inline'` scripts. The same sync script also keeps `src/index.html` light/dark `<meta name="theme-color">` tags synchronized with `src/app/styles/_theme.scss` (while `npm run sync:pwa` syncs `public/manifest.webmanifest` when `SITE_CONFIG.pwa` is `true`).

## 3. Public API

### Models (`color-mode.models.ts`)

- `type ColorMode = 'light' | 'dark' | 'system'`
- `type ResolvedColorMode = 'light' | 'dark'`
- `const COLOR_MODES: readonly ColorMode[] = ['light', 'dark', 'system']`
- `const COLOR_MODE_QUERY_PARAM = 'color-mode'`
- `const COLOR_MODE_EVENT_NAME = 'change_color_mode'`
- `interface ColorModeConfig { readonly storageKey?: string; readonly queryParam?: string; readonly cleanupQueryParam?: boolean; readonly syncColorSchemeMeta?: boolean; readonly themeColors?: Readonly<Record<ResolvedColorMode, string>>; readonly trackEvent?: boolean; readonly eventName?: string; }`
- `const COLOR_MODE_CONFIG: InjectionToken<ColorModeConfig>`
- `function provideColorModeConfig(config: ColorModeConfig): EnvironmentProviders`
- `interface SetColorModeOptions { persist?: boolean; syncQueryParam?: boolean; }`
- `function isColorMode(value: unknown): value is ColorMode`

### Service (`ColorModeService`)

- `readonly storageKey: string` — resolved preference storage key (defaults to `${siteConfig.storagePrefix}color-mode`).
- `readonly queryParam: string` — resolved URL query parameter name (defaults to `COLOR_MODE_QUERY_PARAM`).
- `readonly eventName: string` — resolved analytics event name when `trackEvent: true` (defaults to `COLOR_MODE_EVENT_NAME`).
- `readonly mode: Signal<ColorMode>` — current preference signal.
- `readonly resolvedMode: Signal<ResolvedColorMode>` — effective `'light' | 'dark'` visual theme.
- `setMode(mode: ColorMode, options?: SetColorModeOptions): void` — update mode, DOM attribute, storage, and optional query param.
- `cycleMode(options?: SetColorModeOptions): void` — cycle `'light' -> 'dark' -> 'system' -> 'light'`.

## 4. Usage Examples

```ts
// Direct usage in a component
private readonly colorModeService = inject(ColorModeService);
readonly isDark = computed(() => this.colorModeService.resolvedMode() === 'dark');

toggleTheme(): void {
  this.colorModeService.cycleMode();
}

// Shareable URL with query param sync
applyDarkAndShare(): void {
  this.colorModeService.setMode('dark', { syncQueryParam: true });
}

// Unified access via AppStateService (when registered via provideAppStateSlices())
private readonly appState = inject(AppStateService);
this.appState.patchSlice('colorMode', 'dark');
```
