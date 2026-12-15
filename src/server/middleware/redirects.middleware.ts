import type { NextFunction, Request, Response } from 'express';

export interface RedirectRule {
  readonly from: string;
  readonly to: string;
  readonly status?: 301 | 302 | 307 | 308;
  readonly preserveQuery?: boolean;
}

function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed === '/') {
    return '/';
  }

  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeadingSlash.replace(/\/+$/, '') || '/';
}

export function createRedirectsMiddleware(rules: readonly RedirectRule[]) {
  const ruleMap = new Map<string, RedirectRule>();
  for (const rule of rules) {
    ruleMap.set(normalizePath(rule.from).toLowerCase(), rule);
  }

  return (req: Request, res: Response, next: NextFunction): void => {
    if (ruleMap.size === 0) {
      next();
      return;
    }

    const match = ruleMap.get(normalizePath(req.path).toLowerCase());
    if (!match) {
      next();
      return;
    }

    const status = match.status ?? 301;
    let destination = match.to;

    if (match.preserveQuery !== false) {
      const queryStart = req.originalUrl.indexOf('?');
      if (queryStart !== -1 && !destination.includes('?')) {
        destination = `${destination}${req.originalUrl.slice(queryStart)}`;
      }
    }

    res.redirect(status, destination);
  };
}
