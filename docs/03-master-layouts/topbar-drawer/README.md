# Topbar + Secondary Bar + Side Drawer Layout (`topbar-drawer`)

- **Component**: `TopbarDrawerLayoutComponent` (`app-topbar-drawer-layout`)
- **Config Key**: `SITE_CONFIG.layout = 'topbar-drawer'` (default)
- **Source**: [src/app/layouts/topbar-drawer/](../../../src/app/layouts/topbar-drawer/)
- **Shared Layout Contract**: [docs/03-master-layouts/README.md](../README.md)

## Overview

Ideal for content-rich websites, documentation portals, and multi-section web applications.

```text
+-------------------------------------------------------------------+
| Top Header Bar: [Drawer Toggle] [Brand] [Primary Nav] [Actions]   |
+-------------------------------------------------------------------+
| Secondary Header Bar: [Sub-navigation / Breadcrumbs / Page Tools] |
+-----------------+-------------------------------------------------+
|                 |                                                 |
|   Side Drawer   |                 Main Content                    |
|   (Collapsible) |               (<router-outlet>)                 |
|                 |                                                 |
|                 +-------------------------------------------------+
|                 |                     Footer                      |
+-----------------+-------------------------------------------------+
```

## Regions & Behavior

- **Top Header Bar**: Brand link, drawer toggle button, primary navigation links (hidden into drawer on mobile), and appearance/language controls (`LanguageSwitcher`, `ColorModeSwitcher`, `TextSizeSwitcher`). Reacts declaratively to `.app-scrolled` (toggled by `ScrollSpyService`) with an elevated M3 surface shift, subtle shadow, and compact height (`--app-topbar-height-compact`) on small viewports (`< 600px`).
- **Secondary Header Bar**: Route-optional contextual bar driven by route `data` (e.g., `secondaryHeaderKey`) or a projected/portal slot (e.g., breadcrumbs, sub-navigation, or page toolbar). Automatically hidden on routes that do not provide secondary bar content.
- **Side Drawer (`mat-sidenav`)**: Collapsible on desktop (`side` mode) and slide-over on mobile/tablet (`over` mode); closes automatically on mobile route navigation.
- **Main Content**: `<main id="main-content">` hosting `<router-outlet>`.
- **Footer**: Semantic `<footer>` (`<app-site-footer />`) with copyright, secondary links, and optional language/theme quick info.

## Responsive & Accessibility Notes

- Includes a `.skip-link` targeting `#main-content`.
- Uses CDK `BreakpointObserver` to switch drawer mode between `over` (`< 1024px`) and `side` (`≥ 1024px`).
- Styled exclusively via `--mat-sys-*` and `--app-*` CSS custom properties with clean print styles hiding navigation chrome.
