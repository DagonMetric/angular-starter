# Session Handoff: Brand Media Overhaul, Layout Refinements & SSR Zero-Flicker/Zero-CLS Polish

- **Date**: 2026-12-21
- **Author / Developer**: Project Maintainer
- **AI Tool / Agent**: Antigravity / Gemini
- **Branch / PR**: `main` (`1d4b84d` → latest doc-sync & handoff commit)
- **Status**: `Closed`

## 1. Goal & Context

Refreshed the starter's brand media assets (`media-files/` and `public/images/`), expanded `MasterLayoutComponent` and `APP_CORE_CONFIG.layout` for wordmark logos and flexible brand/footer alignment, locked layout chrome geometry across text-size changes, formalized SSR-first zero-flicker/zero-CLS rules, and performed a full project-wide doc-code audit.

## 2. Key Decisions & Findings (Distilled from Discussion)

- **Shared `layout.logo` & `layout.wordMarkLogo` (`1dea83c`)**: Moved `logo` from `layout.topToolbar` to `layout`, added `layout.wordMarkLogo`, and added `useWordMarkLogo` booleans to both `topToolbar` and `footer`. Toggling between icons with different intrinsic dimensions (`26×32` vs `128×22`) throws Angular `NG02953` on `NgOptimizedImage` unless separate `@if` branches recreate the `<img>` element.
- **Topbar Title & Footer Alignment (`00f1b88`, `57630b8`)**:
  - Added `'content-container-left'` to `topToolbar.titlePosition` (auto-activating the 3-column desktop grid so the title aligns with `<main>`'s left edge).
  - Scaled `.brand-link__name--with-wordmark` to `18px` / `500` so the site title optically matches the `22px`-tall wordmark SVG.
  - Replaced `flex-direction: row-reverse` on `.site-footer__inner--links-left` with `.site-footer__nav` `margin-inline-start` toggling so the logo and copyright stay anchored left regardless of `linksPosition`.
- **Desktop Breakpoint vs. Content Container Width (`57630b8`, `40c3870`)**:
  - Raised `$breakpoint-desktop` to `1440px` while intentionally keeping `--app-content-max-width: 1200px` (not `1440px`) so the 3-column topbar grid retains side gutters for `beside-content-container` / `content-container-left` alignment.
  - Locked layout chrome tokens (`--app-topbar-height: 64px`, `--app-topbar-height-compact: 52px`, `--app-content-max-width: 1200px`, `--app-container-padding-inline*: 16px/32px`, border radii), topbar/footer chrome text, and page article `max-width` (`768px` / `640px`) in `px`, plus `html { scrollbar-gutter: stable; }`, so changing `data-text-size` scales readable content without shifting container geometry.
- **SSR-First, Zero-Flicker & Zero-CLS (`11fd18d`, `f924907`)**:
  - Reverted `AboutPage` `releaseDate` from post-hydration local time back to explicit `UTC` because SSR/prerendered pages cannot know visitor timezones on first paint without flashing UTC → local time.
  - Added `table-layout: fixed` with explicit label column width on `AboutPage` to eliminate initial-load horizontal table shifts, and codified SSR-first zero-flicker/zero-CLS guidelines in `AGENTS.md`, `docs/starter/specs/ssr-and-deployment.md`, and `.agents/skills/starter-architecture/SKILL.md`.

## 3. Changes Made

- `media-files/`, `public/icons/favicon.svg`, `public/images/{logo-32h.svg,wordmark-logo-22h.svg,og-image-wide.jpg}` — Reorganized source media, fixed missing `x="4.69"` in full-canvas SVG favicon, and served brand logos & OG image.
- `src/app/core/tokens/app-core-config.token.ts`, `src/app/config/app-core.config.ts`, `src/app/config/i18n/{en,my}.ts` — Moved `logo` under `layout`, added `wordMarkLogo`, `useWordMarkLogo`, `topToolbarTitlePositionSchema`, and `ogImagePath`.
- `src/app/layouts/master-layout/*`, `src/app/pages/home/home.page.{ts,html}` — Implemented wordmark switching, `content-container-left` title, non-flipping footer links, fixed-`px` chrome, and HomePage playground controls.
- `src/app/styles/{_tokens,_mixins,_base}.scss`, `src/app/pages/*/*.page.scss` — Set `$breakpoint-desktop: 1440px`, locked container gutters/article widths in `px`, added `scrollbar-gutter: stable`, and added `table-layout: fixed` on `AboutPage`.
- `AGENTS.md`, `README.md`, `docs/**`, `.agents/skills/starter-architecture/SKILL.md` — Added SSR zero-flicker/zero-CLS rules and reconciled all remaining doc drift (including pre-ADR-0004 references in `docs/starter/services/seo/`).

## 4. Verification Status

- [x] `npm run verify:docs-sync`
- [x] `npm run lint`
- [x] `npm run prettier:check`
- [x] `node --test scripts/init-project.test.mjs scripts/release.test.mjs scripts/sync-appearance-init.test.mjs` (11/11 passed)
- [x] Full `npm test` (26 files / 141 tests passed) & `npm run build` (Hybrid SSR, 8 prerendered routes, 0 warnings)

## 5. Exact Next Steps (For Next Developer / AI Agent)

1. Cut the next release via `npm run release:minor` or `npm run release:patch` when ready to deploy these changes.
2. When cloning for a derived product, follow [`docs/starter/guides/starter-reuse-guide.md`](../../starter/guides/starter-reuse-guide.md) and start product-specific ADRs at `ADR-0005+`.

## 6. Open Questions / Risks

- None — all checks pass and working tree is clean.
