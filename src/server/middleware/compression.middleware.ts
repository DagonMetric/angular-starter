import type { NextFunction, Request, Response } from 'express';
import { brotliCompressSync, gzipSync, constants as zlibConstants } from 'node:zlib';

export interface CompressionMiddlewareOptions {
  /** Minimum payload size in bytes before compressing. Defaults to `1024`. */
  readonly thresholdBytes?: number;
}

const COMPRESSIBLE_CONTENT_TYPE =
  /^(?:text\/|application\/(?:javascript|json|xml|xhtml\+xml|manifest\+json)|image\/svg\+xml)/i;

export function selectCompressionEncoding(acceptEncoding: string | undefined): 'br' | 'gzip' | null {
  if (!acceptEncoding) {
    return null;
  }

  const normalized = acceptEncoding.toLowerCase();
  if (/\bbr\b(?!\s*;\s*q=0(?:\.0+)?(?:\s*,|$))/.test(normalized)) {
    return 'br';
  }
  if (/\bgzip\b(?!\s*;\s*q=0(?:\.0+)?(?:\s*,|$))/.test(normalized)) {
    return 'gzip';
  }
  return null;
}

export function isCompressibleContentType(contentType: string | undefined): boolean {
  if (!contentType) {
    return false;
  }
  return COMPRESSIBLE_CONTENT_TYPE.test(contentType.split(';', 1)[0].trim());
}

export function compressBuffer(data: Buffer, encoding: 'br' | 'gzip'): Buffer {
  if (encoding === 'br') {
    return brotliCompressSync(data, {
      params: {
        [zlibConstants.BROTLI_PARAM_QUALITY]: 4
      }
    });
  }
  return gzipSync(data, { level: 6 });
}

/**
 * Lightweight zero-dependency Vary header helper for Express responses that support
 * Brotli/Gzip compression in `src/server.ts` (self-hosted Node / Cloud Run / Docker).
 */
export function createVaryAcceptEncodingMiddleware() {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const existingVary = String(res.getHeader('Vary') ?? '').trim();
    if (!existingVary) {
      res.setHeader('Vary', 'Accept-Encoding');
    } else if (!existingVary.toLowerCase().includes('accept-encoding')) {
      res.setHeader('Vary', `${existingVary}, Accept-Encoding`);
    }
    next();
  };
}

export function shouldCompressResponse(
  contentType: string | undefined,
  byteLength: number,
  options: CompressionMiddlewareOptions = {}
): boolean {
  const threshold = options.thresholdBytes ?? 1024;
  return byteLength >= threshold && isCompressibleContentType(contentType);
}
