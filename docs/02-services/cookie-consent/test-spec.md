# CookieConsentService Unit Test Specification

## Test File

`src/app/core/services/cookie-consent/cookie-consent.service.spec.ts`

## Test Matrix

| #   | Scenario                                         | Given                                                    | When                                                                        | Then                                                                                                                                        |
| --- | ------------------------------------------------ | -------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Disabled in `SITE_CONFIG`                        | `siteConfig.cookieConsent.enabled = false`               | Service initializes                                                         | `enabled` is `false`, `decision()` is `null`, `isAnalyticsAllowed()` is `true`                                                              |
| 2   | Enabled lifecycle (`accept`, `decline`, `reset`) | `siteConfig.cookieConsent.enabled = true`, empty storage | Service initializes, then `accept()`, `decline()`, and `reset()` are called | Analytics stays blocked until `accept()`, tracks `accept_cookies` / `decline_cookies`, blocks on `decline()`, and clears state on `reset()` |
| 3   | Config token overrides                           | `provideCookieConsentConfig(...)` provided               | Service initializes                                                         | `enabled`, `showDecline`, `learnMorePath`, and `storageKey` match overrides                                                                 |
