import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import type { MatSnackBarHorizontalPosition, MatSnackBarVerticalPosition } from '@angular/material/snack-bar';

export type NotificationKind = 'info' | 'success' | 'warn' | 'error';

export type NotificationPoliteness = 'off' | 'polite' | 'assertive';

export const DEFAULT_NOTIFICATION_DURATION_MS = 4000;

export interface NotificationOptions {
  readonly actionLabel?: string;
  readonly actionLabelKey?: string;
  readonly durationMs?: number;
  readonly kind?: NotificationKind;
  readonly politeness?: NotificationPoliteness;
  readonly onAction?: () => void;
}

export interface NotificationRecord {
  readonly message: string;
  readonly kind: NotificationKind;
  readonly actionLabel?: string;
  readonly timestamp: string;
}

export interface NotificationConfig {
  readonly defaultDurationMs?: number;
  readonly horizontalPosition?: MatSnackBarHorizontalPosition;
  readonly verticalPosition?: MatSnackBarVerticalPosition;
}

export const NOTIFICATION_CONFIG = new InjectionToken<NotificationConfig>('NOTIFICATION_CONFIG');

export function provideNotificationConfig(config: NotificationConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: NOTIFICATION_CONFIG,
      useValue: config
    }
  ]);
}
