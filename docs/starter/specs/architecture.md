# Architecture Specification

## 1. Guiding Principle: White-Label Layer Separation

The codebase is divided into **Reusable Layers** (brand-agnostic, portable across projects) and **Project-Specific Layers** (replaced or customized per application).

```text
src/
├── app/
│   ├── config/              # [Project-Specific] Brand identity, nav, i18n defaults, Zod-validated config tokens
│   ├── core/                # [Reusable] Brand-agnostic infrastructure
│   │   ├── tokens/          # SSR-safe browser tokens (WINDOW, LOCAL_STORAGE, NAVIGATOR) & config tokens
│   │   ├── services/        # Single-responsibility services (each with co-located models & specs)
│   │   └── interceptors/    # Reusable HTTP / transfer-state / error interceptors
│   ├── layouts/             # [Reusable] Pluggable route-level master layouts
│   ├── shared/              # [Reusable] Pure UI components, directives, and pipes
│   ├── styles/              # [Reusable] SCSS design system (tokens, M3 theme, text scales, mixins, print)
│   └── pages/               # [Project-Specific] Routed feature/example pages (Home, About, Privacy, Terms, NotFound)
├── environments/            # [Project-Specific] Build-time environment values
└── server/
    └── middleware/          # [Reusable] Express SSR middleware (security headers, caching, redirects, SEO files)

docs/
├── project/                 # [Project-Specific] Product PRD, ADRs, team status/roadmap, session handoffs
└── starter/                 # [Reusable / Read-Only in Derived Projects] AGENTS.starter.md, specs, services, layouts, guides, templates
```

### Upstream-First Ownership (`starter-sync.config.json`)

- Every reusable layer (`src/app/core/`, `src/app/shared/`, `src/app/layouts/`, reusable `src/app/styles/` partials, `src/server/middleware/`, `docs/starter/`, starter `.agents/skills/*`, and starter `scripts/*`) is declared under `include` in `starter-sync.config.json`.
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

All project-specific settings are provided once at bootstrap in `app.config.ts` and validated at startup using **Zod**:

- **Identity & SEO**: optional `appId` (e.g., `'angular-starter.dagonmetric.dev'`, surfaced on `AboutPage` and wired with `environment.appVersion` into `LOGGER_CONFIG.defaultEventProperties` as `app_id` / `app_version`), `siteUrl` (sourced from `environment.siteUrl` — `http://localhost:4200` in dev, production origin in `environment.production.ts`, overridable via `SITE_URL` env var at build time via `scripts/build-app.mjs` or SSR runtime; synchronized with `robots.txt` and `sitemap.xml` via `npm run sync:seo-files`, `scripts/build-app.mjs`, and `src/server/middleware/seo-files.middleware.ts`), `storagePrefix`, `titleKey`, optional `titleSeparator` (defaults to `'|'` in `SeoService`), `descriptionKey`, `organizationNameKey`, optional `organizationType` (`'Organization'`, `'Person'`, `'EmploymentAgency'`, `'LocalBusiness'`, or any Schema.org subtype) / `organizationLogoPath` / `organizationSameAs`, optional `useDefaultOpenGraphFallback` / `ogImagePath` / `ogImageWidth` / `ogImageHeight` / `ogImageAltKey` / `twitterSite` / `contactEmail` / `contactTelephone` / `address` / `searchUrlTemplate`, and optional `allowSearchIndexing` (sourced from `environment.allowSearchIndexing` — `false` in dev, `true` in production, overridable via `ALLOW_SEARCH_INDEXING` env var at build time via `scripts/build-app.mjs` or SSR runtime to emit site-wide `noindex, nofollow` meta and `X-Robots-Tag` headers)
- **Storage**: `storagePrefix` (e.g., `app:` — used by `ColorModeService`, `TextSizeService`, `LanguageService` so keys never collide or hardcode a company name)
- **Layout & Consent**: `layout` (`useContentContainer`, `showMainNavIn`, `mainNavPosition`, `showMainNavIcons`, `logo`, `wordMarkLogo`, `topToolbar`, `secondaryToolbar`, `footer`) and `cookieConsent` (`enabled`, `showDecline`, `learnMorePath`, `position`, `useInverseColorMode`) — configures the single `StarterLayoutComponent` shell and analytics Consent Mode v2
- **Localization**: `defaultLanguage` (`'en'`), `supportedLanguages` (supporting ISO 639-1/2/3 codes, BCP-47 script/region subtags, optional `hreflang`, and `intlLocale`), multi-strategy routing via `provideLanguageConfig({ routingStrategy })` (`'prefix-except-default'` default, `'prefix-always'`, `'query-param'`, or `'none'`), and optional lazy dictionary loading via `provideTranslationLoader(...)`
- **Appearance, Theme & PWA**: `defaultColorMode` (`'system'`), `defaultTextSize` (`'default'`), `themeColors` (`{ light, dark, background }` — synced to `<meta name="theme-color">` and `public/appearance-init-<HASH>.js` via `npm run sync:appearance-init`), and optional `pwa` (`boolean`, default `false`) + `shortTitleKey` (synced to `public/manifest.webmanifest` and `src/index.html` via `npm run sync:pwa`)
- **Navigation & Footer**: Typed navigation items and footer metadata consumed by master layouts

## 5. Core Services Architecture (`src/app/core/services/`)

Each reusable core service lives in its own self-contained folder under `src/app/core/services/<service-name>/` with co-located models, implementation, and specs (`<service-name>.models.ts`, `<service-name>.service.ts`, `<service-name>.service.spec.ts`) and a matching 1-to-1 specification folder under `docs/starter/services/<service-name>/`.

- **Canonical Service Catalog (12 services) & Shared Tokens**: See [docs/starter/services/README.md](../services/README.md).
- **Canonical Master Layouts**: See [docs/starter/layouts/README.md](../layouts/README.md).

### Core Service Standards

- Use Angular v22+ `@Service` decorator for singleton services and `inject()` for dependency injection.
- Expose reactive state via read-only signals (`signal.asReadonly()` / `computed()`).
- Never access `window`, `document`, `localStorage`, or `navigator` directly; inject `WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR` from `src/app/core/tokens/browser-tokens.ts` and `DOCUMENT` from `@angular/core`.
- Guard browser-only DOM mutations and media query listeners with `isPlatformBrowser` or `afterNextRender`.
- Clean up event listeners via `DestroyRef` (`onDestroy`).

## 6. SSR & Server Architecture (`src/server/`)

- `src/server.ts` serves the Angular SSR application via Express 5 (including `GET /healthz`).
- Reusable Express middleware under `src/server/middleware/` handles security headers (with per-request CSP nonce and runtime `allowedHosts` / `X-Robots-Tag`), cache control, configurable redirects, and dynamic SEO files (`/robots.txt` & `/sitemap.xml`).
- Prerendered static routes and server 404 routes are configured in `src/app/app.routes.server.ts`.
- **Canonical Spec**: See [ssr-and-deployment.md](./ssr-and-deployment.md) for rendering mode presets, PWA setup, security headers, caching rules, and deployment targets.
