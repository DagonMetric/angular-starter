import type { NextFunction, Request, Response } from 'express';

const UPPERCASE_HASHED_ASSET_PATTERN = /-[0-9A-Z]{8}\.[^/\\]+$/;
const MIXED_CASE_BUNDLE_HASH_PATTERN = /-[0-9A-Za-z_-]{8}\.(?:js|mjs|css|woff2?|ttf|otf)$/i;
const IMAGE_ASSET_PATTERN = /\.(?:ico|svg|png|jpe?g|webp|avif|gif)$/i;
const FONT_ASSET_PATTERN = /\.(?:woff2?|ttf|otf|eot)$/i;

export function isHashedStaticAsset(filePath: string): boolean {
  const filename = filePath.split(/[/\\]/).pop() ?? '';
  return UPPERCASE_HASHED_ASSET_PATTERN.test(filename) || MIXED_CASE_BUNDLE_HASH_PATTERN.test(filename);
}

export function setStaticAssetCacheHeaders(res: Response, filePath: string): void {
  if (isHashedStaticAsset(filePath)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (IMAGE_ASSET_PATTERN.test(filePath)) {
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
  } else if (FONT_ASSET_PATTERN.test(filePath)) {
    res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=2592000');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  }
}

export function htmlCacheControlMiddleware(_req: Request, res: Response, next: NextFunction): void {
  if (!res.getHeader('Cache-Control')) {
    res.setHeader('Cache-Control', 'private, no-store');
  }
  next();
}
