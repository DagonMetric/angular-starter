import { isPlatformBrowser } from '@angular/common';
import { type EnvironmentProviders, PLATFORM_ID, inject, makeEnvironmentProviders } from '@angular/core';

import {
  LOG_SINK,
  type LogEntry,
  type LogEventParams,
  type LogSink,
  type PageViewEventParams,
  type TrackEventInfo
} from '../logger.models';

export const CONSOLE_LOG_SINK_NAME = 'console';

export interface ConsoleLogSinkOptions {
  readonly disabled?: boolean;
  readonly browserOnly?: boolean;
}

export function createConsoleLogSink(options?: ConsoleLogSinkOptions): LogSink {
  const isDisabled = options?.disabled === true;

  return {
    name: CONSOLE_LOG_SINK_NAME,
    write(entry: LogEntry): void {
      if (isDisabled) {
        return;
      }

      const prefix = entry.category ? `[${entry.category}] ` : '';
      const message = `${prefix}${entry.message}`;

      if (entry.level === 'error' || entry.level === 'fatal') {
        if (entry.context) {
          // eslint-disable-next-line no-console
          console.error(message, entry.context);
        } else {
          // eslint-disable-next-line no-console
          console.error(message);
        }
      } else if (entry.level === 'warn') {
        if (entry.context) {
          // eslint-disable-next-line no-console
          console.warn(message, entry.context);
        } else {
          // eslint-disable-next-line no-console
          console.warn(message);
        }
      } else {
        if (entry.context) {
          // eslint-disable-next-line no-console
          console.log(message, entry.context);
        } else {
          // eslint-disable-next-line no-console
          console.log(message);
        }
      }
    },
    trackEvent(event: TrackEventInfo): void {
      if (isDisabled) {
        return;
      }

      // eslint-disable-next-line no-console
      console.log(`TRACK_EVENT: ${event.name}`, event.params ?? {});
    },
    trackPageView(params: PageViewEventParams): void {
      if (isDisabled) {
        return;
      }

      // eslint-disable-next-line no-console
      console.log('PAGE_VIEW:', params);
    },
    setUserId(userId: string | null): void {
      if (isDisabled) {
        return;
      }

      // eslint-disable-next-line no-console
      console.log('SET_USER_ID:', userId);
    },
    setDefaultEventProperties(properties: LogEventParams): void {
      if (isDisabled) {
        return;
      }

      // eslint-disable-next-line no-console
      console.log('SET_DEFAULT_EVENT_PROPERTIES:', properties);
    },
    flush(): Promise<void> {
      return Promise.resolve();
    }
  };
}

export function provideConsoleLogger(options?: ConsoleLogSinkOptions): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: LOG_SINK,
      multi: true,
      useFactory: (): LogSink => {
        const platformId = inject(PLATFORM_ID);
        const browserOnly = options?.browserOnly !== false;
        const disabled = options?.disabled === true || (browserOnly && !isPlatformBrowser(platformId));
        return createConsoleLogSink({ ...options, disabled });
      }
    }
  ]);
}
