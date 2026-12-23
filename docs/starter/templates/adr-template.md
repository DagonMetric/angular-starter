# ADR-NNNN: <Short Decision Title>

- **Status**: Proposed | Accepted | Deprecated | Superseded by ADR-XXXX
- **Date**: YYYY-MM-DD
- **Deciders**: <Developer(s) / Team Role>
- **Category**: Architecture | Database & Schema | API & Integration | State & SSR | Security | Tooling

## 1. Context & Problem Statement

Describe the technical or business problem, constraints, and forces that triggered this decision. What question are we answering?

## 2. Decision Drivers

- Driver 1 (e.g., SSR compatibility, zero brand coupling, query latency)
- Driver 2 (e.g., team maintainability, cost, security)

## 3. Considered Options

1. **Option A — `<Name>`** (Chosen)
   - _Pros_: ...
   - _Cons_: ...
2. **Option B — `<Name>`**
   - _Pros_: ...
   - _Cons_: ...
3. **Option C — `<Name>`**
   - _Pros_: ...
   - _Cons_: ...

## 4. Decision Outcome ("Why")

State the chosen option clearly and explain **why** it was selected over the alternatives. Call out any non-obvious invariants that future developers and AI agents must preserve.

## 5. Schema / Data Model / Contract Impact _(Optional — Required for DB & API Decisions)_

Document key structures, invariants, relationships, indexes, or public contracts so any AI agent working on related features understands the exact design:

- **Entities / Collections / Tables**: ...
- **Key Relationships & Ownership**: ...
- **Indexing / Query Constraints**: ...
- **Security / Access Rules**: ...

## 6. Consequences

- **Positive**: What becomes easier or safer?
- **Negative / Trade-offs**: What limitations or maintenance costs are accepted?
- **Follow-up Actions**: Any migrations, docs, or tests required.

## 7. Related Files & References

- Code: `<path/to/file.ts>`
- Docs: `<path/to/doc.md>`
- Related ADRs: `ADR-XXXX`
