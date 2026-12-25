import { Component, computed, inject } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatDialogClose, MatDialogContent, MatDialogTitle } from '@angular/material/dialog';
import { MatDivider } from '@angular/material/divider';
import { MatFormField } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSlider, MatSliderThumb } from '@angular/material/slider';
import { RouterLink } from '@angular/router';

import { COLOR_MODES, type ColorMode } from '@core/services/color-mode/color-mode.models';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import type { CookieConsentDecision } from '@core/services/cookie-consent/cookie-consent.models';
import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { TEXT_SIZES, type TextSize } from '@core/services/text-size/text-size.models';
import { TextSizeService } from '@core/services/text-size/text-size.service';

const COLOR_MODE_ICONS: Record<ColorMode, string> = {
  light: 'light_mode',
  dark: 'dark_mode',
  system: 'contrast'
};

const TEXT_SIZE_ICONS: Record<TextSize, string> = {
  small: 'text_decrease',
  default: 'text_fields',
  large: 'text_increase'
};

@Component({
  selector: 'app-settings-dialog',
  imports: [
    MatDialogTitle,
    MatDialogContent,
    MatDialogClose,
    MatIconButton,
    MatDivider,
    MatFormField,
    MatIcon,
    MatSelect,
    MatOption,
    MatSlider,
    MatSliderThumb,
    RouterLink,
    LocalizedRoutePipe
  ],
  template: `
    <div class="settings-dialog__header">
      <h2 mat-dialog-title class="settings-dialog__title">
        {{ title() }}
      </h2>
      <button
        type="button"
        mat-icon-button
        mat-dialog-close
        [aria-label]="languageService.translate('appearance.settings.close')"
      >
        <mat-icon aria-hidden="true">close</mat-icon>
      </button>
    </div>

    <mat-divider />

    <mat-dialog-content class="settings-dialog__body">
      <section class="settings-dialog__section" aria-labelledby="settings-appearance-language-heading">
        <h3 id="settings-appearance-language-heading" class="settings-dialog__section-title">
          {{ languageService.translate('appearance.settings.title') }}
        </h3>

        <div class="settings-dialog__group">
          <h4 id="settings-dialog-color-mode-heading" class="settings-dialog__heading">
            <mat-icon aria-hidden="true">palette</mat-icon>
            <span>{{ languageService.translate('appearance.colorMode.label') }}</span>
          </h4>
          <p id="settings-dialog-color-mode-desc" class="settings-dialog__description">
            {{ languageService.translate('appearance.colorMode.description') }}
          </p>

          <div
            class="settings-dialog__button-group"
            role="group"
            aria-labelledby="settings-dialog-color-mode-heading"
            aria-describedby="settings-dialog-color-mode-desc"
          >
            @for (mode of colorModes; track mode) {
              <button
                type="button"
                class="settings-dialog__toggle-btn"
                [class.settings-dialog__toggle-btn--selected]="colorModeService.mode() === mode"
                [attr.aria-pressed]="colorModeService.mode() === mode"
                (click)="selectColorMode(mode)"
              >
                @if (colorModeService.mode() === mode) {
                  <mat-icon class="settings-dialog__check-icon" aria-hidden="true">check</mat-icon>
                }
                <mat-icon class="settings-dialog__option-icon" aria-hidden="true">{{ colorModeIcons[mode] }}</mat-icon>
                <span>{{ languageService.translate('appearance.colorMode.' + mode) }}</span>
              </button>
            }
          </div>
        </div>

        <div class="settings-dialog__group">
          <h4 id="settings-dialog-text-size-heading" class="settings-dialog__heading">
            <mat-icon aria-hidden="true">format_size</mat-icon>
            <span>{{ languageService.translate('appearance.textSize.label') }}</span>
          </h4>
          <p id="settings-dialog-text-size-desc" class="settings-dialog__description">
            {{ languageService.translate('appearance.textSize.description') }}
          </p>

          <div class="settings-dialog__slider-block">
            <mat-slider class="settings-dialog__slider" [min]="0" [max]="textSizes.length - 1" [step]="1" showTickMarks>
              <input
                matSliderThumb
                [value]="textSizeIndex()"
                [attr.aria-label]="languageService.translate('appearance.textSize.label')"
                [attr.aria-valuetext]="currentTextSizeLabel()"
                aria-describedby="settings-dialog-text-size-desc"
                (valueChange)="onTextSizeSliderChange($event)"
              />
            </mat-slider>

            <div class="settings-dialog__slider-icons">
              @for (size of textSizes; track size) {
                <button
                  type="button"
                  class="settings-dialog__slider-stop"
                  [class.settings-dialog__slider-stop--active]="textSizeService.textSize() === size"
                  [attr.aria-pressed]="textSizeService.textSize() === size"
                  (click)="selectTextSize(size)"
                >
                  <mat-icon aria-hidden="true">{{ textSizeIcons[size] }}</mat-icon>
                  <span>{{ languageService.translate('appearance.textSize.' + size) }}</span>
                </button>
              }
            </div>
          </div>
        </div>

        @if (languageService.isMultiLanguage) {
          <div class="settings-dialog__group">
            <h4 id="settings-dialog-language-heading" class="settings-dialog__heading">
              <mat-icon aria-hidden="true">language</mat-icon>
              <span>{{ languageService.translate('appearance.language') }}</span>
            </h4>
            <p id="settings-dialog-language-desc" class="settings-dialog__description">
              {{ languageService.translate('appearance.language.description') }}
            </p>

            @if (useLanguageSelect) {
              <mat-form-field class="settings-dialog__select-field" appearance="outline" subscriptSizing="dynamic">
                <mat-select
                  [value]="languageService.language()"
                  [attr.aria-labelledby]="'settings-dialog-language-heading'"
                  [attr.aria-describedby]="'settings-dialog-language-desc'"
                  (selectionChange)="selectLanguage($event.value)"
                >
                  @for (lang of languageService.supportedLanguages; track lang.code) {
                    <mat-option [value]="lang.code">{{ lang.nativeLabel }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            } @else {
              <div
                class="settings-dialog__button-group"
                role="group"
                aria-labelledby="settings-dialog-language-heading"
                aria-describedby="settings-dialog-language-desc"
              >
                @for (lang of languageService.supportedLanguages; track lang.code) {
                  <button
                    type="button"
                    class="settings-dialog__toggle-btn"
                    [class.settings-dialog__toggle-btn--selected]="languageService.language() === lang.code"
                    [attr.aria-pressed]="languageService.language() === lang.code"
                    (click)="selectLanguage(lang.code)"
                  >
                    @if (languageService.language() === lang.code) {
                      <mat-icon class="settings-dialog__check-icon" aria-hidden="true">check</mat-icon>
                    }
                    <span>{{ lang.nativeLabel }}</span>
                  </button>
                }
              </div>
            }
          </div>
        }
      </section>

      @if (cookieConsentService.enabled) {
        <mat-divider />

        <section class="settings-dialog__section" aria-labelledby="settings-privacy-cookies-heading">
          <h3 id="settings-privacy-cookies-heading" class="settings-dialog__section-title">
            {{ languageService.translate('cookieConsent.title') }}
          </h3>

          <div class="settings-dialog__group">
            <h4 id="settings-dialog-cookie-consent-heading" class="settings-dialog__heading">
              <mat-icon aria-hidden="true">cookie</mat-icon>
              <span>{{ languageService.translate('cookieConsent.analytics.label') }}</span>
            </h4>
            <p id="settings-dialog-cookie-consent-desc" class="settings-dialog__description">
              {{ languageService.translate('cookieConsent.analytics.description') }}
              @if (learnMoreRoutePath; as routePath) {
                <a
                  class="settings-dialog__link"
                  mat-dialog-close
                  [routerLink]="routePath | localizedRoute: languageService.language()"
                  [fragment]="learnMoreFragment"
                >
                  {{ languageService.translate('cookieConsent.learnMore') }}
                </a>
              }
            </p>

            <div
              class="settings-dialog__button-group"
              role="group"
              aria-labelledby="settings-dialog-cookie-consent-heading"
              aria-describedby="settings-dialog-cookie-consent-desc"
            >
              <button
                type="button"
                class="settings-dialog__toggle-btn"
                [class.settings-dialog__toggle-btn--selected]="cookieConsentService.decision() === 'accepted'"
                [attr.aria-pressed]="cookieConsentService.decision() === 'accepted'"
                (click)="selectCookieConsent('accepted')"
              >
                @if (cookieConsentService.decision() === 'accepted') {
                  <mat-icon class="settings-dialog__check-icon" aria-hidden="true">check</mat-icon>
                }
                <span>{{ languageService.translate('cookieConsent.accept') }}</span>
              </button>

              @if (cookieConsentService.showDecline) {
                <button
                  type="button"
                  class="settings-dialog__toggle-btn"
                  [class.settings-dialog__toggle-btn--selected]="cookieConsentService.decision() === 'declined'"
                  [attr.aria-pressed]="cookieConsentService.decision() === 'declined'"
                  (click)="selectCookieConsent('declined')"
                >
                  @if (cookieConsentService.decision() === 'declined') {
                    <mat-icon class="settings-dialog__check-icon" aria-hidden="true">check</mat-icon>
                  }
                  <span>{{ languageService.translate('cookieConsent.decline') }}</span>
                </button>
              }
            </div>
          </div>
        </section>
      }
    </mat-dialog-content>
  `,
  styles: `
    .settings-dialog__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--app-space-2);
      padding: var(--app-space-3) var(--app-dialog-content-padding);
    }

    .settings-dialog__title {
      margin: 0;
      padding: 0;
      font-size: 1.125rem;
      font-weight: 600;
    }

    .settings-dialog__body {
      display: flex;
      flex-direction: column;
      gap: var(--app-dialog-section-gap);
      padding: var(--app-dialog-content-padding);
    }

    .settings-dialog__section {
      display: flex;
      flex-direction: column;
      gap: var(--app-dialog-group-gap);
    }

    .settings-dialog__section-title {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
      color: var(--mat-sys-primary);
    }

    .settings-dialog__group {
      display: flex;
      flex-direction: column;
      gap: var(--app-dialog-field-gap);
      min-width: 0;
    }

    .settings-dialog__heading {
      display: flex;
      align-items: center;
      gap: var(--app-space-2);
      margin: 0;
      font-size: 0.9375rem;
      font-weight: 600;
      color: var(--mat-sys-on-surface);
    }

    .settings-dialog__description {
      margin: 0;
      font-size: 0.8125rem;
      line-height: 1.45;
      color: var(--mat-sys-on-surface-variant);
    }

    .settings-dialog__link {
      margin-inline-start: var(--app-space-1);
      font-weight: 500;
    }

    .settings-dialog__button-group {
      display: flex;
      flex-wrap: wrap;
      gap: var(--app-space-2);
      padding-top: var(--app-space-1);
    }

    .settings-dialog__toggle-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--app-space-2);
      flex: 1 1 auto;
      min-height: 2.5rem;
      padding: var(--app-space-2) var(--app-space-3);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--app-radius-pill);
      background: transparent;
      color: var(--mat-sys-on-surface);
      font: inherit;
      font-size: 0.875rem;
      font-weight: 500;
      white-space: nowrap;
      cursor: pointer;
      transition:
        background-color var(--app-transition-fast),
        border-color var(--app-transition-fast),
        color var(--app-transition-fast);

      &:hover {
        background-color: var(--mat-sys-surface-container-highest);
      }

      &--selected {
        border-color: var(--mat-sys-primary);
        background-color: var(--mat-sys-secondary-container);
        color: var(--mat-sys-on-secondary-container);
        font-weight: 600;

        &:hover {
          background-color: var(--mat-sys-secondary-container);
        }
      }
    }

    .settings-dialog__check-icon,
    .settings-dialog__option-icon {
      font-size: 1.125rem;
      width: 1.125rem;
      height: 1.125rem;
    }

    .settings-dialog__select-field {
      width: 100%;
      padding-top: var(--app-space-1);
    }

    .settings-dialog__slider-block {
      display: flex;
      flex-direction: column;
      gap: var(--app-space-1);
      padding-top: var(--app-space-1);
      min-width: 0;
    }

    .settings-dialog__slider {
      width: calc(100% - 16px);
      min-width: 0;
    }

    .settings-dialog__slider-icons {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: var(--app-space-2);
    }

    .settings-dialog__slider-stop {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      gap: var(--app-space-1);
      padding: var(--app-space-1) var(--app-space-2);
      border: none;
      border-radius: var(--app-radius-sm);
      background: transparent;
      color: var(--mat-sys-on-surface-variant);
      font: inherit;
      font-size: 0.75rem;
      cursor: pointer;
      transition:
        color var(--app-transition-fast),
        background-color var(--app-transition-fast);

      &:hover {
        background-color: var(--mat-sys-surface-container-highest);
        color: var(--mat-sys-on-surface);
      }

      &--active {
        color: var(--mat-sys-primary);
        font-weight: 600;
      }
    }
  `
})
export class SettingsDialogComponent {
  protected readonly colorModeService = inject(ColorModeService);
  protected readonly textSizeService = inject(TextSizeService);
  protected readonly languageService = inject(LanguageService);
  protected readonly cookieConsentService = inject(CookieConsentService);

  protected readonly colorModes = COLOR_MODES;
  protected readonly colorModeIcons = COLOR_MODE_ICONS;
  protected readonly textSizes = TEXT_SIZES;
  protected readonly textSizeIcons = TEXT_SIZE_ICONS;
  protected readonly useLanguageSelect = this.languageService.supportedLanguages.length > 2;

  protected readonly title = computed(() => this.languageService.translate('settings.title'));

  protected readonly learnMoreRoutePath: string | null = (() => {
    const raw = this.cookieConsentService.learnMorePath?.trim();
    if (!raw) {
      return null;
    }
    const hashIndex = raw.indexOf('#');
    const pathPart = (hashIndex === -1 ? raw : raw.slice(0, hashIndex)).trim();
    return pathPart || '/';
  })();

  protected readonly learnMoreFragment: string | undefined = (() => {
    const raw = this.cookieConsentService.learnMorePath?.trim();
    if (!raw) {
      return undefined;
    }
    const hashIndex = raw.indexOf('#');
    if (hashIndex === -1) {
      return undefined;
    }
    const fragment = raw.slice(hashIndex + 1).trim();
    return fragment || undefined;
  })();

  protected readonly textSizeIndex = computed(() => {
    const index = TEXT_SIZES.indexOf(this.textSizeService.textSize());
    return index >= 0 ? index : 1;
  });

  protected readonly currentTextSizeLabel = computed(() =>
    this.languageService.translate(`appearance.textSize.${this.textSizeService.textSize()}`)
  );

  protected selectColorMode(mode: ColorMode): void {
    this.colorModeService.setMode(mode);
  }

  protected selectTextSize(size: TextSize): void {
    this.textSizeService.setTextSize(size);
  }

  protected onTextSizeSliderChange(value: number): void {
    const size = TEXT_SIZES.at(value);
    if (size) {
      this.textSizeService.setTextSize(size);
    }
  }

  protected selectLanguage(code: string): void {
    this.languageService.setLanguage(code);
  }

  protected selectCookieConsent(decision: CookieConsentDecision): void {
    this.cookieConsentService.setDecision(decision);
  }
}
