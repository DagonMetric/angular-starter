import { Component, inject, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatDivider } from '@angular/material/divider';
import { MatIcon } from '@angular/material/icon';

import { COLOR_MODES, type ColorMode } from '@core/services/color-mode/color-mode.models';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { LanguageService } from '@core/services/language/language.service';
import { TEXT_SIZES, type TextSize } from '@core/services/text-size/text-size.models';
import { TextSizeService } from '@core/services/text-size/text-size.service';

const COLOR_MODE_ICONS: Record<ColorMode, string> = {
  light: 'light_mode',
  dark: 'dark_mode',
  system: 'contrast'
};

@Component({
  selector: 'app-appearance-settings-drawer',
  imports: [MatIconButton, MatDivider, MatIcon],
  template: `
    <div class="settings-drawer">
      <div class="settings-drawer__header">
        <h2 id="appearance-settings-title" class="settings-drawer__title">
          {{ languageService.translate('appearance.settings.title') }}
        </h2>
        <button
          type="button"
          mat-icon-button
          [attr.aria-label]="languageService.translate('appearance.settings.close')"
          (click)="closeDrawer.emit()"
        >
          <mat-icon aria-hidden="true">close</mat-icon>
        </button>
      </div>

      <mat-divider />

      <div class="settings-drawer__body">
        <section class="settings-drawer__group" aria-labelledby="settings-color-mode-heading">
          <h3 id="settings-color-mode-heading" class="settings-drawer__heading">
            <mat-icon aria-hidden="true">palette</mat-icon>
            <span>{{ languageService.translate('appearance.colorMode.label') }}</span>
          </h3>
          <div class="settings-drawer__options" role="radiogroup" aria-labelledby="settings-color-mode-heading">
            @for (mode of colorModes; track mode) {
              <button
                type="button"
                class="settings-drawer__option"
                role="radio"
                [class.settings-drawer__option--selected]="colorModeService.mode() === mode"
                [attr.aria-checked]="colorModeService.mode() === mode"
                (click)="selectColorMode(mode)"
              >
                <mat-icon aria-hidden="true">{{ colorModeIcons[mode] }}</mat-icon>
                <span>{{ languageService.translate('appearance.colorMode.' + mode) }}</span>
              </button>
            }
          </div>
        </section>

        <mat-divider />

        <section class="settings-drawer__group" aria-labelledby="settings-text-size-heading">
          <h3 id="settings-text-size-heading" class="settings-drawer__heading">
            <mat-icon aria-hidden="true">format_size</mat-icon>
            <span>{{ languageService.translate('appearance.textSize.label') }}</span>
          </h3>
          <div class="settings-drawer__options" role="radiogroup" aria-labelledby="settings-text-size-heading">
            @for (size of textSizes; track size) {
              <button
                type="button"
                class="settings-drawer__option"
                role="radio"
                [class.settings-drawer__option--selected]="textSizeService.textSize() === size"
                [attr.aria-checked]="textSizeService.textSize() === size"
                (click)="selectTextSize(size)"
              >
                <span>{{ languageService.translate('appearance.textSize.' + size) }}</span>
              </button>
            }
          </div>
        </section>

        <mat-divider />

        <section class="settings-drawer__group" aria-labelledby="settings-language-heading">
          <h3 id="settings-language-heading" class="settings-drawer__heading">
            <mat-icon aria-hidden="true">language</mat-icon>
            <span>{{ languageService.translate('appearance.language') }}</span>
          </h3>
          <div class="settings-drawer__options" role="radiogroup" aria-labelledby="settings-language-heading">
            @for (lang of languageService.supportedLanguages; track lang.code) {
              <button
                type="button"
                class="settings-drawer__option"
                role="radio"
                [class.settings-drawer__option--selected]="languageService.language() === lang.code"
                [attr.aria-checked]="languageService.language() === lang.code"
                (click)="selectLanguage(lang.code)"
              >
                <span>{{ lang.nativeLabel }}</span>
              </button>
            }
          </div>
        </section>
      </div>
    </div>
  `,
  styles: `
    .settings-drawer {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .settings-drawer__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--app-space-3) var(--app-space-4);
    }

    .settings-drawer__title {
      margin: 0;
      font-size: 1.125rem;
      font-weight: 600;
    }

    .settings-drawer__body {
      display: flex;
      flex-direction: column;
      gap: var(--app-space-4);
      padding: var(--app-space-4);
      overflow-y: auto;
    }

    .settings-drawer__group {
      display: flex;
      flex-direction: column;
      gap: var(--app-space-2);
    }

    .settings-drawer__heading {
      display: flex;
      align-items: center;
      gap: var(--app-space-2);
      margin: 0;
      font-size: 0.9375rem;
      font-weight: 600;
    }

    .settings-drawer__options {
      display: flex;
      flex-direction: column;
      gap: var(--app-space-2);
    }

    .settings-drawer__option {
      display: flex;
      align-items: center;
      gap: var(--app-space-2);
      width: 100%;
      padding: var(--app-space-2) var(--app-space-3);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 8px;
      background: transparent;
      color: var(--mat-sys-on-surface);
      font: inherit;
      text-align: start;
      cursor: pointer;

      &:hover {
        background-color: var(--mat-sys-surface-container-highest);
      }

      &--selected {
        border-color: var(--mat-sys-primary);
        background-color: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
        font-weight: 600;
      }
    }
  `
})
export class AppearanceSettingsDrawerComponent {
  protected readonly colorModeService = inject(ColorModeService);
  protected readonly textSizeService = inject(TextSizeService);
  protected readonly languageService = inject(LanguageService);

  readonly closeDrawer = output();

  protected readonly colorModes = COLOR_MODES;
  protected readonly colorModeIcons = COLOR_MODE_ICONS;
  protected readonly textSizes = TEXT_SIZES;

  protected selectColorMode(mode: ColorMode): void {
    this.colorModeService.setMode(mode);
  }

  protected selectTextSize(size: TextSize): void {
    this.textSizeService.setTextSize(size);
  }

  protected selectLanguage(code: string): void {
    this.languageService.setLanguage(code);
  }
}
