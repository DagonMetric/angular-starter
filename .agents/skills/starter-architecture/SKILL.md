---
name: starter-architecture
description: Portable guide for extending and rebranding this white-label Angular Material (M3) + Angular SSR starter template. Use when adding pages, reusable core services, master layouts, languages, or Express SSR middleware, or when rebranding a cloned template into a new project.
---

# White-Label Angular SSR Starter Architecture Skill

Follow these patterns whenever extending this repository or any project cloned from it.

## Layer Boundaries & Upstream-First Ownership (Never Violate)

- `src/app/core/`, `src/app/shared/`, `src/app/layouts/`, `src/app/styles/` (foundation partials), `src/server/middleware/`, and `docs/starter/` are **100% reusable, brand-agnostic, and starter-owned** (tracked in `starter-sync.config.json`).
- **In a derived project**: Treat all paths listed under `include` in `starter-sync.config.json` as **read-only**. Never edit them directly in the derived project; apply fixes in `angular-starter` first, commit there, and pull updates via `npm run sync:starter` (verified with `npm run sync:starter -- --check`).
- Never import from `@config/*` or `src/app/pages/*` inside `core/`, `shared/`, or `layouts/`. Read configuration exclusively via `InjectionToken`s (`SITE_CONFIG`, `TRANSLATION_DICTIONARIES`, etc.).
- Never hardcode brand names, domains, logos, contact emails, or `localStorage` prefixes inside reusable layers.

## Recipe 1: Add a New Localized Page

1. Create `src/app/pages/<name>/<name>.page.{ts,html,scss}`:
   - Class name must end with `Page`; selector `app-<name>-page`.
   - Use `SeoService.updatePageMeta({ titleKey, descriptionKey, path: '/<name>' })` inside an `effect()` that reads `languageService.language()`.
   - Maintain a single `<h1>` and logical heading hierarchy (`h1` -> `h2` -> `h3`).
   - Keep initial render **SSR-first, zero-flicker, and zero-CLS**: render deterministic server/client content (e.g., explicit `UTC` timestamps instead of post-hydration local-time swaps) and lock layout geometry (`NgOptimizedImage` dimensions, `table-layout: fixed` with explicit column widths on tables).
2. Add translation keys in every dictionary under `src/app/config/i18n/` (`en.ts`, `my.ts`, etc.).
3. Register the lazy-loaded route in `localizedPageRoutes` inside `src/app/app.routes.ts`.
4. Register all localized static paths (`'<name>'`, `'my/<name>'`, etc.) in `src/app/app.routes.server.ts` with `RenderMode.Prerender`.
5. If the page belongs in navigation, add a `SiteNavItem` in `src/app/config/site.config.ts`.

## Recipe 2: Add or Modify a Reusable Core Service

1. Create a dedicated folder `src/app/core/services/<service-name>/` containing:
   - `<service-name>.models.ts` (all domain types, type guards, and optional `InjectionToken` / provider helper)
   - `<service-name>.service.ts` (decorated with `@Service()`, using `inject()` at top of class, exposing read-only signals)
   - `<service-name>.service.spec.ts` (self-contained unit tests with mock config fixtures — never import from `@config/*`)
2. Keep it SSR-safe: inject `WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR` from `@core/tokens/browser-tokens` and `DOCUMENT` from `@angular/core`; guard browser listeners with `isPlatformBrowser` and clean up with `DestroyRef`.
3. Namespace any storage keys with `${siteConfig.storagePrefix}<key>`.
4. **Keep `docs/starter/services/` in sync**: Create or update `docs/starter/services/<service-name>/` (`README.md`, `test-spec.md`, `ai-prompt.md`) and the index table in `docs/starter/services/README.md` whenever a core service is added or modified. If the service owns a global app preference slice, also expose it via `AppStateService` (`src/app/core/services/app-state/`) and update `docs/starter/services/app-state/`.

## Recipe 3: Configure the Master Layout Topbar, Secondary Toolbar & Footer

1. Edit `layout` (`useContentContainer`, `showMainNavIn`, `mainNavPosition`, `showMainNavIcons`, `logo`, `wordMarkLogo`), `layout.topToolbar` (`brandPosition`, `showLogo`, `useWordMarkLogo`, `useCompactLogoOnMobile`, `showTitle`, `titleMobileMode`, picker visibility toggles, `showMoreMenu`), `layout.secondaryToolbar` (`sticky`), and `layout.footer` (`showFooter`, `showLogo`, `useWordMarkLogo`, `logoColorMode`, `showCopyright`, `showCookieSettingsLink`, `showAppVersion`, `linksPosition`, `links`) in `src/app/config/site.config.ts`.
2. Update `docs/starter/master-layouts/README.md` if you extend `MasterLayoutComponent`, `TopToolbarConfig`, `SecondaryToolbarConfig`, or `SiteFooterConfig`.

## Recipe 4: Add a New Language Locale

1. Add the new `SiteLanguageOption` to `SITE_CONFIG_VALUE.supportedLanguages` in `src/app/config/site.config.ts`.
2. Add `src/app/config/i18n/<code>.ts` and export it in `src/app/config/i18n/index.ts`.
3. Add a prefixed parent route `{ path: '<code>', component: MasterLayoutComponent, children: localizedPageRoutes }` before the unprefixed `''` route in `src/app/app.routes.ts`.
4. Add prerender entries for `'<code>'` and `'<code>/<subpage>'` in `src/app/app.routes.server.ts`.

## Recipe 5: Choose Rendering Mode & Enable PWA

- **Hybrid SSR (default)**: `npm run build` (`src/app/app.routes.server.ts`, `outputMode: "server"`).
- **Full SSR**: `npm run build:ssr` (`src/app/app.routes.server.ssr.ts`, `outputMode: "server"`).
- **Prerendered (SSG)**: `npm run build:static` (`src/app/app.routes.server.static.ts`, `outputMode: "static"`).
- **Pure SPA (CSR)**: `npm run build:spa` (`src/app/app.routes.server.spa.ts`, `outputMode: "static"`).
- **PWA**: Controlled by `SITE_CONFIG.pwa` (`true | false`) and `npm run sync:pwa` (syncs `public/manifest.webmanifest` `name`/`short_name`/`description`/`theme_color`/`background_color` and managed PWA tags in `src/index.html`, or removes them when `pwa: false`); to add offline caching, run `ng add @angular/pwa` and guard any `SwUpdate` code with `isPlatformBrowser`.

## Recipe 6: Rebrand & Sync a Derived Project

See `docs/starter/guides/starter-reuse-guide.md` for the full checklist: run `npm run init:project`, configure `src/app/config/site.config.ts` (including `layout.topToolbar` and `storagePrefix`), update the palette in `src/app/styles/_theme.scss`, swap assets in `public/` and `media-files/`, keep project-specific docs under `docs/project/` and custom skills under `.agents/skills/<project-prefix>-*/SKILL.md`, and pull upstream starter updates via `npm run sync:starter`.
