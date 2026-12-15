import { type EnvironmentProviders, ErrorHandler, Injectable, inject, makeEnvironmentProviders } from '@angular/core';

import { errorToString } from './logger.models';
import { LoggerService } from './logger.service';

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
