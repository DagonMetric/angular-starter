import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export const COOKIE_CONSENT_DECISIONS = ['accepted', 'declined'] as const;

export type CookieConsentDecision = (typeof COOKIE_CONSENT_DECISIONS)[number];

export interface CookieConsentConfig {
  /** Override the storage key used to persist cookie consent. Defaults to `${siteConfig.storagePrefix}cookie-consent`. */
  readonly storageKey?: string;
  /** Override whether cookie consent is enabled. Defaults to `siteConfig.cookieConsent?.enabled ?? false`. */
  readonly enabled?: boolean;
  /** Override whether the Decline button is shown. Defaults to `siteConfig.cookieConsent?.showDecline ?? true`. */
  readonly showDecline?: boolean;
  /** Override the Privacy / Cookie Policy route path. Defaults to `siteConfig.cookieConsent?.learnMorePath ?? null`. */
  readonly learnMorePath?: string | null;
}

export const COOKIE_CONSENT_CONFIG = new InjectionToken<CookieConsentConfig>('COOKIE_CONSENT_CONFIG');

export function provideCookieConsentConfig(config: CookieConsentConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: COOKIE_CONSENT_CONFIG,
      useValue: config
    }
  ]);
}

export function isCookieConsentDecision(value: unknown): value is CookieConsentDecision {
  return value === 'accepted' || value === 'declined';
}
