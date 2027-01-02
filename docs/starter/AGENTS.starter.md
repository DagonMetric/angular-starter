# Starter Engineering Rules (`docs/starter/AGENTS.starter.md`)

> Reusable always-on AI agent and developer engineering rules shared by `angular-starter` and every project derived from it. Project-specific context and domain rules live in the root [`AGENTS.md`](../../AGENTS.md).

## Upstream-First Starter Sync & Anti-Duplication Policy (Derived Projects — Mandatory)

When working inside a **derived project** created from `angular-starter` (detectable by `starter-sync.lock.json` or `starter-sync.config.json`):

- **Check Starter Catalog First (Zero Duplicate Implementations)**: Before creating ANY new service, component, pipe, directive, DI token, utility, interceptor, layout feature, SCSS mixin/token, generic i18n key, Express SSR middleware, or build/sync script, **ALWAYS inspect [`docs/starter/starter-catalog.md`](./starter-catalog.md)** (and `docs/starter/{services,components,layouts}/README.md`) to check what `angular-starter` already provides. **NEVER build a duplicate implementation** of an existing starter capability (e.g., browser/storage tokens, i18n/date/number/digit formatters, theme/text-size/language/cookie-consent/SEO/logger/notification/error-handling/scroll-spy/route-announcer services, switchers, loading bar, settings dialog, or SSR middleware).
- **Read-Only Starter Layer**: Treat every file and directory listed under `include` in `starter-sync.config.json` (`src/app/core/`, starter components under `src/app/shared/components/`, `src/app/layouts/starter-layout/`, reusable SCSS foundation files in `src/app/styles/`, `src/server/create-starter-server.ts`, starter middleware under `src/server/middleware/`, `docs/starter/`, starter skills, and starter scripts) as **read-only**. Never edit them directly in a derived project, and never copy-paste, fork, or create parallel wrapper clones of starter code just to work around the read-only rule.
- **New Non-Project-Specific / Common Reusable Code Goes Upstream First**: When a derived project needs a **new** service, component, pipe, directive, utility, DI token, interceptor, layout capability, SCSS token/mixin, generic UI translation key, Express middleware, or build/sync script that is **non-project-specific / brand-agnostic / commonly reusable across projects**:
  1. **Do NOT implement it inside the derived project.** Stop and clearly instruct/notify the user (or switch to the `angular-starter` upstream repository).
  2. Implement the reusable code, unit tests, synchronized docs (including `docs/starter/starter-catalog.md` and `docs/starter/{services,components,layouts}/`), and `starter-sync.config.json` entry in **`angular-starter`** and commit it there.
  3. Pull the updated starter files into the derived project using `npm run sync:starter` (or `npm run sync:starter -- --source ../angular-starter` for local testing before pushing).
- **Modifications & New Reusable Features on Existing Starter Code Go Upstream First**: Whenever an existing starter service, shared component, master layout, token, utility, i18n base dictionary, SCSS foundation partial, SSR middleware, starter script, or starter doc needs a bug fix, modification, or new reusable feature/option, follow the exact same upstream-first workflow: **implement it in `angular-starter` first**, commit it there, and sync it downstream via `npm run sync:starter`.
- **No Local Workarounds in `hybridReview` Files or `scripts/<project-slug>/`**: Even though `hybridReview` files (`src/server.ts`, `firebase.json`, `src/app/app.config.ts`, `src/app/styles/_fonts.scss`, `.github/workflows/*`) and `scripts/<project-slug>/` are editable locally, **NEVER use them to work around bugs or missing brand-agnostic optimizations (SEO, SSR, caching, compression, CSP, Trusted Types, a11y, CI, or build-head optimization) in starter-owned layers** (e.g., adding wrapper middleware in `src/server.ts` instead of configuring `createStarterServer()` or updating `src/server/middleware/*`, or writing a generic HTML/404 post-build script in `scripts/<project-slug>/` instead of extending `scripts/`). Whenever an audit or optimization pass uncovers a reusable improvement or starter bug, **STOP and notify the user** to land the fix in `angular-starter` upstream first (or backport it before finishing the task), then sync downstream via `npm run sync:starter`. Automated checks in `npm run sync:starter -- --check` and `npm run verify:docs-sync` flag common local workarounds unless annotated with `// starter-override: <ADR>`.
- **What Belongs Locally in a Derived Project**: Implement code directly inside the derived project **ONLY** when it is strictly **project-specific / domain-specific** — such as product feature pages (`src/app/pages/`), domain modules and business API services (`src/app/features/<domain>/`, `src/app/services/`), project-specific UI components/pipes/directives, project brand configuration & i18n overlays (`src/app/config/`), brand theme palettes/assets (`src/app/styles/_theme*.scss`, `public/`, `media-files/`), project docs (`docs/project/`), project scripts (`scripts/<project-slug>/`), and project AI skills (`.agents/skills/<project-prefix>-*/`).
- **Automated Drift Check**: Run `npm run sync:starter -- --check` to verify no starter-owned file was modified locally without syncing from `angular-starter`. If a project genuinely must fork a specific file as a last resort, add it to `exclude` in `starter-sync.config.json` and document the reason in an ADR under `docs/project/decisions/`.
- **AI Skills Naming**: Keep all skills directly under `.agents/skills/<skill-name>/SKILL.md` (1-level deep so AI agents auto-discover them). Prefix derived-project skills with `<project-prefix>-<skill-name>/` so they stay cleanly separated from starter skills listed in `starter-sync.config.json`.
- **Project-Specific Scripts Naming**: Keep starter-owned scripts directly under `scripts/` (listed in `starter-sync.config.json`). Place all project-specific scripts and their Node tests inside a dedicated subfolder `scripts/<project-slug>/` (using the unscoped `package.json` `name` or project folder name, e.g., `scripts/my-app/build-content.mjs` and `scripts/my-app/build-content.test.mjs`) so they never mix with starter scripts.

## Media & Image Asset Archiving Policy (Mandatory)

Before modifying, regenerating, or overwriting **any existing image or media asset** (including SVG, PNG, JPG, WebP, AVIF, ICO, or editable artwork under `media-files/` or `public/`):

1. **Archive Before Overwriting**: Copy the existing image file into `media-files/archives/` **before** replacing it.
2. **Versioned Backup Filenames**: Include an incrementing version suffix in the archived filename using `<basename>-v<n>.<ext>` (e.g., `media-files/archives/footer-divider-v1.svg`, `media-files/archives/hero-it-flow-v2.svg`). Always check `media-files/archives/` first and use the next unused version number (`v1`, `v2`, `v3`, …) so previous backups are never overwritten.
3. **Keep Source & Served Copies Synchronized**: Whenever an active image is updated, keep both its source copy under `media-files/` and its served asset under `public/` in sync.

## Architecture & Folder Structure

Strictly separate reusable, brand-agnostic layers from project-specific configuration and pages:

- `src/app/config/` — Project-specific brand metadata, site config, navigation, and Zod-validated config tokens.
- `src/app/core/` — Brand-agnostic infrastructure: SSR-safe tokens (`core/tokens/browser-tokens.ts`), reusable single-responsibility services (`core/services/`), consent-gated analytics adapters (`core/analytics/`), starter base i18n dictionaries (`core/i18n/`), and interceptors (`core/interceptors/`).
- `src/app/layouts/` — Pluggable route-level page shells using `<ng-content>` and `<router-outlet>`.
- `src/app/shared/` — Pure reusable UI components, directives, and pipes driven by `input()` / `model()` and CSS custom properties.
- `src/app/styles/` — Reusable SCSS design system (tokens, theme bridge, mixins, base, print; configured in `stylePreprocessorOptions.includePaths`).
- `src/app/pages/` — Project-specific routed page components.
- `src/server/` — Starter-owned Express SSR server factory (`src/server/create-starter-server.ts`) and reusable middleware under `src/server/middleware/` (security headers, caching, compression, error handler, html-head, redirects, SEO files).
- `docs/project/` — Project-specific documentation (`prd.md`, `decisions/`, `team-context/`, `handoffs/`).
- `docs/starter/` — Starter-owned reference documentation (`AGENTS.starter.md`, `specs/`, `services/`, `components/`, `layouts/`, `guides/`, `templates/`).
- `scripts/` — Starter-owned build, sync, and release scripts (`scripts/*.mjs`); place project-specific scripts and tests under `scripts/<project-slug>/` (unscoped package name or project folder name).

## TypeScript Best Practices

- Use strict type checking.
- Prefer type inference when the type is obvious.
- Avoid the `any` type; use `unknown` when type is uncertain.
- Do NOT use deprecated APIs, symbols, or overloads across TypeScript, Angular, RxJS, DOM, Node, or third-party libraries (enforced by `@typescript-eslint/no-deprecated` via `tseslint.configs.strictTypeChecked` in `eslint.config.js`); always use the current non-deprecated replacement.

## ESLint, Naming & Formatting Conventions

- Component class names must end with `Page` (for routed page components) or `Component` (for reusable components) per `eslint.config.js`.
- Use `app-` kebab-case element selectors for components and `app` camelCase attribute selectors for directives.
- Do NOT prefix TypeScript interfaces with `I`; use inline `type` imports (`consistent-type-imports`) and follow `sort-imports` (`ignoreDeclarationSort: true`).
- Do NOT use `console.*` (`no-console`) or CommonJS globals (`__filename`, `__dirname`, `require`, `module`, `exports`).
- Format code according to `prettier.config.js` (`printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`).

## Angular Best Practices

- Always use standalone components over NgModules.
- Must NOT set `standalone: true` inside Angular decorators (default in Angular v20+).
- Do NOT set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly (`OnPush` is the default in Angular v22+).
- Use signals for state management.
- Implement lazy loading for feature routes.
- Do NOT use the `@HostBinding` and `@HostListener` decorators; put host bindings inside the `host` object of `@Component` or `@Directive`.
- Use `NgOptimizedImage` for all static images (not applicable to inline base64 images).

## SEO, Performance, SSR, Accessibility & CSP Best Practices (Mandatory)

Every page, component, service, layout, stylesheet, and Express middleware written or modified by developers or AI agents MUST be optimized across all five pillars (detailed specs live in [`docs/starter/specs/`](./specs/README.md)):

### SSR & Incremental Hydration

- Keep all components and services SSR-safe: never access `window`, `document`, `localStorage`, or `navigator` directly during server rendering. Reuse `WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR` (`src/app/core/tokens/browser-tokens.ts`), Angular's `DOCUMENT` token, `isPlatformBrowser`, or `afterNextRender`.
- **Zero-Flicker & Deterministic SSR**: Server HTML and hydrated browser output must match identically on first paint (e.g., format SSR timestamps in explicit `UTC` rather than flashing UTC → local time via `afterNextRender`; avoid `Math.random()`, unguarded timezone formatting, or client-only initial DOM swaps).
- **Angular v22+ Hydration**: `provideClientHydration()` enables Incremental Hydration and Event Replay by default (never add deprecated `withIncrementalHydration()` or deprecated `withFetch()`). Use `@defer (on idle; hydrate on viewport)` (or `hydrate on interaction`) for heavy below-the-fold interactive sections so they SSR cleanly without hydrating JS prematurely, and defer non-critical client-only overlays behind `@defer (when isBrowser)`.
- **Runtime SSR Parity**: Forward runtime `SITE_URL` and `ALLOW_SEARCH_INDEXING` overrides from `src/server.ts` into `provideServerAppCoreConfig()` (`src/app/app.config.server.ts`) via `REQUEST_CONTEXT` so SSR HTML metadata always matches runtime Express headers. Use production-safe Express error handling (`error-handler.middleware.ts`, no stack traces, `Cache-Control: no-store`) and Brotli/Gzip compression (`compression.middleware.ts`, without emitting `ETag` on nonce-injected HTML).

### Performance & Core Web Vitals (LCP, INP, CLS)

- **Zero-CLS Layout Stability**: Provide intrinsic `width`/`height` via `NgOptimizedImage` (and `priority` on the above-the-fold LCP image; `loading="eager"` on small chrome logos), use `table-layout: fixed` with explicit column widths on data/info tables, use `minmax(min(<size>, 100%), 1fr)` on CSS grids so `320px` viewports with large text never overflow, and size `@defer` `@placeholder` blocks to match rendered height.
- **Fast First Paint (FCP/LCP)**: Keep the anti-FOUC script inlined in `src/index.html` (`npm run sync:appearance-init`) with `nonce="__CSP_NONCE__"` to avoid an extra cold-load blocking RTT, let `scripts/build-app.mjs` (build time) and `src/server/middleware/html-head.middleware.ts` (SSR runtime) inject locale-aware `<link rel="preload" as="font" type="font/woff2" crossorigin>` hints (body `400` + heading `600` weights, or variable `*-wght-normal-*` font), early top-toolbar brand logo `<link rel="preload" as="image">` hints (with responsive `media` queries when `<picture class="brand-link__picture">` is rendered), `<link rel="modulepreload">` for lazy non-default i18n chunks, pre-compressed `.br`/`.gz` SSR static assets, and hoist SEO/JSON-LD tags before inlined `<style>` tags, and keep `styles.inlineCritical: false` (critical CSS inlining emits CSP-blocked `onload` handlers and can flash M3 `light-dark()` surfaces).
- **Lean Bundles**: Lazy-load feature routes, on-demand dialogs (`import(...)`), optional topbar controls (`@defer`), and large non-default i18n dictionaries (`provideTranslationLoader`). Keep Zod out of browser production bundles (`provideAppCoreConfig` uses pure TS types while `app-core-config.schema.ts` validates lazily in SSR & tests), keep self-hosted fonts (`font-display: optional` for text, subsetted `material-symbols-outlined.woff2` via `npm run sync:icons-font`), and stay within `angular.json` bundle budgets.

### SEO

- Every routed page must call `SeoService.updatePageMeta(...)` reactively on `languageService.language()` with an accurate `<title>`, meta description, canonical path, Open Graph, and connected JSON-LD `@graph` (or `noIndex: true`, `openGraph: false`, `jsonLd: false` on error/404 pages).
- Maintain semantic landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`), a single `<h1>`, logical heading order (`h1` → `h2` → `h3`), `rel="nofollow"` on preference/dialog query-param links, and clean print styling (`.no-print`).
- Strip BCP-47 Unicode/private extensions (e.g., `-u-nu-mymr`) when formatting Open Graph `og:locale` / `og:locale:alternate` (`my_MM`, never `my_MM_u_nu_mymr`).
- Register all static/localized routes in `src/app/app.routes.server.ts`, `src/app/app.routes.server.static.ts`, and `public/sitemap.xml`, and keep `robots.txt` (`Allow: /` even when `noindex` is active) and `sitemap.xml` (`<lastmod>` + route coverage) synchronized via `npm run sync:seo-files`.

### Accessibility (WCAG 2.2 AA)

- Must pass all automated Axe checks (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice`) across light and dark modes in real browsers (`npm run e2e`).
- **Screen Readers & ARIA**: Announce SPA route title transitions via `RouteAnnouncerService` (`LiveAnnouncer`); set `ariaModal: true` when opening `MatDialog`; pass `[displayWith]` on `MatSlider` for localized `aria-valuetext`; use `role="menuitemradio"` + `[attr.aria-checked]` + `<mat-menu [aria-label]>` for exclusive menu selectors; mark foreign-script labels with `[attr.lang]` (WCAG 3.1.2); mark decorative icons `aria-hidden="true"`; add screen-reader `(opens in a new tab)` hints on external `target="_blank"` links; use `[aria-label]` on `mat-dialog-close` buttons (because `MatDialogClose` binds `[attr.aria-label]` from its `aria-label` input).
- **Keyboard, Reflow, Motion & Contrast**: Support Skip-to-main-content focus transfer, dialog `Escape` focus restoration, WCAG 2.2 ≥ 24×24px minimum target sizes, WCAG 1.4.10 zero horizontal overflow at `320px` with `text-size=large`, WCAG 2.2.2 finite/pausable animations (`prefers-reduced-motion: reduce`), and Windows High Contrast fallbacks (`@media (forced-colors: active)`).

### CSP & Security

- **Strict Nonce / Hash CSP & Trusted Types**: Never add `'unsafe-inline'` scripts, `'unsafe-eval'`, `eval()`, `new Function()`, or inline HTML event handlers (`onclick=`, `onload=`). Keep Zod v4 in lazy `config({ jitless: true })` mode inside `app-core-config.schema.ts` (so browser production bundles ship zero Zod bytes and strict CSP never emits `script-src: eval` violations), enforce `trusted-types` + `require-trusted-types-for 'script'` by default in production SSR (`security-headers.middleware.ts`) and Static SSG (`firebase.json` + `sync-firebase-csp.mjs`), and route dynamic JSON-LD (`app#seo-json-ld`) and GA4 (`app#gtag`) sinks through `DEFAULT_TRUSTED_TYPES_POLICIES`.
- **SSR & Static Parity**: SSR uses per-request Web Crypto nonces (`security-headers.middleware.ts`, attribute-scoped `applyCspNonceToHtml`, `Cache-Control: private, no-store`, no `ETag`); Static SSG (`postbuild:static`) copies prerendered `/404/index.html` to `/404.html` via `npm run sync:static-404` and syncs exact inline script SHA-256 hashes and production analytics origins into `firebase.json` via `npm run sync:firebase-csp` (also run on `postbuild:spa`).
- **Hardened Transport & Headers**: Disable `X-Powered-By`, set `Cross-Origin-Resource-Policy: same-origin`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, expanded `Permissions-Policy`, HSTS on HTTPS, and `; Secure` on preference cookies over HTTPS. Validate all configured URLs (`safeUrlPathSchema`) and hostnames (`allowedHosts` / `NG_ALLOWED_HOSTS`).

## Components

- Keep components small and focused on a single responsibility.
- Use `input()` and `output()` functions instead of decorators.
- Use `model()` for two-way bound properties with `[(prop)]` syntax instead of pairing `input()` with `output()`.
- Use `computed()` for derived state.
- Use `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized.
- Prefer inline templates for small components.
- Prefer Signal Forms (`@angular/forms/signals`) for new forms; when not using Signal Forms, prefer Reactive Forms over Template-driven Forms.
- Do NOT use `ngClass` or `ngStyle`; use `class` and `style` bindings instead.
- Do NOT import `CommonModule`; import only the specific directives and pipes the template uses.
- When using external templates/styles, use paths relative to the component TS file.

## State Management & Templates

- Use signals for local component state and `computed()` for derived state; keep state transformations pure and predictable.
- Do NOT use `mutate` on signals; use `update` or `set` instead.
- Keep templates simple and use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`.
- Use the `async` pipe to handle observables.
- Do not assume globals like `new Date()` are available in templates.

## Localization & Site Terminology (`siteTerm`)

- **Starter Base + Project Overlay i18n Separation**: Keep generic starter shell/core/settings/cookie-consent/appearance keys in starter-owned `src/app/core/i18n/{en,my}.ts` (`STARTER_EN_TRANSLATIONS` / `STARTER_MY_TRANSLATIONS`, auto-synced via `npm run sync:starter` and read-only in derived projects). In derived projects, `src/app/config/i18n/{en,my}.ts` must spread `...STARTER_<LANG>_TRANSLATIONS` first and define only brand identity (`site.title`, `site.description`, `site.organizationName`, `site.logoAlt`), project-specific keys, and optional starter key overrides — never duplicate generic starter keys in `src/app/config/i18n/`. Add new reusable core/shared/layout keys to `angular-starter`'s `src/app/core/i18n/{en,my}.ts` first.
- **Check `APP_CORE_CONFIG.siteTerm` Before Generating Copy**: Before writing or updating user-facing copy, legal pages (Privacy/Terms), cookie consent text, SEO descriptions, onboarding text, or product docs, check `siteTerm` (`'website' | 'app'`, default `'website'`) and `siteTermLabel` (`{ websiteNameKey, appNameKey }`) in `src/app/config/app-core.config.ts`.
- **Use `{{siteTerm}}` in Localized Dictionaries**: In `src/app/config/i18n/*.ts` and co-located `*.i18n.ts`, use the built-in `{{siteTerm}}` placeholder instead of hardcoding `"website"`, `"site"`, `"app"`, or `"application"` whenever copy refers generically to the product itself. `LanguageService.translate()` and `translatePlural()` resolve `{{siteTerm}}` automatically from `APP_CORE_CONFIG.siteTerm` + `APP_CORE_CONFIG.siteTermLabel` (e.g., `'website'` / `'app'` in English and `'ဝက်ဘ်ဆိုက်'` / `'အက်ပ်'` in Myanmar).
- **Grammar-Safe Phrasing**: In English strings, pair `{{siteTerm}}` with determiners that work for both `"website"` and `"app"` — such as `"this {{siteTerm}}"`, `"the {{siteTerm}}"`, or `"our {{siteTerm}}"` — and **never** write `"a {{siteTerm}}"` (which produces `"a app"`). In Myanmar, `"ဤ{{siteTerm}}"` / `"{{siteTerm}}"` works cleanly for both `'ဝက်ဘ်ဆိုက်'` and `'အက်ပ်'`.
- **Static Prose Consistency**: When writing non-i18n prose (e.g., `README.md`, `docs/project/prd.md`, release notes, or static copy), consistently refer to the product according to the configured `APP_CORE_CONFIG.siteTerm` (`website` vs `app`).

### English-to-Myanmar Translation Rules

- **Single Source of Truth (SSOT)**: Before writing, translating, or reviewing any Myanmar (`my`) dictionaries (`src/app/config/i18n/my.ts`, `*.i18n.ts`), UI copy, tests, or documentation, consult and strictly follow the canonical glossary and constraints in [English-to-Myanmar Translation Rules (`docs/starter/specs/i18n.md`)](./specs/i18n.md#6-english-to-myanmar-translation-rules-ssot).
- **Mandatory Rules & Maintenance**: Always enforce the SSOT glossary (including `Angular Starter` → `အန်ဂူလာ စတက်တာ`, `Website` → `ဝက်ဘ်ဆိုက်` — never `ဝဘ်ဆိုဒ်`, `Site` → `ဆိုက်` — never `ဆိုဒ်`, and standard Unicode — never Zawgyi). Add or update all future `en` → `my` terminology rules in `docs/starter/specs/i18n.md` only so terminology stays in one place.

## Services & Reusability (White-Label Architecture)

- Design services around a single responsibility.
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+).
- Use the `inject()` function instead of constructor injection.
- **Zero Hardcoded Company / Brand Values**: Never hardcode company names, logo paths/dimensions, illustration/OG image paths, external website URLs, contact emails, or company-specific `localStorage` prefixes inside reusable services, layouts, or components.
- **Service-Owned Models**: Keep each reusable service's domain types and option interfaces co-located with that service (or in a dedicated model file per concern rather than mixing unrelated service models into a single shared file).
- **Project-Wide Code ↔ Docs Synchronization (Mandatory)**:
  - Treat `docs/**` (including `docs/project/prd.md`, `docs/starter/specs/`, `docs/starter/services/`, `docs/starter/components/`, `docs/starter/layouts/`, and `docs/starter/guides/`), `README.md`, `AGENTS.md`, and `src/**` as a single synchronized system. Follow `.agents/skills/doc-code-sync/SKILL.md`.
  - Every reusable service under `src/app/core/services/<service-name>/` has a matching specification folder under `docs/starter/services/<service-name>/` containing `README.md`, `test-spec.md`, and `ai-prompt.md`. Documented reusable starter components follow the same 3-file structure under `docs/starter/components/<component-name>/`.
  - Whenever code under `src/**` is modified (manually or by an AI agent), update all affected docs (including `docs/starter/services/<service-name>/{README,test-spec,ai-prompt}.md`, `docs/starter/components/<component-name>/{README,test-spec,ai-prompt}.md`, and any impacted `docs/starter/specs/*.md`) in the same task so contracts, behavior, test specs, and deterministic AI generation prompts stay 100% in sync.
  - Conversely, whenever requirements or specs under `docs/**` are updated, sync the implementation and unit tests under `src/**` to match. When reconciling existing drift, take the **most up-to-date** side (uncommitted changes or latest `git log` timestamp) as the source of truth.
  - When adding a new reusable core service or starter shared component, always create its source + specs, update `docs/starter/starter-catalog.md`, and register it in `docs/starter/services/README.md` (with all 3 files under `docs/starter/services/<service-name>/`) or `docs/starter/components/README.md` (and `starter-sync.config.json`).
  - **Docs Structure & Verifier Sync**: Keep `docs/project/README.md` as the single-source-of-truth index for `docs/project/` and `docs/starter/README.md` as the index for `docs/starter/` (keep `docs/README.md` as a lean top-level router without duplicating child tables). Whenever any file name, folder name, or file/folder location under `docs/` is added, renamed, or moved, automatically update its owning index (`docs/project/README.md` or `docs/starter/README.md`), `scripts/verify-docs-sync.mjs` (when required starter paths change), and all affected links in `docs/**`, `README.md`, `AGENTS.md`, `.agents/skills/**`, and `.github/**` in the same task, then re-run `npm run verify:docs-sync`.

## Team Workflow & Shared Knowledge Base

Follow `.agents/skills/team-workflow/SKILL.md` so all developers and AI agents share the same project memory and never work from stale assumptions:

- **Pre-Flight Sync (Before Editing)**: Check `git status --short` and recent `git log -n 10 --oneline`, read `docs/project/team-context/status.md`, inspect relevant `Accepted` ADRs in `docs/project/decisions/README.md`, and check active handoffs in `docs/project/handoffs/README.md`.
- **Architecture & Database Decisions (ADRs)**: Never silently contradict an `Accepted` ADR. Whenever introducing or changing database/data-model structure, architecture, API contracts, auth, or security policies, record an ADR in `docs/project/decisions/` (from `docs/starter/templates/adr-template.md`) and register it in `docs/project/decisions/README.md`.
- **Progress & Distilled Handoffs**: Keep `docs/project/team-context/status.md` up to date when starting, completing, or blocking non-trivial tasks. When pausing mid-feature or finishing a complex design/debugging session, write a concise distilled handoff note in `docs/project/handoffs/` (from `docs/starter/templates/handoff-template.md`, never dump raw chat logs) and summarize context in the PR using `.github/PULL_REQUEST_TEMPLATE.md`.

## Git Commit Convention

Follow the Angular commit message standard: `<type>(<optional-scope>): <imperative lowercase summary without trailing period>`.

- Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Keep the header concise (≤ 72 characters) and add a short body when useful to explain what and why.

## Release Process

Always use the release script (`scripts/release.mjs`) instead of bumping versions or creating release tags manually (see [release-guide.md](./guides/release-guide.md) for all flags, manual fallback, and CI/CD release pipeline details, and [environment-variables-guide.md](./guides/environment-variables-guide.md) for Actions variables/secrets):

- Run `npm run release:patch`, `npm run release:minor`, `npm run release:major`, or `npm run release -- <x.y.z>` from a clean `main` branch.
- The script synchronizes `package.json`, `package-lock.json`, `src/environments/environment.base.ts` (`appVersion` and UTC `releaseDate`), `docs/project/team-context/status.md`, and `public/sitemap.xml` (`<lastmod>`), runs verification, commits `chore(release): v<version>`, creates annotated tag `v<version>`, and pushes to `origin` (triggering `.github/workflows/release.yml`).
- `npm run verify:docs-sync` enforces that `src/environments/environment.base.ts` (`appVersion`) always matches `package.json` (`version`) and that `releaseDate` is a valid UTC ISO-8601 timestamp.

## Optional Dev Notes Capture (With Confirmation)

Whenever a conversation produces reusable, non-project-specific development notes, technical references, best practices, or troubleshooting findings worth keeping — or when the user explicitly requests saving (e.g., `save to dev-notes`, `save to dev-note`, `save dev-notes`, `dev-notes ဆီသိမ်းမယ်`):

- **Detect Locally (Relative Paths Only)**: Check whether a local `dev-notes` git repository exists relative to this repository root (e.g., `../dev-notes` or `../../dev-notes`). Never assume a fixed absolute path; if no local `dev-notes` repository exists on the machine, skip silently on proactive capture (or report that `dev-notes` was not found when explicitly requested) without cloning or creating it.
- **Ask First on Proactive Capture (Direct Save on Explicit Request)**: Never write, commit, or push to `dev-notes` automatically without asking first; ask the user for confirmation on proactive capture, and save/commit/push directly when the user explicitly asks to save to `dev-notes`.
- **Follow Target Repo Conventions**: Read and follow `AGENTS.md` and `.markdownlint.json` inside `dev-notes` (place notes in the closest lowercase topic folder with lowercase hyphen-separated filenames, update its `README.md` Table of Contents, match the discussion language, and exclude credentials, tokens, or project-specific sensitive IDs), then commit with a concise `docs:` message and push to its `origin`.

## Verification Before Completion

Use a **Hybrid Verification** workflow to avoid unnecessary full-suite overhead on small edits:

1. **Essential Checks (Run automatically, scoped to what changed):**
   - **Docs / Markdown only**: `npm run verify:docs-sync` and `npx prettier --check <changed-files>`.
   - **Styles / Templates / minor UI**: `npm run lint` and `npx prettier --check <changed-files>` (plus `npm run verify:docs-sync` if Material icons or doc paths changed).
   - **Application logic / Services / Components**: `npm run lint`, `npx prettier --check <changed-files>`, `npm run verify:docs-sync` (when docs, services, or layer boundaries are affected), and targeted unit tests for the modified spec file(s) (`npx ng test --watch=false --progress=false --include <spec-path>`).
2. **Heavy Checks (Full `npm test` / `npm run build`):**
   - Do **not** run full `npm test` or `npm run build` automatically on small or localized changes.
   - When a change affects routing, SSR, build/config files, shared core infrastructure, or spans multiple modules — and the user has not already requested full verification — ask the user with a choice prompt (**Essential only (Recommended)** / **Full verification (`test` + `build`)** / **Skip**) before running heavy checks.
3. **Commit & User Override Shorthands:**
   - **Standalone `commit`**: Do not re-run verification if no files changed since the last verification in the current task.
   - **`no verify` / `skip verify`** (e.g., `commit (no verify)`): Skip all agent verification commands and execute the requested edit or commit directly (do not pass `git commit --no-verify` unless explicitly requested).
   - **`full verify`** (e.g., `full verify`, `commit (full verify)`): Run the complete verification suite (`verify:docs-sync`, `lint`, `prettier:check`, `test`, `build`).
