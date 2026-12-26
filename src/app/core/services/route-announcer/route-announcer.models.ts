import type { AriaLivePoliteness } from '@angular/cdk/a11y';
import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export interface RouteAnnouncerConfig {
  /** Whether automatic route announcements are enabled. Defaults to `true`. */
  readonly enabled?: boolean;
  /** ARIA live region politeness level. Defaults to `'polite'`. */
  readonly politeness?: AriaLivePoliteness;
  /** Skip announcing the initial page load navigation. Defaults to `true`. */
  readonly skipInitialNavigation?: boolean;
  /** Announce query-param / fragment-only navigations on the same pathname. Defaults to `false`. */
  readonly announceQueryChanges?: boolean;
  /** Optional formatter to customize the announced message from the resolved page title. */
  readonly formatMessage?: (pageTitle: string, path: string) => string;
}

export const ROUTE_ANNOUNCER_CONFIG = new InjectionToken<RouteAnnouncerConfig>('ROUTE_ANNOUNCER_CONFIG');

export function provideRouteAnnouncerConfig(config: RouteAnnouncerConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: ROUTE_ANNOUNCER_CONFIG,
      useValue: config
    }
  ]);
}
