# ADR-0004: Single Configurable Master Layout & Streamlined `AppCoreConfig`

- **Status**: Accepted
- **Date**: 2026-12-19
- **Deciders**: Project Maintainer
- **Category**: Architecture

## 1. Context & Problem Statement

The starter originally shipped two separate master layouts (`topbar-drawer` and `nav-rail`) switched via `APP_CORE_CONFIG.layout`, a separate `AppearanceSettingsDrawerComponent`, and nested `brand` / `seo` / `labels` wrappers in `AppCoreConfig`. In practice:

- Maintaining multiple layout shells and a secondary header bar / side drawer duplicated shell markup, tests, and docs without being needed by most projects.
- Top toolbar configuration (logo/title placement, mobile marquee behavior, nav alignment, picker visibility, and overflow settings menu) needed fine-grained configuration without fragmenting config across multiple tokens.
- `organizationName` needed full EN/MY localization, and `brand.nameKey` / `seo.titleKey` duplicated the site title key.

## 2. Decision Drivers

- Keep the starter lightweight, single-source-of-truth, and Zod-validated (`APP_CORE_CONFIG`).
- Support both contained responsive layouts (`--app-content-max-width`) and fluid full-width layouts across header, main content, and footer.
- Preserve strict WCAG AA accessibility, SSR safety, and zero brand coupling in reusable layers.

## 3. Considered Options

1. **Option A — Single `MasterLayoutComponent` + Zod-Validated `APP_CORE_CONFIG.layout` + `SettingsDialogComponent`** (Chosen)
   - _Pros_: One clean layout shell with fine-grained `layout.useContentContainer` and `layout.topToolbar` config plus signal `input()` overrides; flattened root `AppCoreConfig` identity/SEO fields; unified `MatDialog` settings UI; smaller icon font (~4.3 KB).
   - _Cons_: Projects wanting a persistent side rail or multi-layout switcher must add a custom layout component themselves.
2. **Option B — Keep Multi-Layout Switcher (`topbar-1` + `nav-rail`) + Separate `TOPBAR_CONFIG` Token**
   - _Pros_: Out-of-the-box nav rail shell and decoupled topbar token.
   - _Cons_: Extra indirection, two config files to maintain, and duplicated shell/settings code.

## 4. Decision Outcome ("Why")

We chose **Option A** to minimize boilerplate while maximizing configurability of the primary shell.

### Non-Obvious Invariants (Do Not Break)

- **`withComponentInputBinding()` Guard on Routed `MasterLayoutComponent`**: Because `app.config.ts` enables `withComponentInputBinding()` and `MasterLayoutComponent` is a routed component, Angular Router binds `undefined` to any component `input()` not present in route params/data. Every `input()` on `MasterLayoutComponent` **must** use `transform: (v) => v ?? defaultValue` so `APP_CORE_CONFIG.layout` defaults are never overwritten with `undefined`.
- **Global Dialog Contrast & Overflow (`src/app/styles/_base.scss`)**: Dark-mode dialog separation (`--mat-sys-surface-container-highest`, outline border, elevation shadow, stronger `.cdk-overlay-dark-backdrop`) and `overflow-x: hidden; overflow-wrap: anywhere;` on `.mat-mdc-dialog-content` live globally in `_base.scss` so every `MatDialog` inherits them automatically.
- **`MatDialogClose` Accessibility**: Use `[aria-label]="..."` (input binding) rather than `[attr.aria-label]` on `mat-dialog-close` buttons so `MatDialogClose` does not overwrite the accessible name.
- **Brand Title Marquee**: Global `@keyframes app-brand-marquee` lives in `_base.scss`; `MasterLayoutComponent` measures overflow via `ResizeObserver` + `window.resize` + `document.fonts.ready` and writes `--app-brand-marquee-offset` and `--app-brand-marquee-duration` directly onto `#brandTitleWrap` (`.brand-link__name` must remain `display: inline-block` so `scrollWidth` is measurable).
- **Static Material Symbols Subsetting**: `scripts/sync-material-icons.mjs` fetches static M3 outlined (`opsz,wght,FILL,GRAD@24,400,0,0`) to avoid Google Fonts variable-axis + `icon_names` glyph mismatches and cut font size in half.

## 5. Schema / Contract Impact

`AppCoreConfig` (`src/app/core/tokens/app-core-config.token.ts`):

- **Root Identity & SEO**: `siteUrl`, `storagePrefix`, `titleKey`, `descriptionKey`, `organizationNameKey`, optional `ogImagePath`, optional `contactEmail`.
- **Navigation**: `mainNavLinks` (renamed from `navigation`), `footerLinks`.
- **Layout (`layout`)**:
  - `useContentContainer: boolean` (default `true` — controls top toolbar, `<main>`, and `<app-site-footer>` together).
  - `topToolbar`: optional `logo` (`{ path, altKey, width, height }`), `logoPosition` (`'beside-content-container' | 'toolbar-left' | 'none'`), `titlePosition` (`'beside-content-container' | 'toolbar-left' | 'none'`), `titleMobileMode` (`'marquee' | 'ellipsis' | 'hide'`), `showMainNav`, optional `mainNavItems`, `mainNavPosition` (`'toolbar-left' | 'content-container-left' | 'center' | 'content-container-right' | 'toolbar-right'`), `showMainNavIcons`, `showLanguagePicker`, `showColorModePicker`, `showTextSizePicker`, `showMoreMenu`.

## 6. Consequences

- **Positive**: Single source of truth in `src/app/config/app-core.config.ts`; ~600+ lines of redundant layout/drawer code removed; EN/MY localized organization name in SEO JSON-LD and footer; adaptive language selector (`<= 2` toggle buttons vs `> 2` `mat-select`) in `SettingsDialogComponent`.
- **Negative / Trade-offs**: Projects requiring a persistent navigation rail or drawer must implement a custom layout shell.

## 7. Related Files & References

- Code: [app-core-config.token.ts](../../../src/app/core/tokens/app-core-config.token.ts), [app-core.config.ts](../../../src/app/config/app-core.config.ts), [starter-layout.component.ts](../../../src/app/layouts/starter-layout/starter-layout.component.ts), [settings-dialog.component.ts](../../../src/app/shared/components/settings-dialog/settings-dialog.component.ts)
- Docs: [docs/starter/layouts/README.md](../../starter/layouts/README.md), [docs/starter/specs/architecture.md](../../starter/specs/architecture.md)
- Related ADRs: [ADR-0001](./ADR-0001-white-label-layer-separation.md)
