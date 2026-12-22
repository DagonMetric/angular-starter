# Master Layout (`docs/03-master-layouts/`)

- **Component**: `MasterLayoutComponent` (`app-master-layout`)
- **Config**: `SITE_CONFIG.layout` (`useContentContainer`, `showMainNavIn`, `mainNavPosition`, `showMainNavIcons`, `logo`, `wordMarkLogo`, `topToolbar`, `secondaryToolbar`, `footer` in [src/app/config/site.config.ts](../../src/app/config/site.config.ts)) + component signal `input()` overrides
- **Source**: [src/app/layouts/master-layout/](../../src/app/layouts/master-layout/)

## 1. Overview

This starter uses a single, clean, configurable **Master Layout** (`MasterLayoutComponent`) wrapping all localized routes via `<router-outlet>` — suitable for both websites and app-style shells, with an optional secondary toolbar beneath the topbar when you prefer to place primary or secondary navigation links in their own row.

```text
+------------------------------------------------------------------------+
| Topbar: [Brand]  [Primary Nav (optional)]           [Pickers] [⋮ Menu] |
+------------------------------------------------------------------------+
| Secondary Toolbar (optional): [Primary / Secondary Nav]                |
+------------------------------------------------------------------------+
|                                                                        |
|                             Main Content                               |
|                           (<router-outlet>)                            |
|                                                                        |
+------------------------------------------------------------------------+
|                                Footer                                  |
+------------------------------------------------------------------------+
```

## 2. Architecture & Design Contract

- **Brand-Agnostic**: Reads site identity, logo, footer metadata, and `layout` options strictly via `SITE_CONFIG` (with signal `input()` overrides) and core services (`LanguageService`, `ColorModeService`, `TextSizeService`, `ScrollSpyService`).
- **Design System & Tokens**: Styled exclusively with `--mat-sys-*` and `--app-*` CSS custom properties and inherits color mode, text size scaling, focus-visible, reduced-motion, and print chrome rules from [1.3-ui-ux-design-system.md](../01-specs/1.3-ui-ux-design-system.md).
- **Accessibility Contract**: Provides semantic HTML landmarks (`<header>`, `<nav>`, `<main id="main-content">`, `<footer>`), keyboard navigation, clean print styles (`.no-print`), and a keyboard-accessible **"Skip to main content"** link that moves DOM focus directly to `<main id="main-content" tabindex="-1">`.

## 3. Configurable Layout & Top Toolbar Properties (`SITE_CONFIG.layout` & Component `input()`)

Layout-wide and top toolbar options are validated in `SITE_CONFIG.layout` (`src/app/config/site.config.ts`) with signal `input()` overrides on `MasterLayoutComponent`:

| Property                     | Type                                                                                                     | Default                      | Description                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `layout.useContentContainer` | `boolean`                                                                                                | `true`                       | When `true`, constrains top toolbar (`content-container-*`), secondary toolbar, main content, and footer to `--app-content-max-width`; when `false`, all span fluidly                                                                                                                                                                                                                                             |
| `layout.showMainNavIn`       | `'topToolbar' \| 'secondaryToolbar' \| 'none'`                                                           | `'topToolbar'`               | Controls where `SITE_CONFIG.mainNavLinks` render: inside the top toolbar, in the tab-styled secondary toolbar row below it (auto-shown), or hidden (`'none'`)                                                                                                                                                                                                                                                     |
| `layout.mainNavPosition`     | `'toolbar-left' \| 'content-container-left' \| 'center' \| 'content-container-right' \| 'toolbar-right'` | `'content-container-left'`   | Horizontal alignment of the primary navigation links in either the top toolbar or secondary toolbar                                                                                                                                                                                                                                                                                                               |
| `layout.showMainNavIcons`    | `boolean`                                                                                                | `false`                      | Show or hide optional Material icons on primary navigation links                                                                                                                                                                                                                                                                                                                                                  |
| `layout.logo`                | `SiteLogo \| undefined`                                                                                  | `undefined`                  | Optional primary brand logo (`path`, `altKey`, `width`, `height`) shared by the top toolbar and footer                                                                                                                                                                                                                                                                                                            |
| `layout.wordMarkLogo`        | `SiteLogo \| undefined`                                                                                  | `undefined`                  | Optional wordmark brand logo (`path`, `altKey`, `width`, `height`) used when `useWordMarkLogo` is enabled in the top toolbar or footer                                                                                                                                                                                                                                                                            |
| `topToolbar.brandPosition`   | `'toolbar-left' \| 'beside-content-container' \| 'content-container-left' \| 'cross-content-container'`  | `'cross-content-container'`  | Place the brand (logo + title) at the far left of the toolbar, outside the left edge of the content container, inside the left edge of the content container, or straddling the edge (`cross-content-container`: logo beside content container, title at content container left). Automatically falls back to `content-container-left` when the left gutter beside `--app-content-max-width` cannot fit the brand |
| `topToolbar.showLogo`        | `boolean`                                                                                                | `true`                       | Show or hide the brand logo in the top toolbar                                                                                                                                                                                                                                                                                                                                                                    |
| `topToolbar.useWordMarkLogo` | `boolean`                                                                                                | `false`                      | When `true`, renders `layout.wordMarkLogo` (falling back to `layout.logo`) in the top toolbar                                                                                                                                                                                                                                                                                                                     |
| `topToolbar.showTitle`       | `boolean`                                                                                                | `true`                       | Show or hide the site title text in the top toolbar                                                                                                                                                                                                                                                                                                                                                               |
| `topToolbar.titleMobileMode` | `'marquee' \| 'ellipsis' \| 'hide'`                                                                      | `'marquee'`                  | Behavior of the site title when space is tight: smooth rolling animation (`marquee`), truncate with ellipsis (`ellipsis`), or hide `< 600px`                                                                                                                                                                                                                                                                      |
| `showLanguagePicker`         | `boolean`                                                                                                | `false`                      | Show or hide `<app-language-switcher />` in the topbar                                                                                                                                                                                                                                                                                                                                                            |
| `showColorModePicker`        | `boolean`                                                                                                | `false`                      | Show or hide `<app-color-mode-switcher />` in the topbar                                                                                                                                                                                                                                                                                                                                                          |
| `showTextSizePicker`         | `boolean`                                                                                                | `false`                      | Show or hide `<app-text-size-switcher />` in the topbar                                                                                                                                                                                                                                                                                                                                                           |
| `showMoreMenu`               | `boolean`                                                                                                | `true`                       | Show or hide the right-end `more_vert` Material menu (containing the Settings dialog trigger)                                                                                                                                                                                                                                                                                                                     |
| `secondaryToolbar.sticky`    | `boolean`                                                                                                | `true`                       | Keep the secondary toolbar sticky inside `<header>` beneath the topbar on scroll (`true`), or let it scroll away with page content (`false`)                                                                                                                                                                                                                                                                      |

## 4. Regions & Behavior

- **Top Header Bar**: Brand link, configurable primary navigation links (visible across all viewport sizes with horizontal scroll on narrow screens), optional quick pickers (`LanguageSwitcher`, `ColorModeSwitcher`, `TextSizeSwitcher`), and a right-end `more_vert` Material menu trigger. Reacts declaratively to `.app-scrolled` (toggled by `ScrollSpyService`) with an elevated M3 surface shift, subtle shadow, and compact height (`--app-topbar-height-compact`) on small viewports (`< 600px`).
- **Secondary Toolbar (Auto-Shown when `showMainNavIn: 'secondaryToolbar'`)**: `44px` (`--app-secondary-toolbar-height`) tab-styled bar seamlessly unified beneath the top toolbar (no divider line between rows; shared `surface` -> `surface-container-high` `.app-scrolled` surface shift and unified header shadow when `secondaryToolbar.sticky` is `true`). Renders `SITE_CONFIG.mainNavLinks` as full-height Material 3 navigation tabs with a bottom primary active indicator (`secondary-toolbar__tab--active`), positioned by `layout.mainNavPosition` with optional icons via `layout.showMainNavIcons`.
- **Overflow Menu (`more_vert`) & Settings Dialog**: When `showMoreMenu` is `true`, renders a right-end `more_vert` button with a Settings menu item (`settings` icon) that lazy-loads `SettingsDialogComponent` on demand via dynamic `import()`.
- **Client-Deferred Chrome Overlays (`@defer`)**: Defers `<app-route-loading-bar />` (30ms perceptual-delay top progress indicator for slow lazy-route navigations) and `<app-cookie-consent />` (skipped entirely once a consent decision exists) behind `@defer (when isBrowser)` so zero non-SSR overlay work runs during server rendering.
- **Main Content**: `<main id="main-content">` constrained via `@include m.content-container` hosting `<router-outlet>`.
- **Footer**: Built-in semantic `<footer>` controlled via `SITE_CONFIG.layout.footer` (`showFooter`, `showLogo`, `useWordMarkLogo`, `logoColorMode` (`'original' | 'monochrome'`), `showCopyright`, `showCookieSettingsLink`, `showAppVersion`, `linksPosition` (`'left' | 'right'`, keeping logo/copyright anchored left while aligning links beside or opposite them), `links`) and matching `MasterLayoutComponent` route-level input overrides.

## 5. Route Wiring

```ts
// src/app/app.routes.ts
export const routes: Routes = [
  {
    path: 'my',
    component: MasterLayoutComponent,
    children: localizedPageRoutes // '/my', '/my/about', '/my/privacy', '/my/terms', '/my/404'
  },
  {
    path: '',
    component: MasterLayoutComponent,
    children: localizedPageRoutes // '/', '/about', '/privacy', '/terms', '/404'
  }
];
```
