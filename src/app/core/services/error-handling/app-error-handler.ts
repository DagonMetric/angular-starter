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
import { NotificationService } from '@core/services/notification/notification.service';
import { NAVIGATOR, WINDOW } from '@core/tokens/browser-tokens';

import {
  DEFAULT_CHUNK_ERROR_MESSAGE_KEY,
  DEFAULT_CHUNK_RELOAD_ACTION_KEY,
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

  private chunkReloadPrompted = false;

  override handleError(error: unknown): void {
    this.logger.fatal(errorToString(error), {
      source: 'AppErrorHandler',
      error
    });

    if (
      isPlatformBrowser(this.platformId) &&
      this.config?.notifyOnChunkError !== false &&
      this.navigatorRef?.onLine !== false &&
      !this.chunkReloadPrompted &&
      isChunkLoadError(error)
    ) {
      this.chunkReloadPrompted = true;
      this.logger.trackEvent({ name: 'chunk_load_error' });

      this.injector
        .get(NotificationService, null)
        ?.showKey(this.config?.chunkErrorMessageKey ?? DEFAULT_CHUNK_ERROR_MESSAGE_KEY, {
          kind: 'info',
          durationMs: 0,
          actionLabelKey: this.config?.reloadActionKey ?? DEFAULT_CHUNK_RELOAD_ACTION_KEY,
          onAction: () => {
            this.chunkReloadPrompted = false;
            this.windowRef?.location.reload();
          }
        });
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
