import { Component, DOCUMENT, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';

import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { provideTranslations } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';
import { LoggerService } from '@core/services/logger/logger.service';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type AppCoreConfig, provideAppCoreConfig } from '@core/tokens/app-core-config.token';

import { ColorModeSwitcherComponent } from './color-mode-switcher/color-mode-switcher.component';
import { CookieConsentComponent } from './cookie-consent/cookie-consent.component';
import { LanguageSwitcherComponent } from './language-switcher/language-switcher.component';
import { ROUTE_LOADING_BAR_DELAY_MS, RouteLoadingBarComponent } from './route-loading-bar/route-loading-bar.component';
import {
  SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS,
  SettingsDialogComponent
} from './settings-dialog/settings-dialog.component';
import { TextSizeSwitcherComponent } from './text-size-switcher/text-size-switcher.component';

@Component({ selector: 'app-test-dummy-route', template: '' })
class TestDummyRouteComponent {}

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

describe('Shared UI Components', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'site.organizationName': 'Example Org',
            'common.loadingPage': 'Loading page',
            'common.copyright': '© {{year}} {{organization}}',
            'settings.title': 'Settings',
            'settings.siteTitle': 'Site settings',
            'nav.footer': 'Footer navigation',
            'nav.home': 'Home',
            'nav.external': 'Docs',
            'appearance.settings.title': 'Appearance & language',
            'appearance.settings.close': 'Close settings',
            'appearance.language': 'Language',
            'appearance.language.description': 'Select your preferred display language.',
            'appearance.colorMode.label': 'Color mode',
            'appearance.colorMode.description': 'Choose your theme.',
            'appearance.colorMode.light': 'Light',
            'appearance.colorMode.dark': 'Dark',
            'appearance.colorMode.system': 'System',
            'appearance.textSize.label': 'Text size',
            'appearance.textSize.description': 'Adjust text scale.',
            'appearance.textSize.small': 'Small',
            'appearance.textSize.default': 'Default',
            'appearance.textSize.large': 'Large',
            'cookieConsent.title': 'Cookie preferences',
            'cookieConsent.message': 'We use cookies.',
            'cookieConsent.analytics.label': 'Analytics cookies',
            'cookieConsent.analytics.description': 'Allow analytics cookies.',
            'cookieConsent.learnMore': 'Learn more',
            'cookieConsent.accept': 'Accept',
            'cookieConsent.decline': 'Decline',
            'cookieConsent.ok': 'OK, Got it'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });
  });

  afterEach(() => {
    const doc = TestBed.inject(DOCUMENT);
    doc.cookie = 'test%3Alanguage=; Path=/; Max-Age=0; SameSite=Lax';
    doc.cookie = 'test%3Acolor-mode=; Path=/; Max-Age=0; SameSite=Lax';
    doc.cookie = 'test%3Atext-size=; Path=/; Max-Age=0; SameSite=Lax';
    doc.cookie = 'test%3Acookie-consent=; Path=/; Max-Age=0; SameSite=Lax';
    TestBed.resetTestingModule();
  });

  it('renders ColorModeSwitcherComponent, LanguageSwitcherComponent, and TextSizeSwitcherComponent with aria-labels and menuitemradio options', () => {
    const colorFixture = TestBed.createComponent(ColorModeSwitcherComponent);
    colorFixture.detectChanges();
    const colorBtn = (colorFixture.nativeElement as HTMLElement).querySelector('button');
    expect(colorBtn?.getAttribute('aria-label')).toBe('Color mode');
    colorBtn?.click();
    colorFixture.detectChanges();
    const colorItems = Array.from(document.querySelectorAll<HTMLButtonElement>('button[role="menuitemradio"]'));
    expect(colorItems.length).toBe(3);
    expect(colorItems.filter((item) => item.getAttribute('aria-checked') === 'true').length).toBe(1);
    colorFixture.destroy();

    const langFixture = TestBed.createComponent(LanguageSwitcherComponent);
    langFixture.detectChanges();
    expect((langFixture.nativeElement as HTMLElement).querySelector('button')?.getAttribute('aria-label')).toBe(
      'Language'
    );
    langFixture.destroy();

    const textFixture = TestBed.createComponent(TextSizeSwitcherComponent);
    textFixture.detectChanges();
    const textBtn = (textFixture.nativeElement as HTMLElement).querySelector('button');
    expect(textBtn?.getAttribute('aria-label')).toBe('Text size');
    textBtn?.click();
    textFixture.detectChanges();
    const textItems = Array.from(document.querySelectorAll<HTMLButtonElement>('button[role="menuitemradio"]'));
    expect(textItems.length).toBe(3);
    expect(textItems.filter((item) => item.getAttribute('aria-checked') === 'true').length).toBe(1);
    textFixture.destroy();
  });

  it('renders LanguageSwitcherComponent select variant with active native label, WCAG 2.5.3 aria-label, menuitemradio options, and scroll/focus restoration', () => {
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });

    try {
      const fixture = TestBed.createComponent(LanguageSwitcherComponent);
      fixture.componentRef.setInput('variant', 'select');
      fixture.componentRef.setInput('preserveScroll', true);
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      const languageService = TestBed.inject(LanguageService);
      const triggerBtn = el.querySelector<HTMLButtonElement>('button.language-switcher__select');
      expect(triggerBtn).not.toBeNull();
      if (!triggerBtn) {
        return;
      }

      expect(triggerBtn.getAttribute('aria-label')).toBe('Language: English');
      expect(triggerBtn.querySelector('.language-switcher__label')?.textContent.trim()).toBe('English');
      expect(triggerBtn.querySelector('.language-switcher__label')?.getAttribute('lang')).toBe('en');

      vi.spyOn(triggerBtn, 'getBoundingClientRect').mockImplementation(
        () => ({ top: languageService.language() === 'my' ? 660 : 620 }) as DOMRect
      );
      const focusSpy = vi.spyOn(triggerBtn, 'focus');

      triggerBtn.click();
      fixture.detectChanges();

      const menuItems = Array.from(document.querySelectorAll<HTMLButtonElement>('button[role="menuitemradio"]'));
      expect(menuItems.length).toBe(2);
      expect(menuItems[0].getAttribute('aria-checked')).toBe('true');
      expect(menuItems[1].getAttribute('aria-checked')).toBe('false');
      expect(menuItems[1].querySelector('span[lang]')?.getAttribute('lang')).toBe('my');

      menuItems[1].click();
      fixture.detectChanges();

      expect(languageService.language()).toBe('my');
      expect(triggerBtn.getAttribute('aria-label')).toBe('Language: မြန်မာ');
      expect(triggerBtn.querySelector('.language-switcher__label')?.textContent.trim()).toBe('မြန်မာ');
      expect(triggerBtn.querySelector('.language-switcher__label')?.getAttribute('lang')).toBe('my');
      expect(scrollToSpy).toHaveBeenCalledWith({
        left: window.scrollX,
        top: Math.max(0, window.scrollY + 40),
        behavior: 'instant'
      });
      expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
    } finally {
      scrollToSpy.mockRestore();
      rafSpy.mockRestore();
    }
  });

  it('renders SettingsDialogComponent with unified Appearance & language section and visual radio cards for color mode and text size', () => {
    const fixture = TestBed.createComponent(SettingsDialogComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const titleEl = el.querySelector('.settings-dialog__title');
    expect(titleEl?.textContent.trim()).toBe('Site settings');

    const languageService = TestBed.inject(LanguageService);
    languageService.setSiteTerm('app');
    fixture.detectChanges();
    expect(titleEl?.textContent.trim()).toBe('Settings');
    languageService.resetSiteTerm();
    fixture.detectChanges();

    expect(el.textContent).toContain('Appearance & language');
    expect(el.textContent).toContain('Choose your theme.');
    expect(el.textContent).toContain('Adjust text scale.');
    expect(el.textContent).toContain('Select your preferred display language.');
    expect(el.querySelector('mat-slider')).toBeNull();
    const textSizeGroup = el.querySelector('[data-settings-section="text-size"]');
    expect(textSizeGroup?.getAttribute('role')).toBe('group');
    expect(textSizeGroup?.getAttribute('aria-labelledby')).toBeTruthy();
    expect(textSizeGroup?.getAttribute('aria-describedby')).toBeTruthy();
    expect(el.querySelector('.settings-dialog__text-size-grid')?.getAttribute('role')).toBeNull();
    expect(el.querySelector('.settings-dialog__theme-grid')?.getAttribute('role')).toBeNull();
    expect(el.querySelector('.settings-dialog__button-group')?.getAttribute('role')).toBeNull();
    expect(el.querySelector('app-language-switcher')).toBeNull();
    expect(el.querySelector('mat-select')).toBeNull();

    const colorModeCards = Array.from(el.querySelectorAll<HTMLLabelElement>('.settings-dialog__theme-card'));
    expect(colorModeCards.length).toBe(3);
    const darkCard = colorModeCards.find((card) => card.textContent.includes('Dark'));
    const darkRadio = darkCard?.querySelector<HTMLInputElement>('input[type="radio"]');
    expect(darkRadio?.value).toBe('dark');
    darkRadio?.click();
    fixture.detectChanges();
    expect(TestBed.inject(ColorModeService).mode()).toBe('dark');
    expect(darkRadio?.checked).toBe(true);
    expect(darkCard?.classList.contains('settings-dialog__theme-card--selected')).toBe(true);
    expect(darkCard?.querySelector('.settings-dialog__theme-check')?.textContent.trim()).toBe('check');

    const textSizeCards = Array.from(el.querySelectorAll<HTMLLabelElement>('.settings-dialog__text-size-card'));
    expect(textSizeCards.length).toBe(3);
    const defaultTextCard = textSizeCards.find((card) => card.textContent.includes('Default'));
    expect(defaultTextCard?.classList.contains('settings-dialog__text-size-card--selected')).toBe(true);
    const smallCard = textSizeCards.find((card) => card.textContent.includes('Small'));
    const smallRadio = smallCard?.querySelector<HTMLInputElement>('input[type="radio"]');
    expect(smallRadio?.value).toBe('small');
    expect(smallCard?.querySelector('.settings-dialog__text-size-sample')?.textContent.trim()).toBe('Aa');
    smallRadio?.click();
    fixture.detectChanges();
    expect(TestBed.inject(TextSizeService).textSize()).toBe('small');
    expect(smallRadio?.checked).toBe(true);
    expect(smallCard?.classList.contains('settings-dialog__text-size-card--selected')).toBe(true);
    expect(smallCard?.querySelector('.settings-dialog__theme-check')?.textContent.trim()).toBe('check');

    const toggleButtons = Array.from(el.querySelectorAll<HTMLButtonElement>('.settings-dialog__toggle-btn'));
    const myBtn = toggleButtons.find((btn) => btn.textContent.includes('မြန်မာ'));
    expect(myBtn?.querySelector('span[lang="my"]')?.textContent.trim()).toBe('မြန်မာ');
    myBtn?.click();
    fixture.detectChanges();
    expect(TestBed.inject(LanguageService).language()).toBe('my');
    expect(myBtn?.querySelector('.settings-dialog__check-icon')?.textContent.trim()).toBe('check');
  });

  it('renders LanguageSwitcherComponent select variant in SettingsDialogComponent when more than 2 languages are configured', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          supportedLanguages: [
            { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' },
            { code: 'my', nativeLabel: 'မြန်မာ', englishLabel: 'Myanmar', dir: 'ltr' },
            { code: 'th', nativeLabel: 'ไทย', englishLabel: 'Thai', dir: 'ltr' }
          ]
        }),
        provideTranslations({
          en: {
            'settings.title': 'Settings',
            'appearance.settings.title': 'Appearance & language',
            'appearance.settings.close': 'Close settings',
            'appearance.language': 'Language',
            'appearance.language.description': 'Select your preferred display language.'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(SettingsDialogComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('mat-select')).toBeNull();
    const switcher = el.querySelector('app-language-switcher');
    expect(switcher).not.toBeNull();
    const triggerBtn = switcher?.querySelector<HTMLButtonElement>('button.language-switcher__select--full-width');
    expect(triggerBtn).not.toBeNull();
    expect(triggerBtn?.getAttribute('aria-label')).toBe('Language: English');
    const descId = triggerBtn?.getAttribute('aria-describedby');
    expect(descId).toBeTruthy();
    expect(el.querySelector(`#${descId ?? ''}`)?.textContent.trim()).toBe('Select your preferred display language.');
  });

  it('hides language picker and settings language group when only a single language is configured', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          supportedLanguages: [{ code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' }]
        }),
        provideTranslations({
          en: {
            'settings.title': 'Settings',
            'appearance.settings.title': 'Appearance & language',
            'appearance.settings.close': 'Close settings',
            'appearance.language': 'Language'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const switcherFixture = TestBed.createComponent(LanguageSwitcherComponent);
    switcherFixture.detectChanges();
    expect((switcherFixture.nativeElement as HTMLElement).querySelector('button')).toBeNull();

    const dialogFixture = TestBed.createComponent(SettingsDialogComponent);
    dialogFixture.detectChanges();
    expect((dialogFixture.nativeElement as HTMLElement).querySelector('[data-settings-section="language"]')).toBeNull();
  });

  it('renders CookieConsentComponent after hydration, persists acceptance, hides banner, and tracks accept_cookies', async () => {
    const fixture = TestBed.createComponent(CookieConsentComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const acceptedSpy = vi.fn();
    fixture.componentInstance.accepted.subscribe(acceptedSpy);

    const el = fixture.nativeElement as HTMLElement;
    const banner = el.querySelector('section.cookie-consent');
    expect(banner).not.toBeNull();
    expect(banner?.classList.contains('cookie-consent--right')).toBe(true);
    expect(banner?.classList.contains('cookie-consent--inverse')).toBe(true);
    expect(banner?.querySelector('mat-icon')?.textContent.trim()).toBe('cookie');

    const acceptBtn = Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent.includes('Accept')
    );
    acceptBtn?.click();
    fixture.detectChanges();

    expect(acceptedSpy).toHaveBeenCalledTimes(1);
    expect(el.querySelector('aside.cookie-consent')).toBeNull();
    expect(
      TestBed.inject(LoggerService)
        .events()
        .some((e) => e.name === 'accept_cookies')
    ).toBe(true);
  });

  it('renders only the OK, Got it button in CookieConsentComponent when showDecline is false, stays hidden after decline, and re-prompts with Decline and Accept after expiry', async () => {
    const baseTime = new Date('2026-01-01T00:00:00.000Z').getTime();
    const thirtyDaysMs = 30 * 86_400_000;
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(baseTime);

    try {
      const storageMap = new Map<string, string>();
      const fakeStorage = {
        getItem: (key: string) => storageMap.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storageMap.set(key, value);
        },
        removeItem: (key: string) => {
          storageMap.delete(key);
        }
      } as unknown as Storage;

      const reConfig: AppCoreConfig = {
        ...createTestAppCoreConfig(),
        cookieConsent: {
          enabled: true,
          showDecline: false,
          repromptDeclinedAfterDays: 30,
          position: 'right',
          useInverseColorMode: true
        }
      };

      const configure = (): void => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          providers: [
            provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
            provideAppCoreConfig(reConfig),
            provideTranslations({
              en: {
                'cookieConsent.title': 'Cookie preferences',
                'cookieConsent.message': 'We use cookies.',
                'cookieConsent.learnMore': 'Learn more',
                'cookieConsent.accept': 'Accept',
                'cookieConsent.decline': 'Decline',
                'cookieConsent.ok': 'OK, Got it'
              }
            }),
            { provide: LOCAL_STORAGE, useValue: fakeStorage }
          ]
        });
      };

      configure();
      const fixture = TestBed.createComponent(CookieConsentComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      const cookieConsent = TestBed.inject(CookieConsentService);
      const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('button'));
      expect(buttons.length).toBe(1);
      expect(buttons[0].textContent.trim()).toBe('OK, Got it');
      expect(el.querySelector('.cookie-consent__decline-btn')).toBeNull();

      // Declining hides the banner immediately (no re-prompt before expiry)
      cookieConsent.decline();
      fixture.detectChanges();
      expect(el.querySelector('section.cookie-consent')).toBeNull();
      expect(cookieConsent.isAnalyticsAllowed()).toBe(false);

      // After 30 days on next page load -> re-prompts with both Decline and Accept buttons
      nowSpy.mockReturnValue(baseTime + thirtyDaysMs);
      configure();
      const repromptFixture = TestBed.createComponent(CookieConsentComponent);
      repromptFixture.detectChanges();
      await repromptFixture.whenStable();
      repromptFixture.detectChanges();

      const repromptEl = repromptFixture.nativeElement as HTMLElement;
      const repromptConsent = TestBed.inject(CookieConsentService);
      expect(repromptConsent.isAnalyticsAllowed()).toBe(false);
      expect(repromptEl.querySelector('section.cookie-consent')).not.toBeNull();
      const repromptButtons = Array.from(repromptEl.querySelectorAll<HTMLButtonElement>('button')).map((b) =>
        b.textContent.trim()
      );
      expect(repromptButtons).toEqual(['Decline', 'Accept']);

      // Clicking Decline hides banner again and refreshes declinedAt
      repromptEl.querySelector<HTMLButtonElement>('.cookie-consent__decline-btn')?.click();
      repromptFixture.detectChanges();
      expect(repromptEl.querySelector('section.cookie-consent')).toBeNull();
      expect(repromptConsent.decision()).toBe('declined');
      expect(repromptConsent.isAnalyticsAllowed()).toBe(false);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('preserves #fragment in CookieConsentComponent learnMorePath without URL-encoding the hash', async () => {
    const fixture = TestBed.createComponent(CookieConsentComponent);
    fixture.componentRef.setInput('learnMorePath', '/privacy#cookies-and-similar-technologies');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const link = el.querySelector<HTMLAnchorElement>('a.cookie-consent__link');
    expect(link?.getAttribute('href')).toBe('/privacy#cookies-and-similar-technologies');

    const languageService = TestBed.inject(LanguageService);
    languageService.setLanguage('my');
    fixture.detectChanges();

    expect(link?.getAttribute('href')).toBe('/my/privacy#cookies-and-similar-technologies');
  });

  it('allows changing cookie consent inside SettingsDialogComponent when cookieConsent is enabled', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          cookieConsent: {
            enabled: true,
            showDecline: true,
            learnMorePath: '/privacy',
            position: 'right',
            useInverseColorMode: true
          }
        }),
        provideTranslations({
          en: {
            'settings.title': 'Settings',
            'appearance.settings.title': 'Appearance & language',
            'appearance.settings.close': 'Close settings',
            'appearance.language': 'Language',
            'appearance.language.description': 'Select language.',
            'appearance.colorMode.label': 'Color mode',
            'appearance.colorMode.description': 'Choose theme.',
            'appearance.colorMode.light': 'Light',
            'appearance.colorMode.dark': 'Dark',
            'appearance.colorMode.system': 'System',
            'appearance.textSize.label': 'Text size',
            'appearance.textSize.description': 'Adjust scale.',
            'appearance.textSize.small': 'Small',
            'appearance.textSize.default': 'Default',
            'appearance.textSize.large': 'Large',
            'cookieConsent.title': 'Cookie preferences',
            'cookieConsent.analytics.label': 'Analytics cookies',
            'cookieConsent.analytics.description': 'Allow analytics.',
            'cookieConsent.learnMore': 'Privacy & Cookie Policy',
            'cookieConsent.accept': 'Accept',
            'cookieConsent.decline': 'Decline',
            'cookieConsent.ok': 'OK, Got it'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(SettingsDialogComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const cookieConsent = TestBed.inject(CookieConsentService);
    expect(el.textContent).toContain('Cookie preferences');
    expect(el.querySelector('a.settings-dialog__link')?.getAttribute('href')).toBe('/privacy');

    const switchButton = el.querySelector<HTMLButtonElement>(
      'mat-slide-toggle.settings-dialog__cookie-toggle button[role="switch"]'
    );
    expect(switchButton).not.toBeNull();
    expect(switchButton?.getAttribute('aria-checked')).toBe('false');

    switchButton?.click();
    fixture.detectChanges();
    expect(cookieConsent.decision()).toBe('accepted');
    expect(cookieConsent.isAnalyticsAllowed()).toBe(true);
    expect(switchButton?.getAttribute('aria-checked')).toBe('true');

    switchButton?.click();
    fixture.detectChanges();
    expect(cookieConsent.decision()).toBe('declined');
    expect(cookieConsent.isAnalyticsAllowed()).toBe(false);
    expect(switchButton?.getAttribute('aria-checked')).toBe('false');
  });

  it('keeps the cookie toggle interactive when showDecline is false and blocks analytics when turned off', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          cookieConsent: {
            enabled: true,
            showDecline: false,
            learnMorePath: '/privacy',
            position: 'right',
            useInverseColorMode: true
          }
        }),
        provideTranslations({
          en: {
            'settings.title': 'Settings',
            'appearance.settings.title': 'Appearance & language',
            'appearance.settings.close': 'Close settings',
            'appearance.language': 'Language',
            'appearance.language.description': 'Select language.',
            'appearance.colorMode.label': 'Color mode',
            'appearance.colorMode.description': 'Choose theme.',
            'appearance.colorMode.light': 'Light',
            'appearance.colorMode.dark': 'Dark',
            'appearance.colorMode.system': 'System',
            'appearance.textSize.label': 'Text size',
            'appearance.textSize.description': 'Adjust scale.',
            'appearance.textSize.small': 'Small',
            'appearance.textSize.default': 'Default',
            'appearance.textSize.large': 'Large',
            'cookieConsent.title': 'Cookie preferences',
            'cookieConsent.analytics.label': 'Analytics cookies',
            'cookieConsent.analytics.description': 'Allow analytics.',
            'cookieConsent.learnMore': 'Privacy & Cookie Policy'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(SettingsDialogComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const cookieConsent = TestBed.inject(CookieConsentService);
    const switchButton = el.querySelector<HTMLButtonElement>(
      'mat-slide-toggle.settings-dialog__cookie-toggle button[role="switch"]'
    );
    expect(switchButton).not.toBeNull();
    expect(switchButton?.disabled).toBe(false);
    expect(switchButton?.getAttribute('aria-checked')).toBe('true');

    switchButton?.click();
    fixture.detectChanges();
    expect(cookieConsent.decision()).toBe('declined');
    expect(cookieConsent.isAnalyticsAllowed()).toBe(false);
    expect(switchButton?.getAttribute('aria-checked')).toBe('false');

    switchButton?.click();
    fixture.detectChanges();
    expect(cookieConsent.decision()).toBe('accepted');
    expect(cookieConsent.isAnalyticsAllowed()).toBe(true);
    expect(switchButton?.getAttribute('aria-checked')).toBe('true');
  });

  it('renders external learnMorePath in SettingsDialogComponent with external marker, new tab, {lang} interpolation, and without closing dialog', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          cookieConsent: {
            enabled: true,
            showDecline: true,
            learnMorePath: 'https://example.com/{lang}/privacy#cookies',
            position: 'right',
            useInverseColorMode: true
          }
        }),
        provideTranslations({
          en: {
            'settings.title': 'Settings',
            'common.opensInNewTab': 'opens in a new tab',
            'appearance.settings.title': 'Appearance & language',
            'appearance.settings.close': 'Close settings',
            'appearance.language': 'Language',
            'appearance.language.description': 'Select language.',
            'appearance.colorMode.label': 'Color mode',
            'appearance.colorMode.description': 'Choose theme.',
            'appearance.colorMode.light': 'Light',
            'appearance.colorMode.dark': 'Dark',
            'appearance.colorMode.system': 'System',
            'appearance.textSize.label': 'Text size',
            'appearance.textSize.description': 'Adjust scale.',
            'appearance.textSize.small': 'Small',
            'appearance.textSize.default': 'Default',
            'appearance.textSize.large': 'Large',
            'cookieConsent.title': 'Cookie preferences',
            'cookieConsent.analytics.label': 'Analytics cookies',
            'cookieConsent.analytics.description': 'Allow analytics.',
            'cookieConsent.learnMore': 'Privacy & Cookie Policy'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(SettingsDialogComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const link = el.querySelector<HTMLAnchorElement>('a.settings-dialog__link--external');
    expect(link).not.toBeNull();
    expect(link?.getAttribute('href')).toBe('https://example.com/en/privacy#cookies');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link?.hasAttribute('mat-dialog-close')).toBe(false);
    expect(link?.querySelector('.settings-dialog__external-icon')?.textContent.trim()).toBe('open_in_new');
    expect(link?.textContent).toContain('(opens in a new tab)');

    const languageService = TestBed.inject(LanguageService);
    languageService.setLanguage('my');
    fixture.detectChanges();

    expect(link?.getAttribute('href')).toBe('https://example.com/my/privacy#cookies');
  });

  it('scrolls to, focuses, and highlights the requested section in SettingsDialogComponent for 2 seconds', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
          provideAppCoreConfig(createTestAppCoreConfig()),
          provideTranslations({
            en: {
              'settings.title': 'Settings',
              'appearance.settings.title': 'Appearance & language',
              'appearance.settings.close': 'Close settings',
              'appearance.language': 'Language',
              'appearance.language.description': 'Select language.',
              'appearance.colorMode.label': 'Color mode',
              'appearance.colorMode.description': 'Choose theme.',
              'appearance.colorMode.light': 'Light',
              'appearance.colorMode.dark': 'Dark',
              'appearance.colorMode.system': 'System',
              'appearance.textSize.label': 'Text size',
              'appearance.textSize.description': 'Adjust scale.',
              'appearance.textSize.small': 'Small',
              'appearance.textSize.default': 'Default',
              'appearance.textSize.large': 'Large'
            }
          }),
          { provide: MAT_DIALOG_DATA, useValue: { section: 'language' } },
          { provide: LOCAL_STORAGE, useValue: null }
        ]
      });

      const fixture = TestBed.createComponent(SettingsDialogComponent);
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      const languageGroup = el.querySelector<HTMLElement>('[data-settings-section="language"]');
      expect(languageGroup).not.toBeNull();
      expect(languageGroup?.getAttribute('role')).toBe('group');
      expect(languageGroup?.getAttribute('aria-labelledby')).toBeTruthy();
      expect(languageGroup?.getAttribute('aria-describedby')).toBeTruthy();
      expect(languageGroup?.classList.contains('settings-dialog__group--highlighted')).toBe(true);
      expect(document.activeElement).toBe(languageGroup);

      vi.advanceTimersByTime(SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS - 1);
      fixture.detectChanges();
      expect(languageGroup?.classList.contains('settings-dialog__group--highlighted')).toBe(true);

      vi.advanceTimersByTime(1);
      fixture.detectChanges();
      expect(languageGroup?.classList.contains('settings-dialog__group--highlighted')).toBe(false);

      // Re-targeting via public focusSection() focuses and highlights the requested section
      const colorModeGroup = el.querySelector<HTMLElement>('[data-settings-section="color-mode"]');
      fixture.componentInstance.focusSection('color-mode');
      fixture.detectChanges();
      expect(colorModeGroup?.classList.contains('settings-dialog__group--highlighted')).toBe(true);
      expect(document.activeElement).toBe(colorModeGroup);
    } finally {
      vi.useRealTimers();
    }
  });

  it('scrolls only .settings-dialog__body (never ancestor scrollIntoView) when focusing a section, normalizing open-animation scale', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          cookieConsent: {
            enabled: true,
            showDecline: true,
            learnMorePath: 'https://example.com/privacy#cookies',
            position: 'right',
            useInverseColorMode: true
          }
        }),
        provideTranslations({
          en: {
            'settings.title': 'Settings',
            'common.opensInNewTab': 'opens in a new tab',
            'appearance.settings.title': 'Appearance & language',
            'appearance.settings.close': 'Close settings',
            'appearance.language': 'Language',
            'appearance.language.description': 'Select language.',
            'appearance.colorMode.label': 'Color mode',
            'appearance.colorMode.description': 'Choose theme.',
            'appearance.colorMode.light': 'Light',
            'appearance.colorMode.dark': 'Dark',
            'appearance.colorMode.system': 'System',
            'appearance.textSize.label': 'Text size',
            'appearance.textSize.description': 'Adjust scale.',
            'appearance.textSize.small': 'Small',
            'appearance.textSize.default': 'Default',
            'appearance.textSize.large': 'Large',
            'cookieConsent.title': 'Cookie preferences',
            'cookieConsent.analytics.label': 'Analytics cookies',
            'cookieConsent.analytics.description': 'Allow analytics.',
            'cookieConsent.learnMore': 'Learn more'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(SettingsDialogComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const bodyEl = el.querySelector<HTMLElement>('.settings-dialog__body');
    const cookiesGroup = el.querySelector<HTMLElement>('[data-settings-section="cookies"]');
    expect(bodyEl).not.toBeNull();
    expect(cookiesGroup).not.toBeNull();
    if (!bodyEl || !cookiesGroup) {
      return;
    }

    // Simulate a 0.8x MatDialog open-animation transform scale on a scrollable dialog body
    Object.defineProperty(bodyEl, 'clientHeight', { value: 500, configurable: true });
    Object.defineProperty(bodyEl, 'scrollHeight', { value: 800, configurable: true });
    bodyEl.scrollTop = 0;
    vi.spyOn(bodyEl, 'getBoundingClientRect').mockReturnValue({
      top: 100,
      height: 400
    } as DOMRect);
    vi.spyOn(cookiesGroup, 'getBoundingClientRect').mockReturnValue({
      top: 100 + 650 * 0.8,
      height: 120 * 0.8
    } as DOMRect);

    const scrollToSpy = vi.fn();
    bodyEl.scrollTo = scrollToSpy;
    const scrollIntoViewSpy = vi.fn();
    cookiesGroup.scrollIntoView = scrollIntoViewSpy;

    fixture.componentInstance.focusSection('cookies');
    fixture.detectChanges();

    expect(scrollIntoViewSpy).not.toHaveBeenCalled();
    expect(scrollToSpy).toHaveBeenCalledTimes(1);
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 300, behavior: 'smooth' });
  });

  it('preserves #fragment in SettingsDialogComponent learnMorePath without URL-encoding the hash', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          cookieConsent: {
            enabled: true,
            showDecline: true,
            learnMorePath: '/privacy#cookies-and-similar-technologies',
            position: 'right',
            useInverseColorMode: true
          }
        }),
        provideTranslations({
          en: {
            'settings.title': 'Settings',
            'appearance.settings.title': 'Appearance & language',
            'appearance.settings.close': 'Close settings',
            'appearance.language': 'Language',
            'appearance.language.description': 'Select language.',
            'appearance.colorMode.label': 'Color mode',
            'appearance.colorMode.description': 'Choose theme.',
            'appearance.colorMode.light': 'Light',
            'appearance.colorMode.dark': 'Dark',
            'appearance.colorMode.system': 'System',
            'appearance.textSize.label': 'Text size',
            'appearance.textSize.description': 'Adjust scale.',
            'appearance.textSize.small': 'Small',
            'appearance.textSize.default': 'Default',
            'appearance.textSize.large': 'Large',
            'cookieConsent.title': 'Cookie preferences',
            'cookieConsent.analytics.label': 'Analytics cookies',
            'cookieConsent.analytics.description': 'Allow analytics.',
            'cookieConsent.learnMore': 'Learn more',
            'cookieConsent.accept': 'Accept',
            'cookieConsent.decline': 'Decline'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(SettingsDialogComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const link = el.querySelector<HTMLAnchorElement>('a.settings-dialog__link');
    expect(link?.getAttribute('href')).toBe('/privacy#cookies-and-similar-technologies');

    const languageService = TestBed.inject(LanguageService);
    languageService.setLanguage('my');
    fixture.detectChanges();

    expect(link?.getAttribute('href')).toBe('/my/privacy#cookies-and-similar-technologies');
  });

  it('renders CookieConsentComponent external learnMorePath with {lang} interpolation, target="_blank", and screen-reader hint', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          cookieConsent: {
            enabled: true,
            showDecline: true,
            learnMorePath: 'https://example.org/{lang}/cookies',
            position: 'right',
            useInverseColorMode: true
          }
        }),
        provideTranslations({
          en: {
            'common.opensInNewTab': 'opens in a new tab',
            'cookieConsent.title': 'Cookie preferences',
            'cookieConsent.message': 'We use cookies.',
            'cookieConsent.learnMore': 'Learn more',
            'cookieConsent.accept': 'Accept',
            'cookieConsent.decline': 'Decline'
          },
          my: {
            'common.opensInNewTab': 'တက်ဘ်အသစ်တွင် ဖွင့်မည်',
            'cookieConsent.title': 'ကွတ်ကီး ရွေးချယ်မှုများ',
            'cookieConsent.message': 'ကွတ်ကီးများ အသုံးပြုပါသည်။',
            'cookieConsent.learnMore': 'ပိုမိုလေ့လာရန်',
            'cookieConsent.accept': 'လက်ခံသည်',
            'cookieConsent.decline': 'ငြင်းပယ်သည်'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(CookieConsentComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const link = el.querySelector<HTMLAnchorElement>('a.cookie-consent__link--external');
    expect(link).not.toBeNull();
    expect(link?.getAttribute('href')).toBe('https://example.org/en/cookies');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link?.querySelector('.visually-hidden')?.textContent).toContain('opens in a new tab');

    const languageService = TestBed.inject(LanguageService);
    languageService.setLanguage('my');
    fixture.detectChanges();

    expect(link?.getAttribute('href')).toBe('https://example.org/my/cookies');
  });

  it('shows RouteLoadingBarComponent only after perceptual delay during active navigation and hides on completion', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const currentNavigation = signal<unknown>(null);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          {
            provide: Router,
            useValue: {
              currentNavigation,
              url: '/',
              events: EMPTY
            }
          },
          provideAppCoreConfig(createTestAppCoreConfig()),
          provideTranslations({ en: { 'common.loadingPage': 'Loading page' } }),
          { provide: LOCAL_STORAGE, useValue: null }
        ]
      });

      const fixture = TestBed.createComponent(RouteLoadingBarComponent);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('[role="progressbar"]')).toBeNull();

      currentNavigation.set({ id: 1 });
      fixture.detectChanges();

      // Still hidden before ROUTE_LOADING_BAR_DELAY_MS
      vi.advanceTimersByTime(ROUTE_LOADING_BAR_DELAY_MS - 5);
      fixture.detectChanges();
      expect(el.querySelector('[role="progressbar"]')).toBeNull();

      // Visible once perceptual threshold is reached
      vi.advanceTimersByTime(10);
      fixture.detectChanges();
      const bar = el.querySelector('[role="progressbar"]');
      expect(bar).not.toBeNull();
      expect(bar?.getAttribute('aria-label')).toBe('Loading page');

      // Hides cleanly when navigation finishes
      currentNavigation.set(null);
      fixture.detectChanges();
      expect(el.querySelector('[role="progressbar"]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
