import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { type LogEntry, provideLogSink } from '@core/services/logger/logger.models';
import { LoggerService } from '@core/services/logger/logger.service';

import { AppErrorHandler, provideAppErrorHandler } from './app-error-handler';
import { errorToString } from './error-handling.models';

describe('AppErrorHandler', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('normalizes Error instances, strings, message objects, and unknown values via errorToString', () => {
    expect(errorToString(new Error('Boom'))).toBe('Boom');
    expect(errorToString('Plain message')).toBe('Plain message');
    expect(errorToString({ message: 'Object error' })).toBe('Object error');
    expect(errorToString({ code: 500 })).toBe('{"code":500}');
    expect(errorToString(null)).toBe('null');
    expect(errorToString(undefined)).toBe('undefined');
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
});
