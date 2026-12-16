export interface FirebaseWebConfig {
  readonly apiKey: string;
  readonly authDomain?: string;
  readonly projectId: string;
  readonly appId: string;
  readonly measurementId?: string;
}

export interface EnvironmentConfig {
  readonly production: boolean;
  readonly gtagMeasurementId: string | null;
  readonly firebaseWebConfig: FirebaseWebConfig | null;
}

export const BASE_ENVIRONMENT: EnvironmentConfig = {
  production: false,
  gtagMeasurementId: null,
  firebaseWebConfig: null
};
