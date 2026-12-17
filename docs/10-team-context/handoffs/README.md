# Distilled Session Handoffs (`docs/10-team-context/handoffs/`)

AI chat histories are stored locally per developer and cannot be read by teammates or other AI agents. This folder solves that gap by storing **concise, distilled handoff notes** in Git whenever a developer or AI agent completes a complex investigation, makes non-obvious trade-offs, or pauses mid-feature.

## Rules

1. **Distill, never dump**: Do **not** paste raw chat logs. Summarize only what the next developer or AI agent needs to continue accurately in under 2 minutes of reading.
2. **Naming Convention**: `YYYY-MM-DD-<short-topic>.md` (e.g., `2026-12-18-auth-flow-setup.md`).
3. **When to Write a Handoff**:
   - Pausing mid-feature so another developer or AI agent can resume seamlessly.
   - Finishing a deep debugging or architecture discussion whose key findings aren't obvious from code diffs alone.
   - Completing a multi-file refactor that affects how other teammates should build on top of it.
4. **Promote Durable Decisions**: If a session produces a permanent architecture or database decision, create an ADR in [`docs/09-decisions/`](../../09-decisions/README.md) and link to it from the handoff.
5. **Cleanup**: Once a handoff's work is fully merged and absorbed into permanent docs/ADRs, mark its status as `Closed` (or archive/prune old handoffs periodically to keep context crisp).

## Active & Recent Handoffs

| Date                                                                                                | File | Topic | Status | Owner |
| --------------------------------------------------------------------------------------------------- | ---- | ----- | ------ | ----- |
| _(No active handoffs yet — copy [`_template.md`](./_template.md) when creating your first handoff)_ | —    | —     | —      | —     |
