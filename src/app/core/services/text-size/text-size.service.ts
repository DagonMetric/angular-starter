import { isPlatformBrowser } from '@angular/common';
import { DOCUMENT, PLATFORM_ID, Service, inject, signal } from '@angular/core';

import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import { TEXT_SIZES, type TextSize, isTextSize } from './text-size.models';

@Service()
export class TextSizeService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly storage = inject(LOCAL_STORAGE);
  private readonly siteConfig = inject(SITE_CONFIG);

  private readonly storageKey = `${this.siteConfig.storagePrefix}text-size`;
  private readonly textSizeSignal = signal<TextSize>(this.readInitialTextSize());

  readonly textSize = this.textSizeSignal.asReadonly();

  constructor() {
    this.applyToDocument(this.textSizeSignal());
  }

  setTextSize(size: TextSize): void {
    this.textSizeSignal.set(size);
    this.applyToDocument(size);
    this.persistTextSize(size);
  }

  cycleTextSize(): void {
    const currentIndex = TEXT_SIZES.indexOf(this.textSizeSignal());
    const nextSize = TEXT_SIZES[(currentIndex + 1) % TEXT_SIZES.length];
    this.setTextSize(nextSize);
  }

  private readInitialTextSize(): TextSize {
    if (isPlatformBrowser(this.platformId) && this.storage) {
      try {
        const stored = this.storage.getItem(this.storageKey);
        if (isTextSize(stored)) {
          return stored;
        }
      } catch {
        // Ignore storage access errors
      }
    }

    return this.siteConfig.defaultTextSize;
  }

  private applyToDocument(size: TextSize): void {
    this.document.documentElement.setAttribute('data-text-size', size);
  }

  private persistTextSize(size: TextSize): void {
    if (!isPlatformBrowser(this.platformId) || !this.storage) {
      return;
    }

    try {
      this.storage.setItem(this.storageKey, size);
    } catch {
      // Ignore storage write errors
    }
  }
}
