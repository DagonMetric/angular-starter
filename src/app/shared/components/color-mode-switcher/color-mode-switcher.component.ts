import { Component, computed, inject } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatTooltip } from '@angular/material/tooltip';

import { COLOR_MODES, type ColorMode } from '@core/services/color-mode/color-mode.models';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { LanguageService } from '@core/services/language/language.service';

const MODE_ICONS: Record<ColorMode, string> = {
  light: 'light_mode',
  dark: 'dark_mode',
  system: 'contrast'
};

@Component({
  selector: 'app-color-mode-switcher',
  imports: [MatIconButton, MatIcon, MatMenu, MatMenuItem, MatMenuTrigger, MatTooltip],
  template: `
    <button
      type="button"
      mat-icon-button
      [matMenuTriggerFor]="colorModeMenu"
      [matTooltip]="languageService.translate('appearance.colorMode.label')"
      [attr.aria-label]="languageService.translate('appearance.colorMode.label')"
    >
      <mat-icon aria-hidden="true">{{ activeIcon() }}</mat-icon>
    </button>

    <mat-menu #colorModeMenu="matMenu" [aria-label]="languageService.translate('appearance.colorMode.label')">
      @for (mode of modes; track mode) {
        <button
          type="button"
          mat-menu-item
          role="menuitemradio"
          [attr.aria-checked]="colorModeService.mode() === mode ? 'true' : 'false'"
          (click)="colorModeService.setMode(mode)"
        >
          <mat-icon aria-hidden="true">{{ colorModeService.mode() === mode ? 'check' : modeIcons[mode] }}</mat-icon>
          <span>{{ languageService.translate('appearance.colorMode.' + mode) }}</span>
        </button>
      }
    </mat-menu>
  `
})
export class ColorModeSwitcherComponent {
  protected readonly colorModeService = inject(ColorModeService);
  protected readonly languageService = inject(LanguageService);

  protected readonly modes = COLOR_MODES;
  protected readonly modeIcons = MODE_ICONS;

  protected readonly activeIcon = computed(() => MODE_ICONS[this.colorModeService.mode()]);
}
