# SeoService

Reusable, SSR-safe Angular v22+ service managing localized and dynamic `<title>`, `<meta name="description">`, Open Graph (`og:*`), Twitter Card (`twitter:card`, optional `twitter:site` / `twitter:creator`), connected JSON-LD (`Organization`/`Person`/subtypes, `WebSite` + `SearchAction`, `WebPage`, optional `BreadcrumbList` & custom nodes), `<meta name="robots">`, `<link rel="canonical">`, `<link rel="prev">` / `<link rel="next">`, and `<link rel="alternate" hreflang="...">` head tags per route.

## 1. Requirements

1. **White-Label Portability**: Reads `siteUrl`, `titleKey`, `titleSeparator`, `appendOrganizationNameToTitle`, `descriptionKey`, `organizationNameKey`, `organizationType`, `organizationLogoPath`, `organizationSameAs`, `contactEmail`, `contactTelephone`, `address`, `searchUrlTemplate`, `twitterSite`, `useDefaultOpenGraphFallback`, `ogImagePath`, `ogImageWidth`, `ogImageHeight`, `ogImageAltKey`, `allowSearchIndexing`, `supportedLanguages` (including optional `intlLocale`), and `defaultLanguage` exclusively from `APP_CORE_CONFIG`.
2. **Localized & Dynamic Metadata**:
   - Accepts either i18n keys (`titleKey` / `descriptionKey`, translated via `LanguageService.translate()`) or literal dynamic strings (`title` / `description`, ideal for CMS/blog/product pages).
   - Formats `<title>` by joining non-empty deduplicated segments (`brandName` first when `brandTitlePosition === 'prefix'` — recommended for Home pages such as `Brand - Official Site` — or after `pageTitle` when `brandTitlePosition === 'suffix'` / default unless `appendBrandTitle === false` or `brandTitlePosition === 'none'`, plus `organizationName` when `options.appendOrganizationName ?? appCoreConfig.appendOrganizationNameToTitle === true`) with `${titleSeparator}` (where `titleSeparator` is `appCoreConfig.titleSeparator?.trim() || '|'`). `og:title` and JSON-LD `WebPage.name` automatically inherit `fullTitle` while `og:site_name` and `WebSite.name` remain the clean `brandName`.
   - Updates `<meta name="description">`, or removes it when empty/whitespace.
3. **Open Graph & Twitter Cards**:
   - When `options.openGraph === false`, removes all `og:*` meta tags (`og:site_name`, `og:type`, `og:title`, `og:description`, `og:url`, `og:locale`, `og:locale:alternate`, `og:image`, `og:image:type`, `og:image:width`, `og:image:height`, `og:image:alt`), `article:*` meta tags, and `twitter:card` / `twitter:site` / `twitter:creator`.
   - Otherwise, sets `og:site_name` (removed when empty), `og:type` (`options.openGraph?.type ?? 'website'`, supporting `'website' | 'article' | 'profile' | 'book' | 'product' | (string & {})`), `og:title` (with optional `openGraph.title` / `titleKey` override), `og:description` (with optional `openGraph.description` / `descriptionKey` override; removed when empty), `og:url`, `og:locale` (derived from `LanguageService.intlLocale()` with BCP-47 Unicode/transformed/private extensions such as `-u-nu-mymr` stripped and `-` replaced by `_`, e.g. `my_MM`), `og:locale:alternate` tags for every other supported language when `includeHreflang` is enabled, and optional `twitter:site` (`appCoreConfig.twitterSite`) / `twitter:creator` (`openGraph.twitterCreator`).
   - Resolves `options.openGraph?.imagePath` (falling back to `appCoreConfig.ogImagePath` only when `appCoreConfig.useDefaultOpenGraphFallback !== false`) against `siteUrl` (preserving absolute `http(s)://` URLs) to set `og:image`, `og:image:type` (explicit `openGraph.imageType` or auto-inferred from `.jpg`/`.jpeg`/`.png`/`.webp`/`.gif`/`.avif`), `og:image:alt` (`openGraph.imageAlt` / `imageAltKey`, falling back to `appCoreConfig.ogImageAltKey` only when using the default site OG image, then `og:title`), and `twitter:card` (`'summary_large_image'`), or removes them (along with `og:image:width` and `og:image:height`) when absent; relies on `og:title`, `og:description`, and `og:image` fallback instead of emitting redundant `twitter:title`, `twitter:description`, or `twitter:image` tags.
   - Optionally sets `og:image:width` and `og:image:height` when positive integer dimensions are available (`options.openGraph?.imageWidth` / `options.openGraph?.imageHeight`, falling back to `appCoreConfig.ogImageWidth` / `appCoreConfig.ogImageHeight` only when `appCoreConfig.useDefaultOpenGraphFallback !== false` and using the default site OG image so custom page `openGraph.imagePath` overrides never inherit mismatched default dimensions); removes the dimension tags otherwise.
   - When `og:type` is `'article'`, emits optional `article:published_time` / `article:modified_time` (falling back to `jsonLd.datePublished` / `dateModified` when omitted), `article:section`, `article:author`, and `article:tag` meta tags, and cleans them up on non-article routes.
4. **Indexing Control, Robots, Canonical & Hreflang Guard**:
   - Computes `siteBlocksIndexing = appCoreConfig.allowSearchIndexing === false`, `isPageNoIndex = Boolean(options.noIndex)`, and `isNoIndex = siteBlocksIndexing || isPageNoIndex`.
   - Sets `<meta name="robots">` to `'noindex, nofollow'` whenever `siteBlocksIndexing` is true (cannot be bypassed per page), `options.robots || 'noindex, nofollow'` when `isPageNoIndex` is true, or `options.robots || 'index, follow, max-image-preview:large'` (Google Discover & Search rich preview eligibility) on indexable pages.
   - Normalizes `options.path` (strips `?query` and `#fragment`, collapses duplicate slashes, trims trailing slash on non-root paths) and supports optional `options.canonicalPath` (localized internal path **preserving query parameters** for paginated series like `'/jobs?page=2'`, or external absolute URL for syndicated content).
   - Upserts `<link rel="canonical" href="...">` on indexable pages (and staging previews when only `siteBlocksIndexing` is true, or when `canonicalPath` is explicitly set); removes `<link rel="canonical">` on `noIndex: true` pages (such as 404) without an explicit `canonicalPath`.
   - Manages optional `<link rel="prev">` and `<link rel="next">` tags from `options.pagination` (removing them when absent).
   - Removes previously generated `<link rel="alternate" data-app-hreflang="true">` tags. Defaults `includeHreflang` to `!isNoIndex && isSelfCanonical && supportedLanguages.length > 1 && languageService.routingStrategy !== 'none'` (so single-language websites, non-URL-differentiated SPAs, cross-page aliases, and external syndicated canonicals never emit redundant or conflicting `hreflang` alternates, while `'prefix-except-default'`, `'prefix-always'`, and `'query-param'` sites emit localized URLs via `LanguageService.localizeUrl(...)` using `lang.hreflang || lang.code` plus `x-default`).
5. **JSON-LD Structured Data**:
   - Exposes `getJsonLdIds(path: string, canonicalPath?: string): SeoJsonLdIds` returning canonical `@id` references (`publisherId`, `logoId`, `webSiteId`, `webPageId`, `primaryImageId`, `breadcrumbId`) so page-level `extraNodes` can link directly into the base `@graph` without hardcoding fragment IDs.
   - Unless `options.jsonLd === false`, upserts `<script id="app-seo-json-ld" type="application/ld+json">` (`SEO_JSON_LD_SCRIPT_ID`) serialized with `<`, `\u2028`, and `\u2029` escaped (SSR XSS-safe) and wrapped via a cached Trusted Types `createScript` policy (`SEO_JSON_LD_TRUSTED_TYPES_POLICY_NAME = 'app#seo-json-ld'`) when `document.defaultView.trustedTypes` is enforced, containing a connected Schema.org `@graph` linked via `@id`:
     - Site publisher node (`@id: "${origin}/#${type}"`, `appCoreConfig.organizationType ?? 'Organization'`, supporting `'Organization'` and its Schema.org subtypes such as `'EmploymentAgency'` / `'LocalBusiness'` with optional `ImageObject` `logo` + `image` ref, `telephone`, `contactPoint`, & `PostalAddress` `address`, or `'Person'` with optional `ImageObject` `image`, `telephone`, `email`, & `PostalAddress` `address`, plus optional `sameAs`), omitted when `options.jsonLd?.includePublisher === false`,
     - `WebSite` node (`@id: "${origin}/#website"`, `name`, optional localized `description` from `appCoreConfig.descriptionKey`, `url`, `inLanguage`, linked `publisher`, and optional `potentialAction` `SearchAction` when `appCoreConfig.searchUrlTemplate` is configured — localizing relative templates via `LanguageService.localizeUrl(...)` for non-default locales), omitted when `options.jsonLd?.includeWebSite === false`,
     - Page node (`@id: "${canonicalHref}#webpage"`, `options.jsonLd?.webPageType ?? 'WebPage'`, linked `isPartOf` to `WebSite` or fallback `publisher` when `WebSite` is omitted, optional `primaryImageOfPage` `ImageObject` with `@id` & `contentUrl` plus `image` ref when an OG image is resolved, optional `breadcrumb` link, and optional `datePublished` / `dateModified`),
     - Optional `BreadcrumbList` node (`@id: "${canonicalHref}#breadcrumb"`) generated from `options.jsonLd?.breadcrumbs` with translated `labelKey` or literal `label` (skipping blank entries while keeping sequential 1-based `position`) and localized absolute `item` URLs, and
     - Any page-specific extra Schema.org node(s) provided via `options.jsonLd?.extraNodes` (single `JsonLdNode` or `readonly JsonLdNode[]`, e.g., `BlogPosting`, `Article`, `Product`, `FAQPage`).
   - Removes the JSON-LD script element when `options.jsonLd === false`.
6. **SSR Safety**: Uses Angular's `DOCUMENT`, `Title`, and `Meta` services so all tags and JSON-LD render cleanly during SSR, Prerendering, and CSR.

## 2. Architecture & File Layout

```text
src/app/core/services/seo/
├── seo.models.ts       # SEO_JSON_LD_SCRIPT_ID constant & SeoPageOptions interface
├── seo.service.ts      # @Service() singleton implementation
└── seo.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service   | Source                                     | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DOCUMENT`        | `@angular/core`                            | Manipulate `<head>` `<link>` and JSON-LD `<script>` elements                                                                                                                                                                                                                                                                                                                                                                           |
| `Title`           | `@angular/platform-browser`                | Set document `<title>`                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `Meta`            | `@angular/platform-browser`                | Upsert/remove `<meta>` tags (description, robots, Open Graph, Twitter Cards)                                                                                                                                                                                                                                                                                                                                                           |
| `APP_CORE_CONFIG` | `@core/tokens/app-core-config.token`       | `siteUrl`, `titleKey`, `titleSeparator`, `appendOrganizationNameToTitle`, `descriptionKey`, `organizationNameKey`, `organizationType`, `organizationLogoPath`, `organizationSameAs`, `contactEmail`, `contactTelephone`, `address`, `searchUrlTemplate`, `twitterSite`, `useDefaultOpenGraphFallback`, `ogImagePath`, `ogImageWidth`, `ogImageHeight`, `ogImageAltKey`, `allowSearchIndexing`, `supportedLanguages`, `defaultLanguage` |
| `LanguageService` | `@core/services/language/language.service` | Translate keys, read `activeLanguageOption()`, and build localized paths                                                                                                                                                                                                                                                                                                                                                               |

## 3. Public API

### Models (`seo.models.ts`)

```ts
export const SEO_JSON_LD_SCRIPT_ID = 'app-seo-json-ld';
export const SEO_JSON_LD_TRUSTED_TYPES_POLICY_NAME = 'app#seo-json-ld';

export type JsonLdNode = Record<string, unknown>;

export type SeoWebPageSchemaType =
  | 'WebPage'
  | 'AboutPage'
  | 'CheckoutPage'
  | 'CollectionPage'
  | 'ContactPage'
  | 'FAQPage'
  | 'ImageGallery'
  | 'ItemPage'
  | 'MediaGallery'
  | 'MedicalWebPage'
  | 'ProfilePage'
  | 'QAPage'
  | 'RealEstateListing'
  | 'SearchResultsPage'
  | 'VideoGallery'
  | (string & {});

export type SeoOpenGraphType = 'website' | 'article' | 'profile' | 'book' | 'product' | (string & {});

export type SeoBrandTitlePosition = 'suffix' | 'prefix' | 'none';

export interface SeoOpenGraphArticleOptions {
  publishedTime?: string;
  modifiedTime?: string;
  section?: string;
  authors?: readonly string[];
  tags?: readonly string[];
}

export interface SeoOpenGraphOptions {
  type?: SeoOpenGraphType;
  title?: string;
  titleKey?: string;
  description?: string;
  descriptionKey?: string;
  imagePath?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageType?: string;
  imageAlt?: string;
  imageAltKey?: string;
  twitterCreator?: string;
  article?: SeoOpenGraphArticleOptions;
}

export interface SeoPaginationOptions {
  prevPath?: string;
  nextPath?: string;
}

export type SeoBreadcrumbItem =
  | {
      labelKey: string;
      label?: never;
      path?: string;
    }
  | {
      label: string;
      labelKey?: never;
      path?: string;
    };

export interface SeoJsonLdIds {
  publisherId: string;
  logoId: string;
  webSiteId: string;
  webPageId: string;
  primaryImageId: string;
  breadcrumbId: string;
}

export interface SeoJsonLdOptions {
  includePublisher?: boolean;
  includeWebSite?: boolean;
  webPageType?: SeoWebPageSchemaType;
  datePublished?: string;
  dateModified?: string;
  breadcrumbs?: readonly SeoBreadcrumbItem[];
  extraNodes?: JsonLdNode | readonly JsonLdNode[];
}

export type SeoTitleInput =
  | {
      titleKey: string;
      title?: never;
    }
  | {
      title: string;
      titleKey?: never;
    };

export type SeoDescriptionInput =
  | {
      descriptionKey: string;
      description?: never;
    }
  | {
      description: string;
      descriptionKey?: never;
    };

export type SeoPageOptions = SeoTitleInput &
  SeoDescriptionInput & {
    path: string;
    canonicalPath?: string;
    brandTitlePosition?: SeoBrandTitlePosition;
    appendBrandTitle?: boolean;
    appendOrganizationName?: boolean;
    noIndex?: boolean;
    robots?: string;
    includeHreflang?: boolean;
    pagination?: SeoPaginationOptions;
    openGraph?: SeoOpenGraphOptions | false;
    jsonLd?: SeoJsonLdOptions | false;
  };
```

### Service (`SeoService`)

- `getJsonLdIds(path: string, canonicalPath?: string): SeoJsonLdIds` — returns canonical `@id` references (`publisherId`, `logoId`, `webSiteId`, `webPageId`, `primaryImageId`, `breadcrumbId`) for the given route path (and optional `canonicalPath`) in the active language.
- `updatePageMeta(options: SeoPageOptions): void` — updates title, description, robots, Open Graph, Twitter Card, canonical link, `hreflang` alternates, and JSON-LD structured data.

## 4. Usage Example

```ts
@Component({ ... })
export class HomePage {
  private readonly seoService = inject(SeoService);
  protected readonly languageService = inject(LanguageService);

  constructor() {
    effect(() => {
      // Brand-first SEO title for Home pages (e.g., "DagonMetric - Official Site")
      this.languageService.language();
      this.seoService.updatePageMeta({
        titleKey: 'pages.home.seoTitle',
        descriptionKey: 'pages.home.description',
        brandTitlePosition: 'prefix',
        path: '/'
      });
    });
  }
}

@Component({ ... })
export class AboutPage {
  private readonly seoService = inject(SeoService);
  protected readonly languageService = inject(LanguageService);

  constructor() {
    effect(() => {
      // Topic-first SEO title for subpages (default brandTitlePosition: 'suffix', e.g., "About - DagonMetric")
      this.languageService.language();
      this.seoService.updatePageMeta({
        titleKey: 'pages.about.title',
        descriptionKey: 'pages.about.description',
        path: '/about'
      });
    });
  }
}
```
