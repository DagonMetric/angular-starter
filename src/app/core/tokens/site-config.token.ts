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
export const topToolbarBrandPositionSchema = z.enum(['toolbar-left', 'beside-content-container']);
export const topToolbarSiteTitleMobileModeSchema = z.enum(['marquee', 'ellipsis', 'hide']);

export const siteLanguageOptionSchema = z.object({
  code: z
    .string()
    .min(2)
    .max(10)
    .regex(/^[a-z]{2}(-[A-Z]{2})?$/),
  nativeLabel: z.string().min(1),
  englishLabel: z.string().min(1),
  dir: z.enum(['ltr', 'rtl']).default('ltr'),
  intlLocale: z.string().min(2).max(20).optional()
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

export const siteBrandSchema = z.object({
  nameKey: z.string().min(1),
  organizationName: z.string().min(1),
  logoPath: z.string().min(1),
  logoAltKey: z.string().min(1),
  logoWidth: z.number().int().positive(),
  logoHeight: z.number().int().positive(),
  contactEmail: z.email().optional()
});

export const siteSeoDefaultsSchema = z.object({
  titleKey: z.string().min(1),
  descriptionKey: z.string().min(1),
  ogImagePath: z.string().min(1).optional()
});

export const siteLabelsSchema = z.object({
  surfaceKey: z.string().min(1).default('labels.site'),
  surfaceLongKey: z.string().min(1).default('labels.website'),
  settingsTitleKey: z.string().min(1).default('labels.siteSettings')
});

export const topToolbarConfigSchema = z.object({
  brandPosition: topToolbarBrandPositionSchema.default('beside-content-container'),
  showSiteTitle: z.boolean().default(true),
  siteTitleMobileMode: topToolbarSiteTitleMobileModeSchema.default('marquee'),
  showMainNav: z.boolean().default(true),
  mainNavItems: z.array(siteNavItemSchema).optional(),
  mainNavPosition: topToolbarNavPositionSchema.default('content-container-left'),
  showMainNavIcons: z.boolean().default(false),
  showLanguagePicker: z.boolean().default(false),
  showColorModePicker: z.boolean().default(false),
  showTextSizePicker: z.boolean().default(false),
  showMoreMenu: z.boolean().default(true)
});

export const siteLayoutConfigSchema = z.object({
  useContentContainer: z.boolean().default(true),
  topToolbar: topToolbarConfigSchema.optional()
});

export const siteConfigSchema = z
  .object({
    siteUrl: z.url(),
    storagePrefix: z.string().min(1),
    brand: siteBrandSchema,
    seo: siteSeoDefaultsSchema,
    labels: siteLabelsSchema.optional(),
    layout: siteLayoutConfigSchema.optional(),
    defaultLanguage: z.string().min(2),
    supportedLanguages: z.array(siteLanguageOptionSchema).min(1),
    defaultColorMode: colorModePreferenceSchema,
    defaultTextSize: textSizePreferenceSchema,
    mainNavLinks: z.array(siteNavItemSchema),
    footerLinks: z.array(siteFooterLinkSchema)
  })
  .refine((cfg) => cfg.supportedLanguages.some((lang) => lang.code === cfg.defaultLanguage), {
    error: 'defaultLanguage must match one of the supportedLanguages codes',
    path: ['defaultLanguage']
  })
  .refine(
    (cfg) => {
      const codes = cfg.supportedLanguages.map((lang) => lang.code);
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
export type TopToolbarBrandPosition = z.infer<typeof topToolbarBrandPositionSchema>;
export type TopToolbarSiteTitleMobileMode = z.infer<typeof topToolbarSiteTitleMobileModeSchema>;
export type TopToolbarConfig = z.infer<typeof topToolbarConfigSchema>;
export type SiteLayoutConfig = z.infer<typeof siteLayoutConfigSchema>;
export type SiteLanguageOption = z.infer<typeof siteLanguageOptionSchema>;
export type SiteNavItem = z.infer<typeof siteNavItemSchema>;
export type SiteFooterLink = z.infer<typeof siteFooterLinkSchema>;
export type SiteLabels = z.infer<typeof siteLabelsSchema>;
export type SiteConfig = z.infer<typeof siteConfigSchema>;

export const DEFAULT_TOP_TOOLBAR_CONFIG: TopToolbarConfig = {
  brandPosition: 'beside-content-container',
  showSiteTitle: true,
  siteTitleMobileMode: 'marquee',
  showMainNav: true,
  mainNavPosition: 'content-container-left',
  showMainNavIcons: false,
  showLanguagePicker: false,
  showColorModePicker: false,
  showTextSizePicker: false,
  showMoreMenu: true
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
