import { PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WINDOW } from '@core/tokens/browser-tokens';

import { provideAppStateSlice } from './app-state.models';
import { AppStateService } from './app-state.service';

describe('AppStateService', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('composes registered slices as a single source of truth via state(), selectSlice(), and select()', () => {
    const themeSignal = signal<'light' | 'dark'>('light');
    const countSignal = signal<number>(1);

    TestBed.configureTestingModule({
      providers: [
        provideAppStateSlice(() => ({
          key: 'theme',
          value: themeSignal.asReadonly()
        })),
        provideAppStateSlice(() => ({
          key: 'count',
          value: countSignal.asReadonly()
        }))
      ]
    });

    const appState = TestBed.inject(AppStateService);
    const theme = appState.selectSlice<'light' | 'dark'>('theme');
    const missing = appState.selectSlice<string>('unknown');
    const isDarkAndHigh = appState.select((state) => state['theme'] === 'dark' && Number(state['count']) > 1);

    expect(appState.sliceKeys).toEqual(['theme', 'count']);
    expect(appState.hasSlice('theme')).toBe(true);
    expect(appState.hasSlice('unknown')).toBe(false);
    expect(appState.state()).toEqual({ theme: 'light', count: 1 });
    expect(theme()).toBe('light');
    expect(missing()).toBeUndefined();
    expect(isDarkAndHigh()).toBe(false);

    // Direct mutation on the underlying owner signal reflects immediately (Single Source of Truth)
    themeSignal.set('dark');
    countSignal.set(2);

    expect(appState.state()).toEqual({ theme: 'dark', count: 2 });
    expect(theme()).toBe('dark');
    expect(isDarkAndHigh()).toBe(true);
  });

  it('delegates patchSlice(), patchState(), toQueryParams(), and reset() to registered slices', () => {
    const modeSignal = signal<'light' | 'dark'>('light');
    const scaleSignal = signal<'default' | 'large'>('default');
    const lastOptions: unknown[] = [];

    TestBed.configureTestingModule({
      providers: [
        provideAppStateSlice<'light' | 'dark'>(() => ({
          key: 'mode',
          value: modeSignal.asReadonly(),
          patch: (next, options) => {
            modeSignal.set(next);
            lastOptions.push(options);
          },
          reset: () => {
            modeSignal.set('light');
          },
          toQueryParams: () => ({ mode: modeSignal() })
        })),
        provideAppStateSlice<'default' | 'large'>(() => ({
          key: 'scale',
          value: scaleSignal.asReadonly(),
          patch: (next, options) => {
            scaleSignal.set(next);
            lastOptions.push(options);
          },
          reset: () => {
            scaleSignal.set('default');
          },
          toQueryParams: () => ({ scale: scaleSignal() })
        }))
      ]
    });

    const appState = TestBed.inject(AppStateService);

    appState.patchSlice('mode', 'dark', { persist: false });
    expect(modeSignal()).toBe('dark');
    expect(lastOptions).toEqual([{ persist: false }]);

    appState.patchState({ mode: 'light', scale: 'large', ignored: 'noop', undefinedKey: undefined });
    expect(appState.state()).toEqual({ mode: 'light', scale: 'large' });
    expect(appState.toQueryParams()).toEqual({ mode: 'light', scale: 'large' });

    appState.reset();
    expect(appState.state()).toEqual({ mode: 'light', scale: 'default' });
  });

  it('forwards cross-tab window storage events to registered slices and cleans up on destroy', () => {
    const listeners = new Map<string, (event: StorageEvent) => void>();
    const removeEventListener = vi.fn();
    const mockWindow = {
      addEventListener: (type: string, handler: (event: StorageEvent) => void) => {
        listeners.set(type, handler);
      },
      removeEventListener
    } as unknown as Window;

    const syncedSignal = signal<string>('initial');

    TestBed.configureTestingModule({
      providers: [
        { provide: WINDOW, useValue: mockWindow },
        provideAppStateSlice(() => ({
          key: 'pref',
          value: syncedSignal.asReadonly(),
          syncFromStorage: (key, newValue) => {
            if (key === 'app:pref') {
              syncedSignal.set(newValue);
            }
          }
        }))
      ]
    });

    const appState = TestBed.inject(AppStateService);
    const storageHandler = listeners.get('storage');
    expect(storageHandler).toBeDefined();

    // Ignored events
    storageHandler?.({ key: null, newValue: 'ignored' } as StorageEvent);
    storageHandler?.({ key: 'app:pref', newValue: null } as StorageEvent);
    expect(appState.selectSlice<string>('pref')()).toBe('initial');

    // Valid event
    storageHandler?.({ key: 'app:pref', newValue: 'updated' } as StorageEvent);
    expect(appState.selectSlice<string>('pref')()).toBe('updated');

    TestBed.resetTestingModule();
    expect(removeEventListener).toHaveBeenCalledWith('storage', storageHandler);
  });

  it('initializes cleanly when no slices are registered', () => {
    TestBed.configureTestingModule({});

    const appState = TestBed.inject(AppStateService);

    expect(appState.sliceKeys).toEqual([]);
    expect(appState.state()).toEqual({});
    expect(appState.toQueryParams()).toEqual({});
    expect(() => {
      appState.patchState({ any: 'value' });
    }).not.toThrow();
    expect(() => {
      appState.reset();
    }).not.toThrow();
  });

  it('initializes safely on SSR without attaching window event listeners', () => {
    const valueSignal = signal<string>('ssr-default');

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: WINDOW, useValue: null },
        provideAppStateSlice(() => ({
          key: 'mode',
          value: valueSignal.asReadonly()
        }))
      ]
    });

    const appState = TestBed.inject(AppStateService);

    expect(appState.state()).toEqual({ mode: 'ssr-default' });
  });
});
