import {
  type EnvironmentProviders,
  InjectionToken,
  REQUEST_CONTEXT,
  inject,
  makeEnvironmentProviders
} from '@angular/core';

import { getAppCoreConfigSchema, validateAppCoreConfig } from './app-core-config.schema';

export { getAppCoreConfigSchema, validateAppCoreConfig };

export type SiteTerm = 'app' | 'website';
export type ColorModePreference = 'light' | 'dark' | 'system';
export type TextSizePreference = 'small' | 'default' | 'large';
export type TopNavLocation = 'topToolbar' | 'secondaryToolbar' | 'none';
export type TopNavMobileMode = 'scroll' | 'menu' | 'secondaryToolbar';
export type TopNavMobileBreakpoint = 'tablet' | 'desktop';
export type TopToolbarCompactLogoBreakpoint = 'none' | TopNavMobileBreakpoint;
export type TopToolbarLogoSheenCount = 0 | 1 | 2 | 3;
export type TopToolbarNavPosition = 'content-container-left' | 'content-container-right';
export type SecondaryToolbarNavPosition = 'toolbar-left' | 'content-container-left';
export type ToolbarStickyMode = boolean | 'scroll-up';
export type TopToolbarBrandPosition =
  'toolbar-left' | 'beside-content-container' | 'content-container-left' | 'cross-content-container';
export type TopToolbarTitleMobileMode = 'marquee' | 'ellipsis';
export type TextColorMode = 'default' | 'muted';
export type TopNavigationTextColorMode = TextColorMode;
export type FooterTextColorMode = TextColorMode;
export type CookieConsentPosition = 'left' | 'center' | 'right';
export type LogoColorMode = 'original' | 'monochrome';
export type FooterLogoColorMode = LogoColorMode;
export type FooterDividerLayout = 'center-ornament' | 'repeat' | 'full-width';
export type FooterDividerColorMode = 'theme' | 'original';
export type FooterLinksLayout = 'inline' | 'columns';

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

export interface SiteLanguageOption {
  code: string;
  nativeLabel: string;
  englishLabel: string;
  dir: 'ltr' | 'rtl';
  hreflang?: string;
  intlLocale?: string;
}

export interface SiteNavItem {
  id: string;
  labelKey: string;
  path: string;
  icon?: string;
  exact?: boolean;
  external?: boolean;
  rel?: string;
}

export interface SiteFooterLink {
  labelKey: string;
  path: string;
  external?: boolean;
  showExternalIcon?: boolean;
}

export interface SiteFooterLinkGroup {
  id?: string;
  titleKey?: string;
  links: SiteFooterLink[];
}

export interface SiteLogo {
  path: string;
  altKey: string;
  width: number;
  height: number;
}

export interface SiteTermLabelConfig {
  websiteNameKey: string;
  appNameKey: string;
}

export interface SitePostalAddress {
  streetAddress?: string;
  addressLocality?: string;
  addressRegion?: string;
  postalCode?: string;
  addressCountry?: string;
}

export interface TopNavigationConfig {
  showNavIn: TopNavLocation;
  showNavIcons: boolean;
  textColorMode: TopNavigationTextColorMode;
  mobileNavMode?: TopNavMobileMode;
  mobileNavBreakpoint?: TopNavMobileBreakpoint;
  navLinks: SiteNavItem[];
}

export interface TopToolbarConfig {
  brandPosition: TopToolbarBrandPosition;
  navPosition: TopToolbarNavPosition;
  sticky: ToolbarStickyMode;
  stickyOnMobile?: ToolbarStickyMode;
  useWordMarkLogo: boolean;
  useCompactLogoOnMobile: TopToolbarCompactLogoBreakpoint;
  logoColorMode: LogoColorMode;
  logoSheenOnLoad?: TopToolbarLogoSheenCount;
  navLinksSheenOnLoad?: boolean;
  showTitle: boolean;
  titleMobileMode: TopToolbarTitleMobileMode;
  showLanguagePicker: boolean;
  collapseLanguagePickerOnMobile?: boolean;
  showColorModePicker: boolean;
  collapseColorModePickerOnMobile?: boolean;
  showMoreMenu: boolean;
}

export interface SecondaryToolbarConfig {
  navPosition: SecondaryToolbarNavPosition;
  sticky: ToolbarStickyMode;
  stickyOnMobile?: ToolbarStickyMode;
}

export interface SiteFooterDivider {
  path: string;
  width: number;
  height: number;
  layout?: FooterDividerLayout;
  colorMode?: FooterDividerColorMode;
}

export interface SiteFooterConfig {
  showFooter: boolean;
  showDivider: boolean;
  divider?: SiteFooterDivider;
  showLogo: boolean;
  useWordMarkLogo: boolean;
  logoColorMode: FooterLogoColorMode;
  textColorMode?: FooterTextColorMode;
  showCopyright: boolean;
  showLanguagePicker: boolean;
  linksLayout?: FooterLinksLayout;
  links?: SiteFooterLink[];
  linkGroups?: SiteFooterLinkGroup[];
}

export interface SiteLayoutConfig {
  useContentContainer: boolean;
  logo?: SiteLogo;
  wordMarkLogo?: SiteLogo;
  topNavigation?: TopNavigationConfig;
  topToolbar?: TopToolbarConfig;
  secondaryToolbar?: SecondaryToolbarConfig;
  footer?: SiteFooterConfig;
}

export interface SiteCookieConsentConfig {
  enabled: boolean;
  showDecline: boolean;
  repromptDeclinedAfterDays?: number | null;
  learnMorePath?: string | null;
  position: CookieConsentPosition;
  useInverseColorMode: boolean;
}

export interface AppCoreConfig {
  appId?: string;
  siteUrl?: string;
  siteTerm?: SiteTerm;
  siteTermLabel?: SiteTermLabelConfig;
  storagePrefix: string;
  titleKey: string;
  shortTitleKey?: string;
  titleSeparator?: string;
  appendOrganizationNameToTitle?: boolean;
  descriptionKey: string;
  organizationNameKey: string;
  organizationType?: SiteOrganizationType;
  organizationLogoPath?: string;
  organizationSameAs?: string[];
  useDefaultOpenGraphFallback?: boolean;
  ogImagePath?: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  ogImageAltKey?: string;
  twitterSite?: string;
  contactEmail?: string;
  contactTelephone?: string;
  address?: SitePostalAddress;
  searchUrlTemplate?: string;
  allowSearchIndexing?: boolean;
  pwa?: boolean;
  layout?: SiteLayoutConfig;
  cookieConsent?: SiteCookieConsentConfig;
  defaultLanguage: string;
  supportedLanguages: SiteLanguageOption[];
  defaultColorMode: ColorModePreference;
  defaultTextSize: TextSizePreference;
}

export const SITE_TERMS: readonly SiteTerm[] = ['website', 'app'];

export const DEFAULT_SITE_TERM: SiteTerm = 'website';

export const DEFAULT_SITE_TERM_LABEL: SiteTermLabelConfig = {
  websiteNameKey: 'site.term.website',
  appNameKey: 'site.term.app'
};

export const DEFAULT_TOP_NAVIGATION_CONFIG: Required<TopNavigationConfig> = {
  showNavIn: 'topToolbar',
  showNavIcons: false,
  textColorMode: 'default',
  mobileNavMode: 'scroll',
  mobileNavBreakpoint: 'desktop',
  navLinks: []
};

export const DEFAULT_TOP_TOOLBAR_CONFIG: Omit<Required<TopToolbarConfig>, 'stickyOnMobile'> & {
  stickyOnMobile?: ToolbarStickyMode;
} = {
  brandPosition: 'cross-content-container',
  navPosition: 'content-container-left',
  sticky: true,
  useWordMarkLogo: true,
  useCompactLogoOnMobile: 'none',
  logoColorMode: 'original',
  logoSheenOnLoad: 0,
  navLinksSheenOnLoad: false,
  showTitle: true,
  titleMobileMode: 'marquee',
  showLanguagePicker: false,
  collapseLanguagePickerOnMobile: false,
  showColorModePicker: false,
  collapseColorModePickerOnMobile: false,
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
  textColorMode: 'default',
  showCopyright: true,
  showLanguagePicker: true,
  linksLayout: 'inline',
  links: [],
  linkGroups: []
};

export const APP_CORE_CONFIG = new InjectionToken<AppCoreConfig>('APP_CORE_CONFIG');

export interface ServerAppCoreConfigContext {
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

/**
 * Provides the static compile-time `AppCoreConfig` through Angular DI without bundling Zod into
 * browser production chunks. Full Zod schema validation runs in `provideServerAppCoreConfig()`
 * (SSR / prerender) and unit tests (`validateAppCoreConfig(APP_CORE_CONFIG_VALUE)`).
 */
export function provideAppCoreConfig(config: AppCoreConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: APP_CORE_CONFIG,
      useValue: config
    }
  ]);
}

/**
 * Validates `config` via Zod and overrides `APP_CORE_CONFIG` during SSR requests with runtime
 * `siteUrl` and `allowSearchIndexing` values passed via `REQUEST_CONTEXT` from `src/server.ts`.
 * Falls back cleanly to the validated build-time `config` during prerendering.
 */
export function provideServerAppCoreConfig(config: AppCoreConfig): EnvironmentProviders {
  const validatedConfig = validateAppCoreConfig(config);

  return makeEnvironmentProviders([
    {
      provide: APP_CORE_CONFIG,
      useFactory: (): AppCoreConfig => {
        const ctx = inject(REQUEST_CONTEXT, { optional: true }) as ServerAppCoreConfigContext | null;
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
