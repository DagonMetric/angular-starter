import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import { z } from 'zod';

export const colorModePreferenceSchema = z.enum(['light', 'dark', 'system']);
export const textSizePreferenceSchema = z.enum(['small', 'default', 'large']);
export const topNavLocationSchema = z.enum(['topToolbar', 'secondaryToolbar', 'none']);
export const topToolbarNavPositionSchema = z.enum(['content-container-left', 'content-container-right']);
export const secondaryToolbarNavPositionSchema = z.enum(['toolbar-left', 'content-container-left']);
export const topToolbarBrandPositionSchema = z.enum([
  'toolbar-left',
  'beside-content-container',
  'content-container-left',
  'cross-content-container'
]);
export const topToolbarTitleMobileModeSchema = z.enum(['marquee', 'ellipsis']);
export const topNavigationTextColorModeSchema = z.enum(['default', 'muted']);
export const cookieConsentPositionSchema = z.enum(['left', 'center', 'right']);
export const footerLinksPositionSchema = z.enum(['left', 'right']);
export const logoColorModeSchema = z.enum(['original', 'monochrome']);
export const footerLogoColorModeSchema = logoColorModeSchema;
export const socialLinkPlatformSchema = z.enum([
  'github',
  'x',
  'facebook',
  'youtube',
  'linkedin',
  'instagram',
  'telegram',
  'discord',
  'tiktok',
  'website',
  'email',
  'phone'
]);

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

export const siteOrganizationTypeSchema: z.ZodType<SiteOrganizationType> = z
  .string()
  .trim()
  .regex(/^[A-Z][A-Za-z0-9]*$/, 'organizationType must be a valid Schema.org PascalCase type name');

export const siteLanguageOptionSchema = z.object({
  code: z
    .string()
    .min(2)
    .max(15)
    .regex(/^[a-z]{2,3}(?:-(?:[A-Z][a-z]{3}|[A-Z]{2}|\d{3}|[a-z0-9]{2,8}))*$/),
  nativeLabel: z.string().min(1),
  englishLabel: z.string().min(1),
  dir: z.enum(['ltr', 'rtl']).default('ltr'),
  hreflang: z
    .string()
    .trim()
    .min(2)
    .max(20)
    .regex(/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/)
    .optional(),
  intlLocale: z.string().trim().min(2).max(35).optional()
});

const safeUrlPathSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (val) => (val.startsWith('/') && !val.startsWith('//') && !val.startsWith('/\\')) || /^https?:\/\//i.test(val),
    {
      error: 'path must be an app-relative path starting with "/" or an http(s) URL'
    }
  );

export const siteNavItemSchema = z.object({
  id: z.string().min(1),
  labelKey: z.string().min(1),
  path: safeUrlPathSchema,
  icon: z.string().min(1).optional(),
  exact: z.boolean().optional(),
  external: z.boolean().optional(),
  rel: z.string().trim().min(1).optional()
});

const safeSocialUrlSchema = z
  .string()
  .trim()
  .min(1)
  .refine((val) => /^(?:https?:\/\/|mailto:|tel:)/i.test(val), {
    error: 'url must start with http://, https://, mailto:, or tel:'
  });

export const siteFooterLinkSchema = z.object({
  labelKey: z.string().min(1),
  path: safeUrlPathSchema,
  external: z.boolean().optional()
});

export const siteFooterSocialLinkSchema = z.object({
  platform: socialLinkPlatformSchema,
  url: safeSocialUrlSchema,
  labelKey: z.string().trim().min(1).optional(),
  label: z.string().trim().min(1).optional()
});

export const siteLogoSchema = z.object({
  path: safeUrlPathSchema,
  altKey: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive()
});

export const sitePostalAddressSchema = z.object({
  streetAddress: z.string().trim().min(1).optional(),
  addressLocality: z.string().trim().min(1).optional(),
  addressRegion: z.string().trim().min(1).optional(),
  postalCode: z.string().trim().min(1).optional(),
  addressCountry: z.string().trim().min(1).optional()
});

export const topNavigationConfigSchema = z.object({
  showNavIn: topNavLocationSchema.default('topToolbar'),
  showNavIcons: z.boolean().default(false),
  textColorMode: topNavigationTextColorModeSchema.default('default'),
  navLinks: z.array(siteNavItemSchema).default([])
});

export const topToolbarConfigSchema = z.object({
  brandPosition: topToolbarBrandPositionSchema.default('cross-content-container'),
  navPosition: topToolbarNavPositionSchema.default('content-container-left'),
  sticky: z.boolean().default(true),
  useWordMarkLogo: z.boolean().default(true),
  useCompactLogoOnMobile: z.boolean().default(false),
  logoColorMode: logoColorModeSchema.default('original'),
  titleMobileMode: topToolbarTitleMobileModeSchema.default('marquee'),
  showLanguagePicker: z.boolean().default(false),
  showColorModePicker: z.boolean().default(false),
  showTextSizePicker: z.boolean().default(false),
  showMoreMenu: z.boolean().default(true)
});

export const secondaryToolbarConfigSchema = z.object({
  navPosition: secondaryToolbarNavPositionSchema.default('content-container-left'),
  sticky: z.boolean().default(true)
});

export const siteFooterConfigSchema = z.object({
  showFooter: z.boolean().default(true),
  showLogo: z.boolean().default(false),
  useWordMarkLogo: z.boolean().default(true),
  logoColorMode: footerLogoColorModeSchema.default('original'),
  showCopyright: z.boolean().default(true),
  showLanguagePicker: z.boolean().default(true),
  linksPosition: footerLinksPositionSchema.default('right'),
  links: z.array(siteFooterLinkSchema).default([]),
  socialLinks: z.array(siteFooterSocialLinkSchema).default([])
});

export const siteLayoutConfigSchema = z.object({
  useContentContainer: z.boolean().default(true),
  logo: siteLogoSchema.optional(),
  wordMarkLogo: siteLogoSchema.optional(),
  topNavigation: topNavigationConfigSchema.optional(),
  topToolbar: topToolbarConfigSchema.optional(),
  secondaryToolbar: secondaryToolbarConfigSchema.optional(),
  footer: siteFooterConfigSchema.optional()
});

export const siteCookieConsentConfigSchema = z.object({
  enabled: z.boolean().default(false),
  showDecline: z.boolean().default(true),
  learnMorePath: z.string().min(1).nullable().optional(),
  position: cookieConsentPositionSchema.default('right'),
  useInverseColorMode: z.boolean().default(true)
});

export const siteConfigSchema = z
  .object({
    appId: z.string().trim().min(1).optional(),
    siteUrl: z.url(),
    storagePrefix: z.string().min(1),
    titleKey: z.string().min(1),
    shortTitleKey: z.string().min(1).optional(),
    titleSeparator: z.string().trim().min(1).optional(),
    descriptionKey: z.string().min(1),
    organizationNameKey: z.string().min(1),
    organizationType: siteOrganizationTypeSchema.optional(),
    organizationLogoPath: z.string().min(1).optional(),
    organizationSameAs: z.array(z.url()).optional(),
    useDefaultOpenGraphFallback: z.boolean().optional(),
    ogImagePath: z.string().min(1).optional(),
    ogImageWidth: z.number().int().positive().optional(),
    ogImageHeight: z.number().int().positive().optional(),
    ogImageAltKey: z.string().min(1).optional(),
    twitterSite: z
      .string()
      .trim()
      .regex(/^@[A-Za-z0-9_]{1,15}$/)
      .optional(),
    contactEmail: z.email().optional(),
    contactTelephone: z.string().trim().min(1).optional(),
    address: sitePostalAddressSchema.optional(),
    searchUrlTemplate: z.string().trim().includes('{search_term_string}').optional(),
    allowSearchIndexing: z.boolean().optional(),
    pwa: z.boolean().optional(),
    layout: siteLayoutConfigSchema.optional(),
    cookieConsent: siteCookieConsentConfigSchema.optional(),
    defaultLanguage: z.string().min(2),
    supportedLanguages: z.array(siteLanguageOptionSchema).min(1),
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

export type ColorModePreference = z.infer<typeof colorModePreferenceSchema>;
export type TextSizePreference = z.infer<typeof textSizePreferenceSchema>;
export type TopNavLocation = z.infer<typeof topNavLocationSchema>;
export type TopToolbarNavPosition = z.infer<typeof topToolbarNavPositionSchema>;
export type SecondaryToolbarNavPosition = z.infer<typeof secondaryToolbarNavPositionSchema>;
export type TopToolbarBrandPosition = z.infer<typeof topToolbarBrandPositionSchema>;
export type TopToolbarTitleMobileMode = z.infer<typeof topToolbarTitleMobileModeSchema>;
export type TopNavigationTextColorMode = z.infer<typeof topNavigationTextColorModeSchema>;
export type TopNavigationConfig = z.infer<typeof topNavigationConfigSchema>;
export type TopToolbarConfig = z.infer<typeof topToolbarConfigSchema>;
export type SecondaryToolbarConfig = z.infer<typeof secondaryToolbarConfigSchema>;
export type SiteFooterConfig = z.infer<typeof siteFooterConfigSchema>;
export type FooterLinksPosition = z.infer<typeof footerLinksPositionSchema>;
export type LogoColorMode = z.infer<typeof logoColorModeSchema>;
export type FooterLogoColorMode = LogoColorMode;
export type SocialLinkPlatform = z.infer<typeof socialLinkPlatformSchema>;
export type SiteLayoutConfig = z.infer<typeof siteLayoutConfigSchema>;
export type CookieConsentPosition = z.infer<typeof cookieConsentPositionSchema>;
export type SiteCookieConsentConfig = z.infer<typeof siteCookieConsentConfigSchema>;
export type SiteLogo = z.infer<typeof siteLogoSchema>;
export type SitePostalAddress = z.infer<typeof sitePostalAddressSchema>;
export type SiteLanguageOption = z.infer<typeof siteLanguageOptionSchema>;
export type SiteNavItem = z.infer<typeof siteNavItemSchema>;
export type SiteFooterLink = z.infer<typeof siteFooterLinkSchema>;
export type SiteFooterSocialLink = z.infer<typeof siteFooterSocialLinkSchema>;
export type SiteConfig = z.infer<typeof siteConfigSchema>;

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
  titleMobileMode: 'marquee',
  showLanguagePicker: false,
  showColorModePicker: false,
  showTextSizePicker: false,
  showMoreMenu: true
};

export const DEFAULT_SECONDARY_TOOLBAR_CONFIG: SecondaryToolbarConfig = {
  navPosition: 'content-container-left',
  sticky: true
};

export const DEFAULT_FOOTER_CONFIG: SiteFooterConfig = {
  showFooter: true,
  showLogo: false,
  useWordMarkLogo: true,
  logoColorMode: 'original',
  showCopyright: true,
  showLanguagePicker: true,
  linksPosition: 'right',
  links: [],
  socialLinks: []
};

export const SITE_CONFIG = new InjectionToken<SiteConfig>('SITE_CONFIG');

export function validateSiteConfig(config: SiteConfig): SiteConfig {
  return siteConfigSchema.parse(config);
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
