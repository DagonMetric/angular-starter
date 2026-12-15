import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID, Service, type Signal, computed, inject } from '@angular/core';

import { WINDOW } from '@core/tokens/browser-tokens';

import {
  APP_STATE_SLICE,
  type AppStatePatch,
  type AppStateQueryParams,
  type AppStateSlice,
  type AppStateSnapshot,
  type AppStateUpdateOptions
} from './app-state.models';

@Service()
export class AppStateService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly windowRef = inject(WINDOW);
  private readonly slices = inject(APP_STATE_SLICE, { optional: true }) ?? [];

  private readonly sliceMap = new Map<string, AppStateSlice>(this.slices.map((slice) => [slice.key, slice]));

  readonly sliceKeys: readonly string[] = this.slices.map((slice) => slice.key);

  readonly state = computed<AppStateSnapshot>(() => {
    const snapshot: Record<string, unknown> = {};
    for (const slice of this.slices) {
      snapshot[slice.key] = slice.value();
    }
    return snapshot;
  });

  constructor() {
    this.listenToCrossTabStorage();
  }

  hasSlice(key: string): boolean {
    return this.sliceMap.has(key);
  }

  select<T>(selector: (state: AppStateSnapshot) => T): Signal<T> {
    return computed(() => selector(this.state()));
  }

  selectSlice<T>(key: string): Signal<T | undefined> {
    const slice = this.sliceMap.get(key);
    return computed(() => (slice ? (slice.value() as T) : undefined));
  }

  patchSlice(key: string, value: unknown, options?: AppStateUpdateOptions): void {
    this.sliceMap.get(key)?.patch?.(value, options);
  }

  patchState(patch: AppStatePatch, options?: AppStateUpdateOptions): void {
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) {
        this.sliceMap.get(key)?.patch?.(value, options);
      }
    }
  }

  reset(options?: AppStateUpdateOptions): void {
    for (const slice of this.slices) {
      slice.reset?.(options);
    }
  }

  toQueryParams(): AppStateQueryParams {
    const params: Record<string, string> = {};
    for (const slice of this.slices) {
      if (slice.toQueryParams) {
        Object.assign(params, slice.toQueryParams());
      }
    }
    return params;
  }

  private listenToCrossTabStorage(): void {
    if (
      !isPlatformBrowser(this.platformId) ||
      !this.windowRef ||
      typeof this.windowRef.addEventListener !== 'function'
    ) {
      return;
    }

    const onStorage = (event: StorageEvent): void => {
      if (!event.key || event.newValue === null) {
        return;
      }

      for (const slice of this.slices) {
        slice.syncFromStorage?.(event.key, event.newValue);
      }
    };

    this.windowRef.addEventListener('storage', onStorage);
    this.destroyRef.onDestroy(() => {
      this.windowRef?.removeEventListener('storage', onStorage);
    });
  }
}
