export interface FirebaseWebConfig {
  readonly apiKey: string;
  readonly authDomain?: string;
  readonly projectId: string;
  readonly appId: string;
  readonly measurementId?: string;
}

export interface EnvironmentConfig {
  readonly firebaseWebConfig: FirebaseWebConfig | null;
}

export const environment: EnvironmentConfig = {
  firebaseWebConfig: null
};
