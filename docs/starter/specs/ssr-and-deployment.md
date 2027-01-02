# Rendering Modes, PWA, Security & Deployment Specification

## 1. Multi-Mode Rendering Architecture

This starter is designed so derived projects can select the rendering mode that best fits their requirements—without rewriting components, services, or layouts. Because all core code is SSR-safe and brand-agnostic, switching modes is purely a build/route configuration choice.

### Mode Comparison Matrix

| Mode                       | Build Command               | Output                                                | Server Required?     | Best For                                                         | Recommended Firebase Target |
| -------------------------- | --------------------------- | ----------------------------------------------------- | -------------------- | ---------------------------------------------------------------- | --------------------------- |
| **Hybrid SSR** _(Default)_ | `npm run build`             | `dist/app/browser` + `dist/app/server`                | Yes (Express 5)      | Public sites with both static SEO pages and dynamic routes       | Firebase App Hosting        |
| **Full SSR**               | `npm run build:ssr`         | `dist/app/browser` + `dist/app/server`                | Yes (Express 5)      | Personalized / request-dependent pages rendered on every request | Firebase App Hosting        |
| **Prerendered (SSG)**      | `npm run build:static`      | `dist/app/browser` only                               | No (Static CDN)      | Marketing sites, docs, blogs needing fast CDN + SEO              | Classic Firebase Hosting    |
| **Pure SPA (CSR)**         | `npm run build:spa`         | `dist/app/browser` only                               | No (Static CDN)      | Authenticated dashboards, internal tools, client-only apps       | Classic Firebase Hosting    |
| **PWA** _(Add-on)_         | Combine with any mode above | Adds `manifest.webmanifest` + optional Service Worker | Depends on base mode | Installable, offline-capable web apps                            | Any target above            |

### Server Route Presets

Each rendering mode has a ready-to-use server route preset under `src/app/`:

- `app.routes.server.ts` — **Hybrid SSR** (default): prerenders EN/MY static pages (`/`, `/about`, `/my`, `/my/about`), serves `/404`, `/my/404`, `/my/**`, and `**` dynamically with HTTP `404`.
- `app.routes.server.ssr.ts` — **Full SSR**: renders known EN/MY routes dynamically on the server (`RenderMode.Server`), returning HTTP `404` for `/404`, `/my/404`, `/my/**`, and `**`.
- `app.routes.server.static.ts` — **Prerendered (SSG)**: prerenders static EN/MY routes plus `/404` and `/my/404` at build time (`outputMode: "static"`), falls back `**` to `RenderMode.Client`, and `postbuild:static` copies `/404/index.html` to `/404.html` via `npm run sync:static-404`.
- `app.routes.server.spa.ts` — **Pure SPA (CSR)**: renders `**` with `RenderMode.Client` (`outputMode: "static"`), emitting a client-only bundle.

When cloning this template for a new project, you can either keep the build scripts or copy your chosen preset directly into `src/app/app.routes.server.ts` and set `outputMode` in `angular.json`.

## 2. Progressive Web App (PWA) Support

PWA is **orthogonal** to rendering mode—it works cleanly with Hybrid SSR, Full SSR, Prerendered (SSG), or Pure SPA:

- **Controlled via `APP_CORE_CONFIG.pwa` (`npm run sync:pwa`)**:
  - Toggle `pwa: true | false` (default `false`, plus optional `shortTitleKey`) in `src/app/config/app-core.config.ts`.
  - When `pwa: true`, `npm run sync:pwa` (runs automatically on `prebuild*`, `prewatch`, `init:project`, and is checked by `npm run verify:docs-sync`) keeps `public/manifest.webmanifest` (`name`, `short_name`, `description`, `theme_color`, `background_color`) and the `<!-- pwa:start -->` ... `<!-- pwa:end -->` HTML tags in `src/index.html` (`<link rel="manifest" href="/manifest.webmanifest" />`, `<meta name="apple-mobile-web-app-title" />`) synchronized with `APP_CORE_CONFIG` (`titleKey`, optional `shortTitleKey`, `descriptionKey`), `src/app/styles/_theme.scss` (surface/background colors), and the default language i18n dictionary.
  - When `pwa: false`, `npm run sync:pwa` removes `public/manifest.webmanifest` and strips the managed PWA HTML tags from `src/index.html` while preserving regular browser favicons (including `<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />` for iOS/macOS Safari bookmarks and home screen icons), `<meta name="color-scheme">`, and `<meta name="theme-color">`.
  - Regular light/dark `<meta name="theme-color">` tags and the inline anti-FOUC `<script nonce="__CSP_NONCE__">` block in `src/index.html` are synced directly from `src/app/styles/_theme.scss` via `npm run sync:appearance-init`.
- **Enabling Offline Caching & Service Worker (`@angular/service-worker`)**:
  1. Run `ng add @angular/pwa` (or install `@angular/service-worker` and add `ngsw-config.json`).
  2. Register `provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' })` and `provideAppUpdateAdapter(() => inject(SwUpdate))` in `src/app/app.config.ts`, then call `inject(AppUpdateService).start()` inside `provideAppInitializer(...)`.
  3. `AppUpdateService` automatically guards all Service Worker polling with `isPlatformBrowser`, cleans up on `DestroyRef`, logs lifecycle events via `LoggerService`, and prompts reload via `NotificationService`.
  4. Replace the starter icons in `public/icons/` (and `public/manifest.webmanifest`) with your brand's exported icons from `media-files/icons/` (and update `public/images/` from `media-files/logos/` and `media-files/social-preview/`).

## 3. Reusable Express SSR Server & Middleware (`src/server/`)

Applies to **Hybrid SSR** and **Full SSR** deployments (`outputMode: "server"`). `src/server.ts` stays a thin (~25-line) project entrypoint calling starter-owned `createStarterServer(...)` and `startStarterServerIfMain(...)`, which mounts all hardened middleware, `GET /healthz` (`Cache-Control: no-store`), `HEAD` handling, async Brotli/Gzip compression, runtime `<head>` optimization, and 404 `X-Robots-Tag` automatically:

```text
src/server/
├── create-starter-server.ts             # Starter-owned Express 5 + Angular SSR server factory & main-module runner
└── middleware/
    ├── security-headers.middleware.ts   # Hardened HTTP response headers, CORP, default Trusted Types & Web Crypto CSP nonce
    ├── cache-control.middleware.ts      # HTML revalidation vs. immutable hashed static assets (uppercase & mixed-case bundles)
    ├── compression.middleware.ts        # Zero-dependency sync/async Brotli (q5 + text mode) / Gzip compression & Vary helpers
    ├── error-handler.middleware.ts      # Production-safe Express 4-arg 500 handler (no stack traces, no-store, X-Robots-Tag: noindex)
    ├── html-head.middleware.ts          # Runtime SSR locale-aware font (400+600/variable) & i18n chunk preload + SEO tag hoisting
    ├── redirects.middleware.ts          # Configurable 301/302 URL alias (fragment-safe query ordering), trailing-slash & canonicalHost redirects
    ├── seo-files.middleware.ts          # Serves /robots.txt and /sitemap.xml synced to active siteUrl / SITE_URL
    └── starter-server-middleware.spec.ts # Unit tests for starter Express SSR middleware
```

### Security Headers Baseline

- `X-Powered-By`: disabled via `app.disable('x-powered-by')` in `src/server/create-starter-server.ts` (invoked by `src/server.ts`).
- `Content-Security-Policy`:
  - **Hybrid SSR / Full SSR (Express 5)**: Per-request cryptographic nonce (`'nonce-<random>' 'strict-dynamic'`) via `security-headers.middleware.ts` and `<app-root ngCspNonce="__CSP_NONCE__">` in `src/index.html` (replaces `__CSP_NONCE__` only inside `nonce="..."` / `ngCspNonce="..."` attributes on HTML responses including the inline anti-FOUC script; enforces `style-src-elem` nonce + `style-src-attr 'unsafe-inline'` for Angular Material/CDK, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `trusted-types` + `require-trusted-types-for 'script'` by default in production — opt-out via `trustedTypes: false` — and `upgrade-insecure-requests` on HTTPS; supports opt-in `reportOnly`, `reportingEndpoints`, `legacyScriptFallback: false`, and `hstsPreload`).
  - **Static SSG / Pure SPA (`npm run build:static`, `npm run build:spa`)**: Enforced via the HTTP `Content-Security-Policy` header in `firebase.json` (including `trusted-types` + `require-trusted-types-for 'script'`). `scripts/build-app.mjs` strips unused `__CSP_NONCE__` attributes from static/SPA HTML while preserving inline `<script>` bodies, `postbuild:static` runs `npm run sync:static-404` (`scripts/sync-static-404.mjs`, copying prerendered `/404/index.html` to `/404.html` so Firebase Hosting serves genuine HTTP `404` responses without soft-404 catch-all rewrites) and `npm run sync:firebase-csp` (also run on `postbuild:spa`) to collect exact `'sha256-...'` hashes across `dist/app/browser/**/*.html` and synchronize Google/Firebase Analytics allowlist origins and Trusted Types policies from `src/environments/environment.production.ts` without relaxing to `'unsafe-inline'`.
  - **Why `styles.inlineCritical` stays `false`**: Angular CLI critical CSS inlining rewrites stylesheet links to `<link media="print" onload="this.media='all'">`, which is blocked by strict nonce/hash CSP without `'unsafe-inline'` and can flash M3 `light-dark()` surfaces; instead, `scripts/build-app.mjs` (at build time) and `src/server/middleware/html-head.middleware.ts` (at SSR runtime) inject locale-aware `<link rel="preload" as="font" type="font/woff2" crossorigin>` tags (covering body `400` + heading `600` weights, or single variable `*-wght-normal-*` WOFF2 when present) directly after `<meta name="viewport">`, hoist SEO meta/canonical/alternate/prev/next/JSON-LD tags before inlined `<style>` tags, emit `<link rel="modulepreload">` for the lazy Myanmar i18n chunk on `/my/*` HTML, pre-compress SSR static assets (`.br` q11 / `.gz` q9) in `build-app.mjs` served directly by `createStarterServer()`, and `scripts/sync-appearance-init.mjs` inlines the ~1 KB anti-FOUC script directly into `src/index.html` with `nonce="__CSP_NONCE__"`.
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Frame-Options: DENY`
- `Permissions-Policy: accelerometer=(), autoplay=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()`
- `Cross-Origin-Opener-Policy: same-origin-allow-popups`
- `Cross-Origin-Resource-Policy: same-origin`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` (HTTPS responses; optional `; preload` via `hstsPreload: true`)
- `X-Robots-Tag: noindex, nofollow` (automatically emitted on HTTP `404` responses, missing static-asset/probe 404 short-circuits in `create-starter-server.ts`, and on all SSR responses when `APP_CORE_CONFIG_VALUE.allowSearchIndexing` is `false` or overridden at runtime via `ALLOW_SEARCH_INDEXING=false`; runtime `SITE_URL` and `ALLOW_SEARCH_INDEXING` are also forwarded via `REQUEST_CONTEXT` into `provideServerAppCoreConfig(APP_CORE_CONFIG_VALUE)` in `src/app/app.config.server.ts` so SSR HTML canonical, hreflang, OG, JSON-LD, and `<meta name="robots">` match runtime Express headers)
- `HEAD` requests, static-asset 404 short-circuit, pre-compressed static assets & async compression: `src/server/create-starter-server.ts` responds to `HEAD` requests with headers only (`res.end()`), serves build-time pre-compressed `.br` (q11) / `.gz` (q9) static assets directly with zero per-request CPU, short-circuits missing static assets/probes (`.js`, `.css`, `.png`, `.woff2`, `.br`, `.gz`, `.php`, `.env`, etc.) with a lightweight `404` before invoking Angular SSR, and compresses buffered SSR HTML asynchronously via `compressBufferAsync()` (Brotli quality 5 + `BROTLI_MODE_TEXT` + `SIZE_HINT`, or Gzip level 6) so Node's event loop stays non-blocking (while `compression.middleware.ts` safely wraps `flushHeaders()` and skips `206` / `text/event-stream`).
- `angular.json` `security.allowedHosts` & runtime `NG_ALLOWED_HOSTS` (SSR only — not used by Classic Firebase Hosting):
  - `build.options.security.allowedHosts` contains only the exact production domain (no shared multi-tenant wildcards such as `*.hosted.app` / `*.run.app` and no `localhost` / `127.0.0.1`).
  - `build.configurations.development.security.allowedHosts` adds `localhost` and `127.0.0.1` for local dev builds.
  - At runtime, `src/server/create-starter-server.ts` (invoked by `src/server.ts`) passes `resolveRuntimeAllowedHosts(siteUrl, process.env['NG_ALLOWED_HOSTS'])` into `AngularNodeAppEngine({ allowedHosts })`, automatically allowing the active `SITE_URL` hostname plus any comma-separated hosts in `NG_ALLOWED_HOSTS` (for example, a Firebase App Hosting backend's exact `<backend>--<project>.<region>.hosted.app` domain alongside a custom domain).
  - Local `npm run serve:ssr:app` and Playwright `playwright.config.ts` default `NG_ALLOWED_HOSTS` to `localhost,127.0.0.1` when unset.

_(For **Static SSG** deployments on Classic Firebase Hosting, equivalent CSP/security/cache headers, `X-Robots-Tag: noindex, nofollow` on `/404`, and genuine `/404.html` responses are preconfigured in `firebase.json`. If deploying in **Pure SPA** mode, add a catch-all rewrite to `/index.csr.html` in `firebase.json`.)_

### Caching Strategy

- **Hashed static bundles** (uppercase `[0-9A-Z]{8}` and mixed-case `[0-9A-Za-z_-]{8}` JS/CSS/font bundles with `outputHashing: "all"`, plus `/media/**` in `firebase.json`): `Cache-Control: public, max-age=31536000, immutable`
- **Unhashed images & icons** (`.ico`, `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.avif`, `.gif`): `Cache-Control: public, max-age=3600, stale-while-revalidate=86400` (`firebase.json` extends `/images/*.svg` to `max-age=86400, stale-while-revalidate=604800`)
- **Unhashed fonts** (`.woff2`, `.woff`, `.ttf`, `.otf`, `.eot`): `Cache-Control: public, max-age=604800, stale-while-revalidate=2592000`
- **SEO crawler files** (`/robots.txt`, `/sitemap.xml` — lazy-memoized in `seo-files.middleware.ts` and matched in `firebase.json`): `Cache-Control: public, max-age=3600, stale-while-revalidate=86400`
- **Other unhashed static files** (`manifest.webmanifest`, `ngsw-worker.js`, `ngsw.json`): `Cache-Control: public, max-age=0, must-revalidate`
- **Nonce-injected HTML / SSR responses**: `Cache-Control: private, no-store` (with `ETag` stripped) so shared CDNs such as Firebase App Hosting / Cloud CDN never serve cached HTML bodies with stale CSP nonces alongside freshly generated response headers

## 4. SSR Safety, Zero-Flicker & Zero-CLS Checklist

- Never reference `window`, `document`, `localStorage`, or `navigator` directly; use `WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR` from `src/app/core/tokens/browser-tokens.ts` and Angular's `DOCUMENT`.
- Guard browser-only effects (`matchMedia` listeners, `SwUpdate`) with `isPlatformBrowser` or `afterNextRender`.
- **SSR-First, Zero-Flicker**: Keep initial SSR/prerendered content deterministic between server and client hydration — avoid post-hydration swaps (`afterNextRender`) that visibly rewrite rendered text (e.g., render build/release timestamps in explicit `UTC` rather than flashing UTC → browser local time).
- **Zero-CLS Layout Stability**: Lock layout geometry from first paint using intrinsic image dimensions (`NgOptimizedImage`), `table-layout: fixed` with explicit column widths on info/data tables, and reserved space for dynamic UI so content never shifts on refresh, hydration, font load, or locale switch.
- Keep the inline anti-FOUC `<script nonce="__CSP_NONCE__">` block (`<!-- appearance-init:start -->` ... `<!-- appearance-init:end -->` in `src/index.html`) synchronized via `npm run sync:appearance-init` (runs automatically on `prebuild*` / `prewatch` and verified by `npm run verify:docs-sync`, eliminating cold-load external script round-trips while keeping strict nonce/hash CSP).

## 5. Build, Verification & Deployment

### Local Production SSR Smoke Test

```bash
npm run build
npm run serve:ssr:app
```

Verify:

1. `/` and `/my` return HTTP `200` with `<html lang="en">` and `<html lang="my">`.
2. `/about` and `/my/about` return HTTP `200` with localized `<title>`, meta description, canonical, and `hreflang` links.
3. Unknown routes (e.g., `/does-not-exist`) return HTTP `404` with the Not Found page.
4. Security headers and `Cache-Control` headers are present.

### Deployment Targets

- **Hybrid SSR / Full SSR (`dist/app/server/server.mjs`)**:
  - **Firebase App Hosting** (native Angular SSR support)
  - **Cloud Run / Docker** (Node LTS running `node dist/app/server/server.mjs`)
- **Prerendered SSG / Pure SPA (`dist/app/browser/`)**:
  - **Classic Firebase Hosting** (`public: "dist/app/browser"`, free Spark tier supported)
  - **Cloudflare Workers (Static Assets) / Cloudflare Pages / Netlify / GitHub Pages / S3 + CloudFront**

### Automated Release & GitHub Actions Pipeline

Cut versioned releases via `npm run release:patch`, `npm run release:minor`, `npm run release:major`, or `npm run release -- <x.y.z>` (`scripts/release.mjs`). Pushing a `v*` tag triggers `.github/workflows/release.yml`, which verifies, generates structured release notes (`scripts/generate-release-notes.mjs`), publishes the GitHub Release, and conditionally deploys to Firebase Hosting, Firebase App Hosting, GitHub Pages, or Cloudflare Workers & Pages based on GitHub Actions repository variables. See [`release-guide.md`](../guides/release-guide.md) (full CLI options, workflow details, and manual fallback) and [`environment-variables-guide.md`](../guides/environment-variables-guide.md) (all build, SSR runtime, and CI/CD variables).
