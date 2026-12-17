# Template Reuse & Rebranding Guide

This guide explains how to clone **Angular Untitled Project** and turn it into a new Angular SSR web application while preserving all reusable infrastructure.

## 1. Clone & Detach Template History

1. Clone this repository into your new project directory.
2. Reinitialize git (`rm -rf .git && git init`) or point `origin` to your new repository.
3. Install dependencies:
   ```bash
   npm install
   ```

## 2. Replace Template Identity & Placeholders

Update project-specific names and domains across configuration files:

| Placeholder                                | Where to Update                                                                                                             |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `angular-untitled-project`                 | `package.json` (`name`), `README.md`                                                                                        |
| `Angular Untitled Project`                 | `src/index.html` (`<title>`), `src/app/config/`, `README.md`                                                                |
| `angular-untitled-project.dagonmetric.dev` | `angular.json` (`security.allowedHosts`), `src/app/config/`, `src/environments/`, `public/robots.txt`, `public/sitemap.xml` |
| `DagonMetric`                              | `package.json` (`author`), `src/app/config/` (brand/footer metadata)                                                        |
| `ခေါင်းစဉ်မဲ့ အန်ဂူလာ ပရောဂျက်`                   | `src/app/config/i18n/my.ts`                                                                                                 |

## 3. Configure Brand, Navigation & Defaults

Edit `src/app/config/` (the single source of truth for project-specific settings):

- Update brand name, domain, logo paths, and default SEO title/description.
- Choose the global master layout in `SITE_CONFIG.layout` (`'topbar-drawer'` or `'nav-rail'`).
- Set a unique `storagePrefix` (e.g., `my-app:`) for `ColorModeService`, `TextSizeService`, and `LanguageService` (and keep the same prefix in `public/appearance-init.js` — verified automatically by `npm run verify:docs-sync`).
- Configure `defaultLanguage` and `supportedLanguages`, and update translations under `src/app/config/i18n/`.
- Customize primary navigation items, drawer links, and footer links.

## 4. Customize Theme & Typography

Edit `src/app/styles/_theme.scss` (and `_tokens.scss` if needed):

- Swap the Angular Material M3 primary/tertiary palettes to match the new brand.
- Adjust font families in `src/app/styles/_typography.scss` if custom fonts are required.
- No changes are required in reusable components or layouts—they automatically inherit `--mat-sys-*` and `--app-*` tokens.

## 5. Replace Brand Assets

- Place editable source files (AI/SVG/Figma exports, fonts) in `media-files/`.
- Replace served static assets (`favicon.ico`, `icons/favicon.svg`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/apple-touch-icon.png`, OG images, logos) and update `public/robots.txt` / `public/sitemap.xml` in `public/`.

## 6. Choose Rendering Mode & Build Your Feature Pages

- Pick your rendering mode (`npm run build` for Hybrid SSR, `build:ssr` for Full SSR, `build:static` for Prerendered SSG, `build:spa` for Pure SPA) and optionally enable `@angular/pwa` for offline caching (see [07-ssr-and-deployment.md](./07-ssr-and-deployment.md)).
- Update `public/manifest.webmanifest` with your app's name, theme colors, and PWA icons.
- Keep or replace the example pages in `src/app/pages/` (`home`, `about`, `not-found`).
- Register all static prerendered routes (both default `'en'` and prefixed `'/my/...'` routes) in `src/app/app.routes.server.ts`.

## 7. Update Project Context in Docs & AI Config

- Update `README.md` with the new project's overview.
- Update only the `## Project Context` section of `AGENTS.md` (leave the reusable engineering rules below it intact).
- Update `docs/01-prd.md` with your new product's specific requirements.
- Reset `docs/10-team-context/STATUS.md` and `docs/10-team-context/ROADMAP.md` for your new project, clear template handoffs in `docs/10-team-context/handoffs/` (keep `README.md` and `_template.md`), and add product-specific ADRs (e.g., database/schema, auth, API) under `docs/09-decisions/`.

## 8. Final Verification Checklist

Before making your first commit on the new project, run and verify:

```bash
npm run lint
npm run prettier:check
npm test
npm run build
```
