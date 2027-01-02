# ColorModeService — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/color-mode/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe Angular v22+ `ColorModeService` under `src/app/core/services/color-mode/`.

### Global Project Constraints

- Angular v22+: use `@Service()` (never `@Injectable({ providedIn: 'root' })`), `inject()` at the top of the class (`@angular-eslint/inject-at-top`), `takeUntilDestroyed(this.destroyRef)` explicitly, signals (`signal`, `computed`, `.asReadonly()`).
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`, no direct `window`/`document`/`localStorage` globals.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`.

### File 1: `src/app/core/services/color-mode/color-mode.models.ts`

Export exactly:

1. `export type ColorMode = 'light' | 'dark' | 'system';`
2. `export type ResolvedColorMode = 'light' | 'dark';`
3. `export const COLOR_MODES: readonly ColorMode[] = ['light', 'dark', 'system'];`
4. `export const COLOR_MODE_QUERY_PARAM = 'color-mode';`
5. `export const COLOR_MODE_EVENT_NAME = 'change_color_mode';`
6. `export interface ColorModeConfig { readonly storageKey?: string; readonly queryParam?: string; readonly cleanupQueryParam?: boolean; readonly syncColorSchemeMeta?: boolean; readonly themeColors?: Readonly<Record<ResolvedColorMode, string>>; readonly trackEvent?: boolean; readonly eventName?: string; }`
7. `export const COLOR_MODE_CONFIG = new InjectionToken<ColorModeConfig>('COLOR_MODE_CONFIG');`
8. `export function provideColorModeConfig(config: ColorModeConfig): EnvironmentProviders` returning `makeEnvironmentProviders([{ provide: COLOR_MODE_CONFIG, useValue: config }])`.
9. `export interface SetColorModeOptions { persist?: boolean; syncQueryParam?: boolean; }`
10. `export function isColorMode(value: unknown): value is ColorMode` returning `value === 'light' || value === 'dark' || value === 'system'`.

### File 2: `src/app/core/services/color-mode/color-mode.service.ts`

1. Module constants: `const LIGHT_MEDIA_QUERY = '(prefers-color-scheme: light)';` and `const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';`
2. Decorate class `ColorModeService` with `@Service()`.
3. Top-of-class `private readonly` injections (in order):
   - `document = inject(DOCUMENT)`
   - `platformId = inject(PLATFORM_ID)`
   - `destroyRef = inject(DestroyRef)`
   - `windowRef = inject(WINDOW)` (from `@core/tokens/browser-tokens`)
   - `storage = inject(PREFERENCE_STORAGE)` (from `@core/tokens/preference-storage.token`)
   - `appCoreConfig = inject(APP_CORE_CONFIG)` (from `@core/tokens/app-core-config.token`)
   - `logger = inject(LoggerService)` (from `@core/services/logger/logger.service`)
   - `config = inject(COLOR_MODE_CONFIG, { optional: true })`
   - `router = inject(Router, { optional: true })`
   - `platformLocation = inject(PlatformLocation, { optional: true })`
4. Public readonly config fields:
   - `readonly storageKey = this.config?.storageKey?.trim() || `${this.appCoreConfig.storagePrefix}color-mode`;`
   - `readonly queryParam = this.config?.queryParam?.trim() || COLOR_MODE_QUERY_PARAM;`
   - `readonly eventName = this.config?.eventName?.trim() || COLOR_MODE_EVENT_NAME;`
5. Private fields:
   - `trackEvent = this.config?.trackEvent === true`
   - `cleanupQueryParam = this.config?.cleanupQueryParam === true`
   - `syncColorSchemeMeta = this.config?.syncColorSchemeMeta !== false`
   - `themeColors = this.config?.themeColors ?? this.readThemeColorsFromDocument()` (reading `data-theme-color` or `content` from media-qualified `meta[name="theme-color"][media="(prefers-color-scheme: light|dark)"]` tags in `document.head`)
   - `modeSignal = signal<ColorMode>(this.readInitialMode())`
   - `systemPrefersDarkSignal = signal<boolean>(this.readSystemPrefersDark())`
6. Public readonly signals:
   - `readonly mode = this.modeSignal.asReadonly();`
   - `readonly resolvedMode = computed<ResolvedColorMode>(() => { const current = this.modeSignal(); if (current === 'system') { return this.systemPrefersDarkSignal() ? 'dark' : 'light'; } return current; });`
7. `constructor()`:
   - `this.applyToDocument(this.modeSignal());`
   - If `this.readQueryParamMode() !== null`, call `this.persistMode(this.modeSignal());` and `this.cleanupQueryParamIfNeeded(this.router?.url);`
   - `this.listenToSystemPreference();`
   - `this.syncWithRouter();`
8. Public methods:
   - `setMode(mode: ColorMode, options?: SetColorModeOptions): void`:
     - Set `modeSignal`, call `applyToDocument(mode)`.
     - If `options?.persist !== false`, call `persistMode(mode)`.
     - Call `syncQueryParamIfNeeded(mode, options?.syncQueryParam)`.
     - If the mode changed and `this.trackEvent` (`this.config?.trackEvent === true`) is enabled, emit `this.logger.trackEvent({ name: this.eventName, params: { color_mode: mode } })`.
   - `cycleMode(options?: SetColorModeOptions): void`:
     - Compute next index `(COLOR_MODES.indexOf(this.modeSignal()) + 1) % COLOR_MODES.length` and call `this.setMode(nextMode, options)`.
9. Private methods:
   - `readInitialMode(): ColorMode`:
     1. Return `readQueryParamMode()` if non-null.
     2. Try `this.storage.getItem(this.storageKey)` (works in browser via `localStorage` and on SSR via `REQUEST` cookies) and return if `isColorMode(stored)` (catch and ignore errors).
     3. Return `this.appCoreConfig.defaultColorMode`.
   - `readQueryParamMode(): ColorMode | null`:
     - Use `readQueryParamFromLocation(this.router?.url ?? '', this.platformLocation?.search ?? '', this.queryParam)` from `@core/utils/url-query-params`; return `this.parseColorMode(raw)`.
   - `parseColorMode(raw: string | null): ColorMode | null`:
     - Normalize `raw?.trim().toLowerCase()`; return value if `isColorMode(normalized)`, else `null`.
   - `syncWithRouter(): void`:
     - Return if `!this.router`.
     - Pipe `this.router.events` through `filter((event): event is NavigationEnd => event instanceof NavigationEnd)` and `takeUntilDestroyed(this.destroyRef)`.
     - On emit, parse `this.parseColorMode(readQueryParamFromUrl(event.urlAfterRedirects, this.queryParam))`. If `parsed !== null`: if `parsed !== this.modeSignal()`, update `modeSignal`, `applyToDocument(parsed)`, and `persistMode(parsed)`; always call `this.cleanupQueryParamIfNeeded(event.urlAfterRedirects)`.
   - `syncQueryParamIfNeeded(mode: ColorMode, syncQueryParam?: boolean): void`:
     - Return if `!this.router || syncQueryParam === false`.
     - Read `currentParam = readQueryParamFromUrl(this.router.url, this.queryParam)`.
     - If `syncQueryParam === true || (currentParam !== null && currentParam.toLowerCase() !== mode)`, strip any case-variant keys via `removeQueryParamFromUrl(this.router.url, this.queryParam)`, parse `this.router.parseUrl(cleanedUrl)`, set `urlTree.queryParams[this.queryParam] = mode`, and call `void this.router.navigateByUrl(urlTree, { replaceUrl: true, scroll: 'manual' })`.
   - `readSystemPrefersDark(): boolean`:
     - Return `false` if not browser, no `windowRef`, or `typeof this.windowRef.matchMedia !== 'function'`; else return `this.windowRef.matchMedia(DARK_MEDIA_QUERY).matches`.
   - `listenToSystemPreference(): void`:
     - Guard same as above; attach `change` listener updating `systemPrefersDarkSignal.set(event.matches)` and calling `this.applyMetaTags('system')` when `this.modeSignal() === 'system'`; remove listener in `this.destroyRef.onDestroy(...)`.
   - `applyToDocument(mode: ColorMode): void`:
     - `this.document.documentElement.setAttribute('data-color-mode', mode);`
     - Call `this.applyMetaTags(mode)` to upsert `meta[name="color-scheme"]` (when `syncColorSchemeMeta !== false`) and, when `themeColors` is configured, update media-qualified `meta[name="theme-color"][media="(prefers-color-scheme: light|dark)"]` tags if present (matching both tags to the active color in explicit `light`/`dark` mode and restoring distinct light/dark values in `system` mode) or upsert `meta[name="theme-color"]:not([media])` otherwise.
   - `cleanupQueryParamIfNeeded(url?: string): void`:
     - When `cleanupQueryParam === true`, `router` exists, and running in browser, strip `this.queryParam` via `removeQueryParamFromUrl(...)` and `navigateByUrl(..., { replaceUrl: true, scroll: 'manual' })`.
   - `persistMode(mode: ColorMode): void`:
     - `try { this.storage.setItem(this.storageKey, mode); } catch { /* ignore */ }` (writes to `localStorage` + mirrors cookie in browser; no-op on SSR).

### File 3: `src/app/core/services/color-mode/color-mode.service.spec.ts`

Implement all 15 test cases specified in `docs/starter/services/color-mode/test-spec.md`.

### Verification

Run `npm run lint`, `npm run prettier:check`, and `npm test`.
