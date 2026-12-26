import { Component, inject } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatTooltip } from '@angular/material/tooltip';

import { LanguageService } from '@core/services/language/language.service';
import { TEXT_SIZES } from '@core/services/text-size/text-size.models';
import { TextSizeService } from '@core/services/text-size/text-size.service';

@Component({
  selector: 'app-text-size-switcher',
  imports: [MatIconButton, MatIcon, MatMenu, MatMenuItem, MatMenuTrigger, MatTooltip],
  template: `
    <button
      type="button"
      mat-icon-button
      [matMenuTriggerFor]="textSizeMenu"
      [matTooltip]="languageService.translate('appearance.textSize.label')"
      [attr.aria-label]="languageService.translate('appearance.textSize.label')"
    >
      <mat-icon aria-hidden="true">format_size</mat-icon>
    </button>

    <mat-menu #textSizeMenu="matMenu" [aria-label]="languageService.translate('appearance.textSize.label')">
      @for (size of sizes; track size) {
        <button
          type="button"
          mat-menu-item
          role="menuitemradio"
          [attr.aria-checked]="textSizeService.textSize() === size ? 'true' : 'false'"
          (click)="textSizeService.setTextSize(size)"
        >
          @if (textSizeService.textSize() === size) {
            <mat-icon aria-hidden="true">check</mat-icon>
          }
          <span>{{ languageService.translate('appearance.textSize.' + size) }}</span>
        </button>
      }
    </mat-menu>
  `
})
export class TextSizeSwitcherComponent {
  protected readonly textSizeService = inject(TextSizeService);
  protected readonly languageService = inject(LanguageService);

  protected readonly sizes = TEXT_SIZES;
}
