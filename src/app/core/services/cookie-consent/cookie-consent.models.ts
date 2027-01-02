import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

import type { CookieConsentPosition } from '@core/tokens/app-core-config.token';

export const COOKIE_CONSENT_DECISIONS = ['accepted', 'declined'] as const;

export type CookieConsentDecision = (typeof COOKIE_CONSENT_DECISIONS)[number];

export interface CookieConsentConfig {
  /** Override the storage key used to persist cookie consent. Defaults to `${appCoreConfig.storagePrefix}cookie-consent`. */
  readonly storageKey?: string;
  /** Override whether cookie consent is enabled. Defaults to `appCoreConfig.cookieConsent?.enabled ?? false`. */
  readonly enabled?: boolean;
  /** Override whether the Decline button is shown. Defaults to `appCoreConfig.cookieConsent?.showDecline ?? true`. */
  readonly showDecline?: boolean;
  /** Override how many days after a decline before re-prompting with Accept/Decline (`null` disables re-prompting). Defaults to `appCoreConfig.cookieConsent?.repromptDeclinedAfterDays ?? null`. */
  readonly repromptDeclinedAfterDays?: number | null;
  /** Override the Privacy / Cookie Policy route path. Defaults to `appCoreConfig.cookieConsent?.learnMorePath ?? null`. */
  readonly learnMorePath?: string | null;
  /** Override the horizontal position of the banner (`left` | `center` | `right`). Defaults to `appCoreConfig.cookieConsent?.position ?? 'right'`. */
  readonly position?: CookieConsentPosition;
  /** Override whether the banner uses inverse color mode tokens. Defaults to `appCoreConfig.cookieConsent?.useInverseColorMode ?? true`. */
  readonly useInverseColorMode?: boolean;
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
