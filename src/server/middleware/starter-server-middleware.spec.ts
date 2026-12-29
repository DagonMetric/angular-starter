import type { NextFunction, Request, Response } from 'express';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';

import {
  htmlCacheControlMiddleware,
  isHashedStaticAsset,
  setStaticAssetCacheHeaders
} from './cache-control.middleware';
import {
  DEFAULT_BROTLI_QUALITY,
  appendVaryAcceptEncoding,
  compressBuffer,
  compressBufferAsync,
  createCompressionMiddleware,
  createVaryAcceptEncodingMiddleware,
  hasNoTransformDirective,
  isCompressibleContentType,
  selectCompressionEncoding,
  shouldCompressResponse
} from './compression.middleware';
import { createErrorHandlerMiddleware } from './error-handler.middleware';
import {
  discoverBuiltCriticalFonts,
  discoverBuiltLocaleChunks,
  extractTopToolbarLogoPreloads,
  optimizeHtmlHead
} from './html-head.middleware';
import { createRedirectsMiddleware } from './redirects.middleware';
import {
  CSP_NONCE_PLACEHOLDER,
  applyCspNonceToHtml,
  buildAnalyticsCspAllowlist,
  buildContentSecurityPolicy,
  createSecurityHeadersMiddleware,
  generateCspNonce,
  isHttpsRequest,
  resolveRuntimeAllowSearchIndexing,
  resolveRuntimeAllowedHosts
} from './security-headers.middleware';
import {
  createSeoFilesMiddleware,
  resolveRuntimeSiteUrl,
  rewriteRobotsTxtSiteUrl,
  rewriteSitemapXmlSiteUrl
} from './seo-files.middleware';

function createMockResponse(): {
  res: Response;
  headers: Map<string, string>;
  redirectCalls: { status: number; url: string }[];
  sent: { status: number; body: string } | null;
} {
  const headers = new Map<string, string>();
  const redirectCalls: { status: number; url: string }[] = [];
  let statusCode = 200;
  let sent: { status: number; body: string } | null = null;

  const res = {
    locals: {},
    headersSent: false,
    getHeader: (name: string) => headers.get(name.toLowerCase()),
    setHeader: (name: string, value: string) => {
      headers.set(name.toLowerCase(), value);
    },
    redirect: (status: number, url: string) => {
      redirectCalls.push({ status, url });
    },
    status: (code: number) => {
      statusCode = code;
      return res;
    },
    send: (body: string) => {
      sent = { status: statusCode, body };
      return res;
    },
    json: (body: unknown) => {
      sent = { status: statusCode, body: JSON.stringify(body) };
      return res;
    }
  } as unknown as Response;

  return {
    res,
    headers,
    redirectCalls,
    get sent() {
      return sent;
    }
  };
}

function createMockRequest(options: {
  method?: string;
  path?: string;
  originalUrl?: string;
  secure?: boolean;
  forwardedProto?: string;
  host?: string;
  forwardedHost?: string;
  accept?: string;
}): Request {
  const headerMap: Record<string, string | undefined> = {
    'x-forwarded-proto': options.forwardedProto,
    host: options.host,
    'x-forwarded-host': options.forwardedHost,
    accept: options.accept
  };

  return {
    method: options.method ?? 'GET',
    path: options.path ?? '/',
    originalUrl: options.originalUrl ?? options.path ?? '/',
    secure: options.secure ?? false,
    get: (header: string) => headerMap[header.toLowerCase()]
  } as unknown as Request;
}

describe('Express SSR middleware', () => {
  it('sets immutable cache headers only for hashed static assets and must-revalidate for unhashed files', () => {
    expect(isHashedStaticAsset('/dist/app/browser/main-XRHUH36B.js')).toBe(true);
    expect(isHashedStaticAsset('/dist/app/browser/chunk-D5AsU-ky.js')).toBe(true);
    expect(isHashedStaticAsset('/dist/app/browser/chunk-_QnNhNWG.js')).toBe(true);
    expect(isHashedStaticAsset('C:\\dist\\app\\browser\\styles-DSFSI7MX.css')).toBe(true);
    expect(isHashedStaticAsset('/dist/app/browser/styles-aB12cD34.css')).toBe(true);
    expect(isHashedStaticAsset('/dist/app/browser/media/material-symbols-outlined-JELYGMGR.woff2')).toBe(true);
    expect(isHashedStaticAsset('/dist/app/browser/appearance-init-2A60A950.js')).toBe(true);
    expect(isHashedStaticAsset('/dist/app/browser/manifest.webmanifest')).toBe(false);
    expect(isHashedStaticAsset('/dist/app/browser/robots.txt')).toBe(false);
    expect(isHashedStaticAsset('/dist/app/browser/images/wordmark-logo-22h.svg')).toBe(false);
    expect(isHashedStaticAsset('/dist/app/browser/images/my-hero-headline.png')).toBe(false);

    const hashed = createMockResponse();
    setStaticAssetCacheHeaders(hashed.res, '/dist/app/browser/main-XRHUH36B.js');
    expect(hashed.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');

    const unhashedImage = createMockResponse();
    setStaticAssetCacheHeaders(unhashedImage.res, '/dist/app/browser/images/wordmark-logo-22h.svg');
    expect(unhashedImage.headers.get('cache-control')).toBe('public, max-age=3600, stale-while-revalidate=86400');

    const unhashedFont = createMockResponse();
    setStaticAssetCacheHeaders(unhashedFont.res, '/dist/app/browser/fonts/inter.woff2');
    expect(unhashedFont.headers.get('cache-control')).toBe('public, max-age=604800, stale-while-revalidate=2592000');

    const unhashed = createMockResponse();
    setStaticAssetCacheHeaders(unhashed.res, '/dist/app/browser/manifest.webmanifest');
    expect(unhashed.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate');
  });

  it('sets default HTML no-store Cache-Control header when absent to protect per-request CSP nonces', () => {
    const { res, headers } = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;

    htmlCacheControlMiddleware(createMockRequest({}), res, next);
    expect(headers.get('cache-control')).toBe('private, no-store');
    expect(next).toHaveBeenCalledTimes(1);

    res.setHeader('Cache-Control', 'no-store');
    htmlCacheControlMiddleware(createMockRequest({}), res, next);
    expect(headers.get('cache-control')).toBe('no-store');
  });

  it('redirects matching paths with status and preserved query string, and passes through unmatched paths', () => {
    const middleware = createRedirectsMiddleware([
      { from: '/old-about', to: '/about' },
      { from: '/temp', to: '/home', status: 302, preserveQuery: false },
      { from: '/cookies', to: '/privacy#cookies-and-similar-technologies' }
    ]);

    const first = createMockResponse();
    const next1 = vi.fn() as unknown as NextFunction;
    middleware(createMockRequest({ path: '/old-about/', originalUrl: '/old-about/?lang=my' }), first.res, next1);
    expect(first.redirectCalls).toEqual([{ status: 301, url: '/about?lang=my' }]);
    expect(next1).not.toHaveBeenCalled();

    const fragmentRedirect = createMockResponse();
    const nextFragment = vi.fn() as unknown as NextFunction;
    middleware(
      createMockRequest({ path: '/cookies', originalUrl: '/cookies?utm_source=app' }),
      fragmentRedirect.res,
      nextFragment
    );
    expect(fragmentRedirect.redirectCalls).toEqual([
      { status: 301, url: '/privacy?utm_source=app#cookies-and-similar-technologies' }
    ]);
    expect(nextFragment).not.toHaveBeenCalled();

    const second = createMockResponse();
    const next2 = vi.fn() as unknown as NextFunction;
    middleware(createMockRequest({ path: '/temp', originalUrl: '/temp?foo=1' }), second.res, next2);
    expect(second.redirectCalls).toEqual([{ status: 302, url: '/home' }]);

    const third = createMockResponse();
    const next3 = vi.fn() as unknown as NextFunction;
    middleware(createMockRequest({ path: '/about' }), third.res, next3);
    expect(third.redirectCalls).toEqual([]);
    expect(next3).toHaveBeenCalledTimes(1);

    const trailingSlash = createMockResponse();
    const next4 = vi.fn() as unknown as NextFunction;
    middleware(createMockRequest({ path: '/about/', originalUrl: '/about/?utm=1' }), trailingSlash.res, next4);
    expect(trailingSlash.redirectCalls).toEqual([{ status: 301, url: '/about?utm=1' }]);
    expect(next4).not.toHaveBeenCalled();

    const openRedirectGuard = createMockResponse();
    const next5 = vi.fn() as unknown as NextFunction;
    middleware(
      createMockRequest({ path: '//evil.example/', originalUrl: '//evil.example/' }),
      openRedirectGuard.res,
      next5
    );
    expect(openRedirectGuard.redirectCalls).toEqual([]);
    expect(next5).toHaveBeenCalledTimes(1);

    const backslashRedirectGuard = createMockResponse();
    const next6 = vi.fn() as unknown as NextFunction;
    middleware(
      createMockRequest({ path: '/\\evil.example/path/', originalUrl: '/\\evil.example/path/' }),
      backslashRedirectGuard.res,
      next6
    );
    expect(backslashRedirectGuard.redirectCalls).toEqual([]);
    expect(next6).toHaveBeenCalledTimes(1);
  });

  it('generates CSP nonces, applies placeholders, detects HTTPS, and sets security headers', () => {
    const nonce = generateCspNonce();
    expect(nonce.length).toBeGreaterThan(10);

    expect(
      applyCspNonceToHtml(
        `<script nonce="${CSP_NONCE_PLACEHOLDER}"></script><app-root ngCspNonce="${CSP_NONCE_PLACEHOLDER}"></app-root><p>${CSP_NONCE_PLACEHOLDER}</p>`,
        'abc123'
      )
    ).toBe(`<script nonce="abc123"></script><app-root ngCspNonce="abc123"></app-root><p>${CSP_NONCE_PLACEHOLDER}</p>`);

    const prodCsp = buildContentSecurityPolicy({ nonce: 'abc123', upgradeInsecureRequests: true });
    expect(prodCsp).toContain("'nonce-abc123'");
    expect(prodCsp).toContain("font-src 'self'");
    expect(prodCsp).toContain("worker-src 'self'");
    expect(prodCsp).not.toContain('blob:');
    expect(prodCsp).not.toContain('fonts.googleapis.com');
    expect(prodCsp).not.toContain('fonts.gstatic.com');
    expect(prodCsp).toContain('firebase-js-sdk-policy');
    expect(prodCsp).toContain("require-trusted-types-for 'script'");
    expect(prodCsp).toContain('upgrade-insecure-requests');

    const noTtCsp = buildContentSecurityPolicy({ nonce: 'abc123', trustedTypes: false });
    expect(noTtCsp).not.toContain('trusted-types');
    expect(noTtCsp).not.toContain('require-trusted-types-for');

    const devCsp = buildContentSecurityPolicy({ isDev: true });
    expect(devCsp).toContain("worker-src 'self' blob:");
    expect(devCsp).toContain("connect-src 'self' ws: wss:");

    expect(isHttpsRequest(createMockRequest({ secure: true }))).toBe(true);
    expect(isHttpsRequest(createMockRequest({ forwardedProto: 'https, http' }))).toBe(true);
    expect(isHttpsRequest(createMockRequest({ forwardedProto: 'http' }))).toBe(false);

    const { res, headers } = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;
    createSecurityHeadersMiddleware()(createMockRequest({ forwardedProto: 'https' }), res, next);

    expect(typeof res.locals['cspNonce']).toBe('string');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('x-frame-options')).toBe('DENY');
    expect(headers.get('strict-transport-security')).toContain('max-age=31536000');
    expect(headers.get('content-security-policy')).toContain(`'nonce-${String(res.locals['cspNonce'])}'`);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('builds analytics CSP allowlist only for enabled providers', () => {
    expect(buildAnalyticsCspAllowlist({})).toEqual({});

    const gtagCsp = buildAnalyticsCspAllowlist({ enableGtag: true });
    expect(gtagCsp.scriptSrc).toContain('https://www.googletagmanager.com');
    expect(gtagCsp.connectSrc).toContain('https://*.google-analytics.com');
    expect(gtagCsp.connectSrc).not.toContain('https://firebaseinstallations.googleapis.com');

    const firebaseCsp = buildAnalyticsCspAllowlist({ enableFirebaseAnalytics: true });
    expect(firebaseCsp.connectSrc).toContain('https://firebaseinstallations.googleapis.com');
    expect(firebaseCsp.connectSrc).toContain('https://firebase.googleapis.com');

    const policy = buildContentSecurityPolicy({ ...gtagCsp, nonce: 'testnonce' });
    expect(policy).toContain('https://www.googletagmanager.com');
    expect(policy).toContain('https://*.google-analytics.com');
  });

  it('sets X-Robots-Tag header only when allowSearchIndexing is false', () => {
    const allowed = createMockResponse();
    const nextAllowed = vi.fn() as unknown as NextFunction;
    createSecurityHeadersMiddleware({ allowSearchIndexing: true })(createMockRequest({}), allowed.res, nextAllowed);
    expect(allowed.headers.get('x-robots-tag')).toBeUndefined();
    expect(nextAllowed).toHaveBeenCalledTimes(1);

    const blocked = createMockResponse();
    const nextBlocked = vi.fn() as unknown as NextFunction;
    createSecurityHeadersMiddleware({ allowSearchIndexing: false })(createMockRequest({}), blocked.res, nextBlocked);
    expect(blocked.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(nextBlocked).toHaveBeenCalledTimes(1);
  });

  it('resolves runtime ALLOW_SEARCH_INDEXING env override with fallback to default', () => {
    expect(resolveRuntimeAllowSearchIndexing(true, undefined)).toBe(true);
    expect(resolveRuntimeAllowSearchIndexing(false, '')).toBe(false);
    expect(resolveRuntimeAllowSearchIndexing(true, 'false')).toBe(false);
    expect(resolveRuntimeAllowSearchIndexing(true, '0')).toBe(false);
    expect(resolveRuntimeAllowSearchIndexing(false, 'true')).toBe(true);
    expect(resolveRuntimeAllowSearchIndexing(false, '1')).toBe(true);
    expect(resolveRuntimeAllowSearchIndexing(true, 'invalid')).toBe(true);
  });

  it('resolves runtime allowedHosts from SITE_URL hostname and NG_ALLOWED_HOSTS env without duplicates', () => {
    expect(resolveRuntimeAllowedHosts('https://myapp.example.com/path', undefined)).toEqual(['myapp.example.com']);
    expect(
      resolveRuntimeAllowedHosts(
        'https://myapp.example.com',
        'staging.example.com, myapp.example.com, my-app--proj.us-central1.hosted.app, '
      )
    ).toEqual(['staging.example.com', 'myapp.example.com', 'my-app--proj.us-central1.hosted.app']);
    expect(resolveRuntimeAllowedHosts('http://localhost:4200', undefined)).toEqual(['localhost']);
    expect(resolveRuntimeAllowedHosts('ftp://invalid.example.com', '127.0.0.1')).toEqual(['127.0.0.1']);
    expect(resolveRuntimeAllowedHosts('not-a-url', '')).toEqual([]);
  });

  it('resolves runtime SITE_URL env override and serves rewritten robots.txt and sitemap.xml', () => {
    expect(resolveRuntimeSiteUrl('https://default.example.com/', undefined)).toBe('https://default.example.com');
    expect(resolveRuntimeSiteUrl('https://default.example.com', 'https://staging.example.com///')).toBe(
      'https://staging.example.com'
    );
    expect(resolveRuntimeSiteUrl('https://default.example.com', 'ftp://invalid.example.com')).toBe(
      'https://default.example.com'
    );
    expect(resolveRuntimeSiteUrl('https://default.example.com', 'not-a-url')).toBe('https://default.example.com');

    expect(
      rewriteRobotsTxtSiteUrl(
        'User-agent: *\nSitemap: https://old.example.com/sitemap.xml\n',
        'https://new.example.com/'
      )
    ).toBe('User-agent: *\nSitemap: https://new.example.com/sitemap.xml\n');

    expect(
      rewriteSitemapXmlSiteUrl(
        '<url><loc>https://old.example.com/about</loc><xhtml:link href="https://old.example.com/my/about" /></url>',
        'http://localhost:4200'
      )
    ).toBe('<url><loc>http://localhost:4200/about</loc><xhtml:link href="http://localhost:4200/my/about" /></url>');

    const files = new Map<string, string>([
      ['robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: https://old.example.com/sitemap.xml\n'],
      [
        'sitemap.xml',
        '<urlset><url><loc>https://old.example.com/</loc><xhtml:link href="https://old.example.com/my" /></url></urlset>'
      ]
    ]);

    const middleware = createSeoFilesMiddleware({
      browserDistFolder: '/dist/app/browser',
      siteUrl: 'https://staging.example.com/',
      readFile: (filePath) => {
        if (filePath.endsWith('robots.txt')) {
          return files.get('robots.txt') ?? null;
        }
        if (filePath.endsWith('sitemap.xml')) {
          return files.get('sitemap.xml') ?? null;
        }
        return null;
      }
    });

    const robotsRes = createMockResponse();
    const robotsNext = vi.fn() as unknown as NextFunction;
    middleware(createMockRequest({ path: '/robots.txt' }), robotsRes.res, robotsNext);
    expect(robotsNext).not.toHaveBeenCalled();
    expect(robotsRes.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(robotsRes.headers.get('cache-control')).toBe('public, max-age=3600, stale-while-revalidate=86400');
    expect(robotsRes.sent).toEqual({
      status: 200,
      body: 'User-agent: *\nAllow: /\n\nSitemap: https://staging.example.com/sitemap.xml\n'
    });

    const sitemapRes = createMockResponse();
    const sitemapNext = vi.fn() as unknown as NextFunction;
    middleware(createMockRequest({ path: '/sitemap.xml' }), sitemapRes.res, sitemapNext);
    expect(sitemapNext).not.toHaveBeenCalled();
    expect(sitemapRes.headers.get('content-type')).toBe('application/xml; charset=utf-8');
    expect(sitemapRes.headers.get('cache-control')).toBe('public, max-age=3600, stale-while-revalidate=86400');
    expect(sitemapRes.sent).toEqual({
      status: 200,
      body: '<urlset><url><loc>https://staging.example.com/</loc><xhtml:link href="https://staging.example.com/my" /></url></urlset>'
    });

    const otherRes = createMockResponse();
    const otherNext = vi.fn() as unknown as NextFunction;
    middleware(createMockRequest({ path: '/about' }), otherRes.res, otherNext);
    expect(otherNext).toHaveBeenCalledTimes(1);
    expect(otherRes.sent).toBeNull();
  });

  it('redirects www alias host to canonicalHost when configured while ignoring localhost', () => {
    const middleware = createRedirectsMiddleware([], { canonicalHost: 'example.com' });

    const wwwRes = createMockResponse();
    const next1 = vi.fn() as unknown as NextFunction;
    middleware(
      createMockRequest({
        host: 'www.example.com',
        forwardedProto: 'https',
        path: '/about/',
        originalUrl: '/about/?ref=nav'
      }),
      wwwRes.res,
      next1
    );
    expect(wwwRes.redirectCalls).toEqual([{ status: 301, url: 'https://example.com/about?ref=nav' }]);
    expect(next1).not.toHaveBeenCalled();

    const apexRes = createMockResponse();
    const next2 = vi.fn() as unknown as NextFunction;
    middleware(createMockRequest({ host: 'example.com', path: '/about' }), apexRes.res, next2);
    expect(apexRes.redirectCalls).toEqual([]);
    expect(next2).toHaveBeenCalledTimes(1);
  });

  it('supports Trusted Types, strict modern script-src, report-only CSP, CORP, and HSTS preload options', () => {
    const strictCsp = buildContentSecurityPolicy({
      nonce: 'abc123',
      legacyScriptFallback: false,
      trustedTypes: true,
      reportTo: 'csp-endpoint'
    });
    expect(strictCsp).toContain("script-src 'nonce-abc123' 'strict-dynamic';");
    expect(strictCsp).toContain(
      'trusted-types angular angular#bundler angular#components app#seo-json-ld app#gtag firebase-js-sdk-policy goog#html'
    );
    expect(strictCsp).toContain("require-trusted-types-for 'script'");
    expect(strictCsp).toContain('report-to csp-endpoint');

    const { res, headers } = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;
    createSecurityHeadersMiddleware({
      reportOnly: true,
      reportingEndpoints: 'csp-endpoint="https://reports.example.test/csp"',
      hstsPreload: true,
      crossOriginResourcePolicy: 'same-origin'
    })(createMockRequest({ forwardedProto: 'https' }), res, next);

    expect(headers.get('content-security-policy')).toBeUndefined();
    expect(headers.get('content-security-policy-report-only')).toContain("'nonce-");
    expect(headers.get('reporting-endpoints')).toBe('csp-endpoint="https://reports.example.test/csp"');
    expect(headers.get('cross-origin-resource-policy')).toBe('same-origin');
    expect(headers.get('strict-transport-security')).toBe('max-age=31536000; includeSubDomains; preload');
    expect(headers.get('permissions-policy')).toContain('payment=()');
    expect(headers.get('permissions-policy')).toContain('accelerometer=()');
    expect(headers.get('permissions-policy')).not.toContain('browsing-topics');
    expect(headers.get('permissions-policy')).toContain('display-capture=()');
  });

  it('selects Brotli/Gzip encodings using q-values, compresses buffers sync & async, and appends Vary: Accept-Encoding', async () => {
    expect(selectCompressionEncoding('gzip, deflate, br')).toBe('br');
    expect(selectCompressionEncoding('gzip, deflate')).toBe('gzip');
    expect(selectCompressionEncoding('br;q=0.5, gzip;q=1.0')).toBe('gzip');
    expect(selectCompressionEncoding('br;q=0.8, gzip;q=0.8')).toBe('br');
    expect(selectCompressionEncoding('br;q=0, gzip')).toBe('gzip');
    expect(selectCompressionEncoding('br;q=0, gzip;q=0')).toBeNull();
    expect(selectCompressionEncoding('br;q=invalid, gzip;q=0.5')).toBe('gzip');
    expect(selectCompressionEncoding(undefined)).toBeNull();

    expect(isCompressibleContentType('text/html; charset=utf-8')).toBe(true);
    expect(isCompressibleContentType('application/javascript')).toBe(true);
    expect(isCompressibleContentType('application/ld+json')).toBe(true);
    expect(isCompressibleContentType('image/svg+xml')).toBe(true);
    expect(isCompressibleContentType('text/event-stream')).toBe(false);
    expect(isCompressibleContentType('font/woff2')).toBe(false);
    expect(isCompressibleContentType('image/png')).toBe(false);
    expect(isCompressibleContentType(undefined)).toBe(false);

    expect(hasNoTransformDirective('public, no-transform')).toBe(true);
    expect(hasNoTransformDirective('private, no-store')).toBe(false);

    expect(shouldCompressResponse('text/html', 2048)).toBe(true);
    expect(shouldCompressResponse('text/html', 256)).toBe(false);
    expect(shouldCompressResponse('text/html', 2048, { disabled: true })).toBe(false);
    expect(shouldCompressResponse('text/html', 2048, {}, 'public, no-transform')).toBe(false);

    expect(DEFAULT_BROTLI_QUALITY).toBe(5);
    const payload = Buffer.from('<html><body>' + 'hello world '.repeat(200) + '</body></html>', 'utf8');
    expect(compressBuffer(payload, 'br').byteLength).toBeLessThan(payload.byteLength);
    expect(compressBuffer(payload, 'gzip').byteLength).toBeLessThan(payload.byteLength);
    expect(compressBuffer(payload, 'br').byteLength).toBeLessThanOrEqual(compressBuffer(payload, 'gzip').byteLength);

    const asyncBr = await compressBufferAsync(payload, 'br');
    const asyncGzip = await compressBufferAsync(payload, 'gzip');
    expect(brotliDecompressSync(asyncBr).toString('utf8')).toBe(payload.toString('utf8'));
    expect(gunzipSync(asyncGzip).toString('utf8')).toBe(payload.toString('utf8'));

    const { res, headers } = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;
    createVaryAcceptEncodingMiddleware()(createMockRequest({}), res, next);
    expect(headers.get('vary')).toBe('Accept-Encoding');
    // Calling again should not duplicate Accept-Encoding
    appendVaryAcceptEncoding(res);
    expect(headers.get('vary')).toBe('Accept-Encoding');
    res.setHeader('Vary', 'Origin');
    appendVaryAcceptEncoding(res);
    expect(headers.get('vary')).toBe('Origin, Accept-Encoding');
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('streams Brotli/Gzip compression with Weak ETag, backpressure, and HTTP edge-case guards', async () => {
    const createStreamPair = (options: {
      method?: string;
      statusCode?: number;
      acceptEncoding?: string;
      contentType?: string;
      cacheControl?: string;
      contentEncoding?: string;
      etag?: string;
    }) => {
      const headers = new Map<string, string | number | readonly string[]>();
      if (options.contentType) {
        headers.set('content-type', options.contentType);
      }
      if (options.cacheControl) {
        headers.set('cache-control', options.cacheControl);
      }
      if (options.contentEncoding) {
        headers.set('content-encoding', options.contentEncoding);
      }
      if (options.etag) {
        headers.set('etag', options.etag);
      }

      const chunks: Buffer[] = [];
      const listeners = new Map<string, (() => void)[]>();
      let writableEnded = false;
      let headersSent = false;

      const req = {
        method: options.method ?? 'GET',
        get: (name: string) => (name.toLowerCase() === 'accept-encoding' ? options.acceptEncoding : undefined)
      } as unknown as Request;

      const res = {
        statusCode: options.statusCode ?? 200,
        get writableEnded() {
          return writableEnded;
        },
        get headersSent() {
          return headersSent;
        },
        getHeader: (name: string) => headers.get(name.toLowerCase()),
        setHeader: (name: string, value: string | number | readonly string[]) => {
          if (headersSent) {
            throw new Error('ERR_HTTP_HEADERS_SENT');
          }
          headers.set(name.toLowerCase(), value);
          return res;
        },
        removeHeader: (name: string) => {
          if (headersSent) {
            throw new Error('ERR_HTTP_HEADERS_SENT');
          }
          headers.delete(name.toLowerCase());
        },
        flushHeaders: () => {
          headersSent = true;
        },
        writeHead: (statusCode: number) => {
          res.statusCode = statusCode;
          headersSent = true;
          return res;
        },
        once: (event: string, listener: () => void) => {
          const list = listeners.get(event) ?? [];
          list.push(listener);
          listeners.set(event, list);
          return res;
        },
        emit: (event: string) => {
          const list = listeners.get(event) ?? [];
          listeners.delete(event);
          for (const listener of list) {
            listener();
          }
          return list.length > 0;
        },
        write: (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          return true;
        },
        end: (chunk?: Buffer | string) => {
          if (chunk !== undefined && typeof chunk !== 'function') {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          writableEnded = true;
          res.emit('finish');
          return res;
        }
      } as unknown as Response;

      return { req, res, headers, chunks };
    };

    const middleware = createCompressionMiddleware({ thresholdBytes: 100 });

    // Brotli streaming + strong ETag weakening
    const brPayload = '<html><body>' + 'Angular Starter SSR HTML '.repeat(40) + '</body></html>';
    const brPair = createStreamPair({
      acceptEncoding: 'gzip, br',
      contentType: 'text/html; charset=utf-8',
      etag: '"abc123"'
    });
    await new Promise<void>((resolve) => {
      middleware(brPair.req, brPair.res, () => {
        brPair.res.end(brPayload, () => {
          resolve();
        });
      });
    });
    expect(brPair.headers.get('content-encoding')).toBe('br');
    expect(brPair.headers.get('vary')).toBe('Accept-Encoding');
    expect(brPair.headers.get('etag')).toBe('W/"abc123"');
    const brCompressed = Buffer.concat(brPair.chunks);
    expect(brCompressed.byteLength).toBeLessThan(Buffer.byteLength(brPayload));
    expect(brotliDecompressSync(brCompressed).toString('utf8')).toBe(brPayload);

    // Gzip streaming when client prefers gzip via q-value
    const gzipPayload = '{"message":"' + 'hello '.repeat(50) + '"}';
    const gzipPair = createStreamPair({
      acceptEncoding: 'br;q=0.5, gzip;q=1.0',
      contentType: 'application/json'
    });
    await new Promise<void>((resolve) => {
      middleware(gzipPair.req, gzipPair.res, () => {
        gzipPair.res.end(gzipPayload, () => {
          resolve();
        });
      });
    });
    expect(gzipPair.headers.get('content-encoding')).toBe('gzip');
    expect(gunzipSync(Buffer.concat(gzipPair.chunks)).toString('utf8')).toBe(gzipPayload);

    // Skips payloads below threshold, already-encoded responses, no-transform, and HEAD requests
    const smallPair = createStreamPair({ acceptEncoding: 'br', contentType: 'application/json' });
    middleware(smallPair.req, smallPair.res, () => {
      smallPair.res.end('{"ok":true}');
    });
    expect(smallPair.headers.get('content-encoding')).toBeUndefined();

    const preEncodedPair = createStreamPair({
      acceptEncoding: 'br',
      contentType: 'text/html',
      contentEncoding: 'br'
    });
    middleware(preEncodedPair.req, preEncodedPair.res, () => {
      preEncodedPair.res.end(brPayload);
    });
    expect(Buffer.concat(preEncodedPair.chunks).toString('utf8')).toBe(brPayload);

    const noTransformPair = createStreamPair({
      acceptEncoding: 'br',
      contentType: 'text/html',
      cacheControl: 'public, no-transform'
    });
    middleware(noTransformPair.req, noTransformPair.res, () => {
      noTransformPair.res.end(brPayload);
    });
    expect(noTransformPair.headers.get('content-encoding')).toBeUndefined();

    // flushHeaders() before write() (as called by @angular/ssr writeResponseToNodeResponse) decides compression safely
    const flushPair = createStreamPair({ acceptEncoding: 'br', contentType: 'text/html; charset=utf-8' });
    await new Promise<void>((resolve) => {
      middleware(flushPair.req, flushPair.res, () => {
        flushPair.res.flushHeaders();
        flushPair.res.write(brPayload);
        flushPair.res.end(() => {
          resolve();
        });
      });
    });
    expect(flushPair.headers.get('content-encoding')).toBe('br');
    expect(brotliDecompressSync(Buffer.concat(flushPair.chunks)).toString('utf8')).toBe(brPayload);

    // Skips 206 Partial Content and text/event-stream
    const partialPair = createStreamPair({
      statusCode: 206,
      acceptEncoding: 'br',
      contentType: 'text/plain'
    });
    middleware(partialPair.req, partialPair.res, () => {
      partialPair.res.end(brPayload);
    });
    expect(partialPair.headers.get('content-encoding')).toBeUndefined();

    const ssePair = createStreamPair({
      acceptEncoding: 'br',
      contentType: 'text/event-stream'
    });
    middleware(ssePair.req, ssePair.res, () => {
      ssePair.res.end('data: ping\n\n'.repeat(20));
    });
    expect(ssePair.headers.get('content-encoding')).toBeUndefined();

    // Multi-chunk streaming backpressure handling
    const chunkText = 'Angular Starter multi-chunk payload content. '.repeat(1000);
    const multiPair = createStreamPair({ acceptEncoding: 'br', contentType: 'text/html; charset=utf-8' });
    await new Promise<void>((resolve) => {
      middleware(multiPair.req, multiPair.res, () => {
        let index = 0;
        const writeNext = (): void => {
          while (index < 5) {
            index += 1;
            if (!multiPair.res.write(chunkText)) {
              multiPair.res.once('drain', writeNext);
              return;
            }
          }
          multiPair.res.end(() => {
            resolve();
          });
        };
        writeNext();
      });
    });
    expect(brotliDecompressSync(Buffer.concat(multiPair.chunks)).toString('utf8')).toBe(chunkText.repeat(5));
  });

  it('handles unhandled SSR errors safely without leaking stack traces in production', () => {
    const onError = vi.fn();
    const prodHandler = createErrorHandlerMiddleware({ isDev: false, onError });
    const prodRes = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;

    prodHandler(new Error('DB secret failed'), createMockRequest({}), prodRes.res, next);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(prodRes.headers.get('cache-control')).toBe('no-store');
    expect(prodRes.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(prodRes.sent).toEqual({ status: 500, body: 'Internal Server Error' });

    const devHandler = createErrorHandlerMiddleware({ isDev: true });
    const jsonRes = createMockResponse();
    devHandler(
      Object.assign(new Error('Validation failed'), { status: 400 }),
      createMockRequest({ accept: 'application/json' }),
      jsonRes.res,
      next
    );
    expect(jsonRes.sent).toEqual({
      status: 400,
      body: JSON.stringify({ error: 'Validation failed', status: 400 })
    });
  });

  it('discovers built critical fonts (static 400+600 & variable wght), locale i18n chunks, and optimizes SSR HTML head', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'angular-starter-html-head-'));
    try {
      const mediaDir = join(tempDir, 'media');
      mkdirSync(mediaDir, { recursive: true });
      writeFileSync(join(mediaDir, 'material-symbols-outlined-ABCD1234.woff2'), 'icons');
      writeFileSync(join(mediaDir, 'inter-latin-400-normal-EFGH5678.woff2'), 'latin');
      writeFileSync(join(mediaDir, 'inter-latin-600-normal-EFGH6000.woff2'), 'latin600');
      writeFileSync(join(mediaDir, 'noto-sans-myanmar-myanmar-400-normal-IJKL9012.woff2'), 'myanmar');
      writeFileSync(join(mediaDir, 'noto-sans-myanmar-myanmar-600-normal-IJKL6000.woff2'), 'myanmar600');
      writeFileSync(join(tempDir, 'chunk-MYI18N01.js'), 'export const MY_TRANSLATIONS = {};');
      writeFileSync(join(tempDir, 'main-MAIN0001.js'), 'import("./chunk-MYI18N01.js").then(m=>m.MY_TRANSLATIONS)');

      const fonts = discoverBuiltCriticalFonts(tempDir);
      expect(fonts).toEqual({
        icons: '/media/material-symbols-outlined-ABCD1234.woff2',
        latin: '/media/inter-latin-400-normal-EFGH5678.woff2',
        latinHeading: '/media/inter-latin-600-normal-EFGH6000.woff2',
        myanmar: '/media/noto-sans-myanmar-myanmar-400-normal-IJKL9012.woff2',
        myanmarHeading: '/media/noto-sans-myanmar-myanmar-600-normal-IJKL6000.woff2'
      });

      const localeChunks = discoverBuiltLocaleChunks(tempDir);
      expect(localeChunks).toEqual({ myanmarI18n: '/chunk-MYI18N01.js' });

      const inlineScript = '<script nonce="__CSP_NONCE__">window.__init=1;</script>';
      const rawMyHtml = [
        '<!doctype html><html lang="my"><head>',
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        inlineScript,
        '<style ng-app-id="ng">body{color:red}</style>',
        '<meta name="description" content="Myanmar desc">',
        '<meta property="og:title" content="Myanmar Title">',
        '<link rel="next" href="https://example.com/my?page=2">',
        '<script id="app-seo-json-ld" type="application/ld+json">{"@type":"WebPage"}</script>',
        '</head><body></body></html>'
      ].join('');

      const optimized = optimizeHtmlHead(rawMyHtml, { fonts, localeChunks, isMyanmar: true });
      expect(optimized).toContain(inlineScript);
      expect(optimized).toContain('/media/noto-sans-myanmar-myanmar-400-normal-IJKL9012.woff2');
      expect(optimized).toContain('/media/noto-sans-myanmar-myanmar-600-normal-IJKL6000.woff2');
      expect(optimized).not.toContain('/media/inter-latin-400-normal-EFGH5678.woff2');
      expect(optimized).toContain('<link rel="modulepreload" href="/chunk-MYI18N01.js">');
      expect(optimized.indexOf('rel="preload"')).toBeLessThan(optimized.indexOf('<style '));
      expect(optimized.indexOf('property="og:title"')).toBeLessThan(optimized.indexOf('<style '));
      expect(optimized.indexOf('rel="next"')).toBeLessThan(optimized.indexOf('<style '));
      expect(optimized.indexOf('id="app-seo-json-ld"')).toBeLessThan(optimized.indexOf('<style '));

      // Variable font supersedes separate 400+600 preloads
      writeFileSync(join(mediaDir, 'inter-latin-wght-normal-VAR00001.woff2'), 'latin-var');
      const variableFonts = discoverBuiltCriticalFonts(tempDir);
      expect(variableFonts.latin).toBe('/media/inter-latin-wght-normal-VAR00001.woff2');
      expect(variableFonts.latinHeading).toBeNull();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('auto-preloads configured top-toolbar brand logo (plain img and responsive picture) without duplicating existing preloads', () => {
    const emptyFonts = { icons: null, latin: null, myanmar: null };
    const plainLogoHtml = [
      '<!doctype html><html lang="en"><head>',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<link rel="preload" href="/images/hero.webp" as="image" fetchpriority="high">',
      '<style>body{}</style>',
      '</head><body>',
      '<header><img class="brand-link__logo brand-link__logo--wordmark" src="/images/wordmark-logo-22h.svg" width="128" height="22">',
      '<img class="brand-link__logo brand-link__logo--wordmark" src="/images/wordmark-logo-22h.svg" width="128" height="22"></header>',
      '<footer><img class="site-footer__logo" src="/images/footer-only.svg" width="26" height="32"></footer>',
      '</body></html>'
    ].join('');

    expect(extractTopToolbarLogoPreloads(plainLogoHtml)).toEqual([
      { href: '/images/wordmark-logo-22h.svg', type: 'image/svg+xml' }
    ]);

    const optimized = optimizeHtmlHead(plainLogoHtml, { fonts: emptyFonts });
    expect(optimized).toContain(
      '<link rel="preload" href="/images/wordmark-logo-22h.svg" as="image" type="image/svg+xml">'
    );
    expect(optimized).toContain('<link rel="preload" href="/images/hero.webp" as="image" fetchpriority="high">');
    expect(optimized).not.toContain('href="/images/footer-only.svg"');
    expect(optimized.indexOf('href="/images/wordmark-logo-22h.svg"')).toBeLessThan(optimized.indexOf('<style>'));
    // Idempotent on second pass
    expect(optimizeHtmlHead(optimized, { fonts: emptyFonts })).toBe(optimized);

    const pictureLogoHtml = [
      '<!doctype html><html lang="en"><head>',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<style>body{}</style>',
      '</head><body>',
      '<picture class="brand-link__picture">',
      '<source media="(max-width: 767.98px)" srcset="/images/logo-32h.svg" type="image/svg+xml">',
      '<img class="brand-link__logo brand-link__logo--wordmark" src="/images/wordmark-logo-22h.svg">',
      '</picture>',
      '</body></html>'
    ].join('');

    const optimizedPicture = optimizeHtmlHead(pictureLogoHtml, { fonts: emptyFonts });
    expect(optimizedPicture).toContain(
      '<link rel="preload" href="/images/logo-32h.svg" as="image" type="image/svg+xml" media="(max-width: 767.98px)">'
    );
    expect(optimizedPicture).toContain(
      '<link rel="preload" href="/images/wordmark-logo-22h.svg" as="image" type="image/svg+xml" media="not all and (max-width: 767.98px)">'
    );
    expect(optimizeHtmlHead(optimizedPicture, { fonts: emptyFonts })).toBe(optimizedPicture);
  });
});
