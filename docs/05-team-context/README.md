# Team Context & Continuity (`docs/05-team-context/`)

Shared live project state for all human developers and AI agents working on this repository.

## Team Operating Loop

```mermaid
flowchart LR
  A["1. Pre-Flight Sync\n(git status/log + 5.1-status.md + ADRs + handoffs)"] --> B["2. Implement & Verify\n(Code + Tests + Docs Sync)"]
  B --> C["3. Record Knowledge\n(New ADR if needed + Update 5.1-status.md + Handoff)"]
  C --> D["4. Commit & PR\n(PR Template + verify:docs-sync)"]
```

## File Responsibilities

| File / Folder                                                                        | Purpose                                                                      | Update Cadence                                    |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------- |
| [`5.1-status.md`](./5.1-status.md)                                                   | Live snapshot: active tasks, owners/branches, recently completed, next queue | Every completed task, PR, or handoff              |
| [`5.2-roadmap.md`](./5.2-roadmap.md)                                                 | High-level milestones (Done / Current / Planned)                             | Per milestone or scope change                     |
| [`../06-handoffs/README.md`](../06-handoffs/README.md)                               | Index of distilled session handoffs for cross-developer / cross-agent pickup | After multi-step, unfinished, or complex sessions |
| [`../04-decisions/README.md`](../04-decisions/README.md)                             | Permanent record of _why_ architecture, DB, or API choices were made         | Whenever a non-trivial decision is made           |
| [`../07-guides/7.2-team-workflow-guide.md`](../07-guides/7.2-team-workflow-guide.md) | Step-by-step developer + AI agent usage guide & ready-to-use prompts         | When team workflow practices evolve               |

> **Reusing in a Cloned Project**: See [7.1-starter-reuse-guide.md (Step 7)](../07-guides/7.1-starter-reuse-guide.md#7-update-project-context-in-docs--ai-config) for how to reset team context files and start product-specific ADRs.
