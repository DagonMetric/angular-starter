import type { NextFunction, Request, Response } from 'express';

export function htmlCacheControlMiddleware(_req: Request, res: Response, next: NextFunction): void {
  if (!res.getHeader('Cache-Control')) {
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  }
  next();
}
