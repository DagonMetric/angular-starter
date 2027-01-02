import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injector, PLATFORM_ID, Service, computed, inject, signal } from '@angular/core';

import { LoggerService } from '@core/services/logger/logger.service';
import { WINDOW } from '@core/tokens/browser-tokens';
import { PREFERENCE_STORAGE } from '@core/tokens/preference-storage.token';
import { APP_CORE_CONFIG, type CookieConsentPosition } from '@core/tokens/app-core-config.token';

import { COOKIE_CONSENT_CONFIG, type CookieConsentDecision } from './cookie-consent.models';

const MS_PER_DAY = 86_400_000;
const DECLINED_STORAGE_PREFIX = 'declined:';

interface StoredCookieConsentState {
  readonly decision: CookieConsentDecision | null;
  readonly declinedAt: number | null;
}

function normalizeRepromptDays(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null;
  }

  return Math.floor(value);
}

function parseStoredConsent(raw: string | null): StoredCookieConsentState {
  if (raw === 'accepted') {
    return { decision: 'accepted', declinedAt: null };
  }

  if (raw === 'declined') {
    return { decision: 'declined', declinedAt: null };
  }

  if (raw?.startsWith(DECLINED_STORAGE_PREFIX)) {
    const parsedTs = Number(raw.slice(DECLINED_STORAGE_PREFIX.length));
    return {
      decision: 'declined',
      declinedAt: Number.isFinite(parsedTs) && parsedTs > 0 ? parsedTs : null
    };
  }

  return { decision: null, declinedAt: null };
}

function serializeStoredConsent(decision: CookieConsentDecision, declinedAt: number | null): string {
  if (decision === 'declined' && declinedAt !== null && Number.isFinite(declinedAt) && declinedAt > 0) {
    return `${DECLINED_STORAGE_PREFIX}${String(Math.floor(declinedAt))}`;
  }

  return decision;
}

@Service()
export class CookieConsentService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly windowRef = inject(WINDOW);
  private readonly storage = inject(PREFERENCE_STORAGE);
  private readonly appCoreConfig = inject(APP_CORE_CONFIG);
  private readonly injector = inject(Injector);
  private readonly config = inject(COOKIE_CONSENT_CONFIG, { optional: true });

  readonly storageKey = this.config?.storageKey?.trim() || `${this.appCoreConfig.storagePrefix}cookie-consent`;
  readonly enabled = this.config?.enabled ?? this.appCoreConfig.cookieConsent?.enabled ?? false;
  readonly showDecline = this.config?.showDecline ?? this.appCoreConfig.cookieConsent?.showDecline ?? true;
  readonly repromptDeclinedAfterDays = normalizeRepromptDays(
    this.config?.repromptDeclinedAfterDays !== undefined
      ? this.config.repromptDeclinedAfterDays
      : this.appCoreConfig.cookieConsent?.repromptDeclinedAfterDays
  );
  readonly learnMorePath = this.config?.learnMorePath ?? this.appCoreConfig.cookieConsent?.learnMorePath ?? null;
  readonly position: CookieConsentPosition =
    this.config?.position ?? this.appCoreConfig.cookieConsent?.position ?? 'right';
  readonly useInverseColorMode =
    this.config?.useInverseColorMode ?? this.appCoreConfig.cookieConsent?.useInverseColorMode ?? true;

  private readonly initialState = this.readStoredState();
  private readonly decisionSignal = signal<CookieConsentDecision | null>(this.initialState.decision);
  private readonly declinedAtSignal = signal<number | null>(this.initialState.declinedAt);

  readonly decision = this.decisionSignal.asReadonly();
  readonly declinedAt = this.declinedAtSignal.asReadonly();
  readonly hasDecision = computed(() => this.decisionSignal() !== null);
  readonly isDeclineExpired = computed(() => {
    if (this.decisionSignal() !== 'declined' || this.repromptDeclinedAfterDays === null) {
      return false;
    }

    const declinedAt = this.declinedAtSignal();
    if (declinedAt === null) {
      return false;
    }

    return Date.now() - declinedAt >= this.repromptDeclinedAfterDays * MS_PER_DAY;
  });
  readonly shouldShowBanner = computed(() => {
    if (!this.enabled) {
      return false;
    }

    if (this.decisionSignal() === null) {
      return true;
    }

    return this.isDeclineExpired();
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
        const nextState = parseStoredConsent(event.newValue);
        this.decisionSignal.set(nextState.decision);
        this.declinedAtSignal.set(nextState.declinedAt);
      };

      this.windowRef.addEventListener('storage', onStorage);
      this.destroyRef.onDestroy(() => {
        this.windowRef?.removeEventListener('storage', onStorage);
      });
    }
  }

  setDecision(decision: CookieConsentDecision): void {
    const previous = this.decisionSignal();
    const declinedAt = decision === 'declined' ? Date.now() : null;
    this.saveState(decision, declinedAt);
    this.decisionSignal.set(decision);
    this.declinedAtSignal.set(declinedAt);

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
    this.declinedAtSignal.set(null);
  }

  private readStoredState(): StoredCookieConsentState {
    try {
      return parseStoredConsent(this.storage.getItem(this.storageKey));
    } catch {
      return { decision: null, declinedAt: null };
    }
  }

  private saveState(decision: CookieConsentDecision, declinedAt: number | null): void {
    try {
      this.storage.setItem(this.storageKey, serializeStoredConsent(decision, declinedAt));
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
