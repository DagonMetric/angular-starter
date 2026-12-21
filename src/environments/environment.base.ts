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
  readonly gtagMeasurementId: string | null;
  readonly firebaseConfig: FirebaseConfig | null;
}

export const BASE_ENVIRONMENT: EnvironmentConfig = {
  appVersion: '0.4.0',
  releaseDate: '2026-12-21T15:59:05Z',
  production: false,
  gtagMeasurementId: null,
  firebaseConfig: null
};
