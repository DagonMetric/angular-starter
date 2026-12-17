# Project Roadmap (`ROADMAP.md`)

High-level milestone plan for human developers and AI agents. Keep tactical day-to-day tasks in [`STATUS.md`](./STATUS.md) and architectural "why" records in [`docs/09-decisions/`](../09-decisions/README.md).

## Milestone 1: White-Label Angular SSR Foundation — Completed (`v0.1.0`–`v0.2.0`)

- [x] Angular v22.3 standalone + Signals + Material Design 3 design system (`src/app/styles/`)
- [x] Strict reusable vs. project-specific layer separation with Zod-validated `SITE_CONFIG`
- [x] Master Layouts (`topbar-drawer`, `nav-rail`) and reusable appearance/i18n UI components
- [x] 11 SSR-safe core services with co-located models, unit tests, and `docs/08-services/` specs
- [x] Hybrid SSR, Full SSR, Prerendered (SSG), and Pure SPA build modes + Express 5 middleware

## Milestone 2: Hardening, Self-Hosted Assets & Doc-Code Sync — Completed (`v0.2.1`–`v0.2.3`)

- [x] Self-hosted fonts & automated Material Symbols subsetting (`npm run sync:icons-font`)
- [x] CSP hardening, SSR hydration fixes, and Firebase Analytics / Gtag logger sinks
- [x] Automated AST-based `npm run verify:docs-sync` verifier and Hybrid Verification workflow

## Milestone 3: Shared Team Workflow & AI Continuity — Completed

- [x] Architecture Decision Records (`docs/09-decisions/`) with baseline ADRs and DB/API template
- [x] Living Project Status (`STATUS.md`), Roadmap (`ROADMAP.md`), and Distilled Session Handoffs (`handoffs/`)
- [x] Portable `team-workflow` agent skill and GitHub PR template integrated with `verify:docs-sync`

## Milestone 4: Product Feature Delivery — Planned _(Customize per cloned project)_

- [ ] Define product-specific domain requirements in `docs/01-prd.md`
- [ ] Record Database / Backend / Auth ADRs in `docs/09-decisions/`
- [ ] Build product feature pages (`src/app/pages/`) and domain services
- [ ] Configure production deployment environment and CI/CD secrets
