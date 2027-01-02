import { PlatformLocation, isPlatformBrowser } from '@angular/common';
import { DOCUMENT, DestroyRef, PLATFORM_ID, Service, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { LoggerService } from '@core/services/logger/logger.service';
import { WINDOW } from '@core/tokens/browser-tokens';
import { PREFERENCE_STORAGE } from '@core/tokens/preference-storage.token';
import { APP_CORE_CONFIG } from '@core/tokens/app-core-config.token';
import {
  readQueryParamFromLocation,
  readQueryParamFromUrl,
  removeQueryParamFromUrl
} from '@core/utils/url-query-params';

import {
  COLOR_MODES,
  COLOR_MODE_CONFIG,
  COLOR_MODE_EVENT_NAME,
  COLOR_MODE_QUERY_PARAM,
  type ColorMode,
  type ResolvedColorMode,
  type SetColorModeOptions,
  isColorMode
} from './color-mode.models';

const LIGHT_MEDIA_QUERY = '(prefers-color-scheme: light)';
const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

@Service()
export class ColorModeService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly windowRef = inject(WINDOW);
  private readonly storage = inject(PREFERENCE_STORAGE);
  private readonly appCoreConfig = inject(APP_CORE_CONFIG);
  private readonly logger = inject(LoggerService);
  private readonly config = inject(COLOR_MODE_CONFIG, { optional: true });
  private readonly router = inject(Router, { optional: true });
  private readonly platformLocation = inject(PlatformLocation, { optional: true });

  readonly storageKey = this.config?.storageKey?.trim() || `${this.appCoreConfig.storagePrefix}color-mode`;
  readonly queryParam = this.config?.queryParam?.trim() || COLOR_MODE_QUERY_PARAM;
  readonly eventName = this.config?.eventName?.trim() || COLOR_MODE_EVENT_NAME;
  private readonly trackEvent = this.config?.trackEvent === true;
  private readonly cleanupQueryParam = this.config?.cleanupQueryParam === true;
  private readonly syncColorSchemeMeta = this.config?.syncColorSchemeMeta !== false;
  private readonly themeColors = this.config?.themeColors ?? this.readThemeColorsFromDocument();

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
    if (this.readQueryParamMode() !== null) {
      this.persistMode(this.modeSignal());
      this.cleanupQueryParamIfNeeded(this.router?.url);
    }
    this.listenToSystemPreference();
    this.syncWithRouter();
  }

  setMode(mode: ColorMode, options?: SetColorModeOptions): void {
    const changed = this.modeSignal() !== mode;
    this.modeSignal.set(mode);
    this.applyToDocument(mode);

    if (options?.persist !== false) {
      this.persistMode(mode);
    }

    this.syncQueryParamIfNeeded(mode, options?.syncQueryParam);

    if (changed && this.trackEvent) {
      this.logger.trackEvent({
        name: this.eventName,
        params: { color_mode: mode }
      });
    }
  }

  cycleMode(options?: SetColorModeOptions): void {
    const currentIndex = COLOR_MODES.indexOf(this.modeSignal());
    const nextMode = COLOR_MODES[(currentIndex + 1) % COLOR_MODES.length];
    this.setMode(nextMode, options);
  }

  private readInitialMode(): ColorMode {
    const fromQuery = this.readQueryParamMode();
    if (fromQuery !== null) {
      return fromQuery;
    }

    try {
      const stored = this.storage.getItem(this.storageKey);
      if (isColorMode(stored)) {
        return stored;
      }
    } catch {
      // Ignore storage access errors (e.g., private browsing restrictions)
    }

    return this.appCoreConfig.defaultColorMode;
  }

  private readQueryParamMode(): ColorMode | null {
    const raw = readQueryParamFromLocation(
      this.router?.url ?? '',
      this.platformLocation?.search ?? '',
      this.queryParam
    );
    return this.parseColorMode(raw);
  }

  private parseColorMode(raw: string | null): ColorMode | null {
    const normalized = raw?.trim().toLowerCase();
    return isColorMode(normalized) ? normalized : null;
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
        const parsed = this.parseColorMode(readQueryParamFromUrl(event.urlAfterRedirects, this.queryParam));
        if (parsed !== null) {
          if (parsed !== this.modeSignal()) {
            this.modeSignal.set(parsed);
            this.applyToDocument(parsed);
            this.persistMode(parsed);
          }
          this.cleanupQueryParamIfNeeded(event.urlAfterRedirects);
        }
      });
  }

  private syncQueryParamIfNeeded(mode: ColorMode, syncQueryParam?: boolean): void {
    if (!this.router || syncQueryParam === false) {
      return;
    }

    const currentParam = readQueryParamFromUrl(this.router.url, this.queryParam);
    if (syncQueryParam === true || (currentParam !== null && currentParam.toLowerCase() !== mode)) {
      const cleanedUrl = removeQueryParamFromUrl(this.router.url, this.queryParam);
      const urlTree = this.router.parseUrl(cleanedUrl);
      urlTree.queryParams[this.queryParam] = mode;
      void this.router.navigateByUrl(urlTree, { replaceUrl: true, scroll: 'manual' });
    }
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
      if (this.modeSignal() === 'system') {
        this.applyMetaTags('system');
      }
    };

    mediaQueryList.addEventListener('change', onChange);
    this.destroyRef.onDestroy(() => {
      mediaQueryList.removeEventListener('change', onChange);
    });
  }

  private readThemeColorsFromDocument(): Readonly<Record<ResolvedColorMode, string>> | undefined {
    const head = this.document.head;
    const lightMeta = head.querySelector<HTMLMetaElement>(`meta[name="theme-color"][media="${LIGHT_MEDIA_QUERY}"]`);
    const darkMeta = head.querySelector<HTMLMetaElement>(`meta[name="theme-color"][media="${DARK_MEDIA_QUERY}"]`);

    const light = (lightMeta?.getAttribute('data-theme-color') ?? lightMeta?.getAttribute('content'))?.trim();
    const dark = (darkMeta?.getAttribute('data-theme-color') ?? darkMeta?.getAttribute('content'))?.trim();

    if (light && dark) {
      return { light, dark };
    }

    return undefined;
  }

  private applyToDocument(mode: ColorMode): void {
    this.document.documentElement.setAttribute('data-color-mode', mode);
    this.applyMetaTags(mode);
  }

  private applyMetaTags(mode: ColorMode): void {
    if (this.syncColorSchemeMeta) {
      const content = mode === 'system' ? 'light dark' : mode;
      let colorSchemeMeta = this.document.head.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
      if (!colorSchemeMeta) {
        colorSchemeMeta = this.document.createElement('meta');
        colorSchemeMeta.setAttribute('name', 'color-scheme');
        this.document.head.appendChild(colorSchemeMeta);
      }
      colorSchemeMeta.setAttribute('content', content);
    }

    if (this.themeColors) {
      const lightMediaMeta = this.document.head.querySelector<HTMLMetaElement>(
        `meta[name="theme-color"][media="${LIGHT_MEDIA_QUERY}"]`
      );
      const darkMediaMeta = this.document.head.querySelector<HTMLMetaElement>(
        `meta[name="theme-color"][media="${DARK_MEDIA_QUERY}"]`
      );

      if (lightMediaMeta || darkMediaMeta) {
        if (lightMediaMeta) {
          lightMediaMeta.setAttribute('content', mode === 'dark' ? this.themeColors.dark : this.themeColors.light);
        }
        if (darkMediaMeta) {
          darkMediaMeta.setAttribute('content', mode === 'light' ? this.themeColors.light : this.themeColors.dark);
        }
      } else {
        const resolved = mode === 'system' ? (this.systemPrefersDarkSignal() ? 'dark' : 'light') : mode;
        const color = this.themeColors[resolved];
        let themeColorMeta = this.document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])');
        if (!themeColorMeta) {
          themeColorMeta = this.document.createElement('meta');
          themeColorMeta.setAttribute('name', 'theme-color');
          this.document.head.appendChild(themeColorMeta);
        }
        themeColorMeta.setAttribute('content', color);
      }
    }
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

  private persistMode(mode: ColorMode): void {
    try {
      this.storage.setItem(this.storageKey, mode);
    } catch {
      // Ignore storage write errors
    }
  }
}
