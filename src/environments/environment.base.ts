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
  readonly production: boolean;
  readonly gtagMeasurementId: string | null;
  readonly firebaseConfig: FirebaseConfig | null;
}

export const BASE_ENVIRONMENT: EnvironmentConfig = {
  appVersion: '0.2.3',
  production: false,
  gtagMeasurementId: null,
  firebaseConfig: {
    apiKey: 'AIzaSyCmdUHIbDtKAX74dWX_wt_9BxarcIPkYQg',
    authDomain: 'angular-application-starter.firebaseapp.com',
    projectId: 'angular-application-starter',
    storageBucket: 'angular-application-starter.firebasestorage.app',
    messagingSenderId: '58796318654',
    appId: '1:58796318654:web:07abb15d6d0105bc0923ef',
    measurementId: 'G-V2NLPTL9YE'
  }
};
