# Reusable Master Layouts Specification

## 1. Layout Architecture

Master layouts live in `src/app/layouts/` and act as **route-level shell components** wrapping child routes via `<router-outlet>`.

- Layouts are **brand-agnostic**: they read brand identity, navigation items, and footer metadata via injected configuration tokens and i18n keys.
- Layouts support optional customization slots via `<ng-content>` or route `data` so pages can supply contextual actions or secondary header content without duplicating shell markup.
- Every layout must provide semantic HTML landmarks (`<header>`, `<nav>`, `<main id="main-content">`, `<footer>`) and a keyboard-accessible **"Skip to main content"** link.

## 2. Responsive Breakpoints

Layouts use Angular CDK `BreakpointObserver` with standardized breakpoints:

| Tier    | Viewport Width   | Layout Behavior                                           |
| ------- | ---------------- | --------------------------------------------------------- |
| Mobile  | `< 600px`        | Overlay drawer (`mode="over"`), compact top bar           |
| Tablet  | `600px – 1023px` | Overlay drawer or compact rail depending on layout        |
| Desktop | `≥ 1024px`       | Full top bar + optional persistent side drawer / nav rail |

## 3. Built-in Master Layouts

### Layout 1: Topbar + Secondary Bar + Side Drawer (`TopbarDrawerLayoutComponent`)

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

**Regions & Behavior**:

- **Top Header Bar**: Brand link, drawer toggle button, primary navigation links (hidden into drawer on mobile), and appearance/language controls (`LanguageSwitcher`, `ColorModeSwitcher`, `TextSizeSwitcher`). Reacts declaratively to `.app-scrolled` (toggled by `ScrollSpyService`) with an elevated M3 surface shift, subtle shadow, and compact height (`--app-topbar-height-compact`) on small viewports (`< 600px`).
- **Secondary Header Bar**: Route-optional contextual bar driven by route `data` or a projected/portal slot (e.g., breadcrumbs, sub-navigation, or page toolbar). Automatically hidden on routes that do not provide secondary bar content.
- **Side Drawer (`mat-sidenav`)**: Collapsible on desktop (`side` mode) and slide-over on mobile/tablet (`over` mode); closes automatically on mobile route navigation.
- **Main Content**: `<main id="main-content">` hosting `<router-outlet>`.
- **Footer**: Semantic `<footer>` with copyright, secondary links, and optional language/theme quick info.

---

### Layout 2: Left Navigation Rail (`NavRailLayoutComponent`)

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

**Regions & Behavior**:

- **Left Navigation Rail (Desktop & Tablet)**: Vertical Material M3 rail (`~80px` wide) containing brand icon at top, stacked icon + label navigation destinations, and bottom-aligned appearance/language action triggers (or compact utility menu).
- **Mobile Fallback (`< 600px`)**: Automatically adapts to a compact top bar + slide-over navigation drawer (or bottom navigation bar) so the rail never crowds small viewports. The sticky mobile top bar reacts to `.app-scrolled` with an elevated surface, subtle shadow, and compact height (`--app-topbar-height-compact`).
- **Main Content**: `<main id="main-content">` hosting `<router-outlet>`.
- **Footer**: Clean footer aligned within the content column.

## 4. Global Config Layout Selection Pattern

Each project built from this starter selects **one active master layout globally** via `SITE_CONFIG.layout` (`'topbar-drawer' | 'nav-rail'`). A lightweight `MasterLayoutComponent` shell wraps the routed pages and renders the configured layout without duplicating route definitions:

```ts
// src/app/config/site.config.ts
export const SITE_CONFIG_VALUE: SiteConfig = {
  // Switch entire application shell in one line:
  layout: 'topbar-drawer' // or 'nav-rail'
  // ...
};
```

```ts
// src/app/app.routes.ts
export const routes: Routes = [
  {
    path: '',
    component: MasterLayoutComponent,
    children: appChildRoutes // '/', '/about', '/404'
  },
  {
    path: 'my',
    component: MasterLayoutComponent,
    data: { lang: 'my' },
    children: appChildRoutes // '/my', '/my/about', '/my/404'
  }
];
```

## 5. Adding New Master Layouts in the Future

When introducing Layout 3, Layout 4, etc. (e.g., `MinimalLayoutComponent`, `AuthLayoutComponent`, `SplitPaneLayoutComponent`):

1. Create a dedicated folder under `src/app/layouts/<layout-name>/`.
2. Name the component `<LayoutName>LayoutComponent` with selector `app-<layout-name>-layout`.
3. Consume navigation, brand, and appearance state strictly via injected config tokens and core services (`LanguageService`, `ColorModeService`, `TextSizeService`).
4. Preserve the accessibility contract: skip link, semantic landmarks, keyboard navigation, and print styles.
