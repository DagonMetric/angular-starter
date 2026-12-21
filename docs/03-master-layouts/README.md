# Master Layout (`docs/03-master-layouts/`)

- **Component**: `MasterLayoutComponent` (`app-master-layout`)
- **Config**: `SITE_CONFIG.layout` (`useContentContainer`, `logo`, `wordMarkLogo`, `topToolbar`, `footer` in [src/app/config/site.config.ts](../../src/app/config/site.config.ts)) + component signal `input()` overrides
- **Source**: [src/app/layouts/master-layout/](../../src/app/layouts/master-layout/)

## 1. Overview

This starter uses a single, clean, configurable **Master Layout** (`MasterLayoutComponent`) wrapping all localized routes via `<router-outlet>` — suitable for both websites and app-style shells without a side drawer or secondary bar.

```text
+------------------------------------------------------------------------+
| Topbar: [Brand]  [Primary Nav]                      [Pickers] [⋮ Menu] |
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

| Property                     | Type                                                                                                     | Default                      | Description                                                                                                                                                               |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `layout.useContentContainer` | `boolean`                                                                                                | `true`                       | When `true`, constrains top toolbar (`content-container-*`), main content, and footer to `--app-content-max-width`; when `false`, all three span fluidly                  |
| `layout.logo`                | `SiteLogo \| undefined`                                                                                  | `undefined`                  | Optional primary brand logo (`path`, `altKey`, `width`, `height`) shared by the top toolbar and footer                                                                    |
| `layout.wordMarkLogo`        | `SiteLogo \| undefined`                                                                                  | `undefined`                  | Optional wordmark brand logo (`path`, `altKey`, `width`, `height`) used when `useWordMarkLogo` is enabled in the top toolbar or footer                                    |
| `topToolbar.useWordMarkLogo` | `boolean`                                                                                                | `false`                      | When `true`, renders `layout.wordMarkLogo` (falling back to `layout.logo`) in the top toolbar                                                                             |
| `topToolbar.logoPosition`    | `'beside-content-container' \| 'toolbar-left' \| 'none'`                                                 | `'beside-content-container'` | Place the logo immediately outside the left edge of the content container on desktop, at the far left of the toolbar, or hide it (`'none'`)                               |
| `topToolbar.titlePosition`   | `'beside-content-container' \| 'content-container-left' \| 'toolbar-left' \| 'none'`                     | `'beside-content-container'` | Place the site title outside the left edge of the content container, at the left edge inside the content container, at the far left of the toolbar, or hide it (`'none'`) |
| `topToolbar.titleMobileMode` | `'marquee' \| 'ellipsis' \| 'hide'`                                                                      | `'marquee'`                  | Behavior of the site title when space is tight: smooth rolling animation (`marquee`), truncate with ellipsis (`ellipsis`), or hide `< 600px`                              |
| `showMainNav`                | `boolean`                                                                                                | `true`                       | Show or hide primary navigation links in the topbar                                                                                                                       |
| `mainNavItems`               | `readonly SiteNavItem[]`                                                                                 | `SITE_CONFIG.mainNavLinks`   | Primary navigation links rendered in the topbar                                                                                                                           |
| `mainNavPosition`            | `'toolbar-left' \| 'content-container-left' \| 'center' \| 'content-container-right' \| 'toolbar-right'` | `'content-container-left'`   | Horizontal alignment of the primary navigation links on desktop (`≥ 1440px`); mobile/tablet (`< 1440px`) stays left-aligned                                               |
| `showMainNavIcons`           | `boolean`                                                                                                | `false`                      | Show or hide optional Material icons on primary navigation links                                                                                                          |
| `showLanguagePicker`         | `boolean`                                                                                                | `false`                      | Show or hide `<app-language-switcher />` in the topbar                                                                                                                    |
| `showColorModePicker`        | `boolean`                                                                                                | `false`                      | Show or hide `<app-color-mode-switcher />` in the topbar                                                                                                                  |
| `showTextSizePicker`         | `boolean`                                                                                                | `false`                      | Show or hide `<app-text-size-switcher />` in the topbar                                                                                                                   |
| `showMoreMenu`               | `boolean`                                                                                                | `true`                       | Show or hide the right-end `more_vert` Material menu (containing the Settings dialog trigger)                                                                             |

## 4. Regions & Behavior

- **Top Header Bar**: Brand link, configurable primary navigation links (visible across all viewport sizes with horizontal scroll on narrow screens), optional quick pickers (`LanguageSwitcher`, `ColorModeSwitcher`, `TextSizeSwitcher`), and a right-end `more_vert` Material menu trigger. Reacts declaratively to `.app-scrolled` (toggled by `ScrollSpyService`) with an elevated M3 surface shift, subtle shadow, and compact height (`--app-topbar-height-compact`) on small viewports (`< 600px`).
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
