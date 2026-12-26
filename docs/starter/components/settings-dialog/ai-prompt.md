# SettingsDialogComponent — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/shared/components/settings-dialog/settings-dialog.component.ts` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, brand-agnostic Angular v22+ Material 3 `SettingsDialogComponent` at `src/app/shared/components/settings-dialog/settings-dialog.component.ts`.

### Global Project Constraints

- Angular v22+: standalone component (omit `standalone: true` and `changeDetection`), signal-based state (`computed()`, `signal()`), native control flow (`@if`, `@for`), `inject()` at the top of the class (`@angular-eslint/inject-at-top`), no `CommonModule`, no `ngClass`/`ngStyle`.
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`, `@layouts/*`, or `/pages/`.
- Style exclusively with `--mat-sys-*` and `--app-*` CSS custom properties; preserve zero CLS and `prefers-reduced-motion` support.

### Exported Types & Constants (`settings-dialog.models.ts`, re-exported from `settings-dialog.component.ts`)

1. `export const SETTINGS_DIALOG_SECTIONS = ['color-mode', 'text-size', 'language', 'cookies'] as const`
2. `export type SettingsDialogSection = (typeof SETTINGS_DIALOG_SECTIONS)[number]`
3. `export interface SettingsDialogData { readonly section?: SettingsDialogSection }`
4. `export const SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS = 2000`
5. `export const SETTINGS_DIALOG_QUERY_PARAM = 'open-dialog'`
6. `export const SETTINGS_DIALOG_QUERY_VALUE = 'settings'`
7. `export const SETTINGS_DIALOG_SECTION_QUERY_PARAM = 'dialog-section'`
8. `export function isSettingsDialogSection(value: unknown): value is SettingsDialogSection`
9. `export class SettingsDialogComponent` (`selector: 'app-settings-dialog'`)

### Component Behavior & Template

1. **Injections**: `ElementRef<HTMLElement>`, `DestroyRef`, `WINDOW`, optional `MAT_DIALOG_DATA` (`SettingsDialogData | null`), optional `MatDialogRef<SettingsDialogComponent>`, `ColorModeService`, `TextSizeService`, `LanguageService`, and `CookieConsentService`.
2. **Header**: Flex row with `<h2 mat-dialog-title>` (resolving `settings.siteTitle` when `languageService.siteTerm() === 'website'` and the translation exists, otherwise `settings.title`) and close `<button mat-icon-button mat-dialog-close>` (`close` icon, `appearance.settings.close` `aria-label`), followed by `<mat-divider />`.
3. **Body (`<mat-dialog-content class="settings-dialog__body">`)**:
   - **Appearance & language section** (`appearance.settings.title`):
     - `data-settings-section="color-mode"`: `palette` icon, heading/description, horizontal pill buttons for `COLOR_MODES` with active `check` icon and `aria-pressed`.
     - `data-settings-section="text-size"`: `format_size` icon, heading/description, `<mat-slider showTickMarks>` (`0..2`) + 3 clickable `.settings-dialog__slider-stop` buttons.
     - `data-settings-section="language"` (only when `languageService.isMultiLanguage`): `language` icon, heading/description, outlined `<mat-select>` when `supportedLanguages.length > 2`, otherwise horizontal pill toggle buttons.
   - **Cookie preferences section** (only when `cookieConsentService.enabled`, preceded by `<mat-divider />`):
     - `data-settings-section="cookies"`: flex row (`.settings-dialog__toggle-row`) pairing `cookie` icon + `cookieConsent.analytics.label` heading with `<mat-slide-toggle class="settings-dialog__cookie-toggle">` bound to `[checked]="cookieConsentService.isAnalyticsAllowed()"`, `[disabled]="!cookieConsentService.showDecline"`, `aria-labelledby="settings-dialog-cookie-consent-heading"`, `aria-describedby="settings-dialog-cookie-consent-desc"`, and `(change)="onCookieConsentToggle($event.checked)"`.
     - Description paragraph with `cookieConsent.analytics.description` and conditional `learnMorePath` link:
       - If `/^https?:\/\//i.test(raw)`: interpolate `{lang}` with `encodeURIComponent(languageService.language())`, render `<a class="settings-dialog__link settings-dialog__link--external" [href]="externalUrl" target="_blank" rel="noopener noreferrer">` (NO `mat-dialog-close`), `open_in_new` `<mat-icon class="settings-dialog__external-icon" aria-hidden="true">`, and `<span class="visually-hidden">&#32;({{ languageService.translate('common.opensInNewTab') }})</span>`.
       - Otherwise: split `#fragment`, render `<a class="settings-dialog__link" mat-dialog-close [routerLink]="routePath | localizedRoute: languageService.language()" [fragment]="learnMoreFragment">`.
4. **Section Scroll, Focus & Highlight**:
   - Every `.settings-dialog__group` has `tabindex="-1"`, `data-settings-section="<section>"`, `[class.settings-dialog__group--highlighted]="highlightedSection() === '<section>'"`, and pre-allocated transparent `2px` border + balanced padding/negative margin with `400ms ease-out` transition (disabled under `prefers-reduced-motion: reduce`) for zero-CLS highlight fade-out.
   - When `dialogData?.section` is provided, in `afterNextRender`: find `[data-settings-section="${section}"]`, set `highlightedSection.set(section)`, call `scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' })`, call `focus({ preventScroll: true })`, re-focus on `dialogRef.afterOpened()` (cleaned up via `destroyRef`), and clear `highlightedSection` after `SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS` (`2000ms`), clearing the timeout in `destroyRef.onDestroy`.

### Tests

Implement all scenarios in `docs/starter/components/settings-dialog/test-spec.md` across `src/app/shared/components/starter-shared-components.spec.ts` and `src/app/accessibility.spec.ts`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and targeted Vitest specs (`starter-shared-components.spec.ts`, `accessibility.spec.ts`).
