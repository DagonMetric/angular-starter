import {
  BASE_ENVIRONMENT,
  type EnvironmentConfig,
  resolveAllowSearchIndexing,
  resolveSiteUrl
} from './environment.base';

export type { EnvironmentConfig, FirebaseConfig } from './environment.base';

export const environment: EnvironmentConfig = {
  ...BASE_ENVIRONMENT,
  production: true,
  siteUrl: resolveSiteUrl('https://angular-starter.dagonmetric.dev'),
  allowSearchIndexing: resolveAllowSearchIndexing(true),
  gtagMeasurementId: 'G-12JRG4XC8X',
  firebaseConfig: null
  // Uncomment to switch back to Firebase Analytics (and set gtagMeasurementId: null to avoid duplicate tracking):
  // firebaseConfig: {
  //   apiKey: 'AIzaSyCmdUHIbDtKAX74dWX_wt_9BxarcIPkYQg',
  //   authDomain: 'angular-application-starter.firebaseapp.com',
  //   projectId: 'angular-application-starter',
  //   storageBucket: 'angular-application-starter.firebasestorage.app',
  //   messagingSenderId: '58796318654',
  //   appId: '1:58796318654:web:1712b96ccc2463580923ef',
  //   measurementId: 'G-12JRG4XC8X'
  // }
};
