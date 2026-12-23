# Angular Starter

A modern, white-label **Angular + TypeScript + SCSS + Angular SSR** starter and template project designed for building scalable, SEO-friendly, accessible front-end web applications.

## About This Project

The primary goal of this repository is to serve as a **reusable foundation (starter / template project)** for future Angular front-end web applications. Every architectural decision is made so that core building blocks—**services, components, layouts, SCSS design tokens, server middleware, configuration files, and AI agent skills**—can be carried over and reused in new projects with minimal friction.

### Core Principles

- **Strict Separation of Reusable vs. Project-Specific Code**: Keep generic infrastructure (`core`, `shared`, `layouts`, `styles`, `server/middleware`) decoupled from brand-specific configuration and feature pages (`config`, `pages`).
- **Zero Hardcoded Brand Values**: Reusable services, components, and layouts never hardcode company names, domains, logos, OG images, contact emails, or `localStorage` key prefixes. All brand/site settings are injected via configuration tokens.
- **Service-Owned Models**: Each reusable service co-locates its own types and option interfaces so individual services can be copied or extracted into other projects cleanly.
- **SSR-Safe by Default**: Built for Angular Server-Side Rendering (`@angular/ssr`) and prerendering—browser globals (`window`, `localStorage`, `navigator`, `document`) are accessed safely via injection tokens and platform guards.
- **Token-Driven Styling**: SCSS architecture is organized around CSS custom properties and theme tokens so rebranding a new project only requires updating theme variables in one place.
- **Portable Developer & AI Tooling**: Linting, formatting, editor settings, CI workflows, and AI agent skills (`.agents/skills/`, `AGENTS.md`) are structured to work out of the box across new projects.

## Built-in Features

- **Flexible Rendering & PWA Modes**: Built-in build configurations for **Hybrid SSR** (default), **Full SSR**, **Prerendered (SSG)**, and **Pure SPA (CSR)**, plus a white-label **PWA** web manifest ([1.5-ssr-and-deployment.md](./docs/01-specs/1.5-ssr-and-deployment.md)).
- **UI/UX Design System & Appearance Controls**: **Angular Material (M3)** + token-driven SCSS theming with **Color Mode** (`Light` / `Dark` / `System`) and **Text Size** (`Small` / `Default` / `Large`) ([1.3-ui-ux-design-system.md](./docs/01-specs/1.3-ui-ux-design-system.md)).
- **Configurable Master Layout**: Clean, brand-agnostic route-level shell (`MasterLayoutComponent`) driven by `SITE_CONFIG.layout` ([03-master-layouts/](./docs/03-master-layouts/README.md)).
- **Multi-Language Support (i18n)**: Built-in **English (`en`)** and **Myanmar (`my`)** localization with URL prefix routing ([1.4-i18n.md](./docs/01-specs/1.4-i18n.md)).
- **Core Services**: 12 reusable, SSR-safe core services with co-located models, unit tests, and specs ([02-services/](./docs/02-services/README.md)).
- **Example Pages**: Reference **Home**, **About**, **Privacy**, **Terms**, and **404 Not Found** pages.

## Tech Stack

- **Framework**: Angular `^22.3` (Standalone, Signals, Signal Forms, OnPush by default)
- **UI & Styling**: Angular Material (Material Design 3) & CDK, SCSS (`src/app/styles` configured in `stylePreprocessorOptions.includePaths`)
- **SSR & Server**: `@angular/ssr` (`outputMode: "server"`, prerendering) + Express `^5`
- **Language & Validation**: TypeScript `~6.0`, Zod `^4`
- **Testing & Quality**: Vitest, Playwright + `@axe-core/playwright`, ESLint (`angular-eslint`), Prettier

## Target Architecture

The project is structured so that cloning the template for a new application primarily involves updating configuration, theme tokens, assets, and pages—leaving the reusable layers intact.

```text
.
├── .agents/skills/          # Portable AI agent skills
├── .github/workflows/       # Reusable CI/CD workflows
├── .vscode/                 # Shared editor settings, tasks, and extensions
├── media-files/             # Source brand and media assets
├── public/                  # Static served assets (favicons, icons, etc.)
├── src/
│   ├── app/
│   │   ├── config/          # Project-specific brand, site metadata, nav & validated config tokens
│   │   ├── core/            # 100% brand-agnostic infrastructure
│   │   │   ├── tokens/      # SSR-safe browser tokens (WINDOW, LOCAL_STORAGE, NAVIGATOR) & config tokens
│   │   │   ├── services/    # Reusable services (LanguageService, ColorModeService, TextSizeService, SEO, etc.)
│   │   │   └── interceptors/# Reusable HTTP / transfer-state / error interceptors
│   │   ├── layouts/         # Configurable single master layout (MasterLayoutComponent) using <router-outlet>
│   │   ├── shared/          # Pure reusable UI components, directives, and pipes (input()/model() driven)
│   │   ├── styles/          # Reusable SCSS design system (tokens, Material M3 theme bridge, text scales, mixins, print)
│   │   └── pages/           # Project-specific routed pages (Home, About, Privacy, Terms, NotFound, feature pages)
│   ├── environments/        # Environment-specific configuration
│   └── server/
│       └── middleware/      # Reusable Express SSR middleware (security headers, caching, redirects)
├── AGENTS.md                # AI coding guidelines and architectural conventions
├── angular.json             # Angular CLI & SSR build configuration
├── eslint.config.js         # ESLint & Angular ESLint rules
├── prettier.config.js       # Prettier formatting configuration
└── tsconfig.json            # Strict TypeScript configuration
```

### Reusable Layers Overview

| Layer                                      | Responsibility                                                                                            | Reusability Strategy                                                                   |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Configuration (`src/app/config/`)**      | Brand identity, domain, SEO defaults, navigation, storage key prefix                                      | Single source of truth injected via `InjectionToken` and validated with Zod            |
| **Core (`src/app/core/`)**                 | SSR-safe browser tokens, `LanguageService`, `ColorModeService`, `TextSizeService`, SEO, HTTP interceptors | Zero brand references; models co-located with each service                             |
| **Layouts (`src/app/layouts/`)**           | Configurable single master layout (`MasterLayoutComponent`) with topbar, settings dialog, and footer      | Route-level wrapper configured via `SITE_CONFIG.layout` and signal `input()` overrides |
| **Shared UI (`src/app/shared/`)**          | Reusable Material M3 UI components, directives, pipes                                                     | Pure `input()` / `model()` APIs styled exclusively via CSS custom properties           |
| **SCSS System (`src/app/styles/`)**        | Design tokens, Light/Dark/System Material M3 theme bridge, text size scales, mixins, a11y & print styles  | Swap brand palette and typography tokens in one place per project                      |
| **SSR Server (`src/server/`)**             | Express server entry and HTTP middleware                                                                  | Modular middleware for security headers, caching, and redirects                        |
| **Tooling & AI (`.agents/`, `AGENTS.md`)** | Coding standards, lint/format rules, and agent skills                                                     | Generic Angular rules live in portable skills; project specifics stay isolated         |

## Documentation

Full documentation and table of contents live in **[`docs/README.md`](./docs/README.md)**:

- [01-specs/](./docs/01-specs/README.md) — Product requirements, architecture, UI/UX design system, i18n, and SSR/deployment specs
- [02-services/](./docs/02-services/README.md) — Reusable core service specifications, unit test matrices, and deterministic AI generation prompts
- [03-master-layouts/](./docs/03-master-layouts/README.md) — Configurable master layout (`MasterLayoutComponent`) specification and `SITE_CONFIG.layout` contract
- [04-decisions/](./docs/04-decisions/README.md) — Architecture Decision Records (ADRs) capturing the _why_ behind architecture, database/schema, and API choices
- [05-team-context/](./docs/05-team-context/README.md) — Shared live project status (`5.1-status.md`) and milestone roadmap (`5.2-roadmap.md`)
- [06-handoffs/](./docs/06-handoffs/README.md) — Distilled session handoffs for seamless cross-developer and cross-agent pickup
- [07-guides/](./docs/07-guides/README.md) — Reusable guides for starter cloning/rebranding, upstream sync, and developer + AI team workflow

## Reusing This Template for a New Project

See the full step-by-step checklist in [7.1-starter-reuse-guide.md](./docs/07-guides/7.1-starter-reuse-guide.md). At a high level:

1. **Replace project identity & placeholders**: Update the package name, author, app title, and allowed hosts in `package.json`, `angular.json`, `src/index.html`, and `README.md`.
2. **Configure brand & site metadata**: Update `src/app/config/` and `src/environments/` with the new project's brand name, domain, navigation, and SEO defaults.
3. **Customize the theme**: Adjust brand color and typography tokens in `src/app/styles/`.
4. **Swap brand assets**: Replace source files in `media-files/` and served icons/assets in `public/`.
5. **Build feature pages**: Add or replace routed pages under `src/app/pages/` and register static prerender routes in `src/app/app.routes.server.ts`.

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm

### Installation

```bash
npm install
```

### Available Scripts

| Command                        | Description                                                                                                    |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `npm run ng -- serve`          | Start the local Angular development server                                                                     |
| `npm run build`                | Build in **Hybrid SSR** mode (default: prerendered static routes + Express SSR)                                |
| `npm run build:ssr`            | Build in **Full SSR** mode (all routes rendered dynamically on Express server)                                 |
| `npm run build:static`         | Build in **Prerendered (SSG)** mode (`dist/app/browser` static output only)                                    |
| `npm run build:spa`            | Build in **Pure SPA (CSR)** mode (`dist/app/browser` client-only output)                                       |
| `npm run watch`                | Build in development watch mode                                                                                |
| `npm run serve:ssr:app`        | Run the built Express SSR server (`dist/app/server/server.mjs`)                                                |
| `npm run test`                 | Run unit tests with Vitest                                                                                     |
| `npm run test:scripts`         | Run Node unit tests for automation scripts (`scripts/*.test.mjs`)                                              |
| `npm run e2e`                  | Run Playwright E2E and real-browser Axe WCAG AA tests against the built SSR server                             |
| `npm run e2e:ui`               | Open the Playwright interactive UI test runner                                                                 |
| `npm run lint`                 | Run ESLint across TypeScript and HTML templates                                                                |
| `npm run prettier:check`       | Check formatting with Prettier                                                                                 |
| `npm run prettier:write`       | Format all files with Prettier                                                                                 |
| `npm run sync:appearance-init` | Regenerate hashed `public/appearance-init-<HASH>.js` from TS config/services and sync `index.html`             |
| `npm run sync:icons-font`      | Subset self-hosted Material Symbols Outlined woff2 font to only used icon ligatures                            |
| `npm run sync:seo-files`       | Sync `public/robots.txt` and `public/sitemap.xml` URLs with `environment.siteUrl`                              |
| `npm run init:project`         | Interactive or flag-driven CLI to rebrand the cloned starter into a new project                                |
| `npm run release`              | Bump semver, sync `appVersion`, `releaseDate` & status doc, verify, commit, tag `v<version>`, and push release |
| `npm run verify:docs-sync`     | Verify bidirectional synchronization between `docs/**`, `README.md`, `AGENTS.md`, and `src/**`                 |
