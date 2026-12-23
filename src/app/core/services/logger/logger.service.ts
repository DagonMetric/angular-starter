import { Service, inject, signal } from '@angular/core';

import {
  type ActiveLogLevel,
  DEFAULT_LOG_MAX_ENTRIES,
  LOGGER_CONFIG,
  LOG_LEVEL_PRIORITY,
  LOG_SINK,
  type LogEntry,
  type LogEventParams,
  type LogLevel,
  type LogProviderFilterConfig,
  type LogSink,
  type PageViewEventParams,
  type TrackEventInfo,
  type TrackedEventRecord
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
  private readonly eventsSignal = signal<readonly TrackedEventRecord[]>([]);
  private readonly userIdSignal = signal<string | null>(null);
  private defaultEventProperties: Record<string, unknown> = {
    ...this.config?.defaultEventProperties
  };

  readonly entries = this.entriesSignal.asReadonly();
  readonly events = this.eventsSignal.asReadonly();
  readonly userId = this.userIdSignal.asReadonly();

  constructor() {
    if (Object.keys(this.defaultEventProperties).length > 0) {
      this.notifySinksDefaultEventProperties();
    }
  }

  log(level: ActiveLogLevel, message: string, context?: Readonly<Record<string, unknown>>, category?: string): void {
    const mergedContext = this.mergeLogContext(context);
    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      ...(category ? { category } : {}),
      ...(mergedContext ? { context: mergedContext } : {})
    };

    if (LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[this.minLevel] && this.maxEntries > 0) {
      this.entriesSignal.update((current) => {
        const next = [...current, entry];
        return next.length > this.maxEntries ? next.slice(next.length - this.maxEntries) : next;
      });
    }

    for (const sink of this.sinks) {
      if (!this.isLogLevelEnabledForSink(sink, level)) {
        continue;
      }

      try {
        sink.write(entry);
      } catch {
        // Isolate sink failures so logging never crashes the app
      }
    }
  }

  trace(message: string, context?: Readonly<Record<string, unknown>>, category?: string): void {
    this.log('trace', message, context, category);
  }

  debug(message: string, context?: Readonly<Record<string, unknown>>, category?: string): void {
    this.log('debug', message, context, category);
  }

  info(message: string, context?: Readonly<Record<string, unknown>>, category?: string): void {
    this.log('info', message, context, category);
  }

  warn(message: string, context?: Readonly<Record<string, unknown>>, category?: string): void {
    this.log('warn', message, context, category);
  }

  error(message: string, context?: Readonly<Record<string, unknown>>, category?: string): void {
    this.log('error', message, context, category);
  }

  fatal(message: string, context?: Readonly<Record<string, unknown>>, category?: string): void {
    this.log('fatal', message, context, category);
  }

  trackEvent(event: TrackEventInfo): void {
    const mergedParams = this.mergeEventParams(event.params);
    const enrichedEvent: TrackEventInfo = {
      name: event.name,
      params: mergedParams
    };

    if (this.isEventEnabledForFilter(this.config, event.name) && this.maxEntries > 0) {
      this.recordTrackedEvent(event.name, mergedParams);
    }

    for (const sink of this.sinks) {
      if (!sink.trackEvent || !this.isEventEnabledForSink(sink, event.name)) {
        continue;
      }

      try {
        sink.trackEvent(enrichedEvent);
      } catch {
        // Isolate sink failures
      }
    }
  }

  trackPageView(params: PageViewEventParams): void {
    const mergedParams: PageViewEventParams = {
      ...this.mergeEventParams(params),
      page_path: params.page_path
    };

    if (this.config?.trackPageViews !== false && this.maxEntries > 0) {
      this.recordTrackedEvent('page_view', mergedParams);
    }

    for (const sink of this.sinks) {
      if (!this.isPageViewEnabledForSink(sink)) {
        continue;
      }

      try {
        if (sink.trackPageView) {
          sink.trackPageView(mergedParams);
        } else if (sink.trackEvent) {
          sink.trackEvent({ name: 'page_view', params: mergedParams });
        }
      } catch {
        // Isolate sink failures
      }
    }
  }

  setUserId(userId: string | null): void {
    this.userIdSignal.set(userId);

    for (const sink of this.sinks) {
      if (!sink.setUserId) {
        continue;
      }

      try {
        sink.setUserId(userId);
      } catch {
        // Isolate sink failures
      }
    }
  }

  setDefaultEventProperties(properties: LogEventParams): void {
    this.defaultEventProperties = {
      ...this.defaultEventProperties,
      ...properties
    };

    this.notifySinksDefaultEventProperties();
  }

  async flush(): Promise<void> {
    await Promise.all(
      this.sinks.map(async (sink) => {
        if (!sink.flush) {
          return;
        }

        try {
          await sink.flush();
        } catch {
          // Isolate sink failures
        }
      })
    );
  }

  clear(): void {
    this.entriesSignal.set([]);
    this.eventsSignal.set([]);
  }

  private notifySinksDefaultEventProperties(): void {
    const snapshot: LogEventParams = { ...this.defaultEventProperties };

    for (const sink of this.sinks) {
      if (!sink.setDefaultEventProperties) {
        continue;
      }

      try {
        sink.setDefaultEventProperties(snapshot);
      } catch {
        // Isolate sink failures
      }
    }
  }

  private mergeLogContext(context?: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> | undefined {
    const hasDefaults = Object.keys(this.defaultEventProperties).length > 0;
    if (!hasDefaults && !context) {
      return undefined;
    }

    return {
      ...this.defaultEventProperties,
      ...context
    };
  }

  private notifySinksDefaultEventProperties(): void {
    const snapshot: LogEventParams = { ...this.defaultEventProperties };

    for (const sink of this.sinks) {
      if (!sink.setDefaultEventProperties) {
        continue;
      }

      try {
        sink.setDefaultEventProperties(snapshot);
      } catch {
        // Isolate sink failures
      }
    }
  }

  private mergeLogContext(context?: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> | undefined {
    const hasDefaults = Object.keys(this.defaultEventProperties).length > 0;
    if (!hasDefaults && !context) {
      return undefined;
    }

    return {
      ...this.defaultEventProperties,
      ...context
    };
  }

  private mergeEventParams(params?: LogEventParams): LogEventParams {
    const userId = this.userIdSignal();
    return {
      ...this.defaultEventProperties,
      ...(userId ? { user_id: userId } : {}),
      ...params
    };
  }

  private recordTrackedEvent(name: string, params: LogEventParams): void {
    const record: TrackedEventRecord = {
      name,
      params,
      timestamp: new Date().toISOString()
    };
    this.eventsSignal.update((current) => {
      const next = [...current, record];
      return next.length > this.maxEntries ? next.slice(next.length - this.maxEntries) : next;
    });
  }

  private isLogLevelEnabledForSink(sink: LogSink, level: ActiveLogLevel): boolean {
    const providerLevel = this.config?.providers?.[sink.name]?.minLevel ?? this.minLevel;
    return LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[providerLevel];
  }

  private isEventEnabledForSink(sink: LogSink, eventName: string): boolean {
    const providerConfig = this.config?.providers?.[sink.name];
    if (providerConfig?.trackEvents !== undefined) {
      return this.isEventEnabledForFilter(providerConfig, eventName);
    }
    return this.isEventEnabledForFilter(this.config, eventName);
  }

  private isPageViewEnabledForSink(sink: LogSink): boolean {
    const providerFlag = this.config?.providers?.[sink.name]?.trackPageViews;
    if (providerFlag !== undefined) {
      return providerFlag;
    }
    return this.config?.trackPageViews !== false;
  }

  private isEventEnabledForFilter(
    filterConfig: LogProviderFilterConfig | null | undefined,
    eventName: string
  ): boolean {
    const rule = filterConfig?.trackEvents;
    if (rule === undefined) {
      return true;
    }
    if (typeof rule === 'boolean') {
      return rule;
    }
    return Object.hasOwn(rule, eventName) ? rule[eventName] : true;
  }
}
