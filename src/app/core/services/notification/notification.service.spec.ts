import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { provideTranslations } from '@core/services/language/language.models';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { provideNotificationConfig } from './notification.models';
import { NotificationService } from './notification.service';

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

describe('NotificationService', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('opens MatSnackBar with politeness, panelClass, localized keys, and invokes onAction callback', () => {
    const action$ = new Subject<void>();
    const openSpy = vi.fn().mockReturnValue({ onAction: () => action$.asObservable() });
    const dismissSpy = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        provideTranslations({
          en: { 'msg.saved': 'Saved {{item}}', 'action.undo': 'Undo' }
        }),
        provideNotificationConfig({ defaultDurationMs: 3000, horizontalPosition: 'end', verticalPosition: 'top' }),
        { provide: LOCAL_STORAGE, useValue: null },
        { provide: MatSnackBar, useValue: { open: openSpy, dismiss: dismissSpy } }
      ]
    });

    const service = TestBed.inject(NotificationService);
    const onUndo = vi.fn();

    service.showKey('msg.saved', { kind: 'success', actionLabelKey: 'action.undo', onAction: onUndo }, { item: 'Doc' });

    expect(service.lastNotification()?.message).toBe('Saved Doc');
    expect(service.lastNotification()?.kind).toBe('success');
    expect(openSpy).toHaveBeenCalledWith(
      'Saved Doc',
      'Undo',
      expect.objectContaining({
        duration: 3000,
        politeness: 'polite',
        horizontalPosition: 'end',
        verticalPosition: 'top',
        panelClass: ['app-snackbar--success']
      })
    );

    action$.next();
    expect(onUndo).toHaveBeenCalledTimes(1);

    service.error('Network down');
    expect(openSpy).toHaveBeenLastCalledWith(
      'Network down',
      undefined,
      expect.objectContaining({ politeness: 'assertive', panelClass: ['app-snackbar--error'] })
    );

    service.dismiss();
    expect(dismissSpy).toHaveBeenCalledTimes(1);
  });

  it('is SSR-safe on server platform without opening MatSnackBar', () => {
    const openSpy = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: null },
        { provide: MatSnackBar, useValue: { open: openSpy, dismiss: vi.fn() } }
      ]
    });

    const service = TestBed.inject(NotificationService);
    expect(service.info('Server notice')).toBeNull();
    expect(service.lastNotification()?.message).toBe('Server notice');
    expect(openSpy).not.toHaveBeenCalled();
  });
});
