# Team Workflow Step-by-Step Guide

This guide defines the day-to-day workflow so human developers and AI agents (Antigravity / Gemini, Claude Code, GitHub Copilot, etc.) collaborate seamlessly on a single shared Project Knowledge Base.

## 5 Collaboration Problems Solved

| Problem                                                                            | Repository Solution                                                                                                                            |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Agent B does not know _why_ the database/data model is structured a certain way | [`docs/project/decisions/`](../../project/decisions/README.md) (ADRs with Schema & Contract Impact)                                            |
| 2. Another developer's AI agent does not know prior architectural decisions        | [`docs/project/decisions/`](../../project/decisions/README.md) + [`AGENTS.md`](../../../AGENTS.md)                                             |
| 3. One agent edits code while another continues working from stale assumptions     | Pre-Flight Sync (`git status` / `git log`) + `npm run verify:docs-sync`                                                                        |
| 4. Discussions between a developer and an agent cannot be accessed by teammates    | [`docs/project/handoffs/`](../../project/handoffs/README.md) + [`.github/PULL_REQUEST_TEMPLATE.md`](../../../.github/PULL_REQUEST_TEMPLATE.md) |
| 5. Agents do not know completed, in-progress, or upcoming project stages           | [`docs/project/team-context/status.md`](../../project/team-context/status.md) + [`roadmap.md`](../../project/team-context/roadmap.md)          |

---

## Step 1 — Before Starting Work (Session Start / Pre-Flight Sync)

Whenever a developer opens a feature branch and starts a session with an AI agent:

1. Run `git pull` to fetch the latest code and documentation.
2. Per `AGENTS.md` and [`.agents/skills/team-workflow/SKILL.md`](../../../.agents/skills/team-workflow/SKILL.md), the AI agent checks the following before editing any code:
   - `git status --short` and `git log -n 10 --oneline` (to catch recent commits and uncommitted changes)
   - [`docs/project/team-context/status.md`](../../project/team-context/status.md) (to see active tasks/branches and avoid collisions)
   - [`docs/project/decisions/README.md`](../../project/decisions/README.md) (to respect relevant `Accepted` ADRs)
   - [`docs/project/handoffs/README.md`](../../project/handoffs/README.md) (to inherit findings from any `In Progress` handoff)
3. When starting a new feature branch, register your task and branch under **Active / In-Progress Work** in [`docs/project/team-context/status.md`](../../project/team-context/status.md).
4. **In derived projects (Upstream-First Check)**: Before editing any file, verify whether it is starter-owned in `starter-sync.config.json`. Never edit starter-owned paths (`src/app/core/`, starter components under `src/app/shared/components/`, `src/app/layouts/starter-layout/`, starter middleware under `src/server/middleware/`, `docs/starter/`) directly in a derived project — fix them in `angular-starter` first, commit, and sync via `npm run sync:starter`.

---

## Step 2 — Recording Architecture, Database & API Decisions (ADRs)

Whenever a task introduces or changes database/data-model structure, authentication, state management, API contracts, or security policies:

1. Ask the AI agent: _"Create a new ADR under `docs/project/decisions/` for this decision."_
2. Copy [`docs/starter/templates/adr-template.md`](../templates/adr-template.md) to `ADR-<NNNN>-<kebab-case-slug>.md` (e.g., `ADR-0001-firestore-data-model.md`).
3. Fill in **Context**, **Considered Options**, **Decision Outcome ("Why")**, and **Schema / Data Model / Contract Impact**.
4. Register the new ADR in [`docs/project/decisions/README.md`](../../project/decisions/README.md) (verified automatically by `npm run verify:docs-sync`).
5. When replacing a previous decision, mark the old ADR as `Superseded by ADR-XXXX` instead of deleting it.

> [!TIP]
> Routine bug fixes, copy edits, or minor UI tweaks do **not** require an ADR. Write an ADR whenever a future developer or AI agent might ask: _"Why was it built this way instead of X?"_

---

## Step 3 — Finishing a Task or Handing Off to Another Developer (Handoff & PR)

1. **Update Project Status**:
   - Move finished work to **Recently Completed** in [`docs/project/team-context/status.md`](../../project/team-context/status.md).
   - Update **Up Next** and **Known Blockers & Open Questions** with any newly discovered items.
2. **Write a Distilled Session Handoff (When Needed)**:
   - When pausing mid-feature for another developer or AI agent to pick up, or after a complex debugging/architecture session, copy [`handoff-template.md`](../templates/handoff-template.md) to `docs/project/handoffs/YYYY-MM-DD-<topic>.md` and register it in [`docs/project/handoffs/README.md`](../../project/handoffs/README.md).
   - **Rule**: Never dump raw chat logs. Distill key decisions, changed files, verification status, and exact next steps so a teammate can resume in under 2 minutes.
3. **Verify & Open Pull Request**:
   - Run verification before committing or opening a PR:
     ```bash
     npm run verify:docs-sync
     npm run sync:starter -- --check
     npm run lint
     npm run prettier:check
     ```
   - Fill out [`.github/PULL_REQUEST_TEMPLATE.md`](../../../.github/PULL_REQUEST_TEMPLATE.md) with ADR links, handoff links, and distilled AI/design notes.

---

## Step 4 — Cloning This Starter for a New Project

When cloning this white-label starter into a new product repository, follow [`starter-reuse-guide.md`](./starter-reuse-guide.md) (run `npm run init:project` to configure project `AGENTS.md` + `starter-sync.lock.json`, reset `docs/project/` for your product, and pull upstream starter improvements with `npm run sync:starter`).

---

## Quick AI Agent Prompts

- **Start a task**:
  > _"Run pre-flight sync first (`status.md`, relevant ADRs, active handoffs) and then begin implementing `<feature-name>`."_
- **Record a decision (ADR)**:
  > _"Create a new ADR in `docs/project/decisions/` documenting our `<topic>` decision (e.g., Firestore schema / Auth flow) and register it in `docs/project/decisions/README.md`."_
- **Update status & write a handoff**:
  > _"Update `docs/project/team-context/status.md` with today's progress and write a concise distilled handoff note in `docs/project/handoffs/`."_
