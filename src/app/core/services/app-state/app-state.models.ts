import { InjectionToken, type Provider, type Signal } from '@angular/core';

export type AppStateSnapshot = Readonly<Record<string, unknown>>;

export type AppStatePatch = Readonly<Record<string, unknown>>;

export type AppStateQueryParams = Readonly<Record<string, string>>;

export interface AppStateUpdateOptions {
  persist?: boolean;
  syncQueryParam?: boolean;
  navigate?: boolean;
}

export interface AppStateSlice<TValue = unknown, TPatch = TValue> {
  readonly key: string;
  readonly value: Signal<TValue>;
  patch?(value: TPatch, options?: AppStateUpdateOptions): void;
  reset?(options?: AppStateUpdateOptions): void;
  toQueryParams?(): AppStateQueryParams;
  syncFromStorage?(storageKey: string, newValue: string): void;
}

export const APP_STATE_SLICE = new InjectionToken<readonly AppStateSlice[]>('APP_STATE_SLICE');

export function provideAppStateSlice<TValue = unknown, TPatch = TValue>(
  factory: () => AppStateSlice<TValue, TPatch>
): Provider {
  return {
    provide: APP_STATE_SLICE,
    useFactory: factory,
    multi: true
  };
}
