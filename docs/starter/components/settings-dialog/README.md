# SettingsDialogComponent

Reusable, brand-agnostic Angular v22+ Material Design 3 dialog (`app-settings-dialog`) that provides unified user preference controls for **Color Mode**, **Text Size**, **Language**, and optional **Analytics Cookie Consent**, with programmatic section targeting (scroll, focus, and 2-second fade highlight) via `MAT_DIALOG_DATA` or `focusSection()`.

## 1. Requirements

1. **Unified Appearance & Language Controls**:
   - **Color Mode (`color-mode`)**: 3-column CSS-only visual theme radio cards (`.settings-dialog__theme-grid` / `.settings-dialog__theme-card`) backed by native `<input type="radio">` elements for `COLOR_MODES` (`light`, `dark`, `system`), each pairing a light/dark/split mini preview swatch, mode icon, active `check` badge, and localized label underneath via `ColorModeService` (0 KB extra JS, native arrow-key navigation, single-row mobile fit at `320px`).
   - **Text Size (`text-size`)**: 3-column CSS-only visual text-size radio cards (`.settings-dialog__text-size-grid` / `.settings-dialog__text-size-card`) backed by native `<input type="radio">` elements for `TEXT_SIZES` (`small`, `default`, `large`), each pairing a fixed-`px` scaled `Aa` typography preview swatch (`13px` / `17px` / `22px` so relative sizes stay legible regardless of active root scale), active `check` badge, and localized label underneath inside the single `role="group"` section container (`aria-labelledby` + `aria-describedby`, avoiding nested duplicate group announcements) via `TextSizeService` — avoiding accidental slider drags while scrolling on mobile/tablet and keeping `@angular/material/slider` out of the dialog chunk.
   - **Language (`language`)**: Hidden automatically when `LanguageService.isMultiLanguage` is `false`. Renders horizontal pill toggle buttons (with WCAG 3.1.2 `[attr.lang]="lang.code"` on each native label) when `supportedLanguages.length <= 2`, and reuses the lightweight `<app-language-switcher variant="select" [fullWidth]="true" [ariaDescribedBy]="ids.languageDesc" />` when `supportedLanguages.length > 2` (keeping `@angular/material/select` and `@angular/material/form-field` out of the settings dialog chunk). Exposes `[attr.aria-busy]` while `LanguageService.isLoading()` is active.
2. **Analytics Cookie Consent Toggle (`cookies`)**:
   - Shown only when `CookieConsentService.enabled` is `true` (separated by `<mat-divider />`).
   - Uses a Material 3 `<mat-slide-toggle>` aligned with the section heading (`[aria-labelledby]` + `[aria-describedby]`) instead of separate Accept / Decline buttons.
   - Reflects `cookieConsentService.isAnalyticsAllowed()`, stays interactive regardless of `showDecline`, and sets `'accepted'` / `'declined'` on toggle (when `showDecline` is `false`, turning it off blocks analytics and re-shows `CookieConsentComponent` until the user accepts).
3. **Internal & External Privacy / Cookie Policy Link**:
   - Reads `CookieConsentService.learnMorePath`.
   - **External URL (`http://` or `https://`)**: Interpolates optional `{lang}` placeholders with `encodeURIComponent(languageService.language())`, renders with an `open_in_new` external link icon and visually-hidden `(opens in a new tab)` hint, and opens in a new tab (`target="_blank" rel="noopener noreferrer"`) **without closing the dialog**.
   - **Internal Route**: Splits optional `#fragment` without URL-encoding `#`, localizes the path via `LocalizedRoutePipe`, and includes `mat-dialog-close` so navigating closes the dialog cleanly.
4. **Section Scroll, Focus & 2-Second Fade Highlight**:
   - Accepts optional `MAT_DIALOG_DATA` (`SettingsDialogData`: `{ section?: SettingsDialogSection }`) and exposes public `focusSection(section: SettingsDialogSection)` so callers can also re-target an already-open dialog.
   - When `section` is provided (`'color-mode' | 'text-size' | 'language' | 'cookies'`), waits for initial render (`afterNextRender`), scrolls `.settings-dialog__body` directly via `scrollTo` (normalizing for MatDialog's open-animation transform scale and clamping within `[0, scrollHeight - clientHeight]`, respecting `prefers-reduced-motion`, without calling ancestor-bubbling `scrollIntoView` that can scroll `.mat-mdc-dialog-surface` or mobile visual viewports), moves focus to the matching `[data-settings-section="<section>"]` group (`role="group"`, `[attr.aria-labelledby]`, `[attr.aria-describedby]`, `tabindex="-1"`, `preventScroll: true`, re-asserting focus once on `MatDialogRef.afterOpened()` if the dialog has not finished opening yet so default dialog auto-focus cannot override it), and applies a bordered primary highlight box (`.settings-dialog__group--highlighted`) that smoothly fades out after `SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS` (`2000ms`) with zero layout shift.
   - Clears any pending highlight timer and subscriptions on `DestroyRef.onDestroy`.
5. **White-Label, Performance, SSR & Accessibility (WCAG 2.2 AA)**:
   - Zero hardcoded brand names or `@config/*` imports; memoizes template labels and option arrays via `computed()` so control interactions avoid redundant `translate()` calls; generates deterministic, SSR-safe per-instance ARIA IDs (`dialogRef?.id` or incrementing counter).
   - Styled exclusively via `--mat-sys-*` and `--app-*` CSS custom properties with mobile (`< 600px`) compact padding, wrap-safe toggle buttons/rows for `320px` + `text-size=large` reflow (WCAG 1.4.10), and `@media (forced-colors: active)` fallbacks.
   - Guards `window.matchMedia` via `WINDOW` token and runs DOM scroll/focus only inside `afterNextRender`.
   - Passes Axe WCAG 2.2 AA + best-practice checks (`src/app/accessibility.spec.ts` and `e2e/accessibility.spec.ts`).

## 2. Architecture & File Layout

```text
src/app/shared/components/settings-dialog/
├── settings-dialog.models.ts    # SETTINGS_DIALOG_SECTIONS, SettingsDialogSection, SettingsDialogData, query param constants & type guard
└── settings-dialog.component.ts # SettingsDialogComponent (also re-exports models)
```

Tests live in:

- [src/app/shared/components/starter-shared-components.spec.ts](../../../../src/app/shared/components/starter-shared-components.spec.ts)
- [src/app/accessibility.spec.ts](../../../../src/app/accessibility.spec.ts)

### Dependencies

| Token / Service             | Source                                                             | Optional | Purpose                                                                                       |
| --------------------------- | ------------------------------------------------------------------ | -------- | --------------------------------------------------------------------------------------------- |
| `ElementRef`                | `@angular/core`                                                    | No       | Query `[data-settings-section="..."]` element for scroll & focus                              |
| `DestroyRef`                | `@angular/core`                                                    | No       | Clean up highlight timeout and `afterOpened()` subscription                                   |
| `WINDOW`                    | `@core/tokens/browser-tokens`                                      | No       | SSR-safe `matchMedia('(prefers-reduced-motion: reduce)')` check                               |
| `MAT_DIALOG_DATA`           | `@angular/material/dialog`                                         | Yes      | Optional `{ section }` target to scroll, focus, and highlight on open                         |
| `MatDialogRef`              | `@angular/material/dialog`                                         | Yes      | Re-assert section focus after dialog open animation (`afterOpened()`)                         |
| `ColorModeService`          | `@core/services/color-mode/color-mode.service`                     | No       | Read and update `light` / `dark` / `system` color mode                                        |
| `TextSizeService`           | `@core/services/text-size/text-size.service`                       | No       | Read and update `small` / `default` / `large` text size                                       |
| `LanguageService`           | `@core/services/language/language.service`                         | No       | Translations, `supportedLanguages`, `isMultiLanguage`, `isLoading`, `{lang}` code             |
| `CookieConsentService`      | `@core/services/cookie-consent/cookie-consent.service`             | No       | `enabled`, `showDecline`, `learnMorePath`, `isAnalyticsAllowed`, setter                       |
| `LocalizedRoutePipe`        | `@core/services/language/localized-route.pipe`                     | No       | Localizes internal `learnMorePath` router links reactively on language changes                |
| `LanguageSwitcherComponent` | `@shared/components/language-switcher/language-switcher.component` | No       | Reused with `variant="select"`, `fullWidth`, and `ariaDescribedBy` when `> 2` languages exist |

### Styling Tokens & Global Dialog Hooks

- **Layout Rhythm Tokens (`src/app/styles/_tokens.scss`)**: Consumes `--app-dialog-content-padding`, `--app-dialog-section-gap`, `--app-dialog-group-gap`, and `--app-dialog-field-gap` (stepping down content padding on `< 600px` mobile viewports for `320px` + `text-size=large` WCAG 1.4.10 reflow).
- **Global Surface, Backdrop & Print Hooks (`src/app/styles/_base.scss`, `src/app/styles/_print.scss`)**: Dark/light elevated M3 surface and backdrop contrast, `backdrop-filter: none` under `prefers-reduced-motion: reduce` and `prefers-reduced-transparency: reduce`, and `.cdk-overlay-container` / `.no-print` hiding during print.

## 3. Public API

- `export const SETTINGS_DIALOG_SECTIONS = ['color-mode', 'text-size', 'language', 'cookies'] as const`
- `export type SettingsDialogSection = (typeof SETTINGS_DIALOG_SECTIONS)[number]`
- `export interface SettingsDialogData { readonly section?: SettingsDialogSection }`
- `export const SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS = 2000`
- `export const SETTINGS_DIALOG_QUERY_PARAM = 'open-dialog'`
- `export const SETTINGS_DIALOG_QUERY_VALUE = 'settings'`
- `export const SETTINGS_DIALOG_SECTION_QUERY_PARAM = 'dialog-section'`
- `export function isSettingsDialogSection(value: unknown): value is SettingsDialogSection`
- `export class SettingsDialogComponent` (selector: `app-settings-dialog`)
  - `focusSection(section: SettingsDialogSection): void` — scrolls to, focuses, and highlights a section for `SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS` (`2000ms`).

## 4. Required Translation Keys

| Key                                         | Used For                                                                            |
| ------------------------------------------- | ----------------------------------------------------------------------------------- |
| `settings.title`                            | Dialog `<h2 mat-dialog-title>` heading when `siteTerm === 'app'` (and fallback)     |
| `settings.siteTitle`                        | Dialog `<h2 mat-dialog-title>` heading when `siteTerm === 'website'` (optional key) |
| `appearance.settings.title`                 | Appearance & language section heading                                               |
| `appearance.settings.close`                 | Close icon button `aria-label`                                                      |
| `appearance.colorMode.label`                | Color mode group heading                                                            |
| `appearance.colorMode.description`          | Color mode helper description                                                       |
| `appearance.colorMode.{light,dark,system}`  | Color mode radio card labels                                                        |
| `appearance.textSize.label`                 | Text size group heading                                                             |
| `appearance.textSize.description`           | Text size helper description                                                        |
| `appearance.textSize.{small,default,large}` | Text size radio card labels                                                         |
| `appearance.language`                       | Language group heading                                                              |
| `appearance.language.description`           | Language helper description                                                         |
| `cookieConsent.title`                       | Cookie preferences section heading                                                  |
| `cookieConsent.analytics.label`             | Analytics cookies heading & slide-toggle accessible label                           |
| `cookieConsent.analytics.description`       | Analytics cookies description & slide-toggle description                            |
| `cookieConsent.learnMore`                   | Privacy & Cookie Policy link text                                                   |
| `common.opensInNewTab`                      | Visually-hidden hint for external `learnMorePath` links                             |

## 5. Usage Examples

### Opening Directly via Lazy-Loaded `MatDialog`

```ts
import { Injector, inject } from '@angular/core';
import type {
  SettingsDialogData,
  SettingsDialogSection
} from '@shared/components/settings-dialog/settings-dialog.models';

const injector = inject(Injector);

async function openSettings(section?: SettingsDialogSection): Promise<void> {
  const [{ MatDialog }, { SettingsDialogComponent }] = await Promise.all([
    import('@angular/material/dialog'),
    import('@shared/components/settings-dialog/settings-dialog.component')
  ]);
  const dialog = injector.get(MatDialog);
  const data: SettingsDialogData | undefined = section ? { section } : undefined;

  dialog.open(SettingsDialogComponent, {
    width: 'min(480px, 92vw)',
    maxWidth: '92vw',
    maxHeight: '90dvh',
    ariaModal: true,
    panelClass: 'no-print',
    autoFocus: section ? false : 'dialog',
    ...(data ? { data } : {})
  });
}

// Examples:
await openSettings(); // Default open
await openSettings('language'); // Scrolls to, focuses, and highlights Language for 2s
await openSettings('cookies'); // Scrolls to, focuses, and highlights Analytics cookies for 2s
```

### Opening via `StarterLayoutComponent` or URL Query Parameters

- Programmatically: `StarterLayoutComponent` exposes `openSettingsDialog(section?: SettingsDialogSection)` (SSR-safe, lazy-loading both `MatDialog` and `SettingsDialogComponent`, prefetching on menu open / footer link hover-focus, and re-focusing via `focusSection()` if already open).
- Via URL / Links on any route: navigate to `?open-dialog=settings` or `?open-dialog=settings&dialog-section=<color-mode|text-size|language|cookies>` (for example, `/?open-dialog=settings&dialog-section=cookies` or a footer link with `path: '?open-dialog=settings&dialog-section=cookies'`). Unmodified clicks on footer settings links open the dialog directly without triggering router navigation or scroll jumps; deep-link navigations clean up `open-dialog` and `dialog-section` via `replaceUrl: true`, `scroll: 'manual'`, and `focusReset: 'manual'` while preserving the active route, other query params, and `#fragment`.
