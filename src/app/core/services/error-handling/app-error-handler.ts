import { isPlatformBrowser } from '@angular/common';
import {
  type EnvironmentProviders,
  ErrorHandler,
  Injectable,
  Injector,
  PLATFORM_ID,
  type Provider,
  inject,
  makeEnvironmentProviders
} from '@angular/core';

import { LoggerService } from '@core/services/logger/logger.service';
import { NAVIGATOR, WINDOW } from '@core/tokens/browser-tokens';

import {
  DEFAULT_CHUNK_ERROR_MESSAGE_KEY,
  DEFAULT_CHUNK_RELOAD_ACTION_KEY,
  DEFAULT_OFFLINE_ERROR_MESSAGE_KEY,
  DEFAULT_OFFLINE_NOTIFICATION_DURATION_MS,
  DEFAULT_REACHABILITY_TIMEOUT_MS,
  ERROR_HANDLING_CONFIG,
  type ErrorHandlingConfig,
  errorToString,
  isChunkLoadError
} from './error-handling.models';

@Injectable()
export class AppErrorHandler extends ErrorHandler {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly injector = inject(Injector);
  private readonly windowRef = inject(WINDOW);
  private readonly navigatorRef = inject(NAVIGATOR);
  private readonly logger = inject(LoggerService);
  private readonly config = inject(ERROR_HANDLING_CONFIG, { optional: true });

  private chunkPromptActive = false;

  override handleError(error: unknown): void {
    this.logger.fatal(errorToString(error), {
      source: 'AppErrorHandler',
      error
    });

    if (
      isPlatformBrowser(this.platformId) &&
      this.config?.notifyOnChunkError !== false &&
      !this.chunkPromptActive &&
      isChunkLoadError(error)
    ) {
      this.chunkPromptActive = true;
      void this.handleChunkLoadError().catch(() => {
        this.chunkPromptActive = false;
      });
    }
  }

  private async handleChunkLoadError(): Promise<void> {
    const serverReachable = await this.isServerReachable();

    this.logger.trackEvent({
      name: 'chunk_load_error',
      params: { server_reachable: serverReachable }
    });

    const { NotificationService } = await import('@core/services/notification/notification.service');
    const notification = this.injector.get(NotificationService, null);
    if (!notification) {
      this.chunkPromptActive = false;
      return;
    }

    const messageKey = serverReachable
      ? (this.config?.chunkErrorMessageKey ?? DEFAULT_CHUNK_ERROR_MESSAGE_KEY)
      : (this.config?.offlineErrorMessageKey ?? DEFAULT_OFFLINE_ERROR_MESSAGE_KEY);

    const ref = notification.showKey(messageKey, {
      kind: serverReachable ? 'info' : 'error',
      durationMs: serverReachable ? 0 : DEFAULT_OFFLINE_NOTIFICATION_DURATION_MS,
      actionLabelKey: this.config?.reloadActionKey ?? DEFAULT_CHUNK_RELOAD_ACTION_KEY,
      onAction: () => {
        this.chunkPromptActive = false;
        this.windowRef?.location.reload();
      }
    });

    if (ref && typeof ref.afterDismissed === 'function') {
      ref.afterDismissed().subscribe(() => {
        this.chunkPromptActive = false;
      });
    }
  }

  private async isServerReachable(): Promise<boolean> {
    if (this.navigatorRef?.onLine === false) {
      return false;
    }

    const windowRef = this.windowRef;
    const probeUrl = windowRef?.location.href;
    if (!windowRef || typeof windowRef.fetch !== 'function' || !probeUrl) {
      return false;
    }

    const timeoutMs =
      typeof this.config?.reachabilityTimeoutMs === 'number' &&
      Number.isFinite(this.config.reachabilityTimeoutMs) &&
      this.config.reachabilityTimeoutMs > 0
        ? this.config.reachabilityTimeoutMs
        : DEFAULT_REACHABILITY_TIMEOUT_MS;

    const controller = typeof AbortController === 'function' ? new AbortController() : undefined;
    const timeoutId =
      controller && typeof windowRef.setTimeout === 'function'
        ? windowRef.setTimeout(() => {
            controller.abort();
          }, timeoutMs)
        : undefined;

    try {
      const response = await windowRef.fetch(probeUrl, {
        method: 'HEAD',
        cache: 'no-store',
        ...(controller ? { signal: controller.signal } : {})
      });
      return response.status < 500;
    } catch {
      return false;
    } finally {
      if (timeoutId !== undefined && typeof windowRef.clearTimeout === 'function') {
        windowRef.clearTimeout(timeoutId);
      }
    }
  }
}

export function provideAppErrorHandler(config?: ErrorHandlingConfig): EnvironmentProviders {
  const providers: Provider[] = [
    {
      provide: ErrorHandler,
      useClass: AppErrorHandler
    }
  ];

  if (config) {
    providers.push({
      provide: ERROR_HANDLING_CONFIG,
      useValue: config
    });
  }

  return makeEnvironmentProviders(providers);
}
