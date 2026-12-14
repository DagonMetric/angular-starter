# SSR, Security & Deployment Specification

## 1. Hybrid Rendering Strategy (`@angular/ssr`)

This project builds with `outputMode: "server"` (`angular.json`), combining **static prerendering** for public pages with **Express 5 SSR** for dynamic routes and fallback handling.

### Server Routes (`src/app/app.routes.server.ts`)

| Route Pattern | Render Mode            | Notes                                                  |
| ------------- | ---------------------- | ------------------------------------------------------ |
| `''`          | `RenderMode.Prerender` | English Home (`/`)                                     |
| `'about'`     | `RenderMode.Prerender` | English About (`/about`)                               |
| `'404'`       | `RenderMode.Prerender` | English 404 (`/404`), status `404` when served on miss |
| `'my'`        | `RenderMode.Prerender` | Myanmar Home (`/my`)                                   |
| `'my/about'`  | `RenderMode.Prerender` | Myanmar About (`/my/about`)                            |
| `'my/404'`    | `RenderMode.Prerender` | Myanmar 404 (`/my/404`)                                |
| `'**'`        | `RenderMode.Server`    | Catch-all 404 response with HTTP `404` status          |

## 2. Reusable Express SSR Middleware (`src/server/middleware/`)

Keep Express middleware modular and brand-agnostic under `src/server/middleware/` so it can be reused across projects:

```text
src/server/
└── middleware/
    ├── security-headers.middleware.ts   # Hardened HTTP response headers
    ├── cache-control.middleware.ts      # Immutable hashed assets vs. HTML revalidation
    └── redirect.middleware.ts           # Optional trailing-slash / canonical host redirects
```

### Security Headers Baseline

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`)
- `Permissions-Policy`: restrict unused browser features (`camera=()`, `microphone=()`, `geolocation=()`)
- `Strict-Transport-Security`: enabled in production behind HTTPS
- `angular.json` `security.allowedHosts`: keep updated with production domain(s) and `localhost` / `127.0.0.1`

### Caching Strategy

- **Hashed static bundles** (`*.js`, `*.css` with `outputHashing: "all"`): `Cache-Control: public, max-age=31536000, immutable`
- **Public assets** (`public/icons/*`, `favicon.ico`): moderate max-age (e.g., `public, max-age=86400`)
- **HTML / SSR responses**: `Cache-Control: public, max-age=0, must-revalidate` (or CDN `s-maxage` when deployed behind a CDN)

## 3. SSR Safety Checklist

- Never reference `window`, `document`, `localStorage`, or `navigator` directly; use `WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR` from `src/app/core/tokens/browser-tokens.ts` and Angular's `DOCUMENT`.
- Guard browser-only effects (e.g., `matchMedia` listeners, focus traps) with `isPlatformBrowser` or `afterNextRender`.
- Use the inline anti-FOUC script in `src/index.html` for `data-color-mode` and `data-text-size` so hydrated HTML matches user preferences immediately without layout shift.

## 4. Build, Run & Deployment Verification

### Local Production SSR Smoke Test

```bash
npm run build
npm run serve:ssr:app
```

Verify:

1. `/` and `/my` return HTTP `200` with `<html lang="en">` and `<html lang="my">` respectively.
2. `/about` and `/my/about` return HTTP `200` with localized `<title>`, meta description, and `hreflang` links.
3. Unknown routes (e.g., `/non-existent`) return HTTP `404` with the Not Found page.
4. Security headers and static asset `Cache-Control` headers are present.

### Deployment Targets

Because `dist/app/server/server.mjs` is a standard Node.js Express 5 server (with prerendered assets in `dist/app/browser/`), it deploys cleanly to:

- **Firebase App Hosting** (recommended for Google Cloud / Firebase workflows)
- **Cloud Run / Docker** (Node LTS container running `node dist/app/server/server.mjs`)
- **Any Node.js hosting provider** supporting ESM (`"type": "module"`)
