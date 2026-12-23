import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  type LogEntry,
  type PageViewEventParams,
  type TrackEventInfo,
  provideLogSink,
  provideLoggerConfig
} from './logger.models';
import { LoggerService } from './logger.service';
import { provideConsoleLogger } from './providers/console-logger.sink';
import {
  type FirebaseAnalyticsAdapter,
  provideFirebaseAnalyticsLogger
} from './providers/firebase-analytics-logger.sink';
import { type GtagFunction, provideGtagLogger } from './providers/gtag-logger.sink';

describe('LoggerService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('records entries at or above minLevel and filters lower levels', () => {
    TestBed.configureTestingModule({
      providers: [provideLoggerConfig({ minLevel: 'warn' })]
    });

    const logger = TestBed.inject(LoggerService);

    logger.trace('trc');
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

  it('dispatches entries to multiple registered LOG_SINK providers, supports per-provider filters, and isolates errors', async () => {
    const captured: LogEntry[] = [];
    const trackedEvents: TrackEventInfo[] = [];
    const trackedViews: PageViewEventParams[] = [];
    const flushSpy = vi.fn().mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        provideLoggerConfig({
          minLevel: 'info',
          providers: {
            capturing: {
              minLevel: 'error',
              trackEvents: { blocked_event: false },
              trackPageViews: true
            }
          }
        }),
        provideLogSink({
          name: 'throwing',
          write: () => {
            throw new Error('sink failure');
          }
        }),
        provideLogSink({
          name: 'capturing',
          write: (entry) => {
            captured.push(entry);
          },
          trackEvent: (event) => {
            trackedEvents.push(event);
          },
          trackPageView: (params) => {
            trackedViews.push(params);
          },
          flush: flushSpy
        })
      ]
    });

    const logger = TestBed.inject(LoggerService);
    logger.setUserId('user-42');
    logger.setDefaultEventProperties({ app_version: '1.0.0' });

    logger.info('filtered out for capturing sink');
    logger.error('something failed', { code: 'E_TEST' });
    logger.trackEvent({ name: 'blocked_event' });
    logger.trackEvent({ name: 'change_color_mode', params: { color_mode: 'dark' } });
    logger.trackPageView({ page_path: '/about', page_title: 'About' });
    await logger.flush();

    expect(captured.length).toBe(1);
    expect(captured[0].level).toBe('error');
    expect(captured[0].context).toEqual({
      app_version: '1.0.0',
      code: 'E_TEST'
    });
    expect(trackedEvents.length).toBe(1);
    expect(trackedEvents[0].name).toBe('change_color_mode');
    expect(trackedEvents[0].params).toEqual({
      app_version: '1.0.0',
      user_id: 'user-42',
      color_mode: 'dark'
    });
    expect(trackedViews.length).toBe(1);
    expect(trackedViews[0].page_path).toBe('/about');
    expect(logger.userId()).toBe('user-42');
    expect(flushSpy).toHaveBeenCalledTimes(1);
  });

  it('supports provideConsoleLogger on browser and stays silent on SSR when browserOnly is true', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    TestBed.configureTestingModule({
      providers: [provideLoggerConfig({ minLevel: 'debug' }), provideConsoleLogger()]
    });

    const browserLogger = TestBed.inject(LoggerService);
    browserLogger.info('hello console');
    browserLogger.error('boom');
    browserLogger.trackEvent({ name: 'click_btn' });

    expect(logSpy).toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalled();

    logSpy.mockClear();
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }, provideConsoleLogger({ browserOnly: true })]
    });

    const serverLogger = TestBed.inject(LoggerService);
    serverLogger.info('ssr silent');
    expect(logSpy).not.toHaveBeenCalled();
  });

  it('supports provideGtagLogger for logs, events, page views, and userId', () => {
    const gtagSpy = vi.fn<GtagFunction>();

    TestBed.configureTestingModule({
      providers: [
        provideLoggerConfig({ minLevel: 'info' }),
        provideGtagLogger({ measurementId: 'G-TEST123', gtag: gtagSpy })
      ]
    });

    const logger = TestBed.inject(LoggerService);
    logger.setUserId('u-1');
    logger.setDefaultEventProperties({ app_id: 'angular-starter.dagonmetric.dev' });
    logger.error('api failure', undefined, 'http');
    logger.trackEvent({ name: 'change_language', params: { language: 'my' } });
    logger.trackPageView({ page_path: '/my/about', page_title: 'About' });

    expect(gtagSpy).toHaveBeenCalledWith('config', 'G-TEST123', { user_id: 'u-1', send_page_view: false });
    expect(gtagSpy).toHaveBeenCalledWith('config', 'G-TEST123', {
      app_id: 'angular-starter.dagonmetric.dev',
      send_page_view: false
    });
    expect(gtagSpy).toHaveBeenCalledWith(
      'event',
      'exception',
      expect.objectContaining({
        app_id: 'angular-starter.dagonmetric.dev',
        log_category: 'http',
        description: 'api failure',
        fatal: false,
        send_to: 'G-TEST123'
      })
    );
    expect(gtagSpy).toHaveBeenCalledWith(
      'event',
      'change_language',
      expect.objectContaining({ language: 'my', send_to: 'G-TEST123' })
    );
    expect(gtagSpy).toHaveBeenCalledWith(
      'event',
      'page_view',
      expect.objectContaining({ page_path: '/my/about', send_to: 'G-TEST123' })
    );
  });

  it('supports provideFirebaseAnalyticsLogger with previous screen tracking and exception mapping', () => {
    const logEventSpy = vi.fn();
    const setUserIdSpy = vi.fn();
    const setDefaultSpy = vi.fn();
    const adapter: FirebaseAnalyticsAdapter = {
      logEvent: logEventSpy,
      setUserId: setUserIdSpy,
      setDefaultEventParameters: setDefaultSpy
    };

    TestBed.configureTestingModule({
      providers: [provideLoggerConfig({ minLevel: 'info' }), provideFirebaseAnalyticsLogger(() => adapter)]
    });

    const logger = TestBed.inject(LoggerService);
    logger.setUserId('fb-user');
    logger.setDefaultEventProperties({ app_platform: 'web' });
    logger.fatal('crash');
    logger.trackPageView({ page_path: '/', screen_name: 'Home', screen_class: 'HomePage' });
    logger.trackPageView({ page_path: '/about', screen_name: 'About', screen_class: 'AboutPage' });

    expect(setUserIdSpy).toHaveBeenCalledWith('fb-user');
    expect(setDefaultSpy).toHaveBeenCalledWith({ app_platform: 'web' });
    expect(logEventSpy).toHaveBeenCalledWith(
      'exception',
      expect.objectContaining({ description: 'crash', fatal: true })
    );
    expect(logEventSpy).toHaveBeenCalledWith(
      'screen_view',
      expect.objectContaining({
        firebase_screen: 'About',
        firebase_screen_class: 'AboutPage',
        firebase_previous_screen: 'Home',
        firebase_previous_class: 'HomePage'
      })
    );
  });

  it('merges defaultEventProperties from LOGGER_CONFIG into all logs, events, page views, and sinks', () => {
    const captured: LogEntry[] = [];
    const trackedEvents: TrackEventInfo[] = [];
    const trackedViews: PageViewEventParams[] = [];
    const setDefaultSpy = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        provideLoggerConfig({
          minLevel: 'trace',
          defaultEventProperties: {
            app_id: 'angular-starter.dagonmetric.dev',
            app_version: '0.6.0'
          }
        }),
        provideLogSink({
          name: 'capturing',
          write: (entry) => {
            captured.push(entry);
          },
          trackEvent: (event) => {
            trackedEvents.push(event);
          },
          trackPageView: (params) => {
            trackedViews.push(params);
          },
          setDefaultEventProperties: setDefaultSpy
        })
      ]
    });

    const logger = TestBed.inject(LoggerService);

    expect(setDefaultSpy).toHaveBeenCalledWith({
      app_id: 'angular-starter.dagonmetric.dev',
      app_version: '0.6.0'
    });

    logger.debug('dbg without context');
    logger.warn('wrn with context', { feature: 'auth' });
    logger.error('err overriding version', { app_version: 'custom' });
    logger.trackEvent({ name: 'cta_click', params: { label: 'hero' } });
    logger.trackPageView({ page_path: '/about', page_title: 'About' });

    expect(captured.map((e) => e.context)).toEqual([
      { app_id: 'angular-starter.dagonmetric.dev', app_version: '0.6.0' },
      { app_id: 'angular-starter.dagonmetric.dev', app_version: '0.6.0', feature: 'auth' },
      { app_id: 'angular-starter.dagonmetric.dev', app_version: 'custom' }
    ]);
    expect(trackedEvents[0].params).toEqual({
      app_id: 'angular-starter.dagonmetric.dev',
      app_version: '0.6.0',
      label: 'hero'
    });
    expect(trackedViews[0]).toEqual(
      expect.objectContaining({
        app_id: 'angular-starter.dagonmetric.dev',
        app_version: '0.6.0',
        page_path: '/about',
        page_title: 'About'
      })
    );
  });
});
