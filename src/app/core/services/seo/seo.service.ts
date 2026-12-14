import { DOCUMENT, Service, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

import { LanguageService } from '@core/services/language/language.service';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import type { SeoPageOptions } from './seo.models';

@Service()
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly languageService = inject(LanguageService);

  updatePageMeta(options: SeoPageOptions): void {
    const brandName = this.languageService.translate(this.siteConfig.brand.nameKey);
    const pageTitle = this.languageService.translate(options.titleKey);
    const description = this.languageService.translate(options.descriptionKey);

    const fullTitle = pageTitle && pageTitle !== brandName ? `${pageTitle} | ${brandName}` : brandName;
    this.title.setTitle(fullTitle);
    this.meta.updateTag({ name: 'description', content: description });

    if (options.noIndex) {
      this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
    } else {
      this.meta.removeTag('name="robots"');
    }

    this.updateCanonicalAndAlternates(options.path);
  }

  private updateCanonicalAndAlternates(basePath: string): void {
    const origin = this.siteConfig.siteUrl.replace(/\/$/, '');
    const activeLocalizedPath = this.languageService.localizePath(basePath);
    const canonicalHref = `${origin}${activeLocalizedPath === '/' ? '/' : activeLocalizedPath}`;

    this.upsertLinkTag('link[rel="canonical"]', {
      rel: 'canonical',
      href: canonicalHref
    });

    const head = this.document.head;
    head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]').forEach((node) => {
      node.remove();
    });

    for (const lang of this.siteConfig.supportedLanguages) {
      const langPath = this.languageService.localizePath(basePath, lang.code);
      const href = `${origin}${langPath === '/' ? '/' : langPath}`;
      this.appendAlternateLink(lang.code, href);
    }

    const defaultPath = this.languageService.localizePath(basePath, this.siteConfig.defaultLanguage);
    const defaultHref = `${origin}${defaultPath === '/' ? '/' : defaultPath}`;
    this.appendAlternateLink('x-default', defaultHref);
  }

  private upsertLinkTag(selector: string, attributes: Record<string, string>): void {
    let link = this.document.head.querySelector<HTMLLinkElement>(selector);
    if (!link) {
      link = this.document.createElement('link');
      this.document.head.appendChild(link);
    }

    for (const [key, value] of Object.entries(attributes)) {
      link.setAttribute(key, value);
    }
  }

  private appendAlternateLink(hreflang: string, href: string): void {
    const link = this.document.createElement('link');
    link.setAttribute('rel', 'alternate');
    link.setAttribute('hreflang', hreflang);
    link.setAttribute('href', href);
    link.setAttribute('data-app-hreflang', 'true');
    this.document.head.appendChild(link);
  }
}
