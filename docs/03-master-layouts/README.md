# Reusable Master Layouts (`docs/03-master-layouts/`)

Master layouts live in `src/app/layouts/` and act as **route-level shell components** wrapping child routes via `<router-outlet>`.

## Layout Index

| Layout Key (`SITE_CONFIG.layout`) | Component                     | Source Folder                                          | Spec                                        | Best For                                                                     |
| --------------------------------- | ----------------------------- | ------------------------------------------------------ | ------------------------------------------- | ---------------------------------------------------------------------------- |
| `'topbar-drawer'`                 | `TopbarDrawerLayoutComponent` | [topbar-drawer/](../../src/app/layouts/topbar-drawer/) | [topbar-drawer/](./topbar-drawer/README.md) | Content-rich websites, documentation portals, and multi-section web apps     |
| `'nav-rail'`                      | `NavRailLayoutComponent`      | [nav-rail/](../../src/app/layouts/nav-rail/)           | [nav-rail/](./nav-rail/README.md)           | Modern Material Design 3 apps, workspace tools, and focused navigation flows |

## 1. Shared Layout Architecture

- **Brand-Agnostic**: Layouts read brand identity, navigation items, and footer metadata strictly via injected configuration tokens (`SITE_CONFIG`) and core services (`LanguageService`, `ColorModeService`, `TextSizeService`, `ScrollSpyService`).
- **Design System & Tokens**: Layouts are styled exclusively with `--mat-sys-*` and `--app-*` CSS custom properties and inherit color mode, text size scaling, focus-visible, reduced-motion, and print chrome rules from [1.3-ui-ux-design-system.md](../01-specs/1.3-ui-ux-design-system.md).
- **Customization Slots**: Layouts support optional customization via `<ng-content>` or route `data` (e.g., `secondaryHeaderKey`) so pages can supply contextual actions without duplicating shell markup.
- **Accessibility Contract**: Every layout must provide semantic HTML landmarks (`<header>`, `<nav>`, `<main id="main-content">`, `<footer>`), keyboard navigation, print styles, and a keyboard-accessible **"Skip to main content"** link.

## 2. Responsive Breakpoints

All layouts use Angular CDK `BreakpointObserver` with standardized breakpoints:

| Tier    | Viewport Width   | Layout Behavior                                           |
| ------- | ---------------- | --------------------------------------------------------- |
| Mobile  | `< 600px`        | Overlay drawer (`mode="over"`), compact top bar           |
| Tablet  | `600px – 1023px` | Overlay drawer or compact rail depending on layout        |
| Desktop | `≥ 1024px`       | Full top bar + optional persistent side drawer / nav rail |

## 3. Global Config Layout Selection Pattern

Each project built from this starter selects **one active master layout globally** via `SITE_CONFIG.layout`. A lightweight [`MasterLayoutComponent`](../../src/app/layouts/master-layout/master-layout.component.ts) shell wraps routed pages and renders the configured layout without duplicating route definitions:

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
    path: 'my',
    component: MasterLayoutComponent,
    children: localizedPageRoutes // '/my', '/my/about', '/my/404'
  },
  {
    path: '',
    component: MasterLayoutComponent,
    children: localizedPageRoutes // '/', '/about', '/404'
  }
];
```

## 4. Adding a New Master Layout

When introducing a new layout (e.g., `minimal`, `auth`, `split-pane`):

1. Add the new layout key to `masterLayoutTypeSchema` in `src/app/core/tokens/site-config.token.ts`.
2. Create `src/app/layouts/<layout-name>/<layout-name>-layout.component.{ts,html,scss}` named `<LayoutName>LayoutComponent` with selector `app-<layout-name>-layout`.
3. Register the `@case` branch in `src/app/layouts/master-layout/master-layout.component.ts` and add a rendering test in `master-layout.component.spec.ts`.
4. Add `docs/03-master-layouts/<layout-name>/README.md` and register it in the **Layout Index** table above (enforced by `npm run verify:docs-sync`).
