# Team Context & Continuity (`docs/project/team-context/`)

Shared live project state for all human developers and AI agents working on this repository.

## Team Operating Loop

```mermaid
flowchart LR
  A["1. Pre-Flight Sync\n(git status/log + status.md + ADRs + handoffs)"] --> B["2. Implement & Verify\n(Code + Tests + Docs Sync)"]
  B --> C["3. Record Knowledge\n(New ADR if needed + Update status.md + Handoff)"]
  C --> D["4. Commit & PR\n(PR Template + verify:docs-sync)"]
```

## File Responsibilities

| File / Folder                                                                            | Purpose                                                                      | Update Cadence                                    |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------- |
| [`status.md`](./status.md)                                                               | Live snapshot: active tasks, owners/branches, recently completed, next queue | Every completed task, PR, or handoff              |
| [`roadmap.md`](./roadmap.md)                                                             | High-level milestones (Done / Current / Planned)                             | Per milestone or scope change                     |
| [`../06-handoffs/README.md`](../handoffs/README.md)                                      | Index of distilled session handoffs for cross-developer / cross-agent pickup | After multi-step, unfinished, or complex sessions |
| [`../04-decisions/README.md`](../decisions/README.md)                                    | Permanent record of _why_ architecture, DB, or API choices were made         | Whenever a non-trivial decision is made           |
| [`../07-guides/7.2-team-workflow-guide.md`](../../starter/guides/team-workflow-guide.md) | Step-by-step developer + AI agent usage guide & ready-to-use prompts         | When team workflow practices evolve               |

> **Reusing in a Cloned Project**: See [7.1-starter-reuse-guide.md (Step 7)](../../starter/guides/starter-reuse-guide.md#7-update-project-context-in-docs--ai-config) for how to reset team context files and start product-specific ADRs.
