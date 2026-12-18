# Topbar 1 Layout (`topbar-1`)

- **Component**: `Topbar1LayoutComponent` (`app-topbar-1-layout`)
- **Config Key**: `SITE_CONFIG.layout = 'topbar-1'` (default)
- **Topbar Config**: `TOPBAR_CONFIG` ([src/app/config/topbar.config.ts](../../../src/app/config/topbar.config.ts)) + component signal `input()` overrides
- **Source**: [src/app/layouts/topbar-1/](../../../src/app/layouts/topbar-1/)
- **Shared Layout Contract**: [docs/03-master-layouts/README.md](../README.md)

## Overview

A clean, lightweight single-header layout without a side drawer or secondary bar — suitable for both websites and app-style shells.

```text
+-----------------------------------------------------------------------+
| Topbar: [Brand]  [Primary Nav]                      [Pickers] [⋮ Menu] |
+-----------------------------------------------------------------------+
|                                                                       |
|                            Main Content                               |
|                          (<router-outlet>)                            |
|                                                                       |
+-----------------------------------------------------------------------+
|                               Footer                                  |
+-----------------------------------------------------------------------+
```

## Configurable Topbar Properties (`TOPBAR_CONFIG` & Component `input()`)

Topbar-specific options are kept out of `SITE_CONFIG` and provided via `TOPBAR_CONFIG` (`src/app/config/topbar.config.ts`) with signal `input()` overrides on `Topbar1LayoutComponent`:

| Property              | Type                                                                                                     | Default                                         | Description                                                                                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `brandPosition`       | `'beside-content-container' \| 'toolbar-left'`                                                           | `'beside-content-container'`                    | Place logo + site title immediately outside the left edge of the responsive content container on desktop, or at the far left edge of the full toolbar         |
| `showSiteTitle`       | `boolean`                                                                                                | `true`                                          | Show or hide the site title text next to the brand logo                                                                                                       |
| `siteTitleMobileMode` | `'marquee' \| 'ellipsis' \| 'hide'`                                                                      | `'marquee'`                                     | Behavior of the site title when space is tight: smooth rolling animation (`marquee`), truncate with ellipsis (`ellipsis`), or hide on small screens `< 600px` |
| `showMainNav`         | `boolean`                                                                                                | `true`                                          | Show or hide primary navigation links in the topbar                                                                                                           |
| `mainNavItems`        | `readonly SiteNavItem[]`                                                                                 | `SITE_CONFIG.navigation`                        | Primary navigation links rendered in the topbar                                                                                                               |
| `mainNavPosition`     | `'toolbar-left' \| 'content-container-left' \| 'center' \| 'content-container-right' \| 'toolbar-right'` | `'content-container-left'`                      | Horizontal alignment of the primary navigation links on desktop (`≥ 1024px`); mobile/tablet (`< 1024px`) stays left-aligned                                   |
| `showMainNavIcons`    | `boolean`                                                                                                | `false`                                         | Show or hide optional Material icons on primary navigation links                                                                                              |
| `showLanguagePicker`  | `boolean`                                                                                                | `false`                                         | Show or hide `<app-language-switcher />` in the topbar                                                                                                        |
| `showColorModePicker` | `boolean`                                                                                                | `false`                                         | Show or hide `<app-color-mode-switcher />` in the topbar                                                                                                      |
| `showTextSizePicker`  | `boolean`                                                                                                | `false`                                         | Show or hide `<app-text-size-switcher />` in the topbar                                                                                                       |
| `moreMenuItems`       | `readonly TopbarMoreMenuItem[]`                                                                          | `[{ type: 'dialog', dialog: 'settings', ... }]` | Dynamic items rendered inside the right-end `more_vert` Material menu (`link`, `dialog`, `action`, `toggle`, `checkbox`, `component`, `divider`)              |

## Regions & Behavior

- **Top Header Bar**: Brand link, configurable primary navigation links (visible across all viewport sizes with horizontal scroll on narrow screens), optional quick pickers (`LanguageSwitcher`, `ColorModeSwitcher`, `TextSizeSwitcher`), and a right-end `more_vert` Material menu trigger. Reacts declaratively to `.app-scrolled` (toggled by `ScrollSpyService`) with an elevated M3 surface shift, subtle shadow, and compact height (`--app-topbar-height-compact`) on small viewports (`< 600px`).
- **Overflow Menu (`more_vert`) & Settings Dialog**: Each `TopbarMoreMenuItem` supports router/external links (`type: 'link'`), opening built-in or custom dialogs (`type: 'dialog'`), custom click actions (`type: 'action'`), slide toggles (`type: 'toggle'`), checkboxes (`type: 'checkbox'`), arbitrary Angular components via `NgComponentOutlet` (`type: 'component'`), and dividers (`type: 'divider'`). Labels like `"Site settings"` vs `"Settings"` are configurable via `SITE_CONFIG.labels` and i18n dictionaries.
- **Main Content**: `<main id="main-content">` hosting `<router-outlet>`.
- **Footer**: Semantic `<footer>` (`<app-site-footer />`) with copyright and footer links.

## Accessibility & Print Notes

- Includes a `.skip-link` targeting `#main-content`.
- Styled exclusively via `--mat-sys-*` and `--app-*` CSS custom properties with clean print styles (`.no-print`) hiding navigation chrome.
