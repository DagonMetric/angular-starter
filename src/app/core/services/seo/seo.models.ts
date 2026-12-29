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
