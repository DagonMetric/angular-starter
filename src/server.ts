import { isDevMode } from '@angular/core';
import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

import { SITE_CONFIG_VALUE } from './app/config/site.config';
import { environment } from './environments/environment';
import { htmlCacheControlMiddleware, setStaticAssetCacheHeaders } from './server/middleware/cache-control.middleware';
import { createRedirectsMiddleware } from './server/middleware/redirects.middleware';
import {
  applyCspNonceToHtml,
  buildAnalyticsCspAllowlist,
  buildContentSecurityPolicy,
  createSecurityHeadersMiddleware,
  isHttpsRequest,
  resolveRuntimeAllowSearchIndexing,
  resolveRuntimeAllowedHosts
} from './server/middleware/security-headers.middleware';
import { createSeoFilesMiddleware, resolveRuntimeSiteUrl } from './server/middleware/seo-files.middleware';

const browserDistFolder = join(import.meta.dirname, '../browser');

const siteUrl = resolveRuntimeSiteUrl(SITE_CONFIG_VALUE.siteUrl, process.env['SITE_URL']);
const allowedHosts = resolveRuntimeAllowedHosts(siteUrl, process.env['NG_ALLOWED_HOSTS']);

const app = express();
const angularApp = new AngularNodeAppEngine({ allowedHosts });

const analyticsCsp = buildAnalyticsCspAllowlist({
  enableGtag: Boolean(environment.gtagMeasurementId?.trim()),
  enableFirebaseAnalytics: Boolean(
    environment.firebaseConfig?.apiKey.trim() &&
    environment.firebaseConfig.appId.trim() &&
    environment.firebaseConfig.measurementId?.trim()
  )
});

const allowSearchIndexing = resolveRuntimeAllowSearchIndexing(
  SITE_CONFIG_VALUE.allowSearchIndexing,
  process.env['ALLOW_SEARCH_INDEXING']
);

/**
 * Reusable security headers (including per-request nonce-based CSP) for all responses
 */
app.use(
  createSecurityHeadersMiddleware({
    isDev: isDevMode(),
    allowSearchIndexing,
    csp: analyticsCsp
  })
);

/**
 * Lightweight health check endpoint for Cloud Run / Firebase App Hosting / load balancers
 */
app.get('/healthz', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ status: 'ok' });
});

/**
 * Optional 301/302 URL alias redirects (configure project-specific rules as needed)
 */
app.use(createRedirectsMiddleware([]));

/**
 * Serve /robots.txt and /sitemap.xml with URLs synced to the active siteUrl
 */
app.use(createSeoFilesMiddleware({ browserDistFolder, siteUrl }));

/**
 * Serve static files from /browser (skip .html files so all HTML responses pass through nonce CSP injection)
 */
const staticFilesMiddleware = express.static(browserDistFolder, {
  index: false,
  redirect: false,
  setHeaders: setStaticAssetCacheHeaders
});

app.use((req, res, next) => {
  if (req.path.toLowerCase().endsWith('.html')) {
    next();
    return;
  }
  staticFilesMiddleware(req, res, next);
});

/**
 * Default HTML revalidation cache header for SSR responses
 */
app.use(htmlCacheControlMiddleware);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then(async (response) => {
      if (!response) {
        next();
        return;
      }

      const contentType = response.headers.get('content-type') ?? '';
      const nonce = typeof res.locals['cspNonce'] === 'string' ? res.locals['cspNonce'] : undefined;

      if (nonce && contentType.includes('text/html')) {
        const html = applyCspNonceToHtml(await response.text(), nonce);
        const headers = new Headers(response.headers);
        headers.delete('content-length');
        headers.delete('etag');
        headers.set('Cache-Control', 'private, no-store');
        headers.set(
          'Content-Security-Policy',
          buildContentSecurityPolicy({
            ...analyticsCsp,
            nonce,
            isDev: isDevMode(),
            upgradeInsecureRequests: isHttpsRequest(req)
          })
        );

        const nonceResponse = new Response(html, {
          status: response.status,
          statusText: response.statusText,
          headers
        });
        return writeResponseToNodeResponse(nonceResponse, res);
      }

      return writeResponseToNodeResponse(response, res);
    })
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || '4000';
  const server = app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    // eslint-disable-next-line no-console
    console.log(`Node Express server listening on http://localhost:${port}`);
  });

  const shutdown = (): void => {
    server.closeAllConnections();
    server.close(() => {
      process.exit(0);
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
