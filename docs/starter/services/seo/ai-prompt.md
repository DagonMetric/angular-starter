# SeoService — Deterministic AI Code-Generation Prompt

Use this prompt to generate `src/app/core/services/seo/` from scratch with ~100% fidelity to the repository implementation.

---

## Prompt

Generate the reusable, SSR-safe Angular v22+ `SeoService` under `src/app/core/services/seo/`.

### Global Project Constraints

- Angular v22+: use `@Service()`, `inject()` at the top of the class (`@angular-eslint/inject-at-top`).
- TypeScript strict mode, inline type imports (`import { type Foo }`), `sort-imports` with `ignoreDeclarationSort: true`, no `console.*`, no `any`, no direct `document` global.
- Prettier formatting: `printWidth: 120`, `tabWidth: 2`, `singleQuote: true`, `trailingComma: 'none'`, `endOfLine: 'lf'`.
- Reusable layer rule: never import from `@config/*`.

### File 1: `src/app/core/services/seo/seo.models.ts`

Export exactly:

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

### File 2: `src/app/core/services/seo/seo.service.ts`

1. Decorate class `SeoService` with `@Service()`.
2. Top-of-class `private readonly` injections (in order):
   - `document = inject(DOCUMENT)`
   - `title = inject(Title)`
   - `meta = inject(Meta)`
   - `appCoreConfig = inject(APP_CORE_CONFIG)`
   - `languageService = inject(LanguageService)`
3. Public method `getJsonLdIds(path: string, canonicalPath?: string): SeoJsonLdIds` returning `{ publisherId, logoId, webSiteId, webPageId, primaryImageId, breadcrumbId }` for the resolved canonical URL.
4. Public method `updatePageMeta(options: SeoPageOptions): void`:
   - Resolve `brandName` (via `appCoreConfig.titleKey`), `pageTitle` (`options.titleKey` translated or literal `options.title`), and `description` (`options.descriptionKey` translated or literal `options.description`).
   - Compute `titleSeparator = this.appCoreConfig.titleSeparator?.trim() || '|'`, `brandTitlePosition = options.brandTitlePosition ?? (options.appendBrandTitle === false ? 'none' : 'suffix')`, `fullTitle` (joining deduplicated non-empty segments: `brandName` before `pageTitle` when `brandTitlePosition === 'prefix'` or after `pageTitle` when `brandTitlePosition === 'suffix'`, and `organizationName` when `options.appendOrganizationName ?? this.appCoreConfig.appendOrganizationNameToTitle === true`, separated by `${titleSeparator}`), `origin` (`siteUrl.replace(/\/+$/, '')`), `normalizedPath` (stripping `?query`/`#hash`, collapsing slashes, trimming trailing slash on non-root paths), `{ canonicalHref, canonicalQuery, isSelfCanonical }` (preserving query strings on explicit `options.canonicalPath`), and `ogLocale` (via private `formatOpenGraphLocale`, stripping BCP-47 `-u-...`/`-t-...`/`-x-...` extensions and replacing `-` with `_`, e.g., `my-MM-u-nu-mymr` → `my_MM`).
   - Compute `siteBlocksIndexing = this.appCoreConfig.allowSearchIndexing === false`, `isPageNoIndex = Boolean(options.noIndex)`, `isNoIndex = siteBlocksIndexing || isPageNoIndex`, `hasDistinctAlternateLanguageUrls = this.appCoreConfig.supportedLanguages.length > 1 && this.languageService.routingStrategy !== 'none'`, `includeHreflang = options.includeHreflang ?? (!isNoIndex && isSelfCanonical && hasDistinctAlternateLanguageUrls)`, and `robotsContent` (`'noindex, nofollow'` when `siteBlocksIndexing`, `options.robots || 'noindex, nofollow'` when `isPageNoIndex`, else `options.robots || 'index, follow, max-image-preview:large'`).
   - Update `<title>`, `meta[name="description"]` (removed when empty), and `meta[name="robots"]`.
   - When `options.openGraph === false`, remove all `og:*` tags (including `og:locale:alternate`, `og:image:type`, `og:image:alt`), `article:*` tags, and `twitter:card`/`twitter:site`/`twitter:creator`; otherwise compute `allowDefaultOgFallback`, `ogImageUrl`, `ogImageWidth`/`Height`, `ogImageType`, `ogImageAlt`, `ogTitle`/`ogDescription`, `og:locale:alternate` (when `includeHreflang` is true), optional `twitter:site` (`appCoreConfig.twitterSite`) / `twitter:creator` (`openGraph.twitterCreator`), and `article:*` metadata when `ogType === 'article'`, removing omitted tags cleanly.
   - Upsert `<link rel="canonical">` when `!isPageNoIndex || Boolean(options.canonicalPath?.trim())` (else remove it), upsert/remove `<link rel="prev">` & `<link rel="next">` from `options.pagination`, and when `includeHreflang` is true emit `<link rel="alternate" data-app-hreflang="true">` links via `LanguageService.localizeUrl(...)` using `lang.hreflang?.trim() || lang.code` for every `supportedLanguages` entry plus `x-default`.
   - Upsert `<script id="app-seo-json-ld" type="application/ld+json">` (`SEO_JSON_LD_SCRIPT_ID`) serialized with `<`, `\u2028`, and `\u2029` escaped and wrapped with a `WeakMap`-cached Trusted Types `createScript` policy (`SEO_JSON_LD_TRUSTED_TYPES_POLICY_NAME = 'app#seo-json-ld'`) when `document.defaultView.trustedTypes` is present, containing an `@id`-linked Schema.org `@graph`: optional `publisher` (`#organization`/`#person`/subtype with optional `ImageObject` `logo`/`image`, `sameAs`, `telephone`, `contactPoint`/`email`, and `PostalAddress` `address`; omitted when `options.jsonLd?.includePublisher === false`), optional `WebSite` (`#website` with optional localized `description`, linked `publisher`, and optional `potentialAction` `SearchAction` from `appCoreConfig.searchUrlTemplate` — localizing relative templates via `LanguageService.localizeUrl(...)`; omitted when `options.jsonLd?.includeWebSite === false`), `WebPage` (`#webpage`, `isPartOf` or fallback `publisher`, optional `primaryImageOfPage` `ImageObject` + `image` ref, optional `breadcrumb` link, optional `datePublished`/`dateModified`), optional `BreadcrumbList`, and any `options.jsonLd?.extraNodes`, or remove the script when `options.jsonLd === false`.

### File 3: `src/app/core/services/seo/seo.service.spec.ts`

Implement all 19 test cases specified in `docs/starter/services/seo/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
