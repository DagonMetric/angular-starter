# Project Documentation (`docs/`)

Single source of truth table of contents for product specifications, reusable core services, master layouts, architectural decisions (ADRs), team context, and session handoffs.

## Table of Contents

| Document                                                                                  | Description                                                                                        |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [01-specs/](./01-specs/README.md)                                                         | Core product, architecture, UI/UX design system, i18n, SSR/deployment, and template reuse specs    |
| &nbsp;&nbsp;├─ [1.1-prd.md](./01-specs/1.1-prd.md)                                        | Product requirements, built-in features, example pages, and non-functional requirements            |
| &nbsp;&nbsp;├─ [1.2-architecture.md](./01-specs/1.2-architecture.md)                      | White-label layer separation, one-way dependency rules, config tokens, and core services overview  |
| &nbsp;&nbsp;├─ [1.3-ui-ux-design-system.md](./01-specs/1.3-ui-ux-design-system.md)        | Material Design 3 theming, Color Mode, Text Size, SCSS design tokens, and typography               |
| &nbsp;&nbsp;├─ [1.4-i18n.md](./01-specs/1.4-i18n.md)                                      | Multi-language architecture (`en`, `my`), URL prefix routing, and `LanguageService` contract       |
| &nbsp;&nbsp;├─ [1.5-ssr-and-deployment.md](./01-specs/1.5-ssr-and-deployment.md)          | Hybrid SSR / Full SSR / SSG / SPA build modes, Express middleware, CSP/caching, and deployment     |
| &nbsp;&nbsp;└─ [1.6-starter-reuse-guide.md](./01-specs/1.6-starter-reuse-guide.md)        | Step-by-step checklist to clone and rebrand this starter template for a new project                |
| [02-services/](./02-services/README.md)                                                   | Index of all 11 reusable core services (each with `README.md`, `test-spec.md`, and `ai-prompt.md`) |
| [03-master-layouts/](./03-master-layouts/README.md)                                       | Index of reusable master layouts (`topbar-drawer`, `nav-rail`) and shared layout contracts         |
| [04-decisions/](./04-decisions/README.md)                                                 | Index of Architecture Decision Records (ADRs) capturing the _why_ behind architecture, DB & APIs   |
| [05-team-context/](./05-team-context/README.md)                                           | Shared team operating loop, living project status, and milestone roadmap                           |
| &nbsp;&nbsp;├─ [5.1-team-workflow-guide.md](./05-team-context/5.1-team-workflow-guide.md) | Step-by-step team usage guide and ready-to-use AI agent prompts                                    |
| &nbsp;&nbsp;├─ [5.2-status.md](./05-team-context/5.2-status.md)                           | Live project status: active work, recently completed items, next queue, and blockers               |
| &nbsp;&nbsp;└─ [5.3-roadmap.md](./05-team-context/5.3-roadmap.md)                         | High-level project milestones (Completed / Planned)                                                |
| [06-handoffs/](./06-handoffs/README.md)                                                   | Index of distilled session handoffs for seamless cross-developer and cross-agent pickup            |

## Where to Start

- **New Developer / First Time in Repo**: Read [README.md](../README.md), [1.2-architecture.md](./01-specs/1.2-architecture.md), and [5.1-team-workflow-guide.md](./05-team-context/5.1-team-workflow-guide.md).
- **Starting a Task (Human or AI Agent)**: Follow [AGENTS.md](../AGENTS.md) and check [5.2-status.md](./05-team-context/5.2-status.md) + [04-decisions/README.md](./04-decisions/README.md) before editing code.
- **Cloning for a New Project**: Follow [1.6-starter-reuse-guide.md](./01-specs/1.6-starter-reuse-guide.md).
- **Verifying Docs ↔ Code Sync**: Run `npm run verify:docs-sync` and `npm run prettier:check`.
