# CookieConsentService AI Generation Prompt

Generate a brand-agnostic, SSR-safe Angular v22+ `@Service()` named `CookieConsentService` under `src/app/core/services/cookie-consent/` with:

1. `cookie-consent.models.ts`:
   - Export `COOKIE_CONSENT_DECISIONS = ['accepted', 'declined'] as const`, `CookieConsentDecision`, `CookieConsentConfig`, `COOKIE_CONSENT_CONFIG`, `provideCookieConsentConfig()`, and `isCookieConsentDecision()`.
2. `cookie-consent.service.ts`:
   - Inject `PLATFORM_ID`, `DestroyRef`, `WINDOW`, `PREFERENCE_STORAGE`, `APP_CORE_CONFIG`, `Injector` (for lazy `LoggerService` lookup to prevent circular DI with `LOG_SINK`), and optional `COOKIE_CONSENT_CONFIG`.
   - Expose readonly config properties `storageKey`, `enabled`, `showDecline`, `repromptDeclinedAfterDays`, `learnMorePath`, `position`, `useInverseColorMode`, readonly signals `decision`, `declinedAt`, `hasDecision`, `isDeclineExpired`, `shouldShowBanner` (`enabled && (decision() === null || isDeclineExpired())`), `isAnalyticsAllowed` (`true` when `!enabled`, when `!showDecline && decision() !== 'declined'`, or when `decision() === 'accepted'`), and methods `setDecision()`, `accept()`, `decline()`, `reset()`.
   - Persist via `PREFERENCE_STORAGE` (encoding declined timestamps as `declined:<epochMs>` while remaining backward-compatible with plain `declined`), synchronize across browser tabs via `window` `storage` events (cleaned up via `DestroyRef`), and log `accept_cookies` / `decline_cookies` via `LoggerService.trackEvent()`.
   - Never hardcode brand names or storage prefixes.
3. `cookie-consent.service.spec.ts`:
   - Cover all scenarios in `docs/starter/services/cookie-consent/test-spec.md` using Vitest and `TestBed`.
