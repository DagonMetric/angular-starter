# Angular Untitled Project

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

- **Flexible Rendering & PWA Modes**: Built-in build configurations for **Hybrid SSR** (default), **Full SSR**, **Prerendered (SSG)**, and **Pure SPA (CSR)**, plus a white-label **PWA** web manifest ready for `@angular/service-worker`.
- **UI Design System**: Built with **Angular Material (Material Design 3)** and token-driven SCSS theming.
- **Reusable Master Layouts** _(extensible with additional layouts over time)_:
  - **Layout 1**: Top Header Bar + Secondary Header Bar + Side Drawer + Main Content + Footer
  - **Layout 2**: Left Navigation Rail + Main Content & Footer
- **Multi-Language Support (i18n)**: Built-in localization supporting **English** and **Myanmar** out of the box, designed to scale to additional languages.
- **Website Appearance Controls**:
  - **Color Mode**: Switch between `Light`, `Dark`, and `System` themes.
  - **Text Size**: Adjust typography scale between `Small`, `Default`, and `Large`.
- **Core Services**: Reusable, SSR-safe services including `LanguageService`, `ColorModeService`, and `TextSizeService`.
- **Example Pages**: Includes **Home**, **About**, and **404 Not Found** pages as reference implementations.

## Tech Stack

- **Framework**: Angular `^22.3` (Standalone, Signals, Signal Forms, OnPush by default)
- **UI & Styling**: Angular Material (Material Design 3) & CDK, SCSS (`src/app/styles` configured in `stylePreprocessorOptions.includePaths`)
- **SSR & Server**: `@angular/ssr` (`outputMode: "server"`, prerendering) + Express `^5`
- **Language & Validation**: TypeScript `~6.0`, Zod `^4`
- **Testing & Quality**: Vitest, ESLint (`angular-eslint`), Prettier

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
│   │   ├── layouts/         # Pluggable master layouts (Topbar+Drawer, NavRail, etc.) using <ng-content> + <router-outlet>
│   │   ├── shared/          # Pure reusable UI components, directives, and pipes (input()/model() driven)
│   │   ├── styles/          # Reusable SCSS design system (tokens, Material M3 theme bridge, text scales, mixins, print)
│   │   └── pages/           # Project-specific routed pages (Home, About, NotFound, feature pages)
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

| Layer                                      | Responsibility                                                                                            | Reusability Strategy                                                           |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Configuration (`src/app/config/`)**      | Brand identity, domain, SEO defaults, navigation, storage key prefix                                      | Single source of truth injected via `InjectionToken` and validated with Zod    |
| **Core (`src/app/core/`)**                 | SSR-safe browser tokens, `LanguageService`, `ColorModeService`, `TextSizeService`, SEO, HTTP interceptors | Zero brand references; models co-located with each service                     |
| **Layouts (`src/app/layouts/`)**           | Built-in master layouts (Topbar + Secondary Bar + Side Drawer; Left Navigation Rail)                      | Route-level wrappers with config-driven or `<ng-content>` slots; extensible    |
| **Shared UI (`src/app/shared/`)**          | Reusable Material M3 UI components, directives, pipes                                                     | Pure `input()` / `model()` APIs styled exclusively via CSS custom properties   |
| **SCSS System (`src/app/styles/`)**        | Design tokens, Light/Dark/System Material M3 theme bridge, text size scales, mixins, a11y & print styles  | Swap brand palette and typography tokens in one place per project              |
| **SSR Server (`src/server/`)**             | Express server entry and HTTP middleware                                                                  | Modular middleware for security headers, caching, and redirects                |
| **Tooling & AI (`.agents/`, `AGENTS.md`)** | Coding standards, lint/format rules, and agent skills                                                     | Generic Angular rules live in portable skills; project specifics stay isolated |

## Documentation

Detailed design and architecture specifications live in [`docs/`](./docs/):

- [01-prd.md](./docs/01-prd.md) — Product requirements, built-in features, example pages, and non-functional requirements
- [02-architecture.md](./docs/02-architecture.md) — Layer boundaries, dependency rules, white-label config, and core services
- [03-design-system.md](./docs/03-design-system.md) — Material Design 3 theming, Color Mode, Text Size, SCSS tokens, and typography
- [04-layouts.md](./docs/04-layouts.md) — Reusable master layouts (Topbar + Secondary Bar + Side Drawer; Left Navigation Rail)
- [05-i18n.md](./docs/05-i18n.md) — Multi-language architecture (English & Myanmar) and `LanguageService` contract
- [06-template-guide.md](./docs/06-template-guide.md) — Step-by-step guide to clone and rebrand this template for a new project
- [07-ssr-and-deployment.md](./docs/07-ssr-and-deployment.md) — Hybrid SSR/prerendering, Express middleware, security headers, caching, and deployment
- [08-services/README.md](./docs/08-services/README.md) — Index of reusable core service specifications, test matrices, and deterministic AI generation prompts
- [09-decisions/README.md](./docs/09-decisions/README.md) — Architecture Decision Records (ADRs) capturing the _why_ behind architecture, database/schema, and API choices
- [10-team-context/README.md](./docs/10-team-context/README.md) — Shared team workflow, living project status (`STATUS.md`), roadmap (`ROADMAP.md`), and distilled session handoffs
- [09-decisions/README.md](./docs/09-decisions/README.md) — Architecture Decision Records (ADRs) capturing the *why* behind architecture, database/schema, and API choices
- [10-team-context/README.md](./docs/10-team-context/README.md) — Shared team workflow, living project status (`STATUS.md`), roadmap (`ROADMAP.md`), and distilled session handoffs

## Reusing This Template for a New Project

When starting a new Angular application from this template:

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

| Command                    | Description                                                                                    |
| -------------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run ng -- serve`      | Start the local Angular development server                                                     |
| `npm run build`            | Build in **Hybrid SSR** mode (default: prerendered static routes + Express SSR)                |
| `npm run build:ssr`        | Build in **Full SSR** mode (all routes rendered dynamically on Express server)                 |
| `npm run build:static`     | Build in **Prerendered (SSG)** mode (`dist/app/browser` static output only)                    |
| `npm run build:spa`        | Build in **Pure SPA (CSR)** mode (`dist/app/browser` client-only output)                       |
| `npm run watch`            | Build in development watch mode                                                                |
| `npm run serve:ssr:app`    | Run the built Express SSR server (`dist/app/server/server.mjs`)                                |
| `npm run test`             | Run unit tests with Vitest                                                                     |
| `npm run lint`             | Run ESLint across TypeScript and HTML templates                                                |
| `npm run prettier:check`   | Check formatting with Prettier                                                                 |
| `npm run prettier:write`   | Format all files with Prettier                                                                 |
| `npm run sync:icons-font`  | Subset self-hosted Material Symbols Outlined woff2 font to only used icon ligatures            |
| `npm run verify:docs-sync` | Verify bidirectional synchronization between `docs/**`, `README.md`, `AGENTS.md`, and `src/**` |
