import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

export const LOG_LEVEL_PRIORITY: Readonly<Record<LogLevel, number>> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  fatal: 50
};

export const DEFAULT_LOG_MAX_ENTRIES = 100;

export interface LogEntry {
  readonly level: LogLevel;
  readonly message: string;
  readonly timestamp: string;
  readonly context?: Readonly<Record<string, unknown>>;
}

export interface LogSink {
  write(entry: LogEntry): void;
}

export interface LoggerConfig {
  readonly minLevel?: LogLevel;
  readonly maxEntries?: number;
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

export function errorToString(error: unknown): string {
  if (error instanceof Error) {
    return error.message || error.name;
  }

  if (typeof error === 'string') {
    return error;
  }

  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }

  if (error === null) {
    return 'null';
  }

  if (error === undefined) {
    return 'undefined';
  }

  if (
    typeof error === 'number' ||
    typeof error === 'boolean' ||
    typeof error === 'bigint' ||
    typeof error === 'symbol'
  ) {
    return String(error);
  }

  try {
    const serialized = JSON.stringify(error);
    return typeof serialized === 'string' ? serialized : 'Unknown error';
  } catch {
    return 'Unknown error';
  }
}
