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

- `app.routes.server.ts` — **Hybrid SSR** (default): prerenders EN/MY static pages (`/`, `/about`, `/404`, `/my`, `/my/about`, `/my/404`), serves `**` dynamically with HTTP `404`.
- `app.routes.server.ssr.ts` — **Full SSR**: renders all routes dynamically on the server (`RenderMode.Server`), returning HTTP `404` for `/404` and `/my/404`.
- `app.routes.server.static.ts` — **Prerendered (SSG)**: prerenders static routes at build time (`outputMode: "static"`), falls back `**` to `RenderMode.Client`.
- `app.routes.server.spa.ts` — **Pure SPA (CSR)**: renders `**` with `RenderMode.Client` (`outputMode: "static"`), emitting a client-only bundle.

When cloning this template for a new project, you can either keep the build scripts or copy your chosen preset directly into `src/app/app.routes.server.ts` and set `outputMode` in `angular.json`.

## 2. Progressive Web App (PWA) Support

PWA is **orthogonal** to rendering mode—it works cleanly with Hybrid SSR, Full SSR, Prerendered (SSG), or Pure SPA:

- **Included out of the box**:
  - White-label Web App Manifest at `public/manifest.webmanifest`
  - `<link rel="manifest" href="/manifest.webmanifest" />` and light/dark `<meta name="theme-color">` tags in `src/index.html`
- **Enabling Offline Caching & Service Worker (`@angular/service-worker`)**:
  1. Run `ng add @angular/pwa` (or install `@angular/service-worker` and add `ngsw-config.json`).
  2. Register `provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' })` in `src/app/app.config.ts`.
  3. Keep `SwUpdate` subscriptions guarded by `isPlatformBrowser` and cleaned up with `DestroyRef` so SSR remains unaffected.
  4. Replace icons in `public/icons/` (and `public/manifest.webmanifest`) with 192×192 and 512×512 PNG icons from `media-files/exports/app-icons/`.

## 3. Reusable Express SSR Middleware (`src/server/middleware/`)

Applies to **Hybrid SSR** and **Full SSR** deployments (`outputMode: "server"`):

```text
src/server/
└── middleware/
    ├── security-headers.middleware.ts   # Hardened HTTP response headers
    └── cache-control.middleware.ts      # HTML revalidation vs. immutable static assets
```

### Security Headers Baseline

- `Content-Security-Policy`:
  - **Hybrid SSR / Full SSR (Express 5)**: Per-request cryptographic nonce (`'nonce-<random>' 'strict-dynamic'`) via `security-headers.middleware.ts` and `<app-root ngCspNonce="__CSP_NONCE__">` in `src/index.html` (replaces `__CSP_NONCE__` on HTML responses; enforces `style-src-elem` nonce + `style-src-attr 'unsafe-inline'` for Angular Material/CDK, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `upgrade-insecure-requests` on HTTPS).
  - **Static SSG / Pure SPA (`npm run build:static`, `npm run build:spa`)**: Enforced via the HTTP `Content-Security-Policy` header in `firebase.json` (and for pure CSR projects that remove the `server` entry in `angular.json`, Angular's `security.autoCsp: true` can additionally be enabled).
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Frame-Options: DENY`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Cross-Origin-Opener-Policy: same-origin-allow-popups`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` (HTTPS responses)
- `angular.json` `security.allowedHosts`: keep updated with production domain(s) and `localhost` / `127.0.0.1`

_(For **Static SSG** and **Pure SPA** deployments on Classic Firebase Hosting, configure equivalent headers and SPA rewrites in `firebase.json`.)_

### Caching Strategy

- **Hashed static bundles** (`*.js`, `*.css` with `outputHashing: "all"`): `Cache-Control: public, max-age=31536000, immutable`
- **HTML / SSR responses**: `Cache-Control: public, max-age=0, must-revalidate`

## 4. SSR Safety Checklist

- Never reference `window`, `document`, `localStorage`, or `navigator` directly; use `WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR` from `src/app/core/tokens/browser-tokens.ts` and Angular's `DOCUMENT`.
- Guard browser-only effects (`matchMedia` listeners, `SwUpdate`) with `isPlatformBrowser` or `afterNextRender`.
- Keep the inline anti-FOUC script in `src/index.html` synchronized with `SITE_CONFIG.storagePrefix`.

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
