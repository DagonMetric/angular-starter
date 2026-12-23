# Project Documentation (`docs/`)

Documentation is strictly separated into two top-level directories so derived projects can sync starter updates cleanly without mixing project-specific docs and starter reference docs:

- **[`docs/project/`](./project/README.md)** — **Project-specific** documentation owned by this application (PRD, ADRs, live team status, roadmap, session handoffs). Never overwritten when syncing from the starter.
- **[`docs/starter/`](./starter/README.md)** — **Starter-owned** reusable reference documentation (architecture, design system, i18n, SSR, core services, master layout, guides, templates, and `AGENTS.starter.md`). In derived projects, treat `docs/starter/` as read-only and update it via `npm run sync:starter`.

## Table of Contents

| Section                                                              | Ownership     | Description                                                                                           |
| -------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------- |
| [project/](./project/README.md)                                      | Project-owned | Product requirements (`prd.md`), ADRs (`decisions/`), team status/roadmap (`team-context/`), handoffs |
| &nbsp;&nbsp;├─ [prd.md](./project/prd.md)                            | Project-owned | Product requirements, built-in features, pages, and non-functional requirements                       |
| &nbsp;&nbsp;├─ [decisions/](./project/decisions/README.md)           | Project-owned | Architecture Decision Records (ADRs) capturing the _why_ behind architecture, DB, and APIs            |
| &nbsp;&nbsp;├─ [team-context/](./project/team-context/README.md)     | Project-owned | Live project status (`status.md`) and milestone roadmap (`roadmap.md`)                                |
| &nbsp;&nbsp;└─ [handoffs/](./project/handoffs/README.md)             | Project-owned | Distilled session handoffs for seamless cross-developer and cross-agent pickup                        |
| [starter/](./starter/README.md)                                      | Starter-owned | Reusable white-label Angular SSR starter reference specs, services, layouts, guides, and AI rules     |
| &nbsp;&nbsp;├─ [AGENTS.starter.md](./starter/AGENTS.starter.md)      | Starter-owned | Reusable Angular, TypeScript, SSR, accessibility, and upstream-first AI engineering rules             |
| &nbsp;&nbsp;├─ [specs/](./starter/specs/README.md)                   | Starter-owned | Architecture, UI/UX design system, i18n, and SSR/deployment specifications                            |
| &nbsp;&nbsp;├─ [services/](./starter/services/README.md)             | Starter-owned | Index of all 12 reusable core services (each with `README.md`, `test-spec.md`, and `ai-prompt.md`)    |
| &nbsp;&nbsp;├─ [master-layouts/](./starter/master-layouts/README.md) | Starter-owned | Single configurable master layout (`MasterLayoutComponent`) and `SITE_CONFIG.layout` contract         |
| &nbsp;&nbsp;├─ [guides/](./starter/guides/README.md)                 | Starter-owned | Operational guides for starter reuse/sync, team workflow, releases, env vars, indexing, and site URLs |
| &nbsp;&nbsp;└─ [templates/](./starter/templates/README.md)           | Starter-owned | Reusable PRD, ADR, and session handoff templates                                                      |

## Where to Start

- **New Developer / First Time in Repo**: Read [README.md](../README.md), [architecture.md](./starter/specs/architecture.md), and [team-workflow-guide.md](./starter/guides/team-workflow-guide.md).
- **Starting a Task (Human or AI Agent)**: Follow [AGENTS.md](../AGENTS.md) and check [status.md](./project/team-context/status.md) + [decisions/README.md](./project/decisions/README.md) before editing code.
- **Cloning or Syncing from Starter**: Follow [starter-reuse-guide.md](./starter/guides/starter-reuse-guide.md) and `starter-sync.config.json`.
- **Verifying Docs ↔ Code Sync**: Run `npm run verify:docs-sync` and `npm run prettier:check`.
