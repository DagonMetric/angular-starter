import { PlatformLocation } from '@angular/common';
import { DOCUMENT, DestroyRef, Service, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { PREFERENCE_STORAGE } from '@core/tokens/preference-storage.token';
import { SITE_CONFIG } from '@core/tokens/site-config.token';
import { readQueryParamFromLocation, readQueryParamFromUrl } from '@core/utils/url-query-params';

import {
  type SetTextSizeOptions,
  TEXT_SIZES,
  TEXT_SIZE_QUERY_PARAM,
  type TextSize,
  isTextSize
} from './text-size.models';

@Service()
export class TextSizeService {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly storage = inject(PREFERENCE_STORAGE);
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly router = inject(Router, { optional: true });
  private readonly platformLocation = inject(PlatformLocation, { optional: true });

  private readonly storageKey = `${this.siteConfig.storagePrefix}text-size`;
  private readonly textSizeSignal = signal<TextSize>(this.readInitialTextSize());

  readonly textSize = this.textSizeSignal.asReadonly();

  constructor() {
    this.applyToDocument(this.textSizeSignal());
    if (this.readQueryParamTextSize() !== null) {
      this.persistTextSize(this.textSizeSignal());
    }
    this.syncWithRouter();
  }

  setTextSize(size: TextSize, options?: SetTextSizeOptions): void {
    this.textSizeSignal.set(size);
    this.applyToDocument(size);

    if (options?.persist !== false) {
      this.persistTextSize(size);
    }

    this.syncQueryParamIfNeeded(size, options?.syncQueryParam);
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

    return this.siteConfig.defaultTextSize;
  }

  private readQueryParamTextSize(): TextSize | null {
    const raw = readQueryParamFromLocation(
      this.router?.url ?? '',
      this.platformLocation?.search ?? '',
      TEXT_SIZE_QUERY_PARAM
    );
    return isTextSize(raw) ? raw : null;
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
        const raw = readQueryParamFromUrl(event.urlAfterRedirects, TEXT_SIZE_QUERY_PARAM);
        if (isTextSize(raw) && raw !== this.textSizeSignal()) {
          this.textSizeSignal.set(raw);
          this.applyToDocument(raw);
          this.persistTextSize(raw);
        }
      });
  }

  private syncQueryParamIfNeeded(size: TextSize, syncQueryParam?: boolean): void {
    if (!this.router || syncQueryParam === false) {
      return;
    }

    const currentParam = readQueryParamFromUrl(this.router.url, TEXT_SIZE_QUERY_PARAM);
    if (syncQueryParam === true || (currentParam !== null && currentParam !== size)) {
      const urlTree = this.router.parseUrl(this.router.url);
      urlTree.queryParams[TEXT_SIZE_QUERY_PARAM] = size;
      void this.router.navigateByUrl(urlTree, { replaceUrl: true });
    }
  }

  private applyToDocument(size: TextSize): void {
    this.document.documentElement.setAttribute('data-text-size', size);
  }

  private persistTextSize(size: TextSize): void {
    try {
      this.storage.setItem(this.storageKey, size);
    } catch {
      // Ignore storage write errors
    }
  }
}
