import type { NextFunction, Request, Response } from 'express';
import type { Transform } from 'node:stream';
import { promisify } from 'node:util';
import {
  brotliCompress,
  brotliCompressSync,
  createBrotliCompress,
  createGzip,
  gzip,
  gzipSync,
  constants as zlibConstants
} from 'node:zlib';

const brotliCompressAsync = promisify(brotliCompress);
const gzipAsync = promisify(gzip);

const DEFAULT_THRESHOLD_BYTES = 1024;
export const DEFAULT_BROTLI_QUALITY = 5;
export const DEFAULT_GZIP_LEVEL = 6;
const COMPRESSIBLE_CONTENT_TYPE =
  /^(?:text\/(?!event-stream\b)|application\/(?:javascript|ecmascript|json|ld\+json|manifest\+json|xml|xhtml\+xml|rss\+xml|atom\+xml)|image\/svg\+xml)/i;
const NO_TRANSFORM_PATTERN = /(?:^|,)\s*no-transform\b/i;

export type CompressionEncoding = 'br' | 'gzip';

export interface CompressionMiddlewareOptions {
  /** Minimum payload size in bytes before compressing. Defaults to `1024`. */
  readonly thresholdBytes?: number;
  /** Disable compression (for example during local development). Defaults to `false`. */
  readonly disabled?: boolean;
}

/**
 * Selects the best supported compression encoding (`br` or `gzip`) using RFC `Accept-Encoding`
 * quality (`q=`) weights, preferring `br` on equal weights and rejecting `q=0`.
 */
export function selectCompressionEncoding(acceptEncoding: string | undefined): CompressionEncoding | null {
  if (!acceptEncoding) {
    return null;
  }

  let brQ = 0;
  let gzipQ = 0;

  for (const part of acceptEncoding.split(',')) {
    const [rawToken, ...params] = part.trim().toLowerCase().split(';');
    const token = rawToken.trim();
    if (token !== 'br' && token !== 'gzip') {
      continue;
    }

    let q = 1;
    for (const param of params) {
      const [key, value] = param.trim().split('=');
      if (key === 'q' && value) {
        const parsed = Number.parseFloat(value);
        q = Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : 0;
      }
    }

    if (token === 'br') {
      brQ = Math.max(brQ, q);
    } else {
      gzipQ = Math.max(gzipQ, q);
    }
  }

  if (brQ > 0 && brQ >= gzipQ) {
    return 'br';
  }
  if (gzipQ > 0) {
    return 'gzip';
  }
  return null;
}

export function isCompressibleContentType(contentType: string | undefined): boolean {
  if (!contentType) {
    return false;
  }
  const mime = contentType.split(';', 1)[0]?.trim() ?? '';
  return COMPRESSIBLE_CONTENT_TYPE.test(mime);
}

export function hasNoTransformDirective(cacheControl: string | undefined): boolean {
  return Boolean(cacheControl && NO_TRANSFORM_PATTERN.test(cacheControl));
}

export function compressBuffer(data: Buffer, encoding: CompressionEncoding): Buffer {
  if (encoding === 'br') {
    return brotliCompressSync(data, {
      params: {
        [zlibConstants.BROTLI_PARAM_QUALITY]: DEFAULT_BROTLI_QUALITY,
        [zlibConstants.BROTLI_PARAM_MODE]: zlibConstants.BROTLI_MODE_TEXT,
        [zlibConstants.BROTLI_PARAM_SIZE_HINT]: data.byteLength
      }
    });
  }
  return gzipSync(data, { level: DEFAULT_GZIP_LEVEL });
}

/**
 * Non-blocking async Brotli/Gzip buffer compression backed by Node's libuv threadpool.
 * Preferred over synchronous `compressBuffer()` for buffered SSR HTML responses so concurrent
 * requests never block the Express event loop.
 */
export async function compressBufferAsync(data: Buffer, encoding: CompressionEncoding): Promise<Buffer> {
  if (encoding === 'br') {
    return brotliCompressAsync(data, {
      params: {
        [zlibConstants.BROTLI_PARAM_QUALITY]: DEFAULT_BROTLI_QUALITY,
        [zlibConstants.BROTLI_PARAM_MODE]: zlibConstants.BROTLI_MODE_TEXT,
        [zlibConstants.BROTLI_PARAM_SIZE_HINT]: data.byteLength
      }
    });
  }
  return gzipAsync(data, { level: DEFAULT_GZIP_LEVEL });
}

/**
 * Appends `Accept-Encoding` to the `Vary` header without duplicating existing tokens.
 */
export function appendVaryAcceptEncoding(res: Response): void {
  const existing = res.getHeader('Vary');
  if (!existing) {
    res.setHeader('Vary', 'Accept-Encoding');
    return;
  }

  const value = Array.isArray(existing) ? existing.join(', ') : String(existing);
  const tokens = value
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (!tokens.includes('accept-encoding')) {
    res.setHeader('Vary', tokens.length > 0 ? `${value}, Accept-Encoding` : 'Accept-Encoding');
  }
}

function weakenStrongEtag(res: Response): void {
  const etag = res.getHeader('ETag');
  if (typeof etag === 'string' && etag.length > 0 && !etag.startsWith('W/')) {
    res.setHeader('ETag', `W/${etag}`);
  }
}

/**
 * Lightweight zero-dependency `Vary: Accept-Encoding` middleware for Express responses.
 */
export function createVaryAcceptEncodingMiddleware() {
  return (_req: Request, res: Response, next: NextFunction): void => {
    appendVaryAcceptEncoding(res);
    next();
  };
}

export function shouldCompressResponse(
  contentType: string | undefined,
  byteLength: number,
  options: CompressionMiddlewareOptions = {},
  cacheControl?: string
): boolean {
  if (options.disabled || hasNoTransformDirective(cacheControl)) {
    return false;
  }
  const threshold = Math.max(0, options.thresholdBytes ?? DEFAULT_THRESHOLD_BYTES);
  return byteLength >= threshold && isCompressibleContentType(contentType);
}

/**
 * Zero-dependency streaming Brotli (`br`) + Gzip (`gzip`) compression middleware using Node's
 * native `node:zlib`. Compresses compressible static assets, SEO files, and API/SSR responses
 * above `thresholdBytes`, while automatically skipping responses that already have
 * `Content-Encoding` (such as pre-compressed buffered SSR HTML), `HEAD`, `204`/`304`,
 * `Cache-Control: no-transform`, or binary media/fonts.
 */
export function createCompressionMiddleware(options: CompressionMiddlewareOptions = {}) {
  const threshold = Math.max(0, options.thresholdBytes ?? DEFAULT_THRESHOLD_BYTES);

  return (req: Request, res: Response, next: NextFunction): void => {
    if (options.disabled || req.method === 'HEAD') {
      next();
      return;
    }

    const encoding = selectCompressionEncoding(req.get('accept-encoding'));
    if (!encoding) {
      next();
      return;
    }

    const originalWrite = res.write.bind(res);
    const originalEnd = res.end.bind(res);
    const originalWriteHead = res.writeHead.bind(res);
    const originalFlushHeaders = typeof res.flushHeaders === 'function' ? res.flushHeaders.bind(res) : null;

    let stream: Transform | null = null;
    let decided = false;

    const shouldCompress = (): boolean => {
      if (res.headersSent) {
        return false;
      }
      if (res.statusCode === 204 || res.statusCode === 206 || res.statusCode === 304) {
        return false;
      }
      if (res.getHeader('Content-Encoding') || res.getHeader('Content-Range')) {
        return false;
      }
      const cacheControl = String(res.getHeader('Cache-Control') ?? '');
      if (hasNoTransformDirective(cacheControl)) {
        return false;
      }
      const contentTypeHeader = res.getHeader('Content-Type');
      const contentType = Array.isArray(contentTypeHeader)
        ? contentTypeHeader[0]
        : typeof contentTypeHeader === 'string'
          ? contentTypeHeader
          : undefined;
      if (!isCompressibleContentType(contentType)) {
        return false;
      }
      const rawLength = res.getHeader('Content-Length');
      if (rawLength !== undefined) {
        const numericLength = typeof rawLength === 'number' ? rawLength : Number.parseInt(String(rawLength), 10);
        if (Number.isFinite(numericLength) && numericLength < threshold) {
          return false;
        }
      }
      return true;
    };

    const initStream = (initialChunk?: unknown): void => {
      if (decided) {
        return;
      }
      decided = true;

      if (!shouldCompress()) {
        return;
      }

      // If no Content-Length header was set and the entire body is a single small chunk on end(), skip compression
      if (
        res.getHeader('Content-Length') === undefined &&
        initialChunk !== undefined &&
        (typeof initialChunk === 'string' || Buffer.isBuffer(initialChunk) || initialChunk instanceof Uint8Array)
      ) {
        const chunkBytes = typeof initialChunk === 'string' ? Buffer.byteLength(initialChunk) : initialChunk.byteLength;
        if (chunkBytes < threshold) {
          return;
        }
      }

      const rawContentLength = res.getHeader('Content-Length');
      const sizeHint =
        rawContentLength !== undefined
          ? typeof rawContentLength === 'number'
            ? rawContentLength
            : Number.parseInt(String(rawContentLength), 10)
          : undefined;

      appendVaryAcceptEncoding(res);
      res.removeHeader('Content-Length');
      weakenStrongEtag(res);
      res.setHeader('Content-Encoding', encoding);

      const compressor =
        encoding === 'br'
          ? createBrotliCompress({
              params: {
                [zlibConstants.BROTLI_PARAM_QUALITY]: DEFAULT_BROTLI_QUALITY,
                [zlibConstants.BROTLI_PARAM_MODE]: zlibConstants.BROTLI_MODE_TEXT,
                ...(typeof sizeHint === 'number' && Number.isFinite(sizeHint) && sizeHint > 0
                  ? { [zlibConstants.BROTLI_PARAM_SIZE_HINT]: sizeHint }
                  : {})
              }
            })
          : createGzip({ level: DEFAULT_GZIP_LEVEL });

      let waitingForSocketDrain = false;
      compressor.on('data', (chunk: Buffer) => {
        if (!originalWrite(chunk)) {
          waitingForSocketDrain = true;
          compressor.pause();
          res.once('drain', () => {
            waitingForSocketDrain = false;
            compressor.resume();
          });
        }
      });
      compressor.on('drain', () => {
        if (!waitingForSocketDrain) {
          res.emit('drain');
        }
      });
      compressor.on('end', () => {
        originalEnd();
      });
      compressor.on('error', () => {
        if (!res.writableEnded) {
          originalEnd();
        }
      });
      res.once('close', () => {
        if (!compressor.destroyed) {
          compressor.destroy();
        }
      });

      stream = compressor;
    };

    if (originalFlushHeaders) {
      res.flushHeaders = (): void => {
        if (!decided) {
          initStream();
        }
        originalFlushHeaders();
      };
    }

    res.writeHead = ((statusCode: number, statusMessageOrHeaders?: unknown, headersArg?: unknown): Response => {
      res.statusCode = statusCode;
      const rawHeaders =
        typeof statusMessageOrHeaders === 'string'
          ? headersArg
          : (statusMessageOrHeaders as Record<string, string | number | readonly string[]> | undefined);

      if (rawHeaders && typeof rawHeaders === 'object' && !Array.isArray(rawHeaders)) {
        for (const [key, value] of Object.entries(rawHeaders as Record<string, string | number | readonly string[]>)) {
          res.setHeader(key, value);
        }
      }

      if (!decided) {
        initStream();
      }

      if (typeof statusMessageOrHeaders === 'string') {
        return originalWriteHead(statusCode, statusMessageOrHeaders);
      }
      return originalWriteHead(statusCode);
    }) as Response['writeHead'];

    res.write = ((chunk: unknown, encodingOrCallback?: unknown, callback?: unknown): boolean => {
      if (!decided) {
        initStream();
      }
      if (stream) {
        if (typeof encodingOrCallback === 'function') {
          return stream.write(chunk, encodingOrCallback as (error?: Error | null) => void);
        }
        if (typeof encodingOrCallback === 'string') {
          return stream.write(
            chunk,
            encodingOrCallback as BufferEncoding,
            callback as ((error?: Error | null) => void) | undefined
          );
        }
        return stream.write(chunk);
      }
      return originalWrite(
        chunk as Parameters<Response['write']>[0],
        encodingOrCallback as Parameters<Response['write']>[1],
        callback as Parameters<Response['write']>[2]
      );
    }) as Response['write'];

    res.end = ((chunk?: unknown, encodingOrCallback?: unknown, callback?: unknown): Response => {
      if (!decided) {
        const isSingleChunk = chunk !== undefined && typeof chunk !== 'function';
        initStream(isSingleChunk ? chunk : undefined);
      }
      if (stream) {
        if (typeof chunk === 'function') {
          stream.end();
          res.once('finish', chunk as () => void);
        } else if (chunk !== undefined) {
          if (typeof encodingOrCallback === 'function') {
            stream.end(chunk);
            res.once('finish', encodingOrCallback as () => void);
          } else if (typeof encodingOrCallback === 'string') {
            stream.end(chunk, encodingOrCallback as BufferEncoding);
            if (typeof callback === 'function') {
              res.once('finish', callback as () => void);
            }
          } else {
            stream.end(chunk);
          }
        } else {
          stream.end();
        }
        return res;
      }

      return originalEnd(
        chunk as Parameters<Response['end']>[0],
        encodingOrCallback as Parameters<Response['end']>[1],
        callback as Parameters<Response['end']>[2]
      );
    }) as Response['end'];

    next();
  };
}
