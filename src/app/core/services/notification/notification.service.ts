import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, Service, inject, signal } from '@angular/core';
import { MatSnackBar, type MatSnackBarRef, type TextOnlySnackBar } from '@angular/material/snack-bar';

import type { TranslationParams } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';

import {
  DEFAULT_NOTIFICATION_DURATION_MS,
  NOTIFICATION_CONFIG,
  type NotificationKind,
  type NotificationOptions,
  type NotificationRecord
} from './notification.models';

@Service()
export class NotificationService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly snackBar = inject(MatSnackBar);
  private readonly languageService = inject(LanguageService);
  private readonly config = inject(NOTIFICATION_CONFIG, { optional: true });

  readonly defaultDurationMs: number =
    typeof this.config?.defaultDurationMs === 'number' &&
    Number.isFinite(this.config.defaultDurationMs) &&
    this.config.defaultDurationMs >= 0
      ? this.config.defaultDurationMs
      : DEFAULT_NOTIFICATION_DURATION_MS;

  private readonly lastNotificationSignal = signal<NotificationRecord | null>(null);

  readonly lastNotification = this.lastNotificationSignal.asReadonly();

  show(message: string, options?: NotificationOptions): MatSnackBarRef<TextOnlySnackBar> | null {
    const kind: NotificationKind = options?.kind ?? 'info';
    const actionLabel =
      options?.actionLabel ??
      (options?.actionLabelKey ? this.languageService.translate(options.actionLabelKey) : undefined);

    this.lastNotificationSignal.set({
      message,
      kind,
      ...(actionLabel ? { actionLabel } : {}),
      timestamp: new Date().toISOString()
    });

    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }

    const duration = options?.durationMs !== undefined ? options.durationMs : this.defaultDurationMs;
    const politeness = options?.politeness ?? (kind === 'error' ? 'assertive' : 'polite');

    const ref = this.snackBar.open(message, actionLabel, {
      duration: duration > 0 ? duration : undefined,
      politeness,
      horizontalPosition: this.config?.horizontalPosition ?? 'center',
      verticalPosition: this.config?.verticalPosition ?? 'bottom',
      panelClass: [`app-snackbar--${kind}`]
    });

    if (options?.onAction) {
      const onAction = options.onAction;
      ref.onAction().subscribe(() => {
        onAction();
      });
    }

    return ref;
  }

  showKey(
    messageKey: string,
    options?: NotificationOptions,
    params?: TranslationParams
  ): MatSnackBarRef<TextOnlySnackBar> | null {
    return this.show(this.languageService.translate(messageKey, params), options);
  }

  info(message: string, options?: Omit<NotificationOptions, 'kind'>): MatSnackBarRef<TextOnlySnackBar> | null {
    return this.show(message, { ...options, kind: 'info' });
  }

  success(message: string, options?: Omit<NotificationOptions, 'kind'>): MatSnackBarRef<TextOnlySnackBar> | null {
    return this.show(message, { ...options, kind: 'success' });
  }

  warn(message: string, options?: Omit<NotificationOptions, 'kind'>): MatSnackBarRef<TextOnlySnackBar> | null {
    return this.show(message, { ...options, kind: 'warn' });
  }

  error(message: string, options?: Omit<NotificationOptions, 'kind'>): MatSnackBarRef<TextOnlySnackBar> | null {
    return this.show(message, { ...options, kind: 'error' });
  }

  dismiss(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.snackBar.dismiss();
    }
  }
}
