import type { NextFunction, Request, Response } from 'express';

import {
  htmlCacheControlMiddleware,
  isHashedStaticAsset,
  setStaticAssetCacheHeaders
} from './cache-control.middleware';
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
}): Request {
  return {
    method: options.method ?? 'GET',
    path: options.path ?? '/',
    originalUrl: options.originalUrl ?? options.path ?? '/',
    secure: options.secure ?? false,
    get: (header: string) => (header.toLowerCase() === 'x-forwarded-proto' ? options.forwardedProto : undefined)
  } as unknown as Request;
}

describe('Express SSR middleware', () => {
  it('sets immutable cache headers only for hashed static assets and must-revalidate for unhashed files', () => {
    expect(isHashedStaticAsset('/dist/app/browser/main-XRHUH36B.js')).toBe(true);
    expect(isHashedStaticAsset('C:\\dist\\app\\browser\\styles-DSFSI7MX.css')).toBe(true);
    expect(isHashedStaticAsset('/dist/app/browser/media/material-symbols-outlined-JELYGMGR.woff2')).toBe(true);
    expect(isHashedStaticAsset('/dist/app/browser/appearance-init-2A60A950.js')).toBe(true);
    expect(isHashedStaticAsset('/dist/app/browser/manifest.webmanifest')).toBe(false);
    expect(isHashedStaticAsset('/dist/app/browser/robots.txt')).toBe(false);

    const hashed = createMockResponse();
    setStaticAssetCacheHeaders(hashed.res, '/dist/app/browser/main-XRHUH36B.js');
    expect(hashed.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');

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
      { from: '/temp', to: '/home', status: 302, preserveQuery: false }
    ]);

    const first = createMockResponse();
    const next1 = vi.fn() as unknown as NextFunction;
    middleware(createMockRequest({ path: '/old-about/', originalUrl: '/old-about/?lang=my' }), first.res, next1);
    expect(first.redirectCalls).toEqual([{ status: 301, url: '/about?lang=my' }]);
    expect(next1).not.toHaveBeenCalled();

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
  });

  it('generates CSP nonces, applies placeholders, detects HTTPS, and sets security headers', () => {
    const nonce = generateCspNonce();
    expect(nonce.length).toBeGreaterThan(10);

    expect(applyCspNonceToHtml(`<script nonce="${CSP_NONCE_PLACEHOLDER}"></script>`, 'abc123')).toBe(
      '<script nonce="abc123"></script>'
    );

    const prodCsp = buildContentSecurityPolicy({ nonce: 'abc123', upgradeInsecureRequests: true });
    expect(prodCsp).toContain("'nonce-abc123'");
    expect(prodCsp).toContain("font-src 'self'");
    expect(prodCsp).toContain("worker-src 'self'");
    expect(prodCsp).not.toContain('blob:');
    expect(prodCsp).not.toContain('fonts.googleapis.com');
    expect(prodCsp).not.toContain('fonts.gstatic.com');
    expect(prodCsp).toContain('upgrade-insecure-requests');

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
    expect(robotsRes.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate');
    expect(robotsRes.sent).toEqual({
      status: 200,
      body: 'User-agent: *\nAllow: /\n\nSitemap: https://staging.example.com/sitemap.xml\n'
    });

    const sitemapRes = createMockResponse();
    const sitemapNext = vi.fn() as unknown as NextFunction;
    middleware(createMockRequest({ path: '/sitemap.xml' }), sitemapRes.res, sitemapNext);
    expect(sitemapNext).not.toHaveBeenCalled();
    expect(sitemapRes.headers.get('content-type')).toBe('application/xml; charset=utf-8');
    expect(sitemapRes.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate');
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
});
