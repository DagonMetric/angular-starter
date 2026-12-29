import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injector, PLATFORM_ID, Service, computed, inject, signal } from '@angular/core';

import { LoggerService } from '@core/services/logger/logger.service';
import { WINDOW } from '@core/tokens/browser-tokens';
import { PREFERENCE_STORAGE } from '@core/tokens/preference-storage.token';
import { type CookieConsentPosition, SITE_CONFIG } from '@core/tokens/site-config.token';

import { COOKIE_CONSENT_CONFIG, type CookieConsentDecision, isCookieConsentDecision } from './cookie-consent.models';

@Service()
export class CookieConsentService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly windowRef = inject(WINDOW);
  private readonly storage = inject(PREFERENCE_STORAGE);
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly injector = inject(Injector);
  private readonly config = inject(COOKIE_CONSENT_CONFIG, { optional: true });

  readonly storageKey = this.config?.storageKey?.trim() || `${this.siteConfig.storagePrefix}cookie-consent`;
  readonly enabled = this.config?.enabled ?? this.siteConfig.cookieConsent?.enabled ?? false;
  readonly showDecline = this.config?.showDecline ?? this.siteConfig.cookieConsent?.showDecline ?? true;
  readonly learnMorePath = this.config?.learnMorePath ?? this.siteConfig.cookieConsent?.learnMorePath ?? null;
  readonly position: CookieConsentPosition =
    this.config?.position ?? this.siteConfig.cookieConsent?.position ?? 'right';
  readonly useInverseColorMode =
    this.config?.useInverseColorMode ?? this.siteConfig.cookieConsent?.useInverseColorMode ?? true;

  private readonly decisionSignal = signal<CookieConsentDecision | null>(this.readStoredDecision());

  readonly decision = this.decisionSignal.asReadonly();
  readonly hasDecision = computed(() => this.decisionSignal() !== null);
  readonly shouldShowBanner = computed(() => {
    if (!this.enabled) {
      return false;
    }

    if (!this.showDecline) {
      return this.decisionSignal() !== 'accepted';
    }

    return this.decisionSignal() === null;
  });
  readonly isAnalyticsAllowed = computed(() => {
    if (!this.enabled) {
      return true;
    }

    if (!this.showDecline) {
      return this.decisionSignal() !== 'declined';
    }

    return this.decisionSignal() === 'accepted';
  });

  constructor() {
    if (isPlatformBrowser(this.platformId) && this.windowRef) {
      const onStorage = (event: StorageEvent): void => {
        if (event.key !== this.storageKey) {
          return;
        }
        this.decisionSignal.set(isCookieConsentDecision(event.newValue) ? event.newValue : null);
      };

      this.windowRef.addEventListener('storage', onStorage);
      this.destroyRef.onDestroy(() => {
        this.windowRef?.removeEventListener('storage', onStorage);
      });
    }
  }

  setDecision(decision: CookieConsentDecision): void {
    const previous = this.decisionSignal();
    this.saveDecision(decision);
    this.decisionSignal.set(decision);

    if (previous !== decision) {
      this.injector.get(LoggerService, null)?.trackEvent({
        name: decision === 'accepted' ? 'accept_cookies' : 'decline_cookies'
      });
    }
  }

  accept(): void {
    this.setDecision('accepted');
  }

  decline(): void {
    this.setDecision('declined');
  }

  reset(): void {
    this.clearDecision();
    this.decisionSignal.set(null);
  }

  private readStoredDecision(): CookieConsentDecision | null {
    try {
      const value = this.storage.getItem(this.storageKey);
      return isCookieConsentDecision(value) ? value : null;
    } catch {
      return null;
    }
  }

  private saveDecision(decision: CookieConsentDecision): void {
    try {
      this.storage.setItem(this.storageKey, decision);
    } catch {
      // Ignore storage write errors in restricted contexts
    }
  }

  private clearDecision(): void {
    try {
      this.storage.removeItem(this.storageKey);
    } catch {
      // Ignore storage removal errors in restricted contexts
    }
  }
}
