import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal' | 'none';

export type ActiveLogLevel = Exclude<LogLevel, 'none'>;

export const LOG_LEVEL_PRIORITY: Readonly<Record<LogLevel, number>> = {
  trace: 0,
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  fatal: 50,
  none: 100
};

export const DEFAULT_LOG_MAX_ENTRIES = 100;

export type LogEventParams = Readonly<Record<string, unknown>>;

export interface TrackEventInfo {
  readonly name: string;
  readonly params?: LogEventParams;
}

export interface PageViewEventParams {
  readonly page_path: string;
  readonly page_title?: string;
  readonly page_location?: string;
  readonly screen_name?: string;
  readonly screen_class?: string;
  readonly language?: string;
  readonly [key: string]: unknown;
}

export interface LogEntry {
  readonly level: ActiveLogLevel;
  readonly message: string;
  readonly timestamp: string;
  readonly category?: string;
  readonly context?: Readonly<Record<string, unknown>>;
}

export interface TrackedEventRecord {
  readonly name: string;
  readonly params: LogEventParams;
  readonly timestamp: string;
}

export interface LogProviderFilterConfig {
  readonly minLevel?: LogLevel;
  readonly trackEvents?: boolean | Readonly<Record<string, boolean>>;
  readonly trackPageViews?: boolean;
}

export interface LoggerConfig extends LogProviderFilterConfig {
  readonly maxEntries?: number;
  readonly defaultEventProperties?: LogEventParams;
  readonly providers?: Readonly<Record<string, LogProviderFilterConfig>>;
}

export interface LogSink {
  readonly name: string;
  write(entry: LogEntry): void;
  trackEvent?(event: TrackEventInfo): void;
  trackPageView?(params: PageViewEventParams): void;
  setUserId?(userId: string | null): void;
  setDefaultEventProperties?(properties: LogEventParams): void;
  flush?(): Promise<void>;
}

export const LOGGER_CONFIG = new InjectionToken<LoggerConfig>('LOGGER_CONFIG');

export const LOG_SINK = new InjectionToken<readonly LogSink[]>('LOG_SINK');

export function provideLoggerConfig(config: LoggerConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: LOGGER_CONFIG,
      useValue: config
    }
  ]);
}

export function provideLogSink(sink: LogSink): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: LOG_SINK,
      useValue: sink,
      multi: true
    }
  ]);
}
