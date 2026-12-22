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

### File 2: `src/app/core/services/seo/seo.service.ts`

1. Decorate class `SeoService` with `@Service()`.
2. Top-of-class `private readonly` injections (in order):
   - `document = inject(DOCUMENT)`
   - `title = inject(Title)`
   - `meta = inject(Meta)`
   - `siteConfig = inject(SITE_CONFIG)`
   - `languageService = inject(LanguageService)`
3. Public method `updatePageMeta(options: SeoPageOptions): void`:
   - Translate `brandName`, `pageTitle`, and `description` via `this.languageService.translate(...)`.
   - Compute `fullTitle`, `origin` (`siteUrl.replace(/\/+$/, '')`), `canonicalHref`, `ogImageUrl` (from `options.ogImagePath ?? siteConfig.ogImagePath`), and `ogLocale` (`(activeLang.intlLocale ?? activeLang.code).replace('-', '_')`).
   - Compute `isNoIndex = this.siteConfig.allowSearchIndexing === false || Boolean(options.noIndex)`.
   - Update `<title>`, `meta[name="description"]`, and `meta[name="robots"]` (`noindex, nofollow` when `isNoIndex`, else remove).
   - Update Open Graph (`og:site_name`, `og:type`, `og:title`, `og:description`, `og:url`, `og:locale`, optional `og:image`) and Twitter Card (`twitter:card`, `twitter:title`, `twitter:description`, optional `twitter:image`) meta tags.
   - Update `<link rel="canonical">` and (when `options.includeHreflang ?? !isNoIndex` is true) `<link rel="alternate" data-app-hreflang="true">` links for every `supportedLanguages` entry plus `x-default`.
   - Upsert `<script id="app-seo-json-ld" type="application/ld+json">` (`SEO_JSON_LD_SCRIPT_ID`) with Schema.org `@graph: [Organization, WebPage]` (including optional `contactPoint`, `datePublished`, `dateModified`), or remove it when `options.includeJsonLd === false`.

### File 3: `src/app/core/services/seo/seo.service.spec.ts`

Implement all 5 test cases specified in `docs/02-services/seo/test-spec.md`.

### Verification

Run `npm run verify:docs-sync`, `npm run lint`, `npm run prettier:check`, and `npm test`.
