import type { NextFunction, Request, Response } from 'express';

export interface RedirectRule {
  readonly from: string;
  readonly to: string;
  readonly status?: 301 | 302 | 307 | 308;
  readonly preserveQuery?: boolean;
}

export interface RedirectsMiddlewareOptions {
  readonly stripTrailingSlash?: boolean;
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

export function createRedirectsMiddleware(rules: readonly RedirectRule[], options: RedirectsMiddlewareOptions = {}) {
  const stripTrailingSlash = options.stripTrailingSlash !== false;
  const ruleMap = new Map<string, RedirectRule>();
  for (const rule of rules) {
    ruleMap.set(normalizePath(rule.from).toLowerCase(), rule);
  }

  return (req: Request, res: Response, next: NextFunction): void => {
    const queryStart = req.originalUrl.indexOf('?');
    const queryString = queryStart !== -1 ? req.originalUrl.slice(queryStart) : '';

    if (ruleMap.size > 0) {
      const match = ruleMap.get(normalizePath(req.path).toLowerCase());
      if (match) {
        const status = match.status ?? 301;
        let destination = match.to;

        if (match.preserveQuery !== false && queryString && !destination.includes('?')) {
          destination = `${destination}${queryString}`;
        }

        res.redirect(status, destination);
        return;
      }
    }

    const method = req.method.toUpperCase();
    if (
      stripTrailingSlash &&
      (method === 'GET' || method === 'HEAD') &&
      req.path.length > 1 &&
      !req.path.startsWith('//') &&
      req.path.endsWith('/')
    ) {
      const canonicalPath = normalizePath(req.path);
      if (canonicalPath !== '/' && !canonicalPath.startsWith('//') && !hasFileExtension(canonicalPath)) {
        res.redirect(301, `${canonicalPath}${queryString}`);
        return;
      }
    }

    next();
  };
}
