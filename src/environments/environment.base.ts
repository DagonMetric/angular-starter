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
  readonly production: boolean;
  readonly gtagMeasurementId: string | null;
  readonly firebaseConfig: FirebaseConfig | null;
}

export const BASE_ENVIRONMENT: EnvironmentConfig = {
  production: false,
  gtagMeasurementId: null,
  firebaseConfig: {
    apiKey: 'AIzaSyDm7f_73Is6PkeScyWIntJA2Gy2sj1Y1qI',
    authDomain: 'angular-untitled-project.firebaseapp.com',
    projectId: 'angular-untitled-project',
    storageBucket: 'angular-untitled-project.firebasestorage.app',
    messagingSenderId: '437337311905',
    appId: '1:437337311905:web:a37aecae2afb001ababee0',
    measurementId: 'G-HPQ83H8Y7Y'
  }
};
