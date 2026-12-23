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
   - **Code is newer (or code was just edited)**: Update the corresponding documentation (`docs/starter/services/<name>/{README,test-spec,ai-prompt}.md`, `docs/starter/specs/architecture.md`, `docs/starter/specs/i18n.md`, `docs/starter/specs/ssr-and-deployment.md`, etc.) to accurately describe the implementation, exported API, DI tokens, precedence rules, and unit tests.
   - **Doc is newer (or requirements/specs were just edited)**: Update the TypeScript implementation, unit tests, routes, or config files to fulfill the updated specification.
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
4. **Anti-FOUC & Query Param Contract**: Query param constants (`COLOR_MODE_QUERY_PARAM`, `TEXT_SIZE_QUERY_PARAM`) match `src/index.html`.
5. **Project-Wide Links, File Paths, Scripts & Routes**:
   - No broken relative markdown links across `docs/**/*.md`, `README.md`, and `AGENTS.md`.
   - No stale `src/...` or `docs/...` file path references.
   - Every documented `npm run <script>` exists in `package.json`.
   - Every non-default language in `src/app/config/site.config.ts` has routes in `src/app/app.routes.ts` and prerender entries in `src/app/app.routes.server.ts`.
6. **White-Label Layer Boundaries**: `core/`, `shared/`, and `layouts/` never import from `@config/` or `pages/`.
7. **Starter & Project Docs Structure Integrity**: `docs/README.md`, `docs/starter/` (`AGENTS.starter.md`, `specs/`, `services/`, `master-layouts/`, `guides/`, `templates/`), `docs/project/` (`prd.md`, `decisions/` with all `ADR-*.md` indexed, `team-context/{status,roadmap}.md`, `handoffs/` with all handoffs indexed), `starter-sync.config.json`, and `.agents/skills/team-workflow/SKILL.md` exist and stay indexed.
8. **Upstream-First Starter Drift Guard**: When `starter-sync.lock.json` is present (in derived projects), verifies no starter-owned file listed in `starter-sync.config.json` was modified locally.

> **Mandatory Verifier Maintenance**: Whenever any file name, folder name, or file/folder location under `docs/` is added, renamed, or moved, automatically update `scripts/verify-docs-sync.mjs` in the same task so its directory patterns, required file lists, and error messages match the new `docs/` structure before running `npm run verify:docs-sync`.

### Layer 2: Semantic Audit Checklist (AI Agent Review)

After `npm run verify:docs-sync` passes, perform a targeted semantic comparison for every modified area:

- **Behavior & Precedence**: Do runtime precedence rules (e.g., query param → `PREFERENCE_STORAGE` (localStorage / SSR cookie) → `SITE_CONFIG` default) match between code and docs?
- **Behavior of Options & Edge Cases**: Do option flags (`persist`, `syncQueryParam`, `navigate`, `noIndex`) behave identically to their documented defaults and edge cases?
- **Architectural Diagrams & Config Docs**: If layouts, routes, tokens, middleware, or rendering modes changed, verify `docs/project/prd.md` and `docs/starter/specs/` (`architecture.md`, `ui-ux-design-system.md`, `i18n.md`, `ssr-and-deployment.md`) reflect the current code.
- **Deterministic AI Prompts**: Confirm `docs/starter/services/<name>/ai-prompt.md` still contains exact imports, class structure, method signatures, and private helper logic so regenerating the service from scratch reproduces it ~100% identically.

## Final Verification Gate

Follow the **Hybrid Verification** policy in `AGENTS.md`:

- **Always run automatically (Essential):**
  - `npm run verify:docs-sync`
  - `npx prettier --check <changed-files>`
  - `npm run lint` and targeted spec tests (`npx ng test --watch=false --progress=false --include <spec-path>`) if TypeScript/HTML code was modified.
- **Heavy checks (`npm test` full suite / `npm run build`):** Only run automatically if explicitly requested by the user; otherwise prompt the user (**Essential only** / **Full verification** / **Skip**) when changes affect routing, SSR, config, or multiple modules.
