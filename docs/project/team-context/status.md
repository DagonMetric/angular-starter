# Project Status (`status.md`)

> **Last Updated**: 2027-01-02
> **Current Version / Baseline**: `v2.1.2` (`angular-starter` white-label Angular v22.3 SSR starter)
> **Rule for AI Agents & Developers**: Read this file at the start of every session before making changes, and update it before opening a PR or ending a multi-step task.

## 1. Active / In-Progress Work

Track work currently underway so parallel developers and AI agents do not collide or build on stale assumptions.

| Task / Feature                                                                | Owner / Agent | Branch | Status | Notes / Dependencies |
| ----------------------------------------------------------------------------- | ------------- | ------ | ------ | -------------------- |
| _(None currently active — add your task here when starting a feature branch)_ | —             | —      | —      | —                    |

## 2. Recently Completed

> Historical `v0.x` release entries are archived in Git history and GitHub Releases (`git log` / `npm run release:notes`).

- **Upstream Bundle, Brotli, Trusted Types, Preload, SEO & Routing Optimizations**:
  - **Zero-Zod Browser Bundle**: Split lazy Zod validation into `src/app/core/tokens/app-core-config.schema.ts` (`getAppCoreConfigSchema`, `validateAppCoreConfig`) and kept `provideAppCoreConfig()` Zod-free while `provideServerAppCoreConfig()` continues strict SSR validation, tree-shaking ~90 kB of Zod out of browser `main-*.js`.
  - **Brotli Quality + Text Mode & Static Pre-Compression**: Tuned `compression.middleware.ts` to Brotli quality 5 (`DEFAULT_BROTLI_QUALITY = 5`) with `BROTLI_MODE_TEXT` and `BROTLI_PARAM_SIZE_HINT`; added `precompressStaticAssets()` in `scripts/build-app.mjs` to emit `.br` (q11) / `.gz` (level 9) sidecars for SSR builds and path-traversal-guarded precompressed serving in `create-starter-server.ts`.
  - **Default Trusted Types & Error Robots Header**: Enabled production Trusted Types enforcement by default (`trustedTypes = !isDev`) in `security-headers.middleware.ts`, added `trusted-types` + `require-trusted-types-for 'script'` to `firebase.json` and `scripts/sync-firebase-csp.mjs` (`DEFAULT_TRUSTED_TYPES_POLICIES`), and added `X-Robots-Tag: noindex, nofollow` in `error-handler.middleware.ts`.
  - **Preloads, Localized SearchAction, Layout Route Data & Configurable Icons**: Extended `html-head.middleware.ts` and `scripts/build-app.mjs` to preload heading `600-normal` (or variable) fonts plus the lazy Myanmar i18n chunk (`<link rel="modulepreload">`); localized relative `WebSite.potentialAction.SearchAction` URL templates in `SeoService`; updated `LocalizedRouteReuseStrategy` to re-run differing child `resolve` maps across locale switches while keeping parent shells reused; added `showNavIn` and `hideSecondaryToolbar` to `StarterLayoutRouteData`; and moved extra Material icon lists out of starter-owned `scripts/sync-material-icons.mjs` into optional project `scripts/material-icons.extra.json` / `--extra`.
- **Deep Full-Stack SEO, SSR, CSP, Performance, A11y, Styles & Docs Audit Hardening**:
  - **SSR, Security & Caching**: Closed backslash open-redirect and HTTP protocol-downgrade vectors in `redirects.middleware.ts`; fixed `ERR_HTTP_HEADERS_SENT` on `flushHeaders()`, SSE `text/event-stream` buffering, and `206` / `Content-Range` corruption in `compression.middleware.ts`; scoped `applyCspNonceToHtml()` strictly to `nonce` / `ngCspNonce` attributes; honored `securityHeaders.reportOnly`, preserved multi-`Set-Cookie` and merged `Vary` headers, fixed `?lang=my` font preload detection, and added a missing static-asset/probe `404` short-circuit before Angular SSR in `create-starter-server.ts`; added lazy memoization and `max-age=3600, stale-while-revalidate=86400` caching to `seo-files.middleware.ts` and `firebase.json`; added `rel="prev|next"` hoisting, removed the font-dependent SEO hoisting bailout, and stripped unused `__CSP_NONCE__` attributes in static/SPA builds (`scripts/build-app.mjs`, `html-head.middleware.ts`, `postbuild:spa`).
  - **Analytics Consent & Bundle Performance**: Switched `app-core-config.token.ts` to tree-shaken named Zod imports (eliminating ~362 kB of unused Zod locale packs from `main.js`); dynamically imported `NotificationService` inside `AppErrorHandler.handleChunkLoadError()` (keeping `@angular/material/snack-bar` out of `main.js`); removed unused `700` font weights from `_fonts.scss`; and fixed Google Consent Mode v2 returning-visitor/revocation defaults plus synchronous `accept_cookies` ordering in `gtag.adapter.ts` & `firebase-analytics.adapter.ts`.
  - **Accessibility (WCAG 2.2 AA) & Styles**: Fixed `.skip-link` focus outline contrast and `:focus` visibility (`_base.scss`), `.cookie-consent--inverse` focus ring (`--mat-sys-inverse-primary`) & `60%` decline border + `<section>` landmark & mobile reflow (`CookieConsentComponent`), unselected toggle border contrast (`--mat-sys-outline` in `SettingsDialogComponent`), `forced-color-adjust: none` in `RouteLoadingBarComponent`, zoneless 50ms announcement delay in `RouteAnnouncerService`, dynamic `--app-scroll-margin-top` TOC `rootMargin` & keyboard focus transfer in `HomePage`, `[attr.lang]` + `forced-colors` active links in `HomePlaygroundComponent`; unified Material M3 typography on `var(--app-font-family)` (`_theme.scss`, `_tokens.scss`, `_typography.scss`) fixing Myanmar Material fonts and shrinking `styles.css`; replaced duplicated dark-mode overlay CSS with `light-dark(...)` (`_base.scss`) and fixed CSR dark monochrome logo flash (`starter-layout.component.scss`); and improved print table/widow/orphan rules (`_print.scss`).
  - **Docs & Verifier Hardening**: Fixed 8 stale/wrong API entries in `docs/starter/starter-catalog.md`, reconciled all starter specs/guides/skills/README/PRD against `create-starter-server.ts`, `core/analytics/`, `html-head.middleware.ts`, and `sync-static-404.mjs`, pruned `status.md`, and upgraded `scripts/verify-docs-sync.mjs` to validate `starter-catalog.md` APIs, all 6 starter components, `scripts/`/`.github/`/`.agents/` paths, `ssr`/`static` server routes, and `starter-sync.config.json` `hybridReview` + upstream `include` completeness.
- **Starter Layout CSS Budget Trim (`ad0c7c7`)**: Trimmed `starter-layout.component.scss` from `12.31 kB` down to `11.72 kB` (0 budget warnings) using a responsive `--_px` token and lossless selector consolidation.
- **Upstream-First Structural Hardening (`97397c7`)**: Extracted starter-owned `src/server/create-starter-server.ts`, moved analytics adapters to `src/app/core/analytics/`, added `checkDerivedProjectWorkarounds()` and `--diff-hybrid` to `scripts/sync-starter.mjs`, and tightened anti-workaround rules across `AGENTS.starter.md`, `init-project.mjs`, `.github/PULL_REQUEST_TEMPLATE.md`, and `starter-architecture/SKILL.md`.
- **Full-Stack SEO, SSR, Performance, A11y & CSP Hardening Parity (`d37c345`)**: Added mixed-case chunk immutable caching, `compressBufferAsync()`, `html-head.middleware.ts`, `Noto Sans Myanmar Fallback`, lazy Myanmar i18n via `provideTranslationLoader` + `ensureInitialized()`, consent-gated `gtag.adapter.ts` + `app#seo-json-ld` Trusted Types, `scripts/sync-static-404.mjs`, `NotFoundPage` `RESPONSE_INIT` 404, `StarterLayoutComponent` reduced-motion Escape focus restoration, and `@fontsource` v6.

## 3. Up Next (Prioritized Queue)

1. **Flexible `sitemap.xml` `<lastmod>` Strategies (`scripts/sync-seo-files.mjs`)**: Extend `sync-seo-files.mjs` so `<lastmod>` entries in `public/sitemap.xml` can be updated via flexible strategies instead of overwriting every entry solely with `environment.base.ts` `releaseDate` (Milestone 5).
2. Clone/rebrand template or begin product-specific feature modules following [docs/starter/guides/starter-reuse-guide.md](../../starter/guides/starter-reuse-guide.md).
3. Add product-specific ADRs in `docs/project/decisions/` (e.g., database/schema, authentication strategy, API contract) before implementing backend integrations.
4. Add domain feature pages under `src/app/pages/` and register prerendered routes in `src/app/app.routes.server.ts`.

## 4. Known Blockers & Open Questions

- _(No active blockers)_

## 5. Key Entry Points

- **Always-On AI Rules**: [AGENTS.md](../../../AGENTS.md) & [docs/starter/AGENTS.starter.md](../../starter/AGENTS.starter.md)
- **Full Documentation Index**: [docs/README.md](../../README.md)
- **Automated Drift Check**: `npm run verify:docs-sync` & `npm run sync:starter -- --check`
