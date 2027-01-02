import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';

import { type PageViewEventParams, type TrackEventInfo, provideLogSink } from '@core/services/logger/logger.models';
import { WINDOW } from '@core/tokens/browser-tokens';
import { type AppCoreConfig, provideAppCoreConfig } from '@core/tokens/app-core-config.token';

import { provideScreenTrackingConfig } from './screen-tracking.models';
import { ScreenTrackingService } from './screen-tracking.service';

@Component({ selector: 'app-home-stub-page', template: '' })
class HomeStubPage {}

@Component({ selector: 'app-about-stub-page', template: '' })
class AboutStubPage {}

@Component({ selector: 'app-minified-stub-page', template: '' })
class MinifiedStubPage {}

Object.defineProperty(MinifiedStubPage, 'name', { value: 'e' });

@Component({ selector: 'app-custom-report-page', template: '' })
class CustomReportPage {}

// eslint-disable-next-line @angular-eslint/use-component-selector
@Component({ template: '' })
class SelectorlessStubPage {}

// eslint-disable-next-line @angular-eslint/use-component-selector
@Component({ template: '', host: { 'data-stub': 'mangled' } })
class MangledSelectorlessStubPage {}

Object.defineProperty(MangledSelectorlessStubPage, 'name', { value: 'e' });

const createTestAppCoreConfig = (overrides?: Partial<AppCoreConfig>): AppCoreConfig => ({
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  titleKey: 'site.title',
  descriptionKey: 'site.description',
  organizationNameKey: 'site.organizationName',
  defaultLanguage: 'en',
  supportedLanguages: [{ code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' }],
  defaultColorMode: 'system',
  defaultTextSize: 'default',
  ...overrides
});

describe('ScreenTrackingService', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('tracks page views automatically on Router NavigationEnd with screen_class and title', async () => {
    const pageViews: PageViewEventParams[] = [];

    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideRouter([
          { path: '', component: HomeStubPage, data: { screenName: 'Home' } },
          { path: 'about', component: AboutStubPage }
        ]),
        provideLogSink({
          name: 'test',
          write: () => undefined,
          trackPageView: (params) => {
            pageViews.push(params);
          }
        })
      ]
    });

    const title = TestBed.inject(Title);
    const router = TestBed.inject(Router);
    const tracking = TestBed.inject(ScreenTrackingService);

    title.setTitle('Home | Starter');
    await router.navigateByUrl('/');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(pageViews.length).toBe(1);
    expect(pageViews[0].page_path).toBe('/');
    expect(pageViews[0].page_title).toBe('Home | Starter');
    expect(pageViews[0].screen_name).toBe('Home');
    expect(pageViews[0].screen_class).toBe('HomeStubPage');
    expect(tracking.lastTrackedPageView()?.page_path).toBe('/');

    title.setTitle('About | Starter');
    await router.navigateByUrl('/about');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(pageViews.length).toBe(2);
    expect(pageViews[1].page_path).toBe('/about');
    expect(pageViews[1].screen_name).toBe('/about');
    expect(pageViews[1].screen_class).toBe('AboutStubPage');
  });

  it('deduplicates consecutive identical paths by default and respects setEnabled(false)', () => {
    const pageViews: PageViewEventParams[] = [];
    const events: TrackEventInfo[] = [];

    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideLogSink({
          name: 'test',
          write: () => undefined,
          trackPageView: (params) => {
            pageViews.push(params);
          },
          trackEvent: (event) => {
            events.push(event);
          }
        })
      ]
    });

    const tracking = TestBed.inject(ScreenTrackingService);

    expect(tracking.trackCurrentPage('/about')).not.toBeNull();
    expect(tracking.trackCurrentPage('/about')).toBeNull();
    expect(pageViews.length).toBe(1);

    tracking.trackEvent('click_cta', { button: 'hero' });
    expect(events.length).toBe(1);
    expect(events[0].name).toBe('click_cta');

    tracking.setEnabled(false);
    expect(tracking.trackCurrentPage('/contact')).toBeNull();
    tracking.trackEvent('ignored_event');
    expect(pageViews.length).toBe(1);
    expect(events.length).toBe(1);
  });

  it('supports deduplicateConsecutivePaths: false and is SSR-safe on server platform', () => {
    const pageViews: PageViewEventParams[] = [];

    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideScreenTrackingConfig({ deduplicateConsecutivePaths: false }),
        provideLogSink({
          name: 'test',
          write: () => undefined,
          trackPageView: (params) => {
            pageViews.push(params);
          }
        })
      ]
    });

    const browserTracking = TestBed.inject(ScreenTrackingService);
    browserTracking.trackCurrentPage('/about');
    browserTracking.trackCurrentPage('/about');
    expect(pageViews.length).toBe(2);

    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }, provideAppCoreConfig(createTestAppCoreConfig())]
    });

    const serverTracking = TestBed.inject(ScreenTrackingService);
    expect(serverTracking.trackCurrentPage('/')).toBeNull();
  });

  it('cancels pending page view timer and flushes logger when destroyed', async () => {
    const pageViews: PageViewEventParams[] = [];
    const flushSpy = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideRouter([{ path: 'about', component: AboutStubPage }]),
        provideLogSink({
          name: 'test',
          write: () => undefined,
          trackPageView: (params) => {
            pageViews.push(params);
          },
          flush: flushSpy
        })
      ]
    });

    const router = TestBed.inject(Router);
    TestBed.inject(ScreenTrackingService);

    await router.navigateByUrl('/about');
    TestBed.resetTestingModule();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(pageViews.length).toBe(0);
    expect(flushSpy).toHaveBeenCalledTimes(1);
  });

  it('resolves minification-safe screen_class from route data, component selector, and non-mangled fallback', async () => {
    const pageViews: PageViewEventParams[] = [];

    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideRouter([
          { path: 'explicit', component: MinifiedStubPage, data: { screenClass: 'ExplicitOrderPage' } },
          { path: 'minified', component: MinifiedStubPage },
          { path: 'selectorless', component: SelectorlessStubPage },
          { path: 'mangled', component: MangledSelectorlessStubPage }
        ]),
        provideLogSink({
          name: 'test',
          write: () => undefined,
          trackPageView: (params) => {
            pageViews.push(params);
          }
        })
      ]
    });

    const router = TestBed.inject(Router);
    TestBed.inject(ScreenTrackingService);

    await router.navigateByUrl('/explicit');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(pageViews[0].screen_class).toBe('ExplicitOrderPage');

    await router.navigateByUrl('/minified');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(pageViews[1].screen_class).toBe('MinifiedStubPage');

    await router.navigateByUrl('/selectorless');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(pageViews[2].screen_class).toBe('SelectorlessStubPage');

    await router.navigateByUrl('/mangled');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(pageViews[3].screen_class).toBeUndefined();

    TestBed.resetTestingModule();

    const customPrefixViews: PageViewEventParams[] = [];
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideScreenTrackingConfig({ selectorPrefix: 'app-custom' }),
        provideRouter([{ path: 'report', component: CustomReportPage }]),
        provideLogSink({
          name: 'test',
          write: () => undefined,
          trackPageView: (params) => {
            customPrefixViews.push(params);
          }
        })
      ]
    });

    const customRouter = TestBed.inject(Router);
    TestBed.inject(ScreenTrackingService);

    await customRouter.navigateByUrl('/report');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(customPrefixViews[0].screen_class).toBe('ReportPage');
  });

  it('falls back to window.location.origin or normalized path when siteUrl is omitted', () => {
    const originFallbackViews: PageViewEventParams[] = [];

    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig({ siteUrl: undefined })),
        { provide: WINDOW, useValue: { location: { origin: 'https://runtime.test/', pathname: '/about' } } },
        provideLogSink({
          name: 'test',
          write: () => undefined,
          trackPageView: (params) => {
            originFallbackViews.push(params);
          }
        })
      ]
    });

    const originTracking = TestBed.inject(ScreenTrackingService);
    const originResult = originTracking.trackCurrentPage('/about');
    expect(originResult?.page_location).toBe('https://runtime.test/about');
    expect(originFallbackViews[0].page_location).toBe('https://runtime.test/about');

    TestBed.resetTestingModule();

    const pathFallbackViews: PageViewEventParams[] = [];
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig({ siteUrl: undefined })),
        { provide: WINDOW, useValue: null },
        provideLogSink({
          name: 'test',
          write: () => undefined,
          trackPageView: (params) => {
            pathFallbackViews.push(params);
          }
        })
      ]
    });

    const pathTracking = TestBed.inject(ScreenTrackingService);
    const pathResult = pathTracking.trackCurrentPage('pricing');
    expect(pathResult?.page_location).toBe('/pricing');
    expect(pathFallbackViews[0].page_location).toBe('/pricing');

    TestBed.resetTestingModule();

    const configuredViews: PageViewEventParams[] = [];
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig({ siteUrl: 'https://example.test/' })),
        { provide: WINDOW, useValue: null },
        provideLogSink({
          name: 'test',
          write: () => undefined,
          trackPageView: (params) => {
            configuredViews.push(params);
          }
        })
      ]
    });

    const configuredTracking = TestBed.inject(ScreenTrackingService);
    const configuredResult = configuredTracking.trackCurrentPage('/about');
    expect(configuredResult?.page_location).toBe('https://example.test/about');
    expect(configuredViews[0].page_location).toBe('https://example.test/about');
  });
});
