import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { provideTranslations } from '@core/services/language/language.models';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { NavRailLayoutComponent } from './nav-rail/nav-rail-layout.component';
import { TopbarDrawerLayoutComponent } from './topbar-drawer/topbar-drawer-layout.component';

const createTestSiteConfig = (layout: SiteConfig['layout']): SiteConfig => ({
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  layout,
  brand: {
    nameKey: 'brand.name',
    organizationName: 'Example Org',
    logoPath: '/icons/favicon.svg',
    logoAltKey: 'brand.logoAlt',
    logoWidth: 32,
    logoHeight: 32
  },
  seo: { titleKey: 'seo.title', descriptionKey: 'seo.description' },
  defaultLanguage: 'en',
  supportedLanguages: [{ code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' }],
  defaultColorMode: 'system',
  defaultTextSize: 'default',
  navigation: [
    { id: 'home', labelKey: 'nav.home', path: '/', icon: 'home', exact: true },
    { id: 'about', labelKey: 'nav.about', path: '/about', icon: 'info' },
    { id: 'docs', labelKey: 'nav.docs', path: 'https://example.test/docs', icon: 'open_in_new', external: true }
  ],
  footerLinks: []
});

describe('Layout Components', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('renders TopbarDrawerLayoutComponent with skip link, header, main landmark, and navigation links', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig('topbar-drawer')),
        provideTranslations({
          en: {
            'brand.name': 'Starter App',
            'brand.logoAlt': 'Logo',
            'common.skipToContent': 'Skip to content',
            'common.openMenu': 'Open menu',
            'common.closeMenu': 'Close menu',
            'nav.primary': 'Primary nav',
            'nav.secondary': 'Secondary nav',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.docs': 'Docs',
            'appearance.settings.title': 'Appearance & language',
            'appearance.settings.close': 'Close settings'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(TopbarDrawerLayoutComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('a.skip-link')?.getAttribute('href')).toContain('#main-content');
    expect(el.querySelector('header')).not.toBeNull();
    expect(el.querySelector('main#main-content')).not.toBeNull();
    expect(el.querySelector('a[href="https://example.test/docs"]')?.getAttribute('target')).toBe('_blank');
    expect(el.querySelector('a[href="https://example.test/docs"]')?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(el.querySelector('app-appearance-settings-drawer')).not.toBeNull();
    expect(el.querySelector('button.topbar__settings-trigger')?.getAttribute('aria-label')).toBe(
      'Appearance & language'
    );
    expect(el.textContent).toContain('Starter App');
    expect(el.textContent).toContain('About');
  });

  it('renders NavRailLayoutComponent with skip link, header, main landmark, and navigation rail', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig('nav-rail')),
        provideTranslations({
          en: {
            'brand.name': 'Starter App',
            'brand.logoAlt': 'Logo',
            'common.skipToContent': 'Skip to content',
            'common.openMenu': 'Open menu',
            'common.closeMenu': 'Close menu',
            'nav.primary': 'Primary nav',
            'nav.secondary': 'Secondary nav',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.docs': 'Docs'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(NavRailLayoutComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('a.skip-link')?.getAttribute('href')).toContain('#main-content');
    expect(el.querySelector('main#main-content')).not.toBeNull();
    expect(el.querySelector('nav')).not.toBeNull();
    expect(el.querySelector('a[href="https://example.test/docs"]')?.getAttribute('target')).toBe('_blank');
    expect(el.querySelector('app-appearance-settings-drawer')).not.toBeNull();
    expect(el.querySelector('aside.nav-rail, header.mobile-header')).not.toBeNull();
  });
});
