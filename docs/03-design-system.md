# Design System & Appearance Specification

## 1. Material Design 3 (Angular Material) Foundation

This starter uses **Angular Material (Material Design 3 / M3)** as the primary UI system, bridged with reusable SCSS partials under `src/app/styles/` (configured in `angular.json` via `stylePreprocessorOptions.includePaths`).

### SCSS File Organization

```text
src/app/styles/
├── fonts/              # Self-hosted subsetted Material Symbols Outlined .woff2 (`npm run sync:icons-font`)
├── _fonts.scss         # Self-hosted Inter, Noto Sans Myanmar (`font-display: optional`), fallback, & Material Symbols Outlined
├── _tokens.scss        # Brand-agnostic CSS custom properties (spacing, layout sizes, radius, z-index)
├── _theme.scss         # Angular Material M3 theme definition & color-scheme bridge (single rebrand entry point)
├── _typography.scss    # Font families (Latin + Myanmar) and typographic rhythm
├── _text-size.scss     # Small / Default / Large root font-size & scale modifiers
├── _mixins.scss        # Responsive breakpoints, focus-visible ring, container helpers
├── _base.scss          # Accessible document reset, landmarks, reduced-motion defaults
└── _print.scss         # Print media styles (hides navigation chrome, preserves readable content)
```

`src/styles.scss` imports these partials in order so global styles stay clean and modular. Component stylesheets (`*.scss`) consume `--mat-sys-*` (Material M3 system tokens) and `--app-*` (custom layout/spacing tokens) — never hardcoded hex colors or font sizes.

## 2. Color Mode (`ColorModeService`)

Supports three user-selectable modes:

| Mode     | Behavior                                                        | `<html>` Attribute / Class            |
| -------- | --------------------------------------------------------------- | ------------------------------------- |
| `light`  | Forces light color scheme                                       | `data-color-mode="light"`             |
| `dark`   | Forces dark color scheme                                        | `data-color-mode="dark"`              |
| `system` | Follows OS `prefers-color-scheme` and reacts to live OS changes | `data-color-mode="system"` (resolved) |

### Implementation Guidelines

- Use CSS `color-scheme: light dark` with Angular Material M3's `mat.theme(...)` so Material components and native browser controls (scrollbars, form inputs) automatically adapt.
- Explicit overrides apply `color-scheme: light` (`[data-color-mode='light']`) or `color-scheme: dark` (`[data-color-mode='dark']`) on `:root`.
- Persist the selected mode in `localStorage` under `${storagePrefix}color-mode`.
- Expose signals:
  - `mode: Signal<ColorMode>` (`'light' | 'dark' | 'system'`)
  - `resolvedMode: Signal<'light' | 'dark'>` (effective active theme)
  - `setMode(mode: ColorMode): void`
  - `cycleMode(): void`
- **SSR & FOUC Prevention**: Default safely on the server (`system` / `light` fallback). Include an external, render-blocking anti-FOUC script (`<script src="/appearance-init.js" nonce="__CSP_NONCE__"></script>` in `src/index.html`, backed by `public/appearance-init.js`) that reads `?color-mode` / `?text-size` query params or `${storagePrefix}color-mode` / `${storagePrefix}text-size` from `localStorage` and sets `data-color-mode` and `data-text-size` on `<html>` before first paint without requiring `'unsafe-inline'` scripts.

## 3. Text Size / Font Size (`TextSizeService`)

Supports three accessible typography scales:

| Scale     | Root `font-size` / Scale Factor  | `<html>` Attribute         |
| --------- | -------------------------------- | -------------------------- |
| `small`   | `87.5%` (`14px` base / `0.875`)  | `data-text-size="small"`   |
| `default` | `100%` (`16px` base / `1`)       | `data-text-size="default"` |
| `large`   | `112.5%` (`18px` base / `1.125`) | `data-text-size="large"`   |

### Implementation Guidelines

- Use `rem` units across typography, spacing, and Material typography overrides so changing `:root` `font-size` (or `--app-text-scale`) scales text smoothly without breaking layout containers.
- Persist the selected scale in `localStorage` under `${storagePrefix}text-size`.
- Expose signals:
  - `textSize: Signal<TextSize>` (`'small' | 'default' | 'large'`)
  - `setTextSize(size: TextSize): void`
- Ensure Myanmar script line-height (`line-height: 1.7`–`1.8` for body copy when `html[lang='my']`) prevents ascender/descender clipping across all three text sizes.

## 4. Typography & Font Loading (English & Myanmar)

Uses **self-hosted `@fontsource` webfonts with `font-display: optional`** and a metric-adjusted system fallback to eliminate FOUT/CLS font-swap flicker across both `ng serve` and SSR:

- **Self-Hosted Text Fonts (`src/app/styles/_fonts.scss`)**: Bundles `Inter` (`latin` / `latin-ext`, weights `400`–`700` via `@fontsource/inter`) and `Noto Sans Myanmar` (`myanmar` Unicode range, weights `400`–`700` via `@fontsource/noto-sans-myanmar`) as same-origin `.woff2` assets with `font-display: optional` and a metric-adjusted `Inter Fallback` `@font-face`.
- **Latin / Default Stack**: `'Inter', 'Inter Fallback', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`.
- **Myanmar Stack (`:lang(my)`)**: `'Noto Sans Myanmar', 'Inter', 'Inter Fallback', 'Padauk', system-ui, sans-serif` with increased line-height (`1.7`–`1.8`) for optimal legibility across all text sizes.
- **Icons (`src/app/styles/fonts/material-symbols-outlined.woff2`)**: Self-hosted subsetted `Material Symbols Outlined` (~9 KB `.woff2` with `font-display: block`, configured as default font set in `app.config.ts`). Run `npm run sync:icons-font` to auto-scan `src/app/` (plus `EXTRA_ICON_NAMES` in `scripts/sync-material-icons.mjs`) and regenerate both the `.woff2` font and `scripts/material-icons.manifest.json`; `npm run verify:docs-sync` automatically fails if any icon used in `src/app/` is missing from the baked font.

## 5. Accessibility & Print Standards

- **WCAG AA Contrast**: Verify foreground/background contrast ratios (≥ 4.5:1 for normal text, ≥ 3:1 for large text and UI components) in both light and dark modes.
- **Focus Management**: Clear `:focus-visible` outlines using `--mat-sys-primary` with offset; include a "Skip to main content" link at the top of every master layout.
- **Reduced Motion**: Respect `@media (prefers-reduced-motion: reduce)` for layout transitions and animations.
- **Print (`_print.scss`)**: Hide side drawers, navigation rails, theme/language switchers, and decorative elements; render clean black-on-white typography.
