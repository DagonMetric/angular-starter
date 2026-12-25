import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, Service, effect, inject, signal, untracked } from '@angular/core';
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

interface ActiveLocalizedNotification {
  readonly ref: MatSnackBarRef<TextOnlySnackBar>;
  readonly message: string;
  readonly actionLabel?: string;
  readonly messageKey?: string;
  readonly messageParams?: TranslationParams;
  readonly options?: NotificationOptions;
  readonly kind: NotificationKind;
  readonly duration: number;
  readonly openedAt: number;
}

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
  private readonly activeLocalizedSignal = signal<ActiveLocalizedNotification | null>(null);

  readonly lastNotification = this.lastNotificationSignal.asReadonly();

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      effect(() => {
        const active = this.activeLocalizedSignal();
        if (!active) {
          return;
        }

        const translatedMessage = active.messageKey
          ? this.languageService.translate(active.messageKey, active.messageParams)
          : active.message;
        const translatedActionLabel = active.options?.actionLabelKey
          ? this.languageService.translate(active.options.actionLabelKey)
          : active.actionLabel;

        if (translatedMessage === active.message && translatedActionLabel === active.actionLabel) {
          return;
        }

        untracked(() => {
          this.reopenActiveLocalized(active, translatedMessage, translatedActionLabel);
        });
      });
    }
  }

  show(message: string, options?: NotificationOptions): MatSnackBarRef<TextOnlySnackBar> | null {
    return this.openNotification(message, options);
  }

  showKey(
    messageKey: string,
    options?: NotificationOptions,
    params?: TranslationParams
  ): MatSnackBarRef<TextOnlySnackBar> | null {
    return this.openNotification(this.languageService.translate(messageKey, params), options, messageKey, params);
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
    this.activeLocalizedSignal.set(null);
    if (isPlatformBrowser(this.platformId)) {
      this.snackBar.dismiss();
    }
  }

  private openNotification(
    message: string,
    options?: NotificationOptions,
    messageKey?: string,
    messageParams?: TranslationParams
  ): MatSnackBarRef<TextOnlySnackBar> | null {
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
    const ref = this.openSnackBar(message, actionLabel, kind, duration, options);
    const hasLocalizedKeys = Boolean(messageKey || (!options?.actionLabel && options?.actionLabelKey));

    if (hasLocalizedKeys) {
      this.trackActiveLocalized({
        ref,
        message,
        actionLabel,
        messageKey,
        messageParams,
        options,
        kind,
        duration,
        openedAt: Date.now()
      });
    } else {
      this.activeLocalizedSignal.set(null);
    }

    return ref;
  }

  private reopenActiveLocalized(
    active: ActiveLocalizedNotification,
    message: string,
    actionLabel: string | undefined
  ): void {
    const remainingDuration =
      active.duration > 0 ? Math.max(1000, active.duration - (Date.now() - active.openedAt)) : 0;

    this.lastNotificationSignal.set({
      message,
      kind: active.kind,
      ...(actionLabel ? { actionLabel } : {}),
      timestamp: new Date().toISOString()
    });

    const ref = this.openSnackBar(message, actionLabel, active.kind, remainingDuration, active.options);
    this.trackActiveLocalized({
      ...active,
      ref,
      message,
      actionLabel,
      duration: remainingDuration,
      openedAt: Date.now()
    });
  }

  private openSnackBar(
    message: string,
    actionLabel: string | undefined,
    kind: NotificationKind,
    duration: number,
    options?: NotificationOptions
  ): MatSnackBarRef<TextOnlySnackBar> {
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

  private trackActiveLocalized(entry: ActiveLocalizedNotification): void {
    this.activeLocalizedSignal.set(entry);

    if (typeof entry.ref.afterDismissed === 'function') {
      entry.ref.afterDismissed().subscribe(() => {
        if (this.activeLocalizedSignal()?.ref === entry.ref) {
          this.activeLocalizedSignal.set(null);
        }
      });
    }
  }
}
