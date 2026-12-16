import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';

import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { LoggerService } from '@core/services/logger/logger.service';
import { PREFERENCE_STORAGE } from '@core/tokens/preference-storage.token';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

export type CookieConsentDecision = 'accepted' | 'declined';

@Component({
  selector: 'app-cookie-consent',
  imports: [MatButton, RouterLink, LocalizedRoutePipe],
  template: `
    @if (visible()) {
      <aside
        class="cookie-consent no-print"
        role="region"
        [attr.aria-label]="languageService.translate('cookieConsent.title')"
      >
        <div class="cookie-consent__content">
          <p class="cookie-consent__message">
            {{ languageService.translate(messageKey()) }}
            @if (learnMorePath(); as path) {
              <a class="cookie-consent__link" [routerLink]="path | localizedRoute: languageService.language()">
                {{ languageService.translate('cookieConsent.learnMore') }}
              </a>
            }
          </p>

          <div class="cookie-consent__actions">
            @if (showDecline()) {
              <button type="button" mat-stroked-button (click)="decline()">
                {{ languageService.translate('cookieConsent.decline') }}
              </button>
            }
            <button type="button" mat-flat-button (click)="accept()">
              {{ languageService.translate('cookieConsent.accept') }}
            </button>
          </div>
        </div>
      </aside>
    }
  `,
  styles: `
    @use 'mixins' as m;

    .cookie-consent {
      position: fixed;
      inset-block-end: var(--app-space-4);
      inset-inline: var(--app-space-4);
      z-index: var(--app-z-header);
      margin-inline: auto;
      max-width: 48rem;
      padding: var(--app-space-4);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--app-radius-md);
      background-color: var(--mat-sys-surface-container-high);
      color: var(--mat-sys-on-surface);
      box-shadow: var(--app-header-scrolled-shadow);
    }

    .cookie-consent__content {
      display: flex;
      flex-direction: column;
      gap: var(--app-space-3);

      @include m.respond-above(m.$breakpoint-tablet) {
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
      }
    }

    .cookie-consent__message {
      margin: 0;
      font-size: 0.875rem;
      color: var(--mat-sys-on-surface-variant);
    }

    .cookie-consent__link {
      margin-inline-start: var(--app-space-1);
      font-weight: 500;
    }

    .cookie-consent__actions {
      display: flex;
      flex-shrink: 0;
      gap: var(--app-space-2);
    }
  `
})
export class CookieConsentComponent {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly storage = inject(PREFERENCE_STORAGE);
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly logger = inject(LoggerService);

  protected readonly languageService = inject(LanguageService);

  readonly messageKey = input<string>('cookieConsent.message');
  readonly learnMorePath = input<string | null>(null);
  readonly showDecline = input<boolean>(true);
  readonly storageKeyOverride = input<string | null>(null);

  readonly accepted = output();
  readonly declined = output();

  readonly storageKey = computed(
    () => this.storageKeyOverride()?.trim() || `${this.siteConfig.storagePrefix}cookie-consent`
  );

  private readonly hydratedSignal = signal(false);
  private readonly dismissedSignal = signal(false);

  readonly visible = computed(() => {
    if (!this.hydratedSignal() || this.dismissedSignal() || !isPlatformBrowser(this.platformId)) {
      return false;
    }

    return this.readSavedDecision() === null;
  });

  constructor() {
    afterNextRender(() => {
      this.hydratedSignal.set(true);
    });
  }

  accept(): void {
    this.saveDecision('accepted');
    this.dismissedSignal.set(true);
    this.logger.trackEvent({ name: 'accept_cookies' });
    this.accepted.emit();
  }

  decline(): void {
    this.saveDecision('declined');
    this.dismissedSignal.set(true);
    this.logger.trackEvent({ name: 'decline_cookies' });
    this.declined.emit();
  }

  private readSavedDecision(): CookieConsentDecision | null {
    try {
      const value = this.storage.getItem(this.storageKey());
      return value === 'accepted' || value === 'declined' ? value : null;
    } catch {
      return null;
    }
  }

  private saveDecision(decision: CookieConsentDecision): void {
    try {
      this.storage.setItem(this.storageKey(), decision);
    } catch {
      // Ignore storage write errors in restricted contexts
    }
  }
}
