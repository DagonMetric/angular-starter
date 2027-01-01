# Starter Reuse, Rebranding & Upstream Sync Guide

This guide explains how to clone **Angular Starter** into a new Angular SSR web application, keep project-specific and starter-owned files cleanly separated, enforce the **Upstream-First** workflow for reusable layers, and pull upstream updates using `starter-sync.config.json` and `npm run sync:starter`.

## 1. Clone & Detach Template History

1. Clone `angular-starter` into your new project directory.
2. Reinitialize git (`rm -rf .git && git init`) or point `origin` to your new project repository.
3. Add `angular-starter` as a read-only `starter` remote (optional — `npm run sync:starter` also adds it automatically from `starter-sync.config.json`):
   ```bash
   git remote add starter https://github.com/dagonmetric/angular-starter.git
   ```
4. Install dependencies:
   ```bash
   npm install
   ```

## 2. Replace Template Identity & Initialize Starter Lockfile

Run the built-in rebrand CLI (interactive or with flags; pass `--dry-run` to preview first):

```bash
npm run init:project
# or non-interactive:
npm run init:project -- --name my-app --title "My App" --description "Short SEO & PWA description for My App." --domain my-app.example.com --org "My Org" --primary-color "#1a73e8" --tertiary-color orange --clear-firebase
```

The CLI automatically:

- Updates project-specific placeholders across `package.json`, `angular.json`, `src/index.html`, `src/app/config/` (including `appId`, `siteTerm` via `--site-term website|app`, and `storagePrefix`), `src/environments/` (including resetting `gtagMeasurementId` to `null`, and resetting any active `firebaseConfig` object in `environment.base.ts` / `environment.production.ts` to `null` when `--clear-firebase` is passed or confirmed interactively), `public/robots.txt`, and `public/sitemap.xml`.
- Optionally generates and applies primary/tertiary Angular Material M3 palettes (`--primary-color`, `--tertiary-color`) across `src/app/styles/_theme-colors.scss` and `src/app/styles/_theme.scss` (the single source of truth for theme colors).
- Replaces the starter `README.md` with a clean, project-specific `README.md` generated from `--title`, `--description`, `--domain`, and `--org`.
- Resets `docs/project/` (`prd.md`, `team-context/status.md`, `team-context/roadmap.md`, `decisions/README.md`, `handoffs/README.md`) to clean, AI-ready project templates and removes starter-specific `ADR-*.md` and session handoff files so AI agents and developers start with zero starter-content confusion.
- Syncs the inline anti-FOUC script and theme-color meta tags in `src/index.html`, removes legacy `public/appearance-init*.js` files, and syncs PWA manifest/tags.
- Rewrites root `AGENTS.md` with your project context, the **Upstream-First Policy (Starter-Owned Files Are Read-Only)**, and a pointer to `docs/starter/AGENTS.starter.md`.
- Generates the initial `starter-sync.lock.json` baseline from `starter-sync.config.json` so `npm run sync:starter -- --check` immediately guards against accidental local edits to starter-owned files.

| Placeholder                       | Where to Update                                                                                                                                                                                                      |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `angular-starter`                 | `package.json` (`name`), `README.md`                                                                                                                                                                                 |
| `Angular Starter`                 | `src/index.html` (`<title>`), `src/app/config/`, `README.md`                                                                                                                                                         |
| `site.description` (EN / MY)      | `README.md`, `src/app/config/i18n/en.ts`, `src/app/config/i18n/my.ts` (also synced to `public/manifest.webmanifest` when `pwa: true`)                                                                                |
| `angular-starter.dagonmetric.dev` | `angular.json` (`security.allowedHosts`), `src/app/config/site.config.ts` (`appId`, overridable via `--app-id`), `src/environments/environment.production.ts` (`siteUrl`), `public/robots.txt`, `public/sitemap.xml` |
| `DagonMetric`                     | `package.json` (`author`), `src/app/config/` (brand/footer metadata)                                                                                                                                                 |
| `အန်ဂူလာ စတက်တာ`                     | `src/app/config/i18n/my.ts`                                                                                                                                                                                          |

## 3. Configure Brand, Navigation & Defaults

> **Already handled in Step 2**: `npm run init:project` already sets your brand/organization names, domain (`siteUrl` and `allowedHosts`), `appId`, `storagePrefix`, and core `site.*` EN/MY translations (`site.title`, `site.description`, `site.organizationName`, `site.logoAlt`). Only revisit those fields here if you need to change them later.

Edit `src/app/config/` (the single source of truth for project-specific settings) for the remaining brand and layout options:

- **Brand metadata & logo paths**: Update logo paths, organization/contact metadata (`organizationType`, `organizationSameAs`, `twitterSite`, `contactEmail`, etc.), and Open Graph image settings in `src/app/config/site.config.ts` (`appId` is displayed in `HomePage` Application Information and attached with `appVersion` as `app_id` / `app_version` across `LoggerService` logs and analytics events).
- **Layout, navigation & footer**: Configure `SITE_CONFIG.layout` in `src/app/config/site.config.ts` — including logos (`logo`, `wordMarkLogo`), primary navigation (`topNavigation`: `showNavIn`, `showNavIcons`, `textColorMode`, `mobileNavMode`, `mobileNavBreakpoint`, `navLinks`), top toolbar (`brandPosition`, `navPosition`, `sticky`, `stickyOnMobile`, `useWordMarkLogo`, `useCompactLogoOnMobile`, `logoColorMode`, `logoSheenOnLoad`, `navLinksSheenOnLoad`, `showTitle`, `titleMobileMode`, pickers, `collapseLanguagePickerOnMobile`, `collapseColorModePickerOnMobile`, `showMoreMenu`), secondary toolbar (`navPosition`, `sticky`, `stickyOnMobile`), and footer (`showFooter`, `showDivider`, `divider`, `showLogo`, `useWordMarkLogo`, `logoColorMode`, `textColorMode`, `showCopyright`, `showLanguagePicker`, `links`). For logo-only headers (`topToolbar.showTitle: false`), keep `site.title` populated for SEO metadata/JSON-LD and set `logo.altKey` / `wordMarkLogo.altKey` to `'site.title'` (or a clean brand name) for optimal Home link anchor text.
- **PWA toggle (and later `storagePrefix` changes)**: Toggle `pwa: true | false` in `src/app/config/site.config.ts`. Whenever you change `pwa` or `storagePrefix` after Step 2, run `npm run sync:appearance-init` and `npm run sync:pwa` (both also run automatically on `prebuild*` and are verified by `npm run verify:docs-sync`).
- **Languages, site terminology & app copy**: Configure `defaultLanguage`, `supportedLanguages`, `siteTerm` (`'website' | 'app'`), and `siteTermLabel` (`{ websiteNameKey, appNameKey }`) in `src/app/config/site.config.ts`. Generic starter keys are inherited automatically via `...STARTER_EN_TRANSLATIONS` / `...STARTER_MY_TRANSLATIONS` from starter-owned `src/app/core/i18n/` (synced via `npm run sync:starter`), so keep `src/app/config/i18n/` focused on brand identity (`site.*`), project-specific keys, and optional overrides (using the built-in `{{siteTerm}}` placeholder for copy that refers to the website/app itself).

## 4. Customize Theme, Typography & Brand Assets

> **Already handled in Step 2 (optional)**: If you configured primary and tertiary colors during `npm run init:project` (`--primary-color`, `--tertiary-color`), your M3 palettes are already applied. Use `npm run theme:color` below if you skipped colors in Step 2, want to customize light/dark background colors (`--light-bg`, `--dark-bg`), or re-theme the app later.

- **Theme palettes & backgrounds**: Run `npm run theme:color` (interactive or with `--primary`, `--tertiary`, `--light-bg`, `--dark-bg`, `--dry-run`) to apply hex colors or built-in Angular Material M3 palette names and automatically sync `src/app/styles/_theme.scss`, `src/app/styles/_theme-colors.scss`, `src/index.html` (theme-color meta tags + inline anti-FOUC script), and `public/manifest.webmanifest`. See [ui-ux-design-system.md](../specs/ui-ux-design-system.md) (Theme Color CLI) for the full list of built-in palettes, flags, and examples.
- **Fonts & typography**: Edit `src/app/styles/_fonts.scss` and `_typography.scss` if custom fonts or locale scripts are needed. Never edit the reusable SCSS foundation files (`_base.scss`, `_mixins.scss`, `_print.scss`, `_text-size.scss`, `_tokens.scss`) directly in a derived project.
- **Source media**: Place editable source media files in `media-files/` (`icons/`, `logos/`, `social-preview/`).
- **Static brand assets**: Replace served static assets (`favicon.ico`, `icons/favicon-96x96.png`, `icons/favicon.svg`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/apple-touch-icon.png`, `images/logo-32h.svg`, `images/wordmark-logo-22h.svg`, `images/logo-512.png`, `images/og-image-wide.jpg`) in `public/`.

## 5. Keep Docs & AI Agent Files Cleanly Separated

### Documentation Split (`docs/project/` vs. `docs/starter/`)

```text
docs/
├── README.md                  # Top-level index pointing to project/ and starter/
├── project/                   # Project-owned (edit freely; NEVER overwritten by sync)
│   ├── README.md
│   ├── prd.md                 # Your product requirements
│   ├── decisions/             # Your project ADRs (copy from docs/starter/templates/adr-template.md)
│   ├── team-context/          # status.md and roadmap.md
│   └── handoffs/              # Distilled session handoffs
└── starter/                   # Starter-owned (READ-ONLY; synced via npm run sync:starter)
    ├── README.md
    ├── AGENTS.starter.md      # Reusable always-on AI engineering rules
    ├── starter-catalog.md     # Complete starter API, components, config & SITE_CONFIG catalog
    ├── specs/                 # Architecture, UI/UX, i18n, SSR specs
    ├── services/              # Core services specs, test matrices, AI prompts
    ├── components/            # Documented starter UI component specs, test matrices, AI prompts
    ├── layouts/               # StarterLayout specs
    ├── guides/                # Operational guides (including this guide)
    └── templates/             # prd-template.md, adr-template.md, handoff-template.md
```

`npm run init:project` automatically resets `docs/project/` to clean templates for your new project (and removes starter-specific ADRs/handoffs). After running `init:project`:

1. Fill in your product requirements in `docs/project/prd.md`.
2. Record product-specific ADRs in `docs/project/decisions/` starting at `ADR-0001` (copying from `docs/starter/templates/adr-template.md`).
3. Leave `docs/starter/` untouched so relative links and upstream sync stay 100% intact.

### AI Agent Config, Skills & Scripts Separation

- **`AGENTS.md` + `docs/starter/AGENTS.starter.md`**: Root `AGENTS.md` stays short and 100% project-specific (Project Context + Upstream-First Policy + pointer to `docs/starter/AGENTS.starter.md`). Reusable rules update automatically inside `docs/starter/AGENTS.starter.md` without manual merges.
- **`.agents/skills/` (Flat 1-Level Discovery Rule)**: AI coding agents auto-discover skills at `.agents/skills/<skill-name>/SKILL.md` (1 level deep — do **not** nest skills into `.agents/skills/starter/...` or `.agents/skills/project/...`).
  - Starter skills (`angular-developer`, `angular-new-app`, `doc-code-sync`, `starter-architecture`, `team-workflow`) are explicitly listed in `starter-sync.config.json`.
  - Name your project-specific skills with your project prefix (e.g., `.agents/skills/my-app-payments/SKILL.md`). Because `starter-sync.config.json` only manages the listed starter skill folders, syncing never touches your custom skills.
- **`scripts/<project-slug>/` (Project-Specific Scripts Separation)**:
  - Keep starter-owned scripts directly under `scripts/` (explicitly listed in `starter-sync.config.json`).
  - Place all project-specific build/CLI scripts and their Node tests inside `scripts/<project-slug>/` (using the unscoped `package.json` `name` or project folder name, e.g., `scripts/my-app/build-content.mjs` and `scripts/my-app/build-content.test.mjs`).
  - Update `package.json` `"test:scripts"` in your derived project to include the subfolder (e.g., `"node --test scripts/*.test.mjs scripts/<project-slug>/*.test.mjs"`).

## 6. Upstream-First & Anti-Duplication Workflow (Core Services, Shared UI & Layouts)

To prevent divergence and duplicate implementations across derived projects, **both human developers and AI agents** follow the Upstream-First & Check-Before-Create rules:

1. **Check [`docs/starter/starter-catalog.md`](../starter-catalog.md) first (zero duplicate implementations)**: Before creating any new service, component, pipe, directive, DI token, utility, interceptor, layout capability, SCSS mixin, generic i18n key, or Express SSR middleware, check whether `angular-starter` already provides it and reuse it directly.
2. **Never edit, fork, or wrap starter-owned files locally in a derived project** (anything under `include` in `starter-sync.config.json`, such as `src/app/core/`, starter components under `src/app/shared/components/`, `src/app/layouts/starter-layout/`, `src/server/create-starter-server.ts`, starter middleware under `src/server/middleware/`, `docs/starter/`, starter skills, or starter scripts).
3. **Implement reusable work in `angular-starter` first**: Whether fixing a bug/adding a reusable feature to existing starter code OR creating a **new non-project-specific / common reusable** service, component, pipe, directive, utility, layout feature, or middleware, switch to the `angular-starter` repository first, implement it along with unit tests, synchronized docs (including `docs/starter/starter-catalog.md`), and `starter-sync.config.json` registration, run verification, and commit. (Implement directly in the derived project **only** for strictly project-specific / domain-specific code.)
4. **Sync into the derived project**: Return to your derived project and pull the committed starter update via `npm run sync:starter`:
   ```bash
   # Preview upstream diffs in hybridReview files (firebase.json, workflows, app.config.ts, etc.) before syncing
   npm run sync:starter -- --diff-hybrid

   # Preview what will be added, updated, or deleted
   npm run sync:starter -- --dry-run

   # Sync from the configured git remote & ref in starter-sync.config.json
   npm run sync:starter

   # Or sync directly from a local angular-starter clone before pushing to GitHub
   npm run sync:starter -- --source ../angular-starter

   # Or pin/upgrade to a specific starter release tag
   npm run sync:starter -- --ref v0.6.0
   ```
5. **Enforce Zero Local Drift & Anti-Workaround Guardrails**: Run `npm run sync:starter -- --check` (also runs automatically inside `npm run verify:docs-sync` whenever `starter-sync.lock.json` is present). If a developer or AI agent accidentally edits a starter-owned file locally — or introduces local SSR/script/analytics workarounds in `src/server.ts`, `src/app/config/`, or `scripts/<project-slug>/` — the check fails immediately and points them to the upstream-first workflow.

> [!TIP]
> **Intentional Local Override (Escape Hatch)**: If a derived project genuinely must diverge on a specific starter file, add that relative path to `"exclude"` in `starter-sync.config.json` and record the decision in an ADR under `docs/project/decisions/`.

## 7. Config-Driven Sync Manifest (`starter-sync.config.json`)

`starter-sync.config.json` at the repository root is the single source of truth defining the sync contract between `angular-starter` and your derived project (abridged example below):

```json
{
  "remote": "starter",
  "repository": "https://github.com/dagonmetric/angular-starter.git",
  "ref": "main",
  "include": [
    "src/app/core",
    "src/app/shared/components/settings-dialog",
    "src/app/layouts/starter-layout",
    "src/app/styles/_base.scss",
    "src/server/middleware/security-headers.middleware.ts",
    "docs/starter",
    ".agents/skills/starter-architecture",
    "scripts/sync-starter.mjs"
  ],
  "exclude": [],
  "hybridReview": ["src/app/styles/_theme.scss", "src/app/app.config.ts", "package.json", "angular.json"]
}
```

- **`ref`**: Pin to `"main"` for tracking latest commits, or pin to a release tag (e.g. `"v0.6.0"`) for controlled upgrades.
- **`include`**: Files and directories mirrored from `angular-starter` (handles additions, updates, **and deletions** cleanly so removed/renamed starter files do not leave stale orphans behind).
- **`exclude`**: Specific paths inside `include` directories to keep project-owned.
- **`hybridReview`**: Shared boilerplate files that are never overwritten automatically; `npm run sync:starter` alerts you whenever any `hybridReview` file changed in `angular-starter` since your last synced commit so you can review and merge selectively.
- **`starter-sync.lock.json`**: Auto-generated lockfile recording the synced commit SHA and SHA-256 hashes of all managed files for offline `--check` drift detection.

## 8. File Ownership Map

### A. 100% Starter-Owned (Managed by `starter-sync.config.json` `include`)

| Path                                                                                                                                                                                                                                                   | Responsibility                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/core/`                                                                                                                                                                                                                                        | SSR-safe browser/storage/config tokens, all 13 core services, analytics adapters (`core/analytics/`), base i18n dictionaries (`core/i18n/`), HTTP interceptors, URL helpers |
| `src/app/shared/components/{color-mode-switcher,cookie-consent,language-switcher,route-loading-bar,settings-dialog,text-size-switcher}` (+ `starter-shared-components.spec.ts`)                                                                        | Pure Material M3 starter UI components                                                                                                                                      |
| `src/app/layouts/starter-layout/`                                                                                                                                                                                                                      | Single configurable master layout (`StarterLayoutComponent`)                                                                                                                |
| `src/app/styles/_base.scss`, `_mixins.scss`, `_print.scss`, `_text-size.scss`, `_tokens.scss`                                                                                                                                                          | Reusable SCSS foundation, typography scales, a11y, and print styles                                                                                                         |
| `src/server/create-starter-server.ts` & `src/server/middleware/{cache-control,compression,error-handler,html-head,redirects,security-headers,seo-files}.middleware.ts` (+ `starter-server-middleware.spec.ts`)                                         | Reusable Express SSR server factory & middleware                                                                                                                            |
| `docs/starter/`                                                                                                                                                                                                                                        | `AGENTS.starter.md`, starter technical specs, core service specs, starter component specs, master layout specs, guides, and PRD/ADR/handoff templates                       |
| `.agents/skills/{angular-developer,angular-new-app,doc-code-sync,starter-architecture,team-workflow}`                                                                                                                                                  | Portable AI agent skills                                                                                                                                                    |
| `scripts/{build-app,generate-release-notes,init-project,release,set-theme-color,sync-analytics,sync-appearance-init,sync-firebase-csp,sync-material-icons,sync-pwa,sync-seo-files,sync-starter,sync-static-404,verify-docs-sync}.mjs` (+ `*.test.mjs`) | Build, theme, release, sync, and verification CLI scripts                                                                                                                   |
| `.editorconfig`, `.gitattributes`, `.prettierignore`, `eslint.config.js`, `prettier.config.js`, `CLAUDE.md`, `GEMINI.md`                                                                                                                               | Shared code quality and AI pointer configs                                                                                                                                  |

### B. Hybrid / Review Manually (`starter-sync.config.json` `hybridReview`)

| Path                                                                                                                                                                           | Why Merge Carefully                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/styles.scss`, `src/app/styles/_fonts.scss`, `_theme.scss`, `_typography.scss`                                                                                             | Reusable M3 theme/font entry and bridge, but brand palettes, webfonts, locale scripts, and custom styles are project-specific                                                 |
| `src/app/config/`                                                                                                                                                              | Combines starter `SiteConfig` / `AppStateConfig` contracts with project brand identity, navigation, and i18n overlays (spreading `STARTER_*_TRANSLATIONS` from `@core/i18n/`) |
| `src/app/app.config.ts`, `src/app/app.routes.ts`, `src/app/app.routes.server*.ts`, `src/environments/`, `src/main.ts`, `src/main.server.ts`, `src/server.ts`, `src/index.html` | Combines starter bootstrap, env schema/helpers, providers, and SSR wiring with project-specific routes, `siteUrl`, and Firebase/API configs                                   |
| `package.json`, `angular.json`, `tsconfig*.json`, `firebase.json`, `apphosting.yaml`, `playwright.config.ts`, `e2e/`                                                           | Combines shared scripts, TS/Angular compiler options, E2E specs, and dependencies with project name, paths, `allowedHosts`, routes, and deploy targets                        |
| `.gitignore`, `.mcp.json`, `.github/`, `.vscode/`, `.gemini/`, `docs/README.md`                                                                                                | Shared git ignores, CI/CD workflows, templates, IDE/MCP configs, and docs index customizable per project                                                                      |
| `starter-sync.config.json`                                                                                                                                                     | Combines upstream `include`/`hybridReview` manifest additions with project-specific `ref`, `exclude`, and remotes                                                             |

### C. Project-Specific (Never Overwritten by Sync)

| Path                                                                                                              | Responsibility                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/pages/`, `src/app/layouts/<custom-layout>/`, `src/app/shared/<custom>`, `src/server/middleware/<custom>` | Product feature pages (`home`, `about`, `privacy`, `terms`, `not-found`, domain pages), custom layouts, custom shared UI, and custom SSR middleware |
| `media-files/`, `public/`                                                                                         | Brand logos, favicons, PWA icons, `manifest.webmanifest`, `robots.txt`, `sitemap.xml`                                                               |
| `src/app/styles/_theme-colors.scss`, `src/app/styles/fonts/`, `scripts/material-icons.manifest.json`              | Project-specific generated M3 custom hex palettes (`npm run theme:color`) and Material Symbols icon subset (`npm run sync:icons-font`)              |
| `README.md`, `AGENTS.md`                                                                                          | Product overview, project-specific context, and Upstream-First policy                                                                               |
| `docs/project/`                                                                                                   | Product PRD (`prd.md`), project ADRs (`decisions/`), live status & roadmap (`team-context/`), session handoffs (`handoffs/`)                        |
| `.agents/skills/<project-prefix>-*`                                                                               | Project-specific AI skills                                                                                                                          |
| `starter-sync.lock.json`                                                                                          | Project's locked starter commit and SHA-256 hash baseline                                                                                           |

## 9. Final Verification Checklist

Before making your first commit (or after running `npm run sync:starter`), verify:

```bash
npm run verify:docs-sync
npm run sync:starter -- --check
npm run lint
npm run prettier:check
npm run test:scripts
npm test
npm run build
```

> [!TIP]
> When managing **3+ derived projects** across a team, you can also publish `src/app/core/`, `src/app/shared/`, `src/app/layouts/`, and `src/app/styles/` as a versioned private Angular library package (e.g., via GitHub Packages) alongside `starter-sync.config.json` for docs/scripts/skills.
