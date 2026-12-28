import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express';

export interface ErrorHandlerMiddlewareOptions {
  readonly isDev?: boolean;
  readonly onError?: (error: unknown, req: Request) => void;
}

/**
 * Reusable Express 4-argument error-handling middleware that prevents stack-trace
 * leakage in production, enforces `Cache-Control: no-store`, and responds with
 * JSON or minimal HTML depending on the request's `Accept` header.
 */
export function createErrorHandlerMiddleware(options: ErrorHandlerMiddlewareOptions = {}): ErrorRequestHandler {
  const isDev = options.isDev === true;

  return (err: unknown, req: Request, res: Response, next: NextFunction): void => {
    if (res.headersSent) {
      next(err);
      return;
    }

    options.onError?.(err, req);

    const rawStatus = typeof err === 'object' && err !== null && 'status' in err ? err.status : undefined;
    const status = typeof rawStatus === 'number' && rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;

    const message = isDev && err instanceof Error && err.message.trim() ? err.message.trim() : 'Internal Server Error';

    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');

    const accept = req.get('accept') ?? '';
    if (accept.includes('application/json')) {
      res.status(status).json({ error: message, status });
      return;
    }

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(status).send(message);
  };
}
