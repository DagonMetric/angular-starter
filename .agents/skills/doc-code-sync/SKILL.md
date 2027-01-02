---
name: doc-code-sync
description: Bidirectional semantic synchronization and automated verification between all project documentation (docs/**, README.md, AGENTS.md) and source code (src/**, package.json, angular.json). Use whenever code or documentation changes, or when asked to audit and reconcile doc-code drift using the most up-to-date source of truth.
---

# Bidirectional Doc ↔ Code Synchronization Skill

This skill ensures **all documentation (`docs/**`, `README.md`, `AGENTS.md`)** and **all implementation code (`src/**`, `package.json`, `angular.json`, `src/index.html`)** stay semantically and structurally synchronized — never drifting out of date.

## Source-of-Truth Rule: Most Up-to-Date Wins

When a mismatch (drift) is detected between a doc file and its corresponding code file:

1. **Check recency first**:
   - Inspect uncommitted working-tree edits (`git status --short`, `git diff`) — uncommitted changes in the current task are always the newest intent.
   - Otherwise compare last commit timestamps via `git log -1 --format="%ct %h %s" -- <docPath>` vs `git log -1 --format="%ct %h %s" -- <codePath>`.
2. **Reconcile toward the newer side**:
   - **Code is newer (or code was just edited)**: Update the corresponding documentation (`docs/project/prd.md`, `README.md`, `AGENTS.md`, or — in the upstream starter repository — `docs/starter/services/<name>/{README,test-spec,ai-prompt}.md`, `docs/starter/components/<name>/{README,test-spec,ai-prompt}.md`, and `docs/starter/specs/*.md`) to accurately describe the implementation, exported API, DI tokens, precedence rules, and unit tests.
   - **Doc is newer (or requirements/specs were just edited)**: Update the TypeScript implementation, unit tests, routes, or config files to fulfill the updated specification.
   - **Derived-project boundary**: If `starter-sync.lock.json` exists, never edit starter-owned files (`include` in `starter-sync.config.json`, including `docs/starter/**` and `scripts/verify-docs-sync.mjs`) directly in the derived project — fix upstream in the starter repository and sync via `npm run sync:starter`.
   - **Ambiguous conflict (both edited with contradictory behavior)**: Ask the user briefly before overwriting either side.

## Two-Layer Verification Workflow

### Layer 1: Deterministic Automated Verifier (`npm run verify:docs-sync`)

Always run:

```bash
npm run verify:docs-sync
```

`scripts/verify-docs-sync.mjs` uses the TypeScript Compiler API (`typescript`) to verify:

1. **Core Services Folder & Index Completeness**: 1-to-1 mapping between `src/app/core/services/<name>/` and `docs/starter/services/<name>/{README.md, test-spec.md, ai-prompt.md}` + `docs/starter/services/README.md`.
2. **AST Exported API & Public Member Contracts**: Every exported class, interface, type, const, function, public signal/method, and `inject(...)` dependency in `src/app/core/services/<name>/*.ts` must be documented in both `README.md` and `ai-prompt.md`.
3. **Unit Test Matrix Count**: The number of `it(...)` tests in `<name>.service.spec.ts` must match the numbered test rows in `docs/starter/services/<name>/test-spec.md`.
4. **Anti-FOUC, SEO, PWA, Allowed Hosts & Icon Font Sync**:
   - Inline anti-FOUC `<script nonce="__CSP_NONCE__">` block (`<!-- appearance-init:start -->`…`<!-- appearance-init:end -->` in `src/index.html`, with zero legacy `public/appearance-init*.js` files) and query param constants (`COLOR_MODE_QUERY_PARAM`, `TEXT_SIZE_QUERY_PARAM`) stay in sync (`npm run sync:appearance-init`).
   - `public/robots.txt` and `public/sitemap.xml` match production `siteUrl`, `<lastmod>` (`releaseDate`), and indexable routes in `src/app/app.routes.server.ts` (`npm run sync:seo-files`), and `angular.json` `security.allowedHosts` includes the production `siteUrl` hostname.
   - `public/manifest.webmanifest` and `src/index.html` PWA tags match `APP_CORE_CONFIG.pwa` (`npm run sync:pwa`).
   - Self-hosted Material Symbols icon font and manifest cover all icons used under `src/app/` (`npm run sync:icons-font`).
5. **Project-Wide Links, Anchors, File Paths, Versions, Scripts & Routes**:
   - No broken relative markdown links or heading `#anchor` links across `docs/**/*.md`, `README.md`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/*.md`, and `.agents/skills/*/SKILL.md`.
   - No stale `src/...` or `docs/...` file path references.
   - `src/environments/environment.base.ts` (`appVersion`) matches `package.json` (`version`) and `releaseDate` is a valid UTC ISO-8601 timestamp.
   - Every documented `npm run <script>` exists in `package.json`.
   - Every non-default language in `src/app/config/app-core.config.ts` has routes in `src/app/app.routes.ts` and prerender entries in `src/app/app.routes.server.ts`.
6. **White-Label Layer Boundaries**: `core/`, `shared/`, and `layouts/` never import from `@config/` or `pages/`.
7. **Starter & Project Docs Structure Integrity**: `docs/README.md`, `docs/starter/` (`AGENTS.starter.md`, `specs/`, `services/`, `components/` with 3-file + exported-symbol parity for documented starter components, `layouts/`, `guides/`, `templates/`), `docs/project/` (`prd.md`, `decisions/` with all `ADR-*.md` indexed, `team-context/{status,roadmap}.md`, `handoffs/` with all handoffs indexed), `starter-sync.config.json`, and `.agents/skills/team-workflow/SKILL.md` exist and stay indexed.
8. **Upstream-First Starter Drift & Anti-Workaround Guard**: When `starter-sync.lock.json` is present (in derived projects), verifies no starter-owned file listed in `starter-sync.config.json` was modified locally and runs `checkDerivedProjectWorkarounds()` to flag local SSR/analytics/script workarounds unless annotated with `// starter-override: <ADR>`. In the upstream starter repo, verifies `starter-sync.config.json` `include` and `hybridReview` completeness.

> **Mandatory Verifier Maintenance (Upstream Starter Repo)**: Whenever any required file name, folder name, or location under `docs/` is added, renamed, or moved in the starter repository, update `scripts/verify-docs-sync.mjs` in the same task so its directory patterns, required file lists, and error messages stay synchronized before running `npm run verify:docs-sync`. Derived projects should keep required `docs/project/` indexes (`decisions/README.md`, `handoffs/README.md`, `team-context/{status,roadmap}.md`, `prd.md`) intact and pull verifier updates via `npm run sync:starter`.

### Layer 2: Semantic Audit Checklist (AI Agent Review)

After `npm run verify:docs-sync` passes, perform a targeted semantic comparison for every modified area:

- **Behavior & Precedence**: Do runtime precedence rules (e.g., query param → `PREFERENCE_STORAGE` (localStorage / SSR cookie) → `APP_CORE_CONFIG` default) match between code and docs?
- **Behavior of Options & Edge Cases**: Do option flags (`persist`, `syncQueryParam`, `navigate`, `noIndex`) behave identically to their documented defaults and edge cases?
- **Architectural Diagrams & Config Docs**: If layouts, routes, tokens, middleware, or rendering modes changed, verify `docs/project/prd.md` and `docs/starter/specs/` (`architecture.md`, `ui-ux-design-system.md`, `i18n.md`, `ssr-and-deployment.md`) reflect the current code.
- **Deterministic AI Prompts**: Confirm `docs/starter/services/<name>/ai-prompt.md` still contains exact imports, class structure, method signatures, and private helper logic so regenerating the service from scratch reproduces it ~100% identically.

## Final Verification Gate

Follow the **Hybrid Verification** policy in `docs/starter/AGENTS.starter.md`:

- **Always run automatically (Essential):**
  - `npm run verify:docs-sync`
  - `npx prettier --check <changed-files>`
  - `npm run lint` and targeted spec tests (`npx ng test --watch=false --progress=false --include <spec-path>`) if TypeScript/HTML code was modified (and `npm run test:scripts` if `scripts/` changed).
- **Heavy checks (`npm test` full suite / `npm run build`):** Only run automatically if explicitly requested by the user; otherwise prompt the user (**Essential only** / **Full verification** / **Skip**) when changes affect routing, SSR, config, or multiple modules.
