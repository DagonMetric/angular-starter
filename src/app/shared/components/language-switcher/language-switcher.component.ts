import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, ElementRef, PLATFORM_ID, computed, inject, input, viewChild } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatTooltip } from '@angular/material/tooltip';
import { NavigationCancel, NavigationEnd, NavigationError, Router } from '@angular/router';
import { type Subscription, filter, take } from 'rxjs';

import { LanguageService } from '@core/services/language/language.service';
import { WINDOW } from '@core/tokens/browser-tokens';

export type LanguageSwitcherVariant = 'icon' | 'select';

@Component({
  selector: 'app-language-switcher',
  imports: [MatButton, MatIconButton, MatIcon, MatMenu, MatMenuItem, MatMenuTrigger, MatTooltip],
  host: {
    '[class.language-switcher--full-width]': 'fullWidth()'
  },
  template: `
    @if (languageService.isMultiLanguage) {
      @if (variant() === 'select') {
        <button
          #triggerButton
          #menuTrigger="matMenuTrigger"
          type="button"
          mat-stroked-button
          class="language-switcher__select"
          [class.language-switcher__select--full-width]="fullWidth()"
          [matMenuTriggerFor]="langMenu"
          [attr.aria-label]="selectAriaLabel()"
          [attr.aria-describedby]="ariaDescribedBy()"
          [attr.aria-busy]="languageService.isLoading() ? 'true' : null"
        >
          <mat-icon class="language-switcher__leading-icon" aria-hidden="true">language</mat-icon>
          <span class="language-switcher__label" [attr.lang]="activeLanguage().code">{{
            activeLanguage().nativeLabel
          }}</span>
          <mat-icon
            iconPositionEnd
            class="language-switcher__chevron"
            [class.language-switcher__chevron--open]="menuTrigger.menuOpen"
            aria-hidden="true"
          >
            keyboard_arrow_down
          </mat-icon>
        </button>
      } @else {
        <button
          #triggerButton
          type="button"
          mat-icon-button
          [matMenuTriggerFor]="langMenu"
          [matTooltip]="languageLabel()"
          [attr.aria-label]="languageLabel()"
          [attr.aria-describedby]="ariaDescribedBy()"
          [attr.aria-busy]="languageService.isLoading() ? 'true' : null"
        >
          <mat-icon aria-hidden="true">language</mat-icon>
        </button>
      }

      <mat-menu #langMenu="matMenu" [aria-label]="languageLabel()">
        @for (lang of languageService.supportedLanguages; track lang.code) {
          <button
            type="button"
            mat-menu-item
            role="menuitemradio"
            [attr.aria-checked]="languageService.language() === lang.code ? 'true' : 'false'"
            (click)="selectLanguage(lang.code)"
          >
            <mat-icon
              aria-hidden="true"
              [class.language-switcher__check-icon--hidden]="languageService.language() !== lang.code"
            >
              check
            </mat-icon>
            <span [attr.lang]="lang.code">{{ lang.nativeLabel }}</span>
          </button>
        }
      </mat-menu>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
    }

    :host(.language-switcher--full-width) {
      display: flex;
      width: 100%;
    }

    .language-switcher__select {
      --mat-button-outlined-container-height: 36px;
      --mat-button-outlined-container-shape: var(--app-radius-sm);
      --mat-button-outlined-horizontal-padding: 12px;
      --mat-button-outlined-icon-spacing: 6px;
      --mat-button-outlined-icon-offset: -2px;
      --mat-button-outlined-label-text-size: 14px;
      --mat-button-outlined-label-text-weight: 400;
      --mat-button-outlined-label-text-color: var(--app-language-switcher-select-text-color, var(--mat-sys-on-surface));
      --mat-button-outlined-outline-color: var(--mat-sys-outline);
      --mat-button-outlined-state-layer-color: var(
        --app-language-switcher-select-text-color,
        var(--mat-sys-on-surface)
      );
    }

    .language-switcher__select--full-width {
      width: 100%;
      min-width: 0;
      justify-content: flex-start;
      --mat-button-outlined-container-height: 40px;
      --mat-button-outlined-container-shape: var(--app-radius-md);

      .language-switcher__label {
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .language-switcher__chevron {
        margin-inline-start: auto;
      }
    }

    .language-switcher__leading-icon,
    .language-switcher__chevron {
      width: 18px;
      height: 18px;
      font-size: 18px;
      color: var(--app-language-switcher-select-icon-color, var(--mat-sys-on-surface-variant));
    }

    .language-switcher__chevron {
      transition: transform var(--app-transition-fast);

      &--open {
        transform: rotate(180deg);
      }
    }

    .language-switcher__check-icon--hidden {
      visibility: hidden;
    }
  `
})
export class LanguageSwitcherComponent {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly win = inject(WINDOW);
  private readonly router = inject(Router, { optional: true });
  private readonly destroyRef = inject(DestroyRef);

  protected readonly languageService = inject(LanguageService);

  readonly variant = input<LanguageSwitcherVariant>('icon');
  readonly preserveScroll = input(false);
  readonly fullWidth = input(false);
  readonly ariaDescribedBy = input<string | null>(null);

  private readonly triggerButtonRef = viewChild('triggerButton', { read: ElementRef });

  private scrollRestoreSub: Subscription | null = null;
  private scrollRestoreTimer: ReturnType<typeof setTimeout> | null = null;
  private scrollRestoreRafId: number | null = null;

  protected readonly languageLabel = computed(() => this.languageService.translate('appearance.language'));
  protected readonly activeLanguage = this.languageService.activeLanguageOption;
  protected readonly selectAriaLabel = computed(() => `${this.languageLabel()}: ${this.activeLanguage().nativeLabel}`);

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.clearScrollRestore();
    });
  }

  protected selectLanguage(code: string): void {
    this.clearScrollRestore();

    if (
      !this.preserveScroll() ||
      code === this.languageService.language() ||
      !isPlatformBrowser(this.platformId) ||
      !this.win
    ) {
      this.languageService.setLanguage(code);
      return;
    }

    const win = this.win;
    const triggerEl = this.triggerButtonRef()?.nativeElement as HTMLButtonElement | undefined;
    const triggerTopBefore = triggerEl?.getBoundingClientRect().top;
    const scrollXBefore = win.scrollX;
    const scrollYBefore = win.scrollY;

    const restoreScrollAndFocus = (): void => {
      if (triggerEl && triggerTopBefore !== undefined && triggerEl.isConnected) {
        const deltaY = triggerEl.getBoundingClientRect().top - triggerTopBefore;
        if (Math.abs(deltaY) > 1 && typeof win.scrollTo === 'function') {
          win.scrollTo({ left: scrollXBefore, top: Math.max(0, win.scrollY + deltaY), behavior: 'instant' });
        }
        triggerEl.focus({ preventScroll: true });
      } else if (Math.abs(win.scrollY - scrollYBefore) > 1 && typeof win.scrollTo === 'function') {
        win.scrollTo({ left: scrollXBefore, top: scrollYBefore, behavior: 'instant' });
      }
    };

    if (this.router) {
      this.scrollRestoreSub = this.router.events
        .pipe(
          filter(
            (event) =>
              event instanceof NavigationEnd || event instanceof NavigationCancel || event instanceof NavigationError
          ),
          take(1)
        )
        .subscribe(() => {
          this.scrollRestoreSub = null;
          this.scrollRestoreTimer = setTimeout(() => {
            this.scrollRestoreTimer = null;
            if (typeof win.requestAnimationFrame === 'function') {
              this.scrollRestoreRafId = win.requestAnimationFrame(() => {
                this.scrollRestoreRafId = null;
                restoreScrollAndFocus();
              });
            } else {
              restoreScrollAndFocus();
            }
          }, 0);
        });
    }

    this.languageService.setLanguage(code);

    if (this.scrollRestoreSub && !this.router?.currentNavigation() && !this.languageService.isLoading()) {
      this.scrollRestoreSub.unsubscribe();
      this.scrollRestoreSub = null;
    }

    if (typeof win.requestAnimationFrame === 'function') {
      this.scrollRestoreRafId = win.requestAnimationFrame(() => {
        restoreScrollAndFocus();
        this.scrollRestoreRafId = win.requestAnimationFrame(() => {
          this.scrollRestoreRafId = null;
          restoreScrollAndFocus();
        });
      });
    } else {
      restoreScrollAndFocus();
    }
  }

  private clearScrollRestore(): void {
    this.scrollRestoreSub?.unsubscribe();
    this.scrollRestoreSub = null;
    if (this.scrollRestoreTimer !== null) {
      clearTimeout(this.scrollRestoreTimer);
      this.scrollRestoreTimer = null;
    }
    if (this.scrollRestoreRafId !== null && this.win && typeof this.win.cancelAnimationFrame === 'function') {
      this.win.cancelAnimationFrame(this.scrollRestoreRafId);
      this.scrollRestoreRafId = null;
    }
  }
}
