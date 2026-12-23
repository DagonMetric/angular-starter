# Architecture Decision Records (`docs/project/decisions/`)

This directory is the shared **decision log ("Why")** for both human developers and AI agents. Whenever an architectural, database/schema, API contract, security, or tooling decision is made, record it here so future developers and AI agents understand _why_ the system is built this way instead of guessing or accidentally reversing intentional trade-offs.

## When to Write an ADR

Create a new ADR whenever a change introduces or alters:

- **Database / Data Model Structure**: Collection/table design, indexing strategy, denormalization, migration rules, or security rules.
- **Architecture & Layer Boundaries**: New architectural layers, DI patterns, state management strategy, or routing/rendering modes.
- **External Integrations & APIs**: Authentication providers, analytics/logging sinks, payment/storage services, or API contract conventions.
- **Cross-Cutting Trade-offs**: Performance, caching, CSP/security policies, accessibility, or build/deployment tooling choices.

> [!TIP]
> Routine bug fixes, copy edits, or isolated UI tweaks do **not** need an ADR. Write an ADR when a future developer or AI agent might reasonably ask: _"Why was it built this way instead of X?"_

## ADR Index

| ID                                                                          | Title                                                                            | Category     | Status   | Date       |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------ | -------- | ---------- |
| [ADR-0001](./ADR-0001-white-label-layer-separation.md)                      | White-Label Layer Separation & Token-Driven Config                               | Architecture | Accepted | 2026-12-17 |
| [ADR-0002](./ADR-0002-signal-slice-state-and-ssr-preferences.md)            | Decoupled Signal Slice State & SSR-Safe Preferences                              | State & SSR  | Accepted | 2026-12-17 |
| [ADR-0003](./ADR-0003-hybrid-ssr-and-localized-routing.md)                  | Hybrid SSR Multi-Mode Builds & Prefix Localized Routing                          | SSR & i18n   | Accepted | 2026-12-17 |
| [ADR-0004](./ADR-0004-single-master-layout-and-flat-site-config.md)         | Single Configurable Master Layout & Streamlined SiteConfig                       | Architecture | Accepted | 2026-12-19 |
| [ADR-0005](./ADR-0005-starter-project-docs-separation-and-upstream-sync.md) | Separate `docs/starter/` vs. `docs/project/` & Config-Driven Upstream-First Sync | Architecture | Accepted | 2026-12-23 |

## Lifecycle Statuses

- **`Proposed`** — Under review by the team; not yet finalized.
- **`Accepted`** — Active decision that all developers and AI agents must follow.
- **`Deprecated`** — No longer recommended for new code, but still present in legacy areas.
- **`Superseded by ADR-XXXX`** — Replaced by a newer ADR (link to the replacement; never delete historical ADRs).

## How to Add a New ADR

1. Copy [`adr-template.md`](../../starter/templates/adr-template.md) to `ADR-<NNNN>-<kebab-case-slug>.md` (next sequential number, e.g., `ADR-0006-firestore-data-model.md`).
2. Fill in the **Context**, **Considered Options**, **Decision Outcome**, **Schema / Contract Impact** (if applicable), and **Consequences**.
3. Add a row to the **ADR Index** table above (verified automatically by `npm run verify:docs-sync`).
4. Reference the ADR ID in your PR description and [`docs/project/team-context/status.md`](../team-context/status.md) if it impacts active work.
