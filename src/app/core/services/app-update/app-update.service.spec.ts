import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { provideTranslations } from '@core/services/language/language.models';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import {
  type AppUpdateAdapter,
  type AppUpdateUnrecoverableEvent,
  type AppUpdateVersionEvent,
  provideAppUpdateAdapter,
  provideAppUpdateConfig
} from './app-update.models';
import { AppUpdateService } from './app-update.service';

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
  supportedLanguages: [{ code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' }],
  defaultColorMode: 'system',
  defaultTextSize: 'default',
  navigation: [],
  footerLinks: []
});

describe('AppUpdateService', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('activates VERSION_READY updates, logs, and notifies user with reload action', async () => {
    const versionUpdates$ = new Subject<AppUpdateVersionEvent>();
    const unrecoverable$ = new Subject<AppUpdateUnrecoverableEvent>();
    const checkSpy = vi.fn().mockResolvedValue(true);
    const activateSpy = vi.fn().mockResolvedValue(true);
    const snackOpenSpy = vi.fn().mockReturnValue({ onAction: () => new Subject<void>().asObservable() });

    const adapter: AppUpdateAdapter = {
      isEnabled: true,
      versionUpdates: versionUpdates$.asObservable(),
      unrecoverable: unrecoverable$.asObservable(),
      checkForUpdate: checkSpy,
      activateUpdate: activateSpy
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        provideTranslations({
          en: {
            'common.updateAvailable': 'Update ready',
            'common.updateFailed': 'Update failed',
            'common.reload': 'Reload'
          }
        }),
        provideAppUpdateAdapter(() => adapter),
        provideAppUpdateConfig({ checkIntervalMs: 60_000 }),
        { provide: LOCAL_STORAGE, useValue: null },
        { provide: MatSnackBar, useValue: { open: snackOpenSpy, dismiss: vi.fn() } }
      ]
    });

    const service = TestBed.inject(AppUpdateService);
    const notification = TestBed.inject(NotificationService);
    const logger = TestBed.inject(LoggerService);

    expect(service.isEnabled).toBe(true);
    expect(service.status()).toBe('idle');

    service.start();
    versionUpdates$.next({ type: 'VERSION_READY' });
    await Promise.resolve();

    expect(activateSpy).toHaveBeenCalledTimes(1);
    expect(service.status()).toBe('update-ready');
    expect(notification.lastNotification()?.message).toBe('Update ready');
    expect(logger.events().some((e) => e.name === 'app_update_ready')).toBe(true);

    unrecoverable$.next({ reason: 'hash mismatch' });
    expect(service.status()).toBe('unrecoverable');
    expect(notification.lastNotification()?.message).toBe('Update failed');

    service.stop();
  });

  it('stays cleanly disabled on SSR or when no adapter is provided', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(AppUpdateService);
    expect(service.isEnabled).toBe(false);
    expect(await service.checkForUpdate()).toBe(false);
  });

  it('logs activation errors without terminating versionUpdates subscription', async () => {
    const versionUpdates$ = new Subject<AppUpdateVersionEvent>();
    const unrecoverable$ = new Subject<AppUpdateUnrecoverableEvent>();
    const activateSpy = vi.fn().mockRejectedValueOnce(new Error('activate failed')).mockResolvedValueOnce(true);

    const adapter: AppUpdateAdapter = {
      isEnabled: true,
      versionUpdates: versionUpdates$.asObservable(),
      unrecoverable: unrecoverable$.asObservable(),
      checkForUpdate: vi.fn().mockResolvedValue(true),
      activateUpdate: activateSpy
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        provideAppUpdateAdapter(() => adapter),
        provideAppUpdateConfig({ notifyOnUpdate: false }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(AppUpdateService);
    const logger = TestBed.inject(LoggerService);

    service.start();
    versionUpdates$.next({ type: 'VERSION_READY' });
    await Promise.resolve();
    await Promise.resolve();

    expect(service.status()).toBe('idle');
    expect(logger.entries().some((e) => e.level === 'error' && e.category === 'app-update')).toBe(true);

    // Subsequent update still activates because the stream stayed alive
    versionUpdates$.next({ type: 'VERSION_READY' });
    await Promise.resolve();
    await Promise.resolve();

    expect(activateSpy).toHaveBeenCalledTimes(2);
    expect(service.status()).toBe('update-ready');
    service.stop();
  });
});
