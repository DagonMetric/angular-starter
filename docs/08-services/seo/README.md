# SeoService

Reusable, SSR-safe Angular v22+ service managing localized `<title>`, `<meta name="description">`, `<meta name="robots">`, `<link rel="canonical">`, and `<link rel="alternate" hreflang="...">` head tags per route.

## 1. Requirements

1. **White-Label Portability**: Reads `siteUrl`, `brand.nameKey`, `supportedLanguages`, and `defaultLanguage` exclusively from `SITE_CONFIG`.
2. **Localized Metadata**:
   - Translates `brand.nameKey`, `options.titleKey`, and `options.descriptionKey` via `LanguageService.translate()`.
   - Formats `<title>` as `${pageTitle} | ${brandName}` when `pageTitle` is non-empty and differs from `brandName`; otherwise sets `<title>` to `brandName`.
   - Updates `<meta name="description">`.
3. **Indexing Control**:
   - When `options.noIndex` is truthy, sets `<meta name="robots" content="noindex, nofollow">`.
   - Otherwise removes any existing `<meta name="robots">` tag.
4. **Canonical & Hreflang Links**:
   - Upserts `<link rel="canonical" href="...">` using `siteConfig.siteUrl` (trailing slash stripped) + `languageService.localizePath(options.path)`.
   - Removes previously generated `<link rel="alternate" data-app-hreflang="true">` tags and appends one per `supportedLanguages` entry plus an `x-default` entry pointing to `defaultLanguage`.
5. **SSR Safety**: Uses Angular's `DOCUMENT`, `Title`, and `Meta` services so tags render cleanly during SSR, Prerendering, and CSR.

## 2. Architecture & File Layout

```text
src/app/core/services/seo/
├── seo.models.ts       # SeoPageOptions interface
├── seo.service.ts      # @Service() singleton implementation
└── seo.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service   | Source                                     | Purpose                                                             |
| ----------------- | ------------------------------------------ | ------------------------------------------------------------------- |
| `DOCUMENT`        | `@angular/core`                            | Manipulate `<head>` `<link>` elements                               |
| `Title`           | `@angular/platform-browser`                | Set document `<title>`                                              |
| `Meta`            | `@angular/platform-browser`                | Upsert/remove `<meta>` tags                                         |
| `SITE_CONFIG`     | `@core/tokens/site-config.token`           | `siteUrl`, `brand.nameKey`, `supportedLanguages`, `defaultLanguage` |
| `LanguageService` | `@core/services/language/language.service` | Translate keys and build localized paths                            |

## 3. Public API

### Models (`seo.models.ts`)

```ts
export interface SeoPageOptions {
  titleKey: string;
  descriptionKey: string;
  path: string;
  noIndex?: boolean;
}
```

### Service (`SeoService`)

- `updatePageMeta(options: SeoPageOptions): void` — updates title, description, robots, canonical link, and `hreflang` alternates.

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
