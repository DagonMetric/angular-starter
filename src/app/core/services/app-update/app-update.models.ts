import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import type { Observable } from 'rxjs';

export type AppUpdateStatus = 'idle' | 'update-ready' | 'unrecoverable';

export const DEFAULT_APP_UPDATE_CHECK_INTERVAL_MS = 1000 * 60 * 60 * 6; // 6 hours

export interface AppUpdateVersionEvent {
  readonly type: string;
}

export interface AppUpdateUnrecoverableEvent {
  readonly reason: string;
}

/**
 * Structural adapter compatible with Angular's `SwUpdate` without forcing `@angular/service-worker`
 * as a required dependency on non-PWA starter projects.
 */
export interface AppUpdateAdapter {
  readonly isEnabled: boolean;
  readonly versionUpdates: Observable<AppUpdateVersionEvent>;
  readonly unrecoverable: Observable<AppUpdateUnrecoverableEvent>;
  checkForUpdate(): Promise<boolean>;
  activateUpdate(): Promise<boolean>;
}

export interface AppUpdateConfig {
  readonly checkIntervalMs?: number;
  readonly notifyOnUpdate?: boolean;
  readonly updateReadyKey?: string;
  readonly updateFailedKey?: string;
  readonly reloadActionKey?: string;
}

export const APP_UPDATE_ADAPTER = new InjectionToken<AppUpdateAdapter>('APP_UPDATE_ADAPTER');

export const APP_UPDATE_CONFIG = new InjectionToken<AppUpdateConfig>('APP_UPDATE_CONFIG');

export function provideAppUpdateAdapter(factory: () => AppUpdateAdapter | null | undefined): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: APP_UPDATE_ADAPTER,
      useFactory: factory
    }
  ]);
}

export function provideAppUpdateConfig(config: AppUpdateConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: APP_UPDATE_CONFIG,
      useValue: config
    }
  ]);
}
