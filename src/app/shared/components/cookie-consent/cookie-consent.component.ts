import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';

import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';

export type { CookieConsentDecision } from '@core/services/cookie-consent/cookie-consent.models';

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
            @if (resolvedLearnMorePath(); as path) {
              <a class="cookie-consent__link" [routerLink]="path | localizedRoute: languageService.language()">
                {{ languageService.translate('cookieConsent.learnMore') }}
              </a>
            }
          </p>

          <div class="cookie-consent__actions">
            @if (resolvedShowDecline()) {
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
  private readonly cookieConsentService = inject(CookieConsentService);

  protected readonly languageService = inject(LanguageService);

  readonly messageKey = input<string>('cookieConsent.message');
  readonly learnMorePath = input<string | null | undefined>(undefined);
  readonly showDecline = input<boolean | undefined>(undefined);

  readonly accepted = output();
  readonly declined = output();

  protected readonly resolvedLearnMorePath = computed(() =>
    this.learnMorePath() !== undefined ? (this.learnMorePath() ?? null) : this.cookieConsentService.learnMorePath
  );

  protected readonly resolvedShowDecline = computed(() =>
    this.showDecline() !== undefined ? Boolean(this.showDecline()) : this.cookieConsentService.showDecline
  );

  private readonly hydratedSignal = signal(false);

  readonly visible = computed(() => {
    if (!this.hydratedSignal() || !isPlatformBrowser(this.platformId)) {
      return false;
    }

    return !this.cookieConsentService.hasDecision();
  });

  constructor() {
    afterNextRender(() => {
      this.hydratedSignal.set(true);
    });
  }

  accept(): void {
    this.cookieConsentService.accept();
    this.accepted.emit();
  }

  decline(): void {
    this.cookieConsentService.decline();
    this.declined.emit();
  }
}
