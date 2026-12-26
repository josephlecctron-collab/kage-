/**
 * kage-api — Cloudflare Worker entry point.
 *
 * Runs on the Workers Free plan: no usage-billed products, no R2, no paid bindings.
 * The request lifecycle is: validate configuration, resolve CORS, apply the rate limit,
 * route, then log one structured line with no credential material.
 *
 * Rate limiting uses a Durable Object when the RATE_LIMITER binding is present so the
 * window is shared across isolates. The in-memory limiter remains as a fallback for
 * environments without bindings and is reported as such by /api/v1/status.
 */

import { loadConfig } from './config.js';
import { ApiError, ErrorCodes, toErrorResponse } from './errors.js';
import { json, BASE_HEADERS } from './http.js';
import { createLogger } from './logging.js';
import { resolveCors, preflightHeaders, isPreflight } from './cors.js';
import {
  clientKey,
  createGlobalRateLimiter,
  createInMemoryRateLimiter,
  rateLimitHeaders,
} from './rate-limit.js';
import { isHealthPath, normalizePath, routeRequest } from './router.js';

// Durable Object class export. Required for the RATE_LIMITER binding to resolve.
export { RateLimiter } from './durable/rate-limiter.js';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;

/** Reuses a client-supplied id for tracing when it is well formed. */
function resolveRequestId(request) {
  const supplied = request.headers.get('X-Request-Id');
  if (supplied && REQUEST_ID_PATTERN.test(supplied)) return supplied;
  return crypto.randomUUID();
}

/**
 * One limiter per isolate. Rebuilt only if the binding or configured window changes.
 *
 * @param {Record<string, unknown>} env
 * @param {object} config
 */
let limiterState = null;
function getRateLimiter(env, config) {
  // The Durable Object path builds a fresh wrapper per request. Its stub is request
  // scoped I/O, so caching it across requests fails with "Cannot perform I/O on behalf
  // of a different request". Only the in-memory map is safe to reuse per isolate.
  if (env.RATE_LIMITER) {
    return {
      strategy: 'durable-object-global',
      limiter: createGlobalRateLimiter(env.RATE_LIMITER, config.rateLimit),
    };
  }

  const key = `in-memory-per-isolate:${config.rateLimit.windowSeconds}:${config.rateLimit.maxRequests}`;
  if (!limiterState || limiterState.key !== key) {
    limiterState = {
      key,
      strategy: 'in-memory-per-isolate',
      limiter: createInMemoryRateLimiter(config.rateLimit),
    };
  }
  return limiterState;
}

function mergeHeaders(response, extra) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(extra)) headers.set(name, value);
  return new Response(response.body, { status: response.status, headers });
}

export default {
  /**
   * @param {Request} request
   * @param {Record<string, unknown>} env
   */
  async fetch(request, env) {
    const startedAt = Date.now();
    const requestId = resolveRequestId(request);
    const url = new URL(request.url);
    const path = normalizePath(url.pathname);

    let config;
    try {
      config = loadConfig(env);
    } catch (error) {
      const { status, body } = toErrorResponse(error, requestId);
      // CORS cannot be evaluated without a valid configuration, so none is emitted.
      console.error(
        JSON.stringify({
          level: 'error',
          message: 'config.invalid',
          service: 'kage-api',
          requestId,
          timestamp: new Date().toISOString(),
          error: error instanceof ApiError ? { code: error.code, details: error.details } : { code: 'UNKNOWN' },
        }),
      );
      return json(body, { status, headers: { 'X-Request-Id': requestId } });
    }

    const logger = createLogger({
      requestId,
      environment: config.environment,
      level: config.logLevel,
    });

    const cors = resolveCors(request, config);
    const baseHeaders = { 'X-Request-Id': requestId, ...cors.headers };

    const complete = (response, { errorCode, logLevel = 'info' } = {}) => {
      logger[logLevel]('request.completed', {
        method: request.method,
        path,
        status: response.status,
        durationMs: Date.now() - startedAt,
        ...(errorCode ? { errorCode } : {}),
      });
      return response;
    };

    const fail = (error) => {
      const { status, body, headers, logLevel } = toErrorResponse(error, requestId);
      return complete(json(body, { status, headers: { ...baseHeaders, ...headers } }), {
        errorCode: body.error.code,
        logLevel,
      });
    };

    let limitHeaders = {};

    try {
      if (!cors.allowed) {
        throw new ApiError({
          code: ErrorCodes.CORS_ORIGIN_NOT_ALLOWED,
          message: 'This origin is not allowed to call the KAGE API.',
          status: 403,
          logLevel: 'warn',
        });
      }

      if (isPreflight(request)) {
        return complete(
          new Response(null, {
            status: 204,
            headers: {
              ...BASE_HEADERS,
              ...preflightHeaders(cors.headers),
              'X-Request-Id': requestId,
            },
          }),
        );
      }

      const { limiter, strategy } = getRateLimiter(env, config);

      // Health checks stay unmetered so monitoring never trips the limiter.
      if (!isHealthPath(path)) {
        const result = await limiter.check(clientKey(request, request.cf));
        if (result.degraded) {
          logger.warn('ratelimit.degraded', { strategy, reason: result.error });
        }
        limitHeaders = rateLimitHeaders(result, !result.allowed);
        if (!result.allowed) {
          throw new ApiError({
            code: ErrorCodes.RATE_LIMITED,
            message: 'Too many requests. Retry later.',
            status: 429,
            headers: limitHeaders,
            logLevel: 'warn',
          });
        }
      }

      const response = await routeRequest(request, {
        config,
        logger,
        requestId,
        rateLimiterStrategy: strategy,
      });
      const withHeaders = mergeHeaders(response, { ...baseHeaders, ...limitHeaders });

      if (request.method === 'HEAD') {
        return complete(new Response(null, { status: withHeaders.status, headers: withHeaders.headers }));
      }
      return complete(withHeaders);
    } catch (error) {
      return fail(error);
    }
  },
};
