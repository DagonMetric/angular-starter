import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { provideTranslations } from '@core/services/language/language.models';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type MasterLayoutType, type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { MasterLayoutComponent } from './master-layout.component';

const createSiteConfigForLayout = (layout: MasterLayoutType): SiteConfig => ({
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
  navigation: [{ id: 'home', labelKey: 'nav.home', path: '/', icon: 'home', exact: true }],
  footerLinks: [{ labelKey: 'nav.home', path: '/' }]
});

describe('MasterLayoutComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('renders Topbar1LayoutComponent when SITE_CONFIG.layout is topbar-1', () => {
    TestBed.configureTestingModule({
      imports: [MasterLayoutComponent],
      providers: [
        provideRouter([]),
        provideSiteConfig(createSiteConfigForLayout('topbar-1')),
        provideTranslations({ en: { 'brand.name': 'Test App', 'nav.home': 'Home' } }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(MasterLayoutComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-topbar-1-layout')).not.toBeNull();
    expect(element.querySelector('app-nav-rail-layout')).toBeNull();
  });

  it('renders NavRailLayoutComponent when SITE_CONFIG.layout is nav-rail', () => {
    TestBed.configureTestingModule({
      imports: [MasterLayoutComponent],
      providers: [
        provideRouter([]),
        provideSiteConfig(createSiteConfigForLayout('nav-rail')),
        provideTranslations({ en: { 'brand.name': 'Test App', 'nav.home': 'Home' } }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(MasterLayoutComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-nav-rail-layout')).not.toBeNull();
    expect(element.querySelector('app-topbar-1-layout')).toBeNull();
  });
});
