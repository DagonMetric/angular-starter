import { DOCUMENT, Service, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

import { LanguageService } from '@core/services/language/language.service';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import { SEO_JSON_LD_SCRIPT_ID, type SeoPageOptions } from './seo.models';

@Service()
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly languageService = inject(LanguageService);

  updatePageMeta(options: SeoPageOptions): void {
    const brandName = this.languageService.translate(this.siteConfig.titleKey);
    const pageTitle = this.languageService.translate(options.titleKey);
    const description = this.languageService.translate(options.descriptionKey);

    const fullTitle = pageTitle && pageTitle !== brandName ? `${pageTitle} | ${brandName}` : brandName;
    const origin = this.siteConfig.siteUrl.replace(/\/+$/, '');
    const activeLocalizedPath = this.languageService.localizePath(options.path);
    const canonicalHref = `${origin}${activeLocalizedPath === '/' ? '/' : activeLocalizedPath}`;
    const ogImageUrl = this.resolveOgImageUrl(origin, options.ogImagePath ?? this.siteConfig.ogImagePath);
    const activeLang = this.languageService.activeLanguageOption();
    const ogLocale = (activeLang.intlLocale ?? activeLang.code).replace('-', '_');

    this.title.setTitle(fullTitle);
    this.meta.updateTag({ name: 'description', content: description });

    const isNoIndex = this.siteConfig.allowSearchIndexing === false || Boolean(options.noIndex);

    if (isNoIndex) {
      this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
    } else {
      this.meta.removeTag('name="robots"');
    }

    this.updateOpenGraphAndTwitterTags({
      brandName,
      fullTitle,
      description,
      canonicalHref,
      ogType: options.ogType ?? 'website',
      ogLocale,
      ogImageUrl
    });

    const includeHreflang = options.includeHreflang ?? !isNoIndex;
    this.updateCanonicalAndAlternates(origin, canonicalHref, options.path, includeHreflang);

    if (options.includeJsonLd === false) {
      this.removeJsonLd();
    } else {
      this.updateJsonLd({
        origin,
        canonicalHref,
        fullTitle,
        description,
        inLanguage: activeLang.code,
        datePublished: options.datePublished,
        dateModified: options.dateModified
      });
    }
  }

  private resolveOgImageUrl(origin: string, imagePath?: string): string | null {
    const trimmed = imagePath?.trim();
    if (!trimmed) {
      return null;
    }

    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }

    return `${origin}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
  }

  private updateOpenGraphAndTwitterTags(params: {
    brandName: string;
    fullTitle: string;
    description: string;
    canonicalHref: string;
    ogType: 'website' | 'article';
    ogLocale: string;
    ogImageUrl: string | null;
  }): void {
    if (params.brandName) {
      this.meta.updateTag({ property: 'og:site_name', content: params.brandName });
    }
    this.meta.updateTag({ property: 'og:type', content: params.ogType });
    this.meta.updateTag({ property: 'og:title', content: params.fullTitle });
    this.meta.updateTag({ property: 'og:description', content: params.description });
    this.meta.updateTag({ property: 'og:url', content: params.canonicalHref });
    this.meta.updateTag({ property: 'og:locale', content: params.ogLocale });

    this.meta.updateTag({
      name: 'twitter:card',
      content: params.ogImageUrl ? 'summary_large_image' : 'summary'
    });
    this.meta.updateTag({ name: 'twitter:title', content: params.fullTitle });
    this.meta.updateTag({ name: 'twitter:description', content: params.description });

    if (params.ogImageUrl) {
      this.meta.updateTag({ property: 'og:image', content: params.ogImageUrl });
      this.meta.updateTag({ name: 'twitter:image', content: params.ogImageUrl });
    } else {
      this.meta.removeTag('property="og:image"');
      this.meta.removeTag('name="twitter:image"');
    }
  }

  private updateCanonicalAndAlternates(
    origin: string,
    canonicalHref: string,
    basePath: string,
    includeHreflang: boolean
  ): void {
    this.upsertLinkTag('link[rel="canonical"]', {
      rel: 'canonical',
      href: canonicalHref
    });

    const head = this.document.head;
    head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]').forEach((node) => {
      node.remove();
    });

    if (!includeHreflang) {
      return;
    }

    for (const lang of this.siteConfig.supportedLanguages) {
      const langPath = this.languageService.localizePath(basePath, lang.code);
      const href = `${origin}${langPath === '/' ? '/' : langPath}`;
      this.appendAlternateLink(lang.code, href);
    }

    const defaultPath = this.languageService.localizePath(basePath, this.siteConfig.defaultLanguage);
    const defaultHref = `${origin}${defaultPath === '/' ? '/' : defaultPath}`;
    this.appendAlternateLink('x-default', defaultHref);
  }

  private updateJsonLd(params: {
    origin: string;
    canonicalHref: string;
    fullTitle: string;
    description: string;
    inLanguage: string;
    datePublished?: string;
    dateModified?: string;
  }): void {
    let script = this.document.getElementById(SEO_JSON_LD_SCRIPT_ID);
    if (!script) {
      script = this.document.createElement('script');
      script.id = SEO_JSON_LD_SCRIPT_ID;
      script.setAttribute('type', 'application/ld+json');
      this.document.head.appendChild(script);
    }

    const organization: Record<string, unknown> = {
      '@type': 'Organization',
      name: this.languageService.translate(this.siteConfig.organizationNameKey),
      url: params.origin
    };

    if (this.siteConfig.contactEmail) {
      organization['contactPoint'] = {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: this.siteConfig.contactEmail
      };
    }

    const webPage: Record<string, unknown> = {
      '@type': 'WebPage',
      name: params.fullTitle,
      description: params.description,
      url: params.canonicalHref,
      inLanguage: params.inLanguage
    };

    if (params.datePublished) {
      webPage['datePublished'] = params.datePublished;
    }

    if (params.dateModified) {
      webPage['dateModified'] = params.dateModified;
    }

    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [organization, webPage]
    });
  }

  private removeJsonLd(): void {
    this.document.getElementById(SEO_JSON_LD_SCRIPT_ID)?.remove();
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
