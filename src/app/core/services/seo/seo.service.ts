import { DOCUMENT, Service, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

import { LanguageService } from '@core/services/language/language.service';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import {
  type JsonLdNode,
  SEO_JSON_LD_SCRIPT_ID,
  type SeoBreadcrumbItem,
  type SeoJsonLdIds,
  type SeoOpenGraphArticleOptions,
  type SeoOpenGraphType,
  type SeoPageOptions,
  type SeoWebPageSchemaType
} from './seo.models';

const OG_IMAGE_MIME_TYPES: Record<string, string> = {
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
};

@Service()
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly languageService = inject(LanguageService);

  getJsonLdIds(path: string): SeoJsonLdIds {
    const origin = this.siteConfig.siteUrl.replace(/\/+$/, '');
    const normalizedPath = this.normalizeRoutePath(path);
    const activeLocalizedPath = this.languageService.localizePath(normalizedPath);
    const canonicalHref = `${origin}${activeLocalizedPath === '/' ? '/' : activeLocalizedPath}`;

    return this.buildJsonLdIds(origin, canonicalHref);
  }

  updatePageMeta(options: SeoPageOptions): void {
    const brandName = this.languageService.translate(this.siteConfig.titleKey).trim();
    const pageTitle = (
      options.titleKey ? this.languageService.translate(options.titleKey) : (options.title ?? '')
    ).trim();
    const description = (
      options.descriptionKey ? this.languageService.translate(options.descriptionKey) : (options.description ?? '')
    ).trim();

    const titleSeparator = this.siteConfig.titleSeparator?.trim() || '|';
    const shouldAppendBrand = options.appendBrandTitle !== false;
    const fullTitle =
      pageTitle && shouldAppendBrand && brandName && pageTitle !== brandName
        ? `${pageTitle} ${titleSeparator} ${brandName}`
        : pageTitle || brandName;
    const origin = this.siteConfig.siteUrl.replace(/\/+$/, '');
    const normalizedPath = this.normalizeRoutePath(options.path);
    const canonicalHref = this.resolveCanonicalHref(origin, options.canonicalPath, normalizedPath);
    const activeLang = this.languageService.activeLanguageOption();
    const ogLocale = (activeLang.intlLocale ?? activeLang.code).replace('-', '_');

    this.title.setTitle(fullTitle);
    if (description) {
      this.meta.updateTag({ name: 'description', content: description });
    } else {
      this.meta.removeTag('name="description"');
    }

    const siteBlocksIndexing = this.siteConfig.allowSearchIndexing === false;
    const isPageNoIndex = Boolean(options.noIndex);
    const isNoIndex = siteBlocksIndexing || isPageNoIndex;
    const customRobots = options.robots?.trim();
    const robotsContent = siteBlocksIndexing
      ? 'noindex, nofollow'
      : isPageNoIndex
        ? customRobots || 'noindex, nofollow'
        : customRobots || 'index, follow, max-image-preview:large';

    this.meta.updateTag({ name: 'robots', content: robotsContent });

    const includeHreflang = options.includeHreflang ?? !isNoIndex;
    const includeCanonical = !isPageNoIndex || Boolean(options.canonicalPath?.trim());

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

      const ogTitle =
        openGraph?.title?.trim() ||
        (openGraph?.titleKey ? this.languageService.translate(openGraph.titleKey).trim() : '') ||
        fullTitle;
      const ogDescription =
        openGraph?.description?.trim() ||
        (openGraph?.descriptionKey ? this.languageService.translate(openGraph.descriptionKey).trim() : '') ||
        description;
      const ogImageType = openGraph?.imageType?.trim() || this.inferImageMimeType(ogImageUrl);
      const ogImageAlt = this.resolveOgImageAlt({
        explicitAlt: openGraph?.imageAlt,
        explicitAltKey: openGraph?.imageAltKey,
        usesSiteDefaultOgImage,
        fallbackTitle: ogTitle
      });
      const ogType = openGraph?.type ?? 'website';
      const jsonLdDates = options.jsonLd === false ? undefined : options.jsonLd;
      const articleMeta: SeoOpenGraphArticleOptions | undefined =
        ogType === 'article'
          ? {
              publishedTime: openGraph?.article?.publishedTime ?? jsonLdDates?.datePublished,
              modifiedTime: openGraph?.article?.modifiedTime ?? jsonLdDates?.dateModified,
              section: openGraph?.article?.section,
              authors: openGraph?.article?.authors,
              tags: openGraph?.article?.tags
            }
          : undefined;
      const alternateLocales = includeHreflang
        ? Array.from(
            new Set(
              this.siteConfig.supportedLanguages
                .map((lang) => (lang.intlLocale ?? lang.code).replace('-', '_'))
                .filter((locale) => locale !== ogLocale)
            )
          )
        : [];

      this.updateOpenGraphAndTwitterTags({
        brandName,
        ogTitle,
        ogDescription,
        canonicalHref,
        ogType,
        ogLocale,
        alternateLocales,
        ogImageUrl,
        ogImageWidth,
        ogImageHeight,
        ogImageType,
        ogImageAlt,
        article: articleMeta
      });
    }

    this.updateCanonicalAndAlternates(origin, canonicalHref, normalizedPath, includeCanonical, includeHreflang);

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
        ids: this.buildJsonLdIds(origin, canonicalHref),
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

  private buildJsonLdIds(origin: string, canonicalHref: string): SeoJsonLdIds {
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

  private normalizeRoutePath(path: string): string {
    const withoutQueryOrHash = path.split(/[?#]/, 1)[0].trim();
    if (!withoutQueryOrHash || withoutQueryOrHash === '/') {
      return '/';
    }

    const collapsed = withoutQueryOrHash.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
    if (!collapsed) {
      return '/';
    }

    return collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  }

  private resolveCanonicalHref(origin: string, canonicalPath: string | undefined, normalizedPath: string): string {
    const trimmedCanonical = canonicalPath?.trim();
    if (trimmedCanonical) {
      if (/^https?:\/\//i.test(trimmedCanonical)) {
        return trimmedCanonical.split('#', 1)[0];
      }

      const normalizedCanonical = this.normalizeRoutePath(trimmedCanonical);
      const localizedCanonical = this.languageService.localizePath(normalizedCanonical);
      return `${origin}${localizedCanonical === '/' ? '/' : localizedCanonical}`;
    }

    const activeLocalizedPath = this.languageService.localizePath(normalizedPath);
    return `${origin}${activeLocalizedPath === '/' ? '/' : activeLocalizedPath}`;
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

  private inferImageMimeType(imageUrl: string | null): string | null {
    if (!imageUrl) {
      return null;
    }

    const cleanPath = imageUrl.split(/[?#]/, 1)[0].toLowerCase();
    const dotIndex = cleanPath.lastIndexOf('.');
    if (dotIndex < 0) {
      return null;
    }

    return OG_IMAGE_MIME_TYPES[cleanPath.slice(dotIndex)] ?? null;
  }

  private resolveOgImageAlt(params: {
    explicitAlt?: string;
    explicitAltKey?: string;
    usesSiteDefaultOgImage: boolean;
    fallbackTitle: string;
  }): string | null {
    const explicit = params.explicitAlt?.trim();
    if (explicit) {
      return explicit;
    }

    if (params.explicitAltKey) {
      const translated = this.languageService.translate(params.explicitAltKey).trim();
      if (translated) {
        return translated;
      }
    }

    if (params.usesSiteDefaultOgImage && this.siteConfig.ogImageAltKey) {
      const translated = this.languageService.translate(this.siteConfig.ogImageAltKey).trim();
      if (translated && translated !== this.siteConfig.ogImageAltKey) {
        return translated;
      }
    }

    return params.fallbackTitle.trim() || null;
  }

  private updateOpenGraphAndTwitterTags(params: {
    brandName: string;
    ogTitle: string;
    ogDescription: string;
    canonicalHref: string;
    ogType: SeoOpenGraphType;
    ogLocale: string;
    alternateLocales: readonly string[];
    ogImageUrl: string | null;
    ogImageWidth: number | null;
    ogImageHeight: number | null;
    ogImageType: string | null;
    ogImageAlt: string | null;
    article?: SeoOpenGraphArticleOptions;
  }): void {
    const trimmedBrandName = params.brandName.trim();
    if (trimmedBrandName) {
      this.meta.updateTag({ property: 'og:site_name', content: trimmedBrandName });
    } else {
      this.meta.removeTag('property="og:site_name"');
    }

    this.meta.updateTag({ property: 'og:type', content: params.ogType });
    this.meta.updateTag({ property: 'og:title', content: params.ogTitle });

    const trimmedDescription = params.ogDescription.trim();
    if (trimmedDescription) {
      this.meta.updateTag({ property: 'og:description', content: trimmedDescription });
    } else {
      this.meta.removeTag('property="og:description"');
    }

    this.meta.updateTag({ property: 'og:url', content: params.canonicalHref });
    this.meta.updateTag({ property: 'og:locale', content: params.ogLocale });

    this.replaceHeadMetaList('og:locale:alternate', 'data-app-og-locale-alternate', params.alternateLocales);

    if (params.ogImageUrl) {
      this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
      this.meta.updateTag({ property: 'og:image', content: params.ogImageUrl });
      if (params.ogImageType) {
        this.meta.updateTag({ property: 'og:image:type', content: params.ogImageType });
      } else {
        this.meta.removeTag('property="og:image:type"');
      }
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
      if (params.ogImageAlt) {
        this.meta.updateTag({ property: 'og:image:alt', content: params.ogImageAlt });
      } else {
        this.meta.removeTag('property="og:image:alt"');
      }
    } else {
      this.meta.removeTag('name="twitter:card"');
      this.meta.removeTag('property="og:image"');
      this.meta.removeTag('property="og:image:type"');
      this.meta.removeTag('property="og:image:width"');
      this.meta.removeTag('property="og:image:height"');
      this.meta.removeTag('property="og:image:alt"');
    }

    this.updateOpenGraphArticleTags(params.article);
  }

  private updateOpenGraphArticleTags(article?: SeoOpenGraphArticleOptions): void {
    const publishedTime = article?.publishedTime?.trim();
    if (publishedTime) {
      this.meta.updateTag({ property: 'article:published_time', content: publishedTime });
    } else {
      this.meta.removeTag('property="article:published_time"');
    }

    const modifiedTime = article?.modifiedTime?.trim();
    if (modifiedTime) {
      this.meta.updateTag({ property: 'article:modified_time', content: modifiedTime });
    } else {
      this.meta.removeTag('property="article:modified_time"');
    }

    const section = article?.section?.trim();
    if (section) {
      this.meta.updateTag({ property: 'article:section', content: section });
    } else {
      this.meta.removeTag('property="article:section"');
    }

    const authors = (article?.authors ?? []).map((value) => value.trim()).filter(Boolean);
    this.replaceHeadMetaList('article:author', 'data-app-og-article-author', authors);

    const tags = (article?.tags ?? []).map((value) => value.trim()).filter(Boolean);
    this.replaceHeadMetaList('article:tag', 'data-app-og-article-tag', tags);
  }

  private removeOpenGraphAndTwitterTags(): void {
    this.meta.removeTag('property="og:site_name"');
    this.meta.removeTag('property="og:type"');
    this.meta.removeTag('property="og:title"');
    this.meta.removeTag('property="og:description"');
    this.meta.removeTag('property="og:url"');
    this.meta.removeTag('property="og:locale"');
    this.meta.removeTag('property="og:image"');
    this.meta.removeTag('property="og:image:type"');
    this.meta.removeTag('property="og:image:width"');
    this.meta.removeTag('property="og:image:height"');
    this.meta.removeTag('property="og:image:alt"');
    this.meta.removeTag('name="twitter:card"');
    this.replaceHeadMetaList('og:locale:alternate', 'data-app-og-locale-alternate', []);
    this.updateOpenGraphArticleTags(undefined);
  }

  private replaceHeadMetaList(property: string, markerAttribute: string, values: readonly string[]): void {
    const head = this.document.head;
    head.querySelectorAll(`meta[property="${property}"][${markerAttribute}="true"]`).forEach((node) => {
      node.remove();
    });

    for (const value of values) {
      const metaTag = this.document.createElement('meta');
      metaTag.setAttribute('property', property);
      metaTag.setAttribute('content', value);
      metaTag.setAttribute(markerAttribute, 'true');
      head.appendChild(metaTag);
    }
  }

  private updateCanonicalAndAlternates(
    origin: string,
    canonicalHref: string,
    basePath: string,
    includeCanonical: boolean,
    includeHreflang: boolean
  ): void {
    const head = this.document.head;

    if (includeCanonical) {
      this.upsertLinkTag('link[rel="canonical"]', {
        rel: 'canonical',
        href: canonicalHref
      });
    } else {
      head.querySelector('link[rel="canonical"]')?.remove();
    }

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
