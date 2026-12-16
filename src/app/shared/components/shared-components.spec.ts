import { Component, DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { provideTranslations } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';
import { LoggerService } from '@core/services/logger/logger.service';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { AppearanceSettingsDrawerComponent } from './appearance-settings-drawer/appearance-settings-drawer.component';
import { ColorModeSwitcherComponent } from './color-mode-switcher/color-mode-switcher.component';
import { CookieConsentComponent } from './cookie-consent/cookie-consent.component';
import { LanguageSwitcherComponent } from './language-switcher/language-switcher.component';
import { SiteFooterComponent } from './site-footer/site-footer.component';
import { TextSizeSwitcherComponent } from './text-size-switcher/text-size-switcher.component';

@Component({ selector: 'app-test-dummy-route', template: '' })
class TestDummyRouteComponent {}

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
  footerLinks: [
    { labelKey: 'nav.home', path: '/' },
    { labelKey: 'nav.external', path: 'https://example.test/docs', external: true }
  ]
});

describe('Shared UI Components', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyRouteComponent }]),
        provideSiteConfig(createTestSiteConfig()),
        provideTranslations({
          en: {
            'common.copyright': '© {{year}} {{organization}}',
            'nav.footer': 'Footer navigation',
            'nav.home': 'Home',
            'nav.external': 'Docs',
            'appearance.settings.title': 'Appearance & language',
            'appearance.settings.close': 'Close settings',
            'appearance.language': 'Language',
            'appearance.colorMode.label': 'Color mode',
            'appearance.colorMode.light': 'Light',
            'appearance.colorMode.dark': 'Dark',
            'appearance.colorMode.system': 'System',
            'appearance.textSize.label': 'Text size',
            'appearance.textSize.small': 'Small',
            'appearance.textSize.default': 'Default',
            'appearance.textSize.large': 'Large',
            'cookieConsent.title': 'Cookie preferences',
            'cookieConsent.message': 'We use cookies.',
            'cookieConsent.learnMore': 'Learn more',
            'cookieConsent.accept': 'Accept',
            'cookieConsent.decline': 'Decline'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });
  });

  afterEach(() => {
    const doc = TestBed.inject(DOCUMENT);
    doc.cookie = 'test%3Alanguage=; Path=/; Max-Age=0; SameSite=Lax';
    doc.cookie = 'test%3Acookie-consent=; Path=/; Max-Age=0; SameSite=Lax';
    TestBed.resetTestingModule();
  });

  it('renders ColorModeSwitcherComponent, LanguageSwitcherComponent, and TextSizeSwitcherComponent with aria-labels', () => {
    const colorFixture = TestBed.createComponent(ColorModeSwitcherComponent);
    colorFixture.detectChanges();
    expect((colorFixture.nativeElement as HTMLElement).querySelector('button')?.getAttribute('aria-label')).toBe(
      'Color mode'
    );

    const langFixture = TestBed.createComponent(LanguageSwitcherComponent);
    langFixture.detectChanges();
    expect((langFixture.nativeElement as HTMLElement).querySelector('button')?.getAttribute('aria-label')).toBe(
      'Language'
    );

    const textFixture = TestBed.createComponent(TextSizeSwitcherComponent);
    textFixture.detectChanges();
    expect((textFixture.nativeElement as HTMLElement).querySelector('button')?.getAttribute('aria-label')).toBe(
      'Text size'
    );
  });

  it('renders SiteFooterComponent with copyright and internal/external links', () => {
    const fixture = TestBed.createComponent(SiteFooterComponent);
    fixture.detectChanges();

    const footer = fixture.nativeElement as HTMLElement;
    expect(footer.textContent).toContain('Example Org');
    const links = Array.from(footer.querySelectorAll('a'));
    expect(links.length).toBe(2);
    expect(links[1].getAttribute('target')).toBe('_blank');
    expect(links[1].getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('renders AppearanceSettingsDrawerComponent with option groups and updates services on click', () => {
    const fixture = TestBed.createComponent(AppearanceSettingsDrawerComponent);
    fixture.detectChanges();

    const closed = vi.fn();
    fixture.componentInstance.closeDrawer.subscribe(closed);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('[role="group"]').length).toBe(3);

    const closeBtn = el.querySelector<HTMLButtonElement>('button[aria-label="Close settings"]');
    closeBtn?.click();
    expect(closed).toHaveBeenCalledTimes(1);

    const options = Array.from(el.querySelectorAll<HTMLButtonElement>('button[aria-pressed]'));
    const darkOption = options.find((btn) => btn.textContent.includes('Dark'));
    darkOption?.click();
    expect(TestBed.inject(ColorModeService).mode()).toBe('dark');

    const largeOption = options.find((btn) => btn.textContent.includes('Large'));
    largeOption?.click();
    expect(TestBed.inject(TextSizeService).textSize()).toBe('large');

    const myOption = options.find((btn) => btn.textContent.includes('မြန်မာ'));
    myOption?.click();
    expect(TestBed.inject(LanguageService).language()).toBe('my');
  });

  it('renders CookieConsentComponent after hydration, persists acceptance, hides banner, and tracks accept_cookies', async () => {
    const fixture = TestBed.createComponent(CookieConsentComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const acceptedSpy = vi.fn();
    fixture.componentInstance.accepted.subscribe(acceptedSpy);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('aside.cookie-consent')).not.toBeNull();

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
});
