import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle
} from '@angular/material/dialog';
import { MatDivider } from '@angular/material/divider';
import { MatIcon } from '@angular/material/icon';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { MatSlider, MatSliderThumb } from '@angular/material/slider';
import { RouterLink } from '@angular/router';

import { COLOR_MODES, type ColorMode } from '@core/services/color-mode/color-mode.models';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { TEXT_SIZES, type TextSize } from '@core/services/text-size/text-size.models';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import { WINDOW } from '@core/tokens/browser-tokens';
import { LanguageSwitcherComponent } from '@shared/components/language-switcher/language-switcher.component';

import {
  SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS,
  type SettingsDialogData,
  type SettingsDialogSection
} from './settings-dialog.models';

export {
  SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS,
  SETTINGS_DIALOG_QUERY_PARAM,
  SETTINGS_DIALOG_QUERY_VALUE,
  SETTINGS_DIALOG_SECTIONS,
  SETTINGS_DIALOG_SECTION_QUERY_PARAM,
  type SettingsDialogData,
  type SettingsDialogSection,
  isSettingsDialogSection
} from './settings-dialog.models';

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

let nextSettingsDialogInstanceId = 0;

@Component({
  selector: 'app-settings-dialog',
  imports: [
    MatDialogTitle,
    MatDialogContent,
    MatDialogClose,
    MatIconButton,
    MatDivider,
    MatIcon,
    MatSlideToggle,
    MatSlider,
    MatSliderThumb,
    RouterLink,
    LocalizedRoutePipe,
    LanguageSwitcherComponent
  ],
  template: `
    <div class="settings-dialog__header">
      <h2 mat-dialog-title class="settings-dialog__title">
        {{ title() }}
      </h2>
      <button type="button" mat-icon-button mat-dialog-close [aria-label]="labels().close">
        <mat-icon aria-hidden="true">close</mat-icon>
      </button>
    </div>

    <mat-divider class="settings-dialog__divider" />

    <mat-dialog-content class="settings-dialog__body">
      <div class="settings-dialog__sections">
        <section class="settings-dialog__section" [attr.aria-labelledby]="ids.appearanceHeading">
          <h3 [id]="ids.appearanceHeading" class="settings-dialog__section-title">
            {{ labels().appearanceTitle }}
          </h3>

          <div
            class="settings-dialog__group"
            data-settings-section="color-mode"
            role="group"
            tabindex="-1"
            [attr.aria-labelledby]="ids.colorModeHeading"
            [attr.aria-describedby]="ids.colorModeDesc"
            [class.settings-dialog__group--highlighted]="highlightedSection() === 'color-mode'"
          >
            <h4 [id]="ids.colorModeHeading" class="settings-dialog__heading">
              <mat-icon aria-hidden="true">palette</mat-icon>
              <span>{{ labels().colorModeLabel }}</span>
            </h4>
            <p [id]="ids.colorModeDesc" class="settings-dialog__description">
              {{ labels().colorModeDescription }}
            </p>

            <div class="settings-dialog__theme-grid">
              @for (option of colorModeOptions(); track option.value) {
                <label
                  class="settings-dialog__theme-card"
                  [class.settings-dialog__theme-card--selected]="colorModeService.mode() === option.value"
                >
                  <input
                    type="radio"
                    class="settings-dialog__theme-input"
                    [name]="ids.colorModeRadioGroup"
                    [value]="option.value"
                    [checked]="colorModeService.mode() === option.value"
                    (change)="selectColorMode(option.value)"
                  />
                  <span
                    class="settings-dialog__theme-swatch"
                    [class.settings-dialog__theme-swatch--light]="option.value === 'light'"
                    [class.settings-dialog__theme-swatch--dark]="option.value === 'dark'"
                    [class.settings-dialog__theme-swatch--system]="option.value === 'system'"
                    aria-hidden="true"
                  >
                    <mat-icon class="settings-dialog__theme-icon">{{ option.icon }}</mat-icon>
                    @if (colorModeService.mode() === option.value) {
                      <span class="settings-dialog__theme-badge">
                        <mat-icon class="settings-dialog__theme-check">check</mat-icon>
                      </span>
                    }
                  </span>
                  <span class="settings-dialog__theme-label">{{ option.label }}</span>
                </label>
              }
            </div>
          </div>

          <div
            class="settings-dialog__group"
            data-settings-section="text-size"
            role="group"
            tabindex="-1"
            [attr.aria-labelledby]="ids.textSizeHeading"
            [attr.aria-describedby]="ids.textSizeDesc"
            [class.settings-dialog__group--highlighted]="highlightedSection() === 'text-size'"
          >
            <h4 [id]="ids.textSizeHeading" class="settings-dialog__heading">
              <mat-icon aria-hidden="true">format_size</mat-icon>
              <span>{{ labels().textSizeLabel }}</span>
            </h4>
            <p [id]="ids.textSizeDesc" class="settings-dialog__description">
              {{ labels().textSizeDescription }}
            </p>

            <div class="settings-dialog__slider-block">
              <mat-slider
                class="settings-dialog__slider"
                [min]="0"
                [max]="textSizes.length - 1"
                [step]="1"
                [displayWith]="formatTextSizeThumb"
                showTickMarks
              >
                <input
                  matSliderThumb
                  [value]="textSizeIndex()"
                  [attr.aria-label]="labels().textSizeLabel"
                  [attr.aria-valuetext]="currentTextSizeLabel()"
                  [attr.aria-describedby]="ids.textSizeDesc"
                  (valueChange)="onTextSizeSliderChange($event)"
                />
              </mat-slider>

              <div class="settings-dialog__slider-icons">
                @for (option of textSizeOptions(); track option.value) {
                  <button
                    type="button"
                    class="settings-dialog__slider-stop"
                    [class.settings-dialog__slider-stop--active]="textSizeService.textSize() === option.value"
                    [attr.aria-pressed]="textSizeService.textSize() === option.value"
                    (click)="selectTextSize(option.value)"
                  >
                    <mat-icon aria-hidden="true">{{ option.icon }}</mat-icon>
                    <span>{{ option.label }}</span>
                  </button>
                }
              </div>
            </div>
          </div>

          @if (languageService.isMultiLanguage) {
            <div
              class="settings-dialog__group"
              data-settings-section="language"
              role="group"
              tabindex="-1"
              [attr.aria-labelledby]="ids.languageHeading"
              [attr.aria-describedby]="ids.languageDesc"
              [attr.aria-busy]="languageService.isLoading() ? 'true' : null"
              [class.settings-dialog__group--highlighted]="highlightedSection() === 'language'"
            >
              <h4 [id]="ids.languageHeading" class="settings-dialog__heading">
                <mat-icon aria-hidden="true">language</mat-icon>
                <span>{{ labels().languageLabel }}</span>
              </h4>
              <p [id]="ids.languageDesc" class="settings-dialog__description">
                {{ labels().languageDescription }}
              </p>

              @if (useLanguageSelect) {
                <app-language-switcher
                  class="settings-dialog__language-switcher"
                  variant="select"
                  [fullWidth]="true"
                  [ariaDescribedBy]="ids.languageDesc"
                />
              } @else {
                <div class="settings-dialog__button-group">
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
                      <span [attr.lang]="lang.code">{{ lang.nativeLabel }}</span>
                    </button>
                  }
                </div>
              }
            </div>
          }
        </section>

        @if (cookieConsentService.enabled) {
          <mat-divider />

          <section class="settings-dialog__section" [attr.aria-labelledby]="ids.cookiesSectionHeading">
            <h3 [id]="ids.cookiesSectionHeading" class="settings-dialog__section-title">
              {{ labels().cookiesTitle }}
            </h3>

            <div
              class="settings-dialog__group"
              data-settings-section="cookies"
              role="group"
              tabindex="-1"
              [attr.aria-labelledby]="ids.cookieConsentHeading"
              [attr.aria-describedby]="ids.cookieConsentDesc"
              [class.settings-dialog__group--highlighted]="highlightedSection() === 'cookies'"
            >
              <div class="settings-dialog__toggle-row">
                <h4 [id]="ids.cookieConsentHeading" class="settings-dialog__heading">
                  <mat-icon aria-hidden="true">cookie</mat-icon>
                  <span>{{ labels().analyticsLabel }}</span>
                </h4>

                <mat-slide-toggle
                  class="settings-dialog__cookie-toggle"
                  [checked]="cookieConsentService.isAnalyticsAllowed()"
                  [aria-labelledby]="ids.cookieConsentHeading"
                  [aria-describedby]="ids.cookieConsentDesc"
                  (change)="onCookieConsentToggle($event.checked)"
                />
              </div>

              <p [id]="ids.cookieConsentDesc" class="settings-dialog__description">
                {{ labels().analyticsDescription }}
                @if (isLearnMoreExternal && learnMoreExternalUrl(); as externalUrl) {
                  <a
                    class="settings-dialog__link settings-dialog__link--external"
                    [href]="externalUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>{{ labels().learnMore }}</span>
                    <mat-icon class="settings-dialog__external-icon" aria-hidden="true">open_in_new</mat-icon>
                    <span class="visually-hidden">&#32;({{ labels().opensInNewTab }})</span>
                  </a>
                } @else if (learnMoreRoutePath; as routePath) {
                  <a
                    class="settings-dialog__link"
                    mat-dialog-close
                    [routerLink]="routePath | localizedRoute: languageService.language()"
                    [fragment]="learnMoreFragment"
                  >
                    {{ labels().learnMore }}
                  </a>
                }
              </p>
            </div>
          </section>
        }
      </div>
    </mat-dialog-content>
  `,
  styles: `
    .settings-dialog__header {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: space-between;
      gap: var(--app-space-2);
      padding: var(--app-space-3) var(--app-dialog-content-padding);
    }

    .settings-dialog__divider {
      flex-shrink: 0;
    }

    .settings-dialog__title {
      margin: 0;
      padding: 0;
      font-size: 1.125rem;
      font-weight: 600;
    }

    .settings-dialog__body {
      position: relative;
      display: block;
      padding: var(--app-dialog-content-padding);
    }

    .settings-dialog__sections {
      display: flex;
      flex-direction: column;
      gap: var(--app-dialog-section-gap);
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
      padding: var(--app-space-2);
      border: 2px solid transparent;
      border-radius: var(--app-radius-md);
      background-color: transparent;
      transition:
        border-color 400ms ease-out,
        background-color 400ms ease-out;

      &:focus {
        outline: none;
      }

      &:focus-visible {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: 2px;
      }

      &--highlighted {
        border-color: var(--mat-sys-primary);
        background-color: color-mix(in srgb, var(--mat-sys-primary) 8%, transparent);
      }
    }

    .settings-dialog__toggle-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--app-space-2) var(--app-space-3);
    }

    .settings-dialog__cookie-toggle {
      flex-shrink: 0;
    }

    .settings-dialog__heading {
      display: flex;
      align-items: center;
      gap: var(--app-space-2);
      min-width: 0;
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

      &--external {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
      }
    }

    .settings-dialog__external-icon {
      font-size: 0.875rem;
      width: 0.875rem;
      height: 0.875rem;
      line-height: 0.875rem;
    }

    .settings-dialog__theme-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--app-space-2);
      padding-top: var(--app-space-1);
    }

    .settings-dialog__theme-card {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--app-space-2);
      min-width: 0;
      padding: var(--app-space-2);
      border: 1.5px solid var(--mat-sys-outline-variant);
      border-radius: var(--app-radius-md);
      background-color: var(--mat-sys-surface-container-low);
      color: var(--mat-sys-on-surface);
      cursor: pointer;
      user-select: none;
      transition:
        background-color var(--app-transition-fast),
        border-color var(--app-transition-fast),
        color var(--app-transition-fast);

      &:hover {
        border-color: var(--mat-sys-outline);
        background-color: var(--mat-sys-surface-container-high);
      }

      &:has(.settings-dialog__theme-input:focus-visible) {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: 2px;
      }

      &--selected {
        border-color: color-mix(in srgb, var(--mat-sys-primary) 35%, transparent);
        background-color: var(--mat-sys-secondary-container);
        color: var(--mat-sys-on-secondary-container);

        &:hover {
          border-color: color-mix(in srgb, var(--mat-sys-primary) 50%, transparent);
          background-color: var(--mat-sys-secondary-container);
        }

        .settings-dialog__theme-label {
          font-weight: 600;
        }
      }
    }

    .settings-dialog__theme-input {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      opacity: 0;
      cursor: pointer;
    }

    .settings-dialog__theme-swatch {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 2.75rem;
      border: 1px solid color-mix(in srgb, var(--mat-sys-outline) 35%, transparent);
      border-radius: var(--app-radius-sm);
      overflow: hidden;
      pointer-events: none;

      &--light {
        background: linear-gradient(180deg, #e8edf4 0 28%, #ffffff 28% 100%);
        color: #1f2937;
      }

      &--dark {
        background: linear-gradient(180deg, #252b37 0 28%, #141820 28% 100%);
        color: #f1f5f9;
      }

      &--system {
        background: linear-gradient(135deg, #ffffff 0 50%, #141820 50% 100%);

        .settings-dialog__theme-icon {
          padding: 3px;
          border-radius: 50%;
          box-sizing: content-box;
          background-color: var(--mat-sys-surface-container-highest);
          color: var(--mat-sys-on-surface);
        }
      }
    }

    .settings-dialog__theme-icon {
      font-size: 1.25rem;
      width: 1.25rem;
      height: 1.25rem;
      line-height: 1.25rem;
    }

    .settings-dialog__theme-badge {
      position: absolute;
      top: 4px;
      inset-inline-end: 4px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.125rem;
      height: 1.125rem;
      border-radius: 50%;
      background-color: var(--mat-sys-primary);
      color: var(--mat-sys-on-primary);
    }

    .settings-dialog__theme-check {
      font-size: 0.75rem;
      width: 0.75rem;
      height: 0.75rem;
      line-height: 0.75rem;
    }

    .settings-dialog__theme-label {
      font-size: 0.8125rem;
      font-weight: 500;
      line-height: 1.35;
      text-align: center;
      overflow-wrap: anywhere;
      pointer-events: none;

      &:lang(my) {
        line-height: 1.55;
      }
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
      min-width: 0;
      min-height: 2.5rem;
      padding: var(--app-space-2) var(--app-space-3);
      border: 1px solid var(--mat-sys-outline);
      border-radius: var(--app-radius-pill);
      background: transparent;
      color: var(--mat-sys-on-surface);
      font: inherit;
      font-size: 0.875rem;
      font-weight: 500;
      white-space: normal;
      text-align: center;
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

    .settings-dialog__check-icon {
      flex-shrink: 0;
      font-size: 1.125rem;
      width: 1.125rem;
      height: 1.125rem;
    }

    .settings-dialog__language-switcher {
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
      margin-inline: auto;
      min-width: 0;
    }

    .settings-dialog__slider-icons {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--app-space-2);
    }

    .settings-dialog__slider-stop {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--app-space-1);
      min-width: 2.75rem;
      min-height: 2.5rem;
      padding: var(--app-space-1) var(--app-space-2);
      border: none;
      border-radius: var(--app-radius-sm);
      background: transparent;
      color: var(--mat-sys-on-surface-variant);
      font: inherit;
      font-size: 0.75rem;
      text-align: center;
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

    @media (max-width: 599.98px) {
      .settings-dialog__header {
        padding: var(--app-space-3) var(--app-space-4);
      }

      .settings-dialog__body {
        padding: var(--app-space-4);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .settings-dialog__group,
      .settings-dialog__theme-card {
        transition: none;
      }
    }

    @media (forced-colors: active) {
      .settings-dialog__theme-card--selected,
      .settings-dialog__toggle-btn--selected {
        border: 2px solid Highlight;
        forced-color-adjust: none;
        background-color: Highlight;
        color: HighlightText;
      }

      .settings-dialog__theme-badge {
        forced-color-adjust: none;
        background-color: HighlightText;
        color: Highlight;
      }

      .settings-dialog__group--highlighted {
        border-color: Highlight;
      }

      .settings-dialog__slider-stop--active {
        outline: 1px solid Highlight;
      }
    }
  `
})
export class SettingsDialogComponent {
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly windowRef = inject(WINDOW);
  private readonly dialogData = inject<SettingsDialogData | null>(MAT_DIALOG_DATA, { optional: true });
  private readonly dialogRef = inject<MatDialogRef<SettingsDialogComponent> | null>(MatDialogRef, { optional: true });

  protected readonly colorModeService = inject(ColorModeService);
  protected readonly textSizeService = inject(TextSizeService);
  protected readonly languageService = inject(LanguageService);
  protected readonly cookieConsentService = inject(CookieConsentService);

  private readonly idPrefix = this.dialogRef?.id || `settings-dialog-${String(++nextSettingsDialogInstanceId)}`;

  protected readonly ids = {
    appearanceHeading: `${this.idPrefix}-appearance-heading`,
    colorModeHeading: `${this.idPrefix}-color-mode-heading`,
    colorModeDesc: `${this.idPrefix}-color-mode-desc`,
    colorModeRadioGroup: `${this.idPrefix}-color-mode-radio-group`,
    textSizeHeading: `${this.idPrefix}-text-size-heading`,
    textSizeDesc: `${this.idPrefix}-text-size-desc`,
    languageHeading: `${this.idPrefix}-language-heading`,
    languageDesc: `${this.idPrefix}-language-desc`,
    cookiesSectionHeading: `${this.idPrefix}-cookies-section-heading`,
    cookieConsentHeading: `${this.idPrefix}-cookie-consent-heading`,
    cookieConsentDesc: `${this.idPrefix}-cookie-consent-desc`
  } as const;

  protected readonly textSizes = TEXT_SIZES;
  protected readonly useLanguageSelect = this.languageService.supportedLanguages.length > 2;
  protected readonly highlightedSection = signal<SettingsDialogSection | null>(null);

  protected readonly title = computed(() => {
    const key =
      this.languageService.siteTerm() === 'website' && this.languageService.hasTranslation('settings.siteTitle')
        ? 'settings.siteTitle'
        : 'settings.title';
    return this.languageService.translate(key);
  });

  protected readonly labels = computed(() => ({
    close: this.languageService.translate('appearance.settings.close'),
    appearanceTitle: this.languageService.translate('appearance.settings.title'),
    colorModeLabel: this.languageService.translate('appearance.colorMode.label'),
    colorModeDescription: this.languageService.translate('appearance.colorMode.description'),
    textSizeLabel: this.languageService.translate('appearance.textSize.label'),
    textSizeDescription: this.languageService.translate('appearance.textSize.description'),
    languageLabel: this.languageService.translate('appearance.language'),
    languageDescription: this.languageService.translate('appearance.language.description'),
    cookiesTitle: this.languageService.translate('cookieConsent.title'),
    analyticsLabel: this.languageService.translate('cookieConsent.analytics.label'),
    analyticsDescription: this.languageService.translate('cookieConsent.analytics.description'),
    learnMore: this.languageService.translate('cookieConsent.learnMore'),
    opensInNewTab: this.languageService.translate('common.opensInNewTab')
  }));

  protected readonly colorModeOptions = computed(() =>
    COLOR_MODES.map((mode) => ({
      value: mode,
      icon: COLOR_MODE_ICONS[mode],
      label: this.languageService.translate(`appearance.colorMode.${mode}`)
    }))
  );

  protected readonly textSizeOptions = computed(() =>
    TEXT_SIZES.map((size) => ({
      value: size,
      icon: TEXT_SIZE_ICONS[size],
      label: this.languageService.translate(`appearance.textSize.${size}`)
    }))
  );

  protected readonly isLearnMoreExternal: boolean = (() => {
    const raw = this.cookieConsentService.learnMorePath?.trim();
    return Boolean(raw && /^https?:\/\//i.test(raw));
  })();

  protected readonly learnMoreExternalUrl = computed<string | null>(() => {
    const raw = this.cookieConsentService.learnMorePath?.trim();
    if (!raw || !this.isLearnMoreExternal) {
      return null;
    }
    if (!raw.includes('{lang}')) {
      return raw;
    }
    return raw.replaceAll('{lang}', encodeURIComponent(this.languageService.language()));
  });

  protected readonly learnMoreRoutePath: string | null = (() => {
    const raw = this.cookieConsentService.learnMorePath?.trim();
    if (!raw || this.isLearnMoreExternal) {
      return null;
    }
    const hashIndex = raw.indexOf('#');
    const pathPart = (hashIndex === -1 ? raw : raw.slice(0, hashIndex)).trim();
    return pathPart || '/';
  })();

  protected readonly learnMoreFragment: string | undefined = (() => {
    const raw = this.cookieConsentService.learnMorePath?.trim();
    if (!raw || this.isLearnMoreExternal) {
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

  protected readonly formatTextSizeThumb = (value: number): string => {
    const size = TEXT_SIZES.at(value) ?? this.textSizeService.textSize();
    return this.languageService.translate(`appearance.textSize.${size}`);
  };

  private highlightTimer: ReturnType<typeof setTimeout> | null = null;
  private afterOpenedSub: { unsubscribe: () => void } | null = null;
  private hasDialogOpened = false;

  constructor() {
    if (this.dialogRef && typeof this.dialogRef.afterOpened === 'function') {
      const openedSub = this.dialogRef.afterOpened().subscribe(() => {
        this.hasDialogOpened = true;
      });
      this.destroyRef.onDestroy(() => {
        openedSub.unsubscribe();
      });
    }

    const targetSection = this.dialogData?.section;
    if (targetSection) {
      afterNextRender(() => {
        this.focusSection(targetSection);
      });
    }

    this.destroyRef.onDestroy(() => {
      if (this.highlightTimer !== null) {
        clearTimeout(this.highlightTimer);
        this.highlightTimer = null;
      }
      this.afterOpenedSub?.unsubscribe();
      this.afterOpenedSub = null;
    });
  }

  focusSection(section: SettingsDialogSection): void {
    const sectionEl = this.hostElement.nativeElement.querySelector<HTMLElement>(`[data-settings-section="${section}"]`);
    if (!sectionEl) {
      return;
    }

    this.highlightedSection.set(section);

    const prefersReducedMotion =
      typeof this.windowRef?.matchMedia === 'function' &&
      this.windowRef.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

    this.scrollSectionIntoDialogBody(sectionEl, behavior);

    sectionEl.focus({ preventScroll: true });

    this.afterOpenedSub?.unsubscribe();
    this.afterOpenedSub = null;
    if (!this.hasDialogOpened && this.dialogRef && typeof this.dialogRef.afterOpened === 'function') {
      this.afterOpenedSub = this.dialogRef.afterOpened().subscribe(() => {
        this.hasDialogOpened = true;
        sectionEl.focus({ preventScroll: true });
      });
    }

    if (this.highlightTimer !== null) {
      clearTimeout(this.highlightTimer);
    }
    this.highlightTimer = setTimeout(() => {
      this.highlightedSection.set(null);
      this.highlightTimer = null;
    }, SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS);
  }

  private scrollSectionIntoDialogBody(sectionEl: HTMLElement, behavior: ScrollBehavior): void {
    const scrollContainer = this.hostElement.nativeElement.querySelector<HTMLElement>('.settings-dialog__body');
    if (!scrollContainer) {
      if (typeof sectionEl.scrollIntoView === 'function') {
        sectionEl.scrollIntoView({ behavior, block: 'nearest' });
      }
      return;
    }

    const maxScrollTop = scrollContainer.scrollHeight - scrollContainer.clientHeight;
    if (maxScrollTop <= 0) {
      return;
    }

    const containerRect = scrollContainer.getBoundingClientRect();
    const sectionRect = sectionEl.getBoundingClientRect();
    const scaleY =
      scrollContainer.clientHeight > 0 && containerRect.height > 0
        ? containerRect.height / scrollContainer.clientHeight
        : 1;
    const sectionTopInContainer = scrollContainer.scrollTop + (sectionRect.top - containerRect.top) / scaleY;
    const sectionHeight = sectionRect.height / scaleY;
    const centeredTop = sectionTopInContainer - (scrollContainer.clientHeight - sectionHeight) / 2;
    const targetTop = Math.max(0, Math.min(maxScrollTop, centeredTop));

    if (typeof scrollContainer.scrollTo === 'function') {
      scrollContainer.scrollTo({ top: targetTop, behavior });
    } else {
      scrollContainer.scrollTop = targetTop;
    }
  }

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

  protected onCookieConsentToggle(accepted: boolean): void {
    this.cookieConsentService.setDecision(accepted ? 'accepted' : 'declined');
  }
}
