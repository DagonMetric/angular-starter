import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export type TranslationParams = Record<string, string | number>;
export type TranslationDictionary = Partial<Record<string, string>>;
export type TranslationDictionaries = Partial<Record<string, TranslationDictionary>>;

export const LANGUAGE_QUERY_PARAM = 'lang';

export const LANGUAGE_EVENT_NAME = 'change_language';

export interface LanguageConfig {
  readonly storageKey?: string;
  readonly queryParam?: string;
  readonly detectBrowserLanguage?: boolean;
  readonly trackEvent?: boolean;
  readonly eventName?: string;
}

export const LANGUAGE_CONFIG = new InjectionToken<LanguageConfig>('LANGUAGE_CONFIG');

export function provideLanguageConfig(config: LanguageConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: LANGUAGE_CONFIG,
      useValue: config
    }
  ]);
}

export interface SetLanguageOptions {
  navigate?: boolean;
  persist?: boolean;
  syncQueryParam?: boolean;
}

export const TRANSLATION_DICTIONARIES = new InjectionToken<TranslationDictionaries>('TRANSLATION_DICTIONARIES');

export function provideTranslations(dictionaries: TranslationDictionaries): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: TRANSLATION_DICTIONARIES,
      useValue: dictionaries
    }
  ]);
}

export function interpolateTranslation(template: string, params?: TranslationParams): string {
  if (!params) {
    return template;
  }

  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) =>
    Object.hasOwn(params, key) ? String(params[key]) : match
  );
}

function splitUrlParts(url: string): { pathname: string; suffix: string } {
  const normalized = url.startsWith('/') ? url : `/${url}`;
  const queryOrHashIndex = normalized.search(/[?#]/);

  if (queryOrHashIndex === -1) {
    return { pathname: normalized, suffix: '' };
  }

  return {
    pathname: normalized.slice(0, queryOrHashIndex),
    suffix: normalized.slice(queryOrHashIndex)
  };
}

export function extractLanguagePrefixFromUrl(url: string, supportedCodes: readonly string[]): string | null {
  const { pathname } = splitUrlParts(url);
  const firstSegment = pathname.split('/').find(Boolean);

  if (firstSegment && supportedCodes.includes(firstSegment)) {
    return firstSegment;
  }

  return null;
}

export function extractLanguageFromUrl(
  url: string,
  supportedCodes: readonly string[],
  defaultLanguage: string
): string {
  return extractLanguagePrefixFromUrl(url, supportedCodes) ?? defaultLanguage;
}

export function stripLanguagePrefix(url: string, supportedCodes: readonly string[]): string {
  const { pathname, suffix } = splitUrlParts(url);
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length > 0 && supportedCodes.includes(segments[0])) {
    const rest = segments.slice(1).join('/');
    return `${rest ? `/${rest}` : '/'}${suffix}`;
  }

  return `${pathname || '/'}${suffix}`;
}

export function buildLocalizedPath(
  path: string,
  language: string,
  defaultLanguage: string,
  supportedCodes: readonly string[]
): string {
  const cleanUrl = stripLanguagePrefix(path, supportedCodes);
  const { pathname, suffix } = splitUrlParts(cleanUrl);

  if (language === defaultLanguage) {
    return `${pathname}${suffix}`;
  }

  const prefixedPathname = pathname === '/' ? `/${language}` : `/${language}${pathname}`;
  return `${prefixedPathname}${suffix}`;
}
