import { PlatformLocation } from '@angular/common';
import { DOCUMENT, DestroyRef, Service, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { LoggerService } from '@core/services/logger/logger.service';
import { NAVIGATOR } from '@core/tokens/browser-tokens';
import { PREFERENCE_STORAGE } from '@core/tokens/preference-storage.token';
import { SITE_CONFIG } from '@core/tokens/site-config.token';
import {
  readQueryParamFromLocation,
  readQueryParamFromUrl,
  removeQueryParamFromUrl
} from '@core/utils/url-query-params';

import {
  LANGUAGE_CONFIG,
  LANGUAGE_EVENT_NAME,
  LANGUAGE_QUERY_PARAM,
  type SetLanguageOptions,
  TRANSLATION_DICTIONARIES,
  type TranslationParams,
  buildLocalizedPath,
  extractLanguageFromUrl,
  extractLanguagePrefixFromUrl,
  interpolateTranslation
} from './language.models';

export type { SetLanguageOptions } from './language.models';

@Service()
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly storage = inject(PREFERENCE_STORAGE);
  private readonly navigatorRef = inject(NAVIGATOR);
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly logger = inject(LoggerService);
  private readonly config = inject(LANGUAGE_CONFIG, { optional: true });
  private readonly platformLocation = inject(PlatformLocation, { optional: true });
  private readonly dictionaries = inject(TRANSLATION_DICTIONARIES, { optional: true }) ?? {};

  readonly storageKey = this.config?.storageKey?.trim() || `${this.siteConfig.storagePrefix}language`;
  readonly queryParam = this.config?.queryParam?.trim() || LANGUAGE_QUERY_PARAM;
  readonly eventName = this.config?.eventName?.trim() || LANGUAGE_EVENT_NAME;
  private readonly trackEvent = this.config?.trackEvent === true;
  private readonly detectBrowserLanguage = this.config?.detectBrowserLanguage === true;

  private readonly supportedCodes = this.siteConfig.supportedLanguages.map((lang) => lang.code);
  private readonly languageSignal = signal<string>(this.detectInitialLanguage());

  readonly language = this.languageSignal.asReadonly();

  readonly supportedLanguages = this.siteConfig.supportedLanguages;

  readonly activeLanguageOption = computed(
    () =>
      this.siteConfig.supportedLanguages.find((lang) => lang.code === this.languageSignal()) ??
      this.siteConfig.supportedLanguages[0]
  );

  constructor() {
    this.applyToDocument(this.languageSignal());
    if (this.readQueryParamLanguage() !== null) {
      this.persistLanguage(this.languageSignal());
    }
    this.syncWithRouter();
  }

  setLanguage(code: string, options?: SetLanguageOptions): void {
    if (!this.supportedCodes.includes(code)) {
      return;
    }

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

    if (options?.syncQueryParam === true) {
      const cleanedUrl = removeQueryParamFromUrl(this.router.url, this.queryParam);
      const urlTree = this.router.parseUrl(cleanedUrl);
      urlTree.queryParams[this.queryParam] = code;
      void this.router.navigateByUrl(urlTree, { replaceUrl: true, scroll: 'manual' });
      return;
    }

    if (options?.navigate !== false) {
      const urlWithoutLangParam = removeQueryParamFromUrl(this.router.url, this.queryParam);
      const targetUrl = this.localizePath(urlWithoutLangParam, code);
      if (targetUrl !== this.router.url) {
        void this.router.navigateByUrl(targetUrl, { scroll: 'manual' });
      }
    }
  }

  localizePath(path: string, language?: string): string {
    const targetLang = language ?? this.languageSignal();
    return buildLocalizedPath(path, targetLang, this.siteConfig.defaultLanguage, this.supportedCodes);
  }

  translate(key: string, params?: TranslationParams): string {
    const activeLang = this.languageSignal();
    const activeDict = this.dictionaries[activeLang];
    const fallbackDict = this.dictionaries[this.siteConfig.defaultLanguage];
    const rawValue = activeDict?.[key] ?? fallbackDict?.[key] ?? key;

    return interpolateTranslation(rawValue, params);
  }

  formatDate(value: Date | string | number, options?: Intl.DateTimeFormatOptions): string {
    const isIsoDateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
    const parsed = value instanceof Date ? value : new Date(isIsoDateOnly ? `${value}T00:00:00Z` : value);
    if (Number.isNaN(parsed.getTime())) {
      return String(value);
    }

    const activeLang = this.activeLanguageOption();
    const locale = activeLang.intlLocale ?? activeLang.code;
    const formatOptions: Intl.DateTimeFormatOptions = options ?? {
      dateStyle: 'long',
      ...(isIsoDateOnly ? { timeZone: 'UTC' } : {})
    };

    return new Intl.DateTimeFormat(locale, formatOptions).format(parsed);
  }

  formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
    const activeLang = this.activeLanguageOption();
    const locale = activeLang.intlLocale ?? activeLang.code;
    return new Intl.NumberFormat(locale, options).format(value);
  }

  private detectInitialLanguage(): string {
    const fromQuery = this.readQueryParamLanguage();
    if (fromQuery !== null) {
      return fromQuery;
    }

    const fromRouterPrefix = extractLanguagePrefixFromUrl(this.router.url, this.supportedCodes);
    if (fromRouterPrefix !== null) {
      return fromRouterPrefix;
    }

    const platformPath = this.platformLocation?.pathname ?? '';
    if (platformPath) {
      const fromPlatformPrefix = extractLanguagePrefixFromUrl(platformPath, this.supportedCodes);
      if (fromPlatformPrefix !== null) {
        return fromPlatformPrefix;
      }
    }

    try {
      const stored = this.storage.getItem(this.storageKey);
      if (stored && this.supportedCodes.includes(stored)) {
        return stored;
      }
    } catch {
      // Ignore storage access errors
    }

    if (this.detectBrowserLanguage) {
      const fromNavigator = this.detectFromNavigator();
      if (fromNavigator !== null) {
        return fromNavigator;
      }
    }

    return this.siteConfig.defaultLanguage;
  }

  private detectFromNavigator(): string | null {
    if (!this.navigatorRef) {
      return null;
    }

    const candidates: string[] = [];
    if (this.navigatorRef.languages.length > 0) {
      candidates.push(...this.navigatorRef.languages);
    } else if (this.navigatorRef.language) {
      candidates.push(this.navigatorRef.language);
    }

    for (const candidate of candidates) {
      const exact = this.resolveSupportedLanguage(candidate);
      if (exact !== null) {
        return exact;
      }

      const primarySubtag = candidate.split(/[-_]/)[0];
      const bySubtag = this.resolveSupportedLanguage(primarySubtag);
      if (bySubtag !== null) {
        return bySubtag;
      }
    }

    return null;
  }

  private readQueryParamLanguage(): string | null {
    const raw = readQueryParamFromLocation(this.router.url, this.platformLocation?.search ?? '', this.queryParam);
    return this.resolveSupportedLanguage(raw);
  }

  private resolveSupportedLanguage(raw: string | null): string | null {
    const normalized = raw?.trim().toLowerCase();
    if (!normalized) {
      return null;
    }
    return this.supportedCodes.find((code) => code.toLowerCase() === normalized) ?? null;
  }

  private syncWithRouter(): void {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event) => {
        const queryLang = this.resolveSupportedLanguage(
          readQueryParamFromUrl(event.urlAfterRedirects, this.queryParam)
        );
        const resolvedLang =
          queryLang ??
          extractLanguageFromUrl(event.urlAfterRedirects, this.supportedCodes, this.siteConfig.defaultLanguage);

        if (resolvedLang !== this.languageSignal()) {
          this.languageSignal.set(resolvedLang);
          this.applyToDocument(resolvedLang);
          this.persistLanguage(resolvedLang);
        }
      });
  }

  private applyToDocument(code: string): void {
    const option = this.siteConfig.supportedLanguages.find((lang) => lang.code === code);
    this.document.documentElement.lang = code;
    this.document.documentElement.dir = option?.dir ?? 'ltr';
  }

  private persistLanguage(code: string): void {
    try {
      this.storage.setItem(this.storageKey, code);
    } catch {
      // Ignore storage write errors
    }
  }
}
