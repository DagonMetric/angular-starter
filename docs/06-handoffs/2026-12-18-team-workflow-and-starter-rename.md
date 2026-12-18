# Session Handoff: Team Workflow Knowledge Base & Rename to `angular-starter`

- **Date**: 2026-12-18
- **Author / Developer**: Project Maintainer
- **AI Tool / Agent**: Antigravity / Gemini
- **Branch / PR**: `main` (commits `3d240eb`..`af94781`)
- **Status**: `Ready for Review`

## 1. Goal & Context

Established a reusable Shared Project Knowledge Base, Persistent Agent Rules, and Development History workflow to support multi-developer + multi-agent collaboration, reorganized `docs/` for sequential Explorer sorting and single-source-of-truth (SSOT) clarity, and renamed the repository identity from `angular-untitled-project` to `angular-starter` ahead of renaming the local workspace folder and pushing to a new GitHub repository.

## 2. Key Decisions & Findings (Distilled from Discussion)

- **Sequential `docs/` Folder Structure (`01-specs/` – `07-guides/`)**: Separated pure specs (`01-specs/`), core services (`02-services/`), modular master layouts (`03-master-layouts/{nav-rail,topbar-drawer}/README.md`), ADRs (`04-decisions/`), live team state (`05-team-context/`), distilled session handoffs (`06-handoffs/`), and 100% reusable operational guides (`07-guides/`). Avoided mixing numbered folders and files in the same directory so IDE Explorer and GitHub always sort strictly in order.
- **Baseline ADRs Recorded**: Captured `ADR-0001` (white-label layer separation), `ADR-0002` (signal slice state & SSR preferences), and `ADR-0003` (hybrid SSR & localized routing) under `docs/04-decisions/`.
- **Automated Verifier Enforcement**: Extended `scripts/verify-docs-sync.mjs` (Suite 8) to enforce master layouts, ADR index completeness, team context files, handoffs index, and `07-guides/` presence, and added a mandatory rule in `AGENTS.md` + `doc-code-sync` skill so AI agents always update `verify-docs-sync.mjs` when `docs/` paths change.
- **Upstream Selective Sync & Reusability Map**: Documented 100% Reusable vs. Hybrid vs. Project-Specific file boundaries and `git remote add starter` selective sync commands in `docs/07-guides/7.1-starter-reuse-guide.md`.
- **Firebase Config Intentionally Preserved**: `src/environments/environment.base.ts` still uses `projectId: 'angular-untitled-project'` so existing Firebase Analytics does not break until a new Firebase project is provisioned.

## 3. Changes Made

- `docs/` — Reorganized into `01-specs/`..`07-guides/`, added `docs/README.md`, deduplicated cross-doc content, and added bidirectional spec/service/layout links.
- `.agents/skills/team-workflow/SKILL.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `AGENTS.md`, `README.md` — Wired shared team workflow and verifier maintenance rules.
- `scripts/verify-docs-sync.mjs` — Added Suite 8 (`verifyMasterLayoutsAndTeamKnowledgeBase()`).
- `package.json`, `package-lock.json`, `angular.json`, `src/index.html`, `src/app/config/**`, `public/**` — Renamed project to `Angular Starter` / `angular-starter` / `angular-starter.dagonmetric.dev` (and Myanmar localized title `အန်ဂူလာ စတာတာ`).

## 4. Verification Status

- [x] `node --check scripts/verify-docs-sync.mjs` (syntax valid)
- [x] `npx prettier --check` on all created/modified files
- [x] All 109 markdown files verified for zero broken links and zero stale path references
- [ ] Full `npm install` + `npm run verify:docs-sync` + `npm run lint` + `npm test` + `npm run build` _(deferred because `node_modules/` is not installed yet in this workspace)_

## 5. Exact Next Steps (After Reopening as `angular-starter/`)

1. Point `origin` to the new GitHub repository (`git remote set-url origin <NEW_REPO_URL>` or `git remote rename origin starter && git remote add origin <NEW_REPO_URL>`) and push `main`.
2. Run `npm install` and then run full verification (`npm run verify:docs-sync`, `npm run lint`, `npm test`, `npm run build`).
3. _(Optional)_ If migrating to a new Firebase project, update `firebaseWebConfig` in `src/environments/environment.base.ts`.
4. Mark this handoff `Closed` in `docs/06-handoffs/README.md` once steps 1–2 are verified.

## 6. Open Questions / Risks

- None. Working tree is clean and ready for root folder rename (`angular-untitled-project` → `angular-starter`).
