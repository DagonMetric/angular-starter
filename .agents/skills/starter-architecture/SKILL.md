---
name: starter-architecture
description: Portable guide for extending and rebranding this white-label Angular Material (M3) + Angular SSR starter template. Use when adding pages, reusable core services, master layouts, languages, or Express SSR middleware, or when rebranding a cloned template into a new project.
---

# White-Label Angular SSR Starter Architecture Skill

Follow these patterns whenever extending this repository or any project cloned from it.

## Layer Boundaries & Upstream-First Ownership (Never Violate)

- `src/app/core/`, starter components under `src/app/shared/components/`, `src/app/layouts/starter-layout/`, `src/app/styles/` (foundation partials), `src/server/create-starter-server.ts`, `src/server/middleware/`, and `docs/starter/` are **100% reusable, brand-agnostic, and starter-owned** (tracked under `include` in `starter-sync.config.json`).
- **In a derived project**:
  - **Check `docs/starter/starter-catalog.md` first (Zero Duplicates)**: Before creating any new service, component, pipe, directive, DI token, utility, interceptor, layout feature, SCSS mixin, generic i18n key, or Express middleware, verify it does not already exist in `angular-starter` (`docs/starter/starter-catalog.md`). Reuse existing starter APIs and config options instead of duplicating them.
  - **Read-only starter layer & upstream-first for ALL reusable work**: Treat all paths listed under `include` in `starter-sync.config.json` as **read-only**. Never edit, fork, or clone starter-owned code locally. Both (a) bug fixes / new reusable features on existing starter code AND (b) brand-new **non-project-specific / common reusable** services, components, pipes, directives, utilities, tokens, layout features, SCSS mixins, or SSR middleware MUST be implemented in **`angular-starter` upstream first**, committed there (with tests, synced `docs/starter/`, and `starter-sync.config.json` registration), and pulled via `npm run sync:starter` (verified with `npm run sync:starter -- --check`).
  - **Local derived-project code is strictly project-specific**: Place only product-specific / domain-specific services, models, components, pipes/directives, custom layouts, and custom scripts in project-owned paths (e.g., `src/app/features/<domain>/`, `src/app/services/`, `src/app/pages/`, `src/app/layouts/<custom-layout>/`, `src/app/shared/components/<custom>/`, `src/app/shared/pipes/`, `scripts/<project-slug>/`) outside starter-owned paths so `npm run sync:starter` never flags them as drift.
  - Customize `hybridReview` files (`package.json`, `angular.json`, `.github/`, `firebase.json`, `apphosting.yaml`, `src/server.ts`, `src/app/app.{config,routes*}.ts`, `src/app/config/`, `_theme.scss`, `_typography.scss`) locally **only for project-specific configuration** — never use `hybridReview` files or `scripts/<project-slug>/` to add wrapper middleware, header overrides, or brand-agnostic SEO/SSR/CSP/caching/performance/a11y workarounds for starter-owned layers (stop and implement those in `angular-starter` upstream first); upstream changes to `hybridReview` files are reported on sync for manual review.
- Never import from `@config/*` or `src/app/pages/*` inside `core/`, `shared/`, or `layouts/`. Read configuration exclusively via `InjectionToken`s (`APP_CORE_CONFIG`, `TRANSLATION_DICTIONARIES`, etc.).
- Never hardcode brand names, domains, logos, contact emails, or `localStorage` prefixes inside reusable layers.

## Recipe 1: Add a New Localized Page

1. Create `src/app/pages/<name>/<name>.page.{ts,html,scss}`:
   - Class name must end with `Page`; selector `app-<name>-page`.
   - Call `SeoService.updatePageMeta({ titleKey, descriptionKey, path: '/<name>' })` (or literal `title`/`description` for dynamic content) inside an `effect()` that reads `languageService.language()`.
   - Maintain a single `<h1>` and logical heading hierarchy (`h1` -> `h2` -> `h3`).
   - Keep initial render **SSR-first, zero-flicker, and zero-CLS**: render deterministic server/client content (e.g., explicit `UTC` timestamps instead of post-hydration local-time swaps), lock layout geometry (`NgOptimizedImage` dimensions, `table-layout: fixed` with explicit column widths on tables, `minmax(min(..., 100%), 1fr)` on CSS grids for 320px large-text reflow), and use `@defer (on idle; hydrate on viewport)` for heavy below-the-fold interactive UI.
2. Add project-specific translation keys in `src/app/config/i18n/` (which spreads `STARTER_<LANG>_TRANSLATIONS` from `@core/i18n/<lang>`) or co-located `*.i18n.ts` — never duplicate generic starter keys or edit `src/app/core/i18n/` directly in a derived project (use the built-in `{{siteTerm}}` placeholder instead of hardcoding `"website"`/`"app"` when copy refers to the site/app itself; follow the English → Myanmar translation glossary in `docs/starter/specs/i18n.md`).
3. Register the lazy-loaded route in `localizedPageRoutes` inside `src/app/app.routes.ts`.
4. Register all localized static paths (`'<name>'` and `'<lang>/<name>'` for each non-default locale) in both `src/app/app.routes.server.ts` and `src/app/app.routes.server.static.ts` with `RenderMode.Prerender`, add indexable routes to `public/sitemap.xml`, and run `npm run sync:seo-files` to sync `<lastmod>` and verify route coverage.
5. If the page belongs in navigation, add a `SiteNavItem` in `src/app/config/app-core.config.ts`.
6. If the page uses any new Material Symbols icon (`<mat-icon>`), run `npm run sync:icons-font` so the self-hosted subsetted icon font stays in sync.

## Recipe 2: Add or Modify a Service or Shared Component

- **Check [`docs/starter/starter-catalog.md`](../../../docs/starter/starter-catalog.md) first**: Never create a duplicate of an existing starter service, pipe, component, token, utility, or middleware.
- **Strictly project-specific / domain services & components (derived projects)**: Place them under a project-owned folder (e.g., `src/app/features/<domain>/`, `src/app/services/`, `src/app/shared/components/<custom>/`) rather than starter-owned `src/app/core/services/` or starter component folders.
- **New non-project-specific / common reusable services or components — OR modifications/features on existing starter code**: **Always implement in `angular-starter` upstream first** (never locally in a derived project), then sync downstream with `npm run sync:starter`:
  1. Create a dedicated folder `src/app/core/services/<service-name>/` containing:
     - `<service-name>.models.ts` (all domain types, type guards, and optional `InjectionToken` / provider helper)
     - `<service-name>.service.ts` (decorated with `@Service()`, using `inject()` at top of class, exposing read-only signals)
     - `<service-name>.service.spec.ts` (self-contained unit tests with mock config fixtures — never import from `@config/*`)
  2. Keep it SSR-safe: inject `WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR` from `@core/tokens/browser-tokens` and `DOCUMENT` from `@angular/core`; guard browser listeners with `isPlatformBrowser` and clean up with `DestroyRef`.
  3. Namespace any storage keys with `${appCoreConfig.storagePrefix}<key>`.
  4. **Keep `docs/starter/` in sync**: Create or update `docs/starter/services/<service-name>/` (`README.md`, `test-spec.md`, `ai-prompt.md`), the index table in `docs/starter/services/README.md`, and `docs/starter/starter-catalog.md` (plus `starter-sync.config.json` `include` when adding a new starter shared component folder). If the service owns a global app preference slice, also expose it via `AppStateService` (`src/app/core/services/app-state/`) and update `docs/starter/services/app-state/`.

## Recipe 3: Configure the Master Layout Topbar, Secondary Toolbar & Footer

1. Edit `layout` (`useContentContainer`, `logo`, `wordMarkLogo`), `layout.topNavigation` (`showNavIn`, `showNavIcons`, `textColorMode`, `navLinks`), `layout.topToolbar` (`brandPosition`, `navPosition`, `sticky`, `useWordMarkLogo`, `useCompactLogoOnMobile`, `logoColorMode`, `showTitle`, `titleMobileMode`, picker visibility toggles, `showMoreMenu`), `layout.secondaryToolbar` (`navPosition`, `sticky`), and `layout.footer` (`showFooter`, `showDivider`, `showLogo`, `useWordMarkLogo`, `logoColorMode`, `textColorMode`, `showCopyright`, `showLanguagePicker`, `links`) in `src/app/config/app-core.config.ts`.
2. In the upstream starter repo, update `docs/starter/layouts/README.md` whenever extending `StarterLayoutComponent`, `TopNavigationConfig`, `TopToolbarConfig`, `SecondaryToolbarConfig`, or `SiteFooterConfig`, and keep documented starter component specs under `docs/starter/components/<name>/{README,test-spec,ai-prompt}.md` synchronized.

## Recipe 4: Add or Remove a Language Locale

1. Update `APP_CORE_CONFIG_VALUE.supportedLanguages` in `src/app/config/app-core.config.ts` (single-language projects automatically hide the language picker and suppress `hreflang` alternates).
2. Add/remove `src/app/config/i18n/<code>.ts` (spreading `STARTER_<LANG>_TRANSLATIONS` from `@core/i18n/<code>` when available, or adding a new starter base dictionary upstream in `angular-starter` first) and export it in `src/app/config/i18n/index.ts` (or use `provideTranslationLoader` for lazy code-split dictionaries).
3. For prefix-based routing (`prefix-except-default` or `prefix-always`), add/update the prefixed parent route `{ path: '<code>', component: StarterLayoutComponent, children: localizedPageRoutes }` before the unprefixed `''` route in `src/app/app.routes.ts`.
4. Sync prerender entries for `'<code>'` and `'<code>/<subpage>'` in both `src/app/app.routes.server.ts` and `src/app/app.routes.server.static.ts`, and update `public/sitemap.xml` alternates.

## Recipe 5: Choose Rendering Mode, Environment Overrides & PWA

- **Hybrid SSR (default)**: `npm run build` (`src/app/app.routes.server.ts`, `outputMode: "server"`).
- **Full SSR**: `npm run build:ssr` (`src/app/app.routes.server.ssr.ts`, `outputMode: "server"`).
- **Prerendered (SSG)**: `npm run build:static` (`src/app/app.routes.server.static.ts`, `outputMode: "static"`; `postbuild:static` automatically runs `npm run sync:static-404` and `npm run sync:firebase-csp`).
- **Pure SPA (CSR)**: `npm run build:spa` (`src/app/app.routes.server.spa.ts`, `outputMode: "static"`; `postbuild:spa` runs `npm run sync:firebase-csp`).
- **Domain, Allowed Hosts & Search Indexing**:
  - Set production `siteUrl` in `src/environments/environment.production.ts` (matching `angular.json` `security.allowedHosts`) and keep `public/robots.txt` + `public/sitemap.xml` (`<lastmod>` + route coverage) synced via `npm run sync:seo-files` (auto-run on `prebuild*`).
  - Override per-environment at build/runtime with `SITE_URL`, `NG_ALLOWED_HOSTS`, and `ALLOW_SEARCH_INDEXING` (runtime `SITE_URL` and `ALLOW_SEARCH_INDEXING` flow into SSR `APP_CORE_CONFIG` via `REQUEST_CONTEXT` + `provideServerAppCoreConfig()`; see `docs/starter/guides/site-url-guide.md` and `docs/starter/guides/search-indexing-guide.md`).
- **Appearance, Font Preload, CSP & PWA Sync**:
  - Theme surface/background colors (`src/app/styles/_theme.scss`) and inline anti-FOUC `<script nonce="__CSP_NONCE__">` in `src/index.html` sync automatically via `npm run sync:appearance-init`; `scripts/build-app.mjs` (build time) and `src/server/middleware/html-head.middleware.ts` (SSR runtime) inject locale-aware critical-font `<link rel="preload" as="font">` links and hoist SEO/JSON-LD tags before inlined `<style>` tags; and `postbuild:static` runs `npm run sync:static-404` + `npm run sync:firebase-csp` to sync `/404.html`, inline script SHA-256 hashes, and analytics CSP origins into `firebase.json`.
  - `APP_CORE_CONFIG.pwa` (`true | false`) + `npm run sync:pwa` manages `public/manifest.webmanifest` and `<head>` PWA tags in `src/index.html`; for offline caching, add `@angular/pwa` and guard `SwUpdate` calls with `isPlatformBrowser`.

## Recipe 6: Rebrand, Sync & Release a Derived Project

See `docs/starter/guides/starter-reuse-guide.md` and `docs/starter/guides/release-guide.md` for full checklists:

1. Run `npm run init:project` to rebrand package metadata, site title/description, domain, `appId`, `siteTerm` (`--site-term website|app`), storage prefix, optional primary/tertiary theme colors (`--primary-color`, `--tertiary-color`), clean `README.md`, and reset `docs/project/` templates + `starter-sync.lock.json` (and reset `gtagMeasurementId` to `null`).
2. Customize `src/app/config/app-core.config.ts`, theme palettes (`npm run theme:color`), `public/`, and `media-files/`.
3. Keep project-specific docs under `docs/project/`, project-specific scripts under `scripts/<project-slug>/` (unscoped package name or project folder name), and custom AI skills under `.agents/skills/<project-prefix>-*/SKILL.md`.
4. Pull upstream starter improvements via `npm run sync:starter` and review any reported `hybridReview` diffs.
5. Cut versioned releases via `npm run release:patch` / `release:minor` / `release:major` (with optional `--notes` / `--notes-file`), and opt in to Firebase CI/CD deploys with repository Actions variables (`DEPLOY_FIREBASE_HOSTING`, `FIREBASE_HOSTING_BUILD_MODE`, `DEPLOY_FIREBASE_APP_HOSTING`).
