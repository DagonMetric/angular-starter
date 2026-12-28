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
import {
  compressBufferAsync,
  createCompressionMiddleware,
  createVaryAcceptEncodingMiddleware,
  selectCompressionEncoding,
  shouldCompressResponse
} from './server/middleware/compression.middleware';
import { createErrorHandlerMiddleware } from './server/middleware/error-handler.middleware';
import { discoverBuiltCriticalFonts, optimizeHtmlHead } from './server/middleware/html-head.middleware';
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
const builtCriticalFonts = discoverBuiltCriticalFonts(browserDistFolder);

const siteUrl = resolveRuntimeSiteUrl(SITE_CONFIG_VALUE.siteUrl, process.env['SITE_URL']);
const allowedHosts = resolveRuntimeAllowedHosts(siteUrl, process.env['NG_ALLOWED_HOSTS']);

const app = express();
app.disable('x-powered-by');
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
 * Reusable security headers (including per-request nonce-based CSP), Vary header,
 * and zero-dependency Brotli/Gzip compression for static assets, SEO files, and API/SSR responses
 */
app.use(createVaryAcceptEncodingMiddleware());
app.use(
  createSecurityHeadersMiddleware({
    isDev: isDevMode(),
    allowSearchIndexing,
    csp: analyticsCsp
  })
);
app.use(createCompressionMiddleware({ disabled: isDevMode() }));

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
    .handle(req, { siteUrl, allowSearchIndexing })
    .then(async (response) => {
      if (!response) {
        next();
        return;
      }

      const contentType = response.headers.get('content-type') ?? '';
      const nonce = typeof res.locals['cspNonce'] === 'string' ? res.locals['cspNonce'] : undefined;

      if (nonce && contentType.includes('text/html')) {
        const isMyanmarPath = req.path === '/my' || req.path.startsWith('/my/');
        const optimizedHtml = optimizeHtmlHead(await response.text(), {
          fonts: builtCriticalFonts,
          isMyanmar: isMyanmarPath
        });
        const html = applyCspNonceToHtml(optimizedHtml, nonce);
        const headers = new Headers(response.headers);
        headers.delete('content-length');
        headers.delete('etag');
        headers.set('Cache-Control', 'private, no-store');
        if (response.status === 404) {
          headers.set('X-Robots-Tag', 'noindex, nofollow');
        }
        headers.set(
          'Content-Security-Policy',
          buildContentSecurityPolicy({
            ...analyticsCsp,
            nonce,
            isDev: isDevMode(),
            upgradeInsecureRequests: isHttpsRequest(req)
          })
        );

        if (req.method === 'HEAD') {
          headers.set('Vary', 'Accept-Encoding');
          res.status(response.status);
          headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          res.end();
          return;
        }

        const rawBuffer = Buffer.from(html, 'utf8');
        const encoding =
          !isDevMode() && shouldCompressResponse(contentType, rawBuffer.byteLength)
            ? selectCompressionEncoding(req.get('accept-encoding'))
            : null;

        if (encoding) {
          const compressed = await compressBufferAsync(rawBuffer, encoding);
          headers.set('Content-Encoding', encoding);
          headers.set('Content-Length', String(compressed.byteLength));
          headers.set('Vary', 'Accept-Encoding');
          res.status(response.status);
          headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          res.end(compressed);
          return;
        }

        const nonceResponse = new Response(html, {
          status: response.status,
          statusText: response.statusText,
          headers
        });
        return writeResponseToNodeResponse(nonceResponse, res);
      }

      if (response.status === 404) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }

      return writeResponseToNodeResponse(response, res);
    })
    .catch(next);
});

/**
 * Custom production-safe Express error handler (no stack-trace leakage, `Cache-Control: no-store`)
 */
app.use(
  createErrorHandlerMiddleware({
    isDev: isDevMode(),
    onError: (error, req) => {
      // eslint-disable-next-line no-console
      console.error(`[SSR] Unhandled error on ${req.method} ${req.originalUrl}:`, error);
    }
  })
);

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
