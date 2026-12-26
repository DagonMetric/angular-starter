import { DOCUMENT, PLATFORM_ID, REQUEST } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LOCAL_STORAGE } from './browser-tokens';
import {
  PREFERENCE_STORAGE,
  type PreferenceStorage,
  parseCookieHeader,
  providePreferenceStorage,
  serializePreferenceCookie
} from './preference-storage.token';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear: () => {
      store.clear();
    },
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    }
  };
}

describe('preference-storage helpers', () => {
  it('parses encoded and raw cookie keys from Cookie header', () => {
    const header = 'foo=bar; app%3Acolor-mode=dark; app:text-size=large';
    expect(parseCookieHeader(header, 'app:color-mode')).toBe('dark');
    expect(parseCookieHeader(header, 'app:text-size')).toBe('large');
    expect(parseCookieHeader(header, 'missing')).toBeNull();
    expect(parseCookieHeader(null, 'app:color-mode')).toBeNull();
  });

  it('serializes preference cookie with Lax SameSite, Path=/, and optional Secure flag', () => {
    expect(serializePreferenceCookie('app:color-mode', 'dark', 3600)).toBe(
      'app%3Acolor-mode=dark; Path=/; Max-Age=3600; SameSite=Lax'
    );
    expect(serializePreferenceCookie('app:color-mode', 'dark', 3600, true)).toBe(
      'app%3Acolor-mode=dark; Path=/; Max-Age=3600; SameSite=Lax; Secure'
    );
  });
});

describe('PREFERENCE_STORAGE', () => {
  afterEach(() => {
    const doc = TestBed.inject(DOCUMENT);
    doc.cookie = 'test%3Acolor-mode=; Path=/; Max-Age=0; SameSite=Lax';
    doc.cookie = 'test%3Afallback=; Path=/; Max-Age=0; SameSite=Lax';
    TestBed.resetTestingModule();
  });

  it('reads from REQUEST Cookie header during SSR and treats writes as no-ops', () => {
    const mockRequest = new Request('https://example.test/', {
      headers: {
        cookie: 'app%3Acolor-mode=dark; app%3Atext-size=large; app%3Alanguage=my'
      }
    });

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: REQUEST, useValue: mockRequest }
      ]
    });

    const storage = TestBed.inject(PREFERENCE_STORAGE);
    expect(storage.getItem('app:color-mode')).toBe('dark');
    expect(storage.getItem('app:text-size')).toBe('large');
    expect(storage.getItem('app:language')).toBe('my');

    // Writes are safe no-ops on server
    expect(() => {
      storage.setItem('app:color-mode', 'light');
      storage.removeItem('app:color-mode');
    }).not.toThrow();
  });

  it('reads and writes via LOCAL_STORAGE in browser', () => {
    const memory = createMemoryStorage({ 'test:color-mode': 'dark' });

    TestBed.configureTestingModule({
      providers: [{ provide: LOCAL_STORAGE, useValue: memory }]
    });

    const storage = TestBed.inject(PREFERENCE_STORAGE);
    expect(storage.getItem('test:color-mode')).toBe('dark');

    storage.setItem('test:color-mode', 'light');
    expect(memory.getItem('test:color-mode')).toBe('light');

    storage.removeItem('test:color-mode');
    expect(memory.getItem('test:color-mode')).toBeNull();
  });

  it('supports custom adapter via providePreferenceStorage()', () => {
    const customMap = new Map<string, string>([['custom:key', 'val']]);
    const customAdapter: PreferenceStorage = {
      getItem: (key) => customMap.get(key) ?? null,
      setItem: (key, value) => {
        customMap.set(key, value);
      },
      removeItem: (key) => {
        customMap.delete(key);
      }
    };

    TestBed.configureTestingModule({
      providers: [providePreferenceStorage(customAdapter)]
    });

    const storage = TestBed.inject(PREFERENCE_STORAGE);
    expect(storage.getItem('custom:key')).toBe('val');
    storage.setItem('custom:key', 'next');
    expect(customMap.get('custom:key')).toBe('next');
  });

  it('falls back to document.cookie when LOCAL_STORAGE returns null and mirrors writes/removes to cookies', () => {
    const memory = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [{ provide: LOCAL_STORAGE, useValue: memory }]
    });

    const doc = TestBed.inject(DOCUMENT);
    const storage = TestBed.inject(PREFERENCE_STORAGE);

    doc.cookie = serializePreferenceCookie('test:fallback', 'large');
    expect(storage.getItem('test:fallback')).toBe('large');

    storage.setItem('test:color-mode', 'dark');
    expect(memory.getItem('test:color-mode')).toBe('dark');
    expect(parseCookieHeader(doc.cookie, 'test:color-mode')).toBe('dark');

    storage.removeItem('test:color-mode');
    expect(memory.getItem('test:color-mode')).toBeNull();
    expect(parseCookieHeader(doc.cookie, 'test:color-mode')).toBeNull();
  });
});
