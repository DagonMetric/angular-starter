# CookieConsentService Specification

## 1. Overview & Purpose

`CookieConsentService` is a brand-agnostic, SSR-safe Angular core service that manages user cookie consent (`accepted` / `declined` / `null`) driven by `APP_CORE_CONFIG.cookieConsent` (or optional `COOKIE_CONSENT_CONFIG` overrides). It persists decisions via `PREFERENCE_STORAGE`, synchronizes across browser tabs via the `storage` event, emits consent analytics events via `LoggerService`, and exposes `isAnalyticsAllowed` so Firebase Analytics and Google Analytics (`gtag`) Consent Mode remain disabled until the user explicitly accepts.

## 2. Source Files

- `src/app/core/services/cookie-consent/cookie-consent.models.ts`
- `src/app/core/services/cookie-consent/cookie-consent.service.ts`
- `src/app/core/services/cookie-consent/cookie-consent.service.spec.ts`

## 3. Public API & Contracts

### Models (`cookie-consent.models.ts`)

- `COOKIE_CONSENT_DECISIONS` — `['accepted', 'declined'] as const`
- `CookieConsentDecision` — `'accepted' | 'declined'`
- `CookieConsentConfig` — optional overrides (`storageKey`, `enabled`, `showDecline`, `repromptDeclinedAfterDays`, `learnMorePath`, `position`, `useInverseColorMode`)
- `COOKIE_CONSENT_CONFIG` — `InjectionToken<CookieConsentConfig>`
- `provideCookieConsentConfig(config: CookieConsentConfig)` — registers `COOKIE_CONSENT_CONFIG`
- `isCookieConsentDecision(value: unknown)` — runtime type guard

### Service (`CookieConsentService`)

Injected tokens/services: `PLATFORM_ID`, `DestroyRef`, `WINDOW`, `PREFERENCE_STORAGE`, `APP_CORE_CONFIG`, `Injector` (resolves `LoggerService` lazily inside `setDecision()` to avoid circular DI with `LOG_SINK` analytics adapters), `COOKIE_CONSENT_CONFIG` (optional).

| Public Member               | Type                                    | Description                                                                                                                                                                                                                                                                                           |
| --------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storageKey`                | `readonly string`                       | Defaults to `${appCoreConfig.storagePrefix}cookie-consent`                                                                                                                                                                                                                                            |
| `enabled`                   | `readonly boolean`                      | Defaults to `appCoreConfig.cookieConsent?.enabled ?? false`                                                                                                                                                                                                                                           |
| `showDecline`               | `readonly boolean`                      | Defaults to `appCoreConfig.cookieConsent?.showDecline ?? true`                                                                                                                                                                                                                                        |
| `repromptDeclinedAfterDays` | `readonly number \| null`               | Optional positive integer number of days after a decline before re-prompting with both `Decline` and `Accept` buttons (`null` disables re-prompting); accepted decisions never re-prompt                                                                                                              |
| `learnMorePath`             | `readonly string \| null`               | Defaults to `appCoreConfig.cookieConsent?.learnMorePath ?? null` (supports internal routes with optional `#fragment`, and external `http(s)://` URLs with optional `{lang}` interpolation in both `CookieConsentComponent` and [SettingsDialogComponent](../../components/settings-dialog/README.md)) |
| `position`                  | `readonly CookieConsentPosition`        | Horizontal alignment (`'left' \| 'center' \| 'right'`), defaults to `'right'`                                                                                                                                                                                                                         |
| `useInverseColorMode`       | `readonly boolean`                      | Renders banner in inverse color mode tokens, defaults to `true`                                                                                                                                                                                                                                       |
| `decision`                  | `Signal<CookieConsentDecision \| null>` | Readonly signal of the saved user decision                                                                                                                                                                                                                                                            |
| `declinedAt`                | `Signal<number \| null>`                | Readonly signal of the epoch millisecond timestamp persisted when the user declined (`declined:<epochMs>`), or `null` when accepted/unset/legacy                                                                                                                                                      |
| `hasDecision`               | `Signal<boolean>`                       | `true` when `decision()` is `'accepted'` or `'declined'`                                                                                                                                                                                                                                              |
| `isDeclineExpired`          | `Signal<boolean>`                       | `true` when `decision() === 'declined'`, `repromptDeclinedAfterDays` is set, and elapsed time since `declinedAt()` meets or exceeds `repromptDeclinedAfterDays` days                                                                                                                                  |
| `shouldShowBanner`          | `Signal<boolean>`                       | `true` when `enabled` and (`decision() === null \|\| isDeclineExpired()`) so `StarterLayoutComponent` hides the banner after decline until expiry and never re-prompts accepted users                                                                                                                 |
| `isAnalyticsAllowed`        | `Signal<boolean>`                       | `true` when `!enabled`, when `!showDecline` and `decision() !== 'declined'`, or when `decision() === 'accepted'`; stays `false` when declined (including during expired re-prompt)                                                                                                                    |
| `setDecision(d)`            | `void`                                  | Persists decision (with `declined:<epochMs>` timestamp on decline), updates signals, tracks `accept_cookies` / `decline_cookies` on decision transitions                                                                                                                                              |
| `accept()`                  | `void`                                  | Shorthand for `setDecision('accepted')`                                                                                                                                                                                                                                                               |
| `decline()`                 | `void`                                  | Shorthand for `setDecision('declined')` (also refreshes `declinedAt` when re-declining after expiry)                                                                                                                                                                                                  |
| `reset()`                   | `void`                                  | Clears persisted decision and resets `decision` and `declinedAt` back to `null`                                                                                                                                                                                                                       |

## 4. SSR & Analytics Consent Mode Behavior

- On SSR, reads any existing cookie via `PREFERENCE_STORAGE` without accessing `window` directly.
- When `enabled` is `false`, `isAnalyticsAllowed()` always returns `true`. When `enabled` is `true` and `showDecline` is `false`, `isAnalyticsAllowed()` returns `true` by default without waiting for prior consent, and turns `false` if the user explicitly declines via Settings (`decision() === 'declined'`), hiding the banner until `repromptDeclinedAfterDays` elapses (at which point `CookieConsentComponent` re-prompts with both `Decline` and `Accept` buttons while keeping analytics blocked until accepted). Accepted decisions never re-prompt.
- When both `enabled` and `showDecline` are `true`, `isAnalyticsAllowed()` stays `false` until `accept()` is called. `provideGtagAnalytics` strictly defers injecting `gtag.js` until consent is granted (zero pre-consent third-party requests), queues all 4 Google Consent Mode v2 defaults (`analytics_storage`, `ad_storage: 'denied'`, `ad_user_data: 'denied'`, `ad_personalization: 'denied'`), routes `script.src` through the `app#gtag` Trusted Types `TrustedScriptURL` policy, and eagerly flushes `consent update` before forwarding synchronous post-accept events (such as `accept_cookies`). `createFirebaseAnalyticsAdapter` mirrors the same 4-signal Consent Mode v2 defaults and supports eager consent synchronization via `getAnalyticsConsent`.
