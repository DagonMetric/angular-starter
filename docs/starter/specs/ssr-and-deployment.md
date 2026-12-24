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

- `app.routes.server.ts` — **Hybrid SSR** (default): prerenders EN/MY static pages (`/`, `/about`, `/privacy`, `/terms`, `/my`, `/my/about`, `/my/privacy`, `/my/terms`), serves `/404`, `/my/404`, `/my/**`, and `**` dynamically with HTTP `404`.
- `app.routes.server.ssr.ts` — **Full SSR**: renders known EN/MY routes dynamically on the server (`RenderMode.Server`), returning HTTP `404` for `/404`, `/my/404`, `/my/**`, and `**`.
- `app.routes.server.static.ts` — **Prerendered (SSG)**: prerenders static routes at build time (`outputMode: "static"`), falls back `**` to `RenderMode.Client`.
- `app.routes.server.spa.ts` — **Pure SPA (CSR)**: renders `**` with `RenderMode.Client` (`outputMode: "static"`), emitting a client-only bundle.

When cloning this template for a new project, you can either keep the build scripts or copy your chosen preset directly into `src/app/app.routes.server.ts` and set `outputMode` in `angular.json`.

## 2. Progressive Web App (PWA) Support

PWA is **orthogonal** to rendering mode—it works cleanly with Hybrid SSR, Full SSR, Prerendered (SSG), or Pure SPA:

- **Controlled via `SITE_CONFIG.pwa` (`npm run sync:pwa`)**:
  - Toggle `pwa: true | false` (default `false`, plus optional `shortTitleKey`) in `src/app/config/site.config.ts`.
  - When `pwa: true`, `npm run sync:pwa` (runs automatically on `prebuild*`, `prewatch`, `init:project`, and is checked by `npm run verify:docs-sync`) keeps `public/manifest.webmanifest` (`name`, `short_name`, `description`, `theme_color`, `background_color`) and the `<!-- pwa:start -->` ... `<!-- pwa:end -->` HTML tags in `src/index.html` (`<link rel="manifest" href="/manifest.webmanifest" />`, `<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />`, `<meta name="apple-mobile-web-app-title" />`) synchronized with `SITE_CONFIG` (`titleKey`, optional `shortTitleKey`, `descriptionKey`), `src/app/styles/_theme.scss` (surface/background colors), and the default language i18n dictionary.
  - When `pwa: false`, `npm run sync:pwa` removes `public/manifest.webmanifest` and strips the managed PWA HTML tags from `src/index.html` while preserving regular browser favicons, `<meta name="color-scheme">`, and `<meta name="theme-color">`.
  - Regular light/dark `<meta name="theme-color">` tags and `public/appearance-init-<HASH>.js` are synced directly from `src/app/styles/_theme.scss` via `npm run sync:appearance-init`.
- **Enabling Offline Caching & Service Worker (`@angular/service-worker`)**:
  1. Run `ng add @angular/pwa` (or install `@angular/service-worker` and add `ngsw-config.json`).
  2. Register `provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' })` and `provideAppUpdateAdapter(() => inject(SwUpdate))` in `src/app/app.config.ts`, then call `inject(AppUpdateService).start()` inside `provideAppInitializer(...)`.
  3. `AppUpdateService` automatically guards all Service Worker polling with `isPlatformBrowser`, cleans up on `DestroyRef`, logs lifecycle events via `LoggerService`, and prompts reload via `NotificationService`.
  4. Replace the starter icons in `public/icons/` (and `public/manifest.webmanifest`) with your brand's exported icons from `media-files/icons/` (and update `public/images/` from `media-files/logos/` and `media-files/social-preview/`).

## 3. Reusable Express SSR Middleware (`src/server/middleware/`)

Applies to **Hybrid SSR** and **Full SSR** deployments (`outputMode: "server"`). `src/server.ts` also exposes `GET /healthz` (`Cache-Control: no-store`) for Cloud Run / Firebase App Hosting health probes:

```text
src/server/
└── middleware/
    ├── security-headers.middleware.ts   # Hardened HTTP response headers & Web Crypto CSP nonce
    ├── cache-control.middleware.ts      # HTML revalidation vs. immutable static assets
    ├── redirects.middleware.ts          # Configurable 301/302 URL alias & trailing-slash canonical redirects
    ├── seo-files.middleware.ts          # Serves /robots.txt and /sitemap.xml synced to active siteUrl / SITE_URL
    └── starter-server-middleware.spec.ts # Unit tests for starter Express SSR middleware
```

### Security Headers Baseline

- `Content-Security-Policy`:
  - **Hybrid SSR / Full SSR (Express 5)**: Per-request cryptographic nonce (`'nonce-<random>' 'strict-dynamic'`) via `security-headers.middleware.ts` and `<app-root ngCspNonce="__CSP_NONCE__">` in `src/index.html` (replaces `__CSP_NONCE__` on HTML responses; enforces `style-src-elem` nonce + `style-src-attr 'unsafe-inline'` for Angular Material/CDK, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `upgrade-insecure-requests` on HTTPS).
  - **Static SSG / Pure SPA (`npm run build:static`, `npm run build:spa`)**: Enforced via the HTTP `Content-Security-Policy` header in `firebase.json`. Because prerendered HTML files include Angular's Hydration Event Replay inline bootstrap scripts (`ng-event-dispatch-contract` and `window.__jsaction_bootstrap(...)`) without a Node SSR server to inject per-request nonces, `postbuild:static` automatically runs `npm run sync:firebase-csp` (`scripts/sync-firebase-csp.mjs`) to collect the exact `'sha256-...'` hashes of all executable inline scripts across `dist/app/browser/**/*.html` and keep `firebase.json`'s `script-src` allowlist synchronized without relaxing to `'unsafe-inline'` (and for pure CSR projects that remove the `server` entry in `angular.json`, Angular's `security.autoCsp: true` can additionally be enabled).
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Frame-Options: DENY`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Cross-Origin-Opener-Policy: same-origin-allow-popups`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` (HTTPS responses)
- `X-Robots-Tag: noindex, nofollow` (automatically emitted on all SSR responses when `SITE_CONFIG_VALUE.allowSearchIndexing` is `false` or overridden at runtime via `ALLOW_SEARCH_INDEXING=false`; build-time `ALLOW_SEARCH_INDEXING=false` via `scripts/build-app.mjs` also injects `noindex, nofollow` into SSR, Prerendered SSG, and SPA bundles via `--define`)
- `angular.json` `security.allowedHosts` & runtime `NG_ALLOWED_HOSTS` (SSR only — not used by Classic Firebase Hosting):
  - `build.options.security.allowedHosts` contains only the exact production domain (no shared multi-tenant wildcards such as `*.hosted.app` / `*.run.app` and no `localhost` / `127.0.0.1`).
  - `build.configurations.development.security.allowedHosts` adds `localhost` and `127.0.0.1` for local dev builds.
  - At runtime, `src/server.ts` passes `resolveRuntimeAllowedHosts(siteUrl, process.env['NG_ALLOWED_HOSTS'])` into `AngularNodeAppEngine({ allowedHosts })`, automatically allowing the active `SITE_URL` hostname plus any comma-separated hosts in `NG_ALLOWED_HOSTS` (for example, a Firebase App Hosting backend's exact `<backend>--<project>.<region>.hosted.app` domain alongside a custom domain).
  - Local `npm run serve:ssr:app` and Playwright `playwright.config.ts` default `NG_ALLOWED_HOSTS` to `localhost,127.0.0.1` when unset.

_(For **Static SSG** and **Pure SPA** deployments on Classic Firebase Hosting, equivalent CSP/security/cache headers and the `/index.csr.html` SPA rewrite are preconfigured in `firebase.json`.)_

### Caching Strategy

- **Hashed static bundles** (`*-[8-char-hash].*` with `outputHashing: "all"`, including generated `appearance-init-<HASH>.js`): `Cache-Control: public, max-age=31536000, immutable`
- **Unhashed static files** (`manifest.webmanifest`, `robots.txt`, `sitemap.xml`): `Cache-Control: public, max-age=0, must-revalidate`
- **Nonce-injected HTML / SSR responses**: `Cache-Control: private, no-store` (with `ETag` stripped) so shared CDNs such as Firebase App Hosting / Cloud CDN never serve cached HTML bodies with stale CSP nonces alongside freshly generated response headers

## 4. SSR Safety, Zero-Flicker & Zero-CLS Checklist

- Never reference `window`, `document`, `localStorage`, or `navigator` directly; use `WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR` from `src/app/core/tokens/browser-tokens.ts` and Angular's `DOCUMENT`.
- Guard browser-only effects (`matchMedia` listeners, `SwUpdate`) with `isPlatformBrowser` or `afterNextRender`.
- **SSR-First, Zero-Flicker**: Keep initial SSR/prerendered content deterministic between server and client hydration — avoid post-hydration swaps (`afterNextRender`) that visibly rewrite rendered text (e.g., render build/release timestamps in explicit `UTC` rather than flashing UTC → browser local time).
- **Zero-CLS Layout Stability**: Lock layout geometry from first paint using intrinsic image dimensions (`NgOptimizedImage`), `table-layout: fixed` with explicit column widths on info/data tables, and reserved space for dynamic UI so content never shifts on refresh, hydration, font load, or locale switch.
- Keep the generated anti-FOUC script (`public/appearance-init-<HASH>.js`, loaded with `nonce="__CSP_NONCE__"` in `src/index.html`) synchronized via `npm run sync:appearance-init` (runs automatically on `prebuild*` / `prewatch` and verified by `npm run verify:docs-sync`).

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
  - **Cloudflare Pages / Netlify / GitHub Pages / S3 + CloudFront**

### Automated Release & GitHub Actions Pipeline

Use `npm run release:patch`, `npm run release:minor`, `npm run release:major`, or `npm run release -- <x.y.z>` (powered by `scripts/release.mjs`; supports `--notes`, `--notes-file`, `--dry-run`, `--no-push`, `--skip-verify`, and `--allow-branch`) to bump `package.json`, `package-lock.json`, `src/environments/environment.base.ts` (`appVersion` and UTC `releaseDate`), and `docs/project/team-context/status.md`, run checks, commit `chore(release): v<version>`, create annotated tag `v<version>`, and push. Pushing a `v*` tag triggers `.github/workflows/release.yml`, which verifies, generates structured release notes via `scripts/generate-release-notes.mjs` (`npm run release:notes`), creates or updates the GitHub Release, and conditionally deploys via `.github/workflows/deploy-firebase-hosting.yml` (when `DEPLOY_FIREBASE_HOSTING` is `true`/`1`, using `FIREBASE_HOSTING_BUILD_MODE` defaulting to `static`) and `.github/workflows/deploy-firebase-apphosting.yml` (when `DEPLOY_FIREBASE_APP_HOSTING` is `true`/`1`) with `skip_checks: true`. See [`release-guide.md`](../guides/release-guide.md) and [`environment-variables-guide.md`](../guides/environment-variables-guide.md).
