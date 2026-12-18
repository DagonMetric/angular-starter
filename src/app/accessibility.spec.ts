import { Component, DOCUMENT, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';

import { provideAppStateSlices } from '@config/app-state.config';
import { APP_TRANSLATIONS } from '@config/i18n';
import { SITE_CONFIG_VALUE } from '@config/site.config';
import { provideTranslations } from '@core/services/language/language.models';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { provideSiteConfig } from '@core/tokens/site-config.token';
import { NavRailLayoutComponent } from '@layouts/nav-rail/nav-rail-layout.component';
import { Topbar1LayoutComponent } from '@layouts/topbar-1/topbar-1-layout.component';
import { AppearanceSettingsDrawerComponent } from '@shared/components/appearance-settings-drawer/appearance-settings-drawer.component';
import { CookieConsentComponent } from '@shared/components/cookie-consent/cookie-consent.component';
import { SettingsDialogComponent } from '@shared/components/settings-dialog/settings-dialog.component';

import { AboutPage } from './pages/about/about.page';
import { HomePage } from './pages/home/home.page';
import { NotFoundPage } from './pages/not-found/not-found.page';

@Component({ selector: 'app-a11y-dummy-route', template: '' })
class A11yDummyRouteComponent {}

async function expectNoAxeViolations(element: HTMLElement): Promise<void> {
  const results = await axe.run(element, {
    rules: {
      // jsdom does not compute visual layout/canvas for color-contrast checks
      'color-contrast': { enabled: false },
      // Component fixtures are tested outside full document landmark wrappers
      region: { enabled: false }
    }
  });

  const summary = results.violations.map((v) => `${v.id}: ${v.help} (${String(v.nodes.length)} node(s))`);
  expect(summary).toEqual([]);
}

describe('Accessibility (Axe WCAG AA)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: A11yDummyRouteComponent }]),
        provideSiteConfig(SITE_CONFIG_VALUE),
        provideTranslations(APP_TRANSLATIONS),
        ...provideAppStateSlices(),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });
  });

  afterEach(() => {
    const doc = TestBed.inject(DOCUMENT);
    doc.cookie = `${encodeURIComponent(`${SITE_CONFIG_VALUE.storagePrefix}language`)}=; Path=/; Max-Age=0; SameSite=Lax`;
    doc.cookie = `${encodeURIComponent(`${SITE_CONFIG_VALUE.storagePrefix}cookie-consent`)}=; Path=/; Max-Age=0; SameSite=Lax`;
    TestBed.resetTestingModule();
  });

  it('passes Axe checks on HomePage, AboutPage, and NotFoundPage', async () => {
    const pages: readonly Type<unknown>[] = [HomePage, AboutPage, NotFoundPage];
    for (const PageComponent of pages) {
      const fixture = TestBed.createComponent(PageComponent);
      fixture.detectChanges();
      await expectNoAxeViolations(fixture.nativeElement as HTMLElement);
      fixture.destroy();
    }
  });

  it('passes Axe checks on Topbar1LayoutComponent and NavRailLayoutComponent', async () => {
    const layouts: readonly Type<unknown>[] = [Topbar1LayoutComponent, NavRailLayoutComponent];
    for (const LayoutComponent of layouts) {
      const fixture = TestBed.createComponent(LayoutComponent);
      fixture.detectChanges();
      await expectNoAxeViolations(fixture.nativeElement as HTMLElement);
      fixture.destroy();
    }
  });

  it('passes Axe checks on SettingsDialogComponent, AppearanceSettingsDrawerComponent, and CookieConsentComponent', async () => {
    const components: readonly Type<unknown>[] = [
      SettingsDialogComponent,
      AppearanceSettingsDrawerComponent,
      CookieConsentComponent
    ];
    for (const SharedComponent of components) {
      const fixture = TestBed.createComponent(SharedComponent);
      fixture.detectChanges();
      await expectNoAxeViolations(fixture.nativeElement as HTMLElement);
      fixture.destroy();
    }
  });
});
