# Angular Starter

[![Build and Test](https://github.com/DagonMetric/angular-starter/actions/workflows/build.yml/badge.svg)](https://github.com/DagonMetric/angular-starter/actions/workflows/build.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](./LICENSE)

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

- **Flexible Rendering & PWA Modes**: Built-in build configurations for **Hybrid SSR** (default), **Full SSR**, **Prerendered (SSG)**, and **Pure SPA (CSR)**, plus a white-label **PWA** web manifest ([ssr-and-deployment.md](./docs/starter/specs/ssr-and-deployment.md)).
- **UI/UX Design System & Appearance Controls**: **Angular Material (M3)** + token-driven SCSS theming with **Color Mode** (`Light` / `Dark` / `System`) and **Text Size** (`Small` / `Default` / `Large`) ([ui-ux-design-system.md](./docs/starter/specs/ui-ux-design-system.md)).
- **Configurable Master Layout**: Clean, brand-agnostic route-level shell (`StarterLayoutComponent`) driven by `APP_CORE_CONFIG.layout` ([layouts/](./docs/starter/layouts/README.md)).
- **Multi-Language Support (i18n)**: Built-in **English (`en`)** and **Myanmar (`my`)** localization with URL prefix routing ([i18n.md](./docs/starter/specs/i18n.md)).
- **Core Services**: 13 reusable, SSR-safe core services with co-located models, unit tests, and specs ([services/](./docs/starter/services/README.md)).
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
├── .agents/skills/          # Portable AI agent skills (1-level flat for auto-discovery)
├── .github/workflows/       # Reusable CI/CD workflows
├── .vscode/                 # Shared editor settings, tasks, and extensions
├── docs/
│   ├── project/             # Project-specific PRD, ADRs, team status/roadmap, and handoffs
│   └── starter/             # Starter-owned reference specs, services, components, layouts, guides & AGENTS.starter.md
├── media-files/             # Source brand and media assets
├── public/                  # Static served assets (favicons, icons, etc.)
├── scripts/                 # Build, sync, rebrand, release, and doc-sync automation scripts
├── src/
│   ├── app/
│   │   ├── config/          # Project-specific brand, site metadata, nav & validated config tokens
│   │   ├── core/            # 100% brand-agnostic infrastructure
│   │   │   ├── analytics/   # Consent-gated GA4 gtag & Firebase Analytics adapters
│   │   │   ├── i18n/        # Starter-owned generic EN/MY base dictionaries (auto-synced)
│   │   │   ├── tokens/      # SSR-safe browser tokens (WINDOW, LOCAL_STORAGE, NAVIGATOR) & config tokens
│   │   │   ├── services/    # Reusable services (LanguageService, ColorModeService, TextSizeService, SEO, etc.)
│   │   │   └── interceptors/# Reusable HTTP / transfer-state / error interceptors
│   │   ├── layouts/         # Configurable single master layout (StarterLayoutComponent) using <router-outlet>
│   │   ├── shared/          # Pure reusable UI components, directives, and pipes (input()/model() driven)
│   │   ├── styles/          # Reusable SCSS design system (tokens, Material M3 theme bridge, text scales, mixins, print)
│   │   └── pages/           # Project-specific routed pages (Home, About, Privacy, Terms, NotFound, feature pages)
│   ├── environments/        # Environment-specific configuration
│   └── server/
│       ├── create-starter-server.ts # Starter-owned Express 5 + Angular SSR server factory
│       └── middleware/      # Reusable Express SSR middleware (security headers, caching, compression, error handler, html-head, redirects, SEO files)
├── AGENTS.md                # Project-specific AI context & pointer to docs/starter/AGENTS.starter.md
├── angular.json             # Angular CLI & SSR build configuration
├── eslint.config.js         # ESLint & Angular ESLint rules
├── prettier.config.js       # Prettier formatting configuration
├── starter-sync.config.json # Config-driven manifest for syncing starter-owned files
└── tsconfig.json            # Strict TypeScript configuration
```

### Reusable Layers Overview

| Layer                                      | Responsibility                                                                                            | Reusability Strategy                                                                                    |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Configuration (`src/app/config/`)**      | Brand identity, domain, SEO defaults, navigation, storage key prefix                                      | Single source of truth injected via `InjectionToken` and validated with Zod                             |
| **Core (`src/app/core/`)**                 | SSR-safe browser tokens, `LanguageService`, `ColorModeService`, `TextSizeService`, SEO, HTTP interceptors | Zero brand references; models co-located with each service                                              |
| **Layouts (`src/app/layouts/`)**           | Configurable single master layout (`StarterLayoutComponent`) with topbar, settings dialog, and footer     | Route-level wrapper configured via `APP_CORE_CONFIG.layout` and signal `input()` overrides              |
| **Shared UI (`src/app/shared/`)**          | Reusable Material M3 UI components, directives, pipes                                                     | Pure `input()` / `model()` APIs styled exclusively via CSS custom properties                            |
| **SCSS System (`src/app/styles/`)**        | Design tokens, Light/Dark/System Material M3 theme bridge, text size scales, mixins, a11y & print styles  | Swap brand palette and typography tokens in one place per project                                       |
| **SSR Server (`src/server/`)**             | Express server entry and HTTP middleware                                                                  | Modular middleware for security headers, caching, compression, error handling, redirects, and SEO files |
| **Tooling & AI (`.agents/`, `AGENTS.md`)** | Coding standards, lint/format rules, and agent skills                                                     | Generic Angular rules live in portable skills; project specifics stay isolated                          |

## Documentation

Documentation is split cleanly into project-owned and starter-owned directories, each with its own single-source-of-truth index (see **[`docs/README.md`](./docs/README.md)**):

- **[`docs/project/`](./docs/project/README.md)** _(Project-owned — never overwritten by starter sync)_: Product PRD, project ADRs, live status & roadmap, and session handoffs.
- **[`docs/starter/`](./docs/starter/README.md)** _(Starter-owned — synced via `npm run sync:starter`)_: Reusable AI rules (`AGENTS.starter.md`), technical specs, all 13 core service specs, starter component specs, master layout contract, operational guides, and templates.

## Reusing This Template for a New Project

See the full step-by-step checklist in [starter-reuse-guide.md](./docs/starter/guides/starter-reuse-guide.md). At a high level:

1. **Rebrand & initialize lockfile**: Run `npm run init:project` to replace placeholders (package metadata, title/description, domain, `appId`, `storagePrefix`, optional M3 theme colors), configure `AGENTS.md` with the Upstream-First policy, reset `docs/project/`, and generate `starter-sync.lock.json`.
2. **Configure navigation & remaining defaults**: Customize layout, navigation, footer, PWA toggle, languages, and additional brand/OG metadata in `src/app/config/`.
3. **Customize the theme & assets**: Run `npm run theme:color` (if you skipped colors in Step 1 or want to tune `--light-bg`/`--dark-bg` later) to generate and sync M3 palettes from `src/app/styles/_theme.scss` to `index.html`, `appearance-init`, and PWA manifest, then replace assets in `media-files/` and `public/`.
4. **Build feature pages & project docs**: Add routed pages under `src/app/pages/`, register prerender routes in `src/app/app.routes.server.ts`, and keep product docs under `docs/project/`.
5. **Sync upstream starter updates**: Keep starter-owned paths listed under `include` in `starter-sync.config.json` (`src/app/core/`, starter components under `src/app/shared/components/`, `src/app/layouts/starter-layout/`, `src/server/create-starter-server.ts`, starter middleware under `src/server/middleware/`, and `docs/starter/`) read-only in derived projects; fix reusable layers in `angular-starter` first, then run `npm run sync:starter`.

## Getting Started

### Prerequisites

- Node.js `>= 22.22.3` (LTS recommended)
- npm

### Installation

```bash
npm install
```

### Available Scripts

| Command                        | Description                                                                                                                        |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `npm run ng -- serve`          | Start the local Angular development server                                                                                         |
| `npm run build`                | Build in **Hybrid SSR** mode (default: prerendered static routes + Express SSR)                                                    |
| `npm run build:ssr`            | Build in **Full SSR** mode (all routes rendered dynamically on Express server)                                                     |
| `npm run build:static`         | Build in **Prerendered (SSG)** mode (`dist/app/browser` static output only)                                                        |
| `npm run build:spa`            | Build in **Pure SPA (CSR)** mode (`dist/app/browser` client-only output)                                                           |
| `npm run watch`                | Build in development watch mode                                                                                                    |
| `npm run serve:ssr:app`        | Run the built Express SSR server (`dist/app/server/server.mjs`)                                                                    |
| `npm run test`                 | Run unit tests with Vitest                                                                                                         |
| `npm run test:scripts`         | Run Node unit tests for automation scripts (`scripts/*.test.mjs`)                                                                  |
| `npm run e2e`                  | Run Playwright E2E and real-browser Axe WCAG 2.2 AA + best-practice tests against the built SSR server                             |
| `npm run e2e:ui`               | Open the Playwright interactive UI test runner                                                                                     |
| `npm run lint`                 | Run ESLint across TypeScript and HTML templates                                                                                    |
| `npm run prettier:check`       | Check formatting with Prettier                                                                                                     |
| `npm run prettier:write`       | Format all files with Prettier                                                                                                     |
| `npm run sync:appearance-init` | Sync inline anti-FOUC `<script nonce="__CSP_NONCE__">` and theme-color meta tags in `src/index.html`                               |
| `npm run sync:firebase-csp`    | Sync SHA-256 hashes of all prerendered inline scripts & analytics origins into `firebase.json` CSP                                 |
| `npm run sync:icons-font`      | Subset self-hosted Material Symbols Outlined woff2 font to only used icon ligatures                                                |
| `npm run sync:pwa`             | Sync `public/manifest.webmanifest` and managed PWA tags in `src/index.html` with `APP_CORE_CONFIG.pwa`                             |
| `npm run sync:seo-files`       | Sync `public/robots.txt`, `public/sitemap.xml` (`siteUrl` + `<lastmod>`), and verify indexable server routes                       |
| `npm run sync:static-404`      | Copy prerendered `/404/index.html` to `/404.html` on `postbuild:static` for genuine HTTP `404` responses on Firebase Hosting       |
| `npm run sync:starter`         | Config-driven mirror sync (`starter-sync.config.json`), `--diff-hybrid` preview, & offline drift/anti-workaround check (`--check`) |
| `npm run theme:color`          | Generate & apply M3 primary/tertiary palettes from hex or built-in names and sync all theme color files                            |
| `npm run init:project`         | Interactive or flag-driven CLI to rebrand the cloned starter into a new project                                                    |
| `npm run release`              | Bump semver, sync `appVersion`, `releaseDate` & status doc, verify, commit, tag `v<version>`, and push release                     |
| `npm run release:notes`        | Preview or generate structured GitHub Release notes from Conventional Commits (`scripts/generate-release-notes.mjs`)               |
| `npm run verify:docs-sync`     | Verify bidirectional synchronization between `docs/**`, `README.md`, `AGENTS.md`, and `src/**`                                     |

## License

Licensed under the [Apache License 2.0](./LICENSE).
