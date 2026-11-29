import {
  APIConnectionError,
  APIError,
  AuthenticationError,
  BadRequestError,
  ConflictError,
  NodeRingsError,
  NotFoundError,
  PermissionDeniedError,
  QuotaExceededError,
  RateLimitError,
} from 'noderings';

/** How a NodeRings SDK error is answered over HTTP. */
export interface MappedError {
  status: number;
  name: string;
  message: string;
  retryAfterSeconds?: number;
}

/** Thrown when `noderings.token` is not configured. */
export class NodeRingsNotConfiguredError extends Error {
  override name = 'NodeRingsNotConfiguredError';
  constructor() {
    super('The NodeRings plugin is not configured: set noderings.token');
  }
}

function retryAfter(err: APIError): number {
  const v = err.headers?.get('retry-after')?.trim() ?? '';
  if (/^\d+$/.test(v)) return Math.max(1, Number(v));
  return 30;
}

/**
 * Maps an error from the NodeRings SDK to an HTTP answer. Returns undefined for
 * errors that are not from the SDK, so the default Backstage error handler takes them.
 * Messages never include tokens or request bodies.
 */
export function mapNodeRingsError(err: unknown): MappedError | undefined {
  if (err instanceof NodeRingsNotConfiguredError) {
    return { status: 503, name: err.name, message: err.message };
  }
  if (!(err instanceof NodeRingsError)) return undefined;
  if (
    err instanceof AuthenticationError ||
    err instanceof PermissionDeniedError
  ) {
    return {
      status: 502,
      name: 'NodeRingsAuthError',
      message: 'NodeRings token invalid or lacks permission',
    };
  }
  if (err instanceof NotFoundError) {
    return {
      status: 404,
      name: 'NotFoundError',
      message: 'Not found in NodeRings',
    };
  }
  if (err instanceof QuotaExceededError) {
    return {
      status: 409,
      name: 'NodeRingsQuotaExceeded',
      message: `NodeRings quota exceeded${err.reason ? `: ${err.reason}` : ''}`,
    };
  }
  if (err instanceof RateLimitError) {
    return {
      status: 503,
      name: 'NodeRingsRateLimited',
      message: 'NodeRings API rate limit reached, try again later',
      retryAfterSeconds: retryAfter(err),
    };
  }
  if (err instanceof ConflictError || (err instanceof APIError && err.isBusy)) {
    return {
      status: 409,
      name: 'NodeRingsConflict',
      message: err.isBusy
        ? 'Another operation on this virtual machine is still running'
        : 'The change conflicts with the current state in NodeRings',
    };
  }
  if (err instanceof BadRequestError) {
    return {
      status: 400,
      name: 'NodeRingsBadRequest',
      message: err.apiMessage || 'NodeRings rejected the request',
    };
  }
  if (err instanceof APIConnectionError) {
    return {
      status: 503,
      name: 'NodeRingsUnavailable',
      message: 'NodeRings API is unreachable',
    };
  }
  return {
    status: 502,
    name: 'NodeRingsApiError',
    message:
      err instanceof APIError
        ? `NodeRings API error (HTTP ${err.status})`
        : 'NodeRings API error',
  };
}
