import { ErrorHandler, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { type LogEntry, provideLogSink } from '@core/services/logger/logger.models';
import { LoggerService } from '@core/services/logger/logger.service';
import type { NotificationOptions } from '@core/services/notification/notification.models';
import { NotificationService } from '@core/services/notification/notification.service';
import { NAVIGATOR, WINDOW } from '@core/tokens/browser-tokens';

import { AppErrorHandler, provideAppErrorHandler } from './app-error-handler';
import { errorToString, isChunkLoadError, provideErrorHandlingConfig, unwrapError } from './error-handling.models';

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

  it('prompts reload once via NotificationService and reloads window on online chunk load error', () => {
    const reloadSpy = vi.fn();
    let capturedOptions: NotificationOptions | undefined;
    const showKeySpy = vi.fn((_key: string, options?: NotificationOptions) => {
      capturedOptions = options;
      return null;
    });

    TestBed.configureTestingModule({
      providers: [
        provideAppErrorHandler(),
        { provide: WINDOW, useValue: { location: { reload: reloadSpy } } },
        { provide: NAVIGATOR, useValue: { onLine: true } },
        { provide: NotificationService, useValue: { showKey: showKeySpy } }
      ]
    });

    const errorHandler = TestBed.inject(ErrorHandler);
    const logger = TestBed.inject(LoggerService);

    const chunkError = new TypeError('Failed to fetch dynamically imported module: https://app.test/chunk-ABCD1234.js');
    errorHandler.handleError(chunkError);
    // Second concurrent chunk failure should not spam duplicate snackbars
    errorHandler.handleError(chunkError);

    expect(showKeySpy).toHaveBeenCalledTimes(1);
    expect(showKeySpy).toHaveBeenCalledWith(
      'common.updateAvailable',
      expect.objectContaining({
        kind: 'info',
        durationMs: 0,
        actionLabelKey: 'common.reload'
      })
    );
    expect(logger.events().some((e) => e.name === 'chunk_load_error')).toBe(true);

    capturedOptions?.onAction?.();
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('suppresses chunk reload prompt when offline, on SSR, or disabled via provideErrorHandlingConfig', () => {
    const showKeySpy = vi.fn(() => null);
    const chunkError = new TypeError('Importing a module script failed.');

    // Case 1: Offline browser
    TestBed.configureTestingModule({
      providers: [
        provideAppErrorHandler(),
        { provide: NAVIGATOR, useValue: { onLine: false } },
        { provide: NotificationService, useValue: { showKey: showKeySpy } }
      ]
    });
    TestBed.inject(ErrorHandler).handleError(chunkError);
    expect(showKeySpy).not.toHaveBeenCalled();

    // Case 2: Server platform (SSR)
    TestBed.resetTestingModule();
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

    // Case 3: Explicitly disabled via provideErrorHandlingConfig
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
