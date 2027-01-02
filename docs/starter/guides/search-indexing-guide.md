# Search Engine Indexing Control Guide (`search-indexing-guide.md`)

Operational guide for disabling or re-enabling search engine indexing site-wide during pre-launch, staging, or maintenance windows using `allowSearchIndexing` and the `ALLOW_SEARCH_INDEXING` environment variable.

> For a central table of all build, SSR runtime, and CI/CD environment variables, see [`environment-variables-guide.md`](./environment-variables-guide.md).

## 1. How It Works

Search indexing is controlled by a single boolean flag (`allowSearchIndexing`) that flows from environment configuration into `APP_CORE_CONFIG`, `SeoService`, and Express SSR middleware:

1. **Environment Defaults**:
   - `src/environments/environment.base.ts` (used by local dev / `environment.development.ts`): defaults to `false` so non-production builds are safe by default.
   - `src/environments/environment.production.ts`: defaults to `true`.
   - `src/app/config/app-core.config.ts`: sets `APP_CORE_CONFIG_VALUE.allowSearchIndexing = environment.allowSearchIndexing`.
2. **Build-Time Override (`ALLOW_SEARCH_INDEXING`)**:
   - `scripts/build-app.mjs` (invoked by `npm run build`, `build:ssr`, `build:static`, and `build:spa`) reads `process.env.ALLOW_SEARCH_INDEXING` (`true`/`false`/`1`/`0`/`yes`/`no`) and forwards `--define APP_ALLOW_SEARCH_INDEXING=<bool>` to Angular CLI without modifying tracked Git files.
   - Works identically across **Hybrid SSR**, **Full SSR**, **Prerendered SSG**, and **Pure SPA** builds.
3. **SSR Runtime Override (`ALLOW_SEARCH_INDEXING`)**:
   - `src/server/create-starter-server.ts` (invoked by `src/server.ts`) reads `process.env['ALLOW_SEARCH_INDEXING']` via `resolveRuntimeAllowSearchIndexing()` and forwards it both to `security-headers.middleware.ts` (`X-Robots-Tag: noindex, nofollow`) and via `REQUEST_CONTEXT` into `provideServerAppCoreConfig()` (`app.config.server.ts`), so dynamic SSR HTML `<meta name="robots">` and `X-Robots-Tag` headers stay in sync immediately without rebuilding.

### What Changes When Indexing Is Disabled (`false`)

- **Every rendered HTML page (`SeoService`)**: emits `<meta name="robots" content="noindex, nofollow">` and omits `<link rel="alternate" hreflang="...">` links.
- **Every Express SSR response (`security-headers.middleware.ts`)**: emits HTTP header `X-Robots-Tag: noindex, nofollow` (covering HTML, static assets, `sitemap.xml`, and any route that does not call `SeoService`).
- **Why `public/robots.txt` is NOT set to `Disallow: /`**: Search engines (including Googlebot) must be allowed to crawl a URL in order to read `noindex` meta tags and `X-Robots-Tag` headers. Blocking crawlers in `robots.txt` prevents them from seeing `noindex`, which can leave linked URLs visible in public search results.

### Precedence Order

| Scope                       | Highest Priority                                                  | Fallback                                               |
| --------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------ |
| HTML `<meta name="robots">` | Runtime SSR `ALLOW_SEARCH_INDEXING` (or build-time for prerender) | `environment.{development,production}.ts` default      |
| Express SSR `X-Robots-Tag`  | Runtime `ALLOW_SEARCH_INDEXING` env                               | Build-time `APP_CORE_CONFIG_VALUE.allowSearchIndexing` |
| Per-page `SeoPageOptions`   | `noIndex: true` (e.g., 404 NotFoundPage)                          | Site-wide `allowSearchIndexing`                        |

---

## 2. Local & CLI Usage

### Windows (PowerShell)

```pwsh
$env:ALLOW_SEARCH_INDEXING = "false"
npm run build:static
```

To clear the override in the current PowerShell session:

```pwsh
Remove-Item Env:ALLOW_SEARCH_INDEXING
```

### Linux / macOS / CI Shells

```bash
ALLOW_SEARCH_INDEXING=false npm run build
ALLOW_SEARCH_INDEXING=false npm run build:static
```

---

## 3. GitHub Actions / Classic Firebase Hosting

`.github/workflows/deploy-firebase-hosting.yml` automatically passes the repository variable `vars.ALLOW_SEARCH_INDEXING` into the static build step.

1. Open your GitHub repository → **Settings** → **Secrets and variables** → **Actions**.
2. Select the **Variables** tab (not **Secrets**).
3. Click **New repository variable**:
   - **Name**: `ALLOW_SEARCH_INDEXING`
   - **Value**: `false`
4. Trigger a deployment (or release). Every generated static/prerendered HTML file will include `<meta name="robots" content="noindex, nofollow">`.
5. When ready for public launch, set `ALLOW_SEARCH_INDEXING` to `true` (or delete the variable) and redeploy.

---

## 4. Firebase App Hosting (Hybrid SSR / Full SSR)

### Option A: Firebase Console UI (Recommended)

Configure per-backend indexing overrides directly in the Firebase Console without editing tracked files in Git:

1. Open **Firebase Console** → **App Hosting** → select your backend.
2. Go to **Settings** → **Environment**.
3. Add a new variable:
   - **Variable**: `ALLOW_SEARCH_INDEXING`
   - **Value**: `false` (or `true` to re-enable indexing)
4. Save and trigger a **new rollout** so both build-time HTML `<meta name="robots">` tags and runtime `X-Robots-Tag` headers reflect the change.

> [!NOTE]
> Environment variables added in the Firebase Console are automatically available at both **build time** and **run time** (there is no separate `Availability` picker in the UI) and take precedence over values in `apphosting.yaml`.

### Option B: `apphosting.yaml` (Git-Tracked Alternative)

If you prefer version-controlled configuration, uncomment or add `ALLOW_SEARCH_INDEXING` in `apphosting.yaml` (or an environment-specific file such as `apphosting.staging.yaml`):

```yaml
env:
  - variable: ALLOW_SEARCH_INDEXING
    value: 'false'
    availability:
      - BUILD
      - RUNTIME
```

- `BUILD` injects `<meta name="robots" content="noindex, nofollow">` into prerendered and SSR HTML bundles.
- `RUNTIME` emits `X-Robots-Tag: noindex, nofollow` on every SSR HTTP response.
- To re-enable indexing for production, set `value: 'true'` (or remove the override) and deploy.

---

## 5. Google Cloud Run (Standalone SSR)

To toggle `X-Robots-Tag: noindex, nofollow` at runtime without rebuilding the container image:

### Google Cloud Console

1. Open **Cloud Run** and select your service.
2. Click **Edit & deploy new revision** → **Container(s)** → **Variables & Secrets**.
3. Add environment variable `ALLOW_SEARCH_INDEXING` = `false` and click **Deploy**.

### `gcloud` CLI

```bash
# Disable indexing at runtime
gcloud run services update <SERVICE_NAME> \
  --region <REGION> \
  --update-env-vars ALLOW_SEARCH_INDEXING=false

# Re-enable indexing (restore build default)
gcloud run services update <SERVICE_NAME> \
  --region <REGION> \
  --remove-env-vars ALLOW_SEARCH_INDEXING
```

> [!NOTE]
> Runtime-only overrides on Cloud Run immediately control the `X-Robots-Tag` HTTP header on all responses. If you also want `<meta name="robots" content="noindex, nofollow">` inside prerendered HTML files, build the image with `ALLOW_SEARCH_INDEXING=false`.

---

## 6. Verification Checklist

After deploying with `ALLOW_SEARCH_INDEXING=false`, verify:

1. **HTML meta tag**: Inspect page source (or `curl -s https://<your-domain>/`) and confirm:
   - `<meta name="robots" content="noindex, nofollow">` is present.
   - `<link rel="alternate" hreflang="...">` tags are omitted.
2. **SSR HTTP header** (Hybrid/Full SSR): Run `curl -I https://<your-domain>/` and confirm `X-Robots-Tag: noindex, nofollow` is returned.
3. **Production re-enable check**: After switching back to `true` (or removing the override) and redeploying, confirm normal indexable pages emit `<meta name="robots" content="index, follow, max-image-preview:large">` with `X-Robots-Tag` absent (while `/does-not-exist` 404 still emits `noindex, nofollow`) and `hreflang` links are present.
