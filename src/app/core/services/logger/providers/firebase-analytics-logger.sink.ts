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

export const FIREBASE_ANALYTICS_LOG_SINK_NAME = 'firebaseAnalytics';

export interface FirebaseAnalyticsAdapter {
  logEvent(eventName: string, eventParams?: LogEventParams): void;
  setUserId?(userId: string | null): void;
  setDefaultEventParameters?(properties: LogEventParams): void;
}

export interface FirebaseAnalyticsLogSinkOptions {
  readonly disabled?: boolean;
}

const MAX_EXCEPTION_DESCRIPTION_LENGTH = 150;

export function createFirebaseAnalyticsLogSink(
  adapter: FirebaseAnalyticsAdapter | null | undefined,
  options?: FirebaseAnalyticsLogSinkOptions
): LogSink {
  const activeAdapter = options?.disabled === true ? null : (adapter ?? null);
  let previousScreen: { screenName?: string; screenClass?: string } | undefined;

  return {
    name: FIREBASE_ANALYTICS_LOG_SINK_NAME,
    write(entry: LogEntry): void {
      if (!activeAdapter) {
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
        description
      };

      if (entry.level === 'error' || entry.level === 'fatal') {
        activeAdapter.logEvent('exception', {
          ...baseParams,
          fatal: entry.level === 'fatal'
        });
      } else {
        activeAdapter.logEvent('trace', baseParams);
      }
    },
    trackEvent(event: TrackEventInfo): void {
      if (!activeAdapter) {
        return;
      }

      activeAdapter.logEvent(event.name, event.params);
    },
    trackPageView(params: PageViewEventParams): void {
      if (!activeAdapter) {
        return;
      }

      const screenName = params.screen_name ?? params.page_path;
      const screenClass = params.screen_class;

      activeAdapter.logEvent('screen_view', {
        ...params,
        firebase_event_origin: 'auto',
        firebase_screen: screenName,
        ...(screenClass ? { firebase_screen_class: screenClass } : {}),
        ...(previousScreen?.screenName ? { firebase_previous_screen: previousScreen.screenName } : {}),
        ...(previousScreen?.screenClass ? { firebase_previous_class: previousScreen.screenClass } : {})
      });

      previousScreen = {
        screenName,
        screenClass
      };
    },
    setUserId(userId: string | null): void {
      if (!activeAdapter?.setUserId) {
        return;
      }

      activeAdapter.setUserId(userId);
    },
    setDefaultEventProperties(properties: LogEventParams): void {
      if (!activeAdapter?.setDefaultEventParameters) {
        return;
      }

      activeAdapter.setDefaultEventParameters(properties);
    },
    flush(): Promise<void> {
      return Promise.resolve();
    }
  };
}

export function provideFirebaseAnalyticsLogger(
  adapterFactory: () => FirebaseAnalyticsAdapter | null | undefined,
  options?: FirebaseAnalyticsLogSinkOptions
): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: LOG_SINK,
      multi: true,
      useFactory: (): LogSink => {
        const platformId = inject(PLATFORM_ID);
        if (options?.disabled === true || !isPlatformBrowser(platformId)) {
          return createFirebaseAnalyticsLogSink(null, { ...options, disabled: true });
        }

        return createFirebaseAnalyticsLogSink(adapterFactory(), options);
      }
    }
  ]);
}
