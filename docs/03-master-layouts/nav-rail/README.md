# Left Navigation Rail Layout (`nav-rail`)

- **Component**: `NavRailLayoutComponent` (`app-nav-rail-layout`)
- **Config Key**: `SITE_CONFIG.layout = 'nav-rail'`
- **Source**: [src/app/layouts/nav-rail/](../../../src/app/layouts/nav-rail/)
- **Shared Layout Contract**: [docs/03-master-layouts/README.md](../README.md)

## Overview

Ideal for modern Material Design 3 apps, workspace tools, and focused navigation experiences.

```text
+--------+----------------------------------------------------------+
|        |                                                          |
|  Left  |                      Main Content                        |
|  Nav   |                    (<router-outlet>)                     |
|  Rail  |                                                          |
| (Icons |                                                          |
| + Text)|                                                          |
|        +----------------------------------------------------------+
| [Tools]|                          Footer                          |
+--------+----------------------------------------------------------+
```

## Regions & Behavior

- **Left Navigation Rail (Desktop & Tablet)**: Vertical Material M3 rail (`~80px` wide) containing brand icon at top, stacked icon + label navigation destinations, and bottom-aligned appearance/language action triggers (or compact utility menu).
- **Mobile Fallback (`< 600px`)**: Automatically adapts to a compact top bar + slide-over navigation drawer (or bottom navigation bar) so the rail never crowds small viewports. The sticky mobile top bar reacts to `.app-scrolled` with an elevated surface, subtle shadow, and compact height (`--app-topbar-height-compact`).
- **Main Content**: `<main id="main-content">` hosting `<router-outlet>`.
- **Footer**: Semantic `<footer>` (`<app-site-footer />`) aligned within the content column.

## Responsive & Accessibility Notes

- Includes a `.skip-link` targeting `#main-content`.
- Uses CDK `BreakpointObserver` to toggle between the vertical rail (`≥ 600px`) and mobile top bar + overlay drawer (`< 600px`).
- Styled exclusively via `--mat-sys-*` and `--app-*` CSS custom properties with clean print styles hiding navigation chrome.
