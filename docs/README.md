# Project Documentation (`docs/`)

Documentation is strictly separated into two top-level directories so derived projects can sync starter updates cleanly without mixing project-specific docs and starter reference docs. Each directory owns its own Single-Source-of-Truth (SSOT) index — do not duplicate child document tables here.

## Documentation Indexes (SSOT)

| Directory       | Ownership                 | Index (SSOT)                                  | Contents                                                                                                                                                                                  |
| --------------- | ------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/project/` | Project-owned             | [docs/project/README.md](./project/README.md) | Product PRD, project specs, ADRs, live status, roadmap, and session handoffs (never overwritten by `npm run sync:starter`)                                                                |
| `docs/starter/` | Starter-owned (read-only) | [docs/starter/README.md](./starter/README.md) | Reusable Angular SSR architecture, design system, i18n, core services, starter components, master layout, guides, templates, and `AGENTS.starter.md` (updated via `npm run sync:starter`) |

## Where to Start

- **Product Requirements & Specs**: Start at [docs/project/README.md](./project/README.md).
- **Starting a Task (Human or AI Agent)**: Follow [AGENTS.md](../AGENTS.md) and check [status.md](./project/team-context/status.md) + [decisions/README.md](./project/decisions/README.md) before editing code.
- **Starter Architecture & Guides**: Browse [docs/starter/README.md](./starter/README.md) and [starter-reuse-guide.md](./starter/guides/starter-reuse-guide.md).
- **Verifying Docs ↔ Code Sync**: Run `npm run verify:docs-sync` and `npm run prettier:check`.
