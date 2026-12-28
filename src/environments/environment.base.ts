declare const APP_ALLOW_SEARCH_INDEXING: boolean | undefined;
declare const APP_SITE_URL: string | undefined;

export function resolveAllowSearchIndexing(defaultValue: boolean): boolean {
  return typeof APP_ALLOW_SEARCH_INDEXING === 'boolean' ? APP_ALLOW_SEARCH_INDEXING : defaultValue;
}

export function resolveSiteUrl(defaultValue: string): string {
  const normalized = typeof APP_SITE_URL === 'string' ? APP_SITE_URL.trim().replace(/\/+$/, '') : '';
  return normalized || defaultValue.trim().replace(/\/+$/, '');
}

export interface FirebaseConfig {
  readonly apiKey: string;
  readonly authDomain?: string;
  readonly databaseURL?: string;
  readonly projectId: string;
  readonly appId: string;
  readonly measurementId?: string;
  readonly messagingSenderId?: string;
  readonly storageBucket?: string;
}

export interface EnvironmentConfig {
  readonly appVersion: string;
  readonly releaseDate: string;
  readonly production: boolean;
  readonly siteUrl: string;
  readonly allowSearchIndexing: boolean;
  readonly gtagMeasurementId: string | null;
  readonly firebaseConfig: FirebaseConfig | null;
}

export const BASE_ENVIRONMENT: EnvironmentConfig = {
  appVersion: '1.1.0',
  releaseDate: '2026-12-28T07:35:21Z',
  production: false,
  siteUrl: resolveSiteUrl('http://localhost:4200'),
  allowSearchIndexing: resolveAllowSearchIndexing(false),
  gtagMeasurementId: null,
  firebaseConfig: null
};
