import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { provideAppStateSlices } from '@config/app-state.config';
import { APP_TRANSLATIONS } from '@config/i18n';
import { SITE_CONFIG_VALUE } from '@config/site.config';
import { provideTranslations } from '@core/services/language/language.models';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { provideSiteConfig } from '@core/tokens/site-config.token';

import { AboutPage } from './about/about.page';
import { HomePage } from './home/home.page';
import { NotFoundPage } from './not-found/not-found.page';

describe('Routed Page Components', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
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
    TestBed.resetTestingModule();
  });

  it('renders HomePage with a single h1 and updates SEO title and canonical', () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const title = TestBed.inject(Title);
    const doc = TestBed.inject(DOCUMENT);

    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(title.getTitle()).toContain('Home');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${SITE_CONFIG_VALUE.siteUrl}/`);
  });

  it('renders AboutPage with a single h1 and sets /about canonical metadata', () => {
    const fixture = TestBed.createComponent(AboutPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const title = TestBed.inject(Title);
    const doc = TestBed.inject(DOCUMENT);

    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(title.getTitle()).toContain('About');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE_CONFIG_VALUE.siteUrl}/about`
    );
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
});
