# ADR-0003: Hybrid SSR Multi-Mode Builds & Prefix Localized Routing

- **Status**: Accepted
- **Date**: 2026-12-17
- **Deciders**: Core Template Maintainers
- **Category**: SSR & i18n

## 1. Context & Problem Statement

Different applications cloned from this starter have different hosting targets (Firebase App Hosting / Node SSR, static CDN hosting, or pure SPA). Additionally, SEO-friendly multilingual support (English + Myanmar out of the box) requires crawlable, indexable URLs per language without duplicating page components.

## 2. Decision Drivers

- Support Hybrid SSR (default), Full SSR, Prerendered SSG, and Pure SPA from a single codebase.
- SEO-friendly localized URLs (`/` for default `'en'`, `/my/...` for `'my'`) with canonical and `hreflang` tags.
- Smooth language switching without jarring route destruction or lost scroll position.

## 3. Considered Options

1. **Multi-Configuration Angular Builds + Prefix-Based Localized Parent Routes + `LocalizedRouteReuseStrategy`** (Chosen)
   - _Pros_: Single codebase supports 4 deployment modes via `fileReplacements` on `app.routes.server.*.ts`; clean SEO URLs; runtime dictionary switching works seamlessly with SSR and prerendering.
   - _Cons_: Every new non-default language or static page must be registered in both `app.routes.ts` and `app.routes.server.ts`.
2. **Angular Built-in Compile-Time i18n (`@angular/localize`)**
   - _Pros_: Zero runtime translation dictionary overhead.
   - _Cons_: Requires separate build outputs per locale and full page reloads on language switch; less flexible for dynamic white-label runtime switching.

## 4. Decision Outcome ("Why")

- Default to **Hybrid SSR** (`npm run build`, `src/app/app.routes.server.ts`) with Express 5 middleware (`src/server/middleware/`), while keeping `npm run build:ssr`, `npm run build:static`, and `npm run build:spa` ready out of the box.
- Route the default language (`'en'`) at root (`''`) and non-default languages (`'my'`) under prefixed parent routes (`'my'`) sharing `localizedPageRoutes` in `src/app/app.routes.ts`.
- Use `LocalizedRouteReuseStrategy` (`src/app/core/services/language/localized-route-reuse.strategy.ts`) so switching languages preserves component state and scroll position cleanly.
- Enforce language route completeness automatically via `npm run verify:docs-sync`.

## 5. Consequences

- **Positive**: Teams can switch deployment models with one npm script and get strong multilingual SEO (`SeoService` + `hreflang` + prerendered HTML).
- **Negative / Trade-offs**: Developers and AI agents must remember to add new static routes to both `src/app/app.routes.ts` and `src/app/app.routes.server.ts`.

## 6. Related Files & References

- i18n Spec: [docs/starter/specs/i18n.md](../../starter/specs/i18n.md)
- SSR & Deployment Spec: [docs/starter/specs/ssr-and-deployment.md](../../starter/specs/ssr-and-deployment.md)
- Client Routes: [src/app/app.routes.ts](../../../src/app/app.routes.ts)
- Server Routes: [src/app/app.routes.server.ts](../../../src/app/app.routes.server.ts)
