import { isPlatformBrowser } from '@angular/common';
import {
  DOCUMENT,
  type EnvironmentProviders,
  InjectionToken,
  PLATFORM_ID,
  REQUEST,
  inject,
  makeEnvironmentProviders
} from '@angular/core';

import { LOCAL_STORAGE } from './browser-tokens';

const DEFAULT_COOKIE_MAX_AGE_SECONDS = 31536000; // 1 year

export interface PreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function parseCookieHeader(cookieHeader: string | null | undefined, key: string): string | null {
  if (!cookieHeader) {
    return null;
  }

  const encodedKey = encodeURIComponent(key);
  const pairs = cookieHeader.split(';');

  for (const rawPair of pairs) {
    const trimmed = rawPair.trim();
    if (!trimmed) {
      continue;
    }

    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) {
      continue;
    }

    const name = trimmed.slice(0, eqIndex).trim();
    if (name === encodedKey || name === key) {
      const rawValue = trimmed.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }

  return null;
}

export function serializePreferenceCookie(
  key: string,
  value: string,
  maxAgeSeconds = DEFAULT_COOKIE_MAX_AGE_SECONDS,
  secure = false
): string {
  return `${encodeURIComponent(key)}=${encodeURIComponent(value)}; Path=/; Max-Age=${String(maxAgeSeconds)}; SameSite=Lax${secure ? '; Secure' : ''}`;
}

export const PREFERENCE_STORAGE = new InjectionToken<PreferenceStorage>('PREFERENCE_STORAGE', {
  providedIn: 'root',
  factory: () => {
    const platformId = inject(PLATFORM_ID);
    const document = inject(DOCUMENT);
    const localStorageRef = inject(LOCAL_STORAGE);
    const request = inject(REQUEST, { optional: true });

    if (!isPlatformBrowser(platformId)) {
      return {
        getItem: (key: string): string | null => parseCookieHeader(request?.headers.get('cookie'), key),
        setItem: (): void => undefined,
        removeItem: (): void => undefined
      };
    }

    return {
      getItem: (key: string): string | null => {
        if (localStorageRef) {
          try {
            const value = localStorageRef.getItem(key);
            if (value !== null) {
              return value;
            }
          } catch {
            // Fall through to cookie when localStorage throws
          }
        }

        try {
          return parseCookieHeader(document.cookie, key);
        } catch {
          return null;
        }
      },
      setItem: (key: string, value: string): void => {
        if (localStorageRef) {
          try {
            localStorageRef.setItem(key, value);
          } catch {
            // Ignore storage write errors
          }
        }

        try {
          const isHttps = document.location.protocol === 'https:';
          document.cookie = serializePreferenceCookie(key, value, DEFAULT_COOKIE_MAX_AGE_SECONDS, isHttps);
        } catch {
          // Ignore cookie write errors
        }
      },
      removeItem: (key: string): void => {
        if (localStorageRef) {
          try {
            localStorageRef.removeItem(key);
          } catch {
            // Ignore storage remove errors
          }
        }

        try {
          const isHttps = document.location.protocol === 'https:';
          document.cookie = serializePreferenceCookie(key, '', 0, isHttps);
        } catch {
          // Ignore cookie write errors
        }
      }
    };
  }
});

export function providePreferenceStorage(storage: PreferenceStorage): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: PREFERENCE_STORAGE,
      useValue: storage
    }
  ]);
}
