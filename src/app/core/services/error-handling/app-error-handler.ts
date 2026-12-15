import { type EnvironmentProviders, ErrorHandler, Injectable, inject, makeEnvironmentProviders } from '@angular/core';

import { LoggerService } from '@core/services/logger/logger.service';

import { errorToString } from './error-handling.models';

@Injectable()
export class AppErrorHandler extends ErrorHandler {
  private readonly logger = inject(LoggerService);

  override handleError(error: unknown): void {
    this.logger.fatal(errorToString(error), {
      source: 'AppErrorHandler',
      error
    });
  }
}

export function provideAppErrorHandler(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: ErrorHandler,
      useClass: AppErrorHandler
    }
  ]);
}
