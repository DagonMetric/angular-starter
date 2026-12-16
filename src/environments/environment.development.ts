import { BASE_ENVIRONMENT, type EnvironmentConfig } from './environment.base';

export type { EnvironmentConfig, FirebaseWebConfig } from './environment.base';

export const environment: EnvironmentConfig = {
  ...BASE_ENVIRONMENT,
  production: false,
  firebaseWebConfig: null
};
