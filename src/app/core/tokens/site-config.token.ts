import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import { z } from 'zod';

export const masterLayoutTypeSchema = z.enum(['topbar-1', 'nav-rail']);
export const colorModePreferenceSchema = z.enum(['light', 'dark', 'system']);
export const textSizePreferenceSchema = z.enum(['small', 'default', 'large']);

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

export const siteConfigSchema = z
  .object({
    siteUrl: z.url(),
    storagePrefix: z.string().min(1),
    layout: masterLayoutTypeSchema,
    brand: siteBrandSchema,
    seo: siteSeoDefaultsSchema,
    labels: siteLabelsSchema.optional(),
    defaultLanguage: z.string().min(2),
    supportedLanguages: z.array(siteLanguageOptionSchema).min(1),
    defaultColorMode: colorModePreferenceSchema,
    defaultTextSize: textSizePreferenceSchema,
    navigation: z.array(siteNavItemSchema),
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

export type MasterLayoutType = z.infer<typeof masterLayoutTypeSchema>;
export type ColorModePreference = z.infer<typeof colorModePreferenceSchema>;
export type TextSizePreference = z.infer<typeof textSizePreferenceSchema>;
export type SiteLanguageOption = z.infer<typeof siteLanguageOptionSchema>;
export type SiteNavItem = z.infer<typeof siteNavItemSchema>;
export type SiteFooterLink = z.infer<typeof siteFooterLinkSchema>;
export type SiteLabels = z.infer<typeof siteLabelsSchema>;
export type SiteConfig = z.infer<typeof siteConfigSchema>;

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
