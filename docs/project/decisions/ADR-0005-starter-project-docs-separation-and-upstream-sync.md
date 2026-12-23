# ADR-0005: Separate `docs/starter/` vs. `docs/project/` & Config-Driven Upstream-First Sync

- **Status**: Accepted
- **Date**: 2026-12-23
- **Category**: Architecture
- **Authors / Agents**: Maintainer + AI Assistant

## Context

Projects derived from `angular-starter` need to evolve their own product documentation (PRD, ADRs, team status, handoffs) and custom AI skills without colliding with starter-owned reference docs, reusable Angular layers (`core/`, `shared/`, `layouts/`, `styles/`), or Express SSR middleware. Previously:

1. Project-specific docs (`1.1-prd.md`, `04-decisions/`, `05-team-context/`, `06-handoffs/`) and starter-owned docs (`02-services/`, `03-master-layouts/`, `07-guides/`) lived side by side under `docs/`, requiring fragile cherry-picking during upstream syncs.
2. Root `AGENTS.md` mixed project context with reusable engineering rules, forcing manual `git checkout -p` merges on upstream updates.
3. Upstream syncing relied on ad-hoc `git checkout starter/main -- ...` commands, which do not remove deleted/renamed starter files, do not track the synced commit, and provide no automated guardrail against accidental local edits to starter-owned files in derived projects.

## Considered Options

1. **Keep flat `docs/` and remap paths during sync (`docs/02-services` → `docs/starter/02-services`)**:
   - Rejected because changing directory depth between `angular-starter` and derived projects breaks relative markdown links (`../../src/...`, `../01-specs/...`).
2. **Nest AI skills into `.agents/skills/starter/` and `.agents/skills/project/`**:
   - Rejected because AI agent runtimes (Antigravity, Claude Code, Codex, Agent Skills spec) auto-discover skills 1-level deep at `.agents/skills/<skill-name>/SKILL.md`.
3. **Separate `docs/starter/` & `docs/project/` in both starter and derived repos, split `AGENTS.md` + `docs/starter/AGENTS.starter.md`, keep skills flat with config-driven manifest (`starter-sync.config.json`) + `scripts/sync-starter.mjs` + lockfile drift guard** _(Chosen)_.

## Decision Outcome

1. **Symmetric `docs/` Separation**:
   - `docs/starter/` holds 100% starter-owned reference docs (`AGENTS.starter.md`, `specs/`, `services/`, `master-layouts/`, `guides/`, `templates/`).
   - `docs/project/` holds 100% project-owned docs (`prd.md`, `decisions/`, `team-context/`, `handoffs/`).
   - Root `docs/README.md` indexes both sections. Relative links work identically in `angular-starter` and every derived project.
2. **Modular AI Configuration**:
   - Reusable engineering rules live in `docs/starter/AGENTS.starter.md`.
   - Root `AGENTS.md` contains only project-specific context, the Upstream-First policy, and a link to `docs/starter/AGENTS.starter.md`.
   - `.agents/skills/<skill-name>/SKILL.md` remains 1-level deep; starter skills are listed explicitly in `starter-sync.config.json`, while derived projects prefix custom skills with `<project-prefix>-*`.
3. **Config-Driven Upstream-First Sync (`starter-sync.config.json` + `scripts/sync-starter.mjs`)**:
   - `starter-sync.config.json` declares `remote`, `repository`, `ref`, `include`, `exclude`, and `hybridReview`.
   - `npm run sync:starter` performs an exact mirror sync (additions, updates, and deletions) from either a git remote or a local starter repo (`--source ../angular-starter`), reports changes in `hybridReview` files, and writes `starter-sync.lock.json` with SHA-256 hashes.
   - `npm run sync:starter -- --check` (also wired into `npm run verify:docs-sync`) fails offline if any starter-owned file is modified locally in a derived project, enforcing that core/layout fixes happen upstream in `angular-starter` first.

## Consequences

- **Positive**: Zero-conflict doc sync, zero broken relative links, zero manual `AGENTS.md` merges, automatic cleanup of deleted starter files, offline local-first testing via `--source`, and enforceable Upstream-First discipline for both human developers and AI agents.
- **Trade-off**: Derived projects must maintain `starter-sync.lock.json` (auto-updated by `init:project` and `sync:starter`) and explicitly add any intentional local override to `exclude` in `starter-sync.config.json`.
