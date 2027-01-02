import { PlatformLocation } from '@angular/common';
import { Component, DOCUMENT, PLATFORM_ID, REQUEST } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { LoggerService } from '@core/services/logger/logger.service';
import { LOCAL_STORAGE, WINDOW } from '@core/tokens/browser-tokens';
import { type AppCoreConfig, provideAppCoreConfig } from '@core/tokens/app-core-config.token';

import { provideColorModeConfig } from './color-mode.models';
import { ColorModeService } from './color-mode.service';

@Component({ selector: 'app-test-dummy', template: '' })
class TestDummyComponent {}

const createTestAppCoreConfig = (defaultColorMode: AppCoreConfig['defaultColorMode'] = 'system'): AppCoreConfig => ({
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  titleKey: 'site.title',
  descriptionKey: 'site.description',
  organizationNameKey: 'site.organizationName',
  defaultLanguage: 'en',
  supportedLanguages: [{ code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' }],
  defaultColorMode,
  defaultTextSize: 'default'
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

describe('ColorModeService', () => {
  const clearCookies = (): void => {
    document.cookie = 'test%3Acolor-mode=; Path=/; Max-Age=0; SameSite=Lax';
    document.cookie = 'custom.theme=; Path=/; Max-Age=0; SameSite=Lax';
  };

  beforeEach(() => {
    clearCookies();
  });

  afterEach(() => {
    clearCookies();
    TestBed.resetTestingModule();
  });

  it('initializes from APP_CORE_CONFIG default and applies data-color-mode to documentElement', () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig('system')),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const service = TestBed.inject(ColorModeService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.mode()).toBe('system');
    expect(doc.documentElement.getAttribute('data-color-mode')).toBe('system');
  });

  it('restores valid persisted color mode from storage', () => {
    const storage = createMemoryStorage({ 'test:color-mode': 'dark' });
    TestBed.configureTestingModule({
      providers: [provideAppCoreConfig(createTestAppCoreConfig('light')), { provide: LOCAL_STORAGE, useValue: storage }]
    });

    const service = TestBed.inject(ColorModeService);

    expect(service.mode()).toBe('dark');
    expect(service.resolvedMode()).toBe('dark');
  });

  it('prioritizes URL query param over storage on init (including SSR) and persists in browser', () => {
    const storage = createMemoryStorage({ 'test:color-mode': 'light' });
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig('system')),
        { provide: LOCAL_STORAGE, useValue: storage },
        {
          provide: PlatformLocation,
          useValue: {
            pathname: '/',
            search: '?color-mode=dark',
            getBaseHrefFromDOM: () => '/',
            onPopState: () => () => undefined,
            onHashChange: () => () => undefined
          }
        }
      ]
    });

    const service = TestBed.inject(ColorModeService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.mode()).toBe('dark');
    expect(doc.documentElement.getAttribute('data-color-mode')).toBe('dark');
    expect(storage.getItem('test:color-mode')).toBe('dark');
  });

  it('reads query param safely during SSR without touching localStorage', () => {
    const storage = createMemoryStorage({ 'test:color-mode': 'light' });
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideAppCoreConfig(createTestAppCoreConfig('system')),
        { provide: LOCAL_STORAGE, useValue: storage },
        {
          provide: PlatformLocation,
          useValue: {
            pathname: '/',
            search: '?color-mode=dark',
            getBaseHrefFromDOM: () => '/',
            onPopState: () => () => undefined,
            onHashChange: () => () => undefined
          }
        }
      ]
    });

    const service = TestBed.inject(ColorModeService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.mode()).toBe('dark');
    expect(doc.documentElement.getAttribute('data-color-mode')).toBe('dark');
    expect(storage.getItem('test:color-mode')).toBe('light');
  });

  it('restores preference from SSR REQUEST Cookie header without query params', () => {
    const mockRequest = new Request('https://example.test/', {
      headers: { cookie: 'test%3Acolor-mode=dark' }
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: REQUEST, useValue: mockRequest },
        provideAppCoreConfig(createTestAppCoreConfig('light'))
      ]
    });

    const service = TestBed.inject(ColorModeService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.mode()).toBe('dark');
    expect(doc.documentElement.getAttribute('data-color-mode')).toBe('dark');
  });

  it('syncs mode when navigating to a URL with color-mode query param and updates URL on setMode', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig('light')),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(ColorModeService);

    await router.navigateByUrl('/about?color-mode=dark');
    expect(service.mode()).toBe('dark');
    expect(storage.getItem('test:color-mode')).toBe('dark');

    service.setMode('light');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.url).toBe('/about?color-mode=light');
  });

  it('matches color-mode query param keys and values case-insensitively', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig('light')),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(ColorModeService);

    await router.navigateByUrl('/about?COLOR-MODE=DARK');
    expect(service.mode()).toBe('dark');
    expect(storage.getItem('test:color-mode')).toBe('dark');

    service.setMode('light');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.url).toBe('/about?color-mode=light');
  });

  it('supports configurable storageKey and queryParam via provideColorModeConfig', async () => {
    const storage = createMemoryStorage({ 'custom.theme': 'dark' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig('light')),
        provideColorModeConfig({ storageKey: 'custom.theme', queryParam: 'theme' }),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(ColorModeService);

    expect(service.storageKey).toBe('custom.theme');
    expect(service.queryParam).toBe('theme');
    expect(service.mode()).toBe('dark');

    await router.navigateByUrl('/about?THEME=LIGHT');
    expect(service.mode()).toBe('light');
    expect(storage.getItem('custom.theme')).toBe('light');

    service.setMode('system');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.url).toBe('/about?theme=system');
  });

  it('supports persist: false and explicit syncQueryParam: true options', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig('light')),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(ColorModeService);

    await router.navigateByUrl('/about');
    service.setMode('dark', { persist: false, syncQueryParam: true });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(service.mode()).toBe('dark');
    expect(storage.getItem('test:color-mode')).toBeNull();
    expect(router.url).toBe('/about?color-mode=dark');
  });

  it('persists updates and cycles through light -> dark -> system', () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [provideAppCoreConfig(createTestAppCoreConfig('light')), { provide: LOCAL_STORAGE, useValue: storage }]
    });

    const service = TestBed.inject(ColorModeService);
    const doc = TestBed.inject(DOCUMENT);

    service.cycleMode();
    expect(service.mode()).toBe('dark');
    expect(storage.getItem('test:color-mode')).toBe('dark');
    expect(doc.documentElement.getAttribute('data-color-mode')).toBe('dark');

    service.cycleMode();
    expect(service.mode()).toBe('system');

    service.cycleMode();
    expect(service.mode()).toBe('light');
  });

  it('reacts to OS prefers-color-scheme changes when in system mode', () => {
    let changeHandler: ((event: MediaQueryListEvent) => void) | undefined;
    const mockMediaQueryList = {
      matches: false,
      addEventListener: (_type: string, handler: (event: MediaQueryListEvent) => void) => {
        changeHandler = handler;
      },
      removeEventListener: vi.fn()
    };

    const mockWindow = {
      matchMedia: () => mockMediaQueryList
    } as unknown as Window;

    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig('system')),
        { provide: LOCAL_STORAGE, useValue: createMemoryStorage() },
        { provide: WINDOW, useValue: mockWindow }
      ]
    });

    const service = TestBed.inject(ColorModeService);
    expect(service.resolvedMode()).toBe('light');

    changeHandler?.({ matches: true } as MediaQueryListEvent);
    expect(service.resolvedMode()).toBe('dark');
  });

  it('syncs meta color-scheme and optional themeColors on mode and OS preference changes', () => {
    let changeHandler: ((event: MediaQueryListEvent) => void) | undefined;
    const mockMediaQueryList = {
      matches: false,
      addEventListener: (_type: string, handler: (event: MediaQueryListEvent) => void) => {
        changeHandler = handler;
      },
      removeEventListener: vi.fn()
    };

    const mockWindow = {
      matchMedia: () => mockMediaQueryList
    } as unknown as Window;

    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig('system')),
        provideColorModeConfig({ themeColors: { light: '#ffffff', dark: '#101418' } }),
        { provide: LOCAL_STORAGE, useValue: createMemoryStorage() },
        { provide: WINDOW, useValue: mockWindow }
      ]
    });

    const service = TestBed.inject(ColorModeService);
    const doc = TestBed.inject(DOCUMENT);

    expect(doc.head.querySelector('meta[name="color-scheme"]')?.getAttribute('content')).toBe('light dark');
    expect(doc.head.querySelector('meta[name="theme-color"]:not([media])')?.getAttribute('content')).toBe('#ffffff');

    changeHandler?.({ matches: true } as MediaQueryListEvent);
    expect(doc.head.querySelector('meta[name="theme-color"]:not([media])')?.getAttribute('content')).toBe('#101418');

    service.setMode('light');
    expect(doc.head.querySelector('meta[name="color-scheme"]')?.getAttribute('content')).toBe('light');
    expect(doc.head.querySelector('meta[name="theme-color"]:not([media])')?.getAttribute('content')).toBe('#ffffff');
  });

  it('reads theme colors from media-qualified theme-color meta tags (preserving data-theme-color from appearance-init)', () => {
    const lightMeta = document.createElement('meta');
    lightMeta.setAttribute('name', 'theme-color');
    lightMeta.setAttribute('content', '#121316');
    lightMeta.setAttribute('data-theme-color', '#faf9fd');
    lightMeta.setAttribute('media', '(prefers-color-scheme: light)');

    const darkMeta = document.createElement('meta');
    darkMeta.setAttribute('name', 'theme-color');
    darkMeta.setAttribute('content', '#121316');
    darkMeta.setAttribute('data-theme-color', '#121316');
    darkMeta.setAttribute('media', '(prefers-color-scheme: dark)');

    document.head.appendChild(lightMeta);
    document.head.appendChild(darkMeta);

    try {
      TestBed.configureTestingModule({
        providers: [
          provideAppCoreConfig(createTestAppCoreConfig('system')),
          { provide: LOCAL_STORAGE, useValue: createMemoryStorage() }
        ]
      });

      const service = TestBed.inject(ColorModeService);

      expect(lightMeta.getAttribute('content')).toBe('#faf9fd');
      expect(darkMeta.getAttribute('content')).toBe('#121316');

      service.setMode('dark');
      expect(lightMeta.getAttribute('content')).toBe('#121316');
      expect(darkMeta.getAttribute('content')).toBe('#121316');

      service.setMode('light');
      expect(lightMeta.getAttribute('content')).toBe('#faf9fd');
      expect(darkMeta.getAttribute('content')).toBe('#faf9fd');

      service.setMode('system');
      expect(lightMeta.getAttribute('content')).toBe('#faf9fd');
      expect(darkMeta.getAttribute('content')).toBe('#121316');
    } finally {
      lightMeta.remove();
      darkMeta.remove();
    }
  });

  it('cleans up color-mode query param after applying when cleanupQueryParam is true', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig('light')),
        provideColorModeConfig({ cleanupQueryParam: true }),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(ColorModeService);

    await router.navigateByUrl('/about?color-mode=dark&foo=bar');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(service.mode()).toBe('dark');
    expect(storage.getItem('test:color-mode')).toBe('dark');
    expect(router.url).toBe('/about?foo=bar');
  });

  it('tracks color mode changes only when trackEvent is true and supports custom eventName', () => {
    // Default: trackEvent is disabled
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig('light')),
        { provide: LOCAL_STORAGE, useValue: createMemoryStorage() }
      ]
    });

    const defaultService = TestBed.inject(ColorModeService);
    const defaultLogger = TestBed.inject(LoggerService);
    defaultService.setMode('dark');
    expect(defaultLogger.events()).toEqual([]);

    // Enabled with custom eventName
    clearCookies();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig('light')),
        provideColorModeConfig({ trackEvent: true, eventName: 'theme_changed' }),
        { provide: LOCAL_STORAGE, useValue: createMemoryStorage() }
      ]
    });

    const trackedService = TestBed.inject(ColorModeService);
    const trackedLogger = TestBed.inject(LoggerService);
    expect(trackedService.eventName).toBe('theme_changed');

    trackedService.setMode('dark');
    trackedService.setMode('dark'); // unchanged: should not track again
    expect(trackedLogger.events().length).toBe(1);
    expect(trackedLogger.events()[0]?.name).toBe('theme_changed');
    expect(trackedLogger.events()[0]?.params).toMatchObject({ color_mode: 'dark' });
  });
});
