declare const APP_ALLOW_SEARCH_INDEXING: boolean | undefined;

export function resolveAllowSearchIndexing(defaultValue: boolean): boolean {
  return typeof APP_ALLOW_SEARCH_INDEXING === 'boolean' ? APP_ALLOW_SEARCH_INDEXING : defaultValue;
}

export interface FirebaseConfig {
  readonly apiKey: string;
  readonly authDomain?: string;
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
  readonly allowSearchIndexing: boolean;
  readonly gtagMeasurementId: string | null;
  readonly firebaseConfig: FirebaseConfig | null;
}

export const BASE_ENVIRONMENT: EnvironmentConfig = {
  appVersion: '0.4.0',
  releaseDate: '2026-12-21T15:59:05Z',
  production: false,
  allowSearchIndexing: resolveAllowSearchIndexing(false),
  gtagMeasurementId: null,
  firebaseConfig: null
};
