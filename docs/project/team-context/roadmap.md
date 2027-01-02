# Project Roadmap (`roadmap.md`)

High-level milestone plan for human developers and AI agents. Keep tactical day-to-day tasks in [`status.md`](./status.md) and architectural "why" records in [`docs/project/decisions/`](../decisions/README.md).

## Milestone 1: White-Label Angular SSR Foundation — Completed (`v0.1.0`–`v0.2.0`)

- [x] Angular v22.3 standalone + Signals + Material Design 3 design system (`src/app/styles/`)
- [x] Strict reusable vs. project-specific layer separation with Zod-validated `APP_CORE_CONFIG`
- [x] Configurable `MasterLayoutComponent` _(renamed to `StarterLayoutComponent` in Milestone 4)_, `SettingsDialogComponent`, and reusable appearance/i18n UI components
- [x] 11 SSR-safe core services with co-located models, unit tests, and `docs/starter/services/` specs _(expanded to 13 with `CookieConsentService` and `RouteAnnouncerService` in Milestone 4)_
- [x] Hybrid SSR, Full SSR, Prerendered (SSG), and Pure SPA build modes + Express 5 middleware

## Milestone 2: Hardening, Self-Hosted Assets & Doc-Code Sync — Completed (`v0.2.1`–`v0.2.3`)

- [x] Self-hosted fonts & automated Material Symbols subsetting (`npm run sync:icons-font`)
- [x] CSP hardening, SSR hydration fixes, and Firebase Analytics / Gtag logger sinks
- [x] Automated AST-based `npm run verify:docs-sync` verifier and Hybrid Verification workflow

## Milestone 3: Shared Team Workflow & AI Continuity — Completed

- [x] Architecture Decision Records (`docs/project/decisions/`) with baseline ADRs and DB/API template
- [x] Living Project Status (`status.md`), Roadmap (`roadmap.md`), and Distilled Session Handoffs (`docs/project/handoffs/`)
- [x] Portable `team-workflow` agent skill and GitHub PR template integrated with `verify:docs-sync`

## Milestone 4: Starter Packaging, Config-Driven Sync & Release Automation — Completed (`v0.3.0`–`v1.0.0`)

- [x] Interactive/flag-driven rebrand CLI (`npm run init:project`) with clean `README.md` & `docs/project/` template reset and M3 theme color CLI (`npm run theme:color`)
- [x] Cookie Consent (Consent Mode v2), Privacy/Terms pages, SEO/PWA/CSP automation (`sync:seo-files`, `sync:pwa`, `sync:firebase-csp`, `sync:appearance-init`)
- [x] `StarterLayoutComponent` top/secondary toolbar, footer, and deferred `HomePlaygroundComponent` performance & accessibility hardening
- [x] Playwright E2E + real-browser Axe WCAG AA test suite and automated release pipeline (`npm run release*`)
- [x] `docs/project/` vs. `docs/starter/` split, modular `AGENTS.starter.md`, and config-driven upstream sync (`starter-sync.config.json` + `npm run sync:starter`)

## Milestone 5: Post-v1.0 Starter Enhancements — Planned (`v1.1.0+`)

- [ ] Support flexible `<lastmod>` update strategies in `scripts/sync-seo-files.mjs` instead of overwriting every `public/sitemap.xml` entry solely with `environment.base.ts` `releaseDate`

## Milestone 6: Product Feature Delivery — Planned _(Customize per cloned project)_

- [ ] Define product-specific domain requirements in `docs/project/prd.md`
- [ ] Record Database / Backend / Auth ADRs in `docs/project/decisions/`
- [ ] Build product feature pages (`src/app/pages/`) and domain services
- [ ] Configure production deployment environment and CI/CD secrets
