import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';

import { provideRouteAnnouncerConfig } from './route-announcer.models';
import { RouteAnnouncerService } from './route-announcer.service';

@Component({ selector: 'app-dummy-home', template: '<p>Home</p>' })
class DummyHomeComponent {}

@Component({ selector: 'app-dummy-about', template: '<p>About</p>' })
class DummyAboutComponent {}

describe('RouteAnnouncerService', () => {
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('skips initial navigation, announces subsequent route titles politely, and ignores query-only changes by default', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const announceSpy = vi.fn().mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: DummyHomeComponent },
          { path: 'about', component: DummyAboutComponent }
        ]),
        { provide: LiveAnnouncer, useValue: { announce: announceSpy } }
      ]
    });

    const title = TestBed.inject(Title);
    const router = TestBed.inject(Router);
    const service = TestBed.inject(RouteAnnouncerService);

    title.setTitle('Home | Starter');
    await router.navigateByUrl('/');
    vi.runAllTimers();
    expect(announceSpy).not.toHaveBeenCalled();

    title.setTitle('About | Starter');
    await router.navigateByUrl('/about');
    vi.runAllTimers();
    expect(announceSpy).toHaveBeenCalledWith('About | Starter', 'polite');
    expect(service.lastAnnouncement()).toBe('About | Starter');

    announceSpy.mockClear();
    await router.navigateByUrl('/about?color-mode=dark#top');
    vi.runAllTimers();
    expect(announceSpy).not.toHaveBeenCalled();
  });

  it('supports custom formatMessage, politeness, skipInitialNavigation: false, and announceQueryChanges: true', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const announceSpy = vi.fn().mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: DummyHomeComponent },
          { path: 'about', component: DummyAboutComponent }
        ]),
        provideRouteAnnouncerConfig({
          politeness: 'assertive',
          skipInitialNavigation: false,
          announceQueryChanges: true,
          formatMessage: (pageTitle, path) => `Navigated to ${pageTitle} (${path})`
        }),
        { provide: LiveAnnouncer, useValue: { announce: announceSpy } }
      ]
    });

    const title = TestBed.inject(Title);
    const router = TestBed.inject(Router);
    TestBed.inject(RouteAnnouncerService);

    title.setTitle('Home');
    await router.navigateByUrl('/');
    vi.runAllTimers();
    expect(announceSpy).toHaveBeenCalledWith('Navigated to Home (/)', 'assertive');

    announceSpy.mockClear();
    await router.navigateByUrl('/?tab=2');
    vi.runAllTimers();
    expect(announceSpy).toHaveBeenCalledWith('Navigated to Home (/?tab=2)', 'assertive');
  });

  it('respects setEnabled(false) and stays silent during SSR', () => {
    const announceSpy = vi.fn().mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: LiveAnnouncer, useValue: { announce: announceSpy } }
      ]
    });

    const serverService = TestBed.inject(RouteAnnouncerService);
    expect(serverService.announceCurrentRoute('/about')).toBeNull();
    serverService.announce('Should not announce');
    expect(announceSpy).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: LiveAnnouncer, useValue: { announce: announceSpy } }]
    });

    const browserService = TestBed.inject(RouteAnnouncerService);
    browserService.setEnabled(false);
    expect(browserService.enabled()).toBe(false);
    browserService.announce('Muted');
    expect(announceSpy).not.toHaveBeenCalled();

    browserService.setEnabled(true);
    browserService.announce('Ready');
    expect(announceSpy).toHaveBeenCalledWith('Ready', 'polite');
    expect(browserService.lastAnnouncement()).toBe('Ready');
  });
});
