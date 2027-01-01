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
- Do NOT import `@angular/material/select`, `@angular/material/form-field`, or `@angular/material/slider`; reuse `LanguageSwitcherComponent` (`variant="select"`) when `supportedLanguages.length > 2` and use native `<input type="radio">` visual cards for Color Mode and Text Size.
- Style exclusively with `--mat-sys-*` and `--app-*` CSS custom properties; preserve zero CLS, `320px` + `text-size=large` WCAG 1.4.10 reflow, `prefers-reduced-motion`, and `@media (forced-colors: active)` support.

### Exported Types & Constants (`settings-dialog.models.ts`, re-exported from `settings-dialog.component.ts`)

1. `export const SETTINGS_DIALOG_SECTIONS = ['color-mode', 'text-size', 'language', 'cookies'] as const`
2. `export type SettingsDialogSection = (typeof SETTINGS_DIALOG_SECTIONS)[number]`
3. `export interface SettingsDialogData { readonly section?: SettingsDialogSection }`
4. `export const SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS = 2000`
5. `export const SETTINGS_DIALOG_QUERY_PARAM = 'open-dialog'`
6. `export const SETTINGS_DIALOG_QUERY_VALUE = 'settings'`
7. `export const SETTINGS_DIALOG_SECTION_QUERY_PARAM = 'dialog-section'`
8. `export function isSettingsDialogSection(value: unknown): value is SettingsDialogSection`
9. `export class SettingsDialogComponent` (`selector: 'app-settings-dialog'`) with public `focusSection(section: SettingsDialogSection): void`.

### Component Behavior & Template

1. **Injections**: `ElementRef<HTMLElement>`, `DestroyRef`, `WINDOW`, optional `MAT_DIALOG_DATA` (`SettingsDialogData | null`), optional `MatDialogRef<SettingsDialogComponent>`, `ColorModeService`, `TextSizeService`, `LanguageService`, and `CookieConsentService`.
2. **Per-Instance IDs & Memoized Labels**:
   - Build a deterministic, SSR-safe `idPrefix` from `dialogRef?.id` (falling back to `settings-dialog-<counter>` using a module-scoped incrementing counter `nextSettingsDialogInstanceId`) and derive all section/heading/description IDs from `ids`.
   - Memoize all template strings in `labels = computed(...)` plus `colorModeOptions = computed(...)` and `textSizeOptions = computed(...)` so control interactions never re-run redundant `translate()` calls.
3. **Header**: Flex row with `<h2 mat-dialog-title>` (resolving `settings.siteTitle` when `languageService.siteTerm() === 'website'` and the translation exists, otherwise `settings.title`) and close `<button mat-icon-button mat-dialog-close>` (`close` icon, `[aria-label]="labels().close"`), followed by `<mat-divider />`.
4. **Body (`<mat-dialog-content class="settings-dialog__body">`)**:
   - **Appearance & language section** (`appearance.settings.title`, `gap: var(--app-dialog-group-gap)`):
     - `data-settings-section="color-mode"` (`role="group"`, `tabindex="-1"`, `[attr.aria-labelledby]="ids.colorModeHeading"`, `[attr.aria-describedby]="ids.colorModeDesc"`): `palette` icon, heading/description, 3-column visual theme radio card grid (`.settings-dialog__theme-grid`, no nested duplicate `role="group"`) for `colorModeOptions()` using `<label class="settings-dialog__theme-card">` wrapping full-card overlay native `<input type="radio" class="settings-dialog__theme-input" [name]="ids.colorModeRadioGroup" [value]="option.value" [checked]="colorModeService.mode() === option.value" (change)="selectColorMode(option.value)">`, a pure-CSS light/dark/split preview swatch (`.settings-dialog__theme-swatch`) with mode icon and active top-end `check` badge (`.settings-dialog__theme-badge`), and a centered `.settings-dialog__theme-label` underneath (with `:lang(my)` line-height override, `:has(.settings-dialog__theme-input:focus-visible)` focus outline, `prefers-reduced-motion`, and `forced-colors` support).
     - `data-settings-section="text-size"` (`role="group"`, `tabindex="-1"`, `[attr.aria-labelledby]="ids.textSizeHeading"`, `[attr.aria-describedby]="ids.textSizeDesc"`): `format_size` icon, heading/description, 3-column visual text-size radio card grid (`.settings-dialog__text-size-grid`, no nested duplicate `role="group"`, no `mat-slider`) for `textSizeOptions()` using `<label class="settings-dialog__text-size-card">` wrapping full-card overlay native `<input type="radio" class="settings-dialog__text-size-input" [name]="ids.textSizeRadioGroup" [value]="option.value" [checked]="textSizeService.textSize() === option.value" (change)="selectTextSize(option.value)">`, a preview swatch (`.settings-dialog__text-size-preview`) with fixed-`px` scaled `Aa` sample (`13px` / `17px` / `22px`) and active top-end `check` badge (`.settings-dialog__theme-badge`), and a centered `.settings-dialog__text-size-label` underneath (sharing card styling, `:lang(my)` line-height override, `:has(...:focus-visible)` outline, `prefers-reduced-motion`, and `forced-colors` support with the color-mode cards).
     - `data-settings-section="language"` (only when `languageService.isMultiLanguage`, `role="group"`, `[attr.aria-labelledby]="ids.languageHeading"`, `[attr.aria-describedby]="ids.languageDesc"`, `[attr.aria-busy]="languageService.isLoading() ? 'true' : null"`): `language` icon, heading/description, `<app-language-switcher class="settings-dialog__language-switcher" variant="select" [fullWidth]="true" [ariaDescribedBy]="ids.languageDesc" />` when `supportedLanguages.length > 2`, otherwise horizontal pill toggle buttons with `<span [attr.lang]="lang.code">{{ lang.nativeLabel }}</span>`.
   - **Cookie preferences section** (only when `cookieConsentService.enabled`, preceded by `<mat-divider />`):
     - `data-settings-section="cookies"` (`role="group"`, `tabindex="-1"`, `[attr.aria-labelledby]="ids.cookieConsentHeading"`, `[attr.aria-describedby]="ids.cookieConsentDesc"`): wrap-safe flex row (`.settings-dialog__toggle-row`) pairing `cookie` icon + `cookieConsent.analytics.label` heading with `<mat-slide-toggle class="settings-dialog__cookie-toggle">` bound to `[checked]="cookieConsentService.isAnalyticsAllowed()"`, `[aria-labelledby]="ids.cookieConsentHeading"`, `[aria-describedby]="ids.cookieConsentDesc"`, and `(change)="onCookieConsentToggle($event.checked)"` (remains interactive even when `showDecline` is `false`).
     - Description paragraph with `cookieConsent.analytics.description` and conditional `learnMorePath` link:
       - If `/^https?:\/\//i.test(raw)`: interpolate `{lang}` with `encodeURIComponent(languageService.language())`, render `<a class="settings-dialog__link settings-dialog__link--external" [href]="externalUrl" target="_blank" rel="noopener noreferrer">` (NO `mat-dialog-close`), `open_in_new` `<mat-icon class="settings-dialog__external-icon" aria-hidden="true">`, and `<span class="visually-hidden">&#32;({{ labels().opensInNewTab }})</span>`.
       - Otherwise: split `#fragment`, render `<a class="settings-dialog__link" mat-dialog-close [routerLink]="routePath | localizedRoute: languageService.language()" [fragment]="learnMoreFragment">`.
5. **Section Scroll, Focus & Highlight (`focusSection`)**:
   - Every `.settings-dialog__group` has `role="group"`, `tabindex="-1"`, `data-settings-section="<section>"`, `[attr.aria-labelledby]`, `[attr.aria-describedby]`, `[class.settings-dialog__group--highlighted]="highlightedSection() === '<section>'"`, and pre-allocated transparent `2px` border + positive padding (no negative horizontal margin clipping inside `overflow-x: hidden`) with `400ms ease-out` `border-color`/`background-color` transition (disabled under `prefers-reduced-motion: reduce`) for zero-CLS highlight fade-out.
   - Track `hasDialogOpened` from `dialogRef.afterOpened()` so re-targeting via `focusSection()` after open does not trigger redundant re-focus calls. When `dialogData?.section` is provided, in `afterNextRender` invoke `this.focusSection(targetSection)`: find `[data-settings-section="${section}"]`, set `highlightedSection.set(section)`, scroll `.settings-dialog__body` directly via `scrollTo` (normalizing for MatDialog's open-animation transform scale and clamping to `[0, scrollHeight - clientHeight]`, never bubbling `scrollIntoView` to `.mat-mdc-dialog-surface` or outer viewports), call `focus({ preventScroll: true })`, re-focus once on `dialogRef.afterOpened()` if `!hasDialogOpened`, and clear `highlightedSection` after `SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS` (`2000ms`), clearing the timeout and subscriptions in `destroyRef.onDestroy`.

### Tests

Implement all scenarios in `docs/starter/components/settings-dialog/test-spec.md` across `src/app/shared/components/starter-shared-components.spec.ts` and `src/app/accessibility.spec.ts`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and targeted Vitest specs (`starter-shared-components.spec.ts`, `accessibility.spec.ts`).
