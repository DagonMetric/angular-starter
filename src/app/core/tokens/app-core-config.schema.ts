import {
  type ZodType,
  array,
  boolean,
  config,
  email,
  literal,
  number,
  object,
  string,
  union,
  url,
  enum as zEnum
} from 'zod';

import type { AppCoreConfig, SiteOrganizationType } from './app-core-config.token';

let cachedAppCoreConfigSchema: ZodType<AppCoreConfig> | null = null;

/**
 * Lazily builds and caches the Zod v4 `AppCoreConfig` validation schema on first use with
 * `config({ jitless: true })` so strict CSP never triggers `new Function()` and browser
 * production bundles that only read `APP_CORE_CONFIG` can tree-shake `zod` out completely.
 */
export function getAppCoreConfigSchema(): ZodType<AppCoreConfig> {
  if (cachedAppCoreConfigSchema) {
    return cachedAppCoreConfigSchema;
  }

  // Disable Zod v4 JIT (`new Function`) so strict CSP without `'unsafe-eval'` never emits securitypolicyviolation events.
  config({ jitless: true });

  const siteTermSchema = zEnum(['app', 'website']);
  const colorModePreferenceSchema = zEnum(['light', 'dark', 'system']);
  const textSizePreferenceSchema = zEnum(['small', 'default', 'large']);
  const topNavLocationSchema = zEnum(['topToolbar', 'secondaryToolbar', 'none']);
  const topNavMobileModeSchema = zEnum(['scroll', 'menu', 'secondaryToolbar']);
  const topNavMobileBreakpointSchema = zEnum(['tablet', 'desktop']);
  const topToolbarCompactLogoBreakpointSchema = zEnum(['none', 'tablet', 'desktop']);
  const topToolbarLogoSheenCountSchema = union([literal(0), literal(1), literal(2), literal(3)]);
  const topToolbarNavPositionSchema = zEnum(['content-container-left', 'content-container-right']);
  const secondaryToolbarNavPositionSchema = zEnum(['toolbar-left', 'content-container-left']);
  const toolbarStickyModeSchema = union([boolean(), literal('scroll-up')]);
  const topToolbarBrandPositionSchema = zEnum([
    'toolbar-left',
    'beside-content-container',
    'content-container-left',
    'cross-content-container'
  ]);
  const topToolbarTitleMobileModeSchema = zEnum(['marquee', 'ellipsis']);
  const textColorModeSchema = zEnum(['default', 'muted']);
  const cookieConsentPositionSchema = zEnum(['left', 'center', 'right']);
  const logoColorModeSchema = zEnum(['original', 'monochrome']);
  const footerDividerLayoutSchema = zEnum(['center-ornament', 'repeat', 'full-width']);
  const footerDividerColorModeSchema = zEnum(['theme', 'original']);
  const footerLinksLayoutSchema = zEnum(['inline', 'columns']);

  const siteOrganizationTypeSchema: ZodType<SiteOrganizationType> = string()
    .trim()
    .regex(/^[A-Z][A-Za-z0-9]*$/, 'organizationType must be a valid Schema.org PascalCase type name');

  const siteLanguageOptionSchema = object({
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
        error:
          'path must be an app-relative path starting with "/", a query string starting with "?", or an http(s) URL'
      }
    );

  const siteNavItemSchema = object({
    id: string().min(1),
    labelKey: string().min(1),
    path: safeLinkPathSchema,
    icon: string().min(1).optional(),
    exact: boolean().optional(),
    external: boolean().optional(),
    rel: string().trim().min(1).optional()
  });

  const siteFooterLinkSchema = object({
    labelKey: string().min(1),
    path: safeLinkPathSchema,
    external: boolean().optional(),
    showExternalIcon: boolean().optional()
  });

  const siteFooterLinkGroupSchema = object({
    id: string().trim().min(1).optional(),
    titleKey: string().trim().min(1).optional(),
    links: array(siteFooterLinkSchema).default([])
  });

  const siteLogoSchema = object({
    path: safeUrlPathSchema,
    altKey: string().min(1),
    width: number().int().positive(),
    height: number().int().positive()
  });

  const siteTermLabelSchema = object({
    websiteNameKey: string().min(1),
    appNameKey: string().min(1)
  });

  const sitePostalAddressSchema = object({
    streetAddress: string().trim().min(1).optional(),
    addressLocality: string().trim().min(1).optional(),
    addressRegion: string().trim().min(1).optional(),
    postalCode: string().trim().min(1).optional(),
    addressCountry: string().trim().min(1).optional()
  });

  const topNavigationConfigSchema = object({
    showNavIn: topNavLocationSchema.default('topToolbar'),
    showNavIcons: boolean().default(false),
    textColorMode: textColorModeSchema.default('default'),
    mobileNavMode: topNavMobileModeSchema.default('scroll'),
    mobileNavBreakpoint: topNavMobileBreakpointSchema.default('desktop'),
    navLinks: array(siteNavItemSchema).default([])
  });

  const topToolbarConfigSchema = object({
    brandPosition: topToolbarBrandPositionSchema.default('cross-content-container'),
    navPosition: topToolbarNavPositionSchema.default('content-container-left'),
    sticky: toolbarStickyModeSchema.default(true),
    stickyOnMobile: toolbarStickyModeSchema.optional(),
    useWordMarkLogo: boolean().default(true),
    useCompactLogoOnMobile: topToolbarCompactLogoBreakpointSchema.default('none'),
    logoColorMode: logoColorModeSchema.default('original'),
    logoSheenOnLoad: topToolbarLogoSheenCountSchema.default(0),
    navLinksSheenOnLoad: boolean().default(false),
    showTitle: boolean().default(true),
    titleMobileMode: topToolbarTitleMobileModeSchema.default('marquee'),
    showLanguagePicker: boolean().default(false),
    collapseLanguagePickerOnMobile: boolean().default(false),
    showColorModePicker: boolean().default(false),
    collapseColorModePickerOnMobile: boolean().default(false),
    showMoreMenu: boolean().default(true)
  });

  const secondaryToolbarConfigSchema = object({
    navPosition: secondaryToolbarNavPositionSchema.default('content-container-left'),
    sticky: toolbarStickyModeSchema.default(true),
    stickyOnMobile: toolbarStickyModeSchema.optional()
  });

  const siteFooterDividerSchema = object({
    path: safeUrlPathSchema,
    width: number().int().positive(),
    height: number().int().positive(),
    layout: footerDividerLayoutSchema.default('center-ornament'),
    colorMode: footerDividerColorModeSchema.default('theme')
  });

  const siteFooterConfigSchema = object({
    showFooter: boolean().default(true),
    showDivider: boolean().default(true),
    divider: siteFooterDividerSchema.optional(),
    showLogo: boolean().default(false),
    useWordMarkLogo: boolean().default(true),
    logoColorMode: logoColorModeSchema.default('original'),
    textColorMode: textColorModeSchema.default('default'),
    showCopyright: boolean().default(true),
    showLanguagePicker: boolean().default(true),
    linksLayout: footerLinksLayoutSchema.default('inline'),
    links: array(siteFooterLinkSchema).default([]),
    linkGroups: array(siteFooterLinkGroupSchema).default([])
  });

  const siteLayoutConfigSchema = object({
    useContentContainer: boolean().default(true),
    logo: siteLogoSchema.optional(),
    wordMarkLogo: siteLogoSchema.optional(),
    topNavigation: topNavigationConfigSchema.optional(),
    topToolbar: topToolbarConfigSchema.optional(),
    secondaryToolbar: secondaryToolbarConfigSchema.optional(),
    footer: siteFooterConfigSchema.optional()
  });

  const siteCookieConsentConfigSchema = object({
    enabled: boolean().default(false),
    showDecline: boolean().default(true),
    repromptDeclinedAfterDays: number().int().positive().nullable().optional(),
    learnMorePath: string().min(1).nullable().optional(),
    position: cookieConsentPositionSchema.default('right'),
    useInverseColorMode: boolean().default(true)
  });

  cachedAppCoreConfigSchema = object({
    appId: string().trim().min(1).optional(),
    siteUrl: url().optional(),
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

  return cachedAppCoreConfigSchema;
}

export function validateAppCoreConfig(appCoreConfig: AppCoreConfig): AppCoreConfig {
  return getAppCoreConfigSchema().parse(appCoreConfig);
}
