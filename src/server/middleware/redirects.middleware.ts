import type { NextFunction, Request, Response } from 'express';

export interface RedirectRule {
  readonly from: string;
  readonly to: string;
  readonly status?: 301 | 302 | 307 | 308;
  readonly preserveQuery?: boolean;
}

export interface RedirectsMiddlewareOptions {
  readonly stripTrailingSlash?: boolean;
  /** Optional canonical hostname (e.g. `'example.com'`) to 301-redirect `www.` alias requests to. */
  readonly canonicalHost?: string;
}

function normalizeHost(rawHost: string | undefined): string | null {
  if (!rawHost) {
    return null;
  }
  const firstHost = rawHost.split(',')[0].trim().toLowerCase();
  if (!firstHost) {
    return null;
  }
  return firstHost.replace(/:\d+$/, '');
}

function isLocalOrIpHost(hostname: string): boolean {
  return hostname === 'localhost' || /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) || hostname.startsWith('[');
}

function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed === '/') {
    return '/';
  }

  const collapsed = trimmed.replace(/\/{2,}/g, '/');
  const withLeadingSlash = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  return withLeadingSlash.replace(/\/+$/, '') || '/';
}

function hasFileExtension(pathname: string): boolean {
  const lastSlash = pathname.lastIndexOf('/');
  const lastSegment = pathname.slice(lastSlash + 1);
  return lastSegment.includes('.');
}

function isSafeRelativeRedirectPath(pathname: string): boolean {
  if (!pathname.startsWith('/') || pathname.startsWith('//') || pathname.includes('\\')) {
    return false;
  }
  for (let i = 0; i < pathname.length; i += 1) {
    const code = pathname.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return false;
    }
  }
  try {
    return new URL(pathname, 'https://example.invalid').origin === 'https://example.invalid';
  } catch {
    return false;
  }
}

export function createRedirectsMiddleware(rules: readonly RedirectRule[], options: RedirectsMiddlewareOptions = {}) {
  const stripTrailingSlash = options.stripTrailingSlash !== false;
  const canonicalHost = normalizeHost(options.canonicalHost);
  const ruleMap = new Map<string, RedirectRule>();
  for (const rule of rules) {
    ruleMap.set(normalizePath(rule.from).toLowerCase(), rule);
  }

  return (req: Request, res: Response, next: NextFunction): void => {
    const method = req.method.toUpperCase();
    const queryStart = req.originalUrl.indexOf('?');
    const queryString = queryStart !== -1 ? req.originalUrl.slice(queryStart) : '';

    if (canonicalHost && (method === 'GET' || method === 'HEAD') && !isLocalOrIpHost(canonicalHost)) {
      const requestHost = normalizeHost(req.get('x-forwarded-host') ?? req.get('host'));
      const wwwHost = canonicalHost.startsWith('www.') ? canonicalHost.slice(4) : `www.${canonicalHost}`;
      if (requestHost && requestHost === wwwHost && isSafeRelativeRedirectPath(req.path)) {
        const destinationPath =
          stripTrailingSlash && req.path.length > 1 && req.path.endsWith('/') && !hasFileExtension(req.path)
            ? normalizePath(req.path)
            : req.path;
        if (isSafeRelativeRedirectPath(destinationPath)) {
          res.redirect(301, `https://${canonicalHost}${destinationPath}${queryString}`);
          return;
        }
      }
    }

    if (ruleMap.size > 0) {
      const match = ruleMap.get(normalizePath(req.path).toLowerCase());
      if (match) {
        const status = match.status ?? 301;
        let destination = match.to;

        if (match.preserveQuery !== false && queryString) {
          const hashIndex = destination.indexOf('#');
          const destinationBeforeHash = hashIndex !== -1 ? destination.slice(0, hashIndex) : destination;
          if (!destinationBeforeHash.includes('?')) {
            destination =
              hashIndex !== -1
                ? `${destinationBeforeHash}${queryString}${destination.slice(hashIndex)}`
                : `${destination}${queryString}`;
          }
        }

        res.redirect(status, destination);
        return;
      }
    }

    if (
      stripTrailingSlash &&
      (method === 'GET' || method === 'HEAD') &&
      req.path.length > 1 &&
      isSafeRelativeRedirectPath(req.path) &&
      req.path.endsWith('/')
    ) {
      const canonicalPath = normalizePath(req.path);
      if (canonicalPath !== '/' && isSafeRelativeRedirectPath(canonicalPath) && !hasFileExtension(canonicalPath)) {
        res.redirect(301, `${canonicalPath}${queryString}`);
        return;
      }
    }

    next();
  };
}
