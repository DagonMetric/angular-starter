You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

## Project Context

<!-- Keep project-specific details inside this section only so everything below remains reusable across projects. -->

- **Overview & Stack**: See `README.md`, `package.json`, and `angular.json` for the project name, dependencies, scripts, and SSR/prerendering setup.
- **Role**: Reusable white-label Angular SSR starter/template project — design all shared infrastructure so it can be reused in other projects with minimal changes.
- **Assets**: Place source media/brand assets in `media-files/` and served static assets in `public/`.
- **AI Config Maintenance**: Keep `AGENTS.md` as the single source of truth for always-on rules (generic below this section). Put detailed reusable workflows/patterns into `.agents/skills/`.

## Architecture & Folder Structure

Strictly separate reusable, brand-agnostic layers from project-specific configuration and pages:

- `src/app/config/` — Project-specific brand metadata, site config, navigation, and Zod-validated config tokens.
- `src/app/core/` — Brand-agnostic infrastructure: SSR-safe tokens (`core/tokens/browser-tokens.ts`), reusable single-responsibility services (`core/services/`), and interceptors (`core/interceptors/`).
- `src/app/layouts/` — Pluggable route-level page shells using `<ng-content>` and `<router-outlet>`.
- `src/app/shared/` — Pure reusable UI components, directives, and pipes driven by `input()` / `model()` and CSS custom properties.
- `src/app/styles/` — Reusable SCSS design system (tokens, theme bridge, mixins, base, print; configured in `stylePreprocessorOptions.includePaths`).
- `src/app/pages/` — Project-specific routed page components.
- `src/server/middleware/` — Reusable Express SSR middleware (security headers, caching, redirects).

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
  - Treat `docs/**` (including `docs/01-specs/1.1-prd.md`–`docs/01-specs/1.5-ssr-and-deployment.md`, `docs/02-services/`, `docs/03-master-layouts/`, and `docs/07-guides/`), `README.md`, and `src/**` as a single synchronized system. Follow `.agents/skills/doc-code-sync/SKILL.md`.
  - Every reusable service under `src/app/core/services/<service-name>/` has a matching specification folder under `docs/02-services/<service-name>/` containing `README.md`, `test-spec.md`, and `ai-prompt.md`.
  - Whenever code under `src/**` is modified (manually or by an AI agent), update all affected docs (including `docs/02-services/<service-name>/{README,test-spec,ai-prompt}.md` and any impacted `docs/01-specs/*.md`) in the same task so contracts, behavior, test specs, and deterministic AI generation prompts stay 100% in sync.
  - Conversely, whenever requirements or specs under `docs/**` are updated, sync the implementation and unit tests under `src/**` to match. When reconciling existing drift, take the **most up-to-date** side (uncommitted changes or latest `git log` timestamp) as the source of truth.
  - When adding a new reusable core service, always create both `src/app/core/services/<service-name>/` and `docs/02-services/<service-name>/` (all 3 files) and register it in `docs/02-services/README.md`.
  - **Docs Structure & Verifier Sync**: Whenever any file name, folder name, or file/folder location under `docs/` is added, renamed, or moved, automatically update `scripts/verify-docs-sync.mjs` (path checks, index checks, and required file lists) along with all affected links in `docs/**`, `README.md`, `AGENTS.md`, `.agents/skills/**`, and `.github/**` in the same task, then re-run `npm run verify:docs-sync`.

## Team Workflow & Shared Knowledge Base

Follow `.agents/skills/team-workflow/SKILL.md` so all developers and AI agents share the same project memory and never work from stale assumptions:

- **Pre-Flight Sync (Before Editing)**: Check `git status --short` and recent `git log -n 10 --oneline`, read `docs/05-team-context/5.1-status.md`, inspect relevant `Accepted` ADRs in `docs/04-decisions/README.md`, and check active handoffs in `docs/06-handoffs/README.md`.
- **Architecture & Database Decisions (ADRs)**: Never silently contradict an `Accepted` ADR. Whenever introducing or changing database/data-model structure, architecture, API contracts, auth, or security policies, record an ADR in `docs/04-decisions/` and register it in `docs/04-decisions/README.md`.
- **Progress & Distilled Handoffs**: Keep `docs/05-team-context/5.1-status.md` up to date when starting, completing, or blocking non-trivial tasks. When pausing mid-feature or finishing a complex design/debugging session, write a concise distilled handoff note in `docs/06-handoffs/` (never dump raw chat logs) and summarize context in the PR using `.github/PULL_REQUEST_TEMPLATE.md`.

## Git Commit Convention

Follow the Angular commit message standard: `<type>(<optional-scope>): <imperative lowercase summary without trailing period>`.

- Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Keep the header concise (≤ 72 characters) and add a short body when useful to explain what and why.

## Release Process

Always use the release script (`scripts/release.mjs`) instead of bumping versions or creating release tags manually (see `docs/07-guides/7.3-release-guide.md` for full automated and manual instructions):

- Run `npm run release:patch`, `npm run release:minor`, `npm run release:major`, or `npm run release -- <x.y.z>` (supports `--dry-run`, `--no-push`, `--skip-verify`, and `--allow-branch`).
- The script requires a clean working tree on `main` (unless `--allow-branch`), synchronizes `package.json`, `package-lock.json`, `src/environments/environment.base.ts` (`appVersion` and UTC `releaseDate`), and `docs/05-team-context/5.1-status.md`, runs verification (`verify:docs-sync`, `lint`, `prettier:check`, `test`), commits `chore(release): v<version>`, creates annotated tag `v<version>`, and pushes the branch and tag to `origin`.
- Pushing a `v*` tag triggers `.github/workflows/release.yml`, which verifies, creates the GitHub Release, and runs `.github/workflows/deploy-firebase-hosting.yml` and `.github/workflows/deploy-firebase-apphosting.yml` with `skip_checks: true`.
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
