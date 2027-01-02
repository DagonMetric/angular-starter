import { DOCUMENT, Service, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

import { LanguageService } from '@core/services/language/language.service';
import { APP_CORE_CONFIG } from '@core/tokens/app-core-config.token';

import {
  type JsonLdNode,
  SEO_JSON_LD_SCRIPT_ID,
  SEO_JSON_LD_TRUSTED_TYPES_POLICY_NAME,
  type SeoBrandTitlePosition,
  type SeoBreadcrumbItem,
  type SeoJsonLdIds,
  type SeoOpenGraphArticleOptions,
  type SeoOpenGraphType,
  type SeoPageOptions,
  type SeoPaginationOptions,
  type SeoWebPageSchemaType
} from './seo.models';

interface TrustedTypesScriptPolicyLike {
  createScript(input: string): string;
}

interface TrustedTypesScriptFactoryLike {
  createPolicy(name: string, rules: { createScript: (input: string) => string }): TrustedTypesScriptPolicyLike;
}

interface TrustedTypesWindow extends Window {
  trustedTypes?: TrustedTypesScriptFactoryLike;
}

const jsonLdTrustedTypesPolicyCache = new WeakMap<TrustedTypesScriptFactoryLike, TrustedTypesScriptPolicyLike | null>();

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
  private readonly appCoreConfig = inject(APP_CORE_CONFIG);
  private readonly languageService = inject(LanguageService);

  getJsonLdIds(path: string, canonicalPath?: string): SeoJsonLdIds {
    const origin = this.resolveOrigin();
    const normalizedPath = this.normalizeRoutePath(path);
    const activeLocalizedUrl = this.languageService.localizeUrl(normalizedPath);
    const defaultSelfCanonicalHref = `${origin}${activeLocalizedUrl}`;
    const resolvedCanonical = this.resolveCanonicalTarget(
      origin,
      canonicalPath,
      normalizedPath,
      defaultSelfCanonicalHref
    );

    return this.buildJsonLdIds(origin, resolvedCanonical.canonicalHref);
  }

  updatePageMeta(options: SeoPageOptions): void {
    const brandName = this.languageService.translate(this.appCoreConfig.titleKey).trim();
    const pageTitle = (
      options.titleKey ? this.languageService.translate(options.titleKey) : (options.title ?? '')
    ).trim();
    const description = (
      options.descriptionKey ? this.languageService.translate(options.descriptionKey) : (options.description ?? '')
    ).trim();

    const titleSeparator = this.appCoreConfig.titleSeparator?.trim() || '|';
    const brandTitlePosition: SeoBrandTitlePosition =
      options.brandTitlePosition ?? (options.appendBrandTitle === false ? 'none' : 'suffix');
    const shouldAppendOrganization =
      options.appendOrganizationName ?? this.appCoreConfig.appendOrganizationNameToTitle === true;
    const organizationName = this.languageService.hasTranslation(this.appCoreConfig.organizationNameKey)
      ? this.languageService.translate(this.appCoreConfig.organizationNameKey).trim()
      : '';

    const titleParts: string[] = [];
    if (brandTitlePosition === 'prefix' && brandName) {
      titleParts.push(brandName);
    }
    if (pageTitle && !titleParts.includes(pageTitle)) {
      titleParts.push(pageTitle);
    }
    if (brandTitlePosition === 'suffix' && brandName && !titleParts.includes(brandName)) {
      titleParts.push(brandName);
    }
    if (titleParts.length === 0 && brandName) {
      titleParts.push(brandName);
    }
    if (shouldAppendOrganization && organizationName && !titleParts.includes(organizationName)) {
      titleParts.push(organizationName);
    }
    const fullTitle = titleParts.join(` ${titleSeparator} `);
    const origin = this.resolveOrigin();
    const normalizedPath = this.normalizeRoutePath(options.path);
    const activeLocalizedUrl = this.languageService.localizeUrl(normalizedPath);
    const defaultSelfCanonicalHref = `${origin}${activeLocalizedUrl}`;
    const { canonicalHref, canonicalQuery, isSelfCanonical } = this.resolveCanonicalTarget(
      origin,
      options.canonicalPath,
      normalizedPath,
      defaultSelfCanonicalHref
    );
    const ogLocale = this.formatOpenGraphLocale(this.languageService.intlLocale());

    this.title.setTitle(fullTitle);
    if (description) {
      this.meta.updateTag({ name: 'description', content: description });
    } else {
      this.meta.removeTag('name="description"');
    }

    const siteBlocksIndexing = this.appCoreConfig.allowSearchIndexing === false;
    const isPageNoIndex = Boolean(options.noIndex);
    const isNoIndex = siteBlocksIndexing || isPageNoIndex;
    const customRobots = options.robots?.trim();
    const robotsContent = siteBlocksIndexing
      ? 'noindex, nofollow'
      : isPageNoIndex
        ? customRobots || 'noindex, nofollow'
        : customRobots || 'index, follow, max-image-preview:large';

    this.meta.updateTag({ name: 'robots', content: robotsContent });

    const hasDistinctAlternateLanguageUrls =
      this.appCoreConfig.supportedLanguages.length > 1 && this.languageService.routingStrategy !== 'none';
    const includeHreflang =
      options.includeHreflang ?? (!isNoIndex && isSelfCanonical && hasDistinctAlternateLanguageUrls);
    const includeCanonical = !isPageNoIndex || Boolean(options.canonicalPath?.trim());

    let ogImageUrl: string | null = null;
    let ogImageWidth: number | null = null;
    let ogImageHeight: number | null = null;

    if (options.openGraph === false) {
      this.removeOpenGraphAndTwitterTags();
    } else {
      const openGraph = options.openGraph;
      const allowDefaultOgFallback = this.appCoreConfig.useDefaultOpenGraphFallback !== false;
      const customOgImagePath = openGraph?.imagePath?.trim();
      const usesSiteDefaultOgImage =
        allowDefaultOgFallback && !customOgImagePath && Boolean(this.appCoreConfig.ogImagePath?.trim());
      ogImageUrl = this.resolveAbsoluteUrl(
        origin,
        customOgImagePath || (allowDefaultOgFallback ? this.appCoreConfig.ogImagePath : undefined)
      );
      ogImageWidth = this.resolvePositiveInt(
        usesSiteDefaultOgImage ? (openGraph?.imageWidth ?? this.appCoreConfig.ogImageWidth) : openGraph?.imageWidth
      );
      ogImageHeight = this.resolvePositiveInt(
        usesSiteDefaultOgImage ? (openGraph?.imageHeight ?? this.appCoreConfig.ogImageHeight) : openGraph?.imageHeight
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
              this.appCoreConfig.supportedLanguages
                .map((lang) =>
                  this.formatOpenGraphLocale(lang.intlLocale?.trim() || lang.hreflang?.trim() || lang.code)
                )
                .filter((locale) => Boolean(locale) && locale !== ogLocale)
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
        twitterSite: this.appCoreConfig.twitterSite?.trim() || null,
        twitterCreator: openGraph?.twitterCreator?.trim() || null,
        article: articleMeta
      });
    }

    this.updateCanonicalAndAlternates(
      origin,
      canonicalHref,
      normalizedPath,
      canonicalQuery,
      includeCanonical,
      includeHreflang,
      options.pagination
    );

    if (options.jsonLd === false) {
      this.removeJsonLd();
    } else {
      this.updateJsonLd({
        origin,
        brandName,
        canonicalHref,
        fullTitle,
        description,
        inLanguage: this.languageService.hreflang(),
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

  private resolveOrigin(): string {
    const configured = this.appCoreConfig.siteUrl?.trim().replace(/\/+$/, '');
    if (configured) {
      return configured;
    }

    const docOrigin = this.document.defaultView?.location.origin;
    if (docOrigin && docOrigin !== 'null') {
      return docOrigin.replace(/\/+$/, '');
    }

    return '';
  }

  private buildJsonLdIds(origin: string, canonicalHref: string): SeoJsonLdIds {
    const publisherType = this.appCoreConfig.organizationType ?? 'Organization';

    return {
      publisherId: `${origin}/#${publisherType.toLowerCase()}`,
      logoId: `${origin}/#logo`,
      webSiteId: `${origin}/#website`,
      webPageId: `${canonicalHref}#webpage`,
      primaryImageId: `${canonicalHref}#primaryimage`,
      breadcrumbId: `${canonicalHref}#breadcrumb`
    };
  }

  private formatOpenGraphLocale(rawLocale: string): string {
    const trimmed = rawLocale.trim();
    if (!trimmed) {
      return '';
    }

    // Strip BCP-47 Unicode/transformed/private extensions (e.g., '-u-nu-mymr') so og:locale stays valid (e.g., 'my_MM')
    return trimmed.split(/-(?:u|t|x)-/i, 1)[0].replace(/-/g, '_');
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

  private resolveCanonicalTarget(
    origin: string,
    canonicalPath: string | undefined,
    normalizedPagePath: string,
    defaultSelfCanonicalHref: string
  ): { canonicalHref: string; canonicalQuery: string; isSelfCanonical: boolean } {
    const trimmedCanonical = canonicalPath?.trim();
    if (!trimmedCanonical) {
      return {
        canonicalHref: defaultSelfCanonicalHref,
        canonicalQuery: '',
        isSelfCanonical: true
      };
    }

    const withoutHash = trimmedCanonical.split('#', 1)[0].trim();
    if (/^https?:\/\//i.test(withoutHash)) {
      return {
        canonicalHref: withoutHash,
        canonicalQuery: '',
        isSelfCanonical: withoutHash === defaultSelfCanonicalHref
      };
    }

    const queryIndex = withoutHash.indexOf('?');
    const rawPath = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
    const query = queryIndex >= 0 ? withoutHash.slice(queryIndex) : '';
    const normalizedCanonicalPath = this.normalizeRoutePath(rawPath);
    const localizedCanonical = this.languageService.localizeUrl(`${normalizedCanonicalPath}${query}`);
    const canonicalHref = `${origin}${localizedCanonical}`;

    return {
      canonicalHref,
      canonicalQuery: query,
      isSelfCanonical: normalizedCanonicalPath === normalizedPagePath
    };
  }

  private resolveLocalizedHrefPreservingQuery(origin: string, pathOrUrl: string): string {
    const withoutHash = pathOrUrl.split('#', 1)[0].trim();
    if (/^https?:\/\//i.test(withoutHash)) {
      return withoutHash;
    }

    const queryIndex = withoutHash.indexOf('?');
    const rawPath = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
    const query = queryIndex >= 0 ? withoutHash.slice(queryIndex) : '';
    const normalizedPath = this.normalizeRoutePath(rawPath);
    const localizedUrl = this.languageService.localizeUrl(`${normalizedPath}${query}`);

    return `${origin}${localizedUrl}`;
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

    if (params.usesSiteDefaultOgImage && this.appCoreConfig.ogImageAltKey) {
      if (this.languageService.hasTranslation(this.appCoreConfig.ogImageAltKey)) {
        const translated = this.languageService.translate(this.appCoreConfig.ogImageAltKey).trim();
        if (translated) {
          return translated;
        }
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
    twitterSite: string | null;
    twitterCreator: string | null;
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

    if (params.twitterSite) {
      this.meta.updateTag({ name: 'twitter:site', content: params.twitterSite });
    } else {
      this.meta.removeTag('name="twitter:site"');
    }

    if (params.twitterCreator) {
      this.meta.updateTag({ name: 'twitter:creator', content: params.twitterCreator });
    } else {
      this.meta.removeTag('name="twitter:creator"');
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
    this.meta.removeTag('name="twitter:site"');
    this.meta.removeTag('name="twitter:creator"');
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
    canonicalQuery: string,
    includeCanonical: boolean,
    includeHreflang: boolean,
    pagination?: SeoPaginationOptions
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

    const prevPath = pagination?.prevPath?.trim();
    if (prevPath) {
      this.upsertLinkTag('link[rel="prev"]', {
        rel: 'prev',
        href: this.resolveLocalizedHrefPreservingQuery(origin, prevPath)
      });
    } else {
      head.querySelector('link[rel="prev"]')?.remove();
    }

    const nextPath = pagination?.nextPath?.trim();
    if (nextPath) {
      this.upsertLinkTag('link[rel="next"]', {
        rel: 'next',
        href: this.resolveLocalizedHrefPreservingQuery(origin, nextPath)
      });
    } else {
      head.querySelector('link[rel="next"]')?.remove();
    }

    head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]').forEach((node) => {
      node.remove();
    });

    if (!includeHreflang) {
      return;
    }

    for (const lang of this.appCoreConfig.supportedLanguages) {
      const localizedUrl = this.languageService.localizeUrl(`${basePath}${canonicalQuery}`, lang.code);
      const href = `${origin}${localizedUrl}`;
      this.appendAlternateLink(lang.hreflang?.trim() || lang.code, href);
    }

    const defaultLocalizedUrl = this.languageService.localizeUrl(
      `${basePath}${canonicalQuery}`,
      this.appCoreConfig.defaultLanguage
    );
    const defaultHref = `${origin}${defaultLocalizedUrl}`;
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
    const publisherType = this.appCoreConfig.organizationType ?? 'Organization';
    const { publisherId, logoId, webSiteId, webPageId, primaryImageId, breadcrumbId } = params.ids;

    if (includePublisher) {
      const publisher: JsonLdNode = {
        '@type': publisherType,
        '@id': publisherId,
        name: this.languageService.translate(this.appCoreConfig.organizationNameKey),
        url: params.origin
      };

      const logoUrl = this.resolveAbsoluteUrl(params.origin, this.appCoreConfig.organizationLogoPath);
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

      if (this.appCoreConfig.organizationSameAs?.length) {
        publisher['sameAs'] = this.appCoreConfig.organizationSameAs;
      }

      const contactEmail = this.appCoreConfig.contactEmail?.trim();
      const contactTelephone = this.appCoreConfig.contactTelephone?.trim();

      if (contactTelephone) {
        publisher['telephone'] = contactTelephone;
      }

      if (contactEmail || contactTelephone) {
        if (publisherType === 'Person') {
          if (contactEmail) {
            publisher['email'] = contactEmail;
          }
        } else {
          const contactPoint: JsonLdNode = {
            '@type': 'ContactPoint',
            contactType: 'customer support'
          };
          if (contactEmail) {
            contactPoint['email'] = contactEmail;
          }
          if (contactTelephone) {
            contactPoint['telephone'] = contactTelephone;
          }
          publisher['contactPoint'] = contactPoint;
        }
      }

      const postalAddress = this.buildPostalAddress();
      if (postalAddress) {
        publisher['address'] = postalAddress;
      }

      graph.push(publisher);
    }

    if (includeWebSite) {
      const webSite: JsonLdNode = {
        '@type': 'WebSite',
        '@id': webSiteId,
        url: `${params.origin}/`,
        name: params.brandName,
        inLanguage: params.inLanguage
      };

      if (this.languageService.hasTranslation(this.appCoreConfig.descriptionKey)) {
        const siteDescription = this.languageService.translate(this.appCoreConfig.descriptionKey).trim();
        if (siteDescription) {
          webSite['description'] = siteDescription;
        }
      }

      if (includePublisher) {
        webSite['publisher'] = { '@id': publisherId };
      }

      const searchAction = this.buildWebSiteSearchAction(params.origin);
      if (searchAction) {
        webSite['potentialAction'] = searchAction;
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

    const serializedJsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph
    })
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');

    script.textContent = this.resolveTrustedJsonLdScript(serializedJsonLd);
  }

  private resolveTrustedJsonLdScript(serializedJsonLd: string): string {
    const trustedTypes = (this.document.defaultView as TrustedTypesWindow | null)?.trustedTypes;
    if (!trustedTypes || typeof trustedTypes.createPolicy !== 'function') {
      return serializedJsonLd;
    }

    let policy = jsonLdTrustedTypesPolicyCache.get(trustedTypes);
    if (policy === undefined) {
      try {
        policy = trustedTypes.createPolicy(SEO_JSON_LD_TRUSTED_TYPES_POLICY_NAME, {
          createScript: (input: string): string => {
            if (!input.startsWith('{"@context":"https://schema.org"')) {
              throw new Error('Disallowed JSON-LD payload');
            }
            return input;
          }
        });
      } catch {
        policy = null;
      }
      jsonLdTrustedTypesPolicyCache.set(trustedTypes, policy);
    }

    return policy ? policy.createScript(serializedJsonLd) : serializedJsonLd;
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
          const localizedUrl = this.languageService.localizeUrl(this.normalizeRoutePath(trimmedPath));
          item['item'] = `${origin}${localizedUrl}`;
        }
      }

      items.push(item);
    }

    return items;
  }

  private buildPostalAddress(): JsonLdNode | null {
    const addr = this.appCoreConfig.address;
    if (!addr) {
      return null;
    }

    const postalAddress: JsonLdNode = { '@type': 'PostalAddress' };
    let hasField = false;

    for (const key of ['streetAddress', 'addressLocality', 'addressRegion', 'postalCode', 'addressCountry'] as const) {
      const value = addr[key]?.trim();
      if (value) {
        postalAddress[key] = value;
        hasField = true;
      }
    }

    return hasField ? postalAddress : null;
  }

  private buildWebSiteSearchAction(origin: string): JsonLdNode | null {
    const template = this.appCoreConfig.searchUrlTemplate?.trim();
    if (!template?.includes('{search_term_string}')) {
      return null;
    }

    const urlTemplate = /^https?:\/\//i.test(template)
      ? template
      : this.resolveLocalizedHrefPreservingQuery(origin, template);

    return {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate
      },
      'query-input': 'required name=search_term_string'
    };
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
