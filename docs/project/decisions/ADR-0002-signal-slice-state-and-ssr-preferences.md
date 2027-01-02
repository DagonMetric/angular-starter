# ADR-0002: Decoupled Signal Slice State & SSR-Safe Preferences

- **Status**: Accepted
- **Date**: 2026-12-17
- **Deciders**: Core Template Maintainers
- **Category**: State & SSR

## 1. Context & Problem Statement

The application manages global user preferences (`language`, `colorMode`, `textSize`) across both Server-Side Rendering (SSR) and client-side hydration. We needed a lightweight, reactive state layer that prevents Flash of Unstyled Content (FOUC) on initial paint, avoids direct browser global access during SSR, and keeps individual core services decoupled so each service remains independently reusable.

## 2. Decision Drivers

- Native Angular Signals ergonomics without heavy third-party state boilerplate.
- Zero FOUC on theme (`color-mode`) and typography (`text-size`) before Angular hydrates.
- SSR safety (no direct `window`, `document`, `localStorage`, or `navigator` access).
- Cross-tab synchronization and cookie + `localStorage` persistence.

## 3. Considered Options

1. **Decoupled Signal Slice Registry (`AppStateService` + `APP_STATE_SLICE`) + `PREFERENCE_STORAGE` + Anti-FOUC Script** (Chosen)
   - _Pros_: Zero external state dependency; each service (`ColorModeService`, `TextSizeService`, `LanguageService`) works standalone or wired via `provideAppStateSlices()`; SSR reads preference cookies cleanly; generated `public/appearance-init-<HASH>.js` applies attributes before first paint with immutable cache busting.
   - _Cons_: Feature-specific slices must be registered via `APP_STATE_SLICE` in `src/app/config/app-state.config.ts`.
2. **NgRx Store / SignalStore**
   - _Pros_: Well-known enterprise patterns and DevTools.
   - _Cons_: Adds external dependency and boilerplate unnecessary for a lean white-label starter.
3. **Direct `localStorage` Access Inside Services**
   - _Pros_: Minimal code.
   - _Cons_: Breaks SSR hydration parity and causes FOUC when server renders default theme before browser swaps to dark mode.

## 4. Decision Outcome ("Why")

- Use `AppStateService` (`src/app/core/services/app-state/app-state.service.ts`) as a decoupled registry aggregating feature slices provided via the `APP_STATE_SLICE` multi-token (`src/app/config/app-state.config.ts`).
- Use `PREFERENCE_STORAGE` (`src/app/core/tokens/preference-storage.token.ts`) to unify SSR request cookie reading with browser `localStorage` + cookie writing, namespaced by `APP_CORE_CONFIG.storagePrefix`.
- Keep `public/appearance-init-<HASH>.js` and `src/index.html` automatically generated and synchronized with `COLOR_MODE_QUERY_PARAM`, `TEXT_SIZE_QUERY_PARAM`, `APP_CORE_CONFIG_VALUE.storagePrefix`, and optional `provideColorModeConfig()` / `provideTextSizeConfig()` overrides via `npm run sync:appearance-init` (hooked into `prebuild*` / `prewatch` and verified by `npm run verify:docs-sync`).
- Always access browser APIs via `WINDOW`, `LOCAL_STORAGE`, `NAVIGATOR` (`src/app/core/tokens/browser-tokens.ts`), `DOCUMENT`, `isPlatformBrowser`, or `afterNextRender`.

## 5. Consequences

- **Positive**: Fast, flicker-free hydration, cross-tab preference sync, and completely decoupled core services.
- **Negative / Trade-offs**: Any change to preference query parameter names, storage keys, or `storagePrefix` requires running `npm run sync:appearance-init` (runs automatically on `prebuild*` / `prewatch` and drift is caught automatically by `verify:docs-sync`).

## 6. Related Files & References

- AppState Spec: [docs/starter/services/app-state/README.md](../../starter/services/app-state/README.md)
- AppState Wiring: [src/app/config/app-state.config.ts](../../../src/app/config/app-state.config.ts)
- Browser Tokens: [src/app/core/tokens/browser-tokens.ts](../../../src/app/core/tokens/browser-tokens.ts)
- Preference Storage: [src/app/core/tokens/preference-storage.token.ts](../../../src/app/core/tokens/preference-storage.token.ts)
