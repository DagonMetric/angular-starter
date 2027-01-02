import { type Direction, Directionality } from '@angular/cdk/bidi';
import { PlatformLocation, isPlatformBrowser } from '@angular/common';
import {
  DOCUMENT,
  DestroyRef,
  type EnvironmentProviders,
  PLATFORM_ID,
  REQUEST,
  Service,
  computed,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom, isObservable } from 'rxjs';

import { LoggerService } from '@core/services/logger/logger.service';
import { NAVIGATOR } from '@core/tokens/browser-tokens';
import { PREFERENCE_STORAGE } from '@core/tokens/preference-storage.token';
import {
  APP_CORE_CONFIG,
  DEFAULT_SITE_TERM,
  DEFAULT_SITE_TERM_LABEL,
  type SiteLanguageOption,
  type SiteTerm
} from '@core/tokens/app-core-config.token';
import {
  readQueryParamFromLocation,
  readQueryParamFromUrl,
  removeQueryParamFromUrl
} from '@core/utils/url-query-params';

import {
  type FormatRelativeTimeOptions,
  type HasTranslationOptions,
  LANGUAGE_CONFIG,
  LANGUAGE_EVENT_NAME,
  LANGUAGE_QUERY_PARAM,
  type LanguageAutoRedirectMode,
  type LanguageRoutingStrategy,
  type LoadLanguageOptions,
  type RegisterTranslationsOptions,
  type SetLanguageOptions,
  TRANSLATION_DICTIONARIES,
  TRANSLATION_LOADER,
  type TranslationDictionaries,
  type TranslationDictionary,
  type TranslationLoaderFn,
  type TranslationParams,
  buildLocalizedPath,
  buildLocalizedUrl,
  extractLanguageFromUrl,
  extractLanguagePrefixFromUrl,
  interpolateTranslation,
  matchSupportedLanguage,
  parseAcceptLanguageHeader
} from './language.models';
import {
  extractNumberingSystem,
  formatMyanmarDate,
  isMyanmarLocale,
  localizeDigitsForLocale
} from './locale-format.utils';

export type { SetLanguageOptions } from './language.models';

const MAX_INTL_CACHE_SIZE = 64;

const RELATIVE_TIME_UNITS: readonly { unit: Intl.RelativeTimeFormatUnit; seconds: number }[] = [
  { unit: 'year', seconds: 31536000 },
  { unit: 'month', seconds: 2592000 },
  { unit: 'week', seconds: 604800 },
  { unit: 'day', seconds: 86400 },
  { unit: 'hour', seconds: 3600 },
  { unit: 'minute', seconds: 60 },
  { unit: 'second', seconds: 1 }
];

export interface ProvideTranslationLoaderOptions {
  readonly preloadInitialLanguage?: boolean;
}

export function provideTranslationLoader(
  loader: TranslationLoaderFn,
  options?: ProvideTranslationLoaderOptions
): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: TRANSLATION_LOADER,
      useValue: loader
    },
    ...(options?.preloadInitialLanguage !== false
      ? [provideAppInitializer(() => inject(LanguageService).ensureInitialized())]
      : [])
  ]);
}

function serializeIntlOptions(options: object | undefined): string {
  if (!options) {
    return '';
  }

  const entries = Object.entries(options as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));

  return entries.map(([k, v]) => `${k}:${String(v)}`).join('|');
}

function setBoundedCache<T>(cache: Map<string, T>, key: string, value: T): T {
  if (cache.size >= MAX_INTL_CACHE_SIZE && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, value);
  return value;
}

@Service()
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly storage = inject(PREFERENCE_STORAGE);
  private readonly navigatorRef = inject(NAVIGATOR);
  private readonly appCoreConfig = inject(APP_CORE_CONFIG);
  private readonly logger = inject(LoggerService);
  private readonly directionality = inject(Directionality, { optional: true });
  private readonly request = inject(REQUEST, { optional: true });
  private readonly router = inject(Router, { optional: true });
  private readonly config = inject(LANGUAGE_CONFIG, { optional: true });
  private readonly platformLocation = inject(PlatformLocation, { optional: true });
  private readonly initialDictionaries = inject(TRANSLATION_DICTIONARIES, { optional: true });
  private readonly translationLoader = inject(TRANSLATION_LOADER, { optional: true });

  readonly storageKey = this.config?.storageKey?.trim() || `${this.appCoreConfig.storagePrefix}language`;
  readonly queryParam = this.config?.queryParam?.trim() || LANGUAGE_QUERY_PARAM;
  readonly eventName = this.config?.eventName?.trim() || LANGUAGE_EVENT_NAME;
  readonly routingStrategy: LanguageRoutingStrategy = this.config?.routingStrategy ?? 'prefix-except-default';
  readonly isMultiLanguage = this.appCoreConfig.supportedLanguages.length > 1;
  readonly supportedLanguages: readonly SiteLanguageOption[] = this.appCoreConfig.supportedLanguages;
  readonly defaultSiteTerm: SiteTerm = this.appCoreConfig.siteTerm ?? DEFAULT_SITE_TERM;

  private readonly autoRedirect: LanguageAutoRedirectMode = this.config?.autoRedirect ?? false;
  private readonly cleanupQueryParam = this.config?.cleanupQueryParam === true;
  private readonly trackEvent = this.config?.trackEvent === true;
  private readonly detectBrowserLanguage = this.config?.detectBrowserLanguage === true;

  private readonly supportedCodes = this.appCoreConfig.supportedLanguages.map((lang) => lang.code);
  private readonly canonicalCodeByLower = new Map<string, string>(
    this.appCoreConfig.supportedLanguages.map((lang) => [lang.code.toLowerCase(), lang.code])
  );
  private readonly languageOptionByCode = new Map<string, SiteLanguageOption>(
    this.appCoreConfig.supportedLanguages.map((lang) => [lang.code, lang])
  );
  private readonly defaultLanguageOption =
    this.languageOptionByCode.get(this.appCoreConfig.defaultLanguage) ?? this.appCoreConfig.supportedLanguages[0];
  private readonly defaultIntlLocale =
    this.defaultLanguageOption.intlLocale?.trim() ||
    this.defaultLanguageOption.hreflang?.trim() ||
    this.defaultLanguageOption.code;

  private readonly dictionariesSignal = signal<TranslationDictionaries>(this.cloneInitialDictionaries());
  private readonly loadedLanguageSet = new Set<string>(this.resolveInitiallyLoadedLanguages());
  private readonly loadedLanguagesSignal = signal<readonly string[]>(Array.from(this.loadedLanguageSet));
  private readonly pendingLoadCountSignal = signal<number>(0);
  private readonly inFlightLoads = new Map<string, Promise<boolean>>();
  private readonly dateTimeFormatCache = new Map<string, Intl.DateTimeFormat>();
  private readonly numberFormatCache = new Map<string, Intl.NumberFormat>();
  private readonly relativeTimeFormatCache = new Map<string, Intl.RelativeTimeFormat>();
  private readonly listFormatCache = new Map<string, Intl.ListFormat>();
  private readonly pluralRulesCache = new Map<string, Intl.PluralRules>();

  private switchRequestId = 0;
  private initialAutoRedirectHandled = false;

  private readonly languageSignal = signal<string>(this.detectInitialLanguage());
  private readonly siteTermSignal = signal<SiteTerm>(this.defaultSiteTerm);

  readonly language = this.languageSignal.asReadonly();
  readonly siteTerm = this.siteTermSignal.asReadonly();

  readonly activeLanguageOption = computed<SiteLanguageOption>(
    () => this.languageOptionByCode.get(this.languageSignal()) ?? this.defaultLanguageOption
  );

  readonly direction = computed<Direction>(() => this.activeLanguageOption().dir);

  readonly isRtl = computed<boolean>(() => this.direction() === 'rtl');

  readonly hreflang = computed<string>(() => {
    const active = this.activeLanguageOption();
    return active.hreflang?.trim() || active.code;
  });

  readonly intlLocale = computed<string>(() => {
    const active = this.activeLanguageOption();
    return active.intlLocale?.trim() || active.hreflang?.trim() || active.code;
  });

  readonly isLoading = computed<boolean>(() => this.pendingLoadCountSignal() > 0);

  readonly loadedLanguages = this.loadedLanguagesSignal.asReadonly();

  readonly siteTermLabel = computed<string>(() => {
    const term = this.siteTermSignal();
    const labelConfig = this.appCoreConfig.siteTermLabel ?? DEFAULT_SITE_TERM_LABEL;
    const key = term === 'app' ? labelConfig.appNameKey : labelConfig.websiteNameKey;
    const dictionaries = this.dictionariesSignal();
    const activeLang = this.languageSignal();

    return dictionaries[activeLang]?.[key] ?? dictionaries[this.appCoreConfig.defaultLanguage]?.[key] ?? term;
  });

  constructor() {
    const initialLang = this.languageSignal();
    this.applyToDocument(initialLang);

    if (this.translationLoader && !this.loadedLanguageSet.has(initialLang)) {
      void this.loadLanguage(initialLang);
    }

    if (this.readQueryParamLanguage() !== null) {
      this.persistLanguage(initialLang);
      if (this.router?.navigated) {
        this.cleanupQueryParamIfNeeded(this.router.url);
      }
    } else if (this.router?.navigated) {
      this.handleInitialAutoRedirect(this.router.url);
    }

    this.syncWithRouter();
  }

  setLanguage(code: string, options?: SetLanguageOptions): void {
    const canonical = this.resolveSupportedLanguage(code);
    if (canonical === null) {
      return;
    }

    const requestId = ++this.switchRequestId;
    if (this.translationLoader && !this.loadedLanguageSet.has(canonical)) {
      void this.loadLanguage(canonical).then(() => {
        if (requestId === this.switchRequestId) {
          this.applyLanguageSelection(canonical, options);
        }
      });
      return;
    }

    this.applyLanguageSelection(canonical, options);
  }

  cycleLanguage(options?: SetLanguageOptions): void {
    if (this.supportedCodes.length <= 1) {
      return;
    }

    const currentIndex = this.supportedCodes.indexOf(this.languageSignal());
    const nextCode = this.supportedCodes[(currentIndex + 1) % this.supportedCodes.length];
    this.setLanguage(nextCode, options);
  }

  setSiteTerm(term: SiteTerm): void {
    this.siteTermSignal.set(term);
  }

  resetSiteTerm(): void {
    this.siteTermSignal.set(this.defaultSiteTerm);
  }

  resolvePreferredLanguage(): string {
    const fromStorage = this.readStoredLanguage();
    if (fromStorage !== null) {
      return fromStorage;
    }

    if (this.detectBrowserLanguage) {
      const fromEnvironment = this.detectFromBrowserOrRequest();
      if (fromEnvironment !== null) {
        return fromEnvironment;
      }
    }

    return this.appCoreConfig.defaultLanguage;
  }

  localizePath(path: string, language?: string): string {
    const targetLang = this.resolveSupportedLanguage(language ?? null) ?? language ?? this.languageSignal();
    return buildLocalizedPath(
      path,
      targetLang,
      this.appCoreConfig.defaultLanguage,
      this.supportedCodes,
      this.routingStrategy
    );
  }

  localizeUrl(url: string, language?: string): string {
    const targetLang = this.resolveSupportedLanguage(language ?? null) ?? language ?? this.languageSignal();
    return buildLocalizedUrl(url, targetLang, this.appCoreConfig.defaultLanguage, this.supportedCodes, {
      routingStrategy: this.routingStrategy,
      queryParam: this.queryParam
    });
  }

  hasTranslation(key: string, options?: HasTranslationOptions): boolean {
    const dictionaries = this.dictionariesSignal();
    const targetLang =
      (options?.language ? this.resolveSupportedLanguage(options.language) : null) ??
      options?.language ??
      this.languageSignal();

    const activeDict = dictionaries[targetLang];
    if (activeDict && Object.hasOwn(activeDict, key) && activeDict[key] !== undefined) {
      return true;
    }

    if (options?.includeFallback === false || targetLang === this.appCoreConfig.defaultLanguage) {
      return false;
    }

    const fallbackDict = dictionaries[this.appCoreConfig.defaultLanguage];
    return Boolean(fallbackDict && Object.hasOwn(fallbackDict, key) && fallbackDict[key] !== undefined);
  }

  translate(key: string, params?: TranslationParams, fallback?: string): string {
    const dictionaries = this.dictionariesSignal();
    const activeLang = this.languageSignal();
    const activeDict = dictionaries[activeLang];
    const fallbackDict = dictionaries[this.appCoreConfig.defaultLanguage];
    const rawValue = activeDict?.[key] ?? fallbackDict?.[key] ?? fallback ?? key;

    return interpolateTranslation(rawValue, this.withDefaultParams(rawValue, params));
  }

  translatePlural(baseKey: string, count: number, params?: TranslationParams): string {
    const dictionaries = this.dictionariesSignal();
    const activeLang = this.languageSignal();
    const activeTemplate = this.lookupPluralTemplate(dictionaries[activeLang], baseKey, count, this.intlLocale());
    const fallbackTemplate =
      activeTemplate === undefined && activeLang !== this.appCoreConfig.defaultLanguage
        ? this.lookupPluralTemplate(
            dictionaries[this.appCoreConfig.defaultLanguage],
            baseKey,
            count,
            this.defaultIntlLocale
          )
        : undefined;

    const template = activeTemplate ?? fallbackTemplate ?? baseKey;
    const mergedParams: TranslationParams = {
      count,
      formattedCount: this.formatNumber(count),
      ...params
    };

    return interpolateTranslation(template, this.withDefaultParams(template, mergedParams));
  }

  registerTranslations(
    language: string,
    dictionary: TranslationDictionary,
    options?: RegisterTranslationsOptions
  ): void {
    const targetLang = this.resolveSupportedLanguage(language) ?? language.trim();
    if (!targetLang) {
      return;
    }

    const merge = options?.merge !== false;
    const overwrite = options?.overwrite !== false;

    this.dictionariesSignal.update((current) => {
      const existing = current[targetLang];
      let nextDict: TranslationDictionary;

      if (!merge || !existing) {
        nextDict = { ...dictionary };
      } else if (overwrite) {
        nextDict = { ...existing, ...dictionary };
      } else {
        nextDict = { ...dictionary, ...existing };
      }

      return {
        ...current,
        [targetLang]: nextDict
      };
    });

    if (!this.translationLoader) {
      this.markLanguageLoaded(targetLang);
    }
  }

  loadLanguage(code: string, options?: LoadLanguageOptions): Promise<boolean> {
    const canonical = this.resolveSupportedLanguage(code);
    if (canonical === null) {
      return Promise.resolve(false);
    }

    if (!options?.force && this.loadedLanguageSet.has(canonical)) {
      return Promise.resolve(true);
    }

    if (!this.translationLoader) {
      return Promise.resolve(this.loadedLanguageSet.has(canonical));
    }

    const existingLoad = this.inFlightLoads.get(canonical);
    if (existingLoad && !options?.force) {
      return existingLoad;
    }

    this.pendingLoadCountSignal.update((count) => count + 1);
    const loader = this.translationLoader;

    const loadPromise = (async (): Promise<boolean> => {
      try {
        const result = loader(canonical);
        const dictionary = isObservable(result) ? await firstValueFrom(result) : await result;
        this.registerTranslations(canonical, dictionary, { merge: true, overwrite: true });
        this.markLanguageLoaded(canonical);
        return true;
      } catch (error: unknown) {
        this.logger.warn(`Failed to load translations for language "${canonical}"`, {
          language: canonical,
          error: error instanceof Error ? error.message : String(error)
        });
        return false;
      } finally {
        this.inFlightLoads.delete(canonical);
        this.pendingLoadCountSignal.update((count) => Math.max(0, count - 1));
      }
    })();

    this.inFlightLoads.set(canonical, loadPromise);
    return loadPromise;
  }

  async ensureInitialized(): Promise<void> {
    const active = this.languageSignal();
    if (this.translationLoader && !this.loadedLanguageSet.has(active)) {
      await this.loadLanguage(active);
    }
  }

  localizeDigits(value: string, language?: string): string {
    return localizeDigitsForLocale(value, this.resolveIntlLocale(language));
  }

  formatDate(value: Date | string | number, options?: Intl.DateTimeFormatOptions, language?: string): string {
    const isIsoDateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
    const parsed = value instanceof Date ? value : new Date(isIsoDateOnly ? `${value}T00:00:00Z` : value);
    if (Number.isNaN(parsed.getTime())) {
      return String(value);
    }

    const formatOptions: Intl.DateTimeFormatOptions = options
      ? isIsoDateOnly && !options.timeZone
        ? { ...options, timeZone: 'UTC' }
        : options
      : {
          dateStyle: 'long',
          ...(isIsoDateOnly ? { timeZone: 'UTC' } : {})
        };

    const intlLocale = this.resolveIntlLocale(language);
    if (isMyanmarLocale(intlLocale)) {
      return formatMyanmarDate(parsed, formatOptions, intlLocale);
    }

    const formatted = this.getDateTimeFormatter(intlLocale, formatOptions).format(parsed);
    return localizeDigitsForLocale(formatted, intlLocale, formatOptions.numberingSystem);
  }

  formatNumber(value: number, options?: Intl.NumberFormatOptions, language?: string): string {
    const intlLocale = this.resolveIntlLocale(language);
    const formatted = this.getNumberFormatter(intlLocale, options).format(value);
    return localizeDigitsForLocale(formatted, intlLocale, options?.numberingSystem);
  }

  formatCurrency(
    value: number,
    currency: string,
    options?: Omit<Intl.NumberFormatOptions, 'style' | 'currency'>,
    language?: string
  ): string {
    const intlLocale = this.resolveIntlLocale(language);
    const normalizedCurrency = currency.trim().toUpperCase();
    const formatted = this.getNumberFormatter(intlLocale, {
      ...options,
      style: 'currency',
      currency: normalizedCurrency
    }).format(value);
    return localizeDigitsForLocale(formatted, intlLocale, options?.numberingSystem);
  }

  formatRelativeTime(value: Date | string | number, options?: FormatRelativeTimeOptions, language?: string): string {
    const targetDate = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(targetDate.getTime())) {
      return String(value);
    }

    const rawNow = options?.now;
    const nowDate = rawNow === undefined ? new Date() : rawNow instanceof Date ? rawNow : new Date(rawNow);
    if (Number.isNaN(nowDate.getTime())) {
      return String(value);
    }

    const diffSeconds = (targetDate.getTime() - nowDate.getTime()) / 1000;
    const absSeconds = Math.abs(diffSeconds);

    let chosenUnit: Intl.RelativeTimeFormatUnit = 'second';
    let unitValue = Math.round(diffSeconds);

    for (const entry of RELATIVE_TIME_UNITS) {
      if (absSeconds >= entry.seconds || entry.unit === 'second') {
        chosenUnit = entry.unit;
        unitValue = Math.round(diffSeconds / entry.seconds);
        break;
      }
    }

    const rtfOptions: Intl.RelativeTimeFormatOptions = {
      numeric: options?.numeric ?? 'auto',
      ...(options?.style ? { style: options.style } : {}),
      ...(options?.localeMatcher ? { localeMatcher: options.localeMatcher } : {})
    };

    return this.getRelativeTimeFormatter(this.resolveIntlLocale(language), rtfOptions).format(
      Object.is(unitValue, -0) ? 0 : unitValue,
      chosenUnit
    );
  }

  formatList(items: readonly string[], options?: Intl.ListFormatOptions, language?: string): string {
    if (items.length === 0) {
      return '';
    }

    return this.getListFormatter(this.resolveIntlLocale(language), options).format(items);
  }

  private withDefaultParams(template: string, params?: TranslationParams): TranslationParams | undefined {
    if (!template.includes('{{') || (params && Object.hasOwn(params, 'siteTerm'))) {
      return params;
    }

    if (!/\{\{\s*siteTerm\s*\}\}/.test(template)) {
      return params;
    }

    return {
      ...params,
      siteTerm: this.siteTermLabel()
    };
  }

  private resolveIntlLocale(language?: string): string {
    if (!language) {
      return this.intlLocale();
    }

    const canonical = this.resolveSupportedLanguage(language);
    if (canonical !== null) {
      const option = this.languageOptionByCode.get(canonical);
      if (option) {
        return option.intlLocale?.trim() || option.hreflang?.trim() || option.code;
      }
    }

    return language.trim() || this.intlLocale();
  }

  private cloneInitialDictionaries(): TranslationDictionaries {
    const raw = this.initialDictionaries;
    if (!raw) {
      return {};
    }

    const cloned: TranslationDictionaries = {};
    for (const [lang, dict] of Object.entries(raw)) {
      if (dict) {
        const canonical = this.canonicalCodeByLower.get(lang.toLowerCase()) ?? lang;
        cloned[canonical] = { ...dict };
      }
    }
    return cloned;
  }

  private resolveInitiallyLoadedLanguages(): string[] {
    const raw = this.initialDictionaries;
    if (!raw) {
      return [];
    }

    const loaded: string[] = [];
    for (const [lang, dict] of Object.entries(raw)) {
      if (dict) {
        const canonical = this.canonicalCodeByLower.get(lang.toLowerCase()) ?? lang;
        loaded.push(canonical);
      }
    }
    return loaded;
  }

  private markLanguageLoaded(code: string): void {
    if (!this.loadedLanguageSet.has(code)) {
      this.loadedLanguageSet.add(code);
      this.loadedLanguagesSignal.set(Array.from(this.loadedLanguageSet));
    }
  }

  private lookupPluralTemplate(
    dict: TranslationDictionary | undefined,
    baseKey: string,
    count: number,
    locale: string
  ): string | undefined {
    if (!dict) {
      return undefined;
    }

    if (count === 0) {
      const zeroKey = `${baseKey}.zero`;
      if (Object.hasOwn(dict, zeroKey) && dict[zeroKey] !== undefined) {
        return dict[zeroKey];
      }
    }

    const category = this.getPluralRules(locale).select(count);
    const categoryKey = `${baseKey}.${category}`;
    if (Object.hasOwn(dict, categoryKey) && dict[categoryKey] !== undefined) {
      return dict[categoryKey];
    }

    const otherKey = `${baseKey}.other`;
    if (Object.hasOwn(dict, otherKey) && dict[otherKey] !== undefined) {
      return dict[otherKey];
    }

    if (Object.hasOwn(dict, baseKey) && dict[baseKey] !== undefined) {
      return dict[baseKey];
    }

    return undefined;
  }

  private resolveLocaleChain(locale: string): string[] {
    if (locale === this.defaultIntlLocale) {
      return [locale];
    }

    const numberingSystem = extractNumberingSystem(locale);
    const fallbackLocale =
      numberingSystem && !extractNumberingSystem(this.defaultIntlLocale)
        ? `${this.defaultIntlLocale}-u-nu-${numberingSystem}`
        : this.defaultIntlLocale;

    return [locale, fallbackLocale];
  }

  private getDateTimeFormatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    const numberingSystem = options.numberingSystem ?? extractNumberingSystem(locale);
    const resolvedOptions: Intl.DateTimeFormatOptions = numberingSystem ? { ...options, numberingSystem } : options;
    const key = `${locale}|${serializeIntlOptions(resolvedOptions)}`;
    const cached = this.dateTimeFormatCache.get(key);
    if (cached) {
      return cached;
    }

    let formatter: Intl.DateTimeFormat;
    try {
      formatter = new Intl.DateTimeFormat(this.resolveLocaleChain(locale), resolvedOptions);
    } catch {
      formatter = new Intl.DateTimeFormat(undefined, resolvedOptions);
    }

    return setBoundedCache(this.dateTimeFormatCache, key, formatter);
  }

  private getNumberFormatter(locale: string, options?: Intl.NumberFormatOptions): Intl.NumberFormat {
    const numberingSystem = options?.numberingSystem ?? extractNumberingSystem(locale);
    const resolvedOptions: Intl.NumberFormatOptions | undefined = numberingSystem
      ? { ...options, numberingSystem }
      : options;
    const key = `${locale}|${serializeIntlOptions(resolvedOptions)}`;
    const cached = this.numberFormatCache.get(key);
    if (cached) {
      return cached;
    }

    let formatter: Intl.NumberFormat;
    try {
      formatter = new Intl.NumberFormat(this.resolveLocaleChain(locale), resolvedOptions);
    } catch {
      formatter = new Intl.NumberFormat(undefined, resolvedOptions);
    }

    return setBoundedCache(this.numberFormatCache, key, formatter);
  }

  private getRelativeTimeFormatter(locale: string, options: Intl.RelativeTimeFormatOptions): Intl.RelativeTimeFormat {
    const key = `${locale}|${serializeIntlOptions(options)}`;
    const cached = this.relativeTimeFormatCache.get(key);
    if (cached) {
      return cached;
    }

    let formatter: Intl.RelativeTimeFormat;
    try {
      formatter = new Intl.RelativeTimeFormat(this.resolveLocaleChain(locale), options);
    } catch {
      formatter = new Intl.RelativeTimeFormat(undefined, options);
    }

    return setBoundedCache(this.relativeTimeFormatCache, key, formatter);
  }

  private getListFormatter(locale: string, options?: Intl.ListFormatOptions): Intl.ListFormat {
    const key = `${locale}|${serializeIntlOptions(options)}`;
    const cached = this.listFormatCache.get(key);
    if (cached) {
      return cached;
    }

    let formatter: Intl.ListFormat;
    try {
      formatter = new Intl.ListFormat(this.resolveLocaleChain(locale), options);
    } catch {
      formatter = new Intl.ListFormat(undefined, options);
    }

    return setBoundedCache(this.listFormatCache, key, formatter);
  }

  private getPluralRules(locale: string): Intl.PluralRules {
    const cached = this.pluralRulesCache.get(locale);
    if (cached) {
      return cached;
    }

    let rules: Intl.PluralRules;
    try {
      rules = new Intl.PluralRules(this.resolveLocaleChain(locale));
    } catch {
      rules = new Intl.PluralRules();
    }

    return setBoundedCache(this.pluralRulesCache, locale, rules);
  }

  private applyLanguageSelection(code: string, options?: SetLanguageOptions): void {
    const changed = this.languageSignal() !== code;
    this.languageSignal.set(code);
    this.applyToDocument(code);

    if (options?.persist !== false) {
      this.persistLanguage(code);
    }

    if (changed && this.trackEvent) {
      this.logger.trackEvent({
        name: this.eventName,
        params: { language: code }
      });
    }

    if (!this.router) {
      return;
    }

    if (options?.syncQueryParam === true) {
      const cleanedUrl = removeQueryParamFromUrl(this.router.url, this.queryParam);
      const urlTree = this.router.parseUrl(cleanedUrl);
      urlTree.queryParams[this.queryParam] = code;
      void this.router.navigateByUrl(urlTree, { replaceUrl: true, scroll: 'manual', focusReset: 'manual' });
      return;
    }

    if (options?.navigate === false || this.routingStrategy === 'none') {
      return;
    }

    if (this.routingStrategy === 'query-param') {
      const targetUrl = this.localizeUrl(this.router.url, code);
      if (targetUrl !== this.router.url) {
        void this.router.navigateByUrl(targetUrl, {
          replaceUrl: options?.replaceUrl ?? true,
          scroll: 'manual',
          focusReset: 'manual'
        });
      }
      return;
    }

    const urlWithoutLangParam = removeQueryParamFromUrl(this.router.url, this.queryParam);
    const targetUrl = this.localizePath(urlWithoutLangParam, code);
    if (targetUrl !== this.router.url) {
      void this.router.navigateByUrl(
        targetUrl,
        options?.replaceUrl === true
          ? { replaceUrl: true, scroll: 'manual', focusReset: 'manual' }
          : { scroll: 'manual', focusReset: 'manual' }
      );
    }
  }

  private detectInitialLanguage(): string {
    const fromQuery = this.readQueryParamLanguage();
    if (fromQuery !== null) {
      return fromQuery;
    }

    if (this.routingStrategy === 'none' || this.routingStrategy === 'query-param') {
      return this.resolvePreferredLanguage();
    }

    if (this.router?.url) {
      const fromRouterPrefix = extractLanguagePrefixFromUrl(this.router.url, this.supportedCodes);
      if (fromRouterPrefix !== null) {
        return fromRouterPrefix;
      }
    }

    const platformPath = this.platformLocation?.pathname ?? '';
    if (platformPath) {
      const fromPlatformPrefix = extractLanguagePrefixFromUrl(platformPath, this.supportedCodes);
      if (fromPlatformPrefix !== null) {
        return fromPlatformPrefix;
      }
    }

    const hasConfiguredRoutes = Array.isArray(this.router?.config) && this.router.config.length > 0;
    if (!hasConfiguredRoutes || this.routingStrategy === 'prefix-always') {
      return this.resolvePreferredLanguage();
    }

    return this.appCoreConfig.defaultLanguage;
  }

  private readStoredLanguage(): string | null {
    try {
      const stored = this.storage.getItem(this.storageKey);
      return this.resolveSupportedLanguage(stored);
    } catch {
      return null;
    }
  }

  private detectFromBrowserOrRequest(): string | null {
    const candidates: string[] = [];

    if (this.navigatorRef) {
      if (this.navigatorRef.languages.length > 0) {
        candidates.push(...this.navigatorRef.languages);
      } else if (this.navigatorRef.language) {
        candidates.push(this.navigatorRef.language);
      }
    } else if (this.request) {
      candidates.push(...parseAcceptLanguageHeader(this.request.headers.get('accept-language')));
    }

    return matchSupportedLanguage(candidates, this.appCoreConfig.supportedLanguages);
  }

  private resolveCurrentUrl(): string {
    if (this.router?.navigated) {
      return this.router.url;
    }

    const pathname = this.platformLocation?.pathname ?? '';
    const search = this.platformLocation?.search ?? '';
    const hash = this.platformLocation?.hash ?? '';

    if (pathname) {
      return `${pathname}${search}${hash}`;
    }

    return this.router?.url ?? '/';
  }

  private readQueryParamLanguage(): string | null {
    const raw = readQueryParamFromLocation(
      this.router?.url ?? '',
      this.platformLocation?.search ?? '',
      this.queryParam
    );
    return this.resolveSupportedLanguage(raw);
  }

  private resolveSupportedLanguage(raw: string | null): string | null {
    const normalized = raw?.trim().toLowerCase();
    if (!normalized) {
      return null;
    }
    return this.canonicalCodeByLower.get(normalized) ?? null;
  }

  private syncWithRouter(): void {
    if (!this.router) {
      return;
    }

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event) => {
        const queryLang = this.resolveSupportedLanguage(
          readQueryParamFromUrl(event.urlAfterRedirects, this.queryParam)
        );

        if (queryLang !== null) {
          this.initialAutoRedirectHandled = true;
          this.commitLanguageFromRouter(queryLang);
          this.cleanupQueryParamIfNeeded(event.urlAfterRedirects);
          return;
        }

        if (this.routingStrategy === 'prefix-except-default') {
          if (!this.initialAutoRedirectHandled && this.autoRedirect !== false) {
            if (this.handleInitialAutoRedirect(event.urlAfterRedirects)) {
              return;
            }
          }
          this.initialAutoRedirectHandled = true;
          const resolvedLang = extractLanguageFromUrl(
            event.urlAfterRedirects,
            this.supportedCodes,
            this.appCoreConfig.defaultLanguage
          );
          this.commitLanguageFromRouter(resolvedLang);
          return;
        }

        if (this.routingStrategy === 'prefix-always') {
          const prefixLang = extractLanguagePrefixFromUrl(event.urlAfterRedirects, this.supportedCodes);
          if (prefixLang !== null) {
            this.initialAutoRedirectHandled = true;
            this.commitLanguageFromRouter(prefixLang);
          } else {
            this.handleInitialAutoRedirect(event.urlAfterRedirects);
          }
          return;
        }

        this.initialAutoRedirectHandled = true;

        if (this.routingStrategy === 'query-param' && isPlatformBrowser(this.platformId) && this.router) {
          const active = this.languageSignal();
          if (active !== this.appCoreConfig.defaultLanguage) {
            const targetUrl = this.localizeUrl(event.urlAfterRedirects, active);
            if (targetUrl !== event.urlAfterRedirects) {
              void this.router.navigateByUrl(targetUrl, { replaceUrl: true, scroll: 'manual', focusReset: 'manual' });
            }
          }
        }
      });
  }

  private commitLanguageFromRouter(resolvedLang: string): void {
    if (resolvedLang === this.languageSignal()) {
      return;
    }

    const requestId = ++this.switchRequestId;
    if (this.translationLoader && !this.loadedLanguageSet.has(resolvedLang)) {
      void this.loadLanguage(resolvedLang).then(() => {
        if (requestId === this.switchRequestId && resolvedLang !== this.languageSignal()) {
          this.languageSignal.set(resolvedLang);
          this.applyToDocument(resolvedLang);
          this.persistLanguage(resolvedLang);
        }
      });
      return;
    }

    this.languageSignal.set(resolvedLang);
    this.applyToDocument(resolvedLang);
    this.persistLanguage(resolvedLang);
  }

  private handleInitialAutoRedirect(currentUrl: string): boolean {
    if (this.initialAutoRedirectHandled || !this.router || !isPlatformBrowser(this.platformId)) {
      return false;
    }

    if (extractLanguagePrefixFromUrl(currentUrl, this.supportedCodes) !== null) {
      this.initialAutoRedirectHandled = true;
      return false;
    }

    if (this.routingStrategy === 'prefix-always' && this.autoRedirect !== false) {
      this.initialAutoRedirectHandled = true;
      const targetUrl = this.localizePath(currentUrl, this.languageSignal());
      if (targetUrl !== currentUrl) {
        void this.router.navigateByUrl(targetUrl, { replaceUrl: true, scroll: 'manual', focusReset: 'manual' });
        return true;
      }
      return false;
    }

    if (this.routingStrategy === 'prefix-except-default' && this.autoRedirect !== false) {
      const cleanPath = currentUrl.split(/[?#]/, 1)[0] || '/';
      if (this.autoRedirect === 'root' && cleanPath !== '/') {
        this.initialAutoRedirectHandled = true;
        return false;
      }

      this.initialAutoRedirectHandled = true;
      const preferred = this.resolvePreferredLanguage();
      if (preferred !== this.appCoreConfig.defaultLanguage) {
        this.setLanguage(preferred, { persist: false, replaceUrl: true });
        return true;
      }
    }

    return false;
  }

  private cleanupQueryParamIfNeeded(url?: string): void {
    if (!this.cleanupQueryParam || !this.router || !isPlatformBrowser(this.platformId)) {
      return;
    }

    const currentUrl = url ?? this.resolveCurrentUrl();
    if (readQueryParamFromUrl(currentUrl, this.queryParam) === null) {
      return;
    }

    const cleanedUrl = removeQueryParamFromUrl(currentUrl, this.queryParam);
    const active = this.languageSignal();

    let targetUrl = cleanedUrl;
    if (this.routingStrategy === 'prefix-except-default' || this.routingStrategy === 'prefix-always') {
      targetUrl = this.localizePath(cleanedUrl, active);
    } else if (this.routingStrategy === 'query-param' && active !== this.appCoreConfig.defaultLanguage) {
      return;
    }

    if (targetUrl !== currentUrl) {
      void this.router.navigateByUrl(targetUrl, { replaceUrl: true, scroll: 'manual', focusReset: 'manual' });
    }
  }

  private applyToDocument(code: string): void {
    const option = this.languageOptionByCode.get(code);
    const htmlLang = option?.hreflang?.trim() || code;
    const dir: Direction = option?.dir ?? 'ltr';

    if (this.document.documentElement.lang !== htmlLang) {
      this.document.documentElement.lang = htmlLang;
    }

    if (this.document.documentElement.dir !== dir) {
      this.document.documentElement.dir = dir;
    }

    if (this.directionality && this.directionality.valueSignal() !== dir) {
      this.directionality.valueSignal.set(dir);
      this.directionality.change.emit(dir);
    }
  }

  private persistLanguage(code: string): void {
    try {
      this.storage.setItem(this.storageKey, code);
    } catch {
      // Ignore storage write errors
    }
  }
}
