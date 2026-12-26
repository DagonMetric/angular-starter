import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export const DEFAULT_CHUNK_ERROR_MESSAGE_KEY = 'common.updateAvailable';
export const DEFAULT_OFFLINE_ERROR_MESSAGE_KEY = 'common.connectionError';
export const DEFAULT_CHUNK_RELOAD_ACTION_KEY = 'common.reload';
export const DEFAULT_REACHABILITY_TIMEOUT_MS = 3000;
export const DEFAULT_OFFLINE_NOTIFICATION_DURATION_MS = 6000;

export interface ErrorHandlingConfig {
  /** Show a notification when a lazy chunk or dynamic module import fails. Defaults to `true`. */
  readonly notifyOnChunkError?: boolean;
  /** Translation key for the stale chunk reload prompt when the server is reachable. Defaults to `'common.updateAvailable'`. */
  readonly chunkErrorMessageKey?: string;
  /** Translation key when a lazy chunk fails because the browser is offline or the server is unreachable. Defaults to `'common.connectionError'`. */
  readonly offlineErrorMessageKey?: string;
  /** Translation key for the reload action button. Defaults to `'common.reload'`. */
  readonly reloadActionKey?: string;
  /** Timeout in milliseconds for the same-origin reachability probe on chunk load errors. Defaults to `3000`. */
  readonly reachabilityTimeoutMs?: number;
}

export const ERROR_HANDLING_CONFIG = new InjectionToken<ErrorHandlingConfig>('ERROR_HANDLING_CONFIG');

export function provideErrorHandlingConfig(config: ErrorHandlingConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: ERROR_HANDLING_CONFIG,
      useValue: config
    }
  ]);
}

const CHUNK_LOAD_ERROR_PATTERNS: readonly RegExp[] = [
  /chunk-[0-9a-z_-]+\.(?:m?js|css)/i,
  /Loading chunk [\w-]+ failed/i,
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i
];

export function unwrapError(error: unknown): unknown {
  let current: unknown = error;

  for (let depth = 0; depth < 3; depth += 1) {
    if (!current || typeof current !== 'object' || current instanceof Error) {
      return current;
    }

    if ('rejection' in current && current.rejection !== undefined && current.rejection !== current) {
      current = current.rejection;
      continue;
    }

    if ('reason' in current && current.reason !== undefined && current.reason !== current) {
      current = current.reason;
      continue;
    }

    break;
  }

  return current;
}

export function errorToString(error: unknown): string {
  const unwrapped = unwrapError(error);

  if (unwrapped instanceof Error) {
    return unwrapped.message || unwrapped.name;
  }

  if (typeof unwrapped === 'string') {
    return unwrapped;
  }

  if (unwrapped && typeof unwrapped === 'object' && 'message' in unwrapped && typeof unwrapped.message === 'string') {
    return unwrapped.message;
  }

  if (unwrapped === null) {
    return 'null';
  }

  if (unwrapped === undefined) {
    return 'undefined';
  }

  if (
    typeof unwrapped === 'number' ||
    typeof unwrapped === 'boolean' ||
    typeof unwrapped === 'bigint' ||
    typeof unwrapped === 'symbol'
  ) {
    return String(unwrapped);
  }

  try {
    const serialized = JSON.stringify(unwrapped);
    return typeof serialized === 'string' ? serialized : 'Unknown error';
  } catch {
    return 'Unknown error';
  }
}

export function isChunkLoadError(error: unknown): boolean {
  const unwrapped = unwrapError(error);

  if (unwrapped && typeof unwrapped === 'object' && 'name' in unwrapped && unwrapped.name === 'ChunkLoadError') {
    return true;
  }

  const firstLine = errorToString(unwrapped).split('\n')[0] ?? '';
  if (!firstLine) {
    return false;
  }

  return CHUNK_LOAD_ERROR_PATTERNS.some((pattern) => pattern.test(firstLine));
}
