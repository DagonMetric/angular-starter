# TextSizeService — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/text-size/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe Angular v22+ `TextSizeService` under `src/app/core/services/text-size/`.

### Global Project Constraints

- Angular v22+: use `@Service()`, `inject()` at the top of the class (`@angular-eslint/inject-at-top`), `takeUntilDestroyed(this.destroyRef)` explicitly, signals (`signal`, `.asReadonly()`).
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`, no direct `window`/`document`/`localStorage` globals.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`.

### File 1: `src/app/core/services/text-size/text-size.models.ts`

Export exactly:

1. `export type TextSize = 'small' | 'default' | 'large';`
2. `export const TEXT_SIZES: readonly TextSize[] = ['small', 'default', 'large'];`
3. `export const TEXT_SIZE_QUERY_PARAM = 'text-size';`
4. `export const TEXT_SIZE_EVENT_NAME = 'change_text_size';`
5. `export interface TextSizeConfig { readonly storageKey?: string; readonly queryParam?: string; readonly cleanupQueryParam?: boolean; readonly trackEvent?: boolean; readonly eventName?: string; }`
6. `export const TEXT_SIZE_CONFIG = new InjectionToken<TextSizeConfig>('TEXT_SIZE_CONFIG');`
7. `export function provideTextSizeConfig(config: TextSizeConfig): EnvironmentProviders` returning `makeEnvironmentProviders([{ provide: TEXT_SIZE_CONFIG, useValue: config }])`.
8. `export interface SetTextSizeOptions { persist?: boolean; syncQueryParam?: boolean; }`
9. `export function isTextSize(value: unknown): value is TextSize` returning `value === 'small' || value === 'default' || value === 'large'`.

### File 2: `src/app/core/services/text-size/text-size.service.ts`

1. Decorate class `TextSizeService` with `@Service()`.
2. Top-of-class `private readonly` injections (in order):
   - `document = inject(DOCUMENT)`
   - `platformId = inject(PLATFORM_ID)`
   - `destroyRef = inject(DestroyRef)`
   - `storage = inject(PREFERENCE_STORAGE)` (from `@core/tokens/preference-storage.token`)
   - `appCoreConfig = inject(APP_CORE_CONFIG)` (from `@core/tokens/app-core-config.token`)
   - `logger = inject(LoggerService)` (from `@core/services/logger/logger.service`)
   - `config = inject(TEXT_SIZE_CONFIG, { optional: true })`
   - `router = inject(Router, { optional: true })`
   - `platformLocation = inject(PlatformLocation, { optional: true })`
3. Public readonly config fields:
   - `readonly storageKey = this.config?.storageKey?.trim() || `${this.appCoreConfig.storagePrefix}text-size`;`
   - `readonly queryParam = this.config?.queryParam?.trim() || TEXT_SIZE_QUERY_PARAM;`
   - `readonly eventName = this.config?.eventName?.trim() || TEXT_SIZE_EVENT_NAME;`
4. Private fields:
   - `textSizeSignal = signal<TextSize>(this.readInitialTextSize())`
5. Public readonly signal:
   - `readonly textSize = this.textSizeSignal.asReadonly();`
6. `constructor()`:
   - `this.applyToDocument(this.textSizeSignal());`
   - If `this.readQueryParamTextSize() !== null`, call `this.persistTextSize(this.textSizeSignal());` and `this.cleanupQueryParamIfNeeded(this.router?.url);`
   - `this.syncWithRouter();`
7. Public methods:
   - `setTextSize(size: TextSize, options?: SetTextSizeOptions): void`:
     - Set `textSizeSignal`, call `applyToDocument(size)`.
     - If `options?.persist !== false`, call `persistTextSize(size)`.
     - Call `syncQueryParamIfNeeded(size, options?.syncQueryParam)`.
     - If the text size changed and `this.trackEvent` (`this.config?.trackEvent === true`) is enabled, emit `this.logger.trackEvent({ name: this.eventName, params: { text_size: size } })`.
   - `cycleTextSize(options?: SetTextSizeOptions): void`:
     - Compute next index `(TEXT_SIZES.indexOf(this.textSizeSignal()) + 1) % TEXT_SIZES.length` and call `this.setTextSize(nextSize, options)`.
8. Private methods:
   - `readInitialTextSize(): TextSize`:
     1. Return `readQueryParamTextSize()` if non-null.
     2. Try `this.storage.getItem(this.storageKey)` (works in browser via `localStorage` and on SSR via `REQUEST` cookies) and return if `isTextSize(stored)` (catch and ignore errors).
     3. Return `this.appCoreConfig.defaultTextSize`.
   - `readQueryParamTextSize(): TextSize | null`:
     - Use `readQueryParamFromLocation(this.router?.url ?? '', this.platformLocation?.search ?? '', this.queryParam)` from `@core/utils/url-query-params`; return `this.parseTextSize(raw)`.
   - `parseTextSize(raw: string | null): TextSize | null`:
     - Normalize `raw?.trim().toLowerCase()`; return value if `isTextSize(normalized)`, else `null`.
   - `syncWithRouter(): void`:
     - Return if `!this.router`.
     - Subscribe to `NavigationEnd` with `takeUntilDestroyed(this.destroyRef)`.
     - Parse `this.parseTextSize(readQueryParamFromUrl(event.urlAfterRedirects, this.queryParam))`. If `parsed !== null`: if `parsed !== this.textSizeSignal()`, update signal, DOM attribute, and storage; always call `this.cleanupQueryParamIfNeeded(event.urlAfterRedirects)`.
   - `syncQueryParamIfNeeded(size: TextSize, syncQueryParam?: boolean): void`:
     - Return if `!this.router || syncQueryParam === false`.
     - Read `currentParam = readQueryParamFromUrl(this.router.url, this.queryParam)`.
     - If `syncQueryParam === true || (currentParam !== null && currentParam.toLowerCase() !== size)`, strip case-variant keys via `removeQueryParamFromUrl(this.router.url, this.queryParam)`, parse `this.router.parseUrl(cleanedUrl)`, set `urlTree.queryParams[this.queryParam] = size`, and call `void this.router.navigateByUrl(urlTree, { replaceUrl: true, scroll: 'manual' })`.
   - `applyToDocument(size: TextSize): void`:
     - `this.document.documentElement.setAttribute('data-text-size', size);`
   - `cleanupQueryParamIfNeeded(url?: string): void`:
     - When `cleanupQueryParam === true`, `router` exists, and running in browser, strip `this.queryParam` via `removeQueryParamFromUrl(...)` and `navigateByUrl(..., { replaceUrl: true, scroll: 'manual' })`.
   - `persistTextSize(size: TextSize): void`:
     - `try { this.storage.setItem(this.storageKey, size); } catch { /* ignore */ }` (writes to `localStorage` + mirrors cookie in browser; no-op on SSR).

### File 3: `src/app/core/services/text-size/text-size.service.spec.ts`

Implement all 10 test cases specified in `docs/starter/services/text-size/test-spec.md`.

### Verification

Run `npm run lint`, `npm run prettier:check`, and `npm test`.
