export const SEO_JSON_LD_SCRIPT_ID = 'app-seo-json-ld';

export type JsonLdNode = Record<string, unknown>;

export type SeoWebPageSchemaType =
  | 'WebPage'
  | 'AboutPage'
  | 'CheckoutPage'
  | 'CollectionPage'
  | 'ContactPage'
  | 'FAQPage'
  | 'ItemPage'
  | 'ProfilePage'
  | 'QAPage'
  | 'SearchResultsPage'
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

export interface SeoPageOptions {
  titleKey: string;
  descriptionKey: string;
  path: string;
  noIndex?: boolean;
  includeHreflang?: boolean;
  openGraph?: SeoOpenGraphOptions | false;
  jsonLd?: SeoJsonLdOptions | false;
}
