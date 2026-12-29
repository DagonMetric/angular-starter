import type { NextFunction, Request, Response } from 'express';

export const CSP_NONCE_PLACEHOLDER = '__CSP_NONCE__';

export const DEFAULT_PERMISSIONS_POLICY =
  'accelerometer=(), autoplay=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()';

export const DEFAULT_TRUSTED_TYPES_POLICIES: readonly string[] = [
  'angular',
  'angular#bundler',
  'angular#components',
  'app#seo-json-ld',
  'app#gtag',
  'firebase-js-sdk-policy',
  'goog#html'
];

export interface ContentSecurityPolicyOptions {
  readonly nonce?: string;
  readonly upgradeInsecureRequests?: boolean;
  readonly isDev?: boolean;
  /** Keep legacy CSP1/2 fallback tokens (`https: 'unsafe-inline'`) alongside `'nonce-...' 'strict-dynamic'`. Defaults to `true`. */
  readonly legacyScriptFallback?: boolean;
  /** Emit Trusted Types directives (`require-trusted-types-for 'script'`). Defaults to `true` in production. */
  readonly trustedTypes?: boolean;
  /** Trusted Types policy allowlist when `trustedTypes` is `true`. */
  readonly trustedTypesPolicies?: readonly string[];
  /** Optional `report-to` endpoint group name (paired with `Reporting-Endpoints`). */
  readonly reportTo?: string;
  readonly scriptSrc?: readonly string[];
  readonly styleSrc?: readonly string[];
  readonly fontSrc?: readonly string[];
  readonly imgSrc?: readonly string[];
  readonly connectSrc?: readonly string[];
  readonly frameSrc?: readonly string[];
  readonly workerSrc?: readonly string[];
}

export interface SecurityHeadersMiddlewareOptions {
  readonly isDev?: boolean;
  readonly allowSearchIndexing?: boolean;
  /** Emit `Content-Security-Policy-Report-Only` instead of enforcing `Content-Security-Policy`. Defaults to `false`. */
  readonly reportOnly?: boolean;
  /** Optional `Reporting-Endpoints` header value (e.g. `csp-endpoint="https://reports.example.com/csp"`). */
  readonly reportingEndpoints?: string;
  /** Emit `Cross-Origin-Resource-Policy` header (`'same-origin'` by default, or `false` to omit). */
  readonly crossOriginResourcePolicy?: 'same-origin' | 'same-site' | 'cross-origin' | false;
  /** Append `; preload` to `Strict-Transport-Security`. Defaults to `false`. */
  readonly hstsPreload?: boolean;
  /** Override the default hardened `Permissions-Policy` header value. */
  readonly permissionsPolicy?: string;
  readonly csp?: Omit<ContentSecurityPolicyOptions, 'nonce' | 'upgradeInsecureRequests' | 'isDev'>;
}

export interface AnalyticsCspOptions {
  readonly enableGtag?: boolean;
  readonly enableFirebaseAnalytics?: boolean;
}

export function buildAnalyticsCspAllowlist(
  options: AnalyticsCspOptions
): NonNullable<SecurityHeadersMiddlewareOptions['csp']> {
  const needsGoogleAnalytics = Boolean(options.enableGtag || options.enableFirebaseAnalytics);
  if (!needsGoogleAnalytics) {
    return {};
  }

  return {
    scriptSrc: ['https://www.googletagmanager.com'],
    imgSrc: ['https://*.google-analytics.com', 'https://*.googletagmanager.com'],
    connectSrc: [
      'https://*.google-analytics.com',
      'https://*.analytics.google.com',
      'https://*.googletagmanager.com',
      ...(options.enableFirebaseAnalytics
        ? ['https://firebaseinstallations.googleapis.com', 'https://firebase.googleapis.com']
        : [])
    ]
  };
}

export function generateCspNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export function isHttpsRequest(req: Request): boolean {
  if (req.secure) {
    return true;
  }

  const forwardedProto = req.get('x-forwarded-proto');
  return forwardedProto?.split(',')[0]?.trim().toLowerCase() === 'https';
}

export function applyCspNonceToHtml(html: string, nonce: string): string {
  return html.replace(/(\b(?:nonce|ngcspnonce)\s*=\s*["'])__CSP_NONCE__(["'])/gi, `$1${nonce}$2`);
}

export function buildContentSecurityPolicy(options: ContentSecurityPolicyOptions = {}): string {
  const {
    nonce,
    upgradeInsecureRequests = false,
    isDev = false,
    legacyScriptFallback = true,
    trustedTypes = true,
    trustedTypesPolicies,
    reportTo
  } = options;

  const scriptSrc = isDev
    ? ["'self'", "'unsafe-inline'", "'unsafe-eval'", ...(options.scriptSrc ?? [])]
    : nonce
      ? [
          `'nonce-${nonce}'`,
          "'strict-dynamic'",
          ...(legacyScriptFallback ? ['https:', "'unsafe-inline'"] : []),
          ...(options.scriptSrc ?? [])
        ]
      : ["'self'", ...(options.scriptSrc ?? [])];

  const extraStyles = options.styleSrc ?? [];
  const styleSrc = ["'self'", "'unsafe-inline'", ...extraStyles];
  const fontSrc = ["'self'", ...(options.fontSrc ?? [])];
  const imgSrc = ["'self'", 'data:', ...(options.imgSrc ?? [])];
  const connectSrc = ["'self'", ...(isDev ? ['ws:', 'wss:'] : []), ...(options.connectSrc ?? [])];
  const frameSrc = options.frameSrc?.length ? options.frameSrc : ["'none'"];
  const workerSrc = ["'self'", ...(isDev ? ['blob:'] : []), ...(options.workerSrc ?? [])];

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    `frame-src ${frameSrc.join(' ')}`,
    "form-action 'self'",
    `script-src ${scriptSrc.join(' ')}`,
    `style-src ${styleSrc.join(' ')}`
  ];

  if (!isDev && nonce) {
    directives.push(`style-src-elem 'self' 'nonce-${nonce}'${extraStyles.length ? ` ${extraStyles.join(' ')}` : ''}`);
    directives.push("style-src-attr 'unsafe-inline'");
  }

  directives.push(
    `font-src ${fontSrc.join(' ')}`,
    `img-src ${imgSrc.join(' ')}`,
    `connect-src ${connectSrc.join(' ')}`,
    "manifest-src 'self'",
    `worker-src ${workerSrc.join(' ')}`
  );

  if (!isDev && trustedTypes) {
    const policies = trustedTypesPolicies?.length ? trustedTypesPolicies : DEFAULT_TRUSTED_TYPES_POLICIES;
    directives.push(`trusted-types ${policies.join(' ')}`);
    directives.push("require-trusted-types-for 'script'");
  }

  if (reportTo?.trim()) {
    directives.push(`report-to ${reportTo.trim()}`);
  }

  if (upgradeInsecureRequests) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

export function resolveRuntimeAllowSearchIndexing(defaultValue = true, rawEnvValue?: string): boolean {
  const normalized = rawEnvValue?.trim().toLowerCase();
  if (!normalized) {
    return defaultValue;
  }

  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true;
  }

  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false;
  }

  return defaultValue;
}

export function resolveRuntimeAllowedHosts(siteUrl: string, rawEnvValue?: string): string[] {
  const hosts = new Set<string>();

  if (rawEnvValue) {
    for (const entry of rawEnvValue.split(',')) {
      const normalized = entry.trim();
      if (normalized) {
        hosts.add(normalized);
      }
    }
  }

  const trimmedSiteUrl = siteUrl.trim();
  if (trimmedSiteUrl) {
    try {
      const parsed = new URL(trimmedSiteUrl);
      if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname) {
        hosts.add(parsed.hostname);
      }
    } catch {
      // Ignore malformed siteUrl values
    }
  }

  return [...hosts];
}

export function createSecurityHeadersMiddleware(options: SecurityHeadersMiddlewareOptions = {}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const isHttps = isHttpsRequest(req);
    const nonce = generateCspNonce();
    res.locals['cspNonce'] = nonce;

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', options.permissionsPolicy?.trim() || DEFAULT_PERMISSIONS_POLICY);
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

    const corp = options.crossOriginResourcePolicy ?? 'same-origin';
    if (corp !== false) {
      res.setHeader('Cross-Origin-Resource-Policy', corp);
    }

    if (options.reportingEndpoints?.trim()) {
      res.setHeader('Reporting-Endpoints', options.reportingEndpoints.trim());
    }

    const cspHeaderName = options.reportOnly ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
    res.setHeader(
      cspHeaderName,
      buildContentSecurityPolicy({
        ...options.csp,
        nonce,
        isDev: options.isDev,
        upgradeInsecureRequests: isHttps
      })
    );

    if (isHttps) {
      res.setHeader(
        'Strict-Transport-Security',
        `max-age=31536000; includeSubDomains${options.hstsPreload ? '; preload' : ''}`
      );
    }

    if (options.allowSearchIndexing === false) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }

    next();
  };
}

export const securityHeadersMiddleware = createSecurityHeadersMiddleware();
