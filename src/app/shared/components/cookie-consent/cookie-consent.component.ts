import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import type { CookieConsentPosition } from '@core/tokens/site-config.token';

export type { CookieConsentDecision } from '@core/services/cookie-consent/cookie-consent.models';

@Component({
  selector: 'app-cookie-consent',
  imports: [MatButton, MatIcon, RouterLink, LocalizedRoutePipe],
  template: `
    @if (visible()) {
      <section
        class="cookie-consent no-print"
        [class.cookie-consent--inverse]="resolvedUseInverseColorMode()"
        [class.cookie-consent--left]="resolvedPosition() === 'left'"
        [class.cookie-consent--center]="resolvedPosition() === 'center'"
        [class.cookie-consent--right]="resolvedPosition() === 'right'"
        [attr.aria-label]="languageService.translate('cookieConsent.title')"
      >
        <div class="cookie-consent__content">
          <div class="cookie-consent__body">
            <mat-icon class="cookie-consent__icon" aria-hidden="true">cookie</mat-icon>
            <p class="cookie-consent__message">
              {{ languageService.translate(messageKey()) }}
              @if (isLearnMoreExternal() && resolvedLearnMoreExternalUrl(); as externalUrl) {
                <a
                  class="cookie-consent__link cookie-consent__link--external"
                  [href]="externalUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>{{ languageService.translate('cookieConsent.learnMore') }}</span>
                  <mat-icon class="cookie-consent__external-icon" aria-hidden="true">open_in_new</mat-icon>
                  <span class="visually-hidden">&#32;({{ languageService.translate('common.opensInNewTab') }})</span>
                </a>
              } @else if (resolvedLearnMoreRoutePath(); as routePath) {
                <a
                  class="cookie-consent__link"
                  [routerLink]="routePath | localizedRoute: languageService.language()"
                  [fragment]="resolvedLearnMoreFragment()"
                >
                  {{ languageService.translate('cookieConsent.learnMore') }}
                </a>
              }
            </p>
          </div>

          <div class="cookie-consent__actions">
            @if (resolvedShowDecline()) {
              <button type="button" mat-stroked-button class="cookie-consent__decline-btn" (click)="decline()">
                {{ languageService.translate('cookieConsent.decline') }}
              </button>
            }
            <button type="button" mat-flat-button class="cookie-consent__accept-btn" (click)="accept()">
              {{ languageService.translate(showAcceptLabel() ? 'cookieConsent.accept' : 'cookieConsent.ok') }}
            </button>
          </div>
        </div>
      </section>
    }
  `,
  styles: `
    @use 'mixins' as m;

    .cookie-consent {
      position: fixed;
      inset-block-end: 3rem;
      inset-inline: var(--app-space-4);
      z-index: var(--app-z-header);
      max-height: calc(100dvh - 3.5rem);
      overflow-y: auto;
      padding: var(--app-space-4);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--app-radius-md);
      background-color: var(--mat-sys-surface-container-high);
      color: var(--mat-sys-on-surface);
      box-shadow: var(--app-header-scrolled-shadow);
      animation: cookie-consent-fade-in var(--app-transition-normal) both;

      &--inverse {
        border-color: color-mix(in srgb, var(--mat-sys-inverse-on-surface) 16%, transparent);
        background-color: var(--mat-sys-inverse-surface);
        color: var(--mat-sys-inverse-on-surface);

        :focus-visible {
          outline-color: var(--mat-sys-inverse-primary);
        }
      }

      &--center {
        margin-inline: auto;
        max-width: 46rem;
      }

      &--left {
        @include m.respond-above(m.$breakpoint-tablet) {
          inset-inline-start: var(--app-space-5);
          inset-inline-end: auto;
          max-width: 26rem;
        }
      }

      &--right {
        @include m.respond-above(m.$breakpoint-tablet) {
          inset-inline-start: auto;
          inset-inline-end: var(--app-space-5);
          max-width: 26rem;
        }
      }
    }

    .cookie-consent__content {
      display: flex;
      flex-direction: column;
      gap: var(--app-space-3);

      .cookie-consent--center & {
        @include m.respond-above(m.$breakpoint-tablet) {
          flex-direction: row;
          align-items: center;
          justify-content: space-between;
        }
      }
    }

    .cookie-consent__body {
      display: flex;
      align-items: flex-start;
      gap: var(--app-space-3);
    }

    .cookie-consent__icon {
      flex-shrink: 0;
      width: 32px;
      height: 32px;
      font-size: 32px;
      line-height: 32px;
      margin-top: 2px;
      color: var(--mat-sys-primary);

      .cookie-consent--inverse & {
        color: var(--mat-sys-inverse-primary);
      }
    }

    .cookie-consent__message {
      margin: 0;
      font-size: 0.875rem;
      line-height: 1.5;
      color: var(--mat-sys-on-surface-variant);

      .cookie-consent--inverse & {
        color: var(--mat-sys-inverse-on-surface);
      }
    }

    .cookie-consent__link {
      margin-inline-start: var(--app-space-1);
      color: var(--mat-sys-primary);
      font-weight: 500;
      text-decoration: underline;

      &--external {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
      }

      .cookie-consent--inverse & {
        color: var(--mat-sys-inverse-primary);
      }
    }

    .cookie-consent__external-icon {
      font-size: 0.875rem;
      width: 0.875rem;
      height: 0.875rem;
      line-height: 0.875rem;
    }

    .cookie-consent__actions {
      display: flex;
      flex-shrink: 0;
      justify-content: flex-end;
      gap: var(--app-space-2);
    }

    .cookie-consent--inverse .cookie-consent__accept-btn {
      --mat-button-filled-container-color: var(--mat-sys-inverse-primary);
      --mat-button-filled-label-text-color: var(--mat-sys-inverse-surface);
    }

    .cookie-consent--inverse .cookie-consent__decline-btn {
      --mat-button-outlined-label-text-color: var(--mat-sys-inverse-on-surface);
      --mat-button-outlined-outline-color: color-mix(in srgb, var(--mat-sys-inverse-on-surface) 60%, transparent);
    }

    @keyframes cookie-consent-fade-in {
      from {
        opacity: 0;
      }

      to {
        opacity: 1;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .cookie-consent {
        animation: none;
      }
    }

    @media (forced-colors: active) {
      .cookie-consent {
        border: 2px solid CanvasText;
      }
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
  readonly position = input<CookieConsentPosition | undefined>(undefined);
  readonly useInverseColorMode = input<boolean | undefined>(undefined);

  readonly accepted = output();
  readonly declined = output();

  protected readonly resolvedLearnMorePath = computed(() =>
    this.learnMorePath() !== undefined ? (this.learnMorePath() ?? null) : this.cookieConsentService.learnMorePath
  );

  protected readonly isLearnMoreExternal = computed(() => {
    const raw = this.resolvedLearnMorePath()?.trim();
    return Boolean(raw && /^https?:\/\//i.test(raw));
  });

  protected readonly resolvedLearnMoreExternalUrl = computed<string | null>(() => {
    const raw = this.resolvedLearnMorePath()?.trim();
    if (!raw || !this.isLearnMoreExternal()) {
      return null;
    }
    if (!raw.includes('{lang}')) {
      return raw;
    }
    return raw.replaceAll('{lang}', encodeURIComponent(this.languageService.language()));
  });

  protected readonly resolvedLearnMoreRoutePath = computed(() => {
    const raw = this.resolvedLearnMorePath()?.trim();
    if (!raw || this.isLearnMoreExternal()) {
      return null;
    }
    const hashIndex = raw.indexOf('#');
    const pathPart = (hashIndex === -1 ? raw : raw.slice(0, hashIndex)).trim();
    return pathPart || '/';
  });

  protected readonly resolvedLearnMoreFragment = computed(() => {
    const raw = this.resolvedLearnMorePath()?.trim();
    if (!raw || this.isLearnMoreExternal()) {
      return undefined;
    }
    const hashIndex = raw.indexOf('#');
    if (hashIndex === -1) {
      return undefined;
    }
    const fragment = raw.slice(hashIndex + 1).trim();
    return fragment || undefined;
  });

  protected readonly resolvedShowDecline = computed(() =>
    this.showDecline() !== undefined ? Boolean(this.showDecline()) : this.cookieConsentService.showDecline
  );

  protected readonly showAcceptLabel = computed(
    () => this.resolvedShowDecline() || this.cookieConsentService.decision() === 'declined'
  );

  protected readonly resolvedPosition = computed<CookieConsentPosition>(
    () => this.position() ?? this.cookieConsentService.position
  );

  protected readonly resolvedUseInverseColorMode = computed(() =>
    this.useInverseColorMode() !== undefined
      ? Boolean(this.useInverseColorMode())
      : this.cookieConsentService.useInverseColorMode
  );

  private readonly hydratedSignal = signal(false);

  readonly visible = computed(() => {
    if (!this.hydratedSignal() || !isPlatformBrowser(this.platformId)) {
      return false;
    }

    if (!this.resolvedShowDecline()) {
      return this.cookieConsentService.decision() !== 'accepted';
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
