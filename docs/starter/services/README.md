# Core Services Documentation (`docs/starter/services/`)

This directory contains the **single source of truth** documentation, architecture blueprints, unit test specifications, and deterministic AI code-generation prompts for every reusable core service under `src/app/core/services/`.

## Service Index

| Service                   | Source Folder                                                       | Docs Folder                                     | Purpose                                                                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AppStateService**       | [app-state/](../../../src/app/core/services/app-state/)             | [app-state/](./app-state/README.md)             | Decoupled Signal Slice Registry (`APP_STATE_SLICE`, `state()`, `select()`, `selectSlice()`, `patchSlice()`, `patchState()`, `reset()`, `toQueryParams()`, cross-tab `storage` fan-out)                                                      |
| **AppUpdateService**      | [app-update/](../../../src/app/core/services/app-update/)           | [app-update/](./app-update/README.md)           | Adapter-based PWA Service Worker update checker (`APP_UPDATE_ADAPTER`, `SwUpdate` compatible) with `isStable` polling, activation, logging, and reload notifications                                                                        |
| **ColorModeService**      | [color-mode/](../../../src/app/core/services/color-mode/)           | [color-mode/](./color-mode/README.md)           | Light / dark / system theme preference, OS `prefers-color-scheme` sync, `data-color-mode` & `color-scheme`/`theme-color` meta sync, configurable `?color-mode=` cleanup & storage sync                                                      |
| **CookieConsentService**  | [cookie-consent/](../../../src/app/core/services/cookie-consent/)   | [cookie-consent/](./cookie-consent/README.md)   | Configurable cookie consent state (`accepted`/`declined`/`null`), `PREFERENCE_STORAGE` + cross-tab sync, and `isAnalyticsAllowed` signal for Firebase/gtag Consent Mode v2                                                                  |
| **AppErrorHandler**       | [error-handling/](../../../src/app/core/services/error-handling/)   | [error-handling/](./error-handling/README.md)   | Global Angular `ErrorHandler` (`provideAppErrorHandler()`) with `unwrapError()`, `errorToString()`, `LoggerService.fatal()`, and reachability-aware `isChunkLoadError()` update vs. connection-error notifications                          |
| **TextSizeService**       | [text-size/](../../../src/app/core/services/text-size/)             | [text-size/](./text-size/README.md)             | Small / default / large typography scale, `data-text-size` attribute, configurable case-insensitive `?text-size=` cleanup & storage sync                                                                                                    |
| **LanguageService**       | [language/](../../../src/app/core/services/language/)               | [language/](./language/README.md)               | Multi-strategy i18n routing (`prefix-except-default`/`prefix-always`/`query-param`/`none`), eager & lazy dictionaries (`provideTranslationLoader`), `translatePlural`, cached `Intl` formatters, RTL `Directionality`, `LocalizedRoutePipe` |
| **LoggerService**         | [logger/](../../../src/app/core/services/logger/)                   | [logger/](./logger/README.md)                   | Pluggable SSR-safe logging & analytics telemetry (`Console`, `Gtag`, `Firebase Analytics` providers), per-provider filtering, `trackEvent`, `trackPageView`, and signal ring buffers                                                        |
| **NotificationService**   | [notification/](../../../src/app/core/services/notification/)       | [notification/](./notification/README.md)       | SSR-safe `MatSnackBar` wrapper with localized `showKey()`, semantic kinds (`info`/`success`/`warn`/`error`), ARIA politeness defaults, and `lastNotification` signal                                                                        |
| **RouteAnnouncerService** | [route-announcer/](../../../src/app/core/services/route-announcer/) | [route-announcer/](./route-announcer/README.md) | SSR-safe WCAG 2.2 AA screen reader route announcer using Angular CDK `LiveAnnouncer`, `Router` `NavigationEnd`, and post-SEO `Title` announcement with query/initial-load deduplication                                                     |
| **ScreenTrackingService** | [screen-tracking/](../../../src/app/core/services/screen-tracking/) | [screen-tracking/](./screen-tracking/README.md) | Automatic browser route page-view tracking (`NavigationEnd`) with `screen_name`/`screen_class` resolution, path deduplication, and custom user event helper via `LoggerService`                                                             |
| **ScrollSpyService**      | [scroll-spy/](../../../src/app/core/services/scroll-spy/)           | [scroll-spy/](./scroll-spy/README.md)           | Observes the main scroll container (auto-detected or configured), toggles document scroll & bottom CSS classes with hysteresis, overscroll guard, and rAF coalescing                                                                        |
| **SeoService**            | [seo/](../../../src/app/core/services/seo/)                         | [seo/](./seo/README.md)                         | Localized `<title>`, `<meta name="description">`, Open Graph, Twitter Cards, connected JSON-LD `@graph` (`Organization`, `WebSite`, `WebPage`, `BreadcrumbList`, `SearchAction`), `robots`, `rel="canonical"`/`prev`/`next`, and `hreflang` |

## Shared Utilities & Tokens Used by Core Services

- **Browser Tokens**: [src/app/core/tokens/browser-tokens.ts](../../../src/app/core/tokens/browser-tokens.ts) (`WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR`)
- **Debug Mode Token**: [src/app/core/tokens/debug-mode.token.ts](../../../src/app/core/tokens/debug-mode.token.ts) (`APP_DEBUG_MODE`, `DEBUG_MODE_CONFIG`, `provideDebugModeConfig`)
- **HTTP Interceptors**: [src/app/core/interceptors/http-error-logging.interceptor.ts](../../../src/app/core/interceptors/http-error-logging.interceptor.ts) (`httpErrorLoggingInterceptor`)
- **Preference Storage Token (Browser + SSR Cookie)**: [src/app/core/tokens/preference-storage.token.ts](../../../src/app/core/tokens/preference-storage.token.ts) (`PREFERENCE_STORAGE`, `PreferenceStorage`, `providePreferenceStorage`, `parseCookieHeader`, `serializePreferenceCookie`)
- **Site Config Token & SSR Validation Schema**: [src/app/core/tokens/app-core-config.token.ts](../../../src/app/core/tokens/app-core-config.token.ts) (`APP_CORE_CONFIG`, `provideAppCoreConfig`, `provideServerAppCoreConfig`, `ServerAppCoreConfigContext`) and [src/app/core/tokens/app-core-config.schema.ts](../../../src/app/core/tokens/app-core-config.schema.ts) (`getAppCoreConfigSchema`, `validateAppCoreConfig`, lazy SSR-only Zod validation so `zod` tree-shakes out of browser `main.js`)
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

Keep `src/app/core/services/<service-name>/`, `docs/starter/services/<service-name>/{README,test-spec,ai-prompt}.md`, and the Service Index table above synchronized in the same change/commit per [AGENTS.starter.md](../AGENTS.starter.md) and [.agents/skills/doc-code-sync/SKILL.md](../../../.agents/skills/doc-code-sync/SKILL.md) (enforced by `npm run verify:docs-sync`).

## Regenerating a Service from Scratch with an AI Agent

To regenerate a service into a clean workspace or new Angular starter project:

1. Ensure the shared utilities and tokens listed above exist (`browser-tokens.ts`, `debug-mode.token.ts`, `preference-storage.token.ts`, `app-core-config.token.ts`, and `url-query-params.ts`).
2. Provide the service's `ai-prompt.md` and `test-spec.md` to the AI agent.
3. Ask the agent to generate all files listed in `ai-prompt.md` and verify with `npm run lint && npm run prettier:check && npm test`.
