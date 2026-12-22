# SeoService

Reusable, SSR-safe Angular v22+ service managing localized `<title>`, `<meta name="description">`, Open Graph (`og:*`), Twitter Cards (`twitter:*`), JSON-LD (`Organization` + `WebPage`), `<meta name="robots">`, `<link rel="canonical">`, and `<link rel="alternate" hreflang="...">` head tags per route.

## 1. Requirements

1. **White-Label Portability**: Reads `siteUrl`, `titleKey`, `organizationNameKey`, `contactEmail`, `ogImagePath`, `allowSearchIndexing`, `supportedLanguages` (including optional `intlLocale`), and `defaultLanguage` exclusively from `SITE_CONFIG`.
2. **Localized Metadata**:
   - Translates `siteConfig.titleKey`, `options.titleKey`, and `options.descriptionKey` via `LanguageService.translate()`.
   - Formats `<title>` as `${pageTitle} | ${brandName}` when `pageTitle` is non-empty and differs from `brandName`; otherwise sets `<title>` to `brandName`.
   - Updates `<meta name="description">`.
3. **Open Graph & Twitter Cards**:
   - Sets `og:site_name`, `og:type` (default `'website'`), `og:title`, `og:description`, `og:url`, and `og:locale` (derived from `activeLanguageOption().intlLocale ?? activeLanguageOption().code` with `-` replaced by `_`).
   - Sets `twitter:card` (`'summary_large_image'` when an OG image URL is resolved, else `'summary'`), `twitter:title`, and `twitter:description`.
   - Resolves `options.ogImagePath ?? siteConfig.ogImagePath` against `siteUrl` (preserving absolute `http(s)://` URLs) to set `og:image` and `twitter:image`, or removes them when absent.
4. **Indexing Control & Hreflang Guard**:
   - Computes `isNoIndex = siteConfig.allowSearchIndexing === false || Boolean(options.noIndex)`.
   - When `isNoIndex` is true, sets `<meta name="robots" content="noindex, nofollow">`. Otherwise removes any existing `<meta name="robots">` tag.
   - Upserts `<link rel="canonical" href="...">` using `siteConfig.siteUrl` (trailing slashes stripped) + `languageService.localizePath(options.path)`.
   - Removes previously generated `<link rel="alternate" data-app-hreflang="true">` tags. When `options.includeHreflang ?? !isNoIndex` is true, appends one per `supportedLanguages` entry plus an `x-default` entry pointing to `defaultLanguage`.
5. **JSON-LD Structured Data**:
   - Unless `options.includeJsonLd === false`, upserts `<script id="app-seo-json-ld" type="application/ld+json">` (`SEO_JSON_LD_SCRIPT_ID`) containing a Schema.org `@graph` with `Organization` (including optional `contactPoint` when `siteConfig.contactEmail` is set) and `WebPage` (including optional `datePublished` and `dateModified`).
   - Removes the JSON-LD script element when `options.includeJsonLd === false`.
6. **SSR Safety**: Uses Angular's `DOCUMENT`, `Title`, and `Meta` services so all tags and JSON-LD render cleanly during SSR, Prerendering, and CSR.

## 2. Architecture & File Layout

```text
src/app/core/services/seo/
├── seo.models.ts       # SEO_JSON_LD_SCRIPT_ID constant & SeoPageOptions interface
├── seo.service.ts      # @Service() singleton implementation
└── seo.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service   | Source                                     | Purpose                                                                                                                                     |
| ----------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `DOCUMENT`        | `@angular/core`                            | Manipulate `<head>` `<link>` and JSON-LD `<script>` elements                                                                                |
| `Title`           | `@angular/platform-browser`                | Set document `<title>`                                                                                                                      |
| `Meta`            | `@angular/platform-browser`                | Upsert/remove `<meta>` tags (description, robots, Open Graph, Twitter Cards)                                                                |
| `SITE_CONFIG`     | `@core/tokens/site-config.token`           | `siteUrl`, `titleKey`, `organizationNameKey`, `contactEmail`, `ogImagePath`, `allowSearchIndexing`, `supportedLanguages`, `defaultLanguage` |
| `LanguageService` | `@core/services/language/language.service` | Translate keys, read `activeLanguageOption()`, and build localized paths                                                                    |

## 3. Public API

### Models (`seo.models.ts`)

```ts
export const SEO_JSON_LD_SCRIPT_ID = 'app-seo-json-ld';

export interface SeoPageOptions {
  titleKey: string;
  descriptionKey: string;
  path: string;
  noIndex?: boolean;
  ogType?: 'website' | 'article';
  ogImagePath?: string;
  datePublished?: string;
  dateModified?: string;
  includeHreflang?: boolean;
  includeJsonLd?: boolean;
}
```

### Service (`SeoService`)

- `updatePageMeta(options: SeoPageOptions): void` — updates title, description, robots, Open Graph, Twitter Cards, canonical link, `hreflang` alternates, and JSON-LD structured data.

## 4. Usage Example

```ts
@Component({ ... })
export class AboutPage {
  private readonly seoService = inject(SeoService);
  protected readonly languageService = inject(LanguageService);

  constructor() {
    effect(() => {
      // Re-run whenever active language changes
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
