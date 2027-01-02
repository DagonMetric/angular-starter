import { join } from 'node:path';

import { APP_CORE_CONFIG_VALUE } from './app/config/app-core.config';
import { environment } from './environments/environment';
import { createStarterServer, startStarterServerIfMain } from './server/create-starter-server';

const { app, reqHandler } = createStarterServer({
  browserDistFolder: join(import.meta.dirname, '../browser'),
  siteUrl: APP_CORE_CONFIG_VALUE.siteUrl ?? environment.siteUrl,
  allowSearchIndexing: APP_CORE_CONFIG_VALUE.allowSearchIndexing,
  enableGtag: Boolean(environment.gtagMeasurementId?.trim()),
  enableFirebaseAnalytics: Boolean(
    environment.firebaseConfig?.apiKey.trim() &&
    environment.firebaseConfig.appId.trim() &&
    environment.firebaseConfig.measurementId?.trim()
  ),
  // Configure project-specific 301/302 URL alias redirects here (fragment-safe query ordering built in)
  redirects: []
});

startStarterServerIfMain(app, import.meta.url);

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export { reqHandler };
