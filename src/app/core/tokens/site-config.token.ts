import {
  type EnvironmentProviders,
  InjectionToken,
  REQUEST_CONTEXT,
  inject,
  makeEnvironmentProviders
} from '@angular/core';
import {
  type ZodType,
  array,
  boolean,
  config,
  email,
  number,
  object,
  string,
  url,
  enum as zEnum,
  type infer as zInfer
} from 'zod';

// Disable Zod v4 JIT (`new Function`) so strict CSP without `'unsafe-eval'` never emits securitypolicyviolation events.
// Direct named imports (instead of the `z` namespace object) let esbuild tree-shake Zod's 64 unused locale packs (~360 kB).
config({ jitless: true });

export const siteTermSchema = zEnum(['app', 'website']);
export const colorModePreferenceSchema = zEnum(['light', 'dark', 'system']);
export const textSizePreferenceSchema = zEnum(['small', 'default', 'large']);
export const topNavLocationSchema = zEnum(['topToolbar', 'secondaryToolbar', 'none']);
export const topToolbarNavPositionSchema = zEnum(['content-container-left', 'content-container-right']);
export const secondaryToolbarNavPositionSchema = zEnum(['toolbar-left', 'content-container-left']);
export const topToolbarBrandPositionSchema = zEnum([
  'toolbar-left',
  'beside-content-container',
  'content-container-left',
  'cross-content-container'
]);
export const topToolbarTitleMobileModeSchema = zEnum(['marquee', 'ellipsis']);
export const topNavigationTextColorModeSchema = zEnum(['default', 'muted']);
export const cookieConsentPositionSchema = zEnum(['left', 'center', 'right']);
export const logoColorModeSchema = zEnum(['original', 'monochrome']);
export const footerLogoColorModeSchema = logoColorModeSchema;

export type SiteOrganizationType =
  | 'Organization'
  | 'Person'
  | 'Corporation'
  | 'EducationalOrganization'
  | 'EmploymentAgency'
  | 'GovernmentOrganization'
  | 'LocalBusiness'
  | 'MedicalOrganization'
  | 'NGO'
  | 'OnlineBusiness'
  | 'ProfessionalService'
  | (string & {});

export const siteOrganizationTypeSchema: ZodType<SiteOrganizationType> = string()
  .trim()
  .regex(/^[A-Z][A-Za-z0-9]*$/, 'organizationType must be a valid Schema.org PascalCase type name');

export const siteLanguageOptionSchema = object({
  code: string()
    .min(2)
    .max(15)
    .regex(/^[a-z]{2,3}(?:-(?:[A-Z][a-z]{3}|[A-Z]{2}|\d{3}|[a-z0-9]{2,8}))*$/),
  nativeLabel: string().min(1),
  englishLabel: string().min(1),
  dir: zEnum(['ltr', 'rtl']).default('ltr'),
  hreflang: string()
    .trim()
    .min(2)
    .max(20)
    .regex(/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/)
    .optional(),
  intlLocale: string().trim().min(2).max(35).optional()
});

const safeUrlPathSchema = string()
  .trim()
  .min(1)
  .refine(
    (val) => (val.startsWith('/') && !val.startsWith('//') && !val.startsWith('/\\')) || /^https?:\/\//i.test(val),
    {
      error: 'path must be an app-relative path starting with "/" or an http(s) URL'
    }
  );

const safeLinkPathSchema = string()
  .trim()
  .min(1)
  .refine(
    (val) =>
      (val.startsWith('/') && !val.startsWith('//') && !val.startsWith('/\\')) ||
      (val.startsWith('?') && val.length > 1) ||
      /^https?:\/\//i.test(val),
    {
      error: 'path must be an app-relative path starting with "/", a query string starting with "?", or an http(s) URL'
    }
  );

export const siteNavItemSchema = object({
  id: string().min(1),
  labelKey: string().min(1),
  path: safeLinkPathSchema,
  icon: string().min(1).optional(),
  exact: boolean().optional(),
  external: boolean().optional(),
  rel: string().trim().min(1).optional()
});

export const siteFooterLinkSchema = object({
  labelKey: string().min(1),
  path: safeLinkPathSchema,
  external: boolean().optional()
});

export const siteLogoSchema = object({
  path: safeUrlPathSchema,
  altKey: string().min(1),
  width: number().int().positive(),
  height: number().int().positive()
});

export const siteTermLabelSchema = object({
  websiteNameKey: string().min(1),
  appNameKey: string().min(1)
});

export const sitePostalAddressSchema = object({
  streetAddress: string().trim().min(1).optional(),
  addressLocality: string().trim().min(1).optional(),
  addressRegion: string().trim().min(1).optional(),
  postalCode: string().trim().min(1).optional(),
  addressCountry: string().trim().min(1).optional()
});

export const topNavigationConfigSchema = object({
  showNavIn: topNavLocationSchema.default('topToolbar'),
  showNavIcons: boolean().default(false),
  textColorMode: topNavigationTextColorModeSchema.default('default'),
  navLinks: array(siteNavItemSchema).default([])
});

export const topToolbarConfigSchema = object({
  brandPosition: topToolbarBrandPositionSchema.default('cross-content-container'),
  navPosition: topToolbarNavPositionSchema.default('content-container-left'),
  sticky: boolean().default(true),
  useWordMarkLogo: boolean().default(true),
  useCompactLogoOnMobile: boolean().default(false),
  logoColorMode: logoColorModeSchema.default('original'),
  showTitle: boolean().default(true),
  titleMobileMode: topToolbarTitleMobileModeSchema.default('marquee'),
  showLanguagePicker: boolean().default(false),
  showColorModePicker: boolean().default(false),
  showMoreMenu: boolean().default(true)
});

export const secondaryToolbarConfigSchema = object({
  navPosition: secondaryToolbarNavPositionSchema.default('content-container-left'),
  sticky: boolean().default(true)
});

export const siteFooterConfigSchema = object({
  showFooter: boolean().default(true),
  showDivider: boolean().default(true),
  showLogo: boolean().default(false),
  useWordMarkLogo: boolean().default(true),
  logoColorMode: footerLogoColorModeSchema.default('original'),
  showCopyright: boolean().default(true),
  showLanguagePicker: boolean().default(true),
  links: array(siteFooterLinkSchema).default([])
});

export const siteLayoutConfigSchema = object({
  useContentContainer: boolean().default(true),
  logo: siteLogoSchema.optional(),
  wordMarkLogo: siteLogoSchema.optional(),
  topNavigation: topNavigationConfigSchema.optional(),
  topToolbar: topToolbarConfigSchema.optional(),
  secondaryToolbar: secondaryToolbarConfigSchema.optional(),
  footer: siteFooterConfigSchema.optional()
});

export const siteCookieConsentConfigSchema = object({
  enabled: boolean().default(false),
  showDecline: boolean().default(true),
  learnMorePath: string().min(1).nullable().optional(),
  position: cookieConsentPositionSchema.default('right'),
  useInverseColorMode: boolean().default(true)
});

export const siteConfigSchema = object({
  appId: string().trim().min(1).optional(),
  siteUrl: url(),
  siteTerm: siteTermSchema.optional(),
  siteTermLabel: siteTermLabelSchema.optional(),
  storagePrefix: string().min(1),
  titleKey: string().min(1),
  shortTitleKey: string().min(1).optional(),
  titleSeparator: string().trim().min(1).optional(),
  appendOrganizationNameToTitle: boolean().optional(),
  descriptionKey: string().min(1),
  organizationNameKey: string().min(1),
  organizationType: siteOrganizationTypeSchema.optional(),
  organizationLogoPath: string().min(1).optional(),
  organizationSameAs: array(url()).optional(),
  useDefaultOpenGraphFallback: boolean().optional(),
  ogImagePath: string().min(1).optional(),
  ogImageWidth: number().int().positive().optional(),
  ogImageHeight: number().int().positive().optional(),
  ogImageAltKey: string().min(1).optional(),
  twitterSite: string()
    .trim()
    .regex(/^@[A-Za-z0-9_]{1,15}$/)
    .optional(),
  contactEmail: email().optional(),
  contactTelephone: string().trim().min(1).optional(),
  address: sitePostalAddressSchema.optional(),
  searchUrlTemplate: string().trim().includes('{search_term_string}').optional(),
  allowSearchIndexing: boolean().optional(),
  pwa: boolean().optional(),
  layout: siteLayoutConfigSchema.optional(),
  cookieConsent: siteCookieConsentConfigSchema.optional(),
  defaultLanguage: string().min(2),
  supportedLanguages: array(siteLanguageOptionSchema).min(1),
  defaultColorMode: colorModePreferenceSchema,
  defaultTextSize: textSizePreferenceSchema
})
  .refine((cfg) => cfg.supportedLanguages.some((lang) => lang.code === cfg.defaultLanguage), {
    error: 'defaultLanguage must match one of the supportedLanguages codes',
    path: ['defaultLanguage']
  })
  .refine(
    (cfg) => {
      const codes = cfg.supportedLanguages.map((lang) => lang.code.toLowerCase());
      return new Set(codes).size === codes.length;
    },
    {
      error: 'supportedLanguages codes must be unique',
      path: ['supportedLanguages']
    }
  );

export type SiteTerm = zInfer<typeof siteTermSchema>;
export type SiteTermLabelConfig = zInfer<typeof siteTermLabelSchema>;
export type ColorModePreference = zInfer<typeof colorModePreferenceSchema>;
export type TextSizePreference = zInfer<typeof textSizePreferenceSchema>;
export type TopNavLocation = zInfer<typeof topNavLocationSchema>;
export type TopToolbarNavPosition = zInfer<typeof topToolbarNavPositionSchema>;
export type SecondaryToolbarNavPosition = zInfer<typeof secondaryToolbarNavPositionSchema>;
export type TopToolbarBrandPosition = zInfer<typeof topToolbarBrandPositionSchema>;
export type TopToolbarTitleMobileMode = zInfer<typeof topToolbarTitleMobileModeSchema>;
export type TopNavigationTextColorMode = zInfer<typeof topNavigationTextColorModeSchema>;
export type TopNavigationConfig = zInfer<typeof topNavigationConfigSchema>;
export type TopToolbarConfig = zInfer<typeof topToolbarConfigSchema>;
export type SecondaryToolbarConfig = zInfer<typeof secondaryToolbarConfigSchema>;
export type SiteFooterConfig = zInfer<typeof siteFooterConfigSchema>;
export type LogoColorMode = zInfer<typeof logoColorModeSchema>;
export type FooterLogoColorMode = LogoColorMode;
export type SiteLayoutConfig = zInfer<typeof siteLayoutConfigSchema>;
export type CookieConsentPosition = zInfer<typeof cookieConsentPositionSchema>;
export type SiteCookieConsentConfig = zInfer<typeof siteCookieConsentConfigSchema>;
export type SiteLogo = zInfer<typeof siteLogoSchema>;
export type SitePostalAddress = zInfer<typeof sitePostalAddressSchema>;
export type SiteLanguageOption = zInfer<typeof siteLanguageOptionSchema>;
export type SiteNavItem = zInfer<typeof siteNavItemSchema>;
export type SiteFooterLink = zInfer<typeof siteFooterLinkSchema>;
export type SiteConfig = zInfer<typeof siteConfigSchema>;

export const SITE_TERMS: readonly SiteTerm[] = ['website', 'app'];

export const DEFAULT_SITE_TERM: SiteTerm = 'website';

export const DEFAULT_SITE_TERM_LABEL: SiteTermLabelConfig = {
  websiteNameKey: 'site.term.website',
  appNameKey: 'site.term.app'
};

export const DEFAULT_TOP_NAVIGATION_CONFIG: TopNavigationConfig = {
  showNavIn: 'topToolbar',
  showNavIcons: false,
  textColorMode: 'default',
  navLinks: []
};

export const DEFAULT_TOP_TOOLBAR_CONFIG: TopToolbarConfig = {
  brandPosition: 'cross-content-container',
  navPosition: 'content-container-left',
  sticky: true,
  useWordMarkLogo: true,
  useCompactLogoOnMobile: false,
  logoColorMode: 'original',
  showTitle: true,
  titleMobileMode: 'marquee',
  showLanguagePicker: false,
  showColorModePicker: false,
  showMoreMenu: true
};

export const DEFAULT_SECONDARY_TOOLBAR_CONFIG: SecondaryToolbarConfig = {
  navPosition: 'content-container-left',
  sticky: true
};

export const DEFAULT_FOOTER_CONFIG: SiteFooterConfig = {
  showFooter: true,
  showDivider: true,
  showLogo: false,
  useWordMarkLogo: true,
  logoColorMode: 'original',
  showCopyright: true,
  showLanguagePicker: true,
  links: []
};

export const SITE_CONFIG = new InjectionToken<SiteConfig>('SITE_CONFIG');

export function validateSiteConfig(config: SiteConfig): SiteConfig {
  return siteConfigSchema.parse(config);
}

export interface ServerSiteConfigContext {
  readonly siteUrl?: string;
  readonly allowSearchIndexing?: boolean;
}

function normalizeServerSiteUrl(rawUrl: unknown): string | undefined {
  if (typeof rawUrl !== 'string') {
    return undefined;
  }

  const normalized = rawUrl.trim().replace(/\/+$/, '');
  if (!normalized) {
    return undefined;
  }

  try {
    const parsed = new URL(normalized);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? normalized : undefined;
  } catch {
    return undefined;
  }
}

export function provideSiteConfig(config: SiteConfig): EnvironmentProviders {
  const validatedConfig = validateSiteConfig(config);

  return makeEnvironmentProviders([
    {
      provide: SITE_CONFIG,
      useValue: validatedConfig
    }
  ]);
}

/**
 * Overrides `SITE_CONFIG` during SSR requests with runtime `siteUrl` and
 * `allowSearchIndexing` values passed via `REQUEST_CONTEXT` from `src/server.ts`.
 * Falls back cleanly to the validated build-time `config` during prerendering.
 */
export function provideServerSiteConfig(config: SiteConfig): EnvironmentProviders {
  const validatedConfig = validateSiteConfig(config);

  return makeEnvironmentProviders([
    {
      provide: SITE_CONFIG,
      useFactory: (): SiteConfig => {
        const ctx = inject(REQUEST_CONTEXT, { optional: true }) as ServerSiteConfigContext | null;
        if (!ctx || typeof ctx !== 'object') {
          return validatedConfig;
        }

        const runtimeSiteUrl = normalizeServerSiteUrl(ctx.siteUrl);
        const runtimeAllowSearchIndexing =
          typeof ctx.allowSearchIndexing === 'boolean' ? ctx.allowSearchIndexing : undefined;

        if (runtimeSiteUrl === undefined && runtimeAllowSearchIndexing === undefined) {
          return validatedConfig;
        }

        return {
          ...validatedConfig,
          ...(runtimeSiteUrl !== undefined ? { siteUrl: runtimeSiteUrl } : {}),
          ...(runtimeAllowSearchIndexing !== undefined ? { allowSearchIndexing: runtimeAllowSearchIndexing } : {})
        };
      }
    }
  ]);
}
