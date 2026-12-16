import type { NextFunction, Request, Response } from 'express';

const HASHED_ASSET_PATTERN = /-[0-9A-Za-z_-]{8}\.[^/\\]+$/;

export function isHashedStaticAsset(filePath: string): boolean {
  const filename = filePath.split(/[/\\]/).pop() ?? '';
  return HASHED_ASSET_PATTERN.test(filename);
}

export function setStaticAssetCacheHeaders(res: Response, filePath: string): void {
  if (isHashedStaticAsset(filePath)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  }
}

export function htmlCacheControlMiddleware(_req: Request, res: Response, next: NextFunction): void {
  if (!res.getHeader('Cache-Control')) {
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  }
  next();
}
