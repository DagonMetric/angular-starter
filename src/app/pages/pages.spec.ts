import { Component, DOCUMENT, type Type } from '@angular/core';
import { DeferBlockState, TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';

import { provideAppStateSlices } from '@config/app-state.config';
import { APP_TRANSLATIONS } from '@config/i18n';
import { SITE_CONFIG_VALUE } from '@config/site.config';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { provideTranslations } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { provideSiteConfig } from '@core/tokens/site-config.token';
import { StarterLayoutConfigService } from '@layouts/starter-layout/starter-layout-config.service';

import { environment } from '../../environments/environment';

import { AboutPage } from './about/about.page';
import { HomePage } from './home/home.page';
import { NotFoundPage } from './not-found/not-found.page';
import { PrivacyPage } from './privacy/privacy.page';
import { TermsPage } from './terms/terms.page';

@Component({ selector: 'app-pages-dummy-route', template: '' })
class PagesDummyRouteComponent {}

describe('Routed Page Components', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: PagesDummyRouteComponent }]),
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
    doc.cookie = `${encodeURIComponent(`${SITE_CONFIG_VALUE.storagePrefix}color-mode`)}=; Path=/; Max-Age=0; SameSite=Lax`;
    doc.cookie = `${encodeURIComponent(`${SITE_CONFIG_VALUE.storagePrefix}text-size`)}=; Path=/; Max-Age=0; SameSite=Lax`;
    TestBed.resetTestingModule();
  });

  it('renders HomePage with a single h1 and updates SEO title and canonical', async () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const title = TestBed.inject(Title);
    const doc = TestBed.inject(DOCUMENT);

    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(title.getTitle()).toContain('Home');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${SITE_CONFIG_VALUE.siteUrl}/`);

    const tocNav = el.querySelector('nav.home-toc');
    expect(tocNav).not.toBeNull();
    expect(tocNav?.querySelector('#home-toc-heading')?.textContent.trim()).toBe('On this page');
    const tocHrefs = Array.from(tocNav?.querySelectorAll<HTMLAnchorElement>('a.home-toc__link') ?? []).map((link) =>
      link.getAttribute('href')
    );
    expect(tocHrefs).toEqual([
      '/#playground-heading',
      '/#preferences-heading',
      '/#site-term-heading',
      '/#layout-adjustments-heading',
      '/#app-state-heading',
      '/#app-info-heading'
    ]);

    const headerCells = Array.from(el.querySelectorAll('section.state-section th[mat-header-cell]')).map((cell) =>
      cell.textContent.trim()
    );
    expect(headerCells).toEqual(['State Property', 'Current Value']);

    const playgroundSection = el.querySelector('section.playground-section');
    expect(playgroundSection).not.toBeNull();
    expect(playgroundSection?.querySelector('#playground-heading')?.textContent.trim()).toBe('Playground');
    expect(playgroundSection?.querySelector('section.preferences-section')).not.toBeNull();
    expect(playgroundSection?.querySelector('section.site-term-section')).not.toBeNull();
    expect(playgroundSection?.querySelector('section.layout-adjustments-section')).not.toBeNull();

    const sections = Array.from(el.querySelectorAll('section'));
    const playgroundIndex = sections.findIndex((s) => s.classList.contains('playground-section'));
    const stateIndex = sections.findIndex((s) => s.classList.contains('state-section'));
    const infoIndex = sections.findIndex((s) => s.classList.contains('info-section'));
    expect(playgroundIndex).toBeGreaterThan(-1);
    expect(stateIndex).toBeGreaterThan(playgroundIndex);
    expect(infoIndex).toBeGreaterThan(stateIndex);

    const infoSection = el.querySelector('section.info-section');
    expect(infoSection?.querySelector('#app-info-heading')?.textContent.trim()).toBe('Application Information');
    const infoRowHeaders = Array.from(infoSection?.querySelectorAll('th[scope="row"][mat-cell]') ?? []).map((cell) =>
      cell.textContent.trim()
    );
    const infoValues = Array.from(infoSection?.querySelectorAll('td[mat-cell]') ?? []).map((cell) =>
      cell.textContent.trim()
    );
    expect(infoRowHeaders).toEqual(['Title', 'App ID', 'Version', 'Release date', 'Build']);
    expect(infoValues.slice(0, 3)).toEqual([
      'Angular Starter',
      'angular-starter.dagonmetric.dev',
      `v${environment.appVersion}`
    ]);
    expect(infoValues[3]).toContain('UTC');
    expect(infoValues[4]).toBe(environment.production ? 'Production' : 'Development');

    expect(el.querySelectorAll('section.preferences-section').length).toBe(1);
    expect(el.querySelector('.section-description')).toBeNull();
    const subsectionHeadings = Array.from(el.querySelectorAll('.preferences-subsection__title')).map((heading) =>
      heading.textContent.trim()
    );
    expect(subsectionHeadings).toEqual(['Buttons', 'Links']);

    const queryLinks = Array.from(el.querySelectorAll('.query-group__links a'));
    expect(queryLinks.length).toBeGreaterThan(0);
    expect(queryLinks.every((link) => link.getAttribute('rel') === 'nofollow')).toBe(true);
    const linksText = queryLinks.map((link) => link.textContent.trim());
    const darkLargeIdx = linksText.findIndex((text) => text.includes('Myanmar + Dark + Large'));
    const lightSmallIdx = linksText.findIndex((text) => text.includes('English + Light + Small'));
    expect(darkLargeIdx).toBeGreaterThan(-1);
    expect(lightSmallIdx).toBe(darkLargeIdx + 1);
  });

  it('allows switching language, color mode, and text size via Material radio buttons on HomePage', async () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const languageService = TestBed.inject(LanguageService);
    const colorModeService = TestBed.inject(ColorModeService);
    const textSizeService = TestBed.inject(TextSizeService);

    expect(el.querySelectorAll('section.preferences-section mat-radio-group').length).toBe(3);

    const myRadio = el.querySelector<HTMLInputElement>('input[type="radio"][name="home-language"][value="my"]');
    expect(myRadio).not.toBeNull();
    myRadio?.click();
    fixture.detectChanges();
    expect(languageService.language()).toBe('my');

    const darkRadio = el.querySelector<HTMLInputElement>('input[type="radio"][name="home-color-mode"][value="dark"]');
    expect(darkRadio).not.toBeNull();
    darkRadio?.click();
    fixture.detectChanges();
    expect(colorModeService.mode()).toBe('dark');

    const largeRadio = el.querySelector<HTMLInputElement>('input[type="radio"][name="home-text-size"][value="large"]');
    expect(largeRadio).not.toBeNull();
    largeRadio?.click();
    fixture.detectChanges();
    expect(textSizeService.textSize()).toBe('large');
  });

  it('renders Site Terminology section on HomePage and supports live siteTerm switching and reset', async () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const languageService = TestBed.inject(LanguageService);

    expect(el.querySelector('section.site-term-section')).not.toBeNull();
    expect(languageService.siteTerm()).toBe('website');
    expect(el.querySelector('.site-term-preview__list')?.textContent).toContain('this website');

    const resetButton = el.querySelector<HTMLButtonElement>('.site-term__header button');
    expect(resetButton?.disabled).toBe(true);

    const appRadio = el.querySelector<HTMLInputElement>('input[type="radio"][name="home-site-term"][value="app"]');
    expect(appRadio).not.toBeNull();
    appRadio?.click();
    fixture.detectChanges();

    expect(languageService.siteTerm()).toBe('app');
    expect(el.querySelector('.site-term-preview__list')?.textContent).toContain('this app');
    expect(el.querySelector('.site-term-preview__list')?.textContent).toContain('improve the app');
    expect(resetButton?.disabled).toBe(false);

    resetButton?.click();
    fixture.detectChanges();
    expect(languageService.siteTerm()).toBe('website');
    expect(resetButton?.disabled).toBe(true);
  });

  it('renders Layout Adjustments section on HomePage and supports live overrides and reset', async () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const layoutConfig = TestBed.inject(StarterLayoutConfigService);

    expect(el.querySelector('section.layout-adjustments-section')).not.toBeNull();
    expect(el.textContent).toContain('Layout Adjustments');
    expect(layoutConfig.hasOverrides()).toBe(false);

    const toggleButton = el.querySelector<HTMLButtonElement>(
      'section.layout-adjustments-section mat-slide-toggle button[role="switch"]'
    );
    expect(toggleButton).not.toBeNull();
    toggleButton?.click();
    fixture.detectChanges();
    expect(layoutConfig.hasOverrides()).toBe(true);
    expect(layoutConfig.effective().useContentContainer).toBe(false);

    const resetButton = el.querySelector<HTMLButtonElement>('.layout-adjustments__header button');
    expect(resetButton?.disabled).toBe(false);
    resetButton?.click();
    fixture.detectChanges();
    expect(layoutConfig.hasOverrides()).toBe(false);
    expect(layoutConfig.effective().useContentContainer).toBe(true);
  });

  it('renders AboutPage with a single h1 and sets /about canonical metadata', () => {
    const fixture = TestBed.createComponent(AboutPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const title = TestBed.inject(Title);
    const doc = TestBed.inject(DOCUMENT);

    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('h1')?.textContent.trim()).toBe('About');
    expect(title.getTitle()).toContain('About');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE_CONFIG_VALUE.siteUrl}/about`
    );
    expect(el.querySelector('table')).toBeNull();
    expect(el.querySelector('a')).toBeNull();
  });

  it('renders NotFoundPage with a single h1, robots noindex, and no hreflang alternates', () => {
    const fixture = TestBed.createComponent(NotFoundPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const meta = TestBed.inject(Meta);
    const doc = TestBed.inject(DOCUMENT);

    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(doc.head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]').length).toBe(0);
  });

  it('renders PrivacyPage with a single h1, /privacy canonical metadata, and cookie consent controls', () => {
    const fixture = TestBed.createComponent(PrivacyPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const title = TestBed.inject(Title);
    const doc = TestBed.inject(DOCUMENT);

    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(title.getTitle()).toContain('Privacy');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE_CONFIG_VALUE.siteUrl}/privacy`
    );
    const statusEl = el.querySelector('.privacy-article__status');
    expect(statusEl?.getAttribute('role')).toBe('status');
    expect(statusEl?.getAttribute('aria-live')).toBe('polite');
  });

  it('renders TermsPage with a single h1, /terms canonical metadata, and resolved siteTerm copy', () => {
    const fixture = TestBed.createComponent(TermsPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const title = TestBed.inject(Title);
    const meta = TestBed.inject(Meta);
    const doc = TestBed.inject(DOCUMENT);

    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(title.getTitle()).toContain('Terms');
    expect(meta.getTag('name="description"')?.content).toContain('this website');
    expect(el.textContent).toContain('this website');
    expect(el.textContent).not.toContain('{{siteTerm}}');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE_CONFIG_VALUE.siteUrl}/terms`
    );
  });

  it('passes Axe WCAG AA checks on HomePage, AboutPage, PrivacyPage, TermsPage, and NotFoundPage', async () => {
    const pages: readonly Type<unknown>[] = [HomePage, AboutPage, PrivacyPage, TermsPage, NotFoundPage];
    for (const PageComponent of pages) {
      const fixture = TestBed.createComponent(PageComponent);
      fixture.detectChanges();
      for (const block of await fixture.getDeferBlocks()) {
        await block.render(DeferBlockState.Complete);
      }
      fixture.detectChanges();
      const results = await axe.run(fixture.nativeElement as HTMLElement, {
        rules: {
          'color-contrast': { enabled: false },
          region: { enabled: false }
        }
      });
      const summary = results.violations.map((v) => `${v.id}: ${v.help} (${String(v.nodes.length)} node(s))`);
      expect(summary).toEqual([]);
      fixture.destroy();
    }
  });
});
