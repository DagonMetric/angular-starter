# Product Requirements Document (PRD)

## 1. Overview & Vision

**Angular Untitled Project** is a reusable, white-label **Angular + TypeScript + SCSS + Angular SSR** starter and template project. Its primary purpose is to provide a production-grade foundation so new Angular front-end web applications can be bootstrapped quickly by reusing shared **services, components, layouts, SCSS design tokens, server middleware, configuration files, and AI agent skills** with minimal changes.

## 2. Primary Goals

- **Maximum Reusability**: Strictly separate brand-agnostic infrastructure (`core`, `shared`, `layouts`, `styles`, `server/middleware`) from project-specific configuration and pages (`config`, `pages`).
- **Zero Hardcoded Brand Identity**: No company names, domains, logos, OG images, contact emails, or `localStorage` prefixes hardcoded inside reusable layers.
- **Fast Template Adoption**: Cloning this repository for a new project should only require updating project placeholders, brand config, theme tokens, assets, and feature pages.
- **Modern Angular & SSR Baseline**: Follow Angular v22+ best practices (standalone, signals, Signal Forms, `OnPush` default, `@Service`, `@angular/ssr` with prerendering).
- **AI-Agent Ready**: Maintain clean, portable rules (`AGENTS.md`) and skills (`.agents/skills/`) so human developers and AI coding agents produce consistent code.

## 3. Built-in Functional Requirements

### 3.1 UI Design System

- Use **Angular Material (Material Design 3 / M3)** as the foundational UI component library and theming system.
- Pair M3 with a token-driven SCSS architecture (`src/app/styles/`) using CSS custom properties so rebranding a project requires changing tokens in one place.

### 3.2 Reusable Master Layouts

Provide two built-in, route-level master layouts designed for reuse and future extensibility:

1. **Layout 1 — Topbar + Secondary Bar + Side Drawer Layout**
   - Top Header Bar (primary navigation, brand slot, appearance/language actions, drawer toggle)
   - Secondary Header Bar (contextual sub-navigation, breadcrumbs, or section toolbar)
   - Side Drawer (collapsible/responsive navigation drawer)
   - Main Content area (`<router-outlet>`)
   - Footer
2. **Layout 2 — Left Navigation Rail Layout**
   - Left Navigation Rail (compact icon + label navigation rail, responsive fallback on mobile)
   - Main Content area (`<router-outlet>`)
   - Footer

Additional master layouts must be easy to add in `src/app/layouts/` without modifying existing pages or core services.

### 3.3 Multi-Language Support (i18n)

- Support multiple languages out of the box, initially **English (`en`)** and **Myanmar (`my`)**.
- Allow switching languages dynamically via `LanguageService`, persisting user preference and updating `<html lang>`.
- Architecture must allow adding new languages by registering a locale and adding its translation dictionary.

### 3.4 Website Appearance Controls

- **Color Mode (`ColorModeService`)**: Support `light`, `dark`, and `system` (following OS `prefers-color-scheme`) modes with persistent user preference and SSR-safe initialization.
- **Text Size (`TextSizeService`)**: Support `small`, `default`, and `large` text/font size scales with persistent user preference and responsive typography scaling.

### 3.5 Core Services

Provide reusable, single-responsibility, SSR-safe core services with co-located models:

- `LanguageService` — Active locale state, runtime translation lookup, and `<html lang>` synchronization.
- `ColorModeService` — Active color mode (`light` | `dark` | `system`), resolved theme (`light` | `dark`), OS preference listener, and `<html>` synchronization.
- `TextSizeService` — Active text size (`small` | `default` | `large`) and `<html>` scale synchronization.
- Supporting infrastructure: SSR-safe browser tokens (`WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR`), SEO/meta management, and Express SSR middleware.

### 3.6 Example Pages

Include three reference pages demonstrating layouts, i18n, and appearance controls:

- **Home Page** (`/`) — Landing showcase demonstrating layout structure, M3 components, language switching, color mode, and text size.
- **About Page** (`/about`) — Secondary content page demonstrating navigation, semantic HTML, typography hierarchy, and print styling.
- **404 Not Found Page** (`/404` & wildcard fallback) — Accessible error page with navigation back to Home and proper HTTP 404 status in SSR.

## 4. Non-Functional Requirements

- **Flexible Rendering & App Modes**: Support **Hybrid SSR** (default), **Full SSR**, **Prerendered (SSG)**, **Pure SPA (CSR)**, and **PWA** (manifest included; optional `@angular/service-worker`) via build configurations without changing application code.
- **SSR & Prerendering Safety**: All services, layouts, and pages must render cleanly on the server without direct browser global access. Static routes are registered in `src/app/app.routes.server.ts`.
- **SEO**: Every routed page sets an accurate `<title>`, meta description, semantic landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`), and single `<h1>` heading hierarchy.
- **Accessibility (WCAG AA)**: Pass automated AXE checks, maintain AA color contrast across both light and dark modes, support full keyboard navigation, and provide visible focus indicators and proper ARIA attributes.
- **Print Support**: Clean print stylesheet hiding non-essential chrome (drawers, interactive controls) and preserving readable typography.
- **Quality Gates**: Must pass `npm run lint`, `npm run prettier:check`, `npm test`, and `npm run build`.

## 5. Future Extensibility (Planned / Out of Initial Scope)

- Additional master layouts (e.g., Auth/Minimal layout, Dashboard/Split-Pane layout)
- Optional authentication and API integration modules
- Automated project-rename / scaffolding CLI script for cloning the template
