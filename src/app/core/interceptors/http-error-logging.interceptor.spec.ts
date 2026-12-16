import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { LoggerService } from '@core/services/logger/logger.service';

import { httpErrorLoggingInterceptor } from './http-error-logging.interceptor';

describe('httpErrorLoggingInterceptor', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    TestBed.resetTestingModule();
  });

  it('logs HttpErrorResponse details to LoggerService and rethrows the error', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([httpErrorLoggingInterceptor])), provideHttpClientTesting()]
    });

    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);
    const logger = TestBed.inject(LoggerService);

    let caughtError: unknown;
    http.get('/api/items?page=1').subscribe({
      error: (err: unknown) => {
        caughtError = err;
      }
    });

    const req = httpTesting.expectOne('/api/items?page=1');
    req.flush('Server failure', { status: 500, statusText: 'Internal Server Error' });

    expect(caughtError).toBeInstanceOf(HttpErrorResponse);
    expect(logger.entries().length).toBe(1);
    expect(logger.entries()[0].level).toBe('error');
    expect(logger.entries()[0].category).toBe('http');
    expect(logger.entries()[0].message).toContain('HTTP 500 GET /api/items?page=1');
    expect(logger.entries()[0].context).toEqual(
      expect.objectContaining({
        method: 'GET',
        url: '/api/items?page=1',
        status: 500
      })
    );
  });

  it('does not log when HTTP requests succeed', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([httpErrorLoggingInterceptor])), provideHttpClientTesting()]
    });

    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);
    const logger = TestBed.inject(LoggerService);

    let result: unknown;
    http.get('/api/health').subscribe((data) => {
      result = data;
    });

    const req = httpTesting.expectOne('/api/health');
    req.flush({ ok: true });

    expect(result).toEqual({ ok: true });
    expect(logger.entries().length).toBe(0);
  });
});
