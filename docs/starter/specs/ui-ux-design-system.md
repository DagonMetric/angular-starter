# UI/UX Design System & Appearance Specification

## 1. Material Design 3 (Angular Material) Foundation

This starter uses **Angular Material (Material Design 3 / M3)** as the primary UI system, bridged with reusable SCSS partials under `src/app/styles/` (configured in `angular.json` via `stylePreprocessorOptions.includePaths`).

### SCSS File Organization

```text
src/app/styles/
├── fonts/              # Self-hosted subsetted Material Symbols Outlined .woff2 (`npm run sync:icons-font`)
├── _fonts.scss         # Self-hosted Inter, Noto Sans Myanmar (`font-display: optional`), fallback, & Material Symbols Outlined
├── _tokens.scss        # Brand-agnostic CSS custom properties (spacing, layout sizes, radius, z-index)
├── _theme.scss         # Angular Material M3 theme definition & color-scheme bridge (updated via `npm run theme:color`)
├── _theme-colors.scss  # Optional generated M3 custom hex tonal palettes (created by `npm run theme:color` for hex colors)
├── _typography.scss    # Font families (Latin + Myanmar) and typographic rhythm
├── _text-size.scss     # Small / Default / Large root font-size & scale modifiers
├── _mixins.scss        # Responsive breakpoints, focus-visible ring, container helpers
├── _base.scss          # Accessible document reset, landmarks, reduced-motion defaults
└── _print.scss         # Print media styles (hides navigation chrome, preserves readable content)
```

`src/styles.scss` imports these partials in order so global styles stay clean and modular. Component stylesheets (`*.scss`) consume `--mat-sys-*` (Material M3 system tokens) and `--app-*` (custom layout/spacing tokens) — never hardcoded hex colors or font sizes.

### Theme Color CLI (`npm run theme:color`)

Use `npm run theme:color` (interactive or with flags) to swap primary and/or tertiary palettes using either a **hex color** or a **built-in Angular Material M3 palette name** (`red`, `green`, `blue`, `yellow`, `cyan`, `magenta`, `orange`, `chartreuse`, `spring-green`, `azure`, `violet`, `rose`, or `none` for tertiary):

```bash
npm run theme:color
npm run theme:color -- --primary "#1a73e8"
npm run theme:color -- --primary "#1a73e8" --tertiary "#ff6d00"
npm run theme:color -- --primary violet --tertiary orange
npm run theme:color -- --tertiary "#ff6d00"
npm run theme:color -- --tertiary none
npm run theme:color -- --light-bg "#ffffff" --dark-bg "#101418"
npm run theme:color -- --primary "#1a73e8" --dry-run
```

The CLI uses Angular Material's official M3 HCT tonal palette generator to write `src/app/styles/_theme-colors.scss` for custom hex inputs (or removes it when switching back to built-in palettes), automatically selects a harmonious M3 HCT +60° tertiary palette when `--tertiary` is omitted (or omits `tertiary` when `--tertiary none` is passed), updates `src/app/styles/_theme.scss` (`mat.theme` palettes and `mat.theme-overrides` `surface`/`background` `light-dark(...)`, defaulting to neutral tone 98 / tone 6 and overridable via `--light-bg` / `--dark-bg`), and synchronizes `src/index.html` (theme-color meta tags + inline anti-FOUC script) and `public/manifest.webmanifest` (when `pwa: true`) directly from `src/app/styles/_theme.scss`. The same options (`--primary-color`, `--tertiary-color`) are also integrated into `npm run init:project`.

## 2. Color Mode (`ColorModeService`)

Supports three user-selectable modes:

| Mode     | Behavior                                                        | `<html>` Attribute / Class            |
| -------- | --------------------------------------------------------------- | ------------------------------------- |
| `light`  | Forces light color scheme                                       | `data-color-mode="light"`             |
| `dark`   | Forces dark color scheme                                        | `data-color-mode="dark"`              |
| `system` | Follows OS `prefers-color-scheme` and reacts to live OS changes | `data-color-mode="system"` (resolved) |

### Styling & FOUC Prevention Guidelines

- Use CSS `color-scheme: light dark` with Angular Material M3's `mat.theme(...)` so Material components and native browser controls (scrollbars, form inputs) automatically adapt.
- Explicit overrides apply `color-scheme: light` (`[data-color-mode='light']`) or `color-scheme: dark` (`[data-color-mode='dark']`) on `:root`.
- **SSR & FOUC Prevention**: Default safely on the server (`system` / `light` fallback) and inline the generated anti-FOUC script (`<!-- appearance-init:start -->`…`<!-- appearance-init:end -->` with `<script nonce="__CSP_NONCE__">` in `src/index.html`, synchronized by `npm run sync:appearance-init` / `prebuild`) so `data-color-mode` and `data-text-size` are set on `<html>` before first paint with zero extra cold-load network round-trip and strict nonce/hash CSP.
- **Service API & Persistence Contract**: See [docs/starter/services/color-mode/README.md](../services/color-mode/README.md) (`ColorModeService`, `PREFERENCE_STORAGE`, query param sync, and signals).

## 3. Text Size / Font Size (`TextSizeService`)

Supports three accessible typography scales:

| Scale     | Root `font-size` / Scale Factor  | `<html>` Attribute         |
| --------- | -------------------------------- | -------------------------- |
| `small`   | `87.5%` (`14px` base / `0.875`)  | `data-text-size="small"`   |
| `default` | `100%` (`16px` base / `1`)       | `data-text-size="default"` |
| `large`   | `112.5%` (`18px` base / `1.125`) | `data-text-size="large"`   |

### Styling Guidelines

- Use `rem` units across readable page content, dialogs, and Material typography so changing `:root` `font-size` scales body/UI copy smoothly.
- Keep fixed layout chrome geometry and chrome labels in `px` (`--app-topbar-height: 64px`, `--app-topbar-height-mobile: 56px`, `--app-content-max-width: 1200px`, border radii, top toolbar brand/nav labels, and footer logo/links) so switching text size never shifts container widths, clips mobile tap targets, or distorts logo-to-title proportions (browser zoom still scales `px` cleanly for WCAG AA).
- Ensure Myanmar script line-height (`line-height: 1.7`–`1.8` for body copy when `html[lang='my']`) prevents ascender/descender clipping across all three text sizes.
- **Service API & Persistence Contract**: See [docs/starter/services/text-size/README.md](../services/text-size/README.md) (`TextSizeService`, `PREFERENCE_STORAGE`, query param sync, and signals).

## 4. Typography & Font Loading (English & Myanmar)

Uses **self-hosted `@fontsource` webfonts with `font-display: optional`** and a metric-adjusted system fallback to eliminate FOUT/CLS font-swap flicker across both `ng serve` and SSR:

- **Self-Hosted Text Fonts (`src/app/styles/_fonts.scss`)**: Bundles `Inter` (`latin` / `latin-ext`, weights `400`–`600` via `@fontsource/inter`) and `Noto Sans Myanmar` (`myanmar` Unicode range, weights `400`–`600` via `@fontsource/noto-sans-myanmar`) as same-origin `.woff2` assets with `font-display: optional` and metric-adjusted `Inter Fallback` and `Noto Sans Myanmar Fallback` `@font-face` rules. Both `scripts/build-app.mjs` (build-time) and `src/server/middleware/html-head.middleware.ts` (SSR runtime) inject locale-aware `<link rel="preload" as="font" type="font/woff2" crossorigin>` tags directly after `<meta name="viewport">` (`material-symbols-outlined-*.woff2` plus `inter-latin-400-normal-*.woff2` on English routes or `noto-sans-myanmar-myanmar-400-normal-*.woff2` on `/my` routes) and hoist SEO/JSON-LD tags before inlined `<style>` tags.
- **Latin / Default Stack**: `'Inter', 'Inter Fallback', 'Noto Sans Myanmar', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` (shared with Angular Material via `var(--app-font-family)` in `_theme.scss`).
- **Myanmar Stack (`:lang(my)`)**: `'Noto Sans Myanmar', 'Noto Sans Myanmar Fallback', 'Inter', 'Inter Fallback', 'Padauk', system-ui, sans-serif` (applied to both document copy and Angular Material components via `--app-font-family: var(--app-font-myanmar)`) with increased line-height (`1.7`–`1.8`) for optimal legibility across all text sizes.
- **Icons (`src/app/styles/fonts/material-symbols-outlined.woff2`)**: Self-hosted subsetted `Material Symbols Outlined` (~4.3 KB `.woff2` with `font-display: block`, configured as default font set in `app.config.ts`). Run `npm run sync:icons-font` to auto-scan `src/app/` (plus `EXTRA_ICON_NAMES` in `scripts/sync-material-icons.mjs`) and regenerate both the `.woff2` font and `scripts/material-icons.manifest.json`; `npm run verify:docs-sync` automatically fails if any icon used in `src/app/` is missing from the baked font.

## 5. Accessibility, Layout Shells & Print Standards

- **WCAG 2.2 AA Contrast & Forced Colors**: Verify foreground/background contrast ratios (≥ 4.5:1 for normal text, ≥ 3:1 for large text and UI components) in both light and dark modes (`npm run e2e`), and provide `@media (forced-colors: active)` fallbacks for focus rings, selected controls, active nav indicators, overlays, and loading bars.
- **Focus, Announcements & Reflow**: Clear `:focus-visible` outlines using `--mat-sys-primary` with offset; include a "Skip to main content" link at the top of every master layout (see [docs/starter/layouts/README.md](../layouts/README.md)); announce SPA route title changes via [RouteAnnouncerService](../services/route-announcer/README.md); use `minmax(min(<size>, 100%), 1fr)` on CSS grids so `320px` viewports with `text-size=large` reflow with zero horizontal overflow (WCAG 1.4.10).
- **Master Layout & Breakpoints**: The route-level shell structure (`StarterLayoutComponent`), responsive breakpoints, and `.app-scrolled` header elevation consume `--mat-sys-*` and `--app-*` tokens from this design system — see [docs/starter/layouts/README.md](../layouts/README.md).
- **Reduced Motion, Transparency & Finite Animations**: Respect `@media (prefers-reduced-motion: reduce)` for layout transitions, animations, dialog backdrop blur, and CSS View Transitions (`::view-transition-*`), disable `backdrop-filter` under `@media (prefers-reduced-transparency: reduce)`, and keep auto-playing animations finite/pausable (WCAG 2.2 SC 2.2.2).
- **Print (`_print.scss`)**: Hide navigation headers/footers, theme/language switchers, CDK overlay/dialog containers (`.cdk-overlay-container`), optional drawers, and decorative elements (`.no-print`); render clean black-on-white typography.
