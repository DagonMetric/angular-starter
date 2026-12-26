import { ErrorHandler, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { type LogEntry, provideLogSink } from '@core/services/logger/logger.models';
import { LoggerService } from '@core/services/logger/logger.service';
import type { NotificationOptions } from '@core/services/notification/notification.models';
import { NotificationService } from '@core/services/notification/notification.service';
import { NAVIGATOR, WINDOW } from '@core/tokens/browser-tokens';

import { AppErrorHandler, provideAppErrorHandler } from './app-error-handler';
import {
  DEFAULT_OFFLINE_NOTIFICATION_DURATION_MS,
  errorToString,
  isChunkLoadError,
  provideErrorHandlingConfig,
  unwrapError
} from './error-handling.models';

describe('AppErrorHandler', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('normalizes Error instances, rejection wrappers, strings, message objects, and unknown values', () => {
    const inner = new Error('Inner rejection');
    expect(unwrapError({ rejection: inner })).toBe(inner);
    expect(unwrapError({ reason: { rejection: 'Nested reason' } })).toBe('Nested reason');

    expect(errorToString(new Error('Boom'))).toBe('Boom');
    expect(errorToString({ reason: new Error('Promise boom') })).toBe('Promise boom');
    expect(errorToString('Plain message')).toBe('Plain message');
    expect(errorToString({ message: 'Object error' })).toBe('Object error');
    expect(errorToString({ code: 500 })).toBe('{"code":500}');
    expect(errorToString(null)).toBe('null');
    expect(errorToString(undefined)).toBe('undefined');
  });

  it('detects stale deployment chunk and dynamic import errors across browsers via isChunkLoadError', () => {
    expect(
      isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://app.test/chunk-AB12CD34.js'))
    ).toBe(true);
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError({ reason: new Error('Loading chunk 42 failed.') })).toBe(true);
    expect(isChunkLoadError({ name: 'ChunkLoadError', message: 'Chunk failed' })).toBe(true);
    expect(isChunkLoadError(new Error('Regular runtime exception'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });

  it('routes unhandled errors through AppErrorHandler to LoggerService.fatal', () => {
    const captured: LogEntry[] = [];

    TestBed.configureTestingModule({
      providers: [
        provideAppErrorHandler(),
        provideLogSink({
          name: 'test',
          write: (entry) => {
            captured.push(entry);
          }
        })
      ]
    });

    const errorHandler = TestBed.inject(ErrorHandler);
    const logger = TestBed.inject(LoggerService);

    expect(errorHandler).toBeInstanceOf(AppErrorHandler);

    const boom = new Error('Unhandled boom');
    errorHandler.handleError(boom);

    expect(logger.entries().length).toBe(1);
    expect(logger.entries()[0].level).toBe('fatal');
    expect(logger.entries()[0].message).toBe('Unhandled boom');
    expect(captured.length).toBe(1);
  });

  it('prompts update reload once via NotificationService when server is reachable on chunk load error', async () => {
    const reloadSpy = vi.fn();
    const fetchSpy = vi.fn(() => Promise.resolve({ status: 200 }));
    let capturedOptions: NotificationOptions | undefined;
    const showKeySpy = vi.fn((_key: string, options?: NotificationOptions) => {
      capturedOptions = options;
      return null;
    });

    TestBed.configureTestingModule({
      providers: [
        provideAppErrorHandler(),
        {
          provide: WINDOW,
          useValue: {
            location: { href: 'https://app.test/', reload: reloadSpy },
            fetch: fetchSpy
          }
        },
        { provide: NAVIGATOR, useValue: { onLine: true } },
        { provide: NotificationService, useValue: { showKey: showKeySpy } }
      ]
    });

    const errorHandler = TestBed.inject(ErrorHandler);
    const logger = TestBed.inject(LoggerService);

    const chunkError = new TypeError('Failed to fetch dynamically imported module: https://app.test/chunk-ABCD1234.js');
    errorHandler.handleError(chunkError);
    // Second concurrent chunk failure should not spam duplicate probes or snackbars
    errorHandler.handleError(chunkError);

    await vi.waitFor(() => {
      expect(showKeySpy).toHaveBeenCalledTimes(1);
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://app.test/',
      expect.objectContaining({
        method: 'HEAD',
        cache: 'no-store'
      })
    );
    expect(showKeySpy).toHaveBeenCalledWith(
      'common.updateAvailable',
      expect.objectContaining({
        kind: 'info',
        durationMs: 0,
        actionLabelKey: 'common.reload'
      })
    );
    expect(logger.events().some((e) => e.name === 'chunk_load_error' && e.params['server_reachable'] === true)).toBe(
      true
    );

    capturedOptions?.onAction?.();
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('shows connection error notification when browser is offline or server is unreachable and resets on dismiss', async () => {
    const chunkError = new TypeError('Failed to fetch dynamically imported module: http://localhost:4200/chunk-1.js');

    // Case 1: Stopped dev server / network failure (navigator.onLine === true, fetch rejects)
    const dismissed$ = new Subject<void>();
    const fetchRejectSpy = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    const showKeySpy = vi.fn(() => ({ afterDismissed: () => dismissed$.asObservable() }));

    TestBed.configureTestingModule({
      providers: [
        provideAppErrorHandler(),
        {
          provide: WINDOW,
          useValue: {
            location: { href: 'http://localhost:4200/', reload: vi.fn() },
            fetch: fetchRejectSpy
          }
        },
        { provide: NAVIGATOR, useValue: { onLine: true } },
        { provide: NotificationService, useValue: { showKey: showKeySpy } }
      ]
    });

    const errorHandler = TestBed.inject(ErrorHandler);
    const logger = TestBed.inject(LoggerService);

    errorHandler.handleError(chunkError);

    await vi.waitFor(() => {
      expect(showKeySpy).toHaveBeenCalledTimes(1);
    });

    expect(showKeySpy).toHaveBeenCalledWith(
      'common.connectionError',
      expect.objectContaining({
        kind: 'error',
        durationMs: DEFAULT_OFFLINE_NOTIFICATION_DURATION_MS,
        actionLabelKey: 'common.reload'
      })
    );
    expect(logger.events().some((e) => e.name === 'chunk_load_error' && e.params['server_reachable'] === false)).toBe(
      true
    );

    // Dismissing the snackbar re-enables prompting on future failures
    dismissed$.next();
    errorHandler.handleError(chunkError);
    await vi.waitFor(() => {
      expect(showKeySpy).toHaveBeenCalledTimes(2);
    });

    // Case 2: Browser reports offline (skips fetch probe)
    TestBed.resetTestingModule();
    const skippedFetchSpy = vi.fn(() => Promise.resolve({ status: 200 }));
    const offlineShowKeySpy = vi.fn(() => null);
    TestBed.configureTestingModule({
      providers: [
        provideAppErrorHandler(),
        {
          provide: WINDOW,
          useValue: {
            location: { href: 'https://app.test/', reload: vi.fn() },
            fetch: skippedFetchSpy
          }
        },
        { provide: NAVIGATOR, useValue: { onLine: false } },
        { provide: NotificationService, useValue: { showKey: offlineShowKeySpy } }
      ]
    });

    TestBed.inject(ErrorHandler).handleError(chunkError);
    await vi.waitFor(() => {
      expect(offlineShowKeySpy).toHaveBeenCalledTimes(1);
    });
    expect(skippedFetchSpy).not.toHaveBeenCalled();
    expect(offlineShowKeySpy).toHaveBeenCalledWith(
      'common.connectionError',
      expect.objectContaining({
        kind: 'error',
        durationMs: DEFAULT_OFFLINE_NOTIFICATION_DURATION_MS,
        actionLabelKey: 'common.reload'
      })
    );

    // Case 3: Server returns 5xx error (e.g., 503 Service Unavailable)
    TestBed.resetTestingModule();
    const serverErrorShowKeySpy = vi.fn(() => null);
    TestBed.configureTestingModule({
      providers: [
        provideAppErrorHandler(),
        {
          provide: WINDOW,
          useValue: {
            location: { href: 'https://app.test/', reload: vi.fn() },
            fetch: vi.fn(() => Promise.resolve({ status: 503 }))
          }
        },
        { provide: NAVIGATOR, useValue: { onLine: true } },
        { provide: NotificationService, useValue: { showKey: serverErrorShowKeySpy } }
      ]
    });

    TestBed.inject(ErrorHandler).handleError(chunkError);
    await vi.waitFor(() => {
      expect(serverErrorShowKeySpy).toHaveBeenCalledTimes(1);
    });
    expect(serverErrorShowKeySpy).toHaveBeenCalledWith(
      'common.connectionError',
      expect.objectContaining({
        kind: 'error',
        durationMs: DEFAULT_OFFLINE_NOTIFICATION_DURATION_MS,
        actionLabelKey: 'common.reload'
      })
    );
  });

  it('suppresses chunk reload prompt on SSR or when disabled via provideErrorHandlingConfig', () => {
    const showKeySpy = vi.fn(() => null);
    const chunkError = new TypeError('Importing a module script failed.');

    // Case 1: Server platform (SSR)
    TestBed.configureTestingModule({
      providers: [
        provideAppErrorHandler(),
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: NAVIGATOR, useValue: { onLine: true } },
        { provide: NotificationService, useValue: { showKey: showKeySpy } }
      ]
    });
    TestBed.inject(ErrorHandler).handleError(chunkError);
    expect(showKeySpy).not.toHaveBeenCalled();

    // Case 2: Explicitly disabled via provideErrorHandlingConfig
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideAppErrorHandler(),
        provideErrorHandlingConfig({ notifyOnChunkError: false }),
        { provide: NAVIGATOR, useValue: { onLine: true } },
        { provide: NotificationService, useValue: { showKey: showKeySpy } }
      ]
    });
    TestBed.inject(ErrorHandler).handleError(chunkError);
    expect(showKeySpy).not.toHaveBeenCalled();
  });
});
