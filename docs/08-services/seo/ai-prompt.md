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
export interface SeoPageOptions {
  titleKey: string;
  descriptionKey: string;
  path: string;
  noIndex?: boolean;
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
   - Translate `brandName = this.languageService.translate(this.siteConfig.brand.nameKey)`.
   - Translate `pageTitle = this.languageService.translate(options.titleKey)`.
   - Translate `description = this.languageService.translate(options.descriptionKey)`.
   - Compute `fullTitle = pageTitle && pageTitle !== brandName ? `${pageTitle} | ${brandName}` : brandName`.
   - Call `this.title.setTitle(fullTitle)` and `this.meta.updateTag({ name: 'description', content: description })`.
   - If `options.noIndex`, call `this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow' })`; else call `this.meta.removeTag('name="robots"')`.
   - Call `this.updateCanonicalAndAlternates(options.path)`.
4. Private methods:
   - `updateCanonicalAndAlternates(basePath: string): void`:
     - `origin = this.siteConfig.siteUrl.replace(/\/$/, '')`
     - `activeLocalizedPath = this.languageService.localizePath(basePath)`
     - `canonicalHref = `${origin}${activeLocalizedPath === '/' ? '/' : activeLocalizedPath}``
     - Call `this.upsertLinkTag('link[rel="canonical"]', { rel: 'canonical', href: canonicalHref })`.
     - Remove all `link[rel="alternate"][data-app-hreflang="true"]` from `this.document.head`.
     - Loop `this.siteConfig.supportedLanguages`, calling `appendAlternateLink(lang.code, href)`.
     - Append `x-default` link pointing to `this.siteConfig.defaultLanguage`.
   - `upsertLinkTag(selector: string, attributes: Record<string, string>): void`:
     - Query `this.document.head.querySelector<HTMLLinkElement>(selector)`; create & append if missing; apply all attributes.
   - `appendAlternateLink(hreflang: string, href: string): void`:
     - Create `<link>` with `rel="alternate"`, `hreflang`, `href`, `data-app-hreflang="true"` and append to `this.document.head`.

### File 3: `src/app/core/services/seo/seo.service.spec.ts`

Implement all test cases specified in `docs/08-services/seo/test-spec.md`.

### Verification

Run `npm run lint`, `npm run prettier:check`, and `npm test`.
