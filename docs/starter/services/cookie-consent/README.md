# CookieConsentService Specification

## 1. Overview & Purpose

`CookieConsentService` is a brand-agnostic, SSR-safe Angular core service that manages user cookie consent (`accepted` / `declined` / `null`) driven by `SITE_CONFIG.cookieConsent` (or optional `COOKIE_CONSENT_CONFIG` overrides). It persists decisions via `PREFERENCE_STORAGE`, synchronizes across browser tabs via the `storage` event, emits consent analytics events via `LoggerService`, and exposes `isAnalyticsAllowed` so Firebase Analytics and Google Analytics (`gtag`) Consent Mode remain disabled until the user explicitly accepts.

## 2. Source Files

- `src/app/core/services/cookie-consent/cookie-consent.models.ts`
- `src/app/core/services/cookie-consent/cookie-consent.service.ts`
- `src/app/core/services/cookie-consent/cookie-consent.service.spec.ts`

## 3. Public API & Contracts

### Models (`cookie-consent.models.ts`)

- `COOKIE_CONSENT_DECISIONS` — `['accepted', 'declined'] as const`
- `CookieConsentDecision` — `'accepted' | 'declined'`
- `CookieConsentConfig` — optional overrides (`storageKey`, `enabled`, `showDecline`, `learnMorePath`, `position`, `useInverseColorMode`)
- `COOKIE_CONSENT_CONFIG` — `InjectionToken<CookieConsentConfig>`
- `provideCookieConsentConfig(config: CookieConsentConfig)` — registers `COOKIE_CONSENT_CONFIG`
- `isCookieConsentDecision(value: unknown)` — runtime type guard

### Service (`CookieConsentService`)

Injected tokens/services: `PLATFORM_ID`, `DestroyRef`, `WINDOW`, `PREFERENCE_STORAGE`, `SITE_CONFIG`, `Injector` (resolves `LoggerService` lazily inside `setDecision()` to avoid circular DI with `LOG_SINK` analytics adapters), `COOKIE_CONSENT_CONFIG` (optional).

| Public Member         | Type                                    | Description                                                                                                                                                                                                                                                                                        |
| --------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storageKey`          | `readonly string`                       | Defaults to `${siteConfig.storagePrefix}cookie-consent`                                                                                                                                                                                                                                            |
| `enabled`             | `readonly boolean`                      | Defaults to `siteConfig.cookieConsent?.enabled ?? false`                                                                                                                                                                                                                                           |
| `showDecline`         | `readonly boolean`                      | Defaults to `siteConfig.cookieConsent?.showDecline ?? true`                                                                                                                                                                                                                                        |
| `learnMorePath`       | `readonly string \| null`               | Defaults to `siteConfig.cookieConsent?.learnMorePath ?? null` (supports internal routes with optional `#fragment`, and external `http(s)://` URLs with optional `{lang}` interpolation in both `CookieConsentComponent` and [SettingsDialogComponent](../../components/settings-dialog/README.md)) |
| `position`            | `readonly CookieConsentPosition`        | Horizontal alignment (`'left' \| 'center' \| 'right'`), defaults to `'right'`                                                                                                                                                                                                                      |
| `useInverseColorMode` | `readonly boolean`                      | Renders banner in inverse color mode tokens, defaults to `true`                                                                                                                                                                                                                                    |
| `decision`            | `Signal<CookieConsentDecision \| null>` | Readonly signal of the saved user decision                                                                                                                                                                                                                                                         |
| `hasDecision`         | `Signal<boolean>`                       | `true` when `decision()` is `'accepted'` or `'declined'`                                                                                                                                                                                                                                           |
| `shouldShowBanner`    | `Signal<boolean>`                       | `true` when `enabled` and (`!showDecline ? decision() !== 'accepted' : decision() === null`) so `StarterLayoutComponent` mounts/re-shows `<app-cookie-consent />` automatically                                                                                                                    |
| `isAnalyticsAllowed`  | `Signal<boolean>`                       | `true` when `!enabled`, when `!showDecline` and `decision() !== 'declined'`, or when `decision() === 'accepted'`; `false` otherwise                                                                                                                                                                |
| `setDecision(d)`      | `void`                                  | Persists decision, updates signal, tracks `accept_cookies` / `decline_cookies`                                                                                                                                                                                                                     |
| `accept()`            | `void`                                  | Shorthand for `setDecision('accepted')`                                                                                                                                                                                                                                                            |
| `decline()`           | `void`                                  | Shorthand for `setDecision('declined')`                                                                                                                                                                                                                                                            |
| `reset()`             | `void`                                  | Clears persisted decision and sets signal back to `null`                                                                                                                                                                                                                                           |

## 4. SSR & Analytics Consent Mode Behavior

- On SSR, reads any existing cookie via `PREFERENCE_STORAGE` without accessing `window` directly.
- When `enabled` is `false`, `isAnalyticsAllowed()` always returns `true`. When `enabled` is `true` and `showDecline` is `false`, `isAnalyticsAllowed()` returns `true` by default without waiting for prior consent, and turns `false` if the user explicitly declines via Settings (`decision() === 'declined'`, which also re-shows `CookieConsentComponent` with an `Accept` button until accepted).
- When both `enabled` and `showDecline` are `true`, `isAnalyticsAllowed()` stays `false` until `accept()` is called. `provideGtagAnalytics` strictly defers injecting `gtag.js` until consent is granted (zero pre-consent third-party requests), queues all 4 Google Consent Mode v2 defaults (`analytics_storage`, `ad_storage: 'denied'`, `ad_user_data: 'denied'`, `ad_personalization: 'denied'`), routes `script.src` through the `app#gtag` Trusted Types `TrustedScriptURL` policy, and eagerly flushes `consent update` before forwarding synchronous post-accept events (such as `accept_cookies`). `createFirebaseAnalyticsAdapter` mirrors the same 4-signal Consent Mode v2 defaults and supports eager consent synchronization via `getAnalyticsConsent`.
