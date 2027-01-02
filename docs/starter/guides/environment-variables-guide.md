# Build, Runtime & Deployment Environment Variables (`environment-variables-guide.md`)

Central reference for every environment variable, GitHub Actions repository variable, and secret used during local builds, Express SSR runtime, E2E testing, and CI/CD deployments.

> For deep-dive operational instructions on specific controls, see [`site-url-guide.md`](./site-url-guide.md), [`search-indexing-guide.md`](./search-indexing-guide.md), [`release-guide.md`](./release-guide.md), and [`ssr-and-deployment.md`](../specs/ssr-and-deployment.md).

---

## 1. Build-Time Environment Variables (`scripts/build-app.mjs`)

Forwarded to Angular CLI via `--define` without mutating tracked Git files across `npm run build`, `build:ssr`, `build:static`, and `build:spa`.

| Variable                | Values / Format                                | Default                                   | Purpose                                                                                                                                     |
| ----------------------- | ---------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `SITE_URL`              | Valid `http://` or `https://` origin (no path) | `environment.{development,production}.ts` | Overrides `APP_SITE_URL` for canonical/OG/`hreflang` URLs and rewrites built `dist/app/browser/{robots.txt,sitemap.xml}` (`site-url-guide`) |
| `ALLOW_SEARCH_INDEXING` | `true` / `false` / `1` / `0` / `yes` / `no`    | `false` (dev), `true` (prod)              | Overrides `APP_ALLOW_SEARCH_INDEXING` to emit `<meta name="robots" content="noindex, nofollow">` site-wide when `false`                     |

---

## 2. Express SSR Runtime Environment Variables (`src/server/create-starter-server.ts` via `src/server.ts`)

Applied at runtime when serving `dist/app/server/server.mjs` (Firebase App Hosting, Cloud Run, or Node.js).

| Variable                | Values / Format                                         | Default                                           | Purpose                                                                                                                              |
| ----------------------- | ------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `PORT`                  | TCP port number (e.g., `4000`, `8080`)                  | `4000`                                            | HTTP listen port for Express SSR server                                                                                              |
| `SITE_URL`              | Valid `http://` or `https://` origin                    | Built `APP_CORE_CONFIG_VALUE.siteUrl`             | Overrides runtime origin for `/robots.txt`, `/sitemap.xml`, `allowedHosts`, and SSR `APP_CORE_CONFIG` (`provideServerAppCoreConfig`) |
| `NG_ALLOWED_HOSTS`      | Comma-separated hostnames (e.g., `localhost,127.0.0.1`) | Production `siteUrl` hostname                     | Adds extra allowed `Host` headers for Angular SSR (`AngularNodeAppEngine`) without editing `angular.json`                            |
| `ALLOW_SEARCH_INDEXING` | `true` / `false` / `1` / `0` / `yes` / `no`             | Built `APP_CORE_CONFIG_VALUE.allowSearchIndexing` | Emits `X-Robots-Tag: noindex, nofollow` and updates SSR `APP_CORE_CONFIG` `<meta name="robots">` at runtime (no rebuild required)    |

> [!NOTE]
> `npm run serve:ssr:app` defaults `NG_ALLOWED_HOSTS` to `localhost,127.0.0.1` for local SSR smoke testing.

---

## 3. GitHub Actions CI/CD Variables & Secrets

Configure these under **Repository Settings → Secrets and variables → Actions** (`.github/workflows/release.yml`, `deploy-firebase-hosting.yml`, `deploy-firebase-apphosting.yml`, `deploy-github-pages.yml`, `deploy-cloudflare.yml`).

### Repository Variables (`vars.*`)

| Name                                     | Values / Format                             | Default   | Workflow(s)                                                                       | Purpose                                                                                                             |
| ---------------------------------------- | ------------------------------------------- | --------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `DEPLOY_FIREBASE_HOSTING`                | `true` or `1` (case-insensitive)            | _(off)_   | `release.yml`                                                                     | Opt-in toggle to run `deploy-firebase-hosting.yml` on `v*` tag releases                                             |
| `FIREBASE_HOSTING_BUILD_MODE`            | `static` or `spa`                           | `static`  | `release.yml`                                                                     | Build mode passed to `deploy-firebase-hosting.yml` during tag releases                                              |
| `FIREBASE_HOSTING_SITE_URL`              | Valid `https://` origin                     | _(none)_  | `deploy-firebase-hosting.yml`                                                     | Optional Firebase Hosting-specific `SITE_URL` override (takes precedence over `SITE_URL`)                           |
| `FIREBASE_HOSTING_ALLOW_SEARCH_INDEXING` | `true` / `false` / `1` / `0`                | _(none)_  | `deploy-firebase-hosting.yml`                                                     | Optional Firebase Hosting-specific `ALLOW_SEARCH_INDEXING` override (takes precedence over `ALLOW_SEARCH_INDEXING`) |
| `FIREBASE_PROJECT_ID`                    | Firebase Project ID                         | _(none)_  | `deploy-firebase-hosting.yml`                                                     | Target Firebase Project ID (takes precedence over `secrets.FIREBASE_PROJECT_ID`)                                    |
| `DEPLOY_FIREBASE_APP_HOSTING`            | `true` or `1` (case-insensitive)            | _(off)_   | `release.yml`                                                                     | Opt-in toggle to run `deploy-firebase-apphosting.yml` on `v*` tag releases                                          |
| `DEPLOY_GITHUB_PAGES`                    | `true` or `1` (case-insensitive)            | _(off)_   | `release.yml`                                                                     | Opt-in toggle to run `deploy-github-pages.yml` on `v*` tag releases                                                 |
| `GITHUB_PAGES_BUILD_MODE`                | `static` or `spa`                           | `static`  | `release.yml`                                                                     | Build mode passed to `deploy-github-pages.yml` during tag releases                                                  |
| `DEPLOY_CLOUDFLARE`                      | `true` or `1` (case-insensitive)            | _(off)_   | `release.yml`                                                                     | Opt-in toggle to run `deploy-cloudflare.yml` on `v*` tag releases                                                   |
| `CLOUDFLARE_DEPLOY_TARGET`               | `workers` or `pages`                        | `workers` | `release.yml`, `deploy-cloudflare.yml`                                            | Cloudflare deployment target (`workers` = Workers with Static Assets, `pages` = Cloudflare Pages)                   |
| `CLOUDFLARE_BUILD_MODE`                  | `static` or `spa`                           | `static`  | `release.yml`, `deploy-cloudflare.yml`                                            | Build mode passed to `deploy-cloudflare.yml` (`static` = Prerendered SSG, `spa` = Pure SPA)                         |
| `CLOUDFLARE_PROJECT_NAME`                | Worker name or Pages project name           | _(none)_  | `deploy-cloudflare.yml`                                                           | Target Cloudflare Worker name or Pages project name (can also be stored as a Secret or workflow input)              |
| `CLOUDFLARE_ACCOUNT_ID`                  | Cloudflare Account ID                       | _(none)_  | `deploy-cloudflare.yml`                                                           | Target Cloudflare Account ID (takes precedence over `secrets.CLOUDFLARE_ACCOUNT_ID`)                                |
| `CLOUDFLARE_PAGES_BRANCH`                | Git branch name (e.g., `main`)              | `main`    | `deploy-cloudflare.yml`                                                           | Target branch passed to `wrangler pages deploy` when `deploy_target` is `pages`                                     |
| `CLOUDFLARE_SITE_URL`                    | Valid `https://` origin                     | _(none)_  | `deploy-cloudflare.yml`                                                           | Optional Cloudflare-specific `SITE_URL` override (takes precedence over `SITE_URL`)                                 |
| `CLOUDFLARE_ALLOW_SEARCH_INDEXING`       | `true` / `false` / `1` / `0`                | _(none)_  | `deploy-cloudflare.yml`                                                           | Optional Cloudflare-specific `ALLOW_SEARCH_INDEXING` override (takes precedence over `ALLOW_SEARCH_INDEXING`)       |
| `FIREBASE_APPHOSTING_BACKEND_ID`         | App Hosting backend ID (e.g., `my-backend`) | _(none)_  | `deploy-firebase-apphosting.yml`                                                  | Target Firebase App Hosting backend ID (can also be stored as a Secret or workflow input)                           |
| `SITE_URL`                               | Valid `https://` origin                     | _(none)_  | `deploy-firebase-hosting.yml`, `deploy-github-pages.yml`, `deploy-cloudflare.yml` | Build-time `SITE_URL` override for static/SPA deploys (GitHub Pages defaults to `steps.pages.outputs.origin`)       |
| `ALLOW_SEARCH_INDEXING`                  | `true` / `false` / `1` / `0`                | _(none)_  | `deploy-firebase-hosting.yml`, `deploy-github-pages.yml`, `deploy-cloudflare.yml` | Build-time `ALLOW_SEARCH_INDEXING` override for static/SPA deploys                                                  |

### Repository Secrets (`secrets.*`)

| Name                             | Workflow(s)                                                     | Purpose                                                                                                                |
| -------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `FIREBASE_SERVICE_ACCOUNT`       | `deploy-firebase-hosting.yml`, `deploy-firebase-apphosting.yml` | Raw Google Cloud Service Account JSON key (see IAM roles in [`release-guide.md`](./release-guide.md))                  |
| `FIREBASE_PROJECT_ID`            | `deploy-firebase-hosting.yml`, `deploy-firebase-apphosting.yml` | Target Firebase Project ID (secret fallback when `vars.FIREBASE_PROJECT_ID` is unset in `deploy-firebase-hosting.yml`) |
| `FIREBASE_APPHOSTING_BACKEND_ID` | `deploy-firebase-apphosting.yml`                                | Optional secret fallback if not configured as a repository Variable                                                    |
| `CLOUDFLARE_API_TOKEN`           | `deploy-cloudflare.yml`                                         | Scoped Cloudflare API token with **Workers Scripts: Edit** (for `workers`) and/or **Cloudflare Pages: Edit** (`pages`) |
| `CLOUDFLARE_ACCOUNT_ID`          | `deploy-cloudflare.yml`                                         | Target Cloudflare Account ID (secret fallback when `vars.CLOUDFLARE_ACCOUNT_ID` is unset)                              |
| `CLOUDFLARE_PROJECT_NAME`        | `deploy-cloudflare.yml`                                         | Optional secret fallback for the Cloudflare Worker or Pages project name                                               |

_(GitHub automatically provides `GITHUB_TOKEN`, `GITHUB_REF_NAME`, and `GITHUB_REPOSITORY` for release creation and `scripts/generate-release-notes.mjs`.)_

---

## 4. E2E & Testing Environment Variables (`playwright.config.ts`)

| Variable             | Values / Format                               | Default                 | Purpose                                                                                           |
| -------------------- | --------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------- |
| `E2E_PORT`           | TCP port number                               | `4205`                  | Local Express SSR port started by Playwright `webServer`                                          |
| `E2E_BASE_URL`       | Full origin URL (e.g., `https://staging.app`) | `http://127.0.0.1:4205` | Runs Playwright tests against an already-running or remote URL (skips starting local `webServer`) |
| `PLAYWRIGHT_CHANNEL` | Browser channel (e.g., `chrome`, `msedge`)    | Auto-detected           | Overrides browser channel locally when bundled Playwright Chromium is not installed               |
| `CI`                 | Any truthy value (set automatically in CI)    | _(unset)_               | Enables `forbidOnly`, 2 retries, 2 workers, and GitHub + HTML reporters in `playwright.config.ts` |

---

## 5. Quick Usage Examples

### Local Shell (PowerShell)

```pwsh
$env:SITE_URL = "https://staging.example.com"
$env:ALLOW_SEARCH_INDEXING = "false"
npm run build:static
```

### Local Shell (Linux / macOS)

```bash
SITE_URL=https://staging.example.com ALLOW_SEARCH_INDEXING=false npm run build:static
PORT=4000 NG_ALLOWED_HOSTS=localhost,127.0.0.1 node dist/app/server/server.mjs
```

### Firebase App Hosting (`apphosting.yaml` or Firebase Console)

Configure per-backend `SITE_URL`, `NG_ALLOWED_HOSTS`, and `ALLOW_SEARCH_INDEXING` under **Firebase Console → App Hosting → Settings → Environment** (applies to both `BUILD` and `RUNTIME` automatically) or in `apphosting.yaml`.
