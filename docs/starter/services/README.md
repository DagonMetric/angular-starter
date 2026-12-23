# Core Services Documentation (`docs/starter/services/`)

This directory contains the **single source of truth** documentation, architecture blueprints, unit test specifications, and deterministic AI code-generation prompts for every reusable core service under `src/app/core/services/`.

## Service Index

| Service                   | Source Folder                                                       | Docs Folder                                     | Purpose                                                                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AppStateService**       | [app-state/](../../../src/app/core/services/app-state/)             | [app-state/](./app-state/README.md)             | Decoupled Signal Slice Registry (`APP_STATE_SLICE`, `state()`, `select()`, `selectSlice()`, `patchSlice()`, `patchState()`, `reset()`, `toQueryParams()`, cross-tab `storage` fan-out)                                                      |
| **AppUpdateService**      | [app-update/](../../../src/app/core/services/app-update/)           | [app-update/](./app-update/README.md)           | Adapter-based PWA Service Worker update checker (`APP_UPDATE_ADAPTER`, `SwUpdate` compatible) with `isStable` polling, activation, logging, and reload notifications                                                                        |
| **ColorModeService**      | [color-mode/](../../../src/app/core/services/color-mode/)           | [color-mode/](./color-mode/README.md)           | Light / dark / system theme preference, OS `prefers-color-scheme` sync, `data-color-mode` & `color-scheme`/`theme-color` meta sync, configurable `?color-mode=` cleanup & storage sync                                                      |
| **CookieConsentService**  | [cookie-consent/](../../../src/app/core/services/cookie-consent/)   | [cookie-consent/](./cookie-consent/README.md)   | Configurable cookie consent state (`accepted`/`declined`/`null`), `PREFERENCE_STORAGE` + cross-tab sync, and `isAnalyticsAllowed` signal for Firebase/gtag Consent Mode v2                                                                  |
| **AppErrorHandler**       | [error-handling/](../../../src/app/core/services/error-handling/)   | [error-handling/](./error-handling/README.md)   | Global Angular `ErrorHandler` (`provideAppErrorHandler()`) with `unwrapError()`, `errorToString()`, `LoggerService.fatal()`, and online `isChunkLoadError()` reload prompts                                                                 |
| **TextSizeService**       | [text-size/](../../../src/app/core/services/text-size/)             | [text-size/](./text-size/README.md)             | Small / default / large typography scale, `data-text-size` attribute, configurable case-insensitive `?text-size=` cleanup & storage sync                                                                                                    |
| **LanguageService**       | [language/](../../../src/app/core/services/language/)               | [language/](./language/README.md)               | Multi-strategy i18n routing (`prefix-except-default`/`prefix-always`/`query-param`/`none`), eager & lazy dictionaries (`provideTranslationLoader`), `translatePlural`, cached `Intl` formatters, RTL `Directionality`, `LocalizedRoutePipe` |
| **LoggerService**         | [logger/](../../../src/app/core/services/logger/)                   | [logger/](./logger/README.md)                   | Pluggable SSR-safe logging & analytics telemetry (`Console`, `Gtag`, `Firebase Analytics` providers), per-provider filtering, `trackEvent`, `trackPageView`, and signal ring buffers                                                        |
| **NotificationService**   | [notification/](../../../src/app/core/services/notification/)       | [notification/](./notification/README.md)       | SSR-safe `MatSnackBar` wrapper with localized `showKey()`, semantic kinds (`info`/`success`/`warn`/`error`), ARIA politeness defaults, and `lastNotification` signal                                                                        |
| **ScreenTrackingService** | [screen-tracking/](../../../src/app/core/services/screen-tracking/) | [screen-tracking/](./screen-tracking/README.md) | Automatic browser route page-view tracking (`NavigationEnd`) with `screen_name`/`screen_class` resolution, path deduplication, and custom user event helper via `LoggerService`                                                             |
| **ScrollSpyService**      | [scroll-spy/](../../../src/app/core/services/scroll-spy/)           | [scroll-spy/](./scroll-spy/README.md)           | Observes the main scroll container (auto-detected or configured), toggles document scroll & bottom CSS classes with hysteresis, overscroll guard, and rAF coalescing                                                                        |
| **SeoService**            | [seo/](../../../src/app/core/services/seo/)                         | [seo/](./seo/README.md)                         | Localized `<title>`, `<meta name="description">`, Open Graph, Twitter Cards, connected JSON-LD `@graph` (`Organization`, `WebSite`, `WebPage`, `BreadcrumbList`, `SearchAction`), `robots`, `rel="canonical"`/`prev`/`next`, and `hreflang` |

## Shared Utilities & Tokens Used by Core Services

- **Browser Tokens**: [src/app/core/tokens/browser-tokens.ts](../../../src/app/core/tokens/browser-tokens.ts) (`WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR`)
- **Debug Mode Token**: [src/app/core/tokens/debug-mode.token.ts](../../../src/app/core/tokens/debug-mode.token.ts) (`APP_DEBUG_MODE`, `DEBUG_MODE_CONFIG`, `provideDebugModeConfig`)
- **HTTP Interceptors**: [src/app/core/interceptors/http-error-logging.interceptor.ts](../../../src/app/core/interceptors/http-error-logging.interceptor.ts) (`httpErrorLoggingInterceptor`)
- **Preference Storage Token (Browser + SSR Cookie)**: [src/app/core/tokens/preference-storage.token.ts](../../../src/app/core/tokens/preference-storage.token.ts) (`PREFERENCE_STORAGE`, `PreferenceStorage`, `providePreferenceStorage`, `parseCookieHeader`, `serializePreferenceCookie`)
- **Site Config Token**: [src/app/core/tokens/site-config.token.ts](../../../src/app/core/tokens/site-config.token.ts) (`SITE_CONFIG`, `provideSiteConfig`, Zod schemas)
- **URL Query Param Helpers**: [src/app/core/utils/url-query-params.ts](../../../src/app/core/utils/url-query-params.ts) (`readQueryParamFromUrl`, `readQueryParamFromLocation`, `removeQueryParamFromUrl`)

## Per-Service Folder Structure

Every service folder under `docs/starter/services/<service-name>/` contains three standardized files:

```text
docs/starter/services/<service-name>/
├── README.md       # Requirements, architecture/implementation blueprint, SSR/SPA behavior, API & usage guide
├── test-spec.md    # Unit test specification (fixtures, Given/When/Then test matrix, edge cases)
└── ai-prompt.md    # Deterministic AI code-generation prompt to reproduce the service ~100% identically from scratch
```

## Code ↔ Docs Synchronization Policy (Mandatory)

> [!IMPORTANT]
> **Derived Projects (Upstream-First)**: Core services (`src/app/core/services/`) and their docs (`docs/starter/services/`) are starter-owned via `starter-sync.config.json`. Make modifications in `angular-starter` first, commit there, and sync downstream with `npm run sync:starter`.

Both human developers and AI agents **must** keep `src/app/core/services/<service-name>/` and `docs/starter/services/<service-name>/` synchronized in the same change/commit:

1. **Code-first change (manual or AI-assisted)**: Whenever any `.models.ts`, `.service.ts`, `.pipe.ts`, or `.spec.ts` file under `src/app/core/services/<service-name>/` is modified, update the corresponding `README.md`, `test-spec.md`, and `ai-prompt.md` under `docs/starter/services/<service-name>/`.
2. **Spec-first change**: Whenever a developer updates requirements or contracts in `docs/starter/services/<service-name>/`, update the implementation and unit tests under `src/app/core/services/<service-name>/` to match, then run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, `npm test`, and `npm run build`.
3. **New core service**: Create both `src/app/core/services/<service-name>/` and `docs/starter/services/<service-name>/` (all 3 files) and add a row to the Service Index table above.

## Regenerating a Service from Scratch with an AI Agent

To regenerate a service into a clean workspace or new Angular starter project:

1. Ensure the shared tokens (`browser-tokens.ts`, `site-config.token.ts`) and utility (`url-query-params.ts`) exist.
2. Provide the service's `ai-prompt.md` and `test-spec.md` to the AI agent.
3. Ask the agent to generate all files listed in `ai-prompt.md` and verify with `npm run lint && npm run prettier:check && npm test`.
