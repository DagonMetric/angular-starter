# Project Status (`STATUS.md`)

> **Last Updated**: 2026-12-17
> **Current Version / Baseline**: `v0.2.3` (`angular-untitled-project` white-label Angular v22.3 SSR starter)
> **Rule for AI Agents & Developers**: Read this file at the start of every session before making changes, and update it before opening a PR or ending a multi-step task.

## 1. Active / In-Progress Work

Track work currently underway so parallel developers and AI agents do not collide or build on stale assumptions.

| Task / Feature                                                                | Owner / Agent | Branch | Status | Notes / Dependencies |
| ----------------------------------------------------------------------------- | ------------- | ------ | ------ | -------------------- |
| _(None currently active — add your task here when starting a feature branch)_ | —             | —      | —      | —                    |

## 2. Recently Completed

- **Team Workflow & Shared AI Knowledge Base**: Added `docs/09-decisions/` (ADRs), `docs/10-team-context/` (`STATUS.md`, `ROADMAP.md`, `handoffs/`), `.agents/skills/team-workflow/SKILL.md`, `.github/PULL_REQUEST_TEMPLATE.md`, and `verify:docs-sync` validation.
- **Core Services Hardening (`v0.2.3`)**: Hardened `AppUpdateService` with edge-case tests and synced docs across all 11 core services (`app-state`, `app-update`, `color-mode`, `error-handling`, `language`, `logger`, `notification`, `screen-tracking`, `scroll-spy`, `seo`, `text-size`).
- **SSR, CSP & Self-Hosted Assets (`v0.2.1`–`v0.2.2`)**: Hardened Express CSP/cache headers, disabled `inlineCritical` CSS flicker, and self-hosted Inter, Noto Sans Myanmar, and subsetted Material Symbols Outlined fonts.

## 3. Up Next (Prioritized Queue)

1. Clone/rebrand template or begin product-specific feature modules following [docs/06-template-guide.md](../06-template-guide.md).
2. Add product-specific ADRs in `docs/09-decisions/` (e.g., database/Firestore schema, authentication strategy, API contract) before implementing backend integrations.
3. Add domain feature pages under `src/app/pages/` and register prerendered routes in `src/app/app.routes.server.ts`.

## 4. Known Blockers & Open Questions

- _(No active blockers)_

## 5. Key Active Contracts & Entry Points

- **Always-On AI Rules**: [AGENTS.md](../../AGENTS.md) (mirrored by [CLAUDE.md](../../CLAUDE.md), [GEMINI.md](../../GEMINI.md), and [.github/copilot-instructions.md](../../.github/copilot-instructions.md))
- **Architecture & Layer Boundaries**: [docs/02-architecture.md](../02-architecture.md) + [ADR-0001](../09-decisions/ADR-0001-white-label-layer-separation.md)
- **Core Service Specs (11 services)**: [docs/08-services/README.md](../08-services/README.md)
- **Automated Drift Check**: `npm run verify:docs-sync`
