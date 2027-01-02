import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { provideTranslations } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type AppCoreConfig, provideAppCoreConfig } from '@core/tokens/app-core-config.token';

import { provideNotificationConfig } from './notification.models';
import { NotificationService } from './notification.service';

const createTestAppCoreConfig = (): AppCoreConfig => ({
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  titleKey: 'site.title',
  descriptionKey: 'site.description',
  organizationNameKey: 'site.organizationName',
  defaultLanguage: 'en',
  supportedLanguages: [
    { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' },
    { code: 'my', nativeLabel: 'မြန်မာ', englishLabel: 'Myanmar', dir: 'ltr' }
  ],
  defaultColorMode: 'system',
  defaultTextSize: 'default'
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
        provideAppCoreConfig(createTestAppCoreConfig()),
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

  it('re-translates an open localized snackbar when language changes and stops after dismissal', () => {
    const refs: { onAction$: Subject<void>; afterDismissed$: Subject<void> }[] = [];
    const openSpy = vi.fn().mockImplementation(() => {
      const onAction$ = new Subject<void>();
      const afterDismissed$ = new Subject<void>();
      refs.push({ onAction$, afterDismissed$ });
      return {
        onAction: () => onAction$.asObservable(),
        afterDismissed: () => afterDismissed$.asObservable()
      };
    });

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'common.updateAvailable': 'A new version is available. Reload to update.',
            'common.reload': 'Reload'
          },
          my: {
            'common.updateAvailable': 'ဗားရှင်းအသစ် ရရှိပါပြီ။ အပ်ဒိတ်လုပ်ရန် ပြန်လည်ဖွင့်ပါ။',
            'common.reload': 'ပြန်ဖွင့်ရန်'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null },
        { provide: MatSnackBar, useValue: { open: openSpy, dismiss: vi.fn() } }
      ]
    });

    const service = TestBed.inject(NotificationService);
    const languageService = TestBed.inject(LanguageService);
    const onReload = vi.fn();

    service.showKey('common.updateAvailable', {
      kind: 'info',
      durationMs: 0,
      actionLabelKey: 'common.reload',
      onAction: onReload
    });
    TestBed.tick();

    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenLastCalledWith(
      'A new version is available. Reload to update.',
      'Reload',
      expect.objectContaining({ duration: undefined, panelClass: ['app-snackbar--info'] })
    );

    languageService.setLanguage('my', { navigate: false });
    TestBed.tick();

    expect(openSpy).toHaveBeenCalledTimes(2);
    expect(openSpy).toHaveBeenLastCalledWith(
      'ဗားရှင်းအသစ် ရရှိပါပြီ။ အပ်ဒိတ်လုပ်ရန် ပြန်လည်ဖွင့်ပါ။',
      'ပြန်ဖွင့်ရန်',
      expect.objectContaining({ duration: undefined, panelClass: ['app-snackbar--info'] })
    );
    expect(service.lastNotification()?.message).toBe('ဗားရှင်းအသစ် ရရှိပါပြီ။ အပ်ဒိတ်လုပ်ရန် ပြန်လည်ဖွင့်ပါ။');
    expect(service.lastNotification()?.actionLabel).toBe('ပြန်ဖွင့်ရန်');

    refs[1].onAction$.next();
    expect(onReload).toHaveBeenCalledTimes(1);

    // Dismissing the current snackbar prevents re-opening on subsequent language switches
    refs[1].afterDismissed$.next();
    languageService.setLanguage('en', { navigate: false });
    TestBed.tick();

    expect(openSpy).toHaveBeenCalledTimes(2);
  });

  it('is SSR-safe on server platform without opening MatSnackBar', () => {
    const openSpy = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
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
