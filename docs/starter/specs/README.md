# Starter Technical Specifications (`docs/starter/specs/`)

Reusable white-label architecture, UI/UX design system, localization, and SSR/deployment specifications shared across all projects built on `angular-starter`.

> For project-specific product requirements, see [`docs/project/prd.md`](../../project/prd.md).

| Document                                           | Description                                                                                                                        |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [architecture.md](./architecture.md)               | White-label layer separation, one-way dependency rules, config tokens, and core services overview                                  |
| [ui-ux-design-system.md](./ui-ux-design-system.md) | Material Design 3 theming, Color Mode, Text Size, SCSS design tokens, and typography                                               |
| [i18n.md](./i18n.md)                               | Multi-language architecture (`en`, `my`), URL prefix routing, `en` → `my` translation rules (SSOT), and `LanguageService` contract |
| [ssr-and-deployment.md](./ssr-and-deployment.md)   | Hybrid SSR / Full SSR / SSG / SPA build modes, Express middleware, CSP/caching, and deployment                                     |
