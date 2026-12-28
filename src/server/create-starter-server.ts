import { isDevMode } from '@angular/core';
import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse
} from '@angular/ssr/node';
import express, { type Express, type Response as ExpressResponse, type Request } from 'express';
import { existsSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';

import { htmlCacheControlMiddleware, setStaticAssetCacheHeaders } from './middleware/cache-control.middleware';
import {
  appendVaryAcceptEncoding,
  compressBufferAsync,
  createCompressionMiddleware,
  createVaryAcceptEncodingMiddleware,
  selectCompressionEncoding,
  shouldCompressResponse
} from './middleware/compression.middleware';
import { createErrorHandlerMiddleware } from './middleware/error-handler.middleware';
import {
  discoverBuiltCriticalFonts,
  discoverBuiltLocaleChunks,
  optimizeHtmlHead
} from './middleware/html-head.middleware';
import {
  type RedirectRule,
  type RedirectsMiddlewareOptions,
  createRedirectsMiddleware
} from './middleware/redirects.middleware';
import {
  type ContentSecurityPolicyOptions,
  type SecurityHeadersMiddlewareOptions,
  applyCspNonceToHtml,
  buildAnalyticsCspAllowlist,
  buildContentSecurityPolicy,
  createSecurityHeadersMiddleware,
  isHttpsRequest,
  resolveRuntimeAllowSearchIndexing,
  resolveRuntimeAllowedHosts
} from './middleware/security-headers.middleware';
import { createSeoFilesMiddleware, resolveRuntimeSiteUrl } from './middleware/seo-files.middleware';

export interface StarterServerOptions {
  /** Absolute path to the built browser output directory (typically `join(import.meta.dirname, '../browser')`). */
  readonly browserDistFolder: string;
  /** Default canonical site URL (overridable at runtime via `process.env['SITE_URL']`). */
  readonly siteUrl: string;
  /** Default search indexing toggle (overridable at runtime via `process.env['ALLOW_SEARCH_INDEXING']`). Defaults to `true`. */
  readonly allowSearchIndexing?: boolean;
  /** Whether GA4 `gtag.js` CSP allowlist origins should be included. */
  readonly enableGtag?: boolean;
  /** Whether Firebase Analytics CSP allowlist origins should be included. */
  readonly enableFirebaseAnalytics?: boolean;
  /** Optional permanent/temporary URL alias redirect rules. */
  readonly redirects?: readonly RedirectRule[];
  /** Optional redirect middleware configuration (e.g. `stripTrailingSlash`, `canonicalHost`). */
  readonly redirectsOptions?: RedirectsMiddlewareOptions;
  /** Extra CSP directives merged with analytics allowlist origins. */
  readonly csp?: Omit<ContentSecurityPolicyOptions, 'nonce' | 'upgradeInsecureRequests' | 'isDev'>;
  /** Optional overrides for `createSecurityHeadersMiddleware` (e.g. `reportOnly`, `reportingEndpoints`, `hstsPreload`). */
  readonly securityHeaders?: Omit<SecurityHeadersMiddlewareOptions, 'isDev' | 'allowSearchIndexing' | 'csp'>;
  /**
   * Optional hook to register project-specific Express API routes or middleware after security headers,
   * compression, and `/healthz` — and before redirects, static files, and Angular SSR rendering.
   */
  readonly configureApp?: (app: Express) => void;
  /** Optional custom server error logger callback. */
  readonly onError?: (error: unknown, req: Request) => void;
}

export interface StarterServerInstance {
  readonly app: Express;
  readonly reqHandler: ReturnType<typeof createNodeRequestHandler>;
  readonly siteUrl: string;
  readonly allowedHosts: readonly string[];
  readonly allowSearchIndexing: boolean;
}

const MISSING_STATIC_ASSET_PATTERN =
  /\/[^/]+\.(?:js|mjs|cjs|css|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|eot|webmanifest|br|gz|php|env)$/i;

const PRECOMPRESSED_CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

function resolveSafeStaticFilePath(browserDistFolder: string, requestPath: string): string | null {
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(requestPath);
  } catch {
    return null;
  }

  if (!decodedPath.startsWith('/') || decodedPath.includes('\0') || decodedPath.includes('\\')) {
    return null;
  }

  const distRoot = resolve(browserDistFolder);
  const candidate = resolve(distRoot, `.${decodedPath}`);
  if (!candidate.startsWith(`${distRoot}${sep}`)) {
    return null;
  }

  return candidate;
}

function copyFetchHeadersToExpressResponse(headers: Headers, res: ExpressResponse): void {
  const setCookies = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];
  headers.forEach((value, key) => {
    const lowerKey = key.toLowerCase();
    if (lowerKey === 'set-cookie') {
      return;
    }
    if (lowerKey === 'vary') {
      const existing = res.getHeader('Vary');
      if (!existing) {
        res.setHeader('Vary', value);
        return;
      }
      const existingStr = Array.isArray(existing) ? existing.join(', ') : String(existing);
      const merged = [
        ...new Set(
          `${existingStr}, ${value}`
            .split(',')
            .map((token) => token.trim())
            .filter(Boolean)
        )
      ];
      res.setHeader('Vary', merged.join(', '));
      return;
    }
    res.setHeader(key, value);
  });

  if (setCookies.length > 0) {
    res.setHeader('Set-Cookie', setCookies);
  }
}

function mergeUniqueStrings(a?: readonly string[], b?: readonly string[]): readonly string[] | undefined {
  const merged = [...(a ?? []), ...(b ?? [])];
  return merged.length > 0 ? [...new Set(merged)] : undefined;
}

function mergeCspOptions(
  analyticsCsp: Omit<ContentSecurityPolicyOptions, 'nonce' | 'upgradeInsecureRequests' | 'isDev'>,
  customCsp?: Omit<ContentSecurityPolicyOptions, 'nonce' | 'upgradeInsecureRequests' | 'isDev'>
): Omit<ContentSecurityPolicyOptions, 'nonce' | 'upgradeInsecureRequests' | 'isDev'> {
  if (!customCsp) {
    return analyticsCsp;
  }

  return {
    ...analyticsCsp,
    ...customCsp,
    scriptSrc: mergeUniqueStrings(analyticsCsp.scriptSrc, customCsp.scriptSrc),
    styleSrc: mergeUniqueStrings(analyticsCsp.styleSrc, customCsp.styleSrc),
    fontSrc: mergeUniqueStrings(analyticsCsp.fontSrc, customCsp.fontSrc),
    imgSrc: mergeUniqueStrings(analyticsCsp.imgSrc, customCsp.imgSrc),
    connectSrc: mergeUniqueStrings(analyticsCsp.connectSrc, customCsp.connectSrc),
    frameSrc: mergeUniqueStrings(analyticsCsp.frameSrc, customCsp.frameSrc),
    workerSrc: mergeUniqueStrings(analyticsCsp.workerSrc, customCsp.workerSrc)
  };
}

/**
 * Builds the hardened, starter-owned Express 5 + Angular SSR server instance so derived projects
 * keep `src/server.ts` thin (~20 lines) and automatically receive upstream SSR, security, CSP,
 * compression, caching, `HEAD`, and `<head>` preload/SEO optimizations via `npm run sync:starter`.
 */
export function createStarterServer(options: StarterServerOptions): StarterServerInstance {
  const builtCriticalFonts = discoverBuiltCriticalFonts(options.browserDistFolder);
  const builtLocaleChunks = discoverBuiltLocaleChunks(options.browserDistFolder);
  const siteUrl = resolveRuntimeSiteUrl(options.siteUrl, process.env['SITE_URL']);
  const allowedHosts = resolveRuntimeAllowedHosts(siteUrl, process.env['NG_ALLOWED_HOSTS']);
  const allowSearchIndexing = resolveRuntimeAllowSearchIndexing(
    options.allowSearchIndexing ?? true,
    process.env['ALLOW_SEARCH_INDEXING']
  );

  const analyticsCsp = buildAnalyticsCspAllowlist({
    enableGtag: options.enableGtag,
    enableFirebaseAnalytics: options.enableFirebaseAnalytics
  });
  const cspOptions = mergeCspOptions(analyticsCsp, options.csp);

  const app = express();
  app.disable('x-powered-by');
  const angularApp = new AngularNodeAppEngine({ allowedHosts });

  app.use(createVaryAcceptEncodingMiddleware());
  app.use(
    createSecurityHeadersMiddleware({
      ...options.securityHeaders,
      isDev: isDevMode(),
      allowSearchIndexing,
      csp: cspOptions
    })
  );
  app.use(createCompressionMiddleware({ disabled: isDevMode() }));

  app.get('/healthz', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ status: 'ok' });
  });

  options.configureApp?.(app);

  app.use(createRedirectsMiddleware(options.redirects ?? [], options.redirectsOptions));
  app.use(createSeoFilesMiddleware({ browserDistFolder: options.browserDistFolder, siteUrl }));

  // Serve build-time pre-compressed .br (q11) / .gz (q9) sidecar assets when present (zero per-request CPU)
  app.use((req, res, next) => {
    if (isDevMode() || (req.method !== 'GET' && req.method !== 'HEAD')) {
      next();
      return;
    }

    const lowerPath = req.path.toLowerCase();
    if (lowerPath.endsWith('.html') || lowerPath.endsWith('.br') || lowerPath.endsWith('.gz')) {
      next();
      return;
    }

    const contentType = PRECOMPRESSED_CONTENT_TYPES[extname(lowerPath)];
    if (!contentType) {
      next();
      return;
    }

    const encoding = selectCompressionEncoding(req.get('accept-encoding'));
    if (!encoding) {
      next();
      return;
    }

    const originalFilePath = resolveSafeStaticFilePath(options.browserDistFolder, req.path);
    if (!originalFilePath) {
      next();
      return;
    }

    const sidecarPath = `${originalFilePath}.${encoding === 'br' ? 'br' : 'gz'}`;
    if (!existsSync(sidecarPath)) {
      next();
      return;
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Encoding', encoding);
    appendVaryAcceptEncoding(res);
    setStaticAssetCacheHeaders(res, originalFilePath);
    res.sendFile(sidecarPath, (err) => {
      if (err) {
        next(err);
      }
    });
  });

  const staticFilesMiddleware = express.static(options.browserDistFolder, {
    index: false,
    redirect: false,
    setHeaders: setStaticAssetCacheHeaders
  });

  app.use((req, res, next) => {
    const lowerPath = req.path.toLowerCase();
    if (lowerPath.endsWith('.html') || lowerPath.endsWith('.br') || lowerPath.endsWith('.gz')) {
      next();
      return;
    }
    staticFilesMiddleware(req, res, (err?: unknown) => {
      if (err) {
        next(err);
        return;
      }
      if ((req.method === 'GET' || req.method === 'HEAD') && MISSING_STATIC_ASSET_PATTERN.test(req.path)) {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.status(404).end(req.method === 'HEAD' ? undefined : 'Not Found');
        return;
      }
      next();
    });
  });

  app.use(htmlCacheControlMiddleware);

  const cspHeaderName = options.securityHeaders?.reportOnly
    ? 'Content-Security-Policy-Report-Only'
    : 'Content-Security-Policy';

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
            localeChunks: builtLocaleChunks,
            isMyanmar: isMyanmarPath || undefined
          });
          const html = applyCspNonceToHtml(optimizedHtml, nonce);
          const headers = new Headers(response.headers);
          headers.delete('content-length');
          headers.delete('etag');
          headers.set('Cache-Control', 'private, no-store');
          if (response.status === 404) {
            headers.set('X-Robots-Tag', 'noindex, nofollow');
          }
          const existingCsp = res.getHeader(cspHeaderName);
          headers.set(
            cspHeaderName,
            typeof existingCsp === 'string'
              ? existingCsp
              : buildContentSecurityPolicy({
                  ...cspOptions,
                  nonce,
                  isDev: isDevMode(),
                  upgradeInsecureRequests: isHttpsRequest(req)
                })
          );

          if (req.method === 'HEAD') {
            res.status(response.status);
            copyFetchHeadersToExpressResponse(headers, res);
            appendVaryAcceptEncoding(res);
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
            res.status(response.status);
            copyFetchHeadersToExpressResponse(headers, res);
            appendVaryAcceptEncoding(res);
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

  app.use(
    createErrorHandlerMiddleware({
      isDev: isDevMode(),
      onError:
        options.onError ??
        ((error, req) => {
          // eslint-disable-next-line no-console
          console.error(`[SSR] Unhandled error on ${req.method} ${req.originalUrl}:`, error);
        })
    })
  );

  return {
    app,
    reqHandler: createNodeRequestHandler(app),
    siteUrl,
    allowedHosts,
    allowSearchIndexing
  };
}

/**
 * Starts the HTTP listener with graceful `SIGINT`/`SIGTERM` shutdown when `entryModuleUrl`
 * is the main entry point (or running under PM2).
 */
export function startStarterServerIfMain(app: Express, entryModuleUrl: string): void {
  if (isMainModule(entryModuleUrl) || process.env['pm_id']) {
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
}
