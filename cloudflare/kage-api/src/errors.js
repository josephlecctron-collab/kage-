/**
 * Structured API errors.
 *
 * Every error that reaches a client is represented by an ApiError so responses
 * share one envelope shape. Unexpected throws are converted to a generic 500 with
 * no stack or internal detail exposed.
 */

export const ErrorCodes = Object.freeze({
  BAD_REQUEST: 'BAD_REQUEST',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  METHOD_NOT_ALLOWED: 'METHOD_NOT_ALLOWED',
  UNSUPPORTED_API_VERSION: 'UNSUPPORTED_API_VERSION',
  CORS_ORIGIN_NOT_ALLOWED: 'CORS_ORIGIN_NOT_ALLOWED',
  RATE_LIMITED: 'RATE_LIMITED',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  UNSUPPORTED_MEDIA_TYPE: 'UNSUPPORTED_MEDIA_TYPE',
  CONFIGURATION_INVALID: 'CONFIGURATION_INVALID',
  INTEGRATION_NOT_CONFIGURED: 'INTEGRATION_NOT_CONFIGURED',
  INTEGRATION_UNAVAILABLE: 'INTEGRATION_UNAVAILABLE',
  PROVIDER_ROUTER_NOT_CONFIGURED: 'PROVIDER_ROUTER_NOT_CONFIGURED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  WEBHOOK_SIGNATURE_INVALID: 'WEBHOOK_SIGNATURE_INVALID',
  PROVIDER_ERROR: 'PROVIDER_ERROR',
  RIGHTS_NOT_VERIFIED: 'RIGHTS_NOT_VERIFIED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
});

export class ApiError extends Error {
  /**
   * @param {object} options
   * @param {string} options.code Machine-readable code from ErrorCodes.
   * @param {string} options.message Safe, client-facing message.
   * @param {number} [options.status] HTTP status.
   * @param {Record<string, unknown>} [options.details] Non-sensitive detail.
   * @param {Record<string, string>} [options.headers] Extra response headers.
   * @param {'debug'|'info'|'warn'|'error'} [options.logLevel] Level for the log line.
   */
  constructor({ code, message, status = 500, details, headers, logLevel = 'warn' }) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.headers = headers;
    this.logLevel = logLevel;
    this.expose = status < 500 || code === ErrorCodes.INTEGRATION_NOT_CONFIGURED;
  }
}

export class ValidationError extends ApiError {
  /** @param {Array<{field: string, issue: string}>} issues */
  constructor(issues, message = 'Request validation failed.') {
    super({
      code: ErrorCodes.VALIDATION_FAILED,
      message,
      status: 422,
      details: { issues },
      logLevel: 'info',
    });
    this.name = 'ValidationError';
  }
}

export const badRequest = (message, details) =>
  new ApiError({ code: ErrorCodes.BAD_REQUEST, message, status: 400, details, logLevel: 'info' });

export const notFound = (message = 'Resource not found.') =>
  new ApiError({ code: ErrorCodes.NOT_FOUND, message, status: 404, logLevel: 'info' });

export const methodNotAllowed = (allowed) =>
  new ApiError({
    code: ErrorCodes.METHOD_NOT_ALLOWED,
    message: 'Method not allowed for this endpoint.',
    status: 405,
    details: { allowed },
    headers: { Allow: allowed.join(', ') },
    logLevel: 'info',
  });

export const unauthorized = (message = 'A valid access token is required.') =>
  new ApiError({ code: ErrorCodes.UNAUTHORIZED, message, status: 401, logLevel: 'info' });

export const forbidden = (message = 'You do not have permission to perform this action.') =>
  new ApiError({ code: ErrorCodes.FORBIDDEN, message, status: 403, logLevel: 'warn' });

export const rightsNotVerified = (message, details) =>
  new ApiError({ code: ErrorCodes.RIGHTS_NOT_VERIFIED, message, status: 403, details, logLevel: 'warn' });

export const providerError = (message, details) =>
  new ApiError({ code: ErrorCodes.PROVIDER_ERROR, message, status: 502, details, logLevel: 'error' });

export const webhookSignatureInvalid = (message = 'Webhook signature verification failed.') =>
  new ApiError({
    code: ErrorCodes.WEBHOOK_SIGNATURE_INVALID,
    message,
    status: 401,
    logLevel: 'warn',
  });

export const integrationNotConfigured = (integration) =>
  new ApiError({
    code: ErrorCodes.INTEGRATION_NOT_CONFIGURED,
    message: `${integration} is not configured for this environment.`,
    status: 503,
    details: { integration },
    logLevel: 'warn',
  });

export const configurationInvalid = (issues) =>
  new ApiError({
    code: ErrorCodes.CONFIGURATION_INVALID,
    message: 'Worker configuration is invalid.',
    status: 500,
    details: { issues },
    logLevel: 'error',
  });

/**
 * Builds the client-facing error body. Internal failures never leak messages.
 * @param {unknown} error
 * @param {string} requestId
 * @returns {{status: number, body: object, headers: Record<string,string>, logLevel: string}}
 */
export function toErrorResponse(error, requestId) {
  if (error instanceof ApiError) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          requestId,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      headers: error.headers ?? {},
      logLevel: error.logLevel,
    };
  }

  return {
    status: 500,
    body: {
      error: {
        code: ErrorCodes.INTERNAL_ERROR,
        message: 'An unexpected error occurred.',
        requestId,
      },
    },
    headers: {},
    logLevel: 'error',
  };
}
