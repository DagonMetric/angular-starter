# Architecture Specification

## 1. Guiding Principle: White-Label Layer Separation

The codebase is divided into **Reusable Layers** (brand-agnostic, portable across projects) and **Project-Specific Layers** (replaced or customized per application).

```text
src/
├── app/
│   ├── config/              # [Project-Specific] Brand identity, nav, i18n defaults, Zod-validated config tokens
│   ├── core/                # [Reusable] Brand-agnostic infrastructure
│   │   ├── tokens/          # SSR-safe browser tokens (WINDOW, LOCAL_STORAGE, NAVIGATOR) & config tokens
│   │   ├── services/        # Single-responsibility services (each with co-located models & specs)
│   │   └── interceptors/    # Reusable HTTP / transfer-state / error interceptors
│   ├── layouts/             # [Reusable] Pluggable route-level master layouts
│   ├── shared/              # [Reusable] Pure UI components, directives, and pipes
│   ├── styles/              # [Reusable] SCSS design system (tokens, M3 theme, text scales, mixins, print)
│   └── pages/               # [Project-Specific] Routed feature/example pages (Home, About, NotFound)
├── environments/            # [Project-Specific] Build-time environment values
└── server/
    └── middleware/          # [Reusable] Express SSR middleware (security headers, caching, redirects)
```

## 2. Dependency Rules

To keep reusable layers cleanly extractable, imports must strictly follow a one-way dependency graph:

```mermaid
flowchart TD
  pages["pages/ (Project-Specific)"] --> layouts["layouts/ (Reusable)"]
  pages --> shared["shared/ (Reusable)"]
  pages --> core["core/ (Reusable)"]
  pages --> config["config/ (Project-Specific)"]

  layouts --> shared
  layouts --> core

  shared --> core

  core --> tokens["core/tokens/ (Interfaces & InjectionTokens)"]
  config -. "provides values for" .-> tokens
```

### Hard Constraints

- `core/`, `shared/`, and `layouts/` **must never** import project-specific data files directly from `config/` or `pages/`. They consume configuration exclusively through `InjectionToken`s defined in `core/tokens/` (or co-located with the service).
- `core/` **must never** import from `layouts/`, `shared/`, or `pages/`.
- `shared/` **must never** import from `layouts/` or `pages/`.
- Every reusable service owns its own domain types and option interfaces (co-located inside that service's folder).

## 3. TypeScript Path Aliases

Configure clean path aliases in `tsconfig.json` so imports remain readable and easy to move across projects:

| Alias        | Target Path         |
| ------------ | ------------------- |
| `@config/*`  | `src/app/config/*`  |
| `@core/*`    | `src/app/core/*`    |
| `@layouts/*` | `src/app/layouts/*` |
| `@shared/*`  | `src/app/shared/*`  |

## 4. Configuration & White-Label DI (`src/app/config/`)

All project-specific settings are provided once at bootstrap in `app.config.ts` and validated at startup using **Zod**:

- **Site Identity**: `appName` (or i18n key), `domain`, `defaultTitle`, `defaultDescription`, `logo` metadata
- **Storage**: `storagePrefix` (e.g., `app:` — used by `ColorModeService`, `TextSizeService`, `LanguageService` so keys never collide or hardcode a company name)
- **Layout**: `layout` (`'topbar-drawer' | 'nav-rail'` — selects the active master layout globally for the entire application)
- **Localization**: `defaultLanguage` (`'en'`), `supportedLanguages` (`['en', 'my']`), optional URL prefix routing (`/` for default `'en'`, `/my/...` for Myanmar)
- **Appearance Defaults**: `defaultColorMode` (`'system'`), `defaultTextSize` (`'default'`)
- **Navigation & Footer**: Typed navigation items and footer metadata consumed by master layouts

## 5. Core Services Architecture (`src/app/core/services/`)

Each service lives in its own folder with its models and unit tests:

```text
src/app/core/services/
├── app-state/
│   ├── app-state.models.ts
│   ├── app-state.service.ts
│   └── app-state.service.spec.ts
├── app-update/
│   ├── app-update.models.ts
│   ├── app-update.service.ts
│   └── app-update.service.spec.ts
├── color-mode/
│   ├── color-mode.models.ts
│   ├── color-mode.service.ts
│   └── color-mode.service.spec.ts
├── error-handling/
│   ├── error-handling.models.ts
│   ├── app-error-handler.ts
│   └── app-error-handler.spec.ts
├── language/
│   ├── language.models.ts
│   ├── language.service.ts
│   ├── localized-route.pipe.ts
│   ├── localized-route-reuse.strategy.ts
│   └── language.service.spec.ts
├── logger/
│   ├── logger.models.ts
│   ├── logger.service.ts
│   ├── providers/
│   └── logger.service.spec.ts
├── notification/
│   ├── notification.models.ts
│   ├── notification.service.ts
│   └── notification.service.spec.ts
├── screen-tracking/
│   ├── screen-tracking.models.ts
│   ├── screen-tracking.service.ts
│   └── screen-tracking.service.spec.ts
├── scroll-spy/
│   ├── scroll-spy.models.ts
│   ├── scroll-spy.service.ts
│   └── scroll-spy.service.spec.ts
├── seo/
│   ├── seo.models.ts
│   ├── seo.service.ts
│   └── seo.service.spec.ts
└── text-size/
    ├── text-size.models.ts
    ├── text-size.service.ts
    └── text-size.service.spec.ts
```

Detailed per-service specifications, unit test matrices, and deterministic AI regeneration prompts are maintained under [docs/08-services/](./08-services/README.md).

### Core Service Standards

- Use Angular v22+ `@Service` decorator for singleton services and `inject()` for dependency injection.
- Expose reactive state via read-only signals (`signal.asReadonly()` / `computed()`).
- Never access `window`, `document`, `localStorage`, or `navigator` directly; inject `WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR` from `src/app/core/tokens/browser-tokens.ts` and `DOCUMENT` from `@angular/core`.
- Guard browser-only DOM mutations and media query listeners with `isPlatformBrowser` or `afterNextRender`.
- Clean up event listeners via `DestroyRef` (`onDestroy`).

## 6. SSR & Server Architecture (`src/server/`)

- `src/server.ts` serves the Angular SSR application via Express 5 (including `GET /healthz`).
- Reusable middleware under `src/server/middleware/` handles:
  - Security headers (`Content-Security-Policy` with per-request Web Crypto nonce, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Strict-Transport-Security`)
  - Static asset and HTML revalidation caching headers
  - Configurable 301/302 URL alias redirects (`redirects.middleware.ts`)
- Prerendered static routes (`/`, `/about`, `/my`, `/my/about`) and HTTP 404 server routes (`/404`, `/my/404`, `/my/**`, `**`) are declared in `src/app/app.routes.server.ts`. See [07-ssr-and-deployment.md](./07-ssr-and-deployment.md) for full middleware and deployment details.
