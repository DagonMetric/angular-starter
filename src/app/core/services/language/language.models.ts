import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import type { Observable } from 'rxjs';

import type { SiteLanguageOption } from '@core/tokens/app-core-config.token';
import { removeQueryParamFromUrl } from '@core/utils/url-query-params';

export type TranslationParamValue = string | number | boolean;
export type TranslationParams = Record<string, TranslationParamValue>;
export type TranslationDictionary = Partial<Record<string, string>>;
export type TranslationDictionaries = Partial<Record<string, TranslationDictionary>>;

export type TranslationLoaderResult =
  TranslationDictionary | Promise<TranslationDictionary> | Observable<TranslationDictionary>;

export type TranslationLoaderFn = (language: string) => TranslationLoaderResult;

export type LanguageRoutingStrategy = 'prefix-except-default' | 'prefix-always' | 'query-param' | 'none';

export type LanguageAutoRedirectMode = 'root' | 'always' | false;

export const LANGUAGE_QUERY_PARAM = 'lang';

export const LANGUAGE_EVENT_NAME = 'change_language';

export interface LanguageConfig {
  readonly storageKey?: string;
  readonly queryParam?: string;
  readonly routingStrategy?: LanguageRoutingStrategy;
  readonly autoRedirect?: LanguageAutoRedirectMode;
  readonly cleanupQueryParam?: boolean;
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
  replaceUrl?: boolean;
}

export interface HasTranslationOptions {
  readonly language?: string;
  readonly includeFallback?: boolean;
}

export interface RegisterTranslationsOptions {
  readonly merge?: boolean;
  readonly overwrite?: boolean;
}

export interface LoadLanguageOptions {
  readonly force?: boolean;
}

export interface FormatRelativeTimeOptions extends Intl.RelativeTimeFormatOptions {
  readonly now?: Date | string | number;
}

export interface BuildLocalizedUrlOptions {
  readonly routingStrategy?: LanguageRoutingStrategy;
  readonly queryParam?: string;
}

export type SupportedLanguageCandidate = Pick<SiteLanguageOption, 'code'> & {
  readonly hreflang?: string;
  readonly intlLocale?: string;
};

export const TRANSLATION_DICTIONARIES = new InjectionToken<TranslationDictionaries>('TRANSLATION_DICTIONARIES');

export function provideTranslations(dictionaries: TranslationDictionaries): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: TRANSLATION_DICTIONARIES,
      useValue: dictionaries
    }
  ]);
}

export const TRANSLATION_LOADER = new InjectionToken<TranslationLoaderFn>('TRANSLATION_LOADER');

export function interpolateTranslation(template: string, params?: TranslationParams): string {
  if (!params || !template.includes('{{')) {
    return template;
  }

  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (match, key: string) =>
    Object.hasOwn(params, key) ? String(params[key]) : match
  );
}

function isExternalOrSchemeUrl(url: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(url.trim());
}

function resolveCanonicalSupportedCode(
  raw: string | null | undefined,
  supportedCodes: readonly string[]
): string | null {
  const normalized = raw?.trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  return supportedCodes.find((code) => code.toLowerCase() === normalized) ?? null;
}

function splitUrlParts(url: string): { pathname: string; suffix: string } {
  const trimmed = url.trim();
  if (!trimmed) {
    return { pathname: '/', suffix: '' };
  }

  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const queryOrHashIndex = withLeadingSlash.search(/[?#]/);
  const rawPathname = queryOrHashIndex === -1 ? withLeadingSlash : withLeadingSlash.slice(0, queryOrHashIndex);
  const suffix = queryOrHashIndex === -1 ? '' : withLeadingSlash.slice(queryOrHashIndex);
  const collapsed = rawPathname.replace(/\/{2,}/g, '/');
  const pathname = collapsed.length > 1 ? collapsed.replace(/\/+$/, '') || '/' : collapsed || '/';

  return { pathname, suffix };
}

export function extractLanguagePrefixFromUrl(url: string, supportedCodes: readonly string[]): string | null {
  if (isExternalOrSchemeUrl(url)) {
    return null;
  }

  const { pathname } = splitUrlParts(url);
  const firstSegment = pathname.split('/').find(Boolean);

  return resolveCanonicalSupportedCode(firstSegment, supportedCodes);
}

export function extractLanguageFromUrl(
  url: string,
  supportedCodes: readonly string[],
  defaultLanguage: string
): string {
  return extractLanguagePrefixFromUrl(url, supportedCodes) ?? defaultLanguage;
}

export function stripLanguagePrefix(url: string, supportedCodes: readonly string[]): string {
  if (isExternalOrSchemeUrl(url)) {
    return url.trim();
  }

  const { pathname, suffix } = splitUrlParts(url);
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length > 0 && resolveCanonicalSupportedCode(segments[0], supportedCodes) !== null) {
    const rest = segments.slice(1).join('/');
    return `${rest ? `/${rest}` : '/'}${suffix}`;
  }

  return `${pathname || '/'}${suffix}`;
}

export function buildLocalizedPath(
  path: string,
  language: string,
  defaultLanguage: string,
  supportedCodes: readonly string[],
  routingStrategy: LanguageRoutingStrategy = 'prefix-except-default'
): string {
  if (isExternalOrSchemeUrl(path)) {
    return path.trim();
  }

  const cleanUrl = stripLanguagePrefix(path, supportedCodes);
  const { pathname, suffix } = splitUrlParts(cleanUrl);
  const targetLang = resolveCanonicalSupportedCode(language, supportedCodes) ?? language;
  const canonicalDefault = resolveCanonicalSupportedCode(defaultLanguage, supportedCodes) ?? defaultLanguage;

  if (routingStrategy === 'none' || routingStrategy === 'query-param') {
    return `${pathname}${suffix}`;
  }

  if (routingStrategy === 'prefix-except-default' && targetLang === canonicalDefault) {
    return `${pathname}${suffix}`;
  }

  const prefixedPathname = pathname === '/' ? `/${targetLang}` : `/${targetLang}${pathname}`;
  return `${prefixedPathname}${suffix}`;
}

export function buildLocalizedUrl(
  url: string,
  language: string,
  defaultLanguage: string,
  supportedCodes: readonly string[],
  options?: BuildLocalizedUrlOptions
): string {
  if (isExternalOrSchemeUrl(url)) {
    return url.trim();
  }

  const strategy = options?.routingStrategy ?? 'prefix-except-default';
  const queryParam = options?.queryParam?.trim() || LANGUAGE_QUERY_PARAM;
  const stripped = removeQueryParamFromUrl(stripLanguagePrefix(url, supportedCodes), queryParam);

  if (strategy !== 'query-param') {
    return buildLocalizedPath(stripped, language, defaultLanguage, supportedCodes, strategy);
  }

  const targetLang = resolveCanonicalSupportedCode(language, supportedCodes) ?? language;
  const canonicalDefault = resolveCanonicalSupportedCode(defaultLanguage, supportedCodes) ?? defaultLanguage;

  if (targetLang === canonicalDefault) {
    return stripped;
  }

  const hashIndex = stripped.indexOf('#');
  const beforeHash = hashIndex === -1 ? stripped : stripped.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : stripped.slice(hashIndex);
  const separator = beforeHash.includes('?') ? '&' : '?';

  return `${beforeHash}${separator}${encodeURIComponent(queryParam)}=${encodeURIComponent(targetLang)}${hash}`;
}

export function parseAcceptLanguageHeader(header: string | null | undefined): string[] {
  if (!header?.trim()) {
    return [];
  }

  const parsed: { tag: string; q: number; index: number }[] = [];
  const parts = header.split(',');

  for (let index = 0; index < parts.length; index += 1) {
    const segments = parts[index]
      .trim()
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);

    const tag = segments[0];
    if (!tag || tag === '*') {
      continue;
    }

    let q = 1;
    for (let i = 1; i < segments.length; i += 1) {
      const param = segments[i];
      if (param.toLowerCase().startsWith('q=')) {
        const weight = Number.parseFloat(param.slice(2));
        if (!Number.isFinite(weight)) {
          q = -1;
        } else {
          q = Math.min(1, weight);
        }
        break;
      }
    }

    if (q > 0) {
      parsed.push({ tag, q, index });
    }
  }

  parsed.sort((a, b) => (b.q !== a.q ? b.q - a.q : a.index - b.index));
  return parsed.map((entry) => entry.tag);
}

function tryExtractLanguageAndScript(tag: string): string | null {
  if (typeof Intl === 'undefined' || typeof Intl.Locale === 'undefined') {
    return null;
  }

  try {
    const maximized = new Intl.Locale(tag).maximize();
    if (maximized.language && maximized.script) {
      return `${maximized.language.toLowerCase()}-${maximized.script.toLowerCase()}`;
    }
  } catch {
    // Ignore malformed BCP-47 tags
  }

  return null;
}

function hasExplicitScriptSubtag(tag: string): boolean {
  const subtags = tag.split('-');
  return subtags.slice(1).some((sub) => sub.length === 4 && /^[a-zA-Z]{4}$/.test(sub));
}

export function matchSupportedLanguage(
  candidates: readonly string[],
  supportedLanguages: readonly SupportedLanguageCandidate[]
): string | null {
  if (candidates.length === 0 || supportedLanguages.length === 0) {
    return null;
  }

  for (const rawCandidate of candidates) {
    const normalized = rawCandidate.trim().replace(/_/g, '-');
    if (!normalized) {
      continue;
    }

    const lower = normalized.toLowerCase();

    for (const option of supportedLanguages) {
      if (
        option.code.toLowerCase() === lower ||
        option.hreflang?.trim().toLowerCase() === lower ||
        option.intlLocale?.trim().replace(/_/g, '-').toLowerCase() === lower
      ) {
        return option.code;
      }
    }

    const candidateLangScript = tryExtractLanguageAndScript(normalized);
    if (candidateLangScript !== null) {
      for (const option of supportedLanguages) {
        const optionTags = [option.code, option.hreflang, option.intlLocale].filter(
          (t): t is string => typeof t === 'string' && t.trim().length > 0
        );
        if (
          optionTags.some(
            (t) =>
              hasExplicitScriptSubtag(t.replace(/_/g, '-')) &&
              tryExtractLanguageAndScript(t.replace(/_/g, '-')) === candidateLangScript
          )
        ) {
          return option.code;
        }
      }
    }

    const primarySubtag = lower.split('-')[0];
    if (primarySubtag) {
      for (const option of supportedLanguages) {
        if (option.code.toLowerCase().split('-')[0] === primarySubtag) {
          return option.code;
        }
      }
    }
  }

  return null;
}
