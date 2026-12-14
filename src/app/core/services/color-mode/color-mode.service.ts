import { isPlatformBrowser } from '@angular/common';
import { DOCUMENT, DestroyRef, PLATFORM_ID, Service, computed, inject, signal } from '@angular/core';

import { LOCAL_STORAGE, WINDOW } from '@core/tokens/browser-tokens';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import { COLOR_MODES, type ColorMode, type ResolvedColorMode, isColorMode } from './color-mode.models';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

@Service()
export class ColorModeService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly windowRef = inject(WINDOW);
  private readonly storage = inject(LOCAL_STORAGE);
  private readonly siteConfig = inject(SITE_CONFIG);

  private readonly storageKey = `${this.siteConfig.storagePrefix}color-mode`;
  private readonly modeSignal = signal<ColorMode>(this.readInitialMode());
  private readonly systemPrefersDarkSignal = signal<boolean>(this.readSystemPrefersDark());

  readonly mode = this.modeSignal.asReadonly();

  readonly resolvedMode = computed<ResolvedColorMode>(() => {
    const current = this.modeSignal();
    if (current === 'system') {
      return this.systemPrefersDarkSignal() ? 'dark' : 'light';
    }
    return current;
  });

  constructor() {
    this.applyToDocument(this.modeSignal());
    this.listenToSystemPreference();
  }

  setMode(mode: ColorMode): void {
    this.modeSignal.set(mode);
    this.applyToDocument(mode);
    this.persistMode(mode);
  }

  cycleMode(): void {
    const currentIndex = COLOR_MODES.indexOf(this.modeSignal());
    const nextMode = COLOR_MODES[(currentIndex + 1) % COLOR_MODES.length];
    this.setMode(nextMode);
  }

  private readInitialMode(): ColorMode {
    if (isPlatformBrowser(this.platformId) && this.storage) {
      try {
        const stored = this.storage.getItem(this.storageKey);
        if (isColorMode(stored)) {
          return stored;
        }
      } catch {
        // Ignore storage access errors (e.g., private browsing restrictions)
      }
    }

    return this.siteConfig.defaultColorMode;
  }

  private readSystemPrefersDark(): boolean {
    if (!isPlatformBrowser(this.platformId) || !this.windowRef || typeof this.windowRef.matchMedia !== 'function') {
      return false;
    }

    return this.windowRef.matchMedia(DARK_MEDIA_QUERY).matches;
  }

  private listenToSystemPreference(): void {
    if (!isPlatformBrowser(this.platformId) || !this.windowRef || typeof this.windowRef.matchMedia !== 'function') {
      return;
    }

    const mediaQueryList = this.windowRef.matchMedia(DARK_MEDIA_QUERY);
    const onChange = (event: MediaQueryListEvent): void => {
      this.systemPrefersDarkSignal.set(event.matches);
    };

    mediaQueryList.addEventListener('change', onChange);
    this.destroyRef.onDestroy(() => {
      mediaQueryList.removeEventListener('change', onChange);
    });
  }

  private applyToDocument(mode: ColorMode): void {
    this.document.documentElement.setAttribute('data-color-mode', mode);
  }

  private persistMode(mode: ColorMode): void {
    if (!isPlatformBrowser(this.platformId) || !this.storage) {
      return;
    }

    try {
      this.storage.setItem(this.storageKey, mode);
    } catch {
      // Ignore storage write errors
    }
  }
}
