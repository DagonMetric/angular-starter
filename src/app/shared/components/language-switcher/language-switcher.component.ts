import { Component, inject } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatTooltip } from '@angular/material/tooltip';

import { LanguageService } from '@core/services/language/language.service';

@Component({
  selector: 'app-language-switcher',
  imports: [MatIconButton, MatIcon, MatMenu, MatMenuItem, MatMenuTrigger, MatTooltip],
  template: `
    @if (languageService.isMultiLanguage) {
      <button
        type="button"
        mat-icon-button
        [matMenuTriggerFor]="langMenu"
        [matTooltip]="languageService.translate('appearance.language')"
        [attr.aria-label]="languageService.translate('appearance.language')"
      >
        <mat-icon aria-hidden="true">language</mat-icon>
      </button>

      <mat-menu #langMenu="matMenu">
        @for (lang of languageService.supportedLanguages; track lang.code) {
          <button
            type="button"
            mat-menu-item
            [attr.aria-current]="languageService.language() === lang.code ? 'true' : null"
            (click)="languageService.setLanguage(lang.code)"
          >
            @if (languageService.language() === lang.code) {
              <mat-icon aria-hidden="true">check</mat-icon>
            }
            <span>{{ lang.nativeLabel }}</span>
          </button>
        }
      </mat-menu>
    }
  `
})
export class LanguageSwitcherComponent {
  protected readonly languageService = inject(LanguageService);
}
