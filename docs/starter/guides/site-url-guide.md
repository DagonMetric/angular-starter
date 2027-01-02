# Site URL Configuration Guide (`site-url-guide.md`)

Operational guide for configuring and overriding the canonical site origin (`siteUrl` and the `SITE_URL` environment variable) across local development, staging/preview environments, and production deployments.

> For a central table of all build, SSR runtime, and CI/CD environment variables, see [`environment-variables-guide.md`](./environment-variables-guide.md).

## 1. How It Works

The canonical site origin is controlled by `siteUrl` in environment configuration and flows into `APP_CORE_CONFIG`, `SeoService`, and `ScreenTrackingService`:

1. **Environment Defaults**:
   - `src/environments/environment.base.ts` (used by local dev / `environment.development.ts` and unit tests): defaults to `http://localhost:4200`.
   - `src/environments/environment.production.ts`: defaults to the project's production origin (e.g., `https://example.com`, configured via `npm run init:project` and wrapped in `resolveSiteUrl(...)`).
   - `src/app/config/app-core.config.ts`: sets `APP_CORE_CONFIG_VALUE.siteUrl = environment.siteUrl`.
2. **Build-Time Override (`SITE_URL`)**:
   - `scripts/build-app.mjs` (invoked by `npm run build`, `build:ssr`, `build:static`, and `build:spa`) reads `process.env.SITE_URL`, validates that it is a valid `http://` or `https://` URL, strips trailing slashes, and forwards `--define APP_SITE_URL="<url>"` to Angular CLI without modifying tracked Git files.
   - Works identically across **Hybrid SSR**, **Full SSR**, **Prerendered SSG**, and **Pure SPA** builds.

### What Uses `siteUrl`

- **SEO Metadata (`SeoService`)**: builds `<link rel="canonical">`, `<link rel="prev">` / `<link rel="next">`, `<link rel="alternate" hreflang="...">`, `<meta property="og:url">`, `<meta property="og:image">`, and connected JSON-LD `@graph` URLs from `APP_CORE_CONFIG.siteUrl`.
- **Analytics Fallback (`ScreenTrackingService`)**: uses `APP_CORE_CONFIG.siteUrl` (optional in `AppCoreConfig`) when `window.location.href` is unavailable, falling back to `window.location.origin` or the normalized `page_path`.
- **Static Crawl Files (`public/robots.txt`, `public/sitemap.xml`)**: validated by `npm run verify:docs-sync` against the default production `siteUrl` in `src/environments/environment.production.ts` and rewritten at runtime by `seo-files.middleware.ts` when `SITE_URL` is overridden on SSR deployments.
- **SSR Runtime Sync (`create-starter-server.ts` → `app.config.server.ts`)**: `src/server/create-starter-server.ts` (invoked by `src/server.ts`) forwards runtime `siteUrl` via `REQUEST_CONTEXT` into `provideServerAppCoreConfig(APP_CORE_CONFIG_VALUE)` so SSR-rendered canonical, `hreflang`, Open Graph, and JSON-LD URLs match runtime `/robots.txt`, `/sitemap.xml`, and `AngularNodeAppEngine` `allowedHosts` even when the same container image is promoted across environments without rebuilding.

### Precedence Order

| Scope                                    | Highest Priority                                | Next Priority           | Fallback                                          |
| ---------------------------------------- | ----------------------------------------------- | ----------------------- | ------------------------------------------------- |
| Build-time origin (`APP_CORE_CONFIG`)    | Explicit CLI `--define APP_SITE_URL="..."` flag | `SITE_URL` env variable | `environment.{development,production}.ts` default |
| SSR runtime (`create-starter-server.ts`) | Runtime `SITE_URL` env variable                 | —                       | Build-time `APP_CORE_CONFIG_VALUE.siteUrl`        |

---

## 2. Local & CLI Usage

### Windows (PowerShell)

```pwsh
$env:SITE_URL = "https://staging.example.com"
npm run build:static
```

For a staging or preview build that should also block search engines, combine `SITE_URL` with `ALLOW_SEARCH_INDEXING`:

```pwsh
$env:SITE_URL = "https://staging.example.com"
$env:ALLOW_SEARCH_INDEXING = "false"
npm run build
```

To clear overrides in the current PowerShell session:

```pwsh
Remove-Item Env:SITE_URL, Env:ALLOW_SEARCH_INDEXING -ErrorAction SilentlyContinue
```

### Linux / macOS / CI Shells

```bash
SITE_URL=https://staging.example.com npm run build
SITE_URL=https://staging.example.com ALLOW_SEARCH_INDEXING=false npm run build:static
```

---

## 3. GitHub Actions / Classic Firebase Hosting

`.github/workflows/deploy-firebase-hosting.yml` automatically passes the repository variable `vars.SITE_URL` into the static build step.

1. Open your GitHub repository → **Settings** → **Secrets and variables** → **Actions**.
2. Select the **Variables** tab (not **Secrets**).
3. Click **New repository variable**:
   - **Name**: `SITE_URL`
   - **Value**: `https://staging.example.com` (trailing slashes are stripped automatically)
4. Trigger a deployment (or release). Every generated static/prerendered HTML file will emit canonical, `og:url`, `og:image`, and `hreflang` URLs using that origin.
5. Delete the variable (or update it to your production domain) to fall back to the default in `src/environments/environment.production.ts`.

---

## 4. Firebase App Hosting (Hybrid SSR / Full SSR)

### Option A: Firebase Console UI (Recommended)

Configure per-backend overrides directly in the Firebase Console without hardcoding staging or preview URLs in Git:

1. Open **Firebase Console** → **App Hosting** → select your backend.
2. Go to **Settings** → **Environment**.
3. Add a new variable:
   - **Variable**: `SITE_URL`
   - **Value**: `https://staging.example.com`
4. _(Optional — to also allow the backend's default `.hosted.app` URL or extra aliases alongside your custom domain)_ Add:
   - **Variable**: `NG_ALLOWED_HOSTS`
   - **Value**: `my-backend--my-project.us-central1.hosted.app` (comma-separated for multiple hosts)
5. Save and trigger a **new rollout** (rebuild) so the updated origin is baked into prerendered HTML and the SSR bundle.

> [!NOTE]
> Environment variables added in the Firebase Console are automatically available at both **build time** and **run time** (there is no separate `Availability` picker in the UI) and take precedence over values in `apphosting.yaml`.

### Option B: `apphosting.yaml` (Git-Tracked Alternative)

If you prefer version-controlled configuration, uncomment or add `SITE_URL` in `apphosting.yaml` (or an environment-specific file such as `apphosting.staging.yaml`):

```yaml
env:
  - variable: SITE_URL
    value: 'https://staging.example.com'
    availability:
      - BUILD
      - RUNTIME
  - variable: NG_ALLOWED_HOSTS
    value: 'my-backend--my-project.us-central1.hosted.app'
    availability:
      - RUNTIME
```

`SITE_URL` is evaluated at build time (`BUILD`) via Angular CLI `--define` (for prerendered HTML and the SSR bundle) and at runtime (`RUNTIME`) by `src/server/create-starter-server.ts` (invoked by `src/server.ts`, covering `/robots.txt`, `/sitemap.xml`, `AngularNodeAppEngine`'s `allowedHosts`, and SSR `APP_CORE_CONFIG` via `REQUEST_CONTEXT` / `provideServerAppCoreConfig()`). `NG_ALLOWED_HOSTS` adds any additional exact hostnames (such as the backend's default `.hosted.app` domain) without opening shared wildcards like `*.hosted.app`.

---

## 5. Changing the Default Production Domain (Rebranding)

To permanently change the default production domain across the repository:

- **Initial project bootstrap**: Run `npm run init:project` interactively (or pass all required non-interactive flags `--name`, `--title`, `--domain`, `--org` — see [starter-reuse-guide.md](./starter-reuse-guide.md)), which updates `src/environments/environment.production.ts`, `angular.json` (`security.allowedHosts`), `src/app/config/app-core.config.ts` (`appId`), `public/robots.txt`, and `public/sitemap.xml` together.
- **Updating an already-initialized project**:
  1. Update `src/environments/environment.production.ts` (`siteUrl: resolveSiteUrl('https://<your-domain>')`).
  2. Update `angular.json` (`security.allowedHosts`).
  3. Run `npm run sync:seo-files` to automatically synchronize `public/robots.txt` and `public/sitemap.xml`.

Then run `npm run verify:docs-sync` to confirm all domain references match.

---

## 6. Verification Checklist

After building or deploying with a custom `SITE_URL`, verify:

1. **HTML SEO tags**: Inspect page source (or `curl -s https://<your-domain>/`) and confirm:
   - `<link rel="canonical" href="https://<your-domain>/">` uses the expected origin.
   - `<meta property="og:url">` and `<meta property="og:image">` use the expected origin.
   - When indexing is enabled (`ALLOW_SEARCH_INDEXING=true`), `<link rel="alternate" hreflang="...">` URLs use the expected origin.
2. **Invalid URL guard**: Passing a malformed value (such as `SITE_URL=not-a-url`) fails fast in `scripts/build-app.mjs` before Angular compilation starts.
3. **Production domain sync**: After changing the permanent default domain, run `npm run verify:docs-sync` to confirm `environment.production.ts`, `public/robots.txt`, and `public/sitemap.xml` stay in sync.
