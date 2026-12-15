import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { AppStateService } from '@core/services/app-state/app-state.service';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { LanguageService } from '@core/services/language/language.service';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import { LOCAL_STORAGE, WINDOW } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { type ColorModeSliceState, type LanguageSliceState, provideAppStateSlices } from './app-state.config';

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

describe('provideAppStateSlices', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('keeps AppStateService and domain services in 100% single-source-of-truth sync', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: createMemoryStorage() },
        ...provideAppStateSlices()
      ]
    });

    const appState = TestBed.inject(AppStateService);
    const colorModeService = TestBed.inject(ColorModeService);
    const textSizeService = TestBed.inject(TextSizeService);
    const languageService = TestBed.inject(LanguageService);

    const languageSlice = appState.selectSlice<LanguageSliceState>('language');
    const colorModeSlice = appState.selectSlice<ColorModeSliceState>('colorMode');
    const textSizeSlice = appState.selectSlice<string>('textSize');

    // Direct domain service mutation reflects immediately in AppStateService
    colorModeService.setMode('dark');
    expect(colorModeSlice()?.mode).toBe('dark');
    expect(colorModeSlice()?.resolvedMode).toBe('dark');

    // AppStateService patchState delegates directly to domain services
    appState.patchState({ language: 'my', colorMode: 'light', textSize: 'large' }, { navigate: false });
    expect(languageService.language()).toBe('my');
    expect(colorModeService.mode()).toBe('light');
    expect(textSizeService.textSize()).toBe('large');
    expect(languageSlice()?.code).toBe('my');
    expect(textSizeSlice()).toBe('large');
    expect(appState.toQueryParams()).toEqual({ lang: 'my', 'color-mode': 'light', 'text-size': 'large' });

    // Reset restores defaults in all domain services
    appState.reset({ navigate: false });
    expect(languageService.language()).toBe('en');
    expect(colorModeService.mode()).toBe('system');
    expect(textSizeService.textSize()).toBe('default');
  });

  it('syncs slices on router query param navigation and cross-tab storage events without re-persisting', async () => {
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
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: storage },
        { provide: WINDOW, useValue: mockWindow },
        ...provideAppStateSlices()
      ]
    });

    const router = TestBed.inject(Router);
    const appState = TestBed.inject(AppStateService);

    await router.navigateByUrl('/about?lang=my&color-mode=dark&text-size=large');
    expect(appState.toQueryParams()).toEqual({ lang: 'my', 'color-mode': 'dark', 'text-size': 'large' });

    setItemSpy.mockClear();
    const storageHandler = listeners.get('storage');
    storageHandler?.({ key: 'test:color-mode', newValue: 'light' } as StorageEvent);
    storageHandler?.({ key: 'test:text-size', newValue: 'default' } as StorageEvent);
    storageHandler?.({ key: 'test:language', newValue: 'en' } as StorageEvent);

    expect(appState.toQueryParams()).toEqual({ lang: 'en', 'color-mode': 'light', 'text-size': 'default' });
    expect(setItemSpy).not.toHaveBeenCalled();
  });
});
