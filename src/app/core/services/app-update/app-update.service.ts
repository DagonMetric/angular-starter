import { isPlatformBrowser } from '@angular/common';
import { ApplicationRef, DestroyRef, PLATFORM_ID, Service, inject, signal } from '@angular/core';
import { EMPTY, Subject, catchError, concat, filter, first, from, interval, switchMap, takeUntil } from 'rxjs';

import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { WINDOW } from '@core/tokens/browser-tokens';

import {
  APP_UPDATE_ADAPTER,
  APP_UPDATE_CONFIG,
  type AppUpdateStatus,
  DEFAULT_APP_UPDATE_CHECK_INTERVAL_MS
} from './app-update.models';

@Service()
export class AppUpdateService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly appRef = inject(ApplicationRef);
  private readonly windowRef = inject(WINDOW);
  private readonly logger = inject(LoggerService);
  private readonly notification = inject(NotificationService);
  private readonly adapter = inject(APP_UPDATE_ADAPTER, { optional: true });
  private readonly config = inject(APP_UPDATE_CONFIG, { optional: true });

  private readonly stop$ = new Subject<void>();
  private readonly statusSignal = signal<AppUpdateStatus>('idle');
  private started = false;

  readonly checkIntervalMs: number =
    typeof this.config?.checkIntervalMs === 'number' &&
    Number.isFinite(this.config.checkIntervalMs) &&
    this.config.checkIntervalMs > 0
      ? this.config.checkIntervalMs
      : DEFAULT_APP_UPDATE_CHECK_INTERVAL_MS;

  readonly isEnabled: boolean = isPlatformBrowser(this.platformId) && this.adapter?.isEnabled === true;
  readonly status = this.statusSignal.asReadonly();

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stop();
      this.stop$.complete();
    });
  }

  start(): void {
    if (!this.isEnabled || !this.adapter || this.started) {
      return;
    }

    this.started = true;
    const adapter = this.adapter;
    const notifyOnUpdate = this.config?.notifyOnUpdate !== false;

    const appIsStable$ = this.appRef.isStable.pipe(first((stable) => stable));
    concat(appIsStable$, interval(this.checkIntervalMs))
      .pipe(takeUntil(this.stop$))
      .subscribe(() => {
        this.logger.debug('Checking for application update...', undefined, 'app-update');
        void adapter.checkForUpdate().catch((error: unknown) => {
          this.logger.warn('Application update check failed', { error }, 'app-update');
        });
      });

    adapter.versionUpdates
      .pipe(
        filter((event) => event.type === 'VERSION_READY'),
        switchMap(() =>
          from(adapter.activateUpdate()).pipe(
            catchError((error: unknown) => {
              this.logger.error('Failed to activate application update', { error }, 'app-update');
              return EMPTY;
            })
          )
        ),
        takeUntil(this.stop$)
      )
      .subscribe((activated) => {
        if (!activated) {
          return;
        }

        this.statusSignal.set('update-ready');
        this.logger.info('New application version activated', undefined, 'app-update');
        this.logger.trackEvent({ name: 'app_update_ready' });

        if (notifyOnUpdate) {
          this.notification.showKey(this.config?.updateReadyKey ?? 'common.updateAvailable', {
            kind: 'info',
            durationMs: 0,
            actionLabelKey: this.config?.reloadActionKey ?? 'common.reload',
            onAction: () => {
              this.reload();
            }
          });
        }
      });

    adapter.unrecoverable.pipe(takeUntil(this.stop$)).subscribe((event) => {
      this.statusSignal.set('unrecoverable');
      this.logger.fatal(
        `Unrecoverable application update state: ${event.reason}`,
        { reason: event.reason },
        'app-update'
      );

      if (notifyOnUpdate) {
        this.notification.showKey(this.config?.updateFailedKey ?? 'common.updateFailed', {
          kind: 'error',
          durationMs: 0,
          actionLabelKey: this.config?.reloadActionKey ?? 'common.reload',
          onAction: () => {
            this.reload();
          }
        });
      }
    });
  }

  async checkForUpdate(): Promise<boolean> {
    if (!this.isEnabled || !this.adapter) {
      return false;
    }

    return this.adapter.checkForUpdate();
  }

  reload(): void {
    this.windowRef?.location.reload();
  }

  stop(): void {
    if (!this.started) {
      return;
    }

    this.started = false;
    this.stop$.next();
  }
}
