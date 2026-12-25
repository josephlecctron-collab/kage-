/**
 * Versioned routing.
 *
 * Paths live under /api/v1. Unknown versions and unknown paths return structured
 * JSON, never an HTML error page. Handlers receive a request context and return a
 * Response; they do not construct logging or CORS headers themselves.
 */

import { API_VERSIONS, SERVICE_NAME, SERVICE_VERSION } from './config.js';
import { ApiError, ErrorCodes, methodNotAllowed, notFound } from './errors.js';
import { success } from './http.js';
import { boolean, parseQuery } from './validation.js';
import { createSupabaseGateway } from './integrations/supabase.js';
import { createVideoProviderRegistry } from './integrations/video.js';
import { createProviderRouter } from './integrations/provider-router.js';

const HEALTH_PATHS = new Set(['/health', '/api/v1/health']);

/** @param {string} pathname */
export function normalizePath(pathname) {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.replace(/\/+$/, '') || '/';
  return pathname;
}

/** @param {string} path */
export function isHealthPath(path) {
  return HEALTH_PATHS.has(path);
}

const healthHandler = ({ config, requestId }) =>
  success(
    {
      status: 'ok',
      service: SERVICE_NAME,
      version: SERVICE_VERSION,
      environment: config.environment,
      timestamp: new Date().toISOString(),
    },
    { requestId },
  );

const rootHandler = ({ requestId }) =>
  success(
    {
      service: SERVICE_NAME,
      version: SERVICE_VERSION,
      health: '/health',
      api: `/api/${API_VERSIONS[API_VERSIONS.length - 1]}`,
    },
    { requestId },
  );

const apiIndexHandler = ({ requestId, config }) =>
  success(
    {
      versions: config.apiVersions,
      endpoints: [
        { method: 'GET', path: '/api/v1/health', description: 'Versioned liveness check.' },
        { method: 'GET', path: '/api/v1/status', description: 'Non-sensitive configuration and integration status.' },
      ],
    },
    { requestId },
  );

const statusHandler = async ({ request, url, config, requestId }) => {
  const query = parseQuery(url.searchParams, { verbose: boolean({ default: false }) });

  const videoProviders = createVideoProviderRegistry(config);
  const providerRouter = createProviderRouter({ videoProviders });
  const supabase = createSupabaseGateway(config);

  const payload = {
    service: SERVICE_NAME,
    version: SERVICE_VERSION,
    environment: config.environment,
    apiVersions: [...config.apiVersions],
    integrations: {
      supabase: {
        configured: supabase.configured,
        defaultMode: 'rls-scoped',
        serviceRoleAvailable: config.supabase.hasServiceRoleKey,
      },
      videoProviders: videoProviders.status,
      providerRouter: providerRouter.status,
    },
    rateLimit: {
      strategy: 'in-memory-per-isolate',
      windowSeconds: config.rateLimit.windowSeconds,
      maxRequests: config.rateLimit.maxRequests,
    },
    cors: { allowedOriginCount: config.allowedOrigins.length },
  };

  if (query.verbose) {
    payload.notes = [
      'Rate limits are approximate and per isolate; they are not global.',
      'No video provider is configured, so playback endpoints are unavailable.',
      'Supabase integration requires SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY secrets.',
    ];
  }

  return success(payload, { requestId });
};

/**
 * Route table. `methods` lists the verbs a path supports so unsupported verbs can
 * return 405 rather than 404.
 */
const ROUTES = new Map([
  ['/', { methods: ['GET'], handler: rootHandler }],
  ['/health', { methods: ['GET'], handler: healthHandler }],
  ['/api/v1', { methods: ['GET'], handler: apiIndexHandler }],
  ['/api/v1/health', { methods: ['GET'], handler: healthHandler }],
  ['/api/v1/status', { methods: ['GET'], handler: statusHandler }],
]);

/**
 * @param {Request} request
 * @param {{config: object, logger: object, requestId: string}} context
 * @returns {Promise<Response>}
 */
export async function routeRequest(request, context) {
  const url = new URL(request.url);
  const path = normalizePath(url.pathname);
  const method = request.method === 'HEAD' ? 'GET' : request.method;

  const route = ROUTES.get(path);
  if (!route) {
    // Distinguish an unsupported API version from a genuinely missing path.
    const versionMatch = path.match(/^\/api\/([^/]+)/);
    if (versionMatch && !API_VERSIONS.includes(versionMatch[1])) {
      throw new ApiError({
        code: ErrorCodes.UNSUPPORTED_API_VERSION,
        message: `API version "${versionMatch[1]}" is not supported.`,
        status: 404,
        details: { supported: [...API_VERSIONS] },
        logLevel: 'info',
      });
    }
    throw notFound('Endpoint not found.');
  }

  if (!route.methods.includes(method)) {
    throw methodNotAllowed(route.methods);
  }

  return route.handler({ ...context, request, url });
}
