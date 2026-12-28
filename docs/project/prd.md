# Product Requirements Document (PRD)

## 1. Overview & Vision

**Angular Starter** is a reusable, white-label **Angular + TypeScript + SCSS + Angular SSR** starter and template project. Its primary purpose is to provide a production-grade foundation so new Angular front-end web applications can be bootstrapped quickly by reusing shared **services, components, layouts, SCSS design tokens, server middleware, configuration files, and AI agent skills** with minimal changes.

## 2. Primary Goals

- **Maximum Reusability & Upstream-First Sync**: Strictly separate brand-agnostic infrastructure (`core`, `shared`, `layouts`, `styles`, `server/middleware`, `docs/starter/`) from project-specific configuration, pages, and docs (`config`, `pages`, `docs/project/`). Derived projects sync starter-owned layers via `starter-sync.config.json` and `npm run sync:starter`, fixing reusable layers upstream in `angular-starter` first. See [architecture.md](../starter/specs/architecture.md) and [ADR-0005](./decisions/ADR-0005-starter-project-docs-separation-and-upstream-sync.md).
- **Zero Hardcoded Brand Identity**: No company names, domains, logos, OG images, contact emails, or storage key prefixes hardcoded inside reusable layers.
- **Fast Template Adoption**: Cloning this repository for a new project should only require updating project placeholders, brand config, theme tokens, assets, and feature pages. See [starter-reuse-guide.md](../starter/guides/starter-reuse-guide.md).
- **Modern Angular & SSR Baseline**: Follow Angular v22+ best practices (standalone, signals, Signal Forms, `OnPush` default, `@Service`, `@angular/ssr` with prerendering).
- **AI-Agent Ready**: Maintain clean, portable rules ([AGENTS.md](../../AGENTS.md) + [docs/starter/AGENTS.starter.md](../starter/AGENTS.starter.md)), flat 1-level skills (`.agents/skills/`), ADRs ([decisions/](./decisions/README.md)), and team continuity docs ([team-context/](./team-context/README.md)).

## 3. Built-in Functional Requirements

### 3.1 UI/UX Design System & Appearance Controls

- Use **Angular Material (Material Design 3 / M3)** paired with a token-driven SCSS architecture (`src/app/styles/`) so rebranding requires changing tokens in one place.
- Support user-selectable **Color Mode** (`light`, `dark`, `system`) and **Text Size** (`small`, `default`, `large`) with SSR-safe, flicker-free initialization and persistent user preferences.
- **Canonical Spec**: [ui-ux-design-system.md](../starter/specs/ui-ux-design-system.md) (visual tokens, typography, anti-FOUC, a11y, print), [ColorModeService](../starter/services/color-mode/README.md), and [TextSizeService](../starter/services/text-size/README.md).

### 3.2 Reusable Master Layouts

- Provide a clean, brand-agnostic, route-level `StarterLayoutComponent` shell with configurable logos, top navigation, topbar, optional secondary toolbar, and footer options (`SITE_CONFIG.layout`, `SITE_CONFIG.layout.topNavigation`, `SITE_CONFIG.layout.topToolbar`, `SITE_CONFIG.layout.secondaryToolbar`, `SITE_CONFIG.layout.footer`, and component `input()` / live `StarterLayoutConfigService` overrides), cookie consent banner (`SITE_CONFIG.cookieConsent`), settings dialog, and responsive content container.
- **Canonical Spec**: [docs/starter/layouts/README.md](../starter/layouts/README.md) and [SettingsDialogComponent](../starter/components/settings-dialog/README.md).

### 3.3 Multi-Language Support (i18n)

- Support multiple languages out of the box — initially **English (`en`)** and **Myanmar (`my`)** — with SEO-friendly URL prefix routing, runtime signal-based translation, `<html lang>` synchronization, and easy extensibility for additional locales.
- **Canonical Spec**: [i18n.md](../starter/specs/i18n.md) and [LanguageService](../starter/services/language/README.md).

### 3.4 Reusable Core Services

- Provide reusable, single-responsibility, SSR-safe core services with co-located models, unit tests, and deterministic AI regeneration specs covering state, PWA updates, appearance, cookie consent, i18n, logging/analytics, error handling, notifications, route announcements, screen tracking, scroll spy, and SEO.
- **Canonical Spec**: [docs/starter/services/README.md](../starter/services/README.md) (complete 13-service catalog and shared tokens).

### 3.5 Example Pages

Include reference pages under `src/app/pages/` demonstrating layouts, i18n, legal/consent UX, and appearance controls:

- **Home Page** (`/`, `/my`) — Landing showcase demonstrating language & appearance controls, site terminology, layout adjustments, application state data, and application information (title, app ID, version, UTC release date, build mode).
- **About Page** (`/about`, `/my/about`) — Minimal localized placeholder page (`<h1>` heading and `AboutPage` SEO metadata) ready for project-specific overview copy.
- **Privacy & Cookie Policy Page** (`/privacy`, `/my/privacy`) — Localized privacy/cookie policy with interactive cookie consent controls.
- **Terms of Service Page** (`/terms`, `/my/terms`) — Localized terms of service page.
- **404 Not Found Page** (`/404`, `/my/404`, and wildcard fallback) — Accessible error page (`320px` reflow + `forced-colors` support) with navigation back to Home, defensive `RESPONSE_INIT` HTTP `404` status in SSR, and genuine Static SSG `/404.html` via `npm run sync:static-404`.

## 4. Non-Functional Requirements

- **Flexible Rendering & App Modes**: Support **Hybrid SSR** (default), **Full SSR**, **Prerendered (SSG)**, **Pure SPA (CSR)**, and **PWA** via build configurations without changing application code. See [ssr-and-deployment.md](../starter/specs/ssr-and-deployment.md).
- **SSR & Prerendering Safety**: All services, layouts, and pages must render cleanly on the server without direct browser global access. Static routes are registered in `src/app/app.routes.server.ts`.
- **SEO**: Every routed page sets an accurate `<title>`, meta description, semantic landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`), and single `<h1>` heading hierarchy.
- **Performance & Core Web Vitals**: Minimize cold-load blocking latency (inline anti-FOUC script, built critical-font preloads, Angular v22 Incremental Hydration via `@defer`, deferred optional chrome) and maintain zero CLS (`CLS < 0.05`) across desktop and mobile.
- **Accessibility (WCAG 2.2 AA)**: Pass real-browser Axe (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice`) checks in light/dark modes, support full keyboard navigation, `LiveAnnouncer` SPA route announcements, `320px` + large-text reflow (WCAG 1.4.10), finite animations (WCAG 2.2.2), and `forced-colors: active` contrast.
- **CSP & Security**: Enforce strict nonce-based SSR CSP and SHA-256 static CSP with zero `eval` / inline violation reports (`config({ jitless: true })` with tree-shaken named Zod imports), Trusted Types sinks (`app#seo-json-ld`, `app#gtag`), hardened response headers (`X-Powered-By` disabled, CORP, COOP, expanded `Permissions-Policy`), and `Secure` preference cookies on HTTPS.
- **Print Support**: Clean print stylesheet hiding non-essential chrome (drawers, interactive controls) and preserving readable typography.
- **Quality Gates**: Must pass `npm run verify:docs-sync` (including `starter-sync.lock.json` drift checks in derived projects), `npm run lint`, `npm run prettier:check`, `npm run test:scripts`, `npm test`, `npm run build`, `npm run build:static`, and `npm run e2e`.

## 5. Future Extensibility (Planned / Out of Initial Scope)

- Additional master layouts (e.g., Auth/Minimal layout, Dashboard/Split-Pane layout)
- Optional authentication and API integration modules

## 6. Risks & Mitigations

| Risk                                       | Impact                                                                             | Mitigation                                                                                                                                                                                                                                                                                            |
| ------------------------------------------ | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Myanmar script clipping or poor legibility | Degraded reading UX for Myanmar (`my`) users across M3 controls and long-form copy | Bundle self-hosted `Noto Sans Myanmar` (`@fontsource/noto-sans-myanmar`) with `1.75` body line-height and Material MDC anti-clipping overrides in `src/app/styles/_typography.scss` ([ui-ux-design-system.md](../starter/specs/ui-ux-design-system.md)), verified across all text sizes and browsers. |
