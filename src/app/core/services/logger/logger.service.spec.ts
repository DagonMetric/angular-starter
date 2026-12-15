import { TestBed } from '@angular/core/testing';

import { type LogEntry, provideLogSink, provideLoggerConfig } from './logger.models';
import { LoggerService } from './logger.service';

describe('LoggerService', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('records entries at or above minLevel and filters lower levels', () => {
    TestBed.configureTestingModule({
      providers: [provideLoggerConfig({ minLevel: 'warn' })]
    });

    const logger = TestBed.inject(LoggerService);

    logger.debug('dbg');
    logger.info('inf');
    logger.warn('wrn', { feature: 'auth' });
    logger.error('err');
    logger.fatal('ftl');

    expect(logger.entries().map((e) => e.level)).toEqual(['warn', 'error', 'fatal']);
    expect(logger.entries()[0].context).toEqual({ feature: 'auth' });

    logger.clear();
    expect(logger.entries()).toEqual([]);
  });

  it('caps in-memory entries to maxEntries', () => {
    TestBed.configureTestingModule({
      providers: [provideLoggerConfig({ minLevel: 'debug', maxEntries: 2 })]
    });

    const logger = TestBed.inject(LoggerService);
    logger.info('first');
    logger.info('second');
    logger.info('third');

    expect(logger.entries().map((e) => e.message)).toEqual(['second', 'third']);
  });

  it('dispatches entries to multiple registered LOG_SINK providers and isolates sink errors', () => {
    const captured: LogEntry[] = [];

    TestBed.configureTestingModule({
      providers: [
        provideLogSink({
          write: () => {
            throw new Error('sink failure');
          }
        }),
        provideLogSink({
          write: (entry) => {
            captured.push(entry);
          }
        })
      ]
    });

    const logger = TestBed.inject(LoggerService);
    logger.error('something failed', { code: 'E_TEST' });

    expect(captured.length).toBe(1);
    expect(captured[0].level).toBe('error');
    expect(captured[0].message).toBe('something failed');
    expect(captured[0].context).toEqual({ code: 'E_TEST' });
  });
});
