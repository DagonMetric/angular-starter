import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { LoggerService } from '@core/services/logger/logger.service';

export const httpErrorLoggingInterceptor: HttpInterceptorFn = (req, next) => {
  const logger = inject(LoggerService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        logger.error(
          `HTTP ${String(error.status)} ${req.method} ${req.urlWithParams}`,
          {
            method: req.method,
            url: req.urlWithParams,
            status: error.status,
            message: error.message
          },
          'http'
        );
      }

      return throwError(() => error);
    })
  );
};
