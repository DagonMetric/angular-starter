# AppStateService — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/app-state/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe Angular v22+ `AppStateService` (Signal Facade Store) under `src/app/core/services/app-state/`.

### Global Project Constraints

- Angular v22+: use `@Service()`, `inject()` at the top of the class (`@angular-eslint/inject-at-top`), signals (`computed`), `DestroyRef`.
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`, no direct `window`/`document`/`localStorage` globals.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`.

### File 1: `src/app/core/services/app-state/app-state.models.ts`

Export exactly four interfaces:

1. `AppStateSnapshot`: `{ readonly language: string; readonly activeLanguageOption: SiteLanguageOption; readonly colorMode: ColorMode; readonly resolvedColorMode: ResolvedColorMode; readonly textSize: TextSize; }`
2. `AppStatePatch`: `{ readonly language?: string; readonly colorMode?: ColorMode; readonly textSize?: TextSize; }`
3. `AppStateUpdateOptions`: `{ persist?: boolean; syncQueryParam?: boolean; navigateLanguage?: boolean; }`
4. `AppStateQueryParams`: `{ readonly lang: string; readonly colorMode: ColorMode; readonly textSize: TextSize; }`

### File 2: `src/app/core/services/app-state/app-state.service.ts`

1. Decorate class `AppStateService` with `@Service()`.
2. Top-of-class `private readonly` injections (in order):
   - `platformId = inject(PLATFORM_ID)`
   - `destroyRef = inject(DestroyRef)`
   - `windowRef = inject(WINDOW)`
   - `siteConfig = inject(SITE_CONFIG)`
   - `languageService = inject(LanguageService)`
   - `colorModeService = inject(ColorModeService)`
   - `textSizeService = inject(TextSizeService)`
3. Private readonly keys/codes:
   - `supportedLanguageCodes = this.siteConfig.supportedLanguages.map((lang) => lang.code)`
   - `colorModeStorageKey = `${this.siteConfig.storagePrefix}color-mode``
   - `textSizeStorageKey = `${this.siteConfig.storagePrefix}text-size``
   - `languageStorageKey = `${this.siteConfig.storagePrefix}language``
4. Public readonly slice signals (delegated directly to domain services):
   - `language`, `activeLanguageOption`, `supportedLanguages`, `colorMode`, `resolvedColorMode`, `textSize`.
5. Unified computed state signal:
   - `readonly state = computed<AppStateSnapshot>(() => ({ language: this.language(), activeLanguageOption: this.activeLanguageOption(), colorMode: this.colorMode(), resolvedColorMode: this.resolvedColorMode(), textSize: this.textSize() }));`
6. `constructor()` calls `this.listenToCrossTabStorage()`.
7. Public methods:
   - `select<T>(selector: (state: AppStateSnapshot) => T): Signal<T>` returning `computed(() => selector(this.state()))`.
   - `patchState(patch: AppStatePatch, options?: AppStateUpdateOptions): void`: delegates non-undefined `colorMode`, `textSize`, and `language` fields to their respective domain services, forwarding `persist`, `syncQueryParam`, and (for language) `navigate: options?.navigateLanguage`.
   - `setLanguage`, `setColorMode`, `cycleColorMode`, `setTextSize`, `cycleTextSize` forwarding directly to domain services.
   - `reset(options?: AppStateUpdateOptions): void`: calls `this.patchState` with `defaultLanguage`, `defaultColorMode`, and `defaultTextSize` from `SITE_CONFIG`.
   - `toQueryParams(): AppStateQueryParams`: returns `{ [LANGUAGE_QUERY_PARAM]: this.language(), [COLOR_MODE_QUERY_PARAM]: this.colorMode(), [TEXT_SIZE_QUERY_PARAM]: this.textSize() }`.
8. Private method `listenToCrossTabStorage(): void`:
   - Guard with `isPlatformBrowser(this.platformId) && this.windowRef && typeof this.windowRef.addEventListener === 'function'`.
   - On `'storage'` event: ignore if `!event.key || event.newValue === null`; match `colorModeStorageKey` (`isColorMode`), `textSizeStorageKey` (`isTextSize`), or `languageStorageKey` (`supportedLanguageCodes.includes`), updating each domain service with `{ persist: false, syncQueryParam: false }` (and `navigate: false` for language).
   - Remove listener via `this.destroyRef.onDestroy(...)`.

### File 3: `src/app/core/services/app-state/app-state.service.spec.ts`

Implement all 5 test cases specified in `docs/08-services/app-state/test-spec.md`.

### Verification

Run `npm run lint`, `npm run prettier:check`, and `npm test`.
