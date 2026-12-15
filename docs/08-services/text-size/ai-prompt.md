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
3. `export const TEXT_SIZE_QUERY_PARAM = 'textSize';`
4. `export interface SetTextSizeOptions { persist?: boolean; syncQueryParam?: boolean; }`
5. `export function isTextSize(value: unknown): value is TextSize` returning `value === 'small' || value === 'default' || value === 'large'`.

### File 2: `src/app/core/services/text-size/text-size.service.ts`

1. Decorate class `TextSizeService` with `@Service()`.
2. Top-of-class `private readonly` injections (in order):
   - `document = inject(DOCUMENT)`
   - `destroyRef = inject(DestroyRef)`
   - `storage = inject(PREFERENCE_STORAGE)` (from `@core/tokens/preference-storage.token`)
   - `siteConfig = inject(SITE_CONFIG)` (from `@core/tokens/site-config.token`)
   - `router = inject(Router, { optional: true })`
   - `platformLocation = inject(PlatformLocation, { optional: true })`
3. Private fields:
   - `storageKey = `${this.siteConfig.storagePrefix}text-size``
   - `textSizeSignal = signal<TextSize>(this.readInitialTextSize())`
4. Public readonly signal:
   - `readonly textSize = this.textSizeSignal.asReadonly();`
5. `constructor()`:
   - `this.applyToDocument(this.textSizeSignal());`
   - If `this.readQueryParamTextSize() !== null`, call `this.persistTextSize(this.textSizeSignal());`
   - `this.syncWithRouter();`
6. Public methods:
   - `setTextSize(size: TextSize, options?: SetTextSizeOptions): void`:
     - Set `textSizeSignal`, call `applyToDocument(size)`.
     - If `options?.persist !== false`, call `persistTextSize(size)`.
     - Call `syncQueryParamIfNeeded(size, options?.syncQueryParam)`.
   - `cycleTextSize(options?: SetTextSizeOptions): void`:
     - Compute next index `(TEXT_SIZES.indexOf(this.textSizeSignal()) + 1) % TEXT_SIZES.length` and call `this.setTextSize(nextSize, options)`.
7. Private methods:
   - `readInitialTextSize(): TextSize`:
     1. Return `readQueryParamTextSize()` if non-null.
     2. Try `this.storage.getItem(this.storageKey)` (works in browser via `localStorage` and on SSR via `REQUEST` cookies) and return if `isTextSize(stored)` (catch and ignore errors).
     3. Return `this.siteConfig.defaultTextSize`.
   - `readQueryParamTextSize(): TextSize | null`:
     - Use `readQueryParamFromLocation(this.router?.url ?? '', this.platformLocation?.search ?? '', TEXT_SIZE_QUERY_PARAM)` from `@core/utils/url-query-params`; return value if `isTextSize(raw)`, else `null`.
   - `syncWithRouter(): void`:
     - Return if `!this.router`.
     - Subscribe to `NavigationEnd` with `takeUntilDestroyed(this.destroyRef)`.
     - Read `readQueryParamFromUrl(event.urlAfterRedirects, TEXT_SIZE_QUERY_PARAM)`. If `isTextSize(raw) && raw !== this.textSizeSignal()`, update signal, DOM attribute, and `localStorage`.
   - `syncQueryParamIfNeeded(size: TextSize, syncQueryParam?: boolean): void`:
     - Return if `!this.router || syncQueryParam === false`.
     - Read `currentParam = readQueryParamFromUrl(this.router.url, TEXT_SIZE_QUERY_PARAM)`.
     - If `syncQueryParam === true || (currentParam !== null && currentParam !== size)`, parse `this.router.parseUrl(this.router.url)`, set `urlTree.queryParams[TEXT_SIZE_QUERY_PARAM] = size`, and call `void this.router.navigateByUrl(urlTree, { replaceUrl: true })`.
   - `applyToDocument(size: TextSize): void`:
     - `this.document.documentElement.setAttribute('data-text-size', size);`
   - `persistTextSize(size: TextSize): void`:
     - `try { this.storage.setItem(this.storageKey, size); } catch { /* ignore */ }` (writes to `localStorage` + mirrors cookie in browser; no-op on SSR).

### File 3: `src/app/core/services/text-size/text-size.service.spec.ts`

Implement all 6 test cases specified in `docs/08-services/text-size/test-spec.md`.

### Verification

Run `npm run lint`, `npm run prettier:check`, and `npm test`.
