import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { LOCAL_STORAGE, WINDOW } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { AppStateService } from './app-state.service';

@Component({ selector: 'app-test-dummy', template: '' })
class TestDummyComponent {}

const createTestSiteConfig = (): SiteConfig => ({
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  layout: 'topbar-drawer',
  brand: {
    nameKey: 'brand.name',
    organizationName: 'Example Org',
    logoPath: '/icons/logo.svg',
    logoAltKey: 'brand.logoAlt',
    logoWidth: 32,
    logoHeight: 32
  },
  seo: { titleKey: 'seo.title', descriptionKey: 'seo.description' },
  defaultLanguage: 'en',
  supportedLanguages: [
    { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' },
    { code: 'my', nativeLabel: 'မြန်မာ', englishLabel: 'Myanmar', dir: 'ltr' }
  ],
  defaultColorMode: 'system',
  defaultTextSize: 'default',
  navigation: [],
  footerLinks: []
});

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear: () => {
      store.clear();
    },
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    }
  };
}

describe('AppStateService', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('exposes unified state snapshot and derived selectors', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: createMemoryStorage() }
      ]
    });

    const appState = TestBed.inject(AppStateService);
    const isDark = appState.select((state) => state.resolvedColorMode === 'dark');

    expect(appState.state()).toEqual({
      language: 'en',
      activeLanguageOption: { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' },
      colorMode: 'system',
      resolvedColorMode: 'light',
      textSize: 'default'
    });
    expect(isDark()).toBe(false);

    appState.setColorMode('dark');
    expect(isDark()).toBe(true);
  });

  it('patches multiple slices atomically, resets to defaults, and builds query params', () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const appState = TestBed.inject(AppStateService);

    appState.patchState({ language: 'my', colorMode: 'dark', textSize: 'large' }, { navigateLanguage: false });

    expect(appState.language()).toBe('my');
    expect(appState.colorMode()).toBe('dark');
    expect(appState.textSize()).toBe('large');
    expect(appState.toQueryParams()).toEqual({
      lang: 'my',
      colorMode: 'dark',
      textSize: 'large'
    });

    appState.reset({ navigateLanguage: false });

    expect(appState.language()).toBe('en');
    expect(appState.colorMode()).toBe('system');
    expect(appState.textSize()).toBe('default');
  });

  it('syncs state when navigating to a URL with multiple query params', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const appState = TestBed.inject(AppStateService);

    await router.navigateByUrl('/about?lang=my&colorMode=dark&textSize=large');

    expect(appState.language()).toBe('my');
    expect(appState.colorMode()).toBe('dark');
    expect(appState.textSize()).toBe('large');
  });

  it('syncs state across browser tabs via window storage events without re-persisting', () => {
    const listeners = new Map<string, (event: StorageEvent) => void>();
    const mockWindow = {
      addEventListener: (type: string, handler: (event: StorageEvent) => void) => {
        listeners.set(type, handler);
      },
      removeEventListener: vi.fn()
    } as unknown as Window;

    const storage = createMemoryStorage();
    const setItemSpy = vi.spyOn(storage, 'setItem');

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: storage },
        { provide: WINDOW, useValue: mockWindow }
      ]
    });

    const appState = TestBed.inject(AppStateService);
    const storageHandler = listeners.get('storage');
    expect(storageHandler).toBeDefined();

    storageHandler?.({ key: 'test:color-mode', newValue: 'dark' } as StorageEvent);
    storageHandler?.({ key: 'test:text-size', newValue: 'large' } as StorageEvent);
    storageHandler?.({ key: 'test:language', newValue: 'my' } as StorageEvent);

    expect(appState.colorMode()).toBe('dark');
    expect(appState.textSize()).toBe('large');
    expect(appState.language()).toBe('my');
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('initializes safely on SSR without window event listeners', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: null },
        { provide: WINDOW, useValue: null }
      ]
    });

    const appState = TestBed.inject(AppStateService);
    expect(appState.state().language).toBe('en');
    expect(appState.state().colorMode).toBe('system');
    expect(appState.state().textSize).toBe('default');
  });
});
