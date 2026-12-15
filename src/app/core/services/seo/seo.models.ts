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
