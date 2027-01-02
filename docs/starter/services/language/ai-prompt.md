# LanguageService — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/language/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe Angular v22+ `LanguageService`, `provideTranslationLoader`, `LocalizedRoutePipe`, and `LocalizedRouteReuseStrategy` under `src/app/core/services/language/`.

### Global Project Constraints

- Angular v22+: use `@Service()`, `inject()` at the top of the class (`@angular-eslint/inject-at-top`), `takeUntilDestroyed(this.destroyRef)` explicitly, signals (`signal`, `computed`, `.asReadonly()`).
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`, no direct `window`/`document`/`localStorage`/`navigator` globals.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`.

### File 1: `src/app/core/services/language/language.models.ts`

Export:

1. `TranslationParamValue = string | number | boolean`, `TranslationParams`, `TranslationDictionary`, `TranslationDictionaries`.
2. `TranslationLoaderResult = TranslationDictionary | Promise<TranslationDictionary> | Observable<TranslationDictionary>` and `TranslationLoaderFn = (language: string) => TranslationLoaderResult`.
3. `LanguageRoutingStrategy = 'prefix-except-default' | 'prefix-always' | 'query-param' | 'none'` and `LanguageAutoRedirectMode = 'root' | 'always' | false`.
4. `LANGUAGE_QUERY_PARAM = 'lang'` and `LANGUAGE_EVENT_NAME = 'change_language'`.
5. `interface LanguageConfig` (`storageKey`, `queryParam`, `routingStrategy`, `autoRedirect`, `cleanupQueryParam`, `detectBrowserLanguage`, `trackEvent`, `eventName`), `LANGUAGE_CONFIG = new InjectionToken<LanguageConfig>('LANGUAGE_CONFIG')`, and `provideLanguageConfig(config: LanguageConfig): EnvironmentProviders`.
6. `SetLanguageOptions` (`navigate`, `persist`, `syncQueryParam`, `replaceUrl`), `HasTranslationOptions` (`language`, `includeFallback`), `RegisterTranslationsOptions` (`merge`, `overwrite`), `LoadLanguageOptions` (`force`), `FormatRelativeTimeOptions` (extending `Intl.RelativeTimeFormatOptions` with `now?: Date | string | number`), `BuildLocalizedUrlOptions` (`routingStrategy`, `queryParam`), and `SupportedLanguageCandidate`.
7. `TRANSLATION_DICTIONARIES = new InjectionToken<TranslationDictionaries>('TRANSLATION_DICTIONARIES')`, `provideTranslations(dictionaries: TranslationDictionaries): EnvironmentProviders`, and `TRANSLATION_LOADER = new InjectionToken<TranslationLoaderFn>('TRANSLATION_LOADER')`.
8. Pure helpers:
   - `interpolateTranslation(template: string, params?: TranslationParams): string` (fast-paths `!params || !template.includes('{{')`, replaces `/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g` via `Object.hasOwn`).
   - `extractLanguagePrefixFromUrl(url: string, supportedCodes: readonly string[]): string | null` (ignores external scheme/protocol-relative URLs, matches case-insensitively, returns canonical supported code).
   - `extractLanguageFromUrl(url: string, supportedCodes: readonly string[], defaultLanguage: string): string`.
   - `stripLanguagePrefix(url: string, supportedCodes: readonly string[]): string` (collapses duplicate slashes, trims trailing slashes on non-root paths, preserves external URLs).
   - `buildLocalizedPath(path: string, language: string, defaultLanguage: string, supportedCodes: readonly string[], routingStrategy?: LanguageRoutingStrategy): string` (routerLink-safe path localization across all 4 strategies).
   - `buildLocalizedUrl(url: string, language: string, defaultLanguage: string, supportedCodes: readonly string[], options?: BuildLocalizedUrlOptions): string` (full localized relative URL including `?lang=` before `#hash` in `'query-param'` mode).
   - `parseAcceptLanguageHeader(header: string | null | undefined): string[]` (RFC 9110 `q`-weight parser).
   - `matchSupportedLanguage(candidates: readonly string[], supportedLanguages: readonly SupportedLanguageCandidate[]): string | null` (exact `code`/`hreflang`/`intlLocale`, `Intl.Locale.prototype.maximize()` script match, and primary subtag fallback).

### File 2: `src/app/core/services/language/language.service.ts`

1. Re-export `export type { SetLanguageOptions } from './language.models';`, export `interface ProvideTranslationLoaderOptions { readonly preloadInitialLanguage?: boolean; }`, and export `provideTranslationLoader(loader: TranslationLoaderFn, options?: ProvideTranslationLoaderOptions): EnvironmentProviders` (providing `TRANSLATION_LOADER` plus `provideAppInitializer(() => inject(LanguageService).ensureInitialized())` unless `preloadInitialLanguage === false`).
2. Decorate class `LanguageService` with `@Service()`.
3. Top-of-class `private readonly` injections (in order):
   - `document = inject(DOCUMENT)`
   - `platformId = inject(PLATFORM_ID)`
   - `destroyRef = inject(DestroyRef)`
   - `storage = inject(PREFERENCE_STORAGE)`
   - `navigatorRef = inject(NAVIGATOR)`
   - `appCoreConfig = inject(APP_CORE_CONFIG)`
   - `logger = inject(LoggerService)`
   - `directionality = inject(Directionality, { optional: true })` (from `@angular/cdk/bidi`)
   - `request = inject(REQUEST, { optional: true })`
   - `router = inject(Router, { optional: true })`
   - `config = inject(LANGUAGE_CONFIG, { optional: true })`
   - `platformLocation = inject(PlatformLocation, { optional: true })`
   - `initialDictionaries = inject(TRANSLATION_DICTIONARIES, { optional: true })`
   - `translationLoader = inject(TRANSLATION_LOADER, { optional: true })`
4. Public readonly fields & signals:
   - `storageKey`, `queryParam`, `eventName`, `routingStrategy` (default `'prefix-except-default'`), `isMultiLanguage` (`supportedLanguages.length > 1`), `supportedLanguages`, `defaultSiteTerm` (`appCoreConfig.siteTerm ?? DEFAULT_SITE_TERM`)
   - `language`, `siteTerm` (`Signal<SiteTerm>`), `activeLanguageOption`, `direction`, `isRtl`, `hreflang` (`active.hreflang?.trim() || active.code`), `intlLocale` (`active.intlLocale?.trim() || active.hreflang?.trim() || active.code`), `isLoading`, `loadedLanguages`, `siteTermLabel` (computed from `siteTerm()` + `appCoreConfig.siteTermLabel ?? DEFAULT_SITE_TERM_LABEL` in active -> default dictionary -> `siteTerm()`)
5. Public methods:
   - `setLanguage(code: string, options?: SetLanguageOptions): void` (case-insensitive canonical resolution; awaits `loadLanguage` with latest-wins request guard if lazy chunk is unloaded, else synchronous; respects `routingStrategy` and `replaceUrl`)
   - `cycleLanguage(options?: SetLanguageOptions): void`
   - `setSiteTerm(term: SiteTerm): void` (updates runtime `siteTerm` signal for `'app' | 'website'`)
   - `resetSiteTerm(): void` (resets `siteTerm` signal to `defaultSiteTerm`)
   - `resolvePreferredLanguage(): string` (`PREFERENCE_STORAGE` -> `NAVIGATOR` / SSR `REQUEST` `Accept-Language` when `detectBrowserLanguage: true` -> `defaultLanguage`)
   - `localizePath(path: string, language?: string): string`
   - `localizeUrl(url: string, language?: string): string`
   - `hasTranslation(key: string, options?: HasTranslationOptions): boolean`
   - `translate(key: string, params?: TranslationParams, fallback?: string): string` (automatically supplies `{{siteTerm}}` from `siteTermLabel()` when referenced and not explicitly overridden in `params`)
   - `translatePlural(baseKey: string, count: number, params?: TranslationParams): string` (`Intl.PluralRules` with `.zero` on `0`, default-language plural fallback, `{ count, formattedCount }`, and automatic `{{siteTerm}}` injection)
   - `registerTranslations(language: string, dictionary: TranslationDictionary, options?: RegisterTranslationsOptions): void` (only marks `language` as loaded when `!this.translationLoader` so co-located partial page overlays never prevent `loadLanguage` from fetching the base locale dictionary)
   - `loadLanguage(code: string, options?: LoadLanguageOptions): Promise<boolean>` (supports `Promise`, `Observable`, or sync dictionary with concurrent deduplication, marks loaded on success, and logs `LoggerService.warn` on failure)
   - `ensureInitialized(): Promise<void>`
   - Bounded-cache (`MAX_INTL_CACHE_SIZE = 64`) `Intl` formatters plus deterministic numeral/Myanmar date helpers: `localizeDigits`, `formatDate`, `formatNumber`, `formatCurrency`, `formatRelativeTime`, `formatList`
6. DOM & CDK RTL sync in `applyToDocument`: dirty-check `documentElement.lang` (`option?.hreflang?.trim() || code`), `documentElement.dir` (`option?.dir ?? 'ltr'`), and update `directionality.valueSignal` + `directionality.change.emit(dir)`.

### File 3: `src/app/core/services/language/locale-format.utils.ts`

Export pure locale formatting helpers:

- `extractNumberingSystem(locale: string): string | undefined`
- `isMyanmarLocale(locale: string): boolean`
- `localizeDigitsForLocale(value: string, locale: string, numberingSystem?: string): string` (converts ASCII digits `0`–`9` per numbering system — `mymr`, `arab`, `arabext`, `deva`, `beng`, `khmr`, `laoo`, `shn`, `thai` — while preserving `latn`)
- `formatMyanmarDate(date: Date, options: Intl.DateTimeFormatOptions, locale: string): string` (formats deterministic Myanmar dates/timestamps using `Intl.DateTimeFormat('en-US', ...).formatToParts()` + full Myanmar month/weekday names and `localizeDigitsForLocale` for 100% SSR/browser parity)

### File 4: `src/app/core/services/language/localized-route.pipe.ts`

Pure `@Pipe({ name: 'localizedRoute' })` class `LocalizedRoutePipe implements PipeTransform` injecting `LanguageService` with `transform(path: string, language?: string): string` returning `this.languageService.localizePath(path, language)`.

### File 5: `src/app/core/services/language/localized-format.pipes.ts`

Pure standalone pipes delegating to `LanguageService` (returning `''` for `null`/`undefined` or empty date inputs):

- `LocalizedNumberPipe` (`localizedNumber`): `transform(value: number | null | undefined, options?: Intl.NumberFormatOptions, language?: string): string`
- `LocalizedDatePipe` (`localizedDate`): `transform(value: Date | string | number | null | undefined, options?: Intl.DateTimeFormatOptions, language?: string): string`
- `LocalizedDigitsPipe` (`localizedDigits`): `transform(value: string | number | null | undefined, language?: string): string`
- `LocalizedCurrencyPipe` (`localizedCurrency`): `transform(value: number | null | undefined, currency: string, options?: Omit<Intl.NumberFormatOptions, 'style' | 'currency'>, language?: string): string`
- `LocalizedRelativeTimePipe` (`localizedRelativeTime`): `transform(value: Date | string | number | null | undefined, options?: FormatRelativeTimeOptions, language?: string): string`

### File 6: `src/app/core/services/language/localized-route-reuse.strategy.ts`

`@Injectable()` class `LocalizedRouteReuseStrategy extends BaseRouteReuseStrategy` overriding `shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean` to return `true` when `future.routeConfig === curr.routeConfig` or when both non-null route configs share `component`/`loadComponent`, equivalent `children`/`loadChildren`, and equivalent `resolve` maps (`hasSameResolve`, so parent layout shells stay reused across locale switches while child routes with locale-specific resolvers re-run their resolvers).

### File 7: `src/app/core/services/language/language.service.spec.ts`

Implement all 34 helper and service test cases specified in `docs/starter/services/language/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
