# Starter Reference Documentation (`docs/starter/`)

> [!IMPORTANT]
> **Upstream-First Ownership**: In derived projects created from `angular-starter`, treat everything under `docs/starter/` as **read-only**. To fix or improve starter docs, services, layouts, or guides, make the change in `angular-starter` first, commit it there, and pull it into your derived project with `npm run sync:starter`.

## Contents

| Section                                    | Description                                                                                                                                                                                                |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [AGENTS.starter.md](./AGENTS.starter.md)   | Reusable always-on AI engineering rules (upstream-first policy, anti-duplication, Angular, TS, SEO, SSR, A11y, CSP, sync)                                                                                  |
| [starter-catalog.md](./starter-catalog.md) | **AI & Developer Quick-Reference Catalog**: complete inventory of all starter services, pipes, tokens, components, `APP_CORE_CONFIG` fields, config files, SCSS tokens/mixins, SSR middleware, and scripts |
| [specs/](./specs/README.md)                | Architecture, UI/UX design system, i18n, and SSR/deployment technical specifications                                                                                                                       |
| [services/](./services/README.md)          | All 13 reusable core services (each with `README.md`, `test-spec.md`, and `ai-prompt.md`)                                                                                                                  |
| [components/](./components/README.md)      | All 6 starter shared UI components (`ColorModeSwitcher`, `CookieConsent`, `LanguageSwitcher`, `RouteLoadingBar`, `SettingsDialog`, `TextSizeSwitcher`)                                                     |
| [layouts/](./layouts/README.md)            | Single configurable master layout (`StarterLayoutComponent`) and `APP_CORE_CONFIG.layout` contract                                                                                                         |
| [guides/](./guides/README.md)              | Operational guides for starter reuse/sync, team workflow, releases, env vars, indexing, and site URLs                                                                                                      |
| [templates/](./templates/README.md)        | Reusable PRD, ADR, and session handoff markdown templates                                                                                                                                                  |
