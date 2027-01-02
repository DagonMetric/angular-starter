import { PlatformLocation, isPlatformBrowser } from '@angular/common';
import { DOCUMENT, DestroyRef, PLATFORM_ID, Service, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { LoggerService } from '@core/services/logger/logger.service';
import { PREFERENCE_STORAGE } from '@core/tokens/preference-storage.token';
import { APP_CORE_CONFIG } from '@core/tokens/app-core-config.token';
import {
  readQueryParamFromLocation,
  readQueryParamFromUrl,
  removeQueryParamFromUrl
} from '@core/utils/url-query-params';

import {
  type SetTextSizeOptions,
  TEXT_SIZES,
  TEXT_SIZE_CONFIG,
  TEXT_SIZE_EVENT_NAME,
  TEXT_SIZE_QUERY_PARAM,
  type TextSize,
  isTextSize
} from './text-size.models';

@Service()
export class TextSizeService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly storage = inject(PREFERENCE_STORAGE);
  private readonly appCoreConfig = inject(APP_CORE_CONFIG);
  private readonly logger = inject(LoggerService);
  private readonly config = inject(TEXT_SIZE_CONFIG, { optional: true });
  private readonly router = inject(Router, { optional: true });
  private readonly platformLocation = inject(PlatformLocation, { optional: true });

  readonly storageKey = this.config?.storageKey?.trim() || `${this.appCoreConfig.storagePrefix}text-size`;
  readonly queryParam = this.config?.queryParam?.trim() || TEXT_SIZE_QUERY_PARAM;
  readonly eventName = this.config?.eventName?.trim() || TEXT_SIZE_EVENT_NAME;
  private readonly trackEvent = this.config?.trackEvent === true;
  private readonly cleanupQueryParam = this.config?.cleanupQueryParam === true;

  private readonly textSizeSignal = signal<TextSize>(this.readInitialTextSize());

  readonly textSize = this.textSizeSignal.asReadonly();

  constructor() {
    this.applyToDocument(this.textSizeSignal());
    if (this.readQueryParamTextSize() !== null) {
      this.persistTextSize(this.textSizeSignal());
      this.cleanupQueryParamIfNeeded(this.router?.url);
    }
    this.syncWithRouter();
  }

  setTextSize(size: TextSize, options?: SetTextSizeOptions): void {
    const changed = this.textSizeSignal() !== size;
    this.textSizeSignal.set(size);
    this.applyToDocument(size);

    if (options?.persist !== false) {
      this.persistTextSize(size);
    }

    this.syncQueryParamIfNeeded(size, options?.syncQueryParam);

    if (changed && this.trackEvent) {
      this.logger.trackEvent({
        name: this.eventName,
        params: { text_size: size }
      });
    }
  }

  cycleTextSize(options?: SetTextSizeOptions): void {
    const currentIndex = TEXT_SIZES.indexOf(this.textSizeSignal());
    const nextSize = TEXT_SIZES[(currentIndex + 1) % TEXT_SIZES.length];
    this.setTextSize(nextSize, options);
  }

  private readInitialTextSize(): TextSize {
    const fromQuery = this.readQueryParamTextSize();
    if (fromQuery !== null) {
      return fromQuery;
    }

    try {
      const stored = this.storage.getItem(this.storageKey);
      if (isTextSize(stored)) {
        return stored;
      }
    } catch {
      // Ignore storage access errors
    }

    return this.appCoreConfig.defaultTextSize;
  }

  private readQueryParamTextSize(): TextSize | null {
    const raw = readQueryParamFromLocation(
      this.router?.url ?? '',
      this.platformLocation?.search ?? '',
      this.queryParam
    );
    return this.parseTextSize(raw);
  }

  private parseTextSize(raw: string | null): TextSize | null {
    const normalized = raw?.trim().toLowerCase();
    return isTextSize(normalized) ? normalized : null;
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
        const parsed = this.parseTextSize(readQueryParamFromUrl(event.urlAfterRedirects, this.queryParam));
        if (parsed !== null) {
          if (parsed !== this.textSizeSignal()) {
            this.textSizeSignal.set(parsed);
            this.applyToDocument(parsed);
            this.persistTextSize(parsed);
          }
          this.cleanupQueryParamIfNeeded(event.urlAfterRedirects);
        }
      });
  }

  private syncQueryParamIfNeeded(size: TextSize, syncQueryParam?: boolean): void {
    if (!this.router || syncQueryParam === false) {
      return;
    }

    const currentParam = readQueryParamFromUrl(this.router.url, this.queryParam);
    if (syncQueryParam === true || (currentParam !== null && currentParam.toLowerCase() !== size)) {
      const cleanedUrl = removeQueryParamFromUrl(this.router.url, this.queryParam);
      const urlTree = this.router.parseUrl(cleanedUrl);
      urlTree.queryParams[this.queryParam] = size;
      void this.router.navigateByUrl(urlTree, { replaceUrl: true, scroll: 'manual' });
    }
  }

  private applyToDocument(size: TextSize): void {
    this.document.documentElement.setAttribute('data-text-size', size);
  }

  private cleanupQueryParamIfNeeded(url?: string): void {
    if (!this.cleanupQueryParam || !this.router || !isPlatformBrowser(this.platformId)) {
      return;
    }

    const currentUrl = url ?? this.router.url;
    if (readQueryParamFromUrl(currentUrl, this.queryParam) === null) {
      return;
    }

    const cleanedUrl = removeQueryParamFromUrl(currentUrl, this.queryParam);
    if (cleanedUrl !== currentUrl) {
      void this.router.navigateByUrl(cleanedUrl, { replaceUrl: true, scroll: 'manual' });
    }
  }

  private persistTextSize(size: TextSize): void {
    try {
      this.storage.setItem(this.storageKey, size);
    } catch {
      // Ignore storage write errors
    }
  }
}
