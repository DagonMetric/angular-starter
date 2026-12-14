# Design System & Appearance Specification

## 1. Material Design 3 (Angular Material) Foundation

This starter uses **Angular Material (Material Design 3 / M3)** as the primary UI system, bridged with reusable SCSS partials under `src/app/styles/` (configured in `angular.json` via `stylePreprocessorOptions.includePaths`).

### SCSS File Organization

```text
src/app/styles/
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
- **SSR & FOUC Prevention**: Default safely on the server (`system` / `light` fallback). Include a tiny, blocking inline anti-FOUC script in `src/index.html` (`<head>`) that reads `${storagePrefix}color-mode` and `${storagePrefix}text-size` from `localStorage` and sets `data-color-mode` and `data-text-size` on `<html>` before first paint.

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

Uses a **Hybrid Google Fonts CDN + system font fallback** strategy for fast setup and minimal bundle size:

- **Google Fonts CDN (`src/index.html`)**: Load `Roboto`, `Noto Sans Myanmar`, and `Material Symbols Outlined` via `<link rel="preconnect">` + Google Fonts stylesheet.
- **Latin / Default Stack**: `'Roboto', system-ui, -apple-system, 'Segoe UI', sans-serif`.
- **Myanmar Stack (`:lang(my)`)**: `'Noto Sans Myanmar', 'Padauk', system-ui, sans-serif` with increased line-height (`1.7`–`1.8`) for optimal legibility across all text sizes.
- **Icons**: Material Symbols Outlined (configured as default font set in `app.config.ts`).

## 5. Accessibility & Print Standards

- **WCAG AA Contrast**: Verify foreground/background contrast ratios (≥ 4.5:1 for normal text, ≥ 3:1 for large text and UI components) in both light and dark modes.
- **Focus Management**: Clear `:focus-visible` outlines using `--mat-sys-primary` with offset; include a "Skip to main content" link at the top of every master layout.
- **Reduced Motion**: Respect `@media (prefers-reduced-motion: reduce)` for layout transitions and animations.
- **Print (`_print.scss`)**: Hide side drawers, navigation rails, theme/language switchers, and decorative elements; render clean black-on-white typography.
