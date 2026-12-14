import { isPlatformBrowser } from '@angular/common';
import { DOCUMENT, DestroyRef, PLATFORM_ID, Service, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import {
  TRANSLATION_DICTIONARIES,
  type TranslationParams,
  buildLocalizedPath,
  extractLanguageFromUrl,
  interpolateTranslation
} from './language.models';

export interface SetLanguageOptions {
  navigate?: boolean;
}

@Service()
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly storage = inject(LOCAL_STORAGE);
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly dictionaries = inject(TRANSLATION_DICTIONARIES, { optional: true }) ?? {};

  private readonly storageKey = `${this.siteConfig.storagePrefix}language`;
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
    this.syncWithRouter();
  }

  setLanguage(code: string, options?: SetLanguageOptions): void {
    if (!this.supportedCodes.includes(code)) {
      return;
    }

    this.languageSignal.set(code);
    this.applyToDocument(code);
    this.persistLanguage(code);

    if (options?.navigate !== false) {
      const targetUrl = this.localizePath(this.router.url, code);
      if (targetUrl !== this.router.url) {
        void this.router.navigateByUrl(targetUrl);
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

  private detectInitialLanguage(): string {
    return extractLanguageFromUrl(this.router.url, this.supportedCodes, this.siteConfig.defaultLanguage);
  }

  private syncWithRouter(): void {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event) => {
        const urlLang = extractLanguageFromUrl(
          event.urlAfterRedirects,
          this.supportedCodes,
          this.siteConfig.defaultLanguage
        );

        if (urlLang !== this.languageSignal()) {
          this.languageSignal.set(urlLang);
          this.applyToDocument(urlLang);
          this.persistLanguage(urlLang);
        }
      });
  }

  private applyToDocument(code: string): void {
    const option = this.siteConfig.supportedLanguages.find((lang) => lang.code === code);
    this.document.documentElement.lang = code;
    this.document.documentElement.dir = option?.dir ?? 'ltr';
  }

  private persistLanguage(code: string): void {
    if (!isPlatformBrowser(this.platformId) || !this.storage) {
      return;
    }

    try {
      this.storage.setItem(this.storageKey, code);
    } catch {
      // Ignore storage write errors
    }
  }
}
