---
name: team-workflow
description: Shared multi-developer and multi-agent team workflow for reading project status, architectural/database decisions (ADRs), and distilled session handoffs before coding, preventing stale-context collisions, and recording updates before finishing a task or opening a PR. Use at the start and end of every non-trivial feature, refactor, or cross-developer handoff.
---

# Shared Team Workflow & AI Continuity Skill

This skill keeps all developers and AI agents aligned on **current project state**, **architectural & database decisions ("why")**, **latest code changes**, and **cross-session discussions**.

## Phase 1: Pre-Flight Context Sync (Before Editing Any Code)

At the start of every non-trivial task, run this quick 60-second check before designing or editing files:

1. **Check Live Git State (Prevent Stale Code Assumptions)**:
   - Run `git status --short` and `git log -n 10 --oneline` to see recent commits and uncommitted changes from teammates or prior agents.
   - Never rely on assumptions about older code; always read the current files on disk before editing.
2. **Read Current Project Status & Product Scope**:
   - Read `docs/project/team-context/status.md` to check **Active / In-Progress Work** (avoid colliding with another developer/agent's branch), **Recently Completed**, **Up Next**, and **Blockers**.
   - When starting a multi-session or parallel feature branch, register your task and branch under **Active / In-Progress Work** in `docs/project/team-context/status.md`.
   - When scoping product requirements or milestones, also check `docs/project/prd.md` and `docs/project/team-context/roadmap.md`.
3. **Check Relevant Decisions (ADRs)**:
   - Read `docs/project/decisions/README.md` and open any `Accepted` ADR relevant to your task (architecture, database/schema, state, SSR, i18n, auth, security).
   - Never silently violate or reverse an `Accepted` ADR. If requirements changed, propose a superseding ADR first.
4. **Check Active Session Handoffs**:
   - Check `docs/project/handoffs/README.md` for any `In Progress (Needs Pickup)` handoff related to your area so you inherit prior findings and decisions.
5. **Check Starter Layer Ownership (Derived Projects)**:
   - If `starter-sync.lock.json` exists (meaning this is a derived project), check `starter-sync.config.json` before editing files.
   - Treat paths under `include` as read-only upstream starter files: fix bugs or enhancements in the upstream starter repository first and sync via `npm run sync:starter` (or, if an intentional local fork is required, add the path to `exclude` and record the rationale in an ADR).
   - Files under `hybridReview` (such as `package.json`, `angular.json`, `.github/`, `src/server.ts`, and root routes) are safe to customize locally and are reported on future starter syncs for manual review.

## Phase 2: Capture New Decisions While Working (ADRs)

Whenever your task introduces or modifies a **database/data model structure**, **architectural pattern**, **API contract**, **authentication/security rule**, or **non-obvious trade-off**:

1. Copy `docs/starter/templates/adr-template.md` to `docs/project/decisions/ADR-<NNNN>-<kebab-case-slug>.md`.
2. Clearly document **Context**, **Considered Options**, **Decision Outcome ("Why")**, and **Schema / Data Model / Contract Impact** (for DB/API changes).
3. Register the new ADR in `docs/project/decisions/README.md` (enforced by `npm run verify:docs-sync`).
4. If replacing an older decision, mark the old ADR as `Superseded by ADR-<NNNN>` rather than deleting it.

## Phase 3: End-of-Task Knowledge Sync & Handoff

Before concluding a non-trivial task, switching developers, or opening a Pull Request:

1. **Update `docs/project/team-context/status.md`**:
   - Move completed items to **Recently Completed**, update **Active / In-Progress Work**, and add any newly discovered **Blockers / Open Questions** or **Up Next** items.
2. **Write or Close Distilled Session Handoffs (When Needed)**:
   - Create `docs/project/handoffs/YYYY-MM-DD-<short-topic>.md` from `docs/starter/templates/handoff-template.md` and register it in `docs/project/handoffs/README.md` whenever:
     - Work is paused mid-feature for another developer or AI agent to pick up.
     - A complex debugging/architecture discussion produced key findings not obvious from the Git diff.
   - If you finished work from an existing `In Progress` handoff, mark it as `Completed` in both the handoff file and `docs/project/handoffs/README.md`.
   - **Rule**: Keep handoffs concise and distilled (decisions, changed files, verification status, exact next steps) — never paste raw chat transcripts.
3. **Sync Core Docs & Verify**:
   - Follow `.agents/skills/doc-code-sync/SKILL.md` and the **Hybrid Verification** rules in `docs/starter/AGENTS.starter.md` (`npm run verify:docs-sync` — which includes `starter-sync.lock.json` drift checks in derived projects — `npm run lint`, `npx prettier --check <changed-files>`, and targeted unit/script tests).
4. **Prepare PR Context**:
   - Summarize changes using `.github/PULL_REQUEST_TEMPLATE.md` so reviewers and future agents can trace the PR to its ADR(s), `status.md` update, and verification checks.
