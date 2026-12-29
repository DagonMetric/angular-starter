# Starter Components Documentation (`docs/starter/components/`)

This directory contains the **single source of truth** documentation for all 6 starter-owned reusable Material 3 UI components under `src/app/shared/components/` (synced automatically to derived projects via `starter-sync.config.json`).

> [!IMPORTANT]
> **Check Before Creating & Upstream-First Ownership (Derived Projects)**: All 6 components below are starter-owned and read-only in derived projects. Reuse them directly instead of building duplicate switchers, banners, loading bars, or settings dialogs. If a starter component needs a bug fix or new reusable feature — or if you need a brand-new generic, non-project-specific shared UI component — implement it in `angular-starter` first, commit it there, and pull it with `npm run sync:starter`.

## Component Index (All 6 Starter Components)

| Component                      | Selector                  | Source Folder                                                                   | Deep Spec / Docs                                | Summary                                                                                                                                                                                                                    |
| ------------------------------ | ------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ColorModeSwitcherComponent** | `app-color-mode-switcher` | [color-mode-switcher/](../../../src/app/shared/components/color-mode-switcher/) | Inline API below                                | Icon button + accessible `menuitemradio` menu for switching `light` / `dark` / `system` via `ColorModeService`                                                                                                             |
| **CookieConsentComponent**     | `app-cookie-consent`      | [cookie-consent/](../../../src/app/shared/components/cookie-consent/)           | Inline API below                                | SSR-safe bottom cookie consent banner (`left` / `center` / `right`, inverse surface option, internal or external `{lang}` policy link, Accept/Decline/OK actions)                                                          |
| **LanguageSwitcherComponent**  | `app-language-switcher`   | [language-switcher/](../../../src/app/shared/components/language-switcher/)     | Inline API below                                | Multi-language switcher (`icon` or compact `select` trigger, `menuitemradio` menu, `[attr.lang]` WCAG 3.1.2, optional `preserveScroll` & `fullWidth`); auto-hides when only 1 language is configured                       |
| **RouteLoadingBarComponent**   | `app-route-loading-bar`   | [route-loading-bar/](../../../src/app/shared/components/route-loading-bar/)     | Inline API below                                | Fixed 3px top indeterminate navigation progress bar bound to `Router.currentNavigation()` with 30ms perceptual delay (`ROUTE_LOADING_BAR_DELAY_MS`)                                                                        |
| **SettingsDialogComponent**    | `app-settings-dialog`     | [settings-dialog/](../../../src/app/shared/components/settings-dialog/)         | [settings-dialog/](./settings-dialog/README.md) | Unified Material 3 Settings dialog for Color Mode visual theme cards, Text Size slider, adaptive Language selection (pill toggles `<= 2` or `LanguageSwitcherComponent` `> 2`), Analytics Cookie switch, and section focus |
| **TextSizeSwitcherComponent**  | `app-text-size-switcher`  | [text-size-switcher/](../../../src/app/shared/components/text-size-switcher/)   | Inline API below                                | Icon button + accessible `menuitemradio` menu for switching `small` / `default` / `large` via `TextSizeService`                                                                                                            |

---

## Component API Reference

### 1. `ColorModeSwitcherComponent` (`app-color-mode-switcher`)

- **Import**: `@shared/components/color-mode-switcher/color-mode-switcher.component`
- **Services Used**: `ColorModeService`, `LanguageService`
- **Inputs / Outputs**: None (reads reactive state directly from `ColorModeService.mode()`).
- **Accessibility**: `mat-icon-button` with tooltip + `aria-label`, `<mat-menu [aria-label]>`, `role="menuitemradio"` + `[attr.aria-checked]`.
- **Usage**: `<app-color-mode-switcher />` (already integrated optionally into `StarterLayoutComponent` via `SITE_CONFIG.layout.topToolbar.showColorModePicker`).

### 2. `CookieConsentComponent` (`app-cookie-consent`)

- **Import**: `@shared/components/cookie-consent/cookie-consent.component` (also re-exports `CookieConsentDecision`)
- **Services Used**: `CookieConsentService`, `LanguageService`, `LocalizedRoutePipe`
- **Inputs** (all optional — default to `SITE_CONFIG.cookieConsent` via `CookieConsentService`):
  - `messageKey`: `string` (default `'cookieConsent.message'`)
  - `learnMorePath`: `string | null | undefined` (internal route like `'/privacy'` or `'/privacy#cookies'`, or external `http(s)://.../{lang}/...` URL)
  - `showDecline`: `boolean | undefined` (`false` omits Decline and renders `cookieConsent.ok` on first visit; when a previously declined decision expires via `repromptDeclinedAfterDays`, both `Decline` and `Accept` buttons are shown)
  - `position`: `CookieConsentPosition | undefined` (`'left' | 'center' | 'right'`)
  - `useInverseColorMode`: `boolean | undefined`
- **Outputs**: `accepted` (`void`), `declined` (`void`)
- **Public Signals / Methods**: `visible` (`Signal<boolean>`, browser-only after `afterNextRender`; shown when `!hasDecision() || isDeclineExpired()`, hiding after decline until expiry and never re-prompting accepted users), `accept()`, `decline()`.
- **Usage**: Mounted automatically by `StarterLayoutComponent` behind `@defer (when isBrowser)`.

### 3. `LanguageSwitcherComponent` (`app-language-switcher`)

- **Import**: `@shared/components/language-switcher/language-switcher.component` (also exports `LanguageSwitcherVariant = 'icon' | 'select'`)
- **Services Used**: `LanguageService`, `WINDOW`, optional `Router`
- **Inputs**:
  - `variant`: `'icon' | 'select'` (default `'icon'`)
  - `preserveScroll`: `boolean` (default `false` — keeps viewport scroll position & button focus anchored across language switches, e.g., in footers)
  - `fullWidth`: `boolean` (default `false` — stretches `variant="select"` to `100%` width, e.g., inside dialogs/forms)
  - `ariaDescribedBy`: `string | null` (default `null`)
- **Behavior**: Automatically renders nothing when `languageService.isMultiLanguage` is `false`. Sets `aria-busy="true"` while lazy dictionaries are loading (`languageService.isLoading()`).
- **Usage**: `<app-language-switcher />` or `<app-language-switcher variant="select" [preserveScroll]="true" />`.

### 4. `RouteLoadingBarComponent` (`app-route-loading-bar`)

- **Import**: `@shared/components/route-loading-bar/route-loading-bar.component` (also exports `ROUTE_LOADING_BAR_DELAY_MS = 30`)
- **Services Used**: `Router`, `LanguageService`
- **Public Signals**: `isLoading` (`Signal<boolean>`, SSR-safe, flips `true` only if `router.currentNavigation()` stays active past `30ms`).
- **Accessibility & Print**: `role="progressbar"`, localized `aria-label`, `.no-print`, respects `prefers-reduced-motion` and `forced-colors`.
- **Usage**: Mounted automatically by `StarterLayoutComponent` behind `@defer (when isBrowser)`.

### 5. `SettingsDialogComponent` (`app-settings-dialog`)

- **Import**: `@shared/components/settings-dialog/settings-dialog.component`
- **Models & Constants**: `SETTINGS_DIALOG_SECTIONS`, `SETTINGS_DIALOG_QUERY_PARAM` (`'open-dialog'`), `SETTINGS_DIALOG_QUERY_VALUE` (`'settings'`), `SETTINGS_DIALOG_SECTION_QUERY_PARAM` (`'dialog-section'`), `SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS`, `SettingsDialogData`, `SettingsDialogSection`, `isSettingsDialogSection`.
- **Full Specification**: See [settings-dialog/README.md](./settings-dialog/README.md), [test-spec.md](./settings-dialog/test-spec.md), and [ai-prompt.md](./settings-dialog/ai-prompt.md).

### 6. `TextSizeSwitcherComponent` (`app-text-size-switcher`)

- **Import**: `@shared/components/text-size-switcher/text-size-switcher.component`
- **Services Used**: `TextSizeService`, `LanguageService`
- **Inputs / Outputs**: None (reads reactive state directly from `TextSizeService.textSize()`).
- **Accessibility**: `mat-icon-button` with tooltip + `aria-label`, `<mat-menu [aria-label]>`, `role="menuitemradio"` + `[attr.aria-checked]`.
- **Usage**: `<app-text-size-switcher />` (can be placed in custom toolbars or headers; `SettingsDialogComponent` also provides a full text-size slider).

---

## Per-Component Deep-Spec Folder Structure

Complex documented starter components under `docs/starter/components/<component-name>/` follow the same three-file standard as `docs/starter/services/` (verified automatically by `npm run verify:docs-sync`):

```text
docs/starter/components/<component-name>/
├── README.md       # Requirements, architecture, dependencies, public API, i18n keys, and usage examples
├── test-spec.md    # Unit & accessibility test specification (fixtures, Given/When/Then test matrix)
└── ai-prompt.md    # Deterministic AI code-generation prompt to reproduce the component ~100% identically from scratch
```

## Code ↔ Docs Synchronization Policy (Mandatory)

Keep `src/app/shared/components/<component-name>/`, this index (`docs/starter/components/README.md`), any dedicated `docs/starter/components/<component-name>/{README,test-spec,ai-prompt}.md`, and [`docs/starter/starter-catalog.md`](../starter-catalog.md) synchronized in the same change/commit per [AGENTS.starter.md](../AGENTS.starter.md) and [.agents/skills/doc-code-sync/SKILL.md](../../../.agents/skills/doc-code-sync/SKILL.md) (verified by `npm run verify:docs-sync`).
