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
import { StarterLayoutComponent } from '@layouts/starter-layout/starter-layout.component';
import { CookieConsentComponent } from '@shared/components/cookie-consent/cookie-consent.component';
import { RouteLoadingBarComponent } from '@shared/components/route-loading-bar/route-loading-bar.component';
import { SettingsDialogComponent } from '@shared/components/settings-dialog/settings-dialog.component';

import { AboutPage } from './pages/about/about.page';
import { HomePage } from './pages/home/home.page';
import { NotFoundPage } from './pages/not-found/not-found.page';
import { PrivacyPage } from './pages/privacy/privacy.page';
import { TermsPage } from './pages/terms/terms.page';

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

  it('passes Axe checks on HomePage, AboutPage, PrivacyPage, TermsPage, and NotFoundPage', async () => {
    const pages: readonly Type<unknown>[] = [HomePage, AboutPage, PrivacyPage, TermsPage, NotFoundPage];
    for (const PageComponent of pages) {
      const fixture = TestBed.createComponent(PageComponent);
      fixture.detectChanges();
      await expectNoAxeViolations(fixture.nativeElement as HTMLElement);
      fixture.destroy();
    }
  });

  it('passes Axe checks on StarterLayoutComponent', async () => {
    const fixture = TestBed.createComponent(StarterLayoutComponent);
    fixture.componentRef.setInput('footerLinks', [
      ...(SITE_CONFIG_VALUE.layout?.footer?.links ?? []),
      { labelKey: 'nav.about', path: 'https://example.test/docs', external: true }
    ]);
    fixture.componentRef.setInput('footerSocialLinks', [
      { platform: 'github', url: 'https://github.com/example' },
      { platform: 'email', url: 'mailto:hello@example.test' }
    ]);
    fixture.detectChanges();
    await expectNoAxeViolations(fixture.nativeElement as HTMLElement);
    fixture.destroy();
  });

  it('passes Axe checks on SettingsDialogComponent, CookieConsentComponent, and RouteLoadingBarComponent', async () => {
    const components: readonly Type<unknown>[] = [
      SettingsDialogComponent,
      CookieConsentComponent,
      RouteLoadingBarComponent
    ];
    for (const SharedComponent of components) {
      const fixture = TestBed.createComponent(SharedComponent);
      fixture.detectChanges();
      await expectNoAxeViolations(fixture.nativeElement as HTMLElement);
      fixture.destroy();
    }
  });
});
