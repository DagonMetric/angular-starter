import { Component, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';

import { provideTranslations } from '@core/services/language/language.models';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';
import { provideTopbarConfig } from '@core/tokens/topbar-config.token';
import { SettingsDialogComponent } from '@shared/components/settings-dialog/settings-dialog.component';

import { NavRailLayoutComponent } from './nav-rail/nav-rail-layout.component';
import { Topbar1LayoutComponent } from './topbar-1/topbar-1-layout.component';

@Component({
  selector: 'app-test-menu-widget',
  template: `<span class="test-menu-widget">{{ label() }}</span>`
})
class TestMenuWidgetComponent {
  readonly label = input('Custom Widget');
}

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

  it('renders Topbar1LayoutComponent without drawer/secondary bar and respects configurable topbar properties', () => {
    const openDialogSpy = vi.fn();
    const toggleState = signal(false);
    const checkboxState = signal(true);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig({
          ...createTestSiteConfig('topbar-1'),
          labels: {
            surfaceKey: 'labels.app',
            surfaceLongKey: 'labels.app',
            settingsTitleKey: 'labels.settings'
          }
        }),
        provideTopbarConfig({
          brandPosition: 'beside-content-container',
          siteTitleMobileMode: 'marquee',
          showMainNav: true,
          mainNavPosition: 'content-container-right',
          showLanguagePicker: false,
          showColorModePicker: true,
          showTextSizePicker: false,
          moreMenuItems: [
            { type: 'link', id: 'about-link', labelKey: 'nav.about', icon: 'info', path: '/about' },
            {
              type: 'toggle',
              id: 'compact-toggle',
              labelKey: 'menu.compact',
              checked: () => toggleState(),
              onToggle: (checked) => {
                toggleState.set(checked);
              }
            },
            {
              type: 'checkbox',
              id: 'hints-checkbox',
              labelKey: 'menu.hints',
              checked: () => checkboxState(),
              onChange: (checked) => {
                checkboxState.set(checked);
              }
            },
            { type: 'component', id: 'custom-widget', component: TestMenuWidgetComponent, inputs: { label: 'Beta' } },
            { type: 'divider', id: 'div-1' },
            { type: 'dialog', id: 'settings', icon: 'settings', dialog: 'settings' }
          ]
        }),
        provideTranslations({
          en: {
            'brand.name': 'Starter App',
            'brand.logoAlt': 'Logo',
            'common.skipToContent': 'Skip to content',
            'labels.moreOptions': 'More options',
            'labels.settings': 'Settings',
            'menu.compact': 'Compact mode',
            'menu.hints': 'Show hints',
            'nav.primary': 'Primary nav',
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.docs': 'Docs'
          }
        }),
        { provide: MatDialog, useValue: { open: openDialogSpy } },
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fixture = TestBed.createComponent(Topbar1LayoutComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('a.skip-link')?.getAttribute('href')).toContain('#main-content');
    expect(el.querySelector('header')).not.toBeNull();
    expect(el.querySelector('main#main-content')).not.toBeNull();
    expect(el.querySelector('mat-sidenav')).toBeNull();
    expect(el.querySelector('.secondary-bar')).toBeNull();
    expect(el.querySelector('nav.topbar__nav--content-container-right')).not.toBeNull();
    expect(el.querySelector('.topbar--contained-grid')).not.toBeNull();
    expect(el.querySelector('.topbar__brand--beside-content-container')).not.toBeNull();
    expect(el.querySelector('.topbar__nav-container .topbar__brand')).toBeNull();
    expect(el.querySelector('.brand-link__name-wrap--mobile-marquee')).not.toBeNull();
    expect(el.querySelector('nav.topbar__nav mat-icon')).toBeNull();
    expect(el.querySelector('a[href="https://example.test/docs"]')?.getAttribute('target')).toBe('_blank');
    expect(el.querySelector('a[href="https://example.test/docs"]')?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(el.querySelector('app-language-switcher')).toBeNull();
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

    // Override inputs dynamically
    fixture.componentRef.setInput('brandPosition', 'toolbar-left');
    fixture.componentRef.setInput('mainNavPosition', 'toolbar-right');
    fixture.componentRef.setInput('siteTitleMobileMode', 'ellipsis');
    fixture.componentRef.setInput('showMainNavIcons', true);
    fixture.detectChanges();
    expect(el.querySelector('.topbar__brand--toolbar-left')).not.toBeNull();
    expect(el.querySelector('.topbar__brand--beside-content-container')).toBeNull();
    expect(el.querySelector('.topbar--contained-grid')).toBeNull();
    expect(el.querySelector('.topbar__nav-container--toolbar-right')).not.toBeNull();
    expect(el.querySelector('.brand-link__name-wrap--mobile-ellipsis')).not.toBeNull();
    expect(el.querySelectorAll('nav.topbar__nav mat-icon').length).toBeGreaterThan(0);

    fixture.componentRef.setInput('siteTitleMobileMode', 'hide');
    fixture.componentRef.setInput('showSiteTitle', false);
    fixture.componentRef.setInput('showMainNav', false);
    fixture.componentRef.setInput('showLanguagePicker', true);
    fixture.detectChanges();
    expect(el.querySelector('.brand-link__name')).toBeNull();
    expect(el.querySelector('a.brand-link')?.getAttribute('aria-label')).toBe('Starter App');
    expect(el.querySelector('nav.topbar__nav')).toBeNull();
    expect(el.querySelector('app-language-switcher')).not.toBeNull();

    // Open overflow menu and verify link, toggle, checkbox, custom component, and settings dialog items
    const moreBtn = el.querySelector<HTMLButtonElement>('button.topbar__more-trigger');
    moreBtn?.click();
    fixture.detectChanges();

    expect(document.querySelector('a[mat-menu-item]')?.textContent).toContain('About');
    expect(document.querySelector('mat-slide-toggle')?.textContent).toContain('Compact mode');
    expect(document.querySelector('mat-checkbox')?.textContent).toContain('Show hints');
    expect(document.querySelector('.test-menu-widget')?.textContent).toBe('Beta');

    const dialogBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('button[mat-menu-item]')).find((btn) =>
      btn.textContent.includes('Settings')
    );
    expect(dialogBtn).toBeDefined();
    dialogBtn?.click();
    expect(openDialogSpy).toHaveBeenCalledWith(SettingsDialogComponent, expect.any(Object));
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
