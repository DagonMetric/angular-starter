# Starter Engineering Rules (`docs/starter/AGENTS.starter.md`)

> Reusable always-on AI agent and developer engineering rules shared by `angular-starter` and every project derived from it. Project-specific context and domain rules live in the root [`AGENTS.md`](../../AGENTS.md).

## Upstream-First Starter Sync Policy (Derived Projects)

When working inside a **derived project** created from `angular-starter`:

- **Read-Only Starter Layer**: Treat every file and directory listed under `include` in `starter-sync.config.json` (`src/app/core/`, `src/app/shared/`, `src/app/layouts/`, reusable SCSS foundation files in `src/app/styles/`, `src/server/middleware/`, `docs/starter/`, starter skills, and starter scripts) as **read-only**.
- **Fix Upstream First**: If a derived project discovers a bug or needs an enhancement in a core service, shared component, master layout, SSR middleware, starter script, or starter doc:
  1. **Do NOT edit starter-owned files directly in the derived project.** Stop and notify the user (or switch to the `angular-starter` repository).
  2. Implement the fix, unit tests, and synchronized docs in `angular-starter` and commit it there.
  3. Pull the updated starter files into the derived project using `npm run sync:starter` (or `npm run sync:starter -- --source ../angular-starter` for local testing before pushing).
- **Automated Drift Check**: Run `npm run sync:starter -- --check` to verify no starter-owned file was modified locally without syncing from `angular-starter`. If a project intentionally forks a specific file, add it to `exclude` in `starter-sync.config.json` and document the reason in an ADR under `docs/project/decisions/`.
- **AI Skills Naming**: Keep all skills directly under `.agents/skills/<skill-name>/SKILL.md` (1-level deep so AI agents auto-discover them). Prefix derived-project skills with `<project-prefix>-<skill-name>/` so they stay cleanly separated from starter skills listed in `starter-sync.config.json`.

## Architecture & Folder Structure

Strictly separate reusable, brand-agnostic layers from project-specific configuration and pages:

- `src/app/config/` — Project-specific brand metadata, site config, navigation, and Zod-validated config tokens.
- `src/app/core/` — Brand-agnostic infrastructure: SSR-safe tokens (`core/tokens/browser-tokens.ts`), reusable single-responsibility services (`core/services/`), and interceptors (`core/interceptors/`).
- `src/app/layouts/` — Pluggable route-level page shells using `<ng-content>` and `<router-outlet>`.
- `src/app/shared/` — Pure reusable UI components, directives, and pipes driven by `input()` / `model()` and CSS custom properties.
- `src/app/styles/` — Reusable SCSS design system (tokens, theme bridge, mixins, base, print; configured in `stylePreprocessorOptions.includePaths`).
- `src/app/pages/` — Project-specific routed page components.
- `src/server/middleware/` — Reusable Express SSR middleware (security headers, caching, redirects, SEO files).
- `docs/project/` — Project-specific documentation (`prd.md`, `decisions/`, `team-context/`, `handoffs/`).
- `docs/starter/` — Starter-owned reference documentation (`AGENTS.starter.md`, `specs/`, `services/`, `layouts/`, `guides/`, `templates/`).

## TypeScript Best Practices

- Use strict type checking.
- Prefer type inference when the type is obvious.
- Avoid the `any` type; use `unknown` when type is uncertain.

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

## SSR, Prerendering & SEO

- Keep all components and services SSR-safe: never access `window`, `document`, `localStorage`, or `navigator` directly during server rendering. Reuse the tokens in `src/app/core/tokens/browser-tokens.ts` (`WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR`), Angular's `DOCUMENT` token, `isPlatformBrowser`, or `afterNextRender`.
- **SSR-First, Zero-Flicker & Zero-CLS**: Design every SSR/prerendered view so server HTML and hydrated browser output match identically on first paint without visual flicker or layout shifts:
  - Keep initial rendered text and markup deterministic across server and client (e.g., format timestamps in explicit `UTC` on SSR/prerendered pages rather than flashing UTC → browser local time via `afterNextRender`; avoid client-only initial markup swaps, `Math.random()`, or unguarded timezone-dependent formatting).
  - Prevent CLS across first paint, hydration, font loading, and language switches by providing intrinsic dimensions on images (`NgOptimizedImage`), using `table-layout: fixed` with explicit column widths on info/data tables, and reserving space for dynamic regions.
- Register static routes for prerendering in `src/app/app.routes.server.ts`.
- Ensure every routed page sets an accurate `<title>` and SEO meta description, uses semantic landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`), maintains a single `<h1>` and logical heading hierarchy (`h1` -> `h2` -> `h3`), and supports clean print styling.

## Accessibility Requirements

- Must pass all AXE checks.
- Must follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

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

## Services & Reusability (White-Label Architecture)

- Design services around a single responsibility.
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+).
- Use the `inject()` function instead of constructor injection.
- **Zero Hardcoded Company / Brand Values**: Never hardcode company names, logo paths/dimensions, illustration/OG image paths, external website URLs, contact emails, or company-specific `localStorage` prefixes inside reusable services, layouts, or components.
- **Service-Owned Models**: Keep each reusable service's domain types and option interfaces co-located with that service (or in a dedicated model file per concern rather than mixing unrelated service models into a single shared file).
- **Project-Wide Code ↔ Docs Synchronization (Mandatory)**:
  - Treat `docs/**` (including `docs/project/prd.md`, `docs/starter/specs/`, `docs/starter/services/`, `docs/starter/layouts/`, and `docs/starter/guides/`), `README.md`, `AGENTS.md`, and `src/**` as a single synchronized system. Follow `.agents/skills/doc-code-sync/SKILL.md`.
  - Every reusable service under `src/app/core/services/<service-name>/` has a matching specification folder under `docs/starter/services/<service-name>/` containing `README.md`, `test-spec.md`, and `ai-prompt.md`.
  - Whenever code under `src/**` is modified (manually or by an AI agent), update all affected docs (including `docs/starter/services/<service-name>/{README,test-spec,ai-prompt}.md` and any impacted `docs/starter/specs/*.md`) in the same task so contracts, behavior, test specs, and deterministic AI generation prompts stay 100% in sync.
  - Conversely, whenever requirements or specs under `docs/**` are updated, sync the implementation and unit tests under `src/**` to match. When reconciling existing drift, take the **most up-to-date** side (uncommitted changes or latest `git log` timestamp) as the source of truth.
  - When adding a new reusable core service, always create both `src/app/core/services/<service-name>/` and `docs/starter/services/<service-name>/` (all 3 files) and register it in `docs/starter/services/README.md`.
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

Always use the release script (`scripts/release.mjs`) instead of bumping versions or creating release tags manually (see `docs/starter/guides/release-guide.md` for full automated and manual instructions):

- Run `npm run release:patch`, `npm run release:minor`, `npm run release:major`, or `npm run release -- <x.y.z>` (supports `--notes`, `--notes-file`, `--dry-run`, `--no-push`, `--skip-verify`, and `--allow-branch`).
- The script requires a clean working tree on `main` (unless `--allow-branch`), synchronizes `package.json`, `package-lock.json`, `src/environments/environment.base.ts` (`appVersion` and UTC `releaseDate`), and `docs/project/team-context/status.md`, runs verification (`verify:docs-sync`, `lint`, `prettier:check`, `test:scripts`, `test`), commits `chore(release): v<version>`, creates annotated tag `v<version>` (embedding optional custom highlights), and pushes the branch and tag to `origin`.
- Pushing a `v*` tag triggers `.github/workflows/release.yml`, which verifies, generates structured release notes (`scripts/generate-release-notes.mjs`, previewable locally via `npm run release:notes`) with Highlights/Summary, Breaking Changes, categorized Conventional Commits, and Full Changelog link, creates the GitHub Release, and conditionally runs `.github/workflows/deploy-firebase-hosting.yml` (when `vars.DEPLOY_FIREBASE_HOSTING` is `true`/`1`) and `.github/workflows/deploy-firebase-apphosting.yml` (when `vars.DEPLOY_FIREBASE_APP_HOSTING` is `true`/`1`) with `skip_checks: true`.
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
