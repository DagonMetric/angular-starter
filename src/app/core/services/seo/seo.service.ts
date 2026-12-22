import { DOCUMENT, Service, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

import { LanguageService } from '@core/services/language/language.service';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import {
  type JsonLdNode,
  SEO_JSON_LD_SCRIPT_ID,
  type SeoBreadcrumbItem,
  type SeoJsonLdIds,
  type SeoPageOptions,
  type SeoWebPageSchemaType
} from './seo.models';

@Service()
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly languageService = inject(LanguageService);

  getJsonLdIds(path: string): SeoJsonLdIds {
    const origin = this.siteConfig.siteUrl.replace(/\/+$/, '');
    const activeLocalizedPath = this.languageService.localizePath(path);
    const canonicalHref = `${origin}${activeLocalizedPath === '/' ? '/' : activeLocalizedPath}`;
    const publisherType = this.siteConfig.organizationType ?? 'Organization';

    return {
      publisherId: `${origin}/#${publisherType.toLowerCase()}`,
      logoId: `${origin}/#logo`,
      webSiteId: `${origin}/#website`,
      webPageId: `${canonicalHref}#webpage`,
      primaryImageId: `${canonicalHref}#primaryimage`,
      breadcrumbId: `${canonicalHref}#breadcrumb`
    };
  }

  updatePageMeta(options: SeoPageOptions): void {
    const brandName = this.languageService.translate(this.siteConfig.titleKey);
    const pageTitle = this.languageService.translate(options.titleKey);
    const description = this.languageService.translate(options.descriptionKey);

    const titleSeparator = this.siteConfig.titleSeparator?.trim() || '|';
    const fullTitle = pageTitle && pageTitle !== brandName ? `${pageTitle} ${titleSeparator} ${brandName}` : brandName;
    const origin = this.siteConfig.siteUrl.replace(/\/+$/, '');
    const activeLocalizedPath = this.languageService.localizePath(options.path);
    const canonicalHref = `${origin}${activeLocalizedPath === '/' ? '/' : activeLocalizedPath}`;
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

    let ogImageUrl: string | null = null;
    let ogImageWidth: number | null = null;
    let ogImageHeight: number | null = null;

    if (options.openGraph === false) {
      this.removeOpenGraphAndTwitterTags();
    } else {
      const openGraph = options.openGraph;
      const allowDefaultOgFallback = this.siteConfig.useDefaultOpenGraphFallback !== false;
      const customOgImagePath = openGraph?.imagePath?.trim();
      const usesSiteDefaultOgImage =
        allowDefaultOgFallback && !customOgImagePath && Boolean(this.siteConfig.ogImagePath?.trim());
      ogImageUrl = this.resolveAbsoluteUrl(
        origin,
        customOgImagePath || (allowDefaultOgFallback ? this.siteConfig.ogImagePath : undefined)
      );
      ogImageWidth = this.resolvePositiveInt(
        usesSiteDefaultOgImage ? (openGraph?.imageWidth ?? this.siteConfig.ogImageWidth) : openGraph?.imageWidth
      );
      ogImageHeight = this.resolvePositiveInt(
        usesSiteDefaultOgImage ? (openGraph?.imageHeight ?? this.siteConfig.ogImageHeight) : openGraph?.imageHeight
      );

      this.updateOpenGraphAndTwitterTags({
        brandName,
        fullTitle,
        description,
        canonicalHref,
        ogType: openGraph?.type ?? 'website',
        ogLocale,
        ogImageUrl,
        ogImageWidth,
        ogImageHeight
      });
    }

    const includeHreflang = options.includeHreflang ?? !isNoIndex;
    this.updateCanonicalAndAlternates(origin, canonicalHref, options.path, includeHreflang);

    if (options.jsonLd === false) {
      this.removeJsonLd();
    } else {
      this.updateJsonLd({
        origin,
        brandName,
        canonicalHref,
        fullTitle,
        description,
        inLanguage: activeLang.code,
        ids: this.getJsonLdIds(options.path),
        includePublisher: options.jsonLd?.includePublisher,
        includeWebSite: options.jsonLd?.includeWebSite,
        datePublished: options.jsonLd?.datePublished,
        dateModified: options.jsonLd?.dateModified,
        webPageType: options.jsonLd?.webPageType,
        primaryImageUrl: ogImageUrl,
        primaryImageWidth: ogImageWidth,
        primaryImageHeight: ogImageHeight,
        breadcrumbs: options.jsonLd?.breadcrumbs,
        extraNodes: options.jsonLd?.extraNodes
      });
    }
  }

  private resolveAbsoluteUrl(origin: string, pathOrUrl?: string): string | null {
    const trimmed = pathOrUrl?.trim();
    if (!trimmed) {
      return null;
    }

    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }

    return `${origin}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
  }

  private resolvePositiveInt(value?: number): number | null {
    return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
  }

  private updateOpenGraphAndTwitterTags(params: {
    brandName: string;
    fullTitle: string;
    description: string;
    canonicalHref: string;
    ogType: 'website' | 'article';
    ogLocale: string;
    ogImageUrl: string | null;
    ogImageWidth: number | null;
    ogImageHeight: number | null;
  }): void {
    if (params.brandName) {
      this.meta.updateTag({ property: 'og:site_name', content: params.brandName });
    }
    this.meta.updateTag({ property: 'og:type', content: params.ogType });
    this.meta.updateTag({ property: 'og:title', content: params.fullTitle });
    this.meta.updateTag({ property: 'og:description', content: params.description });
    this.meta.updateTag({ property: 'og:url', content: params.canonicalHref });
    this.meta.updateTag({ property: 'og:locale', content: params.ogLocale });

    if (params.ogImageUrl) {
      this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
      this.meta.updateTag({ property: 'og:image', content: params.ogImageUrl });
      if (params.ogImageWidth !== null) {
        this.meta.updateTag({ property: 'og:image:width', content: String(params.ogImageWidth) });
      } else {
        this.meta.removeTag('property="og:image:width"');
      }
      if (params.ogImageHeight !== null) {
        this.meta.updateTag({ property: 'og:image:height', content: String(params.ogImageHeight) });
      } else {
        this.meta.removeTag('property="og:image:height"');
      }
    } else {
      this.meta.removeTag('name="twitter:card"');
      this.meta.removeTag('property="og:image"');
      this.meta.removeTag('property="og:image:width"');
      this.meta.removeTag('property="og:image:height"');
    }
  }

  private removeOpenGraphAndTwitterTags(): void {
    this.meta.removeTag('property="og:site_name"');
    this.meta.removeTag('property="og:type"');
    this.meta.removeTag('property="og:title"');
    this.meta.removeTag('property="og:description"');
    this.meta.removeTag('property="og:url"');
    this.meta.removeTag('property="og:locale"');
    this.meta.removeTag('property="og:image"');
    this.meta.removeTag('property="og:image:width"');
    this.meta.removeTag('property="og:image:height"');
    this.meta.removeTag('name="twitter:card"');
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
    brandName: string;
    canonicalHref: string;
    fullTitle: string;
    description: string;
    inLanguage: string;
    ids: SeoJsonLdIds;
    includePublisher?: boolean;
    includeWebSite?: boolean;
    datePublished?: string;
    dateModified?: string;
    webPageType?: SeoWebPageSchemaType;
    primaryImageUrl: string | null;
    primaryImageWidth: number | null;
    primaryImageHeight: number | null;
    breadcrumbs?: readonly SeoBreadcrumbItem[];
    extraNodes?: JsonLdNode | readonly JsonLdNode[];
  }): void {
    let script = this.document.getElementById(SEO_JSON_LD_SCRIPT_ID);
    if (!script) {
      script = this.document.createElement('script');
      script.id = SEO_JSON_LD_SCRIPT_ID;
      script.setAttribute('type', 'application/ld+json');
      this.document.head.appendChild(script);
    }

    const graph: JsonLdNode[] = [];
    const includePublisher = params.includePublisher !== false;
    const includeWebSite = params.includeWebSite !== false;
    const publisherType = this.siteConfig.organizationType ?? 'Organization';
    const { publisherId, logoId, webSiteId, webPageId, primaryImageId, breadcrumbId } = params.ids;

    if (includePublisher) {
      const publisher: JsonLdNode = {
        '@type': publisherType,
        '@id': publisherId,
        name: this.languageService.translate(this.siteConfig.organizationNameKey),
        url: params.origin
      };

      const logoUrl = this.resolveAbsoluteUrl(params.origin, this.siteConfig.organizationLogoPath);
      if (logoUrl) {
        const logoObject: JsonLdNode = {
          '@type': 'ImageObject',
          '@id': logoId,
          url: logoUrl,
          contentUrl: logoUrl
        };
        if (publisherType === 'Person') {
          publisher['image'] = logoObject;
        } else {
          publisher['logo'] = logoObject;
          publisher['image'] = { '@id': logoId };
        }
      }

      if (this.siteConfig.organizationSameAs?.length) {
        publisher['sameAs'] = this.siteConfig.organizationSameAs;
      }

      if (this.siteConfig.contactEmail) {
        if (publisherType === 'Person') {
          publisher['email'] = this.siteConfig.contactEmail;
        } else {
          publisher['contactPoint'] = {
            '@type': 'ContactPoint',
            contactType: 'customer support',
            email: this.siteConfig.contactEmail
          };
        }
      }

      graph.push(publisher);
    }

    if (includeWebSite) {
      const siteDescription = this.languageService.translate(this.siteConfig.descriptionKey).trim();
      const webSite: JsonLdNode = {
        '@type': 'WebSite',
        '@id': webSiteId,
        url: `${params.origin}/`,
        name: params.brandName,
        inLanguage: params.inLanguage
      };

      if (siteDescription && siteDescription !== this.siteConfig.descriptionKey) {
        webSite['description'] = siteDescription;
      }

      if (includePublisher) {
        webSite['publisher'] = { '@id': publisherId };
      }

      graph.push(webSite);
    }

    const webPage: JsonLdNode = {
      '@type': params.webPageType ?? 'WebPage',
      '@id': webPageId,
      name: params.fullTitle,
      url: params.canonicalHref,
      inLanguage: params.inLanguage
    };

    const trimmedDescription = params.description.trim();
    if (trimmedDescription) {
      webPage['description'] = trimmedDescription;
    }

    if (includeWebSite) {
      webPage['isPartOf'] = { '@id': webSiteId };
    } else if (includePublisher) {
      webPage['publisher'] = { '@id': publisherId };
    }

    if (params.primaryImageUrl) {
      const imageObject: JsonLdNode = {
        '@type': 'ImageObject',
        '@id': primaryImageId,
        url: params.primaryImageUrl,
        contentUrl: params.primaryImageUrl
      };
      if (params.primaryImageWidth !== null) {
        imageObject['width'] = params.primaryImageWidth;
      }
      if (params.primaryImageHeight !== null) {
        imageObject['height'] = params.primaryImageHeight;
      }
      webPage['primaryImageOfPage'] = imageObject;
      webPage['image'] = { '@id': primaryImageId };
    }

    const datePublished = params.datePublished?.trim();
    if (datePublished) {
      webPage['datePublished'] = datePublished;
    }

    const dateModified = params.dateModified?.trim();
    if (dateModified) {
      webPage['dateModified'] = dateModified;
    }

    const breadcrumbItems = this.buildBreadcrumbItems(params.origin, params.breadcrumbs);
    if (breadcrumbItems.length > 0) {
      webPage['breadcrumb'] = { '@id': breadcrumbId };
    }

    graph.push(webPage);

    if (breadcrumbItems.length > 0) {
      graph.push({
        '@type': 'BreadcrumbList',
        '@id': breadcrumbId,
        itemListElement: breadcrumbItems
      });
    }

    if (params.extraNodes) {
      graph.push(...this.normalizeExtraJsonLdNodes(params.extraNodes));
    }

    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph
    })
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
  }

  private buildBreadcrumbItems(origin: string, breadcrumbs?: readonly SeoBreadcrumbItem[]): JsonLdNode[] {
    if (!breadcrumbs?.length) {
      return [];
    }

    const items: JsonLdNode[] = [];

    for (const crumb of breadcrumbs) {
      const resolvedName = (
        crumb.labelKey ? this.languageService.translate(crumb.labelKey) : (crumb.label ?? '')
      ).trim();
      if (!resolvedName) {
        continue;
      }

      const item: JsonLdNode = {
        '@type': 'ListItem',
        position: items.length + 1,
        name: resolvedName
      };

      if (crumb.path) {
        const trimmedPath = crumb.path.trim();
        if (/^https?:\/\//i.test(trimmedPath)) {
          item['item'] = trimmedPath;
        } else if (trimmedPath) {
          const localizedPath = this.languageService.localizePath(trimmedPath);
          item['item'] = `${origin}${localizedPath === '/' ? '/' : localizedPath}`;
        }
      }

      items.push(item);
    }

    return items;
  }

  private normalizeExtraJsonLdNodes(nodes: JsonLdNode | readonly JsonLdNode[]): readonly JsonLdNode[] {
    return Array.isArray(nodes) ? (nodes as readonly JsonLdNode[]) : [nodes as JsonLdNode];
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
