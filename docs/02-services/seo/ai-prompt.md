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
  article?: SeoOpenGraphArticleOptions;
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
    appendBrandTitle?: boolean;
    noIndex?: boolean;
    robots?: string;
    includeHreflang?: boolean;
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
   - `siteConfig = inject(SITE_CONFIG)`
   - `languageService = inject(LanguageService)`
3. Public method `getJsonLdIds(path: string): SeoJsonLdIds` returning `{ publisherId, logoId, webSiteId, webPageId, primaryImageId, breadcrumbId }` for the localized canonical URL of `path`.
4. Public method `updatePageMeta(options: SeoPageOptions): void`:
   - Resolve `brandName` (via `siteConfig.titleKey`), `pageTitle` (`options.titleKey` translated or literal `options.title`), and `description` (`options.descriptionKey` translated or literal `options.description`).
   - Compute `titleSeparator = this.siteConfig.titleSeparator?.trim() || '|'`, `fullTitle` (`${pageTitle} ${titleSeparator} ${brandName}` when `options.appendBrandTitle !== false` and `pageTitle && brandName && pageTitle !== brandName`, else `pageTitle || brandName`), `origin` (`siteUrl.replace(/\/+$/, '')`), `normalizedPath` (stripping `?query`/`#hash`, collapsing slashes, trimming trailing slash on non-root paths), `canonicalHref` (supporting optional `options.canonicalPath` as localized path or external URL), and `ogLocale` (`(activeLang.intlLocale ?? activeLang.code).replace('-', '_')`).
   - Compute `siteBlocksIndexing = this.siteConfig.allowSearchIndexing === false`, `isPageNoIndex = Boolean(options.noIndex)`, `isNoIndex = siteBlocksIndexing || isPageNoIndex`, and `robotsContent` (`'noindex, nofollow'` when `siteBlocksIndexing`, `options.robots || 'noindex, nofollow'` when `isPageNoIndex`, else `options.robots || 'index, follow, max-image-preview:large'`).
   - Update `<title>`, `meta[name="description"]` (removed when empty), and `meta[name="robots"]`.
   - When `options.openGraph === false`, remove all `og:*` tags (including `og:locale:alternate`, `og:image:type`, `og:image:alt`), `article:*` tags, and `twitter:card`; otherwise compute `allowDefaultOgFallback = this.siteConfig.useDefaultOpenGraphFallback !== false`, `customOgImagePath = options.openGraph?.imagePath?.trim()`, `usesSiteDefaultOgImage = allowDefaultOgFallback && !customOgImagePath && Boolean(this.siteConfig.ogImagePath?.trim())`, `ogImageUrl` (from `customOgImagePath || (allowDefaultOgFallback ? siteConfig.ogImagePath : undefined)`), positive-integer `ogImageWidth` / `ogImageHeight` (from `options.openGraph?.imageWidth` / `options.openGraph?.imageHeight`, falling back to `siteConfig.ogImageWidth` / `siteConfig.ogImageHeight` only when `usesSiteDefaultOgImage`), `ogImageType` (explicit `openGraph.imageType` or inferred from image URL extension), `ogImageAlt` (`openGraph.imageAlt` / `imageAltKey`, `siteConfig.ogImageAltKey` when `usesSiteDefaultOgImage`, else `ogTitle`), `ogTitle` / `ogDescription` (supporting `openGraph` overrides), `og:locale:alternate` (when `includeHreflang` is true), and `article:*` metadata when `ogType === 'article'` (with `publishedTime`/`modifiedTime` falling back to `jsonLd` dates), removing omitted image/dimension/article tags cleanly.
   - Upsert `<link rel="canonical">` when `!isPageNoIndex || Boolean(options.canonicalPath?.trim())` (else remove it), and when `options.includeHreflang ?? !isNoIndex` is true emit `<link rel="alternate" data-app-hreflang="true">` links for every `supportedLanguages` entry plus `x-default`.
   - Upsert `<script id="app-seo-json-ld" type="application/ld+json">` (`SEO_JSON_LD_SCRIPT_ID`) serialized with `<`, `\u2028`, and `\u2029` escaped containing an `@id`-linked Schema.org `@graph` using `getJsonLdIds(options.path)`: optional `publisher` (`#organization`/`#person` with optional `ImageObject` `logo` + `image` ref for `'Organization'` or `ImageObject` `image` for `'Person'`, `sameAs`, and `contactPoint`/`email`; omitted when `options.jsonLd?.includePublisher === false`), optional `WebSite` (`#website` with optional localized `description` from `siteConfig.descriptionKey` and linked `publisher`; omitted when `options.jsonLd?.includeWebSite === false`), `WebPage` (`#webpage` using `options.jsonLd?.webPageType ?? 'WebPage'`, `isPartOf` when `WebSite` is included or fallback `publisher` when `WebSite` is omitted, optional `primaryImageOfPage` `ImageObject` with `@id` & `contentUrl` + `image` ref when an OG image is resolved, optional `breadcrumb` link, and optional trimmed `datePublished`/`dateModified`), optional `BreadcrumbList` (`#breadcrumb` from `options.jsonLd?.breadcrumbs` with translated `labelKey` or literal `label`, dropping blank labels before 1-based `position`, and localized `item` URLs), and any `options.jsonLd?.extraNodes` (single object or array), or remove the script when `options.jsonLd === false`.

### File 3: `src/app/core/services/seo/seo.service.spec.ts`

Implement all 12 test cases specified in `docs/02-services/seo/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
