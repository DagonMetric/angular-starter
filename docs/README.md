# Project Documentation (`docs/`)

Single source of truth table of contents for product specifications, reusable core services, master layouts, architectural decisions (ADRs), team context, session handoffs, and practical guides.

## Table of Contents

| Document                                                                                | Description                                                                                                                |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| [01-specs/](./01-specs/README.md)                                                       | Core product, architecture, UI/UX design system, i18n, and SSR/deployment specifications                                   |
| &nbsp;&nbsp;├─ [1.1-prd.md](./01-specs/1.1-prd.md)                                      | Product requirements, built-in features, example pages, and non-functional requirements                                    |
| &nbsp;&nbsp;├─ [1.2-architecture.md](./01-specs/1.2-architecture.md)                    | White-label layer separation, one-way dependency rules, config tokens, and core services overview                          |
| &nbsp;&nbsp;├─ [1.3-ui-ux-design-system.md](./01-specs/1.3-ui-ux-design-system.md)      | Material Design 3 theming, Color Mode, Text Size, SCSS design tokens, and typography                                       |
| &nbsp;&nbsp;├─ [1.4-i18n.md](./01-specs/1.4-i18n.md)                                    | Multi-language architecture (`en`, `my`), URL prefix routing, and `LanguageService` contract                               |
| &nbsp;&nbsp;└─ [1.5-ssr-and-deployment.md](./01-specs/1.5-ssr-and-deployment.md)        | Hybrid SSR / Full SSR / SSG / SPA build modes, Express middleware, CSP/caching, and deployment                             |
| [02-services/](./02-services/README.md)                                                 | Index of all 12 reusable core services (each with `README.md`, `test-spec.md`, and `ai-prompt.md`)                         |
| [03-master-layouts/](./03-master-layouts/README.md)                                     | Single configurable master layout (`MasterLayoutComponent`) and `SITE_CONFIG.layout` contract                              |
| [04-decisions/](./04-decisions/README.md)                                               | Index of Architecture Decision Records (ADRs) capturing the _why_ behind architecture, DB & APIs                           |
| [05-team-context/](./05-team-context/README.md)                                         | Shared team operating loop, living project status, and milestone roadmap                                                   |
| &nbsp;&nbsp;├─ [5.1-status.md](./05-team-context/5.1-status.md)                         | Live project status: active work, recently completed items, next queue, and blockers                                       |
| &nbsp;&nbsp;└─ [5.2-roadmap.md](./05-team-context/5.2-roadmap.md)                       | High-level project milestones (Completed / Planned)                                                                        |
| [06-handoffs/](./06-handoffs/README.md)                                                 | Index of distilled session handoffs for seamless cross-developer and cross-agent pickup                                    |
| [07-guides/](./07-guides/README.md)                                                     | Reusable operational guides for starter reuse, rebranding, upstream sync, and team workflow                                |
| &nbsp;&nbsp;├─ [7.1-starter-reuse-guide.md](./07-guides/7.1-starter-reuse-guide.md)     | Starter cloning/rebranding checklist, reusable file map, and Git upstream selective sync                                   |
| &nbsp;&nbsp;├─ [7.2-team-workflow-guide.md](./07-guides/7.2-team-workflow-guide.md)     | Step-by-step developer + AI agent team workflow and ready-to-use prompts                                                   |
| &nbsp;&nbsp;├─ [7.3-release-guide.md](./07-guides/7.3-release-guide.md)                 | Automated and manual release instructions, `appVersion`/`releaseDate` sync, and Firebase Hosting / App Hosting CI/CD       |
| &nbsp;&nbsp;├─ [7.4-search-indexing-guide.md](./07-guides/7.4-search-indexing-guide.md) | Site-wide search engine indexing control (`allowSearchIndexing` / `ALLOW_SEARCH_INDEXING`) for CI, Firebase, and Cloud Run |
| &nbsp;&nbsp;└─ [7.5-site-url-guide.md](./07-guides/7.5-site-url-guide.md)               | Canonical site origin configuration (`siteUrl` / `SITE_URL`) across local dev, staging/preview builds, and CI/Firebase     |

## Where to Start

- **New Developer / First Time in Repo**: Read [README.md](../README.md), [1.2-architecture.md](./01-specs/1.2-architecture.md), and [7.2-team-workflow-guide.md](./07-guides/7.2-team-workflow-guide.md).
- **Starting a Task (Human or AI Agent)**: Follow [AGENTS.md](../AGENTS.md) and check [5.1-status.md](./05-team-context/5.1-status.md) + [04-decisions/README.md](./04-decisions/README.md) before editing code.
- **Cloning for a New Project**: Follow [7.1-starter-reuse-guide.md](./07-guides/7.1-starter-reuse-guide.md).
- **Verifying Docs ↔ Code Sync**: Run `npm run verify:docs-sync` and `npm run prettier:check`.
