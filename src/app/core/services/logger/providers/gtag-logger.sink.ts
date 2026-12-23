import { isPlatformBrowser } from '@angular/common';
import { type EnvironmentProviders, PLATFORM_ID, inject, makeEnvironmentProviders } from '@angular/core';

import { WINDOW } from '@core/tokens/browser-tokens';

import {
  LOG_SINK,
  type LogEntry,
  type LogEventParams,
  type LogSink,
  type PageViewEventParams,
  type TrackEventInfo
} from '../logger.models';

export const GTAG_LOG_SINK_NAME = 'gtag';

export type GtagFunction = (
  command: 'config' | 'event' | 'set',
  targetOrEvent: string,
  params?: LogEventParams
) => void;

export interface GtagLogSinkOptions {
  readonly measurementId: string;
  readonly disabled?: boolean;
  readonly gtag?: GtagFunction;
}

const MAX_EXCEPTION_DESCRIPTION_LENGTH = 150;

function resolveGlobalGtag(windowRef: Window | null): GtagFunction | undefined {
  const candidate = (windowRef as { gtag?: GtagFunction } | null)?.gtag;
  return typeof candidate === 'function' ? candidate : undefined;
}

export function createGtagLogSink(options: GtagLogSinkOptions, getGtag?: () => GtagFunction | undefined): LogSink {
  const measurementId = options.measurementId.trim();
  const isDisabled = options.disabled === true || !measurementId;
  const resolveGtag = (): GtagFunction | undefined => (isDisabled ? undefined : (options.gtag ?? getGtag?.()));

  return {
    name: GTAG_LOG_SINK_NAME,
    write(entry: LogEntry): void {
      const gtag = resolveGtag();
      if (!gtag) {
        return;
      }

      const description =
        entry.message.length > MAX_EXCEPTION_DESCRIPTION_LENGTH
          ? entry.message.slice(0, MAX_EXCEPTION_DESCRIPTION_LENGTH)
          : entry.message;

      const baseParams: Record<string, unknown> = {
        ...entry.context,
        ...(entry.category ? { log_category: entry.category } : {}),
        event_category: 'log',
        log_level: entry.level,
        description,
        send_to: measurementId
      };

      if (entry.level === 'error' || entry.level === 'fatal') {
        gtag('event', 'exception', {
          ...baseParams,
          fatal: entry.level === 'fatal'
        });
      } else {
        gtag('event', 'trace', baseParams);
      }
    },
    trackEvent(event: TrackEventInfo): void {
      const gtag = resolveGtag();
      if (!gtag) {
        return;
      }

      gtag('event', event.name, {
        ...event.params,
        send_to: measurementId
      });
    },
    trackPageView(params: PageViewEventParams): void {
      const gtag = resolveGtag();
      if (!gtag) {
        return;
      }

      gtag('event', 'page_view', {
        ...params,
        send_to: measurementId
      });
    },
    setUserId(userId: string | null): void {
      const gtag = resolveGtag();
      if (!gtag) {
        return;
      }

      gtag('config', measurementId, { user_id: userId, send_page_view: false });
    },
    setDefaultEventProperties(properties: LogEventParams): void {
      const gtag = resolveGtag();
      if (!gtag) {
        return;
      }

      gtag('config', measurementId, { ...properties, send_page_view: false });
    },
    flush(): Promise<void> {
      return Promise.resolve();
    }
  };
}

export function provideGtagLogger(options: GtagLogSinkOptions): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: LOG_SINK,
      multi: true,
      useFactory: (): LogSink => {
        const platformId = inject(PLATFORM_ID);
        const windowRef = inject(WINDOW);
        const disabled = options.disabled === true || !isPlatformBrowser(platformId);
        return createGtagLogSink({ ...options, disabled }, () => resolveGlobalGtag(windowRef));
      }
    }
  ]);
}
