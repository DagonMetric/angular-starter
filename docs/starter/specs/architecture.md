# Architecture Specification

## 1. Guiding Principle: White-Label Layer Separation

The codebase is divided into **Reusable Layers** (brand-agnostic, portable across projects) and **Project-Specific Layers** (replaced or customized per application).

```text
src/
├── app/
│   ├── config/              # [Project-Specific] Brand identity, nav, project i18n overlays, Zod-validated config tokens
│   ├── core/                # [Reusable] Brand-agnostic infrastructure
│   │   ├── analytics/       # Starter-owned consent-gated GA4 gtag & Firebase Analytics adapters
│   │   ├── i18n/            # Starter-owned generic EN/MY base dictionaries (auto-synced via sync:starter)
│   │   ├── tokens/          # SSR-safe browser tokens (WINDOW, LOCAL_STORAGE, NAVIGATOR) & config tokens
│   │   ├── services/        # Single-responsibility services (each with co-located models & specs)
│   │   └── interceptors/    # Reusable HTTP / transfer-state / error interceptors
│   ├── layouts/             # [Reusable] Pluggable route-level master layouts
│   ├── shared/              # [Reusable] Pure UI components, directives, and pipes
│   ├── styles/              # [Reusable] SCSS design system (tokens, M3 theme, text scales, mixins, print)
│   └── pages/               # [Project-Specific] Routed feature/example pages (Home, About, Privacy, Terms, NotFound)
├── environments/            # [Project-Specific] Build-time environment values
└── server/
    ├── create-starter-server.ts # [Reusable] Starter-owned Express 5 + Angular SSR server factory & main runner
    └── middleware/          # [Reusable] Express SSR middleware (security headers, caching, compression, error handler, html-head, redirects, SEO files)

docs/
├── project/                 # [Project-Specific] Product PRD, ADRs, team status/roadmap, session handoffs
└── starter/                 # [Reusable / Read-Only in Derived Projects] AGENTS.starter.md, specs, services, components, layouts, guides, templates

scripts/
├── *.mjs                    # [Reusable / Read-Only in Derived Projects] Starter build, sync, and release CLIs
└── <project-slug>/          # [Project-Specific] Derived-project scripts & Node tests (unscoped package/folder name)
```

### Upstream-First Ownership (`starter-sync.config.json`)

- Every starter-owned reusable layer (`src/app/core/`, starter components under `src/app/shared/components/`, `src/app/layouts/starter-layout/`, reusable `src/app/styles/` partials, `src/server/create-starter-server.ts`, starter middleware under `src/server/middleware/`, `docs/starter/`, starter `.agents/skills/*`, and starter `scripts/*`) is declared under `include` in `starter-sync.config.json`.
- In derived projects, treat all starter-owned paths as **read-only**: apply fixes or enhancements in `angular-starter` first, commit there, and sync them downstream via `npm run sync:starter` (enforced offline by `npm run sync:starter -- --check` and `npm run verify:docs-sync`). See [starter-reuse-guide.md](../guides/starter-reuse-guide.md).

## 2. Dependency Rules

To keep reusable layers cleanly extractable, imports must strictly follow a one-way dependency graph:

```mermaid
flowchart TD
  pages["pages/ (Project-Specific)"] --> layouts["layouts/ (Reusable)"]
  pages --> shared["shared/ (Reusable)"]
  pages --> core["core/ (Reusable)"]
  pages --> config["config/ (Project-Specific)"]

  layouts --> shared
  layouts --> core

  shared --> core

  core --> tokens["core/tokens/ (Interfaces & InjectionTokens)"]
  config -. "provides values for" .-> tokens
```

### Hard Constraints

- `core/`, `shared/`, and `layouts/` **must never** import project-specific data files directly from `config/` or `pages/`. They consume configuration exclusively through `InjectionToken`s defined in `core/tokens/` (or co-located with the service).
- `core/` **must never** import from `layouts/`, `shared/`, or `pages/`.
- `shared/` **must never** import from `layouts/` or `pages/`.
- Every reusable service owns its own domain types and option interfaces (co-located inside that service's folder).

## 3. TypeScript Path Aliases

Configure clean path aliases in `tsconfig.json` so imports remain readable and easy to move across projects:

| Alias        | Target Path         |
| ------------ | ------------------- |
| `@config/*`  | `src/app/config/*`  |
| `@core/*`    | `src/app/core/*`    |
| `@layouts/*` | `src/app/layouts/*` |
| `@shared/*`  | `src/app/shared/*`  |

## 4. Configuration & White-Label DI (`src/app/config/`)

All project-specific settings are provided once at bootstrap in `app.config.ts` (with SSR runtime `SITE_URL` / `ALLOW_SEARCH_INDEXING` overrides via `provideServerSiteConfig()` in `app.config.server.ts`) and validated at startup by the canonical Zod schema in [src/app/core/tokens/site-config.token.ts](../../../src/app/core/tokens/site-config.token.ts) (configured with `config({ jitless: true })` and tree-shaken named imports for strict zero-`eval` CSP and lean browser bundles):

- **Identity, Environment & SEO**: `appId` (surfaced in `HomePage` Application Information and wired with `environment.appVersion` into `LOGGER_CONFIG.defaultEventProperties`), `siteUrl` (from `environment.siteUrl`, overridable via `SITE_URL`; see [site-url-guide.md](../guides/site-url-guide.md)), `allowSearchIndexing` (from `environment.allowSearchIndexing`, overridable via `ALLOW_SEARCH_INDEXING`; see [search-indexing-guide.md](../guides/search-indexing-guide.md)), and localized identity/Open Graph/JSON-LD metadata (`titleKey`, `titleSeparator`, `descriptionKey`, `organizationNameKey`, `organizationType`, `ogImage*`, `twitterSite`, `contact*`, `address`, `searchUrlTemplate`; see [SeoService](../services/seo/README.md)).
- **Storage**: `storagePrefix` (e.g., `app:` — namespaced across `ColorModeService`, `TextSizeService`, `LanguageService`, and `CookieConsentService` so keys never collide or hardcode a company name).
- **Layout, Navigation & Consent**: `layout` (`useContentContainer`, `logo`, `wordMarkLogo`, `topNavigation`, `topToolbar`, `secondaryToolbar`, `footer`) and `cookieConsent` (`enabled`, `showDecline`, `learnMorePath`, `position`, `useInverseColorMode`) — see [docs/starter/layouts/README.md](../layouts/README.md) and [CookieConsentService](../services/cookie-consent/README.md).
- **Localization & Site Terminology**: `defaultLanguage`, `supportedLanguages` (BCP-47 / ISO-639 + optional `hreflang` / `intlLocale`), `siteTerm` (`'website' | 'app'`, default `'website'`) + `siteTermLabel` (`{ websiteNameKey, appNameKey }`) powering the built-in `{{siteTerm}}` translation placeholder, multi-strategy routing via `provideLanguageConfig(...)`, and optional lazy dictionaries via `provideTranslationLoader(...)` — see [i18n.md](./i18n.md).
- **Appearance, Theme & PWA**: `defaultColorMode` (`'system'`), `defaultTextSize` (`'default'`), and optional `pwa` (`boolean`, default `false`) + `shortTitleKey` — light/dark theme colors are synced directly from `src/app/styles/_theme.scss` via `npm run sync:appearance-init` and `npm run sync:pwa` (see [ui-ux-design-system.md](./ui-ux-design-system.md) and [ssr-and-deployment.md](./ssr-and-deployment.md)).

## 5. Core Services Architecture (`src/app/core/services/`)

Each reusable core service lives in its own self-contained folder under `src/app/core/services/<service-name>/` with co-located models, implementation, and specs (`<service-name>.models.ts`, `<service-name>.service.ts`, `<service-name>.service.spec.ts`) and a matching 1-to-1 specification folder under `docs/starter/services/<service-name>/`.

- **Complete Starter Quick-Reference & `SITE_CONFIG` Catalog**: See [docs/starter/starter-catalog.md](../starter-catalog.md) (check here first before creating any new service, component, pipe, token, utility, or middleware).
- **Canonical Service Catalog (13 services) & Shared Tokens**: See [docs/starter/services/README.md](../services/README.md).
- **Canonical Starter Components (6 components)**: See [docs/starter/components/README.md](../components/README.md).
- **Canonical Master Layouts**: See [docs/starter/layouts/README.md](../layouts/README.md).

### Core Service Standards

- Use Angular v22+ `@Service` decorator for singleton services and `inject()` for dependency injection.
- Expose reactive state via read-only signals (`signal.asReadonly()` / `computed()`).
- Never access `window`, `document`, `localStorage`, or `navigator` directly; inject `WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR` from `src/app/core/tokens/browser-tokens.ts` and `DOCUMENT` from `@angular/core`.
- Guard browser-only DOM mutations and media query listeners with `isPlatformBrowser` or `afterNextRender`.
- Clean up event listeners via `DestroyRef` (`onDestroy`).

## 6. SSR & Server Architecture (`src/server/`)

- `src/server.ts` stays a thin (~25-line) project entrypoint invoking starter-owned `createStarterServer(...)` and `startStarterServerIfMain(...)` from `src/server/create-starter-server.ts` (including `GET /healthz`, `HEAD` handling, missing static-asset 404 short-circuit, and async Brotli/Gzip compression).
- Reusable Express middleware under `src/server/middleware/` handles security headers (with per-request CSP nonce, CORP, expanded `Permissions-Policy`, and runtime `allowedHosts` / `X-Robots-Tag`), cache control, zero-dependency Brotli/Gzip compression, production-safe 500 error handling, runtime `<head>` font preload & SEO tag hoisting (`html-head.middleware.ts`), configurable redirects (including trailing-slash, open-redirect protection, and optional `canonicalHost`), and memoized dynamic SEO files (`/robots.txt` & `/sitemap.xml`).
- Prerendered static routes and server 404 routes are configured in `src/app/app.routes.server.ts`.
- **Canonical Spec**: See [ssr-and-deployment.md](./ssr-and-deployment.md) for rendering mode presets, PWA setup, security headers, caching rules, and deployment targets.
