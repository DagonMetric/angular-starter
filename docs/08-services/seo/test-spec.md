# SeoService — Unit Test Specification

- **Test File**: `src/app/core/services/seo/seo.service.spec.ts`
- **Runner**: Vitest (`npm test`) with Angular `TestBed`
- **Isolation Rule**: Never import from `@config/*`. Define local `createTestSiteConfig()` and pass mock dictionaries via `provideTranslations(...)`. Always call `TestBed.resetTestingModule()` in `afterEach`.

## Test Matrix

| #   | Scenario                                                    | Given                                                                                       | When                                                                                                                                                                                | Expected                                                         |
| --- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 1   | Localized title, description, canonical, and hreflang links | `siteUrl: 'https://example.test'`, languages `['en', 'my']`, English & Myanmar translations | Call `updatePageMeta({ titleKey: 'pages.about.title', descriptionKey: 'pages.about.description', path: '/about' })`, then switch language to `'my'` and call `updatePageMeta` again | First: title `'About                                             | Starter App'`, description `'About Starter App'`, canonical `'https://example.test/about'`, alternates `[['en', '.../about'], ['my', '.../my/about'], ['x-default', '.../about']]`. Second: title `'အကြောင်းအရာ | စတင်အက်ပ်'`, canonical `'https://example.test/my/about'` |
| 2   | `noIndex: true` robots tag                                  | English translations                                                                        | Call `updatePageMeta({ ..., path: '/404', noIndex: true })`                                                                                                                         | `meta.getTag('name="robots"')?.content` is `'noindex, nofollow'` |
