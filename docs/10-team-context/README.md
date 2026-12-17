# Team Context & Continuity (`docs/10-team-context/`)

This directory is the **shared operational memory** for all human developers and AI agents working on this repository. Its goal is to ensure that any developer or AI agent joining mid-project immediately knows:

1. **Where the project stands right now** ([`STATUS.md`](./STATUS.md)) — completed work, active branches/tasks, blockers, and immediate next steps.
2. **Where the project is heading** ([`ROADMAP.md`](./ROADMAP.md)) — milestones and upcoming feature phases.
3. **What was decided and discussed in prior sessions** ([`handoffs/README.md`](./handoffs/README.md)) — distilled, searchable handoff notes from complex AI/human sessions (never raw chat transcripts).
4. **Why architectural and data-model choices were made** ([`docs/09-decisions/README.md`](../09-decisions/README.md)) — Architecture Decision Records (ADRs).

## Team Operating Loop (Human + AI Agents)

```mermaid
flowchart LR
  A["1. Pre-Flight Sync\n(git status/log + STATUS.md + ADRs + latest handoff)"] --> B["2. Implement & Verify\n(Code + Tests + Docs Sync)"]
  B --> C["3. Record Knowledge\n(New ADR if needed + Update STATUS.md + Handoff note)"]
  C --> D["4. Commit & PR\n(PR Template + verify:docs-sync)"]
```

## File Responsibilities

| File / Folder                                            | Purpose                                                                           | Update Cadence                                    |
| -------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------- |
| [`team-workflow-guide.md`](./team-workflow-guide.md)     | Step-by-step team usage guide & ready-to-use AI prompts (Myanmar + English terms) | When team workflow practices evolve               |
| [`STATUS.md`](./STATUS.md)                               | Live snapshot: active tasks, owners/branches, recently completed, next queue      | Every completed task, PR, or handoff              |
| [`ROADMAP.md`](./ROADMAP.md)                             | High-level milestones (Done / Current / Planned)                                  | Per milestone or scope change                     |
| [`handoffs/README.md`](./handoffs/README.md)             | Index of distilled session handoffs for cross-developer / cross-agent pickup      | After multi-step, unfinished, or complex sessions |
| [`../09-decisions/README.md`](../09-decisions/README.md) | Permanent record of _why_ architecture, DB, or API choices were made              | Whenever a non-trivial decision is made           |

## Reusing in a Cloned Project

When cloning this white-label starter into a new product repository:

1. Reset [`STATUS.md`](./STATUS.md) and [`ROADMAP.md`](./ROADMAP.md) to your new project's Phase 1 goals.
2. Clear template-specific entries in [`handoffs/`](./handoffs/README.md) while keeping `README.md` and `_template.md`.
3. Keep `ADR-0001`–`ADR-0003` (if you retain the starter architecture) and add `ADR-0004+` for your product's database schema, authentication, and backend API decisions.
