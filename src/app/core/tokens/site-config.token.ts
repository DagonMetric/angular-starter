import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import { z } from 'zod';

export const colorModePreferenceSchema = z.enum(['light', 'dark', 'system']);
export const textSizePreferenceSchema = z.enum(['small', 'default', 'large']);
export const topToolbarNavPositionSchema = z.enum([
  'toolbar-left',
  'content-container-left',
  'center',
  'content-container-right',
  'toolbar-right'
]);
export const topToolbarItemPositionSchema = z.enum(['toolbar-left', 'beside-content-container', 'none']);
export const topToolbarTitlePositionSchema = z.enum([
  'toolbar-left',
  'beside-content-container',
  'content-container-left',
  'none'
]);
export const topToolbarTitleMobileModeSchema = z.enum(['marquee', 'ellipsis', 'hide']);
export const cookieConsentPositionSchema = z.enum(['left', 'center', 'right']);
export const footerLinksPositionSchema = z.enum(['left', 'right']);
export const footerLogoColorModeSchema = z.enum(['original', 'monochrome']);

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
  intlLocale: z.string().trim().min(2).max(20).optional()
});

export const siteNavItemSchema = z.object({
  id: z.string().min(1),
  labelKey: z.string().min(1),
  path: z.string().min(1),
  icon: z.string().min(1).optional(),
  exact: z.boolean().optional(),
  external: z.boolean().optional()
});

export const siteFooterLinkSchema = z.object({
  labelKey: z.string().min(1),
  path: z.string().min(1),
  external: z.boolean().optional()
});

export const siteLogoSchema = z.object({
  path: z.string().min(1),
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

export const topToolbarConfigSchema = z.object({
  useWordMarkLogo: z.boolean().default(false),
  logoPosition: topToolbarItemPositionSchema.default('beside-content-container'),
  titlePosition: topToolbarTitlePositionSchema.default('beside-content-container'),
  titleMobileMode: topToolbarTitleMobileModeSchema.default('marquee'),
  showMainNav: z.boolean().default(true),
  mainNavItems: z.array(siteNavItemSchema).optional(),
  mainNavPosition: topToolbarNavPositionSchema.default('content-container-left'),
  showMainNavIcons: z.boolean().default(false),
  showLanguagePicker: z.boolean().default(false),
  showColorModePicker: z.boolean().default(false),
  showTextSizePicker: z.boolean().default(false),
  showMoreMenu: z.boolean().default(true)
});

export const siteFooterConfigSchema = z.object({
  showFooter: z.boolean().default(true),
  showLogo: z.boolean().default(false),
  useWordMarkLogo: z.boolean().default(false),
  logoColorMode: footerLogoColorModeSchema.default('original'),
  showCopyright: z.boolean().default(true),
  showCookieSettingsLink: z.boolean().default(false),
  showAppVersion: z.boolean().default(false),
  linksPosition: footerLinksPositionSchema.default('right'),
  links: z.array(siteFooterLinkSchema).default([])
});

export const siteLayoutConfigSchema = z.object({
  useContentContainer: z.boolean().default(true),
  logo: siteLogoSchema.optional(),
  wordMarkLogo: siteLogoSchema.optional(),
  topToolbar: topToolbarConfigSchema.optional(),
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
    siteUrl: z.url(),
    storagePrefix: z.string().min(1),
    titleKey: z.string().min(1),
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
    layout: siteLayoutConfigSchema.optional(),
    cookieConsent: siteCookieConsentConfigSchema.optional(),
    defaultLanguage: z.string().min(2),
    supportedLanguages: z.array(siteLanguageOptionSchema).min(1),
    defaultColorMode: colorModePreferenceSchema,
    defaultTextSize: textSizePreferenceSchema,
    mainNavLinks: z.array(siteNavItemSchema)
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
export type TopToolbarNavPosition = z.infer<typeof topToolbarNavPositionSchema>;
export type TopToolbarItemPosition = z.infer<typeof topToolbarItemPositionSchema>;
export type TopToolbarTitlePosition = z.infer<typeof topToolbarTitlePositionSchema>;
export type TopToolbarTitleMobileMode = z.infer<typeof topToolbarTitleMobileModeSchema>;
export type TopToolbarConfig = z.infer<typeof topToolbarConfigSchema>;
export type SiteFooterConfig = z.infer<typeof siteFooterConfigSchema>;
export type FooterLinksPosition = z.infer<typeof footerLinksPositionSchema>;
export type FooterLogoColorMode = z.infer<typeof footerLogoColorModeSchema>;
export type SiteLayoutConfig = z.infer<typeof siteLayoutConfigSchema>;
export type CookieConsentPosition = z.infer<typeof cookieConsentPositionSchema>;
export type SiteCookieConsentConfig = z.infer<typeof siteCookieConsentConfigSchema>;
export type SiteLogo = z.infer<typeof siteLogoSchema>;
export type SitePostalAddress = z.infer<typeof sitePostalAddressSchema>;
export type SiteLanguageOption = z.infer<typeof siteLanguageOptionSchema>;
export type SiteNavItem = z.infer<typeof siteNavItemSchema>;
export type SiteFooterLink = z.infer<typeof siteFooterLinkSchema>;
export type SiteConfig = z.infer<typeof siteConfigSchema>;

export const DEFAULT_TOP_TOOLBAR_CONFIG: TopToolbarConfig = {
  useWordMarkLogo: false,
  logoPosition: 'beside-content-container',
  titlePosition: 'beside-content-container',
  titleMobileMode: 'marquee',
  showMainNav: true,
  mainNavPosition: 'content-container-left',
  showMainNavIcons: false,
  showLanguagePicker: false,
  showColorModePicker: false,
  showTextSizePicker: false,
  showMoreMenu: true
};

export const DEFAULT_FOOTER_CONFIG: SiteFooterConfig = {
  showFooter: true,
  showLogo: false,
  useWordMarkLogo: false,
  logoColorMode: 'original',
  showCopyright: true,
  showCookieSettingsLink: false,
  showAppVersion: false,
  linksPosition: 'right',
  links: []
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
