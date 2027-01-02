import { Component, signal } from '@angular/core';
import { DeferBlockState, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { LanguageService } from '@core/services/language/language.service';
import { provideTranslations } from '@core/services/language/language.models';
import type { ScrollDirection } from '@core/services/scroll-spy/scroll-spy.models';
import { ScrollSpyService } from '@core/services/scroll-spy/scroll-spy.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type AppCoreConfig, provideAppCoreConfig } from '@core/tokens/app-core-config.token';
import { SettingsDialogComponent } from '@shared/components/settings-dialog/settings-dialog.component';

import { StarterLayoutConfigService } from './starter-layout-config.service';
import { StarterLayoutComponent } from './starter-layout.component';

@Component({ selector: 'app-test-dummy-child', template: '<p>Child</p>' })
class DummyChildComponent {}

const createTestAppCoreConfig = (): AppCoreConfig => ({
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  titleKey: 'site.title',
  descriptionKey: 'site.description',
  organizationNameKey: 'site.organizationName',
  layout: {
    useContentContainer: true,
    logo: {
      path: '/icons/favicon.svg',
      altKey: 'site.logoAlt',
      width: 32,
      height: 32
    },
    wordMarkLogo: {
      path: '/images/wordmark-logo-22h.svg',
      altKey: 'site.logoAlt',
      width: 128,
      height: 22
    },
    topNavigation: {
      showNavIn: 'topToolbar',
      showNavIcons: false,
      textColorMode: 'default',
      navLinks: [
        { id: 'home', labelKey: 'nav.home', path: '/', icon: 'home', exact: true },
        { id: 'about', labelKey: 'nav.about', path: '/about', icon: 'info' },
        { id: 'docs', labelKey: 'nav.docs', path: 'https://example.test/docs', icon: 'open_in_new', external: true }
      ]
    },
    topToolbar: {
      brandPosition: 'beside-content-container',
      navPosition: 'content-container-left',
      sticky: true,
      useWordMarkLogo: false,
      useCompactLogoOnMobile: 'none',
      logoColorMode: 'original',
      showTitle: true,
      titleMobileMode: 'marquee',
      showLanguagePicker: false,
      showColorModePicker: false,
      showMoreMenu: true
    },
    secondaryToolbar: {
      navPosition: 'content-container-left',
      sticky: true
    },
    footer: {
      showFooter: true,
      showDivider: true,
      showLogo: false,
      useWordMarkLogo: false,
      logoColorMode: 'original',
      showCopyright: true,
      showLanguagePicker: true,
      links: [
        { labelKey: 'nav.home', path: '/' },
        { labelKey: 'nav.footerAbout', path: '/about' },
        { labelKey: 'nav.docs', path: 'https://example.test/docs', external: true }
      ]
    }
  },
  defaultLanguage: 'en',
  supportedLanguages: [
    { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr', intlLocale: 'en-US' },
    { code: 'my', nativeLabel: 'မြန်မာ', englishLabel: 'Myanmar', dir: 'ltr', intlLocale: 'my-MM' }
  ],
  defaultColorMode: 'system',
  defaultTextSize: 'default'
});

describe('StarterLayoutComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('renders StarterLayoutComponent with configurable topbar properties and settings more menu', async () => {
    const openDialogSpy = vi.fn();

    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          layout: {
            useContentContainer: true,
            logo: {
              path: '/icons/favicon.svg',
              altKey: 'site.logoAlt',
              width: 32,
              height: 32
            },
            wordMarkLogo: {
              path: '/images/wordmark-logo-22h.svg',
              altKey: 'site.logoAlt',
              width: 128,
              height: 22
            },
            topNavigation: {
              showNavIn: 'topToolbar',
              showNavIcons: false,
              textColorMode: 'default',
              navLinks: [
                { id: 'home', labelKey: 'nav.home', path: '/', icon: 'home', exact: true },
                { id: 'about', labelKey: 'nav.about', path: '/about', icon: 'info' },
                {
                  id: 'docs',
                  labelKey: 'nav.docs',
                  path: 'https://example.test/docs',
                  icon: 'open_in_new',
                  external: true
                }
              ]
            },
            topToolbar: {
              brandPosition: 'beside-content-container',
              navPosition: 'content-container-right',
              sticky: true,
              useWordMarkLogo: false,
              useCompactLogoOnMobile: 'none',
              logoColorMode: 'original',
              showTitle: true,
              titleMobileMode: 'marquee',
              showLanguagePicker: false,
              showColorModePicker: true,
              showMoreMenu: true
            }
          }
        }),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'common.opensInNewTab': 'opens in a new tab',
            'settings.title': 'Settings',
            'settings.siteTitle': 'Site settings',
            'nav.primary': 'Primary nav',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.footerAbout': 'About {{organization}}',
            'nav.docs': 'Docs',
            'nav.privacy': 'Privacy',
            'nav.terms': 'Terms'
          }
        }),
        { provide: MatDialog, useValue: { open: openDialogSpy } },
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const skipLink = el.querySelector<HTMLAnchorElement>('a.skip-link');
    const mainEl = el.querySelector<HTMLElement>('main#main-content');
    expect(skipLink?.getAttribute('href')).toContain('#main-content');
    expect(el.querySelector('header')).not.toBeNull();
    expect(mainEl).not.toBeNull();
    skipLink?.click();
    expect(document.activeElement).toBe(mainEl);
    expect(el.querySelector('nav.topbar__nav--content-container-right')).not.toBeNull();
    expect(el.querySelector('.topbar--contained-grid')).not.toBeNull();
    expect(el.querySelector('main.layout-main--contained')).not.toBeNull();
    expect(el.querySelector('.site-footer__inner--contained')).not.toBeNull();
    expect(el.querySelector('.brand-link--beside-content-container .brand-link__logo')).not.toBeNull();
    expect(el.querySelector('.brand-link--beside-content-container .brand-link__name')).not.toBeNull();
    expect(el.querySelector<HTMLImageElement>('.brand-link--beside-content-container img')?.getAttribute('alt')).toBe(
      ''
    );
    expect(
      el.querySelector<HTMLImageElement>('.brand-link--beside-content-container img')?.getAttribute('loading')
    ).toBe('eager');
    expect(
      el.querySelector<HTMLImageElement>('.brand-link--beside-content-container img')?.getAttribute('decoding')
    ).toBe('sync');
    expect(el.querySelector('.brand-link__name-wrap--mobile-marquee')).not.toBeNull();
    expect(el.querySelector('nav.topbar__nav mat-icon')).toBeNull();
    expect(el.querySelector('a[href="https://example.test/docs"]')?.getAttribute('target')).toBe('_blank');
    expect(el.querySelector('a[href="https://example.test/docs"]')?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(el.querySelector('a[href="https://example.test/docs"] .visually-hidden')?.textContent).toContain(
      'opens in a new tab'
    );
    expect(el.querySelector('.topbar__actions app-language-switcher')).toBeNull();
    expect(el.querySelector('app-color-mode-switcher')).not.toBeNull();
    expect(el.querySelector('app-text-size-switcher')).toBeNull();
    expect(el.querySelector('button.topbar__more-trigger')?.getAttribute('aria-label')).toBe('More options');
    expect(el.textContent).toContain('Starter App');
    expect(el.textContent).toContain('About');

    // Verify marquee activation when site title overflows its container
    const wrapEl = el.querySelector<HTMLElement>('.brand-link__name-wrap');
    const textEl = el.querySelector<HTMLElement>('.brand-link__name');
    expect(wrapEl).not.toBeNull();
    expect(textEl).not.toBeNull();
    if (wrapEl && textEl) {
      Object.defineProperty(wrapEl, 'clientWidth', { value: 80, configurable: true });
      Object.defineProperty(wrapEl, 'scrollWidth', { value: 160, configurable: true });
      Object.defineProperty(textEl, 'scrollWidth', { value: 160, configurable: true });
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();

      expect(wrapEl.classList.contains('brand-link__name-wrap--marquee-active')).toBe(true);
      expect(wrapEl.style.getPropertyValue('--app-brand-marquee-offset')).toBe('-84px');
      expect(wrapEl.style.getPropertyValue('--app-brand-marquee-duration')).toMatch(/^\d+s$/);
    }

    // cross-content-container places logo beside content container and title at content-container-left
    // Contained grid stays active while nav is aligned at content-container-right inside .topbar__nav-container
    fixture.componentRef.setInput('brandPosition', 'cross-content-container');
    fixture.componentRef.setInput('topToolbarNavPosition', 'content-container-right');
    fixture.componentRef.setInput('titleMobileMode', 'ellipsis');
    fixture.componentRef.setInput('showNavIcons', true);
    fixture.detectChanges();
    expect(el.querySelector('.brand-link--beside-content-container .brand-link__logo')).not.toBeNull();
    expect(el.querySelector('.brand-link--beside-content-container .brand-link__name')).toBeNull();
    expect(el.querySelector('.topbar__brand--logo-only')).not.toBeNull();
    expect(el.querySelector('.brand-link--beside-content-container')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.brand-link--beside-content-container')?.getAttribute('tabindex')).toBe('-1');
    expect(el.querySelector('.brand-link--beside-content-container')?.getAttribute('aria-current')).toBeNull();
    expect(el.querySelector<HTMLImageElement>('.brand-link--beside-content-container img')?.getAttribute('alt')).toBe(
      'Logo'
    );
    const decorativeMouseDown = new MouseEvent('mousedown', { cancelable: true });
    el.querySelector('.brand-link--beside-content-container')?.dispatchEvent(decorativeMouseDown);
    expect(decorativeMouseDown.defaultPrevented).toBe(true);
    expect(el.querySelector('.brand-link--content-container-left .brand-link__name')).not.toBeNull();
    expect(el.querySelector('.brand-link--content-container-left .brand-link__logo')).toBeNull();
    expect(el.querySelector('.topbar--contained-grid')).not.toBeNull();
    expect(el.querySelector('.topbar__nav-container--has-brand')).not.toBeNull();
    expect(el.querySelector('.topbar__nav-container nav.topbar__nav--content-container-right')).not.toBeNull();
    expect(el.querySelector('.topbar__actions nav.topbar__nav')).toBeNull();
    expect(el.querySelector('.brand-link__name-wrap--mobile-ellipsis')).not.toBeNull();
    expect(el.querySelectorAll('nav.topbar__nav mat-icon').length).toBeGreaterThan(0);

    // content-container-left places both logo and title inside content container left edge
    fixture.componentRef.setInput('brandPosition', 'content-container-left');
    fixture.detectChanges();
    expect(el.querySelector('.topbar--contained-grid')).not.toBeNull();
    expect(el.querySelector('.brand-link--content-container-left .brand-link__logo')).not.toBeNull();
    expect(el.querySelector('.brand-link--content-container-left .brand-link__name')).not.toBeNull();
    expect(el.querySelector('.brand-link--beside-content-container')).toBeNull();

    // When brand is toolbar-left and topbar nav is active, contained grid stays active to align nav to the content container
    fixture.componentRef.setInput('brandPosition', 'toolbar-left');
    fixture.detectChanges();
    expect(el.querySelector('.topbar--contained-grid')).not.toBeNull();
    expect(el.querySelector('.brand-link--toolbar-left .brand-link__logo')).not.toBeNull();
    expect(el.querySelector('.brand-link--toolbar-left .brand-link__name')).not.toBeNull();

    // Merge optional rel tokens with mandatory noopener noreferrer on external nav links
    fixture.componentRef.setInput('navLinks', [
      { id: 'home', labelKey: 'nav.home', path: '/', icon: 'home', exact: true },
      {
        id: 'docs',
        labelKey: 'nav.docs',
        path: 'https://example.test/docs',
        icon: 'open_in_new',
        external: true,
        rel: 'nofollow noopener'
      }
    ]);
    fixture.detectChanges();
    expect(el.querySelector('a[href="https://example.test/docs"]')?.getAttribute('rel')).toBe(
      'noopener noreferrer nofollow'
    );

    // Hide primary nav and show language picker -> contained grid turns off when brand is toolbar-left
    fixture.componentRef.setInput('showNavIn', 'none');
    fixture.componentRef.setInput('showLanguagePicker', true);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    expect(el.querySelector('.topbar--contained-grid')).toBeNull();
    fixture.detectChanges();
    expect(el.querySelector('.brand-link__name-wrap--mobile-ellipsis')).not.toBeNull();
    expect(el.querySelector('.brand-link__name')).not.toBeNull();
    expect(el.querySelector('nav.topbar__nav')).toBeNull();
    expect(el.querySelector('.topbar__actions app-language-switcher')).not.toBeNull();

    // Open more menu and click Settings
    const moreBtn = el.querySelector<HTMLButtonElement>('button.topbar__more-trigger');
    moreBtn?.click();
    fixture.detectChanges();

    const moreMenuEl = document.querySelector<HTMLElement>('.mat-mdc-menu-panel[role="menu"]');
    expect(moreMenuEl?.getAttribute('aria-label')).toBe('More options');

    const settingsBtn = document.querySelector<HTMLButtonElement>('button[mat-menu-item]');
    expect(settingsBtn?.textContent).toContain('Site settings');
    TestBed.inject(LanguageService).setSiteTerm('app');
    fixture.detectChanges();
    expect(settingsBtn?.textContent).toContain('Settings');
    expect(settingsBtn?.textContent).not.toContain('Site settings');
    TestBed.inject(LanguageService).resetSiteTerm();
    fixture.detectChanges();
    settingsBtn?.click();
    await vi.waitFor(() => {
      expect(openDialogSpy).toHaveBeenCalledWith(SettingsDialogComponent, {
        width: 'min(480px, 92vw)',
        maxWidth: '92vw',
        maxHeight: '90dvh',
        ariaModal: true,
        panelClass: 'no-print',
        autoFocus: 'dialog'
      });
    });

    // Hide more menu and switch to fluid container across topbar, main, and footer
    // In fluid mode (useContentContainer = false), brand and main nav lock to toolbar-left
    fixture.componentRef.setInput('showNavIn', 'topToolbar');
    fixture.componentRef.setInput('showMoreMenu', false);
    fixture.componentRef.setInput('useContentContainer', false);
    fixture.detectChanges();
    expect(el.querySelector('button.topbar__more-trigger')).toBeNull();
    expect(el.querySelector('.topbar--contained-grid')).toBeNull();
    expect(el.querySelector('main.layout-main--contained')).toBeNull();
    expect(el.querySelector('.site-footer__inner--contained')).toBeNull();
    expect(el.querySelector('.brand-link--toolbar-left')).not.toBeNull();
    expect(el.querySelector('.brand-link--beside-content-container')).toBeNull();
    expect(el.querySelector('.topbar__nav--content-container-left')).not.toBeNull();
  });

  it('preserves APP_CORE_CONFIG.layout.topToolbar defaults when routed with withComponentInputBinding()', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: StarterLayoutComponent }], withComponentInputBinding()),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'settings.title': 'Settings',
            'settings.siteTitle': 'Site settings',
            'nav.primary': 'Primary nav',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.footerAbout': 'About {{organization}}',
            'nav.docs': 'Docs',
            'nav.privacy': 'Privacy',
            'nav.terms': 'Terms'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const harness = await RouterTestingHarness.create('/');
    const el = harness.routeNativeElement;
    expect(el?.textContent).toContain('Starter App');
    expect(el?.querySelectorAll('nav.topbar__nav a').length).toBe(3);
    expect(el?.querySelector('button.topbar__more-trigger')).not.toBeNull();
  });

  it('renders configurable footer with copyright, links, language picker, and visibility toggle', async () => {
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'common.opensInNewTab': 'opens in a new tab',
            'common.copyright': '© {{year}} {{organization}}',
            'appearance.language': 'Language',
            'settings.title': 'Settings',
            'nav.primary': 'Primary nav',
            'nav.footer': 'Footer nav',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.footerAbout': 'About {{organization}}',
            'nav.docs': 'Docs',
            'nav.privacy': 'Privacy',
            'nav.terms': 'Terms'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('footer.site-footer')).not.toBeNull();
    expect(el.textContent).toContain('Example Org');
    const currentYear = new Date().getUTCFullYear();
    expect(el.querySelector('small.site-footer__copyright')?.textContent).toContain(String(currentYear));

    const languageService = TestBed.inject(LanguageService);
    languageService.setLanguage('my', { navigate: false });
    fixture.detectChanges();
    expect(el.querySelector('small.site-footer__copyright')?.textContent).toContain(
      new Intl.NumberFormat('my-MM', { useGrouping: false }).format(currentYear)
    );
    languageService.setLanguage('en', { navigate: false });
    fixture.detectChanges();
    const footerAnchors = Array.from(el.querySelectorAll('footer.site-footer nav a'));
    expect(footerAnchors.length).toBe(3);
    expect(footerAnchors[1].textContent.trim()).toBe('About Example Org');
    expect(footerAnchors[2].getAttribute('target')).toBe('_blank');
    expect(footerAnchors[2].getAttribute('rel')).toBe('noopener noreferrer');
    expect(footerAnchors[2].querySelector('mat-icon.site-footer__external-icon')?.textContent.trim()).toBe(
      'open_in_new'
    );
    expect(footerAnchors[2].querySelector('.visually-hidden')?.textContent).toContain('opens in a new tab');

    // Verify per-link showExternalIcon option on external footer links
    fixture.componentRef.setInput('footerLinks', [
      { labelKey: 'nav.docs', path: 'https://example.test/privacy', external: true, showExternalIcon: false },
      { labelKey: 'nav.about', path: 'https://example.test/terms', external: true }
    ]);
    fixture.detectChanges();
    const mixedExternalAnchors = Array.from(el.querySelectorAll('footer.site-footer nav a'));
    expect(mixedExternalAnchors[0].querySelector('mat-icon.site-footer__external-icon')).toBeNull();
    expect(mixedExternalAnchors[1].querySelector('mat-icon.site-footer__external-icon')?.textContent.trim()).toBe(
      'open_in_new'
    );

    // Verify {lang} placeholder interpolation on external footer links
    fixture.componentRef.setInput('footerLinks', [
      { labelKey: 'nav.docs', path: 'https://example.test/about/?lang={lang}', external: true }
    ]);
    fixture.detectChanges();
    expect(el.querySelector<HTMLAnchorElement>('footer.site-footer nav a')?.getAttribute('href')).toBe(
      'https://example.test/about/?lang=en'
    );
    languageService.setLanguage('my', { navigate: false });
    fixture.detectChanges();
    expect(el.querySelector<HTMLAnchorElement>('footer.site-footer nav a')?.getAttribute('href')).toBe(
      'https://example.test/about/?lang=my'
    );
    languageService.setLanguage('en', { navigate: false });
    fixture.componentRef.setInput('footerLinks', createTestAppCoreConfig().layout?.footer?.links);
    fixture.detectChanges();
    const footerLangTrigger = el.querySelector('.site-footer__language app-language-switcher button');
    expect(footerLangTrigger).not.toBeNull();
    expect(footerLangTrigger?.getAttribute('aria-label')).toBe('Language: English');
    expect(footerLangTrigger?.textContent).toContain('English');

    fixture.componentRef.setInput('showFooterLogo', true);
    fixture.detectChanges();
    expect(el.querySelector('img.site-footer__logo')).not.toBeNull();
    expect(el.querySelector('.site-footer__logo-mask')).toBeNull();
    expect(el.style.getPropertyValue('--_footer-logo-mask')).toBe('');

    fixture.componentRef.setInput('footerLogoColorMode', 'monochrome');
    fixture.detectChanges();
    const monoLogo = el.querySelector('img.site-footer__logo');
    const footerMask = el.querySelector<HTMLElement>('.site-footer__logo-mask');
    expect(monoLogo).not.toBeNull();
    expect(monoLogo?.classList.contains('site-footer__logo--monochrome')).toBe(true);
    expect(footerMask).not.toBeNull();
    expect(footerMask?.getAttribute('aria-hidden')).toBe('true');
    expect(el.style.getPropertyValue('--_footer-logo-mask')).toContain('/icons/favicon.svg');
    expect(el.querySelector('a.site-footer__logo-link')?.getAttribute('aria-label')).toBeNull();
    expect(monoLogo?.getAttribute('alt')).toBe('Logo');
    expect(el.querySelector('small.site-footer__copyright')).not.toBeNull();

    fixture.componentRef.setInput('useWordMarkLogo', true);
    fixture.componentRef.setInput('logoColorMode', 'monochrome');
    fixture.componentRef.setInput('textColorMode', 'muted');
    fixture.componentRef.setInput('footerUseWordMarkLogo', true);
    fixture.componentRef.setInput('footerTextColorMode', 'muted');
    fixture.detectChanges();
    expect(el.querySelector('mat-toolbar.topbar')?.classList.contains('topbar--text-muted')).toBe(true);
    expect(el.querySelector('footer.site-footer')?.classList.contains('site-footer--text-muted')).toBe(true);
    expect(el.querySelector('img.brand-link__logo')?.getAttribute('src')).toContain('wordmark-logo-22h.svg');
    expect(el.querySelector('img.brand-link__logo')?.classList.contains('brand-link__logo--wordmark')).toBe(true);
    expect(el.querySelector('img.brand-link__logo')?.classList.contains('brand-link__logo--monochrome')).toBe(true);
    expect(el.querySelector('.brand-link__logo-mask')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.style.getPropertyValue('--_logo-mask')).toContain('wordmark-logo-22h.svg');
    expect(el.querySelector('.brand-link__name-wrap')?.classList.contains('brand-link__name-wrap--with-wordmark')).toBe(
      true
    );
    expect(el.querySelector('img.site-footer__logo')?.getAttribute('src')).toContain('wordmark-logo-22h.svg');
    expect(el.querySelector('img.site-footer__logo')?.classList.contains('site-footer__logo--wordmark')).toBe(true);
    expect(el.querySelector('.site-footer__logo-wrap')?.classList.contains('site-footer__logo-wrap--wordmark')).toBe(
      true
    );
    expect(el.style.getPropertyValue('--_footer-logo-mask')).toContain('wordmark-logo-22h.svg');

    fixture.componentRef.setInput('useWordMarkLogo', false);
    fixture.componentRef.setInput('logoColorMode', 'original');
    fixture.componentRef.setInput('textColorMode', 'default');
    fixture.componentRef.setInput('footerUseWordMarkLogo', false);
    fixture.componentRef.setInput('footerLogoColorMode', 'original');
    fixture.componentRef.setInput('footerTextColorMode', 'default');
    fixture.detectChanges();
    expect(el.querySelector('mat-toolbar.topbar')?.classList.contains('topbar--text-muted')).toBe(false);
    expect(el.querySelector('footer.site-footer')?.classList.contains('site-footer--text-muted')).toBe(false);
    expect(el.querySelector('img.brand-link__logo')?.getAttribute('src')).toContain('favicon.svg');
    expect(el.querySelector('img.brand-link__logo')?.classList.contains('brand-link__logo--wordmark')).toBe(false);
    expect(el.querySelector('img.brand-link__logo')?.classList.contains('brand-link__logo--monochrome')).toBe(false);
    expect(el.querySelector('.brand-link__logo-mask')).toBeNull();
    expect(el.style.getPropertyValue('--_logo-mask')).toBe('');
    expect(el.querySelector('.brand-link__name-wrap')?.classList.contains('brand-link__name-wrap--with-wordmark')).toBe(
      false
    );
    expect(el.querySelector('img.site-footer__logo')?.getAttribute('src')).toContain('favicon.svg');
    expect(el.querySelector('img.site-footer__logo')?.classList.contains('site-footer__logo--wordmark')).toBe(false);
    expect(el.querySelector('.site-footer__logo-mask')).toBeNull();
    expect(el.style.getPropertyValue('--_footer-logo-mask')).toBe('');

    // Footer divider toggles via input and StarterLayoutConfigService
    expect(el.querySelector('.site-footer__divider')).not.toBeNull();
    expect(el.querySelector('.site-footer__divider')?.getAttribute('aria-hidden')).toBe('true');
    fixture.componentRef.setInput('showFooterDivider', false);
    fixture.detectChanges();
    expect(el.querySelector('.site-footer__divider')).toBeNull();
    fixture.componentRef.setInput('showFooterDivider', true);
    fixture.detectChanges();
    expect(el.querySelector('.site-footer__divider')).not.toBeNull();

    // Suppress empty <footer> landmark when all footer sections are hidden/empty
    fixture.componentRef.setInput('showFooterLogo', false);
    fixture.componentRef.setInput('showCopyright', false);
    fixture.componentRef.setInput('showFooterLanguagePicker', false);
    fixture.componentRef.setInput('footerLinks', []);
    fixture.detectChanges();
    expect(el.querySelector('footer.site-footer')).toBeNull();

    // Footer renders when only language picker is visible
    fixture.componentRef.setInput('showFooterLanguagePicker', true);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();
    expect(el.querySelector('footer.site-footer')).not.toBeNull();
    expect(el.querySelector('.site-footer__language app-language-switcher button')).not.toBeNull();

    fixture.componentRef.setInput('showFooterLanguagePicker', false);
    fixture.componentRef.setInput('showCopyright', true);
    fixture.detectChanges();
    expect(el.querySelector('footer.site-footer')).not.toBeNull();

    fixture.componentRef.setInput('showFooter', false);
    fixture.detectChanges();
    expect(el.querySelector('footer.site-footer')).toBeNull();

    const layoutConfig = TestBed.inject(StarterLayoutConfigService);
    layoutConfig.patch({ showFooter: true, footerTextColorMode: 'muted' });
    fixture.detectChanges();
    expect(el.querySelector('footer.site-footer')).not.toBeNull();
    expect(el.querySelector('footer.site-footer')?.classList.contains('site-footer--text-muted')).toBe(true);
    layoutConfig.reset();
    fixture.detectChanges();
    expect(el.querySelector('footer.site-footer')).toBeNull();
  });

  it('renders tab-styled secondary toolbar automatically when showNavIn is secondaryToolbar', () => {
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          layout: {
            ...createTestAppCoreConfig().layout,
            useContentContainer: true,
            topNavigation: {
              showNavIn: 'secondaryToolbar',
              showNavIcons: false,
              textColorMode: 'default',
              navLinks: [
                { id: 'home', labelKey: 'nav.home', path: '/', icon: 'home', exact: true },
                { id: 'about', labelKey: 'nav.about', path: '/about', icon: 'info' },
                {
                  id: 'docs',
                  labelKey: 'nav.docs',
                  path: 'https://example.test/docs',
                  icon: 'open_in_new',
                  external: true
                }
              ]
            },
            secondaryToolbar: {
              navPosition: 'content-container-left',
              sticky: true
            }
          }
        }),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'common.opensInNewTab': 'opens in a new tab',
            'settings.title': 'Settings',
            'settings.siteTitle': 'Site settings',
            'nav.primary': 'Primary nav',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.docs': 'Docs'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.layout-shell--sticky-both')).not.toBeNull();
    expect(el.querySelector('header.layout-header--sticky')).not.toBeNull();
    expect(el.querySelector('nav.topbar__nav')).toBeNull();
    expect(el.querySelector('mat-toolbar.topbar')?.classList.contains('topbar--with-secondary')).toBe(true);
    expect(el.querySelector('mat-toolbar.topbar')?.classList.contains('topbar--with-non-sticky-secondary')).toBe(false);
    const stickySecondary = el.querySelector('header.layout-header mat-toolbar.secondary-toolbar');
    expect(stickySecondary).not.toBeNull();
    expect(stickySecondary?.querySelector('.secondary-toolbar__inner--contained')).not.toBeNull();
    expect(stickySecondary?.querySelector('.secondary-toolbar__inner--content-container-left')).not.toBeNull();
    expect(stickySecondary?.querySelector('nav.secondary-toolbar__nav')?.getAttribute('aria-label')).toBe(
      'Primary nav'
    );
    expect(stickySecondary?.querySelectorAll('a.secondary-toolbar__tab').length).toBe(3);
    expect(stickySecondary?.querySelector('nav.secondary-toolbar__nav mat-icon')).toBeNull();
    expect(
      stickySecondary?.querySelector('a[href="https://example.test/docs"] .visually-hidden')?.textContent
    ).toContain('opens in a new tab');

    // Switch topToolbar sticky to false while secondary stays sticky -> solo sticky secondary toolbar
    const layoutConfig = TestBed.inject(StarterLayoutConfigService);
    layoutConfig.patch({ topToolbarSticky: false });
    fixture.detectChanges();

    expect(el.querySelector('header.layout-header--sticky')).toBeNull();
    expect(el.querySelector('.layout-shell--sticky-secondary-only')).not.toBeNull();
    expect(el.querySelector('header.layout-header mat-toolbar.secondary-toolbar')).toBeNull();
    expect(el.querySelector('mat-toolbar.secondary-toolbar--sticky-solo')).not.toBeNull();
    expect(el.querySelector('mat-toolbar.topbar')?.classList.contains('topbar--with-non-sticky-secondary')).toBe(false);

    // Switch secondary sticky to false too -> neither toolbar is sticky
    layoutConfig.patch({ secondaryToolbarSticky: false });
    fixture.detectChanges();

    expect(el.querySelector('.layout-shell--no-sticky-header')).not.toBeNull();
    expect(el.querySelector('mat-toolbar.secondary-toolbar--sticky-solo')).toBeNull();

    // Restore topToolbar sticky, keep secondary non-sticky, align toolbar-left, enable icons, and apply muted text color mode
    layoutConfig.patch({
      topToolbarSticky: true,
      secondaryToolbarSticky: false,
      secondaryToolbarNavPosition: 'toolbar-left',
      showNavIcons: true,
      textColorMode: 'muted'
    });
    fixture.detectChanges();

    expect(el.querySelector('header.layout-header--sticky')).not.toBeNull();
    expect(el.querySelector('.layout-shell--sticky-both')).toBeNull();
    expect(el.querySelector('header.layout-header mat-toolbar.secondary-toolbar')).toBeNull();
    expect(el.querySelector('mat-toolbar.topbar')?.classList.contains('topbar--with-non-sticky-secondary')).toBe(true);
    const nonStickySecondary = el.querySelector('mat-toolbar.secondary-toolbar');
    expect(nonStickySecondary).not.toBeNull();
    expect(nonStickySecondary?.classList.contains('secondary-toolbar--text-muted')).toBe(true);
    expect(nonStickySecondary?.querySelector('.secondary-toolbar__inner--contained')).toBeNull();
    expect(nonStickySecondary?.querySelector('.secondary-toolbar__inner--toolbar-left')).not.toBeNull();
    expect(nonStickySecondary?.querySelectorAll('a.secondary-toolbar__tab mat-icon').length).toBe(3);

    // Fluid container mode maps content-container-left -> toolbar-left and removes --contained
    layoutConfig.patch({
      useContentContainer: false,
      secondaryToolbarNavPosition: 'content-container-left'
    });
    fixture.detectChanges();
    expect(el.querySelector('.secondary-toolbar__inner--contained')).toBeNull();
    expect(el.querySelector('.secondary-toolbar__inner--toolbar-left')).not.toBeNull();

    // Move main nav to topToolbar -> secondary toolbar hides automatically and uses topToolbarNavPosition independently
    layoutConfig.patch({
      useContentContainer: true,
      showNavIn: 'topToolbar',
      topToolbarNavPosition: 'content-container-right'
    });
    fixture.detectChanges();
    expect(el.querySelector('mat-toolbar.secondary-toolbar')).toBeNull();
    expect(el.querySelector('.topbar__nav-container nav.topbar__nav--content-container-right')).not.toBeNull();

    // Hide main nav completely -> neither toolbar shows nav
    layoutConfig.patch({ showNavIn: 'none' });
    fixture.detectChanges();
    expect(el.querySelector('mat-toolbar.secondary-toolbar')).toBeNull();
    expect(el.querySelector('nav.topbar__nav')).toBeNull();

    layoutConfig.reset();
    fixture.detectChanges();
    expect(el.querySelector('header.layout-header mat-toolbar.secondary-toolbar')).not.toBeNull();
  });

  it('falls back beside-content-container and cross-content-container brand to toolbar-left with adjacent nav when gutter space is insufficient', () => {
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'settings.title': 'Settings',
            'settings.siteTitle': 'Site settings',
            'nav.primary': 'Primary nav',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.docs': 'Docs'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const topbarEl = el.querySelector<HTMLElement>('mat-toolbar.topbar');
    const titleEl = el.querySelector<HTMLElement>('.brand-link__name');
    expect(topbarEl).not.toBeNull();
    expect(titleEl).not.toBeNull();

    // Below 1440px desktop beside-brand grid breakpoint (mobile & 1366px laptops), keeps SSR DOM without re-mounting brand logo.
    if (topbarEl && titleEl) {
      Object.defineProperty(topbarEl, 'clientWidth', { value: 1366, configurable: true });
      Object.defineProperty(titleEl, 'scrollWidth', { value: 140, configurable: true });
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
    }
    expect(el.querySelector('.brand-link--beside-content-container .brand-link__logo')).not.toBeNull();

    // At 1440px, gutter is (1440 - 1200) / 2 - 24 = 96px.
    // beside-content-container needs logo (32) + gap (12) + title (140) = 184px -> falls back to toolbar-left with adjacent nav.
    fixture.componentRef.setInput('topToolbarNavPosition', 'content-container-right');
    if (topbarEl && titleEl) {
      Object.defineProperty(topbarEl, 'clientWidth', { value: 1440, configurable: true });
      Object.defineProperty(titleEl, 'scrollWidth', { value: 140, configurable: true });
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
    }

    expect(el.querySelector('.brand-link--toolbar-left .brand-link__logo')).not.toBeNull();
    expect(el.querySelector('.brand-link--toolbar-left .brand-link__name')).not.toBeNull();
    expect(el.querySelector('.brand-link--beside-content-container')).toBeNull();
    expect(el.querySelector('.brand-link--content-container-left')).toBeNull();
    expect(el.querySelector('.topbar--contained-grid')).toBeNull();
    expect(el.querySelector('nav.topbar__nav--content-container-left')).not.toBeNull();

    // cross-content-container with 32px logo fits inside 96px gutter at 1440px -> stays cross-content-container without wide-brand class.
    fixture.componentRef.setInput('brandPosition', 'cross-content-container');
    fixture.detectChanges();
    expect(el.querySelector('.topbar--contained-grid')).not.toBeNull();
    expect(el.querySelector('.brand-link--beside-content-container .brand-link__logo')).not.toBeNull();
    expect(el.querySelector('.brand-link--content-container-left .brand-link__name')).not.toBeNull();
    expect(el.querySelector('.topbar--has-wide-beside-brand')).toBeNull();

    // Switching to 128px wordmark logo activates the 1536px wide-brand breakpoint so 1440px keeps SSR flex DOM with zero hydration CLS.
    fixture.componentRef.setInput('useWordMarkLogo', true);
    fixture.detectChanges();
    expect(el.querySelector('.topbar--has-wide-beside-brand')).not.toBeNull();
    expect(el.querySelector('.brand-link--beside-content-container .brand-link__logo')).not.toBeNull();
    expect(el.querySelector('.brand-link--content-container-left .brand-link__name')).not.toBeNull();
    expect(el.querySelector('picture.brand-link__picture')).toBeNull();

    // At 1536px, gutter is (1536 - 1200) / 2 - 24 = 144px, so 128px wordmark fits in the 3-column grid without fallback.
    if (topbarEl) {
      Object.defineProperty(topbarEl, 'clientWidth', { value: 1536, configurable: true });
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
    }
    expect(el.querySelector('.brand-link--beside-content-container .brand-link__logo')).not.toBeNull();
    expect(el.querySelector('.brand-link--content-container-left .brand-link__name')).not.toBeNull();

    // An extra-wide 180px wordmark exceeds the 144px gutter at 1536px -> falls back to toolbar-left with adjacent nav.
    fixture.componentRef.setInput('wordMarkLogo', {
      path: '/images/wordmark-logo-22h.svg',
      altKey: 'site.logoAlt',
      width: 180,
      height: 22
    });
    fixture.detectChanges();
    expect(el.querySelector('.brand-link--toolbar-left .brand-link__logo')).not.toBeNull();
    expect(el.querySelector('.brand-link--toolbar-left .brand-link__name')).not.toBeNull();
    expect(el.querySelector('.brand-link--beside-content-container')).toBeNull();
    expect(el.querySelector('.brand-link--content-container-left')).toBeNull();
    expect(el.querySelector('.topbar--contained-grid')).toBeNull();
    expect(el.querySelector('.topbar--has-wide-beside-brand')).toBeNull();
    expect(el.querySelector('nav.topbar__nav--content-container-left')).not.toBeNull();

    // Scrollbar boundary check: when window.innerWidth is 1536px (CSS @media active) but topbarEl.clientWidth is 1521px (15px scrollbar),
    // measureBesideBrandFit still uses viewportWidth >= 1536 so overflowing beside-content-container stays in toolbar-left without jumping.
    const originalInnerWidth = window.innerWidth;
    try {
      Object.defineProperty(window, 'innerWidth', { value: 1536, configurable: true });
      if (topbarEl) {
        Object.defineProperty(topbarEl, 'clientWidth', { value: 1521, configurable: true });
      }
      fixture.componentRef.setInput('brandPosition', 'beside-content-container');
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
      expect(el.querySelector('.brand-link--toolbar-left')).not.toBeNull();
      expect(el.querySelector('.topbar--contained-grid')).toBeNull();
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: originalInnerWidth, configurable: true });
    }

    // Setting useCompactLogoOnMobile to 'tablet' or 'desktop' wraps wordmark in <picture> with matching <source> media query and loading="eager".
    fixture.componentRef.setInput('useCompactLogoOnMobile', 'tablet');
    fixture.componentRef.setInput('logoColorMode', 'monochrome');
    fixture.detectChanges();
    const pictureEl = el.querySelector<HTMLPictureElement>('picture.brand-link__picture');
    const sourceEl = el.querySelector<HTMLSourceElement>('picture.brand-link__picture source');
    const pictureImg = el.querySelector<HTMLImageElement>('picture.brand-link__picture img.brand-link__logo');
    expect(pictureEl?.classList.contains('brand-link__picture--bp-tablet')).toBe(true);
    expect(sourceEl).not.toBeNull();
    expect(sourceEl?.getAttribute('media')).toBe('(max-width: 599.98px)');
    expect(sourceEl?.getAttribute('srcset')).toBe('/icons/favicon.svg');
    expect(sourceEl?.getAttribute('type')).toBe('image/svg+xml');
    expect(sourceEl?.getAttribute('width')).toBe('32');
    expect(sourceEl?.getAttribute('height')).toBe('32');
    expect(pictureImg?.getAttribute('loading')).toBe('eager');
    expect(pictureImg?.getAttribute('decoding')).toBe('sync');
    expect(pictureImg?.classList.contains('brand-link__logo--wordmark')).toBe(true);
    expect(pictureImg?.classList.contains('brand-link__logo--monochrome')).toBe(true);
    expect(el.querySelector('.brand-link__logo-mask')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.style.getPropertyValue('--_logo-mask')).toContain('wordmark-logo-22h.svg');
    expect(el.style.getPropertyValue('--_logo-compact-mask')).toContain('/icons/favicon.svg');

    fixture.componentRef.setInput('useCompactLogoOnMobile', 'desktop');
    fixture.detectChanges();
    expect(pictureEl?.classList.contains('brand-link__picture--bp-desktop')).toBe(true);
    expect(sourceEl?.getAttribute('media')).toBe('(max-width: 959.98px)');
    expect(el.style.getPropertyValue('--_logo-compact-mask')).toContain('/icons/favicon.svg');

    fixture.componentRef.setInput('useCompactLogoOnMobile', 'none');
    fixture.detectChanges();
    expect(el.querySelector('picture.brand-link__picture')).toBeNull();
    expect(el.style.getPropertyValue('--_logo-compact-mask')).toBe('');
  });

  it('detaches ResizeObserver when neither beside-brand nor marquee layout measurement is needed', () => {
    const observeSpy = vi.fn();
    const unobserveSpy = vi.fn();
    const disconnectSpy = vi.fn();
    const originalResizeObserver = globalThis.ResizeObserver;

    class MockResizeObserver {
      observe = observeSpy;
      unobserve = unobserveSpy;
      disconnect = disconnectSpy;
    }

    Object.defineProperty(globalThis, 'ResizeObserver', {
      value: MockResizeObserver,
      configurable: true,
      writable: true
    });

    try {
      TestBed.configureTestingModule({
        imports: [StarterLayoutComponent],
        providers: [
          provideRouter([]),
          provideAppCoreConfig({
            ...createTestAppCoreConfig(),
            layout: {
              ...createTestAppCoreConfig().layout,
              useContentContainer: true,
              topToolbar: {
                brandPosition: 'content-container-left',
                navPosition: 'content-container-left',
                sticky: true,
                useWordMarkLogo: false,
                useCompactLogoOnMobile: 'none',
                logoColorMode: 'original',
                showTitle: true,
                titleMobileMode: 'ellipsis',
                showLanguagePicker: false,
                showColorModePicker: false,
                showMoreMenu: true
              }
            }
          }),
          provideTranslations({
            en: {
              'site.title': 'Starter App',
              'site.logoAlt': 'Logo',
              'site.organizationName': 'Example Org',
              'common.skipToContent': 'Skip to content',
              'common.moreOptions': 'More options',
              'settings.title': 'Settings',
              'nav.primary': 'Primary nav',
              'nav.home': 'Home'
            }
          }),
          { provide: LOCAL_STORAGE, useValue: null }
        ]
      });

      const fixture = TestBed.createComponent(StarterLayoutComponent);
      fixture.detectChanges();

      // Neither beside-brand nor marquee is active -> no elements are observed
      expect(observeSpy).not.toHaveBeenCalled();

      // Enabling marquee observes only the brand title wrap & text elements (not topbar)
      fixture.componentRef.setInput('titleMobileMode', 'marquee');
      fixture.detectChanges();
      expect(observeSpy).toHaveBeenCalledTimes(2);

      // Switching back to ellipsis disconnects the observer
      fixture.componentRef.setInput('titleMobileMode', 'ellipsis');
      fixture.detectChanges();
      expect(disconnectSpy).toHaveBeenCalled();

      // Re-enabling marquee then hiding the title also disconnects the observer
      observeSpy.mockClear();
      disconnectSpy.mockClear();
      fixture.componentRef.setInput('titleMobileMode', 'marquee');
      fixture.detectChanges();
      expect(observeSpy).toHaveBeenCalledTimes(2);

      fixture.componentRef.setInput('showTitle', false);
      fixture.detectChanges();
      expect(disconnectSpy).toHaveBeenCalled();
    } finally {
      Object.defineProperty(globalThis, 'ResizeObserver', {
        value: originalResizeObserver,
        configurable: true,
        writable: true
      });
    }
  });

  it('opens SettingsDialogComponent focused on cookies section via footer query-param link and cleans up query params', async () => {
    const openDialogSpy = vi.fn();
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([
          {
            path: '',
            component: StarterLayoutComponent,
            children: [{ path: 'about', component: DummyChildComponent }]
          }
        ]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          cookieConsent: {
            enabled: true,
            showDecline: true,
            learnMorePath: '/privacy',
            position: 'right',
            useInverseColorMode: true
          },
          layout: {
            ...createTestAppCoreConfig().layout,
            useContentContainer: true,
            footer: {
              showFooter: true,
              showDivider: true,
              showLogo: false,
              useWordMarkLogo: true,
              logoColorMode: 'original',
              showCopyright: false,
              showLanguagePicker: false,
              links: [
                { labelKey: 'nav.footerPrivacy', path: '/privacy' },
                { labelKey: 'nav.footerCookiePreferences', path: '?open-dialog=settings&dialog-section=cookies' }
              ]
            }
          }
        }),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'settings.title': 'Settings',
            'nav.primary': 'Primary nav',
            'nav.footer': 'Footer nav',
            'nav.footerPrivacy': 'Privacy Policy',
            'nav.footerCookiePreferences': 'Cookie Preferences'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null },
        { provide: MatDialog, useValue: { open: openDialogSpy, openDialogs: [] } }
      ]
    });

    const harness = await RouterTestingHarness.create('/about?keep=1#top');
    const router = TestBed.inject(Router);
    const el = harness.routeNativeElement;
    const cookieLink = Array.from(
      el?.querySelectorAll<HTMLAnchorElement>('footer.site-footer a.site-footer__link') ?? []
    ).find((link) => link.textContent.trim() === 'Cookie Preferences');
    expect(cookieLink).not.toBeNull();
    expect(cookieLink?.getAttribute('rel')).toBe('nofollow');
    expect(cookieLink?.getAttribute('href')).toContain('/about?');
    expect(cookieLink?.getAttribute('href')).toContain('open-dialog=settings');
    expect(cookieLink?.getAttribute('href')).toContain('dialog-section=cookies');

    cookieLink?.click();
    await vi.waitFor(() => {
      expect(openDialogSpy).toHaveBeenCalledWith(SettingsDialogComponent, {
        width: 'min(480px, 92vw)',
        maxWidth: '92vw',
        maxHeight: '90dvh',
        ariaModal: true,
        panelClass: 'no-print',
        autoFocus: false,
        data: { section: 'cookies' }
      });
    });
    expect(router.url).toBe('/about?keep=1#top');

    // Deep-link navigation via URL query params also opens the dialog and cleans up the URL
    openDialogSpy.mockClear();
    await router.navigateByUrl('/about?keep=1&open-dialog=settings&dialog-section=language#top');
    await vi.waitFor(() => {
      expect(openDialogSpy).toHaveBeenCalledWith(SettingsDialogComponent, {
        width: 'min(480px, 92vw)',
        maxWidth: '92vw',
        maxHeight: '90dvh',
        ariaModal: true,
        panelClass: 'no-print',
        autoFocus: false,
        data: { section: 'language' }
      });
      expect(router.url).toBe('/about?keep=1#top');
    });
  });

  it('re-focuses the target section instead of opening a duplicate SettingsDialogComponent when already open', async () => {
    const openDialogSpy = vi.fn();
    const focusSectionSpy = vi.fn();
    const existingDialogInstance = Object.create(SettingsDialogComponent.prototype) as SettingsDialogComponent;
    existingDialogInstance.focusSection = focusSectionSpy;

    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([{ path: '', component: StarterLayoutComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'settings.title': 'Settings',
            'nav.primary': 'Primary nav',
            'nav.footer': 'Footer nav'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null },
        {
          provide: MatDialog,
          useValue: { open: openDialogSpy, openDialogs: [{ componentInstance: existingDialogInstance }] }
        }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    fixture.detectChanges();

    await fixture.componentInstance.openSettingsDialog('cookies');
    expect(openDialogSpy).not.toHaveBeenCalled();
    expect(focusSectionSpy).toHaveBeenCalledWith('cookies');
  });

  it('toggles main full-bleed mode from route data while keeping topbar and footer contained', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            {
              path: '',
              component: StarterLayoutComponent,
              children: [
                { path: '', pathMatch: 'full', component: DummyChildComponent, data: { fullBleedMain: true } },
                { path: 'contained', component: DummyChildComponent },
                {
                  path: 'docs',
                  data: { fullBleedMain: true },
                  children: [
                    { path: 'guide', component: DummyChildComponent },
                    { path: 'narrow', component: DummyChildComponent, data: { fullBleedMain: false } }
                  ]
                }
              ]
            }
          ],
          withComponentInputBinding()
        ),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'settings.title': 'Settings',
            'nav.primary': 'Primary nav',
            'nav.footer': 'Footer nav',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.footerAbout': 'About {{organization}}',
            'nav.docs': 'Docs'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const harness = await RouterTestingHarness.create('/');
    const el = harness.routeNativeElement;
    expect(el?.querySelector('.brand-link--beside-content-container')?.getAttribute('aria-current')).toBe('page');
    expect(el?.querySelector('main.layout-main--full-bleed')).not.toBeNull();
    expect(el?.querySelector('main.layout-main--contained')).toBeNull();
    expect(el?.querySelector('.topbar--contained-grid')).not.toBeNull();
    expect(el?.querySelector('.site-footer__inner--contained')).not.toBeNull();

    await harness.navigateByUrl('/contained');
    expect(el?.querySelector('.brand-link--beside-content-container')?.getAttribute('aria-current')).toBeNull();
    expect(el?.querySelector('main.layout-main--contained')).not.toBeNull();
    expect(el?.querySelector('main.layout-main--full-bleed')).toBeNull();

    // Descendant route inherits parent fullBleedMain: true
    await harness.navigateByUrl('/docs/guide');
    expect(el?.querySelector('main.layout-main--full-bleed')).not.toBeNull();
    expect(el?.querySelector('main.layout-main--contained')).toBeNull();

    // Child route can explicitly opt back into contained main with fullBleedMain: false
    await harness.navigateByUrl('/docs/narrow');
    expect(el?.querySelector('main.layout-main--contained')).not.toBeNull();
    expect(el?.querySelector('main.layout-main--full-bleed')).toBeNull();
  });

  it('supports route data showNavIn and hideSecondaryToolbar overrides cleanly across navigations', async () => {
    const baseConfig = createTestAppCoreConfig();
    const secondaryNavConfig: AppCoreConfig = {
      ...baseConfig,
      layout: {
        ...baseConfig.layout,
        useContentContainer: true,
        topNavigation: {
          showNavIn: 'secondaryToolbar',
          showNavIcons: false,
          textColorMode: 'default',
          navLinks: [{ id: 'home', labelKey: 'nav.home', path: '/', exact: true }]
        }
      }
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            {
              path: '',
              component: StarterLayoutComponent,
              children: [
                { path: '', pathMatch: 'full', component: DummyChildComponent },
                { path: '404', component: DummyChildComponent, data: { hideSecondaryToolbar: true } },
                { path: 'top-nav', component: DummyChildComponent, data: { showNavIn: 'topToolbar' } }
              ]
            }
          ],
          withComponentInputBinding()
        ),
        provideAppCoreConfig(secondaryNavConfig),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'settings.title': 'Settings',
            'nav.primary': 'Primary nav',
            'nav.footer': 'Footer nav',
            'nav.home': 'Home'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const harness = await RouterTestingHarness.create('/');
    const el = harness.routeNativeElement;
    expect(el?.querySelector('mat-toolbar.secondary-toolbar')).not.toBeNull();

    await harness.navigateByUrl('/404');
    expect(el?.querySelector('mat-toolbar.secondary-toolbar')).toBeNull();
    expect(el?.querySelector('nav.topbar__nav')).toBeNull();

    await harness.navigateByUrl('/top-nav');
    expect(el?.querySelector('mat-toolbar.secondary-toolbar')).toBeNull();
    expect(el?.querySelector('nav.topbar__nav')).not.toBeNull();

    await harness.navigateByUrl('/');
    expect(el?.querySelector('mat-toolbar.secondary-toolbar')).not.toBeNull();
  });

  it('supports logo-only topToolbar.showTitle: false with accessible alt text, brand positions, and no-logo fallback', () => {
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Starter App',
            'site.emptyAlt': '   ',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'settings.title': 'Settings',
            'nav.primary': 'Primary nav',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.docs': 'Docs'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    const layoutConfigService = TestBed.inject(StarterLayoutConfigService);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const topbarEl = el.querySelector<HTMLElement>('mat-toolbar.topbar');
    const initialTitleEl = el.querySelector<HTMLElement>('.brand-link__name');

    // Cache a wide title at 1440px in beside-content-container so we verify showTitle: false ignores stale title width
    if (topbarEl && initialTitleEl) {
      Object.defineProperty(topbarEl, 'clientWidth', { value: 1440, configurable: true });
      Object.defineProperty(initialTitleEl, 'scrollWidth', { value: 140, configurable: true });
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
    }
    expect(el.querySelector('.brand-link--toolbar-left')).not.toBeNull();

    // Hide title via StarterLayoutConfigService override -> beside-content-container now fits 32px logo in 96px gutter
    layoutConfigService.patch({ showTitle: false });
    fixture.detectChanges();
    expect(el.querySelector('.brand-link__name')).toBeNull();
    const besideLink = el.querySelector<HTMLAnchorElement>('.brand-link--beside-content-container');
    expect(besideLink).not.toBeNull();
    expect(besideLink?.getAttribute('aria-hidden')).toBeNull();
    expect(besideLink?.getAttribute('tabindex')).toBeNull();
    expect(besideLink?.querySelector<HTMLImageElement>('img.brand-link__logo')?.getAttribute('alt')).toBe(
      'Starter App'
    );
    expect(el.querySelector('.topbar__brand--logo-only')).not.toBeNull();

    // cross-content-container with showTitle: false promotes the beside logo to the sole focusable Home link
    fixture.componentRef.setInput('brandPosition', 'cross-content-container');
    fixture.detectChanges();
    const crossLink = el.querySelector<HTMLAnchorElement>('.brand-link--beside-content-container');
    expect(crossLink).not.toBeNull();
    expect(crossLink?.getAttribute('aria-hidden')).toBeNull();
    expect(crossLink?.getAttribute('tabindex')).toBeNull();
    const activeMouseDown = new MouseEvent('mousedown', { cancelable: true });
    crossLink?.dispatchEvent(activeMouseDown);
    expect(activeMouseDown.defaultPrevented).toBe(false);
    expect(crossLink?.querySelector<HTMLImageElement>('img.brand-link__logo')?.getAttribute('alt')).toBe('Starter App');
    expect(el.querySelector('.brand-link--content-container-left')).toBeNull();

    // content-container-left and toolbar-left also render logo-only with non-empty alt text
    fixture.componentRef.setInput('brandPosition', 'content-container-left');
    fixture.detectChanges();
    expect(el.querySelector('.brand-link__name')).toBeNull();
    expect(
      el
        .querySelector<HTMLImageElement>('.brand-link--content-container-left img.brand-link__logo')
        ?.getAttribute('alt')
    ).toBe('Starter App');

    fixture.componentRef.setInput('brandPosition', 'toolbar-left');
    fixture.detectChanges();
    expect(el.querySelector('.brand-link__name')).toBeNull();
    expect(
      el.querySelector<HTMLImageElement>('.brand-link--toolbar-left img.brand-link__logo')?.getAttribute('alt')
    ).toBe('Starter App');

    // Empty or missing logo.altKey translation falls back to siteTitle so logo-only Home link never loses its accessible name
    fixture.componentRef.setInput('logo', {
      path: '/icons/favicon.svg',
      altKey: 'site.emptyAlt',
      width: 32,
      height: 32
    });
    fixture.detectChanges();
    expect(
      el.querySelector<HTMLImageElement>('.brand-link--toolbar-left img.brand-link__logo')?.getAttribute('alt')
    ).toBe('Starter App');

    fixture.componentRef.setInput('logo', {
      path: '/icons/favicon.svg',
      altKey: 'site.missingAltKey',
      width: 32,
      height: 32
    });
    fixture.detectChanges();
    expect(
      el.querySelector<HTMLImageElement>('.brand-link--toolbar-left img.brand-link__logo')?.getAttribute('alt')
    ).toBe('Starter App');

    // When no logo is configured at all, showTitle: false safely falls back to rendering the site title
    TestBed.resetTestingModule();
    const configWithoutLogos = createTestAppCoreConfig();
    const baseLayout = configWithoutLogos.layout;
    const baseTopToolbar = baseLayout?.topToolbar;
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([]),
        provideAppCoreConfig({
          ...configWithoutLogos,
          layout: {
            ...baseLayout,
            useContentContainer: true,
            logo: undefined,
            wordMarkLogo: undefined,
            ...(baseTopToolbar ? { topToolbar: { ...baseTopToolbar, showTitle: false } } : {})
          }
        }),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'settings.title': 'Settings',
            'nav.primary': 'Primary nav',
            'nav.home': 'Home'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const noLogoFixture = TestBed.createComponent(StarterLayoutComponent);
    noLogoFixture.detectChanges();
    const noLogoEl = noLogoFixture.nativeElement as HTMLElement;
    expect(noLogoEl.querySelector('.brand-link__logo')).toBeNull();
    expect(noLogoEl.querySelector('.brand-link__name')?.textContent.trim()).toBe('Starter App');
  });

  it('supports responsive mobileNavMode ("menu" & "secondaryToolbar"), per-picker mobile collapse, and nav scroll overflow classes', () => {
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'common.opensInNewTab': 'opens in a new tab',
            'settings.title': 'Settings',
            'nav.primary': 'Primary navigation',
            'nav.menu': 'Navigation menu',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.docs': 'Docs'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    const layoutConfigService = TestBed.inject(StarterLayoutConfigService);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const topbarEl = el.querySelector<HTMLElement>('mat-toolbar.topbar');
    const shellEl = el.querySelector<HTMLElement>('.layout-shell');

    // Default mobileNavMode is 'scroll': no menu trigger and no fallback secondary toolbar
    expect(el.querySelector('.topbar__nav-menu-trigger')).toBeNull();
    expect(el.querySelector('mat-toolbar.secondary-toolbar')).toBeNull();

    // Switch to mobileNavMode: 'menu' with 'tablet' breakpoint
    layoutConfigService.patch({ mobileNavMode: 'menu', mobileNavBreakpoint: 'tablet' });
    fixture.detectChanges();

    const menuTrigger = el.querySelector<HTMLButtonElement>('.topbar__nav-menu-trigger');
    expect(menuTrigger).not.toBeNull();
    expect(menuTrigger?.getAttribute('aria-label')).toBe('Navigation menu');
    expect(topbarEl?.classList.contains('topbar--mobile-nav-menu')).toBe(true);
    expect(topbarEl?.classList.contains('topbar--mobile-nav-bp-tablet')).toBe(true);
    expect(el.querySelector('mat-toolbar.secondary-toolbar')).toBeNull();

    // Switch to mobileNavMode: 'secondaryToolbar' with 'desktop' breakpoint
    layoutConfigService.patch({ mobileNavMode: 'secondaryToolbar', mobileNavBreakpoint: 'desktop' });
    fixture.detectChanges();

    expect(el.querySelector('.topbar__nav-menu-trigger')).toBeNull();
    expect(topbarEl?.classList.contains('topbar--mobile-nav-secondary')).toBe(true);
    expect(topbarEl?.classList.contains('topbar--mobile-nav-bp-desktop')).toBe(true);
    expect(shellEl?.classList.contains('layout-shell--mobile-secondary-sticky-both')).toBe(true);
    expect(shellEl?.classList.contains('layout-shell--mobile-nav-bp-desktop')).toBe(true);

    const fallbackSecondary = el.querySelector<HTMLElement>('mat-toolbar.secondary-toolbar');
    expect(fallbackSecondary).not.toBeNull();
    expect(fallbackSecondary?.classList.contains('secondary-toolbar--mobile-fallback')).toBe(true);
    expect(fallbackSecondary?.classList.contains('secondary-toolbar--mobile-bp-desktop')).toBe(true);

    // Per-picker mobile collapse toggles independently with fallback safety guards
    layoutConfigService.patch({
      showLanguagePicker: true,
      collapseLanguagePickerOnMobile: true,
      showColorModePicker: true,
      collapseColorModePickerOnMobile: false,
      showMoreMenu: true
    });
    fixture.detectChanges();
    expect(topbarEl?.classList.contains('topbar--collapse-language-picker-mobile')).toBe(true);
    expect(topbarEl?.classList.contains('topbar--collapse-color-mode-picker-mobile')).toBe(false);

    layoutConfigService.patch({ collapseColorModePickerOnMobile: true });
    fixture.detectChanges();
    expect(topbarEl?.classList.contains('topbar--collapse-color-mode-picker-mobile')).toBe(true);

    // Without showMoreMenu, color-mode collapse is suppressed; language collapse stays active while footer picker exists
    layoutConfigService.patch({ showMoreMenu: false });
    fixture.detectChanges();
    expect(topbarEl?.classList.contains('topbar--collapse-color-mode-picker-mobile')).toBe(false);
    expect(topbarEl?.classList.contains('topbar--collapse-language-picker-mobile')).toBe(true);

    // Without both showMoreMenu and footer language picker, language collapse is also safely suppressed
    layoutConfigService.patch({ showFooterLanguagePicker: false });
    fixture.detectChanges();
    expect(topbarEl?.classList.contains('topbar--collapse-language-picker-mobile')).toBe(false);

    // Verify horizontal overflow detection toggles start/end scroll fade classes
    const topNavEl = el.querySelector<HTMLElement>('nav.topbar__nav');
    expect(topNavEl).not.toBeNull();
    if (topNavEl) {
      Object.defineProperty(topNavEl, 'clientWidth', { value: 200, configurable: true });
      Object.defineProperty(topNavEl, 'scrollWidth', { value: 420, configurable: true });
      Object.defineProperty(topNavEl, 'scrollLeft', { value: 0, writable: true, configurable: true });

      topNavEl.dispatchEvent(new Event('scroll'));
      fixture.detectChanges();
      expect(topNavEl.classList.contains('nav-scroll--can-scroll-start')).toBe(false);
      expect(topNavEl.classList.contains('nav-scroll--can-scroll-end')).toBe(true);

      topNavEl.scrollLeft = 100;
      topNavEl.dispatchEvent(new Event('scroll'));
      fixture.detectChanges();
      expect(topNavEl.classList.contains('nav-scroll--can-scroll-start')).toBe(true);
      expect(topNavEl.classList.contains('nav-scroll--can-scroll-end')).toBe(true);

      topNavEl.scrollLeft = 220;
      topNavEl.dispatchEvent(new Event('scroll'));
      fixture.detectChanges();
      expect(topNavEl.classList.contains('nav-scroll--can-scroll-start')).toBe(true);
      expect(topNavEl.classList.contains('nav-scroll--can-scroll-end')).toBe(false);
    }
  });

  it('supports custom footer divider SVG across center-ornament, repeat, and full-width layouts and color modes', () => {
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'common.copyright': '© {{year}} {{organization}}',
            'settings.title': 'Settings',
            'nav.primary': 'Primary navigation',
            'nav.footer': 'Footer navigation',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.footerAbout': 'About {{organization}}',
            'nav.docs': 'Docs'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;

    // Default divider renders the built-in wavy SVG + star ornament
    expect(el.querySelector('.site-footer__divider-wave')).not.toBeNull();
    expect(el.querySelector('.site-footer__divider--custom')).toBeNull();

    // Custom center-ornament with original colors renders tapered hairline + lazy <img>
    fixture.componentRef.setInput('footerDivider', {
      path: '/images/footer-divider.svg',
      width: 120,
      height: 18,
      layout: 'center-ornament',
      colorMode: 'original'
    });
    fixture.detectChanges();

    expect(el.querySelector('.site-footer__divider-wave')).toBeNull();
    const dividerEl = el.querySelector<HTMLElement>('.site-footer__divider--custom');
    expect(dividerEl?.classList.contains('site-footer__divider--center-ornament')).toBe(true);
    expect(dividerEl?.classList.contains('site-footer__divider--original')).toBe(true);
    expect(dividerEl?.querySelector('.site-footer__divider-line')).not.toBeNull();
    const imgEl = dividerEl?.querySelector<HTMLImageElement>('img.site-footer__divider-custom-img');
    expect(imgEl).not.toBeNull();
    expect(imgEl?.getAttribute('alt')).toBe('');
    expect(imgEl?.getAttribute('width')).toBe('120');
    expect(imgEl?.getAttribute('height')).toBe('18');

    // Theme color mode renders CSS mask element instead of <img>
    fixture.componentRef.setInput('footerDivider', {
      path: '/images/footer-divider.svg',
      width: 64,
      height: 14,
      layout: 'center-ornament',
      colorMode: 'theme'
    });
    fixture.detectChanges();
    expect(el.querySelector('.site-footer__divider--theme .site-footer__divider-custom-mask')).not.toBeNull();
    expect(el.querySelector('img.site-footer__divider-custom-img')).toBeNull();

    // Repeat layout renders repeating divider band
    fixture.componentRef.setInput('footerDivider', {
      path: '/images/footer-pattern.svg',
      width: 32,
      height: 10,
      layout: 'repeat',
      colorMode: 'theme'
    });
    fixture.detectChanges();
    expect(el.querySelector('.site-footer__divider--repeat .site-footer__divider-custom-repeat')).not.toBeNull();

    // Full-width layout with original colors renders full-width <img>
    fixture.componentRef.setInput('footerDivider', {
      path: '/images/footer-banner.svg',
      width: 600,
      height: 20,
      layout: 'full-width',
      colorMode: 'original'
    });
    fixture.detectChanges();
    expect(el.querySelector('img.site-footer__divider-custom-img--full')).not.toBeNull();
  });

  it('renders configurable logo sheen repeat count (1-3) and sequential navLinksSheenOnLoad after page load', () => {
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'settings.title': 'Settings',
            'nav.primary': 'Primary navigation',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.docs': 'Docs'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    // Disabled by default (0)
    expect(el.querySelector('.brand-link__logo-sheen')).toBeNull();
    expect(el.querySelector('.topbar__nav--sheen-active')).toBeNull();

    // Enabling logoSheenOnLoad (2 sweeps) + navLinksSheenOnLoad sets iteration count and chained nav delay
    fixture.componentRef.setInput('logoSheenOnLoad', 2);
    fixture.componentRef.setInput('navLinksSheenOnLoad', true);
    fixture.detectChanges();
    const sheenEl = el.querySelector<HTMLElement>('.brand-link__logo-sheen');
    expect(sheenEl).not.toBeNull();
    expect(sheenEl?.getAttribute('aria-hidden')).toBe('true');
    expect(el.style.getPropertyValue('--_logo-mask')).toContain('/icons/favicon.svg');
    expect(el.style.getPropertyValue('--_logo-sheen-count')).toBe('2');
    expect(el.style.getPropertyValue('--_nav-sheen-delay')).toBe('2140ms');
    expect(el.querySelector('.topbar__nav--sheen-active')).not.toBeNull();

    // Combining monochrome logo with sheen keeps the sheen layer after the monochrome mask in DOM order
    fixture.componentRef.setInput('logoColorMode', 'monochrome');
    fixture.detectChanges();
    const logoWrapChildren = Array.from(el.querySelector('.brand-link__logo-wrap')?.children ?? []);
    const maskIndex = logoWrapChildren.findIndex((child) => child.classList.contains('brand-link__logo-mask'));
    const sheenIndex = logoWrapChildren.findIndex((child) => child.classList.contains('brand-link__logo-sheen'));
    expect(maskIndex).toBeGreaterThan(-1);
    expect(sheenIndex).toBeGreaterThan(maskIndex);

    // Updating to 3 sweeps updates iteration count and chains nav delay further
    fixture.componentRef.setInput('logoSheenOnLoad', 3);
    fixture.detectChanges();
    expect(el.style.getPropertyValue('--_logo-sheen-count')).toBe('3');
    expect(el.style.getPropertyValue('--_nav-sheen-delay')).toBe('3190ms');

    // Finishing the last nav link sheen animation cleanly removes the active sheen class
    const navLabels = el.querySelectorAll<HTMLElement>('.topbar__nav-label');
    expect(navLabels.length).toBeGreaterThan(0);
    navLabels.item(navLabels.length - 1).dispatchEvent(new Event('animationend'));
    fixture.detectChanges();
    expect(el.querySelector('.topbar__nav--sheen-active')).toBeNull();

    // Disabling logoSheenOnLoad while monochrome stays active removes sheen/count but retains --_logo-mask
    fixture.componentRef.setInput('logoSheenOnLoad', 0);
    fixture.detectChanges();
    expect(el.querySelector('.brand-link__logo-sheen')).toBeNull();
    expect(el.style.getPropertyValue('--_logo-mask')).toContain('/icons/favicon.svg');
    expect(el.style.getPropertyValue('--_logo-sheen-count')).toBe('');
    expect(el.style.getPropertyValue('--_nav-sheen-delay')).toBe('350ms');

    // Switching monochrome back to original clears --_logo-mask too
    fixture.componentRef.setInput('logoColorMode', 'original');
    fixture.detectChanges();
    expect(el.querySelector('.brand-link__logo-mask')).toBeNull();
    expect(el.style.getPropertyValue('--_logo-mask')).toBe('');
  });

  it('renders grouped footer links in inline and columns layouts, omits empty filtered groups, and wires group headings', () => {
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([{ path: '**', component: DummyChildComponent }]),
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          cookieConsent: {
            enabled: false,
            showDecline: true,
            position: 'right',
            useInverseColorMode: true
          },
          layout: {
            ...createTestAppCoreConfig().layout,
            useContentContainer: true,
            footer: {
              showFooter: true,
              showDivider: true,
              showLogo: false,
              useWordMarkLogo: true,
              logoColorMode: 'original',
              showCopyright: true,
              showLanguagePicker: false,
              linksLayout: 'inline',
              linkGroups: [
                {
                  id: 'primary',
                  titleKey: 'nav.footerGroupPrimary',
                  links: [
                    { labelKey: 'nav.about', path: '/about' },
                    { labelKey: 'nav.docs', path: 'https://docs.example.test', external: true }
                  ]
                },
                {
                  id: 'hidden-cookies-only',
                  links: [
                    { labelKey: 'nav.footerCookiePreferences', path: '?open-dialog=settings&dialog-section=cookies' }
                  ]
                },
                {
                  id: 'legal',
                  links: [{ labelKey: 'nav.footerPrivacy', path: '/privacy' }]
                }
              ]
            }
          }
        }),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'common.opensInNewTab': 'opens in a new tab',
            'common.copyright': '© {{year}} {{organization}}',
            'settings.title': 'Settings',
            'nav.primary': 'Primary nav',
            'nav.footer': 'Footer nav',
            'nav.footerGroupPrimary': 'Explore',
            'nav.about': 'About',
            'nav.docs': 'Docs',
            'nav.footerPrivacy': 'Privacy',
            'nav.footerCookiePreferences': 'Cookie preferences'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const nav = el.querySelector<HTMLElement>('footer.site-footer nav.site-footer__nav');
    expect(nav?.classList.contains('site-footer__nav--grouped')).toBe(true);
    expect(nav?.classList.contains('site-footer__nav--columns')).toBe(false);

    const groups = Array.from(el.querySelectorAll<HTMLElement>('.site-footer__link-group'));
    // The cookies-only group is automatically omitted when cookieConsent.enabled is false
    expect(groups.length).toBe(2);
    expect(groups[0].getAttribute('role')).toBe('group');
    const titleId = groups[0].getAttribute('aria-labelledby');
    expect(titleId).toBeTruthy();
    expect(groups[0].querySelector(`#${titleId ?? ''}`)?.textContent.trim()).toBe('Explore');
    expect(groups[0].querySelectorAll('a.site-footer__link').length).toBe(2);

    // Group without titleKey omits role="group" and heading
    expect(groups[1].getAttribute('role')).toBeNull();
    expect(groups[1].querySelector('.site-footer__group-title')).toBeNull();
    expect(groups[1].querySelectorAll('a.site-footer__link').length).toBe(1);

    // Switching to columns layout via StarterLayoutConfigService applies column classes
    const layoutConfig = TestBed.inject(StarterLayoutConfigService);
    layoutConfig.patch({ footerLinksLayout: 'columns' });
    fixture.detectChanges();
    expect(el.querySelector('.site-footer__inner')?.classList.contains('site-footer__inner--columns')).toBe(true);
    expect(nav?.classList.contains('site-footer__nav--columns')).toBe(true);
  });

  it('hides on scroll-down past threshold and reveals on scroll-up across topToolbar and secondaryToolbar sticky combinations', () => {
    const scrollY = signal(0);
    const direction = signal<ScrollDirection>('none');
    const mockScrollSpy = {
      scrollY: scrollY.asReadonly(),
      direction: direction.asReadonly(),
      isScrolled: signal(false).asReadonly(),
      isAtBottom: signal(false).asReadonly(),
      enabled: signal(true).asReadonly()
    };

    const baseConfig = createTestAppCoreConfig();
    const baseTopToolbar = baseConfig.layout?.topToolbar;
    if (!baseTopToolbar) {
      throw new Error('Expected default topToolbar in test fixture');
    }
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([]),
        provideAppCoreConfig({
          ...baseConfig,
          layout: {
            ...baseConfig.layout,
            useContentContainer: true,
            topNavigation: {
              showNavIn: 'topToolbar',
              showNavIcons: false,
              textColorMode: 'default',
              mobileNavMode: 'secondaryToolbar',
              mobileNavBreakpoint: 'desktop',
              navLinks: [
                { id: 'home', labelKey: 'nav.home', path: '/', exact: true },
                { id: 'about', labelKey: 'nav.about', path: '/about' }
              ]
            },
            topToolbar: {
              ...baseTopToolbar,
              sticky: 'scroll-up'
            },
            secondaryToolbar: {
              navPosition: 'content-container-left',
              sticky: true
            }
          }
        }),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'common.opensInNewTab': 'opens in a new tab',
            'settings.title': 'Settings',
            'nav.primary': 'Primary nav',
            'nav.home': 'Home',
            'nav.about': 'About'
          }
        }),
        { provide: ScrollSpyService, useValue: mockScrollSpy },
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    const layoutConfig = TestBed.inject(StarterLayoutConfigService);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const header = el.querySelector<HTMLElement>('header.layout-header');

    // Case 1: topToolbar 'scroll-up' + mobile fallback secondaryToolbar true -> unified inside header, hides topbar only on scroll-down
    expect(header?.classList.contains('layout-header--sticky')).toBe(true);
    expect(header?.classList.contains('layout-header--scroll-up')).toBe(true);
    expect(header?.classList.contains('layout-header--scroll-up-topbar-only')).toBe(false);
    expect(header?.classList.contains('layout-header--scroll-up-hidden')).toBe(false);
    expect(header?.querySelector('mat-toolbar.secondary-toolbar')).not.toBeNull();

    // Below hide threshold (64px) -> remains visible even when scrolling down
    scrollY.set(48);
    direction.set('down');
    fixture.detectChanges();
    expect(header?.classList.contains('layout-header--scroll-up-topbar-only')).toBe(false);

    // Past hide threshold -> shifts topbar out while keeping sticky secondary toolbar pinned on mobile
    scrollY.set(140);
    direction.set('down');
    fixture.detectChanges();
    expect(header?.classList.contains('layout-header--scroll-up-topbar-only')).toBe(true);
    expect(header?.classList.contains('layout-header--mobile-secondary')).toBe(true);
    expect(header?.classList.contains('layout-header--mobile-bp-desktop')).toBe(true);

    // Slight scroll up -> reveals immediately
    scrollY.set(132);
    direction.set('up');
    fixture.detectChanges();
    expect(header?.classList.contains('layout-header--scroll-up-topbar-only')).toBe(false);

    // Case 2: Both topToolbar & secondaryToolbar 'scroll-up' with visible secondaryToolbar -> unified hide past combined height (108px)
    layoutConfig.patch({
      showNavIn: 'secondaryToolbar',
      topToolbarSticky: 'scroll-up',
      secondaryToolbarSticky: 'scroll-up'
    });
    scrollY.set(90);
    direction.set('down');
    fixture.detectChanges();
    expect(header?.querySelector('mat-toolbar.secondary-toolbar')).not.toBeNull();
    expect(header?.classList.contains('layout-header--scroll-up-hidden')).toBe(false);

    scrollY.set(140);
    direction.set('down');
    fixture.detectChanges();
    expect(header?.classList.contains('layout-header--scroll-up-hidden')).toBe(true);

    direction.set('up');
    fixture.detectChanges();
    expect(header?.classList.contains('layout-header--scroll-up-hidden')).toBe(false);

    // Case 3: topToolbar true + secondaryToolbar 'scroll-up' -> secondary renders outside header and tucks behind topbar on scroll-down
    layoutConfig.patch({ topToolbarSticky: true, secondaryToolbarSticky: 'scroll-up' });
    scrollY.set(140);
    direction.set('up');
    fixture.detectChanges();
    const secondaryBelow = el.querySelector<HTMLElement>('mat-toolbar.secondary-toolbar');
    expect(header?.querySelector('mat-toolbar.secondary-toolbar')).toBeNull();
    expect(secondaryBelow?.classList.contains('secondary-toolbar--sticky-below-topbar')).toBe(true);
    expect(secondaryBelow?.classList.contains('secondary-toolbar--scroll-up')).toBe(true);
    expect(secondaryBelow?.classList.contains('secondary-toolbar--scroll-up-hidden')).toBe(false);
    expect(header?.classList.contains('layout-header--defer-shadow')).toBe(true);
    expect(el.querySelector('mat-toolbar.topbar')?.classList.contains('topbar--with-non-sticky-secondary')).toBe(false);

    direction.set('down');
    fixture.detectChanges();
    expect(secondaryBelow?.classList.contains('secondary-toolbar--scroll-up-hidden')).toBe(true);
    expect(header?.classList.contains('layout-header--defer-shadow')).toBe(false);
    expect(el.querySelector('mat-toolbar.topbar')?.classList.contains('topbar--with-non-sticky-secondary')).toBe(true);

    // Case 4: topToolbar false + secondaryToolbar 'scroll-up' -> solo sticky secondary toolbar hides on scroll-down and reveals on scroll-up
    layoutConfig.patch({ topToolbarSticky: false, secondaryToolbarSticky: 'scroll-up' });
    scrollY.set(140);
    direction.set('down');
    fixture.detectChanges();
    const soloSecondary = el.querySelector<HTMLElement>('mat-toolbar.secondary-toolbar');
    expect(header?.classList.contains('layout-header--sticky')).toBe(false);
    expect(soloSecondary?.classList.contains('secondary-toolbar--sticky-solo')).toBe(true);
    expect(soloSecondary?.classList.contains('secondary-toolbar--scroll-up')).toBe(true);
    expect(soloSecondary?.classList.contains('secondary-toolbar--scroll-up-hidden')).toBe(true);

    direction.set('up');
    fixture.detectChanges();
    expect(soloSecondary?.classList.contains('secondary-toolbar--scroll-up-hidden')).toBe(false);
  });

  it('supports independent stickyOnMobile overrides via pure CSS breakpoint classes', () => {
    const scrollY = signal(0);
    const direction = signal<ScrollDirection>('none');
    const mockScrollSpy = {
      scrollY: scrollY.asReadonly(),
      direction: direction.asReadonly(),
      isScrolled: signal(false).asReadonly(),
      isAtBottom: signal(false).asReadonly(),
      enabled: signal(true).asReadonly()
    };

    const baseConfig = createTestAppCoreConfig();
    const baseTopToolbar = baseConfig.layout?.topToolbar;
    if (!baseTopToolbar) {
      throw new Error('Expected default topToolbar in test fixture');
    }
    TestBed.configureTestingModule({
      imports: [StarterLayoutComponent],
      providers: [
        provideRouter([]),
        provideAppCoreConfig({
          ...baseConfig,
          layout: {
            ...baseConfig.layout,
            useContentContainer: true,
            topNavigation: {
              showNavIn: 'topToolbar',
              showNavIcons: false,
              textColorMode: 'default',
              mobileNavMode: 'secondaryToolbar',
              mobileNavBreakpoint: 'desktop',
              navLinks: [
                { id: 'home', labelKey: 'nav.home', path: '/', exact: true },
                { id: 'about', labelKey: 'nav.about', path: '/about' }
              ]
            },
            topToolbar: {
              ...baseTopToolbar,
              sticky: true,
              stickyOnMobile: 'scroll-up'
            },
            secondaryToolbar: {
              navPosition: 'content-container-left',
              sticky: true
            }
          }
        }),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.logoAlt': 'Logo',
            'site.organizationName': 'Example Org',
            'common.skipToContent': 'Skip to content',
            'common.moreOptions': 'More options',
            'common.opensInNewTab': 'opens in a new tab',
            'settings.title': 'Settings',
            'nav.primary': 'Primary nav',
            'nav.home': 'Home',
            'nav.about': 'About'
          }
        }),
        { provide: ScrollSpyService, useValue: mockScrollSpy },
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(StarterLayoutComponent);
    const layoutConfig = TestBed.inject(StarterLayoutConfigService);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const shell = el.querySelector<HTMLElement>('.layout-shell');
    const header = el.querySelector<HTMLElement>('header.layout-header');

    // Desktop stays always sticky while mobile gets scroll-up classes scoped under layout-shell--mobile-bp-desktop
    expect(shell?.classList.contains('layout-shell--mobile-bp-desktop')).toBe(true);
    expect(shell?.classList.contains('layout-shell--mobile-sticky-both')).toBe(true);
    expect(header?.classList.contains('layout-header--sticky')).toBe(true);
    expect(header?.classList.contains('layout-header--scroll-up')).toBe(false);
    expect(header?.classList.contains('layout-header--mobile-scroll-up')).toBe(true);
    expect(header?.querySelector('mat-toolbar.secondary-toolbar')).not.toBeNull();

    // Scroll down past threshold -> desktop stays visible, mobile shifts topbar only while keeping secondary pinned
    scrollY.set(140);
    direction.set('down');
    fixture.detectChanges();
    expect(header?.classList.contains('layout-header--scroll-up-hidden')).toBe(false);
    expect(header?.classList.contains('layout-header--scroll-up-topbar-only')).toBe(false);
    expect(header?.classList.contains('layout-header--mobile-scroll-up-topbar-only')).toBe(true);

    // Scroll up -> mobile reveals immediately
    direction.set('up');
    fixture.detectChanges();
    expect(header?.classList.contains('layout-header--mobile-scroll-up-topbar-only')).toBe(false);
    expect(header?.classList.contains('layout-header--mobile-scroll-up-visible')).toBe(true);

    // Switching mobile to non-sticky (false) while desktop stays sticky moves secondary outside header for solo mobile sticky
    layoutConfig.patch({ topToolbarStickyOnMobile: false });
    fixture.detectChanges();
    const soloOnMobile = el.querySelector<HTMLElement>('mat-toolbar.secondary-toolbar');
    expect(header?.querySelector('mat-toolbar.secondary-toolbar')).toBeNull();
    expect(header?.classList.contains('layout-header--mobile-non-sticky')).toBe(true);
    expect(soloOnMobile?.classList.contains('secondary-toolbar--mobile-sticky-solo')).toBe(true);
    expect(shell?.classList.contains('layout-shell--mobile-sticky-secondary-only')).toBe(true);

    // Clearing mobile override to null inherits desktop sticky (true) again
    layoutConfig.patch({ topToolbarStickyOnMobile: null });
    fixture.detectChanges();
    expect(header?.querySelector('mat-toolbar.secondary-toolbar')).not.toBeNull();
    expect(header?.classList.contains('layout-header--mobile-non-sticky')).toBe(false);
    expect(header?.classList.contains('layout-header--mobile-scroll-up')).toBe(false);
  });
});
