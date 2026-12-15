import { Service, inject, signal } from '@angular/core';

import {
  DEFAULT_LOG_MAX_ENTRIES,
  LOGGER_CONFIG,
  LOG_LEVEL_PRIORITY,
  LOG_SINK,
  type LogEntry,
  type LogLevel
} from './logger.models';

@Service()
export class LoggerService {
  private readonly config = inject(LOGGER_CONFIG, { optional: true });
  private readonly sinks = inject(LOG_SINK, { optional: true }) ?? [];

  readonly minLevel: LogLevel = this.config?.minLevel ?? 'info';
  readonly maxEntries: number =
    typeof this.config?.maxEntries === 'number' &&
    Number.isFinite(this.config.maxEntries) &&
    this.config.maxEntries >= 0
      ? Math.floor(this.config.maxEntries)
      : DEFAULT_LOG_MAX_ENTRIES;

  private readonly entriesSignal = signal<readonly LogEntry[]>([]);

  readonly entries = this.entriesSignal.asReadonly();

  log(level: LogLevel, message: string, context?: Readonly<Record<string, unknown>>): void {
    if (LOG_LEVEL_PRIORITY[level] < LOG_LEVEL_PRIORITY[this.minLevel]) {
      return;
    }

    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      ...(context ? { context } : {})
    };

    if (this.maxEntries > 0) {
      this.entriesSignal.update((current) => {
        const next = [...current, entry];
        return next.length > this.maxEntries ? next.slice(next.length - this.maxEntries) : next;
      });
    }

    for (const sink of this.sinks) {
      try {
        sink.write(entry);
      } catch {
        // Isolate sink failures so logging never crashes the app
      }
    }
  }

  debug(message: string, context?: Readonly<Record<string, unknown>>): void {
    this.log('debug', message, context);
  }

  info(message: string, context?: Readonly<Record<string, unknown>>): void {
    this.log('info', message, context);
  }

  warn(message: string, context?: Readonly<Record<string, unknown>>): void {
    this.log('warn', message, context);
  }

  error(message: string, context?: Readonly<Record<string, unknown>>): void {
    this.log('error', message, context);
  }

  fatal(message: string, context?: Readonly<Record<string, unknown>>): void {
    this.log('fatal', message, context);
  }

  clear(): void {
    this.entriesSignal.set([]);
  }
}
