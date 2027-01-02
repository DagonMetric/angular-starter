# ADR-0001: White-Label Layer Separation & Token-Driven Config

- **Status**: Accepted
- **Date**: 2026-12-17
- **Deciders**: Core Template Maintainers
- **Category**: Architecture

## 1. Context & Problem Statement

This repository serves as a reusable white-label Angular starter template cloned across multiple brand applications. If reusable infrastructure (`core`, `shared`, `layouts`, `styles`, `server/middleware`) imports project-specific config files or hardcodes brand strings, cloning the starter for a new product becomes error-prone and difficult to sync upstream improvements.

## 2. Decision Drivers

- Clean separation between reusable infrastructure and project-specific configuration/pages.
- Runtime safety for brand/site configuration (catch misconfiguration early at bootstrap).
- Automated enforcement so neither human developers nor AI agents accidentally introduce reverse imports.

## 3. Considered Options

1. **Strict One-Way Layers + `InjectionToken` + Zod Validation + AST Boundary Check** (Chosen)
   - _Pros_: Reusable layers are 100% brand-agnostic and portable; misconfigurations fail fast with Zod; `scripts/verify-docs-sync.mjs` automatically blocks boundary violations.
   - _Cons_: Requires passing brand config through tokens rather than direct imports.
2. **Direct Imports from `config/` Everywhere**
   - _Pros_: Slightly less boilerplate when adding a new service.
   - _Cons_: Tightly couples reusable services to a single app; breaks unit test isolation and template portability.

## 4. Decision Outcome ("Why")

Adopt strict one-way layer boundaries enforced by `npm run verify:docs-sync`:

- `src/app/core/`, `src/app/shared/`, `src/app/layouts/`, `src/app/styles/`, and `src/server/middleware/` **must never** import from `@config/*` or `src/app/pages/*`.
- All project-specific values (brand identity, domain, navigation, `storagePrefix`, supported languages, default theme/layout) live in `src/app/config/` and are provided at bootstrap via `provideAppCoreConfig(APP_CORE_CONFIG_VALUE)` (validated by Zod in `src/app/core/tokens/app-core-config.token.ts`).
- Every reusable service under `src/app/core/services/<name>/` owns its own models and specs, and maintains a 1-to-1 specification folder under `docs/starter/services/<name>/`.

## 5. Consequences

- **Positive**: Rebranding a cloned project is isolated to `src/app/config/`, `src/app/styles/_theme.scss`, `src/app/pages/`, `public/`, and `media-files/`. Core services can be copied between projects with zero edits.
- **Negative / Trade-offs**: Adding a new site-wide setting requires updating both the Zod schema in `app-core-config.token.ts` and `APP_CORE_CONFIG_VALUE` in `src/app/config/app-core.config.ts`.

## 6. Related Files & References

- Architecture Spec: [docs/starter/specs/architecture.md](../../starter/specs/architecture.md)
- Site Config Token: [src/app/core/tokens/app-core-config.token.ts](../../../src/app/core/tokens/app-core-config.token.ts)
- Project Site Config: [src/app/config/app-core.config.ts](../../../src/app/config/app-core.config.ts)
- Boundary Verifier: [scripts/verify-docs-sync.mjs](../../../scripts/verify-docs-sync.mjs)
